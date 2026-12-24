import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import {
  ArrowRight,
  BarChart3,
  Building2,
  ClipboardCheck,
  FlaskConical,
  Globe,
  Languages,
  Lock,
  Palette,
  ShieldCheck,
  Stethoscope,
  Workflow,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  Dialog,
  Input,
  StatusTrack,
  type HandoffStatus,
} from "@pulseflow/ui";
import {
  LOCALE_META,
  SUPPORTED_LOCALES,
  normalizeLocale,
} from "@pulseflow/localization";
import {
  FACILITY_OPTIONS,
  useSessionStore,
  type FacilityKey,
  type StaffMember,
} from "../../lib/sessionStore";
import { PulseFlowMark } from "../../components/brand/PulseFlowMark";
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
  const [email, setEmail] = useState("");
  const [ssoDialogOpen, setSsoDialogOpen] = useState(false);

  const activeFacility =
    FACILITY_OPTIONS.find((f) => f.key === facilityKey) ?? FACILITY_OPTIONS[0];

  function devSignIn(role: StaffMember["role"]) {
    const mockMember: StaffMember = {
      id: crypto.randomUUID(),
      email: `${role}@demo.local`,
      displayName: t(`roleNames.${role === "patient_assisted" ? "reception" : role}`),
      organizationId: "00000000-0000-4000-8000-000000000001",
      facilityId: activeFacility.id,
      role,
      preferredLocale: normalizeLocale(i18n.language),
      mfaEnabled: false,
    };
    setSession({
      staffMember: mockMember,
      expiresAt: new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString(),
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
    <div className="flex flex-1 flex-col bg-canvas text-ink">
      {/* Top utility strip: language & theme */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-surface px-4 sm:px-6 py-2.5">
        <div className="flex items-center gap-2.5">
          <PulseFlowMark size={30} />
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

          {/* Theme selector */}
          <label className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 min-h-[40px] text-sm text-ink hover:border-action focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-action">
            <Palette className="h-4 w-4 shrink-0 text-ink2" aria-hidden="true" />
            <span className="sr-only">{t("selectTheme")}</span>
            <select
              value={theme}
              onChange={(e) => onThemeChange(e.target.value as AppTheme)}
              aria-label={t("selectTheme")}
              className="bg-transparent text-sm font-medium text-ink focus:outline-none cursor-pointer"
            >
              <option value="default" className="bg-surface text-ink">
                {t("themeHandoff")}
              </option>
              <option value="ledger" className="bg-surface text-ink">
                {t("themeLedger")}
              </option>
              <option value="night" className="bg-surface text-ink">
                {t("themeNight")}
              </option>
            </select>
          </label>
        </div>
      </header>

      {/* Main two-panel sign-in canvas */}
      <main className="flex flex-1 items-center justify-center p-4 sm:p-6 lg:p-10">
        <div className="grid w-full max-w-5xl grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Brand & workflow overview panel */}
          <section className="lg:col-span-6 flex flex-col justify-between gap-6 rounded-xl border border-line bg-surface p-6 sm:p-8 shadow-card">
            <div className="flex flex-col gap-4">
              <div className="flex items-center gap-3">
                <PulseFlowMark size={44} />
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

              <div className="flex flex-col gap-3.5 pt-2">
                <div className="flex items-start gap-3">
                  <span
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-line"
                    style={{ backgroundColor: "var(--pf-action-soft)", color: "var(--pf-action)" }}
                  >
                    <Workflow className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-sm font-semibold text-ink">
                      {t("auth.featureTrack")}
                    </h2>
                    <p className="text-sm text-ink2 leading-relaxed">
                      {t("auth.featureTrackDesc")}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <span
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-line"
                    style={{ backgroundColor: "var(--pf-action-soft)", color: "var(--pf-action)" }}
                  >
                    <Languages className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-sm font-semibold text-ink">
                      {t("auth.featureLanguages")}
                    </h2>
                    <p className="text-sm text-ink2 leading-relaxed">
                      {t("auth.featureLanguagesDesc")}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <span
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-line"
                    style={{ backgroundColor: "var(--pf-action-soft)", color: "var(--pf-action)" }}
                  >
                    <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-sm font-semibold text-ink">
                      {t("auth.featureThemes")}
                    </h2>
                    <p className="text-sm text-ink2 leading-relaxed">
                      {t("auth.featureThemesDesc")}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Subtle Handoff Track preview */}
            <div
              className="flex flex-col gap-2.5 rounded-lg border border-line p-4"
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
          </section>

          {/* Sign-In action panel */}
          <Card variant="elevated" padding="lg" className="lg:col-span-6 flex flex-col justify-between gap-5">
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {DEV_ROLES.map(({ role, Icon }) => (
                  <button
                    key={role}
                    type="button"
                    onClick={() => devSignIn(role)}
                    className="group flex items-start gap-2.5 rounded-md border border-line bg-surface p-3 min-h-[48px] text-left transition-colors duration-150 motion-reduce:transition-none hover:border-action focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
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
