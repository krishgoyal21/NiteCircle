import os
import tempfile
from datetime import timedelta
from dotenv import load_dotenv

load_dotenv()


class Config:
    """Application configuration with environment-backed secrets and policy knobs."""

    SECRET_KEY = os.environ.get("SECRET_KEY", "dev-only-nightgo-secret-change-in-prod")
    JWT_SECRET_KEY = os.environ.get("JWT_SECRET_KEY", SECRET_KEY)
    JWT_EXPIRES_IN = timedelta(hours=int(os.environ.get("JWT_EXPIRES_HOURS", "24")))

    _vercel_db = os.path.join(tempfile.gettempdir(), "nightgo.db").replace("\\", "/")
    _default_sqlite = (
        f"sqlite:///{_vercel_db}"
        if os.environ.get("VERCEL")
        else "sqlite:///nightgo.db"
    )
    _raw_db_url = os.environ.get("DATABASE_URL", _default_sqlite)
    if _raw_db_url.startswith("postgres://"):
        _raw_db_url = _raw_db_url.replace("postgres://", "postgresql://", 1)
    SQLALCHEMY_DATABASE_URI = _raw_db_url
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    SQLALCHEMY_ENGINE_OPTIONS = {
        "pool_pre_ping": True,
    }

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
