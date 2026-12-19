from django.contrib import admin
from django.contrib.auth.admin import UserAdmin

from .models import User


@admin.register(User)
class CustomUserAdmin(UserAdmin):
    list_display = ("username", "role", "organization_name", "neighborhood", "verified")
    fieldsets = UserAdmin.fieldsets + (
        (
            "Platform Profile",
            {
                "fields": (
                    "role",
                    "organization_name",
                    "phone",
                    "neighborhood",
                    "address_private",
                    "latitude",
                    "longitude",
                    "service_radius_km",
                    "preferred_categories",
                    "verified",
                )
            },
        ),
    )
