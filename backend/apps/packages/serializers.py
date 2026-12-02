from rest_framework import serializers
from datetime import timedelta
from decimal import Decimal
from django.db.models import Count
from django.db import transaction
from django.utils import timezone
from apps.notifications.services import notify_managers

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
        ]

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
            "price_per_person",
            "group_size",
            "group_size_name",
            "total_seats",
            "available_seats",
            "availability_status",
            "pickup_time",
            "icebreaker_venue",
            "cancellation_reason",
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

        return attrs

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
        fields = ["full_name", "age"]
        extra_kwargs = {
            "age": {"required": False, "allow_null": True}
        }


class CustomerPackageBookingSerializer(serializers.ModelSerializer):
    travellers = BookingTravellerSerializer(many=True)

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
            "traveller_type",
            "vehicle",
            "price_basis",
            "private_option",
            "number_of_travellers",
            "travellers",
            "price_per_person",
            "total_amount",
            "booking_status",
            "reservation_expires_at",
            "booked_at",
        ]

        read_only_fields = [
            "id",
            "booking_reference",
            "package",
            "price_basis",
            "private_option",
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

        if package.trip_mode == "private":
            self._check_private_option(departure, traveller_type, vehicle)
        elif vehicle:
            raise serializers.ValidationError(
                "Vehicle choice is only used for Private bookings."
            )

        return attrs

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

            expires_at = None

            if package.trip_mode == "group" or private_option is not None:
                expires_at = timezone.now() + timedelta(hours=24)

            booking = PackageBooking.objects.create(
                package=package,
                departure=departure,
                user=self.context["request"].user,
                traveller_type=validated_data.get("traveller_type", ""),
                private_option=private_option,
                vehicle=private_option.vehicle if private_option else "",
                price_basis=private_option.price_basis if private_option else "",
                number_of_travellers=number,
                price_per_person=price,
                total_amount=total,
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
                new_status="pending",
                changed_by=self.context["request"].user,
                note="Booking submitted by customer.",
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

class CustomerPackageBookingListSerializer(serializers.ModelSerializer):
    package_name = serializers.CharField(
        source="package.name",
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

    cancellation_deadline = serializers.SerializerMethodField()
    can_cancel = serializers.SerializerMethodField()

    class Meta:
        model = PackageBooking
        fields = [
            "id",
            "booking_reference",
            "package",
            "package_name",
            "departure",
            "departure_start_date",
            "departure_end_date",
            "traveller_type",
            "vehicle",
            "price_basis",
            "private_option",
            "number_of_travellers",
            "travellers",
            "price_per_person",
            "total_amount",
            "booking_status",
            "cancellation_deadline",
            "can_cancel",
            "reservation_expires_at",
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
        allowed_statuses = ["pending", "confirmed"]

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

    class Meta:
        model = PackageBooking
        fields = [
            "id",
            "booking_reference",
            "package",
            "package_name",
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
            "number_of_travellers",
            "travellers",
            "price_per_person",
            "total_amount",
            "booking_status",
            "reservation_expires_at",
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
        current_status = self.instance.booking_status

        allowed_transitions = {
            "pending": [
                "awaiting_payment",
                "confirmed",
                "rejected",
                "cancelled",
            ],
            "awaiting_payment": ["confirmed", "cancelled"],
            "confirmed": ["cancelled", "completed"],
        }

        if value not in allowed_transitions.get(current_status, []):
            raise serializers.ValidationError(
                f"Cannot change booking status from "
                f"{current_status} to {value}."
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