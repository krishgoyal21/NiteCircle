import React, { useEffect, useState } from "react";
import { Building2, QrCode, Tag, FileText, BarChart3, LifeBuoy, CheckCircle2 } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { apiRequest } from "../api/client";
import { Badge } from "../components/Badge";

export const PartnerDashboardPage: React.FC = () => {
  const [data, setData] = useState<any>(null);
  const [tab, setTab] = useState<"overview" | "venue" | "offers" | "reservations" | "redemptions" | "statements" | "support">("overview");
  const [tickets, setTickets] = useState<any[]>([]);
  const [reservations, setReservations] = useState<any[]>([]);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  // Forms
  const [venueForm, setVenueForm] = useState<any>({});
  const [offerForm, setOfferForm] = useState({
    title: "",
    description: "",
    offer_type: "percentage_discount",
    discount_pct: "15",
    complimentary_item: "",
    min_spend_inr: "5000",
    min_group_size: "6",
    valid_from: new Date().toISOString().split("T")[0],
    valid_until: "2027-03-31",
    blackout_dates: "2026-12-31",
    exclusions: "Not valid on imported spirits.",
  });
  const [redeemForm, setRedeemForm] = useState({
    redemption_code: "",
    action: "complete_bill",
    eligible_bill_inr: "15000",
    discount_applied_inr: "2700",
  });
  const [supportForm, setSupportForm] = useState({ subject: "", description: "" });

  const loadDashboard = async () => {
    setError("");
    try {
      const res = await apiRequest<any>("/partner/dashboard");
      setData(res);
      setVenueForm({
        name: res.venue.name,
        area: res.venue.area,
        address: res.venue.address,
        description: res.venue.description,
        last_entry_time: res.venue.last_entry_time || "",
        entry_cover_info: res.venue.entry_cover_info || "",
        contact_phone: res.venue.contact_phone || "",
        is_late_night: res.venue.is_late_night,
      });
      const [sRes, rRes] = await Promise.all([
        apiRequest<{ tickets: any[] }>("/partner/support"),
        apiRequest<{ reservations: any[] }>(`/partner/reservations?venue_id=${res.venue.id}`).catch(() => ({ reservations: [] })),
      ]);
      setTickets(sRes.tickets || []);
      setReservations(rRes.reservations || []);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const decideReservation = async (resId: number, decision: "confirmed" | "declined") => {
    setFeedback("");
    await apiRequest(`/partner/reservations/${resId}/decide`, {
      method: "POST",
      body: JSON.stringify({ decision }),
    });
    setFeedback(`Reservation ${decision}.`);
    loadDashboard();
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const saveVenueProfile = async (e: React.FormEvent, verifyHours = false) => {
    e.preventDefault();
    setFeedback("");
    await apiRequest("/partner/venue", {
      method: "PUT",
      body: JSON.stringify({ ...venueForm, verify_hours_now: verifyHours }),
    });
    setFeedback(verifyHours ? "Operating hours verified & timestamp updated!" : "Venue profile updated.");
    loadDashboard();
  };

  const createOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback("");
    await apiRequest("/partner/offers", {
      method: "POST",
      body: JSON.stringify({
        venue_id: data.venue.id,
        ...offerForm,
        discount_pct: offerForm.offer_type === "percentage_discount" ? Number(offerForm.discount_pct) : null,
        min_spend_inr: Number(offerForm.min_spend_inr),
        min_group_size: Number(offerForm.min_group_size),
        blackout_dates: offerForm.blackout_dates.split(",").map((s) => s.trim()).filter(Boolean),
      }),
    });
    setOfferForm({ ...offerForm, title: "", description: "" });
    setFeedback("Partner offer published!");
    loadDashboard();
  };

  const toggleOffer = async (offer: any) => {
    await apiRequest(`/partner/offers/${offer.id}`, {
      method: "PUT",
      body: JSON.stringify({ is_active: !offer.is_active }),
    });
    loadDashboard();
  };

  const validateCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setFeedback("");
    try {
      const res = await apiRequest<any>("/partner/redemptions/validate", {
        method: "POST",
        body: JSON.stringify({
          redemption_code: redeemForm.redemption_code,
          action: redeemForm.action,
          eligible_bill_inr: Number(redeemForm.eligible_bill_inr),
          discount_applied_inr: Number(redeemForm.discount_applied_inr),
        }),
      });
      setFeedback(`Updated code ${res.visit.redemption_code} → Status: ${res.visit.status} (Commission: ₹${res.visit.commission_amount_inr})`);
      loadDashboard();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const submitSupport = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest("/partner/support", {
      method: "POST",
      body: JSON.stringify(supportForm),
    });
    setSupportForm({ subject: "", description: "" });
    setFeedback("Partner support ticket created.");
    loadDashboard();
  };

  if (error && !data) {
    return (
      <div className="nc-card p-8 text-center text-sm text-rose-300">
        {error}
      </div>
    );
  }
  if (!data) return <div className="py-12 text-center text-sm text-slate-400">Loading partner portal...</div>;

  const { venue, metrics, visits } = data;
  const chartData = visits
    .filter((v: any) => v.status === "completed")
    .map((v: any) => ({
      code: v.redemption_code.slice(-6),
      bill: v.eligible_bill_inr,
      commission: v.commission_amount_inr,
    }));

  return (
    <div className="space-y-6">
      <div className="nc-card-elevated flex flex-wrap items-center justify-between gap-4 p-6">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="partner" icon="partner">
              {venue.listing_category}
            </Badge>
          </div>
          <h1 className="mt-2 text-2xl font-extrabold text-white">{venue.name} · Partner Portal</h1>
          <p className="mt-1 text-xs text-slate-400">
            Agreed Pilot Terms: {venue.agreement?.commission_rate_pct}% commission on eligible completed bills ·
            ₹{venue.agreement?.onboarding_fee_inr} onboarding · {venue.agreement?.pilot_completed_groups}/{venue.agreement?.pilot_target_groups} pilot 10+ groups
          </p>
        </div>
        <Building2 className="h-8 w-8 text-cyan-400" />
      </div>

      {/* Tabs */}
      <div className="no-scrollbar flex flex-nowrap gap-2 overflow-x-auto border-b border-slate-800 pb-3 sm:flex-wrap">
        {[
          ["overview", "Overview & Analytics"],
          ["venue", "My Venue & Hours"],
          ["offers", "Offers"],
          ["reservations", `Reservations (${reservations.length})`],
          ["redemptions", "QR / Code Validation"],
          ["statements", "Visits & Commission Statements"],
          ["support", "Partner Support"],
        ].map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key as any)}
            className={`shrink-0 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              tab === key
                ? "bg-cyan-500/20 text-cyan-200 border border-cyan-500/40"
                : "text-slate-400 hover:bg-slate-900 hover:text-white"
            }`}
          >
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

      {tab === "overview" && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
            {[
              ["Attributed Visits", metrics.attributed_visits],
              ["Completed Bills", metrics.completed_bills_count],
              ["Eligible Bill Value", `₹${metrics.total_eligible_bill_inr.toLocaleString()}`],
              [`Agreed Commission (${metrics.commission_rate_pct}%)`, `₹${metrics.agreed_commission_inr.toLocaleString()}`],
              ["Pending Settlement", `₹${metrics.pending_settlement_inr.toLocaleString()}`],
              ["Settled Commission", `₹${metrics.completed_settlement_inr.toLocaleString()}`],
            ].map(([label, val]) => (
              <div key={String(label)} className="nc-card p-4">
                <div className="text-[11px] text-slate-400">{label}</div>
                <div className="mt-1.5 text-xl font-extrabold text-white">{val}</div>
              </div>
            ))}
          </div>

          <div className="nc-card p-6">
            <div className="mb-4 flex items-center gap-2 text-sm font-bold text-white">
              <BarChart3 className="h-4 w-4 text-cyan-400" />
              Completed Eligible Bills vs. Partner Commission (INR)
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <XAxis dataKey="code" stroke="#94a3b8" fontSize={12} />
                  <YAxis stroke="#94a3b8" fontSize={12} />
                  <Tooltip contentStyle={{ backgroundColor: "#0D1224", borderColor: "#334155" }} />
                  <Bar dataKey="bill" name="Eligible Bill (₹)" fill="#8B5CF6" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="commission" name="Commission (₹)" fill="#06B6D4" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {tab === "venue" && (
        <form onSubmit={(e) => saveVenueProfile(e, false)} className="nc-card space-y-4 p-6">
          <h2 className="text-base font-bold text-white">Venue Profile & Verified Hours</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <input value={venueForm.name || ""} onChange={(e) => setVenueForm({ ...venueForm, name: e.target.value })} placeholder="Venue Name" className="nc-input" />
            <input value={venueForm.area || ""} onChange={(e) => setVenueForm({ ...venueForm, area: e.target.value })} placeholder="Area" className="nc-input" />
            <input value={venueForm.address || ""} onChange={(e) => setVenueForm({ ...venueForm, address: e.target.value })} placeholder="Address" className="nc-input sm:col-span-2" />
            <input value={venueForm.last_entry_time || ""} onChange={(e) => setVenueForm({ ...venueForm, last_entry_time: e.target.value })} placeholder="Last Entry Time" className="nc-input" />
            <input value={venueForm.entry_cover_info || ""} onChange={(e) => setVenueForm({ ...venueForm, entry_cover_info: e.target.value })} placeholder="Entry / Cover Conditions" className="nc-input" />
          </div>
          <textarea rows={3} value={venueForm.description || ""} onChange={(e) => setVenueForm({ ...venueForm, description: e.target.value })} className="nc-input" />
          <label className="flex items-center gap-2 text-xs text-slate-300">
            <input type="checkbox" checked={!!venueForm.is_late_night} onChange={(e) => setVenueForm({ ...venueForm, is_late_night: e.target.checked })} />
            Late-night venue (only shown when hours are verified)
          </label>
          <div className="flex flex-wrap gap-3">
            <button type="submit" className="nc-btn-primary text-xs">Save Venue Details</button>
            <button type="button" onClick={(e) => saveVenueProfile(e, true)} className="nc-btn-secondary text-xs">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" /> Confirm & Verify Current Operating Hours
            </button>
          </div>
        </form>
      )}

      {tab === "offers" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <form onSubmit={createOffer} className="nc-card space-y-3 p-6">
            <h2 className="flex items-center gap-2 text-base font-bold text-white">
              <Tag className="h-4 w-4 text-cyan-400" /> Add Group Offer
            </h2>
            <p className="text-xs text-slate-400">
              Note: Customer offer is configured independently from your commercial commission rate.
            </p>
            <input required value={offerForm.title} onChange={(e) => setOfferForm({ ...offerForm, title: e.target.value })} placeholder="Offer Title (e.g. 15% Off Group Bill)" className="nc-input" />
            <textarea required rows={2} value={offerForm.description} onChange={(e) => setOfferForm({ ...offerForm, description: e.target.value })} placeholder="Offer details" className="nc-input" />
            <div className="grid grid-cols-2 gap-3">
              <select value={offerForm.offer_type} onChange={(e) => setOfferForm({ ...offerForm, offer_type: e.target.value })} className="nc-input text-xs">
                <option value="percentage_discount">Percentage Discount</option>
                <option value="complimentary_item">Complimentary Item</option>
              </select>
              {offerForm.offer_type === "percentage_discount" ? (
                <input type="number" value={offerForm.discount_pct} onChange={(e) => setOfferForm({ ...offerForm, discount_pct: e.target.value })} placeholder="Discount %" className="nc-input" />
              ) : (
                <input value={offerForm.complimentary_item} onChange={(e) => setOfferForm({ ...offerForm, complimentary_item: e.target.value })} placeholder="Complimentary item" className="nc-input" />
              )}
              <input type="number" value={offerForm.min_spend_inr} onChange={(e) => setOfferForm({ ...offerForm, min_spend_inr: e.target.value })} placeholder="Min Spend ₹" className="nc-input" />
              <input type="number" value={offerForm.min_group_size} onChange={(e) => setOfferForm({ ...offerForm, min_group_size: e.target.value })} placeholder="Min Group Size" className="nc-input" />
              <input type="date" value={offerForm.valid_from} onChange={(e) => setOfferForm({ ...offerForm, valid_from: e.target.value })} className="nc-input" />
              <input type="date" value={offerForm.valid_until} onChange={(e) => setOfferForm({ ...offerForm, valid_until: e.target.value })} className="nc-input" />
            </div>
            <input value={offerForm.blackout_dates} onChange={(e) => setOfferForm({ ...offerForm, blackout_dates: e.target.value })} placeholder="Blackout dates (YYYY-MM-DD, comma-separated)" className="nc-input" />
            <input value={offerForm.exclusions} onChange={(e) => setOfferForm({ ...offerForm, exclusions: e.target.value })} placeholder="Exclusions" className="nc-input" />
            <button type="submit" className="nc-btn-primary w-full text-xs">Publish Partner Offer</button>
          </form>

          <div className="nc-card space-y-3 p-6">
            <h2 className="text-base font-bold text-white">Published Offers ({venue.all_offers.length})</h2>
            {venue.all_offers.map((o: any) => (
              <div key={o.id} className="rounded-xl border border-slate-800 bg-[#080C1A] p-4 text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white">{o.title}</span>
                  <button onClick={() => toggleOffer(o)} className="nc-btn-secondary py-1 text-[11px]">
                    {o.is_active ? "Pause" : "Activate"}
                  </button>
                </div>
                <div className="text-slate-400">
                  Min Spend: ₹{o.min_spend_inr} · Min Group: {o.min_group_size} · Valid: {o.valid_from} → {o.valid_until}
                </div>
                <div className="text-slate-500">Exclusions: {o.exclusions}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "redemptions" && (
        <form onSubmit={validateCode} className="nc-card max-w-xl space-y-4 p-6">
          <h2 className="flex items-center gap-2 text-base font-bold text-white">
            <QrCode className="h-4 w-4 text-cyan-400" /> QR / Redemption Code Validation
          </h2>
          <p className="text-xs text-slate-400">
            Validate a member group&apos;s code upon arrival or enter the completed eligible bill to compute
            agreed commission ({metrics.commission_rate_pct}%).
          </p>
          <input
            required
            value={redeemForm.redemption_code}
            onChange={(e) => setRedeemForm({ ...redeemForm, redemption_code: e.target.value })}
            placeholder="Enter Redemption Code (e.g., VNT-DEMO10X1500)"
            className="nc-input font-mono"
          />
          <select value={redeemForm.action} onChange={(e) => setRedeemForm({ ...redeemForm, action: e.target.value })} className="nc-input text-xs">
            <option value="check_in">Check-In Group Only</option>
            <option value="complete_bill">Verify & Complete Eligible Bill</option>
            <option value="cancel">Mark Visit Cancelled (₹0 Commission)</option>
            <option value="dispute">Flag Bill Dispute</option>
          </select>
          {redeemForm.action === "complete_bill" && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs text-slate-400">Eligible Bill (₹)</label>
                <input
                  type="number"
                  value={redeemForm.eligible_bill_inr}
                  onChange={(e) => setRedeemForm({ ...redeemForm, eligible_bill_inr: e.target.value })}
                  className="nc-input"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-400">Customer Discount Applied (₹)</label>
                <input
                  type="number"
                  value={redeemForm.discount_applied_inr}
                  onChange={(e) => setRedeemForm({ ...redeemForm, discount_applied_inr: e.target.value })}
                  className="nc-input"
                />
              </div>
            </div>
          )}
          <button type="submit" className="nc-btn-primary w-full text-xs">Submit Attribution Update</button>
        </form>
      )}

      {tab === "reservations" && (
        <div className="nc-card space-y-4 p-6">
          <h2 className="text-base font-bold text-white">Group Table Reservations ({reservations.length})</h2>
          {reservations.length === 0 ? (
            <p className="text-xs text-[#A6A3AF]">No group reservation requests yet.</p>
          ) : (
            <div className="space-y-3">
              {reservations.map((r) => (
                <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#111017] p-4 text-xs">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-[#C084FC]">{r.reservation_uid}</span>
                      <span className="font-bold text-white">{r.member_name}</span>
                      <Badge variant={r.status === "confirmed" ? "success" : r.status === "declined" ? "danger" : "warning"}>
                        {r.status}
                      </Badge>
                    </div>
                    <div className="mt-1 text-[#A6A3AF]">
                      {r.reservation_date} at {r.reservation_time} · Party of {r.party_size}
                      {r.plan_title ? ` · Group: ${r.plan_title}` : ""}
                    </div>
                    {r.special_notes && <div className="mt-1 text-[#A6A3AF]">Note: {r.special_notes}</div>}
                  </div>
                  {r.status === "pending" && (
                    <div className="flex gap-2">
                      <button onClick={() => decideReservation(r.id, "confirmed")} className="nc-btn-primary py-1.5 text-xs">
                        Confirm Table
                      </button>
                      <button onClick={() => decideReservation(r.id, "declined")} className="nc-btn-secondary py-1.5 text-xs text-rose-300">
                        Decline
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === "statements" && (
        <div className="nc-card overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
            <h2 className="flex items-center gap-2 text-base font-bold text-white">
              <FileText className="h-4 w-4 text-cyan-400" /> Visits & Commission Statements
            </h2>
            <span className="text-xs text-slate-400">Settlement Cycle: {venue.agreement?.settlement_cycle}</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="border-b border-white/10 bg-[#080C1A] text-slate-400">
                <tr>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Code</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Member / Group</th>
                  <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">Eligible Bill</th>
                  <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">
                    Commission ({metrics.commission_rate_pct}%)
                  </th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Status</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Settlement</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {visits.map((v: any) => (
                  <tr key={v.id} className="hover:bg-white/[0.02]">
                    <td className="whitespace-nowrap px-4 py-3 align-middle font-mono text-cyan-300">
                      {v.redemption_code}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 align-middle">
                      {v.member_name} ({v.group_size_at_visit} pax)
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right align-middle font-bold tabular-nums text-white">
                      ₹{v.eligible_bill_inr.toLocaleString()}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right align-middle font-bold tabular-nums text-emerald-300">
                      ₹{v.commission_amount_inr.toLocaleString()}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 align-middle">
                      <Badge variant={v.status === "completed" ? "verified" : "pending"}>
                        {v.status}
                      </Badge>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 align-middle capitalize text-slate-300">
                      {v.settlement_status}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "support" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <form onSubmit={submitSupport} className="nc-card space-y-3 p-6">
            <h2 className="flex items-center gap-2 text-base font-bold text-white">
              <LifeBuoy className="h-4 w-4 text-cyan-400" /> Partner Operations Support
            </h2>
            <input required value={supportForm.subject} onChange={(e) => setSupportForm({ ...supportForm, subject: e.target.value })} placeholder="Subject" className="nc-input" />
            <textarea required rows={3} value={supportForm.description} onChange={(e) => setSupportForm({ ...supportForm, description: e.target.value })} placeholder="Describe settlement, offer, or attribution query..." className="nc-input" />
            <button type="submit" className="nc-btn-primary text-xs">Send to Partner Ops</button>
          </form>
          <div className="nc-card space-y-3 p-6">
            <h2 className="text-base font-bold text-white">Partner Support Tickets</h2>
            {tickets.map((t) => (
              <div key={t.id} className="rounded-xl border border-slate-800 bg-[#080C1A] p-3 text-xs">
                <div className="flex justify-between font-bold text-white">
                  <span>{t.subject}</span>
                  <Badge variant="pending">{t.status}</Badge>
                </div>
                <p className="mt-1 text-slate-400">{t.description}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
