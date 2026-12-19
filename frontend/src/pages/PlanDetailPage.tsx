import React, { useEffect, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import {
  Calendar,
  Clock,
  MapPin,
  Users,
  MessageSquare,
  Check,
  X,
  UserMinus,
  Flag,
  Ban,
  Edit3,
  Trash2,
  Award,
  Sparkles,
  IndianRupee,
  ShieldCheck,
  Lock,
  Unlock,
} from "lucide-react";
import { apiRequest, getCachedData } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { Badge } from "../components/Badge";
import { ActionModal } from "../components/MotionPrimitives";
import { ActivationGateModal } from "../components/ActivationGateModal";

const ACCESS_LABEL: Record<string, string> = {
  mixed: "Mixed Group",
  women_only: "Women-Only",
  men_only: "Men-Only",
};

export const PlanDetailPage: React.FC = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  const cachedPlan = getCachedData(`/plans/${id}`);
  const [detail, setDetail] = useState<any>(cachedPlan);
  const [loading, setLoading] = useState(!cachedPlan);
  const [gateOpen, setGateOpen] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState<any>({});
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState<{
    targetType: "plan" | "user";
    targetId: number;
    targetUserId?: number;
  } | null>(null);

  const loadPlan = async () => {
    try {
      const res = await apiRequest<any>(`/plans/${id}`);
      setDetail(res);
      setEditForm({
        title: res.plan.title,
        description: res.plan.description,
        event_date: res.plan.event_date,
        start_time: res.plan.start_time,
        meeting_area: res.plan.meeting_area,
        desired_capacity: res.plan.desired_capacity,
        budget_per_person_inr: res.plan.budget_per_person_inr || 1500,
        group_rules: res.plan.group_rules || "",
      });
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPlan();
  }, [id]);

  const executeJoin = async () => {
    setError("");
    setFeedback("");
    try {
      const res = await apiRequest<any>(`/plans/${id}/join`, { method: "POST" });
      setFeedback(
        res.membership?.status === "accepted"
          ? "Joined group! Chat access unlocked."
          : "Join request sent to host."
      );
      await loadPlan();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleJoin = async () => {
    if (!user || (!user.is_eligible_member && user.role !== "admin")) {
      setGateOpen(true);
      return;
    }
    await executeJoin();
  };

  const handleWithdrawOrLeave = async () => {
    setError("");
    try {
      await apiRequest(`/plans/${id}/withdraw`, { method: "POST" });
      setFeedback("Request withdrawn / group left.");
      await loadPlan();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleToggleClose = async (close: boolean) => {
    try {
      await apiRequest(`/plans/${id}/${close ? "close" : "reopen"}`, { method: "POST" });
      setFeedback(close ? "Group closed to new requests." : "Group reopened.");
      await loadPlan();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleDecision = async (membershipId: number, decision: "approve" | "reject") => {
    setError("");
    try {
      await apiRequest(`/plans/${id}/requests/${membershipId}/decide`, {
        method: "POST",
        body: JSON.stringify({ decision }),
      });
      setFeedback(`Request ${decision}d.`);
      await loadPlan();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleRemoveMember = async (memberUserId: number) => {
    try {
      await apiRequest(`/plans/${id}/members/${memberUserId}/remove`, { method: "POST" });
      setFeedback("Member removed from group.");
      await loadPlan();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest(`/plans/${id}`, {
        method: "PUT",
        body: JSON.stringify(editForm),
      });
      setEditing(false);
      setFeedback("Plan updated and group notified.");
      await loadPlan();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const confirmCancelPlan = async () => {
    try {
      await apiRequest(`/plans/${id}/cancel`, { method: "POST" });
      navigate("/plans");
    } catch (err: any) {
      setError(err.message);
    }
  };

  const submitReportModal = async (reason: string) => {
    if (!reportTarget) return;
    try {
      await apiRequest("/safety/report", {
        method: "POST",
        body: JSON.stringify({
          target_type: reportTarget.targetType,
          target_id: reportTarget.targetId,
          target_user_id: reportTarget.targetUserId,
          reason,
        }),
      });
      setFeedback("Report submitted to Platform Safety & Moderation.");
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleBlock = async (targetUserId: number) => {
    try {
      await apiRequest("/safety/block", {
        method: "POST",
        body: JSON.stringify({ user_id: targetUserId }),
      });
      setFeedback("User blocked. You will no longer see their plans or messages.");
    } catch (err: any) {
      setError(err.message);
    }
  };

  if (loading) return <div className="py-12 text-center text-sm text-[#A6A3AF]">Loading group...</div>;
  if (!detail?.plan) return <div className="py-12 text-center text-sm text-rose-300">{error || "Group not found."}</div>;

  const { plan, members, pending_requests, recommended_members, venue, chat_id } = detail;
  const isHost = user?.id === plan.host_id || user?.role === "admin";
  const isAccepted = plan.my_membership_status === "accepted";
  const isPending = plan.my_membership_status === "pending_approval";
  const availableSeats = Math.max(0, plan.desired_capacity - plan.current_member_count);

  return (
    <div className="space-y-6">
      {feedback && (
        <div className="rounded-xl border border-[#22C55E]/40 bg-[#22C55E]/15 p-3 text-xs text-white">
          {feedback}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
          {error}
        </div>
      )}

      <div className="nc-card-elevated overflow-hidden p-6 sm:p-8">
        {plan.cover_image_url && (
          <div className="-mx-6 -mt-6 mb-6 h-48 overflow-hidden sm:-mx-8 sm:-mt-8 sm:h-56">
            <img
              src={plan.cover_image_url}
              alt={plan.title}
              className="h-full w-full object-cover"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = "none";
              }}
            />
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <Badge variant="violet">{plan.activity_type}</Badge>
            <Badge variant={plan.joining_method === "open" ? "neutral" : "pending"}>
              {plan.joining_method === "open" ? "Open Joining" : "Host Approval Mandatory"}
            </Badge>
            <Badge variant="pink">{ACCESS_LABEL[plan.access_preference] || "Mixed Group"}</Badge>
            {plan.milestone_achieved && (
              <Badge variant="verified" icon="sparkles">
                10-Member Milestone Achieved
              </Badge>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {isHost && plan.status !== "cancelled" && (
              <>
                <button onClick={() => setEditing(!editing)} className="nc-btn-secondary py-1.5 text-xs">
                  <Edit3 className="h-3.5 w-3.5" /> Edit
                </button>
                <button
                  onClick={() => handleToggleClose(plan.status === "active")}
                  className="nc-btn-secondary py-1.5 text-xs"
                >
                  {plan.status === "active" ? (
                    <><Lock className="h-3.5 w-3.5" /> Close</>
                  ) : (
                    <><Unlock className="h-3.5 w-3.5" /> Reopen</>
                  )}
                </button>
                <button onClick={() => setCancelOpen(true)} className="nc-btn-secondary py-1.5 text-xs text-rose-300">
                  <Trash2 className="h-3.5 w-3.5" /> Cancel
                </button>
              </>
            )}
            <button
              onClick={() => setReportTarget({ targetType: "plan", targetId: plan.id, targetUserId: plan.host_id })}
              className="nc-btn-secondary py-1.5 text-xs text-[#F59E0B]"
            >
              <Flag className="h-3.5 w-3.5" /> Report
            </button>
          </div>
        </div>

        <h1 className="mt-4 text-2xl font-extrabold text-white sm:text-3xl">{plan.title}</h1>
        <p className="mt-2 text-sm leading-relaxed text-[#A6A3AF]">{plan.description}</p>

        {/* AI Compatibility Match Explanation */}
        {plan.match && (
          <div className="mt-4 rounded-xl border border-[#A855F7]/30 bg-[#A855F7]/10 p-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-bold text-[#C084FC]">
                <Sparkles className="h-4 w-4 text-[#EC4899]" />
                {plan.match.explanation}
              </span>
              <span className="text-[10px] text-[#A6A3AF]">
                Interest alignment score only (not a trust/safety score)
              </span>
            </div>
          </div>
        )}

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <div className="rounded-xl border border-white/10 bg-[#111017] p-3 text-xs">
            <div className="flex items-center gap-1.5 text-[#A6A3AF]">
              <Calendar className="h-3.5 w-3.5 text-[#A855F7]" /> Date
            </div>
            <div className="mt-1 font-bold text-white">{plan.event_date}</div>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#111017] p-3 text-xs">
            <div className="flex items-center gap-1.5 text-[#A6A3AF]">
              <Clock className="h-3.5 w-3.5 text-[#C084FC]" /> Time
            </div>
            <div className="mt-1 font-bold text-white">{plan.start_time}</div>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#111017] p-3 text-xs">
            <div className="flex items-center gap-1.5 text-[#A6A3AF]">
              <MapPin className="h-3.5 w-3.5 text-[#EC4899]" /> Location
            </div>
            <div className="mt-1 font-bold text-white">{plan.meeting_area}</div>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#111017] p-3 text-xs">
            <div className="flex items-center gap-1.5 text-[#A6A3AF]">
              <IndianRupee className="h-3.5 w-3.5 text-[#22C55E]" /> Est. Budget
            </div>
            <div className="mt-1 font-bold text-white">₹{plan.budget_per_person_inr || 1500}/person</div>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#111017] p-3 text-xs">
            <div className="flex items-center gap-1.5 text-[#A6A3AF]">
              <Users className="h-3.5 w-3.5 text-[#22C55E]" /> Capacity
            </div>
            <div className="mt-1 font-bold text-white">
              {plan.current_member_count} / {plan.desired_capacity} ({availableSeats} open)
            </div>
          </div>
        </div>

        {(plan.music_preferences?.length > 0 || plan.group_rules) && (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {plan.music_preferences?.length > 0 && (
              <div className="rounded-xl border border-white/10 bg-[#111017] p-3.5 text-xs">
                <div className="font-bold text-white">Music Vibe</div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {plan.music_preferences.map((m: string) => (
                    <Badge key={m} variant="violet">{m}</Badge>
                  ))}
                </div>
              </div>
            )}
            {plan.group_rules && (
              <div className="rounded-xl border border-white/10 bg-[#111017] p-3.5 text-xs">
                <div className="flex items-center gap-1.5 font-bold text-white">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#22C55E]" /> Group Rules
                </div>
                <p className="mt-1 text-[#A6A3AF]">{plan.group_rules}</p>
              </div>
            )}
          </div>
        )}

        {venue && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#111017] p-3.5 text-xs">
            <div>
              <div className="text-[10px] font-semibold uppercase text-[#C084FC]">Linked Venue</div>
              <div className="text-sm font-bold text-white">{venue.name} · {venue.area}</div>
            </div>
            <Link to={`/venues/${venue.id}`} className="nc-btn-secondary py-1.5 text-xs">
              View Venue &amp; Offers →
            </Link>
          </div>
        )}

        {/* Reward milestone progress bar */}
        <div className="mt-5 rounded-xl border border-[#A855F7]/25 bg-[#A855F7]/10 p-4 text-xs">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 font-bold text-[#C084FC]">
              <Award className="h-4 w-4 text-[#A855F7]" />
              10-Member ₹29.70 Shared Wallet Milestone
            </span>
            <span className="font-semibold text-white">
              {plan.milestone_achieved
                ? "Milestone Credited (First 10 Eligible Snapshotted)"
                : `${plan.current_member_count} / 10 eligible members`}
            </span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#09090D]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#A855F7] to-[#EC4899]"
              style={{ width: `${Math.min(100, plan.current_member_count * 10)}%` }}
            />
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          {isAccepted && chat_id ? (
            <>
              <Link to={`/chat/${chat_id}`} className="nc-btn-primary">
                <MessageSquare className="h-4 w-4" /> Open Group Chat &amp; Polls
              </Link>
              {!isHost && (
                <button onClick={handleWithdrawOrLeave} className="nc-btn-secondary text-rose-300">
                  Leave Group
                </button>
              )}
            </>
          ) : isPending ? (
            <>
              <span className="rounded-xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-4 py-2.5 text-xs font-bold text-[#F59E0B]">
                Join Request Pending Host Approval
              </span>
              <button onClick={handleWithdrawOrLeave} className="nc-btn-secondary text-xs">
                Withdraw Request
              </button>
            </>
          ) : (
            <button
              onClick={handleJoin}
              disabled={plan.is_closed || availableSeats === 0}
              className="nc-btn-primary"
            >
              {plan.is_closed
                ? "Group Closed"
                : availableSeats === 0
                ? "Group Full"
                : plan.joining_method === "open"
                ? "Join This Group"
                : "Request to Join"}
            </button>
          )}
        </div>

        {editing && (
          <form onSubmit={handleSaveEdit} className="mt-6 space-y-3 border-t border-white/10 pt-5">
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                value={editForm.title}
                onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                className="nc-input"
              />
              <input
                value={editForm.meeting_area}
                onChange={(e) => setEditForm({ ...editForm, meeting_area: e.target.value })}
                className="nc-input"
              />
              <input
                type="date"
                value={editForm.event_date}
                onChange={(e) => setEditForm({ ...editForm, event_date: e.target.value })}
                className="nc-input"
              />
              <input
                type="time"
                value={editForm.start_time}
                onChange={(e) => setEditForm({ ...editForm, start_time: e.target.value })}
                className="nc-input"
              />
            </div>
            <textarea
              rows={2}
              value={editForm.description}
              onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
              className="nc-input"
            />
            <button type="submit" className="nc-btn-primary py-2 text-xs">
              Save Group Changes
            </button>
          </form>
        )}
      </div>

      {/* Host Join Requests Panel */}
      {isHost && pending_requests?.length > 0 && (
        <div className="nc-card border-[#F59E0B]/35 p-6">
          <h2 className="text-lg font-bold text-white">
            Pending Join Requests ({pending_requests.length})
          </h2>
          <div className="mt-4 space-y-3">
            {pending_requests.map((req: any) => (
              <div
                key={req.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#111017] p-3.5"
              >
                <div>
                  <Link to={`/members/${req.user_id}`} className="text-sm font-bold text-white hover:text-[#C084FC]">
                    {req.user?.full_name}
                  </Link>
                  <div className="text-xs text-[#A6A3AF]">
                    {req.user?.city_area} · {req.user?.verification_badge}
                  </div>
                  {req.match?.explanation && (
                    <div className="mt-1 text-[11px] text-[#C084FC]">{req.match.explanation}</div>
                  )}
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => handleDecision(req.id, "approve")}
                    className="nc-btn-primary py-1.5 text-xs"
                  >
                    <Check className="h-3.5 w-3.5" /> Approve
                  </button>
                  <button
                    onClick={() => handleDecision(req.id, "reject")}
                    className="nc-btn-secondary py-1.5 text-xs text-rose-300"
                  >
                    <X className="h-3.5 w-3.5" /> Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Group-to-Person AI Recommended Members (Visible to Host) */}
      {isHost && recommended_members?.length > 0 && (
        <div className="nc-card p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase text-[#C084FC]">
                <Sparkles className="h-3.5 w-3.5 text-[#EC4899]" /> AI Group-to-Person Recommendations
              </div>
              <h2 className="text-lg font-bold text-white">Compatible Verified People Near This Plan</h2>
            </div>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {recommended_members.slice(0, 4).map((rm: any) => (
              <Link
                key={rm.id}
                to={`/members/${rm.id}`}
                className="rounded-xl border border-white/10 bg-[#111017] p-3.5 text-xs transition hover:border-[#A855F7]/40"
              >
                <div className="font-bold text-white">{rm.full_name}</div>
                <div className="text-[11px] text-[#A6A3AF]">{rm.city_area}</div>
                {rm.match && (
                  <div className="mt-2 font-semibold text-[#C084FC]">{rm.match.score_pct}% compatibility</div>
                )}
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Accepted Members List */}
      <div className="nc-card p-6">
        <h2 className="text-lg font-bold text-white">
          Verified Group Members ({members?.length || 0})
        </h2>
        <p className="mt-1 text-xs text-[#A6A3AF]">
          Government ID details are strictly masked and never shared with members or venues.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {members?.map((m: any) => (
            <div
              key={m.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#111017] p-3.5"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <Link
                    to={`/members/${m.user_id}`}
                    className="truncate text-sm font-bold text-white hover:text-[#C084FC]"
                  >
                    {m.user?.full_name}
                  </Link>
                  {m.role === "host" && <Badge variant="violet">Host</Badge>}
                </div>
                <div className="text-xs text-[#22C55E]">{m.user?.verification_badge}</div>
                <div className="text-[11px] text-[#A6A3AF]">{m.user?.city_area}</div>
              </div>

              {user && m.user_id !== user.id && (
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setReportTarget({ targetType: "user", targetId: m.user_id, targetUserId: m.user_id })}
                    title="Report Member"
                    className="rounded-lg border border-white/10 p-1.5 text-[#F59E0B] hover:bg-white/10"
                  >
                    <Flag className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => handleBlock(m.user_id)}
                    title="Block Member"
                    className="rounded-lg border border-white/10 p-1.5 text-rose-300 hover:bg-white/10"
                  >
                    <Ban className="h-3.5 w-3.5" />
                  </button>
                  {isHost && m.user_id !== plan.host_id && (
                    <button
                      onClick={() => handleRemoveMember(m.user_id)}
                      title="Remove from group"
                      className="rounded-lg border border-white/10 p-1.5 text-rose-400 hover:bg-white/10"
                    >
                      <UserMinus className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      <ActionModal
        open={cancelOpen}
        title="Cancel This Group?"
        description="All accepted members will receive a cancellation notification and this group will be archived."
        confirmLabel="Yes, Cancel Group"
        danger
        withInput={false}
        onClose={() => setCancelOpen(false)}
        onConfirm={confirmCancelPlan}
      />

      <ActionModal
        open={!!reportTarget}
        title="Submit Safety Report"
        description="Reports are reviewed confidentially by our Safety & Moderation team."
        placeholder="Describe the reason (e.g., Harassment, Spam, Unsafe behavior)..."
        confirmLabel="Submit Report"
        danger
        onClose={() => setReportTarget(null)}
        onConfirm={submitReportModal}
      />

      <ActivationGateModal
        open={gateOpen}
        actionLabel={plan.joining_method === "open" ? "Join This Group" : "Request to Join"}
        onClose={() => setGateOpen(false)}
        onActivated={executeJoin}
      />
    </div>
  );
};
