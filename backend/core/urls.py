from django.contrib import admin
from django.http import HttpResponse
from django.urls import include, path
from rest_framework_simplejwt.views import TokenRefreshView


def home(request):
    return HttpResponse("API is running successfully!")


urlpatterns = [
    path("", home),
    path("admin/", admin.site.urls),
    path("api/", include("frauds.urls")),
    path("api/auth/token/refresh/", TokenRefreshView.as_view(), name="token_refresh"),
]
