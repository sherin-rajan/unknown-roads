import os
from datetime import timedelta

from django.http import FileResponse
from rest_framework.parsers import FormParser, MultiPartParser

from django.db.models import ProtectedError, Q
from django.utils import timezone
from rest_framework import generics
from rest_framework.permissions import AllowAny
from accounts.permissions import IsManager, IsCustomer
from django.db import transaction
from rest_framework.response import Response
from rest_framework import status

from .models import (TravelPackage, 
                     PackageCategory, 
                     PackageDay, 
                     PackageDeparture, 
                     GroupSize, 
                     PackageEnquiry, 
                     PackageBooking,
                     BookingStatusHistory,
                     PrivateOption,
                     StartPoint,
                     StudentProof)
from apps.notifications.services import (
    create_notification,
    notify_managers,
)
from .serializers import (
    PackageCategorySerializer,
    TravelPackageListSerializer,
    TravelPackageDetailSerializer,
    ManagerTravelPackageSerializer,
    ManagerPackageDaySerializer,
    ManagerPackageDepartureSerializer,
    GroupSizeSerializer,
    PackageEnquiryCreateSerializer,
    ManagerPackageEnquirySerializer,
    CustomerPackageEnquirySerializer,
    CustomerPackageBookingSerializer,
    CustomerPackageBookingListSerializer,
    ManagerPackageBookingSerializer,
    ManagerPackageBookingStatusSerializer,
    CustomerPackageBookingCancelSerializer,
    ManagerPrivateOptionSerializer,
    StartPointSerializer,
    DepartureCancelSerializer,
)
from .services import DepartureAlreadyCancelled, cancel_departure

# How long a customer has to pay after the manager approves a booking.
PAYMENT_WINDOW = timedelta(hours=24)


class PackageCategoryListView(generics.ListAPIView):
    permission_classes = [AllowAny]
    serializer_class = PackageCategorySerializer
    queryset = PackageCategory.objects.all().order_by("name")


class PublishedPackageListView(generics.ListAPIView):
    permission_classes = [AllowAny]
    serializer_class = TravelPackageListSerializer

    def get_queryset(self):
        queryset = (
            TravelPackage.objects
            .filter(publication_status="published")
            .select_related("main_destination")
            .prefetch_related(
                "categories",
                "departures",
                "departures__private_options",
            )
            .order_by("-created_at")
        )

        params = self.request.query_params

        destination = params.get("destination", "")
        if destination.isdigit():
            queryset = queryset.filter(main_destination_id=int(destination))

        trip_mode = params.get("trip_mode", "")
        if trip_mode in ("private", "group"):
            queryset = queryset.filter(trip_mode=trip_mode)

        group_type = params.get("group_type", "")
        if group_type in ("open_group", "student_group"):
            queryset = queryset.filter(group_type=group_type)

        category = params.get("category", "")
        if category.isdigit():
            queryset = queryset.filter(categories__id=int(category))

        search = params.get("search", "").strip()
        if search:
            queryset = queryset.filter(
                Q(name__icontains=search)
                | Q(description__icontains=search)
                | Q(main_destination__name__icontains=search)
            )

        return queryset.distinct()


class PublishedPackageDetailView(generics.RetrieveAPIView):
    permission_classes = [AllowAny]
    serializer_class = TravelPackageDetailSerializer

    def get_queryset(self):
        return (
            TravelPackage.objects
            .filter(publication_status="published")
            .select_related("main_destination")
            .prefetch_related(
                "categories",
                "itinerary_days",
                "departures",
            )
        )

class ManagerPackageListCreateView(generics.ListCreateAPIView):
    permission_classes = [IsManager]
    pagination_class = None
    serializer_class = ManagerTravelPackageSerializer

    def get_queryset(self):
        return (
            TravelPackage.objects
            .select_related("main_destination")
            .prefetch_related("categories")
            .order_by("-created_at")
        )


class ManagerPackageDetailView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [IsManager]
    serializer_class = ManagerTravelPackageSerializer
    queryset = TravelPackage.objects.all()

    def destroy(self, request, *args, **kwargs):
        try:
            return super().destroy(request, *args, **kwargs)
        except ProtectedError:
            return Response(
                {"detail": "This package has related bookings or enquiries and cannot be deleted. Unpublish it instead."},
                status=status.HTTP_400_BAD_REQUEST,
            )

class ManagerPackageItineraryListCreateView(generics.ListCreateAPIView):
    permission_classes = [IsManager]
    serializer_class = ManagerPackageDaySerializer

    def get_package(self):
        return generics.get_object_or_404(
            TravelPackage,
            pk=self.kwargs["package_id"],
        )

    def get_queryset(self):
        return PackageDay.objects.filter(
            package=self.get_package()
        ).order_by("day_number")

    def get_serializer_context(self):
        context = super().get_serializer_context()
        context["package"] = self.get_package()
        return context

    def perform_create(self, serializer):
        serializer.save(package=self.get_package())


class ManagerPackageItineraryDetailView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [IsManager]
    serializer_class = ManagerPackageDaySerializer
    lookup_url_kwarg = "day_id"

    def get_package(self):
        return generics.get_object_or_404(
            TravelPackage,
            pk=self.kwargs["package_id"],
        )

    def get_queryset(self):
        return PackageDay.objects.filter(
            package=self.get_package()
        )

    def get_serializer_context(self):
        context = super().get_serializer_context()
        context["package"] = self.get_package()
        return context

class ManagerPackageDepartureListCreateView(generics.ListCreateAPIView):
    permission_classes = [IsManager]
    serializer_class = ManagerPackageDepartureSerializer

    def get_package(self):
        return generics.get_object_or_404(
            TravelPackage,
            pk=self.kwargs["package_id"],
        )

    def get_queryset(self):
        return PackageDeparture.objects.filter(
            package=self.get_package()
        ).order_by("start_date")

    def get_serializer_context(self):
        context = super().get_serializer_context()
        context["package"] = self.get_package()
        return context

    def perform_create(self, serializer):
        serializer.save(package=self.get_package())


class ManagerPackageDepartureDetailView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [IsManager]
    serializer_class = ManagerPackageDepartureSerializer
    lookup_url_kwarg = "departure_id"

    def get_package(self):
        return generics.get_object_or_404(
            TravelPackage,
            pk=self.kwargs["package_id"],
        )

    def get_queryset(self):
        return PackageDeparture.objects.filter(
            package=self.get_package()
        )

    def get_serializer_context(self):
        context = super().get_serializer_context()
        context["package"] = self.get_package()
        return context

class ManagerStartPointListCreateView(generics.ListCreateAPIView):
    permission_classes = [IsManager]
    serializer_class = StartPointSerializer
    queryset = StartPoint.objects.all()


class ManagerStartPointDetailView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [IsManager]
    serializer_class = StartPointSerializer
    queryset = StartPoint.objects.all()

    def destroy(self, request, *args, **kwargs):
        try:
            return super().destroy(request, *args, **kwargs)
        except ProtectedError:
            return Response(
                {
                    "detail": (
                        "This start point is used by a package. "
                        "Mark it inactive instead of deleting it."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )


class ManagerPrivateOptionListCreateView(generics.ListCreateAPIView):
    permission_classes = [IsManager]
    serializer_class = ManagerPrivateOptionSerializer

    def get_departure(self):
        return generics.get_object_or_404(
            PackageDeparture,
            pk=self.kwargs["departure_id"],
            package_id=self.kwargs["package_id"],
        )

    def get_queryset(self):
        return PrivateOption.objects.filter(departure=self.get_departure())

    def get_serializer_context(self):
        context = super().get_serializer_context()
        context["departure"] = self.get_departure()
        return context

    def perform_create(self, serializer):
        serializer.save(departure=self.get_departure())


class ManagerPrivateOptionDetailView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [IsManager]
    serializer_class = ManagerPrivateOptionSerializer
    lookup_url_kwarg = "option_id"

    def destroy(self, request, *args, **kwargs):
        try:
            return super().destroy(request, *args, **kwargs)
        except ProtectedError:
            return Response(
                {
                    "detail": (
                        "This option has bookings. "
                        "Mark it inactive instead of deleting it."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

    def get_departure(self):
        return generics.get_object_or_404(
            PackageDeparture,
            pk=self.kwargs["departure_id"],
            package_id=self.kwargs["package_id"],
        )

    def get_queryset(self):
        return PrivateOption.objects.filter(departure=self.get_departure())

    def get_serializer_context(self):
        context = super().get_serializer_context()
        context["departure"] = self.get_departure()
        return context


class ManagerPackageDepartureCancelView(generics.GenericAPIView):
    permission_classes = [IsManager]
    serializer_class = DepartureCancelSerializer

    def post(self, request, package_id, departure_id):
        departure = generics.get_object_or_404(
            PackageDeparture,
            pk=departure_id,
            package_id=package_id,
        )

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        try:
            cancelled = cancel_departure(
                departure.id,
                serializer.validated_data["reason"],
                changed_by=request.user,
            )
        except DepartureAlreadyCancelled:
            return Response(
                {"detail": "This departure is already cancelled."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response(
            {
                "message": "Departure cancelled.",
                "cancelled_bookings": cancelled,
            },
            status=status.HTTP_200_OK,
        )


ALLOWED_PROOF_EXTENSIONS = {".pdf", ".jpg", ".jpeg", ".png"}
MAX_PROOF_SIZE = 5 * 1024 * 1024  # 5 MB


def proof_response(booking):
    proof = StudentProof.objects.filter(booking=booking).first()

    if proof is None:
        return Response(
            {"detail": "No authorisation letter has been uploaded."},
            status=status.HTTP_404_NOT_FOUND,
        )

    return FileResponse(
        proof.file.open("rb"),
        filename=os.path.basename(proof.file.name),
    )


class CustomerStudentProofView(generics.GenericAPIView):
    """Upload (POST) or view (GET) the authorisation letter of own booking."""

    permission_classes = [IsCustomer]
    parser_classes = [MultiPartParser, FormParser]
    serializer_class = DepartureCancelSerializer  # unused, file upload only

    def get_booking(self):
        return generics.get_object_or_404(
            PackageBooking.objects.select_related("package"),
            pk=self.kwargs["pk"],
            user=self.request.user,
        )

    def get(self, request, pk):
        return proof_response(self.get_booking())

    @transaction.atomic
    def post(self, request, pk):
        booking = self.get_booking()

        if booking.package.group_type != "student_group":
            return Response(
                {"detail": "Only student trip bookings need a letter."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if booking.booking_status not in ("pending", "awaiting_payment"):
            return Response(
                {"detail": "The letter can no longer be changed for this booking."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        uploaded = request.FILES.get("file")

        if uploaded is None:
            return Response(
                {"file": ["Choose a file to upload."]},
                status=status.HTTP_400_BAD_REQUEST,
            )

        extension = os.path.splitext(uploaded.name)[1].lower()

        if extension not in ALLOWED_PROOF_EXTENSIONS:
            return Response(
                {"file": ["Upload a PDF, JPG or PNG file."]},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if uploaded.size > MAX_PROOF_SIZE:
            return Response(
                {"file": ["The file must be 5 MB or smaller."]},
                status=status.HTTP_400_BAD_REQUEST,
            )

        existing = StudentProof.objects.filter(booking=booking).first()

        if existing is not None:
            existing.file.delete(save=False)
            existing.file = uploaded
            existing.save()
        else:
            StudentProof.objects.create(booking=booking, file=uploaded)

        return Response(
            {"message": "Authorisation letter uploaded."},
            status=status.HTTP_201_CREATED,
        )


class ManagerStudentProofView(generics.GenericAPIView):
    permission_classes = [IsManager]
    serializer_class = DepartureCancelSerializer  # unused

    def get(self, request, pk):
        booking = generics.get_object_or_404(PackageBooking, pk=pk)
        return proof_response(booking)


class GroupSizeListView(generics.ListAPIView):
    queryset = GroupSize.objects.all().order_by("capacity")
    serializer_class = GroupSizeSerializer
    permission_classes = [IsManager]

class CustomerPackageEnquiryCreateView(generics.CreateAPIView):
    serializer_class = PackageEnquiryCreateSerializer
    permission_classes = [IsCustomer]

    def get_package(self):
        return generics.get_object_or_404(
            TravelPackage,
            pk=self.kwargs["package_id"],
            status="scheduled",
        )

    def perform_create(self, serializer):
        serializer.save(
            package=self.get_package(),
            user=self.request.user,
        )


class ManagerPackageEnquiryListView(generics.ListAPIView):
    serializer_class = ManagerPackageEnquirySerializer
    permission_classes = [IsManager]
    pagination_class = None

    def get_queryset(self):
        return PackageEnquiry.objects.select_related(
            "package", "user"
        ).order_by("-created_at")


class ManagerPackageEnquiryDetailView(generics.RetrieveUpdateAPIView):
    serializer_class = ManagerPackageEnquirySerializer
    permission_classes = [IsManager]

    def get_queryset(self):
        return PackageEnquiry.objects.select_related(
            "package", "user"
        )

class CustomerPackageEnquiryListView(generics.ListAPIView):
    serializer_class = CustomerPackageEnquirySerializer
    permission_classes = [IsCustomer]

    def get_queryset(self):
        return PackageEnquiry.objects.filter(
            user=self.request.user
        ).select_related(
            "package"
        ).order_by("-created_at")

class CustomerPackageBookingCreateView(generics.CreateAPIView):
    serializer_class = CustomerPackageBookingSerializer
    permission_classes = [IsCustomer]

class CustomerPackageBookingListView(generics.ListAPIView):
    serializer_class = CustomerPackageBookingListSerializer
    permission_classes = [IsCustomer]

    def get_queryset(self):
        return (
            PackageBooking.objects
            .filter(user=self.request.user)
            .select_related("package", "departure")
            .prefetch_related("travellers")
            .order_by("-booked_at")
        )

class CustomerPackageBookingDetailView(generics.RetrieveAPIView):
    serializer_class = CustomerPackageBookingListSerializer
    permission_classes = [IsCustomer]

    def get_queryset(self):
        return (
            PackageBooking.objects
            .filter(user=self.request.user)
            .select_related("package", "departure")
            .prefetch_related("travellers", "status_history")
        )

class ManagerPackageBookingListView(generics.ListAPIView):
    serializer_class = ManagerPackageBookingSerializer
    permission_classes = [IsManager]
    pagination_class = None

    def get_queryset(self):
        return (
            PackageBooking.objects
            .select_related("package", "departure", "user")
            .prefetch_related("travellers", "status_history")
            .order_by("-booked_at")
        ) 

class ManagerPackageBookingDetailView(generics.RetrieveAPIView):
    serializer_class = ManagerPackageBookingSerializer
    permission_classes = [IsManager]

    def get_queryset(self):
        return (
            PackageBooking.objects
            .select_related("package", "departure", "user")
            .prefetch_related("travellers", "status_history")
        ) 

class ManagerPackageBookingStatusUpdateView(generics.UpdateAPIView):
    serializer_class = ManagerPackageBookingStatusSerializer
    permission_classes = [IsManager]
    http_method_names = ["patch", "options", "head"]

    def get_queryset(self):
        return (
            PackageBooking.objects
            .select_related("package", "departure", "user")
            .select_for_update()
        )

    @transaction.atomic
    def update(self, request, *args, **kwargs):
        return super().update(request, *args, **kwargs)

    def perform_update(self, serializer):
        booking = serializer.instance

        old_status = booking.booking_status
        new_status = serializer.validated_data["booking_status"]

        serializer.save()

        # Approved bookings must be paid for within the payment window.
        if new_status == "awaiting_payment":
            booking.reservation_expires_at = timezone.now() + PAYMENT_WINDOW
            PackageBooking.objects.filter(pk=booking.pk).update(
                reservation_expires_at=booking.reservation_expires_at
            )

        # Release reserved seats for rejected or cancelled group bookings.
        if (
            booking.package.trip_mode == "group"
            and new_status in ["rejected", "cancelled"]
        ):
            departure = PackageDeparture.objects.select_for_update().get(
                pk=booking.departure_id
            )

            if departure.availability_status != "cancelled":
                departure.available_seats = min(
                    departure.total_seats,
                    departure.available_seats + booking.number_of_travellers
                )

                departure.availability_status = (
                    "available" if departure.available_seats > 0 else "full"
                )

                departure.save()

        # Record the status change.
        BookingStatusHistory.objects.create(
            booking=booking,
            old_status=old_status,
            new_status=new_status,
            changed_by=self.request.user,
            note="Booking status updated by manager."
        )
        notification_details = {
            "awaiting_payment": (
                "Booking approved - payment required",
                f"Your booking for {booking.package.name} has been approved. "
                "Please complete the payment within 24 hours.",
            ),
            "confirmed": (
                "Booking confirmed",
                f"Your booking for {booking.package.name} has been confirmed.",
            ),
            "rejected": (
                "Booking rejected",
                f"Your booking for {booking.package.name} has been rejected.",
            ),
            "cancelled": (
                "Booking cancelled",
                f"Your booking for {booking.package.name} has been cancelled by the manager.",
            ),
        }

        if new_status in notification_details:
            title, message = notification_details[new_status]

            create_notification(
                recipient=booking.user,
                booking=booking,
                title=title,
                message=message,
                notification_type=f"booking_{new_status}",
            )

class CustomerPackageBookingCancelView(generics.GenericAPIView):
    serializer_class = CustomerPackageBookingCancelSerializer
    permission_classes = [IsCustomer]

    def get_queryset(self):
        return PackageBooking.objects.filter(
            user=self.request.user
        ).select_related("package", "departure")

    @transaction.atomic
    def post(self, request, *args, **kwargs):
        booking = self.get_object()

        context = self.get_serializer_context()
        context["booking"] = booking

        serializer = self.get_serializer(
            data=request.data,
            context=context
        )
        serializer.is_valid(raise_exception=True)

        old_status = booking.booking_status

        booking.booking_status = "cancelled"
        booking.save()

        # Release reserved group seats.
        if booking.package.trip_mode == "group":
            departure = PackageDeparture.objects.select_for_update().get(
                pk=booking.departure_id
            )

            if departure.availability_status != "cancelled":
                departure.available_seats = min(
                    departure.total_seats,
                    departure.available_seats + booking.number_of_travellers
                )

                departure.availability_status = (
                    "available" if departure.available_seats > 0 else "full"
                )

                departure.save()

        # Record cancellation history.
        BookingStatusHistory.objects.create(
            booking=booking,
            old_status=old_status,
            new_status="cancelled",
            changed_by=request.user,
            note="Booking cancelled by customer."
        )
        notify_managers(
            booking=booking,
            title="Customer cancelled booking",
            message=(
                f"{request.user.username} cancelled the booking "
                f"for {booking.package.name}."
            ),
            notification_type="customer_cancelled",
        )

        return Response(
            {
                "message": "Booking cancelled successfully.",
                "booking_reference": str(booking.booking_reference),
                "booking_status": booking.booking_status,
            },
            status=status.HTTP_200_OK
        )