import { Activity, ShieldCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { VirelonMark } from "../brand/VirelonMark";

export function LoadingScreen() {
  const { t } = useTranslation();

  return (
    <>
      {/* Ambient luminous mesh backdrop */}
      <div className="pf-mesh-backdrop" aria-hidden="true">
        <div className="pf-mesh-blob pf-mesh-blob-1" />
        <div className="pf-mesh-blob pf-mesh-blob-2" />
        <div className="pf-mesh-blob pf-mesh-blob-3" />
        <div className="pf-mesh-blob pf-mesh-blob-4" />
      </div>

      <div
        className="relative z-10 flex min-h-screen w-full flex-col pf-canvas-ambient text-ink"
        role="status"
        aria-live="polite"
        aria-label={t("loadingApp")}
      >
        {/* Top glassmorphic shell bar skeleton */}
        <header className="flex items-center justify-between gap-4 border-b pf-glass-chrome px-5 py-3">
          <div className="flex items-center gap-2.5">
            <VirelonMark size={30} />
            <div className="flex items-baseline gap-2">
              <span className="text-base font-bold tracking-tight text-ink">
                {t("appName")}
              </span>
              <span className="hidden sm:inline text-xs font-medium text-ink2">
                {t("appSubtitle")}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2" aria-hidden="true">
            <div className="h-7 w-24 rounded-full bg-surface/80 border border-line animate-pulse motion-reduce:animate-none" />
            <div className="h-7 w-16 rounded-full bg-surface/80 border border-line animate-pulse motion-reduce:animate-none" />
            <div className="h-7 w-7 rounded-full bg-surface/80 border border-line animate-pulse motion-reduce:animate-none" />
          </div>
        </header>

        {/* Main Bento Skeleton Architecture */}
        <main className="flex flex-1 items-center justify-center p-4 sm:p-8">
          <div className="w-full max-w-4xl flex flex-col gap-5">
            {/* Primary Luminous Loading Hero */}
            <section className="pf-bento-frame rounded-[28px] p-3 sm:p-4">
              <div className="pf-glass-inner rounded-[22px] p-6 sm:p-8 flex flex-col items-center text-center gap-5">
                <div className="relative flex items-center justify-center">
                  <span
                    className="absolute h-20 w-20 rounded-full animate-ping opacity-20 motion-reduce:animate-none"
                    style={{ backgroundColor: "var(--pf-action)" }}
                    aria-hidden="true"
                  />
                  <div
                    className="relative flex h-16 w-16 items-center justify-center rounded-2xl border border-line shadow-md"
                    style={{ backgroundColor: "var(--pf-action-soft)" }}
                  >
                    <VirelonMark size={40} />
                  </div>
                </div>

                <div className="flex flex-col gap-1.5 max-w-md">
                  <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">
                    {t("appName")}
                  </h1>
                  <div className="inline-flex items-center justify-center gap-2 text-sm font-medium text-ink2">
                    <Activity
                      className="h-4 w-4 text-action animate-pulse motion-reduce:animate-none"
                      aria-hidden="true"
                    />
                    <span>{t("loadingApp")}</span>
                  </div>
                </div>

                {/* Smooth progress shimmer bar */}
                <div
                  className="w-full max-w-xs h-1.5 rounded-full overflow-hidden border border-line/60"
                  style={{ backgroundColor: "var(--pf-surface-alt)" }}
                  aria-hidden="true"
                >
                  <div
                    className="h-full w-2/3 rounded-full animate-pulse motion-reduce:animate-none"
                    style={{ backgroundImage: "var(--pf-gradient)" }}
                  />
                </div>
              </div>
            </section>

            {/* 3-Column Workspace Preview Skeleton */}
            <section
              className="grid grid-cols-1 sm:grid-cols-3 gap-4"
              aria-hidden="true"
            >
              {(["reception", "laboratory", "doctor"] as const).map((role) => (
                <div
                  key={role}
                  className="pf-glass-card rounded-2xl p-4 flex flex-col gap-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-ink2">
                      {t(`roles.${role}`)}
                    </span>
                    <span
                      className="h-2.5 w-12 rounded-full animate-pulse motion-reduce:animate-none"
                      style={{ backgroundColor: "var(--pf-action-soft)" }}
                    />
                  </div>
                  <div className="flex flex-col gap-2">
                    <div className="h-3.5 w-3/4 rounded-md bg-line/60 animate-pulse motion-reduce:animate-none" />
                    <div className="h-3 w-1/2 rounded-md bg-line/40 animate-pulse motion-reduce:animate-none" />
                  </div>
                </div>
              ))}
            </section>

            {/* Bottom Security Trust Strip */}
            <div className="flex items-center justify-center gap-2 text-xs font-medium text-ink2">
              <ShieldCheck className="h-4 w-4 text-action shrink-0" aria-hidden="true" />
              <span>{t("auth.trustStrip")}</span>
            </div>
          </div>
        </main>
      </div>
    </>
  );
}
