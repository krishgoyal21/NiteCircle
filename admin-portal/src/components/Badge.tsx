import React from "react";

type Variant = "verified" | "pending" | "danger" | "violet" | "partner" | "neutral" | "success" | "warning";

const STYLES: Record<Variant, string> = {
  verified: "border-emerald-500/40 bg-emerald-500/15 text-emerald-300",
  success: "border-emerald-500/40 bg-emerald-500/15 text-emerald-300",
  pending: "border-amber-500/40 bg-amber-500/15 text-amber-300",
  warning: "border-amber-500/40 bg-amber-500/15 text-amber-300",
  danger: "border-rose-500/40 bg-rose-500/15 text-rose-300",
  violet: "border-violet-500/40 bg-violet-500/15 text-violet-300",
  partner: "border-cyan-500/40 bg-cyan-500/15 text-cyan-300",
  neutral: "border-white/15 bg-white/5 text-slate-300",
};

export const Badge: React.FC<{ variant?: Variant; children: React.ReactNode }> = ({
  variant = "neutral",
  children,
}) => (
  <span
    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${STYLES[variant]}`}
  >
    {children}
  </span>
);
