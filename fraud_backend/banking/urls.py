from django.urls import path
from .views import transfer_money, transaction_history, simulate_transaction, admin_transaction_history

urlpatterns = [
    path("transfer/", transfer_money, name="transfer-money"),
    path("history/", transaction_history, name="transaction-history"),
    path("admin/history/", admin_transaction_history, name="admin-transaction-history"),
    path("simulate/", simulate_transaction, name="simulate-transaction"),
]
