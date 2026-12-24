import { useTranslation } from "react-i18next";
import { useSessionStore } from "../../lib/sessionStore";
import type { StaffMember } from "../../lib/sessionStore";

export function SignInPage() {
  const { t, i18n } = useTranslation();
  const { setSession } = useSessionStore();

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
    <div style={{
      display: "flex",
      height: "100vh",
      width: "100vw",
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "var(--pf-canvas)",
    }}>
      <div style={{
        width: "100%",
        maxWidth: "380px",
        backgroundColor: "var(--pf-surface)",
        borderRadius: "12px",
        boxShadow: "0 4px 24px 0 rgb(0 0 0 / 0.10)",
        padding: "40px 32px",
        display: "flex",
        flexDirection: "column",
        gap: "24px",
      }}>
        {/* Logo */}
        <div style={{ textAlign: "center" }}>
          <h1 style={{
            fontSize: "32px",
            fontWeight: 700,
            color: "var(--pf-action)",
            margin: 0,
            letterSpacing: "-0.5px",
          }}>
            PulseFlow
          </h1>
          <p style={{ color: "var(--pf-ink2)", fontSize: "14px", marginTop: "4px" }}>
            Hospital Workflow
          </p>
        </div>

        {/* Language picker */}
        <div style={{ display: "flex", justifyContent: "center", gap: "8px" }}>
          {(["en-IN", "gu-IN", "hi-IN"] as const).map((locale) => (
            <button
              key={locale}
              onClick={() => void i18n.changeLanguage(locale)}
              style={{
                padding: "4px 14px",
                borderRadius: "6px",
                border: `1px solid ${i18n.language === locale ? "var(--pf-action)" : "var(--pf-line)"}`,
                background: i18n.language === locale ? "var(--pf-action)" : "var(--pf-surface)",
                color: i18n.language === locale ? "var(--pf-action-fg)" : "var(--pf-ink2)",
                cursor: "pointer",
                fontSize: "13px",
                fontWeight: 500,
              }}
            >
              {locale === "en-IN" ? "EN" : locale === "gu-IN" ? "ગુ" : "हि"}
            </button>
          ))}
        </div>

        {/* Dev sign-in buttons */}
        <div style={{
          border: "1px solid var(--pf-line)",
          borderRadius: "8px",
          padding: "16px",
          backgroundColor: "var(--pf-canvas)",
        }}>
          <p style={{
            fontSize: "11px",
            color: "var(--pf-urgent)",
            fontWeight: 600,
            textAlign: "center",
            marginBottom: "12px",
            textTransform: "uppercase",
            letterSpacing: "0.05em",
          }}>
            Dev Mode — Synthetic Data Only
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            {(["reception", "doctor", "laboratory", "operations"] as const).map((role) => (
              <button
                key={role}
                onClick={() => devSignIn(role)}
                style={{
                  minHeight: "40px",
                  padding: "10px 16px",
                  borderRadius: "6px",
                  border: "1px solid var(--pf-line)",
                  backgroundColor: "var(--pf-surface)",
                  color: "var(--pf-ink)",
                  cursor: "pointer",
                  fontSize: "14px",
                  textAlign: "left",
                  fontWeight: 500,
                  transition: "border-color 0.15s, background 0.15s",
                }}
                onMouseEnter={(e) => {
                  (e.target as HTMLButtonElement).style.borderColor = "var(--pf-action)";
                  (e.target as HTMLButtonElement).style.backgroundColor = "var(--pf-canvas)";
                }}
                onMouseLeave={(e) => {
                  (e.target as HTMLButtonElement).style.borderColor = "var(--pf-line)";
                  (e.target as HTMLButtonElement).style.backgroundColor = "var(--pf-surface)";
                }}
              >
                {t(`roles.${role}`)}
              </button>
            ))}
          </div>
        </div>

        <p style={{ fontSize: "12px", color: "var(--pf-ink2)", textAlign: "center" }}>
          In production, sign in through your hospital identity provider.
        </p>
      </div>
    </div>
  );
}
