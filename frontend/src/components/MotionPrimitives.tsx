import React, { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { X } from "lucide-react";

/** Zero-lag CSS gradient architectural backdrop (avoids fixed scroll repaints on mobile) */
export const AmbientBackdrop: React.FC = () => {
  return (
    <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
      <div className="nc-grid-bg absolute inset-0 hidden opacity-40 md:block" />
      <div
        className="absolute inset-x-0 top-0 h-[440px]"
        style={{
          background:
            "radial-gradient(ellipse 75% 55% at 50% 0%, rgba(139, 92, 246, 0.14) 0%, rgba(109, 40, 217, 0.04) 55%, transparent 100%)",
        }}
      />
    </div>
  );
};

/** Official NIGHT GO Eclipse-Crescent compact badge */
export const BrandCrest: React.FC<{ size?: number; animated?: boolean }> = ({
  size = 38,
}) => {
  const uid = React.useId().replace(/:/g, "");
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0 transition-transform duration-150 hover:scale-105"
    >
      <defs>
        <linearGradient id={`${uid}-arc`} x1="12" y1="8" x2="52" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#A855F7" />
          <stop offset="55%" stopColor="#8B5CF6" />
          <stop offset="100%" stopColor="#6D28D9" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="#07070B" />
      <rect x="1.2" y="1.2" width="61.6" height="61.6" rx="14.8" stroke="rgba(255,255,255,0.12)" strokeWidth="1.2" />
      <path d="M 12 24 A 21 21 0 0 1 52 24 A 24 19 0 0 0 12 24 Z" fill={`url(#${uid}-arc)`} />
      <path d="M 52 40 A 21 21 0 0 1 12 40 A 24 19 0 0 0 52 40 Z" fill={`url(#${uid}-arc)`} />
      <text
        x="32"
        y="33"
        textAnchor="middle"
        dominantBaseline="central"
        fontFamily="Plus Jakarta Sans, Inter, system-ui, sans-serif"
        fontSize="14"
        fontWeight="800"
        letterSpacing="1.2"
      >
        <tspan fill="#FFFFFF">N</tspan>
        <tspan fill="#8B5CF6">G</tspan>
      </text>
    </svg>
  );
};

/** Official NIGHT GO Wordmark with tapered violet eclipse arcs */
export const BrandWordmark: React.FC<{ height?: number; className?: string }> = ({
  height = 38,
  className = "",
}) => {
  const uid = React.useId().replace(/:/g, "");
  return (
    <svg
      height={height}
      viewBox="0 0 210 76"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${className}`}
      aria-label="NIGHT GO"
    >
      <defs>
        <linearGradient id={`${uid}-wm`} x1="60" y1="6" x2="152" y2="70" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#A855F7" />
          <stop offset="50%" stopColor="#8B5CF6" />
          <stop offset="100%" stopColor="#7C3AED" />
        </linearGradient>
      </defs>
      {/* Top tapered eclipse arc */}
      <path d="M 65 25 A 40 40 0 0 1 145 25 A 44 36 0 0 0 65 25 Z" fill={`url(#${uid}-wm)`} />
      {/* Bottom tapered eclipse arc */}
      <path d="M 145 51 A 40 40 0 0 1 65 51 A 44 36 0 0 0 145 51 Z" fill={`url(#${uid}-wm)`} />
      {/* NIGHT (white) + GO (electric violet) */}
      <text
        x="105"
        y="39"
        textAnchor="middle"
        dominantBaseline="central"
        fontFamily="Plus Jakarta Sans, Inter, system-ui, sans-serif"
        fontSize="24"
        fontWeight="700"
        letterSpacing="2.4"
      >
        <tspan fill="#FFFFFF">NIGHT </tspan>
        <tspan fill={`url(#${uid}-wm)`}>GO</tspan>
      </text>
    </svg>
  );
};

/** Instant launch — no blocking splash screen or timer lag */
export const LaunchSplash: React.FC = () => null;

/** Sleek non-blocking hairline progress bar on route navigation */
export const RouteTransitionLayer: React.FC = () => {
  const location = useLocation();
  const firstRender = useRef(true);
  const [transitioning, setTransitioning] = useState(false);

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    setTransitioning(true);
    const t = setTimeout(() => setTransitioning(false), 260);
    return () => clearTimeout(t);
  }, [location.pathname]);

  return (
    <AnimatePresence>
      {transitioning && (
        <motion.div
          initial={{ scaleX: 0, opacity: 1 }}
          animate={{ scaleX: 1, opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          style={{ transformOrigin: "left" }}
          className="fixed inset-x-0 top-0 z-[95] h-[2px] bg-[#8B5CF6]"
        />
      )}
    </AnimatePresence>
  );
};

/** Sleek static skeleton cards while first-ever network request loads */
export const CardSkeletonGrid: React.FC<{ count?: number }> = ({ count = 3 }) => (
  <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
    {Array.from({ length: count }).map((_, i) => (
      <div
        key={i}
        className="nc-card relative h-80 overflow-hidden p-6 space-y-4 animate-pulse"
      >
        <div className="flex justify-between">
          <div className="h-5 w-24 rounded-full bg-white/[0.07]" />
          <div className="h-5 w-20 rounded-full bg-white/[0.07]" />
        </div>
        <div className="h-6 w-3/4 rounded-lg bg-white/[0.07]" />
        <div className="h-10 w-full rounded-lg bg-white/[0.05]" />
        <div className="h-12 w-full rounded-xl bg-white/[0.05]" />
        <div className="mt-auto flex gap-2 pt-4">
          <div className="h-9 flex-1 rounded-xl bg-white/[0.07]" />
          <div className="h-9 flex-1 rounded-xl bg-violet-500/15" />
        </div>
      </div>
    ))}
  </div>
);

/** Lag-free studio card with pure CSS hover lift on desktop & crisp tap press on touch */
export const SpotlightCard: React.FC<{
  children: React.ReactNode;
  className?: string;
  glowColor?: string;
}> = ({ children, className = "" }) => (
  <div
    className={`nc-card group relative flex flex-col justify-between transition-transform duration-150 md:hover:-translate-y-0.5 active:scale-[0.99] md:active:scale-100 ${className}`}
  >
    {children}
  </div>
);

/** Instant lightweight grid container & item (no blocking stagger delay) */
export const StaggerGrid: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = "" }) => <div className={className}>{children}</div>;

export const StaggerItem: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = "" }) => <div className={`h-full ${className}`}>{children}</div>;

/** Snappy GPU-only opacity page reveal */
export const PageFade: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className = "",
}) => (
  <motion.div
    initial={{ opacity: 0 }}
    animate={{ opacity: 1 }}
    transition={{ duration: 0.14, ease: "easeOut" }}
    className={className}
  >
    {children}
  </motion.div>
);

/** Smooth numeric count-up */
export const AnimatedNumber: React.FC<{
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
}> = ({ value, decimals = 0, prefix = "", suffix = "" }) => {
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    let frame = 0;
    const totalFrames = 20;
    const start = 0;
    const timer = setInterval(() => {
      frame++;
      const progress = 1 - Math.pow(1 - frame / totalFrames, 3);
      setDisplay(start + (value - start) * progress);
      if (frame >= totalFrames) {
        setDisplay(value);
        clearInterval(timer);
      }
    }, 16);
    return () => clearInterval(timer);
  }, [value]);

  return (
    <span>
      {prefix}
      {display.toLocaleString(undefined, {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })}
      {suffix}
    </span>
  );
};

/** Circular animated progress ring for 10-member milestone */
export const MilestoneRing: React.FC<{ current: number; target?: number; size?: number }> = ({
  current,
  target = 10,
  size = 76,
}) => {
  const radius = (size - 10) / 2;
  const circumference = 2 * Math.PI * radius;
  const pct = Math.min(1, current / target);
  const offset = circumference * (1 - pct);

  return (
    <div
      className="relative inline-flex items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="rgba(148,163,184,0.14)"
          strokeWidth="5"
          fill="transparent"
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="url(#ncRingGrad)"
          strokeWidth="5"
          strokeLinecap="round"
          fill="transparent"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 0.85, ease: "easeOut" }}
        />
        <defs>
          <linearGradient id="ncRingGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#8B5CF6" />
            <stop offset="100%" stopColor="#60A5FA" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute text-center">
        <div className="text-sm font-bold tabular-nums text-white">
          {current}/{target}
        </div>
      </div>
    </div>
  );
};

/** Restrained live status indicator */
export const LivePulse: React.FC<{ label?: string; color?: "emerald" | "violet" | "cyan" }> = ({
  label,
  color = "emerald",
}) => {
  const dot =
    color === "violet" ? "bg-violet-400" : color === "cyan" ? "bg-sky-400" : "bg-emerald-400";
  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
      <span className={`inline-flex h-1.5 w-1.5 rounded-full ${dot}`} />
      {label}
    </span>
  );
};

/** Sleek Animated Input/Confirm Modal */
export const ActionModal: React.FC<{
  open: boolean;
  title: string;
  description?: string;
  placeholder?: string;
  confirmLabel?: string;
  danger?: boolean;
  withInput?: boolean;
  onClose: () => void;
  onConfirm: (inputValue: string) => void;
}> = ({
  open,
  title,
  description,
  placeholder = "Enter details...",
  confirmLabel = "Confirm",
  danger = false,
  withInput = true,
  onClose,
  onConfirm,
}) => {
  const [val, setVal] = useState("");

  useEffect(() => {
    if (open) setVal("");
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[80] flex items-center justify-center overflow-y-auto bg-black/80 p-3 sm:p-5"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ duration: 0.16, ease: "easeOut" }}
            onClick={(e) => e.stopPropagation()}
            className="nc-card-elevated my-auto max-h-[90dvh] w-full max-w-md overflow-y-auto p-5 sm:p-6"
          >
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-lg font-bold text-white">{title}</h3>
              <button
                onClick={onClose}
                className="rounded-lg p-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {description && <p className="mt-1.5 text-xs text-slate-300">{description}</p>}
            {withInput && (
              <textarea
                rows={3}
                autoFocus
                value={val}
                onChange={(e) => setVal(e.target.value)}
                placeholder={placeholder}
                className="nc-input mt-4"
              />
            )}
            <div className="mt-5 flex justify-end gap-2.5">
              <button type="button" onClick={onClose} className="nc-btn-secondary py-2 text-xs">
                Cancel
              </button>
              <button
                type="button"
                disabled={withInput && !val.trim()}
                onClick={() => {
                  onConfirm(val.trim());
                  onClose();
                }}
                className={`nc-btn-primary py-2 text-xs ${
                  danger ? "!bg-none !bg-rose-600 hover:!bg-rose-500" : ""
                }`}
              >
                {confirmLabel}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
