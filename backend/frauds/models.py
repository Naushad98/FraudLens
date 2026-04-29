from django.db import models
from django.contrib.auth.models import User
from django.core.exceptions import ValidationError
from decimal import Decimal
import random
import string


class UserProfile(models.Model):
    """Extended user profile for banking features"""
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="profile")
    phone_number = models.CharField(max_length=15, unique=True)
    date_of_birth = models.DateField(null=True, blank=True)
    address = models.TextField(blank=True)
    city = models.CharField(max_length=64, blank=True)
    pin_code = models.CharField(max_length=10, blank=True)
    kyc_verified = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    
    def __str__(self):
        return f"{self.user.username} - {self.phone_number}"


class BankAccount(models.Model):
    """Simulated bank accounts for users"""
    
    BANK_CHOICES = [
        ("ICICI", "ICICI Bank"),
        ("HDFC", "HDFC Bank"), 
        ("SBI", "State Bank of India"),
        ("AXIS", "Axis Bank"),
        ("PAYTM", "Paytm Payments Bank"),
        ("KOTAK", "Kotak Mahindra Bank"),
    ]
    
    ACCOUNT_TYPE_CHOICES = [
        ("SAVINGS", "Savings Account"),
        ("CURRENT", "Current Account"),
    ]
    
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="bank_accounts")
    account_number = models.CharField(max_length=20, unique=True)
    bank_name = models.CharField(max_length=20, choices=BANK_CHOICES)
    account_type = models.CharField(max_length=10, choices=ACCOUNT_TYPE_CHOICES, default="SAVINGS")
    balance = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal('10000.00'))
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    
    def save(self, *args, **kwargs):
        if not self.account_number:
            self.account_number = self.generate_account_number()
        super().save(*args, **kwargs)
    
    def generate_account_number(self):
        """Generate unique account number"""
        while True:
            acc_num = ''.join(random.choices(string.digits, k=12))
            if not BankAccount.objects.filter(account_number=acc_num).exists():
                return acc_num
    
    def __str__(self):
        return f"{self.user.username} - {self.bank_name} - {self.account_number}"


class UPIId(models.Model):
    """UPI IDs linked to bank accounts"""
    
    bank_account = models.ForeignKey(BankAccount, on_delete=models.CASCADE, related_name="upi_ids")
    upi_id = models.CharField(max_length=128, unique=True)
    is_primary = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    
    def save(self, *args, **kwargs):
        if not self.upi_id:
            self.upi_id = self.generate_upi_id()
        super().save(*args, **kwargs)
    
    def generate_upi_id(self):
        """Generate PayGuard-branded UPI ID like username@PayGuard."""
        username = self.bank_account.user.username.lower()
        suffix = "PayGuard"
        base_id = f"{username}@{suffix}"

        if UPIId.objects.filter(upi_id=base_id).exists():
            base_id = f"{username}{random.randint(100,999)}@{suffix}"

        return base_id
    
    def __str__(self):
        return self.upi_id


class Transaction(models.Model):
    """Stores every UPI transaction that passes through the system."""

    STATUS_CHOICES = [
        ("safe", "Safe"),
        ("fraud", "Fraud"),
        ("suspicious", "Suspicious"),
        ("review", "Under Review"),
    ]
    
    TRANSACTION_TYPE_CHOICES = [
        ("TRANSFER", "Money Transfer"),
        ("PAYMENT", "Payment"),
        ("REFUND", "Refund"),
    ]

    user = models.ForeignKey(User, on_delete=models.CASCADE, null=True, blank=True, related_name="transactions")
    
    # Enhanced transaction fields
    txn_id = models.CharField(max_length=64, unique=True)
    transaction_type = models.CharField(max_length=10, choices=TRANSACTION_TYPE_CHOICES, default="TRANSFER")
    timestamp = models.DateTimeField(auto_now_add=True)

    # Sender/Receiver info
    sender_upi = models.CharField(max_length=128)
    receiver_upi = models.CharField(max_length=128)
    sender_account = models.ForeignKey(BankAccount, on_delete=models.SET_NULL, null=True, blank=True, related_name="sent_transactions")
    receiver_account = models.ForeignKey(BankAccount, on_delete=models.SET_NULL, null=True, blank=True, related_name="received_transactions")
    
    sender_bank = models.CharField(max_length=64, blank=True)
    receiver_name = models.CharField(max_length=128, blank=True)

    amount = models.DecimalField(max_digits=12, decimal_places=2)
    description = models.CharField(max_length=255, blank=True)
    
    # Location and device info
    city = models.CharField(max_length=64, blank=True)
    device_id = models.CharField(max_length=128, blank=True)
    ip_address = models.GenericIPAddressField(null=True, blank=True)

    # Fraud detection
    risk_score = models.FloatField(default=0.0)
    is_fraud = models.BooleanField(default=False)
    status = models.CharField(max_length=16, choices=STATUS_CHOICES, default="safe")
    flags = models.JSONField(default=list)
    
    # Transaction status
    is_successful = models.BooleanField(default=True)
    failure_reason = models.CharField(max_length=255, blank=True)

    class Meta:
        ordering = ["-timestamp"]

    def save(self, *args, **kwargs):
        if not self.txn_id:
            self.txn_id = self.generate_txn_id()
        super().save(*args, **kwargs)
    
    def generate_txn_id(self):
        """Generate unique transaction ID"""
        import uuid
        return f"TXN{uuid.uuid4().hex[:12].upper()}"

    def __str__(self):
        return f"{self.txn_id} | ₹{self.amount} | {self.status}"


class OTPVerification(models.Model):
    """Stores email OTP for login."""

    email = models.EmailField()
    otp = models.CharField(max_length=6)
    created_at = models.DateTimeField(auto_now_add=True)
    is_used = models.BooleanField(default=False)

    class Meta:
        ordering = ["-created_at"]

    def is_valid(self):
        from django.utils import timezone
        diff = timezone.now() - self.created_at
        return not self.is_used and diff.seconds < 300

    @staticmethod
    def generate_otp():
        return str(random.randint(100000, 999999))

    def __str__(self):
        return f"{self.email} | {self.otp} | used={self.is_used}"
