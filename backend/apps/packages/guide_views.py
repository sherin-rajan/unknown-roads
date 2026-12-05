from django.db import transaction
from django.db.models import ProtectedError, Q
from django.utils import timezone
from rest_framework import generics, status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsCustomer, IsManager
from apps.notifications.services import create_notification, notify_managers

from .guide_serializers import (
    CustomerGuideBookingCreateSerializer,
    CustomerGuideBookingSerializer,
    GuideDetailSerializer,
    GuideSerializer,
    ManagerGuideBookingSerializer,
    ManagerGuideBookingStatusSerializer,
    ManagerGuideSerializer,
)
from .models import Guide, GuideBooking


# ---------------------------------------------------------------- public

class GuideListView(generics.ListAPIView):
    serializer_class = GuideSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        queryset = (
            Guide.objects
            .filter(is_active=True)
            .prefetch_related("destinations")
            .order_by("-is_verified", "name")
        )

        destination = self.request.query_params.get("destination", "")
        if destination.isdigit():
            queryset = queryset.filter(destinations__id=int(destination))

        search = self.request.query_params.get("search", "").strip()
        if search:
            queryset = queryset.filter(
                Q(name__icontains=search)
                | Q(languages__icontains=search)
                | Q(bio__icontains=search)
            )

        return queryset.distinct()


class GuideDetailView(generics.RetrieveAPIView):
    serializer_class = GuideDetailSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        return Guide.objects.filter(is_active=True).prefetch_related("destinations")


# -------------------------------------------------------------- customers

class CustomerGuideBookingCreateView(generics.CreateAPIView):
    serializer_class = CustomerGuideBookingCreateSerializer
    permission_classes = [IsCustomer]

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        booking = serializer.save()

        data = CustomerGuideBookingSerializer(
            booking,
            context=self.get_serializer_context(),
        ).data

        return Response(data, status=status.HTTP_201_CREATED)


class CustomerGuideBookingListView(generics.ListAPIView):
    serializer_class = CustomerGuideBookingSerializer
    permission_classes = [IsCustomer]

    def get_queryset(self):
        return (
            GuideBooking.objects
            .filter(user=self.request.user)
            .select_related("guide", "destination")
        )


class CustomerGuideBookingDetailView(generics.RetrieveAPIView):
    serializer_class = CustomerGuideBookingSerializer
    permission_classes = [IsCustomer]

    def get_queryset(self):
        return (
            GuideBooking.objects
            .filter(user=self.request.user)
            .select_related("guide", "destination")
        )


class CustomerGuideBookingCancelView(APIView):
    permission_classes = [IsCustomer]

    @transaction.atomic
    def post(self, request, pk):
        booking = generics.get_object_or_404(
            GuideBooking.objects.select_for_update().select_related(
                "guide", "destination"
            ),
            pk=pk,
            user=request.user,
        )

        if not booking.can_be_cancelled_by_customer():
            return Response(
                {
                    "detail": (
                        "This booking can no longer be cancelled online. "
                        "Please contact us."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        booking.booking_status = "cancelled"
        booking.save()

        notify_managers(
            booking=None,
            title="Guide booking cancelled by customer",
            message=(
                f"{request.user.username} cancelled the booking of "
                f"{booking.guide.name} from {booking.start_date}."
            ),
            notification_type="guide_booking_customer_cancelled",
            guide_booking_id=booking.id,
        )

        return Response(
            CustomerGuideBookingSerializer(
                booking,
                context={"request": request},
            ).data,
            status=status.HTTP_200_OK,
        )


# --------------------------------------------------------------- managers

class ManagerGuideListCreateView(generics.ListCreateAPIView):
    serializer_class = ManagerGuideSerializer
    permission_classes = [IsManager]
    pagination_class = None
    queryset = Guide.objects.all().prefetch_related("destinations")


class ManagerGuideDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = ManagerGuideSerializer
    permission_classes = [IsManager]
    queryset = Guide.objects.all().prefetch_related("destinations")

    def destroy(self, request, *args, **kwargs):
        try:
            return super().destroy(request, *args, **kwargs)
        except ProtectedError:
            return Response(
                {
                    "detail": (
                        "This guide is used by departures or bookings. "
                        "Mark the guide inactive instead of deleting."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )


class ManagerGuideBookingListView(generics.ListAPIView):
    serializer_class = ManagerGuideBookingSerializer
    permission_classes = [IsManager]
    pagination_class = None

    def get_queryset(self):
        queryset = GuideBooking.objects.select_related(
            "guide", "destination", "user"
        )

        booking_status = self.request.query_params.get("status", "")
        if booking_status:
            queryset = queryset.filter(booking_status=booking_status)

        return queryset


class ManagerGuideBookingStatusView(generics.UpdateAPIView):
    serializer_class = ManagerGuideBookingStatusSerializer
    permission_classes = [IsManager]
    http_method_names = ["patch", "options"]

    def get_queryset(self):
        return GuideBooking.objects.select_related("guide", "destination", "user")

    @transaction.atomic
    def perform_update(self, serializer):
        booking = serializer.instance
        new_status = serializer.validated_data["booking_status"]

        serializer.save()

        details = {
            "confirmed": (
                "Guide booking confirmed",
                f"{booking.guide.name} is confirmed for you from "
                f"{booking.start_date} to {booking.end_date}.",
            ),
            "rejected": (
                "Guide booking not accepted",
                f"Sorry, {booking.guide.name} is not available for your "
                "request.",
            ),
            "cancelled": (
                "Guide booking cancelled",
                f"Your booking of {booking.guide.name} from "
                f"{booking.start_date} has been cancelled.",
            ),
            "completed": (
                "Guide booking completed",
                f"Your time with {booking.guide.name} is complete. "
                "We hope it went well.",
            ),
        }

        title, message = details[new_status]

        create_notification(
            recipient=booking.user,
            booking=None,
            title=title,
            message=message,
            notification_type=f"guide_booking_{new_status}",
            guide_booking_id=booking.id,
        )
