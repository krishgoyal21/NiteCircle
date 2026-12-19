import React, { useEffect, useState } from "react";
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
  Trash2,
  LogOut,
  AlertTriangle,
  Calendar,
  Menu,
  X,
} from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { adminRequest, downloadAdminFile, getApiBase } from "../api/client";
import { useAdminAuth } from "../context/AdminAuthContext";
import { Badge } from "../components/Badge";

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
  | "analytics"
  | "matching"
  | "audit"
  | "settings";

export const AdminConsolePage: React.FC = () => {
  const { admin, logoutAdmin } = useAdminAuth();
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
  const [analytics, setAnalytics] = useState<any>(null);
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
  const [ticketPrompt, setTicketPrompt] = useState<{ id: number; subject: string } | null>(null);
  const [ticketNote, setTicketNote] = useState("");
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const loadTab = async (activeTab: AdminTab) => {
    setError("");
    setRefreshing(true);
    try {
      if (activeTab === "overview") {
        const [res, hRes] = await Promise.all([
          adminRequest<any>("/admin/overview"),
          adminRequest<any>("/health").catch(() => null),
        ]);
        setOverview(res.overview);
        if (hRes?.readiness) setReadiness(hRes.readiness);
      } else if (activeTab === "users") {
        const res = await adminRequest<any>(`/admin/users?q=${encodeURIComponent(userSearch)}`);
        setUsers(res.users || []);
      } else if (activeTab === "verifications") {
        const res = await adminRequest<any>("/admin/verifications");
        setVerifs(res.verifications || []);
      } else if (activeTab === "payments") {
        const res = await adminRequest<any>("/admin/payments");
        setPayments(res.payments || []);
      } else if (activeTab === "plans") {
        const res = await adminRequest<any>("/admin/plans");
        setPlans(res.plans || []);
      } else if (activeTab === "chat_mod") {
        const res = await adminRequest<any>("/admin/messages");
        setMessages(res.messages || []);
      } else if (activeTab === "rewards") {
        setRewards(await adminRequest<any>("/admin/rewards"));
      } else if (activeTab === "venues") {
        setVenuesData(await adminRequest<any>("/admin/venues"));
      } else if (activeTab === "reports") {
        const res = await adminRequest<any>("/admin/reports");
        setReports(res.reports || []);
      } else if (activeTab === "tickets") {
        const res = await adminRequest<any>("/admin/tickets");
        setTickets(res.tickets || []);
      } else if (activeTab === "analytics") {
        setAnalytics(await adminRequest<any>("/admin/analytics"));
      } else if (activeTab === "audit") {
        const res = await adminRequest<any>("/admin/audit-logs");
        setAuditLogs(res.audit_logs || []);
      } else if (activeTab === "matching") {
        const res = await adminRequest<any>("/admin/matching-weights");
        if (res.weights) setMatchingWeights(res.weights);
      } else if (activeTab === "settings") {
        const res = await adminRequest<any>("/admin/settings");
        setSettings(res.settings || []);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadTab(tab);
  }, [tab]);

  const userAction = async (uid: number, action: string) => {
    setFeedback("");
    setError("");
    try {
      const res = await adminRequest<any>(`/admin/users/${uid}/action`, {
        method: "POST",
        body: JSON.stringify({ action, reason: `Admin Console: ${action}` }),
      });
      if (action === "delete" && res.deletion_summary) {
        setFeedback(
          `User #${uid} deleted. ${res.deletion_summary.deleted_groups_count} hosted group(s) permanently deleted and ₹${res.deletion_summary.forfeited_wallet_inr.toFixed(2)} non-refundable balance forfeited.`
        );
      } else {
        setFeedback(`User #${uid} updated (${action}).`);
      }
      loadTab("users");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setRefreshing(false);
    }
  };

  const approveDeletionTicket = async (ticketId: number) => {
    setFeedback("");
    setError("");
    try {
      const res = await adminRequest<any>(`/admin/tickets/${ticketId}/respond`, {
        method: "POST",
        body: JSON.stringify({
          status: "resolved",
          execute_deletion: true,
          admin_response:
            "Account deletion executed per accepted Terms & Conditions (hosted groups deleted; account funds non-refundable).",
        }),
      });
      const sum = res.deletion_summary;
      setFeedback(
        sum
          ? `Deletion completed: ${sum.deleted_groups_count} group(s) deleted & ₹${sum.forfeited_wallet_inr.toFixed(2)} forfeited (no refund).`
          : `Deletion ticket #${ticketId} resolved.`
      );
      loadTab("tickets");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setRefreshing(false);
    }
  };

  const decideVerif = async (uid: number, status: string) => {
    try {
      await adminRequest(`/admin/verifications/${uid}/decide`, {
        method: "POST",
        body: JSON.stringify({ status, notes: `Admin review: ${status}` }),
      });
      setFeedback(`Verification for user #${uid} set to ${status}.`);
      loadTab("verifications");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setRefreshing(false);
    }
  };

  const deletePlan = async (planId: number) => {
    try {
      await adminRequest(`/admin/plans/${planId}`, { method: "DELETE" });
      setFeedback(`Group #${planId} permanently deleted.`);
      loadTab("plans");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setRefreshing(false);
    }
  };

  const retryReward = async (ledgerId: number) => {
    try {
      await adminRequest(`/admin/rewards/${ledgerId}/retry`, { method: "POST" });
      setFeedback(`Reward ledger #${ledgerId} retried & reconciled.`);
      loadTab("rewards");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setRefreshing(false);
    }
  };

  const updateVenuePartner = async (venueId: number, partnerStatus: string, commissionRate: number) => {
    try {
      await adminRequest(`/admin/venues/${venueId}/partner-config`, {
        method: "PUT",
        body: JSON.stringify({ partner_status: partnerStatus, commission_rate_pct: commissionRate }),
      });
      setFeedback(`Venue #${venueId} partner terms updated.`);
      loadTab("venues");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setRefreshing(false);
    }
  };

  const settleVisit = async (visitId: number) => {
    try {
      await adminRequest(`/admin/visits/${visitId}/settle`, { method: "POST" });
      setFeedback(`Commission visit #${visitId} marked settled.`);
      loadTab("venues");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setRefreshing(false);
    }
  };

  const resolveReport = async (reportId: number, status: string, suspendUser = false) => {
    try {
      await adminRequest(`/admin/reports/${reportId}/resolve`, {
        method: "POST",
        body: JSON.stringify({
          status,
          suspend_target_user: suspendUser,
          resolution_notes: `Resolved: ${status}`,
        }),
      });
      setFeedback(`Report #${reportId} updated.`);
      loadTab("reports");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setRefreshing(false);
    }
  };

  const submitTicketResponse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticketPrompt) return;
    try {
      await adminRequest(`/admin/tickets/${ticketPrompt.id}/respond`, {
        method: "POST",
        body: JSON.stringify({ status: "resolved", admin_response: ticketNote }),
      });
      setFeedback(`Ticket #${ticketPrompt.id} resolved.`);
      setTicketPrompt(null);
      setTicketNote("");
      loadTab("tickets");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setRefreshing(false);
    }
  };

  const saveMatchingWeights = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setFeedback("");
    try {
      const res = await adminRequest<any>("/admin/matching-weights", {
        method: "PUT",
        body: JSON.stringify(matchingWeights),
      });
      setMatchingWeights(res.weights);
      setFeedback("AI matching weights saved.");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setRefreshing(false);
    }
  };

  const deletionRequestsCount = users.filter((u) => u.account_status === "deletion_requested").length;

  const NAV_GROUPS: {
    group: string;
    items: { key: AdminTab; label: string; icon: React.FC<{ className?: string }>; count?: number }[];
  }[] = [
    {
      group: "Operations",
      items: [
        { key: "overview", label: "Overview", icon: ShieldCheck },
        {
          key: "users",
          label: "Users & Deletions",
          icon: Users,
          count: deletionRequestsCount,
        },
        {
          key: "verifications",
          label: "KYC Verifications",
          icon: FileText,
          count: overview?.pending_verifications || 0,
        },
      ],
    },
    {
      group: "Trust & Safety",
      items: [
        { key: "plans", label: "Plans & Groups", icon: Calendar },
        { key: "chat_mod", label: "Chat Moderation", icon: MessageSquare },
        { key: "reports", label: "Reports", icon: Flag },
        { key: "tickets", label: "Support & Deletions", icon: LifeBuoy },
      ],
    },
    {
      group: "Ecosystem & Revenue",
      items: [
        { key: "payments", label: "Payments", icon: CreditCard },
        { key: "rewards", label: "Rewards", icon: Award },
        { key: "venues", label: "Venues & Partners", icon: Building2 },
      ],
    },
    {
      group: "Intelligence & System",
      items: [
        { key: "analytics", label: "BI Analytics", icon: BarChart3 },
        { key: "matching", label: "Matching Weights", icon: Sliders },
        { key: "audit", label: "Audit Logs", icon: FileText },
        { key: "settings", label: "Policy Settings", icon: Settings },
      ],
    },
  ];

  const activeNavMeta =
    NAV_GROUPS.flatMap((g) => g.items.map((item) => ({ ...item, group: g.group }))).find(
      (i) => i.key === tab
    ) || { key: "overview", label: "Overview", group: "Operations", icon: ShieldCheck };

  return (
    <div className="relative flex min-h-screen bg-[#07070b] text-white">
      <div className="nc-grid-bg pointer-events-none fixed inset-0 z-0 opacity-45" />

      {/* Mobile Drawer Backdrop */}
      {mobileNavOpen && (
        <div
          onClick={() => setMobileNavOpen(false)}
          className="fixed inset-0 z-40 bg-black/80 lg:hidden"
        />
      )}

      {/* Operations Left Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 shrink-0 flex-col border-r border-white/[0.06] bg-[#0b0a10] transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          mobileNavOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#8B5CF6]/40 bg-[#8B5CF6]/15 text-[#C084FC]">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div>
              <div className="text-sm font-bold tracking-tight text-white">NIGHT GO ADMIN</div>
              <div className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.14em] text-emerald-400">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                Live Console
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="rounded-lg p-1 text-slate-400 hover:bg-white/10 lg:hidden"
            aria-label="Close Sidebar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
          {NAV_GROUPS.map((section) => (
            <div key={section.group}>
              <div className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
                {section.group}
              </div>
              <div className="space-y-0.5">
                {section.items.map(({ key, label, icon: Icon, count }) => {
                  const active = tab === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        setTab(key);
                        setMobileNavOpen(false);
                      }}
                      className={`group relative flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-medium transition-all duration-150 ${
                        active
                          ? "border border-white/[0.08] bg-white/[0.055] text-white"
                          : "border border-transparent text-slate-400 hover:bg-white/[0.03] hover:text-slate-100"
                      }`}
                    >
                      {active && (
                        <span className="absolute inset-y-1.5 left-0 w-[3px] rounded-full bg-[#8B5CF6]" />
                      )}
                      <span className="flex items-center gap-2.5">
                        <Icon
                          className={`h-3.5 w-3.5 transition-colors ${
                            active ? "text-[#C084FC]" : "text-slate-500 group-hover:text-slate-300"
                          }`}
                        />
                        {label}
                      </span>
                      {count && count > 0 ? (
                        <span className="rounded-full bg-[#8B5CF6]/20 px-1.5 py-0.5 text-[10px] font-semibold text-[#C084FC] ring-1 ring-[#8B5CF6]/30 tabular-nums">
                          {count}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-white/[0.06] p-3.5 space-y-2.5">
          <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2 text-[11px]">
            <div className="truncate font-semibold text-white">{admin?.username || admin?.email}</div>
            <div className="truncate text-[10px] text-slate-400">API: {getApiBase()}</div>
          </div>
          <button
            type="button"
            onClick={logoutAdmin}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/[0.07] bg-white/[0.02] px-3 py-2 text-xs font-medium text-rose-300 transition hover:border-rose-500/35 hover:bg-rose-500/10"
          >
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main Operations Content Area */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-[#07070b] px-5 py-4 sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.03] text-slate-200 lg:hidden"
                aria-label="Open Navigation"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
                  <span>{activeNavMeta.group}</span>
                  <span>/</span>
                  <span className="text-[#C084FC]">{activeNavMeta.label}</span>
                </div>
                <h1 className="text-base font-bold tracking-tight text-white sm:text-lg">
                  {activeNavMeta.label}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Badge variant="violet">Standalone Governance</Badge>
              <button
                type="button"
                disabled={refreshing}
                onClick={() => loadTab(tab)}
                className="nc-btn-secondary"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
                {refreshing ? "Syncing..." : "Refresh"}
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 space-y-6 px-5 py-6 sm:px-8 sm:py-8 lg:px-10">
          {feedback && (
            <div className="nc-panel-enter rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3 text-xs text-emerald-200">
              {feedback}
            </div>
          )}
          {error && (
            <div className="nc-panel-enter rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-rose-200">
              {error}
            </div>
          )}

          <div key={tab} className="nc-panel-enter space-y-5">

        {tab === "overview" && overview && (
          <div className="space-y-6">
            {readiness && (
              <div className="nc-card flex flex-wrap items-center justify-between gap-4 px-5 py-4 text-xs">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" />
                  <span className="font-semibold text-white">Environment Readiness</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Badge variant={readiness.database === "tidb" || readiness.database === "postgresql" ? "success" : "warning"}>
                    DB: {readiness.database}
                  </Badge>
                  <Badge variant={readiness.email_otp === "smtp_live" ? "success" : "warning"}>
                    Email: {readiness.email_otp}
                  </Badge>
                  <Badge variant={readiness.payments === "razorpay_configured" ? "success" : "warning"}>
                    Payments: {readiness.payments}
                  </Badge>
                </div>
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {[
                { label: "Total Registrations", val: overview.total_registrations, go: "users" as AdminTab },
                { label: "Paid Memberships (₹99/mo)", val: overview.paid_registrations, go: "payments" as AdminTab },
                {
                  label: "KYC · Approved / Pending / Rejected",
                  val: `${overview.approved_accounts} / ${overview.pending_verifications} / ${overview.rejected_verifications}`,
                  go: "verifications" as AdminTab,
                },
                { label: "Active Groups (Near 10)", val: `${overview.active_groups} (${overview.groups_approaching_ten})`, go: "plans" as AdminTab },
                { label: "Completed Milestones", val: overview.completed_milestones, go: "rewards" as AdminTab },
                { label: "Rewards Credited", val: `₹${overview.total_rewards_credited_inr.toFixed(2)}`, go: "rewards" as AdminTab },
                { label: "Pending Reward Liabilities", val: `₹${overview.reward_liabilities_inr.toFixed(2)}`, go: "rewards" as AdminTab },
                { label: "Verified Venue Partners", val: overview.venue_partners, go: "venues" as AdminTab },
                { label: "Attributed Venue Visits", val: overview.attributed_visits, go: "venues" as AdminTab },
                { label: "Registration Revenue", val: `₹${overview.registration_revenue_inr.toFixed(2)}`, go: "payments" as AdminTab },
                { label: "Venue Commission", val: `₹${overview.venue_commission_inr.toFixed(2)}`, go: "venues" as AdminTab },
                { label: "Open Reports & Tickets", val: `${overview.open_reports} · ${overview.open_tickets}`, go: "reports" as AdminTab },
              ].map((kpi) => (
                <button
                  key={kpi.label}
                  type="button"
                  onClick={() => setTab(kpi.go)}
                  className="nc-card group p-5 text-left transition hover:-translate-y-0.5 hover:border-[#8B5CF6]/40"
                >
                  <div className="text-[11px] font-medium uppercase tracking-[0.08em] text-slate-400 group-hover:text-slate-300">
                    {kpi.label}
                  </div>
                  <div className="mt-2.5 text-2xl font-bold tracking-tight text-white tabular-nums">
                    {kpi.val}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {tab === "users" && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex w-full max-w-md gap-2">
                <input
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && loadTab("users")}
                  placeholder="Search name, email, or phone..."
                  className="nc-input"
                />
                <button type="button" onClick={() => loadTab("users")} className="nc-btn-secondary shrink-0">
                  Search
                </button>
              </div>
              {deletionRequestsCount > 0 && (
                <Badge variant="danger">{deletionRequestsCount} Deletion Request(s) Pending</Badge>
              )}
            </div>
            <div className="nc-card overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="border-b border-white/[0.07] bg-[#0a0910] text-[11px] uppercase tracking-[0.08em] text-slate-400">
                  <tr>
                    <th className="px-5 py-3.5 font-semibold">Member</th>
                    <th className="px-5 py-3.5 font-semibold">Role</th>
                    <th className="px-5 py-3.5 font-semibold">KYC &amp; Pass</th>
                    <th className="px-5 py-3.5 font-semibold">Status</th>
                    <th className="px-5 py-3.5 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {users.map((u) => (
                    <tr key={u.id} className="transition-colors hover:bg-white/[0.025]">
                      <td className="px-5 py-3.5 align-middle">
                        <div className="font-semibold text-white">{u.full_name}</div>
                        <div className="mt-0.5 text-[11px] text-slate-400">
                          {u.email} · {u.phone}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 align-middle capitalize text-slate-300">{u.role}</td>
                      <td className="px-5 py-3.5 align-middle text-slate-300">
                        <span className="capitalize">{u.verification_status}</span>
                        <span className="mx-1.5 text-slate-600">·</span>
                        <span className="capitalize">{u.payment_status}</span>
                      </td>
                      <td className="px-5 py-3.5 align-middle">
                        <Badge variant={u.account_status === "active" ? "verified" : "danger"}>
                          {u.account_status}
                        </Badge>
                      </td>
                      <td className="px-5 py-3.5 align-middle">
                        <div className="flex flex-wrap justify-end gap-1.5">
                          {u.account_status === "active" ? (
                            <button
                              type="button"
                              onClick={() => userAction(u.id, "suspend")}
                              className="nc-btn-secondary min-h-[30px] px-2.5 py-1 text-[11px] text-amber-300"
                            >
                              Suspend
                            </button>
                          ) : u.account_status !== "deleted" ? (
                            <button
                              type="button"
                              onClick={() => userAction(u.id, "activate")}
                              className="nc-btn-secondary min-h-[30px] px-2.5 py-1 text-[11px] text-emerald-300"
                            >
                              Activate
                            </button>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => userAction(u.id, "flag")}
                            className="nc-btn-secondary min-h-[30px] px-2.5 py-1 text-[11px]"
                          >
                            Flag
                          </button>
                          {u.role !== "admin" && u.account_status !== "deleted" && (
                            <button
                              type="button"
                              onClick={() => userAction(u.id, "delete")}
                              title="Delete account and all created groups"
                              className="inline-flex min-h-[30px] items-center gap-1 rounded-xl border border-rose-500/35 bg-rose-500/10 px-2.5 py-1 text-[11px] font-semibold text-rose-200 transition hover:bg-rose-500/25"
                            >
                              <Trash2 className="h-3 w-3" /> Delete
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === "verifications" && (
          <div className="space-y-4">
            {verifs.length === 0 ? (
              <div className="nc-card p-10 text-center text-sm text-slate-400">
                No identity verification submissions in the queue yet.
              </div>
            ) : (
              <div className="nc-card divide-y divide-white/[0.06] overflow-hidden">
                {/* Desktop Column Header */}
                <div className="hidden grid-cols-12 gap-4 bg-[#0a0910] px-6 py-3.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400 lg:grid">
                  <div className="col-span-3">Applicant</div>
                  <div className="col-span-3">Government ID &amp; Age</div>
                  <div className="col-span-2">Live Face Selfie</div>
                  <div className="col-span-4 text-right">Review Status &amp; Decision</div>
                </div>

                {verifs.map((v) => (
                  <div
                    key={v.id}
                    className="grid grid-cols-1 items-center gap-4 px-5 py-5 transition-colors hover:bg-white/[0.02] sm:px-6 lg:grid-cols-12"
                  >
                    {/* Applicant */}
                    <div className="min-w-0 lg:col-span-3">
                      <div className="truncate text-sm font-semibold text-white">{v.user_name}</div>
                      <div className="mt-0.5 truncate text-xs text-slate-400">{v.user_email}</div>
                      {v.submitted_dob && (
                        <div className="mt-1 inline-flex items-center gap-1.5 rounded-md bg-white/[0.04] px-2 py-0.5 text-[11px] text-slate-300 tabular-nums">
                          DOB: {v.submitted_dob} · {v.age_verified_18_plus ? "18+ Verified" : "<18"}
                        </div>
                      )}
                    </div>

                    {/* Government ID Doc */}
                    <div className="min-w-0 lg:col-span-3">
                      <div className="font-mono text-xs text-slate-200">
                        {v.document_type || "—"} ({v.id_last_four_masked || "—"})
                      </div>
                      {v.has_document ? (
                        <button
                          type="button"
                          onClick={() =>
                            downloadAdminFile(
                              `/admin/verifications/${v.user_id}/document`,
                              v.document_filename || `kyc_${v.user_id}`
                            )
                          }
                          title={v.document_filename || "Download ID Document"}
                          className="mt-2 inline-flex max-w-full items-center gap-1.5 rounded-xl border border-[#8B5CF6]/35 bg-[#8B5CF6]/10 px-3 py-1.5 text-[11px] font-medium text-[#C084FC] transition hover:bg-[#8B5CF6]/20"
                        >
                          <Download className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{v.document_filename || "Download Document"}</span>
                        </button>
                      ) : (
                        <div className="mt-1 text-xs text-slate-500">No document uploaded</div>
                      )}
                    </div>

                    {/* Face Selfie */}
                    <div className="lg:col-span-2">
                      {v.face_photo_data ? (
                        <a
                          href={v.face_photo_data}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="group inline-flex items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.02] p-1.5 pr-3 transition hover:border-emerald-400/40"
                        >
                          <img
                            src={v.face_photo_data}
                            alt={v.user_name}
                            className="h-11 w-11 shrink-0 rounded-lg object-cover"
                          />
                          <div className="text-[11px]">
                            <div className="font-semibold text-emerald-300 group-hover:underline">
                              View Selfie
                            </div>
                            <div className="text-[10px] text-slate-500">Live Check</div>
                          </div>
                        </a>
                      ) : (
                        <span className="text-xs text-slate-500">No selfie captured</span>
                      )}
                    </div>

                    {/* Status & Decision Toolbar */}
                    <div className="flex flex-col items-start gap-2.5 lg:col-span-4 lg:items-end">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          variant={
                            v.status === "approved"
                              ? "verified"
                              : v.status === "rejected"
                              ? "danger"
                              : "pending"
                          }
                        >
                          {v.status === "manual_review" ? "Under Process (3–4h)" : v.status}
                        </Badge>
                        <span className="text-[11px] text-slate-400">
                          {v.team_email_sent ? `Emailed ${v.team_email_recipient}` : "Stored in DB"}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => decideVerif(v.user_id, "approved")}
                          className="nc-btn-primary min-h-[32px] px-3 py-1.5 text-[11px]"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => decideVerif(v.user_id, "manual_review")}
                          className="nc-btn-secondary min-h-[32px] px-3 py-1.5 text-[11px]"
                        >
                          Manual Review
                        </button>
                        <button
                          type="button"
                          onClick={() => decideVerif(v.user_id, "rejected")}
                          className="nc-btn-secondary min-h-[32px] border-rose-500/30 px-3 py-1.5 text-[11px] text-rose-300 hover:border-rose-500/50 hover:bg-rose-500/10"
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === "payments" && (
          <div className="nc-card overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="border-b border-white/[0.07] bg-[#0a0910] text-[11px] uppercase tracking-[0.08em] text-slate-400">
                <tr>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Order ID</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">User</th>
                  <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">Amount</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Status</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Mode</th>
                </tr>
              </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {payments.map((p) => (
                    <tr key={p.id} className="transition-colors hover:bg-white/[0.025]">
                      <td className="px-5 py-3.5 align-middle font-mono text-violet-300">{p.provider_order_id}</td>
                      <td className="px-5 py-3.5 align-middle text-slate-200">{p.user_name} <span className="text-slate-400">({p.user_email})</span></td>
                      <td className="px-5 py-3.5 align-middle text-right font-semibold tabular-nums text-white">₹{p.amount_inr.toFixed(2)}</td>
                      <td className="px-5 py-3.5 align-middle"><Badge variant={p.status === "paid" ? "verified" : "pending"}>{p.status}</Badge></td>
                      <td className="px-5 py-3.5 align-middle text-slate-300">{p.is_sandbox ? "Sandbox" : "Live"}</td>
                    </tr>
                  ))}
                </tbody>
            </table>
          </div>
        )}

        {tab === "plans" && (
          <div className="nc-card overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="border-b border-white/[0.07] bg-[#0a0910] text-[11px] uppercase tracking-[0.08em] text-slate-400">
                <tr>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Plan</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Host</th>
                  <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">Members</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Milestone</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Status</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {plans.map((p) => (
                  <tr key={p.id} className="transition-colors hover:bg-white/[0.025]">
                    <td className="px-5 py-3.5 align-middle font-semibold text-white">{p.title}</td>
                    <td className="px-5 py-3.5 align-middle text-slate-300">{p.host?.full_name}</td>
                    <td className="px-5 py-3.5 align-middle text-right tabular-nums text-slate-200">{p.current_member_count} / {p.desired_capacity}</td>
                    <td className="px-5 py-3.5 align-middle text-slate-300">{p.milestone_achieved ? "Achieved (₹29.70)" : "Open"}</td>
                    <td className="px-5 py-3.5 align-middle"><Badge variant="violet">{p.status}</Badge></td>
                    <td className="px-5 py-3.5 align-middle">
                      <button type="button" onClick={() => deletePlan(p.id)} className="nc-btn-secondary min-h-[30px] px-2.5 py-1 text-[11px] text-rose-300">
                        <Trash2 className="h-3 w-3" /> Delete Group
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === "chat_mod" && (
          <div className="nc-card overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="border-b border-white/[0.07] bg-[#0a0910] text-[11px] uppercase tracking-[0.08em] text-slate-400">
                <tr>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Group</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Sender</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Message</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {messages.map((m) => (
                  <tr key={m.id} className="transition-colors hover:bg-white/[0.025]">
                    <td className="px-5 py-3.5 align-middle font-medium text-slate-300">{m.plan_title}</td>
                    <td className="px-5 py-3.5 align-middle text-slate-200">{m.sender?.full_name || "System"}</td>
                    <td className="max-w-md px-5 py-3.5 align-middle text-slate-200">{m.content}</td>
                    <td className="px-5 py-3.5 align-middle">
                      {m.message_type === "user" && (
                        <button
                          type="button"
                          onClick={async () => {
                            await adminRequest(`/admin/messages/${m.id}`, { method: "DELETE" });
                            loadTab("chat_mod");
                          }}
                          className="nc-btn-secondary min-h-[30px] px-2.5 py-1 text-[11px] text-rose-300"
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

        {tab === "rewards" && (
          <div className="nc-card overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="border-b border-white/[0.07] bg-[#0a0910] text-[11px] uppercase tracking-[0.08em] text-slate-400">
                <tr>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Ledger UID</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Member</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Type</th>
                  <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">Amount</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Status</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {rewards.ledger?.map((e: any) => (
                  <tr key={e.id} className="transition-colors hover:bg-white/[0.025]">
                    <td className="px-5 py-3.5 align-middle font-mono text-violet-300">{e.ledger_uid}</td>
                    <td className="px-5 py-3.5 align-middle text-slate-200">{e.user_name}</td>
                    <td className="px-5 py-3.5 align-middle text-slate-300">{e.transaction_type}</td>
                    <td className="px-5 py-3.5 align-middle text-right font-semibold tabular-nums text-white">₹{e.amount_inr.toFixed(2)}</td>
                    <td className="px-5 py-3.5 align-middle"><Badge variant={e.status === "credited" ? "verified" : e.status === "failed" ? "danger" : "pending"}>{e.status}</Badge></td>
                    <td className="px-5 py-3.5 align-middle">
                      {e.status === "failed" && (
                        <button type="button" onClick={() => retryReward(e.id)} className="nc-btn-primary min-h-[30px] px-3 py-1 text-[11px]">
                          Retry Credit
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === "venues" && (
          <div className="space-y-6">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setError("");
                setFeedback("");
                try {
                  await adminRequest("/admin/venues", { method: "POST", body: JSON.stringify(newVenue) });
                  setFeedback(`Venue "${newVenue.name}" added.`);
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
                <input required value={newVenue.name} onChange={(e) => setNewVenue({ ...newVenue, name: e.target.value })} placeholder="Venue Name" className="nc-input text-xs" />
                <input required value={newVenue.area} onChange={(e) => setNewVenue({ ...newVenue, area: e.target.value })} placeholder="Area (e.g., Hauz Khas)" className="nc-input text-xs" />
                <input value={newVenue.address} onChange={(e) => setNewVenue({ ...newVenue, address: e.target.value })} placeholder="Full Address" className="nc-input text-xs" />
                <input value={newVenue.description} onChange={(e) => setNewVenue({ ...newVenue, description: e.target.value })} placeholder="Short Description" className="nc-input text-xs" />
                <select value={newVenue.category} onChange={(e) => setNewVenue({ ...newVenue, category: e.target.value })} className="nc-input text-xs">
                  <option value="Nightclubs">Nightclubs</option>
                  <option value="Pubs">Pubs</option>
                  <option value="Lounges">Lounges</option>
                  <option value="Rooftop restaurants">Rooftop restaurants</option>
                  <option value="Live music venues">Live music venues</option>
                  <option value="Party venues">Party venues</option>
                </select>
                <input value={newVenue.price_band} onChange={(e) => setNewVenue({ ...newVenue, price_band: e.target.value })} placeholder="Price Band" className="nc-input text-xs" />
                <select value={newVenue.partner_status} onChange={(e) => setNewVenue({ ...newVenue, partner_status: e.target.value })} className="nc-input text-xs">
                  <option value="verified_partner">Verified Partner</option>
                  <option value="general_info">General Info Listing</option>
                </select>
                <button type="submit" className="nc-btn-primary text-xs">Add Venue</button>
              </div>
            </form>

            <div className="nc-card overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="border-b border-white/[0.07] bg-[#0a0910] text-[11px] uppercase tracking-[0.08em] text-slate-400">
                  <tr>
                    <th className="whitespace-nowrap px-4 py-3 font-semibold">Venue</th>
                    <th className="whitespace-nowrap px-4 py-3 font-semibold">Status</th>
                    <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">Commission %</th>
                    <th className="whitespace-nowrap px-4 py-3 font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {venuesData.venues?.map((v: any) => (
                    <tr key={v.id} className="transition-colors hover:bg-white/[0.025]">
                      <td className="px-5 py-3.5 align-middle font-semibold text-white">{v.name} <span className="font-normal text-slate-400">({v.area})</span></td>
                      <td className="px-5 py-3.5 align-middle"><Badge variant={v.partner_status === "verified_partner" ? "partner" : "neutral"}>{v.partner_status}</Badge></td>
                      <td className="px-5 py-3.5 align-middle text-right tabular-nums text-slate-200">{v.agreement?.commission_rate_pct ?? "N/A"}%</td>
                      <td className="px-5 py-3.5 align-middle">
                        <div className="flex flex-wrap gap-1.5">
                          <button type="button" onClick={() => updateVenuePartner(v.id, "verified_partner", 12)} className="nc-btn-primary min-h-[30px] px-3 py-1 text-[11px]">Approve 12%</button>
                          <button type="button" onClick={() => updateVenuePartner(v.id, "verified_partner", 15)} className="nc-btn-secondary min-h-[30px] px-3 py-1 text-[11px]">Set 15%</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="nc-card overflow-x-auto">
              <div className="border-b border-white/10 px-4 py-3 text-sm font-bold text-white">Attributed Bills &amp; Commission Settlements</div>
              <table className="w-full border-collapse text-left text-xs">
                <thead className="border-b border-white/[0.07] bg-[#0a0910] text-[11px] uppercase tracking-[0.08em] text-slate-400">
                  <tr>
                    <th className="whitespace-nowrap px-4 py-3 font-semibold">Code</th>
                    <th className="whitespace-nowrap px-4 py-3 font-semibold">Venue</th>
                    <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">Bill</th>
                    <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">Commission</th>
                    <th className="whitespace-nowrap px-4 py-3 font-semibold">Settlement</th>
                    <th className="whitespace-nowrap px-4 py-3 font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {venuesData.visits?.map((b: any) => (
                    <tr key={b.id} className="transition-colors hover:bg-white/[0.025]">
                      <td className="px-5 py-3.5 align-middle font-mono text-cyan-300">{b.redemption_code}</td>
                      <td className="px-5 py-3.5 align-middle text-slate-200">{b.venue_name}</td>
                      <td className="px-5 py-3.5 align-middle text-right tabular-nums text-slate-200">₹{b.eligible_bill_inr.toLocaleString()}</td>
                      <td className="px-5 py-3.5 align-middle text-right font-semibold tabular-nums text-emerald-300">₹{b.commission_amount_inr.toLocaleString()}</td>
                      <td className="px-5 py-3.5 align-middle capitalize text-slate-300">{b.settlement_status}</td>
                      <td className="px-5 py-3.5 align-middle">
                        {b.status === "completed" && b.settlement_status === "pending" && (
                          <button type="button" onClick={() => settleVisit(b.id)} className="nc-btn-primary min-h-[30px] px-3 py-1 text-[11px]">Mark Settled</button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === "reports" && (
          <div className="space-y-3.5">
            {reports.map((r) => (
              <div key={r.id} className="nc-card flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6 text-xs">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-white">[{r.target_type.toUpperCase()}] {r.reason}</span>
                    <Badge variant={r.status === "open" ? "danger" : "verified"}>{r.status}</Badge>
                  </div>
                  <div className="mt-1 text-slate-400">Reporter: {r.reporter_name} · Target: {r.target_user_name || `#${r.target_id}`}</div>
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

        {tab === "tickets" && (
          <div className="space-y-3.5">
            {tickets.map((t) => (
              <div key={t.id} className="nc-card flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6 text-xs">
                <div className="max-w-2xl space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-violet-300">{t.ticket_uid}</span>
                    <Badge variant={t.category === "account_deletion" ? "danger" : "neutral"}>{t.category}</Badge>
                    <span className="font-bold text-white">{t.subject}</span>
                    <Badge variant={t.status === "resolved" ? "verified" : "pending"}>{t.status}</Badge>
                  </div>
                  <p className="whitespace-pre-line text-slate-300">{t.user_name} ({t.user_email}): {t.description}</p>
                  {t.admin_response && (
                    <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-2 text-emerald-200">
                      Resolution: {t.admin_response}
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {t.category === "account_deletion" && t.user_account_status !== "deleted" && (
                    <button
                      onClick={() => approveDeletionTicket(t.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Execute Deletion (Delete Groups &amp; No Refund)
                    </button>
                  )}
                  <button
                    onClick={() => {
                      setTicketPrompt({ id: t.id, subject: t.subject });
                      setTicketNote("");
                    }}
                    className="nc-btn-secondary py-1.5 text-xs"
                  >
                    Respond &amp; Resolve
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === "analytics" && analytics && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">10 Pilot KPIs &amp; Unit Economics</h2>
              <button
                onClick={() => downloadAdminFile("/admin/analytics/export", "nightgo_reward_ledger_export.csv")}
                className="nc-btn-primary text-xs"
              >
                <Download className="h-4 w-4" /> Export Ledger CSV
              </button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {analytics.kpis?.map((k: any) => (
                <div key={k.id} className="nc-card p-4">
                  <div className="text-[11px] text-slate-400">KPI {k.id} · {k.label}</div>
                  <div className="mt-2 text-2xl font-extrabold text-white">{k.value}</div>
                </div>
              ))}
            </div>
            <div className="nc-card p-6">
              <div className="mb-4 text-sm font-bold text-white">Active Plans by Delhi NCR Micro-Market</div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.area_series || []}>
                    <XAxis dataKey="area" stroke="#94a3b8" fontSize={11} />
                    <YAxis stroke="#94a3b8" fontSize={11} />
                    <Tooltip contentStyle={{ backgroundColor: "#0D1224", borderColor: "#334155" }} />
                    <Bar dataKey="plans" fill="#8B5CF6" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
            {analytics.financial_assumptions && (
              <div className="nc-card-elevated space-y-3 p-5 text-xs">
                <div className="flex items-start gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-amber-200">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>{analytics.financial_assumptions.disclaimer}</span>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  {analytics.financial_assumptions.parameters?.map((row: any) => (
                    <div key={row.parameter} className="rounded-xl border border-white/10 bg-[#111017] p-3">
                      <div className="text-slate-400">{row.parameter}</div>
                      <div className="mt-1 text-base font-bold text-white">{row.value}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {tab === "matching" && (
          <form onSubmit={saveMatchingWeights} className="nc-card space-y-4 p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-white">AI Matching Engine Weights</h2>
                <p className="text-xs text-[#A6A3AF]">Total must equal 100%.</p>
              </div>
              <Badge variant={Object.values(matchingWeights).reduce((a, b) => a + Number(b || 0), 0) === 100 ? "success" : "danger"}>
                Total: {Object.values(matchingWeights).reduce((a, b) => a + Number(b || 0), 0)}%
              </Badge>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {Object.entries(matchingWeights).map(([k, val]) => (
                <div key={k} className="rounded-xl border border-white/10 bg-[#111017] p-3.5">
                  <label className="mb-1 block text-xs font-semibold capitalize text-white">{k.replace("_", " ")} (%)</label>
                  <input type="number" min={0} max={100} value={val} onChange={(e) => setMatchingWeights({ ...matchingWeights, [k]: Number(e.target.value) })} className="nc-input text-xs" />
                </div>
              ))}
            </div>
            <button type="submit" className="nc-btn-primary text-xs">Save Matching Weights</button>
          </form>
        )}

        {tab === "audit" && (
          <div className="nc-card overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="border-b border-white/[0.07] bg-[#0a0910] text-[11px] uppercase tracking-[0.08em] text-slate-400">
                <tr>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Time</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Actor</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Action</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Entity</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {auditLogs.map((l) => (
                  <tr key={l.id} className="transition-colors hover:bg-white/[0.025]">
                    <td className="whitespace-nowrap px-5 py-3.5 align-middle text-slate-400 tabular-nums">{new Date(l.created_at).toLocaleString()}</td>
                    <td className="whitespace-nowrap px-5 py-3.5 align-middle text-slate-200">{l.actor_name} <span className="text-slate-400">({l.actor_role})</span></td>
                    <td className="whitespace-nowrap px-5 py-3.5 align-middle font-mono text-violet-300">{l.action}</td>
                    <td className="whitespace-nowrap px-5 py-3.5 align-middle text-slate-300">{l.entity_type} #{l.entity_id}</td>
                    <td className="max-w-xs truncate px-5 py-3.5 align-middle font-mono text-[11px] text-slate-400" title={JSON.stringify(l.details)}>{JSON.stringify(l.details)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === "settings" && (
          <div className="space-y-4">
            {settings.map((s) => (
              <div key={s.id} className="nc-card space-y-2 p-5 text-xs">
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
          </div>
        </main>
      </div>

      {ticketPrompt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4" onClick={() => setTicketPrompt(null)}>
          <form onSubmit={submitTicketResponse} onClick={(e) => e.stopPropagation()} className="nc-card-elevated w-full max-w-md space-y-4 p-6">
            <h3 className="text-base font-bold text-white">Resolve Ticket: {ticketPrompt.subject}</h3>
            <textarea
              required
              rows={3}
              value={ticketNote}
              onChange={(e) => setTicketNote(e.target.value)}
              placeholder="Enter official resolution response..."
              className="nc-input text-xs"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setTicketPrompt(null)} className="nc-btn-secondary">Cancel</button>
              <button type="submit" className="nc-btn-primary">Resolve Ticket</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
