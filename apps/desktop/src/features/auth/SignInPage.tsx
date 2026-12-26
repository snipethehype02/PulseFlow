import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "../../lib/useAuth";
import {
  Activity,
  ArrowRight,
  ArrowUp,
  BarChart3,
  Building2,
  ChevronDown,
  ClipboardCheck,
  FlaskConical,
  Globe,
  HeartPulse,
  Lock,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Zap,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  Dialog,
  Input,
  StatusTrack,
  type HandoffStatus,
} from "@virelon/ui";
import {
  LOCALE_META,
  SUPPORTED_LOCALES,
  normalizeLocale,
} from "@virelon/localization";
import {
  FACILITY_OPTIONS,
  useSessionStore,
  type FacilityKey,
  type StaffMember,
} from "../../lib/sessionStore";
import { VirelonMark } from "../../components/brand/VirelonMark";
import { ThemeSwitcher } from "../../components/ui/ThemeSwitcher";
import { runSharedTransition } from "../../lib/viewTransition";
import { isNetworkUnavailableError, mapApiErrorToMessage } from "../../lib/errorMapper";
import type { AppTheme } from "../../app/App";

interface SignInPageProps {
  theme: AppTheme;
  onThemeChange: (theme: AppTheme) => void;
}

const DEV_ROLES: readonly {
  role: "reception" | "doctor" | "laboratory" | "operations";
  Icon: typeof ClipboardCheck;
}[] = [
  { role: "reception", Icon: ClipboardCheck },
  { role: "doctor", Icon: Stethoscope },
  { role: "laboratory", Icon: FlaskConical },
  { role: "operations", Icon: BarChart3 },
];

const SYNTHETIC_SSO_TEST_KEYS: readonly {
  role: StaffMember["role"];
  email: string;
  ssoKey: string;
}[] = [
  { role: "reception", email: "reception@virelon.local", ssoKey: "VF-DEV-REC-01" },
  { role: "doctor", email: "doctor@virelon.local", ssoKey: "VF-DEV-DOC-01" },
  { role: "laboratory", email: "lab@virelon.local", ssoKey: "VF-DEV-LAB-01" },
  { role: "operations", email: "ops@virelon.local", ssoKey: "VF-DEV-OPS-01" },
  { role: "patient_assisted", email: "patient@virelon.local", ssoKey: "VF-DEV-PAT-01" },
];

export function SignInPage({ theme, onThemeChange }: SignInPageProps) {
  const { t, i18n } = useTranslation();
  const { facilityKey, setFacilityKey, setSession } = useSessionStore();
  const { devSignIn: apiDevSignIn, ssoTestSignIn } = useAuth();
  const [email, setEmail] = useState("");
  const [ssoKey, setSsoKey] = useState("");
  const [authTab, setAuthTab] = useState<"sso" | "training">("sso");
  const [ssoDialogOpen, setSsoDialogOpen] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [signInError, setSignInError] = useState<string | null>(null);
  const [ssoError, setSsoError] = useState<string | null>(null);

  const activeFacility =
    FACILITY_OPTIONS.find((f) => f.key === facilityKey) ?? FACILITY_OPTIONS[0];

  function devSignIn(role: StaffMember["role"]) {
    setSigningIn(true);
    setSignInError(null);
    runSharedTransition(async () => {
      const locale = normalizeLocale(i18n.language);
      const displayName = t(`roleNames.${role === "patient_assisted" ? "reception" : role}`);
      const emailAddr = `${role}@dev.local`;
      try {
        await apiDevSignIn({
          role,
          facilityId: activeFacility.id,
          displayName,
          email: emailAddr,
          locale,
        });
      } catch (err) {
        if (isNetworkUnavailableError(err)) {
          setSession({
            staffMember: {
              id: crypto.randomUUID(),
              email: emailAddr,
              displayName,
              organizationId: "00000000-0000-4000-8000-000000000001",
              facilityId: activeFacility.id,
              role,
              preferredLocale: locale,
              mfaEnabled: false,
            },
            expiresAt: new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString(),
          });
        } else {
          setSignInError(mapApiErrorToMessage(err, t));
        }
      } finally {
        setSigningIn(false);
      }
    });
  }

  function handleSsoSubmit(event: FormEvent) {
    event.preventDefault();
    setSsoError(null);
    if (!email.trim() && !ssoKey.trim()) {
      setSsoDialogOpen(true);
      return;
    }

    setSigningIn(true);
    runSharedTransition(async () => {
      const locale = normalizeLocale(i18n.language);
      try {
        await ssoTestSignIn({
          email: email.trim(),
          ssoKey: ssoKey.trim(),
          facilityId: activeFacility.id,
          locale,
        });
      } catch (err) {
        if (isNetworkUnavailableError(err)) {
          const match = SYNTHETIC_SSO_TEST_KEYS.find(
            (a) =>
              a.email.toLowerCase() === email.trim().toLowerCase() &&
              a.ssoKey === ssoKey.trim()
          );
          if (match) {
            setSession({
              staffMember: {
                id: crypto.randomUUID(),
                email: match.email,
                displayName: t(`roleNames.${match.role === "patient_assisted" ? "reception" : match.role}`),
                organizationId: "00000000-0000-4000-8000-000000000001",
                facilityId: activeFacility.id,
                role: match.role,
                preferredLocale: locale,
                mfaEnabled: true,
              },
              expiresAt: new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString(),
            });
          } else {
            setSsoError(t("auth.invalidSsoKey"));
          }
        } else {
          setSsoError(t("auth.invalidSsoKey"));
        }
      } finally {
        setSigningIn(false);
      }
    });
  }

  const statusLabels: Record<HandoffStatus, string> = {
    ordered: t("status.ordered"),
    acknowledged: t("status.acknowledged"),
    started: t("status.started"),
    processed: t("status.processed"),
    verified: t("status.verified"),
    released: t("status.released"),
    cancelled: t("status.cancelled"),
  };

  function scrollToSection(id: string) {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  }

  return (
    <div className="flex flex-1 flex-col pf-canvas-ambient text-ink">
      {/* Sticky Top Glass Chrome */}
      <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b pf-glass-chrome px-4 sm:px-6 py-2.5">
        <div className="flex items-center gap-2.5">
          <VirelonMark size={30} />
          <div className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-lg font-bold tracking-tight text-ink">
              {t("appName")}
            </span>
            <span className="text-xs font-medium text-ink2">
              {t("appSubtitle")}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex flex-wrap items-center gap-1 rounded-md border border-line bg-canvas p-0.5"
            role="group"
            aria-label={t("selectLanguage")}
          >
            <Globe className="ml-2 mr-0.5 h-4 w-4 text-ink2 shrink-0" aria-hidden="true" />
            {SUPPORTED_LOCALES.map((locale) => {
              const selected = i18n.language === locale;
              return (
                <button
                  key={locale}
                  type="button"
                  onClick={() => void i18n.changeLanguage(locale)}
                  aria-pressed={selected}
                  className="min-h-[36px] rounded px-2.5 py-1 text-xs font-semibold transition-colors duration-150 motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
                  style={{
                    backgroundColor: selected ? "var(--pf-action)" : "transparent",
                    color: selected ? "var(--pf-action-fg)" : "var(--pf-ink2)",
                  }}
                >
                  {LOCALE_META[locale].nativeLabel}
                </button>
              );
            })}
          </div>

          <ThemeSwitcher theme={theme} onThemeChange={onThemeChange} />
        </div>
      </header>

      {/* Scrollable Storytelling Canvas */}
      <main id="signin-top" className="flex-1 overflow-y-auto">
        {/* CHAPTER 1: Editorial Hero + Hanging Health Artifacts + Floating Sign-In */}
        <section className="relative mx-auto max-w-6xl px-4 sm:px-6 pt-8 pb-12 sm:pt-12 sm:pb-16">
          {/* Top Status + Brand Story */}
          <div className="flex flex-col items-center text-center gap-3 max-w-2xl mx-auto mb-10">
            <div className="inline-flex items-center gap-2 rounded-full border border-line bg-surface/90 px-3.5 py-1.5 text-xs font-semibold text-ink shadow-sm">
              <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75 motion-reduce:animate-none" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
              </span>
              <span>{t("auth.systemOperational")}</span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-ink leading-tight">
              {t("appName")}
            </h1>
            <p className="text-sm sm:text-base text-ink2 leading-relaxed">
              {t("appTagline")}
            </p>
          </div>

          {/* Hanging Health Artifacts Stage + Central Floating Sign-In */}
          <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            {/* Left Hanging Health Cards (cleanly suspended with pin & thread) */}
            <div className="hidden lg:flex lg:col-span-3 flex-col gap-5 items-center">
              <div className="flex flex-col items-center w-full max-w-[240px]">
                <span className="h-2 w-2 rounded-full bg-action/70" aria-hidden="true" />
                <span className="h-4 w-px bg-line" aria-hidden="true" />
                <div className="w-full -rotate-2 hover:rotate-0 transition-transform duration-300 motion-reduce:transform-none pf-glass-card rounded-2xl p-4 shadow-lg border border-line/80">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span
                      className="inline-flex h-8 w-8 items-center justify-center rounded-xl"
                      style={{ backgroundColor: "var(--pf-action-soft)", color: "var(--pf-action)" }}
                    >
                      <HeartPulse className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <Badge variant="urgent" size="sm">{t("bento.rowStatusActive")}</Badge>
                  </div>
                  <p className="text-xs font-bold text-ink">{t("bento.rowCheckA")}</p>
                  <p className="text-[11px] text-ink2 mt-0.5 leading-relaxed">{t("roleDescriptions.laboratory")}</p>
                </div>
              </div>

              <div className="flex flex-col items-center w-full max-w-[240px]">
                <span className="h-2 w-2 rounded-full bg-action/70" aria-hidden="true" />
                <span className="h-4 w-px bg-line" aria-hidden="true" />
                <div className="w-full rotate-2 hover:rotate-0 transition-transform duration-300 motion-reduce:transform-none pf-glass-card rounded-2xl p-4 shadow-lg border border-line/80">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span
                      className="inline-flex h-8 w-8 items-center justify-center rounded-xl"
                      style={{ backgroundColor: "var(--pf-action-soft)", color: "var(--pf-action)" }}
                    >
                      <Stethoscope className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <Badge variant="success" size="sm">{t("status.verified")}</Badge>
                  </div>
                  <p className="text-xs font-bold text-ink">{t("roles.doctor")}</p>
                  <p className="text-[11px] text-ink2 mt-0.5 leading-relaxed">{t("roleDescriptions.doctor")}</p>
                </div>
              </div>
            </div>

            {/* Centerpiece: Floating Sign-In Card */}
            <div className="lg:col-span-6">
              <Card
                variant="elevated"
                padding="lg"
                className="rounded-[28px] pf-accent-top shadow-2xl"
              >
                <div className="flex flex-col gap-4">
                  {/* Segmented switcher */}
                  <div
                    role="tablist"
                    aria-label={t("auth.ssoTitle")}
                    className="grid grid-cols-2 gap-1.5 rounded-xl border border-line p-1"
                    style={{ backgroundColor: "var(--pf-surface-alt)" }}
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={authTab === "sso"}
                      onClick={() => runSharedTransition(() => setAuthTab("sso"))}
                      className="min-h-[38px] rounded-lg px-3 py-1.5 text-xs sm:text-sm font-semibold transition-all duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
                      style={{
                        backgroundColor: authTab === "sso" ? "var(--pf-action)" : "transparent",
                        color: authTab === "sso" ? "var(--pf-action-fg)" : "var(--pf-ink2)",
                      }}
                    >
                      {t("auth.tabSso")}
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={authTab === "training"}
                      onClick={() => runSharedTransition(() => setAuthTab("training"))}
                      className="min-h-[38px] rounded-lg px-3 py-1.5 text-xs sm:text-sm font-semibold transition-all duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
                      style={{
                        backgroundColor: authTab === "training" ? "var(--pf-action)" : "transparent",
                        color: authTab === "training" ? "var(--pf-action-fg)" : "var(--pf-ink2)",
                      }}
                    >
                      {t("auth.tabTraining")}
                    </button>
                  </div>

                  {signingIn && (
                    <div
                      className="rounded-xl border border-line bg-surface/80 px-3.5 py-2.5 flex items-center gap-3 animate-pulse motion-reduce:animate-none"
                      role="status"
                      aria-live="polite"
                    >
                      <span className="h-2.5 w-2.5 rounded-full bg-action shrink-0" />
                      <span className="text-xs font-medium text-ink2">
                        {t("auth.signingInSkeleton")}
                      </span>
                    </div>
                  )}

                  {authTab === "sso" ? (
                    <form onSubmit={handleSsoSubmit} className="flex flex-col gap-3.5">
                      <div className="flex flex-col gap-0.5">
                        <h2 className="text-xl font-bold text-ink leading-snug">
                          {t("auth.ssoTitle")}
                        </h2>
                        <p className="text-xs sm:text-sm text-ink2 leading-relaxed">
                          {t("auth.ssoDescription")}
                        </p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <Input
                          type="email"
                          label={t("auth.emailLabel")}
                          placeholder={t("auth.emailPlaceholder")}
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          autoComplete="username"
                        />
                        <Input
                          type="text"
                          label={t("auth.ssoKeyLabel")}
                          placeholder={t("auth.ssoKeyPlaceholder")}
                          value={ssoKey}
                          onChange={(e) => setSsoKey(e.target.value)}
                          autoComplete="off"
                        />
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <span className="text-[11px] font-medium text-ink2">
                          {t("auth.ssoTestHint")}
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {SYNTHETIC_SSO_TEST_KEYS.map((acc) => {
                            const selected = email === acc.email && ssoKey === acc.ssoKey;
                            return (
                              <button
                                key={acc.ssoKey}
                                type="button"
                                onClick={() => {
                                  setEmail(acc.email);
                                  setSsoKey(acc.ssoKey);
                                  setSsoError(null);
                                }}
                                title={`${acc.email} · ${acc.ssoKey}`}
                                className="rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-action"
                                style={{
                                  borderColor: selected ? "var(--pf-action)" : "var(--pf-line)",
                                  backgroundColor: selected ? "var(--pf-action-soft)" : "var(--pf-surface)",
                                  color: selected ? "var(--pf-action)" : "var(--pf-ink)",
                                }}
                              >
                                {t(`roles.${acc.role}`)}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <label
                          htmlFor="signin-facility"
                          className="text-sm font-medium text-ink leading-snug"
                        >
                          {t("facility")}
                        </label>
                        <div className="relative flex items-center">
                          <Building2
                            className="pointer-events-none absolute left-3 h-4 w-4 text-ink2"
                            aria-hidden="true"
                          />
                          <select
                            id="signin-facility"
                            value={facilityKey}
                            onChange={(e) => setFacilityKey(e.target.value as FacilityKey)}
                            className="w-full min-h-[42px] rounded-md border border-line bg-surface pl-10 pr-3 py-2 text-base text-ink hover:border-action focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action cursor-pointer"
                          >
                            {FACILITY_OPTIONS.map((f) => (
                              <option key={f.key} value={f.key} className="bg-surface text-ink">
                                {t(`facilities.${f.key}`)}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="min-h-[18px]">
                        {ssoError && (
                          <p className="text-xs text-red-600 font-medium" role="alert">
                            {ssoError}
                          </p>
                        )}
                      </div>

                      <Button
                        type="submit"
                        variant="primary"
                        size="lg"
                        fullWidth
                        loading={signingIn}
                        leftIcon={<Lock className="h-4 w-4" />}
                        rightIcon={<ArrowRight className="h-4 w-4" />}
                      >
                        {t("auth.ssoButton")}
                      </Button>
                    </form>
                  ) : (
                    <div className="flex flex-col gap-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Badge variant="urgent" size="sm">
                          {t("auth.devModeBadge")}
                        </Badge>
                      </div>
                      <p className="text-xs text-ink2 leading-relaxed">
                        {t("auth.devModeHint")}
                      </p>

                      <div className="min-h-[18px]">
                        {signInError && (
                          <p className="text-xs text-red-600 font-medium" role="alert">
                            {signInError}
                          </p>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {DEV_ROLES.map(({ role, Icon }) => (
                          <button
                            key={role}
                            type="button"
                            onClick={() => devSignIn(role)}
                            disabled={signingIn}
                            className="group flex items-start gap-3 rounded-xl border border-line bg-surface p-3.5 min-h-[72px] text-left transition-all duration-150 motion-reduce:transition-none hover:border-action hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            <span
                              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg mt-0.5"
                              style={{ backgroundColor: "var(--pf-action-soft)", color: "var(--pf-action)" }}
                            >
                              <Icon className="h-4 w-4" aria-hidden="true" />
                            </span>
                            <span className="flex flex-col gap-0.5 min-w-0">
                              <span className="text-sm font-semibold text-ink break-words leading-snug">
                                {t(`roles.${role}`)}
                              </span>
                              <span className="text-xs text-ink2 break-words leading-snug">
                                {t(`roleDescriptions.${role}`)}
                              </span>
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <p className="text-center text-[11px] text-ink2 pt-2 border-t border-line/70">
                    {t("auth.auditReminder")} · {t("auth.securityNote")}
                  </p>
                </div>
              </Card>
            </div>

            {/* Right Hanging Health Cards (cleanly suspended with pin & thread) */}
            <div className="hidden lg:flex lg:col-span-3 flex-col gap-5 items-center">
              <div className="flex flex-col items-center w-full max-w-[240px]">
                <span className="h-2 w-2 rounded-full bg-action/70" aria-hidden="true" />
                <span className="h-4 w-px bg-line" aria-hidden="true" />
                <div className="w-full rotate-2 hover:rotate-0 transition-transform duration-300 motion-reduce:transform-none pf-glass-card rounded-2xl p-4 shadow-lg border border-line/80">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span
                      className="inline-flex h-8 w-8 items-center justify-center rounded-xl"
                      style={{ backgroundColor: "var(--pf-action-soft)", color: "var(--pf-action)" }}
                    >
                      <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <Badge variant="action" size="sm">{t("status.checked_in")}</Badge>
                  </div>
                  <p className="text-xs font-bold text-ink">{t("roles.reception")}</p>
                  <p className="text-[11px] text-ink2 mt-0.5 leading-relaxed">{t("roleDescriptions.reception")}</p>
                </div>
              </div>

              <div className="flex flex-col items-center w-full max-w-[240px]">
                <span className="h-2 w-2 rounded-full bg-action/70" aria-hidden="true" />
                <span className="h-4 w-px bg-line" aria-hidden="true" />
                <div className="w-full -rotate-2 hover:rotate-0 transition-transform duration-300 motion-reduce:transform-none pf-glass-card rounded-2xl p-4 shadow-lg border border-line/80">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span
                      className="inline-flex h-8 w-8 items-center justify-center rounded-xl"
                      style={{ backgroundColor: "var(--pf-action-soft)", color: "var(--pf-action)" }}
                    >
                      <Sparkles className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <Badge variant="neutral" size="sm">MedlinePlus</Badge>
                  </div>
                  <p className="text-xs font-bold text-ink">{t("assistant.title")}</p>
                  <p className="text-[11px] text-ink2 mt-0.5 leading-relaxed">{t("assistant.subtitle")}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Responsive hanging cards row for narrower windows (< lg) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 lg:hidden mt-6">
            <div className="pf-glass-card rounded-2xl p-4 border border-line/80 flex items-start gap-3">
              <HeartPulse className="h-5 w-5 text-action shrink-0 mt-0.5" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-xs font-bold text-ink">{t("bento.rowCheckA")}</p>
                <p className="text-[11px] text-ink2 mt-0.5">{t("roleDescriptions.laboratory")}</p>
              </div>
            </div>
            <div className="pf-glass-card rounded-2xl p-4 border border-line/80 flex items-start gap-3">
              <Sparkles className="h-5 w-5 text-action shrink-0 mt-0.5" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-xs font-bold text-ink">{t("assistant.title")}</p>
                <p className="text-[11px] text-ink2 mt-0.5">{t("assistant.subtitle")}</p>
              </div>
            </div>
          </div>

          {/* Scroll cue into storytelling chapters */}
          <div className="mt-10 flex justify-center">
            <button
              type="button"
              onClick={() => scrollToSection("story-flow")}
              className="inline-flex items-center gap-2 rounded-full border border-line bg-surface/80 px-4 py-2 text-xs font-semibold text-ink2 hover:text-ink hover:border-action transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
            >
              <span>{t("auth.featureTrack")}</span>
              <ChevronDown className="h-4 w-4 animate-bounce motion-reduce:animate-none" aria-hidden="true" />
            </button>
          </div>
        </section>

        {/* CHAPTER 2: Storytelling Handoff Ribbon */}
        <section
          id="story-flow"
          className="mx-auto max-w-5xl px-4 sm:px-6 py-10 border-t border-line/60"
        >
          <div className="flex flex-col items-center text-center gap-2 mb-6">
            <Badge variant="action" size="sm">{t("auth.previewTrackLabel")}</Badge>
            <h2 className="text-2xl font-bold text-ink">{t("auth.featureTrack")}</h2>
            <p className="text-sm text-ink2 max-w-xl">{t("auth.featureTrackDesc")}</p>
          </div>

          <div className="pf-bento-frame rounded-[24px] p-3">
            <div className="pf-glass-inner rounded-[18px] p-5 sm:p-6">
              <StatusTrack
                currentStatus="processed"
                labels={statusLabels}
                ariaLabel={t("trackState.ariaLabel")}
                stateLabels={{
                  completed: t("trackState.completed"),
                  current: t("trackState.current"),
                  pending: t("trackState.pending"),
                }}
              />
            </div>
          </div>
        </section>

        {/* CHAPTER 3: Staggered Hanging Architecture Pillars (Secure, Fast, Reliable) */}
        <section className="mx-auto max-w-5xl px-4 sm:px-6 py-10 pb-14">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-start">
            <div className="pf-glass-card rounded-2xl p-5 border border-line/80 md:-rotate-1 hover:rotate-0 transition-transform duration-200 motion-reduce:transform-none flex flex-col gap-2.5">
              <span
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl"
                style={{ backgroundColor: "var(--pf-action-soft)", color: "var(--pf-action)" }}
              >
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              </span>
              <h3 className="text-base font-bold text-ink">{t("auth.pillarSecureTitle")}</h3>
              <p className="text-xs sm:text-sm text-ink2 leading-relaxed">{t("auth.pillarSecureDesc")}</p>
            </div>

            <div className="pf-glass-card rounded-2xl p-5 border border-line/80 md:translate-y-4 hover:translate-y-2 transition-transform duration-200 motion-reduce:transform-none flex flex-col gap-2.5">
              <span
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl"
                style={{ backgroundColor: "var(--pf-action-soft)", color: "var(--pf-action)" }}
              >
                <Zap className="h-5 w-5" aria-hidden="true" />
              </span>
              <h3 className="text-base font-bold text-ink">{t("auth.pillarFastTitle")}</h3>
              <p className="text-xs sm:text-sm text-ink2 leading-relaxed">{t("auth.pillarFastDesc")}</p>
            </div>

            <div className="pf-glass-card rounded-2xl p-5 border border-line/80 md:rotate-1 hover:rotate-0 transition-transform duration-200 motion-reduce:transform-none flex flex-col gap-2.5">
              <span
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl"
                style={{ backgroundColor: "var(--pf-action-soft)", color: "var(--pf-action)" }}
              >
                <Activity className="h-5 w-5" aria-hidden="true" />
              </span>
              <h3 className="text-base font-bold text-ink">{t("auth.pillarReliableTitle")}</h3>
              <p className="text-xs sm:text-sm text-ink2 leading-relaxed">{t("auth.pillarReliableDesc")}</p>
            </div>
          </div>

          <div className="mt-10 flex justify-center">
            <Button
              variant="outline"
              size="sm"
              leftIcon={<ArrowUp className="h-4 w-4" />}
              onClick={() => scrollToSection("signin-top")}
            >
              {t("auth.ssoTitle")}
            </Button>
          </div>
        </section>
      </main>

      <Dialog
        open={ssoDialogOpen}
        onClose={() => setSsoDialogOpen(false)}
        title={t("auth.ssoNoticeTitle")}
        closeLabel={t("close")}
        footer={
          <Button variant="primary" onClick={() => setSsoDialogOpen(false)}>
            {t("done")}
          </Button>
        }
      >
        <p className="text-sm text-ink leading-relaxed">
          {t("auth.ssoNoticeBody")}
        </p>
      </Dialog>
    </div>
  );
}
