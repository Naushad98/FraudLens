from django.contrib import admin
from .models import Transaction

@admin.register(Transaction)
class TransactionAdmin(admin.ModelAdmin):
    list_display = ('transaction_id', 'sender', 'receiver_account', 'amount', 'status', 'is_fraud', 'created_at')
    list_filter = ('status', 'is_fraud', 'transaction_type', 'created_at')
    search_fields = ('transaction_id', 'sender__username', 'receiver_account')
    readonly_fields = ('created_at', 'updated_at')
