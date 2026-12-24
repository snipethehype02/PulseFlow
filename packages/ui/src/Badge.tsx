import * as React from "react";
import {
  AlertOctagon,
  AlertTriangle,
  Ban,
  CheckCheck,
  CheckCircle2,
  Clock,
  Cog,
  FileEdit,
  FileText,
  Info,
  Play,
  Send,
  ShieldCheck,
  UserCheck,
  UserX,
} from "lucide-react";
import { cn } from "./utils";

export type BadgeVariant =
  | "neutral"
  | "action"
  | "success"
  | "urgent"
  | "emergency";

export type BadgeSize = "sm" | "md";

export type PriorityLevel = "emergency" | "urgent" | "normal";

export type WorkflowStatus =
  | "ordered"
  | "acknowledged"
  | "started"
  | "processed"
  | "verified"
  | "released"
  | "cancelled"
  | "scheduled"
  | "checked_in"
  | "in_progress"
  | "completed"
  | "no_show"
  | "draft";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  size?: BadgeSize;
  icon?: React.ReactNode;
}

const variantStyles: Record<BadgeVariant, React.CSSProperties> = {
  neutral: {
    backgroundColor: "var(--pf-surface-alt)",
    color: "var(--pf-ink2)",
    borderColor: "var(--pf-line)",
  },
  action: {
    backgroundColor: "var(--pf-action-soft)",
    color: "var(--pf-action)",
    borderColor: "var(--pf-action-border, var(--pf-line))",
  },
  success: {
    backgroundColor: "var(--pf-success-bg)",
    color: "var(--pf-success)",
    borderColor: "var(--pf-success-border, var(--pf-line))",
  },
  urgent: {
    backgroundColor: "var(--pf-urgent-bg)",
    color: "var(--pf-urgent)",
    borderColor: "var(--pf-urgent-border, var(--pf-urgent))",
  },
  emergency: {
    backgroundColor: "var(--pf-emergency-bg)",
    color: "var(--pf-emergency)",
    borderColor: "var(--pf-emergency-border, var(--pf-emergency))",
  },
};

const sizeClasses: Record<BadgeSize, string> = {
  sm: "px-2 py-0.5 text-xs gap-1",
  md: "px-2.5 py-1 text-sm gap-1.5",
};

export function Badge({
  className,
  variant = "neutral",
  size = "sm",
  icon,
  style,
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-2xl border font-semibold leading-snug max-w-full",
        sizeClasses[size],
        className
      )}
      style={{ ...variantStyles[variant], ...style }}
      {...props}
    >
      {icon && (
        <span className="inline-flex shrink-0" aria-hidden="true">
          {icon}
        </span>
      )}
      <span className="min-w-0 break-words">{children}</span>
    </span>
  );
}

export interface PriorityBadgeProps {
  priority: PriorityLevel;
  label: string;
  size?: BadgeSize;
  className?: string;
}

const PRIORITY_MAP: Record<
  PriorityLevel,
  { variant: BadgeVariant; Icon: React.ComponentType<{ className?: string }> }
> = {
  emergency: { variant: "emergency", Icon: AlertOctagon },
  urgent: { variant: "urgent", Icon: AlertTriangle },
  normal: { variant: "neutral", Icon: Info },
};

export function PriorityBadge({
  priority,
  label,
  size = "sm",
  className,
}: PriorityBadgeProps) {
  const { variant, Icon } = PRIORITY_MAP[priority];
  return (
    <Badge
      variant={variant}
      size={size}
      className={className}
      icon={<Icon className="h-3.5 w-3.5" />}
    >
      {label}
    </Badge>
  );
}

export interface StatusBadgeProps {
  status: WorkflowStatus;
  label: string;
  size?: BadgeSize;
  className?: string;
}

const STATUS_MAP: Record<
  WorkflowStatus,
  { variant: BadgeVariant; Icon: React.ComponentType<{ className?: string }> }
> = {
  ordered: { variant: "neutral", Icon: FileText },
  acknowledged: { variant: "action", Icon: CheckCheck },
  started: { variant: "action", Icon: Play },
  processed: { variant: "action", Icon: Cog },
  verified: { variant: "success", Icon: ShieldCheck },
  released: { variant: "success", Icon: Send },
  cancelled: { variant: "emergency", Icon: Ban },
  scheduled: { variant: "neutral", Icon: Clock },
  checked_in: { variant: "action", Icon: UserCheck },
  in_progress: { variant: "urgent", Icon: Play },
  completed: { variant: "success", Icon: CheckCircle2 },
  no_show: { variant: "urgent", Icon: UserX },
  draft: { variant: "neutral", Icon: FileEdit },
};

export function StatusBadge({
  status,
  label,
  size = "sm",
  className,
}: StatusBadgeProps) {
  const { variant, Icon } = STATUS_MAP[status];
  return (
    <Badge
      variant={variant}
      size={size}
      className={className}
      icon={<Icon className="h-3.5 w-3.5" />}
    >
      {label}
    </Badge>
  );
}
