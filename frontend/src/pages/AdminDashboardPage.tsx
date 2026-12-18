import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ShieldCheck,
  Users,
  Award,
  Building2,
  Flag,
  LifeBuoy,
  FileText,
  Settings,
  RefreshCw,
  BarChart3,
  MessageSquare,
  CreditCard,
  Sliders,
  Download,
} from "lucide-react";
import { apiRequest, getStoredToken } from "../api/client";
import { Badge } from "../components/Badge";
import { ActionModal } from "../components/MotionPrimitives";

type AdminTab =
  | "overview"
  | "users"
  | "verifications"
  | "payments"
  | "plans"
  | "chat_mod"
  | "rewards"
  | "venues"
  | "reports"
  | "tickets"
  | "matching"
  | "audit"
  | "settings";

export const AdminDashboardPage: React.FC = () => {
  const [tab, setTab] = useState<AdminTab>("overview");
  const [overview, setOverview] = useState<any>(null);
  const [readiness, setReadiness] = useState<any>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [verifs, setVerifs] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [plans, setPlans] = useState<any[]>([]);
  const [messages, setMessages] = useState<any[]>([]);
  const [rewards, setRewards] = useState<any>({ ledger: [], snapshots: [] });
  const [venuesData, setVenuesData] = useState<any>({ venues: [], visits: [] });
  const [reports, setReports] = useState<any[]>([]);
  const [tickets, setTickets] = useState<any[]>([]);
  const [ticketToRespond, setTicketToRespond] = useState<number | null>(null);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [settings, setSettings] = useState<any[]>([]);
  const [matchingWeights, setMatchingWeights] = useState<Record<string, number>>({
    location: 20,
    availability: 20,
    budget: 15,
    music: 15,
    venue: 10,
    social: 10,
    group_size: 10,
  });
  const [userSearch, setUserSearch] = useState("");
  const [newVenue, setNewVenue] = useState({
    name: "",
    area: "",
    address: "",
    description: "",
    category: "Nightclubs",
    price_band: "₹2,500 for two",
    partner_status: "verified_partner",
    commission_rate_pct: 12,
    hours_verified: false,
    is_late_night: false,
  });
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");

  const loadTab = async (activeTab: AdminTab) => {
    setError("");
    try {
      if (activeTab === "overview") {
        const [res, hRes] = await Promise.all([
          apiRequest<any>("/admin/overview"),
          apiRequest<any>("/health").catch(() => null),
        ]);
        setOverview(res.overview);
        if (hRes?.readiness) setReadiness(hRes.readiness);
      } else if (activeTab === "users") {
        const res = await apiRequest<any>(`/admin/users?q=${encodeURIComponent(userSearch)}`);
        setUsers(res.users || []);
      } else if (activeTab === "verifications") {
        const res = await apiRequest<any>("/admin/verifications");
        setVerifs(res.verifications || []);
      } else if (activeTab === "payments") {
        const res = await apiRequest<any>("/admin/payments");
        setPayments(res.payments || []);
      } else if (activeTab === "plans") {
        const res = await apiRequest<any>("/admin/plans");
        setPlans(res.plans || []);
      } else if (activeTab === "chat_mod") {
        const res = await apiRequest<any>("/admin/messages");
        setMessages(res.messages || []);
      } else if (activeTab === "rewards") {
        const res = await apiRequest<any>("/admin/rewards");
        setRewards(res);
      } else if (activeTab === "venues") {
        const res = await apiRequest<any>("/admin/venues");
        setVenuesData(res);
      } else if (activeTab === "reports") {
        const res = await apiRequest<any>("/admin/reports");
        setReports(res.reports || []);
      } else if (activeTab === "tickets") {
        const res = await apiRequest<any>("/admin/tickets");
        setTickets(res.tickets || []);
      } else if (activeTab === "audit") {
        const res = await apiRequest<any>("/admin/audit-logs");
        setAuditLogs(res.audit_logs || []);
      } else if (activeTab === "matching") {
        const res = await apiRequest<any>("/admin/matching-weights");
        if (res.weights) setMatchingWeights(res.weights);
      } else if (activeTab === "settings") {
        const res = await apiRequest<any>("/admin/settings");
        setSettings(res.settings || []);
      }
    } catch (err: any) {
      setError(err.message);
    }
  };

  useEffect(() => {
    loadTab(tab);
  }, [tab]);

  const userAction = async (uid: number, action: string) => {
    await apiRequest(`/admin/users/${uid}/action`, {
      method: "POST",
      body: JSON.stringify({ action, reason: `Admin action: ${action}` }),
    });
    setFeedback(`User #${uid} updated (${action}).`);
    loadTab("users");
  };

  const decideVerif = async (uid: number, status: string) => {
    await apiRequest(`/admin/verifications/${uid}/decide`, {
      method: "POST",
      body: JSON.stringify({ status, notes: `Admin review: ${status}` }),
    });
    setFeedback(`Verification for user #${uid} set to ${status}.`);
    loadTab("verifications");
  };

  const retryReward = async (ledgerId: number) => {
    await apiRequest(`/admin/rewards/${ledgerId}/retry`, { method: "POST" });
    setFeedback(`Reward ledger #${ledgerId} retried & reconciled.`);
    loadTab("rewards");
  };

  const updateVenuePartner = async (venueId: number, partnerStatus: string, commissionRate: number) => {
    await apiRequest(`/admin/venues/${venueId}/partner-config`, {
      method: "PUT",
      body: JSON.stringify({ partner_status: partnerStatus, commission_rate_pct: commissionRate }),
    });
    setFeedback(`Venue #${venueId} agreement updated.`);
    loadTab("venues");
  };

  const settleVisit = async (visitId: number) => {
    await apiRequest(`/admin/visits/${visitId}/settle`, { method: "POST" });
    setFeedback(`Visit commission #${visitId} marked settled.`);
    loadTab("venues");
  };

  const resolveReport = async (reportId: number, status: string, suspendUser = false) => {
    await apiRequest(`/admin/reports/${reportId}/resolve`, {
      method: "POST",
      body: JSON.stringify({ status, suspend_target_user: suspendUser, resolution_notes: `Resolved: ${status}` }),
    });
    setFeedback(`Report #${reportId} updated.`);
    loadTab("reports");
  };

  const respondTicket = (ticketId: number) => {
    setTicketToRespond(ticketId);
  };

  const submitTicketResponse = async (resp: string) => {
    if (!ticketToRespond) return;
    await apiRequest(`/admin/tickets/${ticketToRespond}/respond`, {
      method: "POST",
      body: JSON.stringify({ status: "resolved", admin_response: resp }),
    });
    setFeedback(`Support ticket #${ticketToRespond} resolved.`);
    loadTab("tickets");
  };

  const saveMatchingWeights = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setFeedback("");
    try {
      const res = await apiRequest<any>("/admin/matching-weights", {
        method: "PUT",
        body: JSON.stringify(matchingWeights),
      });
      setMatchingWeights(res.weights);
      setFeedback("AI matching weights updated across Discover & Host dashboards.");
    } catch (err: any) {
      setError(err.message);
    }
  };

  const TABS: [AdminTab, string, any][] = [
    ["overview", "Overview", ShieldCheck],
    ["users", "Users", Users],
    ["verifications", "Verification", ShieldCheck],
    ["payments", "Payments", CreditCard],
    ["plans", "Plans & Groups", Users],
    ["chat_mod", "Chat Mod", MessageSquare],
    ["rewards", "Rewards", Award],
    ["venues", "Venues & Partners", Building2],
    ["reports", "Reports", Flag],
    ["tickets", "Support", LifeBuoy],
    ["matching", "Matching Config", Sliders],
    ["audit", "Audit Logs", FileText],
    ["settings", "Policy Settings", Settings],
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white sm:text-3xl">
            Platform Admin & Operations Console
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Delhi NCR Pilot Governance · Role-protected backend operations, KYC review, ledger reconciliation & partner agreements.
          </p>
        </div>
        <Link to="/admin/analytics" className="nc-btn-primary text-xs">
          <BarChart3 className="h-4 w-4" /> BI Analytics & Financial Model
        </Link>
      </div>

      {/* Navigation Tabs */}
      <div className="no-scrollbar flex flex-nowrap gap-1.5 overflow-x-auto border-b border-slate-800 pb-3 sm:flex-wrap">
        {TABS.map(([key, label, Icon]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-semibold transition ${
              tab === key
                ? "bg-violet-600/25 text-white border border-violet-500/45"
                : "text-slate-400 hover:bg-slate-900 hover:text-white"
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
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

      {/* Overview */}
      {tab === "overview" && overview && (
        <div className="space-y-4">
          {readiness && (
            <div className="nc-card flex flex-wrap items-center justify-between gap-3 p-4 text-xs">
              <span className="font-bold text-white">Launch Environment Readiness:</span>
              <div className="flex flex-wrap gap-2">
                <Badge
                  variant={
                    readiness.database === "postgresql" || readiness.database === "tidb"
                      ? "success"
                      : "warning"
                  }
                >
                  DB: {readiness.database}
                </Badge>
                <Badge variant={readiness.email_otp === "smtp_live" ? "success" : "warning"}>
                  Email OTP: {readiness.email_otp}
                </Badge>
                <Badge variant={readiness.payments === "razorpay_configured" ? "success" : "warning"}>
                  Payments: {readiness.payments}
                </Badge>
                <Badge variant="neutral">KYC: {readiness.kyc}</Badge>
              </div>
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["Total Registrations", overview.total_registrations],
              ["Paid Registrations (₹99)", overview.paid_registrations],
              ["Approved / Pending / Rejected KYC", `${overview.approved_accounts} / ${overview.pending_verifications} / ${overview.rejected_verifications}`],
              ["Active Groups (Approaching 10)", `${overview.active_groups} (${overview.groups_approaching_ten} near 10)`],
              ["Completed 10-Member Milestones", overview.completed_milestones],
              ["Total Rewards Credited", `₹${overview.total_rewards_credited_inr.toFixed(2)}`],
              ["Outstanding Reward Liabilities", `₹${overview.reward_liabilities_inr.toFixed(2)}`],
              ["Verified Venue Partners", overview.venue_partners],
              ["Attributed Venue Visits", overview.attributed_visits],
              ["Registration Gross Revenue", `₹${overview.registration_revenue_inr.toFixed(2)}`],
              ["Venue Commission Earned", `₹${overview.venue_commission_inr.toFixed(2)}`],
              ["Open Reports / Tickets", `${overview.open_reports} reports · ${overview.open_tickets} tickets`],
            ].map(([label, val]) => (
              <div key={String(label)} className="nc-card p-5">
                <div className="text-xs text-slate-400">{label}</div>
                <div className="mt-2 text-2xl font-extrabold text-white">{val}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Users */}
      {tab === "users" && (
        <div className="space-y-4">
          <div className="flex gap-2">
            <input
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Search name, email, or phone..."
              className="nc-input max-w-sm"
            />
            <button onClick={() => loadTab("users")} className="nc-btn-secondary text-xs">
              Search
            </button>
          </div>
          <div className="nc-card overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="border-b border-white/10 bg-[#080C1A] text-slate-400">
                <tr>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Member</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Role</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">KYC / Payment</th>
                  <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">Risk</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Status</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-white/[0.02]">
                    <td className="whitespace-nowrap px-4 py-3 align-middle">
                      <div className="font-bold text-white">{u.full_name}</div>
                      <div className="text-slate-400">{u.email}</div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 align-middle capitalize">{u.role}</td>
                    <td className="whitespace-nowrap px-4 py-3 align-middle">
                      {u.verification_status} / {u.payment_status}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right align-middle tabular-nums">
                      {u.risk_score} {u.is_flagged ? "(Flagged)" : ""}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 align-middle">
                      <Badge variant={u.account_status === "active" ? "verified" : "danger"}>{u.account_status}</Badge>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 align-middle">
                      <div className="flex items-center gap-1.5">
                        {u.account_status === "active" ? (
                          <button onClick={() => userAction(u.id, "suspend")} className="nc-btn-secondary py-1 text-[11px] text-rose-300">
                            Suspend
                          </button>
                        ) : (
                          <button onClick={() => userAction(u.id, "activate")} className="nc-btn-secondary py-1 text-[11px] text-emerald-300">
                            Activate
                          </button>
                        )}
                        <button onClick={() => userAction(u.id, "flag")} className="nc-btn-secondary py-1 text-[11px]">
                          Flag
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Verifications */}
      {tab === "verifications" && (
        <div className="nc-card overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="border-b border-white/10 bg-[#080C1A] text-slate-400">
              <tr>
                <th className="whitespace-nowrap px-4 py-3 font-semibold">User</th>
                <th className="whitespace-nowrap px-4 py-3 font-semibold">ID Document &amp; Age</th>
                <th className="whitespace-nowrap px-4 py-3 font-semibold">Face Photo</th>
                <th className="whitespace-nowrap px-4 py-3 font-semibold">Team Mail &amp; Status</th>
                <th className="whitespace-nowrap px-4 py-3 font-semibold">Decision</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {verifs.map((v) => (
                <tr key={v.id} className="hover:bg-white/[0.02]">
                  <td className="whitespace-nowrap px-4 py-3 align-middle">
                    <div className="font-bold text-white">{v.user_name}</div>
                    <div className="text-slate-400">{v.user_email}</div>
                    {v.submitted_dob && (
                      <div className="text-[11px] text-slate-400">
                        DOB: {v.submitted_dob} ({v.age_verified_18_plus ? "18+" : "<18"})
                      </div>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 align-middle">
                    <div className="font-mono text-slate-200">
                      {v.document_type || "—"} ({v.id_last_four_masked || "—"})
                    </div>
                    {v.has_document ? (
                      <button
                        type="button"
                        onClick={async () => {
                          const token = getStoredToken();
                          const res = await fetch(`/api/admin/verifications/${v.user_id}/document`, {
                            headers: { Authorization: `Bearer ${token}` },
                          });
                          if (!res.ok) return;
                          const blob = await res.blob();
                          const url = URL.createObjectURL(blob);
                          const a = document.createElement("a");
                          a.href = url;
                          a.download = v.document_filename || `kyc_user_${v.user_id}`;
                          a.click();
                          URL.revokeObjectURL(url);
                        }}
                        className="mt-1 inline-flex items-center gap-1 rounded-lg border border-violet-400/30 bg-violet-500/10 px-2.5 py-1 text-[11px] font-semibold text-violet-200 hover:border-violet-400"
                      >
                        <Download className="h-3 w-3" /> {v.document_filename || "Download Doc"}
                      </button>
                    ) : (
                      <span className="text-[11px] text-slate-500">No file uploaded</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 align-middle">
                    {v.face_photo_data ? (
                      <a
                        href={v.face_photo_data}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2"
                      >
                        <img
                          src={v.face_photo_data}
                          alt={`${v.user_name} live face`}
                          className="h-12 w-12 rounded-xl border border-white/15 object-cover"
                        />
                        <span className="text-[11px] text-emerald-300 underline">View Selfie</span>
                      </a>
                    ) : (
                      <span className="text-[11px] text-slate-400">
                        {v.liveness_passed ? "Passed" : "No Selfie"}
                      </span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 align-middle space-y-1">
                    <div>
                      <Badge variant={v.status === "approved" ? "verified" : v.status === "rejected" ? "danger" : "pending"}>
                        {v.status}
                      </Badge>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {v.team_email_sent
                        ? `Emailed ${v.team_email_recipient || "nightgo.info@gmail.com"}`
                        : "Stored in DB"}
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 align-middle">
                    <div className="flex items-center gap-1.5">
                      <button onClick={() => decideVerif(v.user_id, "approved")} className="nc-btn-primary py-1 text-[11px]">
                        Approve
                      </button>
                      <button onClick={() => decideVerif(v.user_id, "manual_review")} className="nc-btn-secondary py-1 text-[11px]">
                        Manual Review
                      </button>
                      <button onClick={() => decideVerif(v.user_id, "rejected")} className="nc-btn-secondary py-1 text-[11px] text-rose-300">
                        Reject
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Payments */}
      {tab === "payments" && (
        <div className="nc-card overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="border-b border-white/10 bg-[#080C1A] text-slate-400">
              <tr>
                <th className="whitespace-nowrap px-4 py-3 font-semibold">Order ID</th>
                <th className="whitespace-nowrap px-4 py-3 font-semibold">User</th>
                <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">Amount</th>
                <th className="whitespace-nowrap px-4 py-3 font-semibold">Status</th>
                <th className="whitespace-nowrap px-4 py-3 font-semibold">Sandbox</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {payments.map((p) => (
                <tr key={p.id} className="hover:bg-white/[0.02]">
                  <td className="whitespace-nowrap px-4 py-3 align-middle font-mono text-violet-300">{p.provider_order_id}</td>
                  <td className="whitespace-nowrap px-4 py-3 align-middle">{p.user_name} ({p.user_email})</td>
                  <td className="whitespace-nowrap px-4 py-3 text-right align-middle font-bold tabular-nums text-white">₹{p.amount_inr.toFixed(2)}</td>
                  <td className="whitespace-nowrap px-4 py-3 align-middle"><Badge variant={p.status === "paid" ? "verified" : "pending"}>{p.status}</Badge></td>
                  <td className="whitespace-nowrap px-4 py-3 align-middle">{p.is_sandbox ? "Sandbox Mode" : "Live"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Plans */}
      {tab === "plans" && (
        <div className="nc-card overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="border-b border-white/10 bg-[#080C1A] text-slate-400">
              <tr>
                <th className="whitespace-nowrap px-4 py-3 font-semibold">Plan</th>
                <th className="whitespace-nowrap px-4 py-3 font-semibold">Host</th>
                <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">Members</th>
                <th className="whitespace-nowrap px-4 py-3 font-semibold">Milestone</th>
                <th className="whitespace-nowrap px-4 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {plans.map((p) => (
                <tr key={p.id} className="hover:bg-white/[0.02]">
                  <td className="px-4 py-3 align-middle font-bold text-white">
                    <Link to={`/plans/${p.id}`} className="hover:text-violet-300">{p.title}</Link>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 align-middle">{p.host?.full_name}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-right align-middle tabular-nums">{p.current_member_count} / {p.desired_capacity}</td>
                  <td className="whitespace-nowrap px-4 py-3 align-middle">{p.milestone_achieved ? "Achieved (₹29.70)" : "Open"}</td>
                  <td className="whitespace-nowrap px-4 py-3 align-middle"><Badge variant="violet">{p.status}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Chat Moderation */}
      {tab === "chat_mod" && (
        <div className="nc-card overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="border-b border-white/10 bg-[#080C1A] text-slate-400">
              <tr>
                <th className="whitespace-nowrap px-4 py-3 font-semibold">Group</th>
                <th className="whitespace-nowrap px-4 py-3 font-semibold">Sender</th>
                <th className="whitespace-nowrap px-4 py-3 font-semibold">Message</th>
                <th className="whitespace-nowrap px-4 py-3 font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {messages.map((m) => (
                <tr key={m.id} className="hover:bg-white/[0.02]">
                  <td className="whitespace-nowrap px-4 py-3 align-middle text-slate-300">{m.plan_title}</td>
                  <td className="whitespace-nowrap px-4 py-3 align-middle">{m.sender?.full_name || "System"}</td>
                  <td className="px-4 py-3 align-middle text-slate-200">{m.content}</td>
                  <td className="whitespace-nowrap px-4 py-3 align-middle">
                    {m.message_type === "user" && (
                      <button
                        onClick={async () => {
                          await apiRequest(`/admin/messages/${m.id}`, { method: "DELETE" });
                          loadTab("chat_mod");
                        }}
                        className="nc-btn-secondary py-1 text-[11px] text-rose-300"
                      >
                        Redact
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Rewards */}
      {tab === "rewards" && (
        <div className="space-y-4">
          <div className="nc-card overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="border-b border-white/10 bg-[#080C1A] text-slate-400">
                <tr>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Ledger UID</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Member</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Group</th>
                  <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">Amount</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Status</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Idempotency Key</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {rewards.ledger?.map((e: any) => (
                  <tr key={e.id} className="hover:bg-white/[0.02]">
                    <td className="whitespace-nowrap px-4 py-3 align-middle font-mono text-violet-300">{e.ledger_uid}</td>
                    <td className="whitespace-nowrap px-4 py-3 align-middle">{e.user_name}</td>
                    <td className="px-4 py-3 align-middle">{e.group_title || "—"}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-right align-middle font-bold tabular-nums text-white">₹{e.amount_inr.toFixed(2)}</td>
                    <td className="whitespace-nowrap px-4 py-3 align-middle"><Badge variant={e.status === "credited" ? "verified" : e.status === "failed" ? "danger" : "pending"}>{e.status}</Badge></td>
                    <td className="whitespace-nowrap px-4 py-3 align-middle font-mono text-[11px] text-slate-400">{e.idempotency_key}</td>
                    <td className="whitespace-nowrap px-4 py-3 align-middle">
                      {e.status === "failed" && (
                        <button onClick={() => retryReward(e.id)} className="nc-btn-primary py-1 text-[11px]">
                          <RefreshCw className="h-3 w-3" /> Retry Credit
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Venues & Partner Commercial Agreements */}
      {tab === "venues" && (
        <div className="space-y-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setError("");
              setFeedback("");
              try {
                await apiRequest("/admin/venues", {
                  method: "POST",
                  body: JSON.stringify(newVenue),
                });
                setFeedback(`Venue "${newVenue.name}" added to Delhi NCR directory.`);
                setNewVenue({
                  name: "",
                  area: "",
                  address: "",
                  description: "",
                  category: "Nightclubs",
                  price_band: "₹2,500 for two",
                  partner_status: "verified_partner",
                  commission_rate_pct: 12,
                  hours_verified: false,
                  is_late_night: false,
                });
                loadTab("venues");
              } catch (err: any) {
                setError(err.message);
              }
            }}
            className="nc-card space-y-3 p-5"
          >
            <div className="text-sm font-bold text-white">Add Verified Venue / Directory Listing</div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <input
                required
                value={newVenue.name}
                onChange={(e) => setNewVenue({ ...newVenue, name: e.target.value })}
                placeholder="Venue Name"
                className="nc-input text-xs"
              />
              <input
                required
                value={newVenue.area}
                onChange={(e) => setNewVenue({ ...newVenue, area: e.target.value })}
                placeholder="Area (e.g., Hauz Khas, Cyber Hub)"
                className="nc-input text-xs"
              />
              <input
                value={newVenue.address}
                onChange={(e) => setNewVenue({ ...newVenue, address: e.target.value })}
                placeholder="Full Address"
                className="nc-input text-xs"
              />
              <input
                value={newVenue.description}
                onChange={(e) => setNewVenue({ ...newVenue, description: e.target.value })}
                placeholder="Short Description"
                className="nc-input text-xs sm:col-span-2"
              />
              <select
                value={newVenue.category}
                onChange={(e) => setNewVenue({ ...newVenue, category: e.target.value })}
                className="nc-input text-xs"
              >
                <option value="Nightclubs">Nightclubs</option>
                <option value="Pubs">Pubs</option>
                <option value="Lounges">Lounges</option>
                <option value="Rooftop restaurants">Rooftop restaurants</option>
                <option value="Live music venues">Live music venues</option>
                <option value="Party venues">Party venues</option>
              </select>
              <input
                value={newVenue.price_band}
                onChange={(e) => setNewVenue({ ...newVenue, price_band: e.target.value })}
                placeholder="Price Band (e.g., ₹2,500 for two)"
                className="nc-input text-xs"
              />
              <select
                value={newVenue.partner_status}
                onChange={(e) => setNewVenue({ ...newVenue, partner_status: e.target.value })}
                className="nc-input text-xs"
              >
                <option value="verified_partner">Verified Partner</option>
                <option value="general_info">General Info Listing</option>
              </select>
              <input
                type="number"
                min={0}
                max={30}
                value={newVenue.commission_rate_pct}
                onChange={(e) =>
                  setNewVenue({ ...newVenue, commission_rate_pct: Number(e.target.value) })
                }
                placeholder="Commission %"
                className="nc-input text-xs"
              />
              <button type="submit" className="nc-btn-primary text-xs">
                Add Venue
              </button>
            </div>
            <div className="flex flex-wrap gap-4 text-xs text-slate-300">
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={newVenue.hours_verified}
                  onChange={(e) => setNewVenue({ ...newVenue, hours_verified: e.target.checked })}
                />
                Verified Operating Hours
              </label>
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={newVenue.is_late_night}
                  onChange={(e) => setNewVenue({ ...newVenue, is_late_night: e.target.checked })}
                />
                Late-Night Venue
              </label>
            </div>
          </form>

          <div className="nc-card overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="border-b border-white/10 bg-[#080C1A] text-slate-400">
                <tr>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Venue</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Status</th>
                  <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">Commission %</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Pilot Progress</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Quick Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {venuesData.venues?.map((v: any) => (
                  <tr key={v.id} className="hover:bg-white/[0.02]">
                    <td className="whitespace-nowrap px-4 py-3 align-middle font-bold text-white">{v.name} ({v.area})</td>
                    <td className="whitespace-nowrap px-4 py-3 align-middle"><Badge variant={v.partner_status === "verified_partner" ? "partner" : "neutral"}>{v.partner_status}</Badge></td>
                    <td className="whitespace-nowrap px-4 py-3 text-right align-middle tabular-nums">{v.agreement?.commission_rate_pct ?? "N/A"}%</td>
                    <td className="whitespace-nowrap px-4 py-3 align-middle tabular-nums">{v.agreement ? `${v.agreement.pilot_completed_groups}/${v.agreement.pilot_target_groups} groups` : "General Listing"}</td>
                    <td className="whitespace-nowrap px-4 py-3 align-middle">
                      <div className="flex items-center gap-1.5">
                        <button onClick={() => updateVenuePartner(v.id, "verified_partner", 12)} className="nc-btn-primary py-1 text-[11px]">
                          Approve Partner (12%)
                        </button>
                        <button onClick={() => updateVenuePartner(v.id, "verified_partner", 15)} className="nc-btn-secondary py-1 text-[11px]">
                          Set 15%
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="nc-card overflow-x-auto">
            <div className="border-b border-white/10 px-4 py-3 text-sm font-bold text-white">
              Attributed Bills & Commission Settlements
            </div>
            <table className="w-full border-collapse text-left text-xs">
              <thead className="border-b border-white/10 bg-[#080C1A] text-slate-400">
                <tr>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Code</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Venue</th>
                  <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">Bill</th>
                  <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">Commission</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Settlement</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {venuesData.visits?.map((b: any) => (
                  <tr key={b.id} className="hover:bg-white/[0.02]">
                    <td className="whitespace-nowrap px-4 py-3 align-middle font-mono text-cyan-300">{b.redemption_code}</td>
                    <td className="whitespace-nowrap px-4 py-3 align-middle">{b.venue_name}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-right align-middle tabular-nums">₹{b.eligible_bill_inr.toLocaleString()}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-right align-middle font-bold tabular-nums text-emerald-300">₹{b.commission_amount_inr.toLocaleString()}</td>
                    <td className="whitespace-nowrap px-4 py-3 align-middle capitalize">{b.settlement_status}</td>
                    <td className="whitespace-nowrap px-4 py-3 align-middle">
                      {b.status === "completed" && b.settlement_status === "pending" && (
                        <button onClick={() => settleVisit(b.id)} className="nc-btn-primary py-1 text-[11px]">
                          Mark Settled
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Reports */}
      {tab === "reports" && (
        <div className="space-y-3">
          {reports.map((r) => (
            <div key={r.id} className="nc-card flex flex-wrap items-center justify-between gap-4 p-4 text-xs">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-white">[{r.target_type.toUpperCase()}] {r.reason}</span>
                  <Badge variant={r.status === "open" ? "danger" : "verified"}>{r.status}</Badge>
                </div>
                <div className="mt-1 text-slate-400">
                  Reporter: {r.reporter_name} · Target: {r.target_user_name || `#${r.target_id}`}
                </div>
                {r.details && <p className="mt-1 text-slate-300">{r.details}</p>}
              </div>
              <div className="flex gap-2">
                <button onClick={() => resolveReport(r.id, "resolved_action_taken", true)} className="nc-btn-secondary py-1.5 text-xs text-rose-300">
                  Suspend Target User
                </button>
                <button onClick={() => resolveReport(r.id, "dismissed", false)} className="nc-btn-secondary py-1.5 text-xs">
                  Dismiss
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Support Tickets */}
      {tab === "tickets" && (
        <div className="space-y-3">
          {tickets.map((t) => (
            <div key={t.id} className="nc-card flex flex-wrap items-center justify-between gap-4 p-4 text-xs">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-violet-300">{t.ticket_uid}</span>
                  <span className="font-bold text-white">{t.subject}</span>
                  <Badge variant={t.status === "resolved" ? "verified" : "pending"}>{t.status}</Badge>
                </div>
                <p className="mt-1 text-slate-400">{t.user_name}: {t.description}</p>
              </div>
              <button onClick={() => respondTicket(t.id)} className="nc-btn-primary py-1.5 text-xs">
                Respond & Resolve
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Audit Logs */}
      {tab === "audit" && (
        <div className="nc-card overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="border-b border-white/10 bg-[#080C1A] text-slate-400">
              <tr>
                <th className="whitespace-nowrap px-4 py-3 font-semibold">Time</th>
                <th className="whitespace-nowrap px-4 py-3 font-semibold">Actor</th>
                <th className="whitespace-nowrap px-4 py-3 font-semibold">Action</th>
                <th className="whitespace-nowrap px-4 py-3 font-semibold">Entity</th>
                <th className="whitespace-nowrap px-4 py-3 font-semibold">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {auditLogs.map((l) => (
                <tr key={l.id} className="hover:bg-white/[0.02]">
                  <td className="whitespace-nowrap px-4 py-3 align-middle tabular-nums text-slate-400">
                    {new Date(l.created_at).toLocaleString()}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 align-middle">
                    {l.actor_name} ({l.actor_role})
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 align-middle font-mono text-violet-300">
                    {l.action}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 align-middle">
                    {l.entity_type} #{l.entity_id}
                  </td>
                  <td className="px-4 py-3 align-middle font-mono text-[11px] text-slate-400">
                    {JSON.stringify(l.details)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Matching Configuration */}
      {tab === "matching" && (
        <form onSubmit={saveMatchingWeights} className="nc-card space-y-4 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-white">AI Matching Engine Weights</h2>
              <p className="text-xs text-[#A6A3AF]">
                Adjust compatibility weights dynamically. Total must sum to exactly 100%.
              </p>
            </div>
            <Badge
              variant={
                Object.values(matchingWeights).reduce((a, b) => a + Number(b || 0), 0) === 100
                  ? "success"
                  : "danger"
              }
            >
              Total: {Object.values(matchingWeights).reduce((a, b) => a + Number(b || 0), 0)}%
            </Badge>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Object.entries(matchingWeights).map(([k, val]) => (
              <div key={k} className="rounded-xl border border-white/10 bg-[#111017] p-3.5">
                <label className="mb-1 block text-xs font-semibold capitalize text-white">
                  {k.replace("_", " ")} (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={val}
                  onChange={(e) =>
                    setMatchingWeights({ ...matchingWeights, [k]: Number(e.target.value) })
                  }
                  className="nc-input text-xs"
                />
              </div>
            ))}
          </div>
          <button type="submit" className="nc-btn-primary text-xs">
            Save Matching Weights
          </button>
        </form>
      )}

      {/* Configurable Policy Settings (Unresolved Founder Decisions) */}
      {tab === "settings" && (
        <div className="space-y-4">
          <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-200">
            These configurable policy settings reflect parameters marked &quot;proposed&quot; or &quot;to confirm&quot;
            in the Delhi NCR Pilot Brief so founder, CA, and legal sign-off can update them without code changes.
          </div>
          {settings.map((s) => (
            <div key={s.id} className="nc-card p-5 text-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono text-sm font-bold text-violet-300">{s.key}</span>
                {s.is_unresolved_decision && <Badge variant="pending">Pending Final Confirmation</Badge>}
              </div>
              <p className="text-slate-300">{s.description}</p>
              <pre className="overflow-x-auto rounded-xl bg-[#080C1A] p-3 text-[11px] text-emerald-300">
                {JSON.stringify(s.value, null, 2)}
              </pre>
            </div>
          ))}
        </div>
      )}

      <ActionModal
        open={ticketToRespond !== null}
        title="Respond & Resolve Support Ticket"
        description="This response will be logged and sent as a notification to the member."
        placeholder="Enter official resolution response..."
        confirmLabel="Send Response & Resolve"
        onClose={() => setTicketToRespond(null)}
        onConfirm={submitTicketResponse}
      />
    </div>
  );
};
