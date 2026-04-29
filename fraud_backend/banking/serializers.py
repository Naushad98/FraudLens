from rest_framework import serializers
from .models import Transaction


class TransferSerializer(serializers.Serializer):
    sender_account_id = serializers.IntegerField()
    receiver_upi_id = serializers.CharField(max_length=100)
    amount = serializers.FloatField(min_value=0.01)


class SimulationSerializer(serializers.Serializer):
    count = serializers.IntegerField(min_value=1, max_value=25, required=False, default=5)


class TransactionSerializer(serializers.ModelSerializer):
    sender_upi_id = serializers.CharField(source="sender.upi_id", read_only=True)
    sender_username = serializers.CharField(source="sender.user.username", read_only=True)
    receiver_username = serializers.SerializerMethodField()

    class Meta:
        model = Transaction
        fields = [
            "id",
            "sender",
            "sender_upi_id",
            "sender_username",
            "receiver_upi_id",
            "receiver_username",
            "amount",
            "status",
            "risk_score",
            "reason",
            "created_at",
        ]

    def get_receiver_username(self, obj):
        from user_accounts.models import Account

        receiver = Account.objects.filter(upi_id=obj.receiver_upi_id).select_related("user").first()
        return receiver.user.username if receiver else None
