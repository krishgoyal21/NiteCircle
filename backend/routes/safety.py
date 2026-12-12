from flask import Blueprint, request, jsonify
from extensions import db
from models import ReportModeration, UserBlock, SupportTicket, User, ContactInquiry
from services.auth_service import require_auth, get_current_user
from services.audit_service import record_audit

safety_bp = Blueprint("safety", __name__, url_prefix="/api/safety")


@safety_bp.route("/disclaimer", methods=["GET"])
def safety_info():
    return jsonify({
        "safety_disclaimer": "Identity verification helps improve trust but does not guarantee another member's behaviour or personal safety.",
        "emergency_contacts_india": [
            {"label": "National Emergency Helpline", "number": "112"},
            {"label": "Women's Helpline (All India)", "number": "1091"},
            {"label": "Delhi Police Helpline", "number": "100 / 112"},
            {"label": "Cyber Crime Helpline", "number": "1930"},
        ],
        "best_practices": [
            "Meet in well-lit public areas and trusted Delhi NCR hospitality zones.",
            "Share your live outing details with a trusted friend or family member.",
            "Use in-app group chat until you feel comfortable sharing personal contact details.",
            "Report suspicious behavior, harassment, or spam immediately.",
        ],
    })


@safety_bp.route("/report", methods=["POST"])
@require_auth
def create_report():
    user = get_current_user()
    data = request.get_json(silent=True) or {}
    target_type = (data.get("target_type") or "").strip()
    target_id = data.get("target_id")
    target_user_id = data.get("target_user_id")
    reason = (data.get("reason") or "").strip()
    details = (data.get("details") or "").strip()

    if target_type not in {"user", "plan", "message"} or not target_id or not reason:
        return jsonify({"error": "Valid target_type (user|plan|message), target_id, and reason are required."}), 400

    report = ReportModeration(
        reporter_id=user.id,
        target_type=target_type,
        target_id=int(target_id),
        target_user_id=int(target_user_id) if target_user_id else None,
        reason=reason,
        details=details,
        status="open",
    )
    db.session.add(report)

    if target_user_id:
        target_u = User.query.get(int(target_user_id))
        if target_u:
            target_u.risk_score = min(100, target_u.risk_score + 15)
            signals = list(target_u.risk_signals or [])
            signals.append(f"Reported ({reason})")
            target_u.risk_signals = signals[-10:]
            if target_u.risk_score >= 45:
                target_u.is_flagged = True

    record_audit(
        action="safety_report_submitted",
        entity_type=target_type,
        entity_id=target_id,
        actor_id=user.id,
        actor_role=user.role,
        details={"reason": reason, "target_user_id": target_user_id},
    )
    db.session.commit()
    return jsonify({"report": report.to_dict()}), 201


@safety_bp.route("/blocks", methods=["GET"])
@require_auth
def list_blocked_users():
    user = get_current_user()
    blocks = UserBlock.query.filter_by(blocker_id=user.id).all()
    return jsonify({
        "blocked_users": [
            {
                "id": b.id,
                "blocked_user": b.blocked_user.to_public_dict() if b.blocked_user else None,
                "created_at": b.created_at.isoformat(),
            }
            for b in blocks
        ]
    })


@safety_bp.route("/block", methods=["POST"])
@require_auth
def block_user():
    user = get_current_user()
    data = request.get_json(silent=True) or {}
    blocked_id = data.get("user_id")
    if not blocked_id or int(blocked_id) == user.id:
        return jsonify({"error": "Valid target user_id required."}), 400

    existing = UserBlock.query.filter_by(blocker_id=user.id, blocked_id=int(blocked_id)).first()
    if not existing:
        db.session.add(UserBlock(blocker_id=user.id, blocked_id=int(blocked_id)))
        record_audit(
            action="user_blocked",
            entity_type="user",
            entity_id=blocked_id,
            actor_id=user.id,
            actor_role=user.role,
        )
        db.session.commit()
    return jsonify({"blocked": True, "blocked_user_id": int(blocked_id)})


@safety_bp.route("/unblock/<int:blocked_id>", methods=["DELETE"])
@require_auth
def unblock_user(blocked_id):
    user = get_current_user()
    block = UserBlock.query.filter_by(blocker_id=user.id, blocked_id=blocked_id).first()
    if block:
        db.session.delete(block)
        db.session.commit()
    return jsonify({"unblocked": True})


@safety_bp.route("/tickets", methods=["GET", "POST"])
@require_auth
def my_support_tickets():
    user = get_current_user()
    if request.method == "GET":
        tickets = (
            SupportTicket.query.filter_by(user_id=user.id)
            .order_by(SupportTicket.created_at.desc())
            .all()
        )
        return jsonify({"tickets": [t.to_dict() for t in tickets]})

    data = request.get_json(silent=True) or {}
    category = (data.get("category") or "general").strip()
    subject = (data.get("subject") or "").strip()
    description = (data.get("description") or "").strip()
    if not subject or not description:
        return jsonify({"error": "Subject and description are required."}), 400

    ticket = SupportTicket(
        user_id=user.id,
        category=category,
        subject=subject,
        description=description,
    )
    db.session.add(ticket)
    record_audit(
        action="support_ticket_created",
        entity_type="support_ticket",
        entity_id=user.id,
        actor_id=user.id,
        actor_role=user.role,
        details={"category": category, "subject": subject},
    )
    db.session.commit()
    return jsonify({"ticket": ticket.to_dict()}), 201


@safety_bp.route("/my-reports", methods=["GET"])
@require_auth
def my_reports():
    user = get_current_user()
    rows = (
        ReportModeration.query.filter_by(reporter_id=user.id)
        .order_by(ReportModeration.created_at.desc())
        .all()
    )
    return jsonify({"reports": [r.to_dict() for r in rows]})


@safety_bp.route("/contact", methods=["POST"])
def submit_contact_inquiry():
    data = request.get_json(silent=True) or {}
    name = (data.get("name") or "").strip()
    email = (data.get("email") or "").strip()
    topic = (data.get("topic") or "general").strip()
    message = (data.get("message") or "").strip()
    if not name or not email or not message:
        return jsonify({"error": "Name, email, and message are required."}), 400
    inquiry = ContactInquiry(name=name, email=email, topic=topic, message=message)
    db.session.add(inquiry)
    db.session.commit()
    return jsonify({"inquiry": inquiry.to_dict(), "message": "Thank you! Our Delhi NCR team received your inquiry."}), 201
