export type SupportedLanguage = "tr" | "en";

export interface LanguageMetadata {
  code: SupportedLanguage;
  name: string;
  nativeName: string;
  locale: string;
  flag: string;
  dir: "ltr" | "rtl";
  shortLabel: string;
}

/**
 * Extensible language registry.
 * To add a new language (e.g. "de", "fr", "es", "ar"):
 * 1. Add the code to SupportedLanguage
 * 2. Add metadata entry here
 * 3. Add translation dictionary entry in src/utils/translations.ts
 */
export const LANGUAGE_REGISTRY: LanguageMetadata[] = [
  {
    code: "tr",
    name: "Turkish",
    nativeName: "Türkçe",
    locale: "tr-TR",
    flag: "🇹🇷",
    dir: "ltr",
    shortLabel: "TR",
  },
  {
    code: "en",
    name: "English",
    nativeName: "English",
    locale: "en-US",
    flag: "🇬🇧",
    dir: "ltr",
    shortLabel: "EN",
  },
];

export const DEFAULT_LANGUAGE: SupportedLanguage = "tr";

export function normalizeLanguage(input: unknown): SupportedLanguage {
  if (typeof input !== "string") return DEFAULT_LANGUAGE;
  const code = input.trim().toLowerCase().slice(0, 2);
  if (LANGUAGE_REGISTRY.some((l) => l.code === code)) {
    return code as SupportedLanguage;
  }
  return DEFAULT_LANGUAGE;
}

export function isSupportedLanguage(input: unknown): input is SupportedLanguage {
  if (typeof input !== "string") return false;
  const code = input.trim().toLowerCase().slice(0, 2);
  return LANGUAGE_REGISTRY.some((l) => l.code === code);
}

export function getLanguageMeta(lang: SupportedLanguage | string): LanguageMetadata {
  const normalized = normalizeLanguage(lang);
  return LANGUAGE_REGISTRY.find((l) => l.code === normalized) || LANGUAGE_REGISTRY[0];
}

export function getLanguageLocale(lang: SupportedLanguage | string): string {
  return getLanguageMeta(lang).locale;
}

export function getStoredAppLanguage(): SupportedLanguage {
  if (typeof window === "undefined") return DEFAULT_LANGUAGE;
  try {
    const val = localStorage.getItem("app_language") || localStorage.getItem("language");
    if (isSupportedLanguage(val)) return normalizeLanguage(val);
  } catch {
    // ignore storage errors
  }
  return DEFAULT_LANGUAGE;
}

function toSafeDate(value: Date | string | number | null | undefined): Date | null {
  if (value === null || value === undefined || value === "") return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  if (typeof value === "number") {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const str = String(value).trim();
  if (!str) return null;

  // Avoid timezone shift for YYYY-MM-DD strings
  const ymdMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (ymdMatch) {
    const d = new Date(Number(ymdMatch[1]), Number(ymdMatch[2]) - 1, Number(ymdMatch[3]));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  // Handle DD.MM.YYYY
  const dmyMatch = str.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  if (dmyMatch) {
    const d = new Date(Number(dmyMatch[3]), Number(dmyMatch[2]) - 1, Number(dmyMatch[1]));
    return Number.isNaN(d.getTime()) ? null : d;
  }

  const parsed = new Date(str);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function formatLocalizedDate(
  value: Date | string | number | null | undefined,
  lang: SupportedLanguage | string = DEFAULT_LANGUAGE,
  options?: Intl.DateTimeFormatOptions
): string {
  const d = toSafeDate(value);
  if (!d) return typeof value === "string" ? value : "";
  const locale = getLanguageLocale(lang);
  try {
    return d.toLocaleDateString(
      locale,
      options || { day: "2-digit", month: "2-digit", year: "numeric" }
    );
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

export function formatLocalizedTime(
  value: Date | string | number | null | undefined,
  lang: SupportedLanguage | string = DEFAULT_LANGUAGE,
  options?: Intl.DateTimeFormatOptions
): string {
  const d = toSafeDate(value);
  if (!d) return "";
  const locale = getLanguageLocale(lang);
  try {
    return d.toLocaleTimeString(locale, options || { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

export function formatLocalizedDateTime(
  value: Date | string | number | null | undefined,
  lang: SupportedLanguage | string = DEFAULT_LANGUAGE
): string {
  const d = toSafeDate(value);
  if (!d) return "";
  const datePart = formatLocalizedDate(d, lang);
  const timePart = formatLocalizedTime(d, lang);
  return `${datePart} ${timePart}`.trim();
}

export function formatLocalizedNumber(
  value: number | null | undefined,
  lang: SupportedLanguage | string = DEFAULT_LANGUAGE,
  options?: Intl.NumberFormatOptions
): string {
  const n = Number(value);
  if (!Number.isFinite(n)) return "0";
  const locale = getLanguageLocale(lang);
  try {
    return n.toLocaleString(locale, options);
  } catch {
    return String(n);
  }
}

export function formatLocalizedCurrency(
  amount: number | null | undefined,
  currency: "TRY" | "USD" | "EUR" | "GBP" = "TRY",
  lang: SupportedLanguage | string = DEFAULT_LANGUAGE,
  options?: { minimumFractionDigits?: number; maximumFractionDigits?: number }
): string {
  const n = Number(amount);
  const safeVal = Number.isFinite(n) ? n : 0;
  const locale = getLanguageLocale(lang);
  const symbols: Record<string, string> = {
    TRY: "₺",
    USD: "$",
    EUR: "€",
    GBP: "£",
  };
  const symbol = symbols[currency] || "₺";
  const isTry = currency === "TRY";
  const minFrac = options?.minimumFractionDigits ?? (isTry ? 0 : 2);
  const maxFrac = options?.maximumFractionDigits ?? 2;
  try {
    const formattedNum = safeVal.toLocaleString(locale, {
      minimumFractionDigits: minFrac,
      maximumFractionDigits: maxFrac,
    });
    return `${symbol}${formattedNum}`;
  } catch {
    return `${symbol}${safeVal.toFixed(maxFrac)}`;
  }
}

export function formatRelativeDueLabel(
  dueDate: Date | string | number | null | undefined,
  lang: SupportedLanguage | string = DEFAULT_LANGUAGE
): string {
  const d = toSafeDate(dueDate);
  if (!d) return "";
  const normLang = normalizeLanguage(lang);
  const today = new Date();
  const todayMid = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const targetMid = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((targetMid - todayMid) / (1000 * 60 * 60 * 24));

  if (normLang === "en") {
    if (diffDays < 0) return `${Math.abs(diffDays)}d overdue`;
    if (diffDays === 0) return "Due today";
    if (diffDays === 1) return "Due tomorrow";
    return `${diffDays}d left`;
  }

  if (diffDays < 0) return `${Math.abs(diffDays)} gün gecikti`;
  if (diffDays === 0) return "Bugün son gün";
  if (diffDays === 1) return "Yarın";
  return `${diffDays} gün kaldı`;
}

export function formatLocalizedDueDate(
  dueDate: Date | string | number | null | undefined,
  lang: SupportedLanguage | string = DEFAULT_LANGUAGE
): string {
  if (!dueDate) return "";
  const formatted = formatLocalizedDate(dueDate, lang);
  const relative = formatRelativeDueLabel(dueDate, lang);
  if (!formatted) return relative;
  if (!relative) return formatted;
  return `${formatted} (${relative})`;
}

export function getLocalizedMonthName(
  monthIndex: number,
  lang: SupportedLanguage | string = DEFAULT_LANGUAGE,
  style: "long" | "short" = "long"
): string {
  const safeIdx = Math.max(0, Math.min(11, Math.floor(monthIndex)));
  const locale = getLanguageLocale(lang);
  try {
    return new Intl.DateTimeFormat(locale, { month: style }).format(new Date(2025, safeIdx, 15));
  } catch {
    const fallbackTr = [
      "Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran",
      "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık",
    ];
    const fallbackEn = [
      "January", "February", "March", "April", "May", "June",
      "July", "August", "September", "October", "November", "December",
    ];
    const list = normalizeLanguage(lang) === "en" ? fallbackEn : fallbackTr;
    return style === "short" ? list[safeIdx].slice(0, 3) : list[safeIdx];
  }
}

export function getLocalizedMonthNames(
  lang: SupportedLanguage | string = DEFAULT_LANGUAGE,
  style: "long" | "short" = "long"
): string[] {
  return Array.from({ length: 12 }, (_, idx) => getLocalizedMonthName(idx, lang, style));
}

export function getLocalizedWeekdayName(
  dayIndex: number,
  lang: SupportedLanguage | string = DEFAULT_LANGUAGE,
  style: "long" | "short" = "short"
): string {
  // dayIndex: 0 = Sunday, 1 = Monday ... 6 = Saturday
  const safeIdx = Math.max(0, Math.min(6, Math.floor(dayIndex)));
  const locale = getLanguageLocale(lang);
  // Jan 5, 2025 is a Sunday
  try {
    return new Intl.DateTimeFormat(locale, { weekday: style }).format(new Date(2025, 0, 5 + safeIdx));
  } catch {
    return "";
  }
}
