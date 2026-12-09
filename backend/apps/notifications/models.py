from django.conf import settings
from django.db import models


class Notification(models.Model):

    NOTIFICATION_TYPES = [
        ("new_booking", "New Booking"),
        ("booking_awaiting_payment", "Booking Awaiting Payment"),
        ("booking_confirmed", "Booking Confirmed"),
        ("booking_rejected", "Booking Rejected"),
        ("booking_cancelled", "Booking Cancelled"),
        ("customer_cancelled", "Customer Cancelled Booking"),
        ("booking_expired", "Booking Expired"),
        ("departure_cancelled", "Departure Cancelled"),
        ("guide_booking_new", "New Guide Booking"),
        ("guide_booking_confirmed", "Guide Booking Confirmed"),
        ("guide_booking_rejected", "Guide Booking Rejected"),
        ("guide_booking_cancelled", "Guide Booking Cancelled"),
        ("guide_booking_customer_cancelled", "Customer Cancelled Guide Booking"),
        ("guide_booking_expired", "Guide Booking Expired"),
        ("guide_booking_completed", "Guide Booking Completed"),
        ("saved_package_deadline_7d", "Saved Package Booking Deadline - 7 Days"),
        ("saved_package_deadline_1d", "Saved Package Booking Deadline - 1 Day"),
    ]

    recipient = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="notifications"
    )

    booking = models.ForeignKey(
        "packages.PackageBooking",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="notifications"
    )

    # Set for guide bookings (a plain number, not a link).
    guide_booking_id = models.PositiveIntegerField(null=True, blank=True)

    package = models.ForeignKey(
        "packages.TravelPackage",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="notifications",
    )
    departure = models.ForeignKey(
        "packages.PackageDeparture",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="notifications",
    )

    title = models.CharField(max_length=200)
    message = models.TextField()

    notification_type = models.CharField(
        max_length=40,
        choices=NOTIFICATION_TYPES
    )

    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["recipient", "is_read"]),
        ]

    def __str__(self):
        return f"{self.recipient.username} - {self.title}"