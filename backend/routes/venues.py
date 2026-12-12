from flask import Blueprint, request, jsonify
from extensions import db
from models import (
    Venue,
    Offer,
    VenueVisitBill,
    GroupMembership,
    SavedVenue,
    VenueReservation,
    VenueReview,
)
from services.auth_service import require_auth, get_current_user
from services.audit_service import record_audit, notify_user

venues_bp = Blueprint("venues", __name__, url_prefix="/api/venues")


@venues_bp.route("", methods=["GET"])
def list_venues():
    """
    Venue discovery is completely independent of group formation.
    Members can browse venues even without joining any group.
    """
    user = get_current_user()
    query = Venue.query.filter(Venue.partner_status != "suspended")

    area = (request.args.get("area") or "").strip()
    category = (request.args.get("category") or "").strip().lower()
    late_night = request.args.get("late_night")
    ambience = (request.args.get("ambience") or "").strip().lower()
    activity = (request.args.get("activity") or "").strip().lower()
    music = (request.args.get("music") or "").strip().lower()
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

    saved_ids = set()
    if user:
        saved_ids = {sv.venue_id for sv in SavedVenue.query.filter_by(user_id=user.id).all()}

    venues = query.order_by(Venue.partner_status.desc(), Venue.name.asc()).all()
    filtered = []
    for v in venues:
        if category and category not in (v.category or "").lower():
            continue
        if q and q not in v.name.lower() and q not in v.area.lower() and q not in v.description.lower() and q not in (v.category or "").lower():
            continue
        if ambience and not any(ambience in str(t).lower() for t in (v.ambience_tags or [])):
            continue
        if activity and not any(activity in str(t).lower() for t in (v.activity_tags or [])):
            continue
        if music and not any(music in str(t).lower() for t in (v.music_genres or [])):
            continue
        if group_suitability and group_suitability not in (v.group_suitability or "").lower():
            continue
        if has_offers == "true" and not any(o.is_active for o in v.offers):
            continue
        vd = v.to_dict()
        vd["is_saved"] = v.id in saved_ids
        filtered.append(vd)

    return jsonify({"venues": filtered})


@venues_bp.route("/offers", methods=["GET"])
def list_approved_offers():
    """Returns approved, active offers from verified partner venues."""
    offers = (
        Offer.query.join(Venue, Offer.venue_id == Venue.id)
        .filter(
            Offer.is_active.is_(True),
            Offer.is_verified_partner_offer.is_(True),
            Venue.partner_status == "verified_partner",
        )
        .order_by(Offer.created_at.desc())
        .all()
    )
    out = []
    for o in offers:
        d = o.to_dict()
        d["venue_name"] = o.venue.name
        d["venue_area"] = o.venue.area
        d["venue_category"] = o.venue.category
        d["venue_image"] = (o.venue.gallery_urls or [""])[0]
        out.append(d)
    return jsonify({"offers": out})


@venues_bp.route("/saved", methods=["GET"])
@require_auth
def get_saved_venues():
    user = get_current_user()
    rows = SavedVenue.query.filter_by(user_id=user.id).order_by(SavedVenue.created_at.desc()).all()
    return jsonify({"venues": [r.venue.to_dict() for r in rows if r.venue]})


@venues_bp.route("/<int:venue_id>", methods=["GET"])
def get_venue_detail(venue_id):
    user = get_current_user()
    venue = Venue.query.get_or_404(venue_id)
    vd = venue.to_dict()
    vd["is_saved"] = bool(
        user and SavedVenue.query.filter_by(user_id=user.id, venue_id=venue.id).first()
    )
    return jsonify({"venue": vd})


@venues_bp.route("/<int:venue_id>/save", methods=["POST"])
@require_auth
def toggle_save_venue(venue_id):
    user = get_current_user()
    venue = Venue.query.get_or_404(venue_id)
    existing = SavedVenue.query.filter_by(user_id=user.id, venue_id=venue.id).first()
    if existing:
        db.session.delete(existing)
        db.session.commit()
        return jsonify({"saved": False, "venue_id": venue.id})
    db.session.add(SavedVenue(user_id=user.id, venue_id=venue.id))
    db.session.commit()
    return jsonify({"saved": True, "venue_id": venue.id})


@venues_bp.route("/<int:venue_id>/reserve", methods=["POST"])
@require_auth
def reserve_venue_table(venue_id):
    user = get_current_user()
    venue = Venue.query.get_or_404(venue_id)
    if venue.partner_status != "verified_partner":
        return jsonify({"error": "Direct table reservations are available for Verified Partner venues only."}), 400

    data = request.get_json(silent=True) or {}
    r_date = (data.get("reservation_date") or "").strip()
    r_time = (data.get("reservation_time") or "").strip()
    party_size = int(data.get("party_size") or 4)
    plan_id = data.get("plan_id")
    special_notes = (data.get("special_notes") or "").strip()

    if not r_date or not r_time or party_size < 1:
        return jsonify({"error": "Reservation date, time, and party size are required."}), 400

    res = VenueReservation(
        venue_id=venue.id,
        plan_id=int(plan_id) if plan_id else None,
        user_id=user.id,
        reservation_date=r_date,
        reservation_time=r_time,
        party_size=party_size,
        special_notes=special_notes,
        status="pending",
    )
    db.session.add(res)
    if venue.partner_user_id:
        notify_user(
            user_id=venue.partner_user_id,
            title=f"New Group Table Request: {venue.name}",
            body=f"{user.full_name} requested a table for {party_size} on {r_date} at {r_time}.",
            kind="reservation",
            link_path="/partner",
        )
    record_audit(
        action="venue_reservation_requested",
        entity_type="venue_reservation",
        entity_id=venue.id,
        actor_id=user.id,
        actor_role=user.role,
        details={"party_size": party_size, "date": r_date},
    )
    db.session.commit()
    return jsonify({"reservation": res.to_dict()}), 201


@venues_bp.route("/my-reservations", methods=["GET"])
@require_auth
def my_reservations():
    user = get_current_user()
    rows = VenueReservation.query.filter_by(user_id=user.id).order_by(VenueReservation.created_at.desc()).all()
    return jsonify({"reservations": [r.to_dict() for r in rows]})


@venues_bp.route("/<int:venue_id>/reviews", methods=["POST"])
@require_auth
def submit_venue_review(venue_id):
    user = get_current_user()
    venue = Venue.query.get_or_404(venue_id)
    data = request.get_json(silent=True) or {}
    rating = int(data.get("rating") or 0)
    title = (data.get("title") or "").strip()
    comment = (data.get("comment") or "").strip()

    if not (1 <= rating <= 5) or not title or not comment:
        return jsonify({"error": "Rating (1–5), review title, and comment are required."}), 400

    visited = VenueVisitBill.query.filter_by(
        venue_id=venue.id, user_id=user.id, status="completed"
    ).first()

    existing = VenueReview.query.filter_by(venue_id=venue.id, user_id=user.id).first()
    if existing:
        existing.rating = rating
        existing.title = title
        existing.comment = comment
        existing.visit_verified = bool(visited)
        rev = existing
    else:
        rev = VenueReview(
            venue_id=venue.id,
            user_id=user.id,
            rating=rating,
            title=title,
            comment=comment,
            visit_verified=bool(visited),
        )
        db.session.add(rev)

    db.session.commit()
    return jsonify({"review": rev.to_dict(), "venue": venue.to_dict()}), 201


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
    visit.qr_payload = f"NIGHTGO://VERIFY?code={visit.redemption_code}&venue={venue.id}"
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
