from django.core.management.base import BaseCommand
from django.db.models import Sum
from django.utils import timezone

from apps.packages.models import PackageBooking, PackageDeparture
from apps.packages.services import DepartureAlreadyCancelled, cancel_departure


class Command(BaseCommand):
    help = (
        "Cancel group departures that did not reach the package minimum "
        "number of travellers by the booking cutoff."
    )

    def handle(self, *args, **options):
        today = timezone.localdate()

        candidates = (
            PackageDeparture.objects
            .filter(
                package__trip_mode="group",
                package__min_travellers__gt=1,
                start_date__gt=today,
            )
            .exclude(availability_status="cancelled")
            .select_related("package")
        )

        cancelled = 0

        for departure in candidates:
            # Bookings are still open, so more people may join.
            if today <= departure.booking_closes_on:
                continue

            travellers = (
                PackageBooking.objects
                .filter(
                    departure=departure,
                    booking_status__in=PackageBooking.SLOT_HOLDING_STATUSES,
                )
                .aggregate(total=Sum("number_of_travellers"))["total"]
                or 0
            )

            if travellers >= departure.package.min_travellers:
                continue

            try:
                cancel_departure(
                    departure.id,
                    (
                        f"The minimum of {departure.package.min_travellers} "
                        "travellers was not reached."
                    ),
                )
            except DepartureAlreadyCancelled:
                continue

            cancelled += 1

        self.stdout.write(
            self.style.SUCCESS(
                f"{cancelled} departure(s) cancelled for low bookings."
            )
        )
