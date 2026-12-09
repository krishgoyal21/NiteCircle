from datetime import datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from flask import current_app
from sqlalchemy.exc import IntegrityError
from extensions import db
from models import (
    Plan,
    GroupMembership,
    User,
    RewardLedger,
    MilestoneSnapshot,
    UserRewardClaim,
    Message,
    Chat,
)
from services.audit_service import record_audit, notify_user


def compute_cashback_amount() -> Decimal:
    fee = Decimal(str(current_app.config.get("REGISTRATION_FEE_INR", 99.00)))
    rate = Decimal(str(current_app.config.get("CASHBACK_RATE_PCT", 30.0)))
    return (fee * rate / Decimal("100")).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def get_wallet_summary(user_id: int) -> dict:
    entries = (
        RewardLedger.query.filter_by(user_id=user_id)
        .order_by(RewardLedger.created_at.desc())
        .all()
    )
    credited = sum((Decimal(str(e.amount_inr)) for e in entries if e.status == "credited" and e.transaction_type in {"milestone_cashback", "retry_credit"}), Decimal("0.00"))
    pending = sum((Decimal(str(e.amount_inr)) for e in entries if e.status == "pending"), Decimal("0.00"))
    redeemed = sum((Decimal(str(e.amount_inr)) for e in entries if e.status == "redeemed" and e.transaction_type == "redemption"), Decimal("0.00"))
    reversed_amt = sum((Decimal(str(e.amount_inr)) for e in entries if e.status in {"reversed", "expired"}), Decimal("0.00"))
    failed_amt = sum((Decimal(str(e.amount_inr)) for e in entries if e.status == "failed"), Decimal("0.00"))
    available = max(Decimal("0.00"), credited - redeemed - reversed_amt)

    claim = UserRewardClaim.query.filter_by(user_id=user_id).first()
    redemption_modes = current_app.config.get("WALLET_REDEMPTION_MODES", ["app_services", "partner_bills"])

    return {
        "available_credit_inr": float(available),
        "pending_rewards_inr": float(pending),
        "earned_rewards_inr": float(credited),
        "redeemed_rewards_inr": float(redeemed),
        "reversed_or_expired_inr": float(reversed_amt),
        "failed_rewards_inr": float(failed_amt),
        "has_claimed_one_time_reward": claim is not None,
        "claimed_group_id": claim.plan_id if claim else None,
        "cashback_rule_inr": float(compute_cashback_amount()),
        "redemption_modes_configured": redemption_modes,
        "policy_note": (
            "Promotional wallet credits only (non-transferable, no bank/cash withdrawals). "
            "Exact redemption scope (app services vs. partner bills) remains configurable pending legal & CA review."
        ),
        "transactions": [e.to_dict() for e in entries],
    }


def evaluate_group_milestone(plan_id: int, simulate_fail_user_id: int = None) -> dict:
    """
    Idempotent milestone evaluation & atomic credit distribution.
    - Requires N unique eligible members (default 10).
    - Snapshots first N eligible members at milestone achievement.
    - Enforces one-time reward per user at DB level via UserRewardClaim + idempotency_key.
    - Never marks milestone completed while eligible unclaimed credits remain failed/missing.
    """
    required_count = int(current_app.config.get("MILESTONE_MEMBER_COUNT", 10))
    cashback_amount = compute_cashback_amount()

    plan = Plan.query.get(plan_id)
    if not plan or plan.status == "cancelled":
        return {"triggered": False, "reason": "Plan inactive or cancelled."}

    # Check if snapshot already exists (idempotent replay)
    snapshot = MilestoneSnapshot.query.filter_by(plan_id=plan.id).first()

    if not snapshot:
        accepted = (
            GroupMembership.query.filter_by(plan_id=plan.id, status="accepted")
            .order_by(GroupMembership.joined_at.asc(), GroupMembership.id.asc())
            .all()
        )
        eligible_users = []
        seen_ids = set()
        for m in accepted:
            if m.user_id in seen_ids:
                continue
            u = User.query.get(m.user_id)
            if u and u.is_eligible_member and not u.is_flagged and u.risk_score < 70:
                seen_ids.add(u.id)
                eligible_users.append(u)

        if len(eligible_users) < required_count:
            return {
                "triggered": False,
                "eligible_count": len(eligible_users),
                "required_count": required_count,
                "milestone_achieved": False,
            }

        snap_users = eligible_users[:required_count]
        snap_ids = [u.id for u in snap_users]
        snapshot = MilestoneSnapshot(
            plan_id=plan.id,
            eligible_user_ids=snap_ids,
            required_count=required_count,
            reconciled_count=0,
            status="processing",
        )
        db.session.add(snapshot)
        db.session.flush()
    else:
        snap_ids = snapshot.eligible_user_ids or []

    reconciled = 0
    newly_credited = []
    skipped_already_claimed = []
    failed_credits = []

    for uid in snap_ids:
        idem_key = f"milestone:{plan.id}:user:{uid}"
        existing_ledger = RewardLedger.query.filter_by(idempotency_key=idem_key).first()

        if existing_ledger:
            if existing_ledger.status == "credited":
                reconciled += 1
            elif existing_ledger.status == "failed":
                failed_credits.append(uid)
            continue

        # Enforce global one-time reward per account
        existing_claim = UserRewardClaim.query.filter_by(user_id=uid).first()
        if existing_claim:
            skipped_already_claimed.append(uid)
            reconciled += 1  # Already received lifetime one-time reward in another group
            record_audit(
                action="reward_duplicate_prevented",
                entity_type="user",
                entity_id=uid,
                details={
                    "plan_id": plan.id,
                    "original_claim_plan_id": existing_claim.plan_id,
                    "reason": "One-time registration reward already claimed.",
                },
            )
            continue

        u = User.query.get(uid)
        snap_meta = {
            "plan_id": plan.id,
            "is_eligible": u.is_eligible_member if u else False,
            "kyc_status": u.verification.status if (u and u.verification) else None,
            "payment_status": "paid" if (u and u.is_registration_paid) else "unpaid",
            "risk_score": u.risk_score if u else None,
        }

        if simulate_fail_user_id and uid == simulate_fail_user_id:
            ledger = RewardLedger(
                user_id=uid,
                group_id=plan.id,
                amount_inr=cashback_amount,
                transaction_type="milestone_cashback",
                status="failed",
                idempotency_key=idem_key,
                eligibility_snapshot=snap_meta,
                failure_reason="Simulated transient wallet credit failure for reconciliation test.",
                is_demo_data=plan.is_demo_data,
            )
            db.session.add(ledger)
            failed_credits.append(uid)
            continue

        try:
            with db.session.begin_nested():
                claim = UserRewardClaim(
                    user_id=uid,
                    plan_id=plan.id,
                    idempotency_key=idem_key,
                )
                db.session.add(claim)
                ledger = RewardLedger(
                    user_id=uid,
                    group_id=plan.id,
                    amount_inr=cashback_amount,
                    transaction_type="milestone_cashback",
                    status="credited",
                    idempotency_key=idem_key,
                    eligibility_snapshot=snap_meta,
                    is_demo_data=plan.is_demo_data,
                )
                db.session.add(ledger)
                db.session.flush()
            reconciled += 1
            newly_credited.append(uid)
            notify_user(
                user_id=uid,
                title=f"₹{float(cashback_amount):.2f} Milestone Cashback Credited!",
                body=f"Your group '{plan.title}' reached 10 eligible verified members. Promotional credit added to your wallet.",
                kind="reward",
                link_path="/wallet",
            )
        except IntegrityError:
            # Concurrent race safety: DB unique constraint caught duplicate claim
            skipped_already_claimed.append(uid)
            reconciled += 1

    snapshot.reconciled_count = reconciled
    if reconciled == len(snap_ids) and len(failed_credits) == 0:
        snapshot.status = "completed"
        if not snapshot.completed_at:
            snapshot.completed_at = datetime.now(timezone.utc).replace(tzinfo=None)
        if not plan.milestone_achieved:
            plan.milestone_achieved = True
            plan.milestone_achieved_at = snapshot.completed_at
            if plan.chat:
                sys_msg = Message(
                    chat_id=plan.chat.id,
                    sender_id=None,
                    message_type="system",
                    content=(
                        f"10-member milestone achieved! Eligible first-time members have been credited "
                        f"₹{float(cashback_amount):.2f} promotional wallet cashback."
                    ),
                    metadata_json={"event": "milestone_achieved", "plan_id": plan.id},
                )
                db.session.add(sys_msg)
            record_audit(
                action="milestone_completed",
                entity_type="plan",
                entity_id=plan.id,
                details={
                    "snapshot_user_ids": snap_ids,
                    "newly_credited": newly_credited,
                    "skipped_already_claimed": skipped_already_claimed,
                    "audit_reference": snapshot.audit_reference,
                },
            )
    else:
        snapshot.status = "partial_retry"
        plan.milestone_achieved = False

    db.session.commit()
    return {
        "triggered": True,
        "milestone_achieved": plan.milestone_achieved,
        "snapshot_status": snapshot.status,
        "snapshot_user_ids": snap_ids,
        "newly_credited_user_ids": newly_credited,
        "skipped_already_claimed_user_ids": skipped_already_claimed,
        "failed_user_ids": failed_credits,
        "reconciled_count": reconciled,
        "required_count": len(snap_ids),
        "audit_reference": snapshot.audit_reference,
    }


def retry_failed_reward_credit(ledger_id: int, actor_id: int = None) -> dict:
    """Retries a failed wallet credit idempotently and updates the parent milestone snapshot if reconciled."""
    ledger = RewardLedger.query.get(ledger_id)
    if not ledger:
        return {"error": "Ledger entry not found."}
    if ledger.status != "failed":
        return {"error": f"Only failed entries can be retried (current status: {ledger.status})."}

    existing_claim = UserRewardClaim.query.filter_by(user_id=ledger.user_id).first()
    if existing_claim and existing_claim.idempotency_key != ledger.idempotency_key:
        ledger.status = "reversed"
        ledger.failure_reason = "User already claimed one-time reward on another group."
        db.session.commit()
        return {"status": "reversed", "reason": ledger.failure_reason}

    try:
        with db.session.begin_nested():
            if not existing_claim:
                claim = UserRewardClaim(
                    user_id=ledger.user_id,
                    plan_id=ledger.group_id,
                    idempotency_key=ledger.idempotency_key,
                )
                db.session.add(claim)
            ledger.status = "credited"
            ledger.failure_reason = None
            ledger.retry_count += 1
            db.session.flush()
    except IntegrityError:
        ledger.status = "reversed"
        ledger.failure_reason = "Duplicate one-time reward blocked by DB constraint."
        db.session.commit()
        return {"status": "reversed", "reason": ledger.failure_reason}

    record_audit(
        action="reward_credit_retried",
        entity_type="reward_ledger",
        entity_id=ledger.id,
        actor_id=actor_id,
        actor_role="admin" if actor_id else "system",
        details={"user_id": ledger.user_id, "group_id": ledger.group_id, "retry_count": ledger.retry_count},
    )
    notify_user(
        user_id=ledger.user_id,
        title=f"₹{float(ledger.amount_inr):.2f} Wallet Credit Reconciled",
        body="Your previously failed milestone cashback credit has been reconciled and credited.",
        kind="reward",
        link_path="/wallet",
    )
    db.session.commit()

    if ledger.group_id:
        evaluate_group_milestone(ledger.group_id)

    return {"status": "credited", "ledger": ledger.to_dict()}
