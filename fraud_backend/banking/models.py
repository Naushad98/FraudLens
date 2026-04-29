from django.db import models
from user_accounts.models import Account

class Transaction(models.Model):
    STATUS_CHOICES = [
        ('safe', 'Safe'),
        ('fraud', 'Fraud'),
    ]

    sender = models.ForeignKey(Account, on_delete=models.CASCADE, related_name='sent_transactions')
    receiver_upi_id = models.CharField(max_length=100)
    amount = models.FloatField()

    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default='safe')
    risk_score = models.IntegerField(default=0)
    reason = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.sender.upi_id} → {self.receiver_upi_id} | ₹{self.amount}"
