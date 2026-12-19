import React from "react";

/** Official NIGHT GO Wordmark with tapered violet eclipse arcs */
export const NightGoWordmark: React.FC<{ height?: number; className?: string }> = ({
  height = 36,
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
      <path d="M 65 25 A 40 40 0 0 1 145 25 A 44 36 0 0 0 65 25 Z" fill={`url(#${uid}-wm)`} />
      <path d="M 145 51 A 40 40 0 0 1 65 51 A 44 36 0 0 0 145 51 Z" fill={`url(#${uid}-wm)`} />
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
