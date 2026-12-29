import base64
import os
import random
import re
import uuid
from datetime import datetime, date, timezone, timedelta
from decimal import Decimal
from flask import Blueprint, request, jsonify, current_app
from werkzeug.security import generate_password_hash, check_password_hash
from werkzeug.utils import secure_filename
from extensions import db
from models import User, OtpSession, Verification, RegistrationPayment
from providers import get_otp_provider, get_kyc_provider, get_payment_provider, send_smtp_email
from services.auth_service import (
    issue_access_token,
    require_auth,
    require_approved_account,
    get_current_user,
    check_rate_limit,
)
from services.audit_service import record_audit, notify_user
from services.face_service import (
    archive_expired_deleted_user,
    compute_photo_sha256,
    find_duplicate_face,
    format_cooldown_message,
    get_deletion_cooldown_remaining,
    normalize_face_descriptor,
)

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")


def _calculate_age(dob: date) -> int:
    today = date.today()
    return today.year - dob.year - ((today.month, today.day) < (dob.month, dob.day))


def validate_password_strength(password: str) -> str | None:
    """Enforce industry-standard password complexity rules. Returns error message or None."""
    if not password or len(password) < 8:
        return "Password must be at least 8 characters long."
    if any(ch.isspace() for ch in password):
        return "Password cannot contain spaces."
    if not re.search(r"[A-Z]", password):
        return "Password must include at least one uppercase letter (A–Z)."
    if not re.search(r"[a-z]", password):
        return "Password must include at least one lowercase letter (a–z)."
    if not re.search(r"\d", password):
        return "Password must include at least one number (0–9)."
    if not re.search(r"[^A-Za-z0-9\s]", password):
        return "Password must include at least one special character (e.g. ! @ # $ % & *)."
    return None


@auth_bp.route("/config", methods=["GET"])
def public_auth_config():
    """Exposes configurable onboarding/policy parameters (never hardcoded)."""
    return jsonify({
        "registration_fee_inr": float(current_app.config["REGISTRATION_FEE_INR"]),
        "cashback_rate_pct": float(current_app.config["CASHBACK_RATE_PCT"]),
        "milestone_member_count": int(current_app.config["MILESTONE_MEMBER_COUNT"]),
        "minimum_age_policy": int(current_app.config["MINIMUM_AGE_POLICY"]),
        "age_policy_status": "proposed_pending_legal_confirmation",
        "tax_note": "₹99 inclusive of applicable taxes (illustrative GST assumption pending CA/payment-provider review).",
        "providers": {
            "otp": current_app.config["OTP_PROVIDER"],
            "kyc": current_app.config["KYC_PROVIDER"],
            "payment": current_app.config["PAYMENT_PROVIDER"],
        },
        "safety_disclaimer": "Identity verification helps improve trust but does not guarantee another member's behaviour or personal safety.",
    })


def _dispatch_otp_session(identifier: str, channel: str, purpose: str = "signup") -> dict:
    code = f"{random.randint(100000, 999999)}"
    provider = get_otp_provider(channel)
    dispatch = provider.send_otp(identifier, channel, code, purpose=purpose)

    otp_row = OtpSession(
        identifier=identifier,
        channel=channel,
        code_hash=generate_password_hash(code),
        provider_name=dispatch.provider_name,
        is_sandbox=dispatch.is_sandbox,
        expires_at=datetime.now(timezone.utc).replace(tzinfo=None) + timedelta(minutes=10),
    )
    db.session.add(otp_row)
    db.session.commit()

    resp = {
        "sent": dispatch.success,
        "provider_name": dispatch.provider_name,
        "is_sandbox": dispatch.is_sandbox,
        "message": dispatch.message,
    }
    if dispatch.is_sandbox and dispatch.sandbox_preview_code:
        resp["sandbox_otp_preview"] = dispatch.sandbox_preview_code
    return resp


@auth_bp.route("/register", methods=["POST"])
def register():
    ip = request.remote_addr or "unknown"
    if not check_rate_limit(f"register:{ip}", 20, 60):
        return jsonify({"error": "Too many registration attempts. Please try again shortly."}), 429

    data = request.get_json(silent=True) or {}
    if request.files or request.form:
        data = request.form.to_dict()
    full_name = (data.get("full_name") or "").strip()
    email = (data.get("email") or "").strip().lower()
    phone = (data.get("phone") or "").strip()
    password = data.get("password") or ""
    dob_str = (data.get("date_of_birth") or "").strip()
    terms_accepted = str(data.get("terms_accepted")).lower() in {"true", "1", "yes"} if isinstance(data.get("terms_accepted"), str) else bool(data.get("terms_accepted"))
    privacy_accepted = str(data.get("privacy_accepted")).lower() in {"true", "1", "yes"} if isinstance(data.get("privacy_accepted"), str) else bool(data.get("privacy_accepted"))
    face_verified = str(data.get("face_verified")).lower() in {"true", "1", "yes"} if isinstance(data.get("face_verified"), str) else bool(data.get("face_verified"))

    if not full_name or not email or not phone or not password:
        return jsonify({"error": "Full name, email, phone, and password are required."}), 400
    pwd_err = validate_password_strength(password)
    if pwd_err:
        return jsonify({"error": pwd_err}), 400
    if not terms_accepted or not privacy_accepted:
        return jsonify({"error": "Terms & Conditions and Privacy Policy consent are required."}), 400
    if not face_verified:
        return jsonify({
            "error": "Live face verification is required before signup. Verify your face with the camera first."
        }), 400

    try:
        face_payload = _extract_upload_payload(
            request.files.get("face_photo_file"),
            data.get("face_photo_data_url") or "",
            data.get("face_photo_filename") or "",
            "signup_face.jpg",
            ALLOWED_FACE_EXTS,
        )
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400

    if not face_payload:
        return jsonify({
            "error": "A verified live face photo is mandatory to create an account."
        }), 400

    face_bytes, face_filename, face_mime, face_data_uri = face_payload
    if not _has_valid_image_magic(face_bytes):
        return jsonify({
            "error": "Invalid face verification image. Please capture a clear live face photo."
        }), 400

    face_hash = compute_photo_sha256(face_bytes)
    raw_descriptor = data.get("face_descriptor")
    if isinstance(raw_descriptor, str):
        import json as _json
        try:
            raw_descriptor = _json.loads(raw_descriptor)
        except Exception:
            raw_descriptor = None
    face_descriptor = normalize_face_descriptor(raw_descriptor)

    try:
        face_confidence = float(data.get("face_confidence") or 85.0)
    except (TypeError, ValueError):
        face_confidence = 85.0
    face_detector = (data.get("face_detector") or "live_face_check").strip()[:64]

    dob = None
    if dob_str:
        try:
            dob = date.fromisoformat(dob_str)
        except ValueError:
            return jsonify({"error": "Invalid date_of_birth format. Use YYYY-MM-DD."}), 400
        min_age = int(current_app.config.get("MINIMUM_AGE_POLICY", 18))
        if _calculate_age(dob) < min_age:
            return jsonify({
                "error": f"Minimum age requirement (proposed policy: {min_age}+) not met."
            }), 400

    existing_active = User.query.filter(
        User.account_status != "deleted",
        (User.email == email) | (User.phone == phone),
    ).first()
    if existing_active:
        return jsonify({"error": "An account with this email or mobile number already exists."}), 409

    # Deleted accounts can register again only after the 36-hour cooldown
    deleted_conflicts = User.query.filter(
        User.account_status == "deleted",
        (User.email == email) | (User.phone == phone),
    ).all()
    for old in deleted_conflicts:
        blocked, hrs, mins = get_deletion_cooldown_remaining(old)
        if blocked:
            return jsonify({"error": format_cooldown_message(hrs, mins)}), 403

    # Prevent same human face from creating multiple accounts or bypassing the 36h deletion cooldown
    dup_verif, dup_reason, dup_hrs, dup_mins = find_duplicate_face(face_hash, face_descriptor)
    if dup_reason == "cooldown":
        return jsonify({"error": format_cooldown_message(dup_hrs, dup_mins)}), 403
    if dup_reason == "duplicate_account":
        return jsonify({
            "error": "This face is already linked to an existing NIGHT GO account. Same face cannot make multiple accounts."
        }), 409

    for old in deleted_conflicts:
        archive_expired_deleted_user(old, email=email, phone=phone)
    if deleted_conflicts:
        db.session.flush()

    user = User(
        full_name=full_name,
        email=email,
        phone=phone,
        date_of_birth=dob,
        city_area=(data.get("city_area") or "").strip(),
        gender=(data.get("gender") or "").strip(),
        bio=(data.get("bio") or "").strip(),
        avatar_url=(data.get("avatar_url") or "").strip() or face_data_uri,
        interests=data.get("interests") or [],
        role="member",
        terms_accepted=True,
        privacy_accepted=True,
        consent_timestamp=datetime.now(timezone.utc).replace(tzinfo=None),
        device_fingerprint=(data.get("device_fingerprint") or "").strip(),
        signup_ip=ip,
    )
    if isinstance(data.get("nightlife_preferences"), dict):
        user.nightlife_preferences = {**(user.nightlife_preferences or {}), **data["nightlife_preferences"]}
    user.set_password(password)
    db.session.add(user)
    db.session.flush()

    verif = Verification(
        user_id=user.id,
        status="not_started",
        is_sandbox=False,
        liveness_passed=True,
        identity_match_score=face_confidence,
        face_photo_filename=face_filename,
        face_photo_mime_type=face_mime,
        face_photo_data=face_data_uri,
        face_photo_hash=face_hash,
        face_descriptor=face_descriptor,
    )
    db.session.add(verif)

    record_audit(
        action="user_registered",
        entity_type="user",
        entity_id=user.id,
        actor_id=user.id,
        actor_role="member",
        details={
            "email": email,
            "city_area": user.city_area,
            "face_verified": True,
            "face_detector": face_detector,
            "face_confidence": face_confidence,
        },
    )
    db.session.commit()

    otp_delivery = _dispatch_otp_session(email, "email", purpose="signup")
    token = issue_access_token(user)
    return jsonify({
        "token": token,
        "user": user.to_self_dict(),
        "otp_delivery": otp_delivery,
        "next_step": "otp_verification",
    }), 201


@auth_bp.route("/otp/send", methods=["POST"])
def send_otp():
    data = request.get_json(silent=True) or {}
    identifier = (data.get("identifier") or "").strip().lower()
    channel = (data.get("channel") or "email").strip().lower()
    if not identifier or channel not in {"sms", "email"}:
        return jsonify({"error": "Valid identifier and channel (email or sms) required."}), 400

    if not check_rate_limit(f"otp:{identifier}", 8, 300):
        return jsonify({"error": "OTP rate limit exceeded. Wait a few minutes."}), 429

    resp = _dispatch_otp_session(identifier, channel, purpose="signup")
    if not resp["sent"]:
        return jsonify({"error": resp["message"], **resp}), 502
    return jsonify(resp)


@auth_bp.route("/otp/verify", methods=["POST"])
def verify_otp():
    data = request.get_json(silent=True) or {}
    identifier = (data.get("identifier") or "").strip().lower()
    code = (data.get("code") or "").strip()
    if not identifier or not code:
        return jsonify({"error": "Identifier and OTP code are required."}), 400

    session = (
        OtpSession.query.filter_by(identifier=identifier, verified=False)
        .order_by(OtpSession.created_at.desc())
        .first()
    )
    if not session:
        return jsonify({"error": "No pending OTP found for this identifier."}), 404
    if session.expires_at < datetime.now(timezone.utc).replace(tzinfo=None):
        return jsonify({"error": "OTP expired. Please request a new code."}), 400
    if session.attempts >= 5:
        return jsonify({"error": "Maximum OTP attempts reached."}), 429

    session.attempts += 1
    if not check_password_hash(session.code_hash, code):
        db.session.commit()
        return jsonify({"error": "Invalid OTP code."}), 400

    session.verified = True
    user = get_current_user()
    if not user:
        user = User.query.filter((User.email == identifier) | (User.phone == identifier)).first()
    if user:
        user.otp_verified = True
        record_audit(
            action="otp_verified",
            entity_type="user",
            entity_id=user.id,
            actor_id=user.id,
            actor_role=user.role,
            details={"channel": session.channel, "is_sandbox": session.is_sandbox},
        )
    db.session.commit()

    return jsonify({
        "verified": True,
        "user": user.to_self_dict() if user else None,
        "next_step": "kyc_verification",
    })


@auth_bp.route("/login", methods=["POST"])
def login():
    ip = request.remote_addr or "unknown"
    if not check_rate_limit(f"login:{ip}", 30, 60):
        return jsonify({"error": "Too many login attempts."}), 429

    data = request.get_json(silent=True) or {}
    identifier = (data.get("identifier") or data.get("email") or data.get("username") or "").strip().lower()
    password = data.get("password") or ""
    if not identifier or not password:
        return jsonify({"error": "Login ID/email/phone and password are required."}), 400

    user = User.query.filter(
        (User.username == identifier) | (User.email == identifier) | (User.phone == identifier)
    ).first()
    if not user or user.account_status == "deleted":
        return jsonify({
            "error": "New to NIGHT GO? Please register first.",
            "requires_registration": True,
        }), 401 if not user else 403
    if not user.check_password(password):
        return jsonify({"error": "Incorrect password. Please try again."}), 401
    if user.account_status == "suspended":
        return jsonify({"error": "Your account is currently suspended. Contact support or submit an appeal."}), 403

    user.last_login_ip = ip
    user.last_login_at = datetime.now(timezone.utc).replace(tzinfo=None)
    db.session.commit()

    token = issue_access_token(user)
    verif_status = user.verification.status if user.verification else "not_started"
    if user.role == "admin":
        next_step = "admin"
    elif user.role == "venue_partner":
        next_step = "partner"
    elif not user.otp_verified:
        next_step = "otp_verification"
    elif verif_status in {"manual_review", "pending"}:
        next_step = "verification_under_process"
    elif verif_status != "approved":
        next_step = "kyc_verification"
    else:
        next_step = "home"

    return jsonify({
        "token": token,
        "user": user.to_self_dict(),
        "next_step": next_step,
    })


@auth_bp.route("/forgot-password", methods=["POST"])
def forgot_password():
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    if not email:
        return jsonify({"error": "Registered email address is required."}), 400

    if not check_rate_limit(f"pwd_reset:{email}", 6, 300):
        return jsonify({"error": "Too many reset requests. Wait a few minutes."}), 429

    user = User.query.filter_by(email=email).first()
    if not user:
        return jsonify({"error": "No account found with this email address."}), 404
    if user.account_status in {"deleted", "suspended"}:
        return jsonify({"error": "This account cannot reset password. Contact support."}), 403

    resp = _dispatch_otp_session(email, "password_reset", purpose="password_reset")
    if not resp["sent"]:
        return jsonify({"error": resp["message"], **resp}), 502
    return jsonify(resp)


@auth_bp.route("/reset-password", methods=["POST"])
def reset_password():
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    code = (data.get("code") or "").strip()
    new_password = data.get("new_password") or ""

    if not email or not code or not new_password:
        return jsonify({"error": "Email, 6-digit OTP, and new password are required."}), 400
    pwd_err = validate_password_strength(new_password)
    if pwd_err:
        return jsonify({"error": pwd_err}), 400

    user = User.query.filter_by(email=email).first()
    if not user:
        return jsonify({"error": "Account not found."}), 404

    session = (
        OtpSession.query.filter_by(identifier=email, channel="password_reset", verified=False)
        .order_by(OtpSession.created_at.desc())
        .first()
    )
    if not session:
        return jsonify({"error": "No pending password reset OTP found for this email."}), 404
    if session.expires_at < datetime.now(timezone.utc).replace(tzinfo=None):
        return jsonify({"error": "Reset OTP expired. Request a new code."}), 400
    if session.attempts >= 5:
        return jsonify({"error": "Maximum OTP attempts reached. Request a new code."}), 429

    session.attempts += 1
    if not check_password_hash(session.code_hash, code):
        db.session.commit()
        return jsonify({"error": "Invalid OTP code."}), 400

    session.verified = True
    user.set_password(new_password)
    user.otp_verified = True
    record_audit(
        action="password_reset_completed",
        entity_type="user",
        entity_id=user.id,
        actor_id=user.id,
        actor_role=user.role,
        details={"email": email},
    )
    notify_user(
        user_id=user.id,
        title="Password Updated",
        body="Your NIGHT GO password was reset via verified email OTP.",
        kind="security",
        link_path="/profile",
    )
    db.session.commit()
    return jsonify({"reset": True, "message": "Password reset successfully. You can now sign in."})


@auth_bp.route("/me", methods=["GET"])
@require_auth
def me():
    user = get_current_user()
    return jsonify({
        "user": user.to_self_dict(),
        "verification": user.verification.to_status_dict() if user.verification else None,
        "latest_payment": user.payments[0].to_dict() if user.payments else None,
    })


@auth_bp.route("/payments", methods=["GET"])
@require_approved_account
def my_payments():
    user = get_current_user()
    return jsonify({"payments": [p.to_dict() for p in user.payments]})


@auth_bp.route("/users/<int:user_id>", methods=["GET"])
@require_approved_account
def get_member_public_profile(user_id):
    viewer = get_current_user()
    target = User.query.get_or_404(user_id)
    if target.account_status in {"deleted", "suspended"}:
        return jsonify({"error": "Profile unavailable."}), 404

    from models import UserBlock, Plan, GroupMembership
    blocked = UserBlock.query.filter(
        ((UserBlock.blocker_id == viewer.id) & (UserBlock.blocked_id == target.id))
        | ((UserBlock.blocker_id == target.id) & (UserBlock.blocked_id == viewer.id))
    ).first()
    if blocked:
        return jsonify({"error": "Profile is unavailable due to block settings."}), 403

    from services.matching_service import score_user_and_user
    match_info = score_user_and_user(viewer, target)

    hosted = [
        p.to_dict(current_user_id=viewer.id)
        for p in Plan.query.filter_by(host_id=target.id, status="active").order_by(Plan.created_at.desc()).limit(6).all()
        if p.visibility != "private"
    ]
    joined = []
    privacy = target.privacy_settings or {}
    if privacy.get("show_joined_groups", True):
        memberships = (
            GroupMembership.query.filter_by(user_id=target.id, status="accepted")
            .order_by(GroupMembership.joined_at.desc())
            .limit(6)
            .all()
        )
        for m in memberships:
            if m.plan and m.plan.status == "active" and m.plan.visibility != "private" and m.plan.host_id != target.id:
                joined.append(m.plan.to_dict(current_user_id=viewer.id))

    return jsonify({
        "member": target.to_public_dict(),
        "match": match_info,
        "hosted_groups": hosted,
        "joined_groups": joined,
    })


@auth_bp.route("/profile", methods=["PUT", "PATCH"])
@require_auth
def update_profile():
    user = get_current_user()
    data = request.get_json(silent=True) or {}

    if "full_name" in data and str(data["full_name"]).strip():
        user.full_name = str(data["full_name"]).strip()
    if "bio" in data:
        user.bio = (data["bio"] or "").strip()
    if "city_area" in data:
        user.city_area = (data["city_area"] or "").strip()
    if "gender" in data:
        user.gender = (data["gender"] or "").strip()
    if "date_of_birth" in data and data["date_of_birth"]:
        try:
            dob = date.fromisoformat(str(data["date_of_birth"]))
            min_age = int(current_app.config.get("MINIMUM_AGE_POLICY", 18))
            if _calculate_age(dob) < min_age:
                return jsonify({"error": f"Minimum age policy ({min_age}+) not met."}), 400
            user.date_of_birth = dob
        except ValueError:
            return jsonify({"error": "Invalid date_of_birth format (YYYY-MM-DD)."}), 400
    if "interests" in data and isinstance(data["interests"], list):
        user.interests = [str(x).strip() for x in data["interests"][:12] if str(x).strip()]
    if "preferences" in data and isinstance(data["preferences"], dict):
        user.preferences = {**(user.preferences or {}), **data["preferences"]}
    if "profile_photos" in data and isinstance(data["profile_photos"], list):
        cleaned_photos = []
        for raw_photo in data["profile_photos"][:6]:
            if not isinstance(raw_photo, str):
                continue
            val = raw_photo.strip()
            if not val:
                continue
            if not (val.startswith("data:image/") or val.startswith("https://") or val.startswith("http://")):
                return jsonify({"error": "Invalid profile photo format."}), 400
            if len(val) > 650_000:
                return jsonify({"error": "Each profile photo must be under 450 KB after compression."}), 400
            cleaned_photos.append(val)
        user.preferences = {**(user.preferences or {}), "profile_photos": cleaned_photos}
        if cleaned_photos and not user.avatar_url and not (data.get("avatar_url") or "").strip():
            user.avatar_url = cleaned_photos[0]
    if "nightlife_preferences" in data and isinstance(data["nightlife_preferences"], dict):
        user.nightlife_preferences = {**(user.nightlife_preferences or {}), **data["nightlife_preferences"]}
    if "notification_settings" in data and isinstance(data["notification_settings"], dict):
        user.notification_settings = {**(user.notification_settings or {}), **data["notification_settings"]}
    if "privacy_settings" in data and isinstance(data["privacy_settings"], dict):
        user.privacy_settings = {**(user.privacy_settings or {}), **data["privacy_settings"]}
    if "avatar_url" in data:
        user.avatar_url = (data["avatar_url"] or "").strip()

    db.session.commit()
    return jsonify({"user": user.to_self_dict()})


ALLOWED_DOC_EXTS = {".pdf", ".doc", ".docx", ".jpg", ".jpeg", ".png", ".webp"}
ALLOWED_FACE_EXTS = {".jpg", ".jpeg", ".png", ".webp"}
MAX_KYC_FILE_BYTES = 3_500_000  # 3.5 MB per file for safe serverless + DB storage

DOC_TYPE_MAP = {
    "AADHAAR": "AADHAAR_REF",
    "AADHAAR_REF": "AADHAAR_REF",
    "PAN": "PAN_REF",
    "PAN_REF": "PAN_REF",
    "DL": "DL_REF",
    "DRIVING_LICENCE": "DL_REF",
    "DRIVING_LICENSE": "DL_REF",
    "DL_REF": "DL_REF",
    "PASSPORT": "PASSPORT_REF",
    "PASSPORT_REF": "PASSPORT_REF",
}

DOC_LABELS = {
    "AADHAAR_REF": "Aadhaar Card",
    "PAN_REF": "PAN Card",
    "DL_REF": "Driving Licence",
    "PASSPORT_REF": "Passport",
}

MIME_BY_EXT = {
    ".pdf": "application/pdf",
    ".doc": "application/msword",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
}


def _has_valid_image_magic(raw_bytes: bytes) -> bool:
    """Checks real JPEG/PNG/WebP headers and rejects blank tiny placeholders."""
    if not raw_bytes or len(raw_bytes) < 1500:
        return False
    is_jpeg = raw_bytes.startswith(b"\xff\xd8\xff")
    is_png = raw_bytes.startswith(b"\x89PNG\r\n\x1a\n")
    is_webp = raw_bytes.startswith(b"RIFF") and raw_bytes[8:12] == b"WEBP"
    return is_jpeg or is_png or is_webp


def _extract_upload_payload(
    file_storage,
    data_url: str,
    provided_filename: str,
    fallback_stem: str,
    allowed_exts: set[str],
):
    """Normalizes multipart FileStorage or base64 data URI into (raw_bytes, filename, mime_type, data_uri)."""
    raw_bytes = b""
    filename = ""
    mime_type = ""

    if file_storage and getattr(file_storage, "filename", ""):
        raw_bytes = file_storage.read()
        filename = secure_filename(file_storage.filename) or f"{fallback_stem}.bin"
        mime_type = (file_storage.mimetype or "").strip()
    elif data_url:
        raw_val = data_url.strip()
        m = re.match(r"^data:([^;]+);base64,(.+)$", raw_val, re.DOTALL)
        if m:
            mime_type = m.group(1).strip()
            b64_str = m.group(2).strip()
        else:
            b64_str = raw_val
        try:
            raw_bytes = base64.b64decode(b64_str, validate=True)
        except Exception:
            raise ValueError("Invalid uploaded file encoding.")
        filename = secure_filename(provided_filename or "") or f"{fallback_stem}.jpg"
    else:
        return None

    if not raw_bytes:
        raise ValueError("Uploaded file is empty.")
    if len(raw_bytes) > MAX_KYC_FILE_BYTES:
        raise ValueError("Uploaded file exceeds the 3.5 MB size limit.")

    _, ext = os.path.splitext(filename.lower())
    if ext not in allowed_exts:
        allowed_list = ", ".join(sorted(allowed_exts))
        raise ValueError(f"Unsupported file type '{ext or 'unknown'}'. Allowed formats: {allowed_list}.")

    if not mime_type or mime_type == "application/octet-stream":
        mime_type = MIME_BY_EXT.get(ext, "application/octet-stream")

    encoded = base64.b64encode(raw_bytes).decode("ascii")
    return raw_bytes, filename, mime_type, f"data:{mime_type};base64,{encoded}"


@auth_bp.route("/kyc/submit", methods=["POST"])
@require_auth
def submit_kyc():
    user = get_current_user()
    is_multipart = bool(request.files or request.form)
    data = request.form.to_dict() if is_multipart else (request.get_json(silent=True) or {})

    raw_doc_type = (data.get("document_type") or "AADHAAR_REF").strip().upper()
    document_type = DOC_TYPE_MAP.get(raw_doc_type)
    if not document_type:
        return jsonify({"error": "Select Aadhaar, PAN, Driving Licence, or Passport."}), 400

    raw_last_four = re.sub(r"[^A-Za-z0-9]", "", (data.get("id_last_four") or "").strip())
    id_last_four = raw_last_four[-4:] if len(raw_last_four) >= 4 else "DOCX"

    dob = user.date_of_birth
    if data.get("date_of_birth"):
        try:
            dob = date.fromisoformat(str(data["date_of_birth"]).strip())
            user.date_of_birth = dob
        except ValueError:
            return jsonify({"error": "Invalid date of birth (use YYYY-MM-DD)."}), 400
    if not dob:
        return jsonify({"error": "Date of birth is required for 18+ age verification."}), 400

    age_years = _calculate_age(dob)
    min_age = int(current_app.config.get("MINIMUM_AGE_POLICY", 18))

    try:
        doc_payload = _extract_upload_payload(
            request.files.get("document_file"),
            data.get("document_data_url") or "",
            data.get("document_filename") or "",
            f"id_doc_{user.id}",
            ALLOWED_DOC_EXTS,
        )
        face_payload = _extract_upload_payload(
            request.files.get("face_photo_file"),
            data.get("face_photo_data_url") or "",
            data.get("face_photo_filename") or "",
            f"face_selfie_{user.id}.jpg",
            ALLOWED_FACE_EXTS,
        )
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400

    if not doc_payload:
        return jsonify({"error": "Please upload your Aadhaar, PAN, Driving Licence, or Passport document (DOCX, DOC, PDF, or image)."}), 400
    if not face_payload:
        return jsonify({"error": "Please complete live face verification by capturing or uploading a clear selfie photo."}), 400

    doc_bytes, doc_filename, doc_mime, doc_data_uri = doc_payload
    face_bytes, face_filename, face_mime, face_data_uri = face_payload
    if not _has_valid_image_magic(face_bytes):
        return jsonify({"error": "Face verification image is invalid or too small. Capture a clear live selfie."}), 400

    kyc_face_hash = compute_photo_sha256(face_bytes)
    raw_kyc_desc = data.get("face_descriptor")
    if isinstance(raw_kyc_desc, str):
        import json as _json
        try:
            raw_kyc_desc = _json.loads(raw_kyc_desc)
        except Exception:
            raw_kyc_desc = None
    kyc_face_descriptor = normalize_face_descriptor(raw_kyc_desc)

    dup_verif, dup_reason, dup_hrs, dup_mins = find_duplicate_face(
        kyc_face_hash, kyc_face_descriptor, exclude_user_id=user.id
    )
    if dup_reason == "cooldown":
        return jsonify({"error": format_cooldown_message(dup_hrs, dup_mins)}), 403
    if dup_reason == "duplicate_account":
        return jsonify({
            "error": "This face matches another NIGHT GO account. Same face cannot make multiple accounts."
        }), 409

    now = datetime.now(timezone.utc).replace(tzinfo=None)
    verif = user.verification or Verification(user_id=user.id)
    verif.provider_name = "nightgo_document_review"
    if not verif.provider_reference_id:
        verif.provider_reference_id = f"KYC-{uuid.uuid4().hex[:10].upper()}"
    verif.document_type = document_type
    verif.id_last_four_masked = f"XXXX-{id_last_four}"
    verif.submitted_dob = dob
    verif.document_filename = doc_filename
    verif.document_mime_type = doc_mime
    verif.document_data = doc_data_uri
    verif.face_photo_filename = face_filename
    verif.face_photo_mime_type = face_mime
    verif.face_photo_data = face_data_uri
    verif.face_photo_hash = kyc_face_hash
    if kyc_face_descriptor:
        verif.face_descriptor = kyc_face_descriptor
    verif.submitted_at = now
    verif.is_sandbox = False
    verif.liveness_passed = True

    if age_years < min_age:
        verif.age_verified_18_plus = False
        verif.identity_match_score = 0.0
        verif.status = "rejected"
        verif.rejection_reason = f"Applicant age ({age_years}) does not meet the {min_age}+ minimum age requirement."
    else:
        verif.age_verified_18_plus = True
        verif.identity_match_score = None
        verif.status = "manual_review"
        verif.rejection_reason = None

    team_email = (
        os.environ.get("KYC_TEAM_EMAIL")
        or os.environ.get("ADMIN_RECOVERY_EMAIL")
        or "nightgo.info@gmail.com"
    ).strip() or "nightgo.info@gmail.com"

    doc_label = DOC_LABELS.get(document_type, document_type)
    subject = f"NIGHT GO KYC Verification – {user.full_name} ({doc_label}, Age {age_years})"
    text_body = (
        "NIGHT GO Identity & Age Verification Submission\n\n"
        f"Member: {user.full_name} (User ID: {user.id}, Public ID: {user.public_id})\n"
        f"Email: {user.email}\n"
        f"Phone: {user.phone}\n"
        f"Date of Birth: {dob.isoformat()} (Age: {age_years})\n"
        f"18+ Eligibility Check: {'Passed (18+)' if age_years >= min_age else 'Failed (<18)'}\n"
        f"Selected Document: {doc_label} ({verif.id_last_four_masked})\n"
        f"Uploaded Document File: {doc_filename}\n"
        f"Live Face Selfie File: {face_filename}\n"
        f"Current Status: {verif.status}\n\n"
        "Both the uploaded ID document and live face selfie are attached and stored in the NIGHT GO database. "
        "Review and approve/reject from the Admin Panel (/admin -> Verifications)."
    )
    html_body = f"""
        <div style="font-family:Arial,sans-serif;background:#09090D;color:#FFFFFF;padding:28px;border-radius:16px;max-width:600px;margin:auto;border:1px solid #2A2538;">
          <h2 style="margin:0 0 8px;color:#C084FC;">NIGHT GO · KYC Document &amp; Face Verification</h2>
          <p style="color:#A6A3AF;font-size:13px;">A member submitted their identity document and live face verification photo.</p>
          <div style="margin:16px 0;padding:16px;background:#191620;border:1px solid #A855F7;border-radius:12px;font-size:13px;line-height:1.7;">
            <div><strong>Member:</strong> {user.full_name} (ID #{user.id})</div>
            <div><strong>Email / Phone:</strong> {user.email} · {user.phone}</div>
            <div><strong>Date of Birth / Age:</strong> {dob.isoformat()} ({age_years} yrs · {'18+ Eligible' if age_years >= min_age else 'Under 18'})</div>
            <div><strong>Selected ID Type:</strong> {doc_label} ({verif.id_last_four_masked})</div>
            <div><strong>Attached ID Document:</strong> {doc_filename}</div>
            <div><strong>Attached Face Selfie:</strong> {face_filename}</div>
            <div><strong>Status:</strong> {verif.status}</div>
          </div>
          <p style="color:#A6A3AF;font-size:12px;">Open the NIGHT GO Admin Panel (/admin) to approve or reject this verification.</p>
        </div>
    """

    email_sent, smtp_msg, smtp_configured = send_smtp_email(
        team_email,
        subject,
        text_body,
        html_body,
        attachments=[
            (doc_filename, doc_bytes, doc_mime),
            (face_filename, face_bytes, face_mime),
        ],
    )

    verif.team_email_sent = email_sent
    verif.team_email_recipient = team_email
    if email_sent:
        verif.team_email_sent_at = now

    db.session.add(verif)
    record_audit(
        action="kyc_submitted",
        entity_type="verification",
        entity_id=user.id,
        actor_id=user.id,
        actor_role=user.role,
        details={
            "status": verif.status,
            "document_type": document_type,
            "document_filename": doc_filename,
            "face_photo_filename": face_filename,
            "age_years": age_years,
            "team_email": team_email,
            "team_email_sent": email_sent,
        },
    )
    notify_user(
        user_id=user.id,
        title=f"Verification Status: {verif.status.replace('_', ' ').title()}",
        body=(
            verif.rejection_reason
            or f"Your {doc_label} document and live face photo were saved and queued for NIGHT GO verification team review ({team_email})."
        ),
        kind="verification",
        link_path="/verification-status",
    )
    db.session.commit()

    return jsonify({
        "verification": verif.to_status_dict(),
        "user": user.to_self_dict(),
        "team_email": team_email,
        "team_email_sent": email_sent,
        "smtp_configured": smtp_configured,
        "team_email_message": smtp_msg,
    })


@auth_bp.route("/kyc/status", methods=["GET"])
@require_auth
def get_kyc_status():
    user = get_current_user()
    if not user.verification:
        return jsonify({"verification": {"status": "not_started", "is_sandbox": True}})
    return jsonify({"verification": user.verification.to_status_dict()})


@auth_bp.route("/payment/order", methods=["POST"])
@require_approved_account
def create_registration_payment_order():
    user = get_current_user()
    if user.is_registration_paid:
        return jsonify({"error": "One-time registration fee is already paid."}), 400

    fee = float(current_app.config.get("REGISTRATION_FEE_INR", 99.00))
    provider = get_payment_provider()
    order = provider.create_order(user_id=user.id, amount_inr=fee, currency="INR")

    payment = RegistrationPayment(
        user_id=user.id,
        provider_name=order.provider_name,
        provider_order_id=order.provider_order_id,
        amount_inr=Decimal(str(order.amount_inr)),
        currency=order.currency,
        status="created",
        is_sandbox=order.is_sandbox,
    )
    db.session.add(payment)
    db.session.commit()

    return jsonify({
        "payment": payment.to_dict(),
        "razorpay_key_id": current_app.config.get("RAZORPAY_KEY_ID") or None,
        "notice": (
            "RAZORPAY TEST/LIVE GATEWAY ACTIVE."
            if not order.is_sandbox
            else "SANDBOX / TEST PAYMENT MODE: No real money is charged. Live payment gateway & GST invoice presentation require CA/Razorpay live credentials."
        ),
    }), 201


@auth_bp.route("/payment/verify", methods=["POST"])
@require_approved_account
def verify_registration_payment():
    user = get_current_user()
    data = request.get_json(silent=True) or {}
    order_id = (data.get("provider_order_id") or "").strip()
    simulate_outcome = data.get("simulate_outcome")
    razorpay_payment_id = data.get("razorpay_payment_id")
    razorpay_signature = data.get("razorpay_signature")

    payment = RegistrationPayment.query.filter_by(
        user_id=user.id, provider_order_id=order_id
    ).first()
    if not payment:
        return jsonify({"error": "Payment order not found."}), 404
    if payment.status == "paid":
        return jsonify({"payment": payment.to_dict(), "user": user.to_self_dict()})

    provider = get_payment_provider()
    try:
        result = provider.verify_payment(
            order_id=order_id,
            simulate_outcome=simulate_outcome,
            razorpay_payment_id=razorpay_payment_id,
            razorpay_signature=razorpay_signature,
        )
    except TypeError:
        result = provider.verify_payment(order_id=order_id, simulate_outcome=simulate_outcome)

    payment.provider_payment_id = result.provider_payment_id
    payment.status = result.status
    if result.success:
        payment.paid_at = datetime.now(timezone.utc).replace(tzinfo=None)
        notify_user(
            user_id=user.id,
            title="₹99 Registration Payment Confirmed",
            body="Your one-time registration payment succeeded (sandbox mode). Complete verification to unlock all member groups.",
            kind="payment",
            link_path="/home",
        )
    record_audit(
        action="registration_payment_verified",
        entity_type="registration_payment",
        entity_id=payment.id,
        actor_id=user.id,
        actor_role=user.role,
        details={"status": result.status, "amount_inr": float(payment.amount_inr), "is_sandbox": result.is_sandbox},
    )
    db.session.commit()

    return jsonify({
        "payment": payment.to_dict(),
        "user": user.to_self_dict(),
    })


@auth_bp.route("/payment/webhook", methods=["POST"])
def razorpay_payment_webhook():
    """Verifies Razorpay webhook X-Razorpay-Signature (HMAC-SHA256) and reconciles payment status."""
    import hashlib
    import hmac

    webhook_secret = current_app.config.get("RAZORPAY_WEBHOOK_SECRET", "")
    signature = request.headers.get("X-Razorpay-Signature", "")
    raw_body = request.get_data() or b""

    if not webhook_secret:
        return jsonify({"error": "RAZORPAY_WEBHOOK_SECRET is not configured."}), 503

    expected = hmac.new(webhook_secret.encode(), raw_body, hashlib.sha256).hexdigest()
    if not signature or not hmac.compare_digest(expected, signature):
        return jsonify({"error": "Invalid webhook signature."}), 400

    payload = request.get_json(silent=True) or {}
    event = payload.get("event", "")
    entity = (payload.get("payload") or {}).get("payment", {}).get("entity", {})
    order_id = entity.get("order_id")
    payment_id = entity.get("id")

    if order_id:
        row = RegistrationPayment.query.filter_by(provider_order_id=order_id).first()
        if row:
            if event in {"payment.captured", "order.paid"}:
                row.status = "paid"
                row.provider_payment_id = payment_id or row.provider_payment_id
                row.paid_at = datetime.now(timezone.utc).replace(tzinfo=None)
            elif event == "payment.failed":
                if row.status != "paid":
                    row.status = "failed"
                    row.provider_payment_id = payment_id or row.provider_payment_id
            db.session.commit()

    return jsonify({"received": True, "event": event})


@auth_bp.route("/account/delete-request", methods=["POST"])
@require_auth
def request_account_deletion():
    user = get_current_user()
    data = request.get_json(silent=True) or {}
    reason = (data.get("reason") or "Member requested account deletion").strip()
    terms_accepted = bool(data.get("terms_accepted"))
    groups_ack = bool(data.get("groups_deletion_acknowledged"))
    funds_ack = bool(data.get("non_refundable_acknowledged"))

    if not (terms_accepted and groups_ack and funds_ack):
        return jsonify({
            "error": (
                "You must accept all Account Deletion Terms & Conditions: all your groups will be "
                "deleted and all account funds & fees are strictly non-refundable."
            )
        }), 400

    from models import SupportTicket
    user.account_status = "deletion_requested"
    terms_summary = (
        f"Reason: {reason}\n"
        "Accepted Terms & Conditions:\n"
        "- All groups created by this user will be permanently deleted via Admin Panel.\n"
        "- Account funds, ₹99 fees, and wallet credits are strictly non-refundable."
    )
    ticket = SupportTicket(
        user_id=user.id,
        category="account_deletion",
        subject="Account Deletion Request (Terms Accepted · Delete Groups & No Refund)",
        description=terms_summary,
        status="open",
    )
    db.session.add(ticket)
    record_audit(
        action="account_deletion_requested",
        entity_type="user",
        entity_id=user.id,
        actor_id=user.id,
        actor_role=user.role,
        details={
            "reason": reason,
            "terms_accepted": True,
            "groups_deletion_acknowledged": True,
            "non_refundable_acknowledged": True,
        },
    )
    db.session.commit()
    return jsonify({
        "message": (
            "Account deletion request submitted to the Admin Panel. Upon admin processing, all your "
            "groups will be deleted and account funds will not be refunded."
        ),
        "user": user.to_self_dict(),
        "ticket": ticket.to_dict(),
    })
