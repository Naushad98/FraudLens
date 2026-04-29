from rest_framework import generics, permissions
from .models import Transaction
from .serializers import TransactionListSerializer, TransactionDetailSerializer, TransactionCreateSerializer

class TransactionListView(generics.ListCreateAPIView):
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Transaction.objects.filter(sender=self.request.user)

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return TransactionCreateSerializer
        return TransactionListSerializer

class TransactionDetailView(generics.RetrieveAPIView):
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = TransactionDetailSerializer

    def get_queryset(self):
        return Transaction.objects.filter(sender=self.request.user)
