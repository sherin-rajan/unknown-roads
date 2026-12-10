from django.http import FileResponse, Http404
from django.shortcuts import get_object_or_404
from django.utils.text import get_valid_filename
from django.db import transaction
from django.utils import timezone
from django.db.models import Count

import mimetypes
import os

from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken

from .models import TeacherApplication
from .permissions import IsCustomer, IsManager, IsTeacher
from .serializers.register import RegisterSerializer, CurrentUserSerializer
from .serializers.profile import CustomerProfileSerializer
from .serializers.password import ChangePasswordSerializer

from apps.packages.models import (
    TravelPackage,
    PackageBooking,
    PackageDeparture,
    PackageEnquiry,
    Guide,
    GuideBooking,
)

from apps.notifications.models import Notification


@api_view(["POST"])
@permission_classes([AllowAny])
def register(request):
    serializer = RegisterSerializer(data=request.data)

    if serializer.is_valid():
        user = serializer.save()

        message = (
            "Teacher application submitted. Your account is pending manager verification."
            if user.profile.role == "teacher"
            else "Your Unknown Roads account has been created successfully."
        )

        return Response({
            "message": message,
            "user": CurrentUserSerializer(user).data,
        }, status=status.HTTP_201_CREATED)

    return Response(
        serializer.errors,
        status=status.HTTP_400_BAD_REQUEST
    )


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def current_user(request):
    serializer = CurrentUserSerializer(request.user)
    return Response(serializer.data)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def logout_view(request):
    refresh_token = request.data.get("refresh")

    if not refresh_token:
        return Response(
            {"error": "Refresh token is required."},
            status=status.HTTP_400_BAD_REQUEST
        )

    try:
        token = RefreshToken(refresh_token)
        token.blacklist()

    except TokenError:
        return Response(
            {"error": "Invalid or expired refresh token."},
            status=status.HTTP_400_BAD_REQUEST
        )

    return Response(
        {"message": "Logout successful."},
        status=status.HTTP_200_OK
    )


@api_view(["GET", "PATCH", "PUT"])
@permission_classes([IsAuthenticated])
def customer_profile(request):
    profile = request.user.profile

    if request.method == "GET":
        serializer = CustomerProfileSerializer(profile)
        return Response(serializer.data)

    serializer = CustomerProfileSerializer(
        profile,
        data=request.data,
        partial=(request.method == "PATCH")
    )

    if serializer.is_valid():
        serializer.save()
        return Response(serializer.data)

    return Response(
        serializer.errors,
        status=status.HTTP_400_BAD_REQUEST
    )


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def change_password(request):
    serializer = ChangePasswordSerializer(data=request.data)

    if not serializer.is_valid():
        return Response(
            serializer.errors,
            status=status.HTTP_400_BAD_REQUEST
        )

    user = request.user

    if not user.check_password(serializer.validated_data["old_password"]):
        return Response(
            {"old_password": ["Your current password is incorrect."]},
            status=status.HTTP_400_BAD_REQUEST
        )

    user.set_password(serializer.validated_data["new_password"])
    user.save()

    return Response(
        {
            "message": "Password changed successfully. Please log in again."
        },
        status=status.HTTP_200_OK
    )


@api_view(["GET"])
@permission_classes([IsAuthenticated, IsCustomer])
def customer_dashboard(request):
    user = request.user
    today = timezone.localdate()

    bookings = PackageBooking.objects.filter(user=user)
    guide_bookings = GuideBooking.objects.filter(user=user)

    return Response({
        "total_bookings": bookings.count(),

        "upcoming_trips": bookings.filter(
            booking_status="confirmed",
            departure__start_date__gte=today
        ).count(),

        "pending_bookings": bookings.filter(
            booking_status="pending"
        ).count(),

        "total_guide_bookings": guide_bookings.count(),

        "upcoming_guide_bookings": guide_bookings.filter(
            booking_status="confirmed",
            start_date__gte=today
        ).count(),

        "total_enquiries": PackageEnquiry.objects.filter(user=user).count(),
    })


@api_view(["GET"])
@permission_classes([IsAuthenticated, IsManager])
def manager_dashboard(request):
    today = timezone.localdate()

    bookings = PackageBooking.objects.select_related(
        "package", "user", "departure"
    )

    # Last six months of booking activity
    monthly_bookings = []

    for offset in range(5, -1, -1):
        month = today.month - offset
        year = today.year

        while month <= 0:
            month += 12
            year -= 1

        total = PackageBooking.objects.filter(
            booked_at__year=year,
            booked_at__month=month
        ).count()

        monthly_bookings.append({
            "month": f"{year}-{month:02d}",
            "total": total,
        })

    # Booking status breakdown
    booking_status_breakdown = list(
        PackageBooking.objects.values("booking_status")
        .annotate(total=Count("id"))
        .order_by("booking_status")
    )

    # Upcoming departures
    departures = PackageDeparture.objects.filter(
        start_date__gte=today
    ).select_related("package").order_by("start_date")[:5]

    upcoming_departures = []

    for departure in departures:
        image = ""

        if departure.package.cover_image:
            image = request.build_absolute_uri(
                departure.package.cover_image.url
            )

        upcoming_departures.append({
            "id": departure.id,
            "package_id": departure.package_id,
            "package_name": departure.package.name,
            "cover_image": image,
            "start_date": departure.start_date,
            "end_date": departure.end_date,
        })

    # Recent bookings
    recent_bookings = []

    for booking in bookings.order_by("-booked_at")[:5]:
        recent_bookings.append({
            "id": booking.id,
            "package_name": booking.package.name,
            "customer": booking.user.username,
            "booking_status": booking.booking_status,
            "departure_start_date": booking.departure.start_date,
            "booked_at": booking.booked_at,
        })

    return Response({
        "total_packages": TravelPackage.objects.count(),

        "published_packages": TravelPackage.objects.filter(
            publication_status="published"
        ).count(),

        "total_bookings": PackageBooking.objects.count(),

        "pending_bookings": PackageBooking.objects.filter(
            booking_status="pending"
        ).count(),

        "new_enquiries": PackageEnquiry.objects.filter(
            status="pending"
        ).count(),

        "total_guides": Guide.objects.count(),

        "pending_teacher_applications": TeacherApplication.objects.filter(
            status="pending"
        ).count(),

        "monthly_bookings": monthly_bookings,
        "booking_status_breakdown": booking_status_breakdown,
        "upcoming_departures": upcoming_departures,
        "recent_bookings": recent_bookings,
    })


@api_view(["GET"])
@permission_classes([IsAuthenticated, IsTeacher])
def teacher_dashboard(request):
    """Return the verified teacher's institute and student-trip overview."""

    user = request.user
    today = timezone.localdate()

    bookings = PackageBooking.objects.filter(
        user=user,
        package__group_type="student_group"
    )

    application = getattr(user, "teacher_application", None)

    return Response({
        "institution_name": application.institution_name if application else "",
        "designation": application.designation if application else "",
        "institution_location": application.institution_location if application else "",

        "total_bookings": bookings.count(),

        "student_trips_booked": bookings.values(
            "package_id"
        ).distinct().count(),

        "upcoming_trips": bookings.filter(
            booking_status="confirmed",
            departure__start_date__gte=today
        ).count(),

        "pending_bookings": bookings.filter(
            booking_status="pending"
        ).count(),

        "unread_notifications": Notification.objects.filter(
            recipient=user,
            is_read=False
        ).count(),
    })


@api_view(["GET"])
@permission_classes([IsAuthenticated, IsManager])
def manager_teacher_applications(request):
    """List teacher applications for manager review. Defaults to pending."""

    selected_status = request.query_params.get("status", "pending")

    valid_statuses = {
        choice[0] for choice in TeacherApplication.Status.choices
    }

    if selected_status not in valid_statuses and selected_status != "all":
        return Response(
            {"status": ["Choose pending, approved, rejected or all."]},
            status=status.HTTP_400_BAD_REQUEST,
        )

    applications = TeacherApplication.objects.select_related(
        "user", "reviewed_by"
    ).order_by("created_at")

    if selected_status != "all":
        applications = applications.filter(status=selected_status)

    data = []

    for application in applications:
        user = application.user

        data.append({
            "id": application.id,
            "username": user.username,
            "first_name": user.first_name,
            "last_name": user.last_name,
            "email": user.email,
            "institution_name": application.institution_name,
            "designation": application.designation,
            "institution_location": application.institution_location,
            "status": application.status,
            "rejection_reason": application.rejection_reason,
            "created_at": application.created_at,
            "reviewed_at": application.reviewed_at,
            "reviewed_by": (
                application.reviewed_by.username
                if application.reviewed_by else None
            ),
        })

    return Response(data)


@api_view(["GET"])
@permission_classes([IsAuthenticated, IsManager])
def manager_teacher_application_document(request, application_id):
    """Stream a private teacher proof document only to an authenticated manager."""

    application = get_object_or_404(
        TeacherApplication,
        pk=application_id
    )

    if not application.proof_document:
        raise Http404("Verification document not found.")

    try:
        document = application.proof_document.open("rb")
    except (FileNotFoundError, OSError):
        raise Http404("Verification document is unavailable.")

    filename = (
        get_valid_filename(os.path.basename(application.proof_document.name))
        or "teacher-proof"
    )

    content_type, _ = mimetypes.guess_type(filename)

    response = FileResponse(
        document,
        as_attachment=True,
        filename=filename,
        content_type=content_type or "application/octet-stream",
    )

    response["Cache-Control"] = "private, no-store"
    response["X-Content-Type-Options"] = "nosniff"

    return response


@api_view(["PATCH"])
@permission_classes([IsAuthenticated, IsManager])
@transaction.atomic
def review_teacher_application(request, application_id):
    """Approve or reject a pending teacher application."""

    application = get_object_or_404(
        TeacherApplication.objects.select_for_update().select_related("user"),
        pk=application_id,
    )

    if application.status != TeacherApplication.Status.PENDING:
        return Response(
            {"detail": "This application has already been reviewed."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    action = request.data.get("action")

    if action not in ("approve", "reject"):
        return Response(
            {"action": ["Choose approve or reject."]},
            status=status.HTTP_400_BAD_REQUEST,
        )

    rejection_reason = str(
        request.data.get("rejection_reason", "")
    ).strip()

    if action == "reject" and not rejection_reason:
        return Response(
            {"rejection_reason": ["Please provide a reason for rejection."]},
            status=status.HTTP_400_BAD_REQUEST,
        )

    application.status = (
        TeacherApplication.Status.APPROVED
        if action == "approve"
        else TeacherApplication.Status.REJECTED
    )

    application.rejection_reason = (
        rejection_reason if action == "reject" else ""
    )

    application.reviewed_at = timezone.now()
    application.reviewed_by = request.user

    application.save(
        update_fields=[
            "status",
            "rejection_reason",
            "reviewed_at",
            "reviewed_by",
        ]
    )

    return Response({
        "message": (
            "Teacher application approved."
            if action == "approve"
            else "Teacher application rejected."
        ),
        "id": application.id,
        "status": application.status,
        "rejection_reason": application.rejection_reason,
    }, status=status.HTTP_200_OK)
