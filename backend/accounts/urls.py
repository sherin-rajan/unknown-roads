from django.urls import path
from rest_framework_simplejwt.views import (
    TokenObtainPairView,
    TokenRefreshView,
)
from . import views

urlpatterns = [
    path("register/", 
         views.register, 
         name="register"),
    path("login/", 
         TokenObtainPairView.as_view(), 
         name="token_obtain_pair"),
    path("token/refresh/", 
         TokenRefreshView.as_view(), 
         name="token_refresh"),
    path("me/", 
         views.current_user, 
         name="current-user"),
    path("logout/", 
         views.logout_view, 
         name="logout"),
    path("profile/", 
         views.customer_profile, 
         name="customer-profile"),
    path("change-password/", 
         views.change_password, 
         name="change-password"),
    path("favorites/", 
         views.customer_favorites, 
         name="customer-favorites"),
    path("favorites/<int:favorite_id>/", 
         views.remove_favorite, 
         name="remove-favorite",),
    path(
        "customer-dashboard/",
        views.customer_dashboard,
        name="customer-dashboard",
    ),
    path(
        "manager-dashboard/",
        views.manager_dashboard,
        name="manager-dashboard",
    ),
    path("teacher-dashboard/", views.teacher_dashboard, name="teacher-dashboard"),
    path(
          "manager/teacher-applications/",
          views.manager_teacher_applications,
          name="manager-teacher-applications",
     ),
     path(
          "manager/teacher-applications/<int:application_id>/document/",
          views.manager_teacher_application_document,
          name="manager-teacher-application-document",
     ),
     path(
          "manager/teacher-applications/<int:application_id>/review/",
          views.review_teacher_application,
          name="review-teacher-application",
     ),
]
