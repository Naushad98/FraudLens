"""
Accounts Models

We extend Django's built-in User model with a UserProfile
to store banking-specific details without replacing auth.User.
"""

from django.db import models
from django.contrib.auth.models import User


class UserProfile(models.Model):
    """Extended profile for each registered banking user."""

    ACCOUNT_TYPE_CHOICES = [
        ("savings", "Savings"),
        ("current", "Current"),
        ("business", "Business"),
    ]

    user = models.OneToOneField(
        User,
        on_delete=models.CASCADE,
        related_name="profile",
    )
    phone_number = models.CharField(max_length=15, blank=True, null=True)
    account_number = models.CharField(max_length=20, unique=True)
    account_type = models.CharField(
        max_length=20,
        choices=ACCOUNT_TYPE_CHOICES,
        default="savings",
    )
    balance = models.DecimalField(max_digits=12, decimal_places=2, default=0.00)
    is_verified = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "User Profile"
        verbose_name_plural = "User Profiles"
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.user.username} — {self.account_number}"
