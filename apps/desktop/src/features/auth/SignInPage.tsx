import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "../../lib/useAuth";
import {
  ArrowRight,
  BarChart3,
  Building2,
  ClipboardCheck,
  FlaskConical,
  Globe,
  Lock,
  Stethoscope,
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

export function SignInPage({ theme, onThemeChange }: SignInPageProps) {
  const { t, i18n } = useTranslation();
  const { facilityKey, setFacilityKey, setSession } = useSessionStore();
  const { devSignIn: apiDevSignIn } = useAuth();
  const [email, setEmail] = useState("");
  const [ssoDialogOpen, setSsoDialogOpen] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [signInError, setSignInError] = useState<string | null>(null);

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
          // Fallback to local synthetic training session when API server is not running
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
    setSsoDialogOpen(true);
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

  return (
    <div className="flex flex-1 flex-col pf-canvas-ambient text-ink">
      {/* Top utility strip: language & theme */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b pf-glass-chrome px-4 sm:px-6 py-2.5">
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
          {/* Language switcher buttons */}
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

          {/* Theme switcher with dynamic color swatches */}
          <ThemeSwitcher theme={theme} onThemeChange={onThemeChange} />
        </div>
      </header>

      {/* Main two-panel sign-in canvas */}
      <main className="flex flex-1 items-center justify-center p-4 sm:p-6 lg:p-10">
        <div className="grid w-full max-w-5xl grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Brand & workflow overview panel */}
          <section className="lg:col-span-6 pf-bento-card pf-bento-frame p-3.5 sm:p-4 flex flex-col">
            <div className="pf-glass-inner rounded-[22px] p-5 sm:p-7 flex flex-1 flex-col justify-between gap-6">
            <div className="flex flex-col gap-4">
              <div className="flex items-center gap-3">
                <VirelonMark size={44} />
                <div>
                  <h1 className="text-3xl font-bold tracking-tight text-ink leading-tight">
                    {t("appName")}
                  </h1>
                  <p className="text-sm font-medium text-action">
                    {t("appSubtitle")}
                  </p>
                </div>
              </div>

              <p className="text-base text-ink2 leading-relaxed">
                {t("appTagline")}
              </p>

              {/* Migaru-inspired unified chronological handoff timeline */}
              <div className="relative flex flex-col gap-3 pt-2 pl-4 before:absolute before:left-[17px] before:top-5 before:bottom-5 before:w-px before:bg-line">
                <div className="relative flex items-start gap-3">
                  <span
                    className="relative z-10 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line"
                    style={{ backgroundColor: "var(--pf-action-soft)", color: "var(--pf-action)" }}
                  >
                    <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="flex-1 rounded-xl border border-line bg-surface px-3.5 py-2.5 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <h2 className="text-sm font-semibold text-ink">{t("roles.reception")}</h2>
                      <Badge variant="action" size="sm">{t("status.checked_in")}</Badge>
                    </div>
                    <p className="text-xs text-ink2 leading-relaxed mt-0.5">{t("roleDescriptions.reception")}</p>
                  </div>
                </div>

                <div className="relative flex items-start gap-3">
                  <span
                    className="relative z-10 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line"
                    style={{ backgroundColor: "var(--pf-action-soft)", color: "var(--pf-action)" }}
                  >
                    <FlaskConical className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="flex-1 rounded-xl border border-line bg-surface px-3.5 py-2.5 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <h2 className="text-sm font-semibold text-ink">{t("roles.laboratory")}</h2>
                      <Badge variant="urgent" size="sm">{t("status.started")}</Badge>
                    </div>
                    <p className="text-xs text-ink2 leading-relaxed mt-0.5">{t("roleDescriptions.laboratory")}</p>
                  </div>
                </div>

                <div className="relative flex items-start gap-3">
                  <span
                    className="relative z-10 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line"
                    style={{ backgroundColor: "var(--pf-action-soft)", color: "var(--pf-action)" }}
                  >
                    <Stethoscope className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="flex-1 rounded-xl border border-line bg-surface px-3.5 py-2.5 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <h2 className="text-sm font-semibold text-ink">{t("roles.doctor")}</h2>
                      <Badge variant="success" size="sm">{t("status.verified")}</Badge>
                    </div>
                    <p className="text-xs text-ink2 leading-relaxed mt-0.5">{t("roleDescriptions.doctor")}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Subtle Handoff Track preview */}
            <div
              className="flex flex-col gap-2.5 rounded-2xl border border-line p-4"
              style={{ backgroundColor: "var(--pf-surface-alt)" }}
            >
              <span className="text-xs font-semibold text-ink2">
                {t("auth.previewTrackLabel")}
              </span>
              <StatusTrack
                currentStatus="processed"
                labels={statusLabels}
                ariaLabel={t("trackState.ariaLabel")}
                stateLabels={{
                  completed: t("trackState.completed"),
                  current: t("trackState.current"),
                  pending: t("trackState.pending"),
                }}
                variant="compact"
              />
            </div>
            </div>
          </section>

          {/* Sign-In action panel */}
          <Card variant="elevated" padding="lg" className="lg:col-span-6 flex flex-col justify-between gap-5 rounded-[26px] pf-accent-top">
            {/* Production SSO form */}
            <form onSubmit={handleSsoSubmit} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1">
                <h2 className="text-xl font-bold text-ink leading-snug">
                  {t("auth.ssoTitle")}
                </h2>
                <p className="text-sm text-ink2 leading-relaxed">
                  {t("auth.ssoDescription")}
                </p>
              </div>

              <Input
                type="email"
                label={t("auth.emailLabel")}
                placeholder={t("auth.emailPlaceholder")}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="username"
              />

              {/* Facility selector */}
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

              <Button
                type="submit"
                variant="primary"
                size="lg"
                fullWidth
                leftIcon={<Lock className="h-4 w-4" />}
                rightIcon={<ArrowRight className="h-4 w-4" />}
              >
                {t("auth.ssoButton")}
              </Button>
            </form>

            {/* Divider */}
            <div className="relative flex items-center gap-3">
              <div className="h-px flex-1 bg-line" aria-hidden="true" />
              <span className="text-xs font-medium text-ink2 text-center">
                {t("auth.dividerOr")}
              </span>
              <div className="h-px flex-1 bg-line" aria-hidden="true" />
            </div>

            {/* Dev / Training role picker */}
            <div
              className="flex flex-col gap-3 rounded-lg border border-line p-4"
              style={{ backgroundColor: "var(--pf-surface-alt)" }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Badge variant="urgent" size="sm">
                  {t("auth.devModeBadge")}
                </Badge>
              </div>
              <p className="text-xs text-ink2 leading-relaxed">
                {t("auth.devModeHint")}
              </p>

              {signInError && (
                <p className="text-xs text-red-600 font-medium" role="alert">
                  {signInError}
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {DEV_ROLES.map(({ role, Icon }) => (
                  <button
                    key={role}
                    type="button"
                    onClick={() => devSignIn(role)}
                    disabled={signingIn}
                    className="group flex items-start gap-2.5 rounded-md border border-line bg-surface p-3 min-h-[48px] text-left transition-colors duration-150 motion-reduce:transition-none hover:border-action focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <span
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md mt-0.5"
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

            <div className="flex flex-col gap-1 text-center text-xs text-ink2 leading-relaxed">
              <p>{t("auth.productionNote")}</p>
              <p>{t("auth.securityNote")}</p>
            </div>
          </Card>
        </div>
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
