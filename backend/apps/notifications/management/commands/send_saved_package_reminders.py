from datetime import timedelta

from django.core.management.base import BaseCommand
from django.utils import timezone

from apps.packages.models import PackageFavorite, PackageBooking
from apps.notifications.models import Notification


class Command(BaseCommand):
    help = "Create in-app reminders for saved packages approaching their booking deadline."

    def handle(self, *args, **options):
        today = timezone.localdate()
        created = 0

        reminder_windows = [
            (7, "saved_package_deadline_7d", "Booking closes in 7 days"),
            (1, "saved_package_deadline_1d", "Last day to book is tomorrow"),
        ]

        favorites = (
            PackageFavorite.objects
            .select_related("user", "package")
            .filter(package__publication_status="published")
        )

        for days_left, notification_type, title in reminder_windows:
            target_date = today + timedelta(days=days_left)

            for favorite in favorites.iterator():
                departures = favorite.package.departures.filter(
                    start_date__gt=today,
                    availability_status="available",
                ).select_related("package")

                for departure in departures:
                    if departure.booking_closes_on != target_date:
                        continue

                    already_booked = PackageBooking.objects.filter(
                        user=favorite.user,
                        departure=departure,
                        booking_status__in=PackageBooking.SLOT_HOLDING_STATUSES,
                    ).exists()
                    if already_booked:
                        continue

                    duplicate = Notification.objects.filter(
                        recipient=favorite.user,
                        departure=departure,
                        notification_type=notification_type,
                    ).exists()
                    if duplicate:
                        continue

                    Notification.objects.create(
                        recipient=favorite.user,
                        package=favorite.package,
                        departure=departure,
                        title=title,
                        message=(
                            f"{favorite.package.name}: booking for the "
                            f"{departure.start_date:%d %b %Y} departure closes "
                            f"on {departure.booking_closes_on:%d %b %Y}. "
                            "Book before the deadline if you are interested."
                        ),
                        notification_type=notification_type,
                    )
                    created += 1

        self.stdout.write(
            self.style.SUCCESS(f"Created {created} saved-package reminder(s).")
        )
