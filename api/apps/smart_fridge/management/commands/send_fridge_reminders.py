"""Management command to generate reminder notifications for items in the fridge > 2 days."""
from django.core.management.base import BaseCommand

from apps.smart_fridge.services.notifications import sync_fridge_notifications


class Command(BaseCommand):
    help = "Check all monitored fridge items and send reminder notifications for items > 2 days old."

    def handle(self, *args, **options):
        created_or_updated = sync_fridge_notifications()
        self.stdout.write(
            self.style.SUCCESS(
                f"Synced fridge reminders: {len(created_or_updated)} notification(s) created or updated."
            )
        )
