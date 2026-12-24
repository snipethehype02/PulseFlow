import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Activity,
  ArrowLeft,
  Calendar,
  ChevronRight,
  Clock,
  Flame,
  FlaskConical,
  HeartPulse,
  TrendingUp,
} from "lucide-react";
import {
  Badge,
  BentoCard,
  Button,
  PriorityBadge,
  StatusBadge,
  StatusTrack,
  type HandoffStatus,
  type PriorityLevel,
} from "@pulseflow/ui";
import { formatNumber } from "@pulseflow/localization";
import { runSharedTransition } from "../../lib/viewTransition";
import { PulseFlowMark } from "../brand/PulseFlowMark";

export type BentoDetailId = "vitals" | "summary" | "throughput" | "shift";

export interface BentoOrderSummary {
  id: string;
  token: string;
  testKey: "cbc" | "troponin" | "bmp" | "hba1c" | "lft" | "crp";
  priority: PriorityLevel;
  status: HandoffStatus;
  updatedMinutesAgo: number;
}

interface BentoOverviewProps {
  roleLabel: string;
  facilityLabel: string;
  orders: readonly BentoOrderSummary[];
  statusLabels: Record<HandoffStatus, string>;
  trackStateLabels: {
    completed: string;
    current: string;
    pending: string;
  };
  onInspectOrder: (order: BentoOrderSummary) => void;
}

/** Delicate smooth sparkline with luminous pastel node halos matching the aesthetic essence. */
function WaitSparkline() {
  return (
    <svg
      viewBox="0 0 180 68"
      className="h-14 w-32 sm:w-40 shrink-0 overflow-visible"
      aria-hidden="true"
    >
      <circle className="pf-spark-halo" cx="56" cy="24" r="14" fill="var(--pf-halo-indigo)" />
      <circle className="pf-spark-halo" cx="122" cy="40" r="18" fill="var(--pf-halo-indigo)" opacity="0.7" />
      <path
        d="M8 46 C 28 46, 36 18, 56 18 C 82 18, 96 42, 122 42 C 144 42, 154 32, 172 30"
        fill="none"
        stroke="var(--pf-action)"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="56" cy="18" r="3" fill="var(--pf-action)" />
      <circle cx="122" cy="42" r="3" fill="var(--pf-action)" />
      <circle cx="172" cy="30" r="3" fill="var(--pf-accent)" />
    </svg>
  );
}

function TurnaroundSparkline() {
  return (
    <svg
      viewBox="0 0 180 72"
      className="h-14 w-32 sm:w-40 shrink-0 overflow-visible"
      aria-hidden="true"
    >
      <circle className="pf-spark-halo" cx="72" cy="22" r="16" fill="var(--pf-halo-rose)" />
      <circle className="pf-spark-halo" cx="136" cy="40" r="14" fill="var(--pf-halo-amber)" />
      <path
        d="M8 44 C 28 42, 46 18, 72 18 C 98 18, 114 38, 136 38 C 154 38, 162 28, 172 26"
        fill="none"
        stroke="var(--pf-action)"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M8 58 C 30 58, 50 40, 76 42 C 102 44, 118 54, 142 52 C 156 50, 164 46, 172 44"
        fill="none"
        stroke="var(--pf-accent)"
        strokeOpacity="0.45"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <circle cx="72" cy="18" r="3.2" fill="var(--pf-emergency)" />
      <circle cx="136" cy="38" r="3.2" fill="var(--pf-urgent)" />
      <circle cx="172" cy="26" r="2.8" fill="var(--pf-action)" />
    </svg>
  );
}

function StepThroughputChart({ heightClass = "h-24" }: { heightClass?: string }) {
  const stepPath =
    "M 0 38 H 36 V 24 H 74 V 44 H 112 V 62 H 152 V 50 H 192 V 30 H 230 V 46 H 268 V 22 H 306";
  const areaPath = `${stepPath} V 100 H 0 Z`;

  return (
    <svg
      viewBox="0 0 306 100"
      preserveAspectRatio="none"
      className={`w-full ${heightClass} pf-step-lift`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="pfStepFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" style={{ stopColor: "var(--pf-action)", stopOpacity: 0.24 }} />
          <stop offset="100%" style={{ stopColor: "var(--pf-action)", stopOpacity: 0.01 }} />
        </linearGradient>
      </defs>
      {/* Subtle vertical grid guides */}
      {[36, 74, 112, 152, 192, 230, 268].map((x) => (
        <line
          key={x}
          x1={x}
          y1="0"
          x2={x}
          y2="100"
          stroke="var(--pf-line)"
          strokeOpacity="0.45"
          strokeWidth="1"
        />
      ))}
      <path d={areaPath} fill="url(#pfStepFill)" />
      <path
        d={stepPath}
        fill="none"
        stroke="var(--pf-action)"
        strokeWidth="2.2"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function BentoOverview({
  roleLabel,
  facilityLabel,
  orders,
  statusLabels,
  trackStateLabels,
  onInspectOrder,
}: BentoOverviewProps) {
  const { t, i18n } = useTranslation();
  const [expandedCard, setExpandedCard] = useState<BentoDetailId | null>(null);

  const openCard = (id: BentoDetailId) => {
    runSharedTransition(() => setExpandedCard(id));
  };

  const closeCard = () => {
    runSharedTransition(() => setExpandedCard(null));
  };

  useEffect(() => {
    if (!expandedCard) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeCard();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [expandedCard]);

  const vtName = (id: BentoDetailId) =>
    expandedCard === id ? "pf-bento-active" : `pf-bento-${id}`;

  const onTrackCount = 22;
  const inProgressCount = 6;
  const priorityCount = 3;
  const totalSummary = onTrackCount + inProgressCount + priorityCount;

  // ─── Expanded Shared-Element Detail View ─────────────────────────────────
  if (expandedCard) {
    const titleKey =
      expandedCard === "vitals"
        ? "bento.vitalsTitle"
        : expandedCard === "summary"
          ? "bento.batchTitle"
          : expandedCard === "throughput"
            ? "bento.hourlyTitle"
            : "bento.shiftBadge";

    return (
      <section
        className="pf-bento-frame pf-detail-enter rounded-[28px] p-4 sm:p-5 min-w-0"
        style={{ viewTransitionName: "pf-bento-active" } as React.CSSProperties}
        aria-label={t(titleKey)}
      >
        <div className="pf-glass-inner rounded-[22px] p-5 sm:p-6 flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-col gap-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-2xl font-bold text-ink leading-snug break-words">
                  {t(titleKey)}
                </h2>
                <Badge variant="action" size="sm">
                  {t("shell.syntheticBadge")}
                </Badge>
              </div>
              <p className="text-sm text-ink2 leading-relaxed">
                {t("bento.detailSubtitle")}
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              leftIcon={<ArrowLeft className="h-4 w-4" />}
              onClick={closeCard}
            >
              {t("bento.backToOverview")}
            </Button>
          </div>

          {expandedCard === "vitals" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-2xl border border-line bg-surface p-5 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2 text-sm text-ink2">
                  <span className="inline-flex items-center gap-2 font-medium">
                    <Clock className="h-4 w-4 text-action" aria-hidden="true" />
                    {t("bento.avgWaitLabel")}
                  </span>
                  <span className="text-xs font-semibold text-action">{t("bento.avgWaitDelta")}</span>
                </div>
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-4xl font-bold tracking-tight text-ink tabular-nums">
                      {formatNumber(14.2, i18n.language)}
                    </span>
                    <span className="text-sm text-ink2">{t("bento.avgWaitUnit")}</span>
                  </div>
                  <WaitSparkline />
                </div>
              </div>

              <div className="rounded-2xl border border-line bg-surface p-5 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2 text-sm text-ink2">
                  <span className="inline-flex items-center gap-2 font-medium">
                    <HeartPulse className="h-4 w-4 text-emergency" aria-hidden="true" />
                    {t("bento.tatLabel")}
                  </span>
                  <span className="text-xs font-semibold text-urgent">{t("bento.tatDelta")}</span>
                </div>
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-4xl font-bold tracking-tight text-ink tabular-nums">
                      {formatNumber(28, i18n.language)}
                    </span>
                    <span className="text-sm text-ink2">{t("bento.tatUnit")}</span>
                  </div>
                  <TurnaroundSparkline />
                </div>
              </div>
            </div>
          )}

          {expandedCard === "throughput" && (
            <div className="rounded-2xl border border-line bg-surface p-5 flex flex-col gap-4">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <div className="flex items-baseline gap-2">
                  <span className="text-4xl font-bold tracking-tight text-ink tabular-nums">
                    {formatNumber(24.8, i18n.language)}
                  </span>
                  <span className="text-base text-ink2">{t("bento.hourlyUnit")}</span>
                </div>
                <span className="inline-flex items-center gap-1.5 text-sm font-medium text-action">
                  <TrendingUp className="h-4 w-4" aria-hidden="true" />
                  {t("bento.hourlyDelta")} {t("bento.hourlySince")}
                </span>
              </div>
              <StepThroughputChart heightClass="h-44" />
            </div>
          )}

          {expandedCard === "shift" && (
            <div className="flex flex-col gap-4">
              <div className="rounded-2xl border border-line bg-surface p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <PulseFlowMark size={48} />
                  <div>
                    <h3 className="text-lg font-bold text-ink">{t("bento.nextSlotDoctor")}</h3>
                    <p className="text-sm text-ink2">{facilityLabel} · {t("bento.nextSlotDept")}</p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-sm text-ink2">
                  <span className="inline-flex items-center gap-1.5 font-medium text-ink">
                    <Calendar className="h-4 w-4 text-action" aria-hidden="true" />
                    {t("bento.nextSlotDay")}
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-medium text-ink">
                    <Clock className="h-4 w-4 text-action" aria-hidden="true" />
                    {t("bento.nextSlotTime")}
                  </span>
                </div>
              </div>

              {orders[0] && (
                <div className="rounded-2xl border border-line bg-surface p-5 flex flex-col gap-3">
                  <span className="text-sm font-semibold text-ink2">
                    {t("bento.detailTrackTitle")} — {orders[0].token}
                  </span>
                  <StatusTrack
                    currentStatus={orders[0].status}
                    labels={statusLabels}
                    ariaLabel={t("trackState.ariaLabel")}
                    stateLabels={trackStateLabels}
                  />
                </div>
              )}
            </div>
          )}

          {/* Matching orders preview inside expanded card */}
          <div className="flex flex-col gap-2.5">
            <span className="text-sm font-semibold text-ink2">
              {t("bento.detailOrdersTitle")}
            </span>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {orders.slice(0, 4).map((order) => (
                <button
                  key={order.id}
                  type="button"
                  onClick={() => onInspectOrder(order)}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface px-4 py-3 text-left transition-colors hover:border-action focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
                >
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <span className="text-sm font-semibold text-ink">
                      {order.token} · {t(`shell.tests.${order.testKey}`)}
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5 mt-1">
                      <PriorityBadge priority={order.priority} label={t(`priority.${order.priority}`)} />
                      <StatusBadge status={order.status} label={statusLabels[order.status]} />
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-ink2" aria-hidden="true" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
    );
  }

  // ─── Airy Luminous Bento Grid (Essence of reference aesthetic) ────────────
  return (
    <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 min-w-0 overflow-x-clip">
      {/* Tile 1: Turnaround & Queue Wait — stacked frosted cards inside gradient frame */}
      <BentoCard
        tone="frame"
        viewTransitionName={vtName("vitals")}
        onActivate={() => openCard("vitals")}
        ariaLabel={`${t("bento.vitalsTitle")} — ${t("bento.expandHint")}`}
        className="lg:col-span-6 flex flex-col gap-2.5"
      >
        {/* Top inner frosted card */}
        <div className="pf-glass-inner rounded-[20px] px-5 py-4 flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-sm font-medium text-ink2">
              <Clock className="h-4 w-4 text-ink2" aria-hidden="true" />
              {t("bento.avgWaitLabel")}
            </span>
            <span className="text-xs font-semibold text-action">{t("bento.avgWaitDelta")}</span>
          </div>
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div className="flex items-baseline gap-1.5">
              <span className="text-3xl sm:text-4xl font-bold tracking-tight text-ink tabular-nums">
                {formatNumber(14.2, i18n.language)}
              </span>
              <span className="text-sm font-medium text-ink2">{t("bento.avgWaitUnit")}</span>
            </div>
            <WaitSparkline />
          </div>
        </div>

        {/* Bottom inner frosted card */}
        <div className="pf-glass-inner rounded-[20px] px-5 py-4 flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-sm font-medium text-ink2">
              <HeartPulse className="h-4 w-4 text-ink2" aria-hidden="true" />
              {t("bento.tatLabel")}
            </span>
            <span className="text-xs font-semibold text-urgent">{t("bento.tatDelta")}</span>
          </div>
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div className="flex items-baseline gap-1.5">
              <span className="text-3xl sm:text-4xl font-bold tracking-tight text-ink tabular-nums">
                {formatNumber(28, i18n.language)}
              </span>
              <span className="text-sm font-medium text-ink2">{t("bento.tatUnit")}</span>
            </div>
            <TurnaroundSparkline />
          </div>
        </div>
      </BentoCard>

      {/* Tile 2: Handoff Summary — counts + segmented bar + inner chevron rows */}
      <BentoCard
        tone="frame"
        viewTransitionName={vtName("summary")}
        onActivate={() => openCard("summary")}
        ariaLabel={`${t("bento.batchTitle")} — ${t("bento.expandHint")}`}
        className="lg:col-span-6 flex flex-col gap-2.5"
      >
        <div className="pf-glass-inner rounded-[20px] px-5 py-4 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-medium text-ink2">{t("bento.batchTitle")}</span>
            <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-ink2">
              {t("bento.viewAll")} {formatNumber(totalSummary, i18n.language)}
              <ChevronRight className="h-3.5 w-3.5 pf-chevron-nudge" aria-hidden="true" />
            </span>
          </div>

          <div className="flex flex-wrap items-baseline gap-x-5 gap-y-2">
            <div className="flex items-baseline gap-1.5">
              <span className="text-3xl font-bold text-ink tabular-nums">
                {formatNumber(onTrackCount, i18n.language)}
              </span>
              <span className="text-xs sm:text-sm text-ink2">{t("bento.optimalLabel")}</span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-3xl font-bold text-ink tabular-nums">
                {formatNumber(inProgressCount, i18n.language)}
              </span>
              <span className="text-xs sm:text-sm text-ink2">{t("bento.borderlineLabel")}</span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-3xl font-bold text-ink tabular-nums">
                {formatNumber(priorityCount, i18n.language)}
              </span>
              <span className="text-xs sm:text-sm text-ink2">{t("bento.attentionLabel")}</span>
            </div>
          </div>

          {/* Segmented thin distribution bar */}
          <div className="flex items-center gap-1.5 h-2 w-full" aria-hidden="true">
            <div
              className="h-1.5 rounded-full transition-all duration-300"
              style={{
                width: `${(onTrackCount / totalSummary) * 100}%`,
                backgroundImage: "var(--pf-gradient)",
              }}
            />
            <div
              className="h-1.5 rounded-full"
              style={{
                width: `${(inProgressCount / totalSummary) * 100}%`,
                backgroundColor: "var(--pf-urgent)",
                opacity: 0.72,
              }}
            />
            <div
              className="h-1.5 rounded-full"
              style={{
                width: `${(priorityCount / totalSummary) * 100}%`,
                backgroundColor: "var(--pf-emergency)",
              }}
            />
          </div>
        </div>

        {/* Two stacked minimal frosted rows */}
        <div className="pf-glass-inner rounded-[18px] px-5 py-3 flex items-center justify-between gap-3">
          <span className="text-sm font-medium text-ink break-words">
            {t("bento.rowCheckA")}
          </span>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-action shrink-0">
            {t("bento.rowStatusActive")}
            <ChevronRight className="h-3.5 w-3.5 pf-chevron-nudge" aria-hidden="true" />
          </span>
        </div>

        <div className="pf-glass-inner rounded-[18px] px-5 py-3 flex items-center justify-between gap-3">
          <span className="text-sm font-medium text-ink break-words">
            {t("bento.rowCheckB")}
          </span>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-action shrink-0">
            {t("bento.rowStatusReady")}
            <ChevronRight className="h-3.5 w-3.5 pf-chevron-nudge" aria-hidden="true" />
          </span>
        </div>
      </BentoCard>

      {/* Tile 3: Throughput Step Chart — serene frosted card */}
      <BentoCard
        tone="frame"
        viewTransitionName={vtName("throughput")}
        onActivate={() => openCard("throughput")}
        ariaLabel={`${t("bento.hourlyTitle")} — ${t("bento.expandHint")}`}
        className="lg:col-span-5 flex flex-col"
      >
        <div className="pf-glass-inner rounded-[20px] p-5 flex flex-1 flex-col justify-between gap-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="text-lg font-semibold text-ink inline-flex items-center gap-2">
              <Activity className="h-4 w-4 text-action" aria-hidden="true" />
              {t("bento.hourlyTitle")}
            </span>
            <div className="flex items-baseline gap-1">
              <span className="text-2xl font-bold text-ink tabular-nums">
                {formatNumber(24.8, i18n.language)}
              </span>
              <span className="text-xs text-ink2">{t("bento.hourlyUnit")}</span>
            </div>
          </div>

          <StepThroughputChart heightClass="h-24" />

          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="inline-flex items-center gap-1 font-semibold text-ink">
              <TrendingUp className="h-4 w-4 text-action" aria-hidden="true" />
              {t("bento.hourlyDelta")}
            </span>
            <span className="text-ink2">{t("bento.hourlySince")}</span>
          </div>
        </div>
      </BentoCard>

      {/* Tile 4: Luminous Greeting Hero Card with nested shift mini-card */}
      <BentoCard
        tone="hero"
        viewTransitionName={vtName("shift")}
        onActivate={() => openCard("shift")}
        ariaLabel={`${t("bento.shiftBadge")} — ${t("bento.expandHint")}`}
        className="lg:col-span-7 flex flex-col justify-between gap-5 p-6 sm:p-7 overflow-hidden"
      >
        {/* Subtle luminous decorative orbs (pure CSS, zero clip-art) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-0 bottom-0 h-52 w-52 rounded-full"
          style={{
            background:
              "radial-gradient(circle at 60% 60%, rgb(255 255 255 / 0.36), rgb(255 255 255 / 0.06) 62%, transparent 74%)",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-14 top-14 h-24 w-24 rounded-full"
          style={{
            background:
              "radial-gradient(circle at 30% 30%, rgb(255 255 255 / 0.36), transparent 70%)",
          }}
        />

        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-1 min-w-0">
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-white leading-tight break-words">
              {t("bento.greetingHello")}
              <br />
              {roleLabel}!
            </h2>
            <p className="text-sm font-medium text-white/85 mt-1">
              {t("bento.greetingSuffix")}
            </p>
          </div>

          <span
            className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-white shrink-0"
            style={{
              backgroundColor: "rgb(255 255 255 / 0.18)",
              border: "1px solid rgb(255 255 255 / 0.32)",
              backdropFilter: "blur(10px)",
            }}
          >
            <Flame className="h-3.5 w-3.5" aria-hidden="true" />
            {t("bento.shiftBadge")}
          </span>
        </div>

        {/* Nested translucent frosted appointment/handoff mini-card */}
        <div
          className="relative rounded-2xl p-4 sm:p-5 max-w-md flex flex-col gap-3"
          style={{
            backgroundColor: "rgb(255 255 255 / 0.90)",
            border: "1px solid rgb(255 255 255 / 0.92)",
            boxShadow: "0 14px 34px -10px rgb(20 22 90 / 0.30)",
            color: "#14192D",
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF0FD] px-2.5 py-0.5 text-xs font-semibold text-[#3538E6]">
              <Clock className="h-3 w-3" aria-hidden="true" />
              {t("bento.nextSlotTag")}
            </span>
            <ChevronRight className="h-4 w-4 text-[#4F5678] pf-chevron-nudge" aria-hidden="true" />
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-base font-bold text-[#12152E] leading-snug break-words">
                {t("bento.nextSlotDoctor")}
              </p>
              <p className="text-xs text-[#4F5678] break-words">
                {t("bento.nextSlotDept")}
              </p>
            </div>
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EEF0FD] text-[#3538E6]">
              <FlaskConical className="h-5 w-5" aria-hidden="true" />
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-2 border-t border-[#E2E6F7] text-xs font-medium text-[#4F5678]">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-[#3538E6]" aria-hidden="true" />
              {t("bento.nextSlotDay")}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-[#3538E6]" aria-hidden="true" />
              {t("bento.nextSlotTime")}
            </span>
          </div>
        </div>
      </BentoCard>
    </section>
  );
}
