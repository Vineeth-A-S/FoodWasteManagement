from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import FridgeItemViewSet, OCRDraftViewSet, ShelfLifeReferenceView

router = DefaultRouter()
router.register("ocr-drafts", OCRDraftViewSet, basename="ocr_draft")
router.register("items", FridgeItemViewSet, basename="fridge_item")

urlpatterns = [
    path("reference/", ShelfLifeReferenceView.as_view(), name="shelf_life_reference"),
    path("", include(router.urls)),
]
