import React from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Calendar, Clock, MapPin, Users, Lock, Unlock, Award } from "lucide-react";
import { Plan } from "../types";
import { prefetchApi } from "../api/client";
import { Badge } from "./Badge";
import { SpotlightCard, LivePulse } from "./MotionPrimitives";

const ACTIVITY_GRADIENTS: Record<string, string> = {
  Clubbing: "from-fuchsia-600/35 via-violet-700/20 to-transparent",
  "Night-out": "from-violet-600/35 via-indigo-700/20 to-transparent",
  Dinner: "from-amber-500/25 via-rose-600/15 to-transparent",
  "Night drives": "from-cyan-500/30 via-blue-700/20 to-transparent",
  Concerts: "from-purple-600/35 via-pink-600/20 to-transparent",
};

export const PlanCard: React.FC<{
  plan: Plan;
  onJoin?: (planId: number) => void;
  joiningId?: number | null;
}> = ({ plan, onJoin, joiningId }) => {
  const pct = Math.min(100, Math.round((plan.current_member_count / 10) * 100));
  const isAccepted = plan.my_membership_status === "accepted";
  const isPending = plan.my_membership_status === "pending_approval";
  const isFull = plan.current_member_count >= plan.desired_capacity;
  const headerGrad =
    ACTIVITY_GRADIENTS[plan.activity_type] || "from-violet-600/30 via-blue-700/15 to-transparent";

  return (
    <div onMouseEnter={() => prefetchApi(`/plans/${plan.id}`)} className="h-full">
    <SpotlightCard className="flex h-full flex-col justify-between">
      {/* Subtle Top Activity Glow Header */}
      <div className={`bg-gradient-to-b ${headerGrad} px-5 pt-5 pb-3`}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="violet">{plan.activity_type}</Badge>
            {plan.milestone_achieved && (
              <Badge variant="verified" icon="sparkles">
                10-Member Milestone
              </Badge>
            )}
          </div>
          <Badge
            variant={plan.joining_method === "open" ? "blue" : "pending"}
            className="text-[11px]"
          >
            {plan.joining_method === "open" ? (
              <span className="inline-flex items-center gap-1">
                <Unlock className="h-3 w-3" /> Open Join
              </span>
            ) : (
              <span className="inline-flex items-center gap-1">
                <Lock className="h-3 w-3" /> Host Approval
              </span>
            )}
          </Badge>
        </div>

        <Link to={`/plans/${plan.id}`} className="group block">
          <h3 className="text-lg font-bold text-white transition group-hover:text-violet-300">
            {plan.title}
          </h3>
        </Link>
        <p className="mt-1.5 line-clamp-2 text-sm text-slate-400">{plan.description}</p>
      </div>

      <div className="flex flex-1 flex-col justify-between px-5 pb-5">
        <div>
          {plan.host && (
            <div className="mt-2 flex items-center justify-between gap-2.5 rounded-xl border border-white/10 bg-black/30 px-3 py-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-600 via-fuchsia-600 to-blue-600 text-xs font-bold text-white shadow">
                  {plan.host.full_name.slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold text-slate-200">
                    {plan.host.full_name}
                  </div>
                  <div className="text-[11px] text-emerald-300">
                    {plan.host.is_verified ? "Verified Host" : "Verification Pending"}
                  </div>
                </div>
              </div>
              {plan.current_member_count >= 7 && plan.current_member_count < 10 && (
                <LivePulse label="Near 10" color="violet" />
              )}
            </div>
          )}

          <div className="mt-4 grid grid-cols-2 gap-2 text-xs text-slate-300">
            <div className="flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-violet-400" />
              <span>{plan.event_date}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-cyan-400" />
              <span>{plan.start_time}</span>
            </div>
            <div className="col-span-2 flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-violet-400" />
              <span className="truncate">{plan.meeting_area}</span>
            </div>
          </div>

          <div className="mt-4">
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1 font-medium text-slate-300">
                <Users className="h-3.5 w-3.5 text-violet-400" />
                {plan.current_member_count} / {plan.desired_capacity} members
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] text-violet-300">
                <Award className="h-3 w-3" />
                {plan.current_member_count >= 10
                  ? "₹29.70 milestone hit"
                  : `${Math.max(0, 10 - plan.current_member_count)} to ₹29.70`}
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800/90">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${pct}%` }}
                transition={{ duration: 0.7, ease: "easeOut" }}
                className="h-full rounded-full bg-gradient-to-r from-violet-500 via-fuchsia-500 to-cyan-400"
              />
            </div>
          </div>
        </div>

        <div className="mt-5 flex items-center gap-2 border-t border-white/10 pt-4">
          <Link to={`/plans/${plan.id}`} className="nc-btn-secondary flex-1 py-2 text-xs">
            View Details
          </Link>
          {onJoin && !isAccepted && !isPending && !isFull && (
            <button
              onClick={() => onJoin(plan.id)}
              disabled={joiningId === plan.id}
              className="nc-btn-primary nc-shimmer flex-1 py-2 text-xs"
            >
              {joiningId === plan.id
                ? "Joining..."
                : plan.joining_method === "open"
                ? "Join Group"
                : "Request to Join"}
            </button>
          )}
          {isAccepted && (
            <Link to={`/plans/${plan.id}`} className="nc-btn-primary flex-1 py-2 text-xs">
              Open Group
            </Link>
          )}
          {isPending && (
            <span className="flex-1 rounded-xl border border-amber-500/40 bg-amber-500/10 py-2 text-center text-xs font-semibold text-amber-300">
              Request Pending
            </span>
          )}
        </div>
      </div>
    </SpotlightCard>
    </div>
  );
};
