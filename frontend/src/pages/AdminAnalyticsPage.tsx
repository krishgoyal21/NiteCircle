import React, { useEffect, useState } from "react";
import { Download, BarChart3, AlertTriangle } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { apiRequest, getStoredToken } from "../api/client";
import { Badge } from "../components/Badge";

export const AdminAnalyticsPage: React.FC = () => {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    apiRequest("/admin/analytics")
      .then(setData)
      .catch((err) => setError(err.message));
  }, []);

  const handleExportCsv = async () => {
    const token = getStoredToken();
    const res = await fetch("/api/admin/analytics/export", {
      headers: { Authorization: `Bearer ${token}` },
    });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "nitecircle_reward_ledger_export.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  if (error) return <div className="nc-card p-8 text-center text-rose-300">{error}</div>;
  if (!data) return <div className="py-12 text-center text-sm text-slate-400">Loading BI & financial model...</div>;

  const fin = data.financial_assumptions;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white sm:text-3xl">
            Business Intelligence & Financial Planning Model
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            10 Core Pilot KPIs + Configurable Illustrative Unit Economics (Delhi NCR Pilot Brief).
          </p>
        </div>
        <button onClick={handleExportCsv} className="nc-btn-primary text-xs">
          <Download className="h-4 w-4" /> Export Ledger CSV
        </button>
      </div>

      {/* 10 Core KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {data.kpis?.map((kpi: any) => (
          <div key={kpi.id} className="nc-card p-4">
            <div className="text-[11px] font-medium text-slate-400">
              KPI {kpi.id} · {kpi.label}
            </div>
            <div className="mt-2 text-2xl font-extrabold text-white">{kpi.value}</div>
          </div>
        ))}
      </div>

      {/* Area Breakdown Chart */}
      <div className="nc-card p-6">
        <div className="mb-4 flex items-center gap-2 text-sm font-bold text-white">
          <BarChart3 className="h-4 w-4 text-violet-400" /> Active Plans by Delhi NCR Micro-Market
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.area_series || []}>
              <XAxis dataKey="area" stroke="#94a3b8" fontSize={11} />
              <YAxis stroke="#94a3b8" fontSize={11} />
              <Tooltip contentStyle={{ backgroundColor: "#0D1224", borderColor: "#334155" }} />
              <Bar dataKey="plans" fill="#8B5CF6" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Section 16 Financial Assumptions Dashboard */}
      <div className="nc-card-elevated space-y-5 p-6">
        <div className="flex items-start gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-200">
          <AlertTriangle className="h-5 w-5 shrink-0 text-amber-300" />
          <div>
            <strong>ILLUSTRATIVE PLANNING ASSUMPTIONS DISCLAIMER:</strong> {fin.disclaimer}
          </div>
        </div>

        <div className="grid items-stretch gap-6 lg:grid-cols-2">
          <div className="flex flex-col">
            <h2 className="mb-3 text-base font-bold text-white">Registration & Unit Economics Table</h2>
            <div className="flex-1 overflow-x-auto rounded-xl border border-white/10">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="border-b border-white/10 bg-[#080C1A] text-slate-400">
                  <tr>
                    <th className="whitespace-nowrap px-4 py-3 font-semibold">Parameter</th>
                    <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">Value</th>
                    <th className="whitespace-nowrap px-4 py-3 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {fin.parameters.map((row: any) => (
                    <tr key={row.parameter} className="bg-[#080C1A]/60 hover:bg-white/[0.02]">
                      <td className="whitespace-nowrap px-4 py-2.5 align-middle text-slate-300">
                        {row.parameter}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right align-middle font-bold tabular-nums text-white">
                        {row.value}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 align-middle">
                        <Badge variant="pending">{row.status}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex flex-col justify-between space-y-4">
            <div>
              <h2 className="mb-3 text-base font-bold text-white">
                Illustrative Variable Cost Breakdown (₹20.00 Total)
              </h2>
              <div className="overflow-x-auto rounded-xl border border-white/10">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="border-b border-white/10 bg-[#080C1A] text-slate-400">
                    <tr>
                      <th className="whitespace-nowrap px-4 py-3 font-semibold">Cost Component</th>
                      <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">Assumed Cost</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {fin.variable_cost_breakdown.map((c: any) => (
                      <tr key={c.item} className="bg-[#080C1A]/60 hover:bg-white/[0.02]">
                        <td className="px-4 py-2.5 align-middle text-slate-300">{c.item}</td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-right align-middle font-bold tabular-nums text-white">
                          ₹{c.cost_inr.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-xl border border-cyan-500/35 bg-cyan-500/10 p-4 text-xs space-y-1.5">
              <div className="font-bold text-cyan-200">Sample Venue Economics (Illustrative)</div>
              <div className="text-slate-200">
                {fin.sample_venue_economics.group_size} members × ₹
                {fin.sample_venue_economics.spend_per_member_inr.toLocaleString()} spend ={" "}
                <strong>₹{fin.sample_venue_economics.total_bill_inr.toLocaleString()} bill</strong>
              </div>
              <div className="text-emerald-300 font-bold">
                At {fin.sample_venue_economics.commission_pct}% commission = ₹
                {fin.sample_venue_economics.gross_commission_inr.toLocaleString()} gross commission
              </div>
              <div className="text-[11px] text-slate-400">{fin.sample_venue_economics.note}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
