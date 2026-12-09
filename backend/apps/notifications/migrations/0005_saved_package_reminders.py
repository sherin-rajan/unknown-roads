from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    dependencies = [
        ("notifications", "0004_notification_guide_booking_id_and_more"),
        ("packages", "0011_packagedeparture_booking_deadline_packagefavorite"),
    ]

    operations = [
        migrations.AddField(
            model_name="notification",
            name="package",
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.SET_NULL,
                related_name="notifications",
                to="packages.travelpackage",
            ),
        ),
        migrations.AddField(
            model_name="notification",
            name="departure",
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.SET_NULL,
                related_name="notifications",
                to="packages.packagedeparture",
            ),
        ),
        migrations.AlterField(
            model_name="notification",
            name="notification_type",
            field=models.CharField(
                choices=[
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
                ],
                max_length=40,
            ),
        ),
    ]
