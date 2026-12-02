from decimal import Decimal
import uuid

from django.db import models
from django.contrib.auth.models import User
from django.core.exceptions import ValidationError
from django.core.validators import MaxValueValidator, MinValueValidator
from django.utils import timezone

from apps.destinations.models import Destination


class PackageCategory(models.Model):
    name = models.CharField(max_length=100, unique=True)
    description = models.TextField(blank=True)

    def __str__(self):
        return self.name


class StartPoint(models.Model):
    """A place where trips begin or end, such as a gateway airport or station."""

    TYPE_CHOICES = [
        ("airport", "Airport"),
        ("railway", "Railway station"),
        ("bus", "Bus station"),
        ("city", "City meeting point"),
    ]

    name = models.CharField(max_length=150)
    city = models.CharField(max_length=100)
    state = models.CharField(max_length=100, blank=True)
    point_type = models.CharField(
        max_length=20,
        choices=TYPE_CHOICES,
        default="city"
    )
    code = models.CharField(
        max_length=10,
        blank=True,
        help_text="Airport or station code, for example GAU."
    )
    notes = models.TextField(
        blank=True,
        help_text="Meeting instructions and landmarks."
    )
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["city", "name"]

    def __str__(self):
        return f"{self.name} ({self.city})"


class TravelPackage(models.Model):

    TRIP_MODE_CHOICES = [
        ("private", "Private"),
        ("group", "Group"),
    ]

    GROUP_TYPE_CHOICES = [
        ("student_group", "Student Group"),
        ("open_group", "Open Group"),
    ]

    STATUS_CHOICES = [
        ("upcoming", "Upcoming"),
        ("scheduled", "Scheduled"),
        ("closed", "Closed"),
    ]

    PUBLICATION_STATUS_CHOICES = [
        ("draft", "Draft"),
        ("published", "Published"),
    ]

    DIFFICULTY_CHOICES = [
        ("easy", "Easy"),
        ("moderate", "Moderate"),
        ("challenging", "Challenging"),
    ]

    name = models.CharField(max_length=200)
    description = models.TextField()
    cancellation_days_before = models.PositiveIntegerField(
        default=7,
        validators=[MinValueValidator(1)],
        help_text="Minimum number of days before departure when customers can cancel."
    )

    main_destination = models.ForeignKey(
        Destination,
        on_delete=models.PROTECT,
        related_name="travel_packages"
    )

    categories = models.ManyToManyField(
        PackageCategory,
        related_name="packages",
        blank=True
    )

    trip_mode = models.CharField(
        max_length=20,
        choices=TRIP_MODE_CHOICES
    )

    group_type = models.CharField(
        max_length=20,
        choices=GROUP_TYPE_CHOICES,
        blank=True
    )

    # Kept temporarily to preserve existing package records.
    # New bookings will select their traveller type at booking time.
    traveller_type = models.CharField(
        max_length=20,
        choices=[
            ("solo", "Solo"),
            ("couple", "Couple"),
            ("family", "Family"),
        ],
        blank=True,
        default=""
    )

    duration_days = models.PositiveIntegerField(
        validators=[MinValueValidator(1)]
    )

    duration_nights = models.PositiveIntegerField(
        validators=[MinValueValidator(0)]
    )

    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default="upcoming"
    )

    publication_status = models.CharField(
        max_length=20,
        choices=PUBLICATION_STATUS_CHOICES,
        default="draft"
    )

    cover_image = models.ImageField(
        upload_to="packages/",
        blank=True,
        null=True
    )

    # ----- Where the trip starts and ends -----
    start_point = models.ForeignKey(
        "StartPoint",
        on_delete=models.PROTECT,
        related_name="starting_packages",
        blank=True,
        null=True
    )
    end_point = models.ForeignKey(
        "StartPoint",
        on_delete=models.PROTECT,
        related_name="ending_packages",
        blank=True,
        null=True
    )

    # ----- Package content shown on the package page -----
    highlights = models.TextField(
        blank=True,
        help_text="Key highlights, one per line."
    )
    inclusions = models.TextField(
        blank=True,
        help_text="What is included, one item per line."
    )
    exclusions = models.TextField(
        blank=True,
        help_text="What is not included, one item per line."
    )
    difficulty = models.CharField(
        max_length=20,
        choices=DIFFICULTY_CHOICES,
        blank=True
    )

    # ----- Booking rules -----
    booking_cutoff_days = models.PositiveIntegerField(
        default=15,
        help_text="Bookings close this many days before departure."
    )
    min_travellers = models.PositiveIntegerField(
        default=1,
        validators=[MinValueValidator(1)],
        help_text="Minimum travellers needed for a group departure to run."
    )
    min_age = models.PositiveIntegerField(
        blank=True,
        null=True,
        help_text="Youngest allowed traveller (leave empty for no limit)."
    )
    max_age = models.PositiveIntegerField(
        blank=True,
        null=True,
        help_text="Oldest allowed traveller (leave empty for no limit)."
    )
    students_per_teacher = models.PositiveIntegerField(
        default=10,
        validators=[MinValueValidator(1)],
        help_text="Student trips: one teacher is required for every this many students."
    )
    refund_percent = models.PositiveSmallIntegerField(
        default=100,
        validators=[MaxValueValidator(100)],
        help_text="Refund percentage when a customer cancels before the deadline."
    )

    # ----- Icebreaker meetup (stranger trips) -----
    icebreaker_enabled = models.BooleanField(
        default=False,
        help_text="Stranger trips only: highlight the icebreaker meetup."
    )
    icebreaker_minutes = models.PositiveIntegerField(
        default=30,
        validators=[MinValueValidator(5)],
        help_text="Length of the icebreaker meetup in minutes."
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def clean(self):
        super().clean()

        if self.trip_mode == "private" and self.group_type:
            raise ValidationError({
                "group_type": "Private packages cannot have a group type."
            })

        if self.trip_mode == "group" and not self.group_type:
            raise ValidationError({
                "group_type": "Please select Student Group or Open Group."
            })

        if (
            self.duration_days is not None
            and self.duration_nights is not None
            and self.duration_nights >= self.duration_days
        ):
            raise ValidationError({
                "duration_nights": "Nights must be fewer than days."
            })

        if (
            self.min_age is not None
            and self.max_age is not None
            and self.min_age > self.max_age
        ):
            raise ValidationError({
                "min_age": "Minimum age cannot be higher than maximum age."
            })

        if self.icebreaker_enabled and not (
            self.trip_mode == "group" and self.group_type == "open_group"
        ):
            raise ValidationError({
                "icebreaker_enabled": (
                    "The icebreaker meetup is only for stranger "
                    "(open group) trips."
                )
            })

    def save(self, *args, **kwargs):
        self.full_clean()
        super().save(*args, **kwargs)

    def __str__(self):
        return self.name


class GroupSize(models.Model):
    SIZE_CHOICES = [
        ("small", "Small"),
        ("medium", "Medium"),
        ("large", "Large"),
    ]

    name = models.CharField(
        max_length=20,
        choices=SIZE_CHOICES,
        unique=True
    )

    capacity = models.PositiveIntegerField(
        validators=[MinValueValidator(1)]
    )

    class Meta:
        ordering = ["capacity"]

    def __str__(self):
        return f"{self.get_name_display()} - {self.capacity} seats"


class PackageDay(models.Model):

    STAY_TYPE_CHOICES = [
        ("homestay", "Homestay"),
        ("hotel", "Hotel"),
        ("guesthouse", "Guesthouse"),
        ("camp", "Camp"),
        ("none", "No overnight stay"),
    ]

    package = models.ForeignKey(
        TravelPackage,
        on_delete=models.CASCADE,
        related_name="itinerary_days"
    )

    day_number = models.PositiveIntegerField(
        validators=[MinValueValidator(1)]
    )

    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    activities = models.TextField(blank=True)

    # ----- Day details -----
    overnight_place = models.CharField(
        max_length=150,
        blank=True,
        help_text="Where travellers sleep this night."
    )
    stay_type = models.CharField(
        max_length=20,
        choices=STAY_TYPE_CHOICES,
        blank=True
    )
    breakfast_included = models.BooleanField(default=False)
    lunch_included = models.BooleanField(default=False)
    dinner_included = models.BooleanField(default=False)
    route = models.CharField(
        max_length=200,
        blank=True,
        help_text="For example: Dirang to Tawang."
    )
    distance_km = models.PositiveIntegerField(
        blank=True,
        null=True
    )
    drive_hours = models.DecimalField(
        max_digits=4,
        decimal_places=1,
        blank=True,
        null=True,
        validators=[MinValueValidator(Decimal("0"))],
        help_text="Approximate driving time in hours."
    )
    altitude_m = models.PositiveIntegerField(
        blank=True,
        null=True,
        help_text="Altitude at the overnight stay, in metres."
    )
    image = models.ImageField(
        upload_to="itinerary/",
        blank=True,
        null=True
    )

    class Meta:
        ordering = ["day_number"]
        constraints = [
            models.UniqueConstraint(
                fields=["package", "day_number"],
                name="unique_package_day"
            )
        ]

    def clean(self):
        super().clean()

        if (
            self.package_id
            and self.day_number
            and self.day_number > self.package.duration_days
        ):
            raise ValidationError({
                "day_number": "Day number cannot exceed package duration."
            })

    def save(self, *args, **kwargs):
        self.full_clean()
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.package.name} - Day {self.day_number}"


class PackageDeparture(models.Model):

    AVAILABILITY_CHOICES = [
        ("available", "Available"),
        ("full", "Fully Booked"),
        ("cancelled", "Cancelled"),
    ]

    package = models.ForeignKey(
        TravelPackage,
        on_delete=models.CASCADE,
        related_name="departures"
    )

    start_date = models.DateField()
    end_date = models.DateField()

    price_per_person = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        validators=[MinValueValidator(Decimal("0.01"))]
    )

    # Used only for Group departures.
    group_size = models.ForeignKey(
        GroupSize,
        on_delete=models.PROTECT,
        related_name="departures",
        blank=True,
        null=True
    )

    # Capacity is copied from GroupSize when the departure is created.
    # Existing departures keep their original capacity if settings change.
    total_seats = models.PositiveIntegerField(
        blank=True,
        null=True
    )

    available_seats = models.PositiveIntegerField(
        blank=True,
        null=True
    )

    availability_status = models.CharField(
        max_length=20,
        choices=AVAILABILITY_CHOICES,
        default="available"
    )

    # ----- Meeting details -----
    pickup_time = models.TimeField(
        blank=True,
        null=True,
        help_text="Time travellers are picked up on the first day."
    )
    icebreaker_venue = models.CharField(
        max_length=200,
        blank=True,
        help_text="Where the icebreaker meetup happens (if the package has one)."
    )

    # Filled in when a manager cancels the departure.
    cancellation_reason = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["start_date"]
        constraints = [
            models.UniqueConstraint(
                fields=["package", "start_date"],
                name="unique_package_departure_date"
            )
        ]

    def clean(self):
        super().clean()

        if self.end_date and self.start_date and self.end_date < self.start_date:
            raise ValidationError({
                "end_date": "End date cannot be earlier than start date."
            })

        if self.package_id:
            if self.package.trip_mode == "private":
                if self.group_size_id or self.total_seats is not None or self.available_seats is not None:
                    raise ValidationError(
                        "Private departures must not have shared seat capacity."
                    )

            elif self.package.trip_mode == "group":
                if not self.group_size_id:
                    raise ValidationError({
                        "group_size": "Select a group size for Group departures."
                    })

                if self.total_seats is None or self.available_seats is None:
                    raise ValidationError(
                        "Group departures must have total and available seats."
                    )

                if self.available_seats > self.total_seats:
                    raise ValidationError({
                        "available_seats": "Available seats cannot exceed total seats."
                    })

                if self.availability_status == "full" and self.available_seats != 0:
                    raise ValidationError({
                        "availability_status": "A fully booked departure must have zero available seats."
                    })

                if self.available_seats == 0 and self.availability_status == "available":
                    raise ValidationError({
                        "availability_status": "Mark this departure as fully booked."
                    })

    def save(self, *args, **kwargs):
        if (
            not self.pk
            and self.package_id
            and self.package.trip_mode == "group"
            and self.group_size_id
        ):
            self.total_seats = self.group_size.capacity
            self.available_seats = self.group_size.capacity

        self.full_clean()
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.package.name} - {self.start_date}"


class PrivateOption(models.Model):
    """
    One way of booking a private departure: a traveller type with a vehicle,
    its own price and its own limit on how many bookings it accepts.
    """

    TRAVELLER_TYPE_CHOICES = [
        ("solo", "Solo"),
        ("couple", "Couple"),
        ("family", "Family"),
    ]

    VEHICLE_CHOICES = [
        ("two_wheeler", "Two-wheeler"),
        ("auto", "Auto"),
        ("car", "Car"),
    ]

    PRICE_BASIS_CHOICES = [
        ("per_booking", "Per booking"),
        ("per_person", "Per person"),
    ]

    departure = models.ForeignKey(
        PackageDeparture,
        on_delete=models.CASCADE,
        related_name="private_options"
    )
    traveller_type = models.CharField(
        max_length=20,
        choices=TRAVELLER_TYPE_CHOICES
    )
    vehicle = models.CharField(
        max_length=20,
        choices=VEHICLE_CHOICES
    )
    max_bookings = models.PositiveIntegerField(
        validators=[MinValueValidator(1)],
        help_text="How many bookings this option accepts for the departure."
    )
    price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        validators=[MinValueValidator(Decimal("0.01"))]
    )
    price_basis = models.CharField(
        max_length=20,
        choices=PRICE_BASIS_CHOICES,
        default="per_booking",
        help_text="Solo and couple prices are per booking. Family can be per person."
    )
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["traveller_type", "vehicle"]
        constraints = [
            models.UniqueConstraint(
                fields=["departure", "traveller_type", "vehicle"],
                name="unique_private_option_per_departure"
            )
        ]

    def clean(self):
        super().clean()

        if self.departure_id and self.departure.package.trip_mode != "private":
            raise ValidationError({
                "departure": "Private options can only be added to private departures."
            })

        if (
            self.traveller_type in ("solo", "couple")
            and self.price_basis != "per_booking"
        ):
            raise ValidationError({
                "price_basis": "Solo and couple prices must be per booking."
            })

    def save(self, *args, **kwargs):
        self.full_clean()
        super().save(*args, **kwargs)

    def __str__(self):
        return (
            f"{self.get_traveller_type_display()} - "
            f"{self.get_vehicle_display()} ({self.departure})"
        )


class PackageEnquiry(models.Model):

    STATUS_CHOICES = [
        ("pending", "Pending"),
        ("responded", "Responded"),
        ("closed", "Closed"),
    ]

    package = models.ForeignKey(
        TravelPackage,
        on_delete=models.PROTECT,
        related_name="enquiries"
    )

    user = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name="package_enquiries"
    )

    subject = models.CharField(max_length=200)
    message = models.TextField()

    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default="pending"
    )

    admin_response = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.user.username} - {self.package.name}"


class PackageBooking(models.Model):

    TRAVELLER_TYPE_CHOICES = [
        ("solo", "Solo"),
        ("couple", "Couple"),
        ("family", "Family"),
    ]

    BOOKING_STATUS_CHOICES = [
        ("pending", "Pending"),
        ("awaiting_payment", "Awaiting payment"),
        ("confirmed", "Confirmed"),
        ("rejected", "Rejected"),
        ("cancelled", "Cancelled"),
        ("completed", "Completed"),
        ("expired", "Expired"),
    ]

    # Statuses that hold a seat (group) or a private option slot.
    SLOT_HOLDING_STATUSES = ["pending", "awaiting_payment", "confirmed"]

    booking_reference = models.UUIDField(
        default=uuid.uuid4,
        unique=True,
        editable=False
    )

    package = models.ForeignKey(
        TravelPackage,
        on_delete=models.PROTECT,
        related_name="bookings"
    )

    departure = models.ForeignKey(
        PackageDeparture,
        on_delete=models.PROTECT,
        related_name="bookings"
    )

    user = models.ForeignKey(
        User,
        on_delete=models.PROTECT,
        related_name="package_bookings"
    )

    # Only used for Private bookings.
    traveller_type = models.CharField(
        max_length=20,
        choices=TRAVELLER_TYPE_CHOICES,
        blank=True
    )

    # Only used for Private bookings made through a private option.
    private_option = models.ForeignKey(
        PrivateOption,
        on_delete=models.PROTECT,
        related_name="bookings",
        blank=True,
        null=True
    )
    vehicle = models.CharField(
        max_length=20,
        choices=PrivateOption.VEHICLE_CHOICES,
        blank=True
    )
    price_basis = models.CharField(
        max_length=20,
        choices=PrivateOption.PRICE_BASIS_CHOICES,
        blank=True
    )

    number_of_travellers = models.PositiveIntegerField(
        validators=[MinValueValidator(1)]
    )

    price_per_person = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        validators=[MinValueValidator(Decimal("0.01"))]
    )

    total_amount = models.DecimalField(
        max_digits=12,
        decimal_places=2
    )

    booking_status = models.CharField(
        max_length=20,
        choices=BOOKING_STATUS_CHOICES,
        default="pending"
    )

    # Used to release Group seats if a pending booking expires.
    reservation_expires_at = models.DateTimeField(
        blank=True,
        null=True
    )

    booked_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-booked_at"]

    def clean(self):
        super().clean()

        if self.package_id and self.departure_id:
            if self.departure.package_id != self.package_id:
                raise ValidationError({
                    "departure": "This departure does not belong to the selected package."
                })

            if self.package.trip_mode == "private":
                if not self.traveller_type:
                    raise ValidationError({
                        "traveller_type": "Select Solo, Couple or Family."
                    })

                if self.traveller_type == "solo" and self.number_of_travellers != 1:
                    raise ValidationError({
                        "number_of_travellers": "Solo bookings require one traveller."
                    })

                if self.traveller_type == "couple" and self.number_of_travellers != 2:
                    raise ValidationError({
                        "number_of_travellers": "Couple bookings require two travellers."
                    })

                if self.traveller_type == "family" and not 3 <= self.number_of_travellers <= 5:
                    raise ValidationError({
                        "number_of_travellers": "Family bookings allow 3 to 5 travellers."
                    })

            elif self.package.trip_mode == "group" and self.traveller_type:
                raise ValidationError({
                    "traveller_type": "Traveller type is only used for Private bookings."
                })

        if self.private_option_id:
            option = self.private_option

            if option.departure_id != self.departure_id:
                raise ValidationError({
                    "private_option": "This option belongs to a different departure."
                })

            if option.traveller_type != self.traveller_type:
                raise ValidationError({
                    "private_option": "This option is for a different traveller type."
                })

            if option.vehicle != self.vehicle:
                raise ValidationError({
                    "vehicle": "Vehicle does not match the selected option."
                })

        if (
            self.price_per_person is not None
            and self.number_of_travellers is not None
            and self.total_amount is not None
            and not self.private_option_id
        ):
            expected_total = self.price_per_person * self.number_of_travellers

            if self.total_amount != expected_total:
                raise ValidationError({
                    "total_amount": "Total must equal price per person multiplied by travellers."
                })

    def save(self, *args, **kwargs):
        if (
            self.price_per_person is not None
            and self.number_of_travellers
            and not self.private_option_id
        ):
            self.total_amount = self.price_per_person * self.number_of_travellers

        self.full_clean()
        super().save(*args, **kwargs)

    def __str__(self):
        return f"Booking {self.booking_reference}"


class BookingTraveller(models.Model):

    booking = models.ForeignKey(
        PackageBooking,
        on_delete=models.CASCADE,
        related_name="travellers"
    )

    full_name = models.CharField(max_length=200)
    age = models.PositiveIntegerField(
        blank=True,
        null=True
    )

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["id"]

    def __str__(self):
        return f"{self.full_name} - {self.booking.booking_reference}"


class BookingStatusHistory(models.Model):

    booking = models.ForeignKey(
        PackageBooking,
        on_delete=models.CASCADE,
        related_name="status_history"
    )

    old_status = models.CharField(max_length=20, blank=True)
    new_status = models.CharField(max_length=20)

    changed_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        blank=True,
        null=True,
        related_name="booking_status_changes"
    )

    note = models.TextField(blank=True)
    changed_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-changed_at"]

    def __str__(self):
        return f"{self.booking.booking_reference}: {self.new_status}"