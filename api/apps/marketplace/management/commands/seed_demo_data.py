"""Seed hyper-local Bengaluru demo data across Marketplace, Yellow Tag, and Smart-Fridge."""
from datetime import date, timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.utils import timezone

from apps.marketplace.models import (
    AlertNotification,
    ListingEvent,
    Reservation,
    SurplusListing,
)
from apps.marketplace.services.lifecycle import (
    confirm_collection,
    create_listing_with_audit,
    reserve_listing,
)
from apps.smart_fridge.models import FridgeItem, OCRDraft
from apps.smart_fridge.services.shelf_life import compute_reminder_dates

User = get_user_model()


class Command(BaseCommand):
    help = "Seed hyper-local demo accounts, Yellow Tag bundles, Surplus listings, and Smart-Fridge items."

    def handle(self, *args, **options):
        if User.objects.filter(username="bakery_yellowtag").exists():
            self.stdout.write(self.style.WARNING("Demo data already seeded."))
            return

        now = timezone.now()

        # 1. Stakeholders around JP Nagar / Jayanagar, Bengaluru (within 1-3 km)
        bakery = User.objects.create_user(
            username="bakery_yellowtag",
            password="demo1234",
            email="bakery@yellowtag.local",
            role=User.Role.RETAILER,
            organization_name="Artisan Crust Bakery & Cafe",
            neighborhood="JP Nagar 2nd Phase",
            phone="+91 98450 11223",
            address_private="Shop 14, 15th Cross, JP Nagar 2nd Phase, Bengaluru",
            latitude=12.9081,
            longitude=77.5868,
            service_radius_km=3.0,
            preferred_categories=["bakery", "mixed_bundle"],
            verified=True,
        )
        bistro = User.objects.create_user(
            username="hotel_tiffin",
            password="demo1234",
            email="tiffin@yellowtag.local",
            role=User.Role.RETAILER,
            organization_name="Udupi Garden Kitchen",
            neighborhood="Jayanagar 4th Block",
            phone="+91 98450 22334",
            address_private="42, 11th Main Rd, Jayanagar 4th Block, Bengaluru",
            latitude=12.9250,
            longitude=77.5838,
            service_radius_km=3.0,
            preferred_categories=["prepared_food"],
            verified=True,
        )
        household = User.objects.create_user(
            username="household_ananya",
            password="demo1234",
            email="ananya@home.local",
            role=User.Role.HOUSEHOLD,
            first_name="Ananya",
            last_name="Rao",
            neighborhood="JP Nagar 3rd Phase",
            phone="+91 98450 33445",
            address_private="Flat 302, Greenview Apts, JP Nagar 3rd Phase",
            latitude=12.9052,
            longitude=77.5912,
            service_radius_km=3.0,
            preferred_categories=["produce", "dairy", "bakery"],
            verified=True,
        )
        consumer = User.objects.create_user(
            username="consumer_rohan",
            password="demo1234",
            email="rohan@local.in",
            role=User.Role.CONSUMER,
            first_name="Rohan",
            last_name="Mehta",
            neighborhood="JP Nagar 1st Phase",
            phone="+91 98450 44556",
            address_private="18th Main, JP Nagar 1st Phase",
            latitude=12.9063,
            longitude=77.5857,
            service_radius_km=3.0,
            preferred_categories=["bakery", "prepared_food", "produce"],
            verified=True,
        )
        ngo = User.objects.create_user(
            username="ngo_annapurna",
            password="demo1234",
            email="dispatch@annapurna.org",
            role=User.Role.NGO,
            organization_name="Annapurna Community Kitchen",
            neighborhood="BTM 2nd Stage",
            phone="+91 98450 55667",
            address_private="88, 7th Cross, BTM 2nd Stage, Bengaluru",
            latitude=12.9125,
            longitude=77.6010,
            service_radius_km=3.0,
            preferred_categories=["prepared_food", "bakery", "produce", "mixed_bundle"],
            verified=True,
        )
        staff = User.objects.create_user(
            username="staff_admin",
            password="demo1234",
            email="ops@foodwastemanage.local",
            role=User.Role.ADMIN,
            organization_name="Bengaluru Pilot Hub Ops",
            neighborhood="JP Nagar Hub",
            latitude=12.9063,
            longitude=77.5857,
            service_radius_km=3.0,
            verified=True,
            is_staff=True,
        )

        # 2. Yellow Tag Retailer Bundles
        l1 = SurplusListing(
            donor=bakery,
            title="Evening Bakery Magic Bag (Sourdough, Croissants & Muffins)",
            description="Unsold freshly baked morning sourdough loaves, 2 butter croissants, and walnut muffins.",
            category=SurplusListing.Category.BAKERY,
            module_source=SurplusListing.ModuleSource.YELLOW_TAG,
            is_bundle=True,
            total_quantity=4,
            remaining_quantity=4,
            unit="bundles",
            unit_weight_kg=1.2,
            collection_deadline=now + timedelta(hours=3, minutes=30),
            neighborhood="JP Nagar 2nd Phase",
            pickup_address_private=bakery.address_private,
            latitude=bakery.latitude,
            longitude=bakery.longitude,
            route=SurplusListing.Route.BOTH,
            donation_eligible=True,
            pre_discount_value=Decimal("450.00"),
            sale_price=Decimal("149.00"),
            allergens="Wheat (Gluten), Dairy, Tree Nuts",
            storage_notes="Packed in food-grade kraft bag at ambient 22 C; consume today.",
        )
        create_listing_with_audit(l1, actor=bakery)

        l2 = SurplusListing(
            donor=bistro,
            title="Closing-Hour South Indian Meal Packs",
            description="Freshly prepared veg pulao, sambar, and chapati packs from lunch service.",
            category=SurplusListing.Category.PREPARED_FOOD,
            module_source=SurplusListing.ModuleSource.YELLOW_TAG,
            is_bundle=True,
            total_quantity=6,
            remaining_quantity=6,
            unit="meal packs",
            unit_weight_kg=0.9,
            collection_deadline=now + timedelta(hours=2),
            neighborhood="Jayanagar 4th Block",
            pickup_address_private=bistro.address_private,
            latitude=bistro.latitude,
            longitude=bistro.longitude,
            route=SurplusListing.Route.BOTH,
            donation_eligible=True,
            pre_discount_value=Decimal("220.00"),
            sale_price=Decimal("80.00"),
            allergens="Mustard, Dairy (Ghee)",
            storage_notes="Hot-held above 60 C; bring insulated bag or reheat thoroughly.",
        )
        create_listing_with_audit(l2, actor=bistro)

        l3 = SurplusListing(
            donor=bakery,
            title="Surplus Dairy & Cold-Brew Chill Bundle",
            description="Unopened oat milk cartons and cold-pressed juices nearing best-by window.",
            category=SurplusListing.Category.DAIRY,
            module_source=SurplusListing.ModuleSource.YELLOW_TAG,
            is_bundle=True,
            total_quantity=3,
            remaining_quantity=3,
            unit="bundles",
            unit_weight_kg=1.5,
            collection_deadline=now + timedelta(hours=8),
            neighborhood="JP Nagar 2nd Phase",
            pickup_address_private=bakery.address_private,
            latitude=bakery.latitude,
            longitude=bakery.longitude,
            route=SurplusListing.Route.SALE,
            donation_eligible=False,
            pre_discount_value=Decimal("380.00"),
            sale_price=Decimal("135.00"),
            allergens="Oats, Milk",
            storage_notes="Refrigerated continuously at 4 C.",
        )
        create_listing_with_audit(l3, actor=bakery)

        # Household surplus already offered to marketplace
        l4 = SurplusListing(
            donor=household,
            title="Household Surplus: Sealed Basmati Rice & Organic Apples",
            description="Extra unopened 2 kg rice bag and crisp Kashmiri apples before travel.",
            category=SurplusListing.Category.PRODUCE,
            module_source=SurplusListing.ModuleSource.HOUSEHOLD,
            is_bundle=False,
            total_quantity=2,
            remaining_quantity=2,
            unit="packs",
            unit_weight_kg=1.5,
            collection_deadline=now + timedelta(hours=10),
            neighborhood="JP Nagar 3rd Phase",
            pickup_address_private=household.address_private,
            latitude=household.latitude,
            longitude=household.longitude,
            route=SurplusListing.Route.DONATION,
            donation_eligible=True,
            pre_discount_value=Decimal("260.00"),
            sale_price=Decimal("0.00"),
            allergens="None declared",
            storage_notes="Dry pantry & crisper drawer; sealed packaging intact.",
        )
        create_listing_with_audit(l4, actor=household)

        # Completed reservations for baseline diversion & value recovery metrics
        r_sale = reserve_listing(l1.id, consumer, quantity=1, claim_route="sale")
        confirm_collection(r_sale.id, consumer, packaging_ok=True, handover_notes="Collected on time.")

        r_don = reserve_listing(l2.id, ngo, quantity=2, claim_route="donation")
        confirm_collection(r_don.id, ngo, packaging_ok=True, handover_notes="FSSAI seal & temperature verified.")

        # 3. Household Smart-Fridge Items (with active 48h alerts!)
        today = date.today()
        draft = OCRDraft.objects.create(
            owner=household,
            source=OCRDraft.Source.RECEIPT_UPLOAD,
            raw_text="FRESH MART BENGALURU\nNandini Milk 1L x2\nOrganic Spinach x1\nPaneer 250g x1\nApples 1kg x1",
            extracted_items=[
                {"name": "Fresh Milk", "quantity": 2, "category": "dairy", "confidence": 0.93},
                {"name": "Spinach / Palak", "quantity": 1, "category": "produce", "confidence": 0.91},
                {"name": "Paneer (Cottage Cheese)", "quantity": 1, "category": "dairy", "confidence": 0.89},
            ],
            confidence_score=0.91,
            corrections_count=0,
            status=OCRDraft.Status.CONFIRMED,
            confirmed_at=now - timedelta(days=2),
        )

        # Item 1: purchased 3 days ago, 5 day shelf life => reminder in ~48h (alert active!)
        rem1, alert1 = compute_reminder_dates(today - timedelta(days=4), 5, "fridge")
        FridgeItem.objects.create(
            owner=household,
            ocr_draft=draft,
            name="Nandini Fresh Milk (Sealed)",
            normalized_name="Fresh Milk",
            category="dairy",
            quantity=2,
            unit="liters",
            weight_kg=2.0,
            storage_location="fridge",
            is_sealed=True,
            purchase_date=today - timedelta(days=4),
            estimated_reminder_date=rem1,
            alert_trigger_at=alert1,
            notes="2nd carton still unopened in fridge door.",
        )

        # Item 2: spinach purchased 2 days ago, 3 day shelf life => reminder tomorrow (48h alert active!)
        rem2, alert2 = compute_reminder_dates(today - timedelta(days=2), 3, "fridge")
        FridgeItem.objects.create(
            owner=household,
            ocr_draft=draft,
            name="Organic Palak Spinach",
            normalized_name="Spinach / Palak",
            category="produce",
            quantity=1,
            unit="bunches",
            weight_kg=0.35,
            storage_location="fridge",
            is_sealed=True,
            purchase_date=today - timedelta(days=2),
            estimated_reminder_date=rem2,
            alert_trigger_at=alert2,
            notes="Stored in crisper drawer.",
        )

        # Item 3: paneer purchased today, 5 day shelf life => monitoring comfortably
        rem3, alert3 = compute_reminder_dates(today, 5, "fridge")
        FridgeItem.objects.create(
            owner=household,
            ocr_draft=draft,
            name="Fresh Paneer 250g",
            normalized_name="Paneer (Cottage Cheese)",
            category="dairy",
            quantity=1,
            unit="packs",
            weight_kg=0.25,
            storage_location="fridge",
            is_sealed=True,
            purchase_date=today,
            estimated_reminder_date=rem3,
            alert_trigger_at=alert3,
            notes="Vacuum-sealed pack.",
        )

        # Item 4: consumed item for history
        rem4, alert4 = compute_reminder_dates(today - timedelta(days=3), 4, "pantry")
        FridgeItem.objects.create(
            owner=household,
            name="Whole Wheat Sandwich Bread",
            normalized_name="Artisan / Sandwich Bread",
            category="bakery",
            quantity=1,
            unit="loaves",
            weight_kg=0.4,
            storage_location="pantry",
            is_sealed=False,
            purchase_date=today - timedelta(days=3),
            estimated_reminder_date=rem4,
            alert_trigger_at=alert4,
            status=FridgeItem.Status.CONSUMED,
            reminder_acknowledged=True,
        )

        self.stdout.write(
            self.style.SUCCESS(
                f"Seeded 6 stakeholders, {SurplusListing.objects.count()} listings, "
                f"{Reservation.objects.count()} reservations, {AlertNotification.objects.count()} alerts, "
                f"and {FridgeItem.objects.count()} Smart-Fridge items."
            )
        )
