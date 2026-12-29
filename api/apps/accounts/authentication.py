"""Custom JWT authentication that blocks banned users from doing anything on the API."""
from rest_framework.exceptions import PermissionDenied
from rest_framework_simplejwt.authentication import JWTAuthentication


def build_banned_payload(user) -> dict:
    """Return consistent JSON payload explaining why a user's account is banned."""
    from apps.marketplace.models import get_donor_rating_stats

    stats = get_donor_rating_stats(user.id)
    reason = user.ban_reason or (
        "Your account has been banned because your average food quality rating fell below 2.5 stars."
    )
    return {
        "detail": reason,
        "code": "account_banned",
        "is_banned": True,
        "ban_reason": reason,
        "average_rating": stats["average_rating"],
        "rating_count": stats["rating_count"],
    }


class BannedAwareJWTAuthentication(JWTAuthentication):
    """Reject every authenticated API request if the user has been banned."""

    def get_user(self, validated_token):
        user = super().get_user(validated_token)
        if getattr(user, "is_banned", False) and not getattr(user, "is_superuser", False):
            raise PermissionDenied(build_banned_payload(user))
        return user
