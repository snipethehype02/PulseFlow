import { useTranslation } from "react-i18next";
import { Palette } from "lucide-react";
import type { AppTheme } from "../../app/App";

export const THEME_OPTIONS: readonly {
  id: AppTheme;
  labelKey: string;
  swatch: string;
}[] = [
  {
    id: "default",
    labelKey: "themeHandoff",
    swatch: "linear-gradient(135deg, #2D32E6 0%, #9698FF 100%)",
  },
  {
    id: "ledger",
    labelKey: "themeLedger",
    swatch: "linear-gradient(135deg, #1D4ED8 0%, #F59E0B 100%)",
  },
  {
    id: "night",
    labelKey: "themeNight",
    swatch: "linear-gradient(135deg, #818CF8 0%, #E879F9 100%)",
  },
  {
    id: "sunset",
    labelKey: "themeSunset",
    swatch: "linear-gradient(135deg, #D91F56 0%, #F97316 100%)",
  },
  {
    id: "ocean",
    labelKey: "themeOcean",
    swatch: "linear-gradient(135deg, #0284C7 0%, #6366F1 100%)",
  },
] as const;

export interface ThemeSwitcherProps {
  theme: AppTheme;
  onThemeChange: (theme: AppTheme) => void;
}

export function ThemeSwitcher({ theme, onThemeChange }: ThemeSwitcherProps) {
  const { t } = useTranslation();

  return (
    <div
      className="inline-flex flex-wrap items-center gap-1 rounded-md border border-line bg-surface px-2 py-1 min-h-[40px]"
      role="group"
      aria-label={t("selectTheme")}
    >
      <Palette className="h-4 w-4 shrink-0 text-ink2 mr-0.5" aria-hidden="true" />
      <label className="sr-only" htmlFor="pf-theme-select">
        {t("selectTheme")}
      </label>
      <select
        id="pf-theme-select"
        value={theme}
        onChange={(e) => onThemeChange(e.target.value as AppTheme)}
        aria-label={t("selectTheme")}
        className="bg-transparent text-sm font-medium text-ink focus:outline-none cursor-pointer pr-1"
      >
        {THEME_OPTIONS.map((opt) => (
          <option key={opt.id} value={opt.id} className="bg-surface text-ink">
            {t(opt.labelKey)}
          </option>
        ))}
      </select>

      <div className="hidden sm:inline-flex items-center gap-1 pl-1.5 ml-0.5 border-l border-line">
        {THEME_OPTIONS.map((opt) => {
          const active = theme === opt.id;
          const label = t(opt.labelKey);
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onThemeChange(opt.id)}
              aria-pressed={active}
              aria-label={label}
              title={label}
              className="h-6 w-6 rounded-full transition-transform duration-150 motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action flex items-center justify-center shrink-0"
              style={{
                border: active ? "2px solid var(--pf-ink)" : "1px solid var(--pf-line)",
                transform: active ? "scale(1.1)" : undefined,
              }}
            >
              <span
                className="h-4 w-4 rounded-full block"
                style={{ backgroundImage: opt.swatch }}
                aria-hidden="true"
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}
