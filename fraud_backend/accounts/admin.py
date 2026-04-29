from django.contrib import admin
from .models import UserProfile

@admin.register(UserProfile)
class UserProfileAdmin(admin.ModelAdmin):
    list_display = ('user', 'account_number', 'account_type', 'balance', 'is_verified')
    search_fields = ('user__username', 'account_number', 'phone_number')
    list_filter = ('account_type', 'is_verified')
