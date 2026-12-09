from rest_framework import serializers

from .models import Notification


class NotificationSerializer(serializers.ModelSerializer):

    booking_reference = serializers.UUIDField(
        source="booking.booking_reference",
        read_only=True
    )

    package_name = serializers.SerializerMethodField()

    def get_package_name(self, obj):
        if obj.package_id:
            return obj.package.name
        if obj.booking_id:
            return obj.booking.package.name
        return None

    guide_booking = serializers.IntegerField(
        source="guide_booking_id",
        read_only=True
    )

    class Meta:
        model = Notification
        fields = [
            "id",
            "title",
            "message",
            "notification_type",
            "booking",
            "guide_booking",
            "package",
            "departure",
            "booking_reference",
            "package_name",
            "is_read",
            "created_at",
        ]
        read_only_fields = fields