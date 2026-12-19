from datetime import datetime, timezone
from functools import wraps
from collections import defaultdict
import time
import jwt
from flask import current_app, request, jsonify, g
from extensions import db
from models import User


_RATE_BUCKETS = defaultdict(list)


def check_rate_limit(key: str, limit: int, window_seconds: int = 60) -> bool:
    if current_app.config.get("TESTING"):
        return True
    now = time.time()
    cutoff = now - window_seconds
    bucket = _RATE_BUCKETS[key]
    _RATE_BUCKETS[key] = [t for t in bucket if t > cutoff]
    if len(_RATE_BUCKETS[key]) >= limit:
        return False
    _RATE_BUCKETS[key].append(now)
    return True


def issue_access_token(user: User) -> str:
    now = datetime.now(timezone.utc)
    exp = now + current_app.config["JWT_EXPIRES_IN"]
    payload = {
        "sub": str(user.id),
        "role": user.role,
        "iat": int(now.timestamp()),
        "exp": int(exp.timestamp()),
    }
    return jwt.encode(payload, current_app.config["JWT_SECRET_KEY"], algorithm="HS256")


def decode_access_token(token: str):
    try:
        return jwt.decode(token, current_app.config["JWT_SECRET_KEY"], algorithms=["HS256"])
    except jwt.PyJWTError:
        return None


def get_current_user():
    auth_header = request.headers.get("Authorization", "")
    if hasattr(g, "current_user") and getattr(g, "_auth_header", None) == auth_header:
        return g.current_user
    token = None
    if auth_header.startswith("Bearer "):
        token = auth_header.split(" ", 1)[1].strip()
    if not token:
        g.current_user = None
        g._auth_header = auth_header
        return None
    payload = decode_access_token(token)
    if not payload or "sub" not in payload:
        g.current_user = None
        g._auth_header = auth_header
        return None
    user = db.session.get(User, int(payload["sub"]))
    if not user or user.account_status in {"deleted", "suspended"}:
        g.current_user = None
        g._auth_header = auth_header
        return None
    g.current_user = user
    g._auth_header = auth_header
    return user


def require_auth(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        user = get_current_user()
        if not user:
            return jsonify({"error": "Authentication required or account suspended."}), 401
        return fn(*args, **kwargs)
    return wrapper


def require_roles(*allowed_roles):
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            user = get_current_user()
            if not user:
                return jsonify({"error": "Authentication required."}), 401
            if user.role not in allowed_roles:
                return jsonify({"error": f"Forbidden: requires role {', '.join(allowed_roles)}."}), 403
            return fn(*args, **kwargs)
        return wrapper
    return decorator


def require_approved_account(fn):
    """Requires OTP + Team KYC approval before a member can access full account features."""
    @wraps(fn)
    def wrapper(*args, **kwargs):
        user = get_current_user()
        if not user:
            return jsonify({"error": "Authentication required."}), 401
        if user.role in {"admin", "venue_partner"}:
            return fn(*args, **kwargs)
        if not user.otp_verified:
            return jsonify({
                "error": "OTP verification required before accessing your account.",
                "verification_status": "otp_pending",
            }), 403
        if not user.is_kyc_approved:
            status = user.verification.status if user.verification else "not_started"
            msg = (
                "Your verification is under process. It could take 3–4 hours to verify your information before full account access is enabled."
                if status in {"manual_review", "pending"}
                else "Complete identity document and face verification first. Team review takes 3–4 hours before full account access is enabled."
            )
            return jsonify({"error": msg, "verification_status": status}), 403
        return fn(*args, **kwargs)
    return wrapper


def require_eligible_member(fn):
    """Enforces paid ₹99 registration + approved KYC + OTP verified + active account."""
    @wraps(fn)
    def wrapper(*args, **kwargs):
        user = get_current_user()
        if not user:
            return jsonify({"error": "Authentication required."}), 401
        if user.role == "admin":
            return fn(*args, **kwargs)
        if not user.otp_verified:
            return jsonify({"error": "OTP verification required before participating in groups."}), 403
        if not user.is_kyc_approved:
            status = user.verification.status if user.verification else "not_started"
            msg = (
                "Verification under process (3–4 hours). Wait for team approval before joining or creating groups."
                if status in {"manual_review", "pending"}
                else "Approved identity verification is required before joining or creating member-only groups."
            )
            return jsonify({
                "error": msg,
                "verification_status": status,
            }), 403
        if not user.is_registration_paid:
            return jsonify({
                "error": "Completed ₹99 registration payment is required before joining or creating member-only groups.",
                "payment_status": "unpaid",
            }), 403
        return fn(*args, **kwargs)
    return wrapper
