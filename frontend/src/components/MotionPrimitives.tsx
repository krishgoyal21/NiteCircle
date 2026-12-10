import React, { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { X } from "lucide-react";

/** Subtle understated ambient depth */
export const AmbientBackdrop: React.FC = () => {
  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <div className="nc-grid-bg absolute inset-0 opacity-70" />
      <div className="absolute -left-32 -top-32 h-[540px] w-[540px] rounded-full bg-indigo-900/20 blur-[150px]" />
      <div className="absolute -right-32 top-1/3 h-[480px] w-[480px] rounded-full bg-violet-900/15 blur-[150px]" />
    </div>
  );
};

/** Bespoke geometric SVG brand mark (no generic icon badges) */
export const BrandCrest: React.FC<{ size?: number; animated?: boolean }> = ({
  size = 44,
  animated = false,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 48 48"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className="shrink-0"
  >
    <rect
      x="1.5"
      y="1.5"
      width="45"
      height="45"
      rx="12"
      fill="url(#ncCrestBg)"
      stroke="rgba(255,255,255,0.14)"
      strokeWidth="1.2"
    />
    <motion.circle
      cx="24"
      cy="24"
      r="12"
      stroke="url(#ncCrestRing)"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeDasharray="76"
      initial={animated ? { strokeDashoffset: 76, opacity: 0 } : undefined}
      animate={{ strokeDashoffset: 0, opacity: 1 }}
      transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
    />
    <motion.path
      d="M19 29V19L29 29V19"
      stroke="#FFFFFF"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeDasharray="40"
      initial={animated ? { strokeDashoffset: 40, opacity: 0 } : undefined}
      animate={{ strokeDashoffset: 0, opacity: 1 }}
      transition={{ duration: 0.85, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
    />
    <defs>
      <linearGradient id="ncCrestBg" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
        <stop stopColor="#161C33" />
        <stop offset="1" stopColor="#090D1A" />
      </linearGradient>
      <linearGradient id="ncCrestRing" x1="12" y1="12" x2="36" y2="36" gradientUnits="userSpaceOnUse">
        <stop stopColor="#A78BFA" />
        <stop offset="1" stopColor="#60A5FA" />
      </linearGradient>
    </defs>
  </svg>
);

/** Architectural launch screen on initial page load / refresh */
export const LaunchSplash: React.FC = () => {
  const [visible, setVisible] = useState(true);
  const [pct, setPct] = useState(0);

  useEffect(() => {
    const start = performance.now();
    const duration = 1750;
    const timer = setInterval(() => {
      const elapsed = performance.now() - start;
      const eased = Math.min(1, elapsed / duration);
      setPct(Math.round((1 - Math.pow(1 - eased, 2.2)) * 100));
      if (elapsed >= duration) {
        clearInterval(timer);
        setVisible(false);
      }
    }, 24);
    return () => clearInterval(timer);
  }, []);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, y: -18 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          onClick={() => setVisible(false)}
          className="fixed inset-0 z-[100] flex cursor-pointer flex-col items-center justify-center bg-[#060811]"
        >
          <div className="flex flex-col items-center px-6 text-center">
            <BrandCrest size={56} animated />

            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.25 }}
              className="mt-5"
            >
              <div className="text-2xl font-bold tracking-[-0.03em] text-white sm:text-3xl">
                NiteCircle
              </div>
              <div className="mt-1 text-[11px] font-medium uppercase tracking-[0.26em] text-slate-400">
                Delhi NCR
              </div>
            </motion.div>

            <div className="mt-8 w-52">
              <div className="h-[2px] w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full bg-gradient-to-r from-violet-500 to-indigo-400 transition-all duration-75"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <div className="mt-2.5 flex justify-between text-[10px] font-medium tracking-wider text-slate-500">
                <span>NITECIRCLE</span>
                <span className="tabular-nums">{pct}%</span>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

/** Composed 1.1s smooth transition curtain & top hairline progress on route navigation */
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
    const t = setTimeout(() => setTransitioning(false), 1050);
    return () => clearTimeout(t);
  }, [location.pathname]);

  return (
    <AnimatePresence>
      {transitioning && (
        <>
          {/* Top hairline loader */}
          <motion.div
            initial={{ scaleX: 0, opacity: 1 }}
            animate={{ scaleX: 1, opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.95, ease: [0.22, 1, 0.36, 1] }}
            style={{ transformOrigin: "left" }}
            className="fixed inset-x-0 top-0 z-[95] h-[2px] bg-gradient-to-r from-violet-500 via-indigo-400 to-blue-400"
          />
          {/* Smooth dark architectural veil (1.05s intentional pace) */}
          <motion.div
            initial={{ opacity: 0.85 }}
            animate={{ opacity: 0.85 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.32, ease: "easeOut" }}
            className="fixed inset-0 z-[90] flex flex-col items-center justify-center bg-[#060811]/92 backdrop-blur-md"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="flex flex-col items-center gap-3"
            >
              <BrandCrest size={42} animated />
              <div className="h-[2px] w-28 overflow-hidden rounded-full bg-white/10">
                <motion.div
                  initial={{ x: "-100%" }}
                  animate={{ x: "0%" }}
                  transition={{ duration: 0.95, ease: [0.22, 1, 0.36, 1] }}
                  className="h-full w-full bg-gradient-to-r from-violet-500 to-indigo-400"
                />
              </div>
            </motion.div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

/** Sleek shimmer skeleton cards while first-ever network request loads */
export const CardSkeletonGrid: React.FC<{ count?: number }> = ({ count = 3 }) => (
  <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
    {Array.from({ length: count }).map((_, i) => (
      <div
        key={i}
        className="nc-card nc-shimmer relative h-80 overflow-hidden p-5 space-y-4"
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

/** Understated studio cursor-tracking card */
export const SpotlightCard: React.FC<{
  children: React.ReactNode;
  className?: string;
  glowColor?: string;
}> = ({ children, className = "", glowColor = "rgba(139, 92, 246, 0.1)" }) => {
  const [pos, setPos] = useState({ x: -300, y: -300 });
  const [hovered, setHovered] = useState(false);

  return (
    <motion.div
      whileHover={{ y: -3 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        setPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className={`nc-card group relative overflow-hidden ${className}`}
    >
      <div
        className="pointer-events-none absolute -inset-px transition-opacity duration-300"
        style={{
          opacity: hovered ? 1 : 0,
          background: `radial-gradient(460px circle at ${pos.x}px ${pos.y}px, ${glowColor}, transparent 60%)`,
        }}
      />
      <div className="relative z-10 flex h-full flex-col justify-between">{children}</div>
    </motion.div>
  );
};

/** Staggered grid container & item */
export const StaggerGrid: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = "" }) => (
  <motion.div
    initial="hidden"
    animate="show"
    variants={{
      hidden: {},
      show: { transition: { staggerChildren: 0.05 } },
    }}
    className={className}
  >
    {children}
  </motion.div>
);

export const StaggerItem: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = "" }) => (
  <motion.div
    variants={{
      hidden: { opacity: 0, y: 12 },
      show: {
        opacity: 1,
        y: 0,
        transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] },
      },
    }}
    className={`h-full ${className}`}
  >
    {children}
  </motion.div>
);

/** Smooth page reveal */
export const PageFade: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className = "",
}) => (
  <motion.div
    initial={{ opacity: 0, y: 8 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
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
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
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
                  danger ? "!from-rose-600 !to-red-700" : ""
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
