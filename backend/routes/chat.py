from flask import Blueprint, request, jsonify, current_app
from flask_socketio import join_room, leave_room, emit
from extensions import db, socketio
from models import Chat, Message, GroupMembership, Plan, UserBlock
from services.auth_service import (
    require_auth,
    get_current_user,
    decode_access_token,
    check_rate_limit,
)
from models import User

chat_bp = Blueprint("chat", __name__, url_prefix="/api/chats")


def _assert_accepted_member(plan_id: int, user_id: int):
    membership = GroupMembership.query.filter_by(
        plan_id=plan_id, user_id=user_id, status="accepted"
    ).first()
    return membership


@chat_bp.route("", methods=["GET"])
@require_auth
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
@require_auth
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
    return jsonify({
        "chat_id": chat.id,
        "plan": plan.to_dict(current_user_id=user.id),
        "members": members,
        "messages": messages,
    })


@chat_bp.route("/<int:chat_id>/messages", methods=["POST"])
@require_auth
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
