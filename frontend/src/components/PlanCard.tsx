import React from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Calendar, Clock, MapPin, Users, Lock, Unlock, Award } from "lucide-react";
import { Plan } from "../types";
import { prefetchApi } from "../api/client";
import { Badge } from "./Badge";
import { SpotlightCard } from "./MotionPrimitives";

export const PlanCard: React.FC<{
  plan: Plan;
  onJoin?: (planId: number) => void;
  joiningId?: number | null;
}> = ({ plan, onJoin, joiningId }) => {
  const pct = Math.min(100, Math.round((plan.current_member_count / 10) * 100));
  const isAccepted = plan.my_membership_status === "accepted";
  const isPending = plan.my_membership_status === "pending_approval";
  const isFull = plan.current_member_count >= plan.desired_capacity;

  return (
    <div onMouseEnter={() => prefetchApi(`/plans/${plan.id}`)} className="h-full">
      <SpotlightCard className="flex h-full flex-col justify-between p-5">
        <div>
          <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="violet">{plan.activity_type}</Badge>
              {plan.milestone_achieved && (
                <Badge variant="verified" icon="sparkles">
                  10-Member Milestone
                </Badge>
              )}
            </div>
            <Badge
              variant={plan.joining_method === "open" ? "neutral" : "pending"}
              className="text-[11px]"
            >
              {plan.joining_method === "open" ? (
                <span className="inline-flex items-center gap-1">
                  <Unlock className="h-3 w-3" /> Open
                </span>
              ) : (
                <span className="inline-flex items-center gap-1">
                  <Lock className="h-3 w-3" /> Approval
                </span>
              )}
            </Badge>
          </div>

          <Link to={`/plans/${plan.id}`} className="group block">
            <h3 className="text-[17px] font-bold leading-snug tracking-tight text-white transition group-hover:text-violet-300">
              {plan.title}
            </h3>
          </Link>
          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-400">
            {plan.description}
          </p>

          {plan.host && (
            <div className="mt-4 flex items-center justify-between gap-2.5 rounded-xl border border-white/[0.07] bg-white/[0.02] px-3 py-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-b from-violet-600 to-indigo-700 text-[11px] font-bold text-white">
                  {plan.host.full_name.slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold text-slate-200">
                    {plan.host.full_name}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {plan.host.is_verified ? "Verified Host" : "Host"}
                  </div>
                </div>
              </div>
              {plan.current_member_count >= 7 && plan.current_member_count < 10 && (
                <span className="text-[10px] font-semibold uppercase tracking-wider text-violet-300">
                  Almost 10
                </span>
              )}
            </div>
          )}

          <div className="mt-4 grid grid-cols-2 gap-2 text-xs text-slate-300">
            <div className="flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              <span className="tabular-nums">{plan.event_date}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-slate-400" />
              <span className="tabular-nums">{plan.start_time}</span>
            </div>
            <div className="col-span-2 flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-slate-400" />
              <span className="truncate">{plan.meeting_area}</span>
            </div>
          </div>

          <div className="mt-4">
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1 font-medium tabular-nums text-slate-300">
                <Users className="h-3.5 w-3.5 text-slate-400" />
                {plan.current_member_count} / {plan.desired_capacity}
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                <Award className="h-3 w-3 text-violet-400" />
                {plan.current_member_count >= 10
                  ? "₹29.70 milestone unlocked"
                  : `${Math.max(0, 10 - plan.current_member_count)} spots to ₹29.70`}
              </span>
            </div>
            <div className="h-1 w-full overflow-hidden rounded-full bg-white/[0.08]">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${pct}%` }}
                transition={{ duration: 0.7, ease: "easeOut" }}
                className="h-full rounded-full bg-gradient-to-r from-violet-500 to-indigo-400"
              />
            </div>
          </div>
        </div>

        <div className="mt-5 flex items-center gap-2 border-t border-white/[0.07] pt-4">
          <Link to={`/plans/${plan.id}`} className="nc-btn-secondary flex-1 py-2 text-xs">
            Details
          </Link>
          {onJoin && !isAccepted && !isPending && !isFull && (
            <button
              onClick={() => onJoin(plan.id)}
              disabled={joiningId === plan.id}
              className="nc-btn-primary flex-1 py-2 text-xs"
            >
              {joiningId === plan.id
                ? "Joining..."
                : plan.joining_method === "open"
                ? "Join Group"
                : "Request Join"}
            </button>
          )}
          {isAccepted && (
            <Link to={`/plans/${plan.id}`} className="nc-btn-primary flex-1 py-2 text-xs">
              Open Group
            </Link>
          )}
          {isPending && (
            <span className="flex-1 rounded-xl border border-amber-500/30 bg-amber-500/10 py-2 text-center text-xs font-medium text-amber-200">
              Pending
            </span>
          )}
        </div>
      </SpotlightCard>
    </div>
  );
};
