import * as React from "react";
import { Loader2 } from "lucide-react";
import { cn } from "./utils";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "outline"
  | "ghost"
  | "danger"
  | "urgent";

export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "bg-action text-action-fg border border-transparent hover:brightness-95 active:brightness-90",
  secondary:
    "bg-action-soft text-action border border-transparent hover:border-action",
  outline:
    "bg-surface text-ink border border-line hover:bg-canvas hover:border-action",
  ghost:
    "bg-transparent text-ink2 border border-transparent hover:bg-canvas hover:text-ink",
  danger:
    "bg-emergency text-white border border-transparent hover:brightness-95 active:brightness-90 [data-theme=night]:text-[#1F0907]",
  urgent:
    "bg-urgent text-white border border-transparent hover:brightness-95 active:brightness-90",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "min-h-[40px] px-3 py-1.5 text-sm gap-1.5",
  md: "min-h-[42px] px-4 py-2 text-sm gap-2",
  lg: "min-h-[48px] px-5 py-2.5 text-base gap-2.5",
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = "primary",
      size = "md",
      loading = false,
      fullWidth = false,
      leftIcon,
      rightIcon,
      disabled,
      type = "button",
      children,
      ...props
    },
    ref
  ) => {
    const isDisabled = Boolean(disabled || loading);

    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        aria-busy={loading || undefined}
        className={cn(
          "inline-flex items-center justify-center rounded-md font-medium whitespace-normal text-center leading-snug",
          "transition-colors duration-150 motion-reduce:transition-none",
          "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action",
          "disabled:opacity-55 disabled:cursor-not-allowed",
          variantClasses[variant],
          sizeClasses[size],
          fullWidth && "w-full",
          className
        )}
        style={
          variant === "primary"
            ? {
                backgroundImage: "var(--pf-gradient, none)",
                color: "var(--pf-action-fg)",
              }
            : variant === "danger"
              ? { color: "var(--pf-emergency-fg, #FFFFFF)" }
              : variant === "urgent"
                ? { color: "var(--pf-urgent-fg, #FFFFFF)" }
                : undefined
        }
        {...props}
      >
        {loading ? (
          <Loader2
            className="h-4 w-4 shrink-0 animate-spin motion-reduce:animate-none"
            aria-hidden="true"
          />
        ) : (
          leftIcon && <span className="inline-flex shrink-0" aria-hidden="true">{leftIcon}</span>
        )}
        <span className="min-w-0 break-words">{children}</span>
        {!loading && rightIcon && (
          <span className="inline-flex shrink-0" aria-hidden="true">{rightIcon}</span>
        )}
      </button>
    );
  }
);

Button.displayName = "Button";
