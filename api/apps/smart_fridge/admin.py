from django.contrib import admin

from .models import FridgeItem, FridgeNotification, OCRDraft

admin.site.register(OCRDraft)
admin.site.register(FridgeItem)
admin.site.register(FridgeNotification)
