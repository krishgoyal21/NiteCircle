import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Crown,
  CheckCircle2,
  XCircle,
  Lock,
  Unlock,
  Users,
  MessageSquare,
  PlusCircle,
  Sparkles,
  UserMinus,
} from "lucide-react";
import { apiRequest } from "../api/client";
import { Badge } from "../components/Badge";
import { SpotlightCard } from "../components/MotionPrimitives";

export const HostDashboardPage: React.FC = () => {
  const [data, setData] = useState<any>({ hosted_groups: [], pending_requests_total: [] });
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");

  const loadHostData = async () => {
    try {
      const res = await apiRequest<any>("/plans/host-dashboard");
      setData(res);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHostData();
  }, []);

  const decideRequest = async (planId: number, membershipId: number, decision: "approve" | "reject") => {
    setFeedback("");
    setError("");
    try {
      await apiRequest(`/plans/${planId}/requests/${membershipId}/decide`, {
        method: "POST",
        body: JSON.stringify({ decision }),
      });
      setFeedback(`Request ${decision === "approve" ? "approved & chat unlocked" : "rejected"}.`);
      await loadHostData();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const toggleGroupState = async (planId: number, action: "close" | "reopen" | "cancel") => {
    setFeedback("");
    try {
      await apiRequest(`/plans/${planId}/${action}`, { method: "POST" });
      setFeedback(`Group ${action} action completed.`);
      await loadHostData();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const removeMember = async (planId: number, memberUserId: number) => {
    setFeedback("");
    try {
      await apiRequest(`/plans/${planId}/members/${memberUserId}/remove`, { method: "POST" });
      setFeedback("Member removed and notified.");
      await loadHostData();
    } catch (err: any) {
      setError(err.message);
    }
  };

  if (loading) {
    return <div className="py-12 text-center text-sm text-[#A6A3AF]">Loading Host Dashboard...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C084FC]">
            <Crown className="h-4 w-4 text-[#EC4899]" /> Group Host Console
          </div>
          <h1 className="mt-1 text-2xl font-extrabold text-white sm:text-3xl">Host Dashboard</h1>
          <p className="mt-1 text-sm text-[#A6A3AF]">
            Review join requests with AI compatibility scores, manage group capacity, and track attendance confirmations.
          </p>
        </div>
        <Link to="/create-plan" className="nc-btn-primary">
          <PlusCircle className="h-4 w-4" /> Create New Group
        </Link>
      </div>

      {feedback && (
        <div className="rounded-xl border border-[#22C55E]/40 bg-[#22C55E]/15 p-3 text-xs text-white">
          {feedback}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/15 p-3 text-xs text-rose-200">
          {error}
        </div>
      )}

      {/* Pending Requests Across All Hosted Groups */}
      <div className="nc-card-elevated p-5">
        <h2 className="text-base font-bold text-white">
          Pending Join Requests ({data.pending_requests_total?.length || 0})
        </h2>
        {data.pending_requests_total?.length === 0 ? (
          <p className="mt-2 text-xs text-[#A6A3AF]">No pending join requests across your groups.</p>
        ) : (
          <div className="mt-4 space-y-3">
            {data.pending_requests_total.map((req: any) => (
              <div
                key={req.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/10 bg-[#111017] p-4"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/members/${req.user_id}`}
                      className="text-sm font-bold text-white hover:text-[#C084FC]"
                    >
                      {req.user?.full_name}
                    </Link>
                    {req.user?.is_verified && <Badge variant="verified">Verified</Badge>}
                    {req.match && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#A855F7]/30 bg-[#A855F7]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#C084FC]">
                        <Sparkles className="h-3 w-3 text-[#EC4899]" />
                        {req.match.score_pct}% Fit
                      </span>
                    )}
                  </div>
                  <div className="mt-1 text-xs text-[#A6A3AF]">
                    Requesting: <span className="font-semibold text-white">{req.plan_title}</span> ·{" "}
                    {req.user?.city_area}
                  </div>
                  {req.match?.explanation && (
                    <div className="mt-1 text-[11px] text-[#C084FC]">{req.match.explanation}</div>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => decideRequest(req.plan_id, req.id, "approve")}
                    className="nc-btn-primary py-1.5 text-xs"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                  </button>
                  <button
                    onClick={() => decideRequest(req.plan_id, req.id, "reject")}
                    className="nc-btn-secondary py-1.5 text-xs text-rose-300"
                  >
                    <XCircle className="h-3.5 w-3.5" /> Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Created Groups */}
      <div className="space-y-4">
        <h2 className="text-lg font-bold text-white">
          Your Hosted Groups ({data.hosted_groups?.length || 0})
        </h2>
        {data.hosted_groups?.length === 0 ? (
          <div className="nc-card p-8 text-center">
            <Users className="mx-auto h-8 w-8 text-[#A6A3AF]" />
            <p className="mt-3 text-sm text-[#A6A3AF]">You haven&apos;t hosted any group yet.</p>
            <Link to="/create-plan" className="nc-btn-primary mt-4">
              Create Your First Group
            </Link>
          </div>
        ) : (
          data.hosted_groups.map((g: any) => (
            <SpotlightCard key={g.id} className="p-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="violet">{g.activity_type}</Badge>
                    <Badge variant={g.status === "active" ? "success" : "warning"}>
                      {g.status.toUpperCase()}
                    </Badge>
                    <span className="text-xs text-[#A6A3AF]">
                      {g.current_member_count}/{g.desired_capacity} members ({g.available_seats} seats left)
                    </span>
                  </div>
                  <Link
                    to={`/plans/${g.id}`}
                    className="mt-2 block text-lg font-bold text-white hover:text-[#C084FC]"
                  >
                    {g.title}
                  </Link>
                  <div className="text-xs text-[#A6A3AF]">
                    {g.event_date} at {g.start_time} · {g.meeting_area}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {g.chat_id && (
                    <Link to={`/chat/${g.chat_id}`} className="nc-btn-secondary py-1.5 text-xs">
                      <MessageSquare className="h-3.5 w-3.5" /> Group Chat
                    </Link>
                  )}
                  {g.status === "active" && (
                    <button
                      onClick={() => toggleGroupState(g.id, "close")}
                      className="nc-btn-secondary py-1.5 text-xs"
                    >
                      <Lock className="h-3.5 w-3.5" /> Close Joining
                    </button>
                  )}
                  {g.status === "closed" && (
                    <button
                      onClick={() => toggleGroupState(g.id, "reopen")}
                      className="nc-btn-secondary py-1.5 text-xs"
                    >
                      <Unlock className="h-3.5 w-3.5" /> Reopen
                    </button>
                  )}
                  {g.status !== "cancelled" && (
                    <button
                      onClick={() => toggleGroupState(g.id, "cancel")}
                      className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/20"
                    >
                      Cancel Group
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <div>
                  <div className="mb-2 text-xs font-bold uppercase tracking-wider text-[#A6A3AF]">
                    Accepted Members ({g.accepted_members?.length || 0})
                  </div>
                  <div className="space-y-2">
                    {(g.accepted_members || []).map((m: any) => (
                      <div
                        key={m.id}
                        className="flex items-center justify-between rounded-xl border border-white/[0.07] bg-[#111017] px-3 py-2 text-xs"
                      >
                        <Link to={`/members/${m.user_id}`} className="font-semibold text-white hover:text-[#C084FC]">
                          {m.user?.full_name} {m.role === "host" ? "(Host)" : ""}
                        </Link>
                        {m.role !== "host" && (
                          <button
                            onClick={() => removeMember(g.id, m.user_id)}
                            className="inline-flex items-center gap-1 text-[11px] text-rose-300 hover:text-rose-200"
                          >
                            <UserMinus className="h-3 w-3" /> Remove
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="mb-2 text-xs font-bold uppercase tracking-wider text-[#A6A3AF]">
                    Attendance Confirmations ({g.attendance?.length || 0})
                  </div>
                  {(g.attendance?.length || 0) === 0 ? (
                    <p className="text-xs text-[#A6A3AF]">No members have RSVP&apos;d in chat yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {g.attendance.map((a: any) => (
                        <div
                          key={a.id}
                          className="flex items-center justify-between rounded-xl border border-white/[0.07] bg-[#111017] px-3 py-2 text-xs"
                        >
                          <span className="text-white">{a.user?.full_name}</span>
                          <Badge
                            variant={
                              a.status === "going"
                                ? "success"
                                : a.status === "maybe"
                                ? "warning"
                                : "danger"
                            }
                          >
                            {a.status.replace("_", " ")}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </SpotlightCard>
          ))
        )}
      </div>
    </div>
  );
};
