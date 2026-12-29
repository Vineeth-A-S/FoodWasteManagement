"""Signals keeping donor ban status synchronized with DonorRating records."""
from django.db.models.signals import post_delete, post_save
from django.dispatch import receiver

from .models import DonorRating, sync_user_ban_status


@receiver(post_save, sender=DonorRating)
def enforce_ban_on_rating_save(sender, instance, **kwargs):
    sync_user_ban_status(instance.donor_id)


@receiver(post_delete, sender=DonorRating)
def enforce_ban_on_rating_delete(sender, instance, **kwargs):
    sync_user_ban_status(instance.donor_id)
