from django.db import transaction

from apps.notifications.services import create_notification

from .models import BookingStatusHistory, PackageBooking, PackageDeparture


class DepartureAlreadyCancelled(Exception):
    pass


def cancel_departure(departure_id, reason, changed_by=None):
    """
    Cancel a departure and every booking that still holds a seat or slot.

    Returns the number of bookings that were cancelled. Customers are
    notified and each change is written to the booking history.
    """
    with transaction.atomic():
        departure = (
            PackageDeparture.objects
            .select_for_update()
            .select_related("package")
            .get(pk=departure_id)
        )

        if departure.availability_status == "cancelled":
            raise DepartureAlreadyCancelled()

        bookings = list(
            PackageBooking.objects
            .select_for_update()
            .select_related("package", "user")
            .filter(
                departure=departure,
                booking_status__in=PackageBooking.SLOT_HOLDING_STATUSES,
            )
        )

        departure.availability_status = "cancelled"
        departure.cancellation_reason = reason
        departure.save()

        for booking in bookings:
            old_status = booking.booking_status
            booking.booking_status = "cancelled"
            booking.save()

            BookingStatusHistory.objects.create(
                booking=booking,
                old_status=old_status,
                new_status="cancelled",
                changed_by=changed_by,
                note=f"Departure cancelled: {reason}",
            )

            create_notification(
                recipient=booking.user,
                booking=booking,
                title="Departure cancelled",
                message=(
                    f"The departure of {booking.package.name} starting on "
                    f"{departure.start_date} has been cancelled. "
                    f"Reason: {reason} "
                    "If you have paid, you will be refunded in full."
                ),
                notification_type="departure_cancelled",
            )

        return len(bookings)
