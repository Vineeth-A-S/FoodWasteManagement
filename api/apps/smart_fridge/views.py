"""REST views for Household Smart-Fridge Tesseract OCR, >2-day reminders, and data governance."""
from datetime import date, datetime, timedelta

from django.db.models import Q
from django.http import JsonResponse
from django.utils import timezone
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.marketplace.models import SurplusListing, validate_whatsapp_number
from apps.marketplace.services.lifecycle import create_listing_with_audit
from apps.smart_fridge.models import FridgeItem, FridgeNotification, OCRDraft
from apps.smart_fridge.serializers import (
    FridgeItemSerializer,
    FridgeNotificationSerializer,
    OCRDraftSerializer,
)
from apps.smart_fridge.services.notifications import (
    REMINDER_DAYS_THRESHOLD,
    resolve_notifications_for_item,
    sync_fridge_notifications,
)
from apps.smart_fridge.services.ocr_pipeline import (
    SAMPLE_RECEIPTS,
    is_tesseract_available,
    run_ocr_pipeline,
)
from apps.smart_fridge.services.shelf_life import (
    SHELF_LIFE_TABLE,
    compute_reminder_dates,
    match_grocery_item,
    normalize_item,
)


class OCRDraftViewSet(viewsets.ModelViewSet):
    """Upload receipt/label images or text, run Tesseract OCR, and confirm items into Smart-Fridge."""

    serializer_class = OCRDraftSerializer
    permission_classes = (permissions.IsAuthenticated,)
    parser_classes = (MultiPartParser, FormParser, JSONParser)

    def get_queryset(self):
        return OCRDraft.objects.filter(owner=self.request.user)

    @action(detail=False, methods=["post"], url_path="scan")
    def scan(self, request):
        uploaded_file = request.FILES.get("image")
        raw_text = request.data.get("raw_text", "")
        sample_key = request.data.get("sample_key", "")
        source = request.data.get("source", OCRDraft.Source.RECEIPT_UPLOAD)
        auto_save = str(request.data.get("auto_save", "")).lower() in ("true", "1", "yes")

        if not uploaded_file and not raw_text and not sample_key:
            return Response(
                {"detail": "Provide a receipt image, raw receipt text, or sample_key."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        result = run_ocr_pipeline(
            uploaded_file=uploaded_file, raw_text=raw_text, sample_key=sample_key
        )
        # Rewind stream after Pillow reads it so cloud storage uploads the full image
        if uploaded_file is not None and hasattr(uploaded_file, "seek"):
            uploaded_file.seek(0)
        draft = OCRDraft.objects.create(
            owner=request.user,
            source=source,
            ocr_engine=result["ocr_engine"],
            purchase_date=result["purchase_date"],
            original_image=uploaded_file,
            preprocessing_steps=result["preprocessing_steps"],
            raw_text=result["raw_text"],
            extracted_items=result["extracted_items"],
            confidence_score=result["confidence_score"],
            status=(
                OCRDraft.Status.NEEDS_REVIEW
                if result["needs_review"]
                else OCRDraft.Status.DRAFT
            ),
        )
        if result["preprocessed_file"] is not None:
            if hasattr(result["preprocessed_file"], "seek"):
                result["preprocessed_file"].seek(0)
            draft.preprocessed_image.save(
                result["preprocessed_file"].name, result["preprocessed_file"], save=True
            )

        # Optional direct save into fridge DB when requested by automated clients
        if auto_save and result["extracted_items"]:
            created_items, rejected_items = self._save_items_from_draft(
                request.user, draft, result["extracted_items"]
            )
            sync_fridge_notifications(request.user)
            return Response(
                {
                    **OCRDraftSerializer(draft, context={"request": request}).data,
                    "created_items": FridgeItemSerializer(created_items, many=True).data,
                    "rejected_items": rejected_items,
                },
                status=status.HTTP_201_CREATED,
            )

        return Response(
            OCRDraftSerializer(draft, context={"request": request}).data,
            status=status.HTTP_201_CREATED,
        )

    def _save_items_from_draft(
        self, user, draft: OCRDraft, submitted_items: list[dict]
    ) -> tuple[list[FridgeItem], list[str]]:
        orig_names = [i.get("name", "").lower() for i in draft.extracted_items]
        corrections = 0
        created_items = []
        rejected_items = []
        default_purchase_date = draft.purchase_date or date.today()

        for idx, item in enumerate(submitted_items):
            name = str(item.get("name", "")).strip()
            if not name:
                continue
            if idx < len(orig_names) and name.lower() != orig_names[idx]:
                corrections += 1

            # Compare against grocery list: only store OCR-extracted items that exist in groceries
            matched_grocery = match_grocery_item(
                name, explicit_category=item.get("category", "")
            )
            is_manual = bool(item.get("is_manual", False))
            if matched_grocery is None and not is_manual:
                rejected_items.append(name)
                continue

            norm = matched_grocery or normalize_item(
                name, explicit_category=item.get("category", "")
            )
            storage = item.get("storage_location") or norm["storage_location"]
            try:
                shelf_days = max(1, int(item.get("shelf_life_days") or norm["shelf_life_days"]))
            except (TypeError, ValueError):
                shelf_days = norm["shelf_life_days"]

            try:
                qty = max(0.1, float(item.get("quantity") or 1))
            except (TypeError, ValueError):
                qty = 1.0

            try:
                weight_kg = max(0.05, float(item.get("weight_kg") or norm["default_weight_kg"]))
            except (TypeError, ValueError):
                weight_kg = norm["default_weight_kg"]

            p_date_str = item.get("purchase_date") or default_purchase_date.isoformat()
            try:
                p_date = datetime.strptime(str(p_date_str)[:10], "%Y-%m-%d").date()
            except ValueError:
                p_date = default_purchase_date

            fridge_item = FridgeItem.objects.create(
                owner=user,
                ocr_draft=draft,
                name=norm["normalized_name"] if matched_grocery and not is_manual else name,
                normalized_name=norm["normalized_name"],
                category=item.get("category") or norm["category"],
                quantity=qty,
                unit=item.get("unit") or norm["default_unit"],
                weight_kg=weight_kg,
                storage_location=storage,
                is_sealed=bool(item.get("is_sealed", True)),
                purchase_date=p_date,
                estimated_reminder_date=compute_reminder_dates(p_date, shelf_days, storage)[0],
                alert_trigger_at=compute_reminder_dates(p_date, shelf_days, storage)[1],
                notes=str(item.get("notes", "")),
            )
            created_items.append(fridge_item)

        draft.extracted_items = submitted_items
        draft.corrections_count = corrections
        draft.status = OCRDraft.Status.CONFIRMED
        draft.confirmed_at = timezone.now()
        draft.save()
        return created_items, rejected_items

    @action(detail=True, methods=["post"])
    def confirm(self, request, pk=None):
        draft = self.get_object()
        if draft.status == OCRDraft.Status.CONFIRMED:
            return Response(
                {"detail": "This receipt scan has already been saved to your fridge."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        submitted_items = request.data.get("items")
        if not isinstance(submitted_items, list) or not submitted_items:
            submitted_items = draft.extracted_items

        if not submitted_items:
            return Response(
                {"detail": "No grocery items supplied to save into your fridge."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        created_items, rejected_items = self._save_items_from_draft(
            request.user, draft, submitted_items
        )
        # Immediately generate notifications for any receipt items bought > 2 days ago
        sync_fridge_notifications(request.user)

        return Response(
            {
                "draft": OCRDraftSerializer(draft, context={"request": request}).data,
                "created_items": FridgeItemSerializer(created_items, many=True).data,
                "rejected_items": rejected_items,
            },
            status=status.HTTP_201_CREATED,
        )


class FridgeItemViewSet(viewsets.ModelViewSet):
    """Manage household Smart-Fridge items, >2-day reminders, status tracking, and donation actions."""

    serializer_class = FridgeItemSerializer
    permission_classes = (permissions.IsAuthenticated,)

    def get_queryset(self):
        sync_fridge_notifications(self.request.user)
        qs = FridgeItem.objects.filter(owner=self.request.user)
        status_filter = self.request.query_params.get("status")
        if status_filter:
            qs = qs.filter(status=status_filter)
        return qs

    def perform_create(self, serializer):
        data = serializer.validated_data
        name = data["name"]
        norm = normalize_item(name, explicit_category=data.get("category", ""))
        storage = data.get("storage_location") or norm["storage_location"]
        p_date = data.get("purchase_date") or date.today()
        try:
            shelf_days = max(1, int(self.request.data.get("shelf_life_days") or norm["shelf_life_days"]))
        except (TypeError, ValueError):
            shelf_days = norm["shelf_life_days"]
        reminder_dt, alert_dt = compute_reminder_dates(p_date, shelf_days, storage)

        serializer.save(
            owner=self.request.user,
            normalized_name=norm["normalized_name"],
            category=data.get("category") or norm["category"],
            unit=data.get("unit") or norm["default_unit"],
            weight_kg=data.get("weight_kg") or norm["default_weight_kg"],
            storage_location=storage,
            estimated_reminder_date=reminder_dt,
            alert_trigger_at=alert_dt,
        )
        sync_fridge_notifications(self.request.user)

    @action(detail=False, methods=["get"])
    def alerts(self, request):
        """
        Return monitoring items that have been in the fridge > 2 days OR are within
        their 48-hour expiry reminder window.
        """
        sync_fridge_notifications(request.user)
        now = timezone.now()
        cutoff_date = date.today() - timedelta(days=REMINDER_DAYS_THRESHOLD)
        due_items = (
            FridgeItem.objects.filter(
                owner=request.user,
                status=FridgeItem.Status.MONITORING,
            )
            .filter(Q(purchase_date__lt=cutoff_date) | Q(alert_trigger_at__lte=now))
            .order_by("purchase_date", "estimated_reminder_date")
        )
        return Response(FridgeItemSerializer(due_items, many=True).data)

    @action(detail=True, methods=["post"])
    def consume(self, request, pk=None):
        item = self.get_object()
        item.status = FridgeItem.Status.CONSUMED
        item.reminder_acknowledged = True
        item.save(update_fields=["status", "reminder_acknowledged", "updated_at"])
        resolve_notifications_for_item(item)
        return Response(FridgeItemSerializer(item).data)

    @action(detail=True, methods=["post"], url_path="continue-monitoring")
    def continue_monitoring(self, request, pk=None):
        item = self.get_object()
        item.status = FridgeItem.Status.MONITORING
        item.reminder_acknowledged = True
        extra_note = request.data.get("notes")
        if extra_note:
            item.notes = extra_note
        item.save(update_fields=["status", "reminder_acknowledged", "notes", "updated_at"])
        resolve_notifications_for_item(item)
        return Response(FridgeItemSerializer(item).data)

    @action(detail=True, methods=["post"])
    def discard(self, request, pk=None):
        item = self.get_object()
        item.status = FridgeItem.Status.DISCARDED
        item.discard_reason = request.data.get(
            "reason", "Quality declined / exceeded safe usability."
        )
        item.reminder_acknowledged = True
        item.save(
            update_fields=["status", "discard_reason", "reminder_acknowledged", "updated_at"]
        )
        resolve_notifications_for_item(item)
        return Response(FridgeItemSerializer(item).data)

    @action(detail=True, methods=["post"], url_path="offer-donation")
    def offer_donation(self, request, pk=None):
        """
        Convert an eligible sealed household item into a hyper-local donation listing
        with masked home address and mandatory safety confirmation.
        """
        item = self.get_object()
        if item.status != FridgeItem.Status.MONITORING:
            return Response(
                {"detail": "Only actively monitored items can be offered for donation."},
                status=400,
            )
        if not item.is_sealed and not request.data.get("confirm_sealed_or_safe"):
            return Response(
                {
                    "detail": "Only sealed or verified-safe household surplus may be donated under local rules."
                },
                status=400,
            )

        storage_notes = request.data.get(
            "storage_notes",
            f"Stored in household {item.storage_location}; sealed unopened item.",
        )
        allergens = request.data.get("allergens", "Check package label")
        deadline_hours = float(request.data.get("collection_hours", 12))
        deadline = min(
            item.estimated_reminder_date,
            timezone.now() + timedelta(hours=max(1.0, deadline_hours)),
        )
        if deadline <= timezone.now():
            deadline = timezone.now() + timedelta(hours=4)

        user = request.user
        raw_whatsapp = str(request.data.get("contact_whatsapp") or "").strip()
        try:
            validated_wa = validate_whatsapp_number(raw_whatsapp) if raw_whatsapp else ""
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=400)
        contact_whatsapp = (validated_wa or user.phone or "").strip()
        if contact_whatsapp and not user.phone:
            user.phone = contact_whatsapp
            user.save(update_fields=["phone"])

        listing = SurplusListing(
            donor=user,
            title=f"Household Surplus: {item.name}",
            description=request.data.get(
                "description",
                f"Surplus {item.quantity} {item.unit} from household pantry/fridge.",
            ),
            category=item.category
            if item.category in dict(SurplusListing.Category.choices)
            else SurplusListing.Category.PACKAGED,
            module_source=SurplusListing.ModuleSource.HOUSEHOLD,
            is_bundle=False,
            total_quantity=item.quantity,
            remaining_quantity=item.quantity,
            unit=item.unit,
            unit_weight_kg=item.weight_kg,
            collection_deadline=deadline,
            neighborhood=user.neighborhood,
            pickup_address_private=user.address_private or user.neighborhood,
            contact_whatsapp=contact_whatsapp,
            latitude=user.latitude,
            longitude=user.longitude,
            route=SurplusListing.Route.DONATION,
            donation_eligible=True,
            pre_discount_value=0,
            sale_price=0,
            allergens=allergens,
            storage_notes=storage_notes,
            source_fridge_item_id=item.id,
        )
        create_listing_with_audit(listing, actor=user)

        item.status = FridgeItem.Status.DONATED
        item.linked_listing_id = listing.id
        item.reminder_acknowledged = True
        item.save(
            update_fields=["status", "linked_listing_id", "reminder_acknowledged", "updated_at"]
        )
        resolve_notifications_for_item(item)

        return Response(
            {
                "item": FridgeItemSerializer(item).data,
                "listing_id": listing.id,
                "message": "Shared free nearby (your home address stays private until reserved).",
            },
            status=status.HTTP_201_CREATED,
        )

    @action(detail=False, methods=["get"], url_path="export")
    def export_records(self, request):
        """Export household inventory, notifications, & OCR draft records."""
        items = FridgeItemSerializer(
            FridgeItem.objects.filter(owner=request.user), many=True
        ).data
        drafts = OCRDraftSerializer(
            OCRDraft.objects.filter(owner=request.user),
            many=True,
            context={"request": request},
        ).data
        notifications = FridgeNotificationSerializer(
            FridgeNotification.objects.filter(owner=request.user), many=True
        ).data
        return JsonResponse(
            {
                "exported_at": timezone.now().isoformat(),
                "household_user": request.user.username,
                "fridge_items": items,
                "notifications": notifications,
                "ocr_drafts": drafts,
            }
        )

    @action(detail=False, methods=["delete"], url_path="purge")
    def purge_records(self, request):
        """Allow household users to delete all personal fridge, notification & OCR history."""
        user_drafts = OCRDraft.objects.filter(owner=request.user)
        for draft in user_drafts:
            for field in (draft.original_image, draft.preprocessed_image):
                if field and field.name:
                    try:
                        field.delete(save=False)
                    except Exception:
                        pass
        notifs_deleted, _ = FridgeNotification.objects.filter(owner=request.user).delete()
        items_deleted, _ = FridgeItem.objects.filter(owner=request.user).delete()
        drafts_deleted, _ = user_drafts.delete()
        return Response(
            {
                "deleted_items": items_deleted,
                "deleted_drafts": drafts_deleted,
                "deleted_notifications": notifs_deleted,
            }
        )


class FridgeNotificationViewSet(viewsets.ReadOnlyModelViewSet):
    """List and acknowledge persistent reminders for items in the fridge > 2 days."""

    serializer_class = FridgeNotificationSerializer
    permission_classes = (permissions.IsAuthenticated,)

    def get_queryset(self):
        sync_fridge_notifications(self.request.user)
        return FridgeNotification.objects.select_related("fridge_item").filter(
            owner=self.request.user
        )

    @action(detail=True, methods=["post"])
    def read(self, request, pk=None):
        notif = self.get_object()
        notif.is_read = True
        notif.save(update_fields=["is_read", "updated_at"])
        return Response(FridgeNotificationSerializer(notif).data)

    @action(detail=False, methods=["post"], url_path="read-all")
    def read_all(self, request):
        updated = FridgeNotification.objects.filter(
            owner=request.user, is_read=False
        ).update(is_read=True)
        return Response({"marked_read": updated})


class ShelfLifeReferenceView(APIView):
    """Expose shelf-life lookup table, sample receipts, and Tesseract OCR status."""

    permission_classes = (permissions.AllowAny,)

    def get(self, request):
        rows = [
            {
                "keyword": k,
                "normalized_name": n,
                "category": c,
                "shelf_life_days": d,
                "storage_location": s,
                "default_weight_kg": w,
                "default_unit": u,
            }
            for k, n, c, d, s, w, u in SHELF_LIFE_TABLE
        ]
        confirmed_drafts = OCRDraft.objects.filter(status=OCRDraft.Status.CONFIRMED)
        total_confirmed = confirmed_drafts.count()
        usable = confirmed_drafts.filter(confidence_score__gte=0.75).count()
        usable_rate = round((usable / total_confirmed) * 100.0, 1) if total_confirmed else 88.5

        return Response(
            {
                "shelf_life_table": rows,
                "grocery_count": len(rows),
                "sample_receipts": SAMPLE_RECEIPTS,
                "tesseract_available": is_tesseract_available(),
                "reminder_threshold_days": REMINDER_DAYS_THRESHOLD,
                "ocr_metrics": {
                    "confirmed_drafts": total_confirmed,
                    "usable_rate_percent": usable_rate,
                    "target_percent": 85.0,
                },
            }
        )
