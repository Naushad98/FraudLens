"""
Transactions Serializers

Handles serialization of Transaction data for API read/write.
"""

from rest_framework import serializers
from .models import Transaction


# ── Transaction List Serializer (lightweight) ──────────────────────────────────
class TransactionListSerializer(serializers.ModelSerializer):
    """Compact representation for listing transactions."""

    sender_username = serializers.CharField(
        source="sender.username", read_only=True
    )

    class Meta:
        model = Transaction
        fields = [
            "id",
            "transaction_id",
            "sender_username",
            "receiver_account",
            "amount",
            "transaction_type",
            "status",
            "is_fraud",
            "fraud_score",
            "created_at",
        ]
        read_only_fields = ["id", "created_at"]


# ── Transaction Detail Serializer (full) ──────────────────────────────────────
class TransactionDetailSerializer(serializers.ModelSerializer):
    """Full representation including fraud reason and description."""

    sender_username = serializers.CharField(
        source="sender.username", read_only=True
    )

    class Meta:
        model = Transaction
        fields = [
            "id",
            "transaction_id",
            "sender_username",
            "receiver_account",
            "amount",
            "transaction_type",
            "status",
            "description",
            "is_fraud",
            "fraud_score",
            "fraud_reason",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]


# ── Transaction Create Serializer (write) ─────────────────────────────────────
class TransactionCreateSerializer(serializers.ModelSerializer):
    """Used to submit a new transaction from the frontend."""

    class Meta:
        model = Transaction
        fields = [
            "transaction_id",
            "receiver_account",
            "amount",
            "transaction_type",
            "description",
        ]

    def validate_amount(self, value):
        if value <= 0:
            raise serializers.ValidationError("Amount must be greater than zero.")
        return value

    def create(self, validated_data):
        # Attach authenticated user as sender
        request = self.context.get("request")
        validated_data["sender"] = request.user
        return super().create(validated_data)
