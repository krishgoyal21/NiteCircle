import random
from datetime import datetime, date, timezone, timedelta
from decimal import Decimal
from flask import Blueprint, request, jsonify, current_app
from werkzeug.security import generate_password_hash, check_password_hash
from extensions import db
from models import User, OtpSession, Verification, RegistrationPayment
from providers import get_otp_provider, get_kyc_provider, get_payment_provider
from services.auth_service import (
    issue_access_token,
    require_auth,
    get_current_user,
    check_rate_limit,
)
from services.audit_service import record_audit, notify_user

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")


def _calculate_age(dob: date) -> int:
    today = date.today()
    return today.year - dob.year - ((today.month, today.day) < (dob.month, dob.day))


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
    full_name = (data.get("full_name") or "").strip()
    email = (data.get("email") or "").strip().lower()
    phone = (data.get("phone") or "").strip()
    password = data.get("password") or ""
    dob_str = (data.get("date_of_birth") or "").strip()
    terms_accepted = bool(data.get("terms_accepted"))
    privacy_accepted = bool(data.get("privacy_accepted"))

    if not full_name or not email or not phone or len(password) < 6:
        return jsonify({"error": "Full name, email, phone, and password (min 6 chars) are required."}), 400
    if not terms_accepted or not privacy_accepted:
        return jsonify({"error": "Terms & Conditions and Privacy Policy consent are required."}), 400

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

    if User.query.filter((User.email == email) | (User.phone == phone)).first():
        return jsonify({"error": "An account with this email or mobile number already exists."}), 409

    user = User(
        full_name=full_name,
        email=email,
        phone=phone,
        date_of_birth=dob,
        city_area=(data.get("city_area") or "Hauz Khas, New Delhi").strip(),
        gender=(data.get("gender") or "").strip(),
        bio=(data.get("bio") or "").strip(),
        avatar_url=(data.get("avatar_url") or "").strip(),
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

    verif = Verification(user_id=user.id, status="not_started", is_sandbox=True)
    db.session.add(verif)

    record_audit(
        action="user_registered",
        entity_type="user",
        entity_id=user.id,
        actor_id=user.id,
        actor_role="member",
        details={"email": email, "city_area": user.city_area},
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
    if not user or not user.check_password(password):
        return jsonify({"error": "Invalid credentials."}), 401
    if user.account_status == "suspended":
        return jsonify({"error": "Your account is currently suspended. Contact support or submit an appeal."}), 403
    if user.account_status == "deleted":
        return jsonify({"error": "This account has been deleted."}), 403

    user.last_login_ip = ip
    user.last_login_at = datetime.now(timezone.utc).replace(tzinfo=None)
    db.session.commit()

    token = issue_access_token(user)
    return jsonify({
        "token": token,
        "user": user.to_self_dict(),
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

    if not email or not code or len(new_password) < 6:
        return jsonify({"error": "Email, 6-digit OTP, and new password (min 6 characters) are required."}), 400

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
@require_auth
def my_payments():
    user = get_current_user()
    return jsonify({"payments": [p.to_dict() for p in user.payments]})


@auth_bp.route("/users/<int:user_id>", methods=["GET"])
@require_auth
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
    if "city_area" in data and str(data["city_area"]).strip():
        user.city_area = str(data["city_area"]).strip()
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
        user.preferences = data["preferences"]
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


@auth_bp.route("/kyc/submit", methods=["POST"])
@require_auth
def submit_kyc():
    user = get_current_user()
    data = request.get_json(silent=True) or {}
    document_type = (data.get("document_type") or "AADHAAR_REF").strip().upper()
    id_last_four = (data.get("id_last_four") or "").strip()[-4:]
    liveness_confirmed = bool(data.get("liveness_confirmed", True))
    simulate_outcome = data.get("simulate_outcome")

    if document_type not in {"AADHAAR_REF", "PAN_REF", "DL_REF", "PASSPORT_REF"}:
        return jsonify({"error": "Unsupported document reference type."}), 400
    if len(id_last_four) < 4:
        return jsonify({"error": "Provide only the last 4 masked characters for reference; raw documents are never stored."}), 400

    age_years = 22
    if user.date_of_birth:
        age_years = _calculate_age(user.date_of_birth)
    elif data.get("date_of_birth"):
        try:
            dob = date.fromisoformat(data["date_of_birth"])
            user.date_of_birth = dob
            age_years = _calculate_age(dob)
        except ValueError:
            return jsonify({"error": "Invalid date_of_birth."}), 400

    kyc_provider = get_kyc_provider()
    result = kyc_provider.submit_verification(
        user_id=user.id,
        document_type=document_type,
        id_last_four=id_last_four,
        liveness_confirmed=liveness_confirmed,
        age_years=age_years,
        simulate_outcome=simulate_outcome,
    )

    verif = user.verification or Verification(user_id=user.id)
    verif.provider_name = result.provider_name
    verif.provider_reference_id = result.provider_reference_id
    verif.document_type = document_type
    verif.id_last_four_masked = f"XXXX-{id_last_four}"
    verif.age_verified_18_plus = result.age_verified_18_plus
    verif.liveness_passed = result.liveness_passed
    verif.identity_match_score = result.identity_match_score
    verif.status = result.status
    verif.rejection_reason = result.reason
    verif.is_sandbox = result.is_sandbox
    now = datetime.now(timezone.utc).replace(tzinfo=None)
    verif.submitted_at = now
    if result.status == "approved":
        verif.verified_at = now

    db.session.add(verif)
    record_audit(
        action="kyc_submitted",
        entity_type="verification",
        entity_id=user.id,
        actor_id=user.id,
        actor_role=user.role,
        details={"status": result.status, "provider": result.provider_name, "is_sandbox": result.is_sandbox},
    )
    notify_user(
        user_id=user.id,
        title=f"Verification Status: {result.status.replace('_', ' ').title()}",
        body=result.reason or "Your identity verification reference was processed in sandbox KYC mode.",
        kind="verification",
        link_path="/verification-status",
    )
    db.session.commit()

    return jsonify({
        "verification": verif.to_status_dict(),
        "user": user.to_self_dict(),
    })


@auth_bp.route("/kyc/status", methods=["GET"])
@require_auth
def get_kyc_status():
    user = get_current_user()
    if not user.verification:
        return jsonify({"verification": {"status": "not_started", "is_sandbox": True}})
    return jsonify({"verification": user.verification.to_status_dict()})


@auth_bp.route("/payment/order", methods=["POST"])
@require_auth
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
@require_auth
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

    from models import SupportTicket
    user.account_status = "deletion_requested"
    ticket = SupportTicket(
        user_id=user.id,
        category="account_deletion",
        subject="Account Deletion Request",
        description=reason,
        status="open",
    )
    db.session.add(ticket)
    record_audit(
        action="account_deletion_requested",
        entity_type="user",
        entity_id=user.id,
        actor_id=user.id,
        actor_role=user.role,
        details={"reason": reason},
    )
    db.session.commit()
    return jsonify({
        "message": "Account deletion request submitted for compliance review.",
        "user": user.to_self_dict(),
        "ticket": ticket.to_dict(),
    })
