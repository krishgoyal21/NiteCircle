from flask import Blueprint, request, jsonify, current_app
from flask_socketio import join_room, leave_room, emit
from extensions import db, socketio
from models import (
    Chat,
    Message,
    GroupMembership,
    Plan,
    UserBlock,
    GroupPoll,
    PollOption,
    PollVote,
    GroupAttendance,
    User,
)
from services.auth_service import (
    require_auth,
    require_approved_account,
    get_current_user,
    decode_access_token,
    check_rate_limit,
)

chat_bp = Blueprint("chat", __name__, url_prefix="/api/chats")


def _assert_accepted_member(plan_id: int, user_id: int):
    membership = GroupMembership.query.filter_by(
        plan_id=plan_id, user_id=user_id, status="accepted"
    ).first()
    return membership


@chat_bp.route("", methods=["GET"])
@require_approved_account
def list_my_chats():
    user = get_current_user()
    memberships = GroupMembership.query.filter_by(
        user_id=user.id, status="accepted"
    ).all()
    chats = []
    for m in memberships:
        plan = m.plan
        if not plan or plan.status == "cancelled" or not plan.chat:
            continue
        last_msg = (
            Message.query.filter_by(chat_id=plan.chat.id)
            .order_by(Message.created_at.desc())
            .first()
        )
        chats.append({
            "chat_id": plan.chat.id,
            "plan": plan.to_dict(current_user_id=user.id),
            "last_message": last_msg.to_dict() if last_msg else None,
        })
    return jsonify({"chats": chats})


@chat_bp.route("/<int:chat_id>", methods=["GET"])
@require_approved_account
def get_chat_messages(chat_id):
    user = get_current_user()
    chat = Chat.query.get_or_404(chat_id)
    plan = chat.plan

    # Strict backend enforcement: user cannot access another group's messages by URL/API manipulation
    if user.role != "admin" and not _assert_accepted_member(plan.id, user.id):
        return jsonify({"error": "Forbidden: only accepted members of this group can access its chat."}), 403

    blocked_ids = {
        b.blocked_id
        for b in UserBlock.query.filter_by(blocker_id=user.id).all()
    }
    messages = []
    for msg in chat.messages:
        if msg.sender_id and msg.sender_id in blocked_ids:
            continue
        messages.append(msg.to_dict())

    members = [m.to_dict() for m in plan.memberships if m.status == "accepted"]
    polls = [
        p.to_dict(current_user_id=user.id)
        for p in GroupPoll.query.filter_by(chat_id=chat.id).order_by(GroupPoll.created_at.desc()).all()
    ]
    attendance = [a.to_dict() for a in GroupAttendance.query.filter_by(plan_id=plan.id).all()]
    return jsonify({
        "chat_id": chat.id,
        "plan": plan.to_dict(current_user_id=user.id),
        "venue": plan.venue.to_dict() if plan.venue else None,
        "members": members,
        "messages": messages,
        "polls": polls,
        "attendance": attendance,
    })


@chat_bp.route("/<int:chat_id>/polls", methods=["POST"])
@require_approved_account
def create_chat_poll(chat_id):
    user = get_current_user()
    chat = Chat.query.get_or_404(chat_id)
    plan = chat.plan
    if not _assert_accepted_member(plan.id, user.id):
        return jsonify({"error": "Forbidden: only accepted group members can create polls."}), 403

    data = request.get_json(silent=True) or {}
    question = (data.get("question") or "").strip()
    poll_type = (data.get("poll_type") or "general").strip()
    raw_options = data.get("options") or []
    options = [str(o).strip() for o in raw_options if str(o).strip()]

    if not question or len(options) < 2:
        return jsonify({"error": "Poll question and at least 2 options are required."}), 400
    if poll_type not in {"general", "venue_vote", "time_vote"}:
        poll_type = "general"

    poll = GroupPoll(
        chat_id=chat.id,
        plan_id=plan.id,
        created_by=user.id,
        question=question,
        poll_type=poll_type,
    )
    db.session.add(poll)
    db.session.flush()
    for opt_label in options[:6]:
        db.session.add(PollOption(poll_id=poll.id, label=opt_label))

    sys_msg = Message(
        chat_id=chat.id,
        sender_id=None,
        message_type="system",
        content=f"{user.full_name} started a poll: \"{question}\"",
        metadata_json={"event": "poll_created", "poll_id": poll.id},
    )
    db.session.add(sys_msg)
    db.session.commit()

    poll_payload = poll.to_dict(current_user_id=user.id)
    socketio.emit("poll_updated", poll_payload, room=f"chat_{chat.id}")
    socketio.emit("new_message", sys_msg.to_dict(), room=f"chat_{chat.id}")
    return jsonify({"poll": poll_payload}), 201


@chat_bp.route("/<int:chat_id>/polls/<int:poll_id>/vote", methods=["POST"])
@require_approved_account
def vote_chat_poll(chat_id, poll_id):
    user = get_current_user()
    chat = Chat.query.get_or_404(chat_id)
    if not _assert_accepted_member(chat.plan_id, user.id):
        return jsonify({"error": "Forbidden: only accepted group members can vote."}), 403

    poll = GroupPoll.query.filter_by(id=poll_id, chat_id=chat.id).first_or_404()
    data = request.get_json(silent=True) or {}
    option_id = data.get("option_id")
    option = PollOption.query.filter_by(id=option_id, poll_id=poll.id).first_or_404()

    existing = PollVote.query.filter_by(poll_id=poll.id, user_id=user.id).first()
    if existing:
        existing.option_id = option.id
    else:
        db.session.add(PollVote(poll_id=poll.id, option_id=option.id, user_id=user.id))

    db.session.commit()
    poll_payload = poll.to_dict(current_user_id=user.id)
    socketio.emit("poll_updated", poll_payload, room=f"chat_{chat.id}")
    return jsonify({"poll": poll_payload})


@chat_bp.route("/<int:chat_id>/messages", methods=["POST"])
@require_approved_account
def post_chat_message(chat_id):
    user = get_current_user()
    chat = Chat.query.get_or_404(chat_id)
    plan = chat.plan

    if not _assert_accepted_member(plan.id, user.id):
        return jsonify({"error": "Forbidden: only accepted group members can send messages."}), 403
    if plan.status == "cancelled":
        return jsonify({"error": "Cannot send messages to a cancelled plan."}), 400

    limit = int(current_app.config.get("CHAT_RATE_LIMIT_PER_MIN", 30))
    if not check_rate_limit(f"chat:{user.id}:{chat_id}", limit, 60):
        return jsonify({"error": "Slow down! Message rate limit exceeded."}), 429

    data = request.get_json(silent=True) or {}
    content = (data.get("content") or "").strip()
    if not content:
        return jsonify({"error": "Message content cannot be empty."}), 400
    if len(content) > 1500:
        return jsonify({"error": "Message exceeds maximum length (1500 characters)."}), 400

    msg = Message(
        chat_id=chat.id,
        sender_id=user.id,
        message_type="user",
        content=content,
    )
    db.session.add(msg)
    db.session.commit()

    payload = msg.to_dict()
    socketio.emit("new_message", payload, room=f"chat_{chat.id}")
    return jsonify({"message": payload}), 201


@socketio.on("join_chat")
def handle_join_chat(data):
    token = (data or {}).get("token")
    chat_id = (data or {}).get("chat_id")
    if not token or not chat_id:
        return
    payload = decode_access_token(token)
    if not payload:
        return
    user = User.query.get(int(payload["sub"]))
    chat = Chat.query.get(int(chat_id))
    if not user or not chat:
        return
    if user.role == "admin" or _assert_accepted_member(chat.plan_id, user.id):
        join_room(f"chat_{chat.id}")
        emit("chat_joined", {"chat_id": chat.id})


@socketio.on("leave_chat")
def handle_leave_chat(data):
    chat_id = (data or {}).get("chat_id")
    if chat_id:
        leave_room(f"chat_{chat_id}")
