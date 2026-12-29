"""Authentication and profile endpoints for platform stakeholders."""
from django.conf import settings
from django.contrib.auth import get_user_model
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import InvalidToken, TokenError
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from .authentication import build_banned_payload
from .serializers import (
    CustomTokenObtainPairSerializer,
    RegisterSerializer,
    UserSerializer,
)

User = get_user_model()


class CustomTokenObtainPairView(TokenObtainPairView):
    serializer_class = CustomTokenObtainPairSerializer


class BannedAwareTokenRefreshView(TokenRefreshView):
    """Block token refreshes for banned accounts."""

    def post(self, request, *args, **kwargs):
        raw_refresh = request.data.get("refresh")
        if raw_refresh:
            try:
                token = RefreshToken(raw_refresh)
                user_id = token.get("user_id")
                user = User.objects.filter(pk=user_id).first()
                if user and user.is_banned and not user.is_superuser:
                    return Response(
                        build_banned_payload(user),
                        status=status.HTTP_403_FORBIDDEN,
                    )
            except (TokenError, InvalidToken):
                pass
        return super().post(request, *args, **kwargs)


class RegisterView(generics.CreateAPIView):
    queryset = User.objects.all()
    permission_classes = (permissions.AllowAny,)
    serializer_class = RegisterSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        refresh = RefreshToken.for_user(user)
        return Response(
            {
                "access": str(refresh.access_token),
                "refresh": str(refresh),
                "user": UserSerializer(user).data,
            },
            status=status.HTTP_201_CREATED,
        )


class ProfileView(generics.RetrieveUpdateAPIView):
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = UserSerializer

    def get_object(self):
        return self.request.user


class MyRatingsView(APIView):
    """Return the signed-in user's average rating, ban threshold, and received reviews."""

    permission_classes = (permissions.IsAuthenticated,)

    def get(self, request):
        from apps.marketplace.models import (
            RISKY_RATING_THRESHOLD,
            DonorRating,
            get_donor_rating_stats,
        )

        stats = get_donor_rating_stats(request.user.id)
        rows = (
            DonorRating.objects.filter(donor=request.user)
            .select_related("reviewer", "reservation__listing")
            .order_by("-created_at")
        )
        ratings = [
            {
                "id": r.id,
                "reservation": r.reservation_id,
                "listing_title": r.reservation.listing.title,
                "reviewer_name": r.reviewer.display_name(),
                "rating": r.rating,
                "comment": r.comment,
                "created_at": r.created_at,
            }
            for r in rows
        ]
        return Response(
            {
                **stats,
                "is_banned": bool(request.user.is_banned),
                "ban_reason": request.user.ban_reason,
                "ban_threshold": RISKY_RATING_THRESHOLD,
                "ratings": ratings,
            }
        )


class DemoAccountsView(APIView):
    """Expose seeded demo accounts and one-click demo login for pilot evaluation."""

    permission_classes = (permissions.AllowAny,)

    def get(self, request):
        if not getattr(settings, "ENABLE_DEMO_ACCOUNTS", False):
            return Response(
                {"detail": "Demo accounts are disabled."},
                status=status.HTTP_404_NOT_FOUND,
            )
        demo_users = User.objects.filter(
            username__in=[
                "bakery_yellowtag",
                "household_ananya",
                "consumer_rohan",
                "ngo_annapurna",
                "staff_admin",
            ]
        ).order_by("id")
        return Response(UserSerializer(demo_users, many=True).data)

    def post(self, request):
        if not getattr(settings, "ENABLE_DEMO_ACCOUNTS", False):
            return Response(
                {"detail": "Demo accounts are disabled."},
                status=status.HTTP_404_NOT_FOUND,
            )
        username = request.data.get("username")
        allowed = {
            "bakery_yellowtag",
            "household_ananya",
            "consumer_rohan",
            "ngo_annapurna",
            "staff_admin",
        }
        if username not in allowed:
            return Response(
                {"detail": "Invalid demo account selection."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        user = User.objects.filter(username=username).first()
        if not user:
            return Response(
                {"detail": "Demo user not seeded yet."},
                status=status.HTTP_404_NOT_FOUND,
            )
        if user.is_banned and not user.is_superuser:
            return Response(
                build_banned_payload(user),
                status=status.HTTP_403_FORBIDDEN,
            )
        refresh = RefreshToken.for_user(user)
        return Response(
            {
                "access": str(refresh.access_token),
                "refresh": str(refresh),
                "user": UserSerializer(user).data,
            }
        )
