import { useRef, useState, type ChangeEvent } from "react";
import { useTranslation } from "react-i18next";
import {
  AlertTriangle,
  CheckCircle2,
  FileSearch,
  FileUp,
  HeartHandshake,
  Loader2,
  Pill,
  Upload,
} from "lucide-react";
import { Badge, Button, Dialog } from "@virelon/ui";
import { apiClient } from "../../lib/apiClient";
import { getAccessToken } from "../../lib/useAuth";
import { mapApiErrorToMessage } from "../../lib/errorMapper";

type Severity = "critical" | "moderate" | "normal";

interface SummaryFinding {
  label: string;
  observed: string;
  severity: Severity;
  explanation: string;
}

interface DocumentSummaryResponse {
  fileName: string;
  severity: Severity;
  headline: string;
  plainSummary: string;
  findings: SummaryFinding[];
  medications: string[];
  smallActions: string[];
  disclaimer: string;
}

const SEVERITY_VARIANT: Record<Severity, "emergency" | "urgent" | "success"> = {
  critical: "emergency",
  moderate: "urgent",
  normal: "success",
};

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("FILE_READ_FAILED"));
    reader.readAsDataURL(file);
  });
}

export function DocumentSummarizer() {
  const { t, i18n } = useTranslation("common");
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DocumentSummaryResponse | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setError(null);
    setLoading(true);
    try {
      const contentBase64 = await readFileAsBase64(file);
      const token = getAccessToken() ?? undefined;
      const summary = await apiClient.post<DocumentSummaryResponse>(
        "/doc-summary/analyze",
        {
          fileName: file.name,
          mimeType: file.type,
          contentBase64,
          locale:
            i18n.language === "gu-IN" || i18n.language === "hi-IN"
              ? i18n.language
              : "en-IN",
        },
        token,
        { signal: AbortSignal.timeout(30_000) }
      );
      setResult(summary);
    } catch (err) {
      setError(mapApiErrorToMessage(err, t));
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      {/* Separate floating icon button (isolated from Health Guide chatbot) */}
      <div className="fixed bottom-20 right-5 z-40">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={t("docSummary.fabLabel")}
          className="inline-flex items-center gap-2 rounded-full border border-line bg-surface/95 px-4 py-2.5 text-sm font-semibold text-ink shadow-lg backdrop-blur-md transition-transform duration-150 hover:scale-[1.03] hover:border-action active:scale-[0.98] motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
        >
          <FileSearch className="h-4 w-4 text-action shrink-0" aria-hidden="true" />
          <span>{t("docSummary.fabLabel")}</span>
        </button>
      </div>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={t("docSummary.title")}
        description={t("docSummary.subtitle")}
        closeLabel={t("close")}
        size="lg"
        footer={
          <div className="flex flex-wrap items-center justify-end gap-2 w-full">
            {result && (
              <Button
                variant="outline"
                onClick={() => {
                  setResult(null);
                  setError(null);
                }}
              >
                {t("docSummary.tryAnother")}
              </Button>
            )}
            <Button variant="primary" onClick={() => setOpen(false)}>
              {t("done")}
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-4">
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.txt,.csv,.json,.png,.jpg,.jpeg,.webp"
            onChange={(e) => void handleFileChange(e)}
            className="sr-only"
            aria-label={t("docSummary.uploadLabel")}
          />

          {!result && (
            <button
              type="button"
              disabled={loading}
              onClick={() => fileInputRef.current?.click()}
              className="flex flex-col items-center justify-center gap-2.5 rounded-2xl border-2 border-dashed border-line bg-surface-alt px-6 py-8 text-center transition-colors hover:border-action focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action disabled:opacity-60"
            >
              {loading ? (
                <Loader2 className="h-8 w-8 text-action animate-spin motion-reduce:animate-none" aria-hidden="true" />
              ) : (
                <FileUp className="h-8 w-8 text-action" aria-hidden="true" />
              )}
              <span className="text-sm font-semibold text-ink">
                {loading ? t("docSummary.analyzing") : t("docSummary.uploadLabel")}
              </span>
              <span className="text-xs text-ink2">{t("docSummary.uploadHint")}</span>
              {!loading && (
                <span className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-action px-3.5 py-1.5 text-xs font-semibold text-action-fg">
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t("docSummary.fabLabel")}</span>
                </span>
              )}
            </button>
          )}

          {error && (
            <div
              className="rounded-xl border border-red-400/60 bg-red-50/90 dark:bg-red-950/30 px-4 py-3 text-xs font-medium text-red-700 dark:text-red-300"
              role="alert"
            >
              {error}
            </div>
          )}

          {result && (
            <div className="flex flex-col gap-4">
              {/* Overall Severity + Headline */}
              <div className="rounded-2xl border border-line bg-surface p-4 flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-ink2 truncate max-w-[260px]">
                    {result.fileName}
                  </span>
                  <Badge variant={SEVERITY_VARIANT[result.severity]} size="md">
                    {result.severity === "critical" ? (
                      <AlertTriangle className="h-3.5 w-3.5 mr-1 inline" aria-hidden="true" />
                    ) : (
                      <CheckCircle2 className="h-3.5 w-3.5 mr-1 inline" aria-hidden="true" />
                    )}
                    {t("docSummary.severityLabel")}: {t(`docSummary.severity.${result.severity}`)}
                  </Badge>
                </div>
                <h3 className="text-base font-bold text-ink">{result.headline}</h3>
                <p className="text-sm text-ink2 leading-relaxed">{result.plainSummary}</p>
              </div>

              {/* Key Findings */}
              {result.findings.length > 0 && (
                <div className="flex flex-col gap-2">
                  <h4 className="text-xs font-bold uppercase tracking-wide text-ink2">
                    {t("docSummary.findingsTitle")}
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {result.findings.map((f) => (
                      <div
                        key={`${f.label}-${f.observed}`}
                        className="rounded-xl border border-line bg-surface p-3 flex flex-col gap-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-ink">{f.label}</span>
                          <Badge variant={SEVERITY_VARIANT[f.severity]} size="sm">
                            {t(`docSummary.severity.${f.severity}`)}
                          </Badge>
                        </div>
                        <span className="text-sm font-semibold text-action">{f.observed}</span>
                        <p className="text-xs text-ink2 leading-relaxed">{f.explanation}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Medications */}
              {result.medications.length > 0 && (
                <div className="flex flex-col gap-2">
                  <h4 className="text-xs font-bold uppercase tracking-wide text-ink2 flex items-center gap-1.5">
                    <Pill className="h-3.5 w-3.5 text-action" aria-hidden="true" />
                    <span>{t("docSummary.medicationsTitle")}</span>
                  </h4>
                  <ul className="flex flex-col gap-1.5">
                    {result.medications.map((m) => (
                      <li
                        key={m}
                        className="rounded-xl border border-line bg-surface px-3 py-2 text-xs text-ink leading-relaxed"
                      >
                        {m}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Small Practical Health Actions */}
              <div className="rounded-2xl border border-line bg-surface-alt p-4 flex flex-col gap-2">
                <h4 className="text-xs font-bold uppercase tracking-wide text-ink flex items-center gap-1.5">
                  <HeartHandshake className="h-4 w-4 text-action" aria-hidden="true" />
                  <span>{t("docSummary.actionsTitle")}</span>
                </h4>
                <ul className="flex flex-col gap-1.5 list-disc pl-4 text-xs sm:text-sm text-ink2 leading-relaxed">
                  {result.smallActions.map((tip) => (
                    <li key={tip}>{tip}</li>
                  ))}
                </ul>
              </div>

              <p className="text-[11px] text-ink2 text-center">{result.disclaimer}</p>
            </div>
          )}
        </div>
      </Dialog>
    </>
  );
}
