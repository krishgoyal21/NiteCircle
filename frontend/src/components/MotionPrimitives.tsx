import React, { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { X } from "lucide-react";

/** Zero-lag CSS gradient architectural backdrop */
export const AmbientBackdrop: React.FC = () => {
  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <div className="nc-grid-bg absolute inset-0 opacity-45" />
      <div
        className="absolute inset-x-0 top-0 h-[520px]"
        style={{
          background:
            "radial-gradient(ellipse 70% 55% at 50% 0%, rgba(139, 92, 246, 0.14) 0%, rgba(109, 40, 217, 0.04) 55%, transparent 100%)",
        }}
      />
    </div>
  );
};

/** Bespoke sculpted NIGHT GO Eclipse-Orbit & Polaris Star crest */
export const BrandCrest: React.FC<{ size?: number; animated?: boolean }> = ({
  size = 44,
  animated = false,
}) => {
  const uid = React.useId().replace(/:/g, "");
  return (
    <motion.svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0 drop-shadow-[0_4px_14px_rgba(168,85,247,0.35)]"
      whileHover={{ scale: 1.06, rotate: 3 }}
      transition={{ type: "spring", stiffness: 360, damping: 22 }}
    >
      <defs>
        <linearGradient id={`${uid}-bg`} x1="2" y1="2" x2="62" y2="62" gradientUnits="userSpaceOnUse">
          <stop stopColor="#191620" />
          <stop offset="1" stopColor="#09090D" />
        </linearGradient>
        <linearGradient id={`${uid}-rim`} x1="4" y1="4" x2="60" y2="60" gradientUnits="userSpaceOnUse">
          <stop stopColor="#C084FC" stopOpacity="0.7" />
          <stop offset="0.5" stopColor="#EC4899" stopOpacity="0.4" />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity="0.12" />
        </linearGradient>
        <linearGradient id={`${uid}-moon`} x1="14" y1="13" x2="46" y2="49" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFFFFF" />
          <stop offset="0.48" stopColor="#A855F7" />
          <stop offset="1" stopColor="#EC4899" />
        </linearGradient>
        <linearGradient id={`${uid}-orbit`} x1="10" y1="12" x2="54" y2="52" gradientUnits="userSpaceOnUse">
          <stop stopColor="#C084FC" />
          <stop offset="0.5" stopColor="#A855F7" />
          <stop offset="1" stopColor="#EC4899" />
        </linearGradient>
      </defs>

      {/* Architectural obsidian squircle badge */}
      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="16"
        fill={`url(#${uid}-bg)`}
        stroke={`url(#${uid}-rim)`}
        strokeWidth="1.6"
      />

      {/* Subtle inner nocturnal halo */}
      <circle cx="32" cy="32" r="22" fill="rgba(139,92,246,0.06)" />

      {/* Broken orbital social circle (rotates subtly when animated) */}
      <motion.g
        style={{ transformOrigin: "32px 32px" }}
        animate={animated ? { rotate: 360 } : undefined}
        transition={animated ? { duration: 14, repeat: Infinity, ease: "linear" } : undefined}
      >
        <circle
          cx="32"
          cy="32"
          r="20.5"
          stroke={`url(#${uid}-orbit)`}
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeDasharray="46 14 14 14"
          opacity="0.85"
        />
      </motion.g>

      {/* Sculpted crescent night eclipse */}
      <motion.path
        d="M43.5 17.5A17.2 17.2 0 1 0 45 45.2A13.6 13.6 0 1 1 43.5 17.5Z"
        fill={`url(#${uid}-moon)`}
        initial={animated ? { scale: 0.75, opacity: 0 } : undefined}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        style={{ transformOrigin: "30px 32px" }}
      />

      {/* 4-point Polaris nightlife spark */}
      <motion.path
        d="M41.5 18.5L43.2 24.3L49 26L43.2 27.7L41.5 33.5L39.8 27.7L34 26L39.8 24.3L41.5 18.5Z"
        fill="#FFFFFF"
        initial={animated ? { scale: 0, rotate: -45, opacity: 0 } : undefined}
        animate={{ scale: 1, rotate: 0, opacity: 1 }}
        transition={{ duration: 0.5, delay: 0.18, type: "spring", stiffness: 260, damping: 18 }}
        style={{ transformOrigin: "41.5px 26px" }}
      />

      {/* Micro companion star */}
      <motion.circle
        cx="49"
        cy="16.5"
        r="1.7"
        fill="#BAE6FD"
        animate={animated ? { opacity: [0.4, 1, 0.4], scale: [0.9, 1.25, 0.9] } : undefined}
        transition={animated ? { duration: 2, repeat: Infinity, ease: "easeInOut" } : undefined}
      />
    </motion.svg>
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

/** Lag-free studio card with pure CSS hover lift (zero mousemove React re-renders) */
export const SpotlightCard: React.FC<{
  children: React.ReactNode;
  className?: string;
  glowColor?: string;
}> = ({ children, className = "" }) => (
  <div
    className={`nc-card group relative flex flex-col justify-between transition-transform duration-150 will-change-transform hover:-translate-y-0.5 ${className}`}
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
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="nc-card-elevated w-full max-w-md p-6"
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
