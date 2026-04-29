"""
fraud/views.py
"""

import csv
import json
import time
import random
import threading
import io
import zipfile
import re
from datetime import datetime
from decimal import Decimal
from xml.etree import ElementTree as ET

import pandas as pd

from django.db.models import Count, Sum, Q
from django.http import StreamingHttpResponse, HttpResponseForbidden, HttpResponse
from django.views.decorators.http import require_GET
from django.core.mail import send_mail
from django.contrib.auth.models import User

from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.pagination import PageNumberPagination

from rest_framework_simplejwt.tokens import AccessToken, RefreshToken
from rest_framework_simplejwt.exceptions import TokenError

from .models import Transaction, OTPVerification, BankAccount, UPIId
from .serializers import PredictRequestSerializer, TransactionSerializer
from .ml_model import detector
from django.http import HttpResponse

def home(request):
    return HttpResponse("🚀 UPI Fraud Detection API is Running!")

CITIES = ["Mumbai", "Delhi", "Bangalore", "Chennai", "Hyderabad", "Pune", "Kolkata"]
BANKS  = ["okicici", "ybl", "okhdfc", "okaxis", "paytm", "oksbi"]

def rand_upi(prefix="user"):
    return f"{prefix}{random.randint(10000,99999)}@{random.choice(BANKS)}"


def normalize_header(value):
    return (
        str(value or "")
        .strip()
        .lower()
        .replace("\n", " ")
        .replace(" ", "_")
        .replace("/", "_")
        .replace("(", "")
        .replace(")", "")
    )


def parse_amount(value):
    text = str(value or "").strip().replace(",", "")
    if not text or text in {"-", "nan", "None"}:
        return Decimal("0")
    try:
        return Decimal(text)
    except Exception:
        return Decimal("0")


def excel_serial_to_iso(value):
    try:
        serial = float(value)
    except Exception:
        return str(value or "").strip()

    if serial <= 0:
        return str(value or "").strip()

    base = datetime(1899, 12, 30)
    converted = base + pd.to_timedelta(serial, unit="D")
    return converted.strftime("%Y-%m-%d %H:%M:%S")


def parse_xlsx_rows(raw_bytes):
    ns = {"a": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
    rows = []
    with zipfile.ZipFile(io.BytesIO(raw_bytes)) as archive:
        shared = []
        if "xl/sharedStrings.xml" in archive.namelist():
            shared_root = ET.fromstring(archive.read("xl/sharedStrings.xml"))
            for item in shared_root.findall("a:si", ns):
                texts = [node.text or "" for node in item.iterfind(".//a:t", ns)]
                shared.append("".join(texts))

        workbook_root = ET.fromstring(archive.read("xl/workbook.xml"))
        sheet_names = []
        for sheet in workbook_root.findall(".//a:sheets/a:sheet", ns):
            sheet_names.append(sheet.attrib.get("name"))

        sheet_path = "xl/worksheets/sheet1.xml"
        sheet_root = ET.fromstring(archive.read(sheet_path))

        for row in sheet_root.findall(".//a:sheetData/a:row", ns):
            cells = []
            for cell in row.findall("a:c", ns):
                value_node = cell.find("a:v", ns)
                value = value_node.text if value_node is not None else ""
                if cell.attrib.get("t") == "s" and value != "":
                    value = shared[int(value)]
                cells.append(value)
            rows.append(cells)

    return rows, sheet_names[0] if sheet_names else "Sheet1"


def parse_csv_rows(raw_bytes):
    text = raw_bytes.decode("utf-8-sig", errors="ignore")
    return list(csv.reader(io.StringIO(text))), "CSV"


def detect_header_row(rows):
    required = {"date", "narration", "debit", "credit", "balance"}
    for index, row in enumerate(rows):
        normalized = {normalize_header(cell) for cell in row if str(cell or "").strip()}
        if required.issubset(normalized):
            return index
    return None


def extract_statement_metadata(rows):
    metadata = {
        "customer_name": "",
        "account_number": "",
        "available_balance": None,
        "sheet_name": "",
    }

    for row in rows[:20]:
        cleaned = [str(cell or "").strip() for cell in row]
        for idx, value in enumerate(cleaned):
            lowered = value.lower()
            if lowered == "customer_name" or lowered == "customer_name_":
                if idx + 1 < len(cleaned):
                    metadata["customer_name"] = cleaned[idx + 1]
            if lowered.startswith("customer name"):
                if idx + 1 < len(cleaned):
                    metadata["customer_name"] = cleaned[idx + 1]
            if lowered.startswith("account number"):
                if idx + 1 < len(cleaned):
                    metadata["account_number"] = cleaned[idx + 1]
            if lowered == "available balance":
                if idx + 1 < len(cleaned):
                    metadata["available_balance"] = parse_amount(cleaned[idx + 1])

    return metadata


def build_statement_dataframe(rows):
    header_index = detect_header_row(rows)
    if header_index is None:
        raise ValueError("Could not detect the transaction header row in the uploaded file.")

    raw_headers = rows[header_index]
    headers = []
    seen = {}
    for header in raw_headers:
        normalized = normalize_header(header) or "column"
        seen[normalized] = seen.get(normalized, 0) + 1
        if seen[normalized] > 1:
            normalized = f"{normalized}_{seen[normalized]}"
        headers.append(normalized)

    records = []
    for row in rows[header_index + 1:]:
        if not any(str(cell or "").strip() for cell in row):
            continue
        padded = list(row) + [""] * (len(headers) - len(row))
        record = {headers[idx]: padded[idx] for idx in range(len(headers))}
        if not str(record.get("narration", "")).strip() and not str(record.get("date", "")).strip():
            continue
        records.append(record)

    if not records:
        raise ValueError("No transaction rows were found after the detected header.")

    return pd.DataFrame.from_records(records)


def load_statement_file(file_obj):
    raw_bytes = file_obj.read()
    file_obj.seek(0)

    if raw_bytes[:2] == b"PK":
        rows, source_name = parse_xlsx_rows(raw_bytes)
    else:
        rows, source_name = parse_csv_rows(raw_bytes)

    metadata = extract_statement_metadata(rows)
    metadata["sheet_name"] = source_name
    dataframe = build_statement_dataframe(rows)
    return dataframe, metadata


def infer_counterparty_upi(narration, direction):
    text = str(narration or "").strip()
    match = re.search(r"([A-Za-z0-9._-]+@[A-Za-z0-9._-]+)", text)
    if match:
        return match.group(1)

    parts = [segment.strip() for segment in text.split("/") if segment.strip()]
    if len(parts) >= 3:
        token = re.sub(r"[^a-z0-9]", "", parts[2].lower())[:18] or "counterparty"
        return f"{token}@external"

    fallback = "payer" if direction == "credit" else "merchant"
    return f"{fallback}{random.randint(1000, 9999)}@external"


def infer_statement_account_label(metadata):
    account_number = str(metadata.get("account_number") or "").strip()
    if account_number:
        return f"statement-{account_number[-4:]}@account"
    return "statement-account@account"


def ensure_import_account(user, metadata):
    imported_account_number = str(metadata.get("account_number") or "").strip()
    account = None

    if imported_account_number:
        matching_account = BankAccount.objects.filter(account_number=imported_account_number).order_by("id").first()
        if matching_account:
            if matching_account.user_id == user.id:
                account = matching_account
            else:
                metadata["import_note"] = (
                    "Statement account number already exists for another profile, so PayGuard kept your current account number."
                )

    if not account:
        account = user.bank_accounts.order_by("id").first()

    if not account:
        create_kwargs = {
            "user": user,
            "bank_name": "ICICI",
            "account_type": "SAVINGS",
            "balance": Decimal("10000.00"),
        }
        if imported_account_number and not BankAccount.objects.filter(account_number=imported_account_number).exists():
            create_kwargs["account_number"] = imported_account_number
        account = BankAccount.objects.create(**create_kwargs)
    elif imported_account_number and not BankAccount.objects.filter(account_number=imported_account_number).exclude(id=account.id).exists():
        account.account_number = imported_account_number

    imported_balance = metadata.get("available_balance")
    if imported_balance is not None:
        account.balance = imported_balance

    account.save()

    primary_upi = account.upi_ids.filter(is_primary=True, is_active=True).first()
    if not primary_upi:
        primary_upi = UPIId.objects.create(bank_account=account, is_primary=True)

    return account, primary_upi.upi_id

def get_status(risk_score):
    if risk_score >= 0.75:
        return "fraud"
    elif risk_score >= 0.50:
        return "suspicious"
    else:
        return "safe"


# ── Predict ────────────────────────────────────────────────────────────────

def process_statement_in_background(df, user_id, fraud_col, metadata):
    """Process imported statement rows in the background."""
    try:
        user = User.objects.get(id=user_id)
        account, _primary_upi = ensure_import_account(user, metadata)
        statement_account_label = infer_statement_account_label(metadata)
        processed = 0
        skipped = 0

        for i, row in df.iterrows():
            try:
                debit_amount = parse_amount(row.get("debit"))
                credit_amount = parse_amount(row.get("credit"))
                amount = credit_amount if credit_amount > 0 else debit_amount
                if amount <= 0:
                    skipped += 1
                    continue

                narration = str(row.get("narration", "")).strip()
                direction = "credit" if credit_amount > 0 else "debit"
                is_fraud_hint = int(row[fraud_col]) == 1 if fraud_col and str(row.get(fraud_col, "")).strip() else False
                counterparty_upi = infer_counterparty_upi(narration, direction)

                features = {
                    "amount": float(amount),
                    "hour": random.randint(8, 22),
                    "city": random.choice(CITIES),
                    "is_new_device": int(is_fraud_hint),
                    "txn_count_1h": random.randint(1, 6),
                    "avg_amount_sender": float(amount),
                }
                result = detector.predict(features)
                txn_status = get_status(result["risk_score"])

                txn_id = f"STMT{user_id}{i:06d}"
                if Transaction.objects.filter(txn_id=txn_id).exists():
                    txn_id = f"{txn_id}{random.randint(100, 999)}"

                imported_txn = Transaction.objects.create(
                    user=user,
                    txn_id=txn_id,
                    transaction_type="REFUND" if direction == "credit" else "PAYMENT",
                    sender_upi=counterparty_upi if direction == "credit" else statement_account_label,
                    receiver_upi=statement_account_label if direction == "credit" else counterparty_upi,
                    sender_account=account if direction == "debit" else None,
                    receiver_account=account if direction == "credit" else None,
                    amount=amount,
                    description=narration[:255],
                    city=features["city"],
                    risk_score=result["risk_score"],
                    is_fraud=result["is_fraud"],
                    status=txn_status,
                    flags=result["flags"],
                    is_successful=txn_status != "fraud",
                )

                raw_date = row.get("date")
                if raw_date not in (None, ""):
                    Transaction.objects.filter(pk=imported_txn.pk).update(timestamp=pd.to_datetime(excel_serial_to_iso(raw_date)))

                processed += 1
            except Exception:
                skipped += 1

        print(f"[Statement Import] User {user_id}: processed={processed}, skipped={skipped}")
    except Exception as error:
        print(f"[Statement Import] Background error: {error}")


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def predict(request):
    ser = PredictRequestSerializer(data=request.data)
    if not ser.is_valid():
        return Response(ser.errors, status=status.HTTP_400_BAD_REQUEST)

    data = ser.validated_data
    now = datetime.now()

    features = {
        "amount":            float(data["amount"]),
        "hour":              int(data.get("hour", now.hour)),
        "city":              data["city"],
        "is_new_device":     int(data["is_new_device"]),
        "txn_count_1h":      data["txn_count_1h"],
        "avg_amount_sender": data["avg_amount_sender"],
    }

    result = detector.predict(features)
    txn_status = get_status(result["risk_score"])

    txn = Transaction.objects.create(
        user=request.user,
        txn_id=data["txn_id"],
        sender_upi=data["sender_upi"],
        receiver_upi=data["receiver_upi"],
        sender_bank=data.get("sender_bank", ""),
        receiver_name=data.get("receiver_name", ""),
        amount=data["amount"],
        city=data["city"],
        device_id=data.get("device_id", ""),
        ip_address=data.get("ip_address"),
        risk_score=result["risk_score"],
        is_fraud=result["is_fraud"],
        status=txn_status,
        flags=result["flags"],
    )

    return Response({
        "txn_id":     txn.txn_id,
        "is_fraud":   txn.is_fraud,
        "risk_score": txn.risk_score,
        "flags":      txn.flags,
        "status":     txn.status,
        "timestamp":  txn.timestamp,
    }, status=status.HTTP_201_CREATED)


# ── CSV Upload ─────────────────────────────────────────────────────────────

def process_in_background(df, user_id, fraud_col):
    """7000 rows background mein process karo"""
    try:
        user = User.objects.get(id=user_id)
        processed = 0
        errors = 0

        for i, row in df.iterrows():
            try:
                is_fraud_hint = int(row[fraud_col]) == 1 if fraud_col else False
                amount = max(float(row.get("amount", 1000)), 1.0)

                if is_fraud_hint:
                    city          = "Unknown"
                    is_new_dev    = True
                    txn_count     = random.randint(8, 25)
                    avg_amt       = random.uniform(100, 400)
                    hour          = random.choice([0, 1, 2, 3, 23])
                    amount_scaled = round(amount * 80, 2)
                else:
                    raw_city = str(row.get("Transaction_City", "")).strip()
                    city = raw_city if raw_city in CITIES else random.choice(CITIES)
                    is_new_dev    = False
                    txn_count     = int(row.get("Transaction_Frequency", random.randint(1, 3)))
                    avg_amt       = random.uniform(3000, 10000)
                    hour          = random.randint(9, 21)
                    amount_scaled = round(amount, 2)

                features = {
                    "amount":            amount_scaled,
                    "hour":              hour,
                    "city":              city,
                    "is_new_device":     int(is_new_dev),
                    "txn_count_1h":      txn_count,
                    "avg_amount_sender": avg_amt,
                }

                result = detector.predict(features)
                txn_status = get_status(result["risk_score"])

                raw_txn_id = str(row.get("Transaction_ID", "")).strip()
                txn_id = f"{raw_txn_id}_{user_id}" if raw_txn_id and raw_txn_id != "nan" else f"CSV{user_id}R{i:06d}"

                if Transaction.objects.filter(txn_id=txn_id).exists():
                    txn_id = f"{txn_id}_{random.randint(100,999)}"

                raw_ip = str(row.get("IP_Address", "")).strip()
                ip = raw_ip if raw_ip and raw_ip != "nan" else None

                Transaction.objects.create(
                    user=user,
                    txn_id=txn_id,
                    sender_upi=rand_upi("sender"),
                    receiver_upi=rand_upi("receiver"),
                    amount=amount_scaled,
                    city=city,
                    ip_address=ip,
                    risk_score=result["risk_score"],
                    is_fraud=result["is_fraud"],
                    status=txn_status,
                    flags=result["flags"],
                )
                processed += 1

                # Har 500 rows pe log karo
                if processed % 500 == 0:
                    print(f"[CSV] User {user_id}: {processed} rows processed...")

            except Exception as e:
                errors += 1

        print(f"✅ [CSV] Done! User {user_id}: {processed} processed, {errors} errors")

    except Exception as e:
        print(f"❌ [CSV] Background error: {e}")


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def upload_csv(request):
    file = request.FILES.get("file")
    if not file:
        return Response({"error": "A statement file is required."}, status=status.HTTP_400_BAD_REQUEST)

    try:
        df, metadata = load_statement_file(file)
    except Exception as e:
        return Response({"error": f"Could not read the statement file: {str(e)}"}, status=status.HTTP_400_BAD_REQUEST)

    # ✅ STEP 1: Normalize column names (SUPER IMPORTANT)
    df.columns = (
        df.columns
        .str.strip()
        .str.lower()
        .str.replace(" ", "_")
        .str.replace("(", "")
        .str.replace(")", "")
    )

    # ✅ STEP 2: AUTO DETECT amount column
    import re
    amount_col = next(
        (col for col in df.columns if re.search(r"amount|amt|price|value", col)),
        None
    )

    if not amount_col:
        return Response({"error": "No amount-like column found in CSV"}, status=400)

    # ✅ Rename to standard
    df.rename(columns={amount_col: "amount"}, inplace=True)

    # ✅ STEP 3: AUTO DETECT fraud column
    fraud_col = next(
        (col for col in df.columns if re.search(r"fraud|class|label|is_fraud", col)),
        None
    )

    # ✅ Shuffle fraud/safe if exists
    if fraud_col:
        fraud_df = df[df[fraud_col] == 1]
        safe_df  = df[df[fraud_col] == 0]

        if not fraud_df.empty and not safe_df.empty:
            df = pd.concat([fraud_df, safe_df]).sample(frac=1, random_state=42).reset_index(drop=True)

    total_rows = len(df)

    # ✅ Background processing
    thread = threading.Thread(
        target=process_in_background,
        args=(df.copy(), request.user.id, fraud_col),
        daemon=True
    )
    thread.start()

    return Response({
        "message": f"✅ Processing started! {total_rows} rows background mein process ho rahe hain.",
        "total": total_rows,
        "status": "processing",
        "note": "Dashboard pe jaao aur Refresh karte raho — data aata dikhega!",
    }, status=status.HTTP_202_ACCEPTED)

# ── Transaction list / detail ──────────────────────────────────────────────

@api_view(["POST"])
@permission_classes([IsAuthenticated])
def import_statement(request):
    file = request.FILES.get("file")
    if not file:
        return Response({"error": "A statement file is required."}, status=status.HTTP_400_BAD_REQUEST)

    try:
        df, metadata = load_statement_file(file)
    except Exception as error:
        return Response({"error": f"Could not read the statement file: {str(error)}"}, status=status.HTTP_400_BAD_REQUEST)

    fraud_col = next(
        (col for col in df.columns if re.search(r"fraud|class|label|is_fraud", str(col))),
        None,
    )

    ensure_import_account(request.user, metadata)
    total_rows = len(df)

    thread = threading.Thread(
        target=process_statement_in_background,
        args=(df.copy(), request.user.id, fraud_col, metadata),
        daemon=True,
    )
    thread.start()

    return Response(
        {
            "message": f"Statement import started. {total_rows} transaction rows were detected.",
            "total": total_rows,
            "status": "processing",
            "note": "Summary rows were skipped automatically and only transaction rows were queued.",
            "detected_account_number": metadata.get("account_number") or "",
            "detected_balance": str(metadata.get("available_balance") or Decimal("0")),
            "detected_customer_name": metadata.get("customer_name") or "",
            "source_type": metadata.get("sheet_name") or "Statement",
        },
        status=status.HTTP_202_ACCEPTED,
    )


class TxnPagination(PageNumberPagination):
    page_size = 20
    page_size_query_param = "page_size"
    max_page_size = 100


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def transaction_list(request):
    qs = Transaction.objects.filter(user=request.user)
    if request.query_params.get("fraud_only") == "true":
        qs = qs.filter(status="fraud")

    paginator = TxnPagination()
    page = paginator.paginate_queryset(qs, request)
    ser = TransactionSerializer(page, many=True)
    return paginator.get_paginated_response(ser.data)


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def transaction_detail(request, txn_id):
    try:
        txn = Transaction.objects.get(txn_id=txn_id, user=request.user)
    except Transaction.DoesNotExist:
        return Response({"detail": "Not found."}, status=status.HTTP_404_NOT_FOUND)
    return Response(TransactionSerializer(txn).data)


# ── Dashboard stats ────────────────────────────────────────────────────────

@api_view(["GET"])
@permission_classes([IsAuthenticated])
def stats(request):
    qs = Transaction.objects.filter(user=request.user)
    agg = qs.aggregate(
        total=Count("id"),
        fraud_count=Count("id", filter=Q(status="fraud")),
        suspicious_count=Count("id", filter=Q(status="suspicious")),
        safe_count=Count("id", filter=Q(status="safe")),
        total_fraud_amount=Sum("amount", filter=Q(status="fraud")),
    )
    total = agg["total"] or 0
    fraud_count = agg["fraud_count"] or 0
    return Response({
        "total":              total,
        "fraud_count":        fraud_count,
        "suspicious_count":   agg["suspicious_count"] or 0,
        "safe_count":         agg["safe_count"] or 0,
        "fraud_rate":         round((fraud_count / total * 100), 2) if total else 0,
        "total_fraud_amount": agg["total_fraud_amount"] or 0,
    })


# ── SSE Stream ─────────────────────────────────────────────────────────────

@require_GET
def sse_stream(request):
    token_str = request.GET.get("token")
    if not token_str:
        return HttpResponseForbidden("Token required")
    try:
        validated = AccessToken(token_str)
        user_id = validated["user_id"]
    except TokenError:
        return HttpResponseForbidden("Invalid or expired token")

    last_id = [0]

    def event_generator():
        yield "retry: 3000\n\n"
        while True:
            new_txns = Transaction.objects.filter(
                id__gt=last_id[0],
                status__in=["fraud", "suspicious"],
                user_id=user_id
            ).order_by("id")[:10]

            for txn in new_txns:
                last_id[0] = txn.id
                payload = {
                    "id":         txn.txn_id,
                    "timestamp":  txn.timestamp.isoformat(),
                    "amount":     str(txn.amount),
                    "sender":     txn.sender_upi,
                    "receiver":   txn.receiver_upi,
                    "city":       txn.city,
                    "risk_score": txn.risk_score,
                    "is_fraud":   txn.is_fraud,
                    "flags":      txn.flags,
                    "status":     txn.status,
                }
                yield f"data: {json.dumps(payload)}\n\n"

            time.sleep(2)

    response = StreamingHttpResponse(event_generator(), content_type="text/event-stream")
    response["Cache-Control"] = "no-cache"
    response["X-Accel-Buffering"] = "no"
    return response


# ── CSV Download ───────────────────────────────────────────────────────────
# [ADDED] Download all fraud transactions for the logged-in user as a CSV file.
# The file is named fraud_transactions_<user_id>.csv and streamed as an attachment.
# Authentication is enforced — users can only download their own data.

@api_view(["GET"])
@permission_classes([IsAuthenticated])
def download_csv(request):
    """
    Returns a downloadable CSV of the authenticated user's fraud transactions.
    Filename: fraud_transactions_<user_id>.csv
    Fields: transaction_id, amount, sender, receiver, fraud_status, date
    """
    user = request.user

    # [ADDED] Fetch only fraud transactions belonging to this user
    qs = Transaction.objects.filter(
        user=user,
        status="fraud"
    ).order_by("-timestamp").values(
        "txn_id", "amount", "sender_upi", "receiver_upi", "status", "timestamp"
    )

    # [ADDED] Build the HTTP response with CSV content-type
    filename = f"fraud_transactions_{user.id}.csv"
    response = HttpResponse(content_type="text/csv")
    response["Content-Disposition"] = f'attachment; filename="{filename}"'

    writer = csv.writer(response)
    # [ADDED] Write header row matching requested fields
    writer.writerow(["transaction_id", "amount", "sender", "receiver", "fraud_status", "date"])

    # [ADDED] Write one row per fraud transaction
    for txn in qs:
        writer.writerow([
            txn["txn_id"],
            txn["amount"],
            txn["sender_upi"],
            txn["receiver_upi"],
            txn["status"],
            txn["timestamp"].strftime("%Y-%m-%d %H:%M:%S"),
        ])

    return response


# ── Email OTP Login ────────────────────────────────────────────────────────

@api_view(["POST"])
@permission_classes([])
def send_otp(request):
    email = request.data.get("email", "").strip().lower()
    if not email:
        return Response({"error": "Email required"}, status=status.HTTP_400_BAD_REQUEST)

    otp = OTPVerification.generate_otp()
    OTPVerification.objects.create(email=email, otp=otp)

    try:
        send_mail(
            subject="Your OTP - UPI Fraud Sentinel",
            message=f"Hi,\n\nYour OTP is: {otp}\n\nValid for 5 minutes. Do not share.\n\n— UPI Fraud Sentinel",
            from_email=None,
            recipient_list=[email],
            fail_silently=False,
        )
    except Exception as e:
        return Response({"error": f"Email send failed: {str(e)}"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    return Response({"message": "OTP sent successfully"}, status=status.HTTP_200_OK)


@api_view(["POST"])
@permission_classes([])
def verify_otp(request):
    email = request.data.get("email", "").strip().lower()
    otp   = request.data.get("otp", "").strip()

    if not email or not otp:
        return Response({"error": "Email and OTP required"}, status=status.HTTP_400_BAD_REQUEST)

    try:
        record = OTPVerification.objects.filter(email=email, is_used=False).latest("created_at")
    except OTPVerification.DoesNotExist:
        return Response({"error": "OTP not found."}, status=status.HTTP_400_BAD_REQUEST)

    if not record.is_valid():
        return Response({"error": "OTP expired."}, status=status.HTTP_400_BAD_REQUEST)

    if record.otp != otp:
        return Response({"error": "Invalid OTP."}, status=status.HTTP_400_BAD_REQUEST)

    record.is_used = True
    record.save()

    user, created = User.objects.get_or_create(username=email, defaults={"email": email})
    refresh = RefreshToken.for_user(user)

    return Response({
        "message":     "Login successful",
        "email":       email,
        "access":      str(refresh.access_token),
        "refresh":     str(refresh),
        "is_new_user": created,
    }, status=status.HTTP_200_OK)
