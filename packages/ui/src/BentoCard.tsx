import * as React from "react";
import { cn } from "./utils";

export interface BentoCardProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Outer surface framing style: luminous gradient frame, solid hero gradient, or frosted glass */
  tone?: "frame" | "hero" | "glass";
  /** Optional CSS view-transition-name for shared-element card expansion */
  viewTransitionName?: string;
  /** Disable subtle 3D tilt (still keeps mouse spotlight border) */
  disableTilt?: boolean;
  /** Interactive keyboard activation handler */
  onActivate?: () => void;
  /** Accessible label when interactive */
  ariaLabel?: string;
}

/**
 * Modular Bento tile with frosted-glass layering, subtle pointer-tracking 3D tilt,
 * mouse-illuminated border sheen, and optional View Transitions identity.
 * Automatically degrades cleanly when `prefers-reduced-motion: reduce` is enabled.
 */
export const BentoCard = React.forwardRef<HTMLDivElement, BentoCardProps>(
  (
    {
      className,
      tone = "frame",
      viewTransitionName,
      disableTilt = false,
      onActivate,
      ariaLabel,
      style,
      onPointerMove,
      onPointerLeave,
      onClick,
      onKeyDown,
      children,
      ...props
    },
    ref
  ) => {
    const localRef = React.useRef<HTMLDivElement | null>(null);

    const setRef = React.useCallback(
      (node: HTMLDivElement | null) => {
        localRef.current = node;
        if (typeof ref === "function") ref(node);
        else if (ref) ref.current = node;
      },
      [ref]
    );

    const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
      const node = localRef.current;
      if (node && e.pointerType !== "touch") {
        const reduced =
          typeof window !== "undefined" &&
          window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
        const rect = node.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        node.style.setProperty("--mx", `${x.toFixed(1)}px`);
        node.style.setProperty("--my", `${y.toFixed(1)}px`);

        if (!reduced && !disableTilt && rect.width > 0 && rect.height > 0) {
          const px = x / rect.width - 0.5;
          const py = y / rect.height - 0.5;
          const maxTilt = 3.2;
          node.style.setProperty("--rx", `${(-py * maxTilt * 2).toFixed(2)}deg`);
          node.style.setProperty("--ry", `${(px * maxTilt * 2).toFixed(2)}deg`);
        }
      }
      onPointerMove?.(e);
    };

    const handlePointerLeave = (e: React.PointerEvent<HTMLDivElement>) => {
      const node = localRef.current;
      if (node) {
        node.style.setProperty("--rx", "0deg");
        node.style.setProperty("--ry", "0deg");
        node.style.setProperty("--glow-opacity", "0");
      }
      onPointerLeave?.(e);
    };

    const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
      onClick?.(e);
      if (onActivate) {
        const target = e.target as HTMLElement | null;
        const innerBtn = target?.closest("button");
        if (!innerBtn || !e.currentTarget.contains(innerBtn)) {
          onActivate();
        }
      }
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
      onKeyDown?.(e);
      if (
        onActivate &&
        e.target === e.currentTarget &&
        (e.key === "Enter" || e.key === " ")
      ) {
        e.preventDefault();
        onActivate();
      }
    };

    const toneClass =
      tone === "hero"
        ? "pf-bento-hero text-white"
        : tone === "glass"
          ? "pf-glass-card text-ink"
          : "pf-bento-frame text-ink";

    const isInteractive = Boolean(onActivate || onClick);

    const mergedStyle: React.CSSProperties = {
      ...(viewTransitionName
        ? ({ viewTransitionName } as React.CSSProperties)
        : undefined),
      ...style,
    };

    return (
      <div
        ref={setRef}
        role={isInteractive ? "button" : undefined}
        tabIndex={isInteractive ? 0 : undefined}
        aria-label={ariaLabel}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
        style={mergedStyle}
        className={cn(
          "pf-bento-card p-3 sm:p-3.5 min-w-0 overflow-hidden",
          toneClass,
          isInteractive &&
            "cursor-pointer text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action",
          className
        )}
        {...props}
      >
        {children}
      </div>
    );
  }
);

BentoCard.displayName = "BentoCard";
