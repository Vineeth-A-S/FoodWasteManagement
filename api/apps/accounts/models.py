"""Stakeholder user and organization model for the FoodWasteManage platform."""
from django.contrib.auth.models import AbstractUser
from django.db import models


class User(AbstractUser):
    """Represents retailers, households, consumers, NGOs, and platform staff."""

    class Role(models.TextChoices):
        RETAILER = "retailer", "Retailer / Bakery / Hotel"
        HOUSEHOLD = "household", "Household"
        CONSUMER = "consumer", "Consumer"
        NGO = "ngo", "NGO / Community Kitchen"
        ADMIN = "admin", "Platform Staff"

    role = models.CharField(max_length=20, choices=Role.choices, default=Role.CONSUMER)
    organization_name = models.CharField(max_length=160, blank=True)
    phone = models.CharField(max_length=24, blank=True)
    neighborhood = models.CharField(max_length=120, default="JP Nagar, Bengaluru")
    address_private = models.CharField(
        max_length=255,
        blank=True,
        help_text="Full address kept private until reservation confirmation.",
    )
    latitude = models.FloatField(default=12.9063)
    longitude = models.FloatField(default=77.5857)
    service_radius_km = models.FloatField(default=3.0)
    preferred_categories = models.JSONField(default=list, blank=True)
    verified = models.BooleanField(default=False)
    is_banned = models.BooleanField(default=False, db_index=True)
    ban_reason = models.CharField(max_length=255, blank=True)

    def display_name(self) -> str:
        return self.organization_name or self.get_full_name() or self.username

    def __str__(self) -> str:
        return f"{self.username} ({self.role})"
