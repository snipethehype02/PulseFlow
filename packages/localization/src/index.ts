export type Locale = "en-IN" | "gu-IN" | "hi-IN";

export const SUPPORTED_LOCALES: readonly Locale[] = ["en-IN", "gu-IN", "hi-IN"] as const;

export interface LocaleMeta {
  code: Locale;
  label: string;
  nativeLabel: string;
  shortLabel: string;
  dir: "ltr" | "rtl";
  htmlLang: string;
  primaryFont: string;
}

export const LOCALE_META: Readonly<Record<Locale, LocaleMeta>> = {
  "en-IN": {
    code: "en-IN",
    label: "English (India)",
    nativeLabel: "English",
    shortLabel: "EN",
    dir: "ltr",
    htmlLang: "en-IN",
    primaryFont: "Noto Sans",
  },
  "gu-IN": {
    code: "gu-IN",
    label: "Gujarati (India)",
    nativeLabel: "ગુજરાતી",
    shortLabel: "ગુ",
    dir: "ltr",
    htmlLang: "gu-IN",
    primaryFont: "Noto Sans Gujarati",
  },
  "hi-IN": {
    code: "hi-IN",
    label: "Hindi (India)",
    nativeLabel: "हिन्दी",
    shortLabel: "हि",
    dir: "ltr",
    htmlLang: "hi-IN",
    primaryFont: "Noto Sans Devanagari",
  },
};

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (SUPPORTED_LOCALES as readonly string[]).includes(value);
}

export function normalizeLocale(value: string | null | undefined): Locale {
  if (!value) return "en-IN";
  if (isLocale(value)) return value;
  const lower = value.toLowerCase();
  if (lower.startsWith("gu")) return "gu-IN";
  if (lower.startsWith("hi")) return "hi-IN";
  return "en-IN";
}

function toDate(value: Date | string | number): Date | null {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDate(
  value: Date | string | number,
  locale: string,
  options: Intl.DateTimeFormatOptions = {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }
): string {
  const date = toDate(value);
  if (!date) return "";
  return new Intl.DateTimeFormat(normalizeLocale(locale), options).format(date);
}

export function formatTime(
  value: Date | string | number,
  locale: string,
  options: Intl.DateTimeFormatOptions = {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }
): string {
  const date = toDate(value);
  if (!date) return "";
  return new Intl.DateTimeFormat(normalizeLocale(locale), options).format(date);
}

export function formatDateTime(
  value: Date | string | number,
  locale: string,
  options: Intl.DateTimeFormatOptions = {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }
): string {
  const date = toDate(value);
  if (!date) return "";
  return new Intl.DateTimeFormat(normalizeLocale(locale), options).format(date);
}

export function formatNumber(
  value: number,
  locale: string,
  options?: Intl.NumberFormatOptions
): string {
  return new Intl.NumberFormat(normalizeLocale(locale), options).format(value);
}

export function formatRelativeTime(
  value: Date | string | number,
  locale: string,
  now: Date | string | number = Date.now()
): string {
  const target = toDate(value);
  const reference = toDate(now);
  if (!target || !reference) return "";

  const diffSeconds = Math.round((target.getTime() - reference.getTime()) / 1000);
  const rtf = new Intl.RelativeTimeFormat(normalizeLocale(locale), { numeric: "auto" });

  const absSeconds = Math.abs(diffSeconds);
  if (absSeconds < 60) {
    return rtf.format(diffSeconds, "second");
  }
  const diffMinutes = Math.round(diffSeconds / 60);
  if (Math.abs(diffMinutes) < 60) {
    return rtf.format(diffMinutes, "minute");
  }
  const diffHours = Math.round(diffMinutes / 60);
  if (Math.abs(diffHours) < 24) {
    return rtf.format(diffHours, "hour");
  }
  const diffDays = Math.round(diffHours / 24);
  return rtf.format(diffDays, "day");
}

export function formatDurationMinutes(minutes: number, locale: string): string {
  const rtfLocale = normalizeLocale(locale);
  if (typeof Intl.NumberFormat === "function") {
    try {
      return new Intl.NumberFormat(rtfLocale, {
        style: "unit",
        unit: "minute",
        unitDisplay: "short",
      }).format(minutes);
    } catch {
      return formatNumber(minutes, rtfLocale);
    }
  }
  return String(minutes);
}
