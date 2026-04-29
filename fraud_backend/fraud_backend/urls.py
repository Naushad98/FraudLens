from django.contrib import admin
from django.urls import path, include
from django.http import JsonResponse

def health_check(request):
    return JsonResponse({"status": "API working"})

def home(request):
    return JsonResponse({"message": "Fraud Detection API Running"})

urlpatterns = [
    path("", home),
    path("admin/", admin.site.urls),
    path("api/health/", health_check),

    # Auth APIs: POST /api/auth/register/ and POST /api/auth/login/
    path("api/auth/", include("user_accounts.urls")),

    # Account APIs: POST /api/accounts/create/ and GET /api/accounts/
    path("api/accounts/", include("user_accounts.account_urls")),

    # Banking/Transactions: /api/transactions/
    path("api/transactions/", include("banking.urls")),
]