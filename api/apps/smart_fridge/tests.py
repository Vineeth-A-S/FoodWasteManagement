"""Tests for Household Smart-Fridge Tesseract OCR pipeline, >2-day reminders, and status tracking."""
from datetime import date, timedelta
import io
import tempfile

from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, override_settings
from PIL import Image, ImageDraw, ImageFont
from rest_framework.test import APIClient

from apps.marketplace.models import SurplusListing
from apps.smart_fridge.models import FridgeItem, FridgeNotification
from apps.smart_fridge.services.ocr_pipeline import is_tesseract_available

User = get_user_model()


def _make_receipt_png(purchase_date: date) -> SimpleUploadedFile:
    """Draw a synthetic grocery receipt image for real Tesseract OCR testing."""
    img = Image.new("RGB", (900, 520), color=(255, 255, 255))
    draw = ImageDraw.Draw(img)
    try:
        font = ImageFont.truetype("/usr/share/fonts/TTF/DejaVuSans.ttf", 28)
    except Exception:
        try:
            font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 28)
        except Exception:
            font = ImageFont.load_default()

    lines = [
        "GREEN VALLEY GROCERS",
        f"DATE: {purchase_date.strftime('%Y-%m-%d')}",
        "1. Fresh Milk 1L x2 Rs 110",
        "2. Organic Spinach x1 Rs 40",
        "3. Sandwich Bread x1 Rs 55",
        "4. Paneer 250g x2 Rs 190",
        "TOTAL Rs 395",
    ]
    y = 40
    for line in lines:
        draw.text((50, y), line, fill=(0, 0, 0), font=font)
        y += 62

    buf = io.BytesIO()
    img.save(buf, format="PNG")
    buf.seek(0)
    return SimpleUploadedFile("grocery_receipt.png", buf.read(), content_type="image/png")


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

    def test_real_tesseract_ocr_extracts_items_qty_date_and_triggers_2day_reminder(self):
        self.assertTrue(is_tesseract_available(), "Tesseract binary + pytesseract should be installed.")
        purchase_dt = date.today() - timedelta(days=4)

        with tempfile.TemporaryDirectory() as media_dir:
            with override_settings(
                MEDIA_ROOT=media_dir,
                STORAGES={
                    "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
                    "staticfiles": {
                        "BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"
                    },
                },
            ):
                upload = _make_receipt_png(purchase_dt)
                scan_resp = self.client.post(
                    "/api/smart-fridge/ocr-drafts/scan/",
                    {"image": upload},
                    format="multipart",
                )
                self.assertEqual(scan_resp.status_code, 201)
                self.assertEqual(scan_resp.data["ocr_engine"], "tesseract")
                self.assertEqual(scan_resp.data["purchase_date"], purchase_dt.isoformat())
                self.assertTrue(scan_resp.data["preprocessed_image"])
                self.assertGreaterEqual(len(scan_resp.data["extracted_items"]), 3)

                draft_id = scan_resp.data["id"]
                confirm_resp = self.client.post(
                    f"/api/smart-fridge/ocr-drafts/{draft_id}/confirm/",
                    {"items": scan_resp.data["extracted_items"]},
                    format="json",
                )
                self.assertEqual(confirm_resp.status_code, 201)
                created = confirm_resp.data["created_items"]
                self.assertGreaterEqual(len(created), 3)
                self.assertEqual(created[0]["purchase_date"], purchase_dt.isoformat())
                self.assertEqual(created[0]["days_in_fridge"], 4)
                self.assertTrue(created[0]["over_two_days"])

                # Persistent notifications created for items > 2 days in fridge
                notif_resp = self.client.get("/api/smart-fridge/notifications/")
                self.assertEqual(notif_resp.status_code, 200)
                self.assertEqual(len(notif_resp.data), len(created))
                self.assertFalse(notif_resp.data[0]["is_read"])

                # Marking item consumed updates status & marks its notification read
                first_id = created[0]["id"]
                consume_resp = self.client.post(f"/api/smart-fridge/items/{first_id}/consume/")
                self.assertEqual(consume_resp.status_code, 200)
                self.assertEqual(consume_resp.data["status"], FridgeItem.Status.CONSUMED)
                self.assertFalse(
                    FridgeNotification.objects.get(fridge_item_id=first_id).is_read is False
                )

                # Offer another sealed item for donation -> creates masked household_surplus listing
                second_id = created[1]["id"]
                donate_resp = self.client.post(
                    f"/api/smart-fridge/items/{second_id}/offer-donation/",
                    {"storage_notes": "Kept sealed at 4 C"},
                    format="json",
                )
                self.assertEqual(donate_resp.status_code, 201)
                listing = SurplusListing.objects.get(pk=donate_resp.data["listing_id"])
                self.assertEqual(listing.module_source, SurplusListing.ModuleSource.HOUSEHOLD)
                self.assertEqual(listing.route, SurplusListing.Route.DONATION)

                # Fresh item bought today should NOT generate >2-day notification
                fresh_resp = self.client.post(
                    "/api/smart-fridge/items/",
                    {
                        "name": "Fresh Apples",
                        "quantity": 4,
                        "storage_location": "fridge",
                        "purchase_date": date.today().isoformat(),
                        "is_sealed": True,
                    },
                    format="json",
                )
                self.assertEqual(fresh_resp.status_code, 201)
                self.assertEqual(fresh_resp.data["days_in_fridge"], 0)
                self.assertFalse(fresh_resp.data["over_two_days"])
                self.assertFalse(
                    FridgeNotification.objects.filter(fridge_item_id=fresh_resp.data["id"]).exists()
                )

                # Export includes notifications
                export_resp = self.client.get("/api/smart-fridge/items/export/")
                self.assertEqual(export_resp.status_code, 200)
                self.assertIn("notifications", export_resp.json())

    def test_filters_out_non_grocery_receipt_lines_and_blocks_them_on_confirm(self):
        raw_receipt = "\n".join([
            "Store #9156",
            "240 Example Avenue",
            "Metro City, NY 10018",
            "Date: 13/11/2026",
            "Customer: Dario Ashford",
            "Member ID: AC-551266",
            "Large Eggs 12ct        4.99",
            "Ground coffee 120z     8.50",
            "Orange Juice 52oz      5.25",
            "whole Milk 1 gal       3.99",
            "Subtotal              22.73",
            "Entry Method Chip Insert",
        ])
        scan_resp = self.client.post(
            "/api/smart-fridge/ocr-drafts/scan/",
            {"raw_text": raw_receipt, "source": "text_paste"},
            format="json",
        )
        self.assertEqual(scan_resp.status_code, 201)
        names = [it["name"] for it in scan_resp.data["extracted_items"]]
        self.assertEqual(names, ["Eggs", "Ground Coffee", "Orange Juice", "Whole Milk"])
        self.assertEqual(scan_resp.data["purchase_date"], "2026-11-13")

        # Verify confirm() also rejects non-grocery items sent directly to the API
        draft_id = scan_resp.data["id"]
        confirm_resp = self.client.post(
            f"/api/smart-fridge/ocr-drafts/{draft_id}/confirm/",
            {
                "items": [
                    *scan_resp.data["extracted_items"],
                    {"name": "Store #9156", "quantity": 1, "purchase_date": "2026-11-13"},
                    {"name": "Entry Method Chip Insert", "quantity": 1, "purchase_date": "2026-11-13"},
                ]
            },
            format="json",
        )
        self.assertEqual(confirm_resp.status_code, 201)
        saved_names = [it["name"] for it in confirm_resp.data["created_items"]]
        self.assertEqual(saved_names, ["Eggs", "Ground Coffee", "Orange Juice", "Whole Milk"])
        self.assertEqual(
            confirm_resp.data["rejected_items"],
            ["Store #9156", "Entry Method Chip Insert"],
        )

    def test_cloudinary_config_url_and_rewind_on_upload(self):
        import os
        import subprocess
        import sys
        from pathlib import Path
        from unittest.mock import patch

        api_dir = str(Path(__file__).resolve().parents[2])

        # 1. Verify separate CLOUDINARY_* keys enable MediaCloudinaryStorage
        env_keys = {
            **os.environ,
            "DATABASE_URL": "sqlite:///db.sqlite3",
            "CLOUDINARY_URL": "",
            "CLOUDINARY_CLOUD_NAME": "demo-cloud",
            "CLOUDINARY_API_KEY": "1234567890",
            "CLOUDINARY_API_SECRET": "super-secret-value",
            "CLOUDINARY_MEDIA_PREFIX": "harvestloop",
        }
        code = """
import os, django
os.environ['DJANGO_SETTINGS_MODULE'] = 'config.settings'
django.setup()
from django.conf import settings
from django.core.files.base import ContentFile
from unittest.mock import patch
from cloudinary_storage.storage import MediaCloudinaryStorage

assert settings.USE_CLOUDINARY is True
assert settings.STORAGES['default']['BACKEND'] == 'cloudinary_storage.storage.MediaCloudinaryStorage'
assert settings.CLOUDINARY_STORAGE['PREFIX'] == 'harvestloop'
s = MediaCloudinaryStorage()
with patch('cloudinary.uploader.upload', return_value={'public_id': 'harvestloop/ocr_originals/test_abc'}) as up:
    saved = s.save('ocr_originals/test.png', ContentFile(b'PNGDATA'))
    assert saved == 'harvestloop/ocr_originals/test_abc', saved
    assert up.call_args.kwargs['folder'] == 'harvestloop/ocr_originals', up.call_args.kwargs
    url = s.url(saved)
    assert url.startswith('https://res.cloudinary.com/demo-cloud/image/upload/'), url
print('OK_KEYS')
"""
        proc = subprocess.run(
            [sys.executable, "-c", code],
            cwd=api_dir,
            env=env_keys,
            capture_output=True,
            text=True,
            check=False,
        )
        self.assertEqual(proc.returncode, 0, f"stderr: {proc.stderr}\nstdout: {proc.stdout}")
        self.assertIn("OK_KEYS", proc.stdout)

        # 2. Verify single CLOUDINARY_URL also enables MediaCloudinaryStorage
        env_url = {
            **os.environ,
            "DATABASE_URL": "sqlite:///db.sqlite3",
            "CLOUDINARY_CLOUD_NAME": "",
            "CLOUDINARY_API_KEY": "",
            "CLOUDINARY_API_SECRET": "",
            "CLOUDINARY_URL": "cloudinary://987654:mysecret@url-cloud",
        }
        code_url = (
            "import os, django; os.environ['DJANGO_SETTINGS_MODULE']='config.settings'; "
            "django.setup(); from django.conf import settings; "
            "assert settings.USE_CLOUDINARY is True; "
            "assert settings.CLOUDINARY_CLOUD_NAME == 'url-cloud'; "
            "assert settings.CLOUDINARY_API_KEY == '987654'; "
            "assert settings.CLOUDINARY_API_SECRET == 'mysecret'; "
            "print('OK_URL')"
        )
        proc_url = subprocess.run(
            [sys.executable, "-c", code_url],
            cwd=api_dir,
            env=env_url,
            capture_output=True,
            text=True,
            check=False,
        )
        self.assertEqual(proc_url.returncode, 0, f"stderr: {proc_url.stderr}\nstdout: {proc_url.stdout}")
        self.assertIn("OK_URL", proc_url.stdout)

        # 3. Verify purge_records deletes stored images on drafts
        with tempfile.TemporaryDirectory() as media_dir:
            with override_settings(
                MEDIA_ROOT=media_dir,
                STORAGES={
                    "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
                    "staticfiles": {
                        "BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"
                    },
                },
            ):
                upload = _make_receipt_png(date.today())
                scan_resp = self.client.post(
                    "/api/smart-fridge/ocr-drafts/scan/",
                    {"image": upload},
                    format="multipart",
                )
                self.assertEqual(scan_resp.status_code, 201)
                self.assertTrue(scan_resp.data["original_image"])
                with patch("django.db.models.fields.files.FieldFile.delete") as mock_del:
                    purge_resp = self.client.delete("/api/smart-fridge/items/purge/")
                    self.assertEqual(purge_resp.status_code, 200)
                    self.assertEqual(mock_del.call_count, 2)
