import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  AlertTriangle,
  CheckCircle2,
  FlaskConical,
  Search,
  Send,
  ShieldCheck,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Dialog,
  HANDOFF_STEPS,
  Input,
  PriorityBadge,
  StatusBadge,
  StatusTrack,
  type HandoffStatus,
  type WorkflowStatus,
} from "@pulseflow/ui";
import { formatTime } from "@pulseflow/localization";

const ALL_STATUSES: readonly WorkflowStatus[] = [
  "ordered",
  "acknowledged",
  "started",
  "processed",
  "verified",
  "released",
  "cancelled",
  "scheduled",
  "checked_in",
  "in_progress",
  "completed",
  "no_show",
  "draft",
];

export function ComponentShowcase() {
  const { t, i18n } = useTranslation();
  const [selectedStatus, setSelectedStatus] = useState<HandoffStatus>("started");
  const [sampleInput, setSampleInput] = useState("SMP-2026-0412");
  const [dialogOpen, setDialogOpen] = useState(false);

  const statusLabels: Record<HandoffStatus, string> = {
    ordered: t("status.ordered"),
    acknowledged: t("status.acknowledged"),
    started: t("status.started"),
    processed: t("status.processed"),
    verified: t("status.verified"),
    released: t("status.released"),
    cancelled: t("status.cancelled"),
  };

  const trackStateLabels = {
    completed: t("trackState.completed"),
    current: t("trackState.current"),
    pending: t("trackState.pending"),
  };

  const now = Date.now();
  const sampleTimestamps = {
    ordered: formatTime(now - 68 * 60_000, i18n.language),
    acknowledged: formatTime(now - 52 * 60_000, i18n.language),
    started: formatTime(now - 34 * 60_000, i18n.language),
    processed: formatTime(now - 18 * 60_000, i18n.language),
    verified: formatTime(now - 9 * 60_000, i18n.language),
    released: formatTime(now - 2 * 60_000, i18n.language),
  };

  return (
    <div className="flex flex-col gap-5 min-w-0">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold text-ink leading-snug break-words">
          {t("showcase.title")}
        </h1>
        <p className="text-sm text-ink2 max-w-3xl leading-relaxed break-words">
          {t("showcase.description")}
        </p>
      </div>

      {/* ─── Handoff Track (6-step) ───────────────────────────────────────── */}
      <Card>
        <CardHeader className="mb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle>{t("showcase.trackTitle")}</CardTitle>
            <Badge variant="action" icon={<FlaskConical className="h-3.5 w-3.5" />}>
              {t("shell.syntheticBadge")}
            </Badge>
          </div>
          <CardDescription>{t("showcase.trackDesc")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t("showcase.selectState")}>
            <span className="text-xs font-semibold text-ink2 mr-1">
              {t("showcase.selectState")}:
            </span>
            {([...HANDOFF_STEPS, "cancelled"] as const).map((status) => (
              <Button
                key={status}
                size="sm"
                variant={selectedStatus === status ? "primary" : "outline"}
                aria-pressed={selectedStatus === status}
                onClick={() => setSelectedStatus(status)}
              >
                {statusLabels[status]}
              </Button>
            ))}
          </div>

          <StatusTrack
            currentStatus={selectedStatus}
            labels={statusLabels}
            timestamps={sampleTimestamps}
            ariaLabel={t("trackState.ariaLabel")}
            stateLabels={trackStateLabels}
          />

          <div className="flex flex-col gap-2 rounded-md border border-line p-3" style={{ backgroundColor: "var(--pf-surface-alt)" }}>
            <span className="text-xs font-semibold text-ink2">
              {t("showcase.compactVariant")}
            </span>
            <StatusTrack
              currentStatus={selectedStatus}
              labels={statusLabels}
              ariaLabel={t("trackState.ariaLabel")}
              stateLabels={trackStateLabels}
              variant="compact"
            />
          </div>
        </CardContent>
      </Card>

      {/* ─── Badges & Buttons ─────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <Card>
          <CardHeader className="mb-4">
            <CardTitle>{t("showcase.buttonsTitle")}</CardTitle>
            <CardDescription>{t("showcase.buttonsDesc")}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2.5">
            <Button variant="primary" leftIcon={<Send className="h-4 w-4" />}>
              {t("confirm")}
            </Button>
            <Button variant="secondary" leftIcon={<ShieldCheck className="h-4 w-4" />}>
              {t("status.verified")}
            </Button>
            <Button variant="outline">{t("cancel")}</Button>
            <Button variant="ghost">{t("refresh")}</Button>
            <Button variant="urgent" leftIcon={<AlertTriangle className="h-4 w-4" />}>
              {t("priority.urgent")}
            </Button>
            <Button variant="danger">{t("priority.emergency")}</Button>
            <Button variant="primary" loading>
              {t("saving")}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="mb-4">
            <CardTitle>{t("showcase.badgesTitle")}</CardTitle>
            <CardDescription>{t("showcase.badgesDesc")}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-wrap gap-2">
              <PriorityBadge priority="emergency" label={t("priority.emergency")} size="md" />
              <PriorityBadge priority="urgent" label={t("priority.urgent")} size="md" />
              <PriorityBadge priority="normal" label={t("priority.normal")} size="md" />
            </div>
            <div className="flex flex-wrap gap-2">
              {ALL_STATUSES.map((status) => (
                <StatusBadge
                  key={status}
                  status={status}
                  label={t(`status.${status}`)}
                />
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ─── Inputs & Dialog ──────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <Card>
          <CardHeader className="mb-4">
            <CardTitle>{t("showcase.inputsTitle")}</CardTitle>
            <CardDescription>{t("showcase.inputsDesc")}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <Input
              label={t("showcase.sampleInputLabel")}
              placeholder={t("showcase.sampleInputPlaceholder")}
              hint={t("showcase.sampleInputHint")}
              value={sampleInput}
              onChange={(e) => setSampleInput(e.target.value)}
              leftIcon={<Search className="h-4 w-4" />}
            />
            <Input
              label={t("showcase.errorInputLabel")}
              placeholder={t("showcase.sampleInputPlaceholder")}
              error={t("showcase.errorInputMessage")}
              required
              defaultValue={t("showcase.errorInputValue")}
            />
          </CardContent>
        </Card>

        <Card className="flex flex-col justify-between gap-4">
          <CardHeader>
            <CardTitle>{t("showcase.dialogTitle")}</CardTitle>
            <CardDescription>{t("showcase.dialogDesc")}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-3">
            <Button
              variant="primary"
              leftIcon={<CheckCircle2 className="h-4 w-4" />}
              onClick={() => setDialogOpen(true)}
            >
              {t("showcase.openDialogButton")}
            </Button>
          </CardContent>
        </Card>
      </div>

      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title={t("showcase.sampleDialogTitle")}
        description={t("showcase.sampleDialogDesc")}
        closeLabel={t("close")}
        footer={
          <>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              {t("cancel")}
            </Button>
            <Button variant="primary" onClick={() => setDialogOpen(false)}>
              {t("confirm")}
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink leading-relaxed">
          {t("showcase.sampleDialogBody")}
        </p>
      </Dialog>
    </div>
  );
}
