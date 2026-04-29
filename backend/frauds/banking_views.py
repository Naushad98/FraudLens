"""
Banking and UPI functionality views
"""

import random
import re
import csv
from uuid import uuid4
from decimal import Decimal
from django.core.exceptions import ValidationError
from django.core.validators import validate_email
from django.contrib.auth.models import User
from django.contrib.auth import authenticate
from django.core.cache import cache
from django.core.mail import EmailMultiAlternatives, get_connection
from django.db import transaction as db_transaction
from django.db.models import Q
from django.conf import settings
from django.http import HttpResponse
from django.utils import timezone

from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.response import Response
from rest_framework_simplejwt.tokens import RefreshToken

from .models import UserProfile, BankAccount, UPIId, Transaction
from .ml_model import detector

OTP_TTL_SECONDS = 300
PAYGUARD_UPI_SUFFIX = "PayGuard"
PAYGUARD_SOURCE_UPI = f"vault@{PAYGUARD_UPI_SUFFIX}"


def normalize_email(value):
    return str(value or "").strip().lower()


def clean_text(value):
    return str(value or "").strip()


def normalize_phone_number(value):
    return re.sub(r"\s+", "", clean_text(value))


def otp_cache_key(purpose, request_id):
    return f"auth-otp:{purpose}:{request_id}"


def otp_email_cache_key(purpose, email):
    return f"auth-otp-email:{purpose}:{normalize_email(email)}"


def mask_email(email):
    local, _, domain = email.partition("@")
    if not local or not domain:
        return email
    visible = local[:2]
    hidden = "*" * max(len(local) - len(visible), 2)
    return f"{visible}{hidden}@{domain}"


def get_primary_upi(user):
    ensure_user_banking_setup(user)
    primary_account = user.bank_accounts.first()
    if not primary_account:
        return None

    primary_upi = primary_account.upi_ids.filter(is_primary=True).first()
    return primary_upi.upi_id if primary_upi else None


def get_user_upi_ids(user):
    ensure_user_banking_setup(user)
    user_upi_ids = []
    for account in user.bank_accounts.all():
        user_upi_ids.extend([upi.upi_id for upi in account.upi_ids.filter(is_active=True)])
    return user_upi_ids


def serialize_upi_contact(upi_obj):
    account = upi_obj.bank_account
    owner = account.user
    full_name = owner.get_full_name().strip() or owner.username
    return {
        "upi_id": upi_obj.upi_id,
        "full_name": full_name,
        "username": owner.username,
        "bank_name": account.bank_name,
        "account_type": account.account_type,
        "is_active": account.is_active and upi_obj.is_active,
    }


def ensure_user_banking_setup(user):
    if not user:
        return None

    account = user.bank_accounts.order_by("id").first()
    if not account:
        account = BankAccount.objects.create(
            user=user,
            bank_name="ICICI",
            account_type="SAVINGS",
            balance=Decimal("10000.00"),
        )

    if not account.upi_ids.filter(is_active=True).exists():
        UPIId.objects.create(bank_account=account, is_primary=True)

    if not account.upi_ids.filter(is_primary=True, is_active=True).exists():
        first_upi = account.upi_ids.filter(is_active=True).order_by("id").first()
        if first_upi:
            first_upi.is_primary = True
            first_upi.save(update_fields=["is_primary"])

    return account


def serialize_history_transaction(txn, user_upi_ids):
    is_sender = txn.sender_upi in user_upi_ids
    return {
        "txn_id": txn.txn_id,
        "type": "SENT" if is_sender else "RECEIVED",
        "amount": str(txn.amount),
        "sender_upi": txn.sender_upi,
        "receiver_upi": txn.receiver_upi,
        "description": txn.description,
        "status": txn.status,
        "risk_score": txn.risk_score,
        "is_successful": txn.is_successful,
        "timestamp": txn.timestamp,
        "flags": txn.flags,
    }


def build_auth_response(user, message):
    ensure_user_banking_setup(user)
    refresh = RefreshToken.for_user(user)
    profile = getattr(user, "profile", None)

    return {
        "message": message,
        "user": {
            "id": user.id,
            "username": user.username,
            "email": user.email,
            "full_name": f"{user.first_name} {user.last_name}".strip(),
            "phone_number": getattr(profile, "phone_number", ""),
        },
        "primary_upi": get_primary_upi(user),
        "access": str(refresh.access_token),
        "refresh": str(refresh),
    }


def send_otp_email(email, purpose, otp):
    subject = f"PayGuard {purpose.title()} OTP"
    text_body = (
        "Hello,\n\n"
        f"Your PayGuard OTP is: {otp}\n"
        "This code is valid for 5 minutes.\n\n"
        "If you did not request this, please ignore this email.\n\n"
        "Regards,\n"
        "PayGuard"
    )
    html_body = f"""
    <div style="font-family:Segoe UI,Arial,sans-serif;background:#0a0a0a;padding:32px;color:#f5efe8;">
      <div style="max-width:560px;margin:0 auto;background:#121212;border:1px solid #262626;border-radius:20px;padding:32px;">
        <p style="margin:0 0 8px 0;font-size:12px;letter-spacing:0.22em;text-transform:uppercase;color:#f97316;">PayGuard Security</p>
        <h1 style="margin:0 0 16px 0;font-size:28px;line-height:1.2;color:#ffffff;">Your One-Time Password</h1>
        <p style="margin:0 0 24px 0;font-size:15px;line-height:1.7;color:#d6d3d1;">
          Use the code below to complete your {purpose} request. This code stays valid for 5 minutes.
        </p>
        <div style="margin:0 0 24px 0;padding:18px 20px;border-radius:16px;background:#1c1917;border:1px solid #3f3f46;">
          <div style="font-size:32px;font-weight:700;letter-spacing:0.28em;color:#f97316;">{otp}</div>
        </div>
        <p style="margin:0;font-size:13px;line-height:1.7;color:#a8a29e;">
          If you did not request this code, you can safely ignore this email.
        </p>
      </div>
    </div>
    """
    connection = get_connection(fail_silently=False)
    message = EmailMultiAlternatives(
        subject=subject,
        body=text_body,
        from_email=settings.DEFAULT_FROM_EMAIL,
        to=[email],
        connection=connection,
    )
    message.attach_alternative(html_body, "text/html")
    message.send()


def create_and_send_otp(email, purpose, cache_payload):
    otp = f"{random.randint(100000, 999999)}"
    request_id = uuid4().hex
    cache_record = {
        "email": normalize_email(email),
        "otp": otp,
        "payload": cache_payload,
        "request_id": request_id,
    }
    cache.set(otp_cache_key(purpose, request_id), cache_record, OTP_TTL_SECONDS)
    cache.set(otp_email_cache_key(purpose, email), cache_record, OTP_TTL_SECONDS)

    send_otp_email(email, purpose, otp)
    return request_id, otp


def verify_otp_request(email, otp, request_id, purpose):
    normalized_email = normalize_email(email)
    normalized_otp = clean_text(otp)

    if not email or not otp or not request_id:
        return None, Response(
            {"error": "Email, OTP and request ID are required"},
            status=status.HTTP_400_BAD_REQUEST,
        )

    try:
        request_id = str(request_id).strip()
    except (TypeError, ValueError):
        return None, Response({"error": "Invalid request ID"}, status=status.HTTP_400_BAD_REQUEST)

    cached_record = cache.get(otp_cache_key(purpose, request_id))
    latest_email_record = cache.get(otp_email_cache_key(purpose, normalized_email))

    if not cached_record:
        cached_record = latest_email_record

    if not cached_record:
        return None, Response({"error": "OTP expired."}, status=status.HTTP_400_BAD_REQUEST)

    if normalize_email(cached_record.get("email")) != normalized_email:
        return None, Response({"error": "OTP request not found"}, status=status.HTTP_400_BAD_REQUEST)

    if clean_text(cached_record.get("otp")) != normalized_otp:
        if latest_email_record and clean_text(latest_email_record.get("otp")) == normalized_otp:
            cached_record = latest_email_record
        else:
            return None, Response({"error": "Invalid OTP."}, status=status.HTTP_400_BAD_REQUEST)

    cached_payload = cached_record.get("payload")
    if not cached_payload:
        return None, Response({"error": "OTP session expired."}, status=status.HTTP_400_BAD_REQUEST)

    resolved_request_id = clean_text(cached_record.get("request_id")) or request_id
    cache.delete(otp_cache_key(purpose, resolved_request_id))
    cache.delete(otp_email_cache_key(purpose, normalized_email))
    return cached_payload, None


def get_status(risk_score):
    """Determine transaction status based on risk score"""
    if risk_score >= 0.75:
        return "fraud"
    elif risk_score >= 0.50:
        return "suspicious"
    else:
        return "safe"


@api_view(["POST"])
@permission_classes([AllowAny])
def register_user(request):
    """Validate registration payload and send OTP to the user's email."""
    data = request.data

    username = clean_text(data.get("username"))
    email = normalize_email(data.get("email"))
    password = str(data.get("password") or "")
    phone_number = normalize_phone_number(data.get("phone_number"))
    full_name = clean_text(data.get("full_name"))
    city = clean_text(data.get("city"))
    address = clean_text(data.get("address"))
    preferred_bank = clean_text(data.get("preferred_bank")) or "ICICI"

    required_fields = {
        "username": username,
        "email": email,
        "password": password,
        "phone_number": phone_number,
        "full_name": full_name,
    }
    for field, value in required_fields.items():
        if not value:
            return Response(
                {"error": f"{field.replace('_', ' ').title()} is required"},
                status=status.HTTP_400_BAD_REQUEST,
            )

    try:
        validate_email(email)
    except ValidationError:
        return Response({"error": "Enter a valid email address"}, status=status.HTTP_400_BAD_REQUEST)

    if len(password) < 6:
        return Response({"error": "Password must be at least 6 characters"}, status=status.HTTP_400_BAD_REQUEST)

    if not re.fullmatch(r"\+?\d{10,15}", phone_number):
        return Response({"error": "Enter a valid phone number"}, status=status.HTTP_400_BAD_REQUEST)

    # Check if user exists
    if User.objects.filter(username__iexact=username).exists():
        return Response({"error": "Username already exists"}, status=status.HTTP_400_BAD_REQUEST)

    if User.objects.filter(email__iexact=email).exists():
        return Response({"error": "Email already exists"}, status=status.HTTP_400_BAD_REQUEST)

    if UserProfile.objects.filter(phone_number=phone_number).exists():
        return Response({"error": "Phone number already exists"}, status=status.HTTP_400_BAD_REQUEST)

    try:
        request_id, otp = create_and_send_otp(
            email=email,
            purpose="register",
            cache_payload={
                "username": username,
                "email": email,
                "password": password,
                "phone_number": phone_number,
                "full_name": full_name,
                "city": city,
                "address": address,
                "preferred_bank": preferred_bank,
            },
        )

        response_payload = {
            "message": "OTP sent to your email. Verify it to complete registration.",
            "email": email,
            "masked_email": mask_email(email),
            "request_id": request_id,
        }
        return Response(response_payload, status=status.HTTP_200_OK)
    except Exception as e:
        return Response({"error": f"Registration failed: {str(e)}"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(["POST"])
@permission_classes([AllowAny])
def verify_register_otp(request):
    """Create the user only after the registration OTP is verified."""
    email = normalize_email(request.data.get("email"))
    otp = clean_text(request.data.get("otp"))
    request_id = request.data.get("request_id")

    cached_payload, error_response = verify_otp_request(email, otp, request_id, "register")
    if error_response:
        return error_response

    username = clean_text(cached_payload.get("username"))
    password = str(cached_payload.get("password") or "")
    phone_number = normalize_phone_number(cached_payload.get("phone_number"))
    full_name = clean_text(cached_payload.get("full_name"))
    city = clean_text(cached_payload.get("city"))
    address = clean_text(cached_payload.get("address"))
    preferred_bank = clean_text(cached_payload.get("preferred_bank")) or "ICICI"

    if User.objects.filter(username__iexact=username).exists():
        return Response({"error": "Username already exists"}, status=status.HTTP_400_BAD_REQUEST)

    if User.objects.filter(email__iexact=email).exists():
        return Response({"error": "Email already exists"}, status=status.HTTP_400_BAD_REQUEST)

    if UserProfile.objects.filter(phone_number=phone_number).exists():
        return Response({"error": "Phone number already exists"}, status=status.HTTP_400_BAD_REQUEST)

    try:
        with db_transaction.atomic():
            full_name_parts = full_name.split()
            user = User.objects.create_user(
                username=username,
                email=email,
                password=password,
                first_name=full_name_parts[0],
                last_name=" ".join(full_name_parts[1:]) if len(full_name_parts) > 1 else "",
            )

            UserProfile.objects.create(
                user=user,
                phone_number=phone_number,
                city=city,
                address=address,
            )

            bank_account = BankAccount.objects.create(
                user=user,
                bank_name=preferred_bank,
                account_type="SAVINGS",
                balance=Decimal("10000.00"),
            )

            UPIId.objects.create(
                bank_account=bank_account,
                is_primary=True,
            )

        return Response(build_auth_response(user, "Account created successfully"), status=status.HTTP_201_CREATED)
    except Exception as e:
        return Response({"error": f"Registration failed: {str(e)}"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(["POST"])
@permission_classes([AllowAny])
def login_user(request):
    """Validate credentials and send OTP to the registered email."""
    username_or_email = clean_text(request.data.get("username"))
    password = str(request.data.get("password") or "")

    if not username_or_email or not password:
        return Response({"error": "Username/email and password required"}, status=status.HTTP_400_BAD_REQUEST)

    # Try to find user by username or email
    user = None
    if "@" in username_or_email:
        normalized_email = normalize_email(username_or_email)
        try:
            validate_email(normalized_email)
        except ValidationError:
            return Response({"error": "Enter a valid email address"}, status=status.HTTP_400_BAD_REQUEST)

        user = User.objects.filter(email__iexact=normalized_email).order_by("id").first()
    else:
        user = User.objects.filter(username__iexact=username_or_email).order_by("id").first()

    if not user:
        return Response({"error": "Invalid credentials"}, status=status.HTTP_401_UNAUTHORIZED)

    authenticated_user = authenticate(request, username=user.username, password=password)
    if not authenticated_user:
        return Response({"error": "Invalid credentials"}, status=status.HTTP_401_UNAUTHORIZED)

    user = authenticated_user
    email = normalize_email(user.email)
    if not email:
        return Response({"error": "No email is linked to this account"}, status=status.HTTP_400_BAD_REQUEST)

    try:
        request_id, otp = create_and_send_otp(
            email=email,
            purpose="login",
            cache_payload={"user_id": user.id},
        )
        response_payload = {
            "message": "OTP sent to your registered email. Verify it to continue.",
            "email": email,
            "masked_email": mask_email(email),
            "request_id": request_id,
        }
        return Response(response_payload, status=status.HTTP_200_OK)
    except Exception as e:
        return Response({"error": f"Login failed: {str(e)}"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(["POST"])
@permission_classes([AllowAny])
def verify_login_otp(request):
    """Issue JWT tokens only after the login OTP is verified."""
    email = normalize_email(request.data.get("email"))
    otp = clean_text(request.data.get("otp"))
    request_id = request.data.get("request_id")

    cached_payload, error_response = verify_otp_request(email, otp, request_id, "login")
    if error_response:
        return error_response

    user_id = cached_payload.get("user_id")
    if not user_id:
        return Response({"error": "OTP session expired."}, status=status.HTTP_400_BAD_REQUEST)

    try:
        user = User.objects.get(id=user_id, email__iexact=email)
    except User.DoesNotExist:
        return Response({"error": "User not found"}, status=status.HTTP_404_NOT_FOUND)

    return Response(build_auth_response(user, "Login successful"), status=status.HTTP_200_OK)


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def get_user_accounts(request):
    """Get user's bank accounts and UPI IDs"""
    user = request.user
    ensure_user_banking_setup(user)
    
    accounts_data = []
    for account in user.bank_accounts.all():
        upi_ids = [upi.upi_id for upi in account.upi_ids.filter(is_active=True)]
        accounts_data.append({
            "id": account.id,
            "account_number": account.account_number,
            "bank_name": account.bank_name,
            "account_type": account.account_type,
            "balance": str(account.balance),
            "upi_ids": upi_ids,
            "is_active": account.is_active
        })
    
    return Response({
        "accounts": accounts_data
    }, status=status.HTTP_200_OK)


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def lookup_upi_id(request):
    """Fetch receiver details for a PayGuard/existing UPI handle before transfer."""
    upi_id = clean_text(request.query_params.get("upi_id"))

    if not upi_id:
        return Response({"error": "UPI ID is required"}, status=status.HTTP_400_BAD_REQUEST)

    try:
        upi_obj = UPIId.objects.select_related("bank_account", "bank_account__user").get(
            upi_id__iexact=upi_id,
            is_active=True,
            bank_account__is_active=True,
        )
    except UPIId.DoesNotExist:
        return Response({"error": "Receiver UPI ID not found"}, status=status.HTTP_404_NOT_FOUND)

    return Response({"receiver": serialize_upi_contact(upi_obj)}, status=status.HTTP_200_OK)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def add_money(request):
    """Credit money into the user's selected account and log it as a statement row."""
    ensure_user_banking_setup(request.user)
    raw_amount = request.data.get("amount")
    account_id = request.data.get("account_id")
    description = clean_text(request.data.get("description")) or "Added money from linked funding source"

    if not raw_amount:
        return Response({"error": "Amount is required"}, status=status.HTTP_400_BAD_REQUEST)

    try:
        amount = Decimal(str(raw_amount))
    except Exception:
        return Response({"error": "Invalid amount"}, status=status.HTTP_400_BAD_REQUEST)

    if amount <= 0:
        return Response({"error": "Amount must be positive"}, status=status.HTTP_400_BAD_REQUEST)

    try:
        with db_transaction.atomic():
            if account_id:
                account = BankAccount.objects.get(id=account_id, user=request.user, is_active=True)
            else:
                account = request.user.bank_accounts.filter(is_active=True).order_by("id").first()

            if not account:
                return Response({"error": "No active account found"}, status=status.HTTP_404_NOT_FOUND)

            primary_upi = account.upi_ids.filter(is_primary=True, is_active=True).first()
            receiver_upi = primary_upi.upi_id if primary_upi else get_primary_upi(request.user)
            if not receiver_upi:
                return Response({"error": "No active UPI ID found for this account"}, status=status.HTTP_400_BAD_REQUEST)

            account.balance += amount
            account.save()

            transaction_obj = Transaction.objects.create(
                user=request.user,
                transaction_type="REFUND",
                sender_upi=PAYGUARD_SOURCE_UPI,
                receiver_upi=receiver_upi,
                receiver_account=account,
                sender_bank="PAYGUARD",
                receiver_name=request.user.get_full_name() or request.user.username,
                amount=amount,
                description=description,
                city=clean_text(request.data.get("city")) or "Linked Bank Transfer",
                risk_score=0.0,
                is_fraud=False,
                status="safe",
                flags=[],
                is_successful=True,
            )

        return Response(
            {
                "message": "Money added successfully",
                "transaction": {
                    "txn_id": transaction_obj.txn_id,
                    "amount": str(amount),
                    "receiver_upi": receiver_upi,
                    "timestamp": transaction_obj.timestamp,
                },
                "new_balance": str(account.balance),
            },
            status=status.HTTP_201_CREATED,
        )
    except BankAccount.DoesNotExist:
        return Response({"error": "Account not found"}, status=status.HTTP_404_NOT_FOUND)
    except Exception as e:
        return Response({"error": f"Add money failed: {str(e)}"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def transfer_money(request):
    """Transfer money between UPI IDs"""
    ensure_user_banking_setup(request.user)
    data = request.data
    
    # Validate required fields
    required_fields = ["sender_upi", "receiver_upi", "amount"]
    for field in required_fields:
        if not data.get(field):
            return Response({"error": f"{field} is required"}, status=status.HTTP_400_BAD_REQUEST)
    
    try:
        amount = Decimal(str(data["amount"]))
        if amount <= 0:
            return Response({"error": "Amount must be positive"}, status=status.HTTP_400_BAD_REQUEST)
    except:
        return Response({"error": "Invalid amount"}, status=status.HTTP_400_BAD_REQUEST)
    
    sender_upi = data["sender_upi"]
    receiver_upi = data["receiver_upi"]
    description = data.get("description", "")
    
    if sender_upi == receiver_upi:
        return Response({"error": "Cannot transfer to same UPI ID"}, status=status.HTTP_400_BAD_REQUEST)
    
    try:
        with db_transaction.atomic():
            # Find sender UPI
            try:
                sender_upi_obj = UPIId.objects.get(upi_id=sender_upi, is_active=True)
                sender_account = sender_upi_obj.bank_account
            except UPIId.DoesNotExist:
                return Response({"error": "Sender UPI ID not found"}, status=status.HTTP_404_NOT_FOUND)
            
            # Check if sender belongs to current user
            if sender_account.user != request.user:
                return Response({"error": "Unauthorized sender UPI ID"}, status=status.HTTP_403_FORBIDDEN)
            
            # Check balance
            if sender_account.balance < amount:
                return Response({"error": "Insufficient balance"}, status=status.HTTP_400_BAD_REQUEST)
            
            # Find receiver UPI
            try:
                receiver_upi_obj = UPIId.objects.get(upi_id=receiver_upi, is_active=True)
                receiver_account = receiver_upi_obj.bank_account
            except UPIId.DoesNotExist:
                return Response({"error": "Receiver UPI ID not found"}, status=status.HTTP_404_NOT_FOUND)
            
            # Fraud detection
            features = {
                "amount": float(amount),
                "hour": request.data.get("hour", 12),
                "city": request.data.get("city", "Mumbai"),
                "is_new_device": 0,
                "txn_count_1h": 1,
                "avg_amount_sender": 5000.0
            }
            
            fraud_result = detector.predict(features)
            txn_status = get_status(fraud_result["risk_score"])
            
            # Create transaction record
            transaction_obj = Transaction.objects.create(
                user=request.user,
                transaction_type="TRANSFER",
                sender_upi=sender_upi,
                receiver_upi=receiver_upi,
                sender_account=sender_account,
                receiver_account=receiver_account,
                amount=amount,
                description=description,
                city=features["city"],
                risk_score=fraud_result["risk_score"],
                is_fraud=fraud_result["is_fraud"],
                status=txn_status,
                flags=fraud_result["flags"],
                is_successful=txn_status != "fraud"  # Block fraud transactions
            )
            
            # Process transfer only if not fraud
            if txn_status != "fraud":
                # Debit sender
                sender_account.balance -= amount
                sender_account.save()
                
                # Credit receiver
                receiver_account.balance += amount
                receiver_account.save()
                
                return Response({
                    "message": "Transfer successful",
                    "transaction": {
                        "txn_id": transaction_obj.txn_id,
                        "amount": str(amount),
                        "sender_upi": sender_upi,
                        "receiver_upi": receiver_upi,
                        "status": txn_status,
                        "risk_score": fraud_result["risk_score"],
                        "timestamp": transaction_obj.timestamp,
                        "new_balance": str(sender_account.balance)
                    }
                }, status=status.HTTP_201_CREATED)
            else:
                # Fraud detected - block transaction
                transaction_obj.is_successful = False
                transaction_obj.failure_reason = "Transaction blocked due to fraud detection"
                transaction_obj.save()
                
                return Response({
                    "error": "Transaction blocked due to suspicious activity",
                    "transaction": {
                        "txn_id": transaction_obj.txn_id,
                        "status": txn_status,
                        "risk_score": fraud_result["risk_score"],
                        "flags": fraud_result["flags"]
                    }
                }, status=status.HTTP_400_BAD_REQUEST)
                
    except Exception as e:
        return Response({"error": f"Transfer failed: {str(e)}"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def get_transaction_history(request):
    """Get user's transaction history"""
    user = request.user
    ensure_user_banking_setup(user)
    
    # Get all transactions where user is sender or receiver
    user_upi_ids = get_user_upi_ids(user)
    
    transactions = Transaction.objects.filter(
        Q(sender_upi__in=user_upi_ids) | Q(receiver_upi__in=user_upi_ids)
    ).order_by("-timestamp")
    
    # Filter by status if requested
    status_filter = request.query_params.get("status")
    if status_filter:
        transactions = transactions.filter(status=status_filter)
    
    # Pagination
    page_size = int(request.query_params.get("page_size", 20))
    transactions = transactions[:page_size]
    
    transactions_data = [serialize_history_transaction(txn, user_upi_ids) for txn in transactions]
    
    return Response({
        "transactions": transactions_data,
        "total": len(transactions_data)
    }, status=status.HTTP_200_OK)


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def download_statement(request):
    """Download the user's latest account statement as CSV."""
    user_upi_ids = get_user_upi_ids(request.user)
    transactions = Transaction.objects.filter(
        Q(sender_upi__in=user_upi_ids) | Q(receiver_upi__in=user_upi_ids)
    ).order_by("-timestamp")[:200]

    response = HttpResponse(content_type="text/csv")
    stamp = timezone.now().strftime("%Y%m%d_%H%M")
    response["Content-Disposition"] = f'attachment; filename="payguard-statement-{stamp}.csv"'

    writer = csv.writer(response)
    writer.writerow(
        [
            "Transaction ID",
            "Direction",
            "Amount",
            "Sender UPI",
            "Receiver UPI",
            "Description",
            "Status",
            "Risk Score",
            "Timestamp",
            "Successful",
        ]
    )

    for txn in transactions:
        row = serialize_history_transaction(txn, user_upi_ids)
        writer.writerow(
            [
                row["txn_id"],
                row["type"],
                row["amount"],
                row["sender_upi"],
                row["receiver_upi"],
                row["description"],
                row["status"],
                row["risk_score"],
                row["timestamp"],
                "Yes" if row["is_successful"] else "No",
            ]
        )

    return response


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def create_upi_id(request):
    """Create additional UPI ID for user's account"""
    account_id = request.data.get("account_id")
    custom_name = request.data.get("custom_name", "")
    
    if not account_id:
        return Response({"error": "Account ID required"}, status=status.HTTP_400_BAD_REQUEST)
    
    try:
        account = BankAccount.objects.get(id=account_id, user=request.user)
    except BankAccount.DoesNotExist:
        return Response({"error": "Account not found"}, status=status.HTTP_404_NOT_FOUND)
    
    # Create new UPI ID
    upi_id = UPIId.objects.create(
        bank_account=account,
        is_primary=False
    )
    
    # If custom name provided, try to use it
    if custom_name:
        custom_upi = f"{clean_text(custom_name).lower()}@{PAYGUARD_UPI_SUFFIX}"
        
        if not UPIId.objects.filter(upi_id=custom_upi).exists():
            upi_id.upi_id = custom_upi
            upi_id.save()
    
    return Response({
        "message": "UPI ID created successfully",
        "upi_id": upi_id.upi_id
    }, status=status.HTTP_201_CREATED)
