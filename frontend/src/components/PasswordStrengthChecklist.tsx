import React from "react";
import { CheckCircle2, Circle } from "lucide-react";

export interface PasswordRule {
  id: string;
  label: string;
  test: (pwd: string) => boolean;
}

export const PASSWORD_RULES: PasswordRule[] = [
  { id: "len", label: "At least 8 characters", test: (p) => p.length >= 8 },
  { id: "upper", label: "One uppercase letter (A–Z)", test: (p) => /[A-Z]/.test(p) },
  { id: "lower", label: "One lowercase letter (a–z)", test: (p) => /[a-z]/.test(p) },
  { id: "num", label: "One number (0–9)", test: (p) => /\d/.test(p) },
  {
    id: "special",
    label: "One special character (!@#$...)",
    test: (p) => /[^A-Za-z0-9\s]/.test(p),
  },
  { id: "nospace", label: "No spaces", test: (p) => p.length > 0 && !/\s/.test(p) },
];

export function validatePasswordStrength(password: string): string | null {
  if (!password || password.length < 8) {
    return "Password must be at least 8 characters long.";
  }
  if (/\s/.test(password)) {
    return "Password cannot contain spaces.";
  }
  if (!/[A-Z]/.test(password)) {
    return "Password must include at least one uppercase letter (A–Z).";
  }
  if (!/[a-z]/.test(password)) {
    return "Password must include at least one lowercase letter (a–z).";
  }
  if (!/\d/.test(password)) {
    return "Password must include at least one number (0–9).";
  }
  if (!/[^A-Za-z0-9\s]/.test(password)) {
    return "Password must include at least one special character (e.g. ! @ # $ % & *).";
  }
  return null;
}

export const PasswordStrengthChecklist: React.FC<{ password: string }> = ({ password }) => {
  const passedCount = PASSWORD_RULES.filter((r) => r.test(password)).length;
  const score = password ? passedCount : 0;

  const strengthLabel =
    score === 0
      ? "Enter a password"
      : score <= 2
      ? "Weak"
      : score <= 4
      ? "Fair"
      : score === 5
      ? "Good"
      : "Strong";

  const barColor =
    score <= 2
      ? "bg-rose-500"
      : score <= 4
      ? "bg-amber-400"
      : score === 5
      ? "bg-[#8B5CF6]"
      : "bg-emerald-400";

  return (
    <div className="rounded-xl border border-white/[0.08] bg-[#0b0a10] p-3.5 text-xs">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Password Requirements
        </span>
        <span
          className={`text-[11px] font-semibold ${
            score === 6
              ? "text-emerald-300"
              : score >= 4
              ? "text-[#C084FC]"
              : score > 0
              ? "text-amber-300"
              : "text-slate-500"
          }`}
        >
          {strengthLabel}
        </span>
      </div>

      <div className="mb-3 grid grid-cols-6 gap-1">
        {PASSWORD_RULES.map((_, idx) => (
          <div
            key={idx}
            className={`h-1 rounded-full transition-colors ${
              idx < score ? barColor : "bg-white/[0.08]"
            }`}
          />
        ))}
      </div>

      <div className="grid gap-1.5 sm:grid-cols-2">
        {PASSWORD_RULES.map((rule) => {
          const ok = rule.test(password);
          return (
            <div
              key={rule.id}
              className={`flex items-center gap-2 text-[11px] transition-colors ${
                ok ? "text-emerald-300" : "text-slate-400"
              }`}
            >
              {ok ? (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
              ) : (
                <Circle className="h-3.5 w-3.5 shrink-0 text-slate-600" />
              )}
              <span>{rule.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
