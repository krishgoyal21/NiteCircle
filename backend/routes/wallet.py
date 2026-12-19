from decimal import Decimal
import uuid
from flask import Blueprint, request, jsonify, current_app
from extensions import db
from models import RewardLedger, Notification
from services.auth_service import require_auth, require_approved_account, get_current_user
from services.reward_service import get_wallet_summary
from services.audit_service import record_audit, notify_user

wallet_bp = Blueprint("wallet", __name__, url_prefix="/api/wallet")


@wallet_bp.route("", methods=["GET"])
@require_approved_account
def my_wallet():
    user = get_current_user()
    summary = get_wallet_summary(user.id)
    return jsonify({"wallet": summary})


@wallet_bp.route("/redeem", methods=["POST"])
@require_approved_account
def redeem_wallet_credit():
    """
    Promotional wallet credit redemption only.
    Cash withdrawals / bank transfers are intentionally disabled per specification.
    """
    user = get_current_user()
    data = request.get_json(silent=True) or {}
    mode = (data.get("mode") or "").strip()
    amount = data.get("amount_inr")
    reference = (data.get("reference") or "").strip()

    allowed_modes = current_app.config.get("WALLET_REDEMPTION_MODES", ["app_services", "partner_bills"])
    if mode not in allowed_modes:
        return jsonify({
            "error": f"Redemption mode '{mode}' is not enabled. Allowed configured modes: {', '.join(allowed_modes)}. Bank/cash withdrawal is not permitted."
        }), 400

    try:
        req_amt = Decimal(str(amount)).quantize(Decimal("0.01"))
    except Exception:
        return jsonify({"error": "Invalid amount_inr."}), 400

    if req_amt <= Decimal("0.00"):
        return jsonify({"error": "Redemption amount must be positive."}), 400

    summary = get_wallet_summary(user.id)
    available = Decimal(str(summary["available_credit_inr"]))
    if req_amt > available:
        return jsonify({"error": f"Insufficient promotional credit. Available: ₹{float(available):.2f}"}), 400

    redemption_ref = reference or f"RDM-{uuid.uuid4().hex[:10].upper()}"
    idem_key = f"redeem:{user.id}:{redemption_ref}"

    ledger = RewardLedger(
        user_id=user.id,
        group_id=None,
        amount_inr=req_amt,
        transaction_type="redemption",
        status="redeemed",
        idempotency_key=idem_key,
        redemption_reference=f"{mode}:{redemption_ref}",
        eligibility_snapshot={"mode": mode, "note": "Promotional credit redemption (non-cash)"},
    )
    db.session.add(ledger)
    record_audit(
        action="wallet_credit_redeemed",
        entity_type="reward_ledger",
        entity_id=redemption_ref,
        actor_id=user.id,
        actor_role=user.role,
        details={"mode": mode, "amount_inr": float(req_amt)},
    )
    notify_user(
        user_id=user.id,
        title=f"₹{float(req_amt):.2f} Promotional Credit Applied",
        body=f"Applied via {mode.replace('_', ' ')} (Ref: {redemption_ref}).",
        kind="reward",
        link_path="/wallet",
    )
    db.session.commit()

    return jsonify({
        "redemption": ledger.to_dict(),
        "wallet": get_wallet_summary(user.id),
    }), 201


@wallet_bp.route("/notifications", methods=["GET"])
@require_auth
def get_notifications():
    user = get_current_user()
    items = (
        Notification.query.filter_by(user_id=user.id)
        .order_by(Notification.created_at.desc())
        .limit(50)
        .all()
    )
    unread_count = Notification.query.filter_by(user_id=user.id, is_read=False).count()
    return jsonify({
        "notifications": [n.to_dict() for n in items],
        "unread_count": unread_count,
    })


@wallet_bp.route("/notifications/read-all", methods=["POST"])
@require_auth
def mark_notifications_read():
    user = get_current_user()
    Notification.query.filter_by(user_id=user.id, is_read=False).update({"is_read": True})
    db.session.commit()
    return jsonify({"marked": True})
