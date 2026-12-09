from flask import Blueprint, request, jsonify
from extensions import db
from models import Plan, GroupMembership, Chat, Message, UserBlock
from services.auth_service import require_auth, require_eligible_member, get_current_user
from services.audit_service import record_audit, notify_user
from services.reward_service import evaluate_group_milestone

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
    group_size = request.args.get("group_size", type=int)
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

    plans = query.order_by(Plan.event_date.asc(), Plan.created_at.desc()).all()
    blocked_ids = _blocked_user_ids(user.id) if user else set()

    results = []
    for p in plans:
        if p.host_id in blocked_ids:
            continue
        if q and q not in p.title.lower() and q not in p.description.lower() and q not in p.meeting_area.lower():
            continue
        if time_filter:
            hour = int(p.start_time.split(":")[0]) if ":" in p.start_time else 20
            if time_filter == "evening" and not (17 <= hour < 21):
                continue
            if time_filter == "late_night" and not (hour >= 21 or hour < 4):
                continue
        if interest:
            prefs = [str(x).lower() for x in (p.member_preferences or {}).get("interests", [])]
            host_interests = [str(x).lower() for x in (p.host.interests or [])] if p.host else []
            if interest not in prefs and interest not in host_interests and interest not in p.activity_type.lower():
                continue
        results.append(p.to_dict(current_user_id=user.id if user else None))

    return jsonify({"plans": results})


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
    joining_method = (data.get("joining_method") or "open").strip()
    visibility = (data.get("visibility") or "verified_only").strip()
    member_preferences = data.get("member_preferences") or {}

    if not all([title, activity_type, description, event_date, start_time, meeting_area]):
        return jsonify({"error": "All plan fields (title, activity, description, date, time, area) are required."}), 400
    if desired_capacity < 2 or desired_capacity > 25:
        return jsonify({"error": "Group capacity must be between 2 and 25 members (supports 2–9 active groups & 10+ milestones)."}), 400
    if joining_method not in {"open", "host_approval"}:
        return jsonify({"error": "Invalid joining_method."}), 400
    if visibility not in {"public", "verified_only"}:
        return jsonify({"error": "Invalid visibility."}), 400

    plan = Plan(
        host_id=user.id,
        title=title,
        activity_type=activity_type,
        description=description,
        event_date=event_date,
        start_time=start_time,
        meeting_area=meeting_area,
        desired_capacity=desired_capacity,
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
@require_auth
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

    accepted_members = [
        m.to_dict() for m in plan.memberships if m.status == "accepted"
    ]
    pending_requests = []
    if user and (user.id == plan.host_id or user.role == "admin"):
        pending_requests = [
            m.to_dict() for m in plan.memberships if m.status == "pending_approval"
        ]

    return jsonify({
        "plan": plan.to_dict(current_user_id=user.id if user else None),
        "members": accepted_members,
        "pending_requests": pending_requests,
        "chat_id": plan.chat.id if plan.chat else None,
    })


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
    for field in ["title", "activity_type", "description", "event_date", "start_time", "meeting_area"]:
        if field in data and str(data[field]).strip():
            setattr(plan, field, str(data[field]).strip())
    if "desired_capacity" in data:
        cap = int(data["desired_capacity"])
        if 2 <= cap <= 25:
            plan.desired_capacity = cap
    if "joining_method" in data and data["joining_method"] in {"open", "host_approval"}:
        plan.joining_method = data["joining_method"]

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


@plans_bp.route("/<int:plan_id>/join", methods=["POST"])
@require_eligible_member
def join_plan(plan_id):
    user = get_current_user()
    plan = Plan.query.get_or_404(plan_id)

    if plan.status != "active":
        return jsonify({"error": "This plan is no longer active."}), 400
    if user.id in _blocked_user_ids(plan.host_id):
        return jsonify({"error": "Unable to join this plan due to user block settings."}), 403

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
