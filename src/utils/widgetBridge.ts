/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Debt, Expense, InstallmentDebt } from "../types";
import { getStoredAppLanguage } from "./i18nFormat";

export type HomeWidgetType = "expense_summary" | "monthly_summary" | "upcoming_debts";

export interface UpcomingDebtItem {
  id: string;
  title: string;
  amount: number;
  amountFormatted: string;
  dueDateIso: string;
  dueLabel: string;
  isOverdue: boolean;
  isSoon: boolean;
  kind: "debt" | "installment";
}

export interface WidgetMonthSnapshot {
  monthKey: string;
  year: number;
  monthIndex: number;
  monthName: string;
  monthLabel: string;
  isCurrentMonth: boolean;
  monthlyExpense: number;
  monthlyExpenseFormatted: string;
  lastMonthExpense: number;
  todayExpense: number;
  todayExpenseFormatted: string;
  chartLabel: string;
  secondaryLabel: string;
  diffPercent: number;
  diffDirection: "down" | "up" | "same" | "none";
  diffLabel: string;
  last7Days: number[];
  remainingDebt: number;
  remainingDebtFormatted: string;
  monthDebtTotal: number;
  monthDebtTotalFormatted: string;
  debtsHeadlineLabel: string;
  debtsHeadlineAmount: string;
  upcomingDebtCount: number;
  overdueDebtCount: number;
  upcomingDebts: UpcomingDebtItem[];
  isSamplePreview: boolean;
}

export interface WidgetSyncPayload extends WidgetMonthSnapshot {
  appName: string;
  selectedMonthKey: string;
  monthlySnapshots: Record<string, WidgetMonthSnapshot>;
  updatedAt: number;
}

interface AndroidWidgetBridgeInterface {
  isAvailable?: () => boolean;
  isPinSupported?: () => boolean;
  syncWidgetData?: (jsonPayload: string) => void;
  requestPinWidget?: (widgetType: string) => boolean;
}

declare global {
  interface Window {
    AndroidWidget?: AndroidWidgetBridgeInterface;
  }
}

export const MONTH_NAMES_TR = [
  "Ocak",
  "Şubat",
  "Mart",
  "Nisan",
  "Mayıs",
  "Haziran",
  "Temmuz",
  "Ağustos",
  "Eylül",
  "Ekim",
  "Kasım",
  "Aralık"
];

const MONTH_SHORT_TR = [
  "Oca",
  "Şub",
  "Mar",
  "Nis",
  "May",
  "Haz",
  "Tem",
  "Ağu",
  "Eyl",
  "Eki",
  "Kas",
  "Ara"
];

const MONTH_NAMES_EN = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

const MONTH_SHORT_EN = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
];

export function formatTRYCompact(value: number): string {
  const safe = Math.max(0, Math.round(Number.isFinite(value) ? value : 0));
  return `${safe.toLocaleString("tr-TR")} ₺`;
}

export function buildMonthKey(year: number, monthIndex: number): string {
  const dt = new Date(year, monthIndex, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
}

export function shiftMonthTarget(
  year: number,
  monthIndex: number,
  delta: number
): { year: number; month: number } {
  const dt = new Date(year, monthIndex + delta, 1);
  return { year: dt.getFullYear(), month: dt.getMonth() };
}

function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function addMonthsSafe(baseDate: Date, monthsToAdd: number): Date {
  const targetYear = baseDate.getFullYear();
  const targetMonth = baseDate.getMonth() + monthsToAdd;
  const maxDay = new Date(targetYear, targetMonth + 1, 0).getDate();
  const day = Math.min(baseDate.getDate(), maxDay);
  return new Date(targetYear, targetMonth, day);
}

function parseDateValue(raw?: string): Date | null {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // YYYY-MM-DD (or ISO prefix)
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  if (isoMatch) {
    const dt = new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
    return Number.isNaN(dt.getTime()) ? null : dt;
  }

  // DD.MM.YYYY or DD/MM/YYYY
  const trMatch = /^(\d{1,2})[./](\d{1,2})[./](\d{4})/.exec(trimmed);
  if (trMatch) {
    const dt = new Date(Number(trMatch[3]), Number(trMatch[2]) - 1, Number(trMatch[1]));
    return Number.isNaN(dt.getTime()) ? null : dt;
  }

  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function formatDueBadge(dueDt: Date, todayStartMs: number): { label: string; isOverdue: boolean; isSoon: boolean } {
  const isEn = getStoredAppLanguage() === "en";
  const dueStartMs = new Date(dueDt.getFullYear(), dueDt.getMonth(), dueDt.getDate()).getTime();
  const diffDays = Math.round((dueStartMs - todayStartMs) / (24 * 60 * 60 * 1000));

  if (diffDays < 0) {
    const late = Math.abs(diffDays);
    return {
      label: isEn
        ? (late === 1 ? "1 day overdue" : `${late} days overdue`)
        : (late === 1 ? "1 gün gecikti" : `${late} gün gecikti`),
      isOverdue: true,
      isSoon: false
    };
  }
  if (diffDays === 0) {
    return { label: isEn ? "Today" : "Bugün", isOverdue: false, isSoon: true };
  }
  if (diffDays === 1) {
    return { label: isEn ? "Tomorrow" : "Yarın", isOverdue: false, isSoon: true };
  }
  if (diffDays <= 7) {
    return { label: isEn ? `${diffDays} days left` : `${diffDays} gün kaldı`, isOverdue: false, isSoon: true };
  }
  return {
    label: `${dueDt.getDate()} ${isEn ? MONTH_SHORT_EN[dueDt.getMonth()] : MONTH_SHORT_TR[dueDt.getMonth()]}`,
    isOverdue: false,
    isSoon: false
  };
}

function computeSingleMonthSnapshot(
  expenses: Expense[],
  debts: Debt[],
  installmentDebts: InstallmentDebt[],
  targetYear: number,
  targetMonth: number,
  now: Date,
  useSampleWhenEmpty: boolean
): WidgetMonthSnapshot {
  const isEn = getStoredAppLanguage() === "en";
  const curMonthDate = new Date(targetYear, targetMonth, 1);
  const year = curMonthDate.getFullYear();
  const monthIndex = curMonthDate.getMonth();
  const monthKey = buildMonthKey(year, monthIndex);
  const monthName = isEn ? MONTH_NAMES_EN[monthIndex] : MONTH_NAMES_TR[monthIndex];
  const monthLabel = `${monthName} ${year}`;

  const isCurrentMonth = year === now.getFullYear() && monthIndex === now.getMonth();
  const prevMonthDate = new Date(year, monthIndex - 1, 1);
  const prevYear = prevMonthDate.getFullYear();
  const prevMonth = prevMonthDate.getMonth();
  const todayKey = toLocalDateKey(now);
  const todayStartMs = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const next7EndMs = todayStartMs + 7 * 24 * 60 * 60 * 1000;

  // For current month show real last 7 days; for other months show 7 evenly spread buckets of the month
  const dayKeys: string[] = [];
  const dayTotals: number[] = [0, 0, 0, 0, 0, 0, 0];
  const daysInTargetMonth = new Date(year, monthIndex + 1, 0).getDate();

  if (isCurrentMonth) {
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      dayKeys.push(toLocalDateKey(d));
    }
  }

  let monthlyExpense = 0;
  let lastMonthExpense = 0;
  let todayExpense = 0;

  for (const exp of expenses) {
    const amount = Number(exp?.amount) || 0;
    if (amount <= 0) continue;
    const dt = parseDateValue(exp?.date);
    if (!dt) continue;

    if (dt.getFullYear() === year && dt.getMonth() === monthIndex) {
      monthlyExpense += amount;
      if (!isCurrentMonth) {
        const day = dt.getDate();
        const bucket = Math.min(6, Math.floor(((day - 1) / Math.max(1, daysInTargetMonth)) * 7));
        dayTotals[bucket] += amount;
      }
    } else if (dt.getFullYear() === prevYear && dt.getMonth() === prevMonth) {
      lastMonthExpense += amount;
    }

    const expKey = toLocalDateKey(dt);
    if (expKey === todayKey) {
      todayExpense += amount;
    }
    if (isCurrentMonth) {
      const dayIdx = dayKeys.indexOf(expKey);
      if (dayIdx !== -1) {
        dayTotals[dayIdx] += amount;
      }
    }
  }

  // Compute remaining total debt, month-specific debt total, counts, and concrete upcoming debt rows
  let remainingDebt = 0;
  let monthDebtTotal = 0;
  let upcomingDebtCount = 0;
  let overdueDebtCount = 0;
  const candidateRows: Array<UpcomingDebtItem & { sortTime: number }> = [];

  for (const debt of debts) {
    const rem = Math.max(0, (Number(debt?.amount) || 0) - (Number(debt?.paid) || 0));
    if (rem <= 0) continue;
    remainingDebt += rem;

    const dueDt = parseDateValue(debt?.dueDate);
    if (!dueDt) continue;

    const dueStartMs = new Date(dueDt.getFullYear(), dueDt.getMonth(), dueDt.getDate()).getTime();
    const isDueInTargetMonth = dueDt.getFullYear() === year && dueDt.getMonth() === monthIndex;
    const isOverdueNow = dueStartMs < todayStartMs;
    const isSoonNow = !isOverdueNow && dueStartMs <= next7EndMs;

    if (isOverdueNow) overdueDebtCount += 1;
    else if (isDueInTargetMonth || (isCurrentMonth && isSoonNow)) upcomingDebtCount += 1;

    if (isDueInTargetMonth) {
      monthDebtTotal += rem;
    }

    if (isDueInTargetMonth || (isCurrentMonth && (isOverdueNow || isSoonNow))) {
      const badge = formatDueBadge(dueDt, todayStartMs);
      candidateRows.push({
        id: `debt_${debt.id}`,
        title: (debt?.name || debt?.category || (isEn ? "Debt" : "Borç")).trim(),
        amount: rem,
        amountFormatted: formatTRYCompact(rem),
        dueDateIso: toLocalDateKey(dueDt),
        dueLabel: badge.label,
        isOverdue: badge.isOverdue,
        isSoon: badge.isSoon,
        kind: "debt",
        sortTime: dueStartMs
      });
    }
  }

  for (const inst of installmentDebts) {
    const totalCount = Math.max(0, Number(inst?.installmentCount) || 0);
    const paidCount = Math.max(0, Number(inst?.paidInstallmentCount) || 0);
    const leftCount = Math.max(0, totalCount - paidCount);
    if (leftCount <= 0 || totalCount <= 0) continue;

    const perInst = (Number(inst?.totalAmount) || 0) / totalCount;
    remainingDebt += perInst * leftCount;

    const firstDue = parseDateValue(inst?.firstDueDate);
    if (!firstDue) continue;

    let addedThisInstForMonth = false;
    for (let k = paidCount; k < totalCount; k++) {
      const dueDt = addMonthsSafe(firstDue, k);
      const dueStartMs = new Date(dueDt.getFullYear(), dueDt.getMonth(), dueDt.getDate()).getTime();
      const isDueInTargetMonth = dueDt.getFullYear() === year && dueDt.getMonth() === monthIndex;
      const isNextUnpaid = k === paidCount;
      const isOverdueNow = isNextUnpaid && dueStartMs < todayStartMs;
      const isSoonNow = isNextUnpaid && !isOverdueNow && dueStartMs <= next7EndMs;

      if (isOverdueNow) overdueDebtCount += 1;
      else if (isDueInTargetMonth || (isCurrentMonth && isSoonNow)) upcomingDebtCount += 1;

      if (isDueInTargetMonth) {
        monthDebtTotal += perInst;
      }

      if (!addedThisInstForMonth && (isDueInTargetMonth || (isCurrentMonth && (isOverdueNow || isSoonNow)))) {
        addedThisInstForMonth = true;
        const badge = formatDueBadge(dueDt, todayStartMs);
        candidateRows.push({
          id: `inst_${inst.id}_${k}`,
          title: `${(inst?.name || (isEn ? "Installment" : "Taksit")).trim()} (${k + 1}/${totalCount})`,
          amount: perInst,
          amountFormatted: formatTRYCompact(perInst),
          dueDateIso: toLocalDateKey(dueDt),
          dueLabel: badge.label,
          isOverdue: badge.isOverdue,
          isSoon: badge.isSoon,
          kind: "installment",
          sortTime: dueStartMs
        });
      }
    }
  }

  // Sort: overdue first (oldest first), then upcoming ascending by date
  candidateRows.sort((a, b) => {
    if (a.isOverdue !== b.isOverdue) return a.isOverdue ? -1 : 1;
    return a.sortTime - b.sortTime;
  });

  const upcomingDebts: UpcomingDebtItem[] = candidateRows.slice(0, 5).map(({ sortTime: _s, ...item }) => item);

  const hasAnyRealData =
    monthlyExpense > 0 ||
    todayExpense > 0 ||
    remainingDebt > 0 ||
    upcomingDebts.length > 0;

  if (useSampleWhenEmpty && !hasAnyRealData) {
    const sampleMonthDebt = 10940;
    return {
      monthKey,
      year,
      monthIndex,
      monthName,
      monthLabel,
      isCurrentMonth,
      monthlyExpense: 12480,
      monthlyExpenseFormatted: formatTRYCompact(12480),
      lastMonthExpense: 13565,
      todayExpense: 340,
      todayExpenseFormatted: formatTRYCompact(340),
      chartLabel: isCurrentMonth ? (isEn ? "Last 7 days" : "Son 7 gün") : (isEn ? `${monthName} breakdown` : `${monthName} dağılımı`),
      secondaryLabel: isCurrentMonth
        ? `${isEn ? "Today" : "Bugün"} ${formatTRYCompact(340)}`
        : `${monthName} ${isEn ? "debt" : "borç"} ${formatTRYCompact(sampleMonthDebt)}`,
      diffPercent: 8,
      diffDirection: "down",
      diffLabel: isEn ? "↓ 8% less than last month" : "↓ Geçen aydan %8 az",
      last7Days: [1450, 2100, 920, 2680, 1780, 180, 340],
      remainingDebt: 24750,
      remainingDebtFormatted: formatTRYCompact(24750),
      monthDebtTotal: sampleMonthDebt,
      monthDebtTotalFormatted: formatTRYCompact(sampleMonthDebt),
      debtsHeadlineLabel: isEn ? `Due in ${monthName}` : `${monthName} ödenecek`,
      debtsHeadlineAmount: formatTRYCompact(sampleMonthDebt),
      upcomingDebtCount: 3,
      overdueDebtCount: 1,
      upcomingDebts: [
        {
          id: "sample_1",
          title: isEn ? "Credit Card" : "Kredi Kartı",
          amount: 4250,
          amountFormatted: formatTRYCompact(4250),
          dueDateIso: toLocalDateKey(now),
          dueLabel: isEn ? "2 days overdue" : "2 gün gecikti",
          isOverdue: true,
          isSoon: false,
          kind: "debt"
        },
        {
          id: "sample_2",
          title: isEn ? "Phone Installment (4/12)" : "Telefon Taksiti (4/12)",
          amount: 2190,
          amountFormatted: formatTRYCompact(2190),
          dueDateIso: toLocalDateKey(now),
          dueLabel: isEn ? "Today" : "Bugün",
          isOverdue: false,
          isSoon: true,
          kind: "installment"
        },
        {
          id: "sample_3",
          title: isEn ? "Home Rent" : "Ev Kirası",
          amount: 4500,
          amountFormatted: formatTRYCompact(4500),
          dueDateIso: toLocalDateKey(now),
          dueLabel: isEn ? "4 days left" : "4 gün kaldı",
          isOverdue: false,
          isSoon: true,
          kind: "debt"
        }
      ],
      isSamplePreview: true
    };
  }

  let diffPercent = 0;
  let diffDirection: "down" | "up" | "same" | "none" = "none";
  let diffLabel = isEn ? "This month's summary" : "Bu ayki özet";

  if (lastMonthExpense > 0 && monthlyExpense === 0) {
    diffPercent = 100;
    diffDirection = "none";
    diffLabel = isEn ? "No spending this month" : "Bu ay harcama yok";
  } else if (lastMonthExpense > 0) {
    const rawDiff = ((monthlyExpense - lastMonthExpense) / lastMonthExpense) * 100;
    diffPercent = Math.round(Math.abs(rawDiff));
    if (rawDiff < -0.5) {
      diffDirection = "down";
      diffLabel = isEn ? `↓ ${diffPercent}% less than last month` : `↓ Geçen aydan %${diffPercent} az`;
    } else if (rawDiff > 0.5) {
      diffDirection = "up";
      diffLabel = isEn ? `↑ ${diffPercent}% more than last month` : `↑ Geçen aydan %${diffPercent} fazla`;
    } else {
      diffDirection = "same";
      diffLabel = isEn ? "• Same as last month" : "• Geçen ayla aynı";
    }
  } else if (monthlyExpense > 0) {
    diffDirection = "none";
    diffLabel = isCurrentMonth ? (isEn ? "This month's spending" : "Bu ayki harcama") : (isEn ? `${monthName} summary` : `${monthName} özeti`);
  } else {
    diffDirection = "none";
    diffLabel = isEn ? "No spending this month" : "Bu ay harcama yok";
  }

  const debtsHeadlineLabel =
    monthDebtTotal > 0
      ? (isEn ? `${monthName} debt · Total ${formatTRYCompact(remainingDebt)}` : `${monthName} borç · Toplam ${formatTRYCompact(remainingDebt)}`)
      : (isEn ? "Total remaining debt" : "Kalan toplam borç");
  const debtsHeadlineAmount =
    monthDebtTotal > 0 ? formatTRYCompact(monthDebtTotal) : formatTRYCompact(remainingDebt);

  return {
    monthKey,
    year,
    monthIndex,
    monthName,
    monthLabel,
    isCurrentMonth,
    monthlyExpense,
    monthlyExpenseFormatted: formatTRYCompact(monthlyExpense),
    lastMonthExpense,
    todayExpense,
    todayExpenseFormatted: formatTRYCompact(todayExpense),
    chartLabel: isCurrentMonth ? (isEn ? "Last 7 days" : "Son 7 gün") : (isEn ? `${monthName} breakdown` : `${monthName} dağılımı`),
    secondaryLabel: isCurrentMonth
      ? `${isEn ? "Today" : "Bugün"} ${formatTRYCompact(todayExpense)}`
      : monthDebtTotal > 0
        ? `${isEn ? "Debt" : "Borç"} ${formatTRYCompact(monthDebtTotal)}`
        : `${isEn ? "Total" : "Toplam"} ${formatTRYCompact(monthlyExpense)}`,
    diffPercent,
    diffDirection,
    diffLabel,
    last7Days: dayTotals,
    remainingDebt,
    remainingDebtFormatted: formatTRYCompact(remainingDebt),
    monthDebtTotal,
    monthDebtTotalFormatted: formatTRYCompact(monthDebtTotal),
    debtsHeadlineLabel,
    debtsHeadlineAmount,
    upcomingDebtCount,
    overdueDebtCount,
    upcomingDebts,
    isSamplePreview: false
  };
}

export function computeWidgetSnapshot(
  expenses: Expense[] = [],
  debts: Debt[] = [],
  installmentDebts: InstallmentDebt[] = [],
  useSampleWhenEmpty = false,
  targetDate?: { year: number; month: number }
): WidgetSyncPayload {
  const now = new Date();
  const baseYear = targetDate?.year ?? now.getFullYear();
  const baseMonth = targetDate?.month ?? now.getMonth();

  const activeSnap = computeSingleMonthSnapshot(
    expenses,
    debts,
    installmentDebts,
    baseYear,
    baseMonth,
    now,
    useSampleWhenEmpty
  );

  // Build offline per-month snapshots spanning ±6 months around current date AND target date
  const monthlySnapshots: Record<string, WidgetMonthSnapshot> = {};
  const addRangeAround = (y: number, m: number) => {
    for (let offset = -6; offset <= 6; offset++) {
      const shifted = shiftMonthTarget(y, m, offset);
      const key = buildMonthKey(shifted.year, shifted.month);
      if (monthlySnapshots[key]) continue;
      monthlySnapshots[key] = computeSingleMonthSnapshot(
        expenses,
        debts,
        installmentDebts,
        shifted.year,
        shifted.month,
        now,
        useSampleWhenEmpty
      );
    }
  };

  addRangeAround(now.getFullYear(), now.getMonth());
  addRangeAround(activeSnap.year, activeSnap.monthIndex);
  monthlySnapshots[activeSnap.monthKey] = activeSnap;

  return {
    appName: "Bütçem Pro",
    selectedMonthKey: activeSnap.monthKey,
    ...activeSnap,
    monthlySnapshots,
    updatedAt: Date.now()
  };
}

export function isNativeWidgetBridgeAvailable(): boolean {
  try {
    return Boolean(
      typeof window !== "undefined" &&
      window.AndroidWidget &&
      typeof window.AndroidWidget.syncWidgetData === "function" &&
      (typeof window.AndroidWidget.isAvailable !== "function" || window.AndroidWidget.isAvailable())
    );
  } catch {
    return false;
  }
}

export function isNativeWidgetPinSupported(): boolean {
  try {
    return Boolean(
      typeof window !== "undefined" &&
      window.AndroidWidget &&
      typeof window.AndroidWidget.requestPinWidget === "function" &&
      (typeof window.AndroidWidget.isPinSupported !== "function" || window.AndroidWidget.isPinSupported())
    );
  } catch {
    return false;
  }
}

export function syncWidgetDataToAndroid(payload: WidgetSyncPayload): boolean {
  try {
    if (!isNativeWidgetBridgeAvailable()) return false;
    window.AndroidWidget?.syncWidgetData?.(JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function requestPinAndroidWidget(widgetType: HomeWidgetType): boolean {
  try {
    if (!isNativeWidgetPinSupported()) return false;
    return Boolean(window.AndroidWidget?.requestPinWidget?.(widgetType));
  } catch {
    return false;
  }
}
