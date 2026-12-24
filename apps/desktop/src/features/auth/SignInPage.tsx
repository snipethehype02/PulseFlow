import { useTranslation } from "react-i18next";
import { useSessionStore } from "../../lib/sessionStore.js";
import type { StaffMember } from "@pulseflow/contracts";

/**
 * SignInPage — WP1 scaffold.
 * WP4 will replace this with real OIDC/Keycloak flow.
 * Currently provides a dev bypass for synthetic data testing.
 */
export function SignInPage() {
  const { t, i18n } = useTranslation();
  const { setSession } = useSessionStore();

  // Dev-only bypass: creates a synthetic session without hitting Keycloak
  // This is removed in WP4 when real OIDC is wired
  function devSignIn(role: StaffMember["role"]) {
    const mockMember: StaffMember = {
      id: crypto.randomUUID(),
      email: `${role}@demo.local`,
      displayName: `Synthetic ${role.charAt(0).toUpperCase() + role.slice(1)}`,
      organizationId: crypto.randomUUID(),
      facilityId: crypto.randomUUID(),
      role,
      preferredLocale: "en-IN",
      mfaEnabled: false,
    };
    setSession({
      staffMember: mockMember,
      expiresAt: new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString(),
    });
  }

  return (
    <div className="flex h-screen w-screen items-center justify-center bg-canvas">
      <div className="w-full max-w-sm bg-surface rounded-lg shadow-panel p-8 flex flex-col gap-6">
        {/* Logo / wordmark */}
        <div className="text-center">
          <h1 className="text-3xl font-semibold text-action">{t("appName")}</h1>
          <p className="text-sm text-ink2 mt-1">Hospital Workflow</p>
        </div>

        {/* Language picker */}
        <div className="flex justify-center gap-2">
          {(["en-IN", "gu-IN", "hi-IN"] as const).map((locale) => (
            <button
              key={locale}
              onClick={() => void i18n.changeLanguage(locale)}
              className={`px-3 py-1 rounded text-sm border ${
                i18n.language === locale
                  ? "border-action bg-action text-action-fg"
                  : "border-line text-ink2 hover:border-action"
              }`}
              aria-pressed={i18n.language === locale}
            >
              {locale === "en-IN" ? "EN" : locale === "gu-IN" ? "ગુ" : "हि"}
            </button>
          ))}
        </div>

        {/* Production: will be a "Sign in with hospital account" OIDC button */}
        <div className="border border-line rounded-md p-4 bg-canvas">
          <p className="text-xs text-urgent font-semibold mb-3 text-center">
            DEV MODE — Synthetic sign-in only
          </p>
          <div className="flex flex-col gap-2">
            {(["reception", "doctor", "laboratory", "operations"] as const).map((role) => (
              <button
                key={role}
                onClick={() => devSignIn(role)}
                className="min-h-touch px-4 py-2 rounded border border-line bg-surface text-ink hover:bg-canvas hover:border-action text-sm text-left focus-visible:outline-action"
              >
                Sign in as {t(`roles.${role}`)}
              </button>
            ))}
          </div>
        </div>

        <p className="text-xs text-ink2 text-center">
          In production, sign in through your hospital identity provider.
        </p>
      </div>
    </div>
  );
}
