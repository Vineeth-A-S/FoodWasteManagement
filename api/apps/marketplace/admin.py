from django.contrib import admin

from .models import AlertNotification, DonorRating, ListingEvent, Reservation, SurplusListing

admin.site.register(SurplusListing)
admin.site.register(ListingEvent)
admin.site.register(Reservation)
admin.site.register(AlertNotification)
admin.site.register(DonorRating)
