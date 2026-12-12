from datetime import datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
import re
from flask import Blueprint, request, jsonify
from extensions import db
from models import Venue, VenuePartnershipAgreement, Offer, VenueVisitBill, SupportTicket, VenueReservation
from services.auth_service import require_auth, require_roles, get_current_user
from services.audit_service import record_audit, notify_user

partner_bp = Blueprint("partner", __name__, url_prefix="/api/partner")


def _get_partner_venue(user, venue_id=None):
    if user.role == "admin" and venue_id:
        return Venue.query.get(venue_id)
    if venue_id:
        return Venue.query.filter_by(id=venue_id, partner_user_id=user.id).first()
    return Venue.query.filter_by(partner_user_id=user.id).first()


@partner_bp.route("/dashboard", methods=["GET"])
@require_roles("venue_partner", "admin")
def partner_dashboard():
    user = get_current_user()
    venue_id = request.args.get("venue_id", type=int)
    venue = _get_partner_venue(user, venue_id)
    if not venue:
        return jsonify({"error": "No partner venue assigned to this account."}), 404

    visits = (
        VenueVisitBill.query.filter_by(venue_id=venue.id)
        .order_by(VenueVisitBill.created_at.desc())
        .all()
    )
    completed = [v for v in visits if v.status == "completed"]
    total_bill = sum(float(v.eligible_bill_inr) for v in completed)
    total_commission = sum(float(v.commission_amount_inr) for v in completed)
    pending_settlement = sum(
        float(v.commission_amount_inr) for v in completed if v.settlement_status == "pending"
    )
    completed_settlement = sum(
        float(v.commission_amount_inr) for v in completed if v.settlement_status == "settled"
    )

    return jsonify({
        "venue": venue.to_dict(),
        "metrics": {
            "attributed_visits": len([v for v in visits if v.status in {"checked_in", "completed"}]),
            "codes_generated": len(visits),
            "completed_bills_count": len(completed),
            "total_eligible_bill_inr": round(total_bill, 2),
            "agreed_commission_inr": round(total_commission, 2),
            "pending_settlement_inr": round(pending_settlement, 2),
            "completed_settlement_inr": round(completed_settlement, 2),
            "commission_rate_pct": float(venue.agreement.commission_rate_pct) if venue.agreement else 12.0,
            "is_demo_data": venue.is_demo_data,
        },
        "visits": [v.to_dict() for v in visits],
    })


@partner_bp.route("/venue", methods=["PUT", "PATCH"])
@require_roles("venue_partner", "admin")
def update_partner_venue():
    user = get_current_user()
    data = request.get_json(silent=True) or {}
    venue = _get_partner_venue(user, data.get("venue_id"))
    if not venue:
        return jsonify({"error": "Venue not found or unauthorized."}), 404

    for field in [
        "name",
        "area",
        "address",
        "description",
        "last_entry_time",
        "entry_cover_info",
        "price_band",
        "group_suitability",
        "contact_phone",
        "booking_url",
    ]:
        if field in data and data[field] is not None:
            setattr(venue, field, str(data[field]).strip())

    for json_field in ["gallery_urls", "ambience_tags", "activity_tags", "operating_hours"]:
        if json_field in data and data[json_field] is not None:
            setattr(venue, json_field, data[json_field])

    if data.get("verify_hours_now"):
        venue.hours_verified = True
        venue.last_hours_verified_at = datetime.now(timezone.utc).replace(tzinfo=None)
    if "is_late_night" in data:
        venue.is_late_night = bool(data["is_late_night"])

    record_audit(
        action="partner_venue_updated",
        entity_type="venue",
        entity_id=venue.id,
        actor_id=user.id,
        actor_role=user.role,
    )
    db.session.commit()
    return jsonify({"venue": venue.to_dict()})


@partner_bp.route("/offers", methods=["POST"])
@require_roles("venue_partner", "admin")
def create_partner_offer():
    user = get_current_user()
    data = request.get_json(silent=True) or {}
    venue = _get_partner_venue(user, data.get("venue_id"))
    if not venue:
        return jsonify({"error": "Venue not found or unauthorized."}), 404

    title = (data.get("title") or "").strip()
    description = (data.get("description") or "").strip()
    valid_from = (data.get("valid_from") or "").strip()
    valid_until = (data.get("valid_until") or "").strip()
    if not all([title, description, valid_from, valid_until]):
        return jsonify({"error": "Offer title, description, valid_from, and valid_until are required."}), 400

    offer = Offer(
        venue_id=venue.id,
        title=title,
        description=description,
        offer_type=(data.get("offer_type") or "percentage_discount").strip(),
        discount_pct=Decimal(str(data["discount_pct"])) if data.get("discount_pct") is not None else None,
        complimentary_item=(data.get("complimentary_item") or "").strip() or None,
        min_spend_inr=Decimal(str(data.get("min_spend_inr") or 0)),
        min_group_size=int(data.get("min_group_size") or 4),
        valid_from=valid_from,
        valid_until=valid_until,
        blackout_dates=data.get("blackout_dates") or [],
        exclusions=(data.get("exclusions") or "").strip(),
        is_active=bool(data.get("is_active", True)),
        is_verified_partner_offer=(venue.partner_status == "verified_partner"),
    )
    db.session.add(offer)
    record_audit(
        action="partner_offer_created",
        entity_type="offer",
        entity_id=venue.id,
        actor_id=user.id,
        actor_role=user.role,
        details={"title": offer.title},
    )
    db.session.commit()
    return jsonify({"offer": offer.to_dict()}), 201


@partner_bp.route("/offers/<int:offer_id>", methods=["PUT", "PATCH"])
@require_roles("venue_partner", "admin")
def update_partner_offer(offer_id):
    user = get_current_user()
    offer = Offer.query.get_or_404(offer_id)
    venue = _get_partner_venue(user, offer.venue_id)
    if not venue:
        return jsonify({"error": "Unauthorized to edit this offer."}), 403

    data = request.get_json(silent=True) or {}
    for f in ["title", "description", "offer_type", "complimentary_item", "valid_from", "valid_until", "exclusions"]:
        if f in data:
            setattr(offer, f, data[f])
    if "discount_pct" in data:
        offer.discount_pct = Decimal(str(data["discount_pct"])) if data["discount_pct"] is not None else None
    if "min_spend_inr" in data:
        offer.min_spend_inr = Decimal(str(data["min_spend_inr"]))
    if "min_group_size" in data:
        offer.min_group_size = int(data["min_group_size"])
    if "blackout_dates" in data:
        offer.blackout_dates = data["blackout_dates"] or []
    if "is_active" in data:
        offer.is_active = bool(data["is_active"])

    db.session.commit()
    return jsonify({"offer": offer.to_dict()})


@partner_bp.route("/redemptions/validate", methods=["POST"])
@require_roles("venue_partner", "admin")
def validate_and_complete_bill():
    user = get_current_user()
    data = request.get_json(silent=True) or {}
    code = (data.get("redemption_code") or "").strip().upper()
    action = (data.get("action") or "complete_bill").strip()  # check_in | complete_bill | cancel | dispute

    visit = VenueVisitBill.query.filter_by(redemption_code=code).first()
    if not visit:
        return jsonify({"error": "Redemption code not found."}), 404

    venue = _get_partner_venue(user, visit.venue_id)
    if not venue:
        return jsonify({"error": "This redemption code belongs to another venue."}), 403

    now = datetime.now(timezone.utc).replace(tzinfo=None)
    if action == "check_in":
        visit.status = "checked_in"
        visit.verified_by_partner_at = now
    elif action == "cancel":
        visit.status = "cancelled"
        visit.settlement_status = "waived"
        visit.commission_amount_inr = Decimal("0.00")
    elif action == "dispute":
        visit.status = "disputed"
        visit.settlement_status = "held"
    elif action == "complete_bill":
        try:
            eligible_bill = Decimal(str(data.get("eligible_bill_inr") or 0)).quantize(Decimal("0.01"))
        except Exception:
            return jsonify({"error": "Invalid eligible_bill_inr."}), 400
        if eligible_bill <= Decimal("0.00"):
            return jsonify({"error": "Eligible bill amount must be greater than ₹0."}), 400

        discount_applied = Decimal(str(data.get("discount_applied_inr") or 0)).quantize(Decimal("0.01"))
        rate_pct = venue.agreement.commission_rate_pct if venue.agreement else Decimal("12.00")
        commission = (eligible_bill * rate_pct / Decimal("100")).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

        visit.eligible_bill_inr = eligible_bill
        visit.discount_applied_inr = discount_applied
        visit.commission_rate_pct = rate_pct
        visit.commission_amount_inr = commission
        visit.status = "completed"
        visit.settlement_status = "pending"
        visit.verified_by_partner_at = now

        if venue.agreement and visit.group_size_at_visit >= 10:
            venue.agreement.pilot_completed_groups += 1
    else:
        return jsonify({"error": "Unsupported redemption action."}), 400

    record_audit(
        action=f"partner_redemption_{action}",
        entity_type="venue_visit_bill",
        entity_id=visit.id,
        actor_id=user.id,
        actor_role=user.role,
        details={"redemption_code": code, "status": visit.status, "commission_inr": float(visit.commission_amount_inr)},
    )
    db.session.commit()
    return jsonify({"visit": visit.to_dict()})


@partner_bp.route("/support", methods=["GET", "POST"])
@require_roles("venue_partner", "admin")
def partner_support():
    user = get_current_user()
    if request.method == "GET":
        tickets = (
            SupportTicket.query.filter_by(user_id=user.id)
            .order_by(SupportTicket.created_at.desc())
            .all()
        )
        return jsonify({"tickets": [t.to_dict() for t in tickets]})

    data = request.get_json(silent=True) or {}
    subject = (data.get("subject") or "").strip()
    description = (data.get("description") or "").strip()
    if not subject or not description:
        return jsonify({"error": "Subject and description required."}), 400
    ticket = SupportTicket(
        user_id=user.id,
        category="partner_support",
        subject=subject,
        description=description,
    )
    db.session.add(ticket)
    db.session.commit()
    return jsonify({"ticket": ticket.to_dict()}), 201


@partner_bp.route("/apply", methods=["POST"])
@require_auth
def apply_as_venue_partner():
    """Allows a hospitality owner or member to apply for Venue Partner onboarding."""
    user = get_current_user()
    data = request.get_json(silent=True) or {}
    name = (data.get("name") or "").strip()
    area = (data.get("area") or "").strip()
    address = (data.get("address") or "").strip()
    description = (data.get("description") or "").strip()
    contact_phone = (data.get("contact_phone") or "").strip()
    proposed_offer = (data.get("proposed_offer") or "15% off eligible group bills").strip()

    if not all([name, area, address, description]):
        return jsonify({"error": "Venue name, area, address, and description are required."}), 400

    base_slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-") or "venue"
    slug = f"{base_slug}-{user.id}"
    if Venue.query.filter_by(slug=slug).first():
        slug = f"{slug}-{int(datetime.now(timezone.utc).timestamp())}"

    venue = Venue(
        partner_user_id=user.id,
        name=name,
        slug=slug,
        area=area,
        address=address,
        description=description,
        contact_phone=contact_phone,
        price_band=(data.get("price_band") or "₹2,000 for two (approx.)").strip(),
        group_suitability=(data.get("group_suitability") or "Groups of 4–12").strip(),
        ambience_tags=data.get("ambience_tags") or ["Lounge", "Nightlife"],
        activity_tags=data.get("activity_tags") or ["Night-out", "Dinner"],
        partner_status="pending_partner",
        hours_verified=False,
    )
    db.session.add(venue)
    db.session.flush()

    agreement = VenuePartnershipAgreement(
        venue_id=venue.id,
        customer_offer_summary=proposed_offer,
        commission_rate_pct=Decimal("12.00"),
        onboarding_fee_inr=Decimal("0.00"),
        status="proposed",
    )
    db.session.add(agreement)

    if user.role == "member":
        user.role = "venue_partner"

    record_audit(
        action="venue_partner_application_submitted",
        entity_type="venue",
        entity_id=venue.id,
        actor_id=user.id,
        actor_role=user.role,
        details={"venue_name": name, "area": area},
    )
    notify_user(
        user_id=user.id,
        title="Venue Partner Application Received",
        body=f"{name} is now pending platform verification. You can preview your Partner Portal while Ops reviews your listing.",
        kind="partner",
        link_path="/partner",
    )
    db.session.commit()
    return jsonify({"venue": venue.to_dict(), "user": user.to_self_dict()}), 201


@partner_bp.route("/reservations", methods=["GET"])
@require_roles("venue_partner", "admin")
def list_partner_reservations():
    user = get_current_user()
    venue_id = request.args.get("venue_id", type=int)
    venue = _get_partner_venue(user, venue_id)
    if not venue:
        return jsonify({"error": "No partner venue assigned to this account."}), 404
    rows = VenueReservation.query.filter_by(venue_id=venue.id).order_by(VenueReservation.created_at.desc()).all()
    return jsonify({"reservations": [r.to_dict() for r in rows]})


@partner_bp.route("/reservations/<int:res_id>/decide", methods=["POST"])
@require_roles("venue_partner", "admin")
def decide_partner_reservation(res_id):
    user = get_current_user()
    res = VenueReservation.query.get_or_404(res_id)
    venue = _get_partner_venue(user, res.venue_id)
    if not venue:
        return jsonify({"error": "Unauthorized to manage this reservation."}), 403
    data = request.get_json(silent=True) or {}
    decision = (data.get("decision") or "").strip().lower()
    if decision not in {"confirmed", "declined"}:
        return jsonify({"error": "Decision must be 'confirmed' or 'declined'."}), 400
    res.status = decision
    res.partner_note = (data.get("partner_note") or "").strip()
    notify_user(
        user_id=res.user_id,
        title=f"Table Reservation {decision.title()}: {venue.name}",
        body=res.partner_note or f"Your group table request for {res.reservation_date} at {res.reservation_time} was {decision}.",
        kind="reservation",
        link_path=f"/venues/{venue.id}",
    )
    db.session.commit()
    return jsonify({"reservation": res.to_dict()})
