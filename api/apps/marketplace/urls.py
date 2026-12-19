from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    AlertNotificationViewSet,
    ImpactMetricsView,
    ReservationViewSet,
    SurplusListingViewSet,
)

router = DefaultRouter()
router.register("listings", SurplusListingViewSet, basename="listing")
router.register("reservations", ReservationViewSet, basename="reservation")
router.register("alerts", AlertNotificationViewSet, basename="alert")

urlpatterns = [
    path("impact/", ImpactMetricsView.as_view(), name="impact_metrics"),
    path("", include(router.urls)),
]
