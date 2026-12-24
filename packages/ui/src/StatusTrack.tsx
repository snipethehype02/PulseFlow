import * as React from "react";
import {
  Ban,
  Check,
  CheckCheck,
  Cog,
  FileText,
  Play,
  Send,
  ShieldCheck,
} from "lucide-react";
import { cn } from "./utils";
import { Badge } from "./Badge";

export const HANDOFF_STEPS = [
  "ordered",
  "acknowledged",
  "started",
  "processed",
  "verified",
  "released",
] as const;

export type HandoffStep = (typeof HANDOFF_STEPS)[number];
export type HandoffStatus = HandoffStep | "cancelled";

export interface StatusTrackProps {
  currentStatus: HandoffStatus;
  labels: Record<HandoffStatus, string>;
  timestamps?: Partial<Record<HandoffStep, string>>;
  ariaLabel?: string;
  stateLabels?: {
    completed: string;
    current: string;
    pending: string;
  };
  variant?: "default" | "compact";
  orientation?: "responsive" | "horizontal" | "vertical";
  className?: string;
}

const STEP_ICONS: Record<HandoffStep, React.ComponentType<{ className?: string }>> = {
  ordered: FileText,
  acknowledged: CheckCheck,
  started: Play,
  processed: Cog,
  verified: ShieldCheck,
  released: Send,
};

export function StatusTrack({
  currentStatus,
  labels,
  timestamps,
  ariaLabel,
  stateLabels,
  variant = "default",
  orientation = "responsive",
  className,
}: StatusTrackProps) {
  const isCancelled = currentStatus === "cancelled";
  const currentIndex = isCancelled
    ? -1
    : HANDOFF_STEPS.indexOf(currentStatus);
  const isCompact = variant === "compact";

  const listLayoutClass =
    orientation === "vertical"
      ? "flex flex-col gap-3"
      : orientation === "horizontal"
        ? "flex flex-row items-start gap-2 flex-wrap"
        : isCompact
          ? "flex flex-wrap items-center gap-1.5"
          : "grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5";

  return (
    <div className={cn("w-full min-w-0", className)}>
      {isCancelled && (
        <div className="mb-3">
          <Badge variant="emergency" size="md" icon={<Ban className="h-4 w-4" />}>
            {labels.cancelled}
          </Badge>
        </div>
      )}

      <ol
        aria-label={ariaLabel}
        className={cn("list-none p-0 m-0", listLayoutClass)}
      >
        {HANDOFF_STEPS.map((step, index) => {
          const isCompleted =
            !isCancelled &&
            (index < currentIndex || currentStatus === "released");
          const isCurrent =
            !isCancelled &&
            index === currentIndex &&
            currentStatus !== "released";
          const isUpcoming = isCancelled || index > currentIndex;

          const StepIcon = isCompleted ? Check : STEP_ICONS[step];
          const isFinalSuccess = step === "released" && isCompleted;
          const timestamp = timestamps?.[step];

          const srState = isCompleted
            ? stateLabels?.completed
            : isCurrent
              ? stateLabels?.current
              : stateLabels?.pending;

          if (isCompact) {
            return (
              <li
                key={step}
                aria-current={isCurrent ? "step" : undefined}
                className={cn(
                  "inline-flex items-center gap-1 rounded-full border px-2 py-1 text-xs font-medium leading-tight max-w-full",
                  "transition-colors duration-150 motion-reduce:transition-none",
                  isUpcoming && "opacity-65",
                  isCurrent && "font-semibold"
                )}
                style={{
                  backgroundImage: isCurrent ? "var(--pf-gradient, none)" : undefined,
                  backgroundColor: isFinalSuccess
                    ? "var(--pf-success-bg)"
                    : isCompleted
                      ? "var(--pf-action-soft)"
                      : isCurrent
                        ? "var(--pf-action)"
                        : "var(--pf-surface)",
                  color: isFinalSuccess
                    ? "var(--pf-success)"
                    : isCompleted
                      ? "var(--pf-action)"
                      : isCurrent
                        ? "var(--pf-action-fg)"
                        : "var(--pf-ink2)",
                  borderColor: isFinalSuccess
                    ? "var(--pf-success)"
                    : isCompleted || isCurrent
                      ? "var(--pf-action)"
                      : "var(--pf-line)",
                }}
              >
                <StepIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span className="break-words">{labels[step]}</span>
                {srState && <span className="sr-only"> ({srState})</span>}
              </li>
            );
          }

          return (
            <li
              key={step}
              aria-current={isCurrent ? "step" : undefined}
              className={cn(
                "relative flex flex-col gap-1.5 rounded-md border p-3 min-w-0",
                "transition-colors duration-150 motion-reduce:transition-none",
                orientation === "vertical" && "flex-row items-center gap-3",
                isUpcoming && "opacity-75"
              )}
              style={{
                backgroundColor: isFinalSuccess
                  ? "var(--pf-success-bg)"
                  : isCurrent
                    ? "var(--pf-action-soft)"
                    : "var(--pf-surface)",
                borderColor: isFinalSuccess
                  ? "var(--pf-success)"
                  : isCurrent
                    ? "var(--pf-action)"
                    : isCompleted
                      ? "var(--pf-action-border, var(--pf-line))"
                      : "var(--pf-line)",
                borderWidth: isCurrent || isFinalSuccess ? "2px" : "1px",
              }}
            >
              {/* Top row: step badge circle + progress bar */}
              <div
                className={cn(
                  "flex items-center gap-2 min-w-0",
                  orientation === "vertical" && "shrink-0"
                )}
              >
                <span
                  aria-hidden="true"
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-bold"
                  style={{
                    backgroundImage:
                      !isFinalSuccess && (isCompleted || isCurrent)
                        ? "var(--pf-gradient, none)"
                        : undefined,
                    backgroundColor: isFinalSuccess
                      ? "var(--pf-success)"
                      : isCompleted || isCurrent
                        ? "var(--pf-action)"
                        : "var(--pf-surface-alt)",
                    color:
                      isFinalSuccess || isCompleted || isCurrent
                        ? "var(--pf-action-fg)"
                        : "var(--pf-ink2)",
                    borderColor: isFinalSuccess
                      ? "var(--pf-success)"
                      : isCompleted || isCurrent
                        ? "var(--pf-action)"
                        : "var(--pf-line)",
                  }}
                >
                  <StepIcon className="h-3.5 w-3.5" />
                </span>

                {orientation !== "vertical" && (
                  <div
                    aria-hidden="true"
                    className="h-1 flex-1 rounded-full min-w-[12px]"
                    style={{
                      backgroundImage:
                        !isFinalSuccess && isCompleted
                          ? "var(--pf-gradient, none)"
                          : undefined,
                      backgroundColor: isFinalSuccess
                        ? "var(--pf-success)"
                        : isCompleted
                          ? "var(--pf-action)"
                          : isCurrent
                            ? "var(--pf-action-border, var(--pf-line))"
                            : "var(--pf-line)",
                    }}
                  />
                )}
              </div>

              {/* Text label + optional timestamp */}
              <div className="flex flex-col gap-0.5 min-w-0">
                <span
                  className={cn(
                    "text-sm leading-snug break-words",
                    isCurrent || isFinalSuccess ? "font-semibold" : "font-medium"
                  )}
                  style={{
                    color: isFinalSuccess
                      ? "var(--pf-success)"
                      : isCurrent
                        ? "var(--pf-action)"
                        : isCompleted
                          ? "var(--pf-ink)"
                          : "var(--pf-ink2)",
                  }}
                >
                  {labels[step]}
                </span>

                {srState && <span className="sr-only"> ({srState})</span>}

                {timestamp && (
                  <span className="text-xs text-ink2 break-words leading-snug">
                    {timestamp}
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
