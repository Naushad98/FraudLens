"""
Accounts Serializers

Handles serialization/deserialization of User and UserProfile data,
plus user registration logic.
"""

from django.contrib.auth.models import User
from rest_framework import serializers
from rest_framework.authtoken.models import Token

from .models import UserProfile


# ── UserProfile Serializer ─────────────────────────────────────────────────────
class UserProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = UserProfile
        fields = [
            "id",
            "phone_number",
            "account_number",
            "account_type",
            "balance",
            "is_verified",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]


# ── User Detail Serializer (read) ──────────────────────────────────────────────
class UserSerializer(serializers.ModelSerializer):
    profile = UserProfileSerializer(read_only=True)

    class Meta:
        model = User
        fields = [
            "id",
            "username",
            "email",
            "first_name",
            "last_name",
            "is_active",
            "date_joined",
            "profile",
        ]
        read_only_fields = ["id", "date_joined"]


# ── Registration Serializer (write) ───────────────────────────────────────────
class RegisterSerializer(serializers.ModelSerializer):
    """Used to create a new User + UserProfile + Token in one go."""

    password = serializers.CharField(write_only=True, min_length=8)
    phone_number = serializers.CharField(required=False, allow_blank=True)
    account_type = serializers.ChoiceField(
        choices=UserProfile.ACCOUNT_TYPE_CHOICES,
        default="savings",
    )

    class Meta:
        model = User
        fields = [
            "username",
            "email",
            "password",
            "first_name",
            "last_name",
            "phone_number",
            "account_type",
        ]

    def create(self, validated_data):
        # Pop profile-specific fields before creating User
        phone_number = validated_data.pop("phone_number", "")
        account_type = validated_data.pop("account_type", "savings")

        # Create the User (password is hashed automatically)
        user = User.objects.create_user(**validated_data)

        # Generate a unique account number (simple scheme for now)
        import uuid
        account_number = str(uuid.uuid4().int)[:12]

        # Create associated profile
        UserProfile.objects.create(
            user=user,
            phone_number=phone_number,
            account_type=account_type,
            account_number=account_number,
        )

        # Generate DRF auth token for the new user
        Token.objects.create(user=user)

        return user


# ── Login Response Serializer (read) ──────────────────────────────────────────
class LoginResponseSerializer(serializers.Serializer):
    """Shapes the login success response."""
    token = serializers.CharField()
    user = UserSerializer()
