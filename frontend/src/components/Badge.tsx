import React from "react";
import { ShieldCheck, Clock, AlertTriangle, Sparkles, Building2 } from "lucide-react";

type Variant = "verified" | "pending" | "danger" | "violet" | "blue" | "partner" | "neutral";

const STYLES: Record<Variant, string> = {
  verified: "border-emerald-500/35 bg-emerald-500/10 text-emerald-300",
  pending: "border-amber-500/35 bg-amber-500/10 text-amber-300",
  danger: "border-rose-500/35 bg-rose-500/10 text-rose-300",
  violet: "border-violet-500/40 bg-violet-500/15 text-violet-200",
  blue: "border-blue-500/35 bg-blue-500/10 text-blue-200",
  partner: "border-cyan-400/40 bg-cyan-500/15 text-cyan-200",
  neutral: "border-slate-700 bg-slate-800/70 text-slate-300",
};

export const Badge: React.FC<{
  variant?: Variant;
  icon?: "shield" | "clock" | "alert" | "sparkles" | "partner";
  children: React.ReactNode;
  className?: string;
}> = ({ variant = "neutral", icon, children, className = "" }) => {
  const IconComp =
    icon === "shield"
      ? ShieldCheck
      : icon === "clock"
      ? Clock
      : icon === "alert"
      ? AlertTriangle
      : icon === "sparkles"
      ? Sparkles
      : icon === "partner"
      ? Building2
      : null;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${STYLES[variant]} ${className}`}
    >
      {IconComp && <IconComp className="h-3.5 w-3.5 shrink-0" />}
      {children}
    </span>
  );
};
