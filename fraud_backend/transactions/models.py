"""
Transactions Models

Stores individual banking transactions with fraud detection metadata.
"""

from django.db import models
from django.contrib.auth.models import User


class Transaction(models.Model):
    """Represents a single financial transaction between two parties."""

    TRANSACTION_TYPE_CHOICES = [
        ("credit", "Credit"),
        ("debit", "Debit"),
        ("transfer", "Transfer"),
        ("refund", "Refund"),
    ]

    STATUS_CHOICES = [
        ("pending", "Pending"),
        ("completed", "Completed"),
        ("failed", "Failed"),
        ("flagged", "Flagged"),
        ("reversed", "Reversed"),
    ]

    # Parties
    sender = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        related_name="sent_transactions",
    )
    receiver_account = models.CharField(max_length=50)   # could be external

    # Transaction details
    transaction_id = models.CharField(max_length=64, unique=True)
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    transaction_type = models.CharField(
        max_length=20,
        choices=TRANSACTION_TYPE_CHOICES,
        default="debit",
    )
    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default="pending",
    )
    description = models.TextField(blank=True, null=True)

    # Fraud detection fields
    is_fraud = models.BooleanField(default=False)
    fraud_score = models.FloatField(default=0.0)          # ML model confidence 0–1
    fraud_reason = models.TextField(blank=True, null=True)

    # Timestamps
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Transaction"
        verbose_name_plural = "Transactions"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["sender"]),
            models.Index(fields=["is_fraud"]),
            models.Index(fields=["status"]),
            models.Index(fields=["created_at"]),
        ]

    def __str__(self):
        return f"[{self.transaction_id}] {self.amount} — {self.status}"
