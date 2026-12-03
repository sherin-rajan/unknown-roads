from datetime import timedelta

from django.db import transaction
from django.utils import timezone
from rest_framework import serializers

from apps.destinations.models import Destination
from apps.notifications.services import notify_managers

from .models import Guide, GuideBooking


class GuideDestinationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Destination
        fields = ["id", "name"]
        read_only_fields = fields


class DepartureGuideSerializer(serializers.ModelSerializer):
    """The short guide card shown on a departure."""

    class Meta:
        model = Guide
        fields = [
            "id",
            "name",
            "photo",
            "languages",
            "years_experience",
            "is_verified",
        ]
        read_only_fields = fields


class GuideSerializer(serializers.ModelSerializer):
    destinations = GuideDestinationSerializer(many=True, read_only=True)

    class Meta:
        model = Guide
        fields = [
            "id",
            "name",
            "photo",
            "bio",
            "languages",
            "years_experience",
            "daily_rate",
            "is_verified",
            "destinations",
        ]
        read_only_fields = fields


class GuideDetailSerializer(GuideSerializer):
    busy_ranges = serializers.SerializerMethodField()

    class Meta(GuideSerializer.Meta):
        fields = GuideSerializer.Meta.fields + ["busy_ranges"]
        read_only_fields = fields

    def get_busy_ranges(self, obj):
        return obj.busy_ranges()


class ManagerGuideSerializer(serializers.ModelSerializer):
    destinations = GuideDestinationSerializer(many=True, read_only=True)
    destination_ids = serializers.PrimaryKeyRelatedField(
        many=True,
        queryset=Destination.objects.all(),
        source="destinations",
        required=False,
    )

    class Meta:
        model = Guide
        fields = [
            "id",
            "name",
            "photo",
            "bio",
            "languages",
            "years_experience",
            "daily_rate",
            "is_verified",
            "is_active",
            "destinations",
            "destination_ids",
            "created_at",
        ]
        read_only_fields = ["id", "created_at"]


def check_guide_assignment(guide, package, start_date, end_date, departure_id=None):
    """Rules for putting a guide on a departure. Raises a readable error."""
    if not guide.is_active:
        raise serializers.ValidationError({"guide": "This guide is not active."})

    if not guide.destinations.filter(pk=package.main_destination_id).exists():
        raise serializers.ValidationError({
            "guide": "This guide does not work in the package destination."
        })

    if not guide.is_free(start_date, end_date, exclude_departure_id=departure_id):
        raise serializers.ValidationError({
            "guide": "This guide is already booked or unavailable on those dates."
        })


def _age_on(born, today):
    return today.year - born.year - (
        (today.month, today.day) < (born.month, born.day)
    )


class CustomerGuideBookingSerializer(serializers.ModelSerializer):
    """What a customer sees of their guide booking."""

    guide_name = serializers.CharField(source="guide.name", read_only=True)
    guide_photo = serializers.ImageField(source="guide.photo", read_only=True)
    destination_name = serializers.CharField(
        source="destination.name",
        read_only=True
    )
    days = serializers.IntegerField(read_only=True)
    can_cancel = serializers.SerializerMethodField()
    cancellation_deadline = serializers.SerializerMethodField()

    class Meta:
        model = GuideBooking
        fields = [
            "id",
            "booking_reference",
            "guide",
            "guide_name",
            "guide_photo",
            "destination",
            "destination_name",
            "start_date",
            "end_date",
            "days",
            "number_of_people",
            "notes",
            "daily_rate",
            "total_amount",
            "booking_status",
            "reservation_expires_at",
            "can_cancel",
            "cancellation_deadline",
            "created_at",
        ]
        read_only_fields = fields

    def get_can_cancel(self, obj):
        return obj.can_be_cancelled_by_customer()

    def get_cancellation_deadline(self, obj):
        return obj.cancellation_deadline


class CustomerGuideBookingCreateSerializer(serializers.ModelSerializer):
    terms_accepted = serializers.BooleanField(
        write_only=True,
        required=False,
        default=False
    )

    class Meta:
        model = GuideBooking
        fields = [
            "id",
            "guide",
            "destination",
            "start_date",
            "end_date",
            "number_of_people",
            "notes",
            "terms_accepted",
        ]
        read_only_fields = ["id"]

    def validate(self, attrs):
        guide = attrs["guide"]
        destination = attrs["destination"]
        start_date = attrs["start_date"]
        end_date = attrs["end_date"]
        today = timezone.localdate()

        if not guide.is_active:
            raise serializers.ValidationError("This guide is not available.")

        if start_date <= today:
            raise serializers.ValidationError("Choose a start date in the future.")

        if end_date < start_date:
            raise serializers.ValidationError(
                "End date cannot be earlier than start date."
            )

        days = (end_date - start_date).days + 1

        if days > GuideBooking.MAX_DAYS:
            raise serializers.ValidationError(
                f"A guide can be booked for at most {GuideBooking.MAX_DAYS} days "
                "at a time."
            )

        if not guide.destinations.filter(pk=destination.pk).exists():
            raise serializers.ValidationError(
                "This guide does not work in that destination."
            )

        if not attrs.get("terms_accepted"):
            raise serializers.ValidationError(
                "You must accept the terms and the cancellation policy."
            )

        profile = getattr(self.context["request"].user, "profile", None)
        born = getattr(profile, "date_of_birth", None)

        if born and _age_on(born, today) < 18:
            raise serializers.ValidationError(
                "You must be 18 or older to make a booking."
            )

        if not guide.is_free(start_date, end_date):
            raise serializers.ValidationError(
                "This guide is not available on those dates."
            )

        return attrs

    @transaction.atomic
    def create(self, validated_data):
        user = self.context["request"].user

        # Lock the guide so two customers cannot take the same dates.
        guide = Guide.objects.select_for_update().get(pk=validated_data["guide"].pk)

        if not guide.is_active or not guide.is_free(
            validated_data["start_date"], validated_data["end_date"]
        ):
            raise serializers.ValidationError(
                "This guide is not available on those dates."
            )

        booking = GuideBooking.objects.create(
            user=user,
            guide=guide,
            destination=validated_data["destination"],
            start_date=validated_data["start_date"],
            end_date=validated_data["end_date"],
            number_of_people=validated_data.get("number_of_people", 1),
            notes=validated_data.get("notes", ""),
            daily_rate=guide.daily_rate,
            reservation_expires_at=timezone.now() + timedelta(hours=24),
        )

        notify_managers(
            booking=None,
            title="New guide booking",
            message=(
                f"{user.username} requested {guide.name} in "
                f"{booking.destination.name} from {booking.start_date} "
                f"to {booking.end_date}."
            ),
            notification_type="guide_booking_new",
            guide_booking_id=booking.id,
        )

        return booking


class ManagerGuideBookingSerializer(serializers.ModelSerializer):
    guide_name = serializers.CharField(source="guide.name", read_only=True)
    destination_name = serializers.CharField(
        source="destination.name",
        read_only=True
    )
    customer_username = serializers.CharField(source="user.username", read_only=True)
    customer_name = serializers.SerializerMethodField()
    customer_email = serializers.CharField(source="user.email", read_only=True)
    days = serializers.IntegerField(read_only=True)

    class Meta:
        model = GuideBooking
        fields = [
            "id",
            "booking_reference",
            "guide",
            "guide_name",
            "destination",
            "destination_name",
            "customer_username",
            "customer_name",
            "customer_email",
            "start_date",
            "end_date",
            "days",
            "number_of_people",
            "notes",
            "daily_rate",
            "total_amount",
            "booking_status",
            "reservation_expires_at",
            "created_at",
        ]
        read_only_fields = fields

    def get_customer_name(self, obj):
        return obj.user.get_full_name() or obj.user.username


class ManagerGuideBookingStatusSerializer(serializers.ModelSerializer):
    class Meta:
        model = GuideBooking
        fields = ["id", "booking_status"]
        read_only_fields = ["id"]

    def validate_booking_status(self, value):
        booking = self.instance
        current = booking.booking_status

        allowed = {
            "pending": ["confirmed", "rejected", "cancelled"],
            "confirmed": ["cancelled", "completed"],
        }

        if value not in allowed.get(current, []):
            raise serializers.ValidationError(
                f"Cannot change booking status from {current} to {value}."
            )

        if value == "completed" and booking.end_date >= timezone.localdate():
            raise serializers.ValidationError(
                "A booking can only be completed after its end date."
            )

        return value
