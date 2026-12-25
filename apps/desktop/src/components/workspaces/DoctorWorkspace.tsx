import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileText,
  FlaskConical,
  Link2,
  Stethoscope,
} from "lucide-react";
import {
  Badge,
  BentoCard,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Dialog,
  Input,
  PriorityBadge,
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  type PriorityLevel,
} from "@virelon/ui";
import { formatNumber } from "@virelon/localization";
import { mapApiErrorToMessage } from "../../lib/errorMapper";
import { runSharedTransition } from "../../lib/viewTransition";
import {
  useAppendClinicalNote,
  useAssignedEncounters,
  useChangeOrderPriority,
  type AssignedEncounter,
} from "../../lib/queries/doctor";

interface DoctorWorkspaceProps {
  facilityId: string;
}

const CONSULT_CADENCE_BARS = [42, 68, 56, 84, 62, 74, 48] as const;

export function DoctorWorkspace({ facilityId }: DoctorWorkspaceProps) {
  const { t, i18n } = useTranslation(["doctor", "common"]);
  const encountersQuery = useAssignedEncounters(facilityId);
  const appendNoteMutation = useAppendClinicalNote(facilityId);
  const changePriorityMutation = useChangeOrderPriority(facilityId);

  const [selectedEncounter, setSelectedEncounter] = useState<AssignedEncounter | null>(null);
  const [draftNote, setDraftNote] = useState("");
  const [priorityDialogOpen, setPriorityDialogOpen] = useState(false);
  const [sourceDialogOpen, setSourceDialogOpen] = useState(false);
  const [newPriority, setNewPriority] = useState<PriorityLevel>("urgent");
  const [priorityReason, setPriorityReason] = useState("");
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const encounters = encountersQuery.data?.items ?? [];

  const openBrief = (enc: AssignedEncounter) => {
    setFeedback(null);
    runSharedTransition(() => {
      setSelectedEncounter(enc);
      setNewPriority(enc.priority);
      setDraftNote("");
    });
  };

  const closeBrief = () => {
    runSharedTransition(() => setSelectedEncounter(null));
  };

  const handleSaveNote = async () => {
    if (!selectedEncounter || !draftNote.trim()) return;
    setFeedback(null);
    try {
      await appendNoteMutation.mutateAsync({
        encounterId: selectedEncounter.id,
        note: draftNote.trim(),
      });
      setDraftNote("");
      setFeedback({ type: "ok", text: t("done", { ns: "common" }) });
    } catch (err) {
      setFeedback({ type: "err", text: mapApiErrorToMessage(err, t) });
    }
  };

  const handleOrderInvestigation = async () => {
    if (!selectedEncounter) return;
    setFeedback(null);
    try {
      await appendNoteMutation.mutateAsync({
        encounterId: selectedEncounter.id,
        note: t("orderInvestigation", { ns: "doctor" }),
      });
      setFeedback({
        type: "ok",
        text: `${t("orderInvestigation", { ns: "doctor" })} — ${t("done", { ns: "common" })}`,
      });
    } catch (err) {
      setFeedback({ type: "err", text: mapApiErrorToMessage(err, t) });
    }
  };

  const handlePrioritySave = async () => {
    if (!selectedEncounter || !priorityReason.trim()) return;
    setFeedback(null);
    try {
      await changePriorityMutation.mutateAsync({
        orderId: selectedEncounter.id,
        newPriority,
        reason: priorityReason.trim(),
        expectedVersion: selectedEncounter.version,
      });
      setSelectedEncounter({
        ...selectedEncounter,
        priority: newPriority,
        version: selectedEncounter.version + 1,
      });
      setPriorityDialogOpen(false);
      setPriorityReason("");
      setFeedback({ type: "ok", text: t("done", { ns: "common" }) });
    } catch (err) {
      setFeedback({ type: "err", text: mapApiErrorToMessage(err, t) });
    }
  };

  if (selectedEncounter) {
    return (
      <section
        className="pf-bento-frame pf-detail-enter rounded-[28px] p-4 sm:p-5 min-w-0"
        style={{ viewTransitionName: "pf-bento-active" } as React.CSSProperties}
      >
        <div className="pf-glass-inner rounded-[22px] p-5 sm:p-6 flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-2xl font-bold text-ink">
                  {t("briefTitle", { ns: "doctor" })} · {selectedEncounter.encounterCode}
                </h2>
                <PriorityBadge
                  priority={selectedEncounter.priority}
                  label={t(`priority.${selectedEncounter.priority}`, { ns: "common" })}
                />
              </div>
              <p className="text-sm text-ink2">
                {selectedEncounter.patientLabel} · {t(selectedEncounter.reasonKey, { ns: "doctor" })}
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              leftIcon={<ArrowLeft className="h-4 w-4" />}
              onClick={closeBrief}
            >
              {t("bento.backToOverview", { ns: "common" })}
            </Button>
          </div>

          {feedback && (
            <div
              className={
                feedback.type === "err"
                  ? "pf-banner-offline rounded-xl px-4 py-2.5 flex items-center gap-2 text-sm font-medium"
                  : "rounded-xl border px-4 py-2.5 flex items-center gap-2 text-sm font-medium"
              }
              style={
                feedback.type === "ok"
                  ? {
                      backgroundColor: "var(--pf-success-bg)",
                      borderColor: "var(--pf-success-border)",
                      color: "var(--pf-success)",
                    }
                  : undefined
              }
              role={feedback.type === "err" ? "alert" : "status"}
            >
              {feedback.type === "err" ? (
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-line bg-surface p-4 flex flex-col gap-2">
              <span className="text-xs font-semibold text-ink2">
                {t("colAllergy", { ns: "doctor" })}
              </span>
              <Badge
                variant={selectedEncounter.allergyState === "unknown" ? "urgent" : "success"}
                size="md"
              >
                {selectedEncounter.allergyState === "unknown"
                  ? t("unknownIncomplete", { ns: "doctor" })
                  : t("noKnownAllergies", { ns: "doctor" })}
              </Badge>
            </div>

            <div className="rounded-2xl border border-line bg-surface p-4 flex flex-col gap-2">
              <span className="text-xs font-semibold text-ink2">
                {t("sourceLinked", { ns: "doctor" })}
              </span>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={<Link2 className="h-4 w-4" />}
                  onClick={() => setSourceDialogOpen(true)}
                >
                  {t("openSource", { ns: "doctor" })}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPriorityDialogOpen(true)}
                >
                  {t("changePriority", { ns: "doctor" })}
                </Button>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4">
            <Input
              label={t("appendNote", { ns: "doctor" })}
              placeholder={t("briefNotePlaceholder", { ns: "doctor" })}
              value={draftNote}
              onChange={(e) => setDraftNote(e.target.value)}
            />
            <div className="flex flex-wrap gap-2">
              <Button
                variant="primary"
                size="sm"
                loading={appendNoteMutation.isPending}
                disabled={!draftNote.trim()}
                leftIcon={<FileText className="h-4 w-4" />}
                onClick={() => void handleSaveNote()}
              >
                {t("signNote", { ns: "doctor" })}
              </Button>
              <Button
                variant="outline"
                size="sm"
                loading={appendNoteMutation.isPending}
                leftIcon={<FlaskConical className="h-4 w-4" />}
                onClick={() => void handleOrderInvestigation()}
              >
                {t("orderInvestigation", { ns: "doctor" })}
              </Button>
            </div>
          </div>
        </div>

        {/* Reusable Priority Change Dialog (WP5) */}
        <Dialog
          open={priorityDialogOpen}
          onClose={() => setPriorityDialogOpen(false)}
          title={t("changePriority", { ns: "doctor" })}
          closeLabel={t("close", { ns: "common" })}
          size="sm"
          footer={
            <>
              <Button variant="outline" onClick={() => setPriorityDialogOpen(false)}>
                {t("cancel", { ns: "common" })}
              </Button>
              <Button
                variant="primary"
                loading={changePriorityMutation.isPending}
                disabled={!priorityReason.trim()}
                onClick={() => void handlePrioritySave()}
              >
                {t("confirm", { ns: "common" })}
              </Button>
            </>
          }
        >
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap gap-2">
              {(["normal", "urgent", "emergency"] as const).map((level) => (
                <Button
                  key={level}
                  size="sm"
                  variant={newPriority === level ? "primary" : "outline"}
                  aria-pressed={newPriority === level}
                  onClick={() => setNewPriority(level)}
                >
                  {t(`priority.${level}`, { ns: "common" })}
                </Button>
              ))}
            </div>
            <Input
              label={t("priorityReason", { ns: "doctor" })}
              value={priorityReason}
              onChange={(e) => setPriorityReason(e.target.value)}
              required
            />
          </div>
        </Dialog>

        <Dialog
          open={sourceDialogOpen}
          onClose={() => setSourceDialogOpen(false)}
          title={t("sourceLinked", { ns: "doctor" })}
          closeLabel={t("close", { ns: "common" })}
          size="sm"
          footer={
            <Button variant="primary" onClick={() => setSourceDialogOpen(false)}>
              {t("done", { ns: "common" })}
            </Button>
          }
        >
          <div className="flex flex-col gap-3 text-sm">
            <div className="flex items-center justify-between gap-2 rounded-lg border border-line bg-surface p-3">
              <span className="text-ink2">{t("colEncounter", { ns: "doctor" })}</span>
              <span className="font-semibold text-ink">{selectedEncounter.encounterCode}</span>
            </div>
            <div className="flex items-center justify-between gap-2 rounded-lg border border-line bg-surface p-3">
              <span className="text-ink2">{t("colStage", { ns: "doctor" })}</span>
              <StatusBadge
                status={selectedEncounter.stage}
                label={t(`status.${selectedEncounter.stage}`, { ns: "common" })}
              />
            </div>
            <div className="flex items-center justify-between gap-2 rounded-lg border border-line bg-surface p-3">
              <span className="text-ink2">{t("colAllergy", { ns: "doctor" })}</span>
              <Badge
                variant={selectedEncounter.allergyState === "unknown" ? "urgent" : "success"}
                size="sm"
              >
                {selectedEncounter.allergyState === "unknown"
                  ? t("unknownIncomplete", { ns: "doctor" })
                  : t("noKnownAllergies", { ns: "doctor" })}
              </Badge>
            </div>
          </div>
        </Dialog>
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-5 min-w-0">
      {/* Clinic / Doctor Bento Architecture: Review Inbox + Consult Cadence */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 min-w-0">
        <BentoCard tone="frame" className="lg:col-span-6 flex flex-col gap-2.5">
          <div className="pf-glass-inner rounded-[20px] px-5 py-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-urgent" aria-hidden="true" />
              <span className="text-sm font-semibold text-ink">
                {t("needsAttention", { ns: "doctor" })}
              </span>
            </div>
            <Badge variant="urgent" size="sm">
              {t("reviewInbox", { ns: "doctor" })}
            </Badge>
          </div>

          {encounters.slice(0, 3).map((enc) => (
            <button
              key={enc.id}
              type="button"
              onClick={() => openBrief(enc)}
              className="pf-glass-inner rounded-[18px] px-5 py-3.5 flex items-center justify-between gap-3 text-left transition-colors hover:border-action focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
            >
              <div className="flex flex-col gap-0.5 min-w-0">
                <span className="text-sm font-semibold text-ink">
                  {enc.encounterCode} · {t(enc.reasonKey, { ns: "doctor" })}
                </span>
                <span className="text-xs text-ink2">
                  {enc.allergyState === "unknown"
                    ? t("unknownIncomplete", { ns: "doctor" })
                    : t("noKnownAllergies", { ns: "doctor" })}
                </span>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-action shrink-0">
                {t("openBrief", { ns: "doctor" })}
                <ChevronRight className="h-3.5 w-3.5 pf-chevron-nudge" aria-hidden="true" />
              </span>
            </button>
          ))}
        </BentoCard>

        <BentoCard tone="frame" className="lg:col-span-6 flex flex-col gap-2.5">
          <div className="pf-glass-inner rounded-[20px] px-5 py-4 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-sm font-medium text-ink2">
                <Stethoscope className="h-4 w-4" aria-hidden="true" />
                {t("avgConsult", { ns: "doctor" })}
              </span>
              <span className="text-xs font-semibold text-action">
                {t("consultCadence", { ns: "doctor" })}
              </span>
            </div>

            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="flex items-baseline gap-1.5">
                <span className="text-4xl font-bold tracking-tight text-ink tabular-nums">
                  {formatNumber(12.5, i18n.language)}
                </span>
                <span className="text-sm text-ink2">
                  {t("bento.avgWaitUnit", { ns: "common" })}
                </span>
              </div>

              <div className="flex items-end gap-1.5 h-16 pt-2" aria-hidden="true">
                {CONSULT_CADENCE_BARS.map((pct, i) => (
                  <div
                    key={i}
                    className="w-3.5 rounded-t-md pf-step-lift"
                    style={{
                      height: `${pct}%`,
                      backgroundImage: i === 3 ? "var(--pf-gradient)" : undefined,
                      backgroundColor: i === 3 ? undefined : "var(--pf-action-border)",
                    }}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="pf-glass-inner rounded-[20px] px-5 py-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-col gap-0.5">
              <span className="inline-flex items-center gap-1.5 text-sm font-medium text-ink2">
                <Clock className="h-4 w-4" aria-hidden="true" />
                {t("waitingForLab", { ns: "doctor" })}
              </span>
              <span className="text-3xl font-bold text-ink tabular-nums">
                {formatNumber(encounters.filter((e) => e.waitingLab).length, i18n.language)}
              </span>
            </div>
            <Badge variant="action" size="md">
              {t("assignedCount", { ns: "doctor" })}: {formatNumber(encounters.length, i18n.language)}
            </Badge>
          </div>
        </BentoCard>
      </section>

      {/* Assigned Encounters Table */}
      <Card>
        <CardHeader className="mb-4">
          <CardTitle>{t("myPatients", { ns: "doctor" })}</CardTitle>
          <CardDescription>{t("background", { ns: "doctor" })}</CardDescription>
        </CardHeader>
        <CardContent>
          <Table regionLabel={t("myPatients", { ns: "doctor" })}>
            <TableHeader>
              <TableRow>
                <TableHead>{t("colEncounter", { ns: "doctor" })}</TableHead>
                <TableHead>{t("colPatient", { ns: "doctor" })}</TableHead>
                <TableHead>{t("colAllergy", { ns: "doctor" })}</TableHead>
                <TableHead>{t("colStage", { ns: "doctor" })}</TableHead>
                <TableHead>{t("colAction", { ns: "doctor" })}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {encounters.map((enc) => (
                <TableRow key={enc.id} interactive>
                  <TableCell className="font-semibold whitespace-nowrap">{enc.encounterCode}</TableCell>
                  <TableCell>
                    <div className="flex flex-col">
                      <span className="font-medium text-ink">{enc.patientLabel}</span>
                      <span className="text-xs text-ink2">{t(enc.reasonKey, { ns: "doctor" })}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={enc.allergyState === "unknown" ? "urgent" : "success"}>
                      {enc.allergyState === "unknown"
                        ? t("unknownIncomplete", { ns: "doctor" })
                        : t("noKnownAllergies", { ns: "doctor" })}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <StatusBadge
                      status={enc.stage}
                      label={t(`status.${enc.stage}`, { ns: "common" })}
                    />
                  </TableCell>
                  <TableCell>
                    <Button size="sm" variant="outline" onClick={() => openBrief(enc)}>
                      {t("openBrief", { ns: "doctor" })}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
