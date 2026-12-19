"""Serializers for stakeholder registration, authentication, and profiles."""
from django.contrib.auth import get_user_model
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

User = get_user_model()


class UserSerializer(serializers.ModelSerializer):
    display_name = serializers.SerializerMethodField()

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
        )
        read_only_fields = ("id", "verified")

    def get_display_name(self, obj):
        return obj.display_name()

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
        data["user"] = UserSerializer(self.user).data
        return data
