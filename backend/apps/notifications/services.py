from django.contrib.auth.models import User

from .models import Notification


def create_notification(
    recipient,
    booking,
    title,
    message,
    notification_type,
    guide_booking_id=None
):
    return Notification.objects.create(
        recipient=recipient,
        booking=booking,
        guide_booking_id=guide_booking_id,
        title=title,
        message=message,
        notification_type=notification_type,
    )


def notify_managers(
    booking,
    title,
    message,
    notification_type,
    guide_booking_id=None
):
    managers = User.objects.filter(
        is_active=True,
        profile__role="manager"
    )

    notifications = [
        Notification(
            recipient=manager,
            booking=booking,
            guide_booking_id=guide_booking_id,
            title=title,
            message=message,
            notification_type=notification_type,
        )
        for manager in managers
    ]

    return Notification.objects.bulk_create(notifications)