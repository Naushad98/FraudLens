from django.urls import path
from . import views
from . import banking_views

urlpatterns = [
    # Original fraud detection endpoints
    path("predict/",                    views.predict,            name="predict"),
    path("transactions/",               views.transaction_list,   name="transaction-list"),
    path("transactions/<str:txn_id>/",  views.transaction_detail, name="transaction-detail"),
    path("stats/",                      views.stats,              name="stats"),
    path("stream/",                     views.sse_stream,         name="sse-stream"),
    path("upload-csv/",                 views.upload_csv,         name="upload-csv"),
    path("statement-upload/",           views.import_statement,   name="statement-upload"),
    path("download-csv/",               views.download_csv,       name="download-csv"),
    
    # Email OTP endpoints (keeping for backward compatibility)
    path("auth/send-otp/",              views.send_otp,           name="send-otp"),
    path("auth/verify-otp/",            views.verify_otp,         name="verify-otp"),
    
    # New banking endpoints
    path("auth/register/",              banking_views.register_user,        name="register"),
    path("auth/register/verify/",       banking_views.verify_register_otp,  name="register-verify"),
    path("auth/login/",                 banking_views.login_user,           name="login"),
    path("auth/login/verify/",          banking_views.verify_login_otp,     name="login-verify"),
    path("accounts/",                   banking_views.get_user_accounts,    name="user-accounts"),
    path("accounts/add-money/",         banking_views.add_money,            name="add-money"),
    path("upi/lookup/",                 banking_views.lookup_upi_id,        name="lookup-upi"),
    path("transfer/",                   banking_views.transfer_money,       name="transfer-money"),
    path("history/",                    banking_views.get_transaction_history, name="transaction-history"),
    path("history/download/",           banking_views.download_statement,   name="transaction-statement"),
    path("upi/create/",                 banking_views.create_upi_id,        name="create-upi"),
]
