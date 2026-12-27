import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import {
  CheckCircle2,
  Clock,
  Eye,
  ExternalLink,
  FileText,
  QrCode,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Users,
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
} from "@virelon/ui";
import { formatTime } from "@virelon/localization";
import { apiClient } from "../../lib/apiClient";
import { getAccessToken } from "../../lib/useAuth";
import { useReports, type FacilityReport } from "../../lib/queries/reports";
import {
  useAccessLog,
  useCreateFamilyGrant,
  useFamilyGrants,
  useRevokeFamilyGrant,
  useVerifyReportSeal,
  type SealVerification,
} from "../../lib/queries/innovations";

interface PatientWorkspaceProps {
  facilityId: string;
}

interface DoseItem {
  id: string;
  medicine: string;
  timing: string;
  taken: boolean;
}

const INITIAL_DOSES: DoseItem[] = [
  { id: "d-1", medicine: "Ferrous Sulfate 200 mg", timing: "09:00 AM", taken: true },
  { id: "d-2", medicine: "Metformin 500 mg", timing: "01:30 PM", taken: false },
  { id: "d-3", medicine: "Atorvastatin 10 mg", timing: "09:30 PM", taken: false },
];

const QR_PATTERN = [
  [1, 1, 1, 0, 1, 1, 1],
  [1, 0, 1, 1, 1, 0, 1],
  [1, 1, 1, 0, 1, 1, 1],
  [0, 1, 0, 1, 0, 1, 0],
  [1, 1, 1, 1, 0, 1, 1],
  [1, 0, 1, 0, 1, 0, 1],
  [1, 1, 1, 0, 1, 1, 1],
];

const CARE_LINE_STOPS = [
  { key: "patient", color: "#1F4FE0", done: true, active: false },
  { key: "reception", color: "#DC9C00", done: true, active: false },
  { key: "lab", color: "#8A2C9B", done: true, active: false },
  { key: "doctor", color: "#0A7650", done: false, active: true },
  { key: "pharmacy", color: "#007089", done: false, active: false },
] as const;

export function PatientWorkspace({ facilityId }: PatientWorkspaceProps) {
  const { t, i18n } = useTranslation(["common", "reports"]);
  const reportsQuery = useReports(facilityId);
  const grantsQuery = useFamilyGrants(facilityId);
  const accessLogQuery = useAccessLog(facilityId);
  const createGrantMutation = useCreateFamilyGrant(facilityId);
  const revokeGrantMutation = useRevokeFamilyGrant(facilityId);
  const verifySealMutation = useVerifyReportSeal();

  const [doses, setDoses] = useState<DoseItem[]>(INITIAL_DOSES);
  const [caregiverName, setCaregiverName] = useState("");
  const [relation, setRelation] = useState("");
  const [durationDays, setDurationDays] = useState("7");
  const [sealStatus, setSealStatus] = useState<Record<string, SealVerification>>({});
  const [explainModal, setExplainModal] = useState<{
    title: string;
    summary: string;
    url?: string;
  } | null>(null);

  const releasedReports = (reportsQuery.data?.items ?? []).filter(
    (r) => r.status === "released"
  );
  const grants = grantsQuery.data?.items ?? [];
  const accessLogs = accessLogQuery.data?.items ?? [];

  function toggleDose(id: string) {
    setDoses((prev) => prev.map((d) => (d.id === id ? { ...d, taken: !d.taken } : d)));
  }

  async function handleGrantSubmit(e: FormEvent) {
    e.preventDefault();
    if (!caregiverName.trim() || !relation.trim()) return;
    await createGrantMutation.mutateAsync({
      caregiverName: caregiverName.trim(),
      relation: relation.trim(),
      durationDays: Math.max(1, Math.min(90, parseInt(durationDays, 10) || 7)),
    });
    setCaregiverName("");
    setRelation("");
  }

  async function handleVerifySeal(reportId: string) {
    const res = await verifySealMutation.mutateAsync(reportId);
    setSealStatus((prev) => ({ ...prev, [reportId]: res }));
  }

  async function handleExplainTest(rep: FacilityReport) {
    const loinc = rep.loincCode ?? "24325-3";
    const token = getAccessToken();
    let title = rep.testName;
    let summary = t(`assistant.topics.${loinc}.summary`, {
      ns: "common",
      defaultValue: t("assistant.fallbackReply", { ns: "common" }),
    });
    let url = `https://medlineplus.gov/lab-tests/`;

    if (token) {
      try {
        const res = await apiClient.get<{
          title: string;
          summary: string | null;
          url: string;
        }>(`/reports/medlineplus?code=${encodeURIComponent(loinc)}`, token);
        if (res.title) title = res.title;
        if (res.summary && i18n.language === "en-IN") summary = res.summary;
        if (res.url) url = res.url;
      } catch {
        // Keep localized fallback explanation
      }
    }
    setExplainModal({ title, summary, url });
  }

  return (
    <div className="flex flex-col gap-5 min-w-0">
      {/* Colour-Coded Care Line: Whose Hands Is Your Care In? */}
      <div className="pf-glass-card rounded-2xl border border-line p-4 sm:p-5 flex flex-col gap-3">
        <span className="text-xs font-bold uppercase tracking-wide text-ink2">
          {t("careLine.title", { ns: "common" })}
        </span>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          {CARE_LINE_STOPS.map((stop) => (
            <div
              key={stop.key}
              className="flex flex-col gap-1.5 rounded-xl border border-line bg-surface px-3 py-2.5"
              style={{
                borderTopWidth: "4px",
                borderTopColor: stop.color,
                opacity: stop.done || stop.active ? 1 : 0.65,
              }}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-xs font-bold text-ink">
                  {t(`careLine.${stop.key}`, { ns: "common" })}
                </span>
                {stop.active && (
                  <Badge variant="success" size="sm">
                    {t("careLine.activeNow", { ns: "common" })}
                  </Badge>
                )}
              </div>
              <span className="h-1.5 w-full rounded-full" style={{ backgroundColor: stop.color, opacity: stop.done ? 0.9 : stop.active ? 0.6 : 0.2 }} />
            </div>
          ))}
        </div>
      </div>

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
        {/* Digital Nexus ID + Scannable QR Pass */}
        <BentoCard tone="hero" className="lg:col-span-5 p-6 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-white">
              <QrCode className="h-5 w-5" aria-hidden="true" />
              <h2 className="text-lg font-bold">{t("patientPortal.nexusCardTitle", { ns: "common" })}</h2>
            </div>
            <Badge variant="neutral" size="sm">NXS-2026-0419</Badge>
          </div>

          <div className="rounded-2xl bg-white/95 p-4 flex items-center gap-4 text-[#14192D]">
            <svg viewBox="0 0 70 70" className="h-20 w-20 shrink-0 rounded-lg border border-[#E2E6F7] p-1" aria-hidden="true">
              {QR_PATTERN.map((row, r) =>
                row.map((cell, c) =>
                  cell ? (
                    <rect key={`${r}-${c}`} x={c * 10} y={r * 10} width="9" height="9" rx="1.5" fill="#14192D" />
                  ) : null
                )
              )}
            </svg>
            <div className="flex flex-col gap-1 min-w-0">
              <span className="text-sm font-bold text-[#12152E]">NXS-2026-0419</span>
              <p className="text-xs text-[#4F5678] leading-relaxed">
                {t("patientPortal.nexusCardHint", { ns: "common" })}
              </p>
            </div>
          </div>
        </BentoCard>

        {/* Daily Dose Tracker */}
        <BentoCard tone="frame" className="lg:col-span-7">
          <div className="pf-glass-inner rounded-[20px] p-5 flex flex-col gap-3 h-full">
            <h2 className="text-lg font-bold text-ink">
              {t("patientPortal.doseTrackerTitle", { ns: "common" })}
            </h2>
            <div className="flex flex-col gap-2">
              {doses.map((dose) => (
                <button
                  key={dose.id}
                  type="button"
                  onClick={() => toggleDose(dose.id)}
                  className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3 text-left transition-colors hover:border-action focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {dose.taken ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0" aria-hidden="true" />
                    ) : (
                      <Clock className="h-5 w-5 text-amber-500 shrink-0" aria-hidden="true" />
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink truncate">{dose.medicine}</p>
                      <p className="text-xs text-ink2">{dose.timing}</p>
                    </div>
                  </div>
                  <Badge variant={dose.taken ? "success" : "urgent"} size="sm">
                    {dose.taken
                      ? t("patientPortal.doseTaken", { ns: "common" })
                      : t("patientPortal.doseDue", { ns: "common" })}
                  </Badge>
                </button>
              ))}
            </div>
          </div>
        </BentoCard>
      </section>

      {/* Released Reports + SHA-256 Seal + MedlinePlus Explain */}
      <Card>
        <CardHeader className="mb-3">
          <CardTitle className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-action" aria-hidden="true" />
            <span>{t("patientPortal.releasedReportsTitle", { ns: "common" })}</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2.5">
          {releasedReports.length === 0 ? (
            <p className="text-sm text-ink2">{t("patientPortal.noReleasedReports", { ns: "common" })}</p>
          ) : (
            releasedReports.map((rep) => {
              const seal = sealStatus[rep.id];
              return (
                <div
                  key={rep.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3"
                >
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <span className="text-sm font-bold text-ink">{rep.testName}</span>
                    <span className="text-xs text-ink2">
                      {rep.rows
                        .map((r) => `${r.analyte}: ${r.value} ${r.unit}${r.referenceRange ? ` (${r.referenceRange})` : ""}`)
                        .join(" · ")}
                    </span>
                    {seal && (
                      <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                        {seal.valid ? t("seal.verified", { ns: "common" }) : t("seal.invalid", { ns: "common" })}
                        {seal.sealCode ? ` · ${seal.sealCode}` : ""}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      leftIcon={<Sparkles className="h-3.5 w-3.5" />}
                      onClick={() => void handleExplainTest(rep)}
                    >
                      {t("seal.explainBtn", { ns: "common" })}
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      leftIcon={<ShieldCheck className="h-3.5 w-3.5" />}
                      loading={verifySealMutation.isPending}
                      onClick={() => void handleVerifySeal(rep.id)}
                    >
                      {t("seal.verifyBtn", { ns: "common" })}
                    </Button>
                    <Badge variant="success" size="sm">{t("released", { ns: "reports" })}</Badge>
                  </div>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      {/* Family Sharing & Who Opened My Records */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
        <Card className="lg:col-span-7">
          <CardHeader className="mb-3">
            <CardTitle className="flex items-center gap-2">
              <Users className="h-4 w-4 text-action" aria-hidden="true" />
              <span>{t("family.title", { ns: "common" })}</span>
            </CardTitle>
            <CardDescription>{t("family.subtitle", { ns: "common" })}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <form onSubmit={(e) => void handleGrantSubmit(e)} className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-end">
              <Input
                label={t("family.caregiverName", { ns: "common" })}
                value={caregiverName}
                onChange={(e) => setCaregiverName(e.target.value)}
              />
              <Input
                label={t("family.relation", { ns: "common" })}
                value={relation}
                onChange={(e) => setRelation(e.target.value)}
              />
              <Input
                type="number"
                label={t("family.durationDays", { ns: "common" })}
                value={durationDays}
                onChange={(e) => setDurationDays(e.target.value)}
              />
              <Button
                type="submit"
                size="sm"
                variant="primary"
                loading={createGrantMutation.isPending}
                leftIcon={<UserPlus className="h-4 w-4" />}
              >
                {t("family.grantBtn", { ns: "common" })}
              </Button>
            </form>

            <div className="flex flex-col gap-2">
              {grants.map((g) => (
                <div
                  key={g.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface px-3.5 py-2.5"
                >
                  <div className="flex flex-col">
                    <span className="text-sm font-semibold text-ink">
                      {g.caregiverName} · {g.relation}
                    </span>
                    <span className="text-xs text-ink2">
                      {g.durationDays} {t("family.durationDays", { ns: "common" })}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={g.revokedAt ? "neutral" : "success"} size="sm">
                      {g.revokedAt
                        ? t("family.revoked", { ns: "common" })
                        : t("family.active", { ns: "common" })}
                    </Badge>
                    {!g.revokedAt && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void revokeGrantMutation.mutateAsync(g.id)}
                      >
                        {t("family.revokeBtn", { ns: "common" })}
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader className="mb-3">
            <CardTitle className="flex items-center gap-2">
              <Eye className="h-4 w-4 text-action" aria-hidden="true" />
              <span>{t("family.accessLogTitle", { ns: "common" })}</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {accessLogs.slice(0, 6).map((entry) => (
              <div
                key={entry.id}
                className="rounded-xl border border-line bg-surface px-3.5 py-2.5 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-ink truncate">{entry.actorLabel}</p>
                  <p className="text-[11px] text-ink2 truncate">{entry.testName}</p>
                </div>
                <span className="text-[11px] text-ink2 whitespace-nowrap">
                  {formatTime(new Date(entry.accessedAt).getTime(), i18n.language)}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      </section>

      {/* Plain-Language MedlinePlus Explanation Dialog */}
      <Dialog
        open={Boolean(explainModal)}
        onClose={() => setExplainModal(null)}
        title={explainModal?.title ?? t("seal.explainTitle", { ns: "common" })}
        closeLabel={t("close", { ns: "common" })}
        size="md"
        footer={
          <Button variant="primary" onClick={() => setExplainModal(null)}>
            {t("done", { ns: "common" })}
          </Button>
        }
      >
        <div className="flex flex-col gap-3">
          <p className="text-sm text-ink leading-relaxed">{explainModal?.summary}</p>
          <p className="text-xs text-ink2">{t("seal.sourceNote", { ns: "common" })}</p>
          {explainModal?.url && (
            <a
              href={explainModal.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-action hover:underline w-fit"
            >
              <span>{t("assistant.readFullPage", { ns: "common" })}</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          )}
        </div>
      </Dialog>
    </div>
  );
}
