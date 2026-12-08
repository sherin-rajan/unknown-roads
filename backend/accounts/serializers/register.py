from django.contrib.auth.models import User
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers
from django.db import transaction
from accounts.models import TeacherApplication

class RegisterSerializer(serializers.ModelSerializer):
    account_type = serializers.ChoiceField(
        choices=[("customer", "Customer"), ("teacher", "Teacher")],
        write_only=True, default="customer"
    )
    institution_name = serializers.CharField(write_only=True, required=False, allow_blank=True)
    designation = serializers.CharField(write_only=True, required=False, allow_blank=True)
    institution_location = serializers.CharField(write_only=True, required=False, allow_blank=True)
    proof_document = serializers.FileField(write_only=True, required=False)
    password = serializers.CharField(
        write_only=True,
        required=True,
        validators=[validate_password],
        style={"input_type": "password"}
    )

    password2 = serializers.CharField(
        write_only=True,
        required=True,
        style={"input_type": "password"}
    )

    class Meta:
        model = User
        fields = [
            "id",
            "username",
            "first_name",
            "last_name",
            "email",
            "password",
            "password2",
            "account_type",
            "institution_name",
            "designation",
            "institution_location",
            "proof_document",
        ]
        read_only_fields = ["id"]

    def validate_username(self, value):
        value = value.strip()

        if len(value) < 3:
            raise serializers.ValidationError(
                "Username must contain at least 3 characters."
            )

        if len(value) > 150:
            raise serializers.ValidationError(
                "Username cannot exceed 150 characters."
            )

        if User.objects.filter(username__iexact=value).exists():
            raise serializers.ValidationError(
                "This username is already taken."
            )

        return value

    def validate_email(self, value):
        value = value.strip().lower()

        if not value:
            raise serializers.ValidationError(
                "Email address is required."
            )

        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError(
                "An account with this email already exists."
            )

        return value

    def validate(self, attrs):
        if attrs["password"] != attrs["password2"]:
            raise serializers.ValidationError({
                "password2": "The passwords do not match."
            })

        if attrs.get("account_type", "customer") == "teacher":
            required_fields = (
                "institution_name", "designation",
                "institution_location", "proof_document"
            )
            missing = [field for field in required_fields if not attrs.get(field)]
            if missing:
                raise serializers.ValidationError({
                    field: "This field is required for teacher registration."
                    for field in missing
                })

            document = attrs["proof_document"]
            if document.size > 5 * 1024 * 1024:
                raise serializers.ValidationError({
                    "proof_document": "File size must not exceed 5 MB."
                })
            allowed_types = ("application/pdf", "image/jpeg", "image/png")
            if document.content_type not in allowed_types:
                raise serializers.ValidationError({
                    "proof_document": "Upload a PDF, JPG or PNG file."
                })

        return attrs

    @transaction.atomic
    def create(self, validated_data):
        validated_data.pop("password2")
        password = validated_data.pop("password")
        account_type = validated_data.pop("account_type", "customer")

        institution_name = validated_data.pop("institution_name", "")
        designation = validated_data.pop("designation", "")
        institution_location = validated_data.pop("institution_location", "")
        proof_document = validated_data.pop("proof_document", None)

        user = User(**validated_data)
        user.set_password(password)
        user.save()

        # The post_save signal creates the profile.
        if account_type == "teacher":
            user.profile.role = "teacher"
            user.profile.save(update_fields=["role"])
            TeacherApplication.objects.create(
                user=user,
                institution_name=institution_name,
                designation=designation,
                institution_location=institution_location,
                proof_document=proof_document,
            )

        return user


class CurrentUserSerializer(serializers.ModelSerializer):
    role = serializers.SerializerMethodField()
    teacher_application_status = serializers.SerializerMethodField()
    teacher_institution_name = serializers.SerializerMethodField()
    teacher_designation = serializers.SerializerMethodField()
    teacher_institution_location = serializers.SerializerMethodField()

    def get_role(self, obj):
        # Django superusers remain the supreme administrators. Their stored
        # UserProfile role is not changed.
        if obj.is_superuser:
            return "admin"

        return obj.profile.role

    def get_teacher_application_status(self, obj):
        if obj.profile.role != "teacher":
            return None
        application = getattr(obj, "teacher_application", None)
        return application.status if application else "not_submitted"

    def _teacher_application(self, obj):
        if obj.profile.role != "teacher":
            return None
        return getattr(obj, "teacher_application", None)

    def get_teacher_institution_name(self, obj):
        application = self._teacher_application(obj)
        return application.institution_name if application else None

    def get_teacher_designation(self, obj):
        application = self._teacher_application(obj)
        return application.designation if application else None

    def get_teacher_institution_location(self, obj):
        application = self._teacher_application(obj)
        return application.institution_location if application else None

    class Meta:
        model = User
        fields = [
            "id",
            "username",
            "first_name",
            "last_name",
            "email",
            "role",
            "teacher_application_status",
            "teacher_institution_name",
            "teacher_designation",
            "teacher_institution_location",
        ]
