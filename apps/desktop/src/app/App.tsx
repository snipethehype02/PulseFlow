import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { AlertTriangle } from "lucide-react";
import { useSessionStore } from "../lib/sessionStore";
import { useConnectionStore } from "../lib/connectionStore";
import { AppShell } from "../components/layout/AppShell";
import { SignInPage } from "../features/auth/SignInPage";
import { LoadingScreen } from "../components/ui/LoadingScreen";

export type AppTheme = "default" | "ledger" | "night" | "sunset" | "ocean";

export default function App() {
  const { t, i18n } = useTranslation();
  const { session, isLoading, isTrainingMode } = useSessionStore();
  const setBrowserOnline = useConnectionStore((s) => s.setBrowserOnline);
  const [theme, setTheme] = useState<AppTheme>("default");

  // Apply theme attribute to document root
  useEffect(() => {
    const root = document.documentElement;
    if (theme === "default") {
      root.removeAttribute("data-theme");
    } else {
      root.setAttribute("data-theme", theme);
    }
  }, [theme]);

  // Keep <html lang> synchronized with active locale
  useEffect(() => {
    document.documentElement.lang = i18n.language;
  }, [i18n.language]);

  // Track browser online/offline state for banner
  useEffect(() => {
    const handleOnline = () => setBrowserOnline(true);
    const handleOffline = () => setBrowserOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [setBrowserOnline]);

  if (isLoading) {
    return <LoadingScreen />;
  }

  return (
    <>
      {/* Slow-moving luminous mesh gradient canvas (respects prefers-reduced-motion) */}
      <div className="pf-mesh-backdrop" aria-hidden="true">
        <div className="pf-mesh-blob pf-mesh-blob-1" />
        <div className="pf-mesh-blob pf-mesh-blob-2" />
        <div className="pf-mesh-blob pf-mesh-blob-3" />
        <div className="pf-mesh-blob pf-mesh-blob-4" />
      </div>

      <div className="flex min-h-screen w-full flex-col pf-canvas-ambient text-ink relative z-10">
        {isTrainingMode && (
          <div
            className="pf-banner-training flex items-center justify-center gap-2 px-4 py-1.5 text-center text-xs font-semibold leading-snug"
            role="status"
            aria-live="polite"
          >
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="break-words">{t("trainingMode")}</span>
          </div>
        )}

        {!session ? (
          <SignInPage theme={theme} onThemeChange={setTheme} />
        ) : (
          <AppShell theme={theme} onThemeChange={setTheme} />
        )}
      </div>
    </>
  );
}
