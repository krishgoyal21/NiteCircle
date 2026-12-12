import React from "react";
import { ShieldCheck, Clock, AlertTriangle, Sparkles, Building2 } from "lucide-react";

type Variant =
  | "verified"
  | "pending"
  | "danger"
  | "violet"
  | "blue"
  | "partner"
  | "neutral"
  | "pink"
  | "success"
  | "warning";

const STYLES: Record<Variant, string> = {
  verified: "border-[#22C55E]/30 bg-[#22C55E]/[0.1] text-[#22C55E]",
  success: "border-[#22C55E]/30 bg-[#22C55E]/[0.1] text-[#22C55E]",
  pending: "border-[#F59E0B]/30 bg-[#F59E0B]/[0.1] text-[#F59E0B]",
  warning: "border-[#F59E0B]/30 bg-[#F59E0B]/[0.1] text-[#F59E0B]",
  danger: "border-rose-500/30 bg-rose-500/[0.1] text-rose-300",
  violet: "border-[#A855F7]/30 bg-[#A855F7]/[0.12] text-[#C084FC]",
  pink: "border-[#EC4899]/30 bg-[#EC4899]/[0.12] text-[#EC4899]",
  blue: "border-blue-400/25 bg-blue-500/[0.08] text-blue-200",
  partner: "border-sky-400/25 bg-sky-500/[0.08] text-sky-200",
  neutral: "border-white/10 bg-white/[0.04] text-[#A6A3AF]",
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
