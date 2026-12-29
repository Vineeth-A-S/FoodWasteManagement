from django.urls import path

from .views import (
    BannedAwareTokenRefreshView,
    CustomTokenObtainPairView,
    DemoAccountsView,
    MyRatingsView,
    ProfileView,
    RegisterView,
)

urlpatterns = [
    path("login/", CustomTokenObtainPairView.as_view(), name="token_obtain_pair"),
    path("refresh/", BannedAwareTokenRefreshView.as_view(), name="token_refresh"),
    path("register/", RegisterView.as_view(), name="register"),
    path("me/", ProfileView.as_view(), name="profile"),
    path("me/ratings/", MyRatingsView.as_view(), name="my_ratings"),
    path("demo/", DemoAccountsView.as_view(), name="demo_accounts"),
]
