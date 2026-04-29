from django.contrib import admin
from .models import Account


@admin.register(Account)
class AccountAdmin(admin.ModelAdmin):
    list_display = ("user", "account_number", "upi_id", "balance", "created_at")
    search_fields = ("user__username", "user__email", "account_number", "upi_id")
    list_filter = ("created_at",)
