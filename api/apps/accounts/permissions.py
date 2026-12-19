"""Role and ownership permission helpers for protected endpoints."""
from rest_framework import permissions


class IsRetailerOrAdmin(permissions.BasePermission):
    """Allow retailers, bakeries, hotels, or staff to manage Yellow Tag bundles."""

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and (request.user.role in ("retailer", "admin") or request.user.is_staff)
        )


class IsListingOwnerOrAdmin(permissions.BasePermission):
    """Allow edits only by the listing donor/retailer or platform staff."""

    def has_object_permission(self, request, view, obj):
        if request.method in permissions.SAFE_METHODS:
            return True
        return bool(
            request.user
            and request.user.is_authenticated
            and (obj.donor_id == request.user.id or request.user.is_staff or request.user.role == "admin")
        )
