import { useEffect, useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import {
  AlertTriangle,
  ExternalLink,
  MessageCircleHeart,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { Badge, Button } from "@virelon/ui";
import {
  answerPatientQuestion,
  type AssistantReply,
} from "../../lib/patientAssistant";
import { useReports } from "../../lib/queries/reports";

interface PatientHealthGuideProps {
  facilityId: string;
}

interface ChatMessage {
  id: string;
  sender: "user" | "bot";
  text: string;
  reply?: AssistantReply;
}

const CHIP_KEYS = [
  "headache",
  "fever",
  "cbc",
  "bmp",
  "cholesterol",
  "hba1c",
  "lft",
  "myResult",
  "advice",
  "emergency",
] as const;

export function PatientHealthGuide({ facilityId }: PatientHealthGuideProps) {
  const { t, i18n } = useTranslation(["common", "reports"]);
  const reportsQuery = useReports(facilityId);
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      inputRef.current?.focus();
    }
  }, [open]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, busy, open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  async function submitQuestion(rawQuestion: string) {
    const q = rawQuestion.trim();
    if (!q || busy) return;

    const userMsg: ChatMessage = {
      id: crypto.randomUUID(),
      sender: "user",
      text: q,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setBusy(true);

    try {
      const reply = await answerPatientQuestion({
        question: q,
        uiLocale: i18n.language,
        t,
        reports: reportsQuery.data?.items ?? [],
      });
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          sender: "bot",
          text: reply.text,
          reply,
        },
      ]);
    } finally {
      setBusy(false);
    }
  }

  function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    void submitQuestion(input);
  }

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end gap-3">
      {open && (
        <section
          aria-label={t("assistant.title", { ns: "common" })}
          className="pf-bento-frame w-[min(420px,calc(100vw-2rem))] max-h-[min(620px,calc(100vh-6rem))] rounded-[26px] p-2.5 shadow-2xl flex flex-col"
        >
          <div className="pf-glass-inner rounded-[20px] flex flex-col overflow-hidden max-h-[min(600px,calc(100vh-7rem))]">
            {/* Header */}
            <div className="flex items-start justify-between gap-3 border-b border-line px-4 py-3.5 bg-surface/80">
              <div className="flex items-start gap-2.5 min-w-0">
                <span
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                  style={{
                    backgroundColor: "var(--pf-action)",
                    color: "var(--pf-action-fg)",
                  }}
                >
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="flex flex-col gap-0.5 min-w-0">
                  <h2 className="text-sm font-bold text-ink leading-snug">
                    {t("assistant.title", { ns: "common" })}
                  </h2>
                  <p className="text-xs text-ink2 leading-snug">
                    {t("assistant.subtitle", { ns: "common" })}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {messages.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setMessages([])}
                    title={t("assistant.clearChat", { ns: "common" })}
                    aria-label={t("assistant.clearChat", { ns: "common" })}
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink2 hover:bg-surface hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label={t("close", { ns: "common" })}
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink2 hover:bg-surface hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Privacy guarantee bar */}
            <div className="flex items-center gap-1.5 border-b border-line px-4 py-1.5 text-[11px] font-medium text-ink2 bg-canvas/70">
              <ShieldCheck className="h-3.5 w-3.5 text-action shrink-0" aria-hidden="true" />
              <span className="truncate">{t("assistant.privacyBadge", { ns: "common" })}</span>
            </div>

            {/* Messages */}
            <div
              ref={scrollRef}
              className="flex-1 overflow-y-auto px-4 py-3.5 flex flex-col gap-3 min-h-[200px]"
            >
              {/* Welcome bubble */}
              <div className="self-start max-w-[90%] rounded-2xl rounded-tl-sm border border-line bg-surface px-3.5 py-2.5 text-xs sm:text-sm text-ink leading-relaxed shadow-sm">
                {t("assistant.welcome", { ns: "common" })}
              </div>

              {messages.map((m) =>
                m.sender === "user" ? (
                  <div
                    key={m.id}
                    className="self-end max-w-[85%] rounded-2xl rounded-tr-sm px-3.5 py-2.5 text-xs sm:text-sm font-medium leading-relaxed shadow-sm"
                    style={{
                      backgroundColor: "var(--pf-action)",
                      color: "var(--pf-action-fg)",
                    }}
                  >
                    {m.text}
                  </div>
                ) : (
                  <div
                    key={m.id}
                    className={
                      m.reply?.kind === "emergency"
                        ? "self-start max-w-[92%] rounded-2xl rounded-tl-sm border-2 border-red-500/70 bg-red-50/90 dark:bg-red-950/40 px-3.5 py-3 text-xs sm:text-sm text-ink leading-relaxed shadow-sm flex flex-col gap-2"
                        : "self-start max-w-[92%] rounded-2xl rounded-tl-sm border border-line bg-surface px-3.5 py-3 text-xs sm:text-sm text-ink leading-relaxed shadow-sm flex flex-col gap-2"
                    }
                  >
                    {m.reply?.title && (
                      <div className="flex items-center gap-1.5 font-bold text-ink">
                        {m.reply.kind === "emergency" && (
                          <AlertTriangle className="h-4 w-4 text-red-600 shrink-0" aria-hidden="true" />
                        )}
                        <span>{m.reply.title}</span>
                      </div>
                    )}

                    <p className="leading-relaxed">{m.text}</p>

                    {m.reply?.offlineNote && (
                      <Badge variant="neutral" size="sm">
                        {m.reply.offlineNote}
                      </Badge>
                    )}

                    {m.reply?.attribution && (
                      <div className="pt-1.5 border-t border-line/70 flex flex-col gap-1 text-[11px] text-ink2">
                        <span>{m.reply.attribution}</span>
                        {m.reply.linkUrl && (
                          <a
                            href={m.reply.linkUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-action hover:underline w-fit"
                          >
                            <span>{m.reply.linkLabel}</span>
                            <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    )}

                    {m.reply?.followUps && m.reply.followUps.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {m.reply.followUps.map((fq) => (
                          <button
                            key={fq}
                            type="button"
                            disabled={busy}
                            onClick={() => void submitQuestion(fq)}
                            className="rounded-full border border-line bg-canvas px-2.5 py-1 text-[11px] font-medium text-action hover:border-action hover:bg-action-soft transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-action disabled:opacity-50"
                          >
                            {fq}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )
              )}

              {busy && (
                <div className="self-start rounded-2xl rounded-tl-sm border border-line bg-surface px-3.5 py-2 text-xs text-ink2">
                  {t("assistant.typing", { ns: "common" })}
                </div>
              )}
            </div>

            {/* Quick question chips */}
            <div className="border-t border-line px-3.5 py-2 flex flex-wrap gap-1.5 bg-canvas/50">
              {CHIP_KEYS.map((key) => {
                const label = t(`assistant.chips.${key}`, { ns: "common" });
                return (
                  <button
                    key={key}
                    type="button"
                    disabled={busy}
                    onClick={() => void submitQuestion(label)}
                    className="rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] font-medium text-ink hover:border-action hover:text-action transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-action disabled:opacity-50"
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            {/* Input bar */}
            <form
              onSubmit={handleFormSubmit}
              className="border-t border-line px-3 py-2.5 flex items-center gap-2 bg-surface"
            >
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={t("assistant.inputPlaceholder", { ns: "common" })}
                aria-label={t("assistant.inputPlaceholder", { ns: "common" })}
                className="flex-1 min-w-0 rounded-xl border border-line bg-canvas px-3 py-2 text-sm text-ink placeholder:text-ink2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-action"
              />
              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={busy || !input.trim()}
                leftIcon={<Send className="h-3.5 w-3.5" />}
              >
                {t("assistant.send", { ns: "common" })}
              </Button>
            </form>
          </div>
        </section>
      )}

      {/* Floating launcher button */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={t("assistant.fabLabel", { ns: "common" })}
        className="inline-flex items-center gap-2 rounded-full px-4 py-3 text-sm font-semibold shadow-lg transition-transform duration-150 hover:scale-[1.03] active:scale-[0.98] motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
        style={{
          backgroundColor: "var(--pf-action)",
          color: "var(--pf-action-fg)",
          boxShadow: "0 12px 30px -8px rgb(20 22 90 / 0.40)",
        }}
      >
        <MessageCircleHeart className="h-5 w-5 shrink-0" aria-hidden="true" />
        <span>{t("assistant.fabLabel", { ns: "common" })}</span>
      </button>
    </div>
  );
}
