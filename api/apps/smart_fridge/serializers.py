"""Serializers for Household Smart-Fridge items, Tesseract OCR drafts, and notifications."""
from django.utils import timezone
from rest_framework import serializers

from apps.smart_fridge.models import FridgeItem, FridgeNotification, OCRDraft
from apps.smart_fridge.services.notifications import (
    REMINDER_DAYS_THRESHOLD,
    compute_days_in_fridge,
)


class OCRDraftSerializer(serializers.ModelSerializer):
    class Meta:
        model = OCRDraft
        fields = (
            "id",
            "source",
            "ocr_engine",
            "purchase_date",
            "original_image",
            "preprocessed_image",
            "preprocessing_steps",
            "raw_text",
            "extracted_items",
            "confidence_score",
            "corrections_count",
            "status",
            "created_at",
            "confirmed_at",
        )
        read_only_fields = (
            "id",
            "ocr_engine",
            "preprocessed_image",
            "preprocessing_steps",
            "confidence_score",
            "status",
            "created_at",
            "confirmed_at",
        )


class FridgeItemSerializer(serializers.ModelSerializer):
    hours_until_reminder = serializers.SerializerMethodField()
    days_in_fridge = serializers.SerializerMethodField()
    over_two_days = serializers.SerializerMethodField()
    alert_active = serializers.SerializerMethodField()
    safety_disclaimer = serializers.SerializerMethodField()

    class Meta:
        model = FridgeItem
        fields = (
            "id",
            "ocr_draft",
            "name",
            "normalized_name",
            "category",
            "quantity",
            "unit",
            "weight_kg",
            "storage_location",
            "is_sealed",
            "purchase_date",
            "days_in_fridge",
            "over_two_days",
            "estimated_reminder_date",
            "alert_trigger_at",
            "reminder_acknowledged",
            "hours_until_reminder",
            "alert_active",
            "safety_disclaimer",
            "status",
            "discard_reason",
            "linked_listing_id",
            "notes",
            "created_at",
            "updated_at",
        )
        read_only_fields = (
            "id",
            "estimated_reminder_date",
            "alert_trigger_at",
            "linked_listing_id",
            "created_at",
            "updated_at",
        )

    def get_hours_until_reminder(self, obj):
        delta = (obj.estimated_reminder_date - timezone.now()).total_seconds()
        return round(delta / 3600.0, 1)

    def get_days_in_fridge(self, obj):
        return compute_days_in_fridge(obj.purchase_date)

    def get_over_two_days(self, obj):
        return (
            obj.status == FridgeItem.Status.MONITORING
            and compute_days_in_fridge(obj.purchase_date) > REMINDER_DAYS_THRESHOLD
        )

    def get_alert_active(self, obj):
        days = compute_days_in_fridge(obj.purchase_date)
        return obj.status == FridgeItem.Status.MONITORING and (
            days > REMINDER_DAYS_THRESHOLD or timezone.now() >= obj.alert_trigger_at
        )

    def get_safety_disclaimer(self, obj):
        return "Estimated reminder only — verify smell, appearance, and packaging before consuming or donating."


class FridgeNotificationSerializer(serializers.ModelSerializer):
    item_name = serializers.CharField(source="fridge_item.name", read_only=True)
    item_status = serializers.CharField(source="fridge_item.status", read_only=True)
    item_quantity = serializers.FloatField(source="fridge_item.quantity", read_only=True)
    item_unit = serializers.CharField(source="fridge_item.unit", read_only=True)
    purchase_date = serializers.DateField(source="fridge_item.purchase_date", read_only=True)

    class Meta:
        model = FridgeNotification
        fields = (
            "id",
            "fridge_item",
            "item_name",
            "item_status",
            "item_quantity",
            "item_unit",
            "purchase_date",
            "notification_type",
            "title",
            "message",
            "days_in_fridge",
            "is_read",
            "created_at",
            "updated_at",
        )
        read_only_fields = (
            "id",
            "fridge_item",
            "notification_type",
            "title",
            "message",
            "days_in_fridge",
            "created_at",
            "updated_at",
        )
