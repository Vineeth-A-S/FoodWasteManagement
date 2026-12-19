"""Authentication and profile endpoints for platform stakeholders."""
from django.contrib.auth import get_user_model
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView

from .serializers import (
    CustomTokenObtainPairSerializer,
    RegisterSerializer,
    UserSerializer,
)

User = get_user_model()


class CustomTokenObtainPairView(TokenObtainPairView):
    serializer_class = CustomTokenObtainPairSerializer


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


class DemoAccountsView(APIView):
    """Expose seeded demo accounts and one-click demo login for pilot evaluation."""

    permission_classes = (permissions.AllowAny,)

    def get(self, request):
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
        refresh = RefreshToken.for_user(user)
        return Response(
            {
                "access": str(refresh.access_token),
                "refresh": str(refresh),
                "user": UserSerializer(user).data,
            }
        )
