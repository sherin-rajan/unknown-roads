from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("packages", "0008_guide_packagedeparture_guide_guidebooking_and_more"),
    ]

    operations = [
        migrations.AddField(
            model_name="packagebooking",
            name="demo_payment_completed",
            field=models.BooleanField(default=False),
        ),
        migrations.AddField(
            model_name="packagebooking",
            name="demo_payment_reference",
            field=models.CharField(blank=True, max_length=40),
        ),
        migrations.AddField(
            model_name="packagebooking",
            name="demo_paid_at",
            field=models.DateTimeField(blank=True, null=True),
        ),
    ]
