"""Serializers for stakeholder registration, authentication, and profiles."""
from django.contrib.auth import get_user_model
from rest_framework import serializers
from rest_framework.exceptions import PermissionDenied
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from .authentication import build_banned_payload

User = get_user_model()


class UserSerializer(serializers.ModelSerializer):
    display_name = serializers.SerializerMethodField()
    average_rating = serializers.SerializerMethodField()
    rating_count = serializers.SerializerMethodField()
    is_risky = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = (
            "id",
            "username",
            "email",
            "first_name",
            "last_name",
            "role",
            "organization_name",
            "display_name",
            "phone",
            "neighborhood",
            "address_private",
            "latitude",
            "longitude",
            "service_radius_km",
            "preferred_categories",
            "verified",
            "is_banned",
            "ban_reason",
            "average_rating",
            "rating_count",
            "is_risky",
        )
        read_only_fields = (
            "id",
            "verified",
            "is_banned",
            "ban_reason",
            "average_rating",
            "rating_count",
            "is_risky",
        )

    def _get_rating_stats(self, obj):
        cache = getattr(self, "_rating_stats_cache", None)
        if cache is None:
            cache = {}
            self._rating_stats_cache = cache
        if obj.id not in cache:
            from apps.marketplace.models import get_donor_rating_stats

            cache[obj.id] = get_donor_rating_stats(obj.id)
        return cache[obj.id]

    def get_display_name(self, obj):
        return obj.display_name()

    def get_average_rating(self, obj):
        return self._get_rating_stats(obj)["average_rating"]

    def get_rating_count(self, obj):
        return self._get_rating_stats(obj)["rating_count"]

    def get_is_risky(self, obj):
        return self._get_rating_stats(obj)["is_risky"]

    def validate_service_radius_km(self, value):
        if value < 0.5 or value > 5.0:
            raise serializers.ValidationError("Service radius must be between 0.5 and 5.0 km.")
        return value


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=6)

    class Meta:
        model = User
        fields = (
            "id",
            "username",
            "email",
            "password",
            "first_name",
            "last_name",
            "role",
            "organization_name",
            "phone",
            "neighborhood",
            "address_private",
            "latitude",
            "longitude",
            "service_radius_km",
            "preferred_categories",
        )

    def create(self, validated_data):
        password = validated_data.pop("password")
        role = validated_data.get("role", User.Role.CONSUMER)
        # Retailers and NGOs created in pilot start unverified unless seeded; households/consumers active immediately
        user = User(**validated_data)
        user.verified = role in (User.Role.CONSUMER, User.Role.HOUSEHOLD)
        user.set_password(password)
        user.save()
        return user


class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    """Include serialized stakeholder profile alongside JWT access/refresh tokens."""

    def validate(self, attrs):
        data = super().validate(attrs)
        from apps.marketplace.models import sync_user_ban_status

        sync_user_ban_status(self.user.id)
        self.user.refresh_from_db(fields=["is_banned", "ban_reason"])
        if self.user.is_banned and not self.user.is_superuser:
            raise PermissionDenied(build_banned_payload(self.user))
        data["user"] = UserSerializer(self.user).data
        return data
