import random
from django.db import models
from django.contrib.auth.models import User
from django.core.exceptions import ValidationError

class Account(models.Model):
    """
    Simulated Banking Account Model
    """
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="accounts")
    account_number = models.CharField(max_length=12, unique=True, editable=False)
    upi_id = models.CharField(max_length=255, unique=True, editable=False)
    balance = models.FloatField(default=0.0)
    created_at = models.DateTimeField(auto_now_add=True)

    def clean(self):
        # Rule 4: balance should never be negative
        if self.balance < 0:
            raise ValidationError("Balance cannot be negative.")

    def save(self, *args, **kwargs):
        # Run validation before saving
        self.full_clean()
        
        # Rule 2: auto-generate account_number (random 10–12 digit number)
        if not self.account_number:
            self.account_number = self._generate_unique_account_number()
        
        # Rule 3: upi_id format (username@fraudlens)
        if not self.upi_id:
            self.upi_id = self._generate_unique_upi_id()
            
        super().save(*args, **kwargs)

    def _generate_unique_account_number(self):
        """Generates a random 10-12 digit unique account number."""
        while True:
            length = random.randint(10, 12)
            number = "".join([str(random.randint(0, 9)) for _ in range(length)])
            if not Account.objects.filter(account_number=number).exists():
                return number

    def _generate_unique_upi_id(self):
        """
        Generates a unique UPI ID. 
        If username@fraudlens is taken (for users with multiple accounts), 
        it appends a counter to maintain uniqueness.
        """
        base_upi = f"{self.user.username}@fraudlens".lower()
        if not Account.objects.filter(upi_id=base_upi).exists():
            return base_upi
        
        # Handling multiple accounts for the same user (Rule 1 & 3 overlap)
        counter = 1
        while True:
            new_upi = f"{self.user.username}{counter}@fraudlens".lower()
            if not Account.objects.filter(upi_id=new_upi).exists():
                return new_upi
            counter += 1

    def __str__(self):
        return f"{self.user.username} | {self.account_number} | {self.upi_id}"

    class Meta:
        verbose_name = "Account"
        verbose_name_plural = "Accounts"
        ordering = ['-created_at']
