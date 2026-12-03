from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from apps.notifications.services import create_notification
from apps.packages.models import (
    GuideBooking,
    PackageBooking,
    PackageDeparture,
    BookingStatusHistory,
)


class Command(BaseCommand):
    help = (
        "Expire bookings whose approval or payment window has ended "
        "and release any reserved group seats."
    )

    def handle(self, *args, **options):
        now = timezone.now()

        expired_booking_ids = list(
            PackageBooking.objects.filter(
                booking_status__in=["pending", "awaiting_payment"],
                reservation_expires_at__isnull=False,
                reservation_expires_at__lte=now,
            ).values_list("id", flat=True)
        )

        expired_count = 0

        for booking_id in expired_booking_ids:
            with transaction.atomic():
                try:
                    booking = (
                        PackageBooking.objects
                        .select_for_update()
                        .select_related("package")
                        .get(pk=booking_id)
                    )
                except PackageBooking.DoesNotExist:
                    continue

                # Recheck because another request may have changed it.
                if (
                    booking.booking_status not in ["pending", "awaiting_payment"]
                    or booking.reservation_expires_at is None
                    or booking.reservation_expires_at > timezone.now()
                ):
                    continue

                departure = (
                    PackageDeparture.objects
                    .select_for_update()
                    .get(pk=booking.departure_id)
                )

                old_status = booking.booking_status
                booking.booking_status = "expired"
                booking.save(update_fields=["booking_status", "updated_at"])

                # Release seats unless the departure itself was cancelled.
                if (
                    booking.package.trip_mode == "group"
                    and departure.availability_status != "cancelled"
                ):
                    departure.available_seats = min(
                        departure.total_seats,
                        departure.available_seats
                        + booking.number_of_travellers,
                    )

                    departure.availability_status = (
                        "available"
                        if departure.available_seats > 0
                        else "full"
                    )

                    departure.save(
                        update_fields=[
                            "available_seats",
                            "availability_status",
                        ]
                    )

                BookingStatusHistory.objects.create(
                    booking=booking,
                    old_status=old_status,
                    new_status="expired",
                    changed_by=None,
                    note="Booking automatically expired after the reservation period.",
                )
                create_notification(
                    recipient=booking.user,
                    booking=booking,
                    title="Booking expired",
                    message=(
                        f"Your booking for {booking.package.name} expired "
                        + (
                            "because the payment was not completed in time."
                            if old_status == "awaiting_payment"
                            else "because the reservation period ended."
                        )
                    ),
                    notification_type="booking_expired",
                )

                expired_count += 1

        expired_guide_count = self.expire_guide_bookings()

        self.stdout.write(
            self.style.SUCCESS(
                f"Booking expiry completed. {expired_count} booking(s) and "
                f"{expired_guide_count} guide booking(s) expired."
            )
        )

    def expire_guide_bookings(self):
        """Pending guide bookings that were not answered in time."""
        overdue_ids = list(
            GuideBooking.objects.filter(
                booking_status="pending",
                reservation_expires_at__isnull=False,
                reservation_expires_at__lte=timezone.now(),
            ).values_list("id", flat=True)
        )

        count = 0

        for booking_id in overdue_ids:
            with transaction.atomic():
                try:
                    booking = (
                        GuideBooking.objects
                        .select_for_update()
                        .select_related("guide")
                        .get(pk=booking_id)
                    )
                except GuideBooking.DoesNotExist:
                    continue

                if (
                    booking.booking_status != "pending"
                    or booking.reservation_expires_at is None
                    or booking.reservation_expires_at > timezone.now()
                ):
                    continue

                booking.booking_status = "expired"
                booking.save(update_fields=["booking_status", "updated_at"])

                create_notification(
                    recipient=booking.user,
                    booking=None,
                    title="Guide booking expired",
                    message=(
                        f"Your request for {booking.guide.name} expired "
                        "because it was not confirmed in time."
                    ),
                    notification_type="guide_booking_expired",
                    guide_booking_id=booking.id,
                )

                count += 1

        return count
