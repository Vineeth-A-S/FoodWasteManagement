"""REST views for Surplus Marketplace, Yellow Tag Retailer module, reservations, and impact metrics."""
import statistics
from django.db.models import Q, Sum
from django.utils import timezone
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsListingOwnerOrAdmin
from apps.marketplace.models import (
    AlertNotification,
    DonorRating,
    ListingEvent,
    Reservation,
    SurplusListing,
    get_donor_rating_stats_map,
)
from apps.marketplace.serializers import (
    AlertNotificationSerializer,
    ListingEventSerializer,
    ReservationSerializer,
    SurplusListingSerializer,
)
from apps.marketplace.services.geofence import filter_and_rank_listings
from apps.marketplace.services.lifecycle import (
    cancel_reservation,
    close_expired_listings,
    confirm_collection,
    create_listing_with_audit,
    reserve_listing,
)


class SurplusListingViewSet(viewsets.ModelViewSet):
    """
    Unified surplus & Yellow Tag retailer endpoint.
    Supports geofenced Haversine discovery, ranking weights, publish/pause/reserve/events.
    """

    serializer_class = SurplusListingSerializer
    permission_classes = (permissions.IsAuthenticatedOrReadOnly, IsListingOwnerOrAdmin)

    def get_queryset(self):
        close_expired_listings()
        return SurplusListing.objects.select_related("donor").prefetch_related("events")

    def get_serializer_context(self):
        ctx = super().get_serializer_context()
        if self.request.user.is_authenticated:
            reserved_ids = set(
                Reservation.objects.filter(
                    recipient=self.request.user,
                    status__in=[
                        Reservation.Status.CONFIRMED,
                        Reservation.Status.COLLECTED,
                    ],
                ).values_list("listing_id", flat=True)
            )
            ctx["user_reserved_listing_ids"] = reserved_ids
        return ctx

    def list(self, request, *args, **kwargs):
        queryset = self.get_queryset()

        # Filters
        module_source = request.query_params.get("module_source")
        category = request.query_params.get("category")
        route = request.query_params.get("route")
        mine = request.query_params.get("mine") == "true"
        include_closed = request.query_params.get("include_closed") == "true"

        if module_source:
            queryset = queryset.filter(module_source=module_source)
        if category:
            queryset = queryset.filter(category=category)
        if route:
            if route == "donation":
                queryset = queryset.filter(
                    Q(route=SurplusListing.Route.DONATION) | Q(donation_eligible=True)
                )
            elif route == "sale":
                queryset = queryset.filter(
                    route__in=[SurplusListing.Route.SALE, SurplusListing.Route.BOTH]
                )
        if mine and request.user.is_authenticated:
            queryset = queryset.filter(donor=request.user)
        elif not include_closed:
            queryset = queryset.filter(
                platform_status=SurplusListing.PlatformStatus.ACTIVE,
                food_status__in=[
                    SurplusListing.FoodStatus.EDIBLE,
                    SurplusListing.FoodStatus.RESERVED,
                ],
                remaining_quantity__gt=0,
                donor__is_banned=False,
            )

        # User coordinates & geofence parameters
        default_lat = request.user.latitude if request.user.is_authenticated else 12.9063
        default_lon = request.user.longitude if request.user.is_authenticated else 77.5857
        default_rad = (
            request.user.service_radius_km if request.user.is_authenticated else 3.0
        )

        try:
            user_lat = float(request.query_params.get("lat", default_lat))
            user_lon = float(request.query_params.get("lon", default_lon))
            if not (-90.0 <= user_lat <= 90.0 and -180.0 <= user_lon <= 180.0):
                return Response(
                    {"detail": "Latitude must be between -90 and 90, longitude between -180 and 180."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            radius_km = min(10.0, max(0.5, float(request.query_params.get("radius_km", default_rad))))
            alpha = request.query_params.get("alpha")
            beta = request.query_params.get("beta")
            gamma = request.query_params.get("gamma")
            alpha_f = float(alpha) if alpha is not None else None
            beta_f = float(beta) if beta is not None else None
            gamma_f = float(gamma) if gamma is not None else None
        except ValueError:
            return Response(
                {"detail": "Invalid numeric geospatial or ranking parameter."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        preferred = (
            request.user.preferred_categories
            if request.user.is_authenticated
            else []
        )
        ranked = filter_and_rank_listings(
            queryset,
            user_lat=user_lat,
            user_lon=user_lon,
            radius_km=radius_km,
            preferred_categories=preferred,
            alpha=alpha_f,
            beta=beta_f,
            gamma=gamma_f,
            include_out_of_radius=(mine or request.query_params.get("all_distances") == "true"),
        )
        ctx = self.get_serializer_context()
        ctx["donor_rating_stats_map"] = get_donor_rating_stats_map(
            [item.donor_id for item in ranked]
        )
        serializer = self.get_serializer(ranked, many=True, context=ctx)
        return Response(serializer.data)

    def perform_create(self, serializer):
        user = self.request.user
        data = serializer.validated_data
        module_source = data.get("module_source", SurplusListing.ModuleSource.MARKETPLACE)
        if user.role == "retailer" and module_source == SurplusListing.ModuleSource.MARKETPLACE:
            module_source = SurplusListing.ModuleSource.YELLOW_TAG

        contact_whatsapp = (data.get("contact_whatsapp") or user.phone or "").strip()
        if contact_whatsapp and not user.phone:
            user.phone = contact_whatsapp
            user.save(update_fields=["phone"])

        listing = SurplusListing(
            donor=user,
            title=data["title"],
            description=data.get("description", ""),
            category=data["category"],
            module_source=module_source,
            is_bundle=data.get("is_bundle", module_source == SurplusListing.ModuleSource.YELLOW_TAG),
            total_quantity=data["total_quantity"],
            remaining_quantity=data["total_quantity"],
            unit=data.get("unit", "bundles"),
            unit_weight_kg=data.get("unit_weight_kg", 1.0),
            collection_deadline=data["collection_deadline"],
            neighborhood=data.get("neighborhood") or user.neighborhood,
            pickup_address_private=data.get("pickup_address_private")
            or user.address_private
            or user.neighborhood,
            contact_whatsapp=contact_whatsapp,
            latitude=data.get("latitude", user.latitude),
            longitude=data.get("longitude", user.longitude),
            route=data.get("route", SurplusListing.Route.BOTH),
            donation_eligible=data.get("donation_eligible", True),
            pre_discount_value=data.get("pre_discount_value", 0),
            sale_price=data.get("sale_price", 0),
            allergens=data.get("allergens", ""),
            storage_notes=data.get("storage_notes", ""),
        )
        create_listing_with_audit(listing, actor=user)
        serializer.instance = listing

    @action(detail=True, methods=["post"], permission_classes=[permissions.IsAuthenticated])
    def reserve(self, request, pk=None):
        quantity = float(request.data.get("quantity", 1))
        claim_route = request.data.get("claim_route", Reservation.ClaimRoute.SALE)
        try:
            reservation = reserve_listing(
                listing_id=int(pk),
                recipient=request.user,
                quantity=quantity,
                claim_route=claim_route,
            )
        except SurplusListing.DoesNotExist:
            return Response({"detail": "Listing not found."}, status=status.HTTP_404_NOT_FOUND)
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        return Response(ReservationSerializer(reservation).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"], permission_classes=[permissions.IsAuthenticated])
    def pause(self, request, pk=None):
        listing = self.get_object()
        if not (
            listing.donor_id == request.user.id
            or request.user.is_staff
            or request.user.role == "admin"
        ):
            return Response({"detail": "Not authorized to pause this listing."}, status=403)
        reason = request.data.get("reason", "Paused by donor or staff for safety review.")
        mark_damaged = bool(request.data.get("mark_damaged", False))

        prev_platform = listing.platform_status
        prev_food = listing.food_status
        listing.platform_status = SurplusListing.PlatformStatus.PAUSED
        listing.pause_reason = reason
        if mark_damaged:
            listing.food_status = SurplusListing.FoodStatus.DAMAGED
        listing.save(update_fields=["platform_status", "food_status", "pause_reason", "updated_at"])

        ListingEvent.objects.create(
            listing=listing,
            actor=request.user,
            event_type="marked_damaged" if mark_damaged else "paused",
            previous_food_status=prev_food,
            new_food_status=listing.food_status,
            previous_platform_status=prev_platform,
            new_platform_status=listing.platform_status,
            reason=reason,
        )
        return Response(self.get_serializer(listing).data)

    @action(detail=True, methods=["post"], permission_classes=[permissions.IsAuthenticated])
    def resume(self, request, pk=None):
        listing = self.get_object()
        if not (
            listing.donor_id == request.user.id
            or request.user.is_staff
            or request.user.role == "admin"
        ):
            return Response({"detail": "Not authorized to resume this listing."}, status=403)
        if getattr(listing.donor, "is_banned", False):
            return Response(
                {"detail": "Cannot resume a listing while the donor account is banned."},
                status=400,
            )
        if listing.collection_deadline <= timezone.now():
            return Response(
                {"detail": "Cannot resume an expired listing; safety extension prohibited."},
                status=400,
            )
        if listing.food_status == SurplusListing.FoodStatus.DAMAGED:
            return Response(
                {"detail": "Food marked damaged/unsuitable cannot be resumed."},
                status=400,
            )
        if not listing.storage_notes.strip():
            return Response(
                {"detail": "Cannot resume until mandatory storage/handling notes are provided."},
                status=400,
            )

        prev_platform = listing.platform_status
        listing.platform_status = SurplusListing.PlatformStatus.ACTIVE
        listing.pause_reason = ""
        listing.save(update_fields=["platform_status", "pause_reason", "updated_at"])

        ListingEvent.objects.create(
            listing=listing,
            actor=request.user,
            event_type="resumed",
            previous_food_status=listing.food_status,
            new_food_status=listing.food_status,
            previous_platform_status=prev_platform,
            new_platform_status=listing.platform_status,
            reason="Verified and resumed by owner/staff.",
        )
        return Response(self.get_serializer(listing).data)

    @action(detail=True, methods=["get"])
    def events(self, request, pk=None):
        listing = self.get_object()
        return Response(ListingEventSerializer(listing.events.all(), many=True).data)


class ReservationViewSet(viewsets.ReadOnlyModelViewSet):
    """View user's reservations or incoming reservations for a retailer/donor, confirm or cancel."""

    serializer_class = ReservationSerializer
    permission_classes = (permissions.IsAuthenticated,)

    def get_queryset(self):
        close_expired_listings()
        user = self.request.user
        scope = self.request.query_params.get("scope", "all")
        qs = Reservation.objects.select_related(
            "listing", "listing__donor", "recipient", "donor_rating"
        )
        if scope == "incoming":
            return qs.filter(listing__donor=user)
        if scope == "mine":
            return qs.filter(recipient=user)
        if user.is_staff or user.role == "admin":
            return qs
        return qs.filter(Q(recipient=user) | Q(listing__donor=user))

    def list(self, request, *args, **kwargs):
        queryset = list(self.filter_queryset(self.get_queryset()))
        ctx = self.get_serializer_context()
        ctx["donor_rating_stats_map"] = get_donor_rating_stats_map(
            [r.listing.donor_id for r in queryset]
        )
        serializer = self.get_serializer(queryset, many=True, context=ctx)
        return Response(serializer.data)

    @action(detail=True, methods=["post"])
    def confirm(self, request, pk=None):
        reservation = self.get_object()
        if not (
            reservation.recipient_id == request.user.id
            or reservation.listing.donor_id == request.user.id
            or request.user.is_staff
        ):
            return Response({"detail": "Not authorized to confirm collection."}, status=403)
        packaging_ok = bool(request.data.get("packaging_ok", True))
        notes = request.data.get("handover_notes", "")

        # Optional 1-5 star food-quality rating when receiver collects a free donation
        raw_rating = request.data.get("rating")
        rating_comment = str(request.data.get("rating_comment", "")).strip()[:255]
        parsed_rating = None
        if raw_rating is not None and raw_rating != "":
            if reservation.claim_route != Reservation.ClaimRoute.DONATION:
                return Response(
                    {"detail": "Food quality ratings are only for free shared food."},
                    status=400,
                )
            if reservation.recipient_id != request.user.id:
                return Response(
                    {"detail": "Only the person receiving the food can rate the donor."},
                    status=403,
                )
            try:
                parsed_rating = int(raw_rating)
            except (TypeError, ValueError):
                return Response({"detail": "Rating must be a whole number from 1 to 5."}, status=400)
            if not (1 <= parsed_rating <= 5):
                return Response({"detail": "Rating must be between 1 and 5 stars."}, status=400)

        try:
            updated = confirm_collection(
                reservation.id, actor=request.user, packaging_ok=packaging_ok, handover_notes=notes
            )
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=400)

        if packaging_ok and parsed_rating is not None and not hasattr(updated, "donor_rating"):
            DonorRating.objects.create(
                reservation=updated,
                donor=updated.listing.donor,
                reviewer=request.user,
                rating=parsed_rating,
                comment=rating_comment,
            )
            updated = Reservation.objects.select_related(
                "listing", "listing__donor", "recipient", "donor_rating"
            ).get(pk=updated.id)

        return Response(ReservationSerializer(updated).data)

    @action(detail=True, methods=["post"])
    def rate(self, request, pk=None):
        """Allow the receiver to rate a donor's food quality (1–5 stars) for free food."""
        reservation = self.get_object()
        if reservation.recipient_id != request.user.id:
            return Response(
                {"detail": "Only the person receiving the food can rate the donor."},
                status=403,
            )
        if reservation.claim_route != Reservation.ClaimRoute.DONATION:
            return Response(
                {"detail": "Only free shared food donations can be rated."},
                status=400,
            )
        if reservation.status != Reservation.Status.COLLECTED:
            return Response(
                {"detail": "You can rate the donor after receiving the food."},
                status=400,
            )
        if DonorRating.objects.filter(reservation=reservation).exists():
            return Response(
                {"detail": "You have already rated this pickup."},
                status=400,
            )

        try:
            score = int(request.data.get("rating"))
        except (TypeError, ValueError):
            return Response(
                {"detail": "Rating must be a whole number from 1 to 5."},
                status=400,
            )
        if not (1 <= score <= 5):
            return Response(
                {"detail": "Rating must be between 1 and 5 stars."},
                status=400,
            )

        comment = str(request.data.get("comment", "")).strip()[:255]
        DonorRating.objects.create(
            reservation=reservation,
            donor=reservation.listing.donor,
            reviewer=request.user,
            rating=score,
            comment=comment,
        )
        updated = Reservation.objects.select_related(
            "listing", "listing__donor", "recipient", "donor_rating"
        ).get(pk=reservation.id)
        return Response(ReservationSerializer(updated).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        reservation = self.get_object()
        if not (
            reservation.recipient_id == request.user.id
            or reservation.listing.donor_id == request.user.id
            or request.user.is_staff
        ):
            return Response({"detail": "Not authorized to cancel reservation."}, status=403)
        reason = request.data.get("reason", "")
        try:
            updated, returned_to_pool = cancel_reservation(
                reservation.id, actor=request.user, reason=reason
            )
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=400)
        data = ReservationSerializer(updated).data
        data["returned_to_pool"] = returned_to_pool
        return Response(data)


class AlertNotificationViewSet(viewsets.ReadOnlyModelViewSet):
    """Hyper-local notifications for active user."""

    serializer_class = AlertNotificationSerializer
    permission_classes = (permissions.IsAuthenticated,)

    def get_queryset(self):
        return AlertNotification.objects.select_related("listing").filter(
            recipient=self.request.user
        )

    @action(detail=True, methods=["post"])
    def acknowledge(self, request, pk=None):
        alert = self.get_object()
        alert.acknowledged = True
        alert.save(update_fields=["acknowledged"])
        return Response(AlertNotificationSerializer(alert).data)


class ImpactMetricsView(APIView):
    """
    Compute pilot evaluation metrics defined in Section 5:
    - Confirmed edible diversion D (kg) = sum q_i * I(sold_i | donated_i)
    - Retailer value recovery % (received vs pre-discount value)
    - Median & 90th-percentile notification latency L_i
    - Disposition breakdown (sold, donated, expired, damaged, active)
    """

    permission_classes = (permissions.AllowAny,)

    def get(self, request):
        close_expired_listings()
        collected = Reservation.objects.filter(status=Reservation.Status.COLLECTED)
        sold_qs = collected.filter(claim_route=Reservation.ClaimRoute.SALE)
        donated_qs = collected.filter(claim_route=Reservation.ClaimRoute.DONATION)

        sold_kg = round(
            sold_qs.aggregate(total=Sum("confirmed_weight_kg"))["total"] or 0.0, 2
        )
        donated_kg = round(
            donated_qs.aggregate(total=Sum("confirmed_weight_kg"))["total"] or 0.0, 2
        )
        total_diverted_kg = round(sold_kg + donated_kg, 2)

        # Value recovery on collected Yellow Tag / sale reservations
        received_value = float(sold_qs.aggregate(total=Sum("amount_paid"))["total"] or 0.0)
        pre_discount_total = 0.0
        for res in sold_qs.select_related("listing"):
            pre_discount_total += float(res.listing.pre_discount_value) * res.quantity
        value_recovery_pct = (
            round((received_value / pre_discount_total) * 100.0, 1)
            if pre_discount_total > 0
            else 0.0
        )

        # Notification latency L_i = t_accepted - t_created
        latencies = sorted(
            a.latency_seconds
            for a in AlertNotification.objects.filter(accepted_at__isnull=False)
        )
        median_latency = round(statistics.median(latencies), 3) if latencies else 0.0
        if latencies:
            idx_90 = min(len(latencies) - 1, int(0.9 * len(latencies)))
            p90_latency = round(latencies[idx_90], 3)
        else:
            p90_latency = 0.0

        listings_qs = SurplusListing.objects.all()
        exceptions = {
            "paused_listings": listings_qs.filter(
                platform_status=SurplusListing.PlatformStatus.PAUSED
            ).count(),
            "cancelled_reservations": Reservation.objects.filter(
                status=Reservation.Status.CANCELLED
            ).count(),
            "unacknowledged_alerts": AlertNotification.objects.filter(
                acknowledged=False
            ).count(),
        }

        return Response(
            {
                "confirmed_diversion_kg": total_diverted_kg,
                "sold_diversion_kg": sold_kg,
                "donated_diversion_kg": donated_kg,
                "monthly_target_kg_range": "50-100 kg/hub",
                "value_recovery_percent": value_recovery_pct,
                "received_value_inr": round(received_value, 2),
                "pre_discount_value_inr": round(pre_discount_total, 2),
                "alert_latency_median_s": median_latency,
                "alert_latency_p90_s": p90_latency,
                "alert_target_s": 30.0,
                "listings_summary": {
                    "total": listings_qs.count(),
                    "active": listings_qs.filter(
                        platform_status=SurplusListing.PlatformStatus.ACTIVE
                    ).count(),
                    "collected": listings_qs.filter(
                        food_status=SurplusListing.FoodStatus.COLLECTED
                    ).count(),
                    "expired": listings_qs.filter(
                        food_status=SurplusListing.FoodStatus.EXPIRED
                    ).count(),
                    "damaged": listings_qs.filter(
                        food_status=SurplusListing.FoodStatus.DAMAGED
                    ).count(),
                },
                "exceptions": exceptions,
                "recent_events": ListingEventSerializer(
                    ListingEvent.objects.select_related("actor")[:12], many=True
                ).data,
            }
        )
