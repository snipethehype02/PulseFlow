import { useTranslation } from "react-i18next";
import { useSessionStore } from "../../lib/sessionStore";

interface AppShellProps {
  theme: "default" | "night" | "ledger";
  onThemeChange: (theme: "default" | "night" | "ledger") => void;
}

export function AppShell({ theme, onThemeChange }: AppShellProps) {
  const { t, i18n } = useTranslation();
  const { session, clearSession } = useSessionStore();

  if (!session) return null;

  const { staffMember } = session;

  const navItems = [
    { key: "reception", label: t("nav.reception"), icon: "🏥" },
    { key: "doctor",    label: t("nav.doctor"),    icon: "👨‍⚕️" },
    { key: "laboratory",label: t("nav.laboratory"),icon: "🔬" },
    { key: "operations",label: t("nav.operations"),icon: "📊" },
  ] as const;

  return (
    <div style={{
      display: "flex",
      height: "100vh",
      width: "100vw",
      overflow: "hidden",
      backgroundColor: "var(--pf-canvas)",
      color: "var(--pf-ink)",
    }}>
      {/* ─── Left nav rail ───────────────────────────────────────────────── */}
      <nav style={{
        width: "64px",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        borderRight: "1px solid var(--pf-line)",
        backgroundColor: "var(--pf-surface)",
        padding: "12px 0",
        gap: "4px",
        flexShrink: 0,
      }}>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "4px", width: "100%", padding: "0 8px" }}>
          {navItems.map((item) => (
            <button
              key={item.key}
              title={item.label}
              aria-label={item.label}
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: "2px",
                padding: "10px 4px",
                borderRadius: "6px",
                border: "none",
                background: staffMember.role === item.key ? "var(--pf-canvas)" : "transparent",
                color: staffMember.role === item.key ? "var(--pf-action)" : "var(--pf-ink2)",
                cursor: "pointer",
                fontSize: "18px",
                width: "100%",
              }}
            >
              <span>{item.icon}</span>
              <span style={{ fontSize: "9px", fontWeight: 600 }}>{item.label.slice(0,3)}</span>
            </button>
          ))}
        </div>

        <button
          onClick={clearSession}
          title={t("signOut")}
          aria-label={t("signOut")}
          style={{
            fontSize: "18px",
            padding: "8px",
            border: "none",
            background: "transparent",
            cursor: "pointer",
            color: "var(--pf-ink2)",
          }}
        >
          🚪
        </button>
      </nav>

      {/* ─── Main area ───────────────────────────────────────────────────── */}
      <div style={{ display: "flex", flex: 1, flexDirection: "column", overflow: "hidden" }}>

        {/* Top bar */}
        <header style={{
          height: "48px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          borderBottom: "1px solid var(--pf-line)",
          backgroundColor: "var(--pf-surface)",
          padding: "0 20px",
          flexShrink: 0,
          gap: "12px",
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <span style={{ fontWeight: 700, color: "var(--pf-action)", fontSize: "16px" }}>PulseFlow</span>
            <span style={{ fontSize: "13px", color: "var(--pf-ink2)" }}>{staffMember.displayName}</span>
            <span style={{
              fontSize: "11px",
              color: "var(--pf-action)",
              backgroundColor: "var(--pf-canvas)",
              padding: "2px 8px",
              borderRadius: "9999px",
              fontWeight: 600,
              border: "1px solid var(--pf-line)",
            }}>
              {t(`roles.${staffMember.role}`)}
            </span>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            {/* Language */}
            <select
              value={i18n.language}
              onChange={(e) => void i18n.changeLanguage(e.target.value)}
              aria-label={t("language")}
              style={{
                fontSize: "13px",
                border: "1px solid var(--pf-line)",
                borderRadius: "6px",
                padding: "4px 8px",
                backgroundColor: "var(--pf-surface)",
                color: "var(--pf-ink)",
                cursor: "pointer",
              }}
            >
              <option value="en-IN">English</option>
              <option value="gu-IN">ગુજરાતી</option>
              <option value="hi-IN">हिन्दी</option>
            </select>

            {/* Theme */}
            <select
              value={theme}
              onChange={(e) => onThemeChange(e.target.value as AppShellProps["theme"])}
              aria-label={t("theme")}
              style={{
                fontSize: "13px",
                border: "1px solid var(--pf-line)",
                borderRadius: "6px",
                padding: "4px 8px",
                backgroundColor: "var(--pf-surface)",
                color: "var(--pf-ink)",
                cursor: "pointer",
              }}
            >
              <option value="default">{t("themeHandoff")}</option>
              <option value="ledger">{t("themeLedger")}</option>
              <option value="night">{t("themeNight")}</option>
            </select>
          </div>
        </header>

        {/* Workspace placeholder — Antigravity implements role workspaces in WP3 */}
        <main style={{
          flex: 1,
          overflow: "auto",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "40px",
        }}>
          <div style={{ textAlign: "center", maxWidth: "480px" }}>
            <div style={{
              width: "64px",
              height: "64px",
              borderRadius: "16px",
              backgroundColor: "var(--pf-action)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "28px",
              margin: "0 auto 20px",
            }}>
              {navItems.find(n => n.key === staffMember.role)?.icon ?? "🏥"}
            </div>
            <h2 style={{ fontSize: "22px", fontWeight: 600, color: "var(--pf-ink)", margin: "0 0 8px" }}>
              {t(`roles.${staffMember.role}`)} {t("title", { ns: staffMember.role as "reception" })}
            </h2>
            <p style={{ color: "var(--pf-ink2)", fontSize: "14px", lineHeight: 1.6 }}>
              WP1 scaffold is running. The full workspace UI will be built in WP3.
            </p>
            <div style={{
              marginTop: "24px",
              padding: "16px",
              backgroundColor: "var(--pf-canvas)",
              borderRadius: "8px",
              border: "1px solid var(--pf-line)",
              fontSize: "13px",
              color: "var(--pf-ink2)",
              textAlign: "left",
            }}>
              <strong style={{ color: "var(--pf-ink)" }}>Signed in as:</strong><br />
              {staffMember.displayName} · {staffMember.email}<br />
              Role: {t(`roles.${staffMember.role}`)}<br />
              Locale: {staffMember.preferredLocale}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
