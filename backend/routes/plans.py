from datetime import date, timedelta
from flask import Blueprint, request, jsonify
from extensions import db
from models import Plan, GroupMembership, Chat, Message, UserBlock, GroupAttendance
from services.auth_service import require_auth, require_approved_account, require_eligible_member, get_current_user
from services.audit_service import record_audit, notify_user
from services.reward_service import evaluate_group_milestone
from services.matching_service import (
    score_user_and_plan,
    score_user_and_user,
    get_recommended_groups_for_user,
    get_recommended_members_for_plan,
    get_people_to_connect,
    get_matching_weights,
    _access_compatible,
)

plans_bp = Blueprint("plans", __name__, url_prefix="/api/plans")


def _blocked_user_ids(user_id: int) -> set:
    blocks = UserBlock.query.filter(
        (UserBlock.blocker_id == user_id) | (UserBlock.blocked_id == user_id)
    ).all()
    ids = set()
    for b in blocks:
        ids.add(b.blocked_id if b.blocker_id == user_id else b.blocker_id)
    return ids


@plans_bp.route("", methods=["GET"])
def list_plans():
    user = get_current_user()
    query = Plan.query.filter(Plan.status != "cancelled")

    activity = (request.args.get("activity") or "").strip()
    area = (request.args.get("area") or "").strip()
    event_date = (request.args.get("date") or "").strip()
    time_filter = (request.args.get("time") or "").strip()
    time_window = (request.args.get("time_window") or "").strip().lower()
    group_size = request.args.get("group_size", type=int)
    budget_max = request.args.get("budget_max", type=int)
    music = (request.args.get("music") or "").strip().lower()
    access_pref = (request.args.get("access_preference") or "").strip().lower()
    interest = (request.args.get("interest") or "").strip().lower()
    q = (request.args.get("q") or "").strip().lower()
    include_demo = request.args.get("include_demo", "true").lower() == "true"

    if not include_demo:
        query = query.filter(Plan.is_demo_data.is_(False))
    if activity:
        query = query.filter(Plan.activity_type.ilike(f"%{activity}%"))
    if area:
        query = query.filter(Plan.meeting_area.ilike(f"%{area}%"))
    if event_date:
        query = query.filter(Plan.event_date == event_date)
    if group_size:
        query = query.filter(Plan.desired_capacity >= group_size)
    if budget_max:
        query = query.filter(Plan.budget_per_person_inr <= budget_max)
    if access_pref:
        query = query.filter(Plan.access_preference == access_pref)

    plans = query.order_by(Plan.event_date.asc(), Plan.created_at.desc()).all()
    blocked_ids = _blocked_user_ids(user.id) if user else set()
    weights = get_matching_weights()
    today = date.today()

    results = []
    for p in plans:
        if p.host_id in blocked_ids:
            continue
        if p.visibility == "private" and (not user or (p.host_id != user.id and p.to_dict(user.id)["my_membership_status"] != "accepted")):
            continue
        if q and q not in p.title.lower() and q not in p.description.lower() and q not in p.meeting_area.lower() and q not in p.activity_type.lower():
            continue
        if time_window:
            try:
                ev_d = date.fromisoformat(p.event_date[:10])
                if time_window == "tonight" and ev_d != today:
                    continue
                if time_window == "tomorrow" and ev_d != (today + timedelta(days=1)):
                    continue
                if time_window == "weekend" and ev_d.weekday() < 4:
                    continue
            except ValueError:
                pass
        if time_filter:
            hour = int(p.start_time.split(":")[0]) if ":" in p.start_time else 20
            if time_filter == "evening" and not (17 <= hour < 21):
                continue
            if time_filter == "late_night" and not (hour >= 21 or hour < 4):
                continue
        if music:
            p_music = [str(m).lower() for m in (p.music_preferences or [])]
            if not any(music in m for m in p_music):
                continue
        if interest:
            prefs = [str(x).lower() for x in (p.member_preferences or {}).get("interests", [])]
            host_interests = [str(x).lower() for x in (p.host.interests or [])] if p.host else []
            p_music = [str(m).lower() for m in (p.music_preferences or [])]
            if interest not in prefs and interest not in host_interests and interest not in p.activity_type.lower() and interest not in p_music:
                continue

        item = p.to_dict(current_user_id=user.id if user else None)
        item["match"] = score_user_and_plan(user, p, weights)
        results.append(item)

    return jsonify({"plans": results})


@plans_bp.route("/recommended", methods=["GET"])
@require_approved_account
def recommended_plans():
    user = get_current_user()
    limit = request.args.get("limit", default=8, type=int)
    return jsonify({"plans": get_recommended_groups_for_user(user, limit=limit)})


@plans_bp.route("/people-to-connect", methods=["GET"])
@require_approved_account
def people_to_connect():
    user = get_current_user()
    limit = request.args.get("limit", default=12, type=int)
    return jsonify({"people": get_people_to_connect(user, limit=limit)})


@plans_bp.route("/host-dashboard", methods=["GET"])
@require_approved_account
def host_dashboard():
    user = get_current_user()
    hosted_plans = Plan.query.filter_by(host_id=user.id).order_by(Plan.created_at.desc()).all()
    weights = get_matching_weights()
    groups_out = []
    pending_all = []
    for p in hosted_plans:
        pd = p.to_dict(current_user_id=user.id)
        accepted = [m.to_dict() for m in p.memberships if m.status == "accepted"]
        pending = []
        for m in p.memberships:
            if m.status == "pending_approval":
                md = m.to_dict()
                if m.user:
                    md["match"] = score_user_and_plan(m.user, p, weights)
                pending.append(md)
                pending_all.append({**md, "plan_title": p.title, "plan_id": p.id})
        rejected = [m.to_dict() for m in p.memberships if m.status == "rejected"]
        attendances = [a.to_dict() for a in GroupAttendance.query.filter_by(plan_id=p.id).all()]
        pd["accepted_members"] = accepted
        pd["pending_requests"] = pending
        pd["rejected_requests"] = rejected
        pd["attendance"] = attendances
        pd["chat_id"] = p.chat.id if p.chat else None
        groups_out.append(pd)
    return jsonify({
        "hosted_groups": groups_out,
        "pending_requests_total": pending_all,
    })


@plans_bp.route("", methods=["POST"])
@require_eligible_member
def create_plan():
    user = get_current_user()
    data = request.get_json(silent=True) or {}

    title = (data.get("title") or "").strip()
    activity_type = (data.get("activity_type") or "").strip()
    description = (data.get("description") or "").strip()
    event_date = (data.get("event_date") or "").strip()
    start_time = (data.get("start_time") or "").strip()
    meeting_area = (data.get("meeting_area") or "").strip()
    desired_capacity = int(data.get("desired_capacity") or 6)
    joining_method = (data.get("joining_method") or "host_approval").strip()
    visibility = (data.get("visibility") or "public").strip()
    access_preference = (data.get("access_preference") or "mixed").strip()
    budget_per_person_inr = int(data.get("budget_per_person_inr") or 1500)
    music_preferences = data.get("music_preferences") or []
    group_rules = (data.get("group_rules") or "").strip()
    cover_image_url = (data.get("cover_image_url") or "").strip()
    venue_id = data.get("venue_id")
    member_preferences = data.get("member_preferences") or {}

    if not all([title, activity_type, description, event_date, start_time, meeting_area]):
        return jsonify({"error": "All plan fields (title, activity, description, date, time, area) are required."}), 400
    if desired_capacity < 2 or desired_capacity > 25:
        return jsonify({"error": "Group capacity must be between 2 and 25 members (host included)."}), 400
    if joining_method not in {"open", "host_approval"}:
        return jsonify({"error": "Invalid joining_method."}), 400
    if visibility not in {"public", "verified_only", "private"}:
        return jsonify({"error": "Invalid visibility."}), 400
    if access_preference not in {"mixed", "women_only", "men_only"}:
        return jsonify({"error": "Invalid access_preference (mixed|women_only|men_only)."}), 400

    plan = Plan(
        host_id=user.id,
        venue_id=int(venue_id) if venue_id else None,
        title=title,
        activity_type=activity_type,
        description=description,
        cover_image_url=cover_image_url,
        event_date=event_date,
        start_time=start_time,
        meeting_area=meeting_area,
        budget_per_person_inr=max(0, budget_per_person_inr),
        desired_capacity=desired_capacity,
        music_preferences=music_preferences if isinstance(music_preferences, list) else [],
        group_rules=group_rules,
        access_preference=access_preference,
        member_preferences=member_preferences,
        joining_method=joining_method,
        visibility=visibility,
        status="active",
    )
    db.session.add(plan)
    db.session.flush()

    host_membership = GroupMembership(
        plan_id=plan.id,
        user_id=user.id,
        role="host",
        status="accepted",
    )
    db.session.add(host_membership)

    chat = Chat(plan_id=plan.id)
    db.session.add(chat)
    db.session.flush()

    welcome_msg = Message(
        chat_id=chat.id,
        sender_id=None,
        message_type="system",
        content=f"Group chat created by {user.full_name} for '{plan.title}'. Verified members will appear here upon joining.",
        metadata_json={"event": "plan_created"},
    )
    db.session.add(welcome_msg)

    record_audit(
        action="plan_created",
        entity_type="plan",
        entity_id=plan.id,
        actor_id=user.id,
        actor_role=user.role,
        details={"title": plan.title, "capacity": desired_capacity, "joining_method": joining_method},
    )
    db.session.commit()

    return jsonify({"plan": plan.to_dict(current_user_id=user.id)}), 201


@plans_bp.route("/my-groups", methods=["GET"])
@require_approved_account
def my_groups():
    user = get_current_user()
    memberships = (
        GroupMembership.query.filter(
            GroupMembership.user_id == user.id,
            GroupMembership.status.in_(["accepted", "pending_approval"]),
        )
        .order_by(GroupMembership.joined_at.desc())
        .all()
    )
    items = []
    for m in memberships:
        if m.plan and m.plan.status != "cancelled":
            p_dict = m.plan.to_dict(current_user_id=user.id)
            p_dict["my_role"] = m.role
            items.append(p_dict)
    return jsonify({"groups": items})


@plans_bp.route("/<int:plan_id>", methods=["GET"])
def get_plan_detail(plan_id):
    user = get_current_user()
    plan = Plan.query.get_or_404(plan_id)
    weights = get_matching_weights()

    accepted_members = [
        m.to_dict() for m in plan.memberships if m.status == "accepted"
    ]
    pending_requests = []
    recommended_members = []
    if user and (user.id == plan.host_id or user.role == "admin"):
        for m in plan.memberships:
            if m.status == "pending_approval":
                md = m.to_dict()
                if m.user:
                    md["match"] = score_user_and_plan(m.user, plan, weights)
                pending_requests.append(md)
        recommended_members = get_recommended_members_for_plan(plan, user, limit=8)

    plan_dict = plan.to_dict(current_user_id=user.id if user else None)
    plan_dict["match"] = score_user_and_plan(user, plan, weights)
    attendances = [a.to_dict() for a in GroupAttendance.query.filter_by(plan_id=plan.id).all()]

    return jsonify({
        "plan": plan_dict,
        "members": accepted_members,
        "pending_requests": pending_requests,
        "recommended_members": recommended_members,
        "attendance": attendances,
        "venue": plan.venue.to_dict() if plan.venue else None,
        "chat_id": plan.chat.id if plan.chat else None,
    })


@plans_bp.route("/<int:plan_id>/recommended-members", methods=["GET"])
@require_approved_account
def plan_recommended_members(plan_id):
    user = get_current_user()
    plan = Plan.query.get_or_404(plan_id)
    if plan.host_id != user.id and user.role != "admin":
        return jsonify({"error": "Only the group host can view group-to-person member matches."}), 403
    return jsonify({"recommended_members": get_recommended_members_for_plan(plan, user, limit=12)})


@plans_bp.route("/<int:plan_id>", methods=["PUT", "PATCH"])
@require_eligible_member
def update_plan(plan_id):
    user = get_current_user()
    plan = Plan.query.get_or_404(plan_id)
    if plan.host_id != user.id and user.role != "admin":
        return jsonify({"error": "Only the plan host or admin can edit this plan."}), 403
    if plan.status == "cancelled":
        return jsonify({"error": "Cancelled plans cannot be edited."}), 400

    data = request.get_json(silent=True) or {}
    for field in ["title", "activity_type", "description", "event_date", "start_time", "meeting_area", "group_rules", "cover_image_url"]:
        if field in data and data[field] is not None and (field in {"group_rules", "cover_image_url"} or str(data[field]).strip()):
            setattr(plan, field, str(data[field]).strip())
    if "desired_capacity" in data:
        cap = int(data["desired_capacity"])
        if 2 <= cap <= 25:
            plan.desired_capacity = cap
    if "budget_per_person_inr" in data:
        plan.budget_per_person_inr = max(0, int(data["budget_per_person_inr"]))
    if "music_preferences" in data and isinstance(data["music_preferences"], list):
        plan.music_preferences = data["music_preferences"]
    if "access_preference" in data and data["access_preference"] in {"mixed", "women_only", "men_only"}:
        plan.access_preference = data["access_preference"]
    if "visibility" in data and data["visibility"] in {"public", "verified_only", "private"}:
        plan.visibility = data["visibility"]
    if "joining_method" in data and data["joining_method"] in {"open", "host_approval"}:
        plan.joining_method = data["joining_method"]
    if "venue_id" in data:
        plan.venue_id = int(data["venue_id"]) if data["venue_id"] else None

    if plan.chat:
        db.session.add(Message(
            chat_id=plan.chat.id,
            sender_id=None,
            message_type="system",
            content=f"Host {user.full_name} updated the plan details ({plan.event_date} at {plan.start_time}, {plan.meeting_area}).",
            metadata_json={"event": "plan_edited"},
        ))
    for m in plan.accepted_memberships():
        if m.user_id != user.id:
            notify_user(
                user_id=m.user_id,
                title=f"Plan Updated: {plan.title}",
                body=f"Meeting area/time updated to {plan.event_date} {plan.start_time} in {plan.meeting_area}.",
                kind="plan",
                link_path=f"/plans/{plan.id}",
            )

    record_audit(
        action="plan_edited",
        entity_type="plan",
        entity_id=plan.id,
        actor_id=user.id,
        actor_role=user.role,
    )
    db.session.commit()
    return jsonify({"plan": plan.to_dict(current_user_id=user.id)})


@plans_bp.route("/<int:plan_id>/cancel", methods=["POST"])
@require_auth
def cancel_plan(plan_id):
    user = get_current_user()
    plan = Plan.query.get_or_404(plan_id)
    if plan.host_id != user.id and user.role != "admin":
        return jsonify({"error": "Only the host or admin can cancel this plan."}), 403

    plan.status = "cancelled"
    if plan.chat:
        db.session.add(Message(
            chat_id=plan.chat.id,
            sender_id=None,
            message_type="system",
            content="This plan has been cancelled.",
            metadata_json={"event": "plan_cancelled"},
        ))
    for m in plan.accepted_memberships():
        if m.user_id != user.id:
            notify_user(
                user_id=m.user_id,
                title=f"Plan Cancelled: {plan.title}",
                body="The host or platform moderation has cancelled this plan.",
                kind="plan",
                link_path="/plans",
            )
    record_audit(
        action="plan_cancelled",
        entity_type="plan",
        entity_id=plan.id,
        actor_id=user.id,
        actor_role=user.role,
    )
    db.session.commit()
    return jsonify({"plan": plan.to_dict(current_user_id=user.id)})


@plans_bp.route("/<int:plan_id>/close", methods=["POST"])
@require_auth
def close_plan(plan_id):
    user = get_current_user()
    plan = Plan.query.get_or_404(plan_id)
    if plan.host_id != user.id and user.role != "admin":
        return jsonify({"error": "Only the host or admin can close this group."}), 403
    plan.is_closed = True
    plan.status = "closed"
    db.session.commit()
    return jsonify({"plan": plan.to_dict(current_user_id=user.id)})


@plans_bp.route("/<int:plan_id>/reopen", methods=["POST"])
@require_auth
def reopen_plan(plan_id):
    user = get_current_user()
    plan = Plan.query.get_or_404(plan_id)
    if plan.host_id != user.id and user.role != "admin":
        return jsonify({"error": "Only the host or admin can reopen this group."}), 403
    plan.is_closed = False
    plan.status = "active"
    db.session.commit()
    return jsonify({"plan": plan.to_dict(current_user_id=user.id)})


@plans_bp.route("/<int:plan_id>/join", methods=["POST"])
@require_eligible_member
def join_plan(plan_id):
    user = get_current_user()
    plan = Plan.query.get_or_404(plan_id)

    if plan.status != "active" or plan.is_closed:
        return jsonify({"error": "This group is closed or no longer accepting requests."}), 400
    if user.id in _blocked_user_ids(plan.host_id):
        return jsonify({"error": "Unable to join this plan due to user block settings."}), 403
    if not _access_compatible(plan.access_preference, user.gender):
        return jsonify({
            "error": f"This group has a host-configured '{plan.access_preference.replace('_', ' ')}' access preference."
        }), 403

    existing = GroupMembership.query.filter_by(plan_id=plan.id, user_id=user.id).first()
    if existing:
        if existing.status == "accepted":
            return jsonify({"message": "Already a member of this group.", "membership": existing.to_dict()})
        if existing.status == "pending_approval":
            return jsonify({"message": "Join request is already pending host approval.", "membership": existing.to_dict()})
        if existing.status == "removed":
            return jsonify({"error": "You were removed from this group by the host or moderation."}), 403

    accepted_count = len(plan.accepted_memberships())
    if accepted_count >= plan.desired_capacity:
        return jsonify({"error": "This group has reached its desired member capacity."}), 400

    new_status = "accepted" if plan.joining_method == "open" else "pending_approval"
    if existing:
        existing.status = new_status
        membership = existing
    else:
        membership = GroupMembership(
            plan_id=plan.id,
            user_id=user.id,
            role="member",
            status=new_status,
        )
        db.session.add(membership)

    db.session.flush()

    milestone_result = None
    if new_status == "accepted":
        if plan.chat:
            db.session.add(Message(
                chat_id=plan.chat.id,
                sender_id=None,
                message_type="system",
                content=f"{user.full_name} joined the group.",
                metadata_json={"event": "member_joined", "user_id": user.id},
            ))
        notify_user(
            user_id=plan.host_id,
            title=f"New Member Joined: {plan.title}",
            body=f"{user.full_name} joined your group.",
            kind="group",
            link_path=f"/plans/{plan.id}",
        )
        db.session.commit()
        milestone_result = evaluate_group_milestone(plan.id)
    else:
        notify_user(
            user_id=plan.host_id,
            title=f"Join Request: {plan.title}",
            body=f"{user.full_name} requested to join your group.",
            kind="join_request",
            link_path=f"/plans/{plan.id}",
        )
        db.session.commit()

    return jsonify({
        "membership": membership.to_dict(),
        "plan": plan.to_dict(current_user_id=user.id),
        "milestone_evaluation": milestone_result,
    }), 201


@plans_bp.route("/<int:plan_id>/requests/<int:membership_id>/decide", methods=["POST"])
@require_eligible_member
def decide_join_request(plan_id, membership_id):
    user = get_current_user()
    plan = Plan.query.get_or_404(plan_id)
    if plan.host_id != user.id and user.role != "admin":
        return jsonify({"error": "Only the host can approve or reject join requests."}), 403

    data = request.get_json(silent=True) or {}
    decision = (data.get("decision") or "").strip().lower()
    if decision not in {"approve", "reject"}:
        return jsonify({"error": "Decision must be 'approve' or 'reject'."}), 400

    membership = GroupMembership.query.filter_by(id=membership_id, plan_id=plan.id).first_or_404()
    if membership.status != "pending_approval":
        return jsonify({"error": "Membership request is not pending approval."}), 400

    milestone_result = None
    if decision == "approve":
        if len(plan.accepted_memberships()) >= plan.desired_capacity:
            return jsonify({"error": "Group capacity is already full."}), 400
        membership.status = "accepted"
        if plan.chat:
            db.session.add(Message(
                chat_id=plan.chat.id,
                sender_id=None,
                message_type="system",
                content=f"{membership.user.full_name} was approved by host and joined the group chat.",
                metadata_json={"event": "member_approved", "user_id": membership.user_id},
            ))
        notify_user(
            user_id=membership.user_id,
            title=f"Request Approved: {plan.title}",
            body="You now have access to the group chat and coordination details.",
            kind="group",
            link_path=f"/chat/{plan.chat.id if plan.chat else ''}",
        )
        db.session.commit()
        milestone_result = evaluate_group_milestone(plan.id)
    else:
        membership.status = "rejected"
        notify_user(
            user_id=membership.user_id,
            title=f"Request Update: {plan.title}",
            body="Your join request was not approved by the host.",
            kind="group",
            link_path="/plans",
        )
        db.session.commit()

    return jsonify({
        "membership": membership.to_dict(),
        "plan": plan.to_dict(current_user_id=user.id),
        "milestone_evaluation": milestone_result,
    })


@plans_bp.route("/<int:plan_id>/members/<int:member_user_id>/remove", methods=["POST"])
@require_auth
def remove_member(plan_id, member_user_id):
    user = get_current_user()
    plan = Plan.query.get_or_404(plan_id)
    if plan.host_id != user.id and user.role != "admin":
        return jsonify({"error": "Only the host or admin can remove members."}), 403
    if member_user_id == plan.host_id:
        return jsonify({"error": "Host cannot be removed from their own plan."}), 400

    membership = GroupMembership.query.filter_by(plan_id=plan.id, user_id=member_user_id).first_or_404()
    membership.status = "removed"

    if plan.chat:
        db.session.add(Message(
            chat_id=plan.chat.id,
            sender_id=None,
            message_type="system",
            content=f"{membership.user.full_name} was removed from the group.",
            metadata_json={"event": "member_removed", "user_id": member_user_id},
        ))
    notify_user(
        user_id=member_user_id,
        title=f"Removed from Group: {plan.title}",
        body="You were removed from this group and no longer have chat access.",
        kind="safety",
        link_path="/plans",
    )
    record_audit(
        action="group_member_removed",
        entity_type="plan",
        entity_id=plan.id,
        actor_id=user.id,
        actor_role=user.role,
        details={"removed_user_id": member_user_id},
    )
    db.session.commit()
    return jsonify({"plan": plan.to_dict(current_user_id=user.id)})


@plans_bp.route("/<int:plan_id>/withdraw", methods=["POST"])
@require_auth
def withdraw_request(plan_id):
    user = get_current_user()
    plan = Plan.query.get_or_404(plan_id)
    membership = GroupMembership.query.filter_by(plan_id=plan.id, user_id=user.id).first()
    if not membership or membership.status not in {"pending_approval", "accepted"}:
        return jsonify({"error": "No active membership or pending request found to withdraw/leave."}), 400
    if membership.role == "host":
        return jsonify({"error": "Host cannot withdraw; use Cancel Group instead."}), 400

    was_accepted = membership.status == "accepted"
    membership.status = "withdrawn" if not was_accepted else "left"
    if was_accepted and plan.chat:
        db.session.add(Message(
            chat_id=plan.chat.id,
            sender_id=None,
            message_type="system",
            content=f"{user.full_name} left the group.",
            metadata_json={"event": "member_left", "user_id": user.id},
        ))
    db.session.commit()
    return jsonify({"membership": membership.to_dict(), "plan": plan.to_dict(current_user_id=user.id)})


@plans_bp.route("/<int:plan_id>/attendance", methods=["GET", "POST"])
@require_auth
def plan_attendance(plan_id):
    user = get_current_user()
    plan = Plan.query.get_or_404(plan_id)
    if request.method == "GET":
        rows = GroupAttendance.query.filter_by(plan_id=plan.id).all()
        return jsonify({"attendance": [r.to_dict() for r in rows]})

    membership = GroupMembership.query.filter_by(plan_id=plan.id, user_id=user.id, status="accepted").first()
    if not membership:
        return jsonify({"error": "Only accepted members can confirm attendance."}), 403

    data = request.get_json(silent=True) or {}
    status = (data.get("status") or "going").strip().lower()
    if status not in {"going", "maybe", "not_going"}:
        return jsonify({"error": "Status must be going, maybe, or not_going."}), 400

    row = GroupAttendance.query.filter_by(plan_id=plan.id, user_id=user.id).first()
    if not row:
        row = GroupAttendance(plan_id=plan.id, user_id=user.id, status=status, note=(data.get("note") or "").strip())
        db.session.add(row)
    else:
        row.status = status
        if "note" in data:
            row.note = (data.get("note") or "").strip()

    db.session.commit()
    all_rows = GroupAttendance.query.filter_by(plan_id=plan.id).all()
    return jsonify({"my_attendance": row.to_dict(), "attendance": [r.to_dict() for r in all_rows]})
