from flask import Blueprint, jsonify
from models import Plan, Venue, User, RewardLedger, VenueVisitBill

demo_bp = Blueprint("demo", __name__, url_prefix="/api/demo")


@demo_bp.route("/sponsor-kit", methods=["GET"])
def sponsor_demonstration_kit():
    """
    Returns clearly labeled sample data & unit economics for sponsor/investor/partner walkthroughs
    without requiring registration or ₹99 payment.
    """
    milestone_plan = Plan.query.filter_by(milestone_achieved=True, is_demo_data=True).first()
    sample_plans = Plan.query.filter_by(is_demo_data=True).limit(4).all()
    sample_venues = Venue.query.filter_by(is_demo_data=True).all()
    sample_ledger = RewardLedger.query.filter_by(is_demo_data=True).limit(10).all()
    sample_visits = VenueVisitBill.query.filter_by(is_demo_data=True).all()

    return jsonify({
        "banner": "DEMONSTRATION ENVIRONMENT – SAMPLE DATA",
        "disclaimer": (
            "All member profiles, group milestones, partner bills, and financial models shown in this "
            "demonstration mode are illustrative sample records for sponsor and partner evaluation. "
            "No real-money transactions or live KYC checks occur in this environment."
        ),
        "positioning": "Find People. Build Groups. Make Plans. Discover Places.",
        "milestone_group_example": milestone_plan.to_dict() if milestone_plan else None,
        "sample_plans": [p.to_dict() for p in sample_plans],
        "sample_venues": [v.to_dict() for v in sample_venues],
        "sample_reward_ledger": [l.to_dict() for l in sample_ledger],
        "sample_venue_bills": [b.to_dict() for b in sample_visits],
        "pilot_model": {
            "region": "Delhi NCR Pilot (Hauz Khas, CyberHub, Connaught Place, Khan Market, Saket)",
            "partner_onboarding_fee": "₹0 initial onboarding fee (proposed for pilot partners)",
            "pilot_validation_target": "3 verified groups of 10+ members before long-term partner agreements",
            "proposed_group_offer": "15–20% group discount or agreed complimentary item",
            "proposed_commission": "Starting negotiation at 12% (12–15% possible range on completed eligible bills)",
            "status_note": "Proposed commercial terms; not final contractual commitments.",
        },
        "roadmap": [
            {
                "phase": "Phase 1 – Essential MVP",
                "status": "Implemented in Pilot Build",
                "items": [
                    "Verified registration, OTP, sandbox KYC & ₹99 payment gating",
                    "Social plan creation & discovery (2–9 usable groups + 10-member milestone)",
                    "Automatic member-only Socket.IO group chat",
                    "Idempotent ₹29.70 one-time wallet cashback ledger",
                    "Report/block, admin moderation & venue directory",
                ],
            },
            {
                "phase": "Phase 2 – Partner Operations",
                "status": "Implemented in Pilot Build",
                "items": [
                    "Dedicated Venue Partner Portal",
                    "Offer management (validity, min spend, blackout dates, exclusions)",
                    "QR / unique redemption code visit attribution",
                    "Commission tracking & partner statements",
                ],
            },
            {
                "phase": "Phase 3 – Optimization",
                "status": "Planned Post-Pilot",
                "items": [
                    "ML interest & micro-location group matching",
                    "Automated anti-fraud velocity scoring",
                    "Retention nudges & referral workflows",
                ],
            },
        ],
        "quick_switch_accounts": [
            {"role": "Verified Member", "email": "aarav.sharma@demo.nitecircle.in", "password": "DemoUser@123", "note": "Eligible member with ₹29.70 wallet credit"},
            {"role": "Host / Creator", "email": "meera.kapoor@demo.nitecircle.in", "password": "DemoUser@123", "note": "Host of active Delhi NCR groups & join requests"},
            {"role": "Venue Partner", "email": "partner.hauzkhas@demo.nitecircle.in", "password": "DemoUser@123", "note": "Verified Partner portal for The Velvet Rooftop"},
            {"role": "Platform Admin", "email": "admin@demo.nitecircle.in", "password": "DemoUser@123", "note": "Full Operations, KYC, Ledger & BI Console"},
        ],
    })
