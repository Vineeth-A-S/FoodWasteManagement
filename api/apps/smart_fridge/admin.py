from django.contrib import admin

from .models import FridgeItem, OCRDraft

admin.site.register(OCRDraft)
admin.site.register(FridgeItem)
