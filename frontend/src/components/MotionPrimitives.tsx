import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X } from "lucide-react";

/** Floating atmospheric nightlife aurora orbs */
export const AmbientBackdrop: React.FC = () => {
  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <div className="nc-grid-bg absolute inset-0 opacity-65" />
      <motion.div
        animate={{
          x: [0, 45, -30, 0],
          y: [0, -35, 24, 0],
          scale: [1, 1.1, 0.95, 1],
        }}
        transition={{ duration: 18, repeat: Infinity, ease: "easeInOut" }}
        className="absolute -left-24 -top-24 h-[480px] w-[480px] rounded-full bg-violet-600/20 blur-[135px]"
      />
      <motion.div
        animate={{
          x: [0, -45, 32, 0],
          y: [0, 38, -28, 0],
          scale: [1, 1.12, 0.94, 1],
        }}
        transition={{ duration: 22, repeat: Infinity, ease: "easeInOut" }}
        className="absolute -right-24 top-1/4 h-[440px] w-[440px] rounded-full bg-blue-600/15 blur-[135px]"
      />
      <motion.div
        animate={{
          x: [0, 32, -32, 0],
          y: [0, -24, 28, 0],
        }}
        transition={{ duration: 20, repeat: Infinity, ease: "easeInOut" }}
        className="absolute bottom-0 left-1/3 h-[360px] w-[360px] rounded-full bg-fuchsia-600/12 blur-[135px]"
      />
    </div>
  );
};

/** Interactive cursor-tracking spotlight card with spring lift & rim glow */
export const SpotlightCard: React.FC<{
  children: React.ReactNode;
  className?: string;
  glowColor?: string;
}> = ({ children, className = "", glowColor = "rgba(139, 92, 246, 0.2)" }) => {
  const [pos, setPos] = useState({ x: -300, y: -300 });
  const [hovered, setHovered] = useState(false);

  return (
    <motion.div
      whileHover={{ y: -5, scale: 1.008 }}
      whileTap={{ scale: 0.995 }}
      transition={{ type: "spring", stiffness: 340, damping: 24 }}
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
      <div
        className="pointer-events-none absolute inset-0 rounded-2xl transition-opacity duration-300"
        style={{
          opacity: hovered ? 1 : 0,
          boxShadow: "inset 0 0 0 1px rgba(167, 139, 250, 0.32)",
        }}
      />
      <div className="relative z-10 flex h-full flex-col justify-between">{children}</div>
    </motion.div>
  );
};

/** Staggered grid container & item for smooth card cascades */
export const StaggerGrid: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = "" }) => (
  <motion.div
    initial="hidden"
    animate="show"
    variants={{
      hidden: {},
      show: { transition: { staggerChildren: 0.055 } },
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
      hidden: { opacity: 0, y: 16, scale: 0.98 },
      show: {
        opacity: 1,
        y: 0,
        scale: 1,
        transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] },
      },
    }}
    className={`h-full ${className}`}
  >
    {children}
  </motion.div>
);

/** Animated Page entrance */
export const PageFade: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className = "",
}) => (
  <motion.div
    initial={{ opacity: 0, y: 14 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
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
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    let frame = 0;
    const totalFrames = 26;
    const start = 0;
    const timer = setInterval(() => {
      frame++;
      const progress = 1 - Math.pow(1 - frame / totalFrames, 3);
      setDisplay(start + (value - start) * progress);
      if (frame >= totalFrames) {
        setDisplay(value);
        clearInterval(timer);
      }
    }, 18);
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
          stroke="rgba(148,163,184,0.16)"
          strokeWidth="6"
          fill="transparent"
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="url(#ncRingGrad)"
          strokeWidth="6"
          strokeLinecap="round"
          fill="transparent"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 0.9, ease: "easeOut" }}
        />
        <defs>
          <linearGradient id="ncRingGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#A855F7" />
            <stop offset="100%" stopColor="#06B6D4" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute text-center">
        <div className="text-sm font-extrabold tabular-nums text-white">
          {current}/{target}
        </div>
      </div>
    </div>
  );
};

/** Pulsing live status indicator */
export const LivePulse: React.FC<{ label?: string; color?: "emerald" | "violet" | "cyan" }> = ({
  label,
  color = "emerald",
}) => {
  const dot =
    color === "violet" ? "bg-violet-400" : color === "cyan" ? "bg-cyan-400" : "bg-emerald-400";
  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-300">
      <span className="relative flex h-2 w-2">
        <span className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${dot}`} />
        <span className={`relative inline-flex h-2 w-2 rounded-full ${dot}`} />
      </span>
      {label}
    </span>
  );
};

/** Sleek Animated Input/Confirm Modal (replaces browser prompt/confirm) */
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
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 8 }}
            transition={{ type: "spring", stiffness: 380, damping: 28 }}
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
                  danger ? "!from-rose-600 !via-rose-600 !to-red-600" : ""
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
