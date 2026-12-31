import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from "react";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { auth, firestore } from "../utils/firebase";
import { useAuth } from "./AuthContext";
import {
  DEFAULT_LANGUAGE,
  LANGUAGE_REGISTRY,
  LanguageMetadata,
  SupportedLanguage,
  formatLocalizedCurrency,
  formatLocalizedDate,
  formatLocalizedDateTime,
  formatLocalizedDueDate,
  formatLocalizedNumber,
  formatLocalizedTime,
  formatRelativeDueLabel,
  getLanguageLocale,
  getLanguageMeta,
  getLocalizedMonthName,
  getLocalizedWeekdayName,
  isSupportedLanguage,
  normalizeLanguage,
} from "../utils/i18nFormat";
import { TranslationKey, TranslationParams, t as translateText, tKey as translateKey } from "../utils/translations";
import { setAndroidAppLanguage } from "../utils/androidAlarmBridge";

export const LANGUAGE_UPDATED_EVENT = "butcem:language-changed";

const GLOBAL_LANG_KEY = "app_language";
const LEGACY_LANG_KEY = "language";

function getAccountLangKey(email?: string | null, uid?: string | null): string | null {
  const cleanEmail = (email || "").trim().toLowerCase();
  if (cleanEmail && cleanEmail.includes("@") && cleanEmail !== "misafir@butcempro.app") {
    return `${GLOBAL_LANG_KEY}_${cleanEmail}`;
  }
  if (uid && uid.trim()) {
    return `${GLOBAL_LANG_KEY}_${uid.trim()}`;
  }
  return null;
}

function readStoredLanguage(email?: string | null, uid?: string | null): SupportedLanguage | null {
  try {
    const accountKey = getAccountLangKey(email, uid);
    if (accountKey) {
      const acctVal = localStorage.getItem(accountKey);
      if (isSupportedLanguage(acctVal)) return normalizeLanguage(acctVal);
    }
    const globalVal = localStorage.getItem(GLOBAL_LANG_KEY);
    if (isSupportedLanguage(globalVal)) return normalizeLanguage(globalVal);
    const legacyVal = localStorage.getItem(LEGACY_LANG_KEY);
    if (isSupportedLanguage(legacyVal)) return normalizeLanguage(legacyVal);
  } catch {
    // ignore storage errors
  }
  return null;
}

function writeStoredLanguage(lang: SupportedLanguage, email?: string | null, uid?: string | null): void {
  try {
    localStorage.setItem(GLOBAL_LANG_KEY, lang);
    localStorage.setItem(LEGACY_LANG_KEY, lang);
    const accountKey = getAccountLangKey(email, uid);
    if (accountKey) {
      localStorage.setItem(accountKey, lang);
    }
  } catch {
    // ignore storage errors
  }
}

export interface LanguageContextValue {
  language: SupportedLanguage;
  isEn: boolean;
  locale: string;
  meta: LanguageMetadata;
  availableLanguages: LanguageMetadata[];
  setLanguage: (lang: SupportedLanguage) => void;
  syncLanguageFromRemote: (lang: unknown) => void;
  toggleLanguage: () => void;
  t: (keyOrText: string, params?: TranslationParams) => string;
  tKey: (key: TranslationKey, params?: TranslationParams) => string;
  formatDate: (value: Date | string | number | null | undefined, options?: Intl.DateTimeFormatOptions) => string;
  formatTime: (value: Date | string | number | null | undefined, options?: Intl.DateTimeFormatOptions) => string;
  formatDateTime: (value: Date | string | number | null | undefined) => string;
  formatDueDate: (value: Date | string | number | null | undefined) => string;
  formatDueCountdown: (value: Date | string | number | null | undefined) => string;
  formatNumber: (value: number | null | undefined, options?: Intl.NumberFormatOptions) => string;
  formatCurrency: (
    amount: number | null | undefined,
    currency?: "TRY" | "USD" | "EUR" | "GBP",
    options?: { minimumFractionDigits?: number; maximumFractionDigits?: number }
  ) => string;
  getMonthName: (monthIndex: number, style?: "long" | "short") => string;
  getWeekdayName: (dayIndex: number, style?: "long" | "short") => string;
}

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, currentUser } = useAuth();
  const activeEmail = user?.email || (currentUser && currentUser.includes("@") ? currentUser : null);
  const activeUid = user?.uid || null;

  const [language, setLanguageState] = useState<SupportedLanguage>(() => {
    const stored = readStoredLanguage();
    if (stored) return stored;
    return DEFAULT_LANGUAGE;
  });

  const lastSyncedUidRef = useRef<string | null>(null);
  const userChoseExplicitlyRef = useRef<boolean>(false);

  // Sync <html lang="" dir="">, global storage key, and notify non-React listeners whenever language changes
  useEffect(() => {
    const meta = getLanguageMeta(language);
    try {
      localStorage.setItem(GLOBAL_LANG_KEY, meta.code);
      localStorage.setItem(LEGACY_LANG_KEY, meta.code);
    } catch {
      // ignore storage errors
    }
    if (typeof document !== "undefined") {
      document.documentElement.lang = meta.code;
      document.documentElement.dir = meta.dir;
    }
    if (typeof window !== "undefined") {
      setAndroidAppLanguage(meta.code);
      window.dispatchEvent(
        new CustomEvent(LANGUAGE_UPDATED_EVENT, {
          detail: { language: meta.code, locale: meta.locale },
        })
      );
    }
  }, [language]);

  // Load account-specific language on sign-in / account switch
  useEffect(() => {
    const stored = readStoredLanguage(activeEmail, activeUid);
    if (stored && !userChoseExplicitlyRef.current) {
      writeStoredLanguage(stored, activeEmail, activeUid);
      setLanguageState((prev) => (prev === stored ? prev : stored));
    }

    if (!activeUid || !auth.currentUser || auth.currentUser.isAnonymous) {
      lastSyncedUidRef.current = null;
      return;
    }

    if (lastSyncedUidRef.current === activeUid) return;
    lastSyncedUidRef.current = activeUid;

    let cancelled = false;
    (async () => {
      try {
        const snap = await getDoc(doc(firestore, "users", activeUid));
        if (cancelled || !snap.exists()) return;
        const remoteLang = snap.data()?.language;
        if (isSupportedLanguage(remoteLang)) {
          const normRemote = normalizeLanguage(remoteLang);
          writeStoredLanguage(normRemote, activeEmail, activeUid);
          setLanguageState((prev) => (prev === normRemote ? prev : normRemote));
        }
      } catch (err) {
        console.warn("[LanguageContext] Firestore load skipped:", (err as Error)?.message || err);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [activeUid, activeEmail]);

  const setLanguage = useCallback(
    (nextLang: SupportedLanguage) => {
      const normalized = normalizeLanguage(nextLang);
      userChoseExplicitlyRef.current = true;
      writeStoredLanguage(normalized, activeEmail, activeUid);
      setLanguageState((prev) => {
        if (prev === normalized) return prev;
        return normalized;
      });

      // Persist to Firestore profile if signed in
      const uid = auth.currentUser?.uid || activeUid;
      if (uid && auth.currentUser && !auth.currentUser.isAnonymous) {
        setDoc(
          doc(firestore, "users", uid),
          { language: normalized },
          { merge: true }
        ).catch((err) => {
          console.warn("[LanguageContext] Firestore save skipped:", (err as Error)?.message || err);
        });
      }
    },
    [activeEmail, activeUid]
  );

  const syncLanguageFromRemote = useCallback(
    (remoteLang: unknown) => {
      if (!isSupportedLanguage(remoteLang)) return;
      const normalized = normalizeLanguage(remoteLang);
      writeStoredLanguage(normalized, activeEmail, activeUid);
      setLanguageState((prev) => (prev === normalized ? prev : normalized));
    },
    [activeEmail, activeUid]
  );

  const toggleLanguage = useCallback(() => {
    const idx = LANGUAGE_REGISTRY.findIndex((l) => l.code === language);
    const nextIdx = (idx + 1) % LANGUAGE_REGISTRY.length;
    setLanguage(LANGUAGE_REGISTRY[nextIdx].code);
  }, [language, setLanguage]);

  const meta = useMemo(() => getLanguageMeta(language), [language]);
  const locale = useMemo(() => getLanguageLocale(language), [language]);

  const contextValue = useMemo<LanguageContextValue>(
    () => ({
      language,
      isEn: language === "en",
      locale,
      meta,
      availableLanguages: LANGUAGE_REGISTRY,
      setLanguage,
      syncLanguageFromRemote,
      toggleLanguage,
      t: (keyOrText: string, params?: TranslationParams) => translateText(keyOrText, language, params),
      tKey: (key: TranslationKey, params?: TranslationParams) => translateKey(key, language, params),
      formatDate: (value, options) => formatLocalizedDate(value, language, options),
      formatTime: (value, options) => formatLocalizedTime(value, language, options),
      formatDateTime: (value) => formatLocalizedDateTime(value, language),
      formatDueDate: (value) => formatLocalizedDueDate(value, language),
      formatDueCountdown: (value) => formatRelativeDueLabel(value, language),
      formatNumber: (value, options) => formatLocalizedNumber(value, language, options),
      formatCurrency: (amount, currency = "TRY", options) =>
        formatLocalizedCurrency(amount, currency, language, options),
      getMonthName: (monthIndex, style = "long") => getLocalizedMonthName(monthIndex, language, style),
      getWeekdayName: (dayIndex, style = "short") => getLocalizedWeekdayName(dayIndex, language, style),
    }),
    [language, locale, meta, setLanguage, syncLanguageFromRemote, toggleLanguage]
  );

  return <LanguageContext.Provider value={contextValue}>{children}</LanguageContext.Provider>;
};

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error("useLanguage must be used within a LanguageProvider");
  }
  return ctx;
}

export function useLanguageOptional(): LanguageContextValue | null {
  return useContext(LanguageContext) || null;
}
