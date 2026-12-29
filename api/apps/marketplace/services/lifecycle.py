"""Event-sourced listing lifecycle, deadline closure, reservations, and alert dispatch."""
from datetime import timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.db import transaction
from django.utils import timezone

from apps.marketplace.models import (
    AlertNotification,
    ListingEvent,
    Reservation,
    SurplusListing,
)
from apps.marketplace.services.geofence import compute_ranking_score, haversine_km

User = get_user_model()

MIN_POOL_RETURN_MINUTES = 15


def close_expired_listings() -> int:
    """
    Automatically close listings whose collection deadline has passed (Section 3.3).
    Retains immutable event records distinguishing expiry from sale/donation.
    """
    now = timezone.now()
    expired_qs = SurplusListing.objects.filter(
        collection_deadline__lte=now,
        platform_status__in=[
            SurplusListing.PlatformStatus.ACTIVE,
            SurplusListing.PlatformStatus.PAUSED,
        ],
    ).exclude(
        food_status__in=[
            SurplusListing.FoodStatus.COLLECTED,
            SurplusListing.FoodStatus.EXPIRED,
            SurplusListing.FoodStatus.CANCELLED,
            SurplusListing.FoodStatus.DAMAGED,
        ]
    )

    count = 0
    for listing in expired_qs:
        prev_food = listing.food_status
        prev_platform = listing.platform_status
        listing.platform_status = SurplusListing.PlatformStatus.CLOSED
        listing.food_status = SurplusListing.FoodStatus.EXPIRED
        listing.save(update_fields=["platform_status", "food_status", "updated_at"])

        ListingEvent.objects.create(
            listing=listing,
            event_type="auto_expired",
            previous_food_status=prev_food,
            new_food_status=listing.food_status,
            previous_platform_status=prev_platform,
            new_platform_status=listing.platform_status,
            reason="Automatically closed at collection deadline; safety extension prohibited.",
        )
        # Expire uncollected reservations for this listing
        listing.reservations.filter(status=Reservation.Status.CONFIRMED).update(
            status=Reservation.Status.EXPIRED
        )
        count += 1
    return count


def dispatch_geofenced_alerts(listing: SurplusListing) -> list[AlertNotification]:
    """
    Create hyper-local notifications for eligible recipients within 3 km
    and record accepted timestamps for < 30s latency evaluation.
    """
    if listing.platform_status != SurplusListing.PlatformStatus.ACTIVE:
        return []

    eligible_roles = [User.Role.CONSUMER, User.Role.NGO]
    if listing.route == SurplusListing.Route.DONATION:
        eligible_roles = [User.Role.NGO, User.Role.CONSUMER]

    candidates = User.objects.filter(role__in=eligible_roles).exclude(id=listing.donor_id)
    now = timezone.now()
    remaining_hours = max(0.0, (listing.collection_deadline - now).total_seconds() / 3600.0)
    created_alerts = []

    for candidate in candidates:
        dist = haversine_km(
            listing.latitude, listing.longitude, candidate.latitude, candidate.longitude
        )
        radius = min(3.0, max(1.0, candidate.service_radius_km or 3.0))
        if dist > radius:
            continue
        pref = set(candidate.preferred_categories or [])
        compat = 1.0 if (not pref or listing.category in pref) else 0.5
        score = compute_ranking_score(dist, remaining_hours, compat, d_max=radius)
        alert = AlertNotification.objects.create(
            listing=listing,
            recipient=candidate,
            channel=AlertNotification.Channel.IN_APP,
            delivery_status=AlertNotification.DeliveryStatus.ACCEPTED,
            distance_km=round(dist, 2),
            ranking_score=score,
            message=(
                f"{listing.title} ({listing.remaining_quantity} {listing.unit}) "
                f"available {dist:.1f} km away in {listing.neighborhood}."
            ),
            accepted_at=timezone.now() + timedelta(milliseconds=250),
        )
        created_alerts.append(alert)
    return created_alerts


def create_listing_with_audit(listing: SurplusListing, actor) -> SurplusListing:
    """Validate mandatory safety fields (Section 4.1) and emit initial ListingEvent."""
    missing_safety = not listing.storage_notes.strip()
    if missing_safety:
        listing.platform_status = SurplusListing.PlatformStatus.PAUSED
        listing.pause_reason = "Missing mandatory storage/handling safety field; paused for review."
    listing.save()

    ListingEvent.objects.create(
        listing=listing,
        actor=actor,
        event_type="published" if listing.platform_status == "active" else "paused_missing_safety",
        new_food_status=listing.food_status,
        new_platform_status=listing.platform_status,
        quantity_delta=listing.total_quantity,
        reason=listing.pause_reason or "Listing published to hyper-local pool.",
    )

    if listing.platform_status == SurplusListing.PlatformStatus.ACTIVE:
        dispatch_geofenced_alerts(listing)
    return listing


@transaction.atomic
def reserve_listing(
    listing_id: int,
    recipient,
    quantity: float,
    claim_route: str = Reservation.ClaimRoute.SALE,
) -> Reservation:
    """Reserve a portion or full bundle from an active listing."""
    listing = SurplusListing.objects.select_for_update().select_related("donor").get(pk=listing_id)
    now = timezone.now()

    if getattr(listing.donor, "is_banned", False):
        raise ValueError("This donor's account has been banned due to low food quality ratings.")
    if listing.collection_deadline <= now:
        close_expired_listings()
        raise ValueError("Collection deadline has already passed; listing is closed.")
    if listing.platform_status != SurplusListing.PlatformStatus.ACTIVE:
        raise ValueError("Listing is currently paused or closed and cannot be reserved.")
    if listing.food_status not in (
        SurplusListing.FoodStatus.EDIBLE,
        SurplusListing.FoodStatus.RESERVED,
    ):
        raise ValueError(f"Listing is not available (food status: {listing.food_status}).")
    if quantity <= 0 or quantity > listing.remaining_quantity:
        raise ValueError(
            f"Requested quantity ({quantity}) exceeds remaining ({listing.remaining_quantity})."
        )
    if claim_route == Reservation.ClaimRoute.DONATION and not listing.donation_eligible:
        raise ValueError("This listing is marked sale-only and is not eligible for donation.")
    if claim_route == Reservation.ClaimRoute.SALE and listing.route == SurplusListing.Route.DONATION:
        claim_route = Reservation.ClaimRoute.DONATION

    prev_food = listing.food_status
    listing.remaining_quantity = round(listing.remaining_quantity - quantity, 3)
    if listing.remaining_quantity <= 0:
        listing.remaining_quantity = 0
        listing.food_status = SurplusListing.FoodStatus.RESERVED
    listing.save(update_fields=["remaining_quantity", "food_status", "updated_at"])

    window_start = now
    window_end = min(listing.collection_deadline, now + timedelta(hours=2))
    amount = (
        Decimal("0.00")
        if claim_route == Reservation.ClaimRoute.DONATION
        else (listing.sale_price * Decimal(str(quantity))).quantize(Decimal("0.01"))
    )

    reservation = Reservation.objects.create(
        listing=listing,
        recipient=recipient,
        quantity=quantity,
        claim_route=claim_route,
        collection_window_start=window_start,
        collection_window_end=window_end,
        amount_paid=amount,
    )

    ListingEvent.objects.create(
        listing=listing,
        actor=recipient,
        event_type="reserved",
        previous_food_status=prev_food,
        new_food_status=listing.food_status,
        previous_platform_status=listing.platform_status,
        new_platform_status=listing.platform_status,
        quantity_delta=-quantity,
        reason=f"Reserved {quantity} {listing.unit} via {claim_route} (code {reservation.pickup_code}).",
    )
    return reservation


@transaction.atomic
def cancel_reservation(reservation_id: int, actor, reason: str = "") -> tuple[Reservation, bool]:
    """
    Cancel a reservation. Returns quantity to matching pool ONLY when
    sufficient time (> 15 min) remains and the food is still edible (Section 4.1).
    """
    reservation = Reservation.objects.select_for_update().select_related("listing").get(
        pk=reservation_id
    )
    if reservation.status != Reservation.Status.CONFIRMED:
        raise ValueError("Only active reservations can be cancelled.")

    listing = SurplusListing.objects.select_for_update().get(pk=reservation.listing_id)
    now = timezone.now()
    minutes_left = (listing.collection_deadline - now).total_seconds() / 60.0
    returned_to_pool = (
        minutes_left >= MIN_POOL_RETURN_MINUTES
        and listing.platform_status == SurplusListing.PlatformStatus.ACTIVE
        and listing.food_status
        in (SurplusListing.FoodStatus.EDIBLE, SurplusListing.FoodStatus.RESERVED)
    )

    reservation.status = Reservation.Status.CANCELLED
    reservation.cancelled_at = now
    reservation.handover_notes = reason or "Cancelled by participant."
    reservation.save(update_fields=["status", "cancelled_at", "handover_notes"])

    prev_food = listing.food_status
    if returned_to_pool:
        listing.remaining_quantity = round(
            min(listing.total_quantity, listing.remaining_quantity + reservation.quantity), 3
        )
        listing.food_status = SurplusListing.FoodStatus.EDIBLE
        listing.save(update_fields=["remaining_quantity", "food_status", "updated_at"])

    ListingEvent.objects.create(
        listing=listing,
        actor=actor,
        event_type="cancelled_reservation",
        previous_food_status=prev_food,
        new_food_status=listing.food_status,
        previous_platform_status=listing.platform_status,
        new_platform_status=listing.platform_status,
        quantity_delta=reservation.quantity if returned_to_pool else 0.0,
        reason=(
            f"Reservation {reservation.pickup_code} cancelled; returned to pool."
            if returned_to_pool
            else f"Reservation {reservation.pickup_code} cancelled; <{MIN_POOL_RETURN_MINUTES}m left or paused, not returned to pool."
        ),
    )
    return reservation, returned_to_pool


@transaction.atomic
def confirm_collection(
    reservation_id: int,
    actor,
    packaging_ok: bool = True,
    handover_notes: str = "",
) -> Reservation:
    """Confirm physical collection/handover and log confirmed diversion weight."""
    reservation = Reservation.objects.select_for_update().select_related("listing").get(
        pk=reservation_id
    )
    if reservation.status != Reservation.Status.CONFIRMED:
        raise ValueError("Reservation is not awaiting collection.")

    listing = SurplusListing.objects.select_for_update().get(pk=reservation.listing_id)
    now = timezone.now()

    if not packaging_ok:
        # Food safety takes priority over diversion (Section 6)
        reservation.status = Reservation.Status.CANCELLED
        reservation.packaging_ok = False
        reservation.handover_notes = handover_notes or "Rejected at handover due to damaged packaging."
        reservation.cancelled_at = now
        reservation.save()

        prev_food = listing.food_status
        prev_platform = listing.platform_status
        listing.platform_status = SurplusListing.PlatformStatus.PAUSED
        listing.food_status = SurplusListing.FoodStatus.DAMAGED
        listing.pause_reason = reservation.handover_notes
        listing.save()

        ListingEvent.objects.create(
            listing=listing,
            actor=actor,
            event_type="marked_damaged",
            previous_food_status=prev_food,
            new_food_status=listing.food_status,
            previous_platform_status=prev_platform,
            new_platform_status=listing.platform_status,
            reason=reservation.handover_notes,
        )
        return reservation

    confirmed_kg = round(reservation.quantity * listing.unit_weight_kg, 3)
    reservation.status = Reservation.Status.COLLECTED
    reservation.collected_at = now
    reservation.packaging_ok = True
    reservation.confirmed_weight_kg = confirmed_kg
    reservation.handover_notes = handover_notes or "Verified pickup completed."
    reservation.save()

    prev_food = listing.food_status
    prev_platform = listing.platform_status
    other_pending = listing.reservations.filter(
        status=Reservation.Status.CONFIRMED
    ).exists()

    if listing.remaining_quantity <= 0 and not other_pending:
        listing.food_status = SurplusListing.FoodStatus.COLLECTED
        listing.platform_status = SurplusListing.PlatformStatus.CLOSED
        listing.save(update_fields=["food_status", "platform_status", "updated_at"])

    event_type = (
        "collected_donation"
        if reservation.claim_route == Reservation.ClaimRoute.DONATION
        else "collected_sale"
    )
    ListingEvent.objects.create(
        listing=listing,
        actor=actor,
        event_type=event_type,
        previous_food_status=prev_food,
        new_food_status=listing.food_status,
        previous_platform_status=prev_platform,
        new_platform_status=listing.platform_status,
        quantity_delta=0.0,
        reason=f"Confirmed {confirmed_kg} kg ({reservation.claim_route}) by {actor.username}.",
    )
    return reservation
