from datetime import date, datetime, timedelta
from typing import Dict, List, Optional, Tuple
from models import PlatformSetting, User, Plan, UserBlock


DEFAULT_WEIGHTS: Dict[str, int] = {
    "location": 20,
    "availability": 20,
    "budget": 15,
    "music": 15,
    "venue": 10,
    "social": 10,
    "group_size": 10,
}

# Canonical Delhi NCR sub-region clusters so nearby areas receive partial location match
NCR_CLUSTERS = {
    "south delhi": ["hauz khas", "saket", "greater kailash", "gk", "khan market", "vasant kunj", "defence colony", "nehru place"],
    "central delhi": ["connaught place", "cp", "janpath", "chanakyapuri", "patel nagar", "karol bagh"],
    "west delhi": ["dwarka", "janakpuri", "rajouri garden", "punjabi bagh"],
    "gurugram": ["gurugram", "gurgaon", "cyber hub", "cyberhub", "sector 29", "dlf", "mg road", "golf course"],
    "noida": ["noida", "greater noida", "sector 18", "gardens galleria", "sector 62", "sector 137"],
    "airport": ["aerocity", "mahipalpur"],
}

ACTIVITY_TO_VENUE_MAP = {
    "club night": ["clubs", "nightclubs", "clubbing"],
    "clubbing": ["clubs", "nightclubs", "clubbing"],
    "pub night": ["pubs", "breweries", "microbreweries"],
    "lounge meetup": ["lounges", "speakeasy", "cocktails"],
    "rooftop party": ["rooftop parties", "rooftop restaurants", "rooftops"],
    "live music": ["live music", "concerts", "jazz", "indie"],
    "dinner": ["rooftop restaurants", "bistro", "lounges", "dinner"],
    "night-out": ["clubs", "pubs", "lounges", "rooftop parties"],
    "night drives": ["cafes", "night drives", "courtyard"],
}


def get_matching_weights() -> Dict[str, int]:
    """Load configurable matching weights from DB settings with safe fallback."""
    row = PlatformSetting.query.filter_by(key="matching_weights").first()
    if row and isinstance(row.value_json, dict):
        weights = {k: int(row.value_json.get(k, DEFAULT_WEIGHTS[k])) for k in DEFAULT_WEIGHTS}
        if sum(weights.values()) > 0:
            return weights
    return dict(DEFAULT_WEIGHTS)


def _norm_tokens(items) -> set:
    if not items:
        return set()
    return {str(x).strip().lower() for x in items if str(x).strip()}


def _find_ncr_cluster(area_text: str) -> Optional[str]:
    low = (area_text or "").lower()
    for cluster, keywords in NCR_CLUSTERS.items():
        if any(k in low for k in keywords):
            return cluster
    return None


def _location_score(user_area: str, preferred_areas: List[str], target_area: str) -> Tuple[float, bool]:
    u_areas = [user_area or ""] + list(preferred_areas or [])
    t_low = (target_area or "").lower()
    if not t_low:
        return 0.5, False
    for ua in u_areas:
        ua_low = ua.lower().strip()
        if not ua_low:
            continue
        first_token = ua_low.split(",")[0].strip()
        if first_token and first_token in t_low or t_low in ua_low:
            return 1.0, True
    t_cluster = _find_ncr_cluster(t_low)
    for ua in u_areas:
        if t_cluster and _find_ncr_cluster(ua) == t_cluster:
            return 0.72, True
    return 0.25, False


def _availability_score(user_avail: str, event_date_str: str) -> Tuple[float, bool]:
    if not event_date_str:
        return 0.6, False
    try:
        ev_date = date.fromisoformat(event_date_str[:10])
    except ValueError:
        return 0.6, False
    today = date.today()
    delta = (ev_date - today).days
    avail = (user_avail or "flexible").lower()
    is_weekend = ev_date.weekday() >= 4  # Fri/Sat/Sun

    if "tonight" in avail and delta == 0:
        return 1.0, True
    if "tomorrow" in avail and delta == 1:
        return 1.0, True
    if "weekend" in avail and is_weekend:
        return 0.95, True
    if 0 <= delta <= 7:
        return 0.78, True
    return 0.45, False


def _budget_score(user_budget: int, plan_budget: int) -> Tuple[float, bool]:
    if not user_budget or not plan_budget:
        return 0.65, False
    diff_ratio = abs(user_budget - plan_budget) / max(user_budget, plan_budget, 1)
    if diff_ratio <= 0.2:
        return 1.0, True
    if diff_ratio <= 0.45:
        return 0.72, True
    return 0.3, False


def _overlap_score(set_a: set, set_b: set) -> Tuple[float, bool]:
    if not set_a or not set_b:
        return 0.45, False
    inter = set_a.intersection(set_b)
    if not inter:
        return 0.2, False
    union = set_a.union(set_b)
    ratio = len(inter) / max(len(union), 1)
    score = min(1.0, 0.5 + ratio * 0.9)
    return score, True


def _group_size_score(pref_size: str, capacity: int) -> Tuple[float, bool]:
    s = (pref_size or "").lower()
    if "2-4" in s and 2 <= capacity <= 5:
        return 1.0, True
    if "5-8" in s and 4 <= capacity <= 9:
        return 1.0, True
    if ("8-10" in s or "10" in s) and capacity >= 8:
        return 1.0, True
    return 0.6, False


def _access_compatible(access_pref: str, user_gender: str) -> bool:
    pref = (access_pref or "mixed").lower()
    if pref == "mixed":
        return True
    g = (user_gender or "").strip().lower()
    if pref == "women_only":
        return g in {"female", "woman", "women", "f"}
    if pref == "men_only":
        return g in {"male", "man", "men", "m"}
    return True


def score_user_and_plan(user: Optional[User], plan: Plan, weights: Optional[Dict[str, int]] = None) -> Dict:
    """Compute explainable compatibility score between a User and a Plan."""
    w = weights or get_matching_weights()
    total_weight = sum(w.values()) or 100

    if not user:
        return {
            "score_pct": 75,
            "explanation": "Sign in and set nightlife preferences for personalized AI group matching.",
            "breakdown": {},
            "access_eligible": True,
            "is_trust_score": False,
            "disclaimer": "Compatibility scores reflect nightlife preferences only—not trust or safety.",
        }

    prefs = user.nightlife_preferences or user.preferences or {}
    loc_raw, loc_hit = _location_score(
        user.city_area,
        prefs.get("preferred_areas", []),
        plan.meeting_area,
    )
    avail_raw, avail_hit = _availability_score(prefs.get("availability", "Weekend"), plan.event_date)
    budget_raw, budget_hit = _budget_score(
        int(prefs.get("budget_per_night_inr") or 2000),
        int(plan.budget_per_person_inr or 1500),
    )

    user_music = _norm_tokens(prefs.get("music_genres", [])) | _norm_tokens(user.interests)
    plan_music = _norm_tokens(plan.music_preferences) | _norm_tokens(
        (plan.member_preferences or {}).get("interests", [])
    )
    music_raw, music_hit = _overlap_score(user_music, plan_music)

    user_venues = _norm_tokens(prefs.get("venue_types", []))
    act_key = (plan.activity_type or "").lower()
    plan_venue_hints = set(ACTIVITY_TO_VENUE_MAP.get(act_key, [act_key]))
    venue_raw, venue_hit = _overlap_score(user_venues, plan_venue_hints)

    user_social = _norm_tokens([prefs.get("social_style", "")]) | _norm_tokens(user.interests)
    plan_social = _norm_tokens([plan.activity_type, plan.description[:60]]) | _norm_tokens(
        (plan.member_preferences or {}).get("vibe", [])
    )
    social_raw, social_hit = _overlap_score(user_social, plan_social)

    size_raw, size_hit = _group_size_score(prefs.get("preferred_group_size", "5-8"), plan.desired_capacity)

    weighted_sum = (
        loc_raw * w.get("location", 20)
        + avail_raw * w.get("availability", 20)
        + budget_raw * w.get("budget", 15)
        + music_raw * w.get("music", 15)
        + venue_raw * w.get("venue", 10)
        + social_raw * w.get("social", 10)
        + size_raw * w.get("group_size", 10)
    )
    score_pct = int(round((weighted_sum / total_weight) * 100))
    score_pct = max(35, min(99, score_pct))

    reasons = []
    if music_hit:
        reasons.append("similar music interests")
    if budget_hit:
        reasons.append("budget")
    if loc_hit:
        reasons.append("preferred location")
    if avail_hit:
        reasons.append("schedule match")
    if venue_hit:
        reasons.append("venue style")
    if not reasons:
        reasons.append("active Delhi NCR social circle")

    explanation = f"{score_pct}% compatibility — {', '.join(reasons[:3])}."
    return {
        "score_pct": score_pct,
        "explanation": explanation,
        "access_eligible": _access_compatible(plan.access_preference, user.gender),
        "is_trust_score": False,
        "disclaimer": "Compatibility reflects nightlife interest alignment only and is not a trust or safety score.",
        "breakdown": {
            "location": round(loc_raw * 100),
            "availability": round(avail_raw * 100),
            "budget": round(budget_raw * 100),
            "music": round(music_raw * 100),
            "venue": round(venue_raw * 100),
            "social": round(social_raw * 100),
            "group_size": round(size_raw * 100),
        },
    }


def score_user_and_user(viewer: User, candidate: User, weights: Optional[Dict[str, int]] = None) -> Dict:
    """Compute explainable social interest compatibility between two members (non-dating social fit)."""
    w = weights or get_matching_weights()
    total_weight = sum(w.values()) or 100

    v_prefs = viewer.nightlife_preferences or viewer.preferences or {}
    c_prefs = candidate.nightlife_preferences or candidate.preferences or {}

    loc_raw, loc_hit = _location_score(
        viewer.city_area,
        v_prefs.get("preferred_areas", []),
        candidate.city_area,
    )
    v_avail = str(v_prefs.get("availability", "Weekend")).lower()
    c_avail = str(c_prefs.get("availability", "Weekend")).lower()
    avail_raw = 0.95 if (v_avail == c_avail or "flex" in v_avail or "flex" in c_avail) else 0.55

    budget_raw, budget_hit = _budget_score(
        int(v_prefs.get("budget_per_night_inr") or 2000),
        int(c_prefs.get("budget_per_night_inr") or 2000),
    )

    v_music = _norm_tokens(v_prefs.get("music_genres", [])) | _norm_tokens(viewer.interests)
    c_music = _norm_tokens(c_prefs.get("music_genres", [])) | _norm_tokens(candidate.interests)
    music_raw, music_hit = _overlap_score(v_music, c_music)

    v_venues = _norm_tokens(v_prefs.get("venue_types", []))
    c_venues = _norm_tokens(c_prefs.get("venue_types", []))
    venue_raw, venue_hit = _overlap_score(v_venues, c_venues)

    social_raw = 0.9 if (v_prefs.get("social_style") == c_prefs.get("social_style")) else 0.65
    size_raw = 0.9 if (v_prefs.get("preferred_group_size") == c_prefs.get("preferred_group_size")) else 0.65

    weighted_sum = (
        loc_raw * w.get("location", 20)
        + avail_raw * w.get("availability", 20)
        + budget_raw * w.get("budget", 15)
        + music_raw * w.get("music", 15)
        + venue_raw * w.get("venue", 10)
        + social_raw * w.get("social", 10)
        + size_raw * w.get("group_size", 10)
    )
    score_pct = max(40, min(98, int(round((weighted_sum / total_weight) * 100))))

    reasons = []
    if music_hit:
        reasons.append("shared music taste")
    if loc_hit:
        reasons.append("nearby NCR hangout zones")
    if budget_hit:
        reasons.append("aligned night budget")
    if venue_hit:
        reasons.append("similar venue picks")
    if not reasons:
        reasons.append("Delhi NCR verified community")

    return {
        "score_pct": score_pct,
        "explanation": f"{score_pct}% compatibility — {', '.join(reasons[:3])}.",
        "is_trust_score": False,
    }


def get_recommended_groups_for_user(user: User, limit: int = 8) -> List[Dict]:
    weights = get_matching_weights()
    blocked = {
        b.blocked_id if b.blocker_id == user.id else b.blocker_id
        for b in UserBlock.query.filter((UserBlock.blocker_id == user.id) | (UserBlock.blocked_id == user.id)).all()
    }
    plans = Plan.query.filter(Plan.status == "active", Plan.is_closed.is_(False)).all()
    scored = []
    for p in plans:
        if p.host_id in blocked or p.visibility == "private":
            continue
        if len(p.accepted_memberships()) >= p.desired_capacity:
            continue
        match_info = score_user_and_plan(user, p, weights)
        if not match_info["access_eligible"]:
            continue
        d = p.to_dict(current_user_id=user.id)
        d["match"] = match_info
        scored.append(d)
    scored.sort(key=lambda x: x["match"]["score_pct"], reverse=True)
    return scored[:limit]


def get_recommended_members_for_plan(plan: Plan, viewer: User, limit: int = 12) -> List[Dict]:
    weights = get_matching_weights()
    existing_ids = {m.user_id for m in plan.memberships if m.status in {"accepted", "pending_approval"}}
    blocked = {
        b.blocked_id if b.blocker_id == viewer.id else b.blocker_id
        for b in UserBlock.query.filter((UserBlock.blocker_id == viewer.id) | (UserBlock.blocked_id == viewer.id)).all()
    }
    candidates = User.query.filter(User.account_status == "active", User.role != "admin").all()
    out = []
    for u in candidates:
        if u.id in existing_ids or u.id in blocked or u.id == viewer.id:
            continue
        if not u.is_eligible_member:
            continue
        m_info = score_user_and_plan(u, plan, weights)
        if not m_info["access_eligible"]:
            continue
        pub = u.to_public_dict()
        pub["match"] = m_info
        out.append(pub)
    out.sort(key=lambda x: x["match"]["score_pct"], reverse=True)
    return out[:limit]


def get_people_to_connect(viewer: User, limit: int = 12) -> List[Dict]:
    weights = get_matching_weights()
    blocked = {
        b.blocked_id if b.blocker_id == viewer.id else b.blocker_id
        for b in UserBlock.query.filter((UserBlock.blocker_id == viewer.id) | (UserBlock.blocked_id == viewer.id)).all()
    }
    candidates = User.query.filter(User.account_status == "active", User.role != "admin").all()
    out = []
    for u in candidates:
        if u.id == viewer.id or u.id in blocked:
            continue
        if not u.is_kyc_approved:
            continue
        m_info = score_user_and_user(viewer, u, weights)
        pub = u.to_public_dict()
        pub["match"] = m_info
        out.append(pub)
    out.sort(key=lambda x: x["match"]["score_pct"], reverse=True)
    return out[:limit]
