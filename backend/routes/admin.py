from datetime import datetime, timezone
from decimal import Decimal
import base64
import csv
import io
import os
import uuid
from urllib.parse import quote
from flask import Blueprint, request, jsonify, Response, current_app
from extensions import db
from models import (
    User,
    Verification,
    RegistrationPayment,
    Plan,
    GroupMembership,
    Chat,
    Message,
    GroupPoll,
    PollOption,
    PollVote,
    GroupAttendance,
    RewardLedger,
    MilestoneSnapshot,
    UserRewardClaim,
    Venue,
    VenuePartnershipAgreement,
    VenueVisitBill,
    VenueReservation,
    ReportModeration,
    SupportTicket,
    AuditLog,
    PlatformSetting,
)
from providers import send_smtp_email
from services.auth_service import require_roles, get_current_user, issue_access_token, check_rate_limit
from services.audit_service import record_audit, notify_user
from services.reward_service import retry_failed_reward_credit, evaluate_group_milestone, get_wallet_summary

admin_bp = Blueprint("admin", __name__, url_prefix="/api/admin")
COMPANY_ADMIN_SUPPORT_EMAIL = os.environ.get("ADMIN_RECOVERY_EMAIL", "nightgo.info@gmail.com").strip() or "nightgo.info@gmail.com"


@admin_bp.route("/login", methods=["POST"])
def admin_login():
    """Dedicated authentication endpoint exclusively for Super Admin accounts."""
    ip = request.remote_addr or "unknown"
    if not check_rate_limit(f"admin_login:{ip}", 20, 60):
        return jsonify({"error": "Too many admin login attempts. Wait a minute."}), 429

    data = request.get_json(silent=True) or {}
    admin_id = (data.get("admin_id") or data.get("username") or data.get("identifier") or "").strip().lower()
    password = data.get("password") or ""
    if not admin_id or not password:
        return jsonify({"error": "Admin ID and password are required."}), 400

    user = User.query.filter((User.username == admin_id) | (User.email == admin_id)).first()
    if not user or not user.check_password(password):
        return jsonify({"error": "Invalid admin credentials."}), 401
    if user.role != "admin":
        return jsonify({"error": "Access denied: this login portal is reserved for Platform Admins."}), 403
    if user.account_status in {"suspended", "deleted"}:
        return jsonify({"error": "Admin account is inactive."}), 403

    user.last_login_ip = ip
    user.last_login_at = datetime.now(timezone.utc).replace(tzinfo=None)
    record_audit(
        action="admin_login_succeeded",
        entity_type="user",
        entity_id=user.id,
        actor_id=user.id,
        actor_role="admin",
        details={"admin_id": admin_id},
    )
    db.session.commit()
    return jsonify({"token": issue_access_token(user), "user": user.to_self_dict()})


@admin_bp.route("/forgot-password", methods=["POST"])
def admin_forgot_password():
    """Sends an admin credential assistance alert to the company email and returns a pre-filled Gmail compose URL."""
    ip = request.remote_addr or "unknown"
    if not check_rate_limit(f"admin_forgot:{ip}", 10, 60):
        return jsonify({"error": "Too many requests. Please wait a minute before trying again."}), 429

    data = request.get_json(silent=True) or {}
    entered_id = (data.get("admin_id") or "").strip()
    requester_email = (data.get("requester_email") or "").strip()
    note = (data.get("note") or "").strip()
    now_iso = datetime.now(timezone.utc).isoformat()

    subject = "NIGHT GO Admin Panel – Request for Admin ID & Password"
    draft_body = (
        "Hello NIGHT GO Team,\n\n"
        "Kindly provide me ID and password for admin login.\n\n"
        f"Entered Admin ID (if any): {entered_id or 'Not provided'}\n"
        f"Reply-To / Staff Email: {requester_email or 'Not provided'}\n"
        f"Additional Note: {note or 'Admin panel login assistance requested'}\n"
    )
    gmail_compose_url = (
        f"https://mail.google.com/mail/?view=cm&fs=1"
        f"&to={quote(COMPANY_ADMIN_SUPPORT_EMAIL)}"
        f"&su={quote(subject)}"
        f"&body={quote(draft_body)}"
    )
    mailto_url = (
        f"mailto:{COMPANY_ADMIN_SUPPORT_EMAIL}"
        f"?subject={quote(subject)}&body={quote(draft_body)}"
    )

    alert_text = (
        f"Admin Forgot Password Alert ({now_iso})\n\n"
        "A request was submitted on the NIGHT GO Admin Panel for Admin ID & Password.\n"
        f"Entered Admin ID: {entered_id or 'Not provided'}\n"
        f"Requester Email: {requester_email or 'Not provided'}\n"
        f"IP Address: {ip}\n"
        f"Note: {note or 'None'}\n"
    )
    alert_html = f"""
        <div style="font-family:Arial,sans-serif;background:#09090D;color:#FFFFFF;padding:28px;border-radius:16px;max-width:560px;margin:auto;border:1px solid #2A2538;">
          <h2 style="margin:0 0 8px;color:#C084FC;">NIGHT GO · Admin Recovery Alert</h2>
          <p style="color:#A6A3AF;font-size:13px;">Someone clicked Forgot Password on the Admin Panel requesting Admin ID and password.</p>
          <div style="margin:16px 0;padding:16px;background:#191620;border:1px solid #A855F7;border-radius:12px;font-size:13px;line-height:1.6;">
            <div><strong>Entered Admin ID:</strong> {entered_id or 'Not provided'}</div>
            <div><strong>Requester Email:</strong> {requester_email or 'Not provided'}</div>
            <div><strong>Timestamp (UTC):</strong> {now_iso}</div>
            <div><strong>IP Address:</strong> {ip}</div>
            <div><strong>Note:</strong> {note or 'None'}</div>
          </div>
          <p style="color:#A6A3AF;font-size:12px;">Verify the requester internally before sharing administrator credentials.</p>
        </div>
    """

    email_sent, smtp_msg, smtp_configured = send_smtp_email(
        COMPANY_ADMIN_SUPPORT_EMAIL,
        "NIGHT GO Alert – Admin Login ID & Password Request",
        alert_text,
        alert_html,
    )

    record_audit(
        action="admin_forgot_password_requested",
        entity_type="admin_auth",
        entity_id=entered_id or "anonymous",
        actor_role="system",
        details={
            "company_email": COMPANY_ADMIN_SUPPORT_EMAIL,
            "requester_email": requester_email,
            "email_sent": email_sent,
            "smtp_configured": smtp_configured,
            "ip": ip,
        },
    )
    db.session.commit()

    return jsonify({
        "company_email": COMPANY_ADMIN_SUPPORT_EMAIL,
        "email_sent": email_sent,
        "smtp_configured": smtp_configured,
        "smtp_message": smtp_msg,
        "gmail_compose_url": gmail_compose_url,
        "mailto_url": mailto_url,
        "message": (
            f"Company notification sent to {COMPANY_ADMIN_SUPPORT_EMAIL}, and your Gmail draft is ready."
            if email_sent
            else f"Gmail draft addressed to {COMPANY_ADMIN_SUPPORT_EMAIL} is ready. (Server SMTP notification skipped: {smtp_msg})"
        ),
    })


@admin_bp.route("/overview", methods=["GET"])
@require_roles("admin")
def admin_overview():
    total_regs = User.query.filter(User.role != "admin").count()
    paid_regs = (
        db.session.query(RegistrationPayment.user_id)
        .filter(RegistrationPayment.status == "paid")
        .distinct()
        .count()
    )
    pending_kyc = Verification.query.filter(Verification.status.in_(["pending", "manual_review"])).count()
    approved_kyc = Verification.query.filter_by(status="approved").count()
    rejected_kyc = Verification.query.filter_by(status="rejected").count()

    active_plans = Plan.query.filter_by(status="active").all()
    approaching_ten = 0
    for p in active_plans:
        cnt = len(p.accepted_memberships())
        if 7 <= cnt < 10:
            approaching_ten += 1
    completed_milestones = Plan.query.filter_by(milestone_achieved=True).count()

    credited_rewards = (
        db.session.query(db.func.coalesce(db.func.sum(RewardLedger.amount_inr), 0))
        .filter(RewardLedger.status == "credited")
        .scalar()
    )
    redeemed_rewards = (
        db.session.query(db.func.coalesce(db.func.sum(RewardLedger.amount_inr), 0))
        .filter(RewardLedger.status == "redeemed")
        .scalar()
    )
    failed_rewards_count = RewardLedger.query.filter_by(status="failed").count()

    partner_venues = Venue.query.filter_by(partner_status="verified_partner").count()
    attributed_visits = VenueVisitBill.query.filter(VenueVisitBill.status.in_(["checked_in", "completed"])).count()
    total_commission = (
        db.session.query(db.func.coalesce(db.func.sum(VenueVisitBill.commission_amount_inr), 0))
        .filter(VenueVisitBill.status == "completed")
        .scalar()
    )
    reg_revenue = (
        db.session.query(db.func.coalesce(db.func.sum(RegistrationPayment.amount_inr), 0))
        .filter(RegistrationPayment.status == "paid")
        .scalar()
    )

    return jsonify({
        "overview": {
            "total_registrations": total_regs,
            "paid_registrations": paid_regs,
            "pending_verifications": pending_kyc,
            "approved_accounts": approved_kyc,
            "rejected_verifications": rejected_kyc,
            "active_groups": len(active_plans),
            "groups_approaching_ten": approaching_ten,
            "completed_milestones": completed_milestones,
            "total_rewards_credited_inr": float(credited_rewards or 0),
            "reward_liabilities_inr": max(0.0, float(credited_rewards or 0) - float(redeemed_rewards or 0)),
            "failed_reward_credits": failed_rewards_count,
            "venue_partners": partner_venues,
            "attributed_visits": attributed_visits,
            "registration_revenue_inr": float(reg_revenue or 0),
            "venue_commission_inr": float(total_commission or 0),
            "open_reports": ReportModeration.query.filter(ReportModeration.status.in_(["open", "under_review", "appealed"])).count(),
            "open_tickets": SupportTicket.query.filter(SupportTicket.status.in_(["open", "in_progress"])).count(),
        }
    })


@admin_bp.route("/users", methods=["GET"])
@require_roles("admin")
def admin_list_users():
    q = (request.args.get("q") or "").strip().lower()
    status = (request.args.get("status") or "").strip()
    flagged_only = request.args.get("flagged") == "true"

    query = User.query
    if status:
        query = query.filter_by(account_status=status)
    if flagged_only:
        query = query.filter_by(is_flagged=True)

    users = query.order_by(User.created_at.desc()).all()
    if q:
        users = [
            u for u in users
            if q in u.full_name.lower() or q in u.email.lower() or q in u.phone.lower()
        ]
    return jsonify({"users": [u.to_admin_dict() for u in users]})


def _delete_plan_cascade(plan: Plan):
    """Permanently deletes a group/plan and cleans up child chats, polls, memberships, and attendance."""
    RewardLedger.query.filter_by(group_id=plan.id).update({"group_id": None})
    VenueVisitBill.query.filter_by(plan_id=plan.id).update({"plan_id": None})
    VenueReservation.query.filter_by(plan_id=plan.id).update({"plan_id": None})

    poll_ids = [p.id for p in GroupPoll.query.filter_by(plan_id=plan.id).all()]
    if poll_ids:
        PollVote.query.filter(PollVote.poll_id.in_(poll_ids)).delete(synchronize_session=False)
        PollOption.query.filter(PollOption.poll_id.in_(poll_ids)).delete(synchronize_session=False)
        GroupPoll.query.filter(GroupPoll.id.in_(poll_ids)).delete(synchronize_session=False)

    GroupAttendance.query.filter_by(plan_id=plan.id).delete(synchronize_session=False)
    UserRewardClaim.query.filter_by(plan_id=plan.id).delete(synchronize_session=False)
    MilestoneSnapshot.query.filter_by(plan_id=plan.id).delete(synchronize_session=False)

    chats = Chat.query.filter_by(plan_id=plan.id).all()
    for ch in chats:
        Message.query.filter_by(chat_id=ch.id).delete(synchronize_session=False)
        db.session.delete(ch)

    GroupMembership.query.filter_by(plan_id=plan.id).delete(synchronize_session=False)
    db.session.delete(plan)


def _execute_account_deletion(target: User, admin: User, reason: str = "") -> dict:
    """Deletes all user-hosted groups, removes memberships, and forfeits all non-refundable funds."""
    hosted_plans = Plan.query.filter_by(host_id=target.id).all()
    deleted_groups_count = len(hosted_plans)
    for p in hosted_plans:
        _delete_plan_cascade(p)

    GroupMembership.query.filter_by(user_id=target.id).delete(synchronize_session=False)
    GroupAttendance.query.filter_by(user_id=target.id).delete(synchronize_session=False)

    # Forfeit non-refundable wallet credits without issuing refunds
    wallet = get_wallet_summary(target.id)
    forfeit_amt = Decimal(str(wallet.get("available_credit_inr", 0.0)))
    for row in RewardLedger.query.filter_by(user_id=target.id).all():
        if row.status in {"pending", "failed"}:
            row.status = "expired"
            row.failure_reason = "Forfeited on account deletion (non-refundable)"

    if forfeit_amt > Decimal("0.00"):
        db.session.add(RewardLedger(
            ledger_uid=f"FORFEIT-{target.id}-{uuid.uuid4().hex[:8].upper()}",
            user_id=target.id,
            group_id=None,
            amount_inr=forfeit_amt,
            transaction_type="account_deletion_forfeiture",
            status="expired",
            idempotency_key=f"DEL-FORFEIT-{target.id}-{uuid.uuid4().hex[:10]}",
            failure_reason="Forfeited on account deletion (non-refundable policy)",
        ))

    target.account_status = "deleted"
    target.deleted_at = datetime.now(timezone.utc).replace(tzinfo=None)
    open_tickets = SupportTicket.query.filter_by(user_id=target.id, category="account_deletion").all()
    for t in open_tickets:
        if t.status in {"open", "in_progress"}:
            t.status = "resolved"
            t.assigned_admin_id = admin.id
            t.admin_response = (
                f"Account deleted via Admin Panel. {deleted_groups_count} hosted group(s) permanently "
                f"deleted and ₹{float(forfeit_amt):.2f} non-refundable wallet balance forfeited."
            )

    record_audit(
        action="account_deleted_groups_removed_funds_forfeited",
        entity_type="user",
        entity_id=target.id,
        actor_id=admin.id,
        actor_role="admin",
        details={
            "reason": reason,
            "deleted_groups_count": deleted_groups_count,
            "forfeited_wallet_inr": float(forfeit_amt),
            "refund_issued": False,
        },
    )
    return {
        "deleted_groups_count": deleted_groups_count,
        "forfeited_wallet_inr": float(forfeit_amt),
    }


@admin_bp.route("/users/<int:user_id>/action", methods=["POST"])
@require_roles("admin")
def admin_user_action(user_id):
    admin = get_current_user()
    target = User.query.get_or_404(user_id)
    data = request.get_json(silent=True) or {}
    action = (data.get("action") or "").strip()
    reason = (data.get("reason") or "").strip()

    deletion_summary = None
    if action == "suspend":
        target.account_status = "suspended"
    elif action == "activate":
        target.account_status = "active"
        target.is_flagged = False
    elif action == "flag":
        target.is_flagged = True
        target.risk_score = min(100, target.risk_score + 25)
    elif action == "delete":
        if target.role == "admin":
            return jsonify({"error": "Cannot delete a Super Admin account."}), 400
        deletion_summary = _execute_account_deletion(target, admin, reason)
    else:
        return jsonify({"error": "Invalid user action."}), 400

    record_audit(
        action=f"admin_user_{action}",
        entity_type="user",
        entity_id=target.id,
        actor_id=admin.id,
        actor_role="admin",
        details={"reason": reason, **(deletion_summary or {})},
    )
    db.session.commit()
    return jsonify({"user": target.to_admin_dict(), "deletion_summary": deletion_summary})


@admin_bp.route("/verifications", methods=["GET"])
@require_roles("admin")
def admin_list_verifications():
    status = (request.args.get("status") or "").strip()
    query = Verification.query
    if status:
        query = query.filter_by(status=status)
    rows = query.order_by(Verification.updated_at.desc()).all()
    items = []
    for v in rows:
        d = v.to_admin_dict()
        d["user_name"] = v.user.full_name if v.user else None
        d["user_email"] = v.user.email if v.user else None
        items.append(d)
    return jsonify({"verifications": items})


@admin_bp.route("/verifications/<int:user_id>/document", methods=["GET"])
@require_roles("admin")
def admin_download_verification_document(user_id):
    """Allows Platform Admins only to download/view a member's uploaded verification document."""
    verif = Verification.query.filter_by(user_id=user_id).first_or_404()
    if not verif.document_data:
        return jsonify({"error": "No uploaded document found for this verification."}), 404

    raw_b64 = verif.document_data.split(",", 1)[1] if "," in verif.document_data else verif.document_data
    try:
        file_bytes = base64.b64decode(raw_b64)
    except Exception:
        return jsonify({"error": "Stored document could not be decoded."}), 500

    filename = verif.document_filename or f"kyc_user_{user_id}.bin"
    mime = verif.document_mime_type or "application/octet-stream"
    disposition = "inline" if request.args.get("inline") == "1" else "attachment"
    return Response(
        file_bytes,
        mimetype=mime,
        headers={"Content-Disposition": f'{disposition}; filename="{filename}"'},
    )


@admin_bp.route("/verifications/<int:user_id>/decide", methods=["POST"])
@require_roles("admin")
def admin_decide_verification(user_id):
    admin = get_current_user()
    verif = Verification.query.filter_by(user_id=user_id).first_or_404()
    data = request.get_json(silent=True) or {}
    status = (data.get("status") or "").strip()
    notes = (data.get("notes") or "").strip()

    if status not in {"approved", "rejected", "manual_review"}:
        return jsonify({"error": "Status must be approved, rejected, or manual_review."}), 400

    verif.status = status
    verif.review_notes = notes
    verif.reviewed_by = admin.id
    if status == "approved":
        verif.verified_at = datetime.now(timezone.utc).replace(tzinfo=None)
        verif.rejection_reason = None
    elif status == "rejected":
        verif.rejection_reason = notes or "Rejected by compliance review."

    record_audit(
        action=f"verification_{status}",
        entity_type="verification",
        entity_id=verif.id,
        actor_id=admin.id,
        actor_role="admin",
        details={"user_id": user_id, "notes": notes},
    )
    notify_user(
        user_id=user_id,
        title=f"Verification Update: {status.replace('_', ' ').title()}",
        body=notes or f"Your verification status was updated to {status}.",
        kind="verification",
        link_path="/verification-status",
    )
    db.session.commit()
    return jsonify({"verification": verif.to_admin_dict()})


@admin_bp.route("/payments", methods=["GET"])
@require_roles("admin")
def admin_list_payments():
    payments = RegistrationPayment.query.order_by(RegistrationPayment.created_at.desc()).all()
    out = []
    for p in payments:
        d = p.to_dict()
        d["user_name"] = p.user.full_name if p.user else None
        d["user_email"] = p.user.email if p.user else None
        out.append(d)
    return jsonify({"payments": out})


@admin_bp.route("/plans", methods=["GET"])
@require_roles("admin")
def admin_list_plans():
    plans = Plan.query.order_by(Plan.created_at.desc()).all()
    return jsonify({"plans": [p.to_dict() for p in plans]})


@admin_bp.route("/plans/<int:plan_id>", methods=["DELETE"])
@require_roles("admin")
def admin_delete_plan(plan_id):
    admin = get_current_user()
    plan = Plan.query.get_or_404(plan_id)
    title = plan.title
    _delete_plan_cascade(plan)
    record_audit(
        action="admin_plan_deleted",
        entity_type="plan",
        entity_id=plan_id,
        actor_id=admin.id,
        actor_role="admin",
        details={"title": title},
    )
    db.session.commit()
    return jsonify({"deleted": True, "plan_id": plan_id})


@admin_bp.route("/messages", methods=["GET"])
@require_roles("admin")
def admin_list_messages():
    msgs = Message.query.order_by(Message.created_at.desc()).limit(100).all()
    return jsonify({
        "messages": [
            {
                **m.to_dict(),
                "plan_id": m.chat.plan_id if m.chat else None,
                "plan_title": m.chat.plan.title if (m.chat and m.chat.plan) else None,
            }
            for m in msgs
        ]
    })


@admin_bp.route("/messages/<int:message_id>", methods=["DELETE"])
@require_roles("admin")
def admin_delete_message(message_id):
    admin = get_current_user()
    msg = Message.query.get_or_404(message_id)
    msg.content = "[Message removed by platform moderation]"
    msg.message_type = "system"
    record_audit(
        action="chat_message_moderated",
        entity_type="message",
        entity_id=msg.id,
        actor_id=admin.id,
        actor_role="admin",
    )
    db.session.commit()
    return jsonify({"message": msg.to_dict()})


@admin_bp.route("/rewards", methods=["GET"])
@require_roles("admin")
def admin_reward_ledger():
    status = (request.args.get("status") or "").strip()
    query = RewardLedger.query
    if status:
        query = query.filter_by(status=status)
    entries = query.order_by(RewardLedger.created_at.desc()).all()
    snapshots = MilestoneSnapshot.query.order_by(MilestoneSnapshot.created_at.desc()).all()
    return jsonify({
        "ledger": [e.to_dict() for e in entries],
        "snapshots": [
            {
                "id": s.id,
                "plan_id": s.plan_id,
                "eligible_user_ids": s.eligible_user_ids,
                "required_count": s.required_count,
                "reconciled_count": s.reconciled_count,
                "status": s.status,
                "audit_reference": s.audit_reference,
                "created_at": s.created_at.isoformat(),
                "completed_at": s.completed_at.isoformat() if s.completed_at else None,
            }
            for s in snapshots
        ],
    })


@admin_bp.route("/rewards/<int:ledger_id>/retry", methods=["POST"])
@require_roles("admin")
def admin_retry_reward(ledger_id):
    admin = get_current_user()
    result = retry_failed_reward_credit(ledger_id, actor_id=admin.id)
    if "error" in result:
        return jsonify(result), 400
    return jsonify(result)


@admin_bp.route("/rewards/reconcile/<int:plan_id>", methods=["POST"])
@require_roles("admin")
def admin_reconcile_milestone(plan_id):
    res = evaluate_group_milestone(plan_id)
    return jsonify(res)


@admin_bp.route("/venues", methods=["GET", "POST"])
@require_roles("admin")
def admin_list_venues():
    if request.method == "POST":
        import re
        admin = get_current_user()
        data = request.get_json(silent=True) or {}
        name = (data.get("name") or "").strip()
        area = (data.get("area") or "").strip()
        address = (data.get("address") or "").strip() or f"{area}, Delhi NCR"
        description = (data.get("description") or "").strip() or f"{name} — curated Delhi NCR nightlife venue in {area}."
        category = (data.get("category") or "Nightclubs").strip()
        partner_status = (data.get("partner_status") or "general_info").strip()
        if not name or not area:
            return jsonify({"error": "Venue name and area are required."}), 400
        if partner_status not in {"general_info", "pending_partner", "verified_partner"}:
            partner_status = "general_info"

        slug_base = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-") or "venue"
        slug = slug_base
        if Venue.query.filter_by(slug=slug).first():
            slug = f"{slug}-{int(datetime.now(timezone.utc).timestamp())}"

        venue = Venue(
            name=name,
            slug=slug,
            area=area,
            address=address,
            category=category,
            description=description,
            price_band=(data.get("price_band") or "₹2,000 for two (approx.)").strip(),
            contact_phone=(data.get("contact_phone") or "").strip(),
            entry_cover_info=(data.get("entry_cover_info") or "Confirm at venue").strip(),
            age_restriction=(data.get("age_restriction") or "21+").strip(),
            dress_code=(data.get("dress_code") or "Smart Casual").strip(),
            gallery_urls=data.get("gallery_urls") or [],
            ambience_tags=data.get("ambience_tags") or [category],
            music_genres=data.get("music_genres") or [],
            partner_status=partner_status,
            hours_verified=bool(data.get("hours_verified", False)),
            is_late_night=bool(data.get("is_late_night", False)),
            map_url=(data.get("map_url") or f"https://maps.google.com/?q={name}+{area}").strip(),
        )
        db.session.add(venue)
        db.session.flush()
        if partner_status == "verified_partner":
            db.session.add(VenuePartnershipAgreement(
                venue_id=venue.id,
                commission_rate_pct=Decimal(str(data.get("commission_rate_pct") or 12.0)),
                onboarding_fee_inr=Decimal("0.00"),
                status="pilot_active",
            ))
        record_audit(
            action="admin_venue_created",
            entity_type="venue",
            entity_id=venue.id,
            actor_id=admin.id,
            actor_role="admin",
            details={"name": name, "partner_status": partner_status},
        )
        db.session.commit()
        return jsonify({"venue": venue.to_dict()}), 201

    venues = Venue.query.order_by(Venue.created_at.desc()).all()
    visits = VenueVisitBill.query.order_by(VenueVisitBill.created_at.desc()).all()
    return jsonify({
        "venues": [v.to_dict() for v in venues],
        "visits": [b.to_dict() for b in visits],
    })


@admin_bp.route("/venues/<int:venue_id>/partner-config", methods=["PUT", "POST"])
@require_roles("admin")
def admin_configure_venue_partner(venue_id):
    admin = get_current_user()
    venue = Venue.query.get_or_404(venue_id)
    data = request.get_json(silent=True) or {}

    if "partner_status" in data and data["partner_status"] in {
        "general_info", "pending_partner", "verified_partner", "suspended"
    }:
        venue.partner_status = data["partner_status"]

    agreement = venue.agreement or VenuePartnershipAgreement(venue_id=venue.id)
    if "customer_offer_summary" in data:
        agreement.customer_offer_summary = data["customer_offer_summary"]
    if "commission_rate_pct" in data:
        agreement.commission_rate_pct = Decimal(str(data["commission_rate_pct"]))
    if "onboarding_fee_inr" in data:
        agreement.onboarding_fee_inr = Decimal(str(data["onboarding_fee_inr"]))
    if "attribution_method" in data:
        agreement.attribution_method = data["attribution_method"]
    if "attribution_window_hours" in data:
        agreement.attribution_window_hours = int(data["attribution_window_hours"])
    if "settlement_cycle" in data:
        agreement.settlement_cycle = data["settlement_cycle"]
    if "status" in data:
        agreement.status = data["status"]

    db.session.add(agreement)
    record_audit(
        action="venue_partner_configured",
        entity_type="venue",
        entity_id=venue.id,
        actor_id=admin.id,
        actor_role="admin",
        details={
            "partner_status": venue.partner_status,
            "commission_rate_pct": float(agreement.commission_rate_pct),
        },
    )
    db.session.commit()
    return jsonify({"venue": venue.to_dict()})


@admin_bp.route("/visits/<int:visit_id>/settle", methods=["POST"])
@require_roles("admin")
def admin_settle_commission(visit_id):
    admin = get_current_user()
    visit = VenueVisitBill.query.get_or_404(visit_id)
    if visit.status != "completed":
        return jsonify({"error": "Only completed eligible bills can be settled."}), 400
    visit.settlement_status = "settled"
    visit.settled_at = datetime.now(timezone.utc).replace(tzinfo=None)
    record_audit(
        action="venue_commission_settled",
        entity_type="venue_visit_bill",
        entity_id=visit.id,
        actor_id=admin.id,
        actor_role="admin",
        details={"commission_inr": float(visit.commission_amount_inr)},
    )
    db.session.commit()
    return jsonify({"visit": visit.to_dict()})


@admin_bp.route("/reports", methods=["GET"])
@require_roles("admin")
def admin_list_reports():
    reports = ReportModeration.query.order_by(ReportModeration.created_at.desc()).all()
    return jsonify({"reports": [r.to_dict() for r in reports]})


@admin_bp.route("/reports/<int:report_id>/resolve", methods=["POST"])
@require_roles("admin")
def admin_resolve_report(report_id):
    admin = get_current_user()
    report = ReportModeration.query.get_or_404(report_id)
    data = request.get_json(silent=True) or {}
    status = (data.get("status") or "").strip()
    notes = (data.get("resolution_notes") or "").strip()
    suspend_target = bool(data.get("suspend_target_user"))

    if status not in {"under_review", "resolved_action_taken", "dismissed", "appealed"}:
        return jsonify({"error": "Invalid report status."}), 400

    report.status = status
    report.resolution_notes = notes
    report.reviewed_by = admin.id

    if suspend_target and report.target_user_id:
        u = User.query.get(report.target_user_id)
        if u:
            u.account_status = "suspended"

    record_audit(
        action="report_moderated",
        entity_type="report_moderation",
        entity_id=report.id,
        actor_id=admin.id,
        actor_role="admin",
        details={"status": status, "suspend_target_user": suspend_target},
    )
    db.session.commit()
    return jsonify({"report": report.to_dict()})


@admin_bp.route("/tickets", methods=["GET"])
@require_roles("admin")
def admin_list_tickets():
    tickets = SupportTicket.query.order_by(SupportTicket.created_at.desc()).all()
    items = []
    for t in tickets:
        d = t.to_dict()
        d["user_name"] = t.user.full_name if t.user else None
        d["user_email"] = t.user.email if t.user else None
        d["user_account_status"] = t.user.account_status if t.user else None
        items.append(d)
    return jsonify({"tickets": items})


@admin_bp.route("/tickets/<int:ticket_id>/respond", methods=["POST"])
@require_roles("admin")
def admin_respond_ticket(ticket_id):
    admin = get_current_user()
    ticket = SupportTicket.query.get_or_404(ticket_id)
    data = request.get_json(silent=True) or {}
    status = (data.get("status") or "resolved").strip()
    response_text = (data.get("admin_response") or "").strip()
    execute_deletion = bool(data.get("execute_deletion"))

    deletion_summary = None
    if execute_deletion and ticket.category == "account_deletion" and ticket.user:
        if ticket.user.role == "admin":
            return jsonify({"error": "Cannot delete a Super Admin account."}), 400
        deletion_summary = _execute_account_deletion(
            ticket.user, admin, response_text or "Approved account deletion ticket"
        )
        status = "resolved"
        if not response_text:
            response_text = ticket.admin_response or "Account deleted; hosted groups removed and funds forfeited."

    ticket.status = status
    ticket.admin_response = response_text
    ticket.assigned_admin_id = admin.id

    if not execute_deletion:
        notify_user(
            user_id=ticket.user_id,
            title=f"Support Ticket Update ({ticket.ticket_uid})",
            body=response_text or f"Ticket marked as {status}.",
            kind="support",
            link_path="/safety",
        )
    record_audit(
        action="support_ticket_updated",
        entity_type="support_ticket",
        entity_id=ticket.id,
        actor_id=admin.id,
        actor_role="admin",
        details={"status": status, "execute_deletion": execute_deletion, **(deletion_summary or {})},
    )
    db.session.commit()
    return jsonify({"ticket": ticket.to_dict(), "deletion_summary": deletion_summary})


@admin_bp.route("/analytics", methods=["GET"])
@require_roles("admin")
def admin_analytics():
    total_users = max(1, User.query.filter(User.role != "admin").count())
    paid_users = (
        db.session.query(RegistrationPayment.user_id)
        .filter(RegistrationPayment.status == "paid")
        .distinct()
        .count()
    )
    approved_kyc = Verification.query.filter_by(status="approved").count()
    total_submitted_kyc = Verification.query.filter(Verification.status != "not_started").count()

    # Average KYC time (minutes) for verified rows
    verified_rows = Verification.query.filter(
        Verification.submitted_at.isnot(None), Verification.verified_at.isnot(None)
    ).all()
    avg_kyc_mins = 0.0
    if verified_rows:
        avg_kyc_mins = round(
            sum((v.verified_at - v.submitted_at).total_seconds() / 60.0 for v in verified_rows)
            / len(verified_rows),
            2,
        )

    joined_users = (
        db.session.query(GroupMembership.user_id)
        .filter(GroupMembership.status == "accepted")
        .distinct()
        .count()
    )
    all_plans = Plan.query.count()
    milestone_plans = Plan.query.filter_by(milestone_achieved=True).all()
    avg_time_to_10_hours = 0.0
    if milestone_plans:
        durations = [
            (p.milestone_achieved_at - p.created_at).total_seconds() / 3600.0
            for p in milestone_plans
            if p.milestone_achieved_at
        ]
        if durations:
            avg_time_to_10_hours = round(sum(durations) / len(durations), 2)

    plans_with_messages = (
        db.session.query(Message.chat_id)
        .filter(Message.message_type == "user")
        .distinct()
        .count()
    )
    completed_visits = VenueVisitBill.query.filter_by(status="completed").count()
    total_codes = VenueVisitBill.query.count()

    total_credited = (
        db.session.query(db.func.coalesce(db.func.sum(RewardLedger.amount_inr), 0))
        .filter(RewardLedger.status == "credited")
        .scalar()
    )
    flagged_or_reported = ReportModeration.query.count()

    kpis = [
        {"id": 1, "label": "Paid Registration Conversion", "value": f"{round((paid_users / total_users) * 100, 1)}%", "raw": paid_users},
        {"id": 2, "label": "Verification Pass Rate", "value": f"{round((approved_kyc / max(1, total_submitted_kyc)) * 100, 1)}%", "raw": approved_kyc},
        {"id": 3, "label": "Verification Completion Time", "value": f"{avg_kyc_mins} mins", "raw": avg_kyc_mins},
        {"id": 4, "label": "First Group Join Rate", "value": f"{round((joined_users / total_users) * 100, 1)}%", "raw": joined_users},
        {"id": 5, "label": "Group Milestone Conversion", "value": f"{round((len(milestone_plans) / max(1, all_plans)) * 100, 1)}%", "raw": len(milestone_plans)},
        {"id": 6, "label": "Time to Reach 10 Members", "value": f"{avg_time_to_10_hours} hrs", "raw": avg_time_to_10_hours},
        {"id": 7, "label": "Chat-to-Real-World Plan Rate", "value": f"{round((completed_visits / max(1, plans_with_messages)) * 100, 1)}%", "raw": plans_with_messages},
        {"id": 8, "label": "Venue Visit Conversion", "value": f"{round((completed_visits / max(1, total_codes)) * 100, 1)}%", "raw": completed_visits},
        {"id": 9, "label": "Reward Cost per Activated Member", "value": f"₹{round(float(total_credited or 0) / max(1, joined_users), 2)}", "raw": float(total_credited or 0)},
        {"id": 10, "label": "Reports, Blocks & Fraud Rate", "value": f"{round((flagged_or_reported / total_users) * 100, 1)}%", "raw": flagged_or_reported},
    ]

    area_breakdown = {}
    for p in Plan.query.all():
        area_breakdown[p.meeting_area] = area_breakdown.get(p.meeting_area, 0) + 1
    area_series = [{"area": k, "plans": v} for k, v in area_breakdown.items()]

    return jsonify({
        "kpis": kpis,
        "area_series": area_series,
        "financial_assumptions": {
            "disclaimer": "Illustrative planning assumptions from Delhi NCR Pilot Brief — NOT audited financial projections, guaranteed revenue, or final commercial commitments. Tax treatment, cashback accounting, gateway charges, and commission invoicing require professional CA/legal review.",
            "parameters": [
                {"parameter": "One-time registration", "value": f"₹{current_app.config['REGISTRATION_FEE_INR']:.2f}", "status": "Configurable"},
                {"parameter": "Illustrative GST", "value": "18%", "status": "Pending CA confirmation"},
                {"parameter": "Approximate pre-tax value", "value": "₹83.90", "status": "Illustrative assumption"},
                {"parameter": "Cashback (30%)", "value": "₹29.70", "status": "Platform-funded promotional credit"},
                {"parameter": "Variable cost assumption", "value": "₹20.00", "status": "Illustrative assumption"},
                {"parameter": "Registration contribution", "value": "₹34.20", "status": "Illustrative pre-tax unit margin"},
                {"parameter": "Starting venue commission", "value": f"{current_app.config['DEFAULT_VENUE_COMMISSION_PCT']:.0f}%", "status": "Proposed negotiation start"},
                {"parameter": "Possible commission range", "value": "12–15%", "status": "Proposed commercial range"},
            ],
            "variable_cost_breakdown": [
                {"item": "Payment gateway", "cost_inr": 2.50},
                {"item": "KYC verification", "cost_inr": 12.00},
                {"item": "OTP / messaging", "cost_inr": 1.50},
                {"item": "Cloud / real-time chat", "cost_inr": 2.00},
                {"item": "Support / fraud provision", "cost_inr": 2.00},
            ],
            "sample_venue_economics": {
                "group_size": 10,
                "spend_per_member_inr": 1500,
                "total_bill_inr": 15000,
                "commission_pct": 12,
                "gross_commission_inr": 1800,
                "note": "Illustrative sample before related costs and taxes.",
            },
        },
    })


@admin_bp.route("/analytics/export", methods=["GET"])
@require_roles("admin")
def export_analytics_csv():
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["Ledger UID", "User ID", "Group ID", "Amount INR", "Type", "Status", "Idempotency Key", "Timestamp"])
    for e in RewardLedger.query.order_by(RewardLedger.created_at.desc()).all():
        writer.writerow([
            e.ledger_uid, e.user_id, e.group_id, float(e.amount_inr),
            e.transaction_type, e.status, e.idempotency_key, e.created_at.isoformat()
        ])
    return Response(
        output.getvalue(),
        mimetype="text/csv",
        headers={"Content-Disposition": "attachment; filename=nightgo_reward_ledger_export.csv"},
    )


@admin_bp.route("/matching-weights", methods=["GET", "PUT"])
@require_roles("admin")
def admin_matching_weights():
    from services.matching_service import get_matching_weights, DEFAULT_WEIGHTS
    admin = get_current_user()
    if request.method == "GET":
        return jsonify({"weights": get_matching_weights(), "defaults": DEFAULT_WEIGHTS})

    data = request.get_json(silent=True) or {}
    weights = {}
    for k in DEFAULT_WEIGHTS:
        try:
            val = int(data.get(k, DEFAULT_WEIGHTS[k]))
        except (TypeError, ValueError):
            return jsonify({"error": f"Invalid integer weight for {k}."}), 400
        if val < 0 or val > 100:
            return jsonify({"error": f"Weight for {k} must be between 0 and 100."}), 400
        weights[k] = val

    if sum(weights.values()) != 100:
        return jsonify({"error": f"Matching weights must sum to 100% (currently {sum(weights.values())}%)."}), 400

    setting = PlatformSetting.query.filter_by(key="matching_weights").first()
    if not setting:
        setting = PlatformSetting(
            key="matching_weights",
            value_json=weights,
            description="Configurable AI compatibility weights (must sum to 100%).",
            is_unresolved_decision=False,
        )
    else:
        setting.value_json = weights
    setting.updated_by = admin.id
    db.session.add(setting)
    record_audit(
        action="matching_weights_updated",
        entity_type="platform_setting",
        entity_id="matching_weights",
        actor_id=admin.id,
        actor_role="admin",
        details=weights,
    )
    db.session.commit()
    return jsonify({"weights": weights})


@admin_bp.route("/audit-logs", methods=["GET"])
@require_roles("admin")
def admin_audit_logs():
    logs = AuditLog.query.order_by(AuditLog.created_at.desc()).limit(150).all()
    return jsonify({"audit_logs": [l.to_dict() for l in logs]})


@admin_bp.route("/settings", methods=["GET", "PUT"])
@require_roles("admin")
def admin_settings():
    admin = get_current_user()
    if request.method == "GET":
        settings = PlatformSetting.query.order_by(PlatformSetting.key.asc()).all()
        return jsonify({"settings": [s.to_dict() for s in settings]})

    data = request.get_json(silent=True) or {}
    key = (data.get("key") or "").strip()
    if not key:
        return jsonify({"error": "Setting key is required."}), 400
    setting = PlatformSetting.query.filter_by(key=key).first()
    if not setting:
        setting = PlatformSetting(key=key, value_json=data.get("value"))
    else:
        setting.value_json = data.get("value")
    if "description" in data:
        setting.description = data["description"]
    if "is_unresolved_decision" in data:
        setting.is_unresolved_decision = bool(data["is_unresolved_decision"])
    setting.updated_by = admin.id
    db.session.add(setting)
    record_audit(
        action="platform_setting_updated",
        entity_type="platform_setting",
        entity_id=key,
        actor_id=admin.id,
        actor_role="admin",
        details={"value": data.get("value")},
    )
    db.session.commit()
    return jsonify({"setting": setting.to_dict()})
