from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("accounts", "0002_userprofile_date_of_birth_userprofile_phone_number_and_more"),
    ]

    operations = [
        migrations.AlterField(
            model_name="userprofile",
            name="role",
            field=models.CharField(
                choices=[
                    ("customer", "Customer"),
                    ("manager", "Manager"),
                    ("teacher", "Teacher"),
                ],
                default="customer",
                max_length=20,
            ),
        ),
    ]
