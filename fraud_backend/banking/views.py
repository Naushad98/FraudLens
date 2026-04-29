import random
from django.db import transaction as db_transaction
from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework import status
from django.utils import timezone
from datetime import timedelta

from .models import Transaction
from rest_framework.permissions import IsAuthenticated, IsAdminUser
from rest_framework.decorators import permission_classes
from .serializers import TransferSerializer, TransactionSerializer, SimulationSerializer

from user_accounts.models import Account

def detect_fraud(sender, receiver_upi, amount):
    risk_score = 0
    reasons = []

    # Rule 1: High amount
    if amount > 10000:
        risk_score += 50
        reasons.append("High transaction amount")

    # Rule 2: New receiver
    previous = Transaction.objects.filter(sender=sender, receiver_upi_id=receiver_upi)
    if not previous.exists():
        risk_score += 20
        reasons.append("New receiver")

    # Rule 3: Rapid transactions (last 1 min)
    one_min_ago = timezone.now() - timedelta(minutes=1)
    recent_tx = Transaction.objects.filter(sender=sender, created_at__gte=one_min_ago)
    if recent_tx.count() >= 3:
        risk_score += 30
        reasons.append("Multiple rapid transactions")

    # Final decision
    fraud_status = "fraud" if risk_score >= 70 else "safe"
    return risk_score, fraud_status, ", ".join(reasons)

@api_view(["POST"])
@permission_classes([IsAuthenticated])
def transfer_money(request):
    serializer = TransferSerializer(data=request.data)
    if not serializer.is_valid():
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    sender_id = serializer.validated_data["sender_account_id"]
    receiver_upi = serializer.validated_data["receiver_upi_id"]
    amount = serializer.validated_data["amount"]

    try:
        sender = Account.objects.get(id=sender_id, user=request.user)
    except Account.DoesNotExist:
        return Response({"error": "Sender account not found"}, status=status.HTTP_404_NOT_FOUND)

    # Balance check
    if sender.balance < amount:
        return Response({"error": "Insufficient balance"}, status=status.HTTP_400_BAD_REQUEST)

    # Find receiver (optional, handle safely)
    receiver = Account.objects.filter(upi_id=receiver_upi).first()

    # Update balances atomically
    with db_transaction.atomic():
        sender.balance -= amount
        sender.save()
        if receiver:
            receiver.balance += amount
            receiver.save()

        # Apply fraud detection
        risk_score, fraud_status, reason = detect_fraud(sender, receiver_upi, amount)
        txn = Transaction.objects.create(
            sender=sender,
            receiver_upi_id=receiver_upi,
            amount=amount,
            status=fraud_status,
            risk_score=risk_score,
            reason=reason,
        )

    response_data = {
        "transaction": TransactionSerializer(txn).data,
        "risk_score": risk_score,
        "status": fraud_status,
        "reason": reason,
    }
    
    if fraud_status == "fraud":
        response_data["alert"] = "🚨 Suspicious transaction detected"

    return Response(response_data, status=status.HTTP_201_CREATED)


# Transaction History View
@api_view(['GET'])
@permission_classes([IsAuthenticated])
def transaction_history(request):
    user = request.user
    # Get all accounts for the user
    accounts = Account.objects.filter(user=user)
    # Fetch transactions where sender is one of user's accounts
    transactions = Transaction.objects.filter(sender__in=accounts).order_by('-created_at')
    # Apply optional status filter
    status_filter = request.GET.get('status')
    if status_filter:
        transactions = transactions.filter(status=status_filter)
    serializer = TransactionSerializer(transactions, many=True)
    return Response(serializer.data)

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def simulate_transaction(request):
    simulation_serializer = SimulationSerializer(data=request.data or {})
    simulation_serializer.is_valid(raise_exception=True)
    count = simulation_serializer.validated_data["count"]

    user = request.user
    account = Account.objects.filter(user=user).first()
    if not account:
        return Response({"error": "No account found"}, status=status.HTTP_400_BAD_REQUEST)

    created = []
    for _ in range(count):
        amount = random.randint(100, 20000)
        receiver = f"user{random.randint(1,100)}@fraudlens"
        risk_score, fraud_status, reason = detect_fraud(account, receiver, amount)

        if account.balance >= amount:
            account.balance -= amount
            account.save()

        txn = Transaction.objects.create(
            sender=account,
            receiver_upi_id=receiver,
            amount=amount,
            status=fraud_status,
            risk_score=risk_score,
            reason=reason
        )
        created.append(txn)

    return Response(
        {
            "count": len(created),
            "results": TransactionSerializer(created, many=True).data,
        },
        status=status.HTTP_201_CREATED,
    )


@api_view(["GET"])
@permission_classes([IsAdminUser])
def admin_transaction_history(request):
    transactions = Transaction.objects.select_related("sender", "sender__user").all().order_by("-created_at")
    status_filter = request.GET.get("status")
    if status_filter in {"safe", "fraud"}:
        transactions = transactions.filter(status=status_filter)
    serializer = TransactionSerializer(transactions, many=True)
    return Response(serializer.data)

