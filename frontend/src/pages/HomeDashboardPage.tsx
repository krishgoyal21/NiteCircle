import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Compass,
  MapPin,
  PlusCircle,
  Wallet,
  Award,
  Bell,
  Users,
  ArrowRight,
  Sparkles,
} from "lucide-react";
import { apiRequest, getCachedData, prefetchApi } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { Plan, Venue } from "../types";
import { Badge } from "../components/Badge";
import { PlanCard } from "../components/PlanCard";
import { VenueCard } from "../components/VenueCard";
import { ActivationGateModal } from "../components/ActivationGateModal";
import {
  SpotlightCard,
  AnimatedNumber,
  MilestoneRing,
  LivePulse,
  StaggerGrid,
  StaggerItem,
  CardSkeletonGrid,
} from "../components/MotionPrimitives";

export const HomeDashboardPage: React.FC = () => {
  const { user, unreadNotifications } = useAuth();
  const [plans, setPlans] = useState<Plan[]>(() => getCachedData("/plans")?.plans || []);
  const [myGroups, setMyGroups] = useState<Plan[]>(
    () => getCachedData("/plans/my-groups")?.groups || []
  );
  const [venues, setVenues] = useState<Venue[]>(() => getCachedData("/venues")?.venues || []);
  const [wallet, setWallet] = useState<any>(() => getCachedData("/wallet")?.wallet || null);
  const [initialLoading, setInitialLoading] = useState(() => !getCachedData("/plans"));
  const [joiningId, setJoiningId] = useState<number | null>(null);
  const [pendingJoinPlanId, setPendingJoinPlanId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState("");

  const loadData = async () => {
    try {
      const [pRes, gRes, vRes, wRes] = await Promise.all([
        apiRequest<{ plans: Plan[] }>("/plans"),
        apiRequest<{ groups: Plan[] }>("/plans/my-groups"),
        apiRequest<{ venues: Venue[] }>("/venues"),
        apiRequest<{ wallet: any }>("/wallet"),
      ]);
      setPlans(pRes.plans || []);
      setMyGroups(gRes.groups || []);
      setVenues(vRes.venues || []);
      setWallet(wRes.wallet);
    } catch {
    } finally {
      setInitialLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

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

  const suggestedActivities = [
    "Night-out",
    "Clubbing",
    "Dinner",
    "Night drives",
    "Concerts",
    "Casual meetups",
  ];

  const highestGroupCount = myGroups.reduce(
    (max, g) => Math.max(max, g.current_member_count || 0),
    0
  );

  return (
    <div className="space-y-8">
      {/* Personalized Welcome Banner */}
      <div className="nc-card-elevated nc-shimmer flex flex-col justify-between gap-5 p-6 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            {user?.is_eligible_member ? (
              <Badge variant="verified" icon="shield">
                Verified Group Member
              </Badge>
            ) : (
              <Badge variant="violet" icon="sparkles">
                Free Explorer · ₹99 Only On Group Join
              </Badge>
            )}
            <LivePulse label={user?.city_area || "Delhi NCR"} color="violet" />
          </div>
          <h1 className="mt-3 text-2xl font-extrabold text-white sm:text-3xl">
            Good evening, {user?.full_name.split(" ")[0]}
          </h1>
          <p className="mt-1 text-sm text-slate-300">
            Find People. Build Groups. Make Plans. Discover Places across Delhi NCR.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link to="/notifications" className="nc-btn-secondary py-2.5 text-xs">
            <Bell className="h-4 w-4 text-violet-400" />
            Notifications {unreadNotifications > 0 ? `(${unreadNotifications})` : ""}
          </Link>
          <Link to="/create-plan" className="nc-btn-primary nc-shimmer py-2.5 text-xs sm:text-sm">
            <PlusCircle className="h-4 w-4" />
            Quick Create Plan
          </Link>
        </div>
      </div>

      {user && !user.otp_verified && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-violet-500/35 bg-violet-500/10 px-5 py-3.5 text-xs">
          <span className="flex items-center gap-2 text-violet-100">
            <Sparkles className="h-4 w-4 text-violet-300" />
            Confirm your email OTP to secure your account while exploring.
          </span>
          <Link to="/otp-verify" className="nc-btn-primary py-1.5 text-xs">
            Verify Email OTP →
          </Link>
        </div>
      )}

      {feedback && (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-3 text-xs text-emerald-100"
        >
          {feedback}
        </motion.div>
      )}

      {/* Two Visually Prominent Primary Actions */}
      <div className="grid gap-5 md:grid-cols-2">
        <SpotlightCard
          className="border-violet-500/40 bg-gradient-to-br from-violet-900/35 via-[#121830] to-[#0B0F1F] p-6"
          glowColor="rgba(168, 85, 247, 0.28)"
        >
          <Link to="/plans" onMouseEnter={() => prefetchApi("/plans")} className="group block">
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-violet-500/20 px-3 py-1 text-xs font-bold text-violet-200">
                Primary Journey 1
              </span>
              <Compass className="h-7 w-7 text-violet-300 transition duration-300 group-hover:rotate-45" />
            </div>
            <h2 className="mt-4 text-2xl font-extrabold text-white">Find Your People</h2>
            <p className="mt-1.5 text-sm text-slate-300">
              Browse verified social plans in Delhi NCR. Join 2–9 member hangouts or hit 10 members
              for ₹29.70 cashback.
            </p>
            <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-violet-300">
              Explore Social Plans{" "}
              <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
            </div>
          </Link>
        </SpotlightCard>

        <SpotlightCard
          className="border-cyan-500/35 bg-gradient-to-br from-cyan-900/25 via-[#121830] to-[#0B0F1F] p-6"
          glowColor="rgba(6, 182, 212, 0.25)"
        >
          <Link to="/venues" onMouseEnter={() => prefetchApi("/venues")} className="group block">
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-cyan-500/20 px-3 py-1 text-xs font-bold text-cyan-200">
                Primary Journey 2
              </span>
              <MapPin className="h-7 w-7 text-cyan-300 transition duration-300 group-hover:scale-110" />
            </div>
            <h2 className="mt-4 text-2xl font-extrabold text-white">Explore Places</h2>
            <p className="mt-1.5 text-sm text-slate-300">
              Independent venue discovery—check verified partner offers, late-night hours, entry
              rules & group suitability anytime.
            </p>
            <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-cyan-300">
              Browse Delhi NCR Venues{" "}
              <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
            </div>
          </Link>
        </SpotlightCard>
      </div>

      {/* Wallet & Reward Milestone + Current Group Membership */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="nc-holo-card nc-shimmer relative overflow-hidden rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-violet-200">
            <span>Promotional Wallet Balance</span>
            <Wallet className="h-4 w-4 text-emerald-300" />
          </div>
          <div className="mt-2 text-3xl font-extrabold text-white">
            <AnimatedNumber value={wallet?.available_credit_inr ?? 0} decimals={2} prefix="₹" />
          </div>
          <Link
            to="/wallet"
            className="mt-2 inline-block text-xs font-semibold text-violet-200 hover:underline"
          >
            View Reward Ledger →
          </Link>
        </div>

        <SpotlightCard className="flex items-center justify-between gap-4 p-5">
          <div>
            <div className="flex items-center gap-1.5 text-xs text-slate-400">
              <Award className="h-4 w-4 text-violet-400" />
              One-Time ₹29.70 Milestone
            </div>
            <div className="mt-2 text-base font-bold text-white">
              {wallet?.has_claimed_one_time_reward
                ? "Achieved & Credited"
                : "In Progress (0/1 Claimed)"}
            </div>
            <p className="mt-1 text-[11px] text-slate-400">
              Triggered once when any group hits 10 eligible members.
            </p>
          </div>
          <MilestoneRing
            current={wallet?.has_claimed_one_time_reward ? 10 : Math.min(10, highestGroupCount)}
            target={10}
            size={68}
          />
        </SpotlightCard>

        <SpotlightCard className="p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Active Group Memberships</span>
            <Users className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-2 text-3xl font-extrabold text-white">
            <AnimatedNumber value={myGroups.length} />
          </div>
          <Link
            to="/my-groups"
            className="mt-2 inline-block text-xs font-semibold text-cyan-300 hover:underline"
          >
            Open My Groups & Chats →
          </Link>
        </SpotlightCard>
      </div>

      {/* Suggested Social Activities */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold text-white">Suggested Social Activities</h2>
          <Link to="/plans" className="text-xs font-semibold text-violet-300 hover:underline">
            Filter all plans →
          </Link>
        </div>
        <div className="flex flex-wrap gap-2.5">
          {suggestedActivities.map((act) => (
            <motion.div key={act} whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.96 }}>
              <Link
                to={`/plans?activity=${encodeURIComponent(act)}`}
                className="inline-block rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2 text-xs font-semibold text-slate-200 backdrop-blur-md transition hover:border-violet-400/60 hover:bg-violet-500/15 hover:text-white"
              >
                {act}
              </Link>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Nearby & Trending Groups */}
      <div>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-white">Trending & Upcoming Plans in Delhi NCR</h2>
          <Link to="/plans" className="text-xs font-semibold text-violet-300 hover:underline">
            See all plans →
          </Link>
        </div>
        {initialLoading ? (
          <CardSkeletonGrid count={3} />
        ) : (
          <StaggerGrid className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {plans.slice(0, 3).map((plan) => (
              <StaggerItem key={plan.id}>
                <PlanCard plan={plan} onJoin={handleJoin} joiningId={joiningId} />
              </StaggerItem>
            ))}
          </StaggerGrid>
        )}
      </div>

      {/* Explore Places Preview */}
      <div>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-white">Explore Places (Independent Discovery)</h2>
          <Link to="/venues" className="text-xs font-semibold text-cyan-300 hover:underline">
            All venues →
          </Link>
        </div>
        {initialLoading ? (
          <CardSkeletonGrid count={3} />
        ) : (
          <StaggerGrid className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {venues.slice(0, 3).map((v) => (
              <StaggerItem key={v.id}>
                <VenueCard venue={v} />
              </StaggerItem>
            ))}
          </StaggerGrid>
        )}
      </div>

      <ActivationGateModal
        open={pendingJoinPlanId !== null}
        actionLabel="Join Group"
        onClose={() => setPendingJoinPlanId(null)}
        onActivated={async () => {
          if (pendingJoinPlanId) await executeJoin(pendingJoinPlanId);
        }}
      />
    </div>
  );
};
