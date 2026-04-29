from django.contrib import admin
from .models import Transaction

@admin.register(Transaction)
class TransactionAdmin(admin.ModelAdmin):
    list_display = ('sender', 'receiver_upi_id', 'amount', 'status', 'risk_score', 'created_at')
    list_filter = ('status', 'created_at')
    search_fields = ('sender__upi_id', 'receiver_upi_id', 'reason')
    readonly_fields = ('created_at',)
