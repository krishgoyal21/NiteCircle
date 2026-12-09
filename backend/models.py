from datetime import datetime, timezone
from decimal import Decimal
import uuid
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
    full_name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(180), unique=True, nullable=False, index=True)
    phone = db.Column(db.String(24), unique=True, nullable=False, index=True)
    password_hash = db.Column(db.String(256), nullable=False)

    date_of_birth = db.Column(db.Date, nullable=True)
    bio = db.Column(db.Text, default="")
    city_area = db.Column(db.String(80), default="Hauz Khas, New Delhi")
    gender = db.Column(db.String(40), default="")
    avatar_url = db.Column(db.String(500), default="")
    interests = db.Column(db.JSON, default=list)
    preferences = db.Column(db.JSON, default=dict)

    # Roles: member | host | venue_partner | admin
    role = db.Column(db.String(32), nullable=False, default="member", index=True)
    otp_verified = db.Column(db.Boolean, default=False, nullable=False)
    terms_accepted = db.Column(db.Boolean, default=False, nullable=False)
    privacy_accepted = db.Column(db.Boolean, default=False, nullable=False)
    consent_timestamp = db.Column(db.DateTime, nullable=True)

    # Account lifecycle: active | suspended | deletion_requested | deleted
    account_status = db.Column(db.String(32), nullable=False, default="active", index=True)
    privacy_settings = db.Column(
        db.JSON,
        default=lambda: {
            "show_city_area": True,
            "show_interests": True,
            "allow_group_invites": True,
        },
    )

    # Risk / Anti-fraud signals
    device_fingerprint = db.Column(db.String(128), default="")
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

    def to_public_dict(self):
        """Safe member profile for other members/hosts. NEVER exposes gov ID or payment info."""
        privacy = self.privacy_settings or {}
        return {
            "id": self.id,
            "public_id": self.public_id,
            "full_name": self.full_name,
            "bio": self.bio,
            "city_area": self.city_area if privacy.get("show_city_area", True) else "Delhi NCR",
            "avatar_url": self.avatar_url,
            "interests": (self.interests or []) if privacy.get("show_interests", True) else [],
            "role": self.role,
            "is_verified": self.is_kyc_approved and self.is_registration_paid,
            "verification_badge": "Verified Member" if (self.is_kyc_approved and self.is_registration_paid) else "Pending Verification",
            "is_demo_data": self.is_demo_data,
        }

    def to_self_dict(self):
        """Authenticated user's own account view (still masks raw ID docs)."""
        return {
            **self.to_public_dict(),
            "email": self.email,
            "phone": self.phone,
            "date_of_birth": self.date_of_birth.isoformat() if self.date_of_birth else None,
            "gender": self.gender,
            "preferences": self.preferences or {},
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
        """Admin operational view (shows verification status & risk, never raw gov doc images)."""
        return {
            **self.to_self_dict(),
            "risk_score": self.risk_score,
            "risk_signals": self.risk_signals or [],
            "is_flagged": self.is_flagged,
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
    title = db.Column(db.String(160), nullable=False)
    activity_type = db.Column(db.String(64), nullable=False, index=True)
    description = db.Column(db.Text, nullable=False)
    event_date = db.Column(db.String(20), nullable=False, index=True)  # YYYY-MM-DD
    start_time = db.Column(db.String(20), nullable=False)  # HH:MM
    meeting_area = db.Column(db.String(120), nullable=False, index=True)
    desired_capacity = db.Column(db.Integer, nullable=False, default=6)
    member_preferences = db.Column(db.JSON, default=dict)
    # open | host_approval
    joining_method = db.Column(db.String(32), nullable=False, default="open")
    # public | verified_only
    visibility = db.Column(db.String(32), nullable=False, default="verified_only")
    # active | cancelled | completed
    status = db.Column(db.String(32), nullable=False, default="active", index=True)
    milestone_achieved = db.Column(db.Boolean, default=False, nullable=False)
    milestone_achieved_at = db.Column(db.DateTime, nullable=True)
    is_demo_data = db.Column(db.Boolean, default=False, nullable=False)

    created_at = db.Column(db.DateTime, default=utcnow, nullable=False)
    updated_at = db.Column(db.DateTime, default=utcnow, onupdate=utcnow, nullable=False)

    host = db.relationship("User", foreign_keys=[host_id])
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
        return {
            "id": self.id,
            "public_id": self.public_id,
            "host_id": self.host_id,
            "host": self.host.to_public_dict() if self.host else None,
            "title": self.title,
            "activity_type": self.activity_type,
            "description": self.description,
            "event_date": self.event_date,
            "start_time": self.start_time,
            "meeting_area": self.meeting_area,
            "desired_capacity": self.desired_capacity,
            "current_member_count": len(accepted),
            "pending_request_count": pending_count,
            "member_preferences": self.member_preferences or {},
            "joining_method": self.joining_method,
            "visibility": self.visibility,
            "status": self.status,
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
    description = db.Column(db.Text, nullable=False)
    gallery_urls = db.Column(db.JSON, default=list)
    ambience_tags = db.Column(db.JSON, default=list)
    activity_tags = db.Column(db.JSON, default=list)
    operating_hours = db.Column(db.JSON, default=dict)
    hours_verified = db.Column(db.Boolean, default=False, nullable=False)
    last_hours_verified_at = db.Column(db.DateTime, nullable=True)
    last_entry_time = db.Column(db.String(40), nullable=True)
    entry_cover_info = db.Column(db.String(160), default="")
    price_band = db.Column(db.String(60), default="₹₹₹")
    group_suitability = db.Column(db.String(120), default="Groups of 4–12")
    contact_phone = db.Column(db.String(40), default="")
    booking_url = db.Column(db.String(300), default="")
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

    def to_dict(self):
        active_offers = [o.to_dict() for o in self.offers if o.is_active]
        return {
            "id": self.id,
            "partner_user_id": self.partner_user_id,
            "name": self.name,
            "slug": self.slug,
            "area": self.area,
            "address": self.address,
            "description": self.description,
            "gallery_urls": self.gallery_urls or [],
            "ambience_tags": self.ambience_tags or [],
            "activity_tags": self.activity_tags or [],
            "operating_hours": self.operating_hours or {},
            "hours_verified": self.hours_verified,
            "last_hours_verified_at": self.last_hours_verified_at.isoformat() if self.last_hours_verified_at else None,
            "last_entry_time": self.last_entry_time,
            "entry_cover_info": self.entry_cover_info,
            "price_band": self.price_band,
            "group_suitability": self.group_suitability,
            "contact_phone": self.contact_phone,
            "booking_url": self.booking_url,
            "partner_status": self.partner_status,
            "listing_category": "Verified Partner" if self.partner_status == "verified_partner" else "General Venue Information",
            "is_late_night": self.is_late_night,
            "active_offers": active_offers,
            "all_offers": [o.to_dict() for o in self.offers],
            "agreement": self.agreement.to_dict() if self.agreement else None,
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
