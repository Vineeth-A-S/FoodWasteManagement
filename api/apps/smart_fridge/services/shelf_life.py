"""Shelf-life normalization table and 48-hour default reminder calculation (Section 3.5)."""
from datetime import date, datetime, time, timedelta
from typing import Tuple

from django.conf import settings
from django.utils import timezone

# (keyword, normalized_name, category, default_days_fridge, storage_location, default_weight_kg, unit)
SHELF_LIFE_TABLE = [
    ("milk", "Fresh Milk", "dairy", 5, "fridge", 1.0, "liters"),
    ("curd", "Fresh Curd / Yogurt", "dairy", 7, "fridge", 0.5, "packs"),
    ("yogurt", "Fresh Curd / Yogurt", "dairy", 7, "fridge", 0.5, "packs"),
    ("paneer", "Paneer (Cottage Cheese)", "dairy", 5, "fridge", 0.25, "packs"),
    ("cheese", "Cheese Block", "dairy", 21, "fridge", 0.25, "packs"),
    ("butter", "Butter", "dairy", 30, "fridge", 0.25, "packs"),
    ("bread", "Artisan / Sandwich Bread", "bakery", 4, "pantry", 0.4, "loaves"),
    ("bun", "Bakery Buns", "bakery", 3, "pantry", 0.3, "packs"),
    ("pastry", "Bakery Pastries", "bakery", 2, "fridge", 0.35, "boxes"),
    ("croissant", "Croissants", "bakery", 2, "pantry", 0.25, "boxes"),
    ("spinach", "Spinach / Palak", "produce", 3, "fridge", 0.3, "bunches"),
    ("palak", "Spinach / Palak", "produce", 3, "fridge", 0.3, "bunches"),
    ("coriander", "Fresh Coriander", "produce", 4, "fridge", 0.15, "bunches"),
    ("tomato", "Tomatoes", "produce", 6, "fridge", 0.5, "kg"),
    ("potato", "Potatoes", "produce", 21, "pantry", 1.0, "kg"),
    ("onion", "Onions", "produce", 25, "pantry", 1.0, "kg"),
    ("banana", "Bananas", "produce", 4, "pantry", 0.6, "bunches"),
    ("apple", "Apples", "produce", 14, "fridge", 0.8, "kg"),
    ("mango", "Mangoes", "produce", 5, "fridge", 1.0, "kg"),
    ("carrot", "Carrots", "produce", 14, "fridge", 0.5, "kg"),
    ("idli", "Idli / Dosa Batter", "prepared_food", 4, "fridge", 0.75, "packs"),
    ("batter", "Idli / Dosa Batter", "prepared_food", 4, "fridge", 0.75, "packs"),
    ("cooked", "Prepared Meal / Leftovers", "prepared_food", 2, "fridge", 0.5, "containers"),
    ("rice", "Dry Rice / Grains", "packaged", 180, "pantry", 1.0, "kg"),
    ("egg", "Eggs", "dairy", 21, "fridge", 0.4, "trays"),
    ("tofu", "Tofu", "dairy", 6, "fridge", 0.25, "packs"),
    ("juice", "Fruit Juice", "packaged", 7, "fridge", 1.0, "bottles"),
]

CATEGORY_FALLBACK_DAYS = {
    "dairy": 5,
    "bakery": 3,
    "produce": 5,
    "prepared_food": 2,
    "packaged": 30,
    "mixed_bundle": 2,
}


def normalize_item(raw_name: str, explicit_category: str = "") -> dict:
    """Normalize a noisy receipt item name against the shelf-life reference table."""
    lower = raw_name.strip().lower()
    for keyword, norm_name, cat, days, storage, weight_kg, unit in SHELF_LIFE_TABLE:
        if keyword in lower:
            return {
                "normalized_name": norm_name,
                "category": explicit_category or cat,
                "shelf_life_days": days,
                "storage_location": storage,
                "default_weight_kg": weight_kg,
                "default_unit": unit,
                "matched_rule": keyword,
            }

    cat = explicit_category or "produce"
    return {
        "normalized_name": raw_name.strip().title() or "Unidentified Item",
        "category": cat,
        "shelf_life_days": CATEGORY_FALLBACK_DAYS.get(cat, 4),
        "storage_location": "pantry" if cat == "packaged" else "fridge",
        "default_weight_kg": 0.5,
        "default_unit": "units",
        "matched_rule": "category_default",
    }


def compute_reminder_dates(
    purchase_date: date,
    shelf_life_days: int,
    storage_location: str = "fridge",
) -> Tuple[datetime, datetime]:
    """
    Compute estimated reminder date and 48-hour lead alert timestamp.
    Note: explicitly a reminder rather than a safety guarantee (Section 3.5).
    """
    multiplier = 1.0
    if storage_location == "freezer":
        multiplier = 3.0
    adjusted_days = max(1, int(round(shelf_life_days * multiplier)))

    reminder_dt = timezone.make_aware(
        datetime.combine(purchase_date + timedelta(days=adjusted_days), time(hour=18, minute=0))
    )
    lead_hours = getattr(settings, "DEFAULT_REMINDER_LEAD_HOURS", 48)
    alert_dt = reminder_dt - timedelta(hours=lead_hours)
    return reminder_dt, alert_dt
