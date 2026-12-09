import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Presentation,
  Users,
  Award,
  Building2,
  TrendingUp,
  Layers,
  ArrowRight,
  AlertTriangle,
  RotateCcw,
  UserPlus,
  Sparkles,
  Table2,
} from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { apiRequest } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { Badge } from "../components/Badge";
import {
  SpotlightCard,
  MilestoneRing,
  AnimatedNumber,
  LivePulse,
} from "../components/MotionPrimitives";

const FINANCIAL_PLANNING_ROWS = [
  { param: "One-time registration", value: "₹99.00", note: "Configurable entry fee" },
  { param: "Illustrative GST", value: "18%", note: "Pending CA confirmation" },
  { param: "Approx. pre-tax value", value: "₹83.90", note: "Illustrative assumption" },
  { param: "Platform cashback (30%)", value: "₹29.70", note: "One-time at 10-member milestone" },
  { param: "Variable cost assumption", value: "₹20.00", note: "Gateway + KYC + OTP + Cloud + Support" },
  { param: "Registration contribution", value: "₹34.20", note: "Illustrative pre-tax unit margin" },
  { param: "Starting venue commission", value: "12%", note: "Proposed range: 12–15% on eligible bills" },
];

export const SponsorDemoPage: React.FC = () => {
  const { quickDemoLogin } = useAuth();
  const navigate = useNavigate();
  const [kit, setKit] = useState<any>(null);
  const [spendPerMember, setSpendPerMember] = useState(1500);
  const [groupMembers, setGroupMembers] = useState(10);
  const [commissionPct, setCommissionPct] = useState(12);
  const [simMembers, setSimMembers] = useState(8);
  const [switching, setSwitching] = useState(false);

  useEffect(() => {
    apiRequest("/demo/sponsor-kit").then(setKit).catch(() => {});
  }, []);

  const switchRole = async (email: string) => {
    setSwitching(true);
    try {
      await quickDemoLogin(email);
      if (email.startsWith("admin")) navigate("/admin");
      else if (email.startsWith("partner")) navigate("/partner");
      else navigate("/home");
    } finally {
      setSwitching(false);
    }
  };

  const totalBill = groupMembers * spendPerMember;
  const grossCommission = (totalBill * commissionPct) / 100;
  const milestoneUnlocked = simMembers >= 10;

  const econChartData = [
    { name: "Eligible Bill", amount: totalBill },
    { name: "Commission", amount: Math.round(grossCommission) },
    { name: "10x Cashback", amount: 297 },
  ];

  return (
    <div className="space-y-8">
      {/* Prominent Sample Data Banner */}
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        className="nc-shimmer relative overflow-hidden rounded-2xl border-2 border-amber-400/60 bg-gradient-to-r from-amber-500/20 via-amber-500/10 to-violet-500/15 p-5 shadow-lg"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Presentation className="h-6 w-6 shrink-0 text-amber-300" />
            <div>
              <div className="text-sm font-extrabold uppercase tracking-wider text-amber-200">
                {kit?.banner || "DEMONSTRATION ENVIRONMENT – SAMPLE DATA"}
              </div>
              <p className="mt-0.5 text-xs text-amber-100/90">
                {kit?.disclaimer ||
                  "Illustrative sample records for sponsor, investor, and venue partner walkthroughs."}
              </p>
            </div>
          </div>
          <LivePulse label="Interactive Pitch Deck" color="violet" />
        </div>
      </motion.div>

      {/* Product Overview & Role Switcher */}
      <div className="nc-card-elevated p-6 sm:p-8">
        <Badge variant="violet" icon="sparkles">
          Product Positioning
        </Badge>
        <h1 className="mt-3 text-3xl font-extrabold text-white sm:text-4xl">
          Find People. Build Groups. Make Plans. Discover Places.
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-300">
          NiteCircle solves trust and coordination in urban nightlife & social discovery. Members
          verify once (₹99 configurable fee + KYC reference), form curated 2–9 person groups or
          reach 10-member milestones for ₹29.70 promotional wallet cashback, and discover Delhi NCR
          venues independently—without venue visits ever being mandatory.
        </p>

        <div className="mt-6">
          <div className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
            Live Role Walkthrough (Click to Enter Any Portal)
          </div>
          <div className="grid items-stretch gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {kit?.quick_switch_accounts?.map((acc: any) => (
              <motion.button
                key={acc.email}
                whileHover={{ y: -3, scale: 1.01 }}
                whileTap={{ scale: 0.98 }}
                disabled={switching}
                onClick={() => switchRole(acc.email)}
                className="flex h-full flex-col justify-between rounded-xl border border-white/15 bg-black/35 p-4 text-left transition hover:border-violet-400 hover:bg-violet-500/10"
              >
                <div>
                  <div className="text-xs font-bold text-violet-300">{acc.role}</div>
                  <div className="mt-1 text-[11px] text-slate-400">{acc.note}</div>
                </div>
                <div className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-white">
                  Launch View <ArrowRight className="h-3.5 w-3.5" />
                </div>
              </motion.button>
            ))}
          </div>
        </div>
      </div>

      {/* Playable 10-Member Milestone Simulator + Interactive Revenue Chart (Perfectly Equal Height & Aligned) */}
      <div className="grid items-stretch gap-6 lg:grid-cols-2">
        <SpotlightCard className="h-full p-6" glowColor="rgba(168, 85, 247, 0.25)">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 text-lg font-bold text-white">
                  <Award className="h-5 w-5 shrink-0 text-violet-400" />
                  Interactive 10-Member Milestone Simulator
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  Add verified members below to watch the ₹29.70 atomic snapshot fire at 10/10.
                </p>
              </div>
              <MilestoneRing current={Math.min(10, simMembers)} target={10} size={64} />
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
              {Array.from({ length: 10 }).map((_, idx) => {
                const filled = idx < simMembers;
                return (
                  <motion.div
                    key={idx}
                    animate={{
                      scale: filled && milestoneUnlocked ? [1, 1.06, 1] : 1,
                    }}
                    transition={{ delay: idx * 0.04, duration: 0.35 }}
                    className={`flex flex-col items-center justify-center rounded-xl border p-2.5 text-center transition-all ${
                      filled && milestoneUnlocked
                        ? "border-emerald-400/60 bg-emerald-500/20 shadow-[0_0_18px_-4px_rgba(16,185,129,0.55)]"
                        : filled
                        ? "border-violet-500/45 bg-violet-500/15"
                        : "border-white/10 bg-black/30 opacity-50"
                    }`}
                  >
                    <Users
                      className={`h-4 w-4 ${
                        filled && milestoneUnlocked
                          ? "text-emerald-300"
                          : filled
                          ? "text-violet-300"
                          : "text-slate-500"
                      }`}
                    />
                    <div className="mt-1 text-[11px] font-bold tabular-nums text-white">
                      #{idx + 1}
                    </div>
                    <div className="text-[10px] tabular-nums text-emerald-300">
                      {milestoneUnlocked ? "+₹29.70" : filled ? "Ready" : "Open"}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>

          <div className="mt-5 space-y-3 border-t border-white/10 pt-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                onClick={() => setSimMembers((m) => Math.min(12, m + 1))}
                className="nc-btn-primary py-2 text-xs"
              >
                <UserPlus className="h-3.5 w-3.5" />
                {simMembers < 10
                  ? `Add Eligible Member (${simMembers}/10)`
                  : `Add 11th+ Member (${simMembers} — No Duplicate Payout)`}
              </button>
              <button onClick={() => setSimMembers(8)} className="nc-btn-secondary py-2 text-xs">
                <RotateCcw className="h-3.5 w-3.5" /> Reset (8/10)
              </button>
            </div>

            {milestoneUnlocked ? (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-xl border border-emerald-400/45 bg-emerald-500/15 p-3 text-xs text-emerald-200"
              >
                <Sparkles className="mr-1.5 inline h-4 w-4 text-emerald-300" />
                <strong>Milestone Snapshot Executed:</strong> First 10 eligible members credited
                ₹29.70 once each (₹297.00 total).{" "}
                {simMembers > 10 &&
                  `Member #${simMembers} joined normally without triggering repeat registration cashback!`}
              </motion.div>
            ) : (
              <div className="rounded-xl border border-white/10 bg-black/30 p-3 text-[11px] text-slate-300">
                <strong>Current State ({simMembers}/10):</strong> Group operates normally with 2–9
                members. Milestone triggers atomically once 10 unique eligible accounts join.
              </div>
            )}
          </div>
        </SpotlightCard>

        {/* Interactive Sample Venue Commission Economics + Live Chart */}
        <SpotlightCard className="h-full p-6" glowColor="rgba(6, 182, 212, 0.22)">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="flex items-center gap-2 text-lg font-bold text-white">
                  <TrendingUp className="h-5 w-5 shrink-0 text-cyan-400" />
                  Illustrative Venue Economics Calculator
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  Adjust group size, spend, and proposed commission to inspect unit economics.
                </p>
              </div>
              <Badge variant="pending" className="shrink-0">
                Illustrative Model
              </Badge>
            </div>

            <div className="grid gap-3 text-xs sm:grid-cols-3">
              <div>
                <label className="mb-1.5 block font-medium tabular-nums text-slate-300">
                  Group Size: {groupMembers}
                </label>
                <input
                  type="range"
                  min={2}
                  max={20}
                  value={groupMembers}
                  onChange={(e) => setGroupMembers(Number(e.target.value))}
                  className="w-full accent-violet-500"
                />
              </div>
              <div>
                <label className="mb-1.5 block font-medium tabular-nums text-slate-300">
                  Avg Spend: ₹{spendPerMember}
                </label>
                <input
                  type="range"
                  min={500}
                  max={4000}
                  step={100}
                  value={spendPerMember}
                  onChange={(e) => setSpendPerMember(Number(e.target.value))}
                  className="w-full accent-violet-500"
                />
              </div>
              <div>
                <label className="mb-1.5 block font-medium tabular-nums text-slate-300">
                  Commission: {commissionPct}%
                </label>
                <input
                  type="range"
                  min={12}
                  max={15}
                  step={0.5}
                  value={commissionPct}
                  onChange={(e) => setCommissionPct(Number(e.target.value))}
                  className="w-full accent-cyan-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 text-center sm:grid-cols-3">
              <div className="rounded-xl border border-white/10 bg-black/35 p-3">
                <div className="text-[11px] text-slate-400">Eligible Bill</div>
                <div className="mt-1 text-lg font-extrabold tabular-nums text-white">
                  <AnimatedNumber value={totalBill} prefix="₹" />
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-black/35 p-3">
                <div className="text-[11px] text-slate-400">Commission Rate</div>
                <div className="mt-1 text-lg font-extrabold tabular-nums text-cyan-300">
                  {commissionPct}%
                </div>
              </div>
              <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3">
                <div className="text-[11px] text-emerald-200">Gross Commission</div>
                <div className="mt-1 text-lg font-extrabold tabular-nums text-emerald-300">
                  <AnimatedNumber value={grossCommission} prefix="₹" />
                </div>
              </div>
            </div>

            <div className="h-36 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={econChartData} layout="vertical" margin={{ left: 6, right: 16 }}>
                  <XAxis type="number" stroke="#94a3b8" fontSize={11} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    stroke="#cbd5e1"
                    fontSize={11}
                    width={96}
                    tickLine={false}
                  />
                  <Tooltip contentStyle={{ backgroundColor: "#0B1022", borderColor: "#334155" }} />
                  <Bar dataKey="amount" fill="#8B5CF6" radius={[0, 6, 6, 0]} barSize={18} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-[11px] text-amber-200">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>
              Illustrative planning assumption (10 × ₹1,500 = ₹15,000 → 12% = ₹1,800 gross before
              related costs/taxes). Customer offer (15–20% proposed) and venue commission (12–15%
              proposed) remain separate configurable terms.
            </span>
          </div>
        </SpotlightCard>
      </div>

      {/* Aligned Financial Planning Table + Sample Reward Ledger Table */}
      <div className="grid items-stretch gap-6 lg:grid-cols-2">
        <div className="nc-card flex flex-col overflow-hidden">
          <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <Table2 className="h-4 w-4 text-violet-400" />
              Unit Economics Planning Assumptions
            </div>
            <Badge variant="pending">Illustrative</Badge>
          </div>
          <div className="flex-1 overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="border-b border-white/10 bg-black/35 text-slate-400">
                <tr>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Parameter</th>
                  <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">Value</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {FINANCIAL_PLANNING_ROWS.map((r) => (
                  <tr key={r.param} className="hover:bg-white/[0.02]">
                    <td className="whitespace-nowrap px-4 py-2.5 align-middle font-medium text-slate-200">
                      {r.param}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right align-middle font-bold tabular-nums text-white">
                      {r.value}
                    </td>
                    <td className="px-4 py-2.5 align-middle text-slate-400">{r.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="nc-card flex flex-col overflow-hidden">
          <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <Award className="h-4 w-4 text-emerald-400" />
              Sample Reward Ledger (First 10 Members)
            </div>
            <Badge variant="verified">Sample Data</Badge>
          </div>
          <div className="flex-1 overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="border-b border-white/10 bg-black/35 text-slate-400">
                <tr>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Ledger ID</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Member</th>
                  <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">Amount</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {(kit?.sample_reward_ledger || []).slice(0, 7).map((row: any) => (
                  <tr key={row.id} className="hover:bg-white/[0.02]">
                    <td className="whitespace-nowrap px-4 py-2.5 align-middle font-mono text-violet-300">
                      {row.ledger_uid}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 align-middle text-slate-200">
                      {row.user_name}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right align-middle font-bold tabular-nums text-emerald-300">
                      ₹{row.amount_inr.toFixed(2)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 align-middle">
                      <Badge variant="verified">{row.status}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Pilot Model & Phased Roadmap */}
      <div className="grid items-stretch gap-6 lg:grid-cols-3">
        <SpotlightCard className="h-full p-6">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-base font-bold text-white">
              <Building2 className="h-5 w-5 text-cyan-400" /> Delhi NCR Pilot Terms (Proposed)
            </div>
            <ul className="space-y-2.5 text-xs text-slate-300">
              <li>
                • <strong>Onboarding Fee:</strong> {kit?.pilot_model?.partner_onboarding_fee}
              </li>
              <li>
                • <strong>Pilot Validation:</strong> {kit?.pilot_model?.pilot_validation_target}
              </li>
              <li>
                • <strong>Customer Offer:</strong> {kit?.pilot_model?.proposed_group_offer}
              </li>
              <li>
                • <strong>Commission:</strong> {kit?.pilot_model?.proposed_commission}
              </li>
            </ul>
          </div>
          <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-[11px] text-amber-200">
            {kit?.pilot_model?.status_note}
          </div>
        </SpotlightCard>

        <SpotlightCard className="h-full p-6 lg:col-span-2">
          <div>
            <div className="mb-4 flex items-center gap-2 text-base font-bold text-white">
              <Layers className="h-5 w-5 text-violet-400" /> Implementation Roadmap (Phases 1–3)
            </div>
            <div className="grid items-stretch gap-4 md:grid-cols-3">
              {kit?.roadmap?.map((phase: any) => (
                <div
                  key={phase.phase}
                  className="flex h-full flex-col rounded-xl border border-white/10 bg-black/30 p-4 text-xs"
                >
                  <div className="font-bold text-white">{phase.phase}</div>
                  <div className="mt-1 text-[11px] font-semibold text-violet-300">
                    {phase.status}
                  </div>
                  <ul className="mt-2.5 list-disc space-y-1 pl-4 text-slate-400">
                    {phase.items.map((it: string) => (
                      <li key={it}>{it}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </SpotlightCard>
      </div>
    </div>
  );
};
