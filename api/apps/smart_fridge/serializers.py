"""Serializers for Household Smart-Fridge items and assistive OCR drafts."""
from rest_framework import serializers

from apps.smart_fridge.models import FridgeItem, OCRDraft


class OCRDraftSerializer(serializers.ModelSerializer):
    class Meta:
        model = OCRDraft
        fields = (
            "id",
            "source",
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
            "preprocessed_image",
            "preprocessing_steps",
            "confidence_score",
            "status",
            "created_at",
            "confirmed_at",
        )


class FridgeItemSerializer(serializers.ModelSerializer):
    hours_until_reminder = serializers.SerializerMethodField()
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
        from django.utils import timezone

        delta = (obj.estimated_reminder_date - timezone.now()).total_seconds()
        return round(delta / 3600.0, 1)

    def get_alert_active(self, obj):
        from django.utils import timezone

        return (
            obj.status == FridgeItem.Status.MONITORING
            and timezone.now() >= obj.alert_trigger_at
        )

    def get_safety_disclaimer(self, obj):
        return "Estimated reminder only — verify smell, appearance, and packaging before consuming or donating."
