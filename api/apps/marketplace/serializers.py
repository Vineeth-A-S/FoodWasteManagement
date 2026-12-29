"""Serializers for Surplus Marketplace, Yellow Tag bundles, reservations, and alerts."""
from django.utils import timezone
from rest_framework import serializers

from apps.marketplace.models import (
    AlertNotification,
    DonorRating,
    ListingEvent,
    Reservation,
    SurplusListing,
    get_donor_rating_stats,
    validate_whatsapp_number,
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
    donor_whatsapp = serializers.SerializerMethodField()
    has_whatsapp_contact = serializers.SerializerMethodField()
    donor_rating = serializers.SerializerMethodField()
    donor_rating_count = serializers.SerializerMethodField()
    donor_is_risky = serializers.SerializerMethodField()
    donor_is_banned = serializers.BooleanField(source="donor.is_banned", read_only=True)
    distance_km = serializers.SerializerMethodField()
    remaining_minutes = serializers.SerializerMethodField()
    ranking_score = serializers.SerializerMethodField()
    within_geofence = serializers.SerializerMethodField()
    within_3km = serializers.SerializerMethodField()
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
            "donor_whatsapp",
            "has_whatsapp_contact",
            "donor_rating",
            "donor_rating_count",
            "donor_is_risky",
            "donor_is_banned",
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
            "contact_whatsapp",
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
            "within_3km",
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
            "contact_whatsapp": {"write_only": True, "required": False, "allow_blank": True},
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

    def _donor_stats(self, obj):
        stats_map = self.context.get("donor_rating_stats_map")
        if stats_map is not None and obj.donor_id in stats_map:
            return stats_map[obj.donor_id]
        return get_donor_rating_stats(obj.donor_id)

    def get_donor_verified(self, obj):
        return obj.donor.verified

    def _resolve_donor_whatsapp(self, obj) -> str:
        return (obj.contact_whatsapp or getattr(obj.donor, "phone", "") or "").strip()

    def get_has_whatsapp_contact(self, obj):
        return bool(self._resolve_donor_whatsapp(obj))

    def get_donor_whatsapp(self, obj):
        if self._can_see_exact_location(obj):
            return self._resolve_donor_whatsapp(obj)
        return ""

    def validate_contact_whatsapp(self, value):
        try:
            return validate_whatsapp_number(value)
        except ValueError as exc:
            raise serializers.ValidationError(str(exc))

    def get_donor_rating(self, obj):
        return self._donor_stats(obj)["average_rating"]

    def get_donor_rating_count(self, obj):
        return self._donor_stats(obj)["rating_count"]

    def get_donor_is_risky(self, obj):
        return self._donor_stats(obj)["is_risky"]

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

    def get_within_3km(self, obj):
        if hasattr(obj, "within_3km"):
            return bool(obj.within_3km)
        dist = getattr(obj, "distance_km", None)
        return (dist <= 3.0) if dist is not None else True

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


class DonorRatingSerializer(serializers.ModelSerializer):
    reviewer_name = serializers.SerializerMethodField()
    donor_name = serializers.SerializerMethodField()

    class Meta:
        model = DonorRating
        fields = (
            "id",
            "reservation",
            "donor",
            "donor_name",
            "reviewer",
            "reviewer_name",
            "rating",
            "comment",
            "created_at",
        )
        read_only_fields = ("id", "donor", "reviewer", "created_at")

    def get_reviewer_name(self, obj):
        return obj.reviewer.display_name()

    def get_donor_name(self, obj):
        return obj.donor.display_name()

    def validate_rating(self, value):
        if value < 1 or value > 5:
            raise serializers.ValidationError("Rating must be between 1 and 5 stars.")
        return value


class ReservationSerializer(serializers.ModelSerializer):
    listing_title = serializers.CharField(source="listing.title", read_only=True)
    listing_category = serializers.CharField(source="listing.category", read_only=True)
    listing_unit = serializers.CharField(source="listing.unit", read_only=True)
    listing_module = serializers.CharField(source="listing.module_source", read_only=True)
    donor = serializers.IntegerField(source="listing.donor_id", read_only=True)
    donor_name = serializers.SerializerMethodField()
    donor_whatsapp = serializers.SerializerMethodField()
    donor_rating = serializers.SerializerMethodField()
    donor_rating_count = serializers.SerializerMethodField()
    donor_is_risky = serializers.SerializerMethodField()
    donor_is_banned = serializers.BooleanField(source="listing.donor.is_banned", read_only=True)
    my_rating = serializers.SerializerMethodField()
    recipient_name = serializers.SerializerMethodField()
    recipient_whatsapp = serializers.CharField(source="recipient.phone", read_only=True)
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
            "donor",
            "donor_name",
            "donor_whatsapp",
            "donor_rating",
            "donor_rating_count",
            "donor_is_risky",
            "donor_is_banned",
            "my_rating",
            "recipient",
            "recipient_name",
            "recipient_whatsapp",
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

    def _donor_stats(self, obj):
        donor_id = obj.listing.donor_id
        stats_map = self.context.get("donor_rating_stats_map")
        if stats_map is not None and donor_id in stats_map:
            return stats_map[donor_id]
        return get_donor_rating_stats(donor_id)

    def get_donor_name(self, obj):
        return obj.listing.donor.display_name()

    def get_donor_whatsapp(self, obj):
        return (obj.listing.contact_whatsapp or getattr(obj.listing.donor, "phone", "") or "").strip()

    def get_donor_rating(self, obj):
        return self._donor_stats(obj)["average_rating"]

    def get_donor_rating_count(self, obj):
        return self._donor_stats(obj)["rating_count"]

    def get_donor_is_risky(self, obj):
        return self._donor_stats(obj)["is_risky"]

    def get_my_rating(self, obj):
        rating_obj = getattr(obj, "donor_rating", None)
        if rating_obj is None:
            return None
        return {
            "id": rating_obj.id,
            "rating": rating_obj.rating,
            "comment": rating_obj.comment,
            "created_at": rating_obj.created_at,
        }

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
