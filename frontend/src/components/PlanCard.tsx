import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Calendar, Clock, MapPin, Users, Lock, Unlock, Award, Sparkles, IndianRupee, Share2, Check } from "lucide-react";
import { Plan } from "../types";
import { prefetchApi } from "../api/client";
import { Badge } from "./Badge";
import { SpotlightCard } from "./MotionPrimitives";

const ACCESS_LABEL: Record<string, string> = {
  mixed: "Mixed Group",
  women_only: "Women-Only",
  men_only: "Men-Only",
};

export const PlanCard: React.FC<{
  plan: Plan;
  onJoin?: (planId: number) => void;
  joiningId?: number | null;
}> = ({ plan, onJoin, joiningId }) => {
  const [copied, setCopied] = useState(false);
  const pct = Math.min(100, Math.round((plan.current_member_count / 10) * 100));
  const isAccepted = plan.my_membership_status === "accepted";
  const isPending = plan.my_membership_status === "pending_approval";
  const isFull = plan.current_member_count >= plan.desired_capacity;
  const availableSeats = Math.max(0, plan.desired_capacity - plan.current_member_count);
  const nearMilestone = !plan.milestone_achieved && plan.current_member_count >= 7 && plan.current_member_count < 10;

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}/plans/${plan.id}`;
    const shareData = {
      title: `${plan.title} · NIGHT GO`,
      text: `Join our ${plan.activity_type} plan in ${plan.meeting_area} (${plan.event_date}) on NIGHT GO`,
      url: shareUrl,
    };
    try {
      if (navigator.share) {
        await navigator.share(shareData);
        return;
      }
    } catch {
      // User dismissed native share sheet
      return;
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures cleanly
    }
  };

  return (
    <div onMouseEnter={() => prefetchApi(`/plans/${plan.id}`)} className="h-full">
      <SpotlightCard className="flex h-full flex-col justify-between p-6">
        <div>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="violet">{plan.activity_type}</Badge>
              {plan.access_preference && plan.access_preference !== "mixed" && (
                <Badge variant="pink">{ACCESS_LABEL[plan.access_preference] || plan.access_preference}</Badge>
              )}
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
                  <Lock className="h-3 w-3" /> Host Approval
                </span>
              )}
            </Badge>
          </div>

          {plan.match && plan.match.score_pct >= 50 && (
            <div className="mb-3 rounded-xl border border-[#A855F7]/30 bg-[#A855F7]/10 px-3 py-1.5 text-[11px]">
              <div className="flex items-center justify-between font-semibold text-[#C084FC]">
                <span className="inline-flex items-center gap-1">
                  <Sparkles className="h-3 w-3 text-[#EC4899]" />
                  {plan.match.score_pct}% Compatibility
                </span>
                <span className="text-[10px] font-normal text-[#A6A3AF]">Interest match</span>
              </div>
              <div className="mt-0.5 truncate text-[10px] text-[#A6A3AF]">
                {plan.match.explanation}
              </div>
            </div>
          )}

          <Link to={`/plans/${plan.id}`} className="group block">
            <h3 className="text-[17px] font-bold leading-snug tracking-tight text-white transition group-hover:text-[#C084FC]">
              {plan.title}
            </h3>
          </Link>
          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#A6A3AF]">
            {plan.description}
          </p>

          {(plan.music_preferences?.length ?? 0) > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {plan.music_preferences.slice(0, 3).map((m) => (
                <span
                  key={m}
                  className="rounded-md border border-white/10 bg-[#111017] px-2 py-0.5 text-[10px] text-[#A6A3AF]"
                >
                  {m}
                </span>
              ))}
            </div>
          )}

          {plan.host && (
            <div className="mt-4 flex items-center justify-between gap-2.5 rounded-xl border border-white/[0.07] bg-[#111017] px-3 py-2">
              <Link to={`/members/${plan.host.id}`} className="flex min-w-0 items-center gap-2.5">
                {plan.host.avatar_url ? (
                  <img
                    src={plan.host.avatar_url}
                    alt={plan.host.full_name}
                    loading="lazy"
                    decoding="async"
                    className="h-7 w-7 shrink-0 rounded-full border border-white/15 object-cover"
                  />
                ) : (
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#A855F7] to-[#EC4899] text-[11px] font-bold text-white">
                    {plan.host.full_name.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold text-white hover:text-[#C084FC]">
                    {plan.host.full_name}
                  </div>
                  <div className="text-[11px] text-[#A6A3AF]">
                    {plan.host.is_verified ? "Verified Host" : "Host"}
                  </div>
                </div>
              </Link>
              <span className="shrink-0 text-[11px] font-semibold text-[#C084FC]">
                {nearMilestone
                  ? `Almost 10 (${availableSeats} left)`
                  : `${availableSeats} ${availableSeats === 1 ? "seat" : "seats"} left`}
              </span>
            </div>
          )}

          <div className="mt-4 grid grid-cols-2 gap-2 text-xs text-white/90">
            <div className="flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-[#A6A3AF]" />
              <span className="tabular-nums">{plan.event_date}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-[#A6A3AF]" />
              <span className="tabular-nums">{plan.start_time}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-[#A6A3AF]" />
              <span className="truncate">{plan.meeting_area}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <IndianRupee className="h-3.5 w-3.5 text-[#A6A3AF]" />
              <span className="tabular-nums">₹{plan.budget_per_person_inr || 1500}/person</span>
            </div>
          </div>

          <div className="mt-4">
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1 font-medium tabular-nums text-white">
                <Users className="h-3.5 w-3.5 text-[#A6A3AF]" />
                {plan.current_member_count} / {plan.desired_capacity}
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] text-[#A6A3AF]">
                <Award className="h-3 w-3 text-[#A855F7]" />
                {plan.current_member_count >= 10
                  ? "₹29.70 milestone unlocked"
                  : `${Math.max(0, 10 - plan.current_member_count)} spots to ₹29.70`}
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
              <div
                style={{ width: `${pct}%` }}
                className="h-full rounded-full bg-gradient-to-r from-[#A855F7] to-[#EC4899] transition-[width] duration-500 ease-out"
              />
            </div>
          </div>
        </div>

        <div className="mt-5 flex items-center gap-2 border-t border-white/[0.07] pt-4">
          <button
            type="button"
            onClick={handleShare}
            aria-label={`Share ${plan.title}`}
            title="Share plan link"
            className="nc-btn-secondary min-h-[40px] shrink-0 px-3 py-2 text-xs"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Share2 className="h-3.5 w-3.5" />}
            {copied && <span className="text-emerald-300">Copied</span>}
          </button>
          <Link to={`/plans/${plan.id}`} className="nc-btn-secondary min-h-[40px] flex-1 py-2 text-xs">
            Details
          </Link>
          {onJoin && !isAccepted && !isPending && !isFull && !plan.is_closed && (
            <button
              onClick={() => onJoin(plan.id)}
              disabled={joiningId === plan.id}
              className="nc-btn-primary flex-1 py-2 text-xs"
            >
              {joiningId === plan.id
                ? "Sending..."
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
            <span className="flex-1 rounded-xl border border-[#F59E0B]/30 bg-[#F59E0B]/10 py-2 text-center text-xs font-medium text-[#F59E0B]">
              Pending Approval
            </span>
          )}
          {!isAccepted && !isPending && (isFull || plan.is_closed) && (
            <span className="flex-1 rounded-xl border border-white/10 bg-white/5 py-2 text-center text-xs text-[#A6A3AF]">
              {plan.is_closed ? "Closed" : "Group Full"}
            </span>
          )}
        </div>
      </SpotlightCard>
    </div>
  );
};
