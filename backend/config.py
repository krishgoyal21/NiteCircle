import os
import tempfile
from datetime import timedelta
from dotenv import load_dotenv

load_dotenv()


class Config:
    """Application configuration with environment-backed secrets and policy knobs."""

    SECRET_KEY = os.environ.get("SECRET_KEY", "dev-only-nightgo-secret-change-in-prod")
    JWT_SECRET_KEY = os.environ.get("JWT_SECRET_KEY", SECRET_KEY)
    JWT_EXPIRES_IN = timedelta(hours=int(os.environ.get("JWT_EXPIRES_HOURS", "720")))

    _vercel_db = os.path.join(tempfile.gettempdir(), "nightgo.db").replace("\\", "/")
    _default_sqlite = (
        f"sqlite:///{_vercel_db}"
        if os.environ.get("VERCEL")
        else "sqlite:///nightgo.db"
    )

    # Support either DATABASE_URL or individual TiDB Cloud env vars (TIDB_HOST, TIDB_USER, TIDB_PASSWORD, TIDB_DB_NAME)
    _tidb_host = os.environ.get("TIDB_HOST", "").strip()
    _tidb_user = os.environ.get("TIDB_USER", "").strip()
    _tidb_pass = os.environ.get("TIDB_PASSWORD", "").strip()
    _tidb_port = os.environ.get("TIDB_PORT", "4000").strip()
    _tidb_db = os.environ.get("TIDB_DB_NAME", "test").strip()

    if os.environ.get("DATABASE_URL"):
        _raw_db_url = os.environ.get("DATABASE_URL", "").strip()
    elif _tidb_host and _tidb_user:
        from urllib.parse import quote_plus
        _raw_db_url = f"mysql+pymysql://{quote_plus(_tidb_user)}:{quote_plus(_tidb_pass)}@{_tidb_host}:{_tidb_port}/{_tidb_db}"
    else:
        _raw_db_url = _default_sqlite

    if _raw_db_url.startswith("postgres://"):
        _raw_db_url = _raw_db_url.replace("postgres://", "postgresql://", 1)
    elif _raw_db_url.startswith("mysql://"):
        _raw_db_url = _raw_db_url.replace("mysql://", "mysql+pymysql://", 1)

    # Strip unsupported PyMySQL query parameters (e.g., ?ssl-mode=VERIFY_IDENTITY or ?sslaccept=strict)
    if _raw_db_url.startswith("mysql+pymysql://") and "?" in _raw_db_url:
        _base_url, _qs = _raw_db_url.split("?", 1)
        from urllib.parse import parse_qs, urlencode
        _qdict = parse_qs(_qs)
        _qdict.pop("ssl-mode", None)
        _qdict.pop("sslmode", None)
        _qdict.pop("sslaccept", None)
        _clean_qs = urlencode(_qdict, doseq=True)
        _raw_db_url = f"{_base_url}?{_clean_qs}" if _clean_qs else _base_url

    SQLALCHEMY_DATABASE_URI = _raw_db_url
    SQLALCHEMY_TRACK_MODIFICATIONS = False

    _engine_opts: dict = {
        "pool_pre_ping": True,
        "pool_recycle": 280,
    }
    if _raw_db_url.startswith("mysql+pymysql://"):
        import ssl
        _ssl_ctx = ssl.create_default_context()
        _custom_ca = os.environ.get("TIDB_SSL_CA", "").strip()
        if _custom_ca and os.path.isfile(_custom_ca):
            _ssl_ctx.load_verify_locations(cafile=_custom_ca)
        else:
            try:
                import certifi
                _ssl_ctx.load_verify_locations(cafile=certifi.where())
            except Exception:
                pass
        if os.environ.get("TIDB_SSL_VERIFY", "true").lower() == "false":
            _ssl_ctx.check_hostname = False
            _ssl_ctx.verify_mode = ssl.CERT_NONE
        _engine_opts["connect_args"] = {"ssl": _ssl_ctx}

    SQLALCHEMY_ENGINE_OPTIONS = _engine_opts

    _raw_cors = os.environ.get("CORS_ORIGINS", "*").strip()
    CORS_ORIGINS = (
        "*"
        if _raw_cors == "*"
        else [origin.strip() for origin in _raw_cors.split(",") if origin.strip()]
    )

    # External Provider Abstractions (switchable without rewriting app logic)
    OTP_PROVIDER = os.environ.get("OTP_PROVIDER", "auto")  # auto (smtp if configured else dev) | smtp | sandbox
    KYC_PROVIDER = os.environ.get("KYC_PROVIDER", "sandbox")
    PAYMENT_PROVIDER = os.environ.get("PAYMENT_PROVIDER", "auto")  # auto (razorpay if keys set else sandbox) | razorpay | sandbox
    RAZORPAY_KEY_ID = os.environ.get("RAZORPAY_KEY_ID", "").strip()
    RAZORPAY_KEY_SECRET = os.environ.get("RAZORPAY_KEY_SECRET", "").strip()
    RAZORPAY_WEBHOOK_SECRET = os.environ.get("RAZORPAY_WEBHOOK_SECRET", "").strip()
    GOOGLE_MAPS_API_KEY = os.environ.get("GOOGLE_MAPS_API_KEY", "").strip()

    # SMTP Email Delivery Configuration (for Signup OTP & Forgot Password OTP)
    SMTP_HOST = os.environ.get("SMTP_HOST", "").strip()
    SMTP_PORT = int(os.environ.get("SMTP_PORT", "587"))
    SMTP_USER = os.environ.get("SMTP_USER", "").strip()
    SMTP_PASS = os.environ.get("SMTP_PASS", "").strip()
    SMTP_FROM = os.environ.get("SMTP_FROM", "").strip() or os.environ.get("SMTP_USER", "noreply@nightgo.in")
    SMTP_USE_TLS = os.environ.get("SMTP_USE_TLS", "true").lower() == "true"

    # Configurable Matching Engine Default Weights (must sum to 100)
    DEFAULT_MATCHING_WEIGHTS = {
        "location": 20,
        "availability": 20,
        "budget": 15,
        "music": 15,
        "venue": 10,
        "social": 10,
        "group_size": 10,
    }

    # Configurable Business & Policy Parameters (from Delhi NCR Pilot Brief)
    REGISTRATION_FEE_INR = float(os.environ.get("REGISTRATION_FEE_INR", "99.00"))
    CASHBACK_RATE_PCT = float(os.environ.get("CASHBACK_RATE_PCT", "30.0"))
    MILESTONE_MEMBER_COUNT = int(os.environ.get("MILESTONE_MEMBER_COUNT", "10"))
    MINIMUM_AGE_POLICY = int(os.environ.get("MINIMUM_AGE_POLICY", "18"))  # Proposed: 18+
    WALLET_REDEMPTION_MODES = [
        m.strip()
        for m in os.environ.get(
            "WALLET_REDEMPTION_MODES", "app_services,partner_bills"
        ).split(",")
        if m.strip()
    ]
    DEFAULT_VENUE_COMMISSION_PCT = float(
        os.environ.get("DEFAULT_VENUE_COMMISSION_PCT", "12.0")
    )
    PILOT_ONBOARDING_FEE_INR = float(os.environ.get("PILOT_ONBOARDING_FEE_INR", "0.0"))

    # Rate Limiting (requests per window)
    RATE_LIMIT_WINDOW_SECONDS = int(os.environ.get("RATE_LIMIT_WINDOW_SECONDS", "60"))
    RATE_LIMIT_MAX_REQUESTS = int(os.environ.get("RATE_LIMIT_MAX_REQUESTS", "180"))
    CHAT_RATE_LIMIT_PER_MIN = int(os.environ.get("CHAT_RATE_LIMIT_PER_MIN", "30"))


class TestConfig(Config):
    TESTING = True
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"
    RATE_LIMIT_MAX_REQUESTS = 10000
    CHAT_RATE_LIMIT_PER_MIN = 1000
    PAYMENT_PROVIDER = "sandbox"
    RAZORPAY_KEY_ID = ""
    RAZORPAY_KEY_SECRET = ""
    RAZORPAY_WEBHOOK_SECRET = ""
    OTP_PROVIDER = "sandbox"
