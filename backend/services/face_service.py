"""Biometric face deduplication & 36-hour deleted-account cooldown helpers."""
import hashlib
import math
from datetime import datetime, timedelta, timezone
from typing import Optional

from models import User, Verification

RE_REGISTER_COOLDOWN_HOURS = 36
FACE_SIMILARITY_THRESHOLD = 0.85


def _utcnow_naive() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def compute_photo_sha256(raw_bytes: bytes) -> str:
    return hashlib.sha256(raw_bytes).hexdigest()


def normalize_face_descriptor(raw) -> Optional[list[float]]:
    """Validate and L2-normalize a numeric facial descriptor vector sent by MediaPipe BlazeFace."""
    if not isinstance(raw, list) or len(raw) < 32 or len(raw) > 512:
        return None
    cleaned: list[float] = []
    for item in raw:
        try:
            val = float(item)
        except (TypeError, ValueError):
            return None
        if not math.isfinite(val):
            return None
        cleaned.append(val)

    norm = math.sqrt(sum(v * v for v in cleaned))
    if norm < 1e-6:
        return None
    return [round(v / norm, 6) for v in cleaned]


def cosine_similarity(vec_a: list[float], vec_b: list[float]) -> float:
    if not vec_a or not vec_b or len(vec_a) != len(vec_b):
        return 0.0
    dot = sum(a * b for a, b in zip(vec_a, vec_b))
    na = math.sqrt(sum(a * a for a in vec_a))
    nb = math.sqrt(sum(b * b for b in vec_b))
    if na < 1e-9 or nb < 1e-9:
        return 0.0
    return dot / (na * nb)


def get_deletion_cooldown_remaining(user: User, now: Optional[datetime] = None) -> tuple[bool, int, int]:
    """Return (is_blocked, hours_left, mins_left) for the 36-hour post-deletion cooldown."""
    if not user or user.account_status != "deleted":
        return False, 0, 0
    now_dt = now or _utcnow_naive()
    deleted_ts = user.deleted_at or user.updated_at or user.created_at
    if not deleted_ts:
        return False, 0, 0
    unlock_at = deleted_ts + timedelta(hours=RE_REGISTER_COOLDOWN_HOURS)
    if now_dt >= unlock_at:
        return False, 0, 0
    remaining_secs = int((unlock_at - now_dt).total_seconds())
    hours_left = remaining_secs // 3600
    mins_left = max(1, (remaining_secs % 3600 + 59) // 60)
    if mins_left == 60:
        hours_left += 1
        mins_left = 0
    return True, hours_left, mins_left


def format_cooldown_message(hours_left: int, mins_left: int) -> str:
    return (
        f"Deleted accounts can create a new account only after {RE_REGISTER_COOLDOWN_HOURS} hours "
        f"({hours_left}h {mins_left}m remaining)."
    )


def archive_expired_deleted_user(old_user: User, email: str = "", phone: str = "") -> None:
    """Release unique email/phone/face slots once a deleted account passes the 36h cooldown."""
    ts_suffix = int(datetime.now(timezone.utc).timestamp())
    if email and old_user.email == email:
        old_user.email = f"deleted_{old_user.id}_{ts_suffix}_{old_user.email}"[:180]
    elif not old_user.email.startswith("deleted_"):
        old_user.email = f"deleted_{old_user.id}_{ts_suffix}_{old_user.email}"[:180]

    if phone and old_user.phone == phone:
        old_user.phone = f"del_{old_user.id}_{ts_suffix}"[:24]
    elif not old_user.phone.startswith("del_"):
        old_user.phone = f"del_{old_user.id}_{ts_suffix}"[:24]

    if old_user.verification:
        old_user.verification.face_photo_hash = None
        old_user.verification.face_descriptor = None


def find_duplicate_face(
    face_hash: str,
    face_descriptor: Optional[list[float]],
    exclude_user_id: Optional[int] = None,
) -> tuple[Optional[Verification], Optional[str], int, int]:
    """
    Check if a face already belongs to an active/pending/suspended account or a recently deleted (<36h) account.
    Returns (matching_verification, match_reason, hours_left, mins_left).
      match_reason: 'duplicate_account' | 'cooldown' | None
    """
    q = Verification.query.join(User, Verification.user_id == User.id)
    if exclude_user_id is not None:
        q = q.filter(Verification.user_id != exclude_user_id)

    now_dt = _utcnow_naive()
    for verif in q.all():
        owner = verif.user
        if not owner:
            continue

        matched = False
        if face_hash and verif.face_photo_hash and verif.face_photo_hash == face_hash:
            matched = True
        elif face_descriptor and verif.face_descriptor:
            sim = cosine_similarity(face_descriptor, verif.face_descriptor)
            if sim >= FACE_SIMILARITY_THRESHOLD:
                matched = True

        if not matched:
            continue

        if owner.account_status == "deleted":
            blocked, hrs, mins = get_deletion_cooldown_remaining(owner, now_dt)
            if blocked:
                return verif, "cooldown", hrs, mins
            # Past 36h cooldown -> allow this old deleted face slot to be cleared
            continue

        return verif, "duplicate_account", 0, 0

    return None, None, 0, 0
