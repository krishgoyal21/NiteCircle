import React, { useEffect, useState } from "react";
import { Award, ArrowUpRight, Info, Sparkles } from "lucide-react";
import { apiRequest, getCachedData } from "../api/client";
import { Badge } from "../components/Badge";
import { AnimatedNumber, SpotlightCard } from "../components/MotionPrimitives";

export const WalletPage: React.FC = () => {
  const cachedWallet = getCachedData("/wallet")?.wallet || null;
  const [wallet, setWallet] = useState<any>(cachedWallet);
  const [mode, setMode] = useState("partner_bills");
  const [amount, setAmount] = useState("29.70");
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(!cachedWallet);

  const loadWallet = async () => {
    if (!wallet) setLoading(true);
    try {
      const res = await apiRequest<{ wallet: any }>("/wallet");
      setWallet(res.wallet);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWallet();
  }, []);

  const handleRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setFeedback("");
    try {
      const res = await apiRequest<{ wallet: any }>("/wallet/redeem", {
        method: "POST",
        body: JSON.stringify({ mode, amount_inr: Number(amount) }),
      });
      setWallet(res.wallet);
      setFeedback("Promotional credit redeemed! Note: Non-cash credit only.");
    } catch (err: any) {
      setError(err.message);
    }
  };

  if (loading) return <div className="py-12 text-center text-sm text-slate-400">Loading wallet...</div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-white sm:text-3xl">Wallet & Reward Ledger</h1>
        <p className="mt-1 text-sm text-slate-400">
          Platform-funded 30% cashback (₹29.70 on ₹99 registration) triggered once when a qualifying
          group reaches 10 unique eligible members.
        </p>
      </div>

      {/* Holographic Hero Balance + Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="nc-holo-card nc-shimmer relative overflow-hidden rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-violet-200">
            <span>Available Credit</span>
            <Sparkles className="h-4 w-4 text-emerald-300" />
          </div>
          <div className="mt-2 text-3xl font-extrabold text-emerald-300">
            <AnimatedNumber value={wallet?.available_credit_inr ?? 0} decimals={2} prefix="₹" />
          </div>
        </div>
        <SpotlightCard className="p-5">
          <div className="text-xs text-slate-400">Pending Rewards</div>
          <div className="mt-2 text-2xl font-bold text-amber-300">
            <AnimatedNumber value={wallet?.pending_rewards_inr ?? 0} decimals={2} prefix="₹" />
          </div>
        </SpotlightCard>
        <SpotlightCard className="p-5">
          <div className="text-xs text-slate-400">Earned Rewards</div>
          <div className="mt-2 text-2xl font-bold text-white">
            <AnimatedNumber value={wallet?.earned_rewards_inr ?? 0} decimals={2} prefix="₹" />
          </div>
        </SpotlightCard>
        <SpotlightCard className="p-5">
          <div className="text-xs text-slate-400">Redeemed</div>
          <div className="mt-2 text-2xl font-bold text-violet-300">
            <AnimatedNumber value={wallet?.redeemed_rewards_inr ?? 0} decimals={2} prefix="₹" />
          </div>
        </SpotlightCard>
        <SpotlightCard className="p-5">
          <div className="text-xs text-slate-400">Reversed / Expired</div>
          <div className="mt-2 text-2xl font-bold text-slate-400">
            <AnimatedNumber value={wallet?.reversed_or_expired_inr ?? 0} decimals={2} prefix="₹" />
          </div>
        </SpotlightCard>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="nc-card space-y-3 p-6 lg:col-span-2">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Info className="h-4 w-4 text-violet-400" />
            Reward Eligibility & One-Time Rules
          </div>
          <ul className="list-disc space-y-2 pl-4 text-xs text-slate-300">
            <li>
              <strong>One-time per account:</strong>{" "}
              {wallet?.has_claimed_one_time_reward
                ? `Already claimed (Group #${wallet.claimed_group_id}). Joining additional groups will never trigger duplicate registration cashback.`
                : "Not yet claimed. Your first group to reach 10 unique eligible members unlocks ₹29.70."}
            </li>
            <li>
              <strong>Eligibility requirements:</strong> Active account, paid ₹99 registration fee,
              approved KYC verification, and passed anti-fraud checks.
            </li>
            <li>
              <strong>Non-transferable credit:</strong> {wallet?.policy_note}
            </li>
          </ul>
        </div>

        <form onSubmit={handleRedeem} className="nc-card space-y-4 p-6">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Award className="h-4 w-4 text-emerald-400" />
            Redeem Promotional Credit
          </div>
          {feedback && <div className="text-xs text-emerald-300">{feedback}</div>}
          {error && <div className="text-xs text-rose-300">{error}</div>}
          <div>
            <label className="mb-1 block text-xs text-slate-400">Configured Redemption Scope</label>
            <select value={mode} onChange={(e) => setMode(e.target.value)} className="nc-input text-xs">
              {(wallet?.redemption_modes_configured || ["app_services", "partner_bills"]).map(
                (m: string) => (
                  <option key={m} value={m}>
                    {m.replace("_", " ").toUpperCase()}
                  </option>
                )
              )}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-400">Amount (INR)</label>
            <input
              type="number"
              step="0.10"
              min="1"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="nc-input text-xs"
            />
          </div>
          <button
            type="submit"
            disabled={(wallet?.available_credit_inr ?? 0) <= 0}
            className="nc-btn-primary w-full py-2.5 text-xs"
          >
            Apply Promotional Credit <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </form>
      </div>

      {/* Transaction Ledger (Mobile Cards + Desktop Table) */}
      <div className="nc-card overflow-hidden">
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-4 sm:px-6">
          <h2 className="text-base font-bold text-white">Immutable Reward Ledger</h2>
          <Badge variant="violet" icon="shield">
            Idempotent & Audited
          </Badge>
        </div>

        {/* Mobile Card View */}
        <div className="divide-y divide-white/10 md:hidden">
          {wallet?.transactions?.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-slate-500">
              No reward ledger transactions yet.
            </div>
          ) : (
            wallet?.transactions?.map((t: any) => (
              <div key={t.id} className="space-y-2 p-4 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-semibold text-violet-300">{t.ledger_uid}</span>
                  <span className="font-bold tabular-nums text-white">
                    ₹{t.amount_inr.toFixed(2)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="capitalize text-slate-300">
                    {t.transaction_type.replace("_", " ")}
                  </span>
                  <Badge
                    variant={
                      t.status === "credited" || t.status === "redeemed"
                        ? "verified"
                        : t.status === "failed"
                        ? "danger"
                        : "pending"
                    }
                  >
                    {t.status}
                  </Badge>
                </div>
                {t.group_title && (
                  <div className="text-[11px] text-slate-400">Group: {t.group_title}</div>
                )}
                <div className="flex items-center justify-between text-[10px] text-slate-500">
                  <span className="truncate font-mono">{t.idempotency_key}</span>
                  <span className="shrink-0">{new Date(t.created_at).toLocaleDateString()}</span>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Desktop Table View */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="border-b border-white/10 bg-black/30 text-slate-400">
              <tr>
                <th className="whitespace-nowrap px-4 py-3 font-semibold">Ledger ID</th>
                <th className="whitespace-nowrap px-4 py-3 font-semibold">Type</th>
                <th className="whitespace-nowrap px-4 py-3 font-semibold">Group</th>
                <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">Amount</th>
                <th className="whitespace-nowrap px-4 py-3 font-semibold">Status</th>
                <th className="whitespace-nowrap px-4 py-3 font-semibold">Idempotency Key</th>
                <th className="whitespace-nowrap px-4 py-3 font-semibold">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {wallet?.transactions?.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    No reward ledger transactions yet.
                  </td>
                </tr>
              ) : (
                wallet?.transactions?.map((t: any) => (
                  <tr key={t.id} className="hover:bg-white/[0.02]">
                    <td className="whitespace-nowrap px-4 py-3 align-middle font-mono text-violet-300">
                      {t.ledger_uid}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 align-middle capitalize">
                      {t.transaction_type.replace("_", " ")}
                    </td>
                    <td className="px-4 py-3 align-middle text-slate-300">
                      {t.group_title || "—"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right align-middle font-bold tabular-nums text-white">
                      ₹{t.amount_inr.toFixed(2)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 align-middle">
                      <Badge
                        variant={
                          t.status === "credited" || t.status === "redeemed"
                            ? "verified"
                            : t.status === "failed"
                            ? "danger"
                            : "pending"
                        }
                      >
                        {t.status}
                      </Badge>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 align-middle font-mono text-[11px] text-slate-400">
                      {t.idempotency_key}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 align-middle tabular-nums text-slate-400">
                      {new Date(t.created_at).toLocaleString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
