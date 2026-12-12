from datetime import date, datetime, timezone
from extensions import db
from models import User, PlatformSetting
from services.audit_service import record_audit


def seed_initial_data():
    """Initializes configurable platform policy settings and the Super Admin account when DB is empty."""
    if User.query.first() is not None:
        return

    now = datetime.now(timezone.utc).replace(tzinfo=None)

    # 1. Configurable Platform Settings (pending founder / CA / legal confirmation where noted)
    if PlatformSetting.query.first() is None:
        settings = [
            PlatformSetting(
                key="registration_fee_inr",
                value_json={"amount": 99.00, "currency": "INR", "tax_inclusive": True},
                description="One-time participation fee (₹99 inclusive of applicable taxes; requires CA confirmation on GST invoicing).",
                is_unresolved_decision=True,
            ),
            PlatformSetting(
                key="minimum_age_policy",
                value_json={"min_age": 18, "legal_drinking_age_note": "Delhi NCR legal drinking age is 25; social discovery is 18+"},
                description="Minimum age requirement (18+) pending final legal review.",
                is_unresolved_decision=True,
            ),
            PlatformSetting(
                key="wallet_redemption_scope",
                value_json={"allowed_modes": ["app_services", "partner_bills"], "cash_withdrawal_allowed": False},
                description="Promotional wallet credit redemption rules (app services, partner bills, or both) pending legal & payment review.",
                is_unresolved_decision=True,
            ),
            PlatformSetting(
                key="venue_commission_policy",
                value_json={"starting_pct": 12.0, "range_pct": [12.0, 15.0], "pilot_onboarding_fee_inr": 0.0, "pilot_groups": 3},
                description="Venue partner commercial terms: ₹0 onboarding, 3-group pilot, 12–15% commission on eligible bills.",
                is_unresolved_decision=True,
            ),
            PlatformSetting(
                key="matching_weights",
                value_json={"location": 20, "availability": 20, "budget": 15, "music": 15, "venue": 10, "social": 10, "group_size": 10},
                description="Configurable AI compatibility weights (must sum to 100%). Reflects nightlife fit only, never trust/safety.",
                is_unresolved_decision=False,
            ),
        ]
        for s in settings:
            db.session.add(s)

    # 2. Dedicated Super Admin Account (ID: nightgoadmin)
    admin = User(
        username="nightgoadmin",
        full_name="NIGHT GO Super Admin",
        email="admin@nightgo.in",
        phone="+919810000001",
        date_of_birth=date(1993, 5, 14),
        city_area="Connaught Place, New Delhi",
        bio="NIGHT GO Platform Operations & Compliance Administrator",
        interests=["Operations", "Safety", "Hospitality"],
        role="admin",
        otp_verified=True,
        terms_accepted=True,
        privacy_accepted=True,
        consent_timestamp=now,
        is_demo_data=False,
    )
    admin.set_password("Nightgo@admin2026@")
    db.session.add(admin)

    record_audit(
        action="platform_initialized",
        entity_type="system",
        entity_id="delhi_ncr_production",
        details={"note": "Platform settings and Super Admin initialized with zero demo records."},
    )
    db.session.commit()
