import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  AlertCircle,
  ArrowLeft,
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
  type WorkflowStatus,
} from "@virelon/ui";
import { formatNumber } from "@virelon/localization";
import { runSharedTransition } from "../../lib/viewTransition";

interface AssignedEncounter {
  id: string;
  encounterCode: string;
  patientLabel: string;
  reasonKey: "reasonChest" | "reasonMetabolic" | "reasonPostOp" | "reasonResp";
  allergyState: "none" | "unknown";
  stage: Extract<WorkflowStatus, "in_progress" | "checked_in" | "completed">;
  priority: PriorityLevel;
  waitingLab: boolean;
}

const ASSIGNED_ENCOUNTERS: readonly AssignedEncounter[] = [
  { id: "enc-1", encounterCode: "ENC-4091", patientLabel: "Synthetic Patient A", reasonKey: "reasonChest", allergyState: "none", stage: "in_progress", priority: "urgent", waitingLab: true },
  { id: "enc-2", encounterCode: "ENC-4094", patientLabel: "Synthetic Patient B", reasonKey: "reasonMetabolic", allergyState: "unknown", stage: "checked_in", priority: "normal", waitingLab: false },
  { id: "enc-3", encounterCode: "ENC-4098", patientLabel: "Synthetic Patient C", reasonKey: "reasonPostOp", allergyState: "none", stage: "checked_in", priority: "normal", waitingLab: true },
  { id: "enc-4", encounterCode: "ENC-4102", patientLabel: "Synthetic Patient D", reasonKey: "reasonResp", allergyState: "unknown", stage: "completed", priority: "normal", waitingLab: false },
];

const CONSULT_CADENCE_BARS = [42, 68, 56, 84, 62, 74, 48] as const;

export function DoctorWorkspace() {
  const { t, i18n } = useTranslation(["doctor", "common"]);
  const [selectedEncounter, setSelectedEncounter] = useState<AssignedEncounter | null>(null);
  const [draftNote, setDraftNote] = useState("");

  const openBrief = (enc: AssignedEncounter) => {
    runSharedTransition(() => {
      setSelectedEncounter(enc);
      setDraftNote("");
    });
  };

  const closeBrief = () => {
    runSharedTransition(() => setSelectedEncounter(null));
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
              <div>
                <Button variant="secondary" size="sm" leftIcon={<Link2 className="h-4 w-4" />}>
                  {t("openSource", { ns: "doctor" })}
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
              <Button variant="primary" size="sm" leftIcon={<FileText className="h-4 w-4" />}>
                {t("signNote", { ns: "doctor" })}
              </Button>
              <Button variant="outline" size="sm" leftIcon={<FlaskConical className="h-4 w-4" />}>
                {t("orderInvestigation", { ns: "doctor" })}
              </Button>
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-5 min-w-0">
      {/* Clinic / Doctor Bento Architecture: Review Inbox + Consult Cadence */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 min-w-0">
        {/* Tile 1: Needs Attention & Review Inbox */}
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

          {ASSIGNED_ENCOUNTERS.slice(0, 3).map((enc) => (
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

        {/* Tile 2: Consultation Cadence (Vertical Column Bars) + Waiting for Lab */}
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
                <span className="text-sm text-ink2">{t("bento.avgWaitUnit", { ns: "common" })}</span>
              </div>

              {/* Distinct vertical column cadence chart */}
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
                {formatNumber(ASSIGNED_ENCOUNTERS.filter((e) => e.waitingLab).length, i18n.language)}
              </span>
            </div>
            <Badge variant="action" size="md">
              {t("assignedCount", { ns: "doctor" })}: {formatNumber(ASSIGNED_ENCOUNTERS.length, i18n.language)}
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
              {ASSIGNED_ENCOUNTERS.map((enc) => (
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
