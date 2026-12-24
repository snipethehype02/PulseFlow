import { Loader2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { PulseFlowMark } from "../brand/PulseFlowMark";

export function LoadingScreen() {
  const { t } = useTranslation();

  return (
    <div
      className="flex min-h-screen w-full flex-col items-center justify-center gap-4 bg-canvas px-4 text-ink"
      role="status"
      aria-live="polite"
      aria-label={t("loadingApp")}
    >
      <PulseFlowMark size={44} />
      <div className="flex items-center gap-2.5 text-ink2">
        <Loader2
          className="h-5 w-5 animate-spin motion-reduce:animate-none text-action"
          aria-hidden="true"
        />
        <span className="text-base font-medium">{t("loadingApp")}</span>
      </div>
    </div>
  );
}
