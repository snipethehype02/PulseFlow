import { useTranslation } from "react-i18next";
import { useSessionStore } from "../../lib/sessionStore.js";

interface AppShellProps {
  theme: "default" | "night" | "ledger";
  onThemeChange: (theme: "default" | "night" | "ledger") => void;
}

/**
 * AppShell — the top-level authenticated layout.
 * Antigravity owns the full visual implementation in WP3.
 * This stub establishes the structure and i18n wiring.
 */
export function AppShell({ theme, onThemeChange }: AppShellProps) {
  const { t, i18n } = useTranslation();
  const { session, clearSession } = useSessionStore();

  if (!session) return null;

  const { staffMember } = session;

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-canvas text-ink">
      {/* ─── Left navigation rail ─────────────────────────────────────────── */}
      <nav
        className="flex w-16 flex-col items-center border-r border-line bg-surface py-4 gap-2"
        aria-label={t("nav.reception")}
      >
        {/* Nav items — Antigravity implements icons + labels in WP3 */}
        <div className="flex-1 flex flex-col gap-1 w-full px-2">
          {(["reception", "doctor", "laboratory", "operations"] as const).map((role) => (
            <button
              key={role}
              className="flex flex-col items-center gap-1 rounded p-2 text-xs text-ink2 hover:bg-canvas hover:text-ink focus-visible:outline-action"
              aria-label={t(`nav.${role}`)}
            >
              <span className="text-base" aria-hidden="true">□</span>
              <span className="hidden">{t(`nav.${role}`)}</span>
            </button>
          ))}
        </div>
        <button
          onClick={clearSession}
          className="text-xs text-ink2 hover:text-emergency px-2 py-1 rounded"
          aria-label={t("signOut")}
        >
          {t("signOut")}
        </button>
      </nav>

      {/* ─── Main content ─────────────────────────────────────────────────── */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Top bar */}
        <header className="flex h-12 items-center justify-between border-b border-line bg-surface px-4 shrink-0">
          <div className="flex items-center gap-3">
            <span className="font-semibold text-action">{t("appName")}</span>
            <span className="text-sm text-ink2">{staffMember.displayName}</span>
            <span className="text-xs text-ink2 bg-canvas px-2 py-0.5 rounded">
              {t(`roles.${staffMember.role}`)}
            </span>
          </div>

          <div className="flex items-center gap-3">
            {/* Language selector */}
            <select
              value={i18n.language}
              onChange={(e) => void i18n.changeLanguage(e.target.value)}
              className="text-sm border border-line rounded px-2 py-1 bg-surface text-ink focus-visible:outline-action"
              aria-label={t("language")}
            >
              <option value="en-IN">English</option>
              <option value="gu-IN">ગુજરાતી</option>
              <option value="hi-IN">हिन्दी</option>
            </select>

            {/* Theme selector */}
            <select
              value={theme}
              onChange={(e) => onThemeChange(e.target.value as AppShellProps["theme"])}
              className="text-sm border border-line rounded px-2 py-1 bg-surface text-ink focus-visible:outline-action"
              aria-label={t("theme")}
            >
              <option value="default">{t("themeHandoff")}</option>
              <option value="ledger">{t("themeLedger")}</option>
              <option value="night">{t("themeNight")}</option>
            </select>
          </div>
        </header>

        {/* Workspace — Antigravity implements role-specific workspaces in WP3+ */}
        <main className="flex-1 overflow-auto p-6">
          <div className="max-w-2xl mx-auto text-center pt-24">
            <h1 className="text-2xl font-semibold text-ink mb-2">{t("appName")}</h1>
            <p className="text-ink2">
              WP1 scaffold complete. Antigravity will implement role-specific workspaces in WP3.
            </p>
            <p className="text-sm text-ink2 mt-4">
              Signed in as <strong>{staffMember.displayName}</strong> · {t(`roles.${staffMember.role}`)}
            </p>
          </div>
        </main>
      </div>
    </div>
  );
}
