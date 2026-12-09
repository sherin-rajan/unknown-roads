import os
import uuid
from datetime import timedelta

from django.http import FileResponse
from rest_framework.parsers import FormParser, MultiPartParser

from django.db.models import ProtectedError, Q
from django.utils import timezone
from rest_framework import generics
from rest_framework.views import APIView
from rest_framework.permissions import AllowAny
from accounts.permissions import IsManager, IsCustomer, IsCustomerOrApprovedTeacher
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
                     BookingTraveller,
                     BookingStatusHistory,
                     PrivateOption,
                     StartPoint,
                     StudentProof,
                     PackageFavorite)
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
    PackageFavoriteSerializer,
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

        user = self.request.user
        if user.is_authenticated and hasattr(user, "profile"):
            if user.profile.role == "teacher":
                application = getattr(user, "teacher_application", None)
                if application is None or application.status != "approved":
                    return queryset.none()
                queryset = queryset.filter(group_type="student_group")
            elif user.profile.role == "customer":
                queryset = queryset.exclude(group_type="student_group")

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
        queryset = (
            TravelPackage.objects
            .filter(publication_status="published")
            .select_related("main_destination")
            .prefetch_related(
                "categories",
                "itinerary_days",
                "departures",
            )
        )
        user = self.request.user
        if user.is_authenticated and hasattr(user, "profile"):
            if user.profile.role == "teacher":
                application = getattr(user, "teacher_application", None)
                if application is None or application.status != "approved":
                    return queryset.none()
                queryset = queryset.filter(group_type="student_group")
            elif user.profile.role == "customer":
                queryset = queryset.exclude(group_type="student_group")
        return queryset

class CustomerSavedPackageListView(generics.ListAPIView):
    permission_classes = [IsCustomer]
    serializer_class = PackageFavoriteSerializer
    pagination_class = None

    def get_queryset(self):
        return (
            PackageFavorite.objects
            .filter(user=self.request.user)
            .select_related("package", "package__main_destination")
            .prefetch_related("package__categories", "package__departures")
        )


class CustomerPackageSaveView(APIView):
    permission_classes = [IsCustomer]

    def post(self, request, package_id):
        package = generics.get_object_or_404(
            TravelPackage.objects.exclude(group_type="student_group"),
            pk=package_id,
            publication_status="published",
        )
        favorite, created = PackageFavorite.objects.get_or_create(
            user=request.user,
            package=package,
        )
        return Response(
            {"is_saved": True, "favorite_id": favorite.id, "created": created},
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )

    def delete(self, request, package_id):
        deleted, _ = PackageFavorite.objects.filter(
            user=request.user,
            package_id=package_id,
        ).delete()
        if not deleted:
            return Response(
                {"detail": "This package was not in your saved list."},
                status=status.HTTP_404_NOT_FOUND,
            )
        return Response({"is_saved": False}, status=status.HTTP_200_OK)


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

    permission_classes = [IsCustomerOrApprovedTeacher]
    parser_classes = [MultiPartParser, FormParser]
    serializer_class = DepartureCancelSerializer  # unused, file upload only

    def get_booking(self):
        queryset = PackageBooking.objects.select_related("package").filter(
            pk=self.kwargs["pk"],
            user=self.request.user,
        )
        if getattr(self.request.user.profile, "role", "") == "teacher":
            queryset = queryset.filter(package__group_type="student_group")
        return generics.get_object_or_404(queryset)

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

        if booking.booking_status != "pending":
            return Response(
                {"detail": "The letter can only be uploaded or replaced while the booking is awaiting document verification."},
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
    permission_classes = [IsCustomerOrApprovedTeacher]

class CustomerPackageBookingListView(generics.ListAPIView):
    serializer_class = CustomerPackageBookingListSerializer
    permission_classes = [IsCustomerOrApprovedTeacher]

    def get_queryset(self):
        queryset = (
            PackageBooking.objects
            .filter(user=self.request.user)
            .select_related("package", "departure")
            .prefetch_related("travellers")
        )
        if getattr(self.request.user.profile, "role", "") == "teacher":
            queryset = queryset.filter(package__group_type="student_group")
        else:
            queryset = queryset.exclude(package__group_type="student_group")

        booking_status = self.request.query_params.get("status")
        allowed_statuses = {
            "pending", "awaiting_payment", "confirmed",
            "rejected", "cancelled", "completed", "expired",
        }
        if booking_status in allowed_statuses:
            queryset = queryset.filter(booking_status=booking_status)

        if self.request.query_params.get("upcoming") == "true":
            queryset = queryset.filter(
                booking_status="confirmed",
                departure__start_date__gte=timezone.localdate(),
            )

        return queryset.order_by("-booked_at")

class CustomerPackageBookingDetailView(generics.RetrieveAPIView):
    serializer_class = CustomerPackageBookingListSerializer
    permission_classes = [IsCustomerOrApprovedTeacher]

    def get_queryset(self):
        queryset = (
            PackageBooking.objects
            .filter(user=self.request.user)
            .select_related("package", "departure")
            .prefetch_related("travellers", "status_history")
        )
        if getattr(self.request.user.profile, "role", "") == "teacher":
            return queryset.filter(package__group_type="student_group")
        return queryset.exclude(package__group_type="student_group")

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

class ManagerTravellerAttendanceView(APIView):
    """Manager records arrival or no-show for one traveller."""
    permission_classes = [IsManager]

    def patch(self, request, booking_id, traveller_id):
        booking = generics.get_object_or_404(
            PackageBooking.objects.select_related("departure"),
            pk=booking_id,
        )
        traveller = generics.get_object_or_404(
            BookingTraveller,
            pk=traveller_id,
            booking=booking,
        )

        attendance_status = request.data.get("attendance_status")
        allowed = {"not_marked", "arrived", "no_show"}
        if attendance_status not in allowed:
            return Response(
                {"attendance_status": "Choose not_marked, arrived or no_show."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if booking.booking_status != "confirmed":
            return Response(
                {"detail": "Attendance can be recorded only for confirmed bookings."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if booking.departure.start_date > timezone.localdate():
            return Response(
                {"detail": "Attendance can be recorded on or after the departure start date."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        traveller.attendance_status = attendance_status
        if attendance_status == "not_marked":
            traveller.attendance_marked_at = None
            traveller.attendance_marked_by = None
        else:
            traveller.attendance_marked_at = timezone.now()
            traveller.attendance_marked_by = request.user
        traveller.save(update_fields=[
            "attendance_status", "attendance_marked_at", "attendance_marked_by"
        ])

        return Response({
            "id": traveller.id,
            "attendance_status": traveller.attendance_status,
            "attendance_marked_at": traveller.attendance_marked_at,
        })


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

class StudentTripDemoPaymentView(generics.GenericAPIView):
    """Demo payment for normal customer bookings and approved teacher student trips."""

    permission_classes = [IsCustomerOrApprovedTeacher]

    @transaction.atomic
    def post(self, request, pk):
        role = getattr(getattr(request.user, "profile", None), "role", "")
        if role not in {"customer", "teacher"}:
            return Response(
                {"detail": "Only customer and approved teacher accounts can pay for bookings."},
                status=status.HTTP_403_FORBIDDEN,
            )

        booking = (
            PackageBooking.objects
            .select_for_update()
            .select_related("package", "user")
            .filter(pk=pk, user=request.user)
            .first()
        )

        if booking is None:
            return Response(
                {"detail": "Booking not found."},
                status=status.HTTP_404_NOT_FOUND,
            )

        is_student_trip = booking.package.group_type == "student_group"
        if role == "teacher" and not is_student_trip:
            return Response(
                {"detail": "Teacher accounts can pay only for student-trip bookings."},
                status=status.HTTP_403_FORBIDDEN,
            )
        if role == "customer" and is_student_trip:
            return Response(
                {"detail": "Student trips can only be paid for by approved teacher accounts."},
                status=status.HTTP_403_FORBIDDEN,
            )

        if booking.booking_status != "awaiting_payment":
            return Response(
                {"detail": "This booking is not waiting for payment."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if is_student_trip and not hasattr(booking, "proof"):
            return Response(
                {"detail": "The institution authorisation letter is missing."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if booking.demo_payment_completed:
            return Response(
                {"detail": "Payment has already been completed."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        old_status = booking.booking_status
        booking.demo_payment_completed = True
        booking.demo_payment_reference = f"DEMO-{uuid.uuid4().hex[:12].upper()}"
        booking.demo_paid_at = timezone.now()
        booking.booking_status = "confirmed"
        booking.reservation_expires_at = None
        booking.save()

        BookingStatusHistory.objects.create(
            booking=booking,
            old_status=old_status,
            new_status="confirmed",
            changed_by=request.user,
            note=(
                f"Demo payment completed by {role}. "
                f"Reference: {booking.demo_payment_reference}"
            ),
        )

        booking_kind = "student trip" if is_student_trip else "booking"
        create_notification(
            recipient=booking.user,
            booking=booking,
            title=f"{booking_kind.title()} confirmed",
            message=(
                f"Demo payment for {booking.package.name} was successful. "
                f"Your {booking_kind} is confirmed."
            ),
            notification_type="booking_confirmed",
        )

        return Response(
            {
                "message": "Demo payment successful. Your booking is confirmed.",
                "booking_status": booking.booking_status,
                "demo_payment_completed": booking.demo_payment_completed,
                "demo_payment_reference": booking.demo_payment_reference,
                "demo_paid_at": booking.demo_paid_at,
            },
            status=status.HTTP_200_OK,
        )



class CustomerPackageBookingCancelView(generics.GenericAPIView):
    serializer_class = CustomerPackageBookingCancelSerializer
    permission_classes = [IsCustomerOrApprovedTeacher]

    def get_queryset(self):
        queryset = PackageBooking.objects.filter(
            user=self.request.user
        ).select_related("package", "departure")
        if getattr(self.request.user.profile, "role", "") == "teacher":
            return queryset.filter(package__group_type="student_group")
        return queryset.exclude(package__group_type="student_group")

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