from django.contrib.auth.models import User
from django.db import models
from .storage import PrivateTeacherDocumentStorage

class UserProfile(models.Model):

    class Role(models.TextChoices):
        CUSTOMER = "customer", "Customer"
        MANAGER = "manager", "Manager"
        TEACHER = "teacher", "Teacher"

    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="profile")
    role = models.CharField(max_length=20, choices=Role.choices, default=Role.CUSTOMER)
    phone_number = models.CharField(max_length=20, blank=True)
    date_of_birth = models.DateField(null=True, blank=True)
    place = models.CharField(max_length=150, blank=True)
    preferred_categories = models.ManyToManyField(
        "destinations.Category",
        blank=True,
        related_name="preferred_by_profiles"
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.user.username} - {self.get_role_display()}"


class TeacherApplication(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"

    user = models.OneToOneField(
        User, on_delete=models.CASCADE, related_name="teacher_application"
    )
    institution_name = models.CharField(max_length=200)
    designation = models.CharField(max_length=120)
    institution_location = models.CharField(max_length=200)
    proof_document = models.FileField(
        upload_to="teacher_verification/", storage=PrivateTeacherDocumentStorage()
    )
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.PENDING
    )
    rejection_reason = models.TextField(blank=True)
    reviewed_at = models.DateTimeField(null=True, blank=True)
    reviewed_by = models.ForeignKey(
        User, null=True, blank=True, on_delete=models.SET_NULL,
        related_name="reviewed_teacher_applications"
    )
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.user.username} - {self.get_status_display()}"
