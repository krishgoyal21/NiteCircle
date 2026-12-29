import sys
import os
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
import pytest

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))
os.environ.setdefault("DATABASE_URL", "sqlite:///:memory:")

from app import create_app
from config import TestConfig
from extensions import db
from models import User, Verification, RegistrationPayment, Plan, RewardLedger, MilestoneSnapshot, Venue, VenuePartnershipAgreement, Offer
from services.reward_service import evaluate_group_milestone, retry_failed_reward_credit


@pytest.fixture
def client():
    app = create_app(TestConfig, seed_on_empty=False)
    with app.app_context():
        db.create_all()
    test_client = app.test_client()
    test_client.application = app
    yield test_client
    with app.app_context():
        db.session.remove()
        db.drop_all()


def _create_user(name, email, phone, role="member", otp=True, kyc="approved", paid=True):
    u = User(
        full_name=name,
        email=email,
        phone=phone,
        date_of_birth=date(1998, 6, 15),
        city_area="Hauz Khas, New Delhi",
        role=role,
        otp_verified=otp,
        terms_accepted=True,
        privacy_accepted=True,
    )
    u.set_password("Secret@123")
    db.session.add(u)
    db.session.flush()
    db.session.add(Verification(
        user_id=u.id,
        provider_name="sandbox_kyc_provider",
        provider_reference_id=f"SBX-REF-{u.id}",
        document_type="AADHAAR_REF",
        id_last_four_masked="XXXX-9999",
        age_verified_18_plus=True,
        liveness_passed=(kyc == "approved"),
        status=kyc,
        is_sandbox=True,
    ))
    if paid:
        db.session.add(RegistrationPayment(
            user_id=u.id,
            provider_order_id=f"ord_{u.id}",
            provider_payment_id=f"pay_{u.id}",
            amount_inr=Decimal("99.00"),
            status="paid",
            is_sandbox=True,
        ))
    db.session.commit()
    return u


def _login(client, email):
    resp = client.post("/api/auth/login", json={"identifier": email, "password": "Secret@123"})
    assert resp.status_code == 200
    return resp.get_json()["token"]


def test_unpaid_and_unverified_cannot_join_or_create_groups(client):
    with client.application.app_context():
        host = _create_user("Host", "host@t.in", "+919000000001")
        unpaid = _create_user("Unpaid", "unpaid@t.in", "+919000000002", kyc="approved", paid=False)
        unverified = _create_user("Unver", "unver@t.in", "+919000000003", kyc="pending", paid=True)

    host_tok = _login(client, "host@t.in")
    unpaid_tok = _login(client, "unpaid@t.in")
    unver_tok = _login(client, "unver@t.in")

    # Unpaid cannot create plan
    r1 = client.post("/api/plans", headers={"Authorization": f"Bearer {unpaid_tok}"}, json={
        "title": "Blocked Plan", "activity_type": "Dinner", "description": "Test",
        "event_date": "2026-12-20", "start_time": "20:00", "meeting_area": "Saket", "desired_capacity": 5
    })
    assert r1.status_code == 403

    # Host creates plan
    r_host = client.post("/api/plans", headers={"Authorization": f"Bearer {host_tok}"}, json={
        "title": "Verified Mixer", "activity_type": "Night-out", "description": "Valid plan",
        "event_date": "2026-12-20", "start_time": "21:00", "meeting_area": "Hauz Khas", "desired_capacity": 12
    })
    assert r_host.status_code == 201
    plan_id = r_host.get_json()["plan"]["id"]

    # Unpaid & unverified blocked from joining
    assert client.post(f"/api/plans/{plan_id}/join", headers={"Authorization": f"Bearer {unpaid_tok}"}).status_code == 403
    assert client.post(f"/api/plans/{plan_id}/join", headers={"Authorization": f"Bearer {unver_tok}"}).status_code == 403


def test_host_approval_and_chat_isolation(client):
    with client.application.app_context():
        _create_user("Host", "h@t.in", "+919000000010")
        _create_user("Guest", "g@t.in", "+919000000011")
        _create_user("Outsider", "o@t.in", "+919000000012")

    h_tok = _login(client, "h@t.in")
    g_tok = _login(client, "g@t.in")
    o_tok = _login(client, "o@t.in")

    p_resp = client.post("/api/plans", headers={"Authorization": f"Bearer {h_tok}"}, json={
        "title": "Curated Jazz Table", "activity_type": "Dinner", "description": "Approval required",
        "event_date": "2026-12-21", "start_time": "20:30", "meeting_area": "CyberHub",
        "desired_capacity": 6, "joining_method": "host_approval"
    })
    plan_id = p_resp.get_json()["plan"]["id"]
    detail = client.get(f"/api/plans/{plan_id}", headers={"Authorization": f"Bearer {h_tok}"}).get_json()
    chat_id = detail["chat_id"]

    # Guest requests to join -> pending_approval, NO chat access yet
    j_resp = client.post(f"/api/plans/{plan_id}/join", headers={"Authorization": f"Bearer {g_tok}"})
    assert j_resp.status_code == 201
    membership_id = j_resp.get_json()["membership"]["id"]
    assert j_resp.get_json()["membership"]["status"] == "pending_approval"
    assert client.get(f"/api/chats/{chat_id}", headers={"Authorization": f"Bearer {g_tok}"}).status_code == 403

    # Outsider cannot read chat via URL manipulation
    assert client.get(f"/api/chats/{chat_id}", headers={"Authorization": f"Bearer {o_tok}"}).status_code == 403

    # Host approves -> Guest gets automatic chat access and can post message
    dec = client.post(
        f"/api/plans/{plan_id}/requests/{membership_id}/decide",
        headers={"Authorization": f"Bearer {h_tok}"},
        json={"decision": "approve"},
    )
    assert dec.status_code == 200
    assert client.get(f"/api/chats/{chat_id}", headers={"Authorization": f"Bearer {g_tok}"}).status_code == 200
    msg_resp = client.post(
        f"/api/chats/{chat_id}/messages",
        headers={"Authorization": f"Bearer {g_tok}"},
        json={"content": "Excited to join!"},
    )
    assert msg_resp.status_code == 201

    # Sensitive KYC reference is never exposed in public profile/plan members
    plan_members = client.get(f"/api/plans/{plan_id}", headers={"Authorization": f"Bearer {g_tok}"}).get_json()["members"]
    for m in plan_members:
        assert "provider_reference_id" not in m["user"]
        assert "id_last_four_masked" not in m["user"]


def test_ten_member_milestone_idempotency_one_time_and_retry(client):
    with client.application.app_context():
        users = [
            _create_user(f"Member {i}", f"m{i}@t.in", f"+9191000000{i:02d}")
            for i in range(1, 21)
        ]

    # Plan 1: Members 1..10 join
    t1 = _login(client, "m1@t.in")
    p1 = client.post("/api/plans", headers={"Authorization": f"Bearer {t1}"}, json={
        "title": "10-Member Milestone Group", "activity_type": "Clubbing", "description": "Milestone test",
        "event_date": "2026-12-22", "start_time": "22:00", "meeting_area": "Hauz Khas",
        "desired_capacity": 15, "joining_method": "open"
    }).get_json()["plan"]["id"]

    for i in range(2, 10):
        tok = _login(client, f"m{i}@t.in")
        resp = client.post(f"/api/plans/{p1}/join", headers={"Authorization": f"Bearer {tok}"})
        assert resp.status_code == 201
        assert resp.get_json()["plan"]["milestone_achieved"] is False  # 2-9 members: no milestone yet

    # 10th member joins -> Milestone triggers!
    t10 = _login(client, "m10@t.in")
    r10 = client.post(f"/api/plans/{p1}/join", headers={"Authorization": f"Bearer {t10}"})
    assert r10.status_code == 201
    assert r10.get_json()["plan"]["milestone_achieved"] is True

    # 11th member joins already-qualified group -> no 11th reward!
    t11 = _login(client, "m11@t.in")
    r11 = client.post(f"/api/plans/{p1}/join", headers={"Authorization": f"Bearer {t11}"})
    assert r11.status_code == 201

    with client.application.app_context():
        assert RewardLedger.query.filter_by(group_id=p1, status="credited").count() == 10
        # Replay milestone evaluation -> still strictly 10 credits (idempotent)
        replay = evaluate_group_milestone(p1)
        assert replay["newly_credited_user_ids"] == []
        assert RewardLedger.query.filter_by(group_id=p1, status="credited").count() == 10

    # Verify m1's wallet shows ₹29.70
    w1 = client.get("/api/wallet", headers={"Authorization": f"Bearer {t1}"}).get_json()["wallet"]
    assert w1["available_credit_inr"] == 29.7
    assert w1["has_claimed_one_time_reward"] is True

    # Verify m11 did NOT get reward from joining as 11th member
    w11 = client.get("/api/wallet", headers={"Authorization": f"Bearer {t11}"}).get_json()["wallet"]
    assert w11["available_credit_inr"] == 0.0

    # Plan 2: m1 (already rewarded) + m11..m19 (9 new users) reach 10 members
    # m1 MUST NOT get a second ₹29.70; m11..m19 get ₹29.70 once!
    p2 = client.post("/api/plans", headers={"Authorization": f"Bearer {t1}"}, json={
        "title": "Second Group With Repeat User", "activity_type": "Parties", "description": "One-time enforcement",
        "event_date": "2026-12-23", "start_time": "21:00", "meeting_area": "Saket",
        "desired_capacity": 12, "joining_method": "open"
    }).get_json()["plan"]["id"]
    for i in range(11, 20):
        tok = _login(client, f"m{i}@t.in")
        client.post(f"/api/plans/{p2}/join", headers={"Authorization": f"Bearer {tok}"})

    w1_after = client.get("/api/wallet", headers={"Authorization": f"Bearer {t1}"}).get_json()["wallet"]
    assert w1_after["available_credit_inr"] == 29.7  # Strictly one-time!

    # Test failed credit + safe retry reconciliation on Plan 3
    with client.application.app_context():
        extra_users = [
            _create_user(f"Extra {i}", f"ex{i}@t.in", f"+9192000000{i:02d}")
            for i in range(1, 11)
        ]
        p3 = Plan(
            host_id=extra_users[0].id,
            title="Retry Reconciliation Plan",
            activity_type="Dinner",
            description="Test partial failure",
            event_date="2026-12-25",
            start_time="20:00",
            meeting_area="CP",
            desired_capacity=10,
        )
        db.session.add(p3)
        db.session.flush()
        from models import GroupMembership
        for idx, eu in enumerate(extra_users):
            db.session.add(GroupMembership(plan_id=p3.id, user_id=eu.id, role="host" if idx == 0 else "member", status="accepted"))
        db.session.commit()

        res = evaluate_group_milestone(p3.id, simulate_fail_user_id=extra_users[9].id)
        assert res["milestone_achieved"] is False  # Never marked complete while 1 credit failed!
        assert res["snapshot_status"] == "partial_retry"
        failed_entry = RewardLedger.query.filter_by(user_id=extra_users[9].id, status="failed").first()
        assert failed_entry is not None

        retry_res = retry_failed_reward_credit(failed_entry.id)
        assert retry_res["status"] == "credited"
        p3_refreshed = Plan.query.get(p3.id)
        assert p3_refreshed.milestone_achieved is True


def test_role_enforcement_and_venue_commission(client):
    with client.application.app_context():
        m = _create_user("Member", "mem@t.in", "+919300000001", role="member")
        partner = _create_user("Partner", "part@t.in", "+919300000002", role="venue_partner")
        v = Venue(
            partner_user_id=partner.id,
            name="Test Club",
            slug="test-club",
            area="Hauz Khas",
            address="HKV",
            description="Test",
            partner_status="verified_partner",
        )
        db.session.add(v)
        db.session.flush()
        db.session.add(VenuePartnershipAgreement(venue_id=v.id, commission_rate_pct=Decimal("12.00")))
        o = Offer(
            venue_id=v.id, title="15% Off", description="Group offer",
            offer_type="percentage_discount", discount_pct=Decimal("15.00"),
            min_spend_inr=Decimal("3000"), min_group_size=4,
            valid_from="2026-01-01", valid_until="2027-01-01",
        )
        db.session.add(o)
        db.session.commit()
        vid, oid = v.id, o.id

    m_tok = _login(client, "mem@t.in")
    p_tok = _login(client, "part@t.in")

    # Member cannot access admin or partner endpoints
    assert client.get("/api/admin/overview", headers={"Authorization": f"Bearer {m_tok}"}).status_code == 403
    assert client.get("/api/partner/dashboard", headers={"Authorization": f"Bearer {m_tok}"}).status_code == 403

    # Member can browse venues independently without joining any group & generate code
    assert client.get("/api/venues").status_code == 200
    code_resp = client.post(
        f"/api/venues/{vid}/redeem-code",
        headers={"Authorization": f"Bearer {m_tok}"},
        json={"offer_id": oid},
    )
    assert code_resp.status_code == 201
    redemption_code = code_resp.get_json()["visit"]["redemption_code"]

    # Partner completes eligible ₹15,000 bill -> 12% commission = ₹1,800
    bill_resp = client.post(
        "/api/partner/redemptions/validate",
        headers={"Authorization": f"Bearer {p_tok}"},
        json={
            "redemption_code": redemption_code,
            "action": "complete_bill",
            "eligible_bill_inr": 15000,
            "discount_applied_inr": 2250,
        },
    )
    assert bill_resp.status_code == 200
    assert bill_resp.get_json()["visit"]["commission_amount_inr"] == 1800.0


def test_venue_partner_application_flow(client):
    with client.application.app_context():
        _create_user("Applicant", "owner@venue.in", "+919400000001", role="member")

    tok = _login(client, "owner@venue.in")
    res = client.post(
        "/api/partner/apply",
        headers={"Authorization": f"Bearer {tok}"},
        json={
            "name": "Echoes Terrace Lounge",
            "area": "Khan Market, New Delhi",
            "address": "Middle Lane, Khan Market",
            "description": "Curated rooftop cocktail bar for verified social groups.",
            "contact_phone": "+91-11-4000-1111",
            "proposed_offer": "15% off eligible bills for groups of 6+",
        },
    )
    assert res.status_code == 201
    data = res.get_json()
    assert data["venue"]["partner_status"] == "pending_partner"
    assert data["user"]["role"] == "venue_partner"

    # Applicant can immediately access their partner portal
    dash = client.get("/api/partner/dashboard", headers={"Authorization": f"Bearer {tok}"})
    assert dash.status_code == 200
    assert dash.get_json()["venue"]["name"] == "Echoes Terrace Lounge"


def test_signup_email_otp_and_forgot_password_flow(client):
    import base64

    valid_face_bytes = b"\xff\xd8\xff\xe0" + (b"\x11" * 2048) + b"\xff\xd9"
    valid_face_uri = "data:image/jpeg;base64," + base64.b64encode(valid_face_bytes).decode("ascii")

    # Signup without face verification is blocked (400)
    r_no_face = client.post("/api/auth/register", json={
        "full_name": "Kriti Verma",
        "email": "kriti@example.com",
        "phone": "+919899000111",
        "password": "OldPassword@123",
        "date_of_birth": "1998-04-12",
        "terms_accepted": True,
        "privacy_accepted": True,
    })
    assert r_no_face.status_code == 400

    # Signup with fake non-image / tiny payload is blocked (400)
    r_fake_face = client.post("/api/auth/register", json={
        "full_name": "Kriti Verma",
        "email": "kriti@example.com",
        "phone": "+919899000111",
        "password": "OldPassword@123",
        "date_of_birth": "1998-04-12",
        "terms_accepted": True,
        "privacy_accepted": True,
        "face_verified": True,
        "face_photo_data_url": "data:image/jpeg;base64,aGVsbG8=",
    })
    assert r_fake_face.status_code == 400

    # Valid signup with verified face photo succeeds and stores face photo in DB
    reg = client.post("/api/auth/register", json={
        "full_name": "Kriti Verma",
        "email": "kriti@example.com",
        "phone": "+919899000111",
        "password": "OldPassword@123",
        "date_of_birth": "1998-04-12",
        "terms_accepted": True,
        "privacy_accepted": True,
        "face_verified": True,
        "face_confidence": 94.0,
        "face_detector": "mediapipe_blazeface",
        "face_photo_data_url": valid_face_uri,
    })
    assert reg.status_code == 201
    reg_data = reg.get_json()
    assert reg_data["otp_delivery"]["sent"] is True
    assert reg_data["user"]["avatar_url"].startswith("data:image/jpeg;base64,")
    assert reg_data["user"]["liveness_passed"] is True
    otp_code = reg_data["otp_delivery"]["sandbox_otp_preview"]
    tok = reg_data["token"]

    # Verify signup email OTP
    ver = client.post("/api/auth/otp/verify", headers={"Authorization": f"Bearer {tok}"}, json={
        "identifier": "kriti@example.com",
        "code": otp_code,
    })
    assert ver.status_code == 200
    assert ver.get_json()["user"]["otp_verified"] is True

    # Weak passwords are rejected on signup & password reset
    for bad_pwd in ["short1!", "alllowercase1!", "ALLUPPERCASE1!", "NoDigitsHere!", "NoSpecialChar1", "Has Space@1"]:
        weak_reg = client.post("/api/auth/register", json={
            "full_name": "Weak Pwd",
            "email": "weak@example.com",
            "phone": "+919876543299",
            "password": bad_pwd,
            "terms_accepted": True,
            "privacy_accepted": True,
            "face_verified": True,
        })
        assert weak_reg.status_code == 400

    # Forgot password -> sends OTP to email
    fp = client.post("/api/auth/forgot-password", json={"email": "kriti@example.com"})
    assert fp.status_code == 200
    reset_code = fp.get_json()["sandbox_otp_preview"]

    # Weak reset password rejected cleanly before consuming OTP
    weak_rp = client.post("/api/auth/reset-password", json={
        "email": "kriti@example.com",
        "code": reset_code,
        "new_password": "weak",
    })
    assert weak_rp.status_code == 400

    # Reset password -> verifies OTP and updates password
    rp = client.post("/api/auth/reset-password", json={
        "email": "kriti@example.com",
        "code": reset_code,
        "new_password": "NewPassword@456",
    })
    assert rp.status_code == 200

    # Old password fails, new password succeeds
    assert client.post("/api/auth/login", json={"identifier": "kriti@example.com", "password": "OldPassword@123"}).status_code == 401
    ok_login = client.post("/api/auth/login", json={"identifier": "kriti@example.com", "password": "NewPassword@456"})
    assert ok_login.status_code == 200


def test_matching_engine_polls_attendance_access_and_reservations(client):
    with client.application.app_context():
        host = _create_user("Rhea Host", "rhea@nightgo.in", "+919700000001")
        host.gender = "Female"
        host.nightlife_preferences = {
            "music_genres": ["EDM", "Techno"],
            "venue_types": ["Clubs", "Rooftop parties"],
            "budget_per_night_inr": 2500,
            "preferred_group_size": "5-8",
            "availability": "Weekend",
            "preferred_areas": ["Hauz Khas"],
        }
        f_guest = _create_user("Tara Guest", "tara@nightgo.in", "+919700000002")
        f_guest.gender = "Female"
        f_guest.nightlife_preferences = {
            "music_genres": ["EDM"],
            "venue_types": ["Clubs"],
            "budget_per_night_inr": 2400,
            "preferred_group_size": "5-8",
            "availability": "Weekend",
            "preferred_areas": ["Hauz Khas"],
        }
        m_guest = _create_user("Kabir Guest", "kabir@nightgo.in", "+919700000003")
        m_guest.gender = "Male"
        admin = _create_user("Admin", "adm@nightgo.in", "+919700000004", role="admin")
        partner = _create_user("Partner", "prt@nightgo.in", "+919700000005", role="venue_partner")
        v = Venue(
            partner_user_id=partner.id,
            name="Club Prism",
            slug="club-prism",
            area="Hauz Khas, New Delhi",
            address="HKV",
            category="Nightclubs",
            description="Techno nightclub",
            partner_status="verified_partner",
        )
        db.session.add(v)
        db.session.commit()
        vid = v.id

    h_tok = _login(client, "rhea@nightgo.in")
    f_tok = _login(client, "tara@nightgo.in")
    m_tok = _login(client, "kabir@nightgo.in")
    a_tok = _login(client, "adm@nightgo.in")
    p_tok = _login(client, "prt@nightgo.in")

    # Host creates women-only group
    cp = client.post("/api/plans", headers={"Authorization": f"Bearer {h_tok}"}, json={
        "title": "Ladies Techno Rooftop Night",
        "activity_type": "Club Night",
        "description": "Women-only techno night in HKV",
        "event_date": date.today().isoformat(),
        "start_time": "21:30",
        "meeting_area": "Hauz Khas, New Delhi",
        "venue_id": vid,
        "budget_per_person_inr": 2500,
        "desired_capacity": 6,
        "music_preferences": ["EDM", "Techno"],
        "access_preference": "women_only",
        "joining_method": "open",
    })
    assert cp.status_code == 201
    plan_id = cp.get_json()["plan"]["id"]

    # Male guest blocked by women_only access_preference
    assert client.post(f"/api/plans/{plan_id}/join", headers={"Authorization": f"Bearer {m_tok}"}).status_code == 403

    # AI recommended groups returns explainable match score (not trust score) for female guest
    rec = client.get("/api/plans/recommended", headers={"Authorization": f"Bearer {f_tok}"}).get_json()["plans"]
    assert any(p["id"] == plan_id and p["match"]["is_trust_score"] is False for p in rec)

    # Female guest joins -> chat & polls & attendance unlocked
    jf = client.post(f"/api/plans/{plan_id}/join", headers={"Authorization": f"Bearer {f_tok}"})
    assert jf.status_code == 201
    chat_id = client.get(f"/api/plans/{plan_id}", headers={"Authorization": f"Bearer {f_tok}"}).get_json()["chat_id"]

    # Create poll & vote
    poll_r = client.post(f"/api/chats/{chat_id}/polls", headers={"Authorization": f"Bearer {h_tok}"}, json={
        "question": "Entry time?",
        "poll_type": "time_vote",
        "options": ["9:30 PM", "10:15 PM"],
    })
    assert poll_r.status_code == 201
    poll_id = poll_r.get_json()["poll"]["id"]
    opt_id = poll_r.get_json()["poll"]["options"][0]["id"]
    vote_r = client.post(f"/api/chats/{chat_id}/polls/{poll_id}/vote", headers={"Authorization": f"Bearer {f_tok}"}, json={"option_id": opt_id})
    assert vote_r.status_code == 200
    assert vote_r.get_json()["poll"]["total_votes"] == 1

    # Confirm attendance
    att_r = client.post(f"/api/plans/{plan_id}/attendance", headers={"Authorization": f"Bearer {f_tok}"}, json={"status": "going"})
    assert att_r.status_code == 200
    assert att_r.get_json()["my_attendance"]["status"] == "going"

    # Admin updates matching weights (invalid sum rejected, sum==100 accepted)
    bad_w = client.put("/api/admin/matching-weights", headers={"Authorization": f"Bearer {a_tok}"}, json={"location": 50})
    assert bad_w.status_code == 400
    good_w = client.put("/api/admin/matching-weights", headers={"Authorization": f"Bearer {a_tok}"}, json={
        "location": 25, "availability": 15, "budget": 15, "music": 15, "venue": 10, "social": 10, "group_size": 10
    })
    assert good_w.status_code == 200

    # Venue reservation & partner confirmation + review
    res_r = client.post(f"/api/venues/{vid}/reserve", headers={"Authorization": f"Bearer {h_tok}"}, json={
        "reservation_date": "2026-12-20", "reservation_time": "21:30", "party_size": 6, "plan_id": plan_id
    })
    assert res_r.status_code == 201
    res_id = res_r.get_json()["reservation"]["id"]
    dec_r = client.post(f"/api/partner/reservations/{res_id}/decide", headers={"Authorization": f"Bearer {p_tok}"}, json={"decision": "confirmed"})
    assert dec_r.status_code == 200
    assert dec_r.get_json()["reservation"]["status"] == "confirmed"


def test_health_readiness_headers_and_webhook_security(client):
    h = client.get("/api/health")
    assert h.status_code == 200
    assert h.headers.get("X-Content-Type-Options") == "nosniff"
    assert h.headers.get("X-Frame-Options") == "SAMEORIGIN"
    body = h.get_json()
    assert body["service"] == "nightgo-api"
    assert "readiness" in body
    assert body["readiness"]["payments"] in {"sandbox_test", "razorpay_configured"}

    # Webhook without configured secret cleanly returns 503 instead of silently passing
    wh = client.post("/api/auth/payment/webhook", json={"event": "payment.captured"})
    assert wh.status_code == 503


def test_tidb_uri_normalization_ssl_and_mysql_ddl(monkeypatch):
    import importlib
    import config
    from sqlalchemy.dialects import mysql
    from sqlalchemy.schema import CreateTable

    monkeypatch.delenv("DATABASE_URL", raising=False)
    monkeypatch.setenv("TIDB_HOST", "gateway01.ap-southeast-1.prod.aws.tidbcloud.com")
    monkeypatch.setenv("TIDB_PORT", "4000")
    monkeypatch.setenv("TIDB_USER", "2abc.root")
    monkeypatch.setenv("TIDB_PASSWORD", "p@ss#word")
    monkeypatch.setenv("TIDB_DB_NAME", "nightgo")
    importlib.reload(config)

    assert config.Config.SQLALCHEMY_DATABASE_URI.startswith("mysql+pymysql://2abc.root:p%40ss%23word@gateway01.ap-southeast-1.prod.aws.tidbcloud.com:4000/nightgo")
    assert "ssl" in config.Config.SQLALCHEMY_ENGINE_OPTIONS.get("connect_args", {})

    # Verify SQLAlchemy compiles all core tables to valid MySQL/TiDB DDL with PyMySQL installed
    from extensions import db
    for table in db.metadata.sorted_tables:
        ddl = str(CreateTable(table).compile(dialect=mysql.dialect()))
        assert "CREATE TABLE" in ddl

    # Restore clean Config state
    monkeypatch.delenv("TIDB_HOST", raising=False)
    monkeypatch.delenv("TIDB_USER", raising=False)
    monkeypatch.delenv("TIDB_PASSWORD", raising=False)
    monkeypatch.setenv("DATABASE_URL", "sqlite:///:memory:")
    importlib.reload(config)


def test_admin_dedicated_login_and_venue_creation(client):
    with client.application.app_context():
        admin = User(
            username="nightgoadmin",
            full_name="NIGHT GO Super Admin",
            email="admin@nightgo.in",
            phone="+919810000001",
            date_of_birth=date(1993, 5, 14),
            city_area="Connaught Place, New Delhi",
            role="admin",
            otp_verified=True,
            terms_accepted=True,
            privacy_accepted=True,
        )
        admin.set_password("Nightgo@admin2026@")
        db.session.add(admin)
        _create_user("Member User", "member.test@t.in", "+919000000099")
        db.session.commit()

    # Regular member cannot authenticate on dedicated admin portal endpoint
    r_mem = client.post("/api/admin/login", json={"admin_id": "member.test@t.in", "password": "Secret@123"})
    assert r_mem.status_code == 403

    # Wrong admin password rejected
    r_bad = client.post("/api/admin/login", json={"admin_id": "nightgoadmin", "password": "WrongPassword"})
    assert r_bad.status_code == 401

    # Valid admin ID login succeeds
    r_ok = client.post("/api/admin/login", json={"admin_id": "nightgoadmin", "password": "Nightgo@admin2026@"})
    assert r_ok.status_code == 200
    tok = r_ok.get_json()["token"]
    assert r_ok.get_json()["user"]["username"] == "nightgoadmin"
    assert r_ok.get_json()["user"]["role"] == "admin"

    # Non-admin blocked from creating venues via admin endpoint
    mem_tok = _login(client, "member.test@t.in")
    r_forbid = client.post("/api/admin/venues", headers={"Authorization": f"Bearer {mem_tok}"}, json={
        "name": "Unauthorized Club", "area": "Saket"
    })
    assert r_forbid.status_code == 403

    # Admin can add a real venue directly
    r_venue = client.post("/api/admin/venues", headers={"Authorization": f"Bearer {tok}"}, json={
        "name": "SoHo Delhi",
        "area": "Chanakyapuri",
        "address": "The Ashok Hotel, Chanakyapuri, New Delhi",
        "description": "High-energy nightclub at The Ashok Hotel.",
        "category": "Nightclubs",
        "partner_status": "verified_partner",
        "commission_rate_pct": 12,
        "hours_verified": True,
        "is_late_night": True,
    })
    assert r_venue.status_code == 201
    assert r_venue.get_json()["venue"]["name"] == "SoHo Delhi"

    # Admin forgot password returns Gmail draft to nightgo.info@gmail.com and logs audit event
    r_forgot = client.post("/api/admin/forgot-password", json={
        "admin_id": "nightgoadmin",
        "requester_email": "ops@nightgo.in",
    })
    assert r_forgot.status_code == 200
    f_body = r_forgot.get_json()
    assert f_body["company_email"] == "nightgo.info@gmail.com"
    assert "mail.google.com/mail/" in f_body["gmail_compose_url"]
    assert "nightgo.info%40gmail.com" in f_body["gmail_compose_url"]
    assert "Kindly%20provide%20me%20ID%20and%20password%20for%20admin%20login" in f_body["gmail_compose_url"]


def test_document_upload_age_check_face_verification_and_admin_review(client):
    import io
    from models import Verification

    with client.application.app_context():
        underage = _create_user("Minor User", "minor@t.in", "+919000000077", kyc="not_started", paid=False)
        underage.date_of_birth = date(2012, 1, 1)
        adult = _create_user("Adult User", "adult@t.in", "+919000000078", kyc="not_started", paid=False)
        adult.date_of_birth = date(1999, 5, 15)
        admin = User(
            username="nightgoadmin",
            full_name="NIGHT GO Super Admin",
            email="admin@nightgo.in",
            phone="+919810000001",
            date_of_birth=date(1993, 5, 14),
            role="admin",
            otp_verified=True,
            terms_accepted=True,
            privacy_accepted=True,
        )
        admin.set_password("Nightgo@admin2026@")
        db.session.add(admin)
        db.session.commit()
        adult_id = adult.id

    minor_tok = _login(client, "minor@t.in")
    adult_tok = _login(client, "adult@t.in")

    # Under-18 applicant gets rejected automatically even with valid DOCX + face photo
    r_minor = client.post(
        "/api/auth/kyc/submit",
        headers={"Authorization": f"Bearer {minor_tok}"},
        data={
            "document_type": "AADHAAR_REF",
            "date_of_birth": "2012-01-01",
            "id_last_four": "4821",
            "document_file": (io.BytesIO(b"PK\x03\x04fake-docx-aadhaar"), "aadhaar_minor.docx"),
            "face_photo_file": (io.BytesIO(b"\xff\xd8\xff\xe0" + (b"\x11" * 2048) + b"\xff\xd9"), "selfie_minor.jpg"),
        },
        content_type="multipart/form-data",
    )
    assert r_minor.status_code == 200
    assert r_minor.get_json()["verification"]["status"] == "rejected"
    assert r_minor.get_json()["verification"]["age_verified_18_plus"] is False

    # 18+ applicant uploads PAN .docx + live face selfie -> stored in DB & queued for team review
    r_adult = client.post(
        "/api/auth/kyc/submit",
        headers={"Authorization": f"Bearer {adult_tok}"},
        data={
            "document_type": "PAN_REF",
            "date_of_birth": "1999-05-15",
            "id_last_four": "9912",
            "document_file": (io.BytesIO(b"PK\x03\x04real-docx-pan-content"), "pan_card.docx"),
            "face_photo_file": (io.BytesIO(b"\xff\xd8\xff\xe0" + (b"\x22" * 2048) + b"\xff\xd9"), "live_face.jpg"),
        },
        content_type="multipart/form-data",
    )
    assert r_adult.status_code == 200
    body = r_adult.get_json()
    assert body["verification"]["status"] == "manual_review"
    assert body["verification"]["age_verified_18_plus"] is True
    assert body["verification"]["has_document"] is True
    assert body["verification"]["has_face_photo"] is True
    assert body["verification"]["document_filename"] == "pan_card.docx"
    assert body["team_email"] == "nightgo.info@gmail.com"
    assert "document_data" not in body["verification"]
    assert "face_photo_data" not in body["verification"]

    # DB persistence verified and isolated from regular members
    with client.application.app_context():
        v_row = Verification.query.filter_by(user_id=adult_id).first()
        assert v_row is not None
        assert v_row.document_data.startswith("data:")
        assert v_row.face_photo_data.startswith("data:image/jpeg;base64,")

    assert client.get(
        f"/api/admin/verifications/{adult_id}/document",
        headers={"Authorization": f"Bearer {adult_tok}"},
    ).status_code == 403

    # While verification is in manual_review, member cannot access account routes yet
    w_locked = client.get("/api/wallet", headers={"Authorization": f"Bearer {adult_tok}"})
    assert w_locked.status_code == 403
    assert "3–4 hours" in w_locked.get_json()["error"]
    assert client.get("/api/chats", headers={"Authorization": f"Bearer {adult_tok}"}).status_code == 403
    assert client.get("/api/plans/my-groups", headers={"Authorization": f"Bearer {adult_tok}"}).status_code == 403

    # Admin logs in, downloads stored .docx document, inspects face photo, and approves
    a_tok = client.post(
        "/api/admin/login",
        json={"admin_id": "nightgoadmin", "password": "Nightgo@admin2026@"},
    ).get_json()["token"]
    doc_dl = client.get(
        f"/api/admin/verifications/{adult_id}/document",
        headers={"Authorization": f"Bearer {a_tok}"},
    )
    assert doc_dl.status_code == 200
    assert b"real-docx-pan-content" in doc_dl.data

    verifs = client.get("/api/admin/verifications", headers={"Authorization": f"Bearer {a_tok}"}).get_json()["verifications"]
    adult_v = [x for x in verifs if x["user_id"] == adult_id][0]
    assert adult_v["face_photo_data"].startswith("data:image/jpeg;base64,")

    dec = client.post(
        f"/api/admin/verifications/{adult_id}/decide",
        headers={"Authorization": f"Bearer {a_tok}"},
        json={"status": "approved", "notes": "PAN and live face verified"},
    )
    assert dec.status_code == 200
    assert dec.get_json()["verification"]["status"] == "approved"

    # Once team approves, full account endpoints unlock
    assert client.get("/api/wallet", headers={"Authorization": f"Bearer {adult_tok}"}).status_code == 200
    assert client.get("/api/chats", headers={"Authorization": f"Bearer {adult_tok}"}).status_code == 200
    assert client.get("/api/plans/my-groups", headers={"Authorization": f"Bearer {adult_tok}"}).status_code == 200


def test_account_deletion_terms_groups_cleanup_and_forfeiture(client):
    from services.reward_service import get_wallet_summary

    with client.application.app_context():
        admin = User(
            username="nightgoadmin",
            full_name="NIGHT GO Super Admin",
            email="admin@nightgo.in",
            phone="+919810000001",
            date_of_birth=date(1993, 5, 14),
            role="admin",
            otp_verified=True,
            terms_accepted=True,
            privacy_accepted=True,
        )
        admin.set_password("Nightgo@admin2026@")
        db.session.add(admin)
        host = _create_user("Delete Host", "delhost@t.in", "+919000000081")
        db.session.flush()
        db.session.add(RewardLedger(
            user_id=host.id,
            amount_inr=Decimal("29.70"),
            transaction_type="milestone_cashback",
            status="credited",
            idempotency_key="TEST-DEL-CRED-1",
        ))
        db.session.commit()
        host_id = host.id

    h_tok = _login(client, "delhost@t.in")

    # Host creates two plans
    p1 = client.post("/api/plans", headers={"Authorization": f"Bearer {h_tok}"}, json={
        "title": "Delete Me Group 1", "activity_type": "Night-out", "description": "Test",
        "event_date": "2026-12-25", "start_time": "21:00", "meeting_area": "Hauz Khas", "desired_capacity": 6,
    })
    assert p1.status_code == 201

    # Deletion request without accepting mandatory terms is rejected
    bad_del = client.post("/api/auth/account/delete-request", headers={"Authorization": f"Bearer {h_tok}"}, json={
        "reason": "Leaving", "terms_accepted": True, "groups_deletion_acknowledged": False, "non_refundable_acknowledged": True
    })
    assert bad_del.status_code == 400

    # Deletion request with all terms accepted succeeds
    ok_del = client.post("/api/auth/account/delete-request", headers={"Authorization": f"Bearer {h_tok}"}, json={
        "reason": "Closing my account",
        "terms_accepted": True,
        "groups_deletion_acknowledged": True,
        "non_refundable_acknowledged": True,
    })
    assert ok_del.status_code == 200
    ticket_id = ok_del.get_json()["ticket"]["id"]

    # Admin executes deletion from Admin Portal -> deletes user's groups & forfeits non-refundable wallet credit
    a_tok = client.post("/api/admin/login", json={"admin_id": "nightgoadmin", "password": "Nightgo@admin2026@"}).get_json()["token"]
    exec_r = client.post(
        f"/api/admin/tickets/{ticket_id}/respond",
        headers={"Authorization": f"Bearer {a_tok}"},
        json={"execute_deletion": True},
    )
    assert exec_r.status_code == 200
    summary = exec_r.get_json()["deletion_summary"]
    assert summary["deleted_groups_count"] == 1
    assert summary["forfeited_wallet_inr"] == 29.7

    with client.application.app_context():
        u_after = db.session.get(User, host_id)
        assert u_after.account_status == "deleted"
        assert Plan.query.filter_by(host_id=host_id).count() == 0
        assert get_wallet_summary(host_id)["available_credit_inr"] == 0.0

    # Deleted or unregistered accounts prompt "New to NIGHT GO? Please register first."
    unreg_login = client.post("/api/auth/login", json={"identifier": "never.registered@t.in", "password": "Secret@123"})
    assert unreg_login.status_code == 401
    assert "register first" in unreg_login.get_json()["error"].lower()

    del_login = client.post("/api/auth/login", json={"identifier": "delhost@t.in", "password": "Secret@123"})
    assert del_login.status_code == 403
    assert "register first" in del_login.get_json()["error"].lower()

    # Duplicate active face cannot create multiple accounts, and deleted account enforces 36h cooldown
    import base64
    from datetime import timedelta
    face_a_b64 = "data:image/jpeg;base64," + base64.b64encode(b"\xff\xd8\xff\xe0\x00\x10JFIF_FACE_A_" + (b"A" * 1600)).decode()
    face_b_b64 = "data:image/jpeg;base64," + base64.b64encode(b"\xff\xd8\xff\xe0\x00\x10JFIF_FACE_B_" + (b"B" * 1600)).decode()
    desc_a = [0.2 if i < 32 else 0.0 for i in range(70)]
    desc_a_near = [0.2 if i < 32 else (0.01 if i < 34 else 0.0) for i in range(70)]
    desc_b = [0.0 if i < 32 else 0.2 for i in range(70)]

    reg1 = client.post("/api/auth/register", json={
        "full_name": "Face Owner",
        "email": "faceowner@t.in",
        "phone": "+919000000082",
        "password": "Secret@123",
        "date_of_birth": "1998-04-10",
        "terms_accepted": True,
        "privacy_accepted": True,
        "face_verified": True,
        "face_photo_data_url": face_a_b64,
        "face_descriptor": desc_a,
    })
    assert reg1.status_code == 201
    owner_id = reg1.get_json()["user"]["id"]

    # Attempt second account with different email/phone & new capture of the SAME face -> blocked (409)
    reg_dup_face = client.post("/api/auth/register", json={
        "full_name": "Duplicate Face Attempt",
        "email": "faceowner.alt@t.in",
        "phone": "+919000000083",
        "password": "Secret@123",
        "date_of_birth": "1998-04-10",
        "terms_accepted": True,
        "privacy_accepted": True,
        "face_verified": True,
        "face_photo_data_url": face_b_b64,
        "face_descriptor": desc_a_near,
    })
    assert reg_dup_face.status_code == 409
    assert "multiple accounts" in reg_dup_face.get_json()["error"].lower()

    # Different face can register normally
    reg_diff_face = client.post("/api/auth/register", json={
        "full_name": "Different Person",
        "email": "diffperson@t.in",
        "phone": "+919000000084",
        "password": "Secret@123",
        "date_of_birth": "1998-04-10",
        "terms_accepted": True,
        "privacy_accepted": True,
        "face_verified": True,
        "face_photo_data_url": face_b_b64,
        "face_descriptor": desc_b,
    })
    assert reg_diff_face.status_code == 201

    # Admin deletes faceowner@t.in -> re-registering immediately (email OR same face) blocked for 36 hours
    client.post(f"/api/admin/users/{owner_id}/action", headers={"Authorization": f"Bearer {a_tok}"}, json={"action": "delete"})
    reg_too_soon = client.post("/api/auth/register", json={
        "full_name": "Face Owner Retry",
        "email": "faceowner@t.in",
        "phone": "+919000000082",
        "password": "Secret@123",
        "date_of_birth": "1998-04-10",
        "terms_accepted": True,
        "privacy_accepted": True,
        "face_verified": True,
        "face_photo_data_url": face_a_b64,
        "face_descriptor": desc_a_near,
    })
    assert reg_too_soon.status_code == 403
    assert "36 hours" in reg_too_soon.get_json()["error"].lower()

    # After 36 hours pass, deleted user can register a new account cleanly with same email & face
    with client.application.app_context():
        u_del = db.session.get(User, owner_id)
        u_del.deleted_at = datetime.now(timezone.utc).replace(tzinfo=None) - timedelta(hours=37)
        db.session.commit()

    reg_after_36h = client.post("/api/auth/register", json={
        "full_name": "Face Owner Back",
        "email": "faceowner@t.in",
        "phone": "+919000000082",
        "password": "Secret@123",
        "date_of_birth": "1998-04-10",
        "terms_accepted": True,
        "privacy_accepted": True,
        "face_verified": True,
        "face_photo_data_url": face_a_b64,
        "face_descriptor": desc_a,
    })
    assert reg_after_36h.status_code == 201


def test_profile_completion_percentage_photos_and_100_greeting(client):
    import base64
    face_b64 = "data:image/jpeg;base64," + base64.b64encode(b"\xff\xd8\xff\xe0\x00\x10JFIF_RHEA_" + (b"R" * 1600)).decode()
    photo_1 = "data:image/jpeg;base64," + base64.b64encode(b"\xff\xd8\xff\xe0\x00\x10JFIF_PHOTO1_" + (b"1" * 1600)).decode()
    photo_2 = "data:image/jpeg;base64," + base64.b64encode(b"\xff\xd8\xff\xe0\x00\x10JFIF_PHOTO2_" + (b"2" * 1600)).decode()
    reg = client.post("/api/auth/register", json={
        "full_name": "Rhea Kapoor",
        "email": "rhea.profile@t.in",
        "phone": "+919000000095",
        "password": "Secret@123",
        "date_of_birth": "1999-02-14",
        "terms_accepted": True,
        "privacy_accepted": True,
        "face_verified": True,
        "face_photo_data_url": face_b64,
    })
    assert reg.status_code == 201
    user_init = reg.get_json()["user"]
    tok = reg.get_json()["token"]
    assert user_init["city_area"] == ""
    assert user_init["bio"] == ""
    assert user_init["profile_completion"]["percentage"] == 0
    assert user_init["profile_completion"]["is_complete"] is False

    # Partial update: area + bio + 2 interests => 20 + 20 + 15 = 55%
    r1 = client.put(
        "/api/auth/profile",
        headers={"Authorization": f"Bearer {tok}"},
        json={
            "city_area": "Hauz Khas, New Delhi",
            "bio": "Love rooftop live gigs and meeting verified crews in South Delhi.",
            "interests": ["Clubbing", "Rooftops"],
        },
    )
    assert r1.status_code == 200
    assert r1.get_json()["user"]["profile_completion"]["percentage"] == 55

    # Complete with profile photos + nightlife preferences => 100% and celebratory greeting
    r2 = client.put(
        "/api/auth/profile",
        headers={"Authorization": f"Bearer {tok}"},
        json={
            "profile_photos": [photo_1, photo_2],
            "nightlife_preferences": {
                "music_genres": ["EDM", "Bollywood"],
                "venue_types": ["Rooftop parties", "Lounges"],
            },
        },
    )
    assert r2.status_code == 200
    u_done = r2.get_json()["user"]
    assert len(u_done["profile_photos"]) == 2
    assert u_done["profile_completion"]["percentage"] == 100
    assert u_done["profile_completion"]["is_complete"] is True
    assert "Hey There, Rhea Kapoor, your profile is now 100% completed!" in u_done["profile_completion"]["greeting"]







