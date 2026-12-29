from datetime import datetime, timezone
from decimal import Decimal
import uuid
from sqlalchemy.dialects.mysql import MEDIUMTEXT
from werkzeug.security import generate_password_hash, check_password_hash
from extensions import db


def utcnow():
    return datetime.now(timezone.utc).replace(tzinfo=None)


def new_uid(prefix="NC"):
    return f"{prefix}-{uuid.uuid4().hex[:12].upper()}"


class User(db.Model):
    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True)
    public_id = db.Column(db.String(32), unique=True, nullable=False, default=lambda: new_uid("USR"))
    username = db.Column(db.String(64), unique=True, nullable=True, index=True)
    full_name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(180), unique=True, nullable=False, index=True)
    phone = db.Column(db.String(24), unique=True, nullable=False, index=True)
    password_hash = db.Column(db.String(256), nullable=False)

    date_of_birth = db.Column(db.Date, nullable=True)
    bio = db.Column(db.Text, default="")
    city_area = db.Column(db.String(80), default="Hauz Khas, New Delhi")
    gender = db.Column(db.String(40), default="")
    avatar_url = db.Column(db.Text().with_variant(MEDIUMTEXT(), "mysql"), default="")
    interests = db.Column(db.JSON, default=list)
    preferences = db.Column(db.JSON, default=dict)
    nightlife_preferences = db.Column(
        db.JSON,
        default=lambda: {
            "music_genres": [],
            "venue_types": [],
            "budget_per_night_inr": 2000,
            "preferred_group_size": "5-8",
            "social_style": "Social & Outgoing",
            "availability": "Weekend",
            "preferred_areas": ["Hauz Khas", "Connaught Place"],
        },
    )
    notification_settings = db.Column(
        db.JSON,
        default=lambda: {
            "in_app": True,
            "email": True,
            "sms": False,
            "recommendations": True,
            "group_updates": True,
            "offers": True,
        },
    )

    # Roles: member | host | venue_partner | admin
    role = db.Column(db.String(32), nullable=False, default="member", index=True)
    otp_verified = db.Column(db.Boolean, default=False, nullable=False)
    terms_accepted = db.Column(db.Boolean, default=False, nullable=False)
    privacy_accepted = db.Column(db.Boolean, default=False, nullable=False)
    consent_timestamp = db.Column(db.DateTime, nullable=True)

    # Account lifecycle: active | suspended | deletion_requested | deleted
    account_status = db.Column(db.String(32), nullable=False, default="active", index=True)
    deleted_at = db.Column(db.DateTime, nullable=True)
    privacy_settings = db.Column(
        db.JSON,
        default=lambda: {
            "show_age": True,
            "show_city_area": True,
            "show_interests": True,
            "show_joined_groups": True,
            "allow_group_invites": True,
        },
    )

    # Risk / Anti-fraud & Session signals
    device_fingerprint = db.Column(db.String(128), default="")
    signup_ip = db.Column(db.String(64), default="")
    last_login_ip = db.Column(db.String(64), default="")
    last_login_at = db.Column(db.DateTime, nullable=True)
    risk_score = db.Column(db.Integer, default=0, nullable=False)
    risk_signals = db.Column(db.JSON, default=list)
    is_flagged = db.Column(db.Boolean, default=False, nullable=False)
    is_demo_data = db.Column(db.Boolean, default=False, nullable=False)

    created_at = db.Column(db.DateTime, default=utcnow, nullable=False)
    updated_at = db.Column(db.DateTime, default=utcnow, onupdate=utcnow, nullable=False)

    verification = db.relationship(
        "Verification",
        foreign_keys="Verification.user_id",
        back_populates="user",
        uselist=False,
        cascade="all, delete-orphan",
    )
    payments = db.relationship(
        "RegistrationPayment",
        back_populates="user",
        order_by="RegistrationPayment.created_at.desc()",
        cascade="all, delete-orphan",
    )

    def set_password(self, raw_password: str):
        self.password_hash = generate_password_hash(raw_password)

    def check_password(self, raw_password: str) -> bool:
        return check_password_hash(self.password_hash, raw_password)

    @property
    def is_kyc_approved(self) -> bool:
        return bool(self.verification and self.verification.status == "approved")

    @property
    def is_registration_paid(self) -> bool:
        return any(p.status == "paid" for p in self.payments)

    @property
    def is_eligible_member(self) -> bool:
        return (
            self.account_status == "active"
            and self.otp_verified
            and self.is_kyc_approved
            and self.is_registration_paid
        )

    @property
    def age_years(self):
        if not self.date_of_birth:
            return None
        today = datetime.now(timezone.utc).date()
        return today.year - self.date_of_birth.year - (
            (today.month, today.day) < (self.date_of_birth.month, self.date_of_birth.day)
        )

    @property
    def profile_photos(self) -> list:
        raw = (self.preferences or {}).get("profile_photos") or []
        return [str(p) for p in raw if isinstance(p, str) and p.strip()][:6]

    @property
    def profile_completion(self) -> dict:
        area_done = bool((self.city_area or "").strip())
        bio_done = len((self.bio or "").strip()) >= 10
        photos_done = len(self.profile_photos) >= 1
        interests_done = len(self.interests or []) >= 2
        prefs = self.nightlife_preferences or {}
        nightlife_done = bool(prefs.get("music_genres")) and bool(prefs.get("venue_types"))

        items = [
            {"key": "city_area", "label": "Delhi NCR Area", "weight": 20, "completed": area_done},
            {"key": "bio", "label": "Short Bio", "weight": 20, "completed": bio_done},
            {"key": "photos", "label": "Profile Photos", "weight": 25, "completed": photos_done},
            {"key": "interests", "label": "Social Interests", "weight": 15, "completed": interests_done},
            {"key": "nightlife_preferences", "label": "Nightlife Vibe", "weight": 20, "completed": nightlife_done},
        ]
        pct = sum(item["weight"] for item in items if item["completed"])
        display_name = (self.username or self.full_name or "Friend").strip()
        greeting = (
            f"Hey There, {display_name}, your profile is now 100% completed!"
            if pct >= 100
            else ""
        )
        return {
            "percentage": pct,
            "is_complete": pct >= 100,
            "greeting": greeting,
            "photo_count": len(self.profile_photos),
            "items": items,
        }

    def to_public_dict(self):
        """Safe member profile for other members/hosts. NEVER exposes gov ID, DOB, email, phone, or payment info."""
        privacy = self.privacy_settings or {}
        prefs = self.nightlife_preferences or self.preferences or {}
        return {
            "id": self.id,
            "public_id": self.public_id,
            "full_name": self.full_name,
            "age": self.age_years if privacy.get("show_age", True) else None,
            "bio": self.bio,
            "city_area": (self.city_area or "Delhi NCR") if privacy.get("show_city_area", True) else "Delhi NCR",
            "avatar_url": self.avatar_url,
            "profile_photos": self.profile_photos,
            "interests": (self.interests or []) if privacy.get("show_interests", True) else [],
            "nightlife_preferences": prefs if privacy.get("show_interests", True) else {},
            "role": self.role,
            "is_verified": self.is_kyc_approved and self.is_registration_paid,
            "verification_badge": "Verified Member" if (self.is_kyc_approved and self.is_registration_paid) else "Pending Verification",
            "is_demo_data": self.is_demo_data,
        }

    def to_self_dict(self):
        """Authenticated user's own account view (still masks raw ID docs)."""
        return {
            **self.to_public_dict(),
            "city_area": self.city_area or "",
            "username": self.username,
            "email": self.email,
            "phone": self.phone,
            "date_of_birth": self.date_of_birth.isoformat() if self.date_of_birth else None,
            "gender": self.gender,
            "preferences": self.preferences or {},
            "profile_photos": self.profile_photos,
            "profile_completion": self.profile_completion,
            "nightlife_preferences": self.nightlife_preferences or self.preferences or {},
            "notification_settings": self.notification_settings or {},
            "otp_verified": self.otp_verified,
            "terms_accepted": self.terms_accepted,
            "privacy_accepted": self.privacy_accepted,
            "account_status": self.account_status,
            "privacy_settings": self.privacy_settings or {},
            "verification_status": self.verification.status if self.verification else "not_started",
            "liveness_passed": self.verification.liveness_passed if self.verification else False,
            "payment_status": "paid" if self.is_registration_paid else (self.payments[0].status if self.payments else "unpaid"),
            "is_eligible_member": self.is_eligible_member,
            "created_at": self.created_at.isoformat(),
        }

    def to_admin_dict(self):
        """Admin operational view (shows verification status, session metadata, cooldown & risk, never raw gov doc images)."""
        cooldown_info = None
        if self.account_status == "deleted":
            from services.face_service import get_deletion_cooldown_remaining
            blocked, hrs, mins = get_deletion_cooldown_remaining(self)
            cooldown_info = {
                "active": blocked,
                "hours_left": hrs,
                "mins_left": mins,
            }
        return {
            **self.to_self_dict(),
            "deleted_at": self.deleted_at.isoformat() if self.deleted_at else None,
            "re_register_cooldown": cooldown_info,
            "risk_score": self.risk_score,
            "risk_signals": self.risk_signals or [],
            "is_flagged": self.is_flagged,
            "signup_ip": self.signup_ip,
            "last_login_ip": self.last_login_ip,
            "last_login_at": self.last_login_at.isoformat() if self.last_login_at else None,
            "device_fingerprint": self.device_fingerprint,
            "verification": self.verification.to_admin_dict() if self.verification else None,
            "latest_payment": self.payments[0].to_dict() if self.payments else None,
        }


class OtpSession(db.Model):
    __tablename__ = "otp_sessions"

    id = db.Column(db.Integer, primary_key=True)
    identifier = db.Column(db.String(180), nullable=False, index=True)
    channel = db.Column(db.String(20), nullable=False)  # sms | email
    code_hash = db.Column(db.String(256), nullable=False)
    provider_name = db.Column(db.String(60), nullable=False, default="sandbox_otp")
    is_sandbox = db.Column(db.Boolean, default=True, nullable=False)
    expires_at = db.Column(db.DateTime, nullable=False)
    attempts = db.Column(db.Integer, default=0, nullable=False)
    verified = db.Column(db.Boolean, default=False, nullable=False)
    created_at = db.Column(db.DateTime, default=utcnow, nullable=False)


class Verification(db.Model):
    __tablename__ = "verifications"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    provider_name = db.Column(db.String(64), nullable=False, default="sandbox_kyc")
    provider_reference_id = db.Column(db.String(128), unique=True, nullable=True)
    document_type = db.Column(db.String(40), nullable=True)  # AADHAAR_REF | PAN_REF | DL_REF | PASSPORT_REF
    id_last_four_masked = db.Column(db.String(16), nullable=True)  # e.g. XXXX-1234
    submitted_dob = db.Column(db.Date, nullable=True)
    document_filename = db.Column(db.String(255), nullable=True)
    document_mime_type = db.Column(db.String(120), nullable=True)
    document_data = db.Column(db.Text().with_variant(MEDIUMTEXT(), "mysql"), nullable=True)
    face_photo_filename = db.Column(db.String(255), nullable=True)
    face_photo_mime_type = db.Column(db.String(120), nullable=True)
    face_photo_data = db.Column(db.Text().with_variant(MEDIUMTEXT(), "mysql"), nullable=True)
    face_photo_hash = db.Column(db.String(64), nullable=True, index=True)
    face_descriptor = db.Column(db.JSON, nullable=True)
    team_email_sent = db.Column(db.Boolean, default=False, nullable=False)
    team_email_sent_at = db.Column(db.DateTime, nullable=True)
    team_email_recipient = db.Column(db.String(180), nullable=True)
    age_verified_18_plus = db.Column(db.Boolean, default=False, nullable=False)
    liveness_passed = db.Column(db.Boolean, default=False, nullable=False)
    identity_match_score = db.Column(db.Float, nullable=True)
    # Statuses: not_started | pending | approved | rejected | manual_review
    status = db.Column(db.String(32), nullable=False, default="not_started", index=True)
    rejection_reason = db.Column(db.String(255), nullable=True)
    review_notes = db.Column(db.Text, nullable=True)
    reviewed_by = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True)
    is_sandbox = db.Column(db.Boolean, default=True, nullable=False)
    submitted_at = db.Column(db.DateTime, nullable=True)
    verified_at = db.Column(db.DateTime, nullable=True)
    created_at = db.Column(db.DateTime, default=utcnow, nullable=False)
    updated_at = db.Column(db.DateTime, default=utcnow, onupdate=utcnow, nullable=False)

    user = db.relationship("User", foreign_keys=[user_id], back_populates="verification")

    def to_status_dict(self):
        return {
            "status": self.status,
            "provider_name": self.provider_name,
            "document_type": self.document_type,
            "id_last_four_masked": self.id_last_four_masked,
            "submitted_dob": self.submitted_dob.isoformat() if self.submitted_dob else None,
            "has_document": bool(self.document_data),
            "document_filename": self.document_filename,
            "has_face_photo": bool(self.face_photo_data),
            "face_photo_filename": self.face_photo_filename,
            "team_email_sent": bool(self.team_email_sent),
            "team_email_recipient": self.team_email_recipient,
            "is_sandbox": self.is_sandbox,
            "age_verified_18_plus": self.age_verified_18_plus,
            "liveness_passed": self.liveness_passed,
            "rejection_reason": self.rejection_reason,
            "submitted_at": self.submitted_at.isoformat() if self.submitted_at else None,
            "verified_at": self.verified_at.isoformat() if self.verified_at else None,
        }

    def to_admin_dict(self):
        return {
            "id": self.id,
            "user_id": self.user_id,
            "provider_name": self.provider_name,
            "provider_reference_id": self.provider_reference_id,
            "document_type": self.document_type,
            "id_last_four_masked": self.id_last_four_masked,
            "submitted_dob": self.submitted_dob.isoformat() if self.submitted_dob else None,
            "has_document": bool(self.document_data),
            "document_filename": self.document_filename,
            "document_mime_type": self.document_mime_type,
            "has_face_photo": bool(self.face_photo_data),
            "face_photo_filename": self.face_photo_filename,
            "face_photo_data": self.face_photo_data,
            "face_photo_hash": (self.face_photo_hash[:12] + "...") if self.face_photo_hash else None,
            "has_face_biometric": bool(self.face_descriptor),
            "team_email_sent": bool(self.team_email_sent),
            "team_email_sent_at": self.team_email_sent_at.isoformat() if self.team_email_sent_at else None,
            "team_email_recipient": self.team_email_recipient,
            "age_verified_18_plus": self.age_verified_18_plus,
            "liveness_passed": self.liveness_passed,
            "identity_match_score": self.identity_match_score,
            "status": self.status,
            "rejection_reason": self.rejection_reason,
            "review_notes": self.review_notes,
            "reviewed_by": self.reviewed_by,
            "is_sandbox": self.is_sandbox,
            "submitted_at": self.submitted_at.isoformat() if self.submitted_at else None,
            "verified_at": self.verified_at.isoformat() if self.verified_at else None,
        }


class RegistrationPayment(db.Model):
    __tablename__ = "registration_payments"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    provider_name = db.Column(db.String(64), nullable=False, default="sandbox_payment")
    provider_order_id = db.Column(db.String(128), unique=True, nullable=False)
    provider_payment_id = db.Column(db.String(128), unique=True, nullable=True)
    amount_inr = db.Column(db.Numeric(10, 2), nullable=False, default=Decimal("99.00"))
    currency = db.Column(db.String(8), nullable=False, default="INR")
    tax_inclusive_note = db.Column(
        db.String(255),
        default="₹99 inclusive of applicable taxes (illustrative GST assumption 18% pending CA/gateway confirmation)",
    )
    # Status: created | pending | paid | failed | refunded
    status = db.Column(db.String(32), nullable=False, default="created", index=True)
    is_sandbox = db.Column(db.Boolean, default=True, nullable=False)
    paid_at = db.Column(db.DateTime, nullable=True)
    created_at = db.Column(db.DateTime, default=utcnow, nullable=False)

    user = db.relationship("User", back_populates="payments")

    def to_dict(self):
        return {
            "id": self.id,
            "user_id": self.user_id,
            "provider_name": self.provider_name,
            "provider_order_id": self.provider_order_id,
            "provider_payment_id": self.provider_payment_id,
            "amount_inr": float(self.amount_inr),
            "currency": self.currency,
            "tax_inclusive_note": self.tax_inclusive_note,
            "status": self.status,
            "is_sandbox": self.is_sandbox,
            "paid_at": self.paid_at.isoformat() if self.paid_at else None,
            "created_at": self.created_at.isoformat(),
        }


class Plan(db.Model):
    __tablename__ = "plans"

    id = db.Column(db.Integer, primary_key=True)
    public_id = db.Column(db.String(32), unique=True, nullable=False, default=lambda: new_uid("PLN"))
    host_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    venue_id = db.Column(db.Integer, db.ForeignKey("venues.id", ondelete="SET NULL"), nullable=True, index=True)
    title = db.Column(db.String(160), nullable=False)
    activity_type = db.Column(db.String(64), nullable=False, index=True)
    description = db.Column(db.Text, nullable=False)
    cover_image_url = db.Column(db.Text().with_variant(MEDIUMTEXT(), "mysql"), default="")
    event_date = db.Column(db.String(20), nullable=False, index=True)  # YYYY-MM-DD
    start_time = db.Column(db.String(20), nullable=False)  # HH:MM
    meeting_area = db.Column(db.String(120), nullable=False, index=True)
    budget_per_person_inr = db.Column(db.Integer, nullable=False, default=1500)
    desired_capacity = db.Column(db.Integer, nullable=False, default=6)
    music_preferences = db.Column(db.JSON, default=list)
    group_rules = db.Column(db.Text, default="Be respectful, verify arrival in group chat, and follow venue dress code.")
    # mixed | women_only | men_only
    access_preference = db.Column(db.String(32), nullable=False, default="mixed", index=True)
    member_preferences = db.Column(db.JSON, default=dict)
    # open | host_approval
    joining_method = db.Column(db.String(32), nullable=False, default="host_approval")
    # public | verified_only | private
    visibility = db.Column(db.String(32), nullable=False, default="public")
    # active | closed | cancelled | completed
    status = db.Column(db.String(32), nullable=False, default="active", index=True)
    is_closed = db.Column(db.Boolean, default=False, nullable=False)
    milestone_achieved = db.Column(db.Boolean, default=False, nullable=False)
    milestone_achieved_at = db.Column(db.DateTime, nullable=True)
    is_demo_data = db.Column(db.Boolean, default=False, nullable=False)

    created_at = db.Column(db.DateTime, default=utcnow, nullable=False)
    updated_at = db.Column(db.DateTime, default=utcnow, onupdate=utcnow, nullable=False)

    host = db.relationship("User", foreign_keys=[host_id])
    venue = db.relationship("Venue", foreign_keys=[venue_id])
    memberships = db.relationship(
        "GroupMembership",
        back_populates="plan",
        cascade="all, delete-orphan",
    )
    chat = db.relationship(
        "Chat",
        back_populates="plan",
        uselist=False,
        cascade="all, delete-orphan",
    )

    def accepted_memberships(self):
        return [m for m in self.memberships if m.status == "accepted"]

    def to_dict(self, current_user_id=None):
        accepted = self.accepted_memberships()
        user_membership = None
        if current_user_id:
            for m in self.memberships:
                if m.user_id == current_user_id:
                    user_membership = m.status
                    break
        pending_count = sum(1 for m in self.memberships if m.status == "pending_approval")
        available_seats = max(0, self.desired_capacity - len(accepted))
        return {
            "id": self.id,
            "public_id": self.public_id,
            "host_id": self.host_id,
            "host": self.host.to_public_dict() if self.host else None,
            "venue_id": self.venue_id,
            "venue_name": self.venue.name if self.venue else None,
            "title": self.title,
            "activity_type": self.activity_type,
            "description": self.description,
            "cover_image_url": self.cover_image_url,
            "event_date": self.event_date,
            "start_time": self.start_time,
            "meeting_area": self.meeting_area,
            "budget_per_person_inr": self.budget_per_person_inr,
            "desired_capacity": self.desired_capacity,
            "current_member_count": len(accepted),
            "available_seats": available_seats,
            "pending_request_count": pending_count,
            "music_preferences": self.music_preferences or [],
            "group_rules": self.group_rules or "",
            "access_preference": self.access_preference or "mixed",
            "member_preferences": self.member_preferences or {},
            "joining_method": self.joining_method,
            "visibility": self.visibility,
            "status": self.status,
            "is_closed": bool(self.is_closed or self.status == "closed"),
            "milestone_achieved": self.milestone_achieved,
            "milestone_achieved_at": self.milestone_achieved_at.isoformat() if self.milestone_achieved_at else None,
            "my_membership_status": user_membership,
            "is_host": current_user_id == self.host_id if current_user_id else False,
            "is_demo_data": self.is_demo_data,
            "created_at": self.created_at.isoformat(),
        }


class GroupMembership(db.Model):
    __tablename__ = "group_memberships"
    __table_args__ = (
        db.UniqueConstraint("plan_id", "user_id", name="uq_plan_user_membership"),
    )

    id = db.Column(db.Integer, primary_key=True)
    plan_id = db.Column(db.Integer, db.ForeignKey("plans.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    role = db.Column(db.String(24), nullable=False, default="member")  # host | member
    # pending_approval | accepted | rejected | removed | left
    status = db.Column(db.String(32), nullable=False, default="accepted", index=True)
    joined_at = db.Column(db.DateTime, default=utcnow, nullable=False)
    updated_at = db.Column(db.DateTime, default=utcnow, onupdate=utcnow, nullable=False)

    plan = db.relationship("Plan", back_populates="memberships")
    user = db.relationship("User")

    def to_dict(self):
        return {
            "id": self.id,
            "plan_id": self.plan_id,
            "user_id": self.user_id,
            "role": self.role,
            "status": self.status,
            "user": self.user.to_public_dict() if self.user else None,
            "joined_at": self.joined_at.isoformat(),
        }


class Chat(db.Model):
    __tablename__ = "chats"

    id = db.Column(db.Integer, primary_key=True)
    plan_id = db.Column(db.Integer, db.ForeignKey("plans.id", ondelete="CASCADE"), unique=True, nullable=False)
    created_at = db.Column(db.DateTime, default=utcnow, nullable=False)

    plan = db.relationship("Plan", back_populates="chat")
    messages = db.relationship(
        "Message",
        back_populates="chat",
        order_by="Message.created_at.asc()",
        cascade="all, delete-orphan",
    )


class Message(db.Model):
    __tablename__ = "messages"

    id = db.Column(db.Integer, primary_key=True)
    chat_id = db.Column(db.Integer, db.ForeignKey("chats.id", ondelete="CASCADE"), nullable=False, index=True)
    sender_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    message_type = db.Column(db.String(24), nullable=False, default="user")  # user | system
    content = db.Column(db.Text, nullable=False)
    metadata_json = db.Column(db.JSON, default=dict)
    created_at = db.Column(db.DateTime, default=utcnow, nullable=False, index=True)

    chat = db.relationship("Chat", back_populates="messages")
    sender = db.relationship("User")

    def to_dict(self):
        return {
            "id": self.id,
            "chat_id": self.chat_id,
            "sender_id": self.sender_id,
            "sender": self.sender.to_public_dict() if self.sender else None,
            "message_type": self.message_type,
            "content": self.content,
            "metadata": self.metadata_json or {},
            "created_at": self.created_at.isoformat(),
        }


class MilestoneSnapshot(db.Model):
    """Snapshots the exact first N unique eligible members when a group hits the 10-member milestone."""

    __tablename__ = "milestone_snapshots"

    id = db.Column(db.Integer, primary_key=True)
    plan_id = db.Column(db.Integer, db.ForeignKey("plans.id", ondelete="CASCADE"), unique=True, nullable=False)
    eligible_user_ids = db.Column(db.JSON, nullable=False)  # Exact list of 10 snapshotted user IDs
    required_count = db.Column(db.Integer, nullable=False, default=10)
    reconciled_count = db.Column(db.Integer, nullable=False, default=0)
    status = db.Column(db.String(32), nullable=False, default="processing")  # processing | completed | partial_retry
    audit_reference = db.Column(db.String(64), unique=True, nullable=False, default=lambda: new_uid("MIL"))
    created_at = db.Column(db.DateTime, default=utcnow, nullable=False)
    completed_at = db.Column(db.DateTime, nullable=True)


class UserRewardClaim(db.Model):
    """Database-level enforcement guaranteeing each user can claim the one-time registration reward only ONCE."""

    __tablename__ = "user_reward_claims"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    plan_id = db.Column(db.Integer, db.ForeignKey("plans.id", ondelete="CASCADE"), nullable=False)
    idempotency_key = db.Column(db.String(128), unique=True, nullable=False)
    created_at = db.Column(db.DateTime, default=utcnow, nullable=False)


class RewardLedger(db.Model):
    __tablename__ = "reward_ledger"

    id = db.Column(db.Integer, primary_key=True)
    ledger_uid = db.Column(db.String(40), unique=True, nullable=False, default=lambda: new_uid("LED"))
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    group_id = db.Column(db.Integer, db.ForeignKey("plans.id", ondelete="SET NULL"), nullable=True, index=True)
    amount_inr = db.Column(db.Numeric(10, 2), nullable=False, default=Decimal("29.70"))
    # milestone_cashback | redemption | reversal | expiry
    transaction_type = db.Column(db.String(32), nullable=False, default="milestone_cashback", index=True)
    # pending | credited | failed | reversed | expired | redeemed
    status = db.Column(db.String(32), nullable=False, default="pending", index=True)
    idempotency_key = db.Column(db.String(128), unique=True, nullable=False)
    redemption_reference = db.Column(db.String(128), nullable=True)
    eligibility_snapshot = db.Column(db.JSON, default=dict)
    failure_reason = db.Column(db.String(255), nullable=True)
    retry_count = db.Column(db.Integer, default=0, nullable=False)
    audit_reference = db.Column(db.String(64), nullable=False, default=lambda: new_uid("AUD"))
    is_demo_data = db.Column(db.Boolean, default=False, nullable=False)
    created_at = db.Column(db.DateTime, default=utcnow, nullable=False)
    updated_at = db.Column(db.DateTime, default=utcnow, onupdate=utcnow, nullable=False)

    user = db.relationship("User")
    plan = db.relationship("Plan")

    def to_dict(self):
        return {
            "id": self.id,
            "ledger_uid": self.ledger_uid,
            "user_id": self.user_id,
            "user_name": self.user.full_name if self.user else None,
            "group_id": self.group_id,
            "group_title": self.plan.title if self.plan else None,
            "amount_inr": float(self.amount_inr),
            "transaction_type": self.transaction_type,
            "status": self.status,
            "idempotency_key": self.idempotency_key,
            "redemption_reference": self.redemption_reference,
            "eligibility_snapshot": self.eligibility_snapshot or {},
            "failure_reason": self.failure_reason,
            "retry_count": self.retry_count,
            "audit_reference": self.audit_reference,
            "is_demo_data": self.is_demo_data,
            "created_at": self.created_at.isoformat(),
            "updated_at": self.updated_at.isoformat(),
        }


class Venue(db.Model):
    __tablename__ = "venues"

    id = db.Column(db.Integer, primary_key=True)
    partner_user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    name = db.Column(db.String(160), nullable=False)
    slug = db.Column(db.String(180), unique=True, nullable=False)
    area = db.Column(db.String(120), nullable=False, index=True)
    address = db.Column(db.String(300), nullable=False)
    category = db.Column(db.String(64), nullable=False, default="Lounges", index=True)
    description = db.Column(db.Text, nullable=False)
    gallery_urls = db.Column(db.JSON, default=list)
    ambience_tags = db.Column(db.JSON, default=list)
    activity_tags = db.Column(db.JSON, default=list)
    music_genres = db.Column(db.JSON, default=list)
    operating_hours = db.Column(db.JSON, default=dict)
    hours_verified = db.Column(db.Boolean, default=False, nullable=False)
    last_hours_verified_at = db.Column(db.DateTime, nullable=True)
    last_entry_time = db.Column(db.String(40), nullable=True)
    age_restriction = db.Column(db.String(64), default="21+ / 25+ as per Delhi NCR Excise norms")
    dress_code = db.Column(db.String(120), default="Smart Casual")
    entry_cover_info = db.Column(db.String(160), default="")
    price_band = db.Column(db.String(60), default="₹₹₹")
    group_suitability = db.Column(db.String(120), default="Groups of 4–12")
    contact_phone = db.Column(db.String(40), default="")
    booking_url = db.Column(db.String(300), default="")
    map_lat = db.Column(db.Float, nullable=True)
    map_lng = db.Column(db.Float, nullable=True)
    map_url = db.Column(db.String(400), default="")
    # general_info | pending_partner | verified_partner | suspended
    partner_status = db.Column(db.String(32), nullable=False, default="general_info", index=True)
    is_late_night = db.Column(db.Boolean, default=False, nullable=False)
    is_demo_data = db.Column(db.Boolean, default=False, nullable=False)
    created_at = db.Column(db.DateTime, default=utcnow, nullable=False)
    updated_at = db.Column(db.DateTime, default=utcnow, onupdate=utcnow, nullable=False)

    partner_user = db.relationship("User")
    agreement = db.relationship(
        "VenuePartnershipAgreement",
        back_populates="venue",
        uselist=False,
        cascade="all, delete-orphan",
    )
    offers = db.relationship(
        "Offer",
        back_populates="venue",
        cascade="all, delete-orphan",
    )
    reviews = db.relationship(
        "VenueReview",
        back_populates="venue",
        cascade="all, delete-orphan",
        order_by="VenueReview.created_at.desc()",
    )

    def to_dict(self):
        active_offers = [o.to_dict() for o in self.offers if o.is_active]
        reviews_list = [r.to_dict() for r in self.reviews]
        avg_rating = (
            round(sum(r.rating for r in self.reviews) / len(self.reviews), 1)
            if self.reviews
            else None
        )
        return {
            "id": self.id,
            "partner_user_id": self.partner_user_id,
            "name": self.name,
            "slug": self.slug,
            "area": self.area,
            "address": self.address,
            "category": self.category,
            "description": self.description,
            "gallery_urls": self.gallery_urls or [],
            "ambience_tags": self.ambience_tags or [],
            "activity_tags": self.activity_tags or [],
            "music_genres": self.music_genres or [],
            "operating_hours": self.operating_hours or {},
            "hours_verified": self.hours_verified,
            "last_hours_verified_at": self.last_hours_verified_at.isoformat() if self.last_hours_verified_at else None,
            "last_entry_time": self.last_entry_time,
            "age_restriction": self.age_restriction,
            "dress_code": self.dress_code,
            "entry_cover_info": self.entry_cover_info,
            "price_band": self.price_band,
            "group_suitability": self.group_suitability,
            "contact_phone": self.contact_phone,
            "booking_url": self.booking_url,
            "map_lat": self.map_lat,
            "map_lng": self.map_lng,
            "map_url": self.map_url,
            "partner_status": self.partner_status,
            "listing_category": "Verified Partner" if self.partner_status == "verified_partner" else "General Venue Information",
            "is_late_night": self.is_late_night,
            "active_offers": active_offers,
            "all_offers": [o.to_dict() for o in self.offers],
            "agreement": self.agreement.to_dict() if self.agreement else None,
            "avg_rating": avg_rating,
            "review_count": len(reviews_list),
            "reviews": reviews_list,
            "is_demo_data": self.is_demo_data,
            "created_at": self.created_at.isoformat(),
        }


class VenuePartnershipAgreement(db.Model):
    """Separate configurable commercial fields: customer offer and venue commission are decoupled."""

    __tablename__ = "venue_partnership_agreements"

    id = db.Column(db.Integer, primary_key=True)
    venue_id = db.Column(db.Integer, db.ForeignKey("venues.id", ondelete="CASCADE"), unique=True, nullable=False)
    customer_offer_summary = db.Column(db.String(255), default="Proposed: 15–20% group discount or complimentary item")
    commission_rate_pct = db.Column(db.Numeric(5, 2), nullable=False, default=Decimal("12.00"))
    onboarding_fee_inr = db.Column(db.Numeric(10, 2), nullable=False, default=Decimal("0.00"))
    attribution_method = db.Column(db.String(40), nullable=False, default="qr_code")  # qr_code | redemption_code | partner_confirmation
    attribution_window_hours = db.Column(db.Integer, nullable=False, default=24)
    settlement_cycle = db.Column(db.String(32), nullable=False, default="biweekly")
    cancellation_policy = db.Column(db.Text, default="Cancelled bookings before check-in incur ₹0 commission.")
    dispute_policy = db.Column(db.Text, default="Bill disputes reviewed within 7 business days with receipt proof.")
    pilot_target_groups = db.Column(db.Integer, nullable=False, default=3)
    pilot_completed_groups = db.Column(db.Integer, nullable=False, default=0)
    status = db.Column(db.String(32), nullable=False, default="proposed")  # proposed | pilot_active | approved | paused
    created_at = db.Column(db.DateTime, default=utcnow, nullable=False)
    updated_at = db.Column(db.DateTime, default=utcnow, onupdate=utcnow, nullable=False)

    venue = db.relationship("Venue", back_populates="agreement")

    def to_dict(self):
        return {
            "id": self.id,
            "venue_id": self.venue_id,
            "customer_offer_summary": self.customer_offer_summary,
            "commission_rate_pct": float(self.commission_rate_pct),
            "onboarding_fee_inr": float(self.onboarding_fee_inr),
            "attribution_method": self.attribution_method,
            "attribution_window_hours": self.attribution_window_hours,
            "settlement_cycle": self.settlement_cycle,
            "cancellation_policy": self.cancellation_policy,
            "dispute_policy": self.dispute_policy,
            "pilot_target_groups": self.pilot_target_groups,
            "pilot_completed_groups": self.pilot_completed_groups,
            "status": self.status,
            "commercial_note": "Proposed commercial terms; subject to signed partner agreement.",
        }


class Offer(db.Model):
    __tablename__ = "offers"

    id = db.Column(db.Integer, primary_key=True)
    venue_id = db.Column(db.Integer, db.ForeignKey("venues.id", ondelete="CASCADE"), nullable=False, index=True)
    title = db.Column(db.String(160), nullable=False)
    description = db.Column(db.Text, nullable=False)
    offer_type = db.Column(db.String(32), nullable=False, default="percentage_discount")
    discount_pct = db.Column(db.Numeric(5, 2), nullable=True)
    complimentary_item = db.Column(db.String(160), nullable=True)
    min_spend_inr = db.Column(db.Numeric(10, 2), nullable=False, default=Decimal("0.00"))
    min_group_size = db.Column(db.Integer, nullable=False, default=4)
    valid_from = db.Column(db.String(20), nullable=False)
    valid_until = db.Column(db.String(20), nullable=False)
    blackout_dates = db.Column(db.JSON, default=list)
    exclusions = db.Column(db.Text, default="Not valid on imported spirits or NYE events.")
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    is_verified_partner_offer = db.Column(db.Boolean, default=True, nullable=False)
    created_at = db.Column(db.DateTime, default=utcnow, nullable=False)
    updated_at = db.Column(db.DateTime, default=utcnow, onupdate=utcnow, nullable=False)

    venue = db.relationship("Venue", back_populates="offers")

    def to_dict(self):
        return {
            "id": self.id,
            "venue_id": self.venue_id,
            "title": self.title,
            "description": self.description,
            "offer_type": self.offer_type,
            "discount_pct": float(self.discount_pct) if self.discount_pct is not None else None,
            "complimentary_item": self.complimentary_item,
            "min_spend_inr": float(self.min_spend_inr),
            "min_group_size": self.min_group_size,
            "valid_from": self.valid_from,
            "valid_until": self.valid_until,
            "blackout_dates": self.blackout_dates or [],
            "exclusions": self.exclusions,
            "is_active": self.is_active,
            "is_verified_partner_offer": self.is_verified_partner_offer,
        }


class VenueVisitBill(db.Model):
    __tablename__ = "venue_visit_bills"

    id = db.Column(db.Integer, primary_key=True)
    venue_id = db.Column(db.Integer, db.ForeignKey("venues.id", ondelete="CASCADE"), nullable=False, index=True)
    offer_id = db.Column(db.Integer, db.ForeignKey("offers.id", ondelete="SET NULL"), nullable=True)
    plan_id = db.Column(db.Integer, db.ForeignKey("plans.id", ondelete="SET NULL"), nullable=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    redemption_code = db.Column(db.String(32), unique=True, nullable=False, default=lambda: new_uid("VNT"))
    qr_payload = db.Column(db.String(255), nullable=False)
    attribution_method = db.Column(db.String(32), nullable=False, default="qr_code")
    group_size_at_visit = db.Column(db.Integer, nullable=False, default=1)
    eligible_bill_inr = db.Column(db.Numeric(10, 2), nullable=False, default=Decimal("0.00"))
    discount_applied_inr = db.Column(db.Numeric(10, 2), nullable=False, default=Decimal("0.00"))
    commission_rate_pct = db.Column(db.Numeric(5, 2), nullable=False, default=Decimal("12.00"))
    commission_amount_inr = db.Column(db.Numeric(10, 2), nullable=False, default=Decimal("0.00"))
    # code_generated | checked_in | completed | cancelled | disputed
    status = db.Column(db.String(32), nullable=False, default="code_generated", index=True)
    # pending | settled | held | waived
    settlement_status = db.Column(db.String(32), nullable=False, default="pending")
    verified_by_partner_at = db.Column(db.DateTime, nullable=True)
    settled_at = db.Column(db.DateTime, nullable=True)
    is_demo_data = db.Column(db.Boolean, default=False, nullable=False)
    created_at = db.Column(db.DateTime, default=utcnow, nullable=False)
    updated_at = db.Column(db.DateTime, default=utcnow, onupdate=utcnow, nullable=False)

    venue = db.relationship("Venue")
    offer = db.relationship("Offer")
    plan = db.relationship("Plan")
    user = db.relationship("User")

    def to_dict(self):
        return {
            "id": self.id,
            "venue_id": self.venue_id,
            "venue_name": self.venue.name if self.venue else None,
            "offer_id": self.offer_id,
            "offer_title": self.offer.title if self.offer else None,
            "plan_id": self.plan_id,
            "plan_title": self.plan.title if self.plan else None,
            "user_id": self.user_id,
            "member_name": self.user.full_name if self.user else None,
            "redemption_code": self.redemption_code,
            "qr_payload": self.qr_payload,
            "attribution_method": self.attribution_method,
            "group_size_at_visit": self.group_size_at_visit,
            "eligible_bill_inr": float(self.eligible_bill_inr),
            "discount_applied_inr": float(self.discount_applied_inr),
            "commission_rate_pct": float(self.commission_rate_pct),
            "commission_amount_inr": float(self.commission_amount_inr),
            "status": self.status,
            "settlement_status": self.settlement_status,
            "verified_by_partner_at": self.verified_by_partner_at.isoformat() if self.verified_by_partner_at else None,
            "settled_at": self.settled_at.isoformat() if self.settled_at else None,
            "is_demo_data": self.is_demo_data,
            "created_at": self.created_at.isoformat(),
        }


class ReportModeration(db.Model):
    __tablename__ = "reports_moderation"

    id = db.Column(db.Integer, primary_key=True)
    reporter_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    target_type = db.Column(db.String(32), nullable=False)  # user | plan | message
    target_id = db.Column(db.Integer, nullable=False)
    target_user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    reason = db.Column(db.String(120), nullable=False)
    details = db.Column(db.Text, default="")
    # open | under_review | resolved_action_taken | dismissed | appealed
    status = db.Column(db.String(32), nullable=False, default="open", index=True)
    resolution_notes = db.Column(db.Text, nullable=True)
    reviewed_by = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True)
    created_at = db.Column(db.DateTime, default=utcnow, nullable=False)
    updated_at = db.Column(db.DateTime, default=utcnow, onupdate=utcnow, nullable=False)

    reporter = db.relationship("User", foreign_keys=[reporter_id])
    target_user = db.relationship("User", foreign_keys=[target_user_id])

    def to_dict(self):
        return {
            "id": self.id,
            "reporter_id": self.reporter_id,
            "reporter_name": self.reporter.full_name if self.reporter else None,
            "target_type": self.target_type,
            "target_id": self.target_id,
            "target_user_id": self.target_user_id,
            "target_user_name": self.target_user.full_name if self.target_user else None,
            "reason": self.reason,
            "details": self.details,
            "status": self.status,
            "resolution_notes": self.resolution_notes,
            "reviewed_by": self.reviewed_by,
            "created_at": self.created_at.isoformat(),
            "updated_at": self.updated_at.isoformat(),
        }


class UserBlock(db.Model):
    __tablename__ = "user_blocks"
    __table_args__ = (
        db.UniqueConstraint("blocker_id", "blocked_id", name="uq_user_block_pair"),
    )

    id = db.Column(db.Integer, primary_key=True)
    blocker_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    blocked_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    created_at = db.Column(db.DateTime, default=utcnow, nullable=False)

    blocked_user = db.relationship("User", foreign_keys=[blocked_id])


class SupportTicket(db.Model):
    __tablename__ = "support_tickets"

    id = db.Column(db.Integer, primary_key=True)
    ticket_uid = db.Column(db.String(32), unique=True, nullable=False, default=lambda: new_uid("TKT"))
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    category = db.Column(db.String(40), nullable=False, default="general")
    subject = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text, nullable=False)
    status = db.Column(db.String(32), nullable=False, default="open", index=True)
    admin_response = db.Column(db.Text, nullable=True)
    assigned_admin_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True)
    created_at = db.Column(db.DateTime, default=utcnow, nullable=False)
    updated_at = db.Column(db.DateTime, default=utcnow, onupdate=utcnow, nullable=False)

    user = db.relationship("User", foreign_keys=[user_id])

    def to_dict(self):
        return {
            "id": self.id,
            "ticket_uid": self.ticket_uid,
            "user_id": self.user_id,
            "user_name": self.user.full_name if self.user else None,
            "category": self.category,
            "subject": self.subject,
            "description": self.description,
            "status": self.status,
            "admin_response": self.admin_response,
            "created_at": self.created_at.isoformat(),
            "updated_at": self.updated_at.isoformat(),
        }


class Notification(db.Model):
    __tablename__ = "notifications"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    kind = db.Column(db.String(40), nullable=False, default="info")
    title = db.Column(db.String(160), nullable=False)
    body = db.Column(db.Text, nullable=False)
    link_path = db.Column(db.String(200), default="")
    is_read = db.Column(db.Boolean, default=False, nullable=False)
    created_at = db.Column(db.DateTime, default=utcnow, nullable=False)

    def to_dict(self):
        return {
            "id": self.id,
            "kind": self.kind,
            "title": self.title,
            "body": self.body,
            "link_path": self.link_path,
            "is_read": self.is_read,
            "created_at": self.created_at.isoformat(),
        }


class AuditLog(db.Model):
    __tablename__ = "audit_logs"

    id = db.Column(db.Integer, primary_key=True)
    actor_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    actor_role = db.Column(db.String(32), nullable=False, default="system")
    action = db.Column(db.String(100), nullable=False, index=True)
    entity_type = db.Column(db.String(60), nullable=False)
    entity_id = db.Column(db.String(64), nullable=False)
    details = db.Column(db.JSON, default=dict)
    ip_address = db.Column(db.String(64), default="")
    created_at = db.Column(db.DateTime, default=utcnow, nullable=False, index=True)

    actor = db.relationship("User")

    def to_dict(self):
        return {
            "id": self.id,
            "actor_id": self.actor_id,
            "actor_name": self.actor.full_name if self.actor else "System",
            "actor_role": self.actor_role,
            "action": self.action,
            "entity_type": self.entity_type,
            "entity_id": self.entity_id,
            "details": self.details or {},
            "ip_address": self.ip_address,
            "created_at": self.created_at.isoformat(),
        }


class PlatformSetting(db.Model):
    """Stores configurable policy knobs & unresolved founder decisions."""

    __tablename__ = "platform_settings"

    id = db.Column(db.Integer, primary_key=True)
    key = db.Column(db.String(100), unique=True, nullable=False)
    value_json = db.Column(db.JSON, nullable=False)
    description = db.Column(db.Text, default="")
    is_unresolved_decision = db.Column(db.Boolean, default=False, nullable=False)
    updated_by = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True)
    updated_at = db.Column(db.DateTime, default=utcnow, onupdate=utcnow, nullable=False)

    def to_dict(self):
        return {
            "id": self.id,
            "key": self.key,
            "value": self.value_json,
            "description": self.description,
            "is_unresolved_decision": self.is_unresolved_decision,
            "updated_at": self.updated_at.isoformat(),
        }


class GroupPoll(db.Model):
    """Real-time group coordination & venue voting polls inside group chats."""

    __tablename__ = "group_polls"

    id = db.Column(db.Integer, primary_key=True)
    chat_id = db.Column(db.Integer, db.ForeignKey("chats.id", ondelete="CASCADE"), nullable=False, index=True)
    plan_id = db.Column(db.Integer, db.ForeignKey("plans.id", ondelete="CASCADE"), nullable=False, index=True)
    created_by = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    question = db.Column(db.String(220), nullable=False)
    poll_type = db.Column(db.String(32), nullable=False, default="general")  # general | venue_vote | time_vote
    is_closed = db.Column(db.Boolean, default=False, nullable=False)
    created_at = db.Column(db.DateTime, default=utcnow, nullable=False)

    creator = db.relationship("User")
    options = db.relationship("PollOption", back_populates="poll", cascade="all, delete-orphan")
    votes = db.relationship("PollVote", back_populates="poll", cascade="all, delete-orphan")

    def to_dict(self, current_user_id=None):
        total_votes = len(self.votes)
        my_option_id = None
        if current_user_id:
            for v in self.votes:
                if v.user_id == current_user_id:
                    my_option_id = v.option_id
                    break
        return {
            "id": self.id,
            "chat_id": self.chat_id,
            "plan_id": self.plan_id,
            "created_by": self.created_by,
            "creator_name": self.creator.full_name if self.creator else None,
            "question": self.question,
            "poll_type": self.poll_type,
            "is_closed": self.is_closed,
            "total_votes": total_votes,
            "my_option_id": my_option_id,
            "options": [opt.to_dict(total_votes) for opt in self.options],
            "created_at": self.created_at.isoformat(),
        }


class PollOption(db.Model):
    __tablename__ = "poll_options"

    id = db.Column(db.Integer, primary_key=True)
    poll_id = db.Column(db.Integer, db.ForeignKey("group_polls.id", ondelete="CASCADE"), nullable=False, index=True)
    label = db.Column(db.String(160), nullable=False)
    venue_id = db.Column(db.Integer, db.ForeignKey("venues.id", ondelete="SET NULL"), nullable=True)

    poll = db.relationship("GroupPoll", back_populates="options")
    votes = db.relationship("PollVote", back_populates="option", cascade="all, delete-orphan")

    def to_dict(self, total_votes=0):
        count = len(self.votes)
        pct = round((count / total_votes) * 100) if total_votes > 0 else 0
        return {
            "id": self.id,
            "poll_id": self.poll_id,
            "label": self.label,
            "venue_id": self.venue_id,
            "vote_count": count,
            "percentage": pct,
        }


class PollVote(db.Model):
    __tablename__ = "poll_votes"
    __table_args__ = (
        db.UniqueConstraint("poll_id", "user_id", name="uq_poll_user_vote"),
    )

    id = db.Column(db.Integer, primary_key=True)
    poll_id = db.Column(db.Integer, db.ForeignKey("group_polls.id", ondelete="CASCADE"), nullable=False, index=True)
    option_id = db.Column(db.Integer, db.ForeignKey("poll_options.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    created_at = db.Column(db.DateTime, default=utcnow, nullable=False)

    poll = db.relationship("GroupPoll", back_populates="votes")
    option = db.relationship("PollOption", back_populates="votes")


class GroupAttendance(db.Model):
    __tablename__ = "group_attendance"
    __table_args__ = (
        db.UniqueConstraint("plan_id", "user_id", name="uq_plan_user_attendance"),
    )

    id = db.Column(db.Integer, primary_key=True)
    plan_id = db.Column(db.Integer, db.ForeignKey("plans.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    status = db.Column(db.String(24), nullable=False, default="going")  # going | maybe | not_going
    note = db.Column(db.String(200), default="")
    updated_at = db.Column(db.DateTime, default=utcnow, onupdate=utcnow, nullable=False)

    user = db.relationship("User")

    def to_dict(self):
        return {
            "id": self.id,
            "plan_id": self.plan_id,
            "user_id": self.user_id,
            "user": self.user.to_public_dict() if self.user else None,
            "status": self.status,
            "note": self.note,
            "updated_at": self.updated_at.isoformat(),
        }


class SavedVenue(db.Model):
    __tablename__ = "saved_venues"
    __table_args__ = (
        db.UniqueConstraint("user_id", "venue_id", name="uq_user_saved_venue"),
    )

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    venue_id = db.Column(db.Integer, db.ForeignKey("venues.id", ondelete="CASCADE"), nullable=False, index=True)
    created_at = db.Column(db.DateTime, default=utcnow, nullable=False)

    venue = db.relationship("Venue")


class VenueReservation(db.Model):
    __tablename__ = "venue_reservations"

    id = db.Column(db.Integer, primary_key=True)
    reservation_uid = db.Column(db.String(32), unique=True, nullable=False, default=lambda: new_uid("RES"))
    venue_id = db.Column(db.Integer, db.ForeignKey("venues.id", ondelete="CASCADE"), nullable=False, index=True)
    plan_id = db.Column(db.Integer, db.ForeignKey("plans.id", ondelete="SET NULL"), nullable=True, index=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    reservation_date = db.Column(db.String(20), nullable=False)
    reservation_time = db.Column(db.String(20), nullable=False)
    party_size = db.Column(db.Integer, nullable=False, default=6)
    special_notes = db.Column(db.Text, default="")
    # pending | confirmed | declined | cancelled
    status = db.Column(db.String(32), nullable=False, default="pending", index=True)
    partner_note = db.Column(db.String(255), default="")
    created_at = db.Column(db.DateTime, default=utcnow, nullable=False)
    updated_at = db.Column(db.DateTime, default=utcnow, onupdate=utcnow, nullable=False)

    venue = db.relationship("Venue")
    plan = db.relationship("Plan")
    user = db.relationship("User")

    def to_dict(self):
        return {
            "id": self.id,
            "reservation_uid": self.reservation_uid,
            "venue_id": self.venue_id,
            "venue_name": self.venue.name if self.venue else None,
            "plan_id": self.plan_id,
            "plan_title": self.plan.title if self.plan else None,
            "user_id": self.user_id,
            "member_name": self.user.full_name if self.user else None,
            "reservation_date": self.reservation_date,
            "reservation_time": self.reservation_time,
            "party_size": self.party_size,
            "special_notes": self.special_notes,
            "status": self.status,
            "partner_note": self.partner_note,
            "created_at": self.created_at.isoformat(),
        }


class VenueReview(db.Model):
    __tablename__ = "reviews"
    __table_args__ = (
        db.UniqueConstraint("venue_id", "user_id", name="uq_venue_user_review"),
    )

    id = db.Column(db.Integer, primary_key=True)
    venue_id = db.Column(db.Integer, db.ForeignKey("venues.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    rating = db.Column(db.Integer, nullable=False)  # 1..5
    title = db.Column(db.String(140), nullable=False)
    comment = db.Column(db.Text, nullable=False)
    visit_verified = db.Column(db.Boolean, default=False, nullable=False)
    created_at = db.Column(db.DateTime, default=utcnow, nullable=False)

    venue = db.relationship("Venue", back_populates="reviews")
    user = db.relationship("User")

    def to_dict(self):
        return {
            "id": self.id,
            "venue_id": self.venue_id,
            "user_id": self.user_id,
            "author_name": self.user.full_name if self.user else "Verified Member",
            "rating": self.rating,
            "title": self.title,
            "comment": self.comment,
            "visit_verified": self.visit_verified,
            "created_at": self.created_at.isoformat(),
        }


class ContactInquiry(db.Model):
    __tablename__ = "contact_inquiries"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(180), nullable=False)
    topic = db.Column(db.String(80), nullable=False, default="general")
    message = db.Column(db.Text, nullable=False)
    status = db.Column(db.String(32), nullable=False, default="new")
    created_at = db.Column(db.DateTime, default=utcnow, nullable=False)

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "email": self.email,
            "topic": self.topic,
            "message": self.message,
            "status": self.status,
            "created_at": self.created_at.isoformat(),
        }
