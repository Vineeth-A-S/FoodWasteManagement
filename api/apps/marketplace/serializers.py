"""Serializers for Surplus Marketplace, Yellow Tag bundles, reservations, and alerts."""
from django.utils import timezone
from rest_framework import serializers

from apps.marketplace.models import (
    AlertNotification,
    ListingEvent,
    Reservation,
    SurplusListing,
)
from apps.marketplace.services.geofence import mask_coordinates


class ListingEventSerializer(serializers.ModelSerializer):
    actor_name = serializers.SerializerMethodField()

    class Meta:
        model = ListingEvent
        fields = (
            "id",
            "event_type",
            "actor_name",
            "previous_food_status",
            "new_food_status",
            "previous_platform_status",
            "new_platform_status",
            "quantity_delta",
            "reason",
            "created_at",
        )

    def get_actor_name(self, obj):
        return obj.actor.display_name() if obj.actor else "System"


class SurplusListingSerializer(serializers.ModelSerializer):
    donor_name = serializers.SerializerMethodField()
    donor_role = serializers.SerializerMethodField()
    donor_verified = serializers.SerializerMethodField()
    distance_km = serializers.SerializerMethodField()
    remaining_minutes = serializers.SerializerMethodField()
    ranking_score = serializers.SerializerMethodField()
    within_geofence = serializers.SerializerMethodField()
    coordinates_masked = serializers.SerializerMethodField()
    display_latitude = serializers.SerializerMethodField()
    display_longitude = serializers.SerializerMethodField()
    pickup_address = serializers.SerializerMethodField()
    discount_percent = serializers.SerializerMethodField()
    recent_events = ListingEventSerializer(source="events", many=True, read_only=True)

    class Meta:
        model = SurplusListing
        fields = (
            "id",
            "donor",
            "donor_name",
            "donor_role",
            "donor_verified",
            "title",
            "description",
            "category",
            "module_source",
            "is_bundle",
            "total_quantity",
            "remaining_quantity",
            "unit",
            "unit_weight_kg",
            "created_at",
            "updated_at",
            "collection_deadline",
            "initial_deadline",
            "neighborhood",
            "pickup_address_private",
            "pickup_address",
            "latitude",
            "longitude",
            "display_latitude",
            "display_longitude",
            "coordinates_masked",
            "route",
            "donation_eligible",
            "pre_discount_value",
            "sale_price",
            "discount_percent",
            "allergens",
            "storage_notes",
            "platform_status",
            "food_status",
            "pause_reason",
            "source_fridge_item_id",
            "distance_km",
            "remaining_minutes",
            "ranking_score",
            "within_geofence",
            "recent_events",
        )
        read_only_fields = (
            "id",
            "donor",
            "remaining_quantity",
            "created_at",
            "updated_at",
            "initial_deadline",
            "platform_status",
            "food_status",
            "pause_reason",
        )
        extra_kwargs = {
            "pickup_address_private": {"write_only": True},
            "latitude": {"write_only": True},
            "longitude": {"write_only": True},
        }

    def _can_see_exact_location(self, obj) -> bool:
        request = self.context.get("request")
        if not request or not request.user or not request.user.is_authenticated:
            return False
        user = request.user
        if obj.donor_id == user.id or user.is_staff or user.role == "admin":
            return True
        # Reveal exact address/coordinates once recipient has an active or collected reservation
        reserved_ids = self.context.get("user_reserved_listing_ids")
        if reserved_ids is not None:
            return obj.id in reserved_ids
        return obj.reservations.filter(
            recipient=user,
            status__in=[Reservation.Status.CONFIRMED, Reservation.Status.COLLECTED],
        ).exists()

    def get_donor_name(self, obj):
        return obj.donor.display_name()

    def get_donor_role(self, obj):
        return obj.donor.role

    def get_donor_verified(self, obj):
        return obj.donor.verified

    def get_distance_km(self, obj):
        return getattr(obj, "distance_km", None)

    def get_remaining_minutes(self, obj):
        if hasattr(obj, "remaining_minutes"):
            return obj.remaining_minutes
        delta = (obj.collection_deadline - timezone.now()).total_seconds()
        return max(0, int(delta // 60))

    def get_ranking_score(self, obj):
        return getattr(obj, "ranking_score", None)

    def get_within_geofence(self, obj):
        return getattr(obj, "within_geofence", True)

    def get_coordinates_masked(self, obj):
        return not self._can_see_exact_location(obj)

    def get_display_latitude(self, obj):
        if self._can_see_exact_location(obj):
            return obj.latitude
        lat, _ = mask_coordinates(obj.latitude, obj.longitude, obj.id)
        return lat

    def get_display_longitude(self, obj):
        if self._can_see_exact_location(obj):
            return obj.longitude
        _, lon = mask_coordinates(obj.latitude, obj.longitude, obj.id)
        return lon

    def get_pickup_address(self, obj):
        if self._can_see_exact_location(obj):
            return obj.pickup_address_private
        return f"{obj.neighborhood} (Exact pickup address revealed after reservation)"

    def get_discount_percent(self, obj):
        if obj.route == SurplusListing.Route.DONATION:
            return 100
        if obj.pre_discount_value and float(obj.pre_discount_value) > 0:
            pct = (1.0 - float(obj.sale_price) / float(obj.pre_discount_value)) * 100.0
            return max(0, min(100, round(pct)))
        return 0

    def validate_total_quantity(self, value):
        if value <= 0:
            raise serializers.ValidationError("Quantity must be greater than zero.")
        return value

    def validate_collection_deadline(self, value):
        if value <= timezone.now():
            raise serializers.ValidationError("Collection deadline must be in the future.")
        # Section 3.3: Never allow extending a food's usable period past its initial deadline
        if self.instance and self.instance.initial_deadline and value > self.instance.initial_deadline:
            raise serializers.ValidationError(
                "Unsafe extension prohibited: deadline cannot exceed the original safety deadline."
            )
        return value


class ReservationSerializer(serializers.ModelSerializer):
    listing_title = serializers.CharField(source="listing.title", read_only=True)
    listing_category = serializers.CharField(source="listing.category", read_only=True)
    listing_unit = serializers.CharField(source="listing.unit", read_only=True)
    listing_module = serializers.CharField(source="listing.module_source", read_only=True)
    donor_name = serializers.SerializerMethodField()
    recipient_name = serializers.SerializerMethodField()
    pickup_address = serializers.CharField(
        source="listing.pickup_address_private", read_only=True
    )
    exact_latitude = serializers.FloatField(source="listing.latitude", read_only=True)
    exact_longitude = serializers.FloatField(source="listing.longitude", read_only=True)
    neighborhood = serializers.CharField(source="listing.neighborhood", read_only=True)

    class Meta:
        model = Reservation
        fields = (
            "id",
            "listing",
            "listing_title",
            "listing_category",
            "listing_unit",
            "listing_module",
            "donor_name",
            "recipient",
            "recipient_name",
            "quantity",
            "claim_route",
            "collection_window_start",
            "collection_window_end",
            "pickup_code",
            "status",
            "amount_paid",
            "confirmed_weight_kg",
            "packaging_ok",
            "handover_notes",
            "pickup_address",
            "exact_latitude",
            "exact_longitude",
            "neighborhood",
            "created_at",
            "collected_at",
            "cancelled_at",
        )

    def get_donor_name(self, obj):
        return obj.listing.donor.display_name()

    def get_recipient_name(self, obj):
        return obj.recipient.display_name()


class AlertNotificationSerializer(serializers.ModelSerializer):
    listing_title = serializers.CharField(source="listing.title", read_only=True)
    latency_seconds = serializers.FloatField(read_only=True)

    class Meta:
        model = AlertNotification
        fields = (
            "id",
            "listing",
            "listing_title",
            "channel",
            "delivery_status",
            "distance_km",
            "ranking_score",
            "message",
            "created_at",
            "accepted_at",
            "latency_seconds",
            "acknowledged",
        )
