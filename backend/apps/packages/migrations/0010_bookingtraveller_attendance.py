from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    dependencies = [
        ("packages", "0009_packagebooking_demo_payment_fields"),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.AddField(
            model_name="bookingtraveller",
            name="attendance_status",
            field=models.CharField(
                choices=[("not_marked", "Not marked"), ("arrived", "Arrived"), ("no_show", "No-show")],
                default="not_marked",
                max_length=20,
            ),
        ),
        migrations.AddField(
            model_name="bookingtraveller",
            name="attendance_marked_at",
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name="bookingtraveller",
            name="attendance_marked_by",
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.SET_NULL,
                related_name="traveller_attendance_updates",
                to=settings.AUTH_USER_MODEL,
            ),
        ),
    ]
