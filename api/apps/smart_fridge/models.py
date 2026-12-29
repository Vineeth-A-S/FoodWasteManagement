"""Models for Household Smart-Fridge inventory, OCR drafts, and >2-day fridge reminders."""
from django.conf import settings
from django.db import models


class OCRDraft(models.Model):
    """Stores Tesseract OCR extraction & user corrections before saving to the fridge."""

    class Source(models.TextChoices):
        RECEIPT_UPLOAD = "receipt_upload", "Receipt Image Upload"
        LABEL_SCAN = "label_scan", "Product Label Scan"
        TEXT_PASTE = "text_paste", "Receipt Text Input"

    class Status(models.TextChoices):
        DRAFT = "draft", "Awaiting Confirmation"
        NEEDS_REVIEW = "needs_review", "Low Confidence - Edit Required"
        CONFIRMED = "confirmed", "Confirmed by Household"
        DISCARDED = "discarded", "Discarded Draft"

    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="ocr_drafts",
    )
    source = models.CharField(
        max_length=24, choices=Source.choices, default=Source.RECEIPT_UPLOAD
    )
    ocr_engine = models.CharField(max_length=32, default="tesseract")
    purchase_date = models.DateField(null=True, blank=True)
    original_image = models.ImageField(
        upload_to="ocr_originals/", max_length=255, null=True, blank=True
    )
    preprocessed_image = models.ImageField(
        upload_to="ocr_previews/", max_length=255, null=True, blank=True
    )
    preprocessing_steps = models.JSONField(default=list, blank=True)
    raw_text = models.TextField(blank=True)
    extracted_items = models.JSONField(default=list, blank=True)
    confidence_score = models.FloatField(default=0.88)
    corrections_count = models.IntegerField(default=0)
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.DRAFT
    )
    created_at = models.DateTimeField(auto_now_add=True)
    confirmed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]


class FridgeItem(models.Model):
    """Normalized household fridge/pantry item with reminder-only shelf-life estimate."""

    class StorageLocation(models.TextChoices):
        FRIDGE = "fridge", "Refrigerator (4 C)"
        FREEZER = "freezer", "Freezer (-18 C)"
        PANTRY = "pantry", "Dry Pantry"

    class Status(models.TextChoices):
        MONITORING = "monitoring", "Monitoring"
        CONSUMED = "consumed", "Consumed"
        DISCARDED = "discarded", "Discarded"
        DONATED = "donated", "Offered for Donation"

    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="fridge_items",
    )
    ocr_draft = models.ForeignKey(
        OCRDraft,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="confirmed_items",
    )
    name = models.CharField(max_length=160)
    normalized_name = models.CharField(max_length=160, blank=True)
    category = models.CharField(max_length=32, default="produce")
    quantity = models.FloatField(default=1.0)
    unit = models.CharField(max_length=24, default="units")
    weight_kg = models.FloatField(default=0.5)
    storage_location = models.CharField(
        max_length=20, choices=StorageLocation.choices, default=StorageLocation.FRIDGE
    )
    is_sealed = models.BooleanField(
        default=True,
        help_text="Sealed items may be eligible for local surplus donation where rules permit.",
    )
    purchase_date = models.DateField()
    estimated_reminder_date = models.DateTimeField(db_index=True)
    alert_trigger_at = models.DateTimeField(db_index=True)
    reminder_acknowledged = models.BooleanField(default=False)
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.MONITORING, db_index=True
    )
    discard_reason = models.CharField(max_length=200, blank=True)
    linked_listing_id = models.IntegerField(null=True, blank=True)
    notes = models.CharField(max_length=255, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["estimated_reminder_date", "-created_at"]

    def __str__(self) -> str:
        return f"{self.name} ({self.status})"


class FridgeNotification(models.Model):
    """Persistent reminder notifications sent when items stay in the fridge > 2 days."""

    class NotificationType(models.TextChoices):
        IN_FRIDGE_OVER_2_DAYS = "in_fridge_over_2_days", "In Fridge Over 2 Days"

    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="fridge_notifications",
    )
    fridge_item = models.ForeignKey(
        FridgeItem,
        on_delete=models.CASCADE,
        related_name="notifications",
    )
    notification_type = models.CharField(
        max_length=32,
        choices=NotificationType.choices,
        default=NotificationType.IN_FRIDGE_OVER_2_DAYS,
    )
    title = models.CharField(max_length=160)
    message = models.CharField(max_length=320)
    days_in_fridge = models.IntegerField(default=3)
    is_read = models.BooleanField(default=False, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["is_read", "-days_in_fridge", "-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["fridge_item", "notification_type"],
                name="unique_fridge_item_notification_type",
            )
        ]

    def __str__(self) -> str:
        return f"{self.fridge_item.name}: {self.days_in_fridge} days (read={self.is_read})"
