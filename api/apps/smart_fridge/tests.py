"""Tests for Household Smart-Fridge OCR pipeline, 48h reminders, and donation workflow."""
from datetime import date, timedelta
import io

from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase
from PIL import Image
from rest_framework.test import APIClient

from apps.marketplace.models import SurplusListing
from apps.smart_fridge.models import FridgeItem

User = get_user_model()


class SmartFridgeTests(TestCase):
    def setUp(self):
        self.household = User.objects.create_user(
            username="hh1",
            password="pass1234",
            role=User.Role.HOUSEHOLD,
            neighborhood="JP Nagar 3rd Phase",
            address_private="Flat 101, Secret Home",
            latitude=12.9052,
            longitude=77.5912,
        )
        self.client = APIClient()
        self.client.force_authenticate(self.household)

    def test_ocr_image_preprocessing_and_confirmation_and_donation(self):
        img = Image.new("RGB", (200, 120), color=(240, 240, 235))
        buf = io.BytesIO()
        img.save(buf, format="PNG")
        buf.seek(0)
        upload = SimpleUploadedFile("grocery_receipt.png", buf.read(), content_type="image/png")

        scan_resp = self.client.post(
            "/api/smart-fridge/ocr-drafts/scan/",
            {"image": upload},
            format="multipart",
        )
        self.assertEqual(scan_resp.status_code, 201)
        draft_id = scan_resp.data["id"]
        self.assertGreaterEqual(len(scan_resp.data["extracted_items"]), 3)
        self.assertTrue(scan_resp.data["preprocessed_image"])

        confirm_resp = self.client.post(
            f"/api/smart-fridge/ocr-drafts/{draft_id}/confirm/",
            {"items": scan_resp.data["extracted_items"]},
            format="json",
        )
        self.assertEqual(confirm_resp.status_code, 201)
        first_item_id = confirm_resp.data["created_items"][0]["id"]

        # Offer sealed item for donation -> creates masked household_surplus listing
        donate_resp = self.client.post(
            f"/api/smart-fridge/items/{first_item_id}/offer-donation/",
            {"storage_notes": "Kept sealed at 4 C"},
            format="json",
        )
        self.assertEqual(donate_resp.status_code, 201)
        listing = SurplusListing.objects.get(pk=donate_resp.data["listing_id"])
        self.assertEqual(listing.module_source, SurplusListing.ModuleSource.HOUSEHOLD)
        self.assertEqual(listing.route, SurplusListing.Route.DONATION)

        # Verify 48h alert endpoint works for near-expiry item
        FridgeItem.objects.filter(pk=confirm_resp.data["created_items"][1]["id"]).update(
            purchase_date=date.today() - timedelta(days=4),
        )
        alerts_resp = self.client.get("/api/smart-fridge/items/alerts/")
        self.assertEqual(alerts_resp.status_code, 200)

        # Verify export governance endpoint
        export_resp = self.client.get("/api/smart-fridge/items/export/")
        self.assertEqual(export_resp.status_code, 200)
