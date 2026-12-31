/**
 * Bütçem Pro - Önemli Günler, Yılbaşı (31 Aralık–1 Ocak), Doğum Günü (MM-DD)
 * ve Resmi/Dini Bayramlar Takvimi & Otomatik Bildirim Sistemi
 *
 * Uygulama kapalıyken veya arka plandayken bile Capacitor LocalNotifications / Android AlarmManager
 * altyapısı sayesinde tam gününde ve saatinde (09:00) kullanıcıya ulaşır.
 */

import { LocalNotifications, LocalNotificationSchema } from "@capacitor/local-notifications";
import {
  initCapacitorNotificationChannel,
  isCapacitorAvailable,
  IS_NOTIFICATIONS_ISOLATED,
  REMINDER_NOTIFICATION_CHANNEL_ID,
  REMINDER_NOTIFICATION_SOUND,
  scheduleAndroidDebtAlarm
} from "./androidAlarmBridge";
import { getStoredAppLanguage, type SupportedLanguage } from "./i18nFormat";
import { tKey, type TranslationKey } from "./translations";

export interface SpecialDayDateRef {
  month: number; // 1 - 12
  day: number;   // 1 - 31
}

export type SpecialDayCategory =
  | "new_year"
  | "birthday"
  | "national"
  | "religious"
  | "celebration"
  | "commemoration";

export interface SpecialDay {
  id: string;
  name: string;
  title: string;
  message: string;
  month: number; // 1 - 12 (sabit günler için)
  day: number;   // 1 - 31 (sabit günler için)
  mmdd?: string; // "MM-DD" formatı (ör. "12-31", "01-01")
  isFixed: boolean; // Sabit her yıl aynı gün mü?
  durationDays?: number; // Çok günlük bayramlar için gün sayısı (ör. Ramazan 3, Kurban 4)
  emoji?: string;
  category: SpecialDayCategory;
  // Hareketli günler için yıllara göre başlangıç tarih haritası
  yearlyDates?: { [year: number]: SpecialDayDateRef | SpecialDayDateRef[] };
}

export const SPECIAL_DAYS_ENABLED_KEY = "special_days_enabled";
export const USER_BIRTHDAY_MMDD_KEY = "user_birthday_mmdd";
export const SPECIAL_BANNER_DISMISSED_PREFIX = "special_banner_dismissed_";

/**
 * Yerel saat dilimine göre YYYY-MM-DD tarih dizesi üretir (UTC kaymasını önler).
 */
export function getLocalDateString(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Verilen tarihin MM-DD biçimini üretir.
 */
export function formatDateToMMDD(date: Date = new Date()): string {
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${m}-${d}`;
}

/**
 * Verilen ay (1..12) için izin verilen maksimum gün sayısını döndürür (Şubat için 29 desteklenir).
 */
export function getDaysInMonthForBirthday(month: number): number {
  const m = Math.max(1, Math.min(12, Math.floor(month || 1)));
  if (m === 2) return 29;
  if ([4, 6, 9, 11].includes(m)) return 30;
  return 31;
}

/**
 * MM-DD dizesinin geçerli bir ay-gün olup olmadığını doğrular.
 */
export function isValidMMDD(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const match = value.trim().match(/^(\d{2})-(\d{2})$/);
  if (!match) return false;
  const m = Number(match[1]);
  const d = Number(match[2]);
  if (m < 1 || m > 12) return false;
  return d >= 1 && d <= getDaysInMonthForBirthday(m);
}

/**
 * "MM-DD" dizesini aktif dile göre okunaklı kısa tarih etiketine çevirir (ör. "31 Aralık" / "December 31").
 */
export function formatMMDDLabel(mmdd: string, lang?: SupportedLanguage): string {
  if (!isValidMMDD(mmdd)) return "";
  const [mStr, dStr] = mmdd.split("-");
  const m = Number(mStr);
  const d = Number(dStr);
  const locale = (lang || getStoredAppLanguage()) === "en" ? "en-US" : "tr-TR";
  try {
    // 2024 artık yıl olduğu için 02-29 güvenle biçimlendirilir
    return new Date(2024, m - 1, d).toLocaleDateString(locale, { month: "long", day: "numeric" });
  } catch {
    return mmdd;
  }
}

/**
 * Kullanıcıya özel depolama kapsam anahtarı üretir (e-posta veya uid, yoksa "guest").
 */
export function getSpecialDayUserScope(email?: string | null, uid?: string | null): string {
  const cleanEmail = (email || "").trim().toLowerCase();
  if (cleanEmail && cleanEmail.includes("@") && cleanEmail !== "misafir@butcempro.app") {
    return cleanEmail.replace(/[^a-z0-9@._-]/g, "_");
  }
  const cleanUid = (uid || "").trim();
  if (cleanUid) return cleanUid.replace(/[^a-z0-9._-]/g, "_");
  return "guest";
}

export function isSpecialDaysEnabled(userScope?: string | null): boolean {
  if (typeof window === "undefined") return true;
  try {
    if (userScope) {
      const scoped = localStorage.getItem(`${SPECIAL_DAYS_ENABLED_KEY}_${userScope}`);
      if (scoped === "0" || scoped === "false") return false;
      if (scoped === "1" || scoped === "true") return true;
    }
    const globalVal = localStorage.getItem(SPECIAL_DAYS_ENABLED_KEY);
    if (globalVal === "0" || globalVal === "false") return false;
    return true;
  } catch {
    return true;
  }
}

export function setSpecialDaysEnabledStorage(enabled: boolean, userScope?: string | null): void {
  if (typeof window === "undefined") return;
  try {
    const val = enabled ? "1" : "0";
    localStorage.setItem(SPECIAL_DAYS_ENABLED_KEY, val);
    if (userScope) {
      localStorage.setItem(`${SPECIAL_DAYS_ENABLED_KEY}_${userScope}`, val);
    }
  } catch {
    // ignore storage errors
  }
}

export function getStoredUserBirthdayMMDD(userScope?: string | null): string | null {
  if (typeof window === "undefined") return null;
  try {
    if (userScope) {
      const scoped = localStorage.getItem(`${USER_BIRTHDAY_MMDD_KEY}_${userScope}`);
      if (scoped === "") return null;
      if (isValidMMDD(scoped)) return scoped;
    }
    const globalVal = localStorage.getItem(USER_BIRTHDAY_MMDD_KEY);
    if (isValidMMDD(globalVal)) return globalVal;
  } catch {
    // ignore storage errors
  }
  return null;
}

export function setStoredUserBirthdayMMDD(mmdd: string | null, userScope?: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (mmdd && isValidMMDD(mmdd)) {
      localStorage.setItem(USER_BIRTHDAY_MMDD_KEY, mmdd);
      if (userScope) {
        localStorage.setItem(`${USER_BIRTHDAY_MMDD_KEY}_${userScope}`, mmdd);
      }
    } else {
      localStorage.removeItem(USER_BIRTHDAY_MMDD_KEY);
      if (userScope) {
        localStorage.setItem(`${USER_BIRTHDAY_MMDD_KEY}_${userScope}`, "");
      }
    }
  } catch {
    // ignore storage errors
  }
}

export function getSpecialDayDismissKey(dateStr: string, specialDayId: string, userScope?: string | null): string {
  const scope = userScope && userScope.trim() ? userScope.trim() : "guest";
  return `${SPECIAL_BANNER_DISMISSED_PREFIX}${scope}_${dateStr}_${specialDayId}`;
}

export function isSpecialDayDismissedToday(specialDayId: string, userScope?: string | null, date: Date = new Date()): boolean {
  if (typeof window === "undefined") return false;
  try {
    const todayStr = getLocalDateString(date);
    const scopedKey = getSpecialDayDismissKey(todayStr, specialDayId, userScope);
    if (localStorage.getItem(scopedKey) === "true") return true;
    // Geriye dönük uyumluluk için eski kapsamsız anahtarı yalnızca misafir durumunda oku
    if (!userScope || userScope === "guest") {
      return localStorage.getItem(`${SPECIAL_BANNER_DISMISSED_PREFIX}${todayStr}_${specialDayId}`) === "true";
    }
    return false;
  } catch {
    return false;
  }
}

export function dismissSpecialDayToday(specialDayId: string, userScope?: string | null, date: Date = new Date()): void {
  if (typeof window === "undefined") return;
  try {
    const todayStr = getLocalDateString(date);
    localStorage.setItem(getSpecialDayDismissKey(todayStr, specialDayId, userScope), "true");
    if (!userScope || userScope === "guest") {
      localStorage.setItem(`${SPECIAL_BANNER_DISMISSED_PREFIX}${todayStr}_${specialDayId}`, "true");
    }
  } catch {
    // ignore storage errors
  }
}

/**
 * Özel gün kimliğini i18n sözlük anahtarlarına eşler.
 */
const SPECIAL_DAY_I18N_KEYS: Record<string, { name: TranslationKey; title: TranslationKey; msg: TranslationKey }> = {
  "yilbasi-arifesi": { name: "sd_yilbasi_arifesi_name", title: "sd_yilbasi_arifesi_title", msg: "sd_yilbasi_arifesi_msg" },
  "yilbasi": { name: "sd_yilbasi_name", title: "sd_yilbasi_title", msg: "sd_yilbasi_msg" },
  "cumhuriyet-bayrami": { name: "sd_cumhuriyet_name", title: "sd_cumhuriyet_title", msg: "sd_cumhuriyet_msg" },
  "ataturku-anma": { name: "sd_ataturku_anma_name", title: "sd_ataturku_anma_title", msg: "sd_ataturku_anma_msg" },
  "ogretmenler-gunu": { name: "sd_ogretmenler_name", title: "sd_ogretmenler_title", msg: "sd_ogretmenler_msg" },
  "zafer-bayrami": { name: "sd_zafer_name", title: "sd_zafer_title", msg: "sd_zafer_msg" },
  "ulusal-egemenlik": { name: "sd_ulusal_egemenlik_name", title: "sd_ulusal_egemenlik_title", msg: "sd_ulusal_egemenlik_msg" },
  "genclik-spor": { name: "sd_genclik_spor_name", title: "sd_genclik_spor_title", msg: "sd_genclik_spor_msg" },
  "demokrasi-birlik": { name: "sd_demokrasi_birlik_name", title: "sd_demokrasi_birlik_title", msg: "sd_demokrasi_birlik_msg" },
  "canakkale-zaferi": { name: "sd_canakkale_name", title: "sd_canakkale_title", msg: "sd_canakkale_msg" },
  "kadinlar-gunu": { name: "sd_kadinlar_name", title: "sd_kadinlar_title", msg: "sd_kadinlar_msg" },
  "emek-dayanisma": { name: "sd_emek_name", title: "sd_emek_title", msg: "sd_emek_msg" },
  "dunya-tasarruf-gunu": { name: "sd_tasarruf_name", title: "sd_tasarruf_title", msg: "sd_tasarruf_msg" },
  "ramazan-bayrami": { name: "sd_ramazan_name", title: "sd_ramazan_title", msg: "sd_ramazan_msg" },
  "kurban-bayrami": { name: "sd_kurban_name", title: "sd_kurban_title", msg: "sd_kurban_msg" },
  "birthday": { name: "sd_birthday_name", title: "sd_birthday_title", msg: "sd_birthday_msg" }
};

/**
 * Türkiye Resmi, Milli, Anma, Kutlama ve Dini Önemli Günler Listesi (MM-DD destekli)
 */
export const SPECIAL_DAYS: SpecialDay[] = [
  {
    id: "yilbasi-arifesi",
    name: "31 Aralık Yılbaşı Arifesi",
    title: "Yılbaşı Arifesi Kutlu Olsun! ✨",
    message: "Yeni yılın size sağlık, huzur ve finansal özgürlük getirmesini dileriz.",
    month: 12,
    day: 31,
    mmdd: "12-31",
    isFixed: true,
    emoji: "✨",
    category: "new_year"
  },
  {
    id: "yilbasi",
    name: "1 Ocak Yılbaşı",
    title: "Mutlu Yıllar! 🎊",
    message: "Yeni yılın size ve sevdiklerinize sağlık, mutluluk ve finansal başarılar getirmesini temenni ederiz.",
    month: 1,
    day: 1,
    mmdd: "01-01",
    isFixed: true,
    emoji: "🎊",
    category: "new_year"
  },
  {
    id: "cumhuriyet-bayrami",
    name: "29 Ekim Cumhuriyet Bayramı",
    title: "29 Ekim Cumhuriyet Bayramınız Kutlu Olsun! 🇹🇷",
    message: "Cumhuriyetimizin {yearCount}. yılı kutlu olsun!",
    month: 10,
    day: 29,
    mmdd: "10-29",
    isFixed: true,
    emoji: "🇹🇷",
    category: "national"
  },
  {
    id: "ataturku-anma",
    name: "10 Kasım Atatürk'ü Anma Günü",
    title: "10 Kasım: Sevgi, Saygı ve Özlemle Anıyoruz 🇹🇷",
    message: "Ulu Önder Gazi Mustafa Kemal Atatürk'ü saygı, minnet ve sonsuz özlemle anıyoruz.",
    month: 11,
    day: 10,
    mmdd: "11-10",
    isFixed: true,
    emoji: "🇹🇷",
    category: "commemoration"
  },
  {
    id: "ogretmenler-gunu",
    name: "24 Kasım Öğretmenler Günü",
    title: "24 Kasım Öğretmenler Günü Kutlu Olsun! 💐",
    message: "Tüm değerli öğretmenlerimizin 24 Kasım Öğretmenler Günü'nü en içten dileklerimizle kutlarız.",
    month: 11,
    day: 24,
    mmdd: "11-24",
    isFixed: true,
    emoji: "💐",
    category: "celebration"
  },
  {
    id: "zafer-bayrami",
    name: "30 Ağustos Zafer Bayramı",
    title: "30 Ağustos Zafer Bayramınız Kutlu Olsun! 🇹🇷",
    message: "Gazi Mustafa Kemal Atatürk ve tüm şehitlerimizi rahmet ve minnetle anıyoruz.",
    month: 8,
    day: 30,
    mmdd: "08-30",
    isFixed: true,
    emoji: "🇹🇷",
    category: "national"
  },
  {
    id: "ulusal-egemenlik",
    name: "23 Nisan Ulusal Egemenlik ve Çocuk Bayramı",
    title: "23 Nisan Ulusal Egemenlik ve Çocuk Bayramı Kutlu Olsun! 🇹🇷",
    message: "Tüm çocuklarımızın ve milletimizin 23 Nisan Ulusal Egemenlik ve Çocuk Bayramı'nı kutluyoruz.",
    month: 4,
    day: 23,
    mmdd: "04-23",
    isFixed: true,
    emoji: "🇹🇷",
    category: "national"
  },
  {
    id: "genclik-spor",
    name: "19 Mayıs Atatürk'ü Anma, Gençlik ve Spor Bayramı",
    title: "19 Mayıs Gençlik ve Spor Bayramınız Kutlu Olsun! 🇹🇷",
    message: "Tüm gençlerimizin bayramını kutluyor; Gazi Mustafa Kemal Atatürk'ü saygıyla anıyoruz.",
    month: 5,
    day: 19,
    mmdd: "05-19",
    isFixed: true,
    emoji: "🇹🇷",
    category: "national"
  },
  {
    id: "demokrasi-birlik",
    name: "15 Temmuz Demokrasi ve Milli Birlik Günü",
    title: "15 Temmuz Demokrasi ve Milli Birlik Günü 🇹🇷",
    message: "Aziz şehitlerimizi rahmetle, kahraman gazilerimizi minnetle anıyoruz.",
    month: 7,
    day: 15,
    mmdd: "07-15",
    isFixed: true,
    emoji: "🇹🇷",
    category: "commemoration"
  },
  {
    id: "canakkale-zaferi",
    name: "18 Mart Çanakkale Zaferi ve Şehitleri Anma Günü",
    title: "18 Mart Çanakkale Zaferi ve Şehitleri Anma Günü 🇹🇷",
    message: "Aziz şehitlerimizi ve Gazi Mustafa Kemal Atatürk'ü rahmet, saygı ve minnetle anıyoruz.",
    month: 3,
    day: 18,
    mmdd: "03-18",
    isFixed: true,
    emoji: "🇹🇷",
    category: "commemoration"
  },
  {
    id: "kadinlar-gunu",
    name: "8 Mart Dünya Kadınlar Günü",
    title: "8 Mart Dünya Kadınlar Günü Kutlu Olsun! 🌷",
    message: "Dünyamızı güzelleştiren tüm kadınların 8 Mart Dünya Kadınlar Günü'nü kutlarız.",
    month: 3,
    day: 8,
    mmdd: "03-08",
    isFixed: true,
    emoji: "🌷",
    category: "celebration"
  },
  {
    id: "emek-dayanisma",
    name: "1 Mayıs Emek ve Dayanışma Günü",
    title: "1 Mayıs Emek ve Dayanışma Günü Kutlu Olsun! 🛠️",
    message: "Tüm emekçilerimizin 1 Mayıs Emek ve Dayanışma Günü kutlu olsun.",
    month: 5,
    day: 1,
    mmdd: "05-01",
    isFixed: true,
    emoji: "🛠️",
    category: "celebration"
  },
  {
    id: "dunya-tasarruf-gunu",
    name: "31 Ekim Dünya Tasarruf Günü",
    title: "Dünya Tasarruf Günü Kutlu Olsun! 💰",
    message: "Küçük adımlar büyük birikimlere dönüşür.",
    month: 10,
    day: 31,
    mmdd: "10-31",
    isFixed: true,
    emoji: "💰",
    category: "celebration"
  },
  // Hareketli Dini Bayramlar (Diyanet Takvimi 2025-2035 + Hicri Takvim Dinamik Yedeği)
  {
    id: "ramazan-bayrami",
    name: "Ramazan Bayramı",
    title: "Ramazan Bayramınız Mübarek Olsun! 🍬",
    message: "Sevdiklerinizle birlikte sağlıklı, huzurlu ve neşe dolu bir bayram dileriz.",
    month: 3,
    day: 20,
    isFixed: false,
    durationDays: 3,
    emoji: "🍬",
    category: "religious",
    yearlyDates: {
      2025: { month: 3, day: 30 },
      2026: { month: 3, day: 20 },
      2027: { month: 3, day: 9 },
      2028: { month: 2, day: 27 },
      2029: { month: 2, day: 15 },
      2030: { month: 2, day: 5 },
      2031: { month: 1, day: 25 },
      2032: { month: 1, day: 14 },
      2033: [
        { month: 1, day: 2 },
        { month: 12, day: 23 }
      ],
      2034: { month: 12, day: 12 },
      2035: { month: 12, day: 1 }
    }
  },
  {
    id: "kurban-bayrami",
    name: "Kurban Bayramı",
    title: "Kurban Bayramınız Mübarek Olsun! 🐑",
    message: "Paylaşmanın ve bir arada olmanın güzelliğini yaşadığımız hayırlı bayramlar dileriz.",
    month: 5,
    day: 27,
    isFixed: false,
    durationDays: 4,
    emoji: "🐑",
    category: "religious",
    yearlyDates: {
      2025: { month: 6, day: 6 },
      2026: { month: 5, day: 27 },
      2027: { month: 5, day: 16 },
      2028: { month: 5, day: 5 },
      2029: { month: 4, day: 24 },
      2030: { month: 4, day: 13 },
      2031: { month: 4, day: 2 },
      2032: { month: 3, day: 22 },
      2033: { month: 3, day: 11 },
      2034: { month: 3, day: 1 },
      2035: { month: 2, day: 18 }
    }
  }
];

/**
 * Verilen SpecialDay nesnesinin başlık ve mesaj metinlerini aktif dile (i18n sözlüğü) ve hedef yıla göre çözümler.
 */
export function resolveSpecialDayForYear(
  specialDay: SpecialDay,
  year: number,
  bayramDayNumber?: number,
  lang?: SupportedLanguage,
  userName?: string | null
): SpecialDay {
  const activeLang = lang || getStoredAppLanguage();
  const republicYearCount = Math.max(1, year - 1923);
  const cleanName = typeof userName === "string" && userName.trim() && !userName.includes("@")
    ? userName.trim().split(/\s+/)[0]
    : "";
  const params = {
    year,
    nextYear: year + 1,
    yearCount: republicYearCount,
    nameSuffix: cleanName ? `, ${cleanName}` : ""
  };

  const keys = SPECIAL_DAY_I18N_KEYS[specialDay.id];
  const name = keys ? tKey(keys.name, activeLang, params) : specialDay.name;
  const title = keys ? tKey(keys.title, activeLang, params) : specialDay.title;
  let resolvedMessage = keys ? tKey(keys.msg, activeLang, params) : specialDay.message.replace(/\{yearCount\}/g, String(republicYearCount));

  if (bayramDayNumber && bayramDayNumber > 1 && specialDay.durationDays && specialDay.durationDays > 1) {
    resolvedMessage = tKey("sd_day_suffix", activeLang, {
      name,
      day: bayramDayNumber,
      msg: resolvedMessage
    });
  }

  return {
    ...specialDay,
    name,
    title,
    message: resolvedMessage
  };
}

/**
 * Kullanıcı doğum günü (MM-DD) için SpecialDay nesnesi üretir.
 */
export function buildBirthdaySpecialDay(
  mmdd: string,
  year: number = new Date().getFullYear(),
  lang?: SupportedLanguage,
  userName?: string | null
): SpecialDay | null {
  if (!isValidMMDD(mmdd)) return null;
  const [mStr, dStr] = mmdd.split("-");
  const base: SpecialDay = {
    id: "birthday",
    name: "Doğum Günü",
    title: "İyi ki Doğdunuz! 🎂",
    message: "Yeni yaşınızın size sağlık, mutluluk ve bol bereket getirmesini dileriz!",
    month: Number(mStr),
    day: Number(dStr),
    mmdd,
    isFixed: true,
    emoji: "🎂",
    category: "birthday"
  };
  return resolveSpecialDayForYear(base, year, undefined, lang, userName);
}

/**
 * Intl Hicri (Islamic Umm al-Qura) takviminden yılın hareketli bayram tarihini tespit eder (2036+ yedek).
 */
function getHijriHolidayDayNumber(id: string, date: Date): number | null {
  if (typeof Intl === "undefined" || typeof Intl.DateTimeFormat !== "function") return null;
  try {
    const formatter = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", {
      month: "numeric",
      day: "numeric"
    });
    const parts = formatter.formatToParts(date);
    const hMonth = Number(parts.find((p) => p.type === "month")?.value);
    const hDay = Number(parts.find((p) => p.type === "day")?.value);
    if (!hMonth || !hDay) return null;

    if (id === "ramazan-bayrami" && hMonth === 10 && hDay >= 1 && hDay <= 3) {
      return hDay;
    }
    if (id === "kurban-bayrami" && hMonth === 12 && hDay >= 10 && hDay <= 13) {
      return hDay - 9;
    }
  } catch {
    // Desteklenmeyen ortamlarda sessiz geç
  }
  return null;
}

function getYearlyDateRefs(specialDay: SpecialDay, year: number): SpecialDayDateRef[] {
  const entry = specialDay.yearlyDates?.[year];
  if (!entry) return [];
  return Array.isArray(entry) ? entry : [entry];
}

function matchMultiDayHoliday(target: Date, startYear: number, startRef: SpecialDayDateRef, durationDays: number): number | null {
  const targetMidnight = new Date(target.getFullYear(), target.getMonth(), target.getDate()).getTime();
  const startMidnight = new Date(startYear, startRef.month - 1, startRef.day).getTime();
  const diffDays = Math.round((targetMidnight - startMidnight) / (1000 * 60 * 60 * 24));
  if (diffDays >= 0 && diffDays < durationDays) {
    return diffDays + 1;
  }
  return null;
}

export interface TodaySpecialDayOptions {
  birthdayMMDD?: string | null;
  userName?: string | null;
}

/**
 * Verilen tarihe (MM-DD tabanlı sabit günler + kullanıcı doğum günü + hareketli dini bayramlar)
 * denk gelen TÜM özel günleri döndürür.
 */
export function getTodaySpecialDays(
  testDate?: Date,
  lang?: SupportedLanguage,
  options?: TodaySpecialDayOptions
): SpecialDay[] {
  const target = testDate || new Date();
  const year = target.getFullYear();
  const todayMMDD = formatDateToMMDD(target);
  const matches: SpecialDay[] = [];

  // 1. İsteğe bağlı kullanıcı doğum günü (MM-DD eşleşmesi)
  const bdayMMDD = options?.birthdayMMDD;
  if (bdayMMDD && isValidMMDD(bdayMMDD) && bdayMMDD === todayMMDD) {
    const bday = buildBirthdaySpecialDay(bdayMMDD, year, lang, options?.userName);
    if (bday) matches.push(bday);
  }

  // 2. Sabit (MM-DD) ve hareketli resmi/dini/özel günler
  for (const sd of SPECIAL_DAYS) {
    if (sd.isFixed) {
      const sdMMDD = sd.mmdd || `${String(sd.month).padStart(2, "0")}-${String(sd.day).padStart(2, "0")}`;
      if (sdMMDD === todayMMDD) {
        matches.push(resolveSpecialDayForYear(sd, year, undefined, lang, options?.userName));
      }
    } else {
      const duration = Math.max(1, sd.durationDays || 1);
      const candidateYears = [year, year - 1];
      const hasDefinedMapForCurrentYear = Boolean(sd.yearlyDates?.[year]);
      let matched = false;

      for (const y of candidateYears) {
        const refs = getYearlyDateRefs(sd, y);
        for (const ref of refs) {
          const dayNum = matchMultiDayHoliday(target, y, ref, duration);
          if (dayNum !== null) {
            matches.push(resolveSpecialDayForYear(sd, year, dayNum, lang, options?.userName));
            matched = true;
            break;
          }
        }
        if (matched) break;
      }

      if (!matched && !hasDefinedMapForCurrentYear) {
        const hijriDayNum = getHijriHolidayDayNumber(sd.id, target);
        if (hijriDayNum !== null) {
          matches.push(resolveSpecialDayForYear(sd, year, hijriDayNum, lang, options?.userName));
        }
      }
    }
  }

  return matches;
}

/**
 * Geriye dönük uyumlu tekil yardımcı: bugünün ilk eşleşen özel gününü döndürür.
 */
export function getTodaySpecialDay(
  testDate?: Date,
  lang?: SupportedLanguage,
  options?: TodaySpecialDayOptions
): SpecialDay | null {
  const all = getTodaySpecialDays(testDate, lang, options);
  return all.length > 0 ? all[0] : null;
}

/**
 * Belirli bir yıl için özel günün tetiklenecek tarihlerini (saat 09:00) üretir.
 */
export function getSpecialDayDatesForYear(specialDay: SpecialDay, year: number, hour = 9, minute = 0): Date[] {
  if (specialDay.isFixed) {
    return [new Date(year, specialDay.month - 1, specialDay.day, hour, minute, 0, 0)];
  }

  const refs = getYearlyDateRefs(specialDay, year);
  if (refs.length > 0) {
    return refs.map((ref) => new Date(year, ref.month - 1, ref.day, hour, minute, 0, 0));
  }

  const found: Date[] = [];
  for (let m = 0; m < 12; m++) {
    const daysInMonth = new Date(year, m + 1, 0).getDate();
    for (let d = 1; d <= daysInMonth; d++) {
      const candidate = new Date(year, m, d, hour, minute, 0, 0);
      if (getHijriHolidayDayNumber(specialDay.id, candidate) === 1) {
        found.push(candidate);
      }
    }
  }
  return found;
}

export function getSpecialDayDateForYear(specialDay: SpecialDay, year: number, hour = 9, minute = 0): Date {
  const dates = getSpecialDayDatesForYear(specialDay, year, hour, minute);
  if (dates.length > 0) return dates[0];
  return new Date(year, specialDay.month - 1, specialDay.day, hour, minute, 0, 0);
}

/**
 * Özel gün için 32-bit benzersiz bildirim ID'si üretir (700.000.000 bandı)
 */
export function getSpecialDayNotificationId(specialDay: SpecialDay, year: number, monthOverride?: number, dayOverride?: number): number {
  const targetDate = monthOverride && dayOverride ? null : getSpecialDayDateForYear(specialDay, year);
  const m = monthOverride ?? (targetDate ? targetDate.getMonth() + 1 : specialDay.month);
  const d = dayOverride ?? (targetDate ? targetDate.getDate() : specialDay.day);
  const yearSuffix = year % 100;
  const monthDay = m * 100 + d;
  const birthdayOffset = specialDay.id === "birthday" ? 1000000 : 0;
  return 700000000 + birthdayOffset + yearSuffix * 10000 + monthDay;
}

/**
 * Önümüzdeki 1 yıl içindeki tüm önemli günler (ve tanımlıysa doğum günü) için OS bildirim şablonlarını derler.
 */
export function buildSpecialDayNotificationItems(options?: {
  nowMs?: number;
  language?: SupportedLanguage;
  enabled?: boolean;
  birthdayMMDD?: string | null;
  userName?: string | null;
}): LocalNotificationSchema[] {
  if (options?.enabled === false || (options?.enabled === undefined && !isSpecialDaysEnabled())) {
    return [];
  }

  const now = options?.nowMs ? new Date(options.nowMs) : new Date();
  const currentYear = now.getFullYear();
  const years = [currentYear, currentYear + 1];
  const items: LocalNotificationSchema[] = [];

  for (const year of years) {
    const dayList: SpecialDay[] = [...SPECIAL_DAYS];
    const bdayMMDD = options?.birthdayMMDD ?? getStoredUserBirthdayMMDD();
    if (bdayMMDD && isValidMMDD(bdayMMDD)) {
      const bday = buildBirthdaySpecialDay(bdayMMDD, year, options?.language, options?.userName);
      if (bday) dayList.push(bday);
    }

    for (const sd of dayList) {
      const triggerDates = getSpecialDayDatesForYear(sd, year, 9, 0);
      const resolved = resolveSpecialDayForYear(sd, year, undefined, options?.language, options?.userName);

      for (const triggerDate of triggerDates) {
        if (triggerDate.getTime() > now.getTime()) {
          const notifId = getSpecialDayNotificationId(
            resolved,
            year,
            triggerDate.getMonth() + 1,
            triggerDate.getDate()
          );

          items.push({
            id: notifId,
            title: resolved.title,
            body: resolved.message,
            largeBody: resolved.message,
            summaryText: resolved.name,
            schedule: {
              at: triggerDate,
              allowWhileIdle: true,
              exact: true,
              forceShow: true
            } as any,
            sound: REMINDER_NOTIFICATION_SOUND,
            smallIcon: "ic_stat_notify",
            largeIcon: "ic_stat_notify_large",
            iconColor: "#10B981",
            autoCancel: true,
            channelId: REMINDER_NOTIFICATION_CHANNEL_ID,
            extra: {
              specialDayId: resolved.id,
              isSpecialDay: true,
              year
            }
          } as any);
        }
      }
    }
  }

  items.sort((a, b) => {
    const timeA = (a.schedule?.at as Date)?.getTime?.() || 0;
    const timeB = (b.schedule?.at as Date)?.getTime?.() || 0;
    return timeA - timeB;
  });

  return items;
}

/**
 * Cihazın işletim sistemi bildirim kuyruğuna tüm özel gün alarmlarını kaydeder.
 */
export async function scheduleSpecialDayNotifications(options?: {
  language?: SupportedLanguage;
  enabled?: boolean;
  birthdayMMDD?: string | null;
  userName?: string | null;
}): Promise<number> {
  if (IS_NOTIFICATIONS_ISOLATED) return 0;
  try {
    const items = buildSpecialDayNotificationItems(options);
    if (items.length === 0) return 0;

    if (typeof window === "undefined" || !isCapacitorAvailable()) {
      return 0;
    }

    await initCapacitorNotificationChannel(options?.language).catch(() => {});

    try {
      const perm = await LocalNotifications.checkPermissions().catch(() => ({ display: "denied" }));
      if (perm?.display !== "granted") {
        console.log("[SpecialDays] Bildirim izni henüz verilmedi, özel gün OS planlaması ertelendi.");
        return 0;
      }
    } catch {
      // Desteklenmeyen ortamlarda devam et
    }

    if (typeof LocalNotifications !== "undefined" && typeof LocalNotifications.schedule === "function") {
      try {
        await LocalNotifications.schedule({ notifications: items });
      } catch (exactErr: any) {
        console.warn("[SpecialDays] Exact alarm izni alınamadı, esnek zamanlama uygulanıyor:", exactErr?.message || exactErr);
        const relaxedItems = items.map((item) => ({
          ...item,
          schedule: item.schedule
            ? {
                at: (item.schedule as any).at,
                allowWhileIdle: true,
                exact: false
              }
            : undefined
        }));
        await LocalNotifications.schedule({ notifications: relaxedItems as any }).catch(() => {});
      }
    }

    items.forEach((item) => {
      try {
        const at = (item.schedule?.at as Date)?.getTime?.() || 0;
        if (at > 0) {
          scheduleAndroidDebtAlarm(item.id, item.title, at, item.body);
        }
      } catch {}
    });

    console.log(`[SpecialDays] Toplam ${items.length} adet özel gün bildirimi cihazın OS bildirim kuyruğuna kaydedildi.`);
    return items.length;
  } catch (err) {
    console.warn("[SpecialDays] scheduleSpecialDayNotifications hatası:", err);
    return 0;
  }
}

/**
 * Uygulama açıkken bugünün özel gün bildirimini kontrol eder ve henüz gönderilmediyse iletir.
 */
export function checkAndTriggerTodaySpecialDayNotification(
  sendNotificationFn: (title: string, body: string, id: number, specialDay: SpecialDay) => void,
  lang?: SupportedLanguage,
  options?: {
    enabled?: boolean;
    userScope?: string | null;
    birthdayMMDD?: string | null;
    userName?: string | null;
  }
): boolean {
  try {
    const enabled = options?.enabled ?? isSpecialDaysEnabled(options?.userScope);
    if (!enabled) return false;

    const now = new Date();
    const todaySpecialDay = getTodaySpecialDay(now, lang, {
      birthdayMMDD: options?.birthdayMMDD,
      userName: options?.userName
    });
    if (!todaySpecialDay) return false;

    const todayDateStr = getLocalDateString(now);
    const scope = options?.userScope || "guest";
    const storageKey = `special_day_notif_sent_${scope}_${todayDateStr}_${todaySpecialDay.id}`;
    const legacyKey = `special_day_notif_sent_${todayDateStr}_${todaySpecialDay.id}`;

    if (typeof window !== "undefined") {
      if (localStorage.getItem(storageKey) || (scope === "guest" && localStorage.getItem(legacyKey))) {
        return false;
      }
    }

    const notifId = getSpecialDayNotificationId(
      todaySpecialDay,
      now.getFullYear(),
      now.getMonth() + 1,
      now.getDate()
    );
    sendNotificationFn(todaySpecialDay.title, todaySpecialDay.message, notifId, todaySpecialDay);

    if (typeof window !== "undefined") {
      localStorage.setItem(storageKey, String(Date.now()));
    }

    return true;
  } catch (err) {
    console.warn("[SpecialDays] checkAndTriggerTodaySpecialDayNotification hatası:", err);
    return false;
  }
}
