from rest_framework import serializers
import math
from datetime import timedelta
from decimal import Decimal
from django.db.models import Count
from django.db import transaction
from django.utils import timezone
from apps.notifications.services import notify_managers

from .guide_serializers import DepartureGuideSerializer, check_guide_assignment
from .models import (
    PackageCategory,
    TravelPackage,
    PackageDay,
    PackageDeparture,
    GroupSize,
    PackageEnquiry,
    PackageBooking,
    BookingTraveller,
    BookingStatusHistory,
    PrivateOption,
    StartPoint,
    PackageFavorite,
)


class StartPointSerializer(serializers.ModelSerializer):
    class Meta:
        model = StartPoint
        fields = [
            "id",
            "name",
            "city",
            "state",
            "point_type",
            "code",
            "notes",
            "is_active",
        ]
        read_only_fields = ["id"]


class PackageCategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = PackageCategory
        fields = ["id", "name", "description"]


class PackageDaySerializer(serializers.ModelSerializer):
    class Meta:
        model = PackageDay
        fields = [
            "id",
            "day_number",
            "title",
            "description",
            "activities",
            "overnight_place",
            "stay_type",
            "breakfast_included",
            "lunch_included",
            "dinner_included",
            "route",
            "distance_km",
            "drive_hours",
            "altitude_m",
            "image",
        ]


class PackageDepartureSerializer(serializers.ModelSerializer):
    group_size_name = serializers.CharField(
        source="group_size.get_name_display",
        read_only=True,
    )
    private_options = serializers.SerializerMethodField()
    booking_closes_on = serializers.SerializerMethodField()
    is_booking_open = serializers.SerializerMethodField()
    guide = DepartureGuideSerializer(read_only=True)

    class Meta:
        model = PackageDeparture
        fields = [
            "id",
            "start_date",
            "end_date",
            "price_per_person",
            "group_size",
            "group_size_name",
            "total_seats",
            "available_seats",
            "availability_status",
            "pickup_time",
            "icebreaker_venue",
            "private_options",
            "booking_deadline",
            "booking_closes_on",
            "is_booking_open",
            "guide",
        ]

    def get_booking_closes_on(self, obj):
        return obj.booking_closes_on

    def get_is_booking_open(self, obj):
        return obj.is_booking_open

    def get_private_options(self, obj):
        options = list(obj.private_options.filter(is_active=True))

        if not options:
            return []

        taken = {
            row["private_option"]: row["total"]
            for row in PackageBooking.objects.filter(
                private_option__departure=obj,
                booking_status__in=PackageBooking.SLOT_HOLDING_STATUSES,
            ).values("private_option").annotate(total=Count("id"))
        }

        return [
            {
                "id": option.id,
                "traveller_type": option.traveller_type,
                "vehicle": option.vehicle,
                "price": str(option.price),
                "price_basis": option.price_basis,
                "max_bookings": option.max_bookings,
                "slots_left": max(
                    0, option.max_bookings - taken.get(option.id, 0)
                ),
            }
            for option in options
        ]


class TravelPackageListSerializer(serializers.ModelSerializer):
    main_destination_name = serializers.CharField(
        source="main_destination.name",
        read_only=True,
    )
    categories = PackageCategorySerializer(many=True, read_only=True)
    starting_price = serializers.SerializerMethodField()
    next_departure_date = serializers.SerializerMethodField()
    is_saved = serializers.SerializerMethodField()

    def _open_departures(self, obj):
        today = timezone.localdate()

        return [
            departure
            for departure in obj.departures.all()
            if departure.start_date > today
            and departure.availability_status != "cancelled"
            and departure.is_booking_open
        ]

    def get_next_departure_date(self, obj):
        dates = [d.start_date for d in self._open_departures(obj)]
        return min(dates) if dates else None

    def get_is_saved(self, obj):
        request = self.context.get("request")
        user = getattr(request, "user", None)
        if not user or not user.is_authenticated:
            return False
        return obj.saved_by.filter(user=user).exists()

    def get_starting_price(self, obj):
        prices = []

        for departure in self._open_departures(obj):
            options = [
                option
                for option in departure.private_options.all()
                if option.is_active
            ]

            if obj.trip_mode == "private" and options:
                prices.extend(option.price for option in options)
            elif departure.price_per_person is not None:
                prices.append(departure.price_per_person)

        return str(min(prices)) if prices else None

    class Meta:
        model = TravelPackage
        fields = [
            "id",
            "name",
            "trip_mode",
            "group_type",
            "main_destination",
            "main_destination_name",
            "categories",
            "duration_days",
            "duration_nights",
            "status",
            "publication_status",
            "cover_image",
            "difficulty",
            "icebreaker_enabled",
            "starting_price",
            "next_departure_date",
            "is_saved",
        ]


class TravelPackageDetailSerializer(TravelPackageListSerializer):
    itinerary = PackageDaySerializer(
        source="itinerary_days",
        many=True,
        read_only=True,
    )
    departures = serializers.SerializerMethodField()
    destination_info = serializers.SerializerMethodField()
    start_point = StartPointSerializer(read_only=True)
    end_point = StartPointSerializer(read_only=True)

    class Meta(TravelPackageListSerializer.Meta):
        fields = TravelPackageListSerializer.Meta.fields + [
            "description",
            "highlights",
            "inclusions",
            "exclusions",
            "cancellation_days_before",
            "refund_percent",
            "booking_cutoff_days",
            "min_travellers",
            "min_age",
            "max_age",
            "students_per_teacher",
            "icebreaker_minutes",
            "destination_info",
            "start_point",
            "end_point",
            "itinerary",
            "departures",
        ]

    def get_destination_info(self, obj):
        destination = obj.main_destination

        return {
            "best_season": destination.best_season,
            "altitude_m": destination.altitude_m,
            "permit_info": destination.permit_info,
            "how_to_reach": destination.how_to_reach,
            "safety_notes": destination.safety_notes,
        }

    def get_departures(self, obj):
        departures = (
            obj.departures
            .filter(start_date__gt=timezone.localdate())
            .exclude(availability_status="cancelled")
            .order_by("start_date")
        )
        return PackageDepartureSerializer(
            departures,
            many=True,
        ).data

class ManagerTravelPackageSerializer(serializers.ModelSerializer):
    categories = PackageCategorySerializer(many=True, read_only=True)
    main_destination_name = serializers.CharField(source="main_destination.name", read_only=True)

    category_ids = serializers.PrimaryKeyRelatedField(
        queryset=PackageCategory.objects.all(),
        source="categories",
        many=True,
        write_only=True,
        required=False,
    )

    class Meta:
        model = TravelPackage
        fields = [
            "id",
            "name",
            "description",
            "cancellation_days_before",
            "main_destination",
            "main_destination_name",
            "categories",
            "category_ids",
            "trip_mode",
            "group_type",
            "duration_days",
            "duration_nights",
            "status",
            "publication_status",
            "cover_image",
            "highlights",
            "inclusions",
            "exclusions",
            "difficulty",
            "booking_cutoff_days",
            "min_travellers",
            "min_age",
            "max_age",
            "students_per_teacher",
            "refund_percent",
            "icebreaker_enabled",
            "icebreaker_minutes",
            "start_point",
            "end_point",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]

class ManagerPackageDaySerializer(serializers.ModelSerializer):

    class Meta:
        model = PackageDay
        fields = [
            "id",
            "day_number",
            "title",
            "description",
            "activities",
            "overnight_place",
            "stay_type",
            "breakfast_included",
            "lunch_included",
            "dinner_included",
            "route",
            "distance_km",
            "drive_hours",
            "altitude_m",
            "image",
        ]
        read_only_fields = ["id"]

    def validate_day_number(self, value):
        package = self.context["package"]

        if value > package.duration_days:
            raise serializers.ValidationError(
                f"Day number cannot exceed package duration "
                f"({package.duration_days} days)."
            )

        existing_days = PackageDay.objects.filter(
            package=package,
            day_number=value,
        )

        if self.instance:
            existing_days = existing_days.exclude(pk=self.instance.pk)

        if existing_days.exists():
            raise serializers.ValidationError(
                "An itinerary already exists for this day."
            )

        return value

class ManagerPackageDepartureSerializer(serializers.ModelSerializer):
    group_size_name = serializers.CharField(
        source="group_size.get_name_display",
        read_only=True,
    )

    class Meta:
        model = PackageDeparture
        fields = [
            "id",
            "start_date",
            "end_date",
            "booking_deadline",
            "price_per_person",
            "group_size",
            "group_size_name",
            "total_seats",
            "available_seats",
            "availability_status",
            "pickup_time",
            "icebreaker_venue",
            "cancellation_reason",
            "guide",
        ]
        read_only_fields = [
            "id",
            "total_seats",
            "available_seats",
        ]

    def validate(self, attrs):
        package = self.context["package"]

        start_date = attrs.get(
            "start_date",
            self.instance.start_date if self.instance else None,
        )
        end_date = attrs.get(
            "end_date",
            self.instance.end_date if self.instance else None,
        )

        if start_date and end_date and end_date < start_date:
            raise serializers.ValidationError(
                "End date cannot be earlier than start date."
            )

        booking_deadline = attrs.get(
            "booking_deadline",
            self.instance.booking_deadline if self.instance else None,
        )
        if booking_deadline and start_date and booking_deadline > start_date:
            raise serializers.ValidationError({
                "booking_deadline": "Booking deadline cannot be later than the departure start date."
            })

        group_size = attrs.get(
            "group_size",
            self.instance.group_size if self.instance else None,
        )

        if package.trip_mode == "private" and group_size is not None:
            raise serializers.ValidationError(
                "Private departures cannot have a group size."
            )

        if package.trip_mode == "group" and group_size is None:
            raise serializers.ValidationError(
                "Select a group size for Group departures."
            )

        guide = attrs.get(
            "guide",
            self.instance.guide if self.instance else None,
        )
        already_cancelled = (
            self.instance is not None
            and self.instance.availability_status == "cancelled"
        )

        if guide is not None and not already_cancelled:
            check_guide_assignment(
                guide,
                package,
                start_date,
                end_date,
                departure_id=self.instance.pk if self.instance else None,
            )

        if self.instance is not None:
            new_availability = attrs.get("availability_status")

            if (
                new_availability == "cancelled"
                and self.instance.availability_status != "cancelled"
            ):
                raise serializers.ValidationError({
                    "availability_status": (
                        "Use the cancel endpoint so bookings are cancelled "
                        "and customers are notified."
                    )
                })

            has_active_bookings = self.instance.bookings.filter(
                booking_status__in=PackageBooking.SLOT_HOLDING_STATUSES
            ).exists()

            if has_active_bookings:
                for field in ("start_date", "end_date", "group_size"):
                    if (
                        field in attrs
                        and attrs[field] != getattr(self.instance, field)
                    ):
                        raise serializers.ValidationError({
                            field: (
                                "This cannot change while the departure has "
                                "active bookings. Cancel the departure and "
                                "create a new one instead."
                            )
                        })

        return attrs

    def update(self, instance, validated_data):
        new_size = validated_data.get("group_size")
        size_changed = new_size is not None and new_size != instance.group_size

        instance = super().update(instance, validated_data)

        # Seats follow the group size (only possible with no active bookings).
        if size_changed:
            instance.total_seats = new_size.capacity
            instance.available_seats = new_size.capacity

            if instance.availability_status != "cancelled":
                instance.availability_status = "available"

            instance.save()

        return instance

class ManagerPrivateOptionSerializer(serializers.ModelSerializer):
    class Meta:
        model = PrivateOption
        fields = [
            "id",
            "traveller_type",
            "vehicle",
            "max_bookings",
            "price",
            "price_basis",
            "is_active",
        ]
        read_only_fields = ["id"]

    def _value(self, attrs, name, default=None):
        if name in attrs:
            return attrs[name]

        if self.instance is not None:
            return getattr(self.instance, name)

        return default

    def validate(self, attrs):
        departure = self.context["departure"]

        if departure.package.trip_mode != "private":
            raise serializers.ValidationError(
                "Private options can only be added to private departures."
            )

        traveller_type = self._value(attrs, "traveller_type")
        vehicle = self._value(attrs, "vehicle")
        price_basis = self._value(attrs, "price_basis", "per_booking")

        if traveller_type in ("solo", "couple") and price_basis != "per_booking":
            raise serializers.ValidationError({
                "price_basis": "Solo and couple prices must be per booking."
            })

        if self.instance is not None and self.instance.bookings.exists():
            if (
                traveller_type != self.instance.traveller_type
                or vehicle != self.instance.vehicle
            ):
                raise serializers.ValidationError(
                    "This option already has bookings, so its traveller type "
                    "and vehicle cannot change. Mark it inactive and add a "
                    "new option instead."
                )

        duplicates = PrivateOption.objects.filter(
            departure=departure,
            traveller_type=traveller_type,
            vehicle=vehicle,
        )

        if self.instance is not None:
            duplicates = duplicates.exclude(pk=self.instance.pk)

        if duplicates.exists():
            raise serializers.ValidationError(
                "This departure already has an option for that traveller "
                "type and vehicle."
            )

        return attrs


class GroupSizeSerializer(serializers.ModelSerializer):
    class Meta:
        model = GroupSize
        fields = ["id", "name", "capacity"]

class PackageEnquiryCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = PackageEnquiry
        fields = [
            "id",
            "subject",
            "message",
            "created_at",
        ]
        read_only_fields = ["id", "created_at"]


class ManagerPackageEnquirySerializer(serializers.ModelSerializer):
    customer_username = serializers.CharField(
        source="user.username",
        read_only=True,
    )
    customer_email = serializers.EmailField(
        source="user.email",
        read_only=True,
    )
    package_name = serializers.CharField(
        source="package.name",
        read_only=True,
    )

    class Meta:
        model = PackageEnquiry
        fields = [
            "id",
            "package",
            "package_name",
            "user",
            "customer_username",
            "customer_email",
            "subject",
            "message",
            "status",
            "admin_response",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "package",
            "user",
            "created_at",
            "updated_at",
        ]

class CustomerPackageEnquirySerializer(serializers.ModelSerializer):
    package_name = serializers.CharField(
        source="package.name",
        read_only=True,
    )

    class Meta:
        model = PackageEnquiry
        fields = [
            "id",
            "package",
            "package_name",
            "subject",
            "message",
            "status",
            "admin_response",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields

class BookingTravellerSerializer(serializers.ModelSerializer):
    class Meta:
        model = BookingTraveller
        fields = [
            "id",
            "full_name",
            "age",
            "role",
            "guardian_name",
            "guardian_phone",
            "guardian_consent",
            "attendance_status",
            "attendance_marked_at",
        ]
        read_only_fields = ["id", "attendance_status", "attendance_marked_at"]
        extra_kwargs = {
            "age": {"required": False, "allow_null": True}
        }


class CustomerPackageBookingSerializer(serializers.ModelSerializer):
    travellers = BookingTravellerSerializer(many=True)

    terms_accepted = serializers.BooleanField(
        write_only=True,
        required=False,
        default=False
    )
    has_proof = serializers.SerializerMethodField()

    def get_has_proof(self, obj):
        return hasattr(obj, "proof")

    departure = serializers.PrimaryKeyRelatedField(
        queryset=PackageDeparture.objects.select_related("package").all()
    )

    class Meta:
        model = PackageBooking
        fields = [
            "id",
            "booking_reference",
            "package",
            "departure",
            "terms_accepted",
            "traveller_type",
            "vehicle",
            "price_basis",
            "private_option",
            "institution_name",
            "institution_designation",
            "health_declared",
            "terms_accepted_at",
            "has_proof",
            "number_of_travellers",
            "travellers",
            "price_per_person",
            "total_amount",
            "booking_status",
            "reservation_expires_at",
            "demo_payment_completed",
            "demo_payment_reference",
            "demo_paid_at",
            "booked_at",
        ]

        read_only_fields = [
            "id",
            "booking_reference",
            "package",
            "price_basis",
            "private_option",
            "terms_accepted_at",
            "price_per_person",
            "total_amount",
            "booking_status",
            "reservation_expires_at",
            "booked_at",
        ]

    def validate(self, attrs):
        departure = attrs["departure"]
        package = departure.package

        number = attrs["number_of_travellers"]
        user = self.context["request"].user
        role = getattr(getattr(user, "profile", None), "role", "")

        # Teachers are verified institutional accounts: they can book only
        # student-group packages. Ordinary customers cannot book those trips.
        if role == "teacher":
            application = getattr(user, "teacher_application", None)
            if application is None or application.status != "approved":
                raise serializers.ValidationError("Your teacher account is not approved yet.")
            if package.group_type != "student_group":
                raise serializers.ValidationError("Teacher accounts can book student trips only.")
            attrs["institution_name"] = application.institution_name
            attrs["institution_designation"] = application.designation
        elif role == "customer" and package.group_type == "student_group":
            raise serializers.ValidationError("Student trips can only be booked by approved teacher accounts.")

        traveller_type = attrs.get("traveller_type", "")
        vehicle = attrs.get("vehicle", "")
        travellers = attrs["travellers"]

        if package.status != "scheduled":
            raise serializers.ValidationError(
                "This package is not available for booking."
            )

        if departure.start_date <= timezone.localdate():
            raise serializers.ValidationError(
                "This departure date is no longer available."
            )

        if departure.availability_status != "available":
            raise serializers.ValidationError(
                "This departure is not available."
            )

        if len(travellers) != number:
            raise serializers.ValidationError(
                "Traveller details must match the number of travellers."
            )

        if package.trip_mode == "private":
            valid_types = {
                "solo": 1,
                "couple": 2,
            }

            if traveller_type == "family":
                if not 3 <= number <= 5:
                    raise serializers.ValidationError(
                        "Family bookings allow 3 to 5 travellers."
                    )
            elif traveller_type in valid_types:
                if number != valid_types[traveller_type]:
                    raise serializers.ValidationError(
                        "Traveller count does not match traveller type."
                    )
            else:
                raise serializers.ValidationError(
                    "Select Solo, Couple or Family."
                )

        elif package.trip_mode == "group" and traveller_type:
            raise serializers.ValidationError(
                "Traveller type is not required for Group bookings."
            )

        self._check_booking_rules(attrs, departure, package, travellers)

        if package.trip_mode == "private":
            self._check_private_option(departure, traveller_type, vehicle)
        elif vehicle:
            raise serializers.ValidationError(
                "Vehicle choice is only used for Private bookings."
            )

        return attrs

    @staticmethod
    def _age_on(born, today):
        return today.year - born.year - (
            (today.month, today.day) < (born.month, born.day)
        )

    @staticmethod
    def _needs_health_declaration(package):
        altitude = package.main_destination.altitude_m or 0
        return package.difficulty == "challenging" or altitude >= 3000

    def _check_booking_rules(self, attrs, departure, package, travellers):
        today = timezone.localdate()

        if today > departure.booking_closes_on:
            raise serializers.ValidationError(
                f"Bookings for this departure closed on "
                f"{departure.booking_closes_on}."
            )

        if not attrs.get("terms_accepted"):
            raise serializers.ValidationError(
                "You must accept the terms and the cancellation policy."
            )

        if (
            self._needs_health_declaration(package)
            and not attrs.get("health_declared")
        ):
            raise serializers.ValidationError(
                "A health declaration is required for this trip."
            )

        profile = getattr(self.context["request"].user, "profile", None)
        born = getattr(profile, "date_of_birth", None)

        if born and self._age_on(born, today) < 18:
            raise serializers.ValidationError(
                "You must be 18 or older to make a booking."
            )

        if package.min_age is not None or package.max_age is not None:
            for traveller in travellers:
                age = traveller.get("age")

                if age is None:
                    raise serializers.ValidationError(
                        "Age is required for every traveller on this trip."
                    )

                too_young = package.min_age is not None and age < package.min_age
                too_old = package.max_age is not None and age > package.max_age

                if too_young or too_old:
                    raise serializers.ValidationError(
                        f"{traveller['full_name']} is outside the allowed "
                        "age range for this trip."
                    )

        if package.group_type == "student_group":
            self._check_student_rules(attrs, package, travellers)

    def _check_student_rules(self, attrs, package, travellers):
        if (
            not attrs.get("institution_name")
            or not attrs.get("institution_designation")
        ):
            raise serializers.ValidationError(
                "Student trips need the school or college name and "
                "your designation."
            )

        roles = [traveller.get("role", "") for traveller in travellers]

        if any(role not in ("student", "teacher") for role in roles):
            raise serializers.ValidationError(
                "Mark every traveller as a student or a teacher."
            )

        students = [t for t in travellers if t["role"] == "student"]
        teachers = [t for t in travellers if t["role"] == "teacher"]

        if not students:
            raise serializers.ValidationError(
                "A student trip needs at least one student."
            )

        needed = math.ceil(len(students) / package.students_per_teacher)

        if len(teachers) < needed:
            raise serializers.ValidationError(
                f"This trip needs at least {needed} teacher(s) for "
                f"{len(students)} student(s)."
            )

        for student in students:
            age = student.get("age")

            if age is None:
                raise serializers.ValidationError(
                    f"Age is required for student {student['full_name']}."
                )

            if age < 18 and not (
                student.get("guardian_name")
                and student.get("guardian_phone")
                and student.get("guardian_consent")
            ):
                raise serializers.ValidationError(
                    f"{student['full_name']} is under 18 and needs a "
                    "guardian name, phone number and consent."
                )

    def _check_private_option(self, departure, traveller_type, vehicle):
        options = departure.private_options.all()

        # Departures without options use the older single-price booking.
        if not options.exists():
            if vehicle:
                raise serializers.ValidationError(
                    "This departure has no vehicle options."
                )
            return

        if not vehicle:
            raise serializers.ValidationError("Select a vehicle option.")

        if not options.filter(
            traveller_type=traveller_type,
            vehicle=vehicle,
            is_active=True,
        ).exists():
            raise serializers.ValidationError(
                "That option is not available for this departure."
            )

    def create(self, validated_data):
        travellers_data = validated_data.pop("travellers")
        departure = validated_data.pop("departure")

        with transaction.atomic():

            departure = PackageDeparture.objects.select_for_update().select_related(
                "package"
            ).get(pk=departure.pk)

            package = departure.package
            number = validated_data["number_of_travellers"]

            if package.status != "scheduled":
                raise serializers.ValidationError(
                    "This package is not available for booking."
                )

            if departure.start_date <= timezone.localdate():
                raise serializers.ValidationError(
                    "This departure date is no longer available."
                )

            if departure.availability_status != "available":
                raise serializers.ValidationError(
                    "This departure is not available."
                )

            if timezone.localdate() > departure.booking_closes_on:
                raise serializers.ValidationError(
                    "Bookings for this departure are closed."
                )

            if PackageBooking.objects.filter(
                user=self.context["request"].user,
                departure=departure,
                booking_status__in=PackageBooking.SLOT_HOLDING_STATUSES,
            ).exists():
                raise serializers.ValidationError(
                    "You already have an active booking for this departure."
                )

            if package.trip_mode == "group":
                if departure.available_seats is None:
                    raise serializers.ValidationError(
                        "Group departure capacity is not configured."
                    )

                if departure.available_seats < number:
                    raise serializers.ValidationError(
                        "Not enough seats are available."
                    )

            private_option = None

            if package.trip_mode == "private" and departure.private_options.exists():
                # The departure row is locked, so no other booking for this
                # departure can slip in while we count.
                private_option = (
                    PrivateOption.objects
                    .select_for_update()
                    .filter(
                        departure=departure,
                        traveller_type=validated_data.get("traveller_type", ""),
                        vehicle=validated_data.get("vehicle", ""),
                        is_active=True,
                    )
                    .first()
                )

                if private_option is None:
                    raise serializers.ValidationError(
                        "That option is no longer available."
                    )

                taken = PackageBooking.objects.filter(
                    private_option=private_option,
                    booking_status__in=PackageBooking.SLOT_HOLDING_STATUSES,
                ).count()

                if taken >= private_option.max_bookings:
                    raise serializers.ValidationError(
                        "This option is fully booked for the selected departure."
                    )

            # The server always works out the price.
            if private_option is not None:
                if private_option.price_basis == "per_person":
                    price = private_option.price
                    total = price * number
                else:
                    total = private_option.price
                    price = (total / number).quantize(Decimal("0.01"))
            else:
                price = departure.price_per_person
                total = price * number

            is_student_trip = package.group_type == "student_group"
            initial_status = "pending" if is_student_trip else "awaiting_payment"

            # Normal bookings can pay immediately. Student-trip bookings wait
            # for the institution authorisation letter to be reviewed first.
            expires_at = (
                None if is_student_trip
                else timezone.now() + timedelta(hours=24)
            )

            booking = PackageBooking.objects.create(
                package=package,
                departure=departure,
                user=self.context["request"].user,
                traveller_type=validated_data.get("traveller_type", ""),
                private_option=private_option,
                vehicle=private_option.vehicle if private_option else "",
                price_basis=private_option.price_basis if private_option else "",
                institution_name=validated_data.get("institution_name", ""),
                institution_designation=validated_data.get(
                    "institution_designation", ""
                ),
                health_declared=validated_data.get("health_declared", False),
                terms_accepted_at=timezone.now(),
                number_of_travellers=number,
                price_per_person=price,
                total_amount=total,
                booking_status=initial_status,
                reservation_expires_at=expires_at,
            )

            BookingTraveller.objects.bulk_create([
                BookingTraveller(
                    booking=booking,
                    **traveller
                )
                for traveller in travellers_data
            ])

            BookingStatusHistory.objects.create(
                booking=booking,
                old_status="",
                new_status=initial_status,
                changed_by=self.context["request"].user,
                note=(
                    "Student-trip booking submitted; institution authorisation "
                    "letter review is required."
                    if is_student_trip
                    else "Normal booking submitted; payment is required."
                ),
            )

            if package.trip_mode == "group":
                departure.available_seats -= number

                if departure.available_seats == 0:
                    departure.availability_status = "full"

                departure.save()

            notify_managers(
                booking=booking,
                title="New package booking",
                message=(
                    f"{booking.user.username} submitted a booking "
                    f"for {package.name}."
                ),
                notification_type="new_booking",
            )

            return booking

class CustomerStatusHistorySerializer(serializers.ModelSerializer):
    """What a customer may see of a booking's history (no staff names)."""

    class Meta:
        model = BookingStatusHistory
        fields = ["id", "old_status", "new_status", "note", "changed_at"]
        read_only_fields = fields


class CustomerPackageBookingListSerializer(serializers.ModelSerializer):
    package_name = serializers.CharField(
        source="package.name",
        read_only=True
    )
    group_type = serializers.CharField(source="package.group_type", read_only=True)

    departure_start_date = serializers.DateField(
        source="departure.start_date",
        read_only=True
    )

    departure_end_date = serializers.DateField(
        source="departure.end_date",
        read_only=True
    )

    travellers = BookingTravellerSerializer(
        many=True,
        read_only=True
    )

    status_history = CustomerStatusHistorySerializer(
        many=True,
        read_only=True
    )

    cancellation_deadline = serializers.SerializerMethodField()
    can_cancel = serializers.SerializerMethodField()
    has_proof = serializers.SerializerMethodField()

    def get_has_proof(self, obj):
        return hasattr(obj, "proof")

    class Meta:
        model = PackageBooking
        fields = [
            "id",
            "booking_reference",
            "package",
            "package_name",
            "group_type",
            "departure",
            "departure_start_date",
            "departure_end_date",
            "traveller_type",
            "vehicle",
            "price_basis",
            "private_option",
            "institution_name",
            "institution_designation",
            "health_declared",
            "terms_accepted_at",
            "has_proof",
            "number_of_travellers",
            "travellers",
            "price_per_person",
            "total_amount",
            "booking_status",
            "cancellation_deadline",
            "can_cancel",
            "reservation_expires_at",
            "demo_payment_completed",
            "demo_payment_reference",
            "demo_paid_at",
            "status_history",
            "booked_at",
            "updated_at",
        ]
        read_only_fields = fields

    def get_cancellation_deadline(self, obj):
        return (
            obj.departure.start_date
            - timedelta(days=obj.package.cancellation_days_before)
        )


    def get_can_cancel(self, obj):
        allowed_statuses = ["pending", "awaiting_payment", "confirmed"]

        cancellation_deadline = (
            obj.departure.start_date
            - timedelta(days=obj.package.cancellation_days_before)
        )

        return (
            obj.booking_status in allowed_statuses
            and timezone.localdate() <= cancellation_deadline
        )


class BookingStatusHistorySerializer(serializers.ModelSerializer):
    changed_by_username = serializers.CharField(
        source="changed_by.username",
        read_only=True
    )

    class Meta:
        model = BookingStatusHistory
        fields = [
            "id",
            "old_status",
            "new_status",
            "changed_by",
            "changed_by_username",
            "note",
            "changed_at",
        ]


class ManagerPackageBookingSerializer(serializers.ModelSerializer):
    package_name = serializers.CharField(
        source="package.name",
        read_only=True
    )
    group_type = serializers.CharField(source="package.group_type", read_only=True)

    customer_username = serializers.CharField(
        source="user.username",
        read_only=True
    )

    customer_email = serializers.EmailField(
        source="user.email",
        read_only=True
    )

    departure_start_date = serializers.DateField(
        source="departure.start_date",
        read_only=True
    )

    departure_end_date = serializers.DateField(
        source="departure.end_date",
        read_only=True
    )

    travellers = BookingTravellerSerializer(
        many=True,
        read_only=True
    )

    status_history = BookingStatusHistorySerializer(
        many=True,
        read_only=True
    )
    has_proof = serializers.SerializerMethodField()

    def get_has_proof(self, obj):
        return hasattr(obj, "proof")

    class Meta:
        model = PackageBooking
        fields = [
            "id",
            "booking_reference",
            "package",
            "package_name",
            "group_type",
            "departure",
            "departure_start_date",
            "departure_end_date",
            "user",
            "customer_username",
            "customer_email",
            "traveller_type",
            "vehicle",
            "price_basis",
            "private_option",
            "institution_name",
            "institution_designation",
            "health_declared",
            "terms_accepted_at",
            "has_proof",
            "number_of_travellers",
            "travellers",
            "price_per_person",
            "total_amount",
            "booking_status",
            "reservation_expires_at",
            "demo_payment_completed",
            "demo_payment_reference",
            "demo_paid_at",
            "booked_at",
            "updated_at",
            "status_history",
        ]
        read_only_fields = fields

class ManagerPackageBookingStatusSerializer(serializers.ModelSerializer):
    class Meta:
        model = PackageBooking
        fields = ["booking_status"]

    def validate_booking_status(self, value):
        booking = self.instance
        current_status = booking.booking_status
        is_student_trip = booking.package.group_type == "student_group"

        # Managers review student-trip documents, but never confirm payment.
        # Normal bookings go directly to awaiting_payment at submission, so
        # managers do not approve them either.
        allowed_transitions = {
            "pending": ["awaiting_payment", "rejected", "cancelled"],
            "awaiting_payment": ["cancelled"],
            "confirmed": ["cancelled", "completed"],
            "rejected": [],
            "cancelled": [],
            "completed": [],
            "expired": [],
        }

        if value == "completed":
            if booking.departure.end_date > timezone.localdate():
                raise serializers.ValidationError(
                    "A booking can be completed only after the departure end date."
                )
            if not booking.travellers.filter(attendance_status="arrived").exists():
                raise serializers.ValidationError(
                    "At least one traveller must be marked as arrived before completing this booking."
                )

        if value not in allowed_transitions.get(current_status, []):
            if value == "confirmed":
                raise serializers.ValidationError(
                    "Managers cannot confirm bookings manually. A booking is "
                    "confirmed automatically after successful demo payment."
                )
            if not is_student_trip and current_status == "pending" and value == "awaiting_payment":
                return value  # Allows older pending normal bookings to enter payment.
            raise serializers.ValidationError(
                f"Cannot change booking status from {current_status} to {value}."
            )

        if (
            current_status == "pending"
            and value == "awaiting_payment"
            and is_student_trip
            and not hasattr(booking, "proof")
        ):
            raise serializers.ValidationError(
                "Upload and check the institution authorisation letter before approving this booking."
            )

        return value


class CustomerPackageBookingCancelSerializer(serializers.Serializer):

    def validate(self, attrs):
        booking = self.context["booking"]

        allowed_statuses = ["pending", "awaiting_payment", "confirmed"]

        if booking.booking_status not in allowed_statuses:
            raise serializers.ValidationError(
                "Only pending, awaiting payment or confirmed "
                "bookings can be cancelled."
            )

        cancellation_deadline = (
            booking.departure.start_date
            - timedelta(days=booking.package.cancellation_days_before)
        )

        if timezone.localdate() > cancellation_deadline:
            raise serializers.ValidationError(
                f"This booking can only be cancelled up to "
                f"{booking.package.cancellation_days_before} days "
                f"before departure. The cancellation deadline "
                f"was {cancellation_deadline}."
            )

        return attrs


class DepartureCancelSerializer(serializers.Serializer):
    reason = serializers.CharField(max_length=500)


class PackageFavoriteSerializer(serializers.ModelSerializer):
    package_details = TravelPackageListSerializer(source="package", read_only=True)
    departures = serializers.SerializerMethodField()
    package_id = serializers.PrimaryKeyRelatedField(
        source="package",
        queryset=TravelPackage.objects.filter(
            publication_status="published"
        ).exclude(group_type="student_group"),
        write_only=True,
    )

    def get_departures(self, obj):
        departures = (
            obj.package.departures
            .filter(start_date__gt=timezone.localdate())
            .exclude(availability_status="cancelled")
            .order_by("start_date")
        )
        return PackageDepartureSerializer(departures, many=True).data

    class Meta:
        model = PackageFavorite
        fields = ["id", "package_id", "package_details", "departures", "created_at"]
        read_only_fields = ["id", "created_at"]
