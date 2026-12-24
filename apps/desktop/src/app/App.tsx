import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSessionStore } from "../lib/sessionStore";
import { AppShell } from "../components/layout/AppShell";
import { SignInPage } from "../features/auth/SignInPage";
import { LoadingScreen } from "../components/ui/LoadingScreen";

export default function App() {
  const { i18n } = useTranslation();
  const { session, isLoading, isTrainingMode } = useSessionStore();
  const [theme, setTheme] = useState<"default" | "night" | "ledger">("default");

  // Apply theme to root element
  useEffect(() => {
    const root = document.documentElement;
    if (theme === "default") {
      root.removeAttribute("data-theme");
    } else {
      root.setAttribute("data-theme", theme);
    }
  }, [theme]);

  // Set html lang attribute when locale changes
  useEffect(() => {
    document.documentElement.lang = i18n.language;
  }, [i18n.language]);

  if (isLoading) {
    return <LoadingScreen />;
  }

  if (!session) {
    return <SignInPage />;
  }

  return (
    <>
      {isTrainingMode && (
        <div
          style={{
            background: "#FEF3C7",
            borderBottom: "2px solid #D97706",
            color: "#92400E",
            fontWeight: 600,
            textAlign: "center",
            padding: "6px 16px",
            fontSize: "13px",
          }}
          role="status"
          aria-live="polite"
        >
          ⚠️ Training Mode — Synthetic Data Only — Not for real patient records
        </div>
      )}
      <AppShell theme={theme} onThemeChange={setTheme} />
    </>
  );
}
