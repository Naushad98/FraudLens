from django.urls import path
from .views import AccountCreateView, AccountListView, AdminAccountListView

urlpatterns = [
    path('', AccountListView.as_view(), name='account-list'),
    path('create/', AccountCreateView.as_view(), name='account-create'),
    path('admin/all/', AdminAccountListView.as_view(), name='admin-account-list'),
]
