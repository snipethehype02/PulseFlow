export interface PulseFlowMarkProps {
  size?: number;
  className?: string;
}

/**
 * Geometric PulseFlow logo mark — pulse waveform integrated into a rounded square.
 * Inline SVG only: no external image assets.
 */
export function PulseFlowMark({ size = 32, className }: PulseFlowMarkProps) {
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
      <rect width="36" height="36" rx="9" fill="var(--pf-action)" />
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
