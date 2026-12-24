import { useId } from "react";

export interface PulseFlowMarkProps {
  size?: number;
  className?: string;
}

/**
 * Geometric PulseFlow logo mark with a dynamic theme-reactive gradient.
 * Inline SVG only: no external image assets.
 */
export function PulseFlowMark({ size = 32, className }: PulseFlowMarkProps) {
  const gradId = useId();
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" style={{ stopColor: "var(--pf-action)" }} />
          <stop offset="100%" style={{ stopColor: "var(--pf-accent, var(--pf-action))" }} />
        </linearGradient>
      </defs>
      <rect width="36" height="36" rx="10" fill={`url(#${gradId})`} />
      <path
        d="M5 19H11L14.2 10.5L18.5 25L22.2 15.5L24.8 19H31"
        stroke="var(--pf-action-fg)"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="31" cy="19" r="2" fill="var(--pf-action-fg)" />
    </svg>
  );
}
