"""Root URL configuration for the FoodWasteManage API."""
from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.http import JsonResponse
from django.urls import include, path


def health_check(_request):
    return JsonResponse({"status": "ok", "service": "HarvestLoop API"})


urlpatterns = [
    path("", health_check, name="health_check"),
    path("admin/", admin.site.urls),
    path("api/auth/", include("apps.accounts.urls")),
    path("api/marketplace/", include("apps.marketplace.urls")),
    path("api/smart-fridge/", include("apps.smart_fridge.urls")),
]

if settings.DEBUG and not getattr(settings, "USE_CLOUDINARY", False):
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
