"""Tests for Haversine geofencing, ranking S_ij, safety deadline lock, and reservation lifecycle."""
from datetime import timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from apps.marketplace.models import ListingEvent, SurplusListing
from apps.marketplace.services.geofence import compute_ranking_score, haversine_km
from apps.marketplace.services.lifecycle import (
    cancel_reservation,
    close_expired_listings,
    confirm_collection,
    create_listing_with_audit,
    reserve_listing,
)

User = get_user_model()


class MarketplaceLifecycleTests(TestCase):
    def setUp(self):
        self.retailer = User.objects.create_user(
            username="ret1",
            password="pass1234",
            role=User.Role.RETAILER,
            organization_name="Test Bakery",
            neighborhood="JP Nagar",
            address_private="Secret Bakery Door 42",
            latitude=12.9081,
            longitude=77.5868,
        )
        self.consumer = User.objects.create_user(
            username="con1",
            password="pass1234",
            role=User.Role.CONSUMER,
            neighborhood="JP Nagar",
            latitude=12.9063,
            longitude=77.5857,
            service_radius_km=3.0,
        )
        self.far_consumer = User.objects.create_user(
            username="far1",
            password="pass1234",
            role=User.Role.CONSUMER,
            neighborhood="Yelahanka",
            latitude=13.1007,
            longitude=77.5963,
            service_radius_km=3.0,
        )
        self.client = APIClient()

    def test_haversine_and_ranking_score(self):
        dist = haversine_km(12.9081, 77.5868, 12.9063, 77.5857)
        self.assertLess(dist, 1.0)
        urgent_score = compute_ranking_score(dist, remaining_hours=1.0, compatibility=1.0)
        relaxed_score = compute_ranking_score(dist, remaining_hours=12.0, compatibility=1.0)
        self.assertGreater(urgent_score, relaxed_score)

    def test_coordinate_masking_until_reservation(self):
        listing = SurplusListing(
            donor=self.retailer,
            title="Sourdough Bag",
            category=SurplusListing.Category.BAKERY,
            module_source=SurplusListing.ModuleSource.YELLOW_TAG,
            is_bundle=True,
            total_quantity=2,
            remaining_quantity=2,
            collection_deadline=timezone.now() + timedelta(hours=3),
            neighborhood="JP Nagar",
            pickup_address_private="Secret Bakery Door 42",
            latitude=12.9081,
            longitude=77.5868,
            pre_discount_value=Decimal("300.00"),
            sale_price=Decimal("100.00"),
            storage_notes="Ambient dry pack",
        )
        create_listing_with_audit(listing, self.retailer)

        # Public view masks address and exact coords
        self.client.force_authenticate(self.consumer)
        resp = self.client.get("/api/marketplace/listings/")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(len(resp.data), 1)
        self.assertTrue(resp.data[0]["coordinates_masked"])
        self.assertNotIn("Door 42", resp.data[0]["pickup_address"])

        # After reservation, exact address is revealed
        res = reserve_listing(listing.id, self.consumer, quantity=1, claim_route="sale")
        resp_after = self.client.get("/api/marketplace/listings/")
        self.assertFalse(resp_after.data[0]["coordinates_masked"])
        self.assertIn("Door 42", resp_after.data[0]["pickup_address"])

        # Confirm collection
        done = confirm_collection(res.id, self.consumer, packaging_ok=True)
        self.assertEqual(done.status, "collected")

    def test_cannot_extend_deadline_and_auto_closes(self):
        deadline = timezone.now() + timedelta(hours=2)
        listing = SurplusListing(
            donor=self.retailer,
            title="Meal Pack",
            category=SurplusListing.Category.PREPARED_FOOD,
            module_source=SurplusListing.ModuleSource.YELLOW_TAG,
            total_quantity=2,
            remaining_quantity=2,
            collection_deadline=deadline,
            neighborhood="JP Nagar",
            pickup_address_private="Door 42",
            latitude=12.9081,
            longitude=77.5868,
            storage_notes="Hot-held",
        )
        create_listing_with_audit(listing, self.retailer)

        self.client.force_authenticate(self.retailer)
        bad_patch = self.client.patch(
            f"/api/marketplace/listings/{listing.id}/",
            {"collection_deadline": (deadline + timedelta(hours=4)).isoformat()},
            format="json",
        )
        self.assertEqual(bad_patch.status_code, 400)

        # Simulate expired listing closure
        SurplusListing.objects.filter(pk=listing.id).update(
            collection_deadline=timezone.now() - timedelta(minutes=5)
        )
        closed = close_expired_listings()
        self.assertEqual(closed, 1)
        listing.refresh_from_db()
        self.assertEqual(listing.food_status, SurplusListing.FoodStatus.EXPIRED)
        self.assertTrue(ListingEvent.objects.filter(listing=listing, event_type="auto_expired").exists())

    def test_cancellation_pool_return_rule(self):
        listing = SurplusListing(
            donor=self.retailer,
            title="Croissants",
            category=SurplusListing.Category.BAKERY,
            module_source=SurplusListing.ModuleSource.YELLOW_TAG,
            total_quantity=3,
            remaining_quantity=3,
            collection_deadline=timezone.now() + timedelta(hours=2),
            neighborhood="JP Nagar",
            pickup_address_private="Door 42",
            latitude=12.9081,
            longitude=77.5868,
            storage_notes="Ambient",
        )
        create_listing_with_audit(listing, self.retailer)
        res = reserve_listing(listing.id, self.consumer, quantity=2)
        _, returned = cancel_reservation(res.id, self.consumer)
        self.assertTrue(returned)
        listing.refresh_from_db()
        self.assertEqual(listing.remaining_quantity, 3)
