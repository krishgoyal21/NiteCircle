import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  MapPin,
  PlusCircle,
  Wallet,
  Bell,
  Users,
  Search,
  Sparkles,
  Tag,
  Crown,
} from "lucide-react";
import { apiRequest, getCachedData } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { Plan, Venue, Offer, PublicUser } from "../types";
import { Badge } from "../components/Badge";
import { PlanCard } from "../components/PlanCard";
import { VenueCard } from "../components/VenueCard";
import { ActivationGateModal } from "../components/ActivationGateModal";
import { ProfileCompletionCard } from "../components/ProfileCompletionCard";
import {
  SpotlightCard,
  AnimatedNumber,
  MilestoneRing,
  LivePulse,
  CardSkeletonGrid,
} from "../components/MotionPrimitives";

const NCR_AREAS = [
  "",
  "Hauz Khas",
  "Connaught Place",
  "Aerocity",
  "Saket",
  "Greater Kailash",
  "Dwarka",
  "Cyber Hub",
  "Sector 29",
  "Noida",
  "Greater Noida",
];

const MUSIC_FILTERS = ["", "Bollywood", "EDM", "Punjabi", "Hip-hop", "Techno", "Live music"];

export const HomeDashboardPage: React.FC = () => {
  const { user, unreadNotifications } = useAuth();
  const [plans, setPlans] = useState<Plan[]>(() => getCachedData("/plans")?.plans || []);
  const [recommended, setRecommended] = useState<Plan[]>([]);
  const [people, setPeople] = useState<PublicUser[]>([]);
  const [myGroups, setMyGroups] = useState<Plan[]>(() => getCachedData("/plans/my-groups")?.groups || []);
  const [venues, setVenues] = useState<Venue[]>(() => getCachedData("/venues")?.venues || []);
  const [offers, setOffers] = useState<Offer[]>(() => getCachedData("/venues/offers")?.offers || []);
  const [wallet, setWallet] = useState<any>(() => getCachedData("/wallet")?.wallet || null);
  const [initialLoading, setInitialLoading] = useState(() => !getCachedData("/plans"));

  // Discovery search & filters
  const [searchQ, setSearchQ] = useState("");
  const [timeWindow, setTimeWindow] = useState<"" | "tonight" | "tomorrow" | "weekend">("");
  const [areaFilter, setAreaFilter] = useState("");
  const [musicFilter, setMusicFilter] = useState("");
  const [budgetMax, setBudgetMax] = useState<string>("");
  const [groupType, setGroupType] = useState("");

  const [joiningId, setJoiningId] = useState<number | null>(null);
  const [pendingJoinPlanId, setPendingJoinPlanId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState("");

  const loadData = async () => {
    const params = new URLSearchParams();
    if (searchQ.trim()) params.set("q", searchQ.trim());
    if (timeWindow) params.set("time_window", timeWindow);
    if (areaFilter) params.set("area", areaFilter);
    if (musicFilter) params.set("music", musicFilter);
    if (budgetMax) params.set("budget_max", budgetMax);
    if (groupType) params.set("activity", groupType);

    try {
      const [pRes, recRes, pplRes, gRes, vRes, oRes, wRes] = await Promise.all([
        apiRequest<{ plans: Plan[] }>(`/plans?${params.toString()}`),
        apiRequest<{ plans: Plan[] }>("/plans/recommended").catch(() => ({ plans: [] })),
        apiRequest<{ people: PublicUser[] }>("/plans/people-to-connect").catch(() => ({ people: [] })),
        apiRequest<{ groups: Plan[] }>("/plans/my-groups"),
        apiRequest<{ venues: Venue[] }>(`/venues${searchQ ? `?q=${encodeURIComponent(searchQ)}` : ""}`),
        apiRequest<{ offers: Offer[] }>("/venues/offers").catch(() => ({ offers: [] })),
        apiRequest<{ wallet: any }>("/wallet"),
      ]);
      setPlans(pRes.plans || []);
      setRecommended(recRes.plans || []);
      setPeople(pplRes.people || []);
      setMyGroups(gRes.groups || []);
      setVenues(vRes.venues || []);
      setOffers(oRes.offers || []);
      setWallet(wRes.wallet);
    } catch {
    } finally {
      setInitialLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [timeWindow, areaFilter, musicFilter, budgetMax, groupType]);

  const executeJoin = async (planId: number) => {
    setFeedback("");
    setJoiningId(planId);
    try {
      const res = await apiRequest<any>(`/plans/${planId}/join`, { method: "POST" });
      await loadData();
      setFeedback(
        res.membership?.status === "accepted"
          ? "Joined group! Group chat unlocked automatically."
          : "Join request sent to host!"
      );
    } catch (err: any) {
      setFeedback(err.message);
    } finally {
      setJoiningId(null);
    }
  };

  const handleJoin = async (planId: number) => {
    if (!user || (!user.is_eligible_member && user.role !== "admin")) {
      setPendingJoinPlanId(planId);
      return;
    }
    await executeJoin(planId);
  };

  const highestGroupCount = myGroups.reduce(
    (max, g) => Math.max(max, g.current_member_count || 0),
    0
  );

  const filteredPeople = searchQ.trim()
    ? people.filter(
        (p) =>
          p.full_name.toLowerCase().includes(searchQ.toLowerCase()) ||
          (p.city_area || "").toLowerCase().includes(searchQ.toLowerCase()) ||
          (p.interests || []).some((i) => i.toLowerCase().includes(searchQ.toLowerCase()))
      )
    : people;

  return (
    <div className="space-y-10">
      {/* A. Header & Quick Actions */}
      <div className="nc-card-elevated flex flex-col justify-between gap-6 p-7 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            {user?.is_eligible_member ? (
              <Badge variant="verified" icon="shield">
                Verified NIGHT GO Member
              </Badge>
            ) : (
              <Badge variant="violet" icon="sparkles">
                Free Explorer · ₹99 Only On Group Join
              </Badge>
            )}
            <LivePulse label={user?.city_area || "Delhi NCR"} color="violet" />
          </div>
          <h1 className="mt-3 text-2xl font-extrabold text-white sm:text-3xl">
            Discover Tonight, {user?.full_name.split(" ")[0]}
          </h1>
          <p className="mt-1 text-sm text-[#A6A3AF]">
            Find Your People. Find Your Place. Go Out across Delhi NCR.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link to="/host-dashboard" className="nc-btn-secondary py-2 text-xs">
            <Crown className="h-4 w-4 text-[#C084FC]" />
            Host Dashboard
          </Link>
          <Link to="/venues" className="nc-btn-secondary py-2 text-xs">
            <MapPin className="h-4 w-4 text-[#EC4899]" />
            Explore Places
          </Link>
          <Link to="/notifications" className="nc-btn-secondary py-2 text-xs">
            <Bell className="h-4 w-4 text-[#A855F7]" />
            {unreadNotifications > 0 ? `Alerts (${unreadNotifications})` : "Alerts"}
          </Link>
          <Link to="/create-plan" className="nc-btn-primary py-2.5 text-xs sm:text-sm">
            <PlusCircle className="h-4 w-4" />
            Create a Plan
          </Link>
        </div>
      </div>

      {user && <ProfileCompletionCard user={user} compact ctaTo="/profile" />}

      {user && !user.otp_verified && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#A855F7]/35 bg-[#A855F7]/10 px-5 py-3.5 text-xs">
          <span className="flex items-center gap-2 text-white">
            <Sparkles className="h-4 w-4 text-[#C084FC]" />
            Verify your OTP &amp; complete your 18+ nightlife preferences to boost AI group matches.
          </span>
          <Link to="/onboarding" className="nc-btn-primary py-1.5 text-xs">
            Continue Onboarding →
          </Link>
        </div>
      )}

      {feedback && (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-xl border border-[#22C55E]/40 bg-[#22C55E]/15 px-4 py-3 text-xs text-white"
        >
          {feedback}
        </motion.div>
      )}

      {/* B & D. Search & Discovery Filters */}
      <div className="nc-card space-y-4 p-5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadData();
          }}
          className="flex flex-col gap-3 sm:flex-row"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#A6A3AF]" />
            <input
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="Search people, groups, venues, music or Delhi NCR areas..."
              className="nc-input pl-10"
            />
          </div>
          <button type="submit" className="nc-btn-primary px-5">
            Search Discover
          </button>
        </form>

        <div className="nc-snap-rail pb-1 sm:flex-wrap sm:overflow-visible">
          {[
            { id: "", label: "All Dates" },
            { id: "tonight", label: "Tonight" },
            { id: "tomorrow", label: "Tomorrow" },
            { id: "weekend", label: "Weekend" },
          ].map((tw) => (
            <button
              key={tw.label}
              type="button"
              onClick={() => setTimeWindow(tw.id as any)}
              className={`shrink-0 snap-start rounded-full border px-3.5 py-1.5 text-xs font-semibold transition active:scale-95 ${
                timeWindow === tw.id
                  ? "border-[#A855F7] bg-[#A855F7]/20 text-white"
                  : "border-white/10 bg-[#111017] text-[#A6A3AF] hover:text-white"
              }`}
            >
              {tw.label}
            </button>
          ))}

          <select
            value={areaFilter}
            onChange={(e) => setAreaFilter(e.target.value)}
            className="shrink-0 snap-start rounded-full border border-white/10 bg-[#111017] px-3 py-1.5 text-xs text-white outline-none"
          >
            <option value="">All Delhi NCR Locations</option>
            {NCR_AREAS.filter(Boolean).map((a) => (
              <option key={a} value={a}>{a}</option>
            ))}
          </select>

          <select
            value={musicFilter}
            onChange={(e) => setMusicFilter(e.target.value)}
            className="rounded-full border border-white/10 bg-[#111017] px-3 py-1 text-xs text-white outline-none"
          >
            <option value="">Any Music</option>
            {MUSIC_FILTERS.filter(Boolean).map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>

          <select
            value={budgetMax}
            onChange={(e) => setBudgetMax(e.target.value)}
            className="rounded-full border border-white/10 bg-[#111017] px-3 py-1 text-xs text-white outline-none"
          >
            <option value="">Any Budget</option>
            <option value="1500">Under ₹1,500</option>
            <option value="2500">Under ₹2,500</option>
            <option value="4000">Under ₹4,000</option>
          </select>

          <select
            value={groupType}
            onChange={(e) => setGroupType(e.target.value)}
            className="rounded-full border border-white/10 bg-[#111017] px-3 py-1 text-xs text-white outline-none"
          >
            <option value="">All Categories</option>
            <option value="Club Night">Club Night</option>
            <option value="Pub Night">Pub Night</option>
            <option value="Lounge Meetup">Lounge Meetup</option>
            <option value="Rooftop Party">Rooftop Party</option>
            <option value="Live Music">Live Music</option>
          </select>
        </div>
      </div>

      {/* KPI Summary Row */}
      <div className="grid gap-4 sm:grid-cols-3">
        <SpotlightCard className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#A6A3AF]">My Active Groups</span>
            <Users className="h-4 w-4 text-[#C084FC]" />
          </div>
          <div className="mt-2 text-2xl font-bold text-white">
            <AnimatedNumber value={myGroups.length} />
          </div>
          <Link to="/my-groups" className="mt-2 inline-block text-xs text-[#C084FC] hover:underline">
            View memberships &amp; chats →
          </Link>
        </SpotlightCard>

        <SpotlightCard className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#A6A3AF]">10-Member Milestone</span>
            <MilestoneRing current={Math.min(10, highestGroupCount)} target={10} size={44} />
          </div>
          <div className="mt-1 text-lg font-bold text-white">
            {highestGroupCount >= 10
              ? "Milestone Achieved"
              : `${Math.min(10, highestGroupCount)} / 10 Members`}
          </div>
          <p className="mt-1 text-[11px] text-[#A6A3AF]">
            ₹29.70 promotional credit once per verified account
          </p>
        </SpotlightCard>

        <SpotlightCard className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#A6A3AF]">Shared Group Wallet</span>
            <Wallet className="h-4 w-4 text-[#22C55E]" />
          </div>
          <div className="mt-2 text-2xl font-bold text-[#22C55E]">
            <AnimatedNumber
              value={wallet?.available_credit_inr ?? 0}
              prefix="₹"
              decimals={2}
            />
          </div>
          <Link to="/wallet" className="mt-2 inline-block text-xs text-[#22C55E] hover:underline">
            View wallet &amp; QR redemptions →
          </Link>
        </SpotlightCard>
      </div>

      {/* E1. AI Recommended Groups */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#C084FC]">
              <Sparkles className="h-3.5 w-3.5 text-[#EC4899]" /> AI Person-to-Group Matching
            </div>
            <h2 className="text-xl font-bold text-white">Recommended Groups For You</h2>
          </div>
          <span className="text-[11px] text-[#A6A3AF]">
            Based on your music, budget &amp; Delhi NCR zone (not a trust score)
          </span>
        </div>

        {initialLoading ? (
          <CardSkeletonGrid count={3} />
        ) : (
          <div className="nc-snap-rail pb-1 sm:grid sm:gap-5 sm:overflow-visible md:grid-cols-2 lg:grid-cols-3">
            {(recommended.length > 0 ? recommended : plans).slice(0, 6).map((plan) => (
              <div key={plan.id} className="w-[82vw] max-w-[330px] shrink-0 snap-start sm:w-auto sm:max-w-none">
                <PlanCard
                  plan={plan}
                  onJoin={handleJoin}
                  joiningId={joiningId}
                />
              </div>
            ))}
          </div>
        )}
      </section>

      {/* E2. People You May Connect With */}
      {filteredPeople.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-white">People You May Connect With</h2>
              <p className="text-xs text-[#A6A3AF]">
                Verified social discovery across Delhi NCR — invite or plan a group night out
              </p>
            </div>
          </div>
          <div className="nc-snap-rail pb-1 sm:grid sm:gap-4 sm:overflow-visible sm:grid-cols-2 lg:grid-cols-4">
            {filteredPeople.slice(0, 4).map((person) => (
              <Link
                key={person.id}
                to={`/members/${person.id}`}
                className="nc-card flex w-[72vw] max-w-[270px] shrink-0 snap-start flex-col justify-between p-4 active:scale-[0.98] sm:w-auto sm:max-w-none md:hover:-translate-y-0.5"
              >
                <div>
                  <div className="flex items-center gap-3">
                    {person.avatar_url ? (
                      <img
                        src={person.avatar_url}
                        alt={person.full_name}
                        loading="lazy"
                        decoding="async"
                        className="h-10 w-10 shrink-0 rounded-full border border-white/15 object-cover"
                      />
                    ) : (
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#A855F7] to-[#EC4899] text-xs font-bold text-white">
                        {person.full_name.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold text-white">{person.full_name}</div>
                      <div className="truncate text-[11px] text-[#A6A3AF]">{person.city_area || "Delhi NCR"}</div>
                    </div>
                  </div>
                  {person.match && (
                    <div className="mt-3 rounded-lg border border-[#A855F7]/25 bg-[#A855F7]/10 px-2.5 py-1 text-[11px] font-semibold text-[#C084FC]">
                      {person.match.explanation}
                    </div>
                  )}
                  <div className="mt-3 flex flex-wrap gap-1">
                    {person.interests.slice(0, 3).map((tag) => (
                      <span
                        key={tag}
                        className="rounded-md bg-[#111017] px-2 py-0.5 text-[10px] text-[#A6A3AF]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="mt-3 border-t border-white/[0.06] pt-2.5 text-[11px] font-semibold text-[#C084FC]">
                  View Verified Profile →
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* E3. Trending & Filtered Nightlife Plans */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-white">Groups Near You &amp; Trending Plans</h2>
            <p className="text-xs text-[#A6A3AF]">
              Browse verified social groups — venue visits are optional
            </p>
          </div>
          <Link to="/plans" className="text-xs font-semibold text-[#C084FC] hover:underline">
            View all →
          </Link>
        </div>

        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {plans.slice(0, 6).map((plan) => (
            <PlanCard key={`all-${plan.id}`} plan={plan} onJoin={handleJoin} joiningId={joiningId} />
          ))}
        </div>
      </section>

      {/* E4. Recommended Venues & Exclusive Offers */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-white">Recommended Places &amp; Partner Offers</h2>
            <p className="text-xs text-[#A6A3AF]">
              Verified partner venues vs. general Delhi NCR directory info
            </p>
          </div>
          <div className="flex gap-4">
            <Link to="/offers" className="text-xs font-semibold text-[#EC4899] hover:underline">
              All Offers →
            </Link>
            <Link to="/venues" className="text-xs font-semibold text-[#C084FC] hover:underline">
              All Places →
            </Link>
          </div>
        </div>

        {offers.length > 0 && (
          <div className="grid gap-4 md:grid-cols-2">
            {offers.slice(0, 2).map((o) => (
              <Link
                key={o.id}
                to={`/venues/${o.venue_id}`}
                className="nc-holo-card flex items-center justify-between gap-4 rounded-2xl p-4"
              >
                <div>
                  <Badge variant="success">Partner Offer</Badge>
                  <div className="mt-2 text-sm font-bold text-white">{o.title}</div>
                  <div className="mt-0.5 text-xs text-[#A6A3AF]">
                    {o.venue_name} · Min group {o.min_group_size}+
                  </div>
                </div>
                <Tag className="h-5 w-5 shrink-0 text-[#EC4899]" />
              </Link>
            ))}
          </div>
        )}

        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {venues.slice(0, 3).map((venue) => (
            <VenueCard key={venue.id} venue={venue} />
          ))}
        </div>
      </section>

      <ActivationGateModal
        open={pendingJoinPlanId !== null}
        onClose={() => setPendingJoinPlanId(null)}
        actionLabel="join this group"
        onActivated={async () => {
          if (pendingJoinPlanId) {
            await executeJoin(pendingJoinPlanId);
          }
        }}
      />
    </div>
  );
};
