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
} from "lucide-react";
import { apiRequest, getCachedData } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { Badge } from "../components/Badge";
import { ActionModal } from "../components/MotionPrimitives";
import { ActivationGateModal } from "../components/ActivationGateModal";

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
    const cached = getCachedData(`/plans/${id}`);
    if (cached) {
      setDetail(cached);
      setLoading(false);
    } else if (!detail) {
      setLoading(true);
    }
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

  const handleCancelPlan = () => {
    setCancelOpen(true);
  };

  const confirmCancelPlan = async () => {
    try {
      await apiRequest(`/plans/${id}/cancel`, { method: "POST" });
      navigate("/plans");
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleReport = (targetType: "plan" | "user", targetId: number, targetUserId?: number) => {
    setReportTarget({ targetType, targetId, targetUserId });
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

  if (loading) return <div className="py-12 text-center text-sm text-slate-400">Loading plan...</div>;
  if (!detail?.plan) return <div className="py-12 text-center text-sm text-rose-300">{error || "Plan not found."}</div>;

  const { plan, members, pending_requests, chat_id } = detail;
  const isHost = user?.id === plan.host_id || user?.role === "admin";
  const isAccepted = plan.my_membership_status === "accepted";

  return (
    <div className="space-y-6">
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

      <div className="nc-card-elevated p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <Badge variant="violet">{plan.activity_type}</Badge>
            <Badge variant={plan.joining_method === "open" ? "blue" : "pending"}>
              {plan.joining_method === "open" ? "Open Joining" : "Host Approval Required"}
            </Badge>
            {plan.milestone_achieved && (
              <Badge variant="verified" icon="sparkles">
                10-Member Milestone Achieved
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-2">
            {isHost && plan.status === "active" && (
              <>
                <button onClick={() => setEditing(!editing)} className="nc-btn-secondary py-1.5 text-xs">
                  <Edit3 className="h-3.5 w-3.5" /> Edit
                </button>
                <button onClick={handleCancelPlan} className="nc-btn-secondary py-1.5 text-xs text-rose-300">
                  <Trash2 className="h-3.5 w-3.5" /> Cancel
                </button>
              </>
            )}
            <button
              onClick={() => handleReport("plan", plan.id, plan.host_id)}
              className="nc-btn-secondary py-1.5 text-xs text-amber-300"
            >
              <Flag className="h-3.5 w-3.5" /> Report Plan
            </button>
          </div>
        </div>

        <h1 className="mt-4 text-2xl font-extrabold text-white sm:text-3xl">{plan.title}</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-300">{plan.description}</p>

        <div className="mt-6 grid gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-800 bg-[#080C1A] p-3 text-xs">
            <div className="flex items-center gap-1.5 text-slate-400">
              <Calendar className="h-3.5 w-3.5 text-violet-400" /> Date
            </div>
            <div className="mt-1 font-bold text-white">{plan.event_date}</div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#080C1A] p-3 text-xs">
            <div className="flex items-center gap-1.5 text-slate-400">
              <Clock className="h-3.5 w-3.5 text-blue-400" /> Time
            </div>
            <div className="mt-1 font-bold text-white">{plan.start_time}</div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#080C1A] p-3 text-xs">
            <div className="flex items-center gap-1.5 text-slate-400">
              <MapPin className="h-3.5 w-3.5 text-violet-400" /> Area
            </div>
            <div className="mt-1 font-bold text-white">{plan.meeting_area}</div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#080C1A] p-3 text-xs">
            <div className="flex items-center gap-1.5 text-slate-400">
              <Users className="h-3.5 w-3.5 text-emerald-400" /> Group Size
            </div>
            <div className="mt-1 font-bold text-white">
              {plan.current_member_count} / {plan.desired_capacity}
            </div>
          </div>
        </div>

        {/* Reward milestone progress bar */}
        <div className="mt-5 rounded-xl border border-violet-500/25 bg-violet-500/10 p-4 text-xs">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 font-bold text-violet-200">
              <Award className="h-4 w-4 text-violet-400" />
              10-Member ₹29.70 Cashback Milestone
            </span>
            <span className="font-semibold text-white">
              {plan.milestone_achieved
                ? "Milestone Credited (First 10 Eligible Snapshotted)"
                : `${plan.current_member_count} / 10 eligible members`}
            </span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-900">
            <div
              className="h-full rounded-full bg-gradient-to-r from-violet-500 to-blue-500"
              style={{ width: `${Math.min(100, plan.current_member_count * 10)}%` }}
            />
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          {isAccepted && chat_id ? (
            <Link to={`/chat/${chat_id}`} className="nc-btn-primary">
              <MessageSquare className="h-4 w-4" /> Open Group Chat
            </Link>
          ) : plan.my_membership_status === "pending_approval" ? (
            <span className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs font-bold text-amber-300">
              Join Request Pending Host Approval
            </span>
          ) : (
            <button onClick={handleJoin} className="nc-btn-primary">
              {plan.joining_method === "open" ? "Join This Group" : "Request to Join"}
            </button>
          )}
        </div>

        {editing && (
          <form onSubmit={handleSaveEdit} className="mt-6 space-y-3 border-t border-slate-800 pt-5">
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
              Save Plan Changes
            </button>
          </form>
        )}
      </div>

      {/* Host Join Requests Panel */}
      {isHost && pending_requests?.length > 0 && (
        <div className="nc-card p-6 border-amber-500/35">
          <h2 className="text-lg font-bold text-white">
            Pending Join Requests ({pending_requests.length})
          </h2>
          <div className="mt-4 space-y-3">
            {pending_requests.map((req: any) => (
              <div
                key={req.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#080C1A] p-3.5"
              >
                <div>
                  <div className="text-sm font-bold text-white">{req.user?.full_name}</div>
                  <div className="text-xs text-slate-400">
                    {req.user?.city_area} · {req.user?.verification_badge}
                  </div>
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

      {/* Accepted Members List */}
      <div className="nc-card p-6">
        <h2 className="text-lg font-bold text-white">
          Verified Group Members ({members?.length || 0})
        </h2>
        <p className="mt-1 text-xs text-slate-400">
          Government ID details are strictly masked and never shared with members or venues.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {members?.map((m: any) => (
            <div
              key={m.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#080C1A] p-3.5"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm font-bold text-white">{m.user?.full_name}</span>
                  {m.role === "host" && <Badge variant="violet">Host</Badge>}
                </div>
                <div className="text-xs text-emerald-300">{m.user?.verification_badge}</div>
                <div className="text-[11px] text-slate-400">{m.user?.city_area}</div>
              </div>

              {user && m.user_id !== user.id && (
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => handleReport("user", m.user_id, m.user_id)}
                    title="Report Member"
                    className="rounded-lg border border-slate-800 p-1.5 text-amber-300 hover:bg-slate-800"
                  >
                    <Flag className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => handleBlock(m.user_id)}
                    title="Block Member"
                    className="rounded-lg border border-slate-800 p-1.5 text-rose-300 hover:bg-slate-800"
                  >
                    <Ban className="h-3.5 w-3.5" />
                  </button>
                  {isHost && m.user_id !== plan.host_id && (
                    <button
                      onClick={() => handleRemoveMember(m.user_id)}
                      title="Remove from group"
                      className="rounded-lg border border-slate-800 p-1.5 text-rose-400 hover:bg-slate-800"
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
        title="Cancel This Plan?"
        description="All accepted members will receive a cancellation notification and this plan will be archived."
        confirmLabel="Yes, Cancel Plan"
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
