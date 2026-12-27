"""Service to generate persistent notifications for items in the fridge > 2 days."""
from datetime import date

from apps.smart_fridge.models import FridgeItem, FridgeNotification

REMINDER_DAYS_THRESHOLD = 2


def compute_days_in_fridge(purchase_date: date, today: date | None = None) -> int:
    """Return number of full days since purchase date (never negative)."""
    ref = today or date.today()
    return max(0, (ref - purchase_date).days)


def sync_fridge_notifications(owner=None) -> list[FridgeNotification]:
    """
    Create or update FridgeNotification rows for every monitoring item that has been
    in the fridge for strictly more than 2 days (days_in_fridge > 2).
    """
    today = date.today()
    qs = FridgeItem.objects.filter(status=FridgeItem.Status.MONITORING)
    if owner is not None:
        qs = qs.filter(owner=owner)

    touched: list[FridgeNotification] = []
    for item in qs.select_related("owner"):
        days = compute_days_in_fridge(item.purchase_date, today)
        if days <= REMINDER_DAYS_THRESHOLD:
            continue

        qty_str = (
            str(int(item.quantity))
            if float(item.quantity).is_integer()
            else f"{item.quantity:g}"
        )
        title = f"{item.name} has been in your fridge for {days} days"
        message = (
            f"{item.name} ({qty_str} {item.unit}) was bought on {item.purchase_date.isoformat()} "
            f"and has been in your {item.storage_location} for {days} days. "
            f"Remember to use it soon or share it if still unopened."
        )

        notif, created = FridgeNotification.objects.get_or_create(
            fridge_item=item,
            notification_type=FridgeNotification.NotificationType.IN_FRIDGE_OVER_2_DAYS,
            defaults={
                "owner": item.owner,
                "title": title,
                "message": message,
                "days_in_fridge": days,
                "is_read": False,
            },
        )
        if created:
            touched.append(notif)
        elif notif.days_in_fridge != days or notif.title != title:
            prev_days = notif.days_in_fridge
            notif.days_in_fridge = days
            notif.title = title
            notif.message = message
            # Surface again if another day has passed
            if days > prev_days:
                notif.is_read = False
            notif.save(update_fields=["days_in_fridge", "title", "message", "is_read", "updated_at"])
            touched.append(notif)

    return touched


def resolve_notifications_for_item(item: FridgeItem) -> int:
    """Mark all unread reminder notifications for an item as read once consumed/shared/tossed."""
    return FridgeNotification.objects.filter(
        fridge_item=item, is_read=False
    ).update(is_read=True)
