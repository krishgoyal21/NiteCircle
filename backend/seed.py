from datetime import date, datetime, timezone, timedelta
from decimal import Decimal
from extensions import db
from models import (
    User,
    Verification,
    RegistrationPayment,
    Plan,
    GroupMembership,
    Chat,
    Message,
    Venue,
    VenuePartnershipAgreement,
    Offer,
    VenueVisitBill,
    ReportModeration,
    SupportTicket,
    PlatformSetting,
    GroupPoll,
    PollOption,
    GroupAttendance,
)
from services.reward_service import evaluate_group_milestone
from services.audit_service import record_audit


def seed_initial_data():
    """Populates initial Delhi NCR platform data when the database is empty."""
    if User.query.first() is not None:
        return

    now = datetime.now(timezone.utc).replace(tzinfo=None)

    # 1. Configurable Platform Settings (including unresolved founder/CA/legal decisions)
    settings = [
        PlatformSetting(
            key="registration_fee_inr",
            value_json={"amount": 99.00, "currency": "INR", "tax_inclusive": True},
            description="One-time member registration fee (₹99 inclusive of applicable taxes; requires CA confirmation on GST invoicing).",
            is_unresolved_decision=True,
        ),
        PlatformSetting(
            key="minimum_age_policy",
            value_json={"min_age": 18, "legal_drinking_age_note": "Delhi NCR legal drinking age is 25; social discovery is proposed 18+"},
            description="Proposed minimum age requirement (18+) pending final legal review.",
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
            description="Proposed venue partner commercial terms: ₹0 onboarding, 3-group pilot, 12–15% commission on eligible bills.",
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

    # 2. Admin & Venue Partner Accounts
    admin = User(
        full_name="Rohan Malhotra (Platform Ops)",
        email="admin@nightgo.in",
        phone="+919810000001",
        date_of_birth=date(1993, 5, 14),
        city_area="Connaught Place, New Delhi",
        bio="Delhi NCR Operations & Compliance Lead",
        interests=["Operations", "Safety", "Hospitality"],
        role="admin",
        otp_verified=True,
        terms_accepted=True,
        privacy_accepted=True,
        consent_timestamp=now,
        is_demo_data=False,
    )
    admin.set_password("NightGo@2026")
    db.session.add(admin)

    partner_user = User(
        full_name="Kabir Khanna (The Velvet Rooftop)",
        email="partner.hauzkhas@nightgo.in",
        phone="+919810000002",
        date_of_birth=date(1989, 8, 22),
        city_area="Hauz Khas Village, New Delhi",
        bio="Managing Partner at The Velvet Rooftop & Terrace",
        interests=["Live Music", "Cocktails", "Hospitality"],
        role="venue_partner",
        otp_verified=True,
        terms_accepted=True,
        privacy_accepted=True,
        consent_timestamp=now,
        is_demo_data=False,
    )
    partner_user.set_password("NightGo@2026")
    db.session.add(partner_user)

    # 3. Verified Community Members across Delhi NCR
    sample_members_spec = [
        ("Aarav Sharma", "aarav.sharma@nightgo.in", "+919811100001", "Hauz Khas, New Delhi", "Male", ["Clubbing", "Techno", "EDM"], ["Techno", "EDM", "Hip-hop"], ["Clubs", "Rooftop parties"], 2500, "approved", True),
        ("Meera Kapoor", "meera.kapoor@nightgo.in", "+919811100002", "Cyber Hub, Gurugram", "Female", ["Rooftop Party", "Live Indie", "Lounges"], ["EDM", "Live music", "Bollywood"], ["Rooftop parties", "Lounges"], 2200, "approved", True),
        ("Vikramaditya Nair", "vikram.nair@nightgo.in", "+919811100003", "Aerocity, New Delhi", "Male", ["Live Music", "Jazz", "Lounges"], ["Live music", "Hip-hop"], ["Lounges", "Pubs"], 3000, "approved", True),
        ("Ananya Verma", "ananya.verma@nightgo.in", "+919811100004", "Saket, New Delhi", "Female", ["Lounge Meetup", "Dinner", "Bollywood"], ["Bollywood", "Punjabi"], ["Lounges", "Clubs"], 1800, "approved", True),
        ("Siddharth Joshi", "siddharth.joshi@nightgo.in", "+919811100005", "Noida Sector 18", "Male", ["Night Drives", "Pub Night", "Events"], ["Bollywood", "Punjabi", "EDM"], ["Pubs", "Rooftop parties"], 1500, "approved", True),
        ("Ishita Rao", "ishita.rao@nightgo.in", "+919811100006", "Greater Kailash, New Delhi", "Female", ["Parties", "Rooftop Party", "Bollywood"], ["Bollywood", "Hip-hop"], ["Clubs", "Rooftop parties"], 2500, "approved", True),
        ("Devansh Mehta", "devansh.mehta@nightgo.in", "+919811100007", "Dwarka, New Delhi", "Male", ["Clubbing", "EDM", "Concerts"], ["EDM", "Techno", "Punjabi"], ["Clubs", "Pubs"], 2000, "approved", True),
        ("Tanya Bhatia", "tanya.bhatia@nightgo.in", "+919811100008", "Connaught Place, New Delhi", "Female", ["Casual Meetups", "Live Music", "Lounges"], ["Live music", "Bollywood"], ["Lounges", "Pubs"], 1600, "approved", True),
        ("Arjun Chauhan", "arjun.chauhan@nightgo.in", "+919811100009", "Sector 29, Gurugram", "Male", ["Pub Night", "Techno", "Breweries"], ["Techno", "Punjabi", "EDM"], ["Pubs", "Clubs"], 2200, "approved", True),
        ("Naina Gill", "naina.gill@nightgo.in", "+919811100010", "Greater Noida", "Female", ["Art Events", "Rooftops", "Live Music"], ["Live music", "EDM"], ["Rooftop parties", "Lounges"], 1800, "approved", True),
        ("Karan Oberoi", "karan.oberoi@nightgo.in", "+919811100011", "Hauz Khas, New Delhi", "Male", ["Night Drives", "Live Music", "Parties"], ["Punjabi", "Hip-hop", "Bollywood"], ["Clubs", "Rooftop parties"], 2000, "approved", True),
        ("Riya Sen", "riya.sen@nightgo.in", "+919811100012", "Saket, New Delhi", "Female", ["Dinner", "Concerts"], ["Bollywood", "Live music"], ["Lounges"], 1500, "manual_review", False),
    ]

    members = []
    for idx, (name, email, phone, area, gender, interests, music, venues_pref, budget, kyc_status, paid) in enumerate(sample_members_spec):
        u = User(
            full_name=name,
            email=email,
            phone=phone,
            date_of_birth=date(1998, (idx % 12) + 1, 10),
            city_area=area,
            gender=gender,
            bio=f"Verified Delhi NCR explorer based in {area.split(',')[0]}. New to the nightlife circuit & love curated group plans.",
            interests=interests,
            nightlife_preferences={
                "music_genres": music,
                "venue_types": venues_pref,
                "budget_per_night_inr": budget,
                "preferred_group_size": "8-10" if idx % 3 == 0 else "5-8",
                "social_style": "High-Energy Club & Rooftop" if idx % 2 == 0 else "Relaxed Social & Live Gigs",
                "availability": "Weekend" if idx % 2 == 0 else "Tonight",
                "preferred_areas": [area.split(",")[0], "Hauz Khas", "Connaught Place"],
            },
            role="host" if idx == 1 else "member",
            otp_verified=True,
            terms_accepted=True,
            privacy_accepted=True,
            consent_timestamp=now,
            is_demo_data=False,
        )
        u.set_password("NightGo@2026")
        db.session.add(u)
        db.session.flush()

        v = Verification(
            user_id=u.id,
            provider_name="kyc_provider",
            provider_reference_id=f"NG-KYC-{1000 + idx}",
            document_type="AADHAAR_REF",
            id_last_four_masked=f"XXXX-{4100 + idx}",
            age_verified_18_plus=True,
            liveness_passed=(kyc_status == "approved"),
            identity_match_score=97.2 if kyc_status == "approved" else 72.5,
            status=kyc_status,
            is_sandbox=False,
            submitted_at=now - timedelta(hours=4),
            verified_at=(now - timedelta(hours=3, minutes=52)) if kyc_status == "approved" else None,
        )
        db.session.add(v)

        if paid:
            p = RegistrationPayment(
                user_id=u.id,
                provider_name="razorpay_test",
                provider_order_id=f"ng_ord_{1000 + idx}",
                provider_payment_id=f"ng_pay_{1000 + idx}",
                amount_inr=Decimal("99.00"),
                currency="INR",
                status="paid",
                is_sandbox=True,
                paid_at=now - timedelta(hours=3, minutes=50),
            )
            db.session.add(p)

        members.append(u)

    db.session.flush()

    # 4. Create 4 Social Plans:
    # Plan 1: Reached 10 verified members -> triggers ₹29.70 milestone for first 10!
    plan1 = Plan(
        host_id=members[1].id,  # Meera Kapoor
        title="Hauz Khas Rooftop Sundowner & Vinyl Night",
        activity_type="Rooftop Party",
        description="A curated 10-person Friday evening mixer overlooking the Deer Park canopy. Great indie-electronic sets, relaxed conversations, and zero awkwardness.",
        cover_image_url="https://images.unsplash.com/photo-1514933651103-005eec06c04b?auto=format&fit=crop&w=1000&q=80",
        event_date=(date.today() + timedelta(days=2)).isoformat(),
        start_time="20:30",
        meeting_area="Hauz Khas Village, New Delhi",
        budget_per_person_inr=2000,
        desired_capacity=12,
        music_preferences=["EDM", "Live music", "Bollywood"],
        group_rules="18+ verified members only. Arrive by 9:00 PM; smart casual dress code.",
        access_preference="mixed",
        member_preferences={"interests": ["Rooftops", "Live Indie", "Cocktails"], "vibe": "Warm & Conversational"},
        joining_method="open",
        visibility="public",
        status="active",
        is_demo_data=False,
    )
    db.session.add(plan1)
    db.session.flush()
    chat1 = Chat(plan_id=plan1.id)
    db.session.add(chat1)
    db.session.flush()

    for i in range(10):
        db.session.add(GroupMembership(
            plan_id=plan1.id,
            user_id=members[i].id,
            role="host" if i == 1 else "member",
            status="accepted",
            joined_at=now - timedelta(hours=3, minutes=30 - i * 10),
        ))
    db.session.add(Message(
        chat_id=chat1.id,
        sender_id=members[1].id,
        message_type="user",
        content="Hey everyone! Excited to host you all at Hauz Khas this Friday at 8:30 PM. Drop your music vibe!",
    ))
    db.session.add(Message(
        chat_id=chat1.id,
        sender_id=members[0].id,
        message_type="user",
        content="Count me in! Looking forward to catching the sunset set and meeting everyone.",
    ))
    db.session.commit()

    # Evaluate milestone for Plan 1 -> Credits all 10 eligible members ₹29.70!
    evaluate_group_milestone(plan1.id)

    # Plan 2: 2-9 member group (4 members) with Host Approval & 1 pending request
    plan2 = Plan(
        host_id=members[1].id,
        title="Cyber Hub Late-Night Tapas & Jazz Table",
        activity_type="Lounge Meetup",
        description="Intimate lounge table for 6–8 verified professionals in Cyber Hub. Works smoothly whether we stay a cozy 4 or grow to 8.",
        cover_image_url="https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=1000&q=80",
        event_date=(date.today() + timedelta(days=3)).isoformat(),
        start_time="21:00",
        meeting_area="Cyber Hub, Gurugram",
        budget_per_person_inr=2200,
        desired_capacity=8,
        music_preferences=["Live music", "Hip-hop"],
        group_rules="Respect everyone's space, split bills transparently via UPI, zero spam.",
        access_preference="mixed",
        member_preferences={"interests": ["Dinner", "Jazz", "Speakeasy"], "vibe": "Relaxed Foodie Table"},
        joining_method="host_approval",
        visibility="public",
        status="active",
        is_demo_data=False,
    )
    db.session.add(plan2)
    db.session.flush()
    chat2 = Chat(plan_id=plan2.id)
    db.session.add(chat2)
    db.session.flush()
    for uidx in [1, 2, 3, 7]:
        db.session.add(GroupMembership(
            plan_id=plan2.id,
            user_id=members[uidx].id,
            role="host" if uidx == 1 else "member",
            status="accepted",
        ))
    # Pending join request from Karan (members[10])
    db.session.add(GroupMembership(
        plan_id=plan2.id,
        user_id=members[10].id,
        role="member",
        status="pending_approval",
    ))
    db.session.add(Message(
        chat_id=chat2.id,
        sender_id=members[1].id,
        message_type="user",
        content="Table is booked for 9 PM near the courtyard stage. Let me know dietary preferences!",
    ))

    # Plan 3: Small 5-member Pub Night in Sector 29 / CP
    plan3 = Plan(
        host_id=members[4].id,
        title="Connaught Place Craft Pub & Indie Acoustic Night",
        activity_type="Pub Night",
        description="Verified 5-member pub crawl starting from Connaught Place Block M with great acoustic sets and zero solo awkwardness.",
        cover_image_url="https://images.unsplash.com/photo-1572116469696-31de0f17cc34?auto=format&fit=crop&w=1000&q=80",
        event_date=date.today().isoformat(),
        start_time="21:15",
        meeting_area="Connaught Place, New Delhi",
        budget_per_person_inr=1500,
        desired_capacity=7,
        music_preferences=["Bollywood", "Punjabi", "Live music"],
        group_rules="Check in via attendance toggle before 8 PM.",
        access_preference="mixed",
        member_preferences={"interests": ["Night Drives", "Coffee"], "vibe": "Chill Late-Night"},
        joining_method="open",
        visibility="public",
        status="active",
        is_demo_data=False,
    )
    db.session.add(plan3)
    db.session.flush()
    chat3 = Chat(plan_id=plan3.id)
    db.session.add(chat3)
    db.session.flush()
    for uidx in [4, 0, 6, 8, 10]:
        db.session.add(GroupMembership(
            plan_id=plan3.id,
            user_id=members[uidx].id,
            role="host" if uidx == 4 else "member",
            status="accepted",
        ))

    # Plan 4: 8-member group approaching 10
    plan4 = Plan(
        host_id=members[2].id,
        title="Aerocity & Khan Market Live Music Session",
        activity_type="Live Music",
        description="Vinyl & live acoustic showcase with curated social matching. 2 spots away from the 10-member group milestone!",
        cover_image_url="https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?auto=format&fit=crop&w=1000&q=80",
        event_date=(date.today() + timedelta(days=1)).isoformat(),
        start_time="21:30",
        meeting_area="Aerocity, New Delhi",
        budget_per_person_inr=2500,
        desired_capacity=12,
        music_preferences=["Live music", "EDM", "Hip-hop"],
        group_rules="18+ verified members only. Host coordinates venue table reservation.",
        access_preference="mixed",
        member_preferences={"interests": ["Concerts", "Vinyl", "Craft Cocktails"]},
        joining_method="open",
        visibility="public",
        status="active",
        is_demo_data=False,
    )
    db.session.add(plan4)
    db.session.flush()
    chat4 = Chat(plan_id=plan4.id)
    db.session.add(chat4)
    db.session.flush()
    for uidx in [2, 3, 5, 6, 7, 8, 9, 10]:
        db.session.add(GroupMembership(
            plan_id=plan4.id,
            user_id=members[uidx].id,
            role="host" if uidx == 2 else "member",
            status="accepted",
        ))

    # Add initial poll & attendance confirmations in Plan 1 & Plan 2
    poll1 = GroupPoll(
        chat_id=chat1.id,
        plan_id=plan1.id,
        created_by=members[1].id,
        question="Which Delhi NCR spot should we lock in for Friday afterparty?",
        poll_type="venue_vote",
    )
    db.session.add(poll1)
    db.session.flush()
    db.session.add(PollOption(poll_id=poll1.id, label="The Velvet Rooftop (Hauz Khas)"))
    db.session.add(PollOption(poll_id=poll1.id, label="Saffron & Vinyl Courtyard (Cyber Hub)"))
    db.session.add(PollOption(poll_id=poll1.id, label="Connaught Speakeasy (CP)"))
    for uidx in range(6):
        db.session.add(GroupAttendance(plan_id=plan1.id, user_id=members[uidx].id, status="going"))

    # 5. Venues: 2 Verified Partners + 3 General Venue Information listings across Delhi NCR
    v1 = Venue(
        partner_user_id=partner_user.id,
        name="The Velvet Rooftop & Terrace",
        slug="the-velvet-rooftop-hauz-khas",
        area="Hauz Khas, New Delhi",
        address="Plot 14, Terrace Level, Hauz Khas Village, New Delhi 110016",
        category="Rooftop restaurants",
        description="Open-air glasshouse lounge overlooking Deer Park with curated indie-electronic sets, craft cocktails, and dedicated group tables.",
        gallery_urls=[
            "https://images.unsplash.com/photo-1514933651103-005eec06c04b?auto=format&fit=crop&w=1000&q=80",
            "https://images.unsplash.com/photo-1566417713940-fe7c737a9ef2?auto=format&fit=crop&w=1000&q=80",
        ],
        ambience_tags=["Rooftop", "Electric", "Sunset View", "Lounge"],
        activity_tags=["Clubbing", "Night-out", "Dinner", "Parties"],
        music_genres=["EDM", "Live music", "Techno"],
        operating_hours={"Mon-Thu": "5:00 PM – 1:00 AM", "Fri-Sun": "4:00 PM – 2:00 AM"},
        hours_verified=True,
        last_hours_verified_at=now,
        last_entry_time="1:15 AM",
        age_restriction="21+ entry (Excise norms for spirits 25+)",
        dress_code="Smart Casual / Clubwear",
        entry_cover_info="No cover for verified NIGHT GO groups before 10:30 PM",
        price_band="₹2,400 for two (approx.)",
        group_suitability="Groups of 4–14",
        contact_phone="+91-11-4050-8811",
        booking_url="https://maps.google.com/?q=Hauz+Khas+Village+New+Delhi",
        map_lat=28.5535,
        map_lng=77.1942,
        map_url="https://maps.google.com/?q=28.5535,77.1942",
        partner_status="verified_partner",
        is_late_night=True,
        is_demo_data=False,
    )
    db.session.add(v1)
    db.session.flush()
    plan1.venue_id = v1.id

    db.session.add(VenuePartnershipAgreement(
        venue_id=v1.id,
        customer_offer_summary="18% group discount on total food & domestic beverage bill for groups of 6+",
        commission_rate_pct=Decimal("12.00"),
        onboarding_fee_inr=Decimal("0.00"),
        attribution_method="qr_code",
        attribution_window_hours=24,
        settlement_cycle="biweekly",
        pilot_target_groups=3,
        pilot_completed_groups=1,
        status="pilot_active",
    ))

    o1 = Offer(
        venue_id=v1.id,
        title="18% Off Eligible Group Bills (6+ Members)",
        description="Valid for verified NIGHT GO groups presenting their in-app QR/redemption code upon seating.",
        offer_type="percentage_discount",
        discount_pct=Decimal("18.00"),
        min_spend_inr=Decimal("6000.00"),
        min_group_size=6,
        valid_from=date.today().isoformat(),
        valid_until=(date.today() + timedelta(days=90)).isoformat(),
        blackout_dates=["2026-12-31", "2027-02-14"],
        exclusions="Excludes imported single malts, cover-charge events, and private buyouts.",
        is_active=True,
        is_verified_partner_offer=True,
    )
    db.session.add(o1)

    v2 = Venue(
        partner_user_id=partner_user.id,
        name="Saffron & Vinyl Kitchen",
        slug="saffron-vinyl-cyberhub",
        area="Cyber Hub, Gurugram",
        address="Ground Courtyard, DLF Cyber Hub, Gurugram 122002",
        category="Lounges",
        description="Modern Indian tapas bar with hi-fi vinyl listening booths and spacious group booths.",
        gallery_urls=[
            "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=1000&q=80",
        ],
        ambience_tags=["Acoustic", "Tapas", "Warm Lighting"],
        activity_tags=["Dinner", "Casual meetups", "Concerts"],
        music_genres=["Live music", "Bollywood", "Hip-hop"],
        operating_hours={"Daily": "12:00 PM – 1:00 AM"},
        hours_verified=True,
        last_hours_verified_at=now,
        last_entry_time="12:15 AM",
        age_restriction="18+ dining; 25+ bar",
        dress_code="Smart Casual",
        entry_cover_info="Free entry; table reservation recommended for 6+",
        price_band="₹2,000 for two (approx.)",
        group_suitability="Groups of 4–10",
        contact_phone="+91-124-410-2200",
        map_lat=28.4950,
        map_lng=77.0895,
        map_url="https://maps.google.com/?q=DLF+CyberHub+Gurugram",
        partner_status="verified_partner",
        is_late_night=True,
        is_demo_data=False,
    )
    db.session.add(v2)
    db.session.flush()
    plan2.venue_id = v2.id
    db.session.add(VenuePartnershipAgreement(
        venue_id=v2.id,
        customer_offer_summary="Complimentary artisanal mezze & dessert platter for groups of 5+",
        commission_rate_pct=Decimal("13.50"),
        onboarding_fee_inr=Decimal("0.00"),
        attribution_method="redemption_code",
        attribution_window_hours=24,
        settlement_cycle="monthly",
        pilot_target_groups=3,
        pilot_completed_groups=0,
        status="pilot_active",
    ))
    db.session.add(Offer(
        venue_id=v2.id,
        title="Complimentary Artisanal Tapas Platter (5+ Group)",
        description="One complimentary chef's signature platter per verified group bill above ₹5,000.",
        offer_type="complimentary_item",
        complimentary_item="Chef's Signature Tapas & Mezze Platter",
        min_spend_inr=Decimal("5000.00"),
        min_group_size=5,
        valid_from=date.today().isoformat(),
        valid_until=(date.today() + timedelta(days=60)).isoformat(),
        blackout_dates=["2026-12-24", "2026-12-31"],
        exclusions="One platter per table; cannot be combined with happy-hour menus.",
        is_active=True,
        is_verified_partner_offer=True,
    ))

    # General Venue Information (Non-partner listings clearly separated)
    v3 = Venue(
        name="Connaught Speakeasy & Courtyard",
        slug="connaught-speakeasy-cp",
        area="Connaught Place, New Delhi",
        address="Outer Circle, Block M, Connaught Place, New Delhi 110001",
        category="Pubs",
        description="Heritage colonial courtyard known for late-evening jazz and coffee-to-cocktail transitions. Listed as General Venue Information.",
        gallery_urls=[
            "https://images.unsplash.com/photo-1572116469696-31de0f17cc34?auto=format&fit=crop&w=1000&q=80",
        ],
        ambience_tags=["Heritage", "Jazz", "Courtyard"],
        activity_tags=["Casual meetups", "Dinner", "Events"],
        music_genres=["Live music", "Bollywood"],
        operating_hours={"Daily": "1:00 PM – 12:30 AM (Unverified public hours)"},
        hours_verified=False,
        last_entry_time="Confirm directly with venue",
        age_restriction="21+",
        dress_code="Casual",
        entry_cover_info="Varies by weekend event",
        price_band="₹2,200 for two (approx.)",
        group_suitability="Groups of 2–8",
        map_lat=28.6315,
        map_lng=77.2167,
        map_url="https://maps.google.com/?q=Connaught+Place+New+Delhi",
        partner_status="general_info",
        is_late_night=False,
        is_demo_data=False,
    )
    db.session.add(v3)

    v4 = Venue(
        name="Sector 29 Microbrewery Collective",
        slug="sector-29-microbrewery-gurugram",
        area="Sector 29, Gurugram",
        address="SCO 42, Leisure Valley Road, Sector 29, Gurugram 122001",
        category="Pubs",
        description="Lively open-taproom brewery hub with Bollywood and commercial weekend nights. General directory listing.",
        gallery_urls=[
            "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1000&q=80",
        ],
        ambience_tags=["Brewery", "High-Energy", "Outdoor Patio"],
        activity_tags=["Pub Night", "Dinner", "Casual meetups"],
        music_genres=["Bollywood", "Punjabi", "EDM"],
        operating_hours={"Daily": "12:00 PM – 12:30 AM (Unverified public hours)"},
        hours_verified=False,
        last_entry_time="11:45 PM",
        age_restriction="21+ / 25+ legal bar age",
        dress_code="Smart Casual",
        entry_cover_info="Stag/couple entry rules vary on weekends",
        price_band="₹1,800 for two (approx.)",
        group_suitability="Groups of 4–12",
        map_lat=28.4682,
        map_lng=77.0628,
        map_url="https://maps.google.com/?q=Sector+29+Gurugram",
        partner_status="general_info",
        is_late_night=False,
        is_demo_data=False,
    )
    db.session.add(v4)

    v5 = Venue(
        name="Aerocity Skyclub & Soundstage",
        slug="aerocity-skyclub-new-delhi",
        area="Aerocity, New Delhi",
        address="Worldmark 2, Hospitality District, Aerocity, New Delhi 110037",
        category="Nightclubs",
        description="High-production nightlife soundstage with techno & EDM guest headliners. General directory listing.",
        gallery_urls=[
            "https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?auto=format&fit=crop&w=1000&q=80",
        ],
        ambience_tags=["Club", "VIP Tables", "Dancefloor"],
        activity_tags=["Club Night", "Live Music", "Parties"],
        music_genres=["Techno", "EDM", "Hip-hop"],
        operating_hours={"Wed-Sun": "8:00 PM – 2:30 AM (Unverified public hours)"},
        hours_verified=False,
        last_entry_time="1:30 AM",
        age_restriction="21+ (Strict Government ID check)",
        dress_code="Clubwear / Closed shoes mandatory",
        entry_cover_info="Cover varies by artist lineup",
        price_band="₹3,500 for two (approx.)",
        group_suitability="Groups of 4–10",
        map_lat=28.5508,
        map_lng=77.1213,
        map_url="https://maps.google.com/?q=Aerocity+New+Delhi",
        partner_status="general_info",
        is_late_night=False,
        is_demo_data=False,
    )
    db.session.add(v5)
    db.session.flush()

    # 6. Sample Completed Attributed Bill (10 members * ₹1,500 = ₹15,000, 12% = ₹1,800)
    sample_visit = VenueVisitBill(
        venue_id=v1.id,
        offer_id=o1.id,
        plan_id=plan1.id,
        user_id=members[1].id,
        redemption_code="VNT-HKV10X1500",
        qr_payload=f"NIGHTGO://VERIFY?code=VNT-HKV10X1500&venue={v1.id}",
        attribution_method="qr_code",
        group_size_at_visit=10,
        eligible_bill_inr=Decimal("15000.00"),
        discount_applied_inr=Decimal("2700.00"),
        commission_rate_pct=Decimal("12.00"),
        commission_amount_inr=Decimal("1800.00"),
        status="completed",
        settlement_status="pending",
        verified_by_partner_at=now - timedelta(hours=1),
        is_demo_data=False,
    )
    db.session.add(sample_visit)

    # 7. Sample Report & Support Ticket for Admin Console demonstration
    db.session.add(ReportModeration(
        reporter_id=members[0].id,
        target_type="message",
        target_id=1,
        target_user_id=members[6].id,
        reason="Unsolicited promotional link",
        details="Sample moderation item for sponsor demonstration.",
        status="open",
    ))
    db.session.add(SupportTicket(
        user_id=members[11].id,
        category="general",
        subject="Manual KYC review turnaround time?",
        description="Submitted Aadhaar reference and waiting on manual liveness confirmation.",
        status="open",
    ))

    record_audit(
        action="platform_initialized",
        entity_type="system",
        entity_id="delhi_ncr_pilot",
        details={"note": "Delhi NCR platform data initialized."},
    )
    db.session.commit()
