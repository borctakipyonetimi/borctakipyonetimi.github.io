/**
 * Android WebView AlarmManager JavaScript Interface Bridge
 * 
 * Bu yardımcı modül, borctakipyonetimi.github.io web uygulaması içinden
 * Android WebView'de tanımlı `window.AndroidAlarm` ve `window.Android` arayüzüne güvenli erişim sağlar.
 * Telefon kapalıyken veya ekran kilitliyken tam zamanlı sesli/titreşimli alarmların
 * donanım seviyesinde kurulmasını, yedekleme ve sistem paylaşım menüsünü yönetir.
 */

import { LocalNotifications } from "@capacitor/local-notifications";
import { getStoredAppLanguage, type SupportedLanguage } from "./i18nFormat";
import { Capacitor } from "@capacitor/core";
import { Filesystem, Directory, Encoding } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import { Browser } from "@capacitor/browser";

export interface AndroidBridgeInterface {
  setDebtAlarm?: (id: number, title: string, triggerAtMillis: number, message?: string) => void;
  cancelDebtAlarm?: (id: number) => void;
  isAvailable?: () => boolean;
  showNotification?: (title: string, message: string) => void;
  syncAllData?: (alarmsJson: string, debtsJson: string, installmentDebtsJson: string) => void;
  testDelayedNotification?: (delaySeconds: number) => void;
  showToast?: (message: string) => void;
  setNotificationFrequency?: (frequency: string) => void;
  setNotificationDays?: (daysJson: string) => void;
  setAppLanguage?: (language: string) => void;
  saveBackupFile?: (fileName: string, jsonContent: string) => boolean | void;
  saveFile?: (fileName: string, content: string, mimeType?: string) => boolean | void;
  saveImageToGallery?: (fileName: string, base64Data: string, mimeType?: string) => boolean | void;
  shareBackupFile?: (fileName: string, jsonContent: string, title?: string) => void;
  openGoogleDrive?: () => void;
  openExternalUrl?: (url: string) => void;
  isIgnoringBatteryOptimizations?: () => boolean;
  requestIgnoreBatteryOptimizations?: () => void;
  scheduleWeekdayMorningReportAlarms?: (debtsJson: string, installmentDebtsJson: string) => void;
}

declare global {
  interface Window {
    AndroidAlarm?: AndroidBridgeInterface;
    Android?: AndroidBridgeInterface;
    AndroidBridge?: AndroidBridgeInterface;
  }
}

/**
 * Android köprüsünün aktif referansını döndürür
 */
function getActiveBridge(): AndroidBridgeInterface | null {
  if (typeof window === "undefined") return null;
  if (window.AndroidAlarm) return window.AndroidAlarm;
  if (window.Android) return window.Android;
  if (window.AndroidBridge) return window.AndroidBridge;
  return null;
}

/**
 * Capacitor Local Notifications eklentisinin mevcut ve aktif olup olmadığını kontrol eder.
 */
export function isCapacitorAvailable(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return Boolean(
      Capacitor.isNativePlatform() ||
      Capacitor.isPluginAvailable("LocalNotifications") ||
      (window as any).Capacitor?.isPluginAvailable?.("LocalNotifications")
    );
  } catch {
    return false;
  }
}

/**
 * Cordova Local Notification eklentisine güvenli erişim sağlar.
 */
export function getCordovaLocalNotification() {
  if (typeof window === "undefined") return null;
  const anyWin = window as any;
  if (anyWin.cordova?.plugins?.notification?.local) {
    return anyWin.cordova.plugins.notification.local;
  }
  return null;
}

/**
 * Cordova Local Notification eklentisinin cihazda mevcut olup olmadığını kontrol eder.
 */
export function isCordovaLocalNotificationAvailable(): boolean {
  return Boolean(getCordovaLocalNotification());
}

/**
 * Android köprüsünün, Capacitor'ün veya Cordova'nın mevcut olup olmadığını test eder.
 */
export function isAndroidAlarmBridgeAvailable(): boolean {
  if (typeof window === "undefined") return false;
  try {
    if (isCapacitorAvailable()) return true;
    if (isCordovaLocalNotificationAvailable()) return true;
    const bridge = getActiveBridge();
    return Boolean(
      bridge && (
        typeof bridge.setDebtAlarm === "function" ||
        typeof bridge.saveFile === "function" ||
        typeof bridge.saveBackupFile === "function" ||
        typeof bridge.shareBackupFile === "function" ||
        typeof bridge.saveImageToGallery === "function" ||
        bridge.isAvailable?.()
      )
    );
  } catch {
    return false;
  }
}

/**
 * BİLDİRİM VE ALARM SERVİSİ AKTİF:
 * Bildirim planlayıcı ve zamanlayıcı servisleri güvenli try/catch korumasıyla devrededir.
 */
export const IS_NOTIFICATIONS_ISOLATED = false;

/**
 * Android WebView köprüsüne kullanıcının seçtiği bildirim sıklığını bildirir ("1", "2", "3", "4", "hourly").
 */
export function setAndroidNotificationFrequency(frequency: string): void {
  try {
    const bridge = getActiveBridge();
    if (bridge && typeof bridge.setNotificationFrequency === "function") {
      bridge.setNotificationFrequency(frequency);
    }
  } catch (err) {
    console.warn("[AndroidAlarmBridge] setNotificationFrequency hatası:", err);
  }
}

/**
 * Android WebView köprüsüne kullanıcının seçtiği bildirim günlerini JSON dizisi olarak bildirir ([0..6]).
 */
export function setAndroidNotificationDays(days: number[]): void {
  try {
    const bridge = getActiveBridge();
    if (bridge && typeof bridge.setNotificationDays === "function") {
      bridge.setNotificationDays(JSON.stringify(days));
    }
  } catch (err) {
    console.warn("[AndroidAlarmBridge] setNotificationDays hatası:", err);
  }
}

/**
 * Android WebView köprüsüne kullanıcının seçtiği uygulama dilini ("tr" | "en") bildirir.
 */
export function setAndroidAppLanguage(lang?: SupportedLanguage): void {
  try {
    const activeLang = (lang || getStoredAppLanguage()) === "en" ? "en" : "tr";
    const bridge = getActiveBridge();
    if (bridge && typeof bridge.setAppLanguage === "function") {
      bridge.setAppLanguage(activeLang);
    }
  } catch (err) {
    console.warn("[AndroidAlarmBridge] setAppLanguage hatası:", err);
  }
}

/**
 * Android Doze modu ve pil optimizasyonunun devredışı olup olmadığını sorgular.
 */
export function isBatteryOptimizationIgnored(): boolean {
  try {
    const bridge = getActiveBridge();
    if (bridge && typeof bridge.isIgnoringBatteryOptimizations === "function") {
      return bridge.isIgnoringBatteryOptimizations();
    }
    return true;
  } catch {
    return true;
  }
}

/**
 * Android Doze modu ve arka plan kısıtlamalarını aşmak için pil optimizasyonu muafiyeti ister.
 */
export function requestBatteryOptimizationExemption(): void {
  try {
    const bridge = getActiveBridge();
    if (bridge && typeof bridge.requestIgnoreBatteryOptimizations === "function") {
      bridge.requestIgnoreBatteryOptimizations();
    }
  } catch (err) {
    console.warn("[AndroidAlarmBridge] requestIgnoreBatteryOptimizations hatası:", err);
  }
}

export const REMINDER_NOTIFICATION_CHANNEL_ID = "debt_reminders_v2";
export const REMINDER_NOTIFICATION_SOUND = "butcempro.wav";

let isRequestingPermission = false;

/**
 * Android 8.0+ için yüksek öncelikli özel sesli/titreşimli bildirim kanalını yapılandırır.
 */
export async function initCapacitorNotificationChannel(lang?: SupportedLanguage): Promise<void> {
  if (IS_NOTIFICATIONS_ISOLATED) return;
  if (typeof window === "undefined" || !isCapacitorAvailable()) return;
  try {
    const isEn = (lang || getStoredAppLanguage()) === "en";
    if (typeof (LocalNotifications as any)?.deleteChannel === "function") {
      await LocalNotifications.deleteChannel({ id: "debt_reminders" }).catch(() => {});
      await LocalNotifications.deleteChannel({ id: "butcem_pro_alarms" }).catch(() => {});
    }
    if (typeof (LocalNotifications as any)?.createChannel === "function") {
      await LocalNotifications.createChannel({
        id: REMINDER_NOTIFICATION_CHANNEL_ID,
        name: isEn ? "Debt and Payment Reminders" : "Borç ve Ödeme Hatırlatıcıları",
        description: isEn
          ? "System notifications and reminders for upcoming debts and installments"
          : "Vadesi gelen borçlar ve taksitler için sistem bildirimleri ve hatırlatıcıları",
        importance: 5,
        visibility: 1,
        sound: REMINDER_NOTIFICATION_SOUND,
        vibration: true,
        lights: true,
        lightColor: "#4F46E5"
      }).catch(() => {});
    }
  } catch (e) {
    // Graceful degradation
  }
}

/**
 * Localizes known system-generated alarm title prefixes to match the active app language.
 */
export function localizeAlarmTitle(rawTitle: string, lang?: SupportedLanguage): string {
  if (!rawTitle) return rawTitle;
  const isEn = (lang || getStoredAppLanguage()) === "en";
  let result = rawTitle;
  if (isEn) {
    result = result
      .replace(/^Borç Son Ödeme Tarihi:\s*/i, "Debt Due Date: ")
      .replace(/^Taksit Son Ödeme:\s*/i, "Installment Due: ")
      .replace(/\((\d+)\/(\d+)\.\s*Taksit\)/gi, "(Installment $1/$2)");
  } else {
    result = result
      .replace(/^Debt Due Date:\s*/i, "Borç Son Ödeme Tarihi: ")
      .replace(/^Installment Due:\s*/i, "Taksit Son Ödeme: ")
      .replace(/\(Installment\s+(\d+)\/(\d+)\)/gi, "($1/$2. Taksit)");
  }
  return result;
}

export function localizeNotificationText(rawText: string, lang?: SupportedLanguage): string {
  if (!rawText) return rawText;
  const isEn = (lang || getStoredAppLanguage()) === "en";
  let result = rawText;

  if (isEn) {
    result = result
      .replace(/^Borç Ödemesi:\s*/i, "Debt Payment: ")
      .replace(/^Borç Son Ödeme Tarihi:\s*/i, "Debt Due Date: ")
      .replace(/^Taksit Son Ödeme:\s*/i, "Installment Due: ")
      .replace(/\((\d+)\/(\d+)\.\s*Taksit\)/gi, "(Installment $1/$2)")
      .replace(/\(Taksit\s+(\d+)\/(\d+)\)/gi, "(Installment $1/$2)")
      .replace(/⏰\s*Ödeme Hatırlatıcısı Kuruldu\s*-\s*/gi, "⏰ Payment Reminder Set - ")
      .replace(/\(Tarih Belirtilmedi\)/gi, "(Date Not Set)")
      .replace(/⏰\s*HATIRLATICI SİNYALİ:\s*/gi, "⏰ REMINDER: ")
      .replace(/\(Ödeme Tarihi Geldi\)/gi, "(Due Date Reached)")
      .replace(/Ödeme Hatırlatıcısı Kuruldu!\s*⏰/gi, "Payment Reminder Set! ⏰")
      .replace(/Ödeme Zamanı Geldi!\s*⏰/gi, "Payment Due! ⏰")
      .replace(/Bütçem Pro:\s*Günlük Sabah Borç Raporu/gi, "Budget Pro: Daily Morning Debt Report")
      .replace(/⚠️\s*Vadesi Geçmiş Ödeme:\s*/gi, "⚠️ Overdue Payment: ")
      .replace(/⚠️\s*Gecikmiş Borç:\s*/gi, "⚠️ Overdue Debt: ")
      .replace(/⚠️\s*Gecikmiş Taksit:\s*/gi, "⚠️ Overdue Installment: ")
      .replace(/⚠️\s*Geciken Taksit:\s*/gi, "⚠️ Overdue Installment: ")
      .replace(/🚨\s*Son Ödeme Günü Bugün!/gi, "🚨 Due Date Is Today!")
      .replace(/🚨\s*Taksit Günü Bugün!/gi, "🚨 Installment Due Today!")
      .replace(/⏰\s*Son\s+(\d+)\s+Gün Kaldı!/gi, (_, d) => `⏰ ${d} ${d === "1" ? "Day" : "Days"} Left!`)
      .replace(/⏰\s*Taksite Son\s+(\d+)\s+Gün!/gi, (_, d) => `⏰ ${d} ${d === "1" ? "Day" : "Days"} Left for Installment!`)
      .replace(/Vadesi\s+(\d+)\s+gün geçti!\s*Ödenmesi gereken kalan tutar:/gi, (_, d) => `Overdue by ${d} ${d === "1" ? "day" : "days"}! Remaining balance:`)
      .replace(/Vadesi\s+(\d+)\s+gün geçti!\s*Taksit Tutarı:/gi, (_, d) => `Overdue by ${d} ${d === "1" ? "day" : "days"}! Installment amount:`)
      .replace(/Vadesi\s+(\d+)\s+gün geçti!/gi, (_, d) => `Overdue by ${d} ${d === "1" ? "day" : "days"}!`)
      .replace(/Son ödeme tarihine\s+BUGÜN\s+kaldı!/gi, "Due TODAY!")
      .replace(/Son ödeme tarihine\s+(\d+)\s+gün\s+kaldı!/gi, (_, d) => `${d} ${d === "1" ? "day" : "days"} left until due date!`)
      .replace(/Kalan Tutar:/gi, "Remaining:")
      .replace(/Taksit Tutarı:/gi, "Installment amount:")
      .replace(/başlıklı alarmınız kuruldu\./gi, "alarm has been scheduled.")
      .replace(/otomatik oluşturulup cihazınıza kaydedildi\./gi, "was automatically created and saved to your device.")
      .replace(/başlıklı ödemeniz için hatırlatma zamanı geldi\./gi, "payment reminder time has arrived.")
      .replace(/Vadesi gelen ödemeniz:/gi, "Upcoming payment:")
      .replace(/Hoş Geldiniz!/gi, "Welcome!")
      .replace(/Veritabanı temizlendi/gi, "Database cleared")
      .replace(/Yedekleme/gi, "Backup")
      .replace(/Sistem Bildirimi/gi, "System Notification")
      .replace(/(\d[\d.,]*)\s*TL\b/g, "$1 TRY");
  } else {
    result = result
      .replace(/^Debt Payment:\s*/i, "Borç Ödemesi: ")
      .replace(/^Debt Due Date:\s*/i, "Borç Son Ödeme Tarihi: ")
      .replace(/^Installment Due:\s*/i, "Taksit Son Ödeme: ")
      .replace(/\(Installment\s+(\d+)\/(\d+)\)/gi, "($1/$2. Taksit)")
      .replace(/⏰\s*Payment Reminder Set\s*-\s*/gi, "⏰ Ödeme Hatırlatıcısı Kuruldu - ")
      .replace(/\(Date Not Set\)/gi, "(Tarih Belirtilmedi)")
      .replace(/⏰\s*REMINDER:\s*/gi, "⏰ HATIRLATICI SİNYALİ: ")
      .replace(/\(Due Date Reached\)/gi, "(Ödeme Tarihi Geldi)")
      .replace(/Payment Reminder Set!\s*⏰/gi, "Ödeme Hatırlatıcısı Kuruldu! ⏰")
      .replace(/Payment Due!\s*⏰/gi, "Ödeme Zamanı Geldi! ⏰")
      .replace(/Budget Pro:\s*Daily Morning Debt Report/gi, "Bütçem Pro: Günlük Sabah Borç Raporu")
      .replace(/⚠️\s*Overdue Payment:\s*/gi, "⚠️ Vadesi Geçmiş Ödeme: ")
      .replace(/⚠️\s*Overdue Debt:\s*/gi, "⚠️ Gecikmiş Borç: ")
      .replace(/⚠️\s*Overdue Installment:\s*/gi, "⚠️ Gecikmiş Taksit: ")
      .replace(/🚨\s*Due Date Is Today!/gi, "🚨 Son Ödeme Günü Bugün!")
      .replace(/🚨\s*Installment Due Today!/gi, "🚨 Taksit Günü Bugün!")
      .replace(/⏰\s*(\d+)\s+Days?\s+Left for Installment!/gi, "⏰ Taksite Son $1 Gün!")
      .replace(/⏰\s*(\d+)\s+Days?\s+Left!/gi, "⏰ Son $1 Gün Kaldı!")
      .replace(/Overdue by\s+(\d+)\s+days?!\s*Remaining balance:/gi, "Vadesi $1 gün geçti! Ödenmesi gereken kalan tutar:")
      .replace(/Overdue by\s+(\d+)\s+days?!\s*Installment amount:/gi, "Vadesi $1 gün geçti! Taksit Tutarı:")
      .replace(/Overdue by\s+(\d+)\s+days?!/gi, "Vadesi $1 gün geçti!")
      .replace(/Due TODAY!/gi, "Son ödeme tarihine BUGÜN kaldı!")
      .replace(/(\d+)\s+days?\s+left until due date!/gi, "Son ödeme tarihine $1 gün kaldı!")
      .replace(/Remaining:/gi, "Kalan Tutar:")
      .replace(/Installment amount:/gi, "Taksit Tutarı:")
      .replace(/alarm has been scheduled\./gi, "başlıklı alarmınız kuruldu.")
      .replace(/was automatically created and saved to your device\./gi, "otomatik oluşturulup cihazınıza kaydedildi.")
      .replace(/Upcoming payment:/gi, "Vadesi gelen ödemeniz:")
      .replace(/(\d[\d.,]*)\s*TRY\b/g, "$1 TL");
  }

  return result;
}

/**
 * Capacitor yerel bildirim iznini denetler ve ister (Çakışma ve çökme korumalı).
 */
export async function requestCapacitorNotificationPermission(): Promise<boolean> {
  if (IS_NOTIFICATIONS_ISOLATED) return false;
  if (typeof window === "undefined" || !isCapacitorAvailable()) return false;
  if (isRequestingPermission) return false;

  try {
    const activeLang: SupportedLanguage = getStoredAppLanguage() === "en" ? "en" : "tr";
    const check = await LocalNotifications.checkPermissions().catch(() => ({ display: "denied" }));
    if (check?.display === "granted") {
      await initCapacitorNotificationChannel(activeLang).catch(() => {});
      return true;
    }

    isRequestingPermission = true;
    try {
      const requested = await LocalNotifications.requestPermissions().catch(() => ({ display: "denied" }));
      await initCapacitorNotificationChannel(activeLang).catch(() => {});
      return requested?.display === "granted";
    } finally {
      isRequestingPermission = false;
    }
  } catch (err) {
    console.warn("[Capacitor LocalNotifications] İzin sorgulama uyarısı:", err);
    return false;
  }
}

/**
 * Tarih metnini veya zaman damgasını yerel saat dilimine göre milisaniyeye çevirir.
 * Saat belirtilmemişse sabah 09:00'ı baz alır; bugün içinse birkaç dakika sonraya kurar.
 */
export function parseAlarmDateToMillis(dateStr?: string, timestamp?: number): number | null {
  if (timestamp && !isNaN(Number(timestamp))) {
    return Number(timestamp);
  }
  if (!dateStr || typeof dateStr !== "string") return null;

  try {
    if (dateStr.includes("T")) {
      const [datePart, timePart] = dateStr.split("T");
      const [year, month, day] = datePart.split("-").map(Number);
      const [hour, minute] = timePart.split(":").map(Number);
      const d = new Date(year, month - 1, day, hour || 0, minute || 0, 0, 0);
      return isNaN(d.getTime()) ? null : d.getTime();
    } else {
      const [year, month, day] = dateStr.split("-").map(Number);
      // Saat belirtilmemişse sabah 09:00'da uyandırma yap
      const d = new Date(year, month - 1, day, 9, 0, 0, 0);
      const now = new Date();
      // Eğer seçilen gün bugün ise ve saat 09:00'ı geçmişse, kullanıcının testi görebilmesi için 2 dakika sonrasına kur
      if (
        d.getTime() <= now.getTime() &&
        year === now.getFullYear() &&
        (month - 1) === now.getMonth() &&
        day === now.getDate()
      ) {
        return now.getTime() + 2 * 60 * 1000;
      }
      return isNaN(d.getTime()) ? null : d.getTime();
    }
  } catch {
    const fallback = new Date(dateStr).getTime();
    return isNaN(fallback) ? null : fallback;
  }
}

/**
 * Capacitor LocalNotifications üzerinden arka planda/ekran kapalıyken çalan alarm kurar.
 * Android 12+ Exact Alarm izin kontrolü ve SecurityException korumalıdır (Exact -> Inexact fallback).
 */
export async function scheduleCapacitorAlarm(
  id: number,
  title: string,
  triggerAtMillis: number,
  message?: string,
  extraDetails?: {
    debtId?: number | string;
    borcAdi?: string;
    miktar?: string | number;
    tarih?: string;
    durum?: string;
    imageUrl?: string;
    dayOffset?: number;
    [key: string]: any;
  }
): Promise<boolean> {
  if (IS_NOTIFICATIONS_ISOLATED) return false;
  if (triggerAtMillis <= Date.now()) return false;
  if (typeof window === "undefined" || !isCapacitorAvailable()) return false;

  try {
    const isEn = getStoredAppLanguage() === "en";
    // Android bildirim kanalını hazırla
    await initCapacitorNotificationChannel(isEn ? "en" : "tr").catch(() => {});

    const safeId = Math.abs(Number(id)) || Math.floor(Math.random() * 100000);
    const safeTitle = title.trim() || (isEn ? "🚨 Budget Pro: Payment Reminder!" : "🚨 Bütçem Pro: Ödeme Hatırlatıcı!");

    // Zengin ve Açıklayıcı Format (Alt alta düzenli satırlar ve emojiler)
    let safeMessage = message?.trim() || "";
    if (!safeMessage || (!safeMessage.includes("💰") && !safeMessage.includes("📅"))) {
      const borcAdi = extraDetails?.borcAdi || safeTitle.replace(/[🚨⏰🔔]/g, "").trim() || (isEn ? "Payment / Debt" : "Ödeme / Borç");
      const miktar = extraDetails?.miktar ? `${extraDetails.miktar}` : "";
      const tarih = extraDetails?.tarih || new Date(triggerAtMillis).toLocaleDateString(isEn ? "en-US" : "tr-TR");
      const durum = extraDetails?.durum || (isEn ? "Please check to avoid late fees!" : "Gecikmemesi için lütfen kontrol edin!");

      safeMessage = isEn
        ? [
            `💰 Debt: ${borcAdi}`,
            miktar ? `💵 Amount: ${miktar.includes("TL") || miktar.includes("₺") || miktar.includes("TRY") ? miktar : `${miktar} TRY`}` : "",
            `📅 Due Date: ${tarih}`,
            `⚠️ Status: ${durum}`
          ].filter(Boolean).join("\n")
        : [
            `💰 Borç: ${borcAdi}`,
            miktar ? `💵 Miktar: ${miktar.includes("TL") || miktar.includes("₺") ? miktar : `${miktar} TL`}` : "",
            `📅 Son Tarih: ${tarih}`,
            `⚠️ Durum: ${durum}`
          ].filter(Boolean).join("\n");
    }

    const summaryText = isEn ? "Don't forget to review your payment details." : "Ödeme detaylarınızı kontrol etmeyi unutmayın.";

    // Sessiz izin durumu denetimi (arka planda diyalog patlatarak çökme oluşturmaz)
    try {
      const perm = await LocalNotifications.checkPermissions().catch(() => ({ display: "denied" }));
      if (perm?.display !== "granted") {
        return false;
      }
    } catch {
      // Desteklenmiyorsa devam et
    }

    // Aynı id ile önceden kalma bildirim varsa temizle
    try {
      await LocalNotifications.cancel({ notifications: [{ id: safeId }] }).catch(() => {});
    } catch {}

    // 1. ADIM: Exact Alarm ile planlamayı dene (Android 12 öncesi veya SCHEDULE_EXACT_ALARM izni verilmiş cihazlar için tam saatli)
    try {
      await LocalNotifications.schedule({
        notifications: [
          {
            id: safeId,
            title: safeTitle,
            body: safeMessage,
            largeBody: safeMessage,
            summaryText: summaryText,
            schedule: {
              at: new Date(triggerAtMillis),
              allowWhileIdle: true,
              exact: true,
              forceShow: true
            },
            channelId: REMINDER_NOTIFICATION_CHANNEL_ID,
            sound: REMINDER_NOTIFICATION_SOUND,
            autoCancel: true,
            smallIcon: 'ic_stat_notify',
            largeIcon: 'ic_stat_notify_large',
            iconColor: '#10B981',
            android: {
              summaryText: summaryText,
              priority: 'max',
              visibility: 'public'
            },
            extra: {
              id: safeId,
              title: safeTitle,
              triggerAtMillis,
              body: safeMessage
            }
          } as any
        ]
      });
      console.log(`[Capacitor LocalNotifications] Zengin Alarm #${safeId} kuruldu (exact & allowWhileIdle) (${new Date(triggerAtMillis).toLocaleString()})`);
      return true;
    } catch (exactErr: any) {
      // 2. ADIM: Android 12+ SecurityException (Exact Alarm izni yok) durumunda uygulamanın çökmesini engelle; esnek inexact fallback ile kur
      console.warn(`[Capacitor LocalNotifications] Exact alarm izni verilmemiş, esnek alarm fallback uygulanıyor:`, exactErr?.message || exactErr);
      try {
        await LocalNotifications.schedule({
          notifications: [
            {
              id: safeId,
              title: safeTitle,
              body: safeMessage,
              largeBody: safeMessage,
              summaryText: summaryText,
              schedule: {
                at: new Date(triggerAtMillis),
                allowWhileIdle: true,
                exact: false
              },
              channelId: REMINDER_NOTIFICATION_CHANNEL_ID,
              sound: REMINDER_NOTIFICATION_SOUND,
              autoCancel: true,
              smallIcon: 'ic_stat_notify',
              iconColor: '#10B981'
            } as any
          ]
        });
        console.log(`[Capacitor LocalNotifications] Zengin Alarm #${safeId} esnek modda (inexact fallback) kuruldu.`);
        return true;
      } catch (fallbackErr) {
        console.warn("[Capacitor LocalNotifications] Fallback schedule hatası yakalandı:", fallbackErr);
        return false;
      }
    }
  } catch (err) {
    console.warn("[Capacitor LocalNotifications] schedule error safely caught:", err);
    return false;
  }
}

/**
 * Ekran kapalıyken veya uygulama arka plandayken işletim sistemi seviyesinde uyanma garantili anlık bildirim fırlatır.
 * Android Doze Modu baypası için allowWhileIdle: true ve exact alarm fallback parametrelerini uygular.
 */
export async function sendInstantCapacitorNotification(
  title: string,
  message: string,
  id?: number
): Promise<boolean> {
  if (IS_NOTIFICATIONS_ISOLATED) return false;
  if (typeof window === "undefined" || !isCapacitorAvailable()) return false;
  try {
    const isEn = getStoredAppLanguage() === "en";
    await initCapacitorNotificationChannel(isEn ? "en" : "tr").catch(() => {});
    const safeId = id !== undefined && id !== null && !isNaN(Number(id)) ? Math.abs(Number(id)) : (Math.floor(Math.random() * 900000) + 100000);
    const safeTitle = title.trim() || (isEn ? "🚨 Budget Pro: Payment Reminder!" : "🚨 Bütçem Pro: Ödeme Hatırlatıcı!");
    const safeMessage = message.trim() || (isEn ? "Scheduled payment or debt reminder." : "Planlanmış ödeme veya borç hatırlatması.");

    try {
      await LocalNotifications.cancel({ notifications: [{ id: safeId }] }).catch(() => {});
    } catch {}

    const summary = isEn ? "Don't forget to review your payment details." : "Ödeme detaylarınızı kontrol etmeyi unutmayın.";
    const notifPayload = {
      id: safeId,
      title: safeTitle,
      body: safeMessage,
      largeBody: safeMessage,
      summaryText: summary,
      channelId: REMINDER_NOTIFICATION_CHANNEL_ID,
      sound: REMINDER_NOTIFICATION_SOUND,
      autoCancel: true,
      smallIcon: "ic_stat_notify",
      largeIcon: "ic_stat_notify_large",
      iconColor: "#10B981",
      android: {
        summaryText: summary,
        priority: "max",
        visibility: "public"
      },
      extra: { id: safeId, title: safeTitle, body: safeMessage }
    };

    // 1. Exact Alarm dene
    try {
      await LocalNotifications.schedule({
        notifications: [
          {
            ...notifPayload,
            schedule: {
              at: new Date(Date.now() + 100),
              allowWhileIdle: true,
              exact: true,
              forceShow: true
            }
          } as any
        ]
      });
      return true;
    } catch (exactErr) {
      // 2. Inexact fallback
      try {
        await LocalNotifications.schedule({
          notifications: [
            {
              ...notifPayload,
              schedule: {
                at: new Date(Date.now() + 100),
                allowWhileIdle: true,
                exact: false
              }
            } as any
          ]
        });
        return true;
      } catch (fallbackErr) {
        console.warn("[sendInstantCapacitorNotification] fallback error:", fallbackErr);
        return false;
      }
    }
  } catch (err) {
    console.warn("[sendInstantCapacitorNotification] error safely caught:", err);
    return false;
  }
}

/**
 * Capacitor LocalNotifications üzerinden alarmı iptal eder.
 */
export async function cancelCapacitorAlarm(id: number): Promise<boolean> {
  if (IS_NOTIFICATIONS_ISOLATED) return false;
  try {
    const safeId = Math.abs(Number(id));
    if (!safeId || isNaN(safeId)) return false;
    await LocalNotifications.cancel({
      notifications: [{ id: safeId }]
    });
    console.log(`[Capacitor LocalNotifications] Alarm #${safeId} iptal edildi.`);
    return true;
  } catch (err) {
    console.warn("[Capacitor LocalNotifications] cancel error:", err);
    return false;
  }
}

/**
 * Capacitor bildirim tıklama ve alma dinleyicilerini kurar.
 */
export function setupCapacitorNotificationListeners(onAction?: (notification: any) => void) {
  if (IS_NOTIFICATIONS_ISOLATED) return;
  if (typeof window === "undefined" || !isCapacitorAvailable()) return;
  try {
    const p1 = LocalNotifications.addListener("localNotificationReceived", (notification) => {
      console.log("[Capacitor LocalNotifications] Bildirim ekrana ulaştı:", notification);
    });
    if (p1 && typeof (p1 as any).catch === "function") {
      (p1 as any).catch(() => {});
    }

    const p2 = LocalNotifications.addListener("localNotificationActionPerformed", (action) => {
      console.log("[Capacitor LocalNotifications] Bildirime tıklandı:", action);
      if (onAction) {
        onAction(action.notification);
      }
    });
    if (p2 && typeof (p2 as any).catch === "function") {
      (p2 as any).catch(() => {});
    }
  } catch (e) {
    // Desteklenmeyen ortamlarda sessizce geç
  }
}

/**
 * Tekil bir borç veya taksit hatırlatıcısını Capacitor, Cordova ve Android AlarmManager'a kaydeder.
 */
export function scheduleAndroidDebtAlarm(
  id: number,
  title: string,
  triggerAtMillis: number,
  message?: string
): boolean {
  if (IS_NOTIFICATIONS_ISOLATED) return false;
  const isEn = getStoredAppLanguage() === "en";
  const safeTitle = title.trim() || (isEn ? "Payment Reminder ⏰" : "Ödeme Hatırlatması ⏰");
  const safeMessage = message?.trim() || (isEn ? `Upcoming debt payment: ${safeTitle}` : `Vadesi gelen borcunuz: ${safeTitle}`);
  
  // Geçmiş tarihlere alarm kurulmaz
  if (triggerAtMillis <= Date.now()) {
    return false;
  }

  let isScheduled = false;

  // 1. Capacitor LocalNotifications (Modern Android 13/14, Doze modu & allowWhileIdle desteği)
  scheduleCapacitorAlarm(id, safeTitle, triggerAtMillis, safeMessage).catch(() => {});
  isScheduled = true;

  // 2. Cordova Local Notification Plugin fallback
  const cordovaLocal = getCordovaLocalNotification();
  if (cordovaLocal && typeof cordovaLocal.schedule === "function") {
    try {
      cordovaLocal.schedule({
        id: Number(id),
        title: safeTitle,
        text: safeMessage,
        trigger: { at: new Date(triggerAtMillis) },
        foreground: true,
        vibrate: true,
        sound: false,
        priority: 2,
        wakeup: true,
        smallIcon: "res://icon",
        data: { id: Number(id), title: safeTitle, message: safeMessage }
      });
      isScheduled = true;
    } catch (cErr) {
      console.warn("[Cordova LocalNotification] schedule çağrısı hatası:", cErr);
    }
  }

  // 3. Android WebView AlarmManager Bridge fallback
  const bridge = getActiveBridge();
  if (bridge && typeof bridge.setDebtAlarm === "function") {
    try {
      bridge.setDebtAlarm(id, safeTitle, triggerAtMillis, safeMessage);
      isScheduled = true;
    } catch (err) {
      console.warn("[AndroidAlarmBridge] setDebtAlarm çağrılırken hata:", err);
    }
  }

  return isScheduled;
}

/**
 * Belirli bir alarmı Capacitor, Cordova ve Android AlarmManager'dan siler.
 */
export function cancelAndroidDebtAlarm(id: number): boolean {
  if (IS_NOTIFICATIONS_ISOLATED) return false;
  let isCancelled = false;

  // 1. Capacitor LocalNotifications
  cancelCapacitorAlarm(id).catch(() => {});
  isCancelled = true;

  // 2. Cordova Local Notification
  const cordovaLocal = getCordovaLocalNotification();
  if (cordovaLocal && typeof cordovaLocal.cancel === "function") {
    try {
      cordovaLocal.cancel(Number(id));
      isCancelled = true;
    } catch (cErr) {
      console.warn("[Cordova LocalNotification] cancel hatası:", cErr);
    }
  }

  // 3. Android WebView Bridge
  const bridge = getActiveBridge();
  if (bridge && typeof bridge.cancelDebtAlarm === "function") {
    try {
      bridge.cancelDebtAlarm(id);
      isCancelled = true;
    } catch (err) {
      console.warn("[AndroidAlarmBridge] cancelDebtAlarm çağrılırken hata:", err);
    }
  }

  return isCancelled;
}

/**
 * Tüm alarmları, borçları ve taksitleri Android cihazın donanım katmanına (AlarmManager & Capacitor LocalNotifications) senkronize eder.
 * Telefon kapalıyken veya ekran kilitliyken hem vadesi gelen alarmların hem de borç ve taksit uyarılarının gelmesini sağlar.
 */
export function syncAllDebtsAndAlarmsToAndroid(
  alarms: any[],
  debts: any[],
  installmentDebts: any[]
): boolean {
  if (IS_NOTIFICATIONS_ISOLATED) return true;
  try {
    const now = Date.now();
    // 0. Önce aktif uygulama dilini Android donanım köprüsüne senkronize et
    setAndroidAppLanguage(getStoredAppLanguage());

    // 1. Manuel alarmları donanıma senkronize et
    syncAllAlarmsToAndroid(alarms || []);

    // 2. Android WebView köprüsüne toplu veri aktarımı (tek seferde güvenli JSON aktarımı)
    const bridge = getActiveBridge();
    if (!bridge) {
      return true;
    }

    try {
      const alarmsJson = JSON.stringify(alarms || []);
      const debtsJson = JSON.stringify(debts || []);
      const installmentDebtsJson = JSON.stringify(installmentDebts || []);

      if (typeof bridge.syncAllData === "function") {
        bridge.syncAllData(alarmsJson, debtsJson, installmentDebtsJson);
        console.log("[AndroidAlarmBridge] syncAllData çağrıldı (alarmlar, borçlar, taksitler donanıma yazıldı).");
        return true;
      }
      return true;
    } catch (err) {
      console.warn("[AndroidAlarmBridge] syncAllDebtsAndAlarmsToAndroid hatası:", err);
      return false;
    }
  } catch (globalSyncErr) {
    console.warn("[AndroidAlarmBridge] syncAllDebtsAndAlarmsToAndroid global catch:", globalSyncErr);
    return false;
  }
}

/**
 * Sistemdeki tüm aktif ve gelecekteki alarmları tek seferde Capacitor ve Android ile senkronize eder.
 */
export function syncAllAlarmsToAndroid(
  alarms: Array<{ id: number; title: string; date?: string; timestamp?: number }>
): number {
  if (IS_NOTIFICATIONS_ISOLATED) {
    return 0;
  }
  if (!Array.isArray(alarms) || alarms.length === 0) {
    return 0;
  }

  const now = Date.now();
  let scheduledCount = 0;

  alarms.forEach((alarm) => {
    const triggerMillis = parseAlarmDateToMillis(alarm.date, alarm.timestamp);

    if (triggerMillis && triggerMillis > now) {
      const isEn = getStoredAppLanguage() === "en";
      const alarmTitle = localizeAlarmTitle(alarm.title || "", isEn ? "en" : "tr") || (isEn ? "Payment Reminder" : "Ödeme Hatırlatması");
      const tarih = alarm.date
        ? new Date(alarm.date).toLocaleString(isEn ? "en-US" : "tr-TR")
        : (isEn ? "Scheduled Time" : "Belirtilen Zaman");
      const statusTxt = isEn ? "Please check to avoid late fees!" : "Gecikmemesi için lütfen kontrol edin!";
      const richBody = isEn
        ? `💰 Debt: ${alarmTitle}\n📅 Due Date: ${tarih}\n⚠️ Status: ${statusTxt}`
        : `💰 Borç: ${alarmTitle}\n📅 Son Tarih: ${tarih}\n⚠️ Durum: ${statusTxt}`;
      const headerTitle = isEn ? "🚨 Budget Pro: Payment Reminder!" : "🚨 Bütçem Pro: Ödeme Hatırlatıcı!";

      scheduleCapacitorAlarm(
        alarm.id,
        headerTitle,
        triggerMillis,
        richBody,
        {
          borcAdi: alarmTitle,
          tarih,
          durum: statusTxt
        }
      ).catch(() => {});

      scheduleAndroidDebtAlarm(
        alarm.id,
        headerTitle,
        triggerMillis,
        richBody
      );
      scheduledCount++;
    }
  });

  return scheduledCount;
}

/**
 * Ekran kapalıyken veya uygulama arka plandayken bildirim test etmek için 5 sn sonra çalan donanım alarmını kurar.
 */
export function testAndroidBackgroundAlarm(delaySeconds: number = 5): boolean {
  if (IS_NOTIFICATIONS_ISOLATED) return false;
  try {
    const bridge = getActiveBridge();
    if (bridge && typeof bridge.testDelayedNotification === "function") {
      bridge.testDelayedNotification(delaySeconds);
      return true;
    }
    const trigger = Date.now() + (delaySeconds * 1000);
    const isEn = getStoredAppLanguage() === "en";
    const testBody = isEn
      ? `💰 Debt: Sample Rent Payment\n💵 Amount: 15,000 TRY\n📅 Due Date: Today\n⚠️ Status: Please check to avoid late fees!`
      : `💰 Borç: Örnek Kira Ödemesi\n💵 Miktar: 15.000 TL\n📅 Son Tarih: Bugün\n⚠️ Durum: Gecikmemesi için lütfen kontrol edin!`;
    return scheduleAndroidDebtAlarm(777777, isEn ? "🚨 Budget Pro: Payment Reminder!" : "🚨 Bütçem Pro: Ödeme Hatırlatıcı!", trigger, testBody);
  } catch (e) {
    console.warn("[AndroidAlarmBridge] testAndroidBackgroundAlarm hatası:", e);
    return false;
  }
}

/**
 * Android cihazın İndirilenler / Documents klasörüne belirlenen dosya adıyla kaydeder.
 */
export function saveAndroidNativeFile(fileName: string, content: string, mimeType: string = "application/json"): boolean {
  const bridge = getActiveBridge();
  if (bridge) {
    try {
      if (typeof bridge.saveFile === "function") {
        bridge.saveFile(fileName, content, mimeType);
        return true;
      } else if (typeof bridge.saveBackupFile === "function") {
        bridge.saveBackupFile(fileName, content);
        return true;
      }
    } catch (e) {
      console.warn("[AndroidAlarmBridge] saveAndroidNativeFile hatası:", e);
    }
  }

  // Capacitor Native Desteği (APK Ortamı)
  if (Capacitor.isNativePlatform()) {
    (async () => {
      try {
        const isBase64 = content.startsWith("data:") || mimeType.startsWith("image/") || mimeType.includes("pdf");
        const cleanContent = isBase64 && content.includes(",") ? content.split(",")[1] : content;
        const cacheRes = await Filesystem.writeFile({
          path: fileName,
          data: cleanContent,
          directory: Directory.Cache,
          encoding: isBase64 ? undefined : Encoding.UTF8,
          recursive: true
        });
        let docsOk = false;
        try {
          await Filesystem.writeFile({
            path: fileName,
            data: cleanContent,
            directory: Directory.Documents,
            encoding: isBase64 ? undefined : Encoding.UTF8,
            recursive: true
          });
          docsOk = true;
        } catch {
          try {
            await Filesystem.writeFile({
              path: `ButcemPro/${fileName}`,
              data: cleanContent,
              directory: Directory.Documents,
              encoding: isBase64 ? undefined : Encoding.UTF8,
              recursive: true
            });
            docsOk = true;
          } catch {}
        }
        if (!docsOk || mimeType.includes("pdf")) {
          await Share.share({
            title: fileName,
            url: cacheRes.uri,
            dialogTitle: getStoredAppLanguage() === "en" ? "Save or Share File" : "Dosyayı Kaydet veya Paylaş"
          }).catch(() => {});
        }
      } catch (err) {
        console.warn("[AndroidAlarmBridge] Capacitor writeFile hatası:", err);
      }
    })();
    return true;
  }

  return false;
}

/**
 * Android cihazın İndirilenler (Downloads) klasörüne belirlenen dosya adıyla JSON kaydeder.
 */
export function saveAndroidNativeBackupFile(fileName: string, jsonContent: string): boolean {
  return saveAndroidNativeFile(fileName, jsonContent, "application/json");
}

/**
 * Android cihazın Galeri / Fotoğraflar (Pictures) klasörüne resim/dekont kaydeder.
 */
export function saveAndroidNativeImageToGallery(fileName: string, base64Data: string, mimeType: string = "image/jpeg"): boolean {
  const bridge = getActiveBridge();
  if (bridge && typeof bridge.saveImageToGallery === "function") {
    try {
      bridge.saveImageToGallery(fileName, base64Data, mimeType);
      return true;
    } catch (e) {
      console.warn("[AndroidAlarmBridge] saveAndroidNativeImageToGallery hatası:", e);
    }
  }

  if (Capacitor.isNativePlatform()) {
    (async () => {
      try {
        const cleanData = base64Data.includes(",") ? base64Data.split(",")[1] : base64Data;
        const cacheRes = await Filesystem.writeFile({
          path: fileName,
          data: cleanData,
          directory: Directory.Cache,
          recursive: true
        });
        let docsOk = false;
        try {
          await Filesystem.writeFile({
            path: fileName,
            data: cleanData,
            directory: Directory.Documents,
            recursive: true
          });
          docsOk = true;
        } catch {}
        if (!docsOk) {
          await Share.share({
            title: fileName,
            url: cacheRes.uri,
            dialogTitle: getStoredAppLanguage() === "en" ? "Save or Share Image" : "Görseli Kaydet veya Paylaş"
          }).catch(() => {});
        }
      } catch (err) {
        console.warn("[AndroidAlarmBridge] Capacitor saveImage error:", err);
      }
    })();
    return true;
  }

  return false;
}

/**
 * Android Yerel Paylaşım Menüsünü (Bluetooth, Quick Share, Wi-Fi, WhatsApp, Drive, Telegram vb.) açar.
 */
export function shareAndroidNativeBackupFile(fileName: string, jsonContent: string, title?: string): boolean {
  const bridge = getActiveBridge();
  if (bridge && typeof bridge.shareBackupFile === "function") {
    try {
      bridge.shareBackupFile(fileName, jsonContent, title || (getStoredAppLanguage() === "en" ? "Budget Pro Data Backup" : "Bütçem Veri Yedeği"));
      return true;
    } catch (e) {
      console.warn("[AndroidAlarmBridge] shareBackupFile hatası:", e);
    }
  }

  // Capacitor Native Desteği (APK Ortamı)
  if (Capacitor.isNativePlatform()) {
    (async () => {
      try {
        // Cache klasörüne yaz (Android FileProvider güvenle erişsin)
        const cacheRes = await Filesystem.writeFile({
          path: fileName,
          data: jsonContent,
          directory: Directory.Cache,
          encoding: Encoding.UTF8,
          recursive: true
        });

        // Ayrıca kalıcı olarak Documents klasörüne de kaydet
        try {
          await Filesystem.writeFile({
            path: fileName,
            data: jsonContent,
            directory: Directory.Documents,
            encoding: Encoding.UTF8,
            recursive: true
          });
        } catch {}

        await Share.share({
          title: title || (getStoredAppLanguage() === "en" ? "Budget Pro Data Backup" : "Bütçem Veri Yedeği"),
          text: getStoredAppLanguage() === "en" ? `Budget Pro Data Backup: ${fileName}` : `Bütçem Pro Veri Yedeği: ${fileName}`,
          url: cacheRes.uri,
          dialogTitle: title || (getStoredAppLanguage() === "en" ? "Share or Save Backup" : "Yedeği Paylaş veya Kaydet")
        });
      } catch (shareErr: any) {
        if (shareErr?.name !== "AbortError") {
          console.warn("[AndroidAlarmBridge] Capacitor Share hatası:", shareErr);
        }
      }
    })();
    return true;
  }

  return false;
}

/**
 * Google Drive uygulamasını veya web sayfasını güvenle açar.
 */
export function openAndroidGoogleDrive(): boolean {
  const bridge = getActiveBridge();
  if (bridge && typeof bridge.openGoogleDrive === "function") {
    try {
      bridge.openGoogleDrive();
      return true;
    } catch (e) {
      console.warn("[AndroidAlarmBridge] openGoogleDrive hatası:", e);
    }
  }

  if (Capacitor.isNativePlatform()) {
    Browser.open({ url: "https://drive.google.com/drive/my-drive" }).catch(() => {
      window.open("https://drive.google.com/drive/my-drive", "_blank");
    });
    return true;
  }

  window.open("https://drive.google.com/drive/my-drive", "_blank");
  return true;
}

