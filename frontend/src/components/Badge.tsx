import React from "react";
import { ShieldCheck, Clock, AlertTriangle, Sparkles, Building2 } from "lucide-react";

type Variant = "verified" | "pending" | "danger" | "violet" | "blue" | "partner" | "neutral";

const STYLES: Record<Variant, string> = {
  verified: "border-emerald-500/25 bg-emerald-500/[0.08] text-emerald-300",
  pending: "border-amber-500/25 bg-amber-500/[0.08] text-amber-200",
  danger: "border-rose-500/25 bg-rose-500/[0.08] text-rose-300",
  violet: "border-violet-400/25 bg-violet-500/[0.09] text-violet-200",
  blue: "border-blue-400/25 bg-blue-500/[0.08] text-blue-200",
  partner: "border-sky-400/25 bg-sky-500/[0.08] text-sky-200",
  neutral: "border-white/10 bg-white/[0.04] text-slate-300",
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
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-tight ${STYLES[variant]} ${className}`}
    >
      {IconComp && <IconComp className="h-3 w-3 shrink-0 opacity-85" />}
      {children}
    </span>
  );
};
