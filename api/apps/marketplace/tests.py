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

    def test_live_location_3km_filter_and_validation(self):
        # Near listing ~0.23 km from consumer (12.9063, 77.5857)
        near = SurplusListing(
            donor=self.retailer,
            title="Near Bread",
            category=SurplusListing.Category.BAKERY,
            module_source=SurplusListing.ModuleSource.YELLOW_TAG,
            total_quantity=2,
            remaining_quantity=2,
            collection_deadline=timezone.now() + timedelta(hours=3),
            neighborhood="JP Nagar",
            pickup_address_private="Shop 1",
            latitude=12.9081,
            longitude=77.5868,
            storage_notes="Dry pack",
        )
        create_listing_with_audit(near, self.retailer)

        # Far listing ~21.6 km away (Yelahanka)
        far = SurplusListing(
            donor=self.retailer,
            title="Far Meals",
            category=SurplusListing.Category.PREPARED_FOOD,
            module_source=SurplusListing.ModuleSource.YELLOW_TAG,
            total_quantity=2,
            remaining_quantity=2,
            collection_deadline=timezone.now() + timedelta(hours=3),
            neighborhood="Yelahanka",
            pickup_address_private="Shop 2",
            latitude=13.1007,
            longitude=77.5963,
            storage_notes="Hot-held",
        )
        create_listing_with_audit(far, self.retailer)

        # Default strict 3 km filter from consumer's live coordinates
        resp = self.client.get(
            "/api/marketplace/listings/?lat=12.9063&lon=77.5857&radius_km=3.0"
        )
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(len(resp.data), 1)
        self.assertEqual(resp.data[0]["title"], "Near Bread")
        self.assertTrue(resp.data[0]["within_3km"])
        self.assertLess(resp.data[0]["distance_km"], 1.0)

        # Show all distances explicitly flags far item outside 3 km
        resp_all = self.client.get(
            "/api/marketplace/listings/?lat=12.9063&lon=77.5857&radius_km=3.0&all_distances=true"
        )
        self.assertEqual(resp_all.status_code, 200)
        by_title = {item["title"]: item for item in resp_all.data}
        self.assertTrue(by_title["Near Bread"]["within_3km"])
        self.assertFalse(by_title["Far Meals"]["within_3km"])
        self.assertGreater(by_title["Far Meals"]["distance_km"], 20.0)

        # Invalid latitude returns 400
        bad = self.client.get("/api/marketplace/listings/?lat=999&lon=77.5857")
        self.assertEqual(bad.status_code, 400)

    def test_donor_rating_average_and_risky_flag(self):
        receiver2 = User.objects.create_user(
            username="con2",
            password="pass1234",
            role=User.Role.CONSUMER,
            neighborhood="JP Nagar",
            latitude=12.9063,
            longitude=77.5857,
            service_radius_km=3.0,
        )
        donation = SurplusListing(
            donor=self.retailer,
            title="Free Surplus Produce",
            category=SurplusListing.Category.PRODUCE,
            module_source=SurplusListing.ModuleSource.HOUSEHOLD,
            total_quantity=5,
            remaining_quantity=5,
            collection_deadline=timezone.now() + timedelta(hours=3),
            neighborhood="JP Nagar",
            pickup_address_private="Flat 10",
            latitude=12.9081,
            longitude=77.5868,
            route=SurplusListing.Route.DONATION,
            donation_eligible=True,
            storage_notes="Dry crate",
        )
        create_listing_with_audit(donation, self.retailer)

        # Receiver 1 confirms free donation and rates 2/5 in the same step
        r1 = reserve_listing(donation.id, self.consumer, quantity=1, claim_route="donation")
        self.client.force_authenticate(self.consumer)
        confirm_resp = self.client.post(
            f"/api/marketplace/reservations/{r1.id}/confirm/",
            {"packaging_ok": True, "rating": 2, "rating_comment": "Stale veggies"},
            format="json",
        )
        self.assertEqual(confirm_resp.status_code, 200)
        self.assertEqual(confirm_resp.data["donor_rating"], 2.0)
        self.assertEqual(confirm_resp.data["donor_rating_count"], 1)
        self.assertTrue(confirm_resp.data["donor_is_risky"])

        # Duplicate rating is blocked
        dup = self.client.post(
            f"/api/marketplace/reservations/{r1.id}/rate/",
            {"rating": 5},
            format="json",
        )
        self.assertEqual(dup.status_code, 400)

        # Nearby listing now surfaces risky warning + rating
        list_resp = self.client.get(
            "/api/marketplace/listings/?lat=12.9063&lon=77.5857&radius_km=3.0"
        )
        self.assertEqual(list_resp.status_code, 200)
        self.assertEqual(list_resp.data[0]["donor_rating"], 2.0)
        self.assertTrue(list_resp.data[0]["donor_is_risky"])

        # Receiver 2 picks up and rates 3/5 -> average = 2.5 (NOT risky, strictly < 2.5)
        r2 = reserve_listing(donation.id, receiver2, quantity=1, claim_route="donation")
        self.client.force_authenticate(receiver2)
        self.client.post(f"/api/marketplace/reservations/{r2.id}/confirm/", {}, format="json")
        rate_resp = self.client.post(
            f"/api/marketplace/reservations/{r2.id}/rate/",
            {"rating": 3, "comment": "Okay quality"},
            format="json",
        )
        self.assertEqual(rate_resp.status_code, 201)
        self.assertEqual(rate_resp.data["donor_rating"], 2.5)
        self.assertEqual(rate_resp.data["donor_rating_count"], 2)
        self.assertFalse(rate_resp.data["donor_is_risky"])

        # Donor cannot rate themselves
        r3 = reserve_listing(donation.id, self.consumer, quantity=1, claim_route="donation")
        confirm_collection(r3.id, self.consumer)
        self.client.force_authenticate(self.retailer)
        self_rate = self.client.post(
            f"/api/marketplace/reservations/{r3.id}/rate/",
            {"rating": 5},
            format="json",
        )
        self.assertEqual(self_rate.status_code, 403)

        # Out-of-range rating is rejected
        self.client.force_authenticate(self.consumer)
        bad_rate = self.client.post(
            f"/api/marketplace/reservations/{r3.id}/rate/",
            {"rating": 6},
            format="json",
        )
        self.assertEqual(bad_rate.status_code, 400)

        # Paid sale cannot be rated
        sale_listing = SurplusListing(
            donor=self.retailer,
            title="Paid Bag",
            category=SurplusListing.Category.BAKERY,
            module_source=SurplusListing.ModuleSource.YELLOW_TAG,
            total_quantity=2,
            remaining_quantity=2,
            collection_deadline=timezone.now() + timedelta(hours=3),
            neighborhood="JP Nagar",
            pickup_address_private="Shop 1",
            latitude=12.9081,
            longitude=77.5868,
            route=SurplusListing.Route.SALE,
            donation_eligible=False,
            storage_notes="Dry pack",
        )
        create_listing_with_audit(sale_listing, self.retailer)
        r_sale = reserve_listing(sale_listing.id, self.consumer, quantity=1, claim_route="sale")
        confirm_collection(r_sale.id, self.consumer)
        sale_rate = self.client.post(
            f"/api/marketplace/reservations/{r_sale.id}/rate/",
            {"rating": 4},
            format="json",
        )
        self.assertEqual(sale_rate.status_code, 400)

        # User profile exposes average_rating, rating_count, is_risky
        self.client.force_authenticate(self.retailer)
        me_resp = self.client.get("/api/auth/me/")
        self.assertEqual(me_resp.status_code, 200)
        self.assertEqual(me_resp.data["average_rating"], 2.5)
        self.assertEqual(me_resp.data["rating_count"], 2)
        self.assertFalse(me_resp.data["is_risky"])
