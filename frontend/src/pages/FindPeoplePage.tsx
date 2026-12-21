import React, { useEffect, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { Search, Filter, PlusCircle, Sparkles } from "lucide-react";
import { apiRequest, getCachedData } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { Plan } from "../types";
import { PlanCard } from "../components/PlanCard";
import { ActivationGateModal } from "../components/ActivationGateModal";
import { StaggerGrid, StaggerItem, CardSkeletonGrid } from "../components/MotionPrimitives";

const ACTIVITIES = [
  "",
  "Club Night",
  "Pub Night",
  "Lounge Meetup",
  "Rooftop Party",
  "Live Music",
  "Other Social Meetup",
  "Clubbing",
  "Dinner",
  "Night drives",
];
const AREAS = [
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
const MUSIC_OPTIONS = ["", "Bollywood", "EDM", "Punjabi", "Hip-hop", "Techno", "Live music"];

export const FindPeoplePage: React.FC = () => {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const cachedInitial = getCachedData("/plans?")?.plans || getCachedData("/plans")?.plans || [];
  const [plans, setPlans] = useState<Plan[]>(cachedInitial);
  const [loading, setLoading] = useState(cachedInitial.length === 0);
  const [joiningId, setJoiningId] = useState<number | null>(null);
  const [pendingJoinId, setPendingJoinId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");

  const [filters, setFilters] = useState({
    q: "",
    activity: searchParams.get("activity") || "",
    area: "",
    date: "",
    time: "",
    time_window: "",
    music: "",
    budget_max: "",
    access_preference: "",
    group_size: "",
    interest: "",
  });

  const fetchPlans = async () => {
    const qs = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v) qs.set(k, v);
    });
    const path = qs.toString() ? `/plans?${qs.toString()}` : "/plans";
    const cached = getCachedData(path)?.plans;
    if (cached) {
      setPlans(cached);
      setLoading(false);
    } else if (plans.length === 0) {
      setLoading(true);
    }

    try {
      const res = await apiRequest<{ plans: Plan[] }>(path);
      setPlans(res.plans || []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPlans();
  }, [
    filters.activity,
    filters.area,
    filters.date,
    filters.time,
    filters.time_window,
    filters.music,
    filters.budget_max,
    filters.access_preference,
    filters.group_size,
  ]);

  const executeJoin = async (planId: number) => {
    setFeedback("");
    setError("");
    setJoiningId(planId);
    try {
      const res = await apiRequest<any>(`/plans/${planId}/join`, { method: "POST" });
      if (res.membership?.status === "accepted") {
        setFeedback("Joined group! Group chat access has been unlocked automatically.");
      } else {
        setFeedback("Join request sent! Host approval is required for this plan.");
      }
      await fetchPlans();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setJoiningId(null);
    }
  };

  const handleJoin = async (planId: number) => {
    if (!user || (!user.is_eligible_member && user.role !== "admin")) {
      setPendingJoinId(planId);
      return;
    }
    await executeJoin(planId);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-violet-300">
            <Sparkles className="h-3.5 w-3.5" /> Primary Journey 01 · Find Your People
          </div>
          <h1 className="mt-1 text-2xl font-extrabold text-white sm:text-3xl">
            Discover Social Plans & Groups
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Explore all plans free. A ₹99/month membership fee applies only when you join or host a
            group—reach 10 members to earn ₹29.70 cashback.
          </p>
        </div>
        <Link to="/create-plan" className="nc-btn-primary shrink-0">
          <PlusCircle className="h-4 w-4" /> Create a Plan
        </Link>
      </div>

      {/* Filters */}
      <div className="nc-card p-5 sm:p-6">
        <div className="mb-4 flex items-center gap-2 text-xs font-semibold text-slate-300">
          <Filter className="h-3.5 w-3.5 text-violet-400" /> Filter Plans
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-500" />
            <input
              value={filters.q}
              onChange={(e) => setFilters({ ...filters, q: e.target.value })}
              onKeyDown={(e) => e.key === "Enter" && fetchPlans()}
              placeholder="Search title, vibe, or interest..."
              className="nc-input pl-9"
            />
          </div>
          <select
            value={filters.activity}
            onChange={(e) => setFilters({ ...filters, activity: e.target.value })}
            className="nc-input"
          >
            {ACTIVITIES.map((a) => (
              <option key={a} value={a}>
                {a || "All Activities"}
              </option>
            ))}
          </select>
          <select
            value={filters.area}
            onChange={(e) => setFilters({ ...filters, area: e.target.value })}
            className="nc-input"
          >
            {AREAS.map((a) => (
              <option key={a} value={a}>
                {a || "All Delhi NCR Areas"}
              </option>
            ))}
          </select>
          <select
            value={filters.time}
            onChange={(e) => setFilters({ ...filters, time: e.target.value })}
            className="nc-input"
          >
            <option value="">Any Time</option>
            <option value="evening">Evening (5 PM – 9 PM)</option>
            <option value="late_night">Late Night (9 PM+)</option>
          </select>
          <input
            type="date"
            value={filters.date}
            onChange={(e) => setFilters({ ...filters, date: e.target.value })}
            className="nc-input"
          />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <select
            value={filters.time_window}
            onChange={(e) => setFilters({ ...filters, time_window: e.target.value })}
            className="nc-input w-36"
          >
            <option value="">All Upcoming</option>
            <option value="tonight">Tonight</option>
            <option value="tomorrow">Tomorrow</option>
            <option value="weekend">This Weekend</option>
          </select>
          <select
            value={filters.music}
            onChange={(e) => setFilters({ ...filters, music: e.target.value })}
            className="nc-input w-40"
          >
            {MUSIC_OPTIONS.map((m) => (
              <option key={m} value={m}>
                {m || "All Music Vibes"}
              </option>
            ))}
          </select>
          <select
            value={filters.budget_max}
            onChange={(e) => setFilters({ ...filters, budget_max: e.target.value })}
            className="nc-input w-40"
          >
            <option value="">Any Budget</option>
            <option value="1500">Under ₹1,500</option>
            <option value="2500">Under ₹2,500</option>
            <option value="4000">Under ₹4,000</option>
          </select>
          <select
            value={filters.access_preference}
            onChange={(e) => setFilters({ ...filters, access_preference: e.target.value })}
            className="nc-input w-40"
          >
            <option value="">All Access Types</option>
            <option value="mixed">Mixed Group</option>
            <option value="women_only">Women-Only</option>
            <option value="men_only">Men-Only</option>
          </select>
          <input
            value={filters.interest}
            onChange={(e) => setFilters({ ...filters, interest: e.target.value })}
            placeholder="Interest (Techno, Jazz...)"
            className="nc-input w-44"
          />
          <button onClick={fetchPlans} className="nc-btn-secondary py-2 text-xs">
            Apply Search
          </button>
          <button
            onClick={() =>
              setFilters({
                q: "",
                activity: "",
                area: "",
                date: "",
                time: "",
                time_window: "",
                music: "",
                budget_max: "",
                access_preference: "",
                group_size: "",
                interest: "",
              })
            }
            className="text-xs text-[#A6A3AF] hover:text-white"
          >
            Reset
          </button>
        </div>
      </div>

      {feedback && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-200">
          {feedback}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
          {error}
        </div>
      )}

      {loading ? (
        <CardSkeletonGrid count={6} />
      ) : plans.length === 0 ? (
        <div className="nc-card p-10 text-center">
          <p className="text-sm text-slate-400">No matching plans found. Start the first group!</p>
          <Link to="/create-plan" className="nc-btn-primary mt-4">
            Create a Plan
          </Link>
        </div>
      ) : (
        <StaggerGrid className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {plans.map((p) => (
            <StaggerItem key={p.id}>
              <PlanCard plan={p} onJoin={handleJoin} joiningId={joiningId} />
            </StaggerItem>
          ))}
        </StaggerGrid>
      )}

      <ActivationGateModal
        open={pendingJoinId !== null}
        actionLabel="Join Group"
        onClose={() => setPendingJoinId(null)}
        onActivated={async () => {
          if (pendingJoinId) await executeJoin(pendingJoinId);
        }}
      />
    </div>
  );
};
