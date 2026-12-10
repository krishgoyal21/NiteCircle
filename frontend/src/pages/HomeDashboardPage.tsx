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
  AlertCircle,
} from "lucide-react";
import { apiRequest } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { Plan, Venue } from "../types";
import { Badge } from "../components/Badge";
import { PlanCard } from "../components/PlanCard";
import { VenueCard } from "../components/VenueCard";
import {
  SpotlightCard,
  AnimatedNumber,
  MilestoneRing,
  LivePulse,
  StaggerGrid,
  StaggerItem,
} from "../components/MotionPrimitives";

export const HomeDashboardPage: React.FC = () => {
  const { user, unreadNotifications } = useAuth();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [myGroups, setMyGroups] = useState<Plan[]>([]);
  const [venues, setVenues] = useState<Venue[]>([]);
  const [wallet, setWallet] = useState<any>(null);
  const [joiningId, setJoiningId] = useState<number | null>(null);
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
    } catch {}
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleJoin = async (planId: number) => {
    setFeedback("");
    setJoiningId(planId);
    try {
      await apiRequest(`/plans/${planId}/join`, { method: "POST" });
      await loadData();
      setFeedback("Group membership / request updated!");
    } catch (err: any) {
      setFeedback(err.message);
    } finally {
      setJoiningId(null);
    }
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
            <Badge
              variant={user?.is_eligible_member ? "verified" : "pending"}
              icon="shield"
            >
              {user?.is_eligible_member ? "Verified & Paid Member" : "Onboarding Incomplete"}
            </Badge>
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

      {/* Onboarding Gate Warning if incomplete */}
      {user && !user.is_eligible_member && (
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-5 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
            <div>
              <div className="text-sm font-bold text-white">
                Complete Verification & ₹99 Registration to Unlock Member-Only Groups
              </div>
              <div className="mt-1 text-xs text-amber-200/90">
                OTP: {user.otp_verified ? "Verified" : "Pending"} · KYC:{" "}
                {user.verification_status} · Payment: {user.payment_status}
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            {!user.otp_verified && (
              <Link to="/otp-verify" className="nc-btn-secondary text-xs">
                Verify OTP
              </Link>
            )}
            {user.verification_status !== "approved" && (
              <Link to="/verification-status" className="nc-btn-secondary text-xs">
                KYC Status
              </Link>
            )}
            {user.payment_status !== "paid" && (
              <Link to="/payment" className="nc-btn-primary text-xs">
                Pay ₹99
              </Link>
            )}
          </div>
        </div>
      )}

      {feedback && (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-xl border border-violet-500/40 bg-violet-500/15 px-4 py-3 text-xs text-violet-100"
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
          <Link to="/plans" className="group block">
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
              Explore Social Plans <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
            </div>
          </Link>
        </SpotlightCard>

        <SpotlightCard
          className="border-cyan-500/35 bg-gradient-to-br from-cyan-900/25 via-[#121830] to-[#0B0F1F] p-6"
          glowColor="rgba(6, 182, 212, 0.25)"
        >
          <Link to="/venues" className="group block">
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
              Browse Delhi NCR Venues <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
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
        <StaggerGrid className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {plans.slice(0, 3).map((plan) => (
            <StaggerItem key={plan.id}>
              <PlanCard plan={plan} onJoin={handleJoin} joiningId={joiningId} />
            </StaggerItem>
          ))}
        </StaggerGrid>
      </div>

      {/* Explore Places Preview */}
      <div>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-white">Explore Places (Independent Discovery)</h2>
          <Link to="/venues" className="text-xs font-semibold text-cyan-300 hover:underline">
            All venues →
          </Link>
        </div>
        <StaggerGrid className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {venues.slice(0, 3).map((v) => (
            <StaggerItem key={v.id}>
              <VenueCard venue={v} />
            </StaggerItem>
          ))}
        </StaggerGrid>
      </div>
    </div>
  );
};
