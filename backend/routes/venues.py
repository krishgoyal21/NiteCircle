from flask import Blueprint, request, jsonify
from extensions import db
from models import Venue, Offer, VenueVisitBill, GroupMembership
from services.auth_service import require_auth, get_current_user
from services.audit_service import record_audit

venues_bp = Blueprint("venues", __name__, url_prefix="/api/venues")


@venues_bp.route("", methods=["GET"])
def list_venues():
    """
    Venue discovery is completely independent of group formation.
    Members can browse venues even without joining any group.
    """
    query = Venue.query.filter(Venue.partner_status != "suspended")

    area = (request.args.get("area") or "").strip()
    late_night = request.args.get("late_night")
    ambience = (request.args.get("ambience") or "").strip().lower()
    activity = (request.args.get("activity") or "").strip().lower()
    group_suitability = (request.args.get("group_suitability") or "").strip().lower()
    has_offers = request.args.get("has_offers")
    partner_only = request.args.get("partner_only")
    q = (request.args.get("q") or "").strip().lower()

    if area:
        query = query.filter(Venue.area.ilike(f"%{area}%"))
    if late_night == "true":
        query = query.filter(Venue.is_late_night.is_(True), Venue.hours_verified.is_(True))
    if partner_only == "true":
        query = query.filter(Venue.partner_status == "verified_partner")

    venues = query.order_by(Venue.partner_status.desc(), Venue.name.asc()).all()
    filtered = []
    for v in venues:
        if q and q not in v.name.lower() and q not in v.area.lower() and q not in v.description.lower():
            continue
        if ambience and not any(ambience in str(t).lower() for t in (v.ambience_tags or [])):
            continue
        if activity and not any(activity in str(t).lower() for t in (v.activity_tags or [])):
            continue
        if group_suitability and group_suitability not in (v.group_suitability or "").lower():
            continue
        if has_offers == "true" and not any(o.is_active for o in v.offers):
            continue
        filtered.append(v.to_dict())

    return jsonify({"venues": filtered})


@venues_bp.route("/<int:venue_id>", methods=["GET"])
def get_venue_detail(venue_id):
    venue = Venue.query.get_or_404(venue_id)
    return jsonify({"venue": venue.to_dict()})


@venues_bp.route("/<int:venue_id>/redeem-code", methods=["POST"])
@require_auth
def generate_venue_redemption_code(venue_id):
    user = get_current_user()
    venue = Venue.query.get_or_404(venue_id)
    if venue.partner_status != "verified_partner":
        return jsonify({"error": "Redemption codes are only available for Verified Partner venues."}), 400

    data = request.get_json(silent=True) or {}
    offer_id = data.get("offer_id")
    plan_id = data.get("plan_id")

    offer = None
    if offer_id:
        offer = Offer.query.filter_by(id=offer_id, venue_id=venue.id, is_active=True).first()
        if not offer:
            return jsonify({"error": "Selected partner offer is not active."}), 404

    group_size = 1
    if plan_id:
        membership = GroupMembership.query.filter_by(
            plan_id=plan_id, user_id=user.id, status="accepted"
        ).first()
        if not membership:
            return jsonify({"error": "You must be an accepted member of the selected group."}), 403
        group_size = len(membership.plan.accepted_memberships())

    commission_pct = venue.agreement.commission_rate_pct if venue.agreement else 12.00
    attribution_method = venue.agreement.attribution_method if venue.agreement else "qr_code"

    visit = VenueVisitBill(
        venue_id=venue.id,
        offer_id=offer.id if offer else None,
        plan_id=plan_id,
        user_id=user.id,
        qr_payload="",
        attribution_method=attribution_method,
        group_size_at_visit=group_size,
        commission_rate_pct=commission_pct,
        status="code_generated",
    )
    db.session.add(visit)
    db.session.flush()
    visit.qr_payload = f"NITECIRCLE://VERIFY?code={visit.redemption_code}&venue={venue.id}"
    record_audit(
        action="venue_redemption_code_generated",
        entity_type="venue_visit_bill",
        entity_id=visit.id,
        actor_id=user.id,
        actor_role=user.role,
        details={"venue_id": venue.id, "redemption_code": visit.redemption_code},
    )
    db.session.commit()

    return jsonify({"visit": visit.to_dict()}), 201


@venues_bp.route("/my-visits", methods=["GET"])
@require_auth
def my_venue_visits():
    user = get_current_user()
    visits = (
        VenueVisitBill.query.filter_by(user_id=user.id)
        .order_by(VenueVisitBill.created_at.desc())
        .all()
    )
    return jsonify({"visits": [v.to_dict() for v in visits]})
