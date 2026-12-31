// Bütçem Pro Service Worker with SyncManager API, Background Sync, Periodic Sync, and Native Push Notifications
const ALARMS_CACHE_NAME = "butcempro-alarms-cache";
const ALARMS_URL = "/scheduled-alarms.json";
const DEBTS_CACHE_NAME = "butcempro-debts-cache";
const DEBTS_URL = "/cached-debts.json";
const INSTALLMENTS_CACHE_NAME = "butcempro-installments-cache";
const INSTALLMENTS_URL = "/cached-installments.json";

let activeAlarms = [];
let activeDebts = [];
let activeInstallments = [];
let alarmTimers = [];
let pushSettings = { enabled: true, frequency: "2", days: [1, 2, 3, 4, 5, 6, 0], language: "tr" };

self.addEventListener("install", (event) => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    Promise.all([
      self.clients.claim(),
      loadAndScheduleCachedAlarms(),
      loadCachedDebts(),
      loadCachedInstallments(),
      loadPushSettingsFromCache(),
      checkSpecialDayAndNotify()
    ])
  );
});

// Helper to parse dates formatted in ISO, timestamp or Turkish locale (dd.mm.yyyy hh:mm:ss or yyyy-mm-dd)
function parseDateRobust(dateStr) {
  if (!dateStr) return NaN;
  if (typeof dateStr === "number") return dateStr;
  let parsed = new Date(dateStr).getTime();
  if (!isNaN(parsed)) return parsed;

  try {
    const parts = String(dateStr).trim().split(" ");
    const datePart = parts[0];
    const timePart = parts[1] || "00:00:00";

    let y, m, d;
    if (datePart.includes(".")) {
      const dp = datePart.split(".");
      d = parseInt(dp[0], 10);
      m = parseInt(dp[1], 10) - 1;
      y = parseInt(dp[2], 10);
    } else if (datePart.includes("-")) {
      const dp = datePart.split("-");
      y = parseInt(dp[0], 10);
      m = parseInt(dp[1], 10) - 1;
      d = parseInt(dp[2], 10);
    }

    const tp = timePart.split(":");
    const hr = parseInt(tp[0], 10) || 0;
    const min = parseInt(tp[1], 10) || 0;
    const sec = parseInt(tp[2], 10) || 0;

    return new Date(y, m, d, hr, min, sec).getTime();
  } catch (e) {
    return NaN;
  }
}

// Helper to determine category emoji for debt notification
function getDebtCategoryEmoji(name = "", category = "") {
  const combined = `${name || ""} ${category || ""}`.toLowerCase();
  if (combined.includes("internet") || combined.includes("wifi") || combined.includes("superonline") || combined.includes("ttnet") || combined.includes("telekom") || combined.includes("modem") || combined.includes("turknet") || combined.includes("fiber")) return "🛜";
  if (combined.includes("su ") || combined.includes("su fatur") || combined.includes("iski") || combined.includes("aski") || combined.includes("izsu") || combined.includes("buski") || combined.includes("koski") || combined.includes("şebeke")) return "💧";
  if (combined.includes("elektrik") || combined.includes("enerji") || combined.includes("tedaş") || combined.includes("gediz") || combined.includes("akım") || combined.includes("ck boğaziçi") || combined.includes("aydem") || combined.includes("limak")) return "⚡";
  if (combined.includes("doğalgaz") || combined.includes("dogalgaz") || combined.includes("igdaş") || combined.includes("gaz") || combined.includes("kombi") || combined.includes("başkentgaz") || combined.includes("enerya")) return "🔥";
  if (combined.includes("telefon") || combined.includes("gsm") || combined.includes("turkcell") || combined.includes("vodafone") || combined.includes("mobil") || combined.includes("hat")) return "📱";
  if (combined.includes("kart") || combined.includes("kredi") || combined.includes("banka") || combined.includes("avans") || combined.includes("ek hesap") || combined.includes("kmh") || combined.includes("bonus") || combined.includes("world") || combined.includes("maximum") || combined.includes("axess") || combined.includes("paraf")) return "💳";
  if (combined.includes("kira") || combined.includes("ev") || combined.includes("konut") || combined.includes("daire") || combined.includes("dükkan") || combined.includes("dukkan") || combined.includes("ofis")) return "🏠";
  if (combined.includes("aidat") || combined.includes("apartman") || combined.includes("site") || combined.includes("bina")) return "🏢";
  if (combined.includes("market") || combined.includes("gıda") || combined.includes("alisveris") || combined.includes("alışveriş") || combined.includes("bakkal") || combined.includes("migros") || combined.includes("bim") || combined.includes("a101") || combined.includes("şok")) return "🛒";
  if (combined.includes("araç") || combined.includes("araba") || combined.includes("taşıt") || combined.includes("tasit") || combined.includes("yakıt") || combined.includes("benzin") || combined.includes("mazot") || combined.includes("kasko") || combined.includes("sigorta") || combined.includes("hgs") || combined.includes("ogs") || combined.includes("mtv")) return "🚗";
  if (combined.includes("hastane") || combined.includes("sağlık") || combined.includes("saglik") || combined.includes("eczane") || combined.includes("doktor") || combined.includes("ilaç") || combined.includes("ilac") || combined.includes("diş")) return "🏥";
  if (combined.includes("okul") || combined.includes("eğitim") || combined.includes("egitim") || combined.includes("kurs") || combined.includes("harç") || combined.includes("servis") || combined.includes("kreş") || combined.includes("üniversite")) return "🎓";
  if (combined.includes("taksit")) return "📦";
  if (combined.includes("netflix") || combined.includes("spotify") || combined.includes("youtube") || combined.includes("prime") || combined.includes("disney") || combined.includes("abonelik")) return "📺";
  if (combined.includes("vergi") || combined.includes("ceza") || combined.includes("haciz") || combined.includes("icra")) return "⚖️";
  if (combined.includes("fatura")) return "🧾";
  return "💳";
}

// Helper to resolve prominent, high-res notification icon (supports bank emblems like Halkbank)
function resolveNotificationIcon(title, body, fallbackIcon) {
  const combined = ((title || "") + " " + (body || "")).toLowerCase();
  const origin = self.location.origin;
  if (combined.includes("halkbank") || combined.includes("halk bank")) return origin + "/logos/emblems/halkbank.png";
  if (combined.includes("garanti")) return origin + "/logos/emblems/garanti.png";
  if (combined.includes("ziraat")) return origin + "/logos/emblems/ziraat.png";
  if (combined.includes("iş bank") || combined.includes("isbank")) return origin + "/logos/emblems/isbank.png";
  if (combined.includes("vakıfbank") || combined.includes("vakifbank")) return origin + "/logos/emblems/vakifbank.png";
  if (combined.includes("yapı kredi") || combined.includes("yapikredi")) return origin + "/logos/emblems/yapikredi.png";
  if (combined.includes("akbank")) return origin + "/logos/emblems/akbank.png";
  if (combined.includes("enpara")) return origin + "/logos/emblems/enpara.png";
  if (combined.includes("denizbank")) return origin + "/logos/emblems/denizbank.png";
  if (combined.includes("qnb")) return origin + "/logos/emblems/qnb.png";
  if (combined.includes("kuveyt")) return origin + "/logos/emblems/kuveytturk.png";
  return fallbackIcon || (origin + "/notification-icon.png");
}

/**
 * Ödenmemiş tüm borçlar için son ödeme tarihine 3 gün kaladan son güne kadar
 * her gün saat 09:30'a otomatik yerel alarm nesneleri üretir.
 */
function getSwNotificationHours(frequency) {
  const freq = frequency || (pushSettings && pushSettings.frequency) || "2";
  switch (freq) {
    case "1":
      return [9];
    case "2":
      return [9, 18];
    case "3":
      return [9, 13, 19];
    case "4":
      return [9, 13, 18, 21];
    case "hourly":
      return [9, 11, 13, 15, 17, 19, 21];
    default:
      return [9, 18];
  }
}

function normalizeSwNotificationDays(days) {
  if (!Array.isArray(days)) return [1, 2, 3, 4, 5, 6, 0];
  const valid = Array.from(new Set(days.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)));
  return valid.length > 0 ? valid : [1, 2, 3, 4, 5, 6, 0];
}

function isAllowedSwNotificationDay(dateOrMs) {
  const allowedDays = normalizeSwNotificationDays(pushSettings && pushSettings.days);
  const d = dateOrMs instanceof Date ? dateOrMs : new Date(dateOrMs || Date.now());
  if (isNaN(d.getTime())) return true;
  return allowedDays.includes(d.getDay());
}

function localizeSwAlarmTitle(rawTitle, isSwEn) {
  if (!rawTitle) return rawTitle;
  let result = String(rawTitle);
  if (isSwEn) {
    result = result
      .replace(/^Borç Son Ödeme Tarihi:\s*/i, "Debt Due Date: ")
      .replace(/^Taksit Son Ödeme:\s*/i, "Installment Due: ")
      .replace(/^Borç Ödemesi:\s*/i, "Debt Payment: ")
      .replace(/\((\d+)\/(\d+)\.\s*Taksit\)/gi, "(Installment $1/$2)")
      .replace(/\(Taksit\s+(\d+)\/(\d+)\)/gi, "(Installment $1/$2)")
      .replace(/Vadesi gelen ödemeniz:\s*/gi, "Upcoming payment: ");
  } else {
    result = result
      .replace(/^Debt Due Date:\s*/i, "Borç Son Ödeme Tarihi: ")
      .replace(/^Installment Due:\s*/i, "Taksit Son Ödeme: ")
      .replace(/^Debt Payment:\s*/i, "Borç Ödemesi: ")
      .replace(/\(Installment\s+(\d+)\/(\d+)\)/gi, "($1/$2. Taksit)")
      .replace(/Upcoming payment:\s*/gi, "Vadesi gelen ödemeniz: ");
  }
  return result;
}

function buildAutoDebtAlarms() {
  const autoAlarms = [];
  const now = Date.now();
  const today = new Date();
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const hours = getSwNotificationHours(pushSettings && pushSettings.frequency);
  const isSwEn = pushSettings && pushSettings.language === "en";
  const swLocale = isSwEn ? "en-US" : "tr-TR";
  const swCurr = isSwEn ? "TRY" : "TL";

  // 1. Normal Borçlar İçin Otomatik Alarm
  if (Array.isArray(activeDebts)) {
    activeDebts.forEach((debt) => {
      if (!debt) return;
      const isPaid = debt.isPaid === true || debt.durum === "odendi" || debt.status === "paid" || Number(debt.paid || 0) >= Number(debt.amount || 0);
      if (isPaid) return;
      const remaining = (Number(debt.amount) || 0) - (Number(debt.paid) || 0);
      if (remaining <= 0) return;

      if (debt.dueDate) {
        const dueTime = parseDateRobust(debt.dueDate);
        if (!isNaN(dueTime)) {
          const debtName = debt.name || (isSwEn ? "Debt" : "Borç");
          const amtText = `${Math.round(remaining).toLocaleString(swLocale)} ${swCurr}`;

          if (dueTime < todayStart) {
            // Vadesi geçmiş borç: Seçili günler için alarm üret
            const daysLate = Math.max(1, Math.floor((todayStart - dueTime) / (1000 * 60 * 60 * 24)));
            for (let dayOffset = 0; dayOffset <= 6; dayOffset++) {
              const checkDate = new Date(today.getFullYear(), today.getMonth(), today.getDate() + dayOffset, 12, 0, 0, 0);
              if (!isAllowedSwNotificationDay(checkDate)) continue;
              for (const hour of hours) {
                const targetDate = new Date(today.getFullYear(), today.getMonth(), today.getDate() + dayOffset, hour, 0, 0, 0);
                const triggerTime = targetDate.getTime();
                if (triggerTime > now) {
                  const lateDays = daysLate + dayOffset;
                  autoAlarms.push({
                    id: `auto-overdue-${debt.id || Math.random()}-${dayOffset}-${hour}`,
                    debtId: debt.id,
                    title: isSwEn
                      ? `⚠️ Overdue Debt: ${debtName} (${lateDays} ${lateDays === 1 ? "day" : "days"} overdue)`
                      : `⚠️ Gecikmiş Borç: ${debtName} (${lateDays} gün gecikti)`,
                    body: isSwEn
                      ? `Your ${debtName} payment is overdue. Amount: ${amtText}. Please pay soon to avoid late fees.`
                      : `${debtName} ödemeniz vadesini geçti. Tutar: ${amtText}. Faiz işlememesi için ödeyiniz.`,
                    date: new Date(triggerTime).toISOString(),
                    timestamp: triggerTime,
                    isAuto: true,
                    silent: false
                  });
                }
              }
            }
          } else {
            // Son 3 gün kaladan son güne kadar seçilen gün ve saatlerde alarm üret
            for (let dayOffset = 3; dayOffset >= 0; dayOffset--) {
              const baseTarget = new Date(dueTime - (dayOffset * 24 * 60 * 60 * 1000));
              if (!isAllowedSwNotificationDay(baseTarget)) continue;
              for (const hour of hours) {
                const targetDate = new Date(baseTarget.getFullYear(), baseTarget.getMonth(), baseTarget.getDate(), hour, 0, 0, 0);
                const triggerTime = targetDate.getTime();

                if (triggerTime > now) {
                  const title = isSwEn
                    ? (dayOffset === 0
                        ? `🚨 Due Date Is Today! (${debtName})`
                        : `⏰ ${dayOffset} ${dayOffset === 1 ? "Day" : "Days"} Left! (${debtName})`)
                    : (dayOffset === 0
                        ? `🚨 Son Ödeme Günü Bugün! (${debtName})`
                        : `⏰ Son ${dayOffset} Gün Kaldı! (${debtName})`);
                  const body = isSwEn
                    ? (dayOffset === 0
                        ? `${debtName} is due today. Amount: ${amtText}`
                        : `${dayOffset} ${dayOffset === 1 ? "day" : "days"} left for ${debtName}. Amount: ${amtText}`)
                    : `${debtName} için son ${dayOffset === 0 ? "gün bugün" : dayOffset + " gün kaldı"}. Tutar: ${amtText}`;

                  autoAlarms.push({
                    id: `auto-debt-${debt.id || Math.random()}-${dayOffset}-${hour}`,
                    debtId: debt.id,
                    title,
                    body,
                    date: new Date(triggerTime).toISOString(),
                    timestamp: triggerTime,
                    isAuto: true,
                    silent: false
                  });
                }
              }
            }
          }
        }
      }
    });
  }

  // 2. Taksitli Borçlar İçin Otomatik Alarm
  if (Array.isArray(activeInstallments)) {
    activeInstallments.forEach((inst) => {
      if (!inst) return;
      const count = Number(inst.installmentCount) || 1;
      const paid = Number(inst.paidInstallmentCount) || 0;
      const isPaid = inst.isPaid === true || inst.durum === "odendi" || inst.status === "paid" || paid >= count;
      if (isPaid) return;
      const total = Number(inst.totalAmount) || 0;
      const perInst = count > 0 ? total / count : 0;
      const instAmtText = `${Math.round(perInst).toLocaleString(swLocale)} ${swCurr}`;

      if (paid < count && inst.firstDueDate) {
        const bDate = new Date(inst.firstDueDate);
        if (!isNaN(bDate.getTime())) {
          bDate.setMonth(bDate.getMonth() + paid);
          const dueTime = new Date(bDate.getFullYear(), bDate.getMonth(), bDate.getDate()).getTime();
          const instTitle = isSwEn
            ? `${inst.title || inst.name || "Installment"} (Installment ${paid + 1}/${count})`
            : `${inst.title || inst.name || "Taksit"} (${paid + 1}/${count}. Taksit)`;

          if (dueTime < todayStart) {
            const daysLate = Math.max(1, Math.floor((todayStart - dueTime) / (1000 * 60 * 60 * 24)));
            for (let dayOffset = 0; dayOffset <= 6; dayOffset++) {
              const checkDate = new Date(today.getFullYear(), today.getMonth(), today.getDate() + dayOffset, 12, 0, 0, 0);
              if (!isAllowedSwNotificationDay(checkDate)) continue;
              for (const hour of hours) {
                const targetDate = new Date(today.getFullYear(), today.getMonth(), today.getDate() + dayOffset, hour, 0, 0, 0);
                const triggerTime = targetDate.getTime();
                if (triggerTime > now) {
                  const lateDays = daysLate + dayOffset;
                  autoAlarms.push({
                    id: `auto-overdue-inst-${inst.id || Math.random()}-${dayOffset}-${hour}`,
                    debtId: inst.id,
                    title: isSwEn
                      ? `⚠️ Overdue Installment: ${instTitle} (${lateDays} ${lateDays === 1 ? "day" : "days"} overdue)`
                      : `⚠️ Gecikmiş Taksit: ${instTitle} (${lateDays} gün gecikti)`,
                    body: isSwEn
                      ? `Your ${instTitle} payment is overdue. Amount: ${instAmtText}`
                      : `${instTitle} taksit ödemeniz gecikmiştir. Tutar: ${instAmtText}`,
                    date: new Date(triggerTime).toISOString(),
                    timestamp: triggerTime,
                    isAuto: true,
                    silent: false
                  });
                }
              }
            }
          } else {
            for (let dayOffset = 3; dayOffset >= 0; dayOffset--) {
              const baseTarget = new Date(dueTime - (dayOffset * 24 * 60 * 60 * 1000));
              if (!isAllowedSwNotificationDay(baseTarget)) continue;
              for (const hour of hours) {
                const targetDate = new Date(baseTarget.getFullYear(), baseTarget.getMonth(), baseTarget.getDate(), hour, 0, 0, 0);
                const triggerTime = targetDate.getTime();

                if (triggerTime > now) {
                  const title = isSwEn
                    ? (dayOffset === 0
                        ? `🚨 Installment Due Today! (${instTitle})`
                        : `⏰ ${dayOffset} ${dayOffset === 1 ? "Day" : "Days"} Left for Installment! (${instTitle})`)
                    : (dayOffset === 0
                        ? `🚨 Taksit Günü Bugün! (${instTitle})`
                        : `⏰ Taksite Son ${dayOffset} Gün! (${instTitle})`);
                  const body = isSwEn
                    ? `${instTitle} due date is approaching. Amount: ${instAmtText}`
                    : `${instTitle} taksit ödemeniz için son gün yaklaştı. Tutar: ${instAmtText}`;

                  autoAlarms.push({
                    id: `auto-inst-${inst.id || Math.random()}-${dayOffset}-${hour}`,
                    debtId: inst.id,
                    title,
                    body,
                    date: new Date(triggerTime).toISOString(),
                    timestamp: triggerTime,
                    isAuto: true,
                    silent: false
                  });
                }
              }
            }
          }
        }
      }
    });
  }

  // 3. Seçili Günler Sabah 09:00 Günlük Borç Raporu Alarmları
  const totalDebtsCount = (Array.isArray(activeDebts) ? activeDebts.filter(d => d && !d.isPaid && d.durum !== "odendi" && d.status !== "paid" && (Number(d.paid || 0) < Number(d.amount || 0))).length : 0) +
                         (Array.isArray(activeInstallments) ? activeInstallments.filter(i => i && !i.isPaid && i.durum !== "odendi" && i.status !== "paid" && (Number(i.paidInstallmentCount || 0) < Number(i.installmentCount || 1))).length : 0);

  if (totalDebtsCount > 0) {
    for (let dayOffset = 0; dayOffset <= 7; dayOffset++) {
      const targetDate = new Date(today.getFullYear(), today.getMonth(), today.getDate() + dayOffset, 9, 0, 0, 0);
      if (!isAllowedSwNotificationDay(targetDate)) continue;
      const triggerTime = targetDate.getTime();
      if (triggerTime > now) {
        autoAlarms.push({
          id: `auto-weekday-morning-report-${dayOffset}`,
          debtId: 888000 + dayOffset,
          title: isSwEn ? "📊 Budget Pro: Daily Morning Debt Report 🌅" : "📊 Bütçem Pro: Günlük Sabah Borç Raporu 🌅",
          body: isSwEn
            ? `Good morning! You have ${totalDebtsCount} active debt(s) and installment(s) to review for your daily plan.`
            : `Günaydın! Toplam ${totalDebtsCount} adet aktif borç ve taksitinizi inceleyip günlük finansal planlamanızı yapabilirsiniz.`,
          date: new Date(triggerTime).toISOString(),
          timestamp: triggerTime,
          isAuto: true,
          silent: false
        });
      }
    }
  }

  return autoAlarms;
}

// Önemli Günler ve Resmi/Dini Bayramlar Takvimi (Service Worker Arka Plan Kontrolü)
const SW_SPECIAL_DAYS = [
  { id: "cumhuriyet-bayrami", month: 10, day: 29, title: "29 Ekim Cumhuriyet Bayramınız Kutlu Olsun! 🇹🇷", body: "Bütçem Pro ailesi olarak Cumhuriyetimizin kurucusu Gazi Mustafa Kemal Atatürk'ü ve silah arkadaşlarını minnetle anıyoruz. Cumhuriyetimizin 103. yılı kutlu olsun!", enTitle: "Happy Republic Day! 🇹🇷", enBody: "As the Budget Pro family, we honor Gazi Mustafa Kemal Atatürk and his comrades on Republic Day!" },
  { id: "ataturku-anma", month: 11, day: 10, title: "10 Kasım: Sevgi, Saygı ve Özlemle Anıyoruz 🇹🇷", body: "Cumhuriyetimizin kurucusu Ulu Önder Gazi Mustafa Kemal Atatürk'ü saygı, minnet ve sonsuz özlemle anıyoruz.", enTitle: "November 10: Remembered with Love & Respect 🇹🇷", enBody: "We remember Gazi Mustafa Kemal Atatürk, founder of the Republic, with respect, gratitude, and eternal longing." },
  { id: "zafer-bayrami", month: 8, day: 30, title: "30 Ağustos Zafer Bayramınız Kutlu Olsun! 🇹🇷", body: "Büyük Zafer'in yıl dönümünde Gazi Mustafa Kemal Atatürk ve silah arkadaşlarını minnetle anıyoruz.", enTitle: "Happy August 30 Victory Day! 🇹🇷", enBody: "On the anniversary of the Great Victory, we remember Gazi Mustafa Kemal Atatürk and all heroes with gratitude." },
  { id: "ulusal-egemenlik", month: 4, day: 23, title: "23 Nisan Ulusal Egemenlik ve Çocuk Bayramı Kutlu Olsun! 🇹🇷", body: "Geleceğimizin teminatı tüm çocuklarımızın bayramını kutluyor; Atatürk'ü minnetle anıyoruz.", enTitle: "Happy April 23 Children's Day! 🇹🇷", enBody: "Celebrating all children, the promise of our future, on National Sovereignty and Children's Day." },
  { id: "genclik-spor", month: 5, day: 19, title: "19 Mayıs Gençlik ve Spor Bayramınız Kutlu Olsun! 🇹🇷", body: "Tüm gençlerimizin 19 Mayıs Atatürk'ü Anma, Gençlik ve Spor Bayramı kutlu olsun.", enTitle: "Happy May 19 Youth & Sports Day! 🇹🇷", enBody: "Celebrating all youth on May 19 Commemoration of Atatürk, Youth and Sports Day." },
  { id: "demokrasi-birlik", month: 7, day: 15, title: "15 Temmuz Demokrasi ve Milli Birlik Günü 🇹🇷", body: "Vatanımız uğruna can veren tüm aziz şehitlerimizi rahmet ve minnetle anıyoruz.", enTitle: "July 15 Democracy & National Unity Day 🇹🇷", enBody: "We remember all martyrs with mercy and our veterans with gratitude." },
  { id: "yilbasi", month: 1, day: 1, title: "Mutlu Yıllar! Sağlık, Huzur ve Bereket Dolu Bir Yıl Dileriz 🎊", body: "Yeni yılın size ve sevdiklerinize sağlık, mutluluk ve finansal başarılar getirmesini dileriz.", enTitle: "Happy New Year! Wishing You Health & Prosperity 🎊", enBody: "May the new year bring health, happiness, and financial success to you and your loved ones." },
  { id: "emek-dayanisma", month: 5, day: 1, title: "1 Mayıs Emek ve Dayanışma Günü Kutlu Olsun! 🛠️", body: "Tüm emekçilerimizin 1 Mayıs Emek ve Dayanışma Günü kutlu olsun.", enTitle: "Happy May 1 Labor & Solidarity Day! 🛠️", enBody: "Celebrating all workers on Labor and Solidarity Day." }
];

async function checkSpecialDayAndNotify() {
  try {
    const isSwEn = pushSettings && pushSettings.language === "en";
    const now = new Date();
    const m = now.getMonth() + 1;
    const d = now.getDate();
    const todayStr = `${now.getFullYear()}-${m < 10 ? '0' + m : m}-${d < 10 ? '0' + d : d}`;

    for (const sd of SW_SPECIAL_DAYS) {
      if (sd.month === m && sd.day === d) {
        const cache = await caches.open("butcempro-special-days-cache");
        const cacheKey = `/special-day-${sd.id}-${todayStr}`;
        const alreadySent = await cache.match(cacheKey);

        if (!alreadySent) {
          const appIcon = self.location.origin + "/notification-icon.png";
          const sdTitle = isSwEn ? (sd.enTitle || sd.title) : sd.title;
          const sdBody = isSwEn ? (sd.enBody || sd.body) : sd.body;
          await self.registration.showNotification(sdTitle, {
            body: sdBody,
            icon: appIcon,
            badge: appIcon,
            image: appIcon,
            vibrate: [300, 100, 300, 100, 400],
            tag: `special-day-${sd.id}-${todayStr}`,
            renotify: false,
            requireInteraction: true,
            timestamp: Date.now(),
            actions: [{ action: "open_app", title: isSwEn ? "Open App" : "Uygulamayı Aç" }],
            data: { url: "/?tab=overview" }
          });

          await cache.put(cacheKey, new Response(JSON.stringify({ sentAt: Date.now() }), {
            headers: { "Content-Type": "application/json" }
          }));
          console.log("[SW] Özel gün bildirimi arka planda gönderildi:", sdTitle);
        }
        break;
      }
    }
  } catch (err) {
    console.warn("[SW] checkSpecialDayAndNotify hatası:", err);
  }
}

// Reschedule both manual and automatic scheduled alarms inside the Service Worker thread
function rescheduleAlarms() {
  alarmTimers.forEach(t => clearTimeout(t));
  alarmTimers = [];

  checkSpecialDayAndNotify().catch(() => {});

  const now = Date.now();
  const appIcon = self.location.origin + "/notification-icon.png";

  // Manuel alarmlar ile borçlardan otomatik türetilen 3 günlük alarmları birleştir
  const autoDebtAlarms = buildAutoDebtAlarms();
  const allAlarmsToSchedule = [...(activeAlarms || []), ...autoDebtAlarms];

  allAlarmsToSchedule.forEach((alarm) => {
    if (!alarm || !alarm.date) return;

    const alarmTime = alarm.timestamp || parseDateRobust(alarm.date);
    if (isNaN(alarmTime)) return;

    const delay = alarmTime - now;

    const isSwEn = pushSettings && pushSettings.language === "en";
    const locAlarmTitle = localizeSwAlarmTitle(alarm.title, isSwEn);
    const locAlarmBody = localizeSwAlarmTitle(alarm.body, isSwEn);

    // 1. Check if Notification Triggers are natively supported (PWA offline scheduled notifications when closed)
    if (delay > 0 && 'showTrigger' in self.Notification.prototype && typeof self.TimestampTrigger !== 'undefined') {
      try {
        const notifIcon = resolveNotificationIcon(locAlarmTitle, locAlarmBody, appIcon);
        self.registration.showNotification(locAlarmTitle || (isSwEn ? "🚨 Budget Pro: Payment Reminder!" : "🚨 Bütçem Pro: Ödeme Hatırlatıcı!"), {
          body: locAlarmBody || locAlarmTitle || (isSwEn ? "Scheduled payment reminder time!" : "Planlanmış ödeme hatırlatıcı zamanı!"),
          icon: notifIcon,
          badge: appIcon,
          image: notifIcon,
          vibrate: alarm.silent ? [] : [200, 100, 200, 100, 300],
          tag: `alarm-${alarm.id || Date.now()}`,
          renotify: true,
          requireInteraction: !alarm.silent,
          silent: !!alarm.silent,
          timestamp: alarmTime,
          actions: [{ action: "open_app", title: isSwEn ? "Open App" : "Uygulamayı Aç" }],
          data: { url: "/?tab=notifications" },
          showTrigger: new self.TimestampTrigger(alarmTime)
        });
        return;
      } catch (triggerErr) {
        console.warn("TimestampTrigger failed, using fallback timer:", triggerErr);
      }
    }

    // 2. Active background setTimeout fallback
    if (delay > 0 && delay < 24 * 60 * 60 * 1000) {
      const timerId = setTimeout(() => {
        const notifIcon = resolveNotificationIcon(locAlarmTitle, locAlarmBody, appIcon);
        self.registration.showNotification(locAlarmTitle || (isSwEn ? "🚨 Budget Pro: Payment Reminder!" : "🚨 Bütçem Pro: Ödeme Hatırlatıcı!"), {
          body: locAlarmBody || locAlarmTitle || (isSwEn ? "Reminder time has arrived! ⏰" : "Hatırlatıcı zamanı geldi! ⏰"),
          icon: notifIcon,
          badge: appIcon,
          image: notifIcon,
          vibrate: alarm.silent ? [] : [300, 100, 300, 100, 400],
          tag: `alarm-${alarm.id || Date.now()}`,
          renotify: true,
          requireInteraction: !alarm.silent,
          silent: !!alarm.silent,
          timestamp: Date.now(),
          actions: [{ action: "open_app", title: isSwEn ? "Open App" : "Uygulamayı Aç" }],
          data: { url: "/?tab=notifications" }
        });

        if (self.navigator && self.navigator.setAppBadge) {
          self.navigator.setAppBadge(1).catch(() => {});
        }
      }, delay);
      alarmTimers.push(timerId);
    }
  });
}

// Persist active-sync list of alarms to Cache Storage
async function saveAlarmsToCache(alarms) {
  try {
    const cache = await caches.open(ALARMS_CACHE_NAME);
    const response = new Response(JSON.stringify(alarms), {
      headers: { "Content-Type": "application/json" }
    });
    await cache.put(ALARMS_URL, response);
  } catch (err) {
    console.error("Failed to save alarms to background cache:", err);
  }
}

// Retrieve alarms from cache and trigger timers inside workers
async function loadAndScheduleCachedAlarms() {
  try {
    const cache = await caches.open(ALARMS_CACHE_NAME);
    const response = await cache.match(ALARMS_URL);
    if (response) {
      const alarms = await response.json();
      activeAlarms = alarms || [];
      rescheduleAlarms();
    }
  } catch (err) {
    console.error("Failed to load cached alarms in background worker:", err);
  }
}

// Save debts to cache for background checking
async function saveDebtsToCache(debts) {
  try {
    const cache = await caches.open(DEBTS_CACHE_NAME);
    const response = new Response(JSON.stringify(debts), {
      headers: { "Content-Type": "application/json" }
    });
    await cache.put(DEBTS_URL, response);
  } catch (err) {
    console.error("Failed to save debts to background cache:", err);
  }
}

// Load debts from cache
async function loadCachedDebts() {
  try {
    const cache = await caches.open(DEBTS_CACHE_NAME);
    const response = await cache.match(DEBTS_URL);
    if (response) {
      const debts = await response.json();
      activeDebts = debts || [];
    }
  } catch (err) {
    console.error("Failed to load cached debts:", err);
  }
}

// Save installment debts to cache
async function saveInstallmentsToCache(installments) {
  try {
    const cache = await caches.open(INSTALLMENTS_CACHE_NAME);
    const response = new Response(JSON.stringify(installments), {
      headers: { "Content-Type": "application/json" }
    });
    await cache.put(INSTALLMENTS_URL, response);
  } catch (err) {
    console.error("Failed to save installments to background cache:", err);
  }
}

// Load installment debts from cache
async function loadCachedInstallments() {
  try {
    const cache = await caches.open(INSTALLMENTS_CACHE_NAME);
    const response = await cache.match(INSTALLMENTS_URL);
    if (response) {
      const installments = await response.json();
      activeInstallments = installments || [];
    }
  } catch (err) {
    console.error("Failed to load cached installments:", err);
  }
}

const SETTINGS_CACHE_NAME = "butcempro-settings-cache";
const SETTINGS_URL = "/push-settings.json";
const LAST_NOTIF_TIME_URL = "/last-general-notif-time.json";
const LAST_TWICE_DAILY_NOTIF_TIME_URL = "/last-twice-daily-notif-time.json";

/**
 * Ayarlar kısmındaki sıklık seçimine göre bildirim aralığını if-else ile belirler
 */
function getNotificationPeriodMs(frequency) {
  if (!frequency) return 12 * 60 * 60 * 1000; // Varsayılan: Günde 2 Kez = 12 saat
  const str = String(frequency).trim().toLowerCase();

  if (str === "1") {
    // Günde 1 Kez = 24 saat
    return 24 * 60 * 60 * 1000;
  } else if (str === "2") {
    // Günde 2 Kez = 12 saat
    return 12 * 60 * 60 * 1000;
  } else if (str === "3") {
    // Günde 3 Kez = 8 saat
    return 8 * 60 * 60 * 1000;
  } else if (str === "4") {
    // Günde 4 Kez = 6 saat
    return 6 * 60 * 60 * 1000;
  } else if (str === "hourly") {
    // Saatlik / 2 saatte bir
    return 2 * 60 * 60 * 1000;
  } else {
    const num = parseFloat(str);
    if (!isNaN(num) && num > 0) {
      if (num === 1) return 24 * 60 * 60 * 1000;
      else if (num === 2) return 12 * 60 * 60 * 1000;
      else if (num === 3) return 8 * 60 * 60 * 1000;
      else if (num === 4) return 6 * 60 * 60 * 1000;
      else return (24 / num) * 60 * 60 * 1000;
    }
    return 12 * 60 * 60 * 1000;
  }
}

async function saveCachedLastTwiceDailyNotificationTime(timestamp) {
  try {
    const cache = await caches.open(SETTINGS_CACHE_NAME);
    await cache.put(
      LAST_TWICE_DAILY_NOTIF_TIME_URL,
      new Response(JSON.stringify({ timestamp }), {
        headers: { "Content-Type": "application/json" }
      })
    );
  } catch (err) {
    console.error("Failed to save last twice daily notif time to cache:", err);
  }
}

async function getCachedLastTwiceDailyNotificationTime() {
  try {
    const cache = await caches.open(SETTINGS_CACHE_NAME);
    const response = await cache.match(LAST_TWICE_DAILY_NOTIF_TIME_URL);
    if (response) {
      const data = await response.json();
      return Number(data.timestamp || 0);
    }
  } catch (err) {
    console.error("Failed to get last twice daily notif time from cache:", err);
  }
  return 0;
}

async function savePushSettingsToCache(settings) {
  try {
    const cache = await caches.open(SETTINGS_CACHE_NAME);
    await cache.put(
      SETTINGS_URL,
      new Response(JSON.stringify(settings), {
        headers: { "Content-Type": "application/json" }
      })
    );
  } catch (err) {
    console.error("Failed to save push settings to cache:", err);
  }
}

async function loadPushSettingsFromCache() {
  try {
    const cache = await caches.open(SETTINGS_CACHE_NAME);
    const response = await cache.match(SETTINGS_URL);
    if (response) {
      const data = await response.json();
      if (data) {
        pushSettings = { ...pushSettings, ...data };
      }
    }
  } catch (err) {
    console.error("Failed to load push settings from cache:", err);
  }
}

const USER_PROFILE_URL = "/_app_cache_user_profile";

async function saveUserProfileToCache(profile) {
  try {
    const cache = await caches.open(SETTINGS_CACHE_NAME);
    await cache.put(
      USER_PROFILE_URL,
      new Response(JSON.stringify(profile || {}), {
        headers: { "Content-Type": "application/json" }
      })
    );
  } catch (err) {
    console.error("Failed to save user profile to cache:", err);
  }
}

async function loadCachedUserProfile() {
  try {
    const cache = await caches.open(SETTINGS_CACHE_NAME);
    const response = await cache.match(USER_PROFILE_URL);
    if (response) {
      return await response.json();
    }
  } catch (err) {
    console.error("Failed to load user profile from cache:", err);
  }
  return null;
}

async function saveCachedLastGeneralNotificationTime(timestamp) {
  try {
    const cache = await caches.open(SETTINGS_CACHE_NAME);
    await cache.put(
      LAST_NOTIF_TIME_URL,
      new Response(JSON.stringify({ timestamp }), {
        headers: { "Content-Type": "application/json" }
      })
    );
  } catch (err) {
    console.error("Failed to save last general notif time to cache:", err);
  }
}

async function getCachedLastGeneralNotificationTime() {
  try {
    const cache = await caches.open(SETTINGS_CACHE_NAME);
    const response = await cache.match(LAST_NOTIF_TIME_URL);
    if (response) {
      const data = await response.json();
      return Number(data.timestamp || 0);
    }
  } catch (err) {
    console.error("Failed to get last general notif time from cache:", err);
  }
  return 0;
}

// --- SYNCMANAGER API IMPLEMENTATION ---
// Handles background sync and periodic sync events when application is in background or closed
async function handleBackgroundSync(tag) {
  console.log(`[Service Worker] Executing background sync listener for tag: "${tag}"`);

  // Push bildirimleri kapalıysa işlem yapma
  if (pushSettings && pushSettings.enabled === false) {
    console.log("[Service Worker] Push notifications are disabled by user, skipping sync alerts.");
    return;
  }

  // 1. En son verileri yükle
  await Promise.all([
    loadAndScheduleCachedAlarms(),
    loadCachedDebts(),
    loadCachedInstallments(),
    loadPushSettingsFromCache()
  ]);

  const now = Date.now();
  const today = new Date();
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const todayEnd = todayStart + 24 * 60 * 60 * 1000;
  const appIcon = self.location.origin + "/notification-icon.png";

  // 2. Tam vadesi gelen manuel/otomatik alarmları göster (ödenmiş borç/taksitlere ait olanları kesinlikle atla)
  let triggeredAlarmCount = 0;
  const isAlarmLinkedToPaidItem = (alarm) => {
    if (!alarm) return true;
    const linkedId = alarm.debtId;
    if (!linkedId) return false;
    const isInstAlarm = alarm.itemType === "installment"
      || (Number(alarm.id) >= 800000 && Number(alarm.id) < 900000)
      || (typeof alarm.title === "string" && (alarm.title.startsWith("Taksit") || alarm.title.startsWith("Installment")));
    if (isInstAlarm && Array.isArray(activeInstallments)) {
      const inst = activeInstallments.find((i) => i && Number(i.id) === Number(linkedId));
      if (inst) {
        const count = Number(inst.installmentCount) || 1;
        const paid = Number(inst.paidInstallmentCount) || 0;
        if (inst.isPaid === true || inst.durum === "odendi" || inst.status === "paid" || paid >= count) {
          return true;
        }
      }
    } else if (!isInstAlarm && Array.isArray(activeDebts)) {
      const debt = activeDebts.find((d) => d && Number(d.id) === Number(linkedId));
      if (debt) {
        if (debt.isPaid === true || debt.durum === "odendi" || debt.status === "paid" || Number(debt.paid || 0) >= Number(debt.amount || 0)) {
          return true;
        }
      }
    }
    return false;
  };

  const filteredActiveAlarms = (activeAlarms || []).filter((a) => !isAlarmLinkedToPaidItem(a));
  const allCurrentAlarms = [...filteredActiveAlarms, ...buildAutoDebtAlarms()];

  const isSwEn = pushSettings && pushSettings.language === "en";
  const swLocale = isSwEn ? "en-US" : "tr-TR";
  if (Array.isArray(allCurrentAlarms)) {
    allCurrentAlarms.forEach((alarm) => {
      if (!alarm || !alarm.date) return;
      const alarmTime = alarm.timestamp || parseDateRobust(alarm.date);
      if (!isNaN(alarmTime) && alarmTime <= now && (now - alarmTime < 2 * 60 * 60 * 1000)) {
        const safeAlarmId = Math.abs(Number(alarm.debtId || alarm.id)) || 1;
        const locTitle = localizeSwAlarmTitle(alarm.title, isSwEn);
        const locBody = localizeSwAlarmTitle(alarm.body, isSwEn);
        self.registration.showNotification(locTitle || (isSwEn ? "Budget Pro Reminder ⏰" : "Bütçem Pro Hatırlatıcı ⏰"), {
          body: locBody || locTitle || (isSwEn ? "Upcoming payment / alarm reminder!" : "Vadesi gelen ödeme / alarm hatırlatması!"),
          icon: appIcon,
          badge: appIcon,
          image: appIcon,
          vibrate: alarm.silent ? [] : [300, 100, 300, 100, 400],
          tag: `alarm-${safeAlarmId}`,
          renotify: false,
          requireInteraction: !alarm.silent,
          silent: !!alarm.silent,
          actions: [{ action: "open_app", title: isSwEn ? "Open App" : "Uygulamayı Aç" }],
          data: { url: "/?tab=notifications", alarmId: safeAlarmId }
        });
        triggeredAlarmCount++;
      }
    });
  }

  // --- 3. SEÇİLİ BİLDİRİM GÜNÜ VE SIKLIK KONTROLÜ ---
  if (!isAllowedSwNotificationDay(today)) {
    console.log("[SW Gün Kontrolü] Bugün kullanıcının seçtiği bildirim günleri arasında değil, genel hatırlatmalar atlandı.");
    return;
  }

  const selectedPeriodMs = getNotificationPeriodMs(pushSettings.frequency || "2");
  const lastGeneralTime = await getCachedLastGeneralNotificationTime();

  if (lastGeneralTime > 0 && (now - lastGeneralTime) < selectedPeriodMs) {
    const remainingWaitMin = Math.ceil((selectedPeriodMs - (now - lastGeneralTime)) / 60000);
    console.log(`[SW Sıklık Kontrolü] Ayarlanan periyot (${selectedPeriodMs / 3600000} saat) henüz dolmadı (${remainingWaitMin} dk kaldı). Bildirim gönderme ertelendi.`);
    return;
  }

  // 4. Normal borçları grupla (Vadesi bugün olanlar, son 3 gün kalanlar, vadesi geçmiş olanlar)
  const overdueList = [];
  const dueTodayList = [];
  const upcomingThreeDaysList = [];

  if (Array.isArray(activeDebts)) {
    activeDebts.forEach((debt) => {
      if (!debt) return;
      const isPaid = debt.isPaid === true || debt.durum === "odendi" || debt.status === "paid" || Number(debt.paid || 0) >= Number(debt.amount || 0);
      if (isPaid) return;
      const remaining = (Number(debt.amount) || 0) - (Number(debt.paid) || 0);
      if (remaining <= 0) return;

      if (debt.dueDate) {
        const dueTime = parseDateRobust(debt.dueDate);
        if (!isNaN(dueTime)) {
          if (dueTime >= todayStart && dueTime < todayEnd) {
            dueTodayList.push({ name: debt.name || (isSwEn ? "Debt" : "Borç"), category: debt.category || "", amount: remaining });
          } else if (dueTime < todayStart) {
            // Vadesi geçmiş borç
            const daysLate = Math.max(1, Math.floor((todayStart - dueTime) / (1000 * 60 * 60 * 24)));
            overdueList.push({ name: debt.name || (isSwEn ? "Debt" : "Borç"), category: debt.category || "", amount: remaining, daysLate, isOverdue: true });
          } else if (dueTime >= todayEnd && dueTime <= (todayStart + 3 * 24 * 60 * 60 * 1000)) {
            // Son 3 gün kalmış borç
            const daysLeft = Math.ceil((dueTime - todayStart) / (1000 * 60 * 60 * 24));
            upcomingThreeDaysList.push({ name: debt.name || (isSwEn ? "Debt" : "Borç"), category: debt.category || "", amount: remaining, daysLeft });
          }
        }
      }
    });
  }

  // 5. Taksitli borçları grupla
  if (Array.isArray(activeInstallments)) {
    activeInstallments.forEach((inst) => {
      if (!inst) return;
      const count = Number(inst.installmentCount) || 1;
      const paid = Number(inst.paidInstallmentCount) || 0;
      const isPaid = inst.isPaid === true || inst.durum === "odendi" || inst.status === "paid" || paid >= count;
      if (isPaid) return;
      const total = Number(inst.totalAmount) || 0;
      const perInst = count > 0 ? total / count : 0;

      if (paid < count && inst.firstDueDate) {
        const bDate = new Date(inst.firstDueDate);
        if (!isNaN(bDate.getTime())) {
          bDate.setMonth(bDate.getMonth() + paid);
          const dueTime = new Date(bDate.getFullYear(), bDate.getMonth(), bDate.getDate()).getTime();
          const instTitle = isSwEn
            ? `${inst.title || inst.name || "Installment"} (Installment ${paid + 1}/${count})`
            : `${inst.title || inst.name || "Taksit"} (${paid + 1}/${count}. Taksit)`;

          if (dueTime >= todayStart && dueTime < todayEnd) {
            dueTodayList.push({ name: instTitle, category: "taksit", amount: perInst });
          } else if (dueTime < todayStart) {
            const daysLate = Math.max(1, Math.floor((todayStart - dueTime) / (1000 * 60 * 60 * 24)));
            overdueList.push({ name: instTitle, category: "taksit", amount: perInst, daysLate, isOverdue: true });
          } else if (dueTime >= todayEnd && dueTime <= (todayStart + 3 * 24 * 60 * 60 * 1000)) {
            const daysLeft = Math.ceil((dueTime - todayStart) / (1000 * 60 * 60 * 24));
            upcomingThreeDaysList.push({ name: instTitle, category: "taksit", amount: perInst, daysLeft });
          }
        }
      }
    });
  }

  // --- 6. VADESİ GEÇMİŞ BORÇLAR İÇİN SESSİZ GÜN İÇİ HATIRLATMA ---
  // Borcun günü geçmesine rağmen hâlâ ödenmediyse, gün içinde hatırlatma yapmaya sessizce devam eder
  if (overdueList.length > 0) {
    const overdueTotal = overdueList.reduce((s, d) => s + (Number(d.amount) || 0), 0);
    const overdueSummary = overdueList.slice(0, 3).map(d => {
      const emoji = getDebtCategoryEmoji(d.name, d.category);
      return isSwEn
        ? `${emoji} ${d.name}: ${Math.round(Number(d.amount)).toLocaleString(swLocale)} TRY (${d.daysLate}d overdue)`
        : `${emoji} ${d.name}: ${Math.round(Number(d.amount)).toLocaleString(swLocale)} TL (${d.daysLate} gün gecikti)`;
    }).join("\n");

    await self.registration.showNotification(
      isSwEn ? "⚠️ Budget Pro: Overdue Payments" : "⚠️ Bütçem Pro: Vadesi Geçmiş Ödemeler",
      {
        body: isSwEn
          ? `You have ${overdueList.length} unpaid overdue debt(s):\n${overdueSummary}\nTotal Overdue: ${Math.round(overdueTotal).toLocaleString(swLocale)} TRY\nPlease check to avoid late fees and interest.`
          : `Ödenmemiş vadesi geçmiş ${overdueList.length} adet borcunuz bulunmaktadır:\n${overdueSummary}\nToplam Geciken: ${Math.round(overdueTotal).toLocaleString(swLocale)} TL\nFaiz ve cezalardan kaçınmak için kontrol ediniz.`,
        icon: appIcon,
        badge: appIcon,
        image: appIcon,
        vibrate: [], // Sessiz, titreşimsiz
        tag: "butcempro-silent-overdue-reminder",
        renotify: false,
        requireInteraction: false,
        silent: true, // Sessizce gün içinde hatırlatma
        actions: [{ action: "open_app", title: isSwEn ? "View Debts" : "Borçları Gör" }],
        data: { url: "/?tab=debts" }
      }
    );
  }

  // --- 7. VADESİ BUGÜN VEYA SON 3 GÜN KALAN BORÇLARIN GENEL ÖZETİ ---
  const activeAlerts = [...dueTodayList, ...upcomingThreeDaysList];
  if (activeAlerts.length > 0) {
    const topItems = activeAlerts.slice(0, 4);
    const totalDue = activeAlerts.reduce((s, d) => s + (Number(d.amount) || 0), 0);
    const toplamMiktar = Math.round(totalDue).toLocaleString(swLocale);
    const dateFormatted = today.toLocaleDateString(swLocale);

    const userProfile = await loadCachedUserProfile();
    const rawName = (userProfile && userProfile.name ? userProfile.name.trim() : "") || (userProfile && userProfile.email ? userProfile.email.trim() : "");
    const safeUser = rawName ? rawName.toUpperCase() : (isSwEn ? "BUDGET PRO USER" : "BÜTÇEM PRO KULLANICISI");

    const borcListesiMetni = topItems
      .map((d) => {
        const emoji = getDebtCategoryEmoji(d.name, d.category);
        const statusText = d.daysLeft
          ? (isSwEn ? `${d.daysLeft}d left` : `Son ${d.daysLeft} gün`)
          : (isSwEn ? "Due TODAY" : "Vadesi BUGÜN");
        return isSwEn
          ? `${emoji} ${d.name}: ${Math.round(Number(d.amount)).toLocaleString(swLocale)} TRY (${statusText})`
          : `${emoji} ${d.name}: ${Math.round(Number(d.amount)).toLocaleString(swLocale)} TL (${statusText})`;
      })
      .concat(activeAlerts.length > topItems.length ? [isSwEn ? `...and ${activeAlerts.length - topItems.length} more` : `...ve ${activeAlerts.length - topItems.length} adet daha`] : [])
      .join("\n");

    const bildirimBasligi = isSwEn
      ? "📊 Budget Pro: Upcoming Payment Alert"
      : "📊 Bütçem Pro: Yaklaşan Ödeme Bildirimi";
    const bildirimIcerigi = isSwEn
      ? `👤 DEAR ${safeUser}\n` +
        `📅 Date: ${dateFormatted}\n\n` +
        `📌 UPCOMING / TODAY'S PAYMENTS:\n` +
        `${borcListesiMetni}\n\n` +
        `💰 Total Amount: ${toplamMiktar} TRY\n\n` +
        `⚠️ Please make your payment on time to avoid missing the due date.`
      : `👤 SN. ${safeUser}\n` +
        `📅 Tarih: ${dateFormatted}\n\n` +
        `📌 YAKLAŞAN / BUGÜNKÜ ÖDEMELERİNİZ:\n` +
        `${borcListesiMetni}\n\n` +
        `💰 Toplam Tutar: ${toplamMiktar} TL\n\n` +
        `⚠️ Son ödeme tarihini kaçırmamak için ödemenizi yapmayı unutmayınız.`;

    await self.registration.showNotification(bildirimBasligi, {
      body: bildirimIcerigi,
      icon: appIcon,
      badge: appIcon,
      image: appIcon,
      vibrate: [300, 100, 300, 100, 400],
      tag: "butcempro-general-summary",
      renotify: false,
      requireInteraction: true,
      silent: false,
      actions: [{ action: "open_app", title: isSwEn ? "View Payment" : "Ödemeyi Gör" }],
      data: { url: "/?tab=debts" }
    });
  }

  // Zaman damgalarını güncelle
  await saveCachedLastGeneralNotificationTime(now);
  await saveCachedLastTwiceDailyNotificationTime(now);

  const allClients = await self.clients.matchAll();
  allClients.forEach(c => {
    c.postMessage({ type: "UPDATE_LAST_NOTIFICATION_TIME", timestamp: now });
  });

  // 8. Update App icon badge count
  if (self.navigator && self.navigator.setAppBadge) {
    const totalBadge = (triggeredAlarmCount > 0 ? triggeredAlarmCount : 0) + overdueList.length + activeAlerts.length;
    if (totalBadge > 0) {
      self.navigator.setAppBadge(totalBadge).catch(() => {});
    }
  }
}

// Listen to standard Background Sync events (SyncManager API)
self.addEventListener("sync", (event) => {
  console.log(`[Service Worker] Background 'sync' event triggered with tag: "${event.tag}"`);
  event.waitUntil(handleBackgroundSync(event.tag));
});

// Listen to Periodic Background Sync events (PeriodicSyncManager API)
self.addEventListener("periodicsync", (event) => {
  console.log(`[Service Worker] 'periodicsync' event triggered with tag: "${event.tag}"`);
  event.waitUntil(handleBackgroundSync(event.tag));
});

// Main message listener from React client for instant syncing of debtsRef & alarmsRef
self.addEventListener("message", (event) => {
  if (!event.data) return;

  if (event.data.type === "SYNC_ALL_DATA") {
    if (event.data.debts) {
      activeDebts = event.data.debts;
      saveDebtsToCache(activeDebts);
    }
    if (event.data.installmentDebts) {
      activeInstallments = event.data.installmentDebts;
      saveInstallmentsToCache(activeInstallments);
    }
    if (event.data.alarms) {
      activeAlarms = event.data.alarms;
      saveAlarmsToCache(activeAlarms);
    }
    if (event.data.language === "en" || event.data.language === "tr") {
      pushSettings = { ...pushSettings, language: event.data.language };
      savePushSettingsToCache(pushSettings);
    }
    rescheduleAlarms();
  }

  if (event.data.type === "SYNC_ALARMS") {
    activeAlarms = event.data.alarms || [];
    saveAlarmsToCache(activeAlarms);
    rescheduleAlarms();
  }

  if (event.data.type === "SYNC_DEBTS") {
    activeDebts = event.data.debts || [];
    saveDebtsToCache(activeDebts);
    rescheduleAlarms();
  }

  if (event.data.type === "SYNC_INSTALLMENTS") {
    activeInstallments = event.data.installmentDebts || [];
    saveInstallmentsToCache(activeInstallments);
    rescheduleAlarms();
  }

  if (event.data.type === "SYNC_PUSH_SETTINGS") {
    const nextLang = event.data.language === "en" ? "en" : event.data.language === "tr" ? "tr" : ((pushSettings && pushSettings.language) || "tr");
    pushSettings = {
      enabled: event.data.enabled !== false,
      frequency: event.data.frequency || "2",
      days: normalizeSwNotificationDays(event.data.days || (pushSettings && pushSettings.days)),
      language: nextLang
    };
    savePushSettingsToCache(pushSettings);
    if (event.data.sonGenelBildirimZamani) {
      saveCachedLastGeneralNotificationTime(event.data.sonGenelBildirimZamani);
    }
    if (event.data.sonGundeIkiBildirimZamani) {
      saveCachedLastTwiceDailyNotificationTime(event.data.sonGundeIkiBildirimZamani);
    }
    console.log("[Service Worker] Push settings updated & cached:", pushSettings);
    rescheduleAlarms();
  }

  if (event.data.type === "SYNC_USER_PROFILE") {
    const profile = {
      name: event.data.name || "",
      email: event.data.email || ""
    };
    saveUserProfileToCache(profile);
    console.log("[Service Worker] User profile cached for personalized notifications:", profile);
  }

  if (event.data.type === "SYNC_LAST_NOTIFICATION_TIME") {
    if (event.data.timestamp) {
      saveCachedLastGeneralNotificationTime(event.data.timestamp);
      saveCachedLastTwiceDailyNotificationTime(event.data.timestamp);
    }
  }

  if (event.data.type === "TRIGGER_MANUAL_SYNC" || event.data.type === "CHECK_NOW") {
    handleBackgroundSync("manual-sync");
  }
});

// Handle push notifications received from Web Push / FCM
self.addEventListener("push", (event) => {
  const isSwEn = pushSettings && pushSettings.language === "en";
  const defaultTitle = isSwEn ? "Budget Pro: Payment Due! ⏰" : "Bütçem Pro: Ödeme Vakti Geldi! ⏰";
  const defaultBody = isSwEn
    ? "Your scheduled debt or installment reminder is due!"
    : "Planlanmış borç veya taksit hatırlatıcınızın zamanı geldi!";

  let data = {
    title: defaultTitle,
    body: defaultBody,
    url: "/?tab=notifications"
  };

  if (event.data) {
    try {
      data = event.data.json();
    } catch (e) {
      data = {
        title: defaultTitle,
        body: event.data.text() || (isSwEn ? "Payment time has arrived!" : "Ödeme vaktiniz geldi!"),
        url: "/?tab=notifications"
      };
    }
  }

  const appIcon = self.location.origin + "/notification-icon.png";
  const locPushTitle = localizeSwAlarmTitle(data.title, isSwEn) || defaultTitle;
  const locPushBody = localizeSwAlarmTitle(data.body, isSwEn) || defaultBody;
  const dynamicIcon = resolveNotificationIcon(locPushTitle, locPushBody, data.icon || appIcon);
  const targetUrl = data.url || "/?tab=notifications";

  const notifOptions = {
    body: locPushBody,
    icon: dynamicIcon,
    badge: appIcon,
    image: dynamicIcon,
    vibrate: data.silent ? [] : (data.vibrate || [500, 150, 500, 150, 400, 100, 200, 100, 500]),
    tag: data.tag || `alarm-${data.alarmId || Date.now()}`,
    renotify: true,
    requireInteraction: !data.silent,
    silent: !!data.silent,
    timestamp: Date.now(),
    actions: [
      { action: "open_app", title: isSwEn ? "Open App" : "Uygulamayı Aç" },
      { action: "dismiss", title: isSwEn ? "Dismiss" : "Kapat" }
    ],
    data: {
      url: targetUrl,
      alarmId: data.alarmId,
      type: data.type || "alarm"
    }
  };

  const notificationPromise = self.registration.showNotification(
    locPushTitle,
    notifOptions
  ).then(() => {
    console.log("[Service Worker] Notification displayed successfully:", data.title);
  }).catch((err) => {
    console.error("[Service Worker] Failed to display notification:", err);
  });

  const backgroundPromise = (async () => {
    if (self.navigator && self.navigator.setAppBadge) {
      try {
        await self.navigator.setAppBadge(1);
      } catch (e) {}
    }

    if (data.alarmId) {
      try {
        activeAlarms = activeAlarms.filter(a => String(a.id) !== String(data.alarmId));
        await saveAlarmsToCache(activeAlarms);
      } catch (err) {
        console.warn("[Service Worker] Error removing fired alarm from cache:", err);
      }
    }

    if (data.action === "trigger-sync" || data.syncTag) {
      try {
        await handleBackgroundSync(data.syncTag || "push-sync");
      } catch (bgErr) {
        console.warn("[Service Worker] Background sync error during push:", bgErr);
      }
    }
  })();

  event.waitUntil(Promise.all([notificationPromise, backgroundPromise]));
});

// Handle notification click routing
self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  if (event.action === "dismiss") {
    return;
  }

  const targetUrl = event.notification.data?.url || "/?tab=notifications";

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ("focus" in client) {
          if ("navigate" in client && targetUrl) {
            client.navigate(targetUrl).catch(() => {});
          }
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
