from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    dependencies = [
        ("packages", "0010_bookingtraveller_attendance"),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.AddField(
            model_name="packagedeparture",
            name="booking_deadline",
            field=models.DateField(
                blank=True,
                null=True,
                help_text="Last date customers can book this departure. Leave blank to use the package cutoff days.",
            ),
        ),
        migrations.CreateModel(
            name="PackageFavorite",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("package", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="saved_by", to="packages.travelpackage")),
                ("user", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="saved_packages", to=settings.AUTH_USER_MODEL)),
            ],
            options={
                "ordering": ["-created_at"],
            },
        ),
        migrations.AddConstraint(
            model_name="packagefavorite",
            constraint=models.UniqueConstraint(fields=("user", "package"), name="unique_user_saved_package"),
        ),
    ]
