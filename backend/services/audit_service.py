from flask import request, has_request_context
from extensions import db
from models import AuditLog, Notification


def record_audit(
    action: str,
    entity_type: str,
    entity_id,
    actor_id=None,
    actor_role: str = "system",
    details: dict = None,
):
    ip = ""
    if has_request_context():
        ip = request.remote_addr or ""
    log = AuditLog(
        actor_id=actor_id,
        actor_role=actor_role,
        action=action,
        entity_type=entity_type,
        entity_id=str(entity_id),
        details=details or {},
        ip_address=ip,
    )
    db.session.add(log)
    return log


def notify_user(
    user_id: int,
    title: str,
    body: str,
    kind: str = "info",
    link_path: str = "",
):
    notif = Notification(
        user_id=user_id,
        kind=kind,
        title=title,
        body=body,
        link_path=link_path,
    )
    db.session.add(notif)
    return notif
