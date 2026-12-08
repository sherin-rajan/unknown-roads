from rest_framework.permissions import BasePermission, SAFE_METHODS


class IsCustomer(BasePermission):
    """Allow customer accounts and Django superusers."""

    def has_permission(self, request, view):
        user = request.user

        if not user or not user.is_authenticated:
            return False

        if user.is_superuser:
            return True

        return (
            hasattr(user, "profile")
            and user.profile.role == "customer"
        )


class IsManager(BasePermission):
    """Allow manager accounts and Django superusers."""

    def has_permission(self, request, view):
        user = request.user

        if not user or not user.is_authenticated:
            return False

        if user.is_superuser:
            return True

        return (
            hasattr(user, "profile")
            and user.profile.role == "manager"
        )


class ReadOnlyOrManager(BasePermission):
    """
    Allow everyone to read.
    Only managers and Django superusers can create, update or delete.
    """

    def has_permission(self, request, view):
        if request.method in SAFE_METHODS:
            return True

        return IsManager().has_permission(request, view)


class IsTeacher(BasePermission):
    """Allow teacher accounts and Django superusers."""

    def has_permission(self, request, view):
        user = request.user

        if not user or not user.is_authenticated:
            return False

        if user.is_superuser:
            return True

        if not hasattr(user, "profile") or user.profile.role != "teacher":
            return False

        application = getattr(user, "teacher_application", None)
        return application is not None and application.status == "approved"


class IsCustomerOrApprovedTeacher(BasePermission):
    """Allow customers and verified teachers to use their own trip bookings."""

    def has_permission(self, request, view):
        user = request.user

        if not user or not user.is_authenticated:
            return False

        if user.is_superuser:
            return True

        profile = getattr(user, "profile", None)
        if profile is None:
            return False

        if profile.role == "customer":
            return True

        if profile.role == "teacher":
            application = getattr(user, "teacher_application", None)
            return application is not None and application.status == "approved"

        return False
