"""Core domain models for Surplus Marketplace, Yellow Tag bundles, reservations, and audit events."""
import uuid
from django.conf import settings
from django.db import models
from django.utils import timezone


class SurplusListing(models.Model):
    """Unified surplus inventory item s_i = (c_i, q_i, t_i, e_i, g_i, r_i)."""

    class Category(models.TextChoices):
        BAKERY = "bakery", "Bakery & Pastries"
        PREPARED_FOOD = "prepared_food", "Prepared Food"
        PRODUCE = "produce", "Fresh Produce"
        DAIRY = "dairy", "Dairy & Chilled"
        PACKAGED = "packaged", "Packaged Pantry"
        MIXED_BUNDLE = "mixed_bundle", "Mixed Surplus Bundle"

    class Route(models.TextChoices):
        SALE = "sale", "Discounted Sale"
        DONATION = "donation", "Donation"
        BOTH = "sale_or_donation", "Sale or Donation"

    class ModuleSource(models.TextChoices):
        YELLOW_TAG = "yellow_tag", "Yellow Tag Retailer"
        HOUSEHOLD = "household_surplus", "Household Smart-Fridge"
        MARKETPLACE = "marketplace", "Surplus Marketplace"

    class PlatformStatus(models.TextChoices):
        ACTIVE = "active", "Active"
        PAUSED = "paused", "Paused for Review"
        CLOSED = "closed", "Closed"

    class FoodStatus(models.TextChoices):
        EDIBLE = "edible", "Edible & Available"
        RESERVED = "reserved", "Fully Reserved"
        COLLECTED = "collected", "Collected / Diverted"
        EXPIRED = "expired", "Expired at Deadline"
        DAMAGED = "damaged", "Unsuitable / Damaged"
        CANCELLED = "cancelled", "Cancelled"

    donor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="surplus_listings",
    )
    title = models.CharField(max_length=180)
    description = models.TextField(blank=True)
    category = models.CharField(max_length=32, choices=Category.choices, db_index=True)
    module_source = models.CharField(
        max_length=32,
        choices=ModuleSource.choices,
        default=ModuleSource.MARKETPLACE,
        db_index=True,
    )
    is_bundle = models.BooleanField(default=False)

    # Quantity & weight (for confirmed edible diversion D = sum q_i * I(sold | donated))
    total_quantity = models.FloatField(default=1.0)
    remaining_quantity = models.FloatField(default=1.0)
    unit = models.CharField(max_length=24, default="bundles")
    unit_weight_kg = models.FloatField(
        default=1.0,
        help_text="Approximate weight in kg per unit for diversion impact tracking.",
    )

    # Time boundaries
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    collection_deadline = models.DateTimeField(db_index=True)
    initial_deadline = models.DateTimeField(
        editable=False,
        null=True,
        blank=True,
        help_text="Immutable initial safety deadline; extensions past this are blocked.",
    )

    # Geospatial location (exact address/coords masked until reservation)
    neighborhood = models.CharField(max_length=120)
    pickup_address_private = models.CharField(max_length=255)
    latitude = models.FloatField(db_index=True)
    longitude = models.FloatField(db_index=True)

    # Redistribution route & pricing
    route = models.CharField(max_length=24, choices=Route.choices, default=Route.BOTH)
    donation_eligible = models.BooleanField(default=True)
    pre_discount_value = models.DecimalField(max_digits=8, decimal_places=2, default=0)
    sale_price = models.DecimalField(max_digits=8, decimal_places=2, default=0)

    # Mandatory safety & handling fields
    allergens = models.CharField(max_length=255, blank=True)
    storage_notes = models.CharField(max_length=255, blank=True)

    # Platform status vs food status separation
    platform_status = models.CharField(
        max_length=20,
        choices=PlatformStatus.choices,
        default=PlatformStatus.ACTIVE,
        db_index=True,
    )
    food_status = models.CharField(
        max_length=20,
        choices=FoodStatus.choices,
        default=FoodStatus.EDIBLE,
        db_index=True,
    )
    pause_reason = models.CharField(max_length=255, blank=True)
    source_fridge_item_id = models.IntegerField(null=True, blank=True)

    class Meta:
        indexes = [
            models.Index(fields=["platform_status", "food_status", "collection_deadline"]),
            models.Index(fields=["category", "module_source"]),
        ]
        ordering = ["collection_deadline", "-created_at"]

    def save(self, *args, **kwargs):
        if self.initial_deadline is None:
            self.initial_deadline = self.collection_deadline
        super().save(*args, **kwargs)

    @property
    def is_expired(self) -> bool:
        return self.collection_deadline <= timezone.now()

    def __str__(self) -> str:
        return f"{self.title} ({self.module_source} - {self.food_status})"


class ListingEvent(models.Model):
    """Immutable audit log of state changes so outcomes (sold/donated/expired/cancelled) stay distinct."""

    listing = models.ForeignKey(
        SurplusListing, on_delete=models.CASCADE, related_name="events"
    )
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="listing_events",
    )
    event_type = models.CharField(max_length=48)
    previous_food_status = models.CharField(max_length=24, blank=True)
    new_food_status = models.CharField(max_length=24, blank=True)
    previous_platform_status = models.CharField(max_length=24, blank=True)
    new_platform_status = models.CharField(max_length=24, blank=True)
    quantity_delta = models.FloatField(default=0.0)
    reason = models.CharField(max_length=255, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.listing_id}: {self.event_type}"


class Reservation(models.Model):
    """Recipient reservation linking a consumer or NGO to a surplus listing and collection window."""

    class Status(models.TextChoices):
        CONFIRMED = "confirmed", "Reserved / Awaiting Pickup"
        COLLECTED = "collected", "Collected"
        CANCELLED = "cancelled", "Cancelled"
        EXPIRED = "expired", "Missed / Expired"

    class ClaimRoute(models.TextChoices):
        SALE = "sale", "Discounted Sale"
        DONATION = "donation", "Donation"

    listing = models.ForeignKey(
        SurplusListing, on_delete=models.CASCADE, related_name="reservations"
    )
    recipient = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="reservations",
    )
    quantity = models.FloatField(default=1.0)
    claim_route = models.CharField(
        max_length=16, choices=ClaimRoute.choices, default=ClaimRoute.SALE
    )
    collection_window_start = models.DateTimeField()
    collection_window_end = models.DateTimeField()
    pickup_code = models.CharField(max_length=12, blank=True)
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.CONFIRMED, db_index=True
    )
    amount_paid = models.DecimalField(max_digits=8, decimal_places=2, default=0)
    confirmed_weight_kg = models.FloatField(default=0.0)
    packaging_ok = models.BooleanField(default=True)
    handover_notes = models.CharField(max_length=255, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    collected_at = models.DateTimeField(null=True, blank=True)
    cancelled_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]

    def save(self, *args, **kwargs):
        if not self.pickup_code:
            self.pickup_code = uuid.uuid4().hex[:6].upper()
        super().save(*args, **kwargs)


class AlertNotification(models.Model):
    """Geofenced notification delivery & latency tracking (target < 30s)."""

    class Channel(models.TextChoices):
        IN_APP = "in_app", "In-App Push"
        SMS_FALLBACK = "sms_fallback", "SMS Fallback"

    class DeliveryStatus(models.TextChoices):
        ACCEPTED = "accepted", "Accepted"
        DELAYED = "delayed", "Delayed"
        FAILED = "failed", "Failed"

    listing = models.ForeignKey(
        SurplusListing, on_delete=models.CASCADE, related_name="alerts"
    )
    recipient = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="marketplace_alerts",
        null=True,
        blank=True,
    )
    channel = models.CharField(
        max_length=20, choices=Channel.choices, default=Channel.IN_APP
    )
    delivery_status = models.CharField(
        max_length=20, choices=DeliveryStatus.choices, default=DeliveryStatus.ACCEPTED
    )
    distance_km = models.FloatField(default=0.0)
    ranking_score = models.FloatField(default=0.0)
    message = models.CharField(max_length=255)
    created_at = models.DateTimeField(auto_now_add=True)
    accepted_at = models.DateTimeField(null=True, blank=True)
    acknowledged = models.BooleanField(default=False)

    class Meta:
        ordering = ["-created_at"]

    @property
    def latency_seconds(self) -> float:
        if not self.accepted_at:
            return 0.0
        return round(max(0.0, (self.accepted_at - self.created_at).total_seconds()), 3)
