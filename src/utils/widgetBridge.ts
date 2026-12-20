/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Debt, Expense, InstallmentDebt } from "../types";

export type HomeWidgetType = "expense_summary" | "monthly_summary" | "upcoming_debts";

export interface WidgetSyncPayload {
  appName: string;
  monthName: string;
  monthlyExpense: number;
  monthlyExpenseFormatted: string;
  lastMonthExpense: number;
  todayExpense: number;
  todayExpenseFormatted: string;
  diffPercent: number;
  diffDirection: "down" | "up" | "same" | "none";
  diffLabel: string;
  last7Days: number[];
  remainingDebt: number;
  remainingDebtFormatted: string;
  upcomingDebtCount: number;
  overdueDebtCount: number;
  isSamplePreview: boolean;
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

const MONTH_NAMES_TR = [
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

export function formatTRYCompact(value: number): string {
  const safe = Math.max(0, Math.round(Number.isFinite(value) ? value : 0));
  return `${safe.toLocaleString("tr-TR")} ₺`;
}

function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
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

export function computeWidgetSnapshot(
  expenses: Expense[] = [],
  debts: Debt[] = [],
  installmentDebts: InstallmentDebt[] = [],
  useSampleWhenEmpty = false
): WidgetSyncPayload {
  const now = new Date();
  const curYear = now.getFullYear();
  const curMonth = now.getMonth();
  const prevMonthDate = new Date(curYear, curMonth - 1, 1);
  const prevYear = prevMonthDate.getFullYear();
  const prevMonth = prevMonthDate.getMonth();
  const todayKey = toLocalDateKey(now);

  // Build 7-day keys from oldest (6 days ago) to today
  const dayKeys: string[] = [];
  const dayTotals: number[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(curYear, curMonth, now.getDate() - i);
    dayKeys.push(toLocalDateKey(d));
    dayTotals.push(0);
  }

  let monthlyExpense = 0;
  let lastMonthExpense = 0;
  let todayExpense = 0;

  for (const exp of expenses) {
    const amount = Number(exp?.amount) || 0;
    if (amount <= 0) continue;
    const dt = parseDateValue(exp?.date);
    if (!dt) continue;

    if (dt.getFullYear() === curYear && dt.getMonth() === curMonth) {
      monthlyExpense += amount;
    } else if (dt.getFullYear() === prevYear && dt.getMonth() === prevMonth) {
      lastMonthExpense += amount;
    }

    const expKey = toLocalDateKey(dt);
    if (expKey === todayKey) {
      todayExpense += amount;
    }
    const dayIdx = dayKeys.indexOf(expKey);
    if (dayIdx !== -1) {
      dayTotals[dayIdx] += amount;
    }
  }

  // Compute remaining debts & overdue/upcoming count (next 7 days)
  const todayStart = new Date(curYear, curMonth, now.getDate()).getTime();
  const next7End = todayStart + 7 * 24 * 60 * 60 * 1000;

  let remainingDebt = 0;
  let upcomingDebtCount = 0;
  let overdueDebtCount = 0;

  for (const debt of debts) {
    const rem = Math.max(0, (Number(debt?.amount) || 0) - (Number(debt?.paid) || 0));
    if (rem <= 0) continue;
    remainingDebt += rem;
    const dueDt = parseDateValue(debt?.dueDate);
    if (dueDt) {
      const dueTime = new Date(dueDt.getFullYear(), dueDt.getMonth(), dueDt.getDate()).getTime();
      if (dueTime < todayStart) overdueDebtCount += 1;
      else if (dueTime <= next7End) upcomingDebtCount += 1;
    }
  }

  for (const inst of installmentDebts) {
    const totalCount = Math.max(0, Number(inst?.installmentCount) || 0);
    const paidCount = Math.max(0, Number(inst?.paidInstallmentCount) || 0);
    const leftCount = Math.max(0, totalCount - paidCount);
    if (leftCount <= 0) continue;
    const perInst = totalCount > 0 ? (Number(inst?.totalAmount) || 0) / totalCount : 0;
    remainingDebt += perInst * leftCount;

    const firstDue = parseDateValue(inst?.firstDueDate);
    if (firstDue) {
      const nextDue = new Date(firstDue.getFullYear(), firstDue.getMonth() + paidCount, firstDue.getDate());
      const dueTime = nextDue.getTime();
      if (dueTime < todayStart) overdueDebtCount += 1;
      else if (dueTime <= next7End) upcomingDebtCount += 1;
    }
  }

  const hasAnyRealData = monthlyExpense > 0 || todayExpense > 0 || remainingDebt > 0;
  if (useSampleWhenEmpty && !hasAnyRealData) {
    return {
      appName: "Bütçem Pro",
      monthName: MONTH_NAMES_TR[curMonth],
      monthlyExpense: 12480,
      monthlyExpenseFormatted: formatTRYCompact(12480),
      lastMonthExpense: 13565,
      todayExpense: 340,
      todayExpenseFormatted: formatTRYCompact(340),
      diffPercent: 8,
      diffDirection: "down",
      diffLabel: "↓ Geçen aydan %8 az",
      last7Days: [1450, 2100, 920, 2680, 1780, 180, 340],
      remainingDebt: 24750,
      remainingDebtFormatted: formatTRYCompact(24750),
      upcomingDebtCount: 3,
      overdueDebtCount: 1,
      isSamplePreview: true,
      updatedAt: Date.now()
    };
  }

  let diffPercent = 0;
  let diffDirection: "down" | "up" | "same" | "none" = "none";
  let diffLabel = "Bu ayki harcama özeti";

  if (lastMonthExpense > 0) {
    const rawDiff = ((monthlyExpense - lastMonthExpense) / lastMonthExpense) * 100;
    diffPercent = Math.round(Math.abs(rawDiff));
    if (rawDiff < -0.5) {
      diffDirection = "down";
      diffLabel = `↓ Geçen aydan %${diffPercent} az`;
    } else if (rawDiff > 0.5) {
      diffDirection = "up";
      diffLabel = `↑ Geçen aydan %${diffPercent} fazla`;
    } else {
      diffDirection = "same";
      diffLabel = "• Geçen ayla aynı";
    }
  } else if (monthlyExpense > 0) {
    diffDirection = "none";
    diffLabel = "İlk ay özeti";
  } else {
    diffDirection = "none";
    diffLabel = "Henüz harcama yok";
  }

  return {
    appName: "Bütçem Pro",
    monthName: MONTH_NAMES_TR[curMonth],
    monthlyExpense,
    monthlyExpenseFormatted: formatTRYCompact(monthlyExpense),
    lastMonthExpense,
    todayExpense,
    todayExpenseFormatted: formatTRYCompact(todayExpense),
    diffPercent,
    diffDirection,
    diffLabel,
    last7Days: dayTotals,
    remainingDebt,
    remainingDebtFormatted: formatTRYCompact(remainingDebt),
    upcomingDebtCount,
    overdueDebtCount,
    isSamplePreview: false,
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
