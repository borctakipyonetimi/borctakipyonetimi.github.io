import { Debt, Income, Expense, InstallmentDebt, FinancialStats } from "../types";
import { parseDateParts } from "./dateUtils";
import {
  DEFAULT_BIST_ASSETS,
  DEFAULT_CRYPTO_ASSETS,
  DEFAULT_FOREX_ASSETS,
  DEFAULT_GOLD_ASSETS,
  calculateAssetPosition,
  getCachedBistQuotes,
  getCachedCryptoQuotes,
  loadLocalPortfolioState,
} from "./portfolioService";

const TURKISH_MONTHS = [
  "Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran",
  "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"
];

export interface CompactContextInput {
  debts: Debt[];
  incomes: Income[];
  expenses: Expense[];
  installmentDebts: InstallmentDebt[];
  stats: FinancialStats;
  expenseCategories?: { id: number; name: string; color?: string }[];
  contacts?: any[];
  contactTransactions?: any[];
  selectedMonth?: number | null;
  selectedYear?: number | null;
  rates?: Record<string, number>;
  rateDetails?: Record<string, { buying: number; selling: number; change: number }>;
  lastUpdated?: string | null;
}

export interface CompactFinancialContext {
  period: {
    month: number | null;
    year: number | null;
    label: string;
    today: string;
  };
  summary: {
    totalIncome: number;
    totalExpense: number;
    netIncome: number;
    monthlyNetSavingBudget: number;
    thisMonthTotalBorc: number;
    thisMonthKalanBorc: number;
    thisMonthPaidBorc: number;
    totalDebtRemaining: number;
    totalDebtPaid: number;
    estimatedPayoffMonths: number | null;
    kumbaraTotal: number;
    contactPayablesRemaining: number;
    contactReceivablesRemaining: number;
  };
  incomes: Array<{ name: string; amount: number; isRecurring: boolean }>;
  expenseCategories: Array<{ name: string; total: number; count: number; pct: number }>;
  recentExpenses: Array<{ description: string; category: string; amount: number; date: string }>;
  activeDebts: Array<{
    name: string;
    category: string;
    remaining: number;
    amount: number;
    paid: number;
    dueDate: string;
    daysUntilDue: number | null;
  }>;
  closedDebtsCount: number;
  closedDebtsTotal: number;
  activeInstallments: Array<{
    name: string;
    monthlyInstallment: number;
    remainingMonths: number;
    totalMonths: number;
    remainingAmount: number;
    nextDueDate: string;
    daysUntilDue: number | null;
  }>;
  closedInstallmentsCount: number;
  dueAlerts: {
    overdue: Array<{ type: "borç" | "taksit"; name: string; amount: number; dueDate: string; daysLate: number }>;
    upcoming14Days: Array<{ type: "borç" | "taksit"; name: string; amount: number; dueDate: string; daysLeft: number }>;
  };
  contacts: {
    unpaidCount: number;
    items: Array<{ person: string; type: "borç" | "alacak"; amount: number; dueDate: string }>;
  };
  portfolio: {
    hasData: boolean;
    totalOpenPositions: number;
    totalInvestedTry: number;
    totalCurrentValueTry: number;
    netPnlTry: number;
    marginPct: number | null;
    pricedPositionsCount: number;
    customWatchlistCount: number;
    holdings: Array<{
      symbol: string;
      name: string;
      market: string;
      quantity: number;
      avgCostTry: number;
      investedTry: number;
      currentPriceTry: number | null;
      currentValueTry: number | null;
      netPnlTry: number | null;
      marginPct: number | null;
      stale?: boolean;
    }>;
  };
  rates: Record<string, number>;
  rateDetails: Record<string, { buying: number; selling: number; change: number }>;
  lastUpdated: string | null;
}

function getTodayMidnight(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

function diffDaysFromToday(dateStr?: string): number | null {
  if (!dateStr) return null;
  const parts = parseDateParts(dateStr);
  if (!parts) return null;
  const target = new Date(parts.year, parts.month, parts.day).getTime();
  const today = getTodayMidnight().getTime();
  return Math.round((target - today) / (1000 * 60 * 60 * 24));
}

function computeNextInstallmentDueDate(firstDueDate: string, paidCount: number): { iso: string; daysUntilDue: number | null } {
  if (!firstDueDate) return { iso: "", daysUntilDue: null };
  const parts = parseDateParts(firstDueDate);
  if (!parts) return { iso: firstDueDate, daysUntilDue: null };
  const d = new Date(parts.year, parts.month + Math.max(0, paidCount), parts.day);
  const pad = (n: number) => String(n).padStart(2, "0");
  const iso = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = getTodayMidnight().getTime();
  const daysUntilDue = Math.round((d.getTime() - today) / (1000 * 60 * 60 * 24));
  return { iso, daysUntilDue };
}

function formatTodayIso(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function roundMoney(v: unknown): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100) / 100;
}

export function buildCompactFinancialContext(input: CompactContextInput): CompactFinancialContext {
  const {
    debts = [],
    incomes = [],
    expenses = [],
    installmentDebts = [],
    stats,
    expenseCategories = [],
    contactTransactions = [],
    selectedMonth = null,
    selectedYear = null,
    rates = {},
    rateDetails = {},
    lastUpdated = null,
  } = input;

  const activeMonth = selectedMonth !== null && selectedMonth !== undefined ? selectedMonth : null;
  const activeYear = selectedYear !== null && selectedYear !== undefined ? selectedYear : null;
  const periodLabel =
    activeMonth !== null && activeYear !== null
      ? `${TURKISH_MONTHS[activeMonth] || ""} ${activeYear}`.trim()
      : "Tüm Dönemler";

  // Period-filtered expenses for category summary (falls back to all expenses if no month selected)
  const categoryNameById = new Map<number, string>();
  expenseCategories.forEach((c) => {
    categoryNameById.set(c.id, c.name);
  });

  const periodExpenses = expenses.filter((e) => {
    if (activeMonth === null || activeYear === null) return true;
    const parts = parseDateParts(e.date);
    if (!parts) return true;
    return parts.month === activeMonth && parts.year === activeYear;
  });

  const catTotals = new Map<string, { total: number; count: number }>();
  let periodExpenseSum = 0;
  periodExpenses.forEach((e) => {
    const amt = Number(e.amount) || 0;
    if (amt <= 0) return;
    periodExpenseSum += amt;
    const catName =
      e.category?.trim() ||
      categoryNameById.get(e.categoryId) ||
      "Diğer";
    const cur = catTotals.get(catName) || { total: 0, count: 0 };
    cur.total += amt;
    cur.count += 1;
    catTotals.set(catName, cur);
  });

  const totalExpenseForPct = (Number(stats?.totalExpense) || 0) > 0 ? Number(stats.totalExpense) : periodExpenseSum;
  const compactCategories = Array.from(catTotals.entries())
    .map(([name, info]) => ({
      name,
      total: Math.round(info.total),
      count: info.count,
      pct: totalExpenseForPct > 0 ? Number(((info.total / totalExpenseForPct) * 100).toFixed(1)) : 0,
    }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 12);

  const recentExpenses = [...periodExpenses]
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""))
    .slice(0, 10)
    .map((e) => ({
      description: (e.description || "Gider").slice(0, 50),
      category: e.category?.trim() || categoryNameById.get(e.categoryId) || "Diğer",
      amount: roundMoney(e.amount),
      date: e.date || "",
    }));

  // Compact incomes (up to 15)
  const compactIncomes = incomes
    .filter((i) => (Number(i.amount) || 0) > 0)
    .slice(0, 15)
    .map((i) => ({
      name: (i.name || "Gelir").slice(0, 45),
      amount: roundMoney(i.amount),
      isRecurring: i.isRecurring !== false,
    }));

  // Standard debts (deduplicated + due dates)
  const overdue: CompactFinancialContext["dueAlerts"]["overdue"] = [];
  const upcoming14Days: CompactFinancialContext["dueAlerts"]["upcoming14Days"] = [];
  const activeDebtsMap = new Map<
    string,
    {
      name: string;
      category: string;
      remaining: number;
      amount: number;
      paid: number;
      dueDate: string;
      daysUntilDue: number | null;
    }
  >();
  let closedDebtsCount = 0;
  let closedDebtsTotal = 0;

  debts.forEach((d) => {
    const amount = Number(d.amount) || 0;
    const paid = Number(d.paid) || 0;
    const rem = Math.max(0, amount - paid);
    if (rem <= 0) {
      closedDebtsCount++;
      closedDebtsTotal += paid || amount;
      return;
    }

    const dueDateStr = d.dueDate || d.date || "";
    const daysUntil = diffDaysFromToday(dueDateStr);
    const cleanName = (d.name || "Borç").trim().slice(0, 60);

    if (daysUntil !== null) {
      if (daysUntil < 0) {
        overdue.push({
          type: "borç",
          name: cleanName,
          amount: Math.round(rem),
          dueDate: dueDateStr,
          daysLate: Math.abs(daysUntil),
        });
      } else if (daysUntil <= 14) {
        upcoming14Days.push({
          type: "borç",
          name: cleanName,
          amount: Math.round(rem),
          dueDate: dueDateStr,
          daysLeft: daysUntil,
        });
      }
    }

    const key = cleanName.toLowerCase();
    const existing = activeDebtsMap.get(key);
    if (!existing) {
      activeDebtsMap.set(key, {
        name: cleanName,
        category: d.category || "Genel",
        remaining: Math.round(rem),
        amount: Math.round(amount),
        paid: Math.round(paid),
        dueDate: dueDateStr,
        daysUntilDue: daysUntil,
      });
    } else {
      existing.remaining += Math.round(rem);
      existing.amount += Math.round(amount);
      existing.paid += Math.round(paid);
      if (
        daysUntil !== null &&
        (existing.daysUntilDue === null || daysUntil < existing.daysUntilDue)
      ) {
        existing.daysUntilDue = daysUntil;
        existing.dueDate = dueDateStr;
      }
    }
  });

  const activeDebts = Array.from(activeDebtsMap.values())
    .sort((a, b) => b.remaining - a.remaining)
    .slice(0, 20);

  // Installment debts (deduplicated + next due date)
  const activeInstMap = new Map<
    string,
    {
      name: string;
      monthlyInstallment: number;
      remainingMonths: number;
      totalMonths: number;
      remainingAmount: number;
      nextDueDate: string;
      daysUntilDue: number | null;
    }
  >();
  let closedInstallmentsCount = 0;

  installmentDebts.forEach((inst) => {
    const total = Number(inst.totalAmount) || 0;
    const count = Math.max(1, Number(inst.installmentCount) || 1);
    const paidCount = Math.max(0, Number(inst.paidInstallmentCount) || 0);
    const perInst = total / count;
    const remCount = Math.max(0, count - paidCount);
    const remAmount = Math.max(0, total - paidCount * perInst);

    if (remCount <= 0 || remAmount <= 0) {
      closedInstallmentsCount++;
      return;
    }

    const cleanName = (inst.name || "Taksitli Borç").trim().slice(0, 60);
    const nextDue = computeNextInstallmentDueDate(inst.firstDueDate || "", paidCount);

    if (nextDue.daysUntilDue !== null) {
      if (nextDue.daysUntilDue < 0) {
        overdue.push({
          type: "taksit",
          name: cleanName,
          amount: Math.round(perInst),
          dueDate: nextDue.iso,
          daysLate: Math.abs(nextDue.daysUntilDue),
        });
      } else if (nextDue.daysUntilDue <= 14) {
        upcoming14Days.push({
          type: "taksit",
          name: cleanName,
          amount: Math.round(perInst),
          dueDate: nextDue.iso,
          daysLeft: nextDue.daysUntilDue,
        });
      }
    }

    const key = cleanName.toLowerCase();
    const existing = activeInstMap.get(key);
    if (!existing) {
      activeInstMap.set(key, {
        name: cleanName,
        monthlyInstallment: Math.round(perInst),
        remainingMonths: remCount,
        totalMonths: count,
        remainingAmount: Math.round(remAmount),
        nextDueDate: nextDue.iso,
        daysUntilDue: nextDue.daysUntilDue,
      });
    } else {
      existing.monthlyInstallment += Math.round(perInst);
      existing.remainingAmount += Math.round(remAmount);
      existing.remainingMonths = Math.max(existing.remainingMonths, remCount);
      existing.totalMonths = Math.max(existing.totalMonths, count);
      if (
        nextDue.daysUntilDue !== null &&
        (existing.daysUntilDue === null || nextDue.daysUntilDue < existing.daysUntilDue)
      ) {
        existing.daysUntilDue = nextDue.daysUntilDue;
        existing.nextDueDate = nextDue.iso;
      }
    }
  });

  const activeInstallments = Array.from(activeInstMap.values())
    .sort((a, b) => b.remainingAmount - a.remainingAmount)
    .slice(0, 20);

  overdue.sort((a, b) => b.daysLate - a.daysLate);
  upcoming14Days.sort((a, b) => a.daysLeft - b.daysLeft);

  // Contacts summary (unpaid)
  const unpaidContactItems: CompactFinancialContext["contacts"]["items"] = [];
  let contactPayablesRemaining = Number(stats?.contactPayablesRemaining) || 0;
  let contactReceivablesRemaining = Number(stats?.contactReceivablesRemaining) || 0;
  let computedPayables = 0;
  let computedReceivables = 0;

  contactTransactions.forEach((tx) => {
    if (!tx || tx.isPaid) return;
    const amt = Number(tx.amount) || 0;
    if (amt <= 0) return;
    const isPayable = tx.type === "payable";
    if (isPayable) computedPayables += amt;
    else computedReceivables += amt;
    unpaidContactItems.push({
      person: String(tx.personName || "Kişi").slice(0, 40),
      type: isPayable ? "borç" : "alacak",
      amount: Math.round(amt),
      dueDate: tx.dueDate || tx.date || "",
    });
  });

  if (contactPayablesRemaining <= 0 && computedPayables > 0) {
    contactPayablesRemaining = computedPayables;
  }
  if (contactReceivablesRemaining <= 0 && computedReceivables > 0) {
    contactReceivablesRemaining = computedReceivables;
  }

  // Positive rates only
  const cleanRates: Record<string, number> = {};
  const cleanRateDetails: Record<string, { buying: number; selling: number; change: number }> = {};
  Object.entries(rates || {}).forEach(([k, v]) => {
    const num = Number(v);
    if (Number.isFinite(num) && num > 0) {
      cleanRates[k] = Number(num.toFixed(4));
    }
  });
  Object.entries(rateDetails || {}).forEach(([k, d]) => {
    if (d && Number(d.selling) > 0) {
      cleanRateDetails[k] = {
        buying: Number((Number(d.buying) || Number(d.selling)).toFixed(4)),
        selling: Number(Number(d.selling).toFixed(4)),
        change: Number.isFinite(Number(d.change)) ? Number(Number(d.change).toFixed(2)) : 0,
      };
    }
  });

  // Build Investment Portfolio Summary from stored transactions + cached live prices
  const portfolioState = loadLocalPortfolioState();
  const bistQuotes = getCachedBistQuotes();
  const cryptoQuotes = getCachedCryptoQuotes();
  const assetNameMap = new Map<string, { symbol: string; name: string; market: string }>();

  [
    ...DEFAULT_FOREX_ASSETS,
    ...DEFAULT_GOLD_ASSETS,
    ...DEFAULT_BIST_ASSETS,
    ...DEFAULT_CRYPTO_ASSETS,
  ].forEach((a) => {
    assetNameMap.set(a.id, { symbol: a.symbol, name: a.name, market: a.market });
  });
  portfolioState.customWatchlist.forEach((a) => {
    assetNameMap.set(a.id, { symbol: a.symbol, name: a.name, market: a.market });
  });

  const uniqueAssetIds = Array.from(new Set(portfolioState.transactions.map((t) => t.assetId)));
  const holdings: CompactFinancialContext["portfolio"]["holdings"] = [];
  let totalInvestedTry = 0;
  let totalCurrentValueTry = 0;
  let totalPricedInvestedTry = 0;
  let totalNetPnlTry = 0;
  let pricedPositionsCount = 0;

  uniqueAssetIds.forEach((assetId) => {
    const sampleTx = portfolioState.transactions.find((t) => t.assetId === assetId);
    const meta = assetNameMap.get(assetId) || {
      symbol: sampleTx?.symbol || assetId,
      name: sampleTx?.name || assetId,
      market: sampleTx?.market || "other",
    };

    let currentPriceTry = 0;
    let stale = false;
    if (assetId.startsWith("BIST:")) {
      const sym = assetId.replace(/^BIST:/, "").toUpperCase();
      const q = bistQuotes[sym];
      if (q && q.priceTry > 0) {
        currentPriceTry = q.priceTry;
        stale = Boolean(q.stale);
      }
    } else if (assetId.startsWith("CRYPTO:")) {
      const sym = assetId.replace(/^CRYPTO:/, "").toUpperCase();
      const q = cryptoQuotes[sym];
      if (q && q.priceTry > 0) {
        currentPriceTry = q.priceTry;
        stale = Boolean(q.stale);
      } else if (q && q.priceUsd && cleanRates.USD > 0) {
        currentPriceTry = q.priceUsd * cleanRates.USD;
        stale = Boolean(q.stale);
      }
    } else if (cleanRates[assetId] > 0) {
      currentPriceTry = cleanRates[assetId];
    }

    const pos = calculateAssetPosition(assetId, portfolioState.transactions, currentPriceTry);
    if (pos.quantityHeld <= 0 && Math.abs(pos.realizedPnl) < 0.01) return;

    if (pos.quantityHeld > 0) {
      totalInvestedTry += pos.totalInvested;
      if (pos.hasLivePrice) {
        totalCurrentValueTry += pos.currentValue;
        totalPricedInvestedTry += pos.totalInvested;
        pricedPositionsCount++;
      }
    }
    totalNetPnlTry += pos.netPnl;

    holdings.push({
      symbol: meta.symbol,
      name: meta.name,
      market: meta.market,
      quantity: Number(pos.quantityHeld.toFixed(pos.quantityHeld < 1 ? 6 : 2)),
      avgCostTry: roundMoney(pos.averageCost),
      investedTry: Math.round(pos.totalInvested),
      currentPriceTry: pos.hasLivePrice ? roundMoney(currentPriceTry) : null,
      currentValueTry: pos.hasLivePrice ? Math.round(pos.currentValue) : null,
      netPnlTry: pos.hasLivePrice || Math.abs(pos.realizedPnl) > 0 ? Math.round(pos.netPnl) : null,
      marginPct: pos.hasLivePrice ? Number(pos.marginPct.toFixed(2)) : null,
      ...(stale ? { stale: true } : {}),
    });
  });

  holdings.sort((a, b) => (b.currentValueTry ?? b.investedTry) - (a.currentValueTry ?? a.investedTry));

  const portfolioMarginPct =
    totalPricedInvestedTry > 0
      ? Number((((totalCurrentValueTry - totalPricedInvestedTry) / totalPricedInvestedTry) * 100).toFixed(2))
      : null;

  const totalIncome = Math.round(Number(stats?.totalIncome) || 0);
  const totalExpense = Math.round(Number(stats?.totalExpense) || 0);
  const netIncome = Math.round(Number(stats?.netIncome) || 0);
  const monthlyNetSavingBudget = Math.max(0, totalIncome - totalExpense);
  const totalDebtRemaining = Math.round(Number(stats?.remaining) || 0);
  const totalDebtPaid = Math.round(Number(stats?.totalPaid) || 0);
  const estimatedPayoffMonths =
    totalDebtRemaining > 0 && monthlyNetSavingBudget > 0
      ? Math.ceil(totalDebtRemaining / monthlyNetSavingBudget)
      : null;

  return {
    period: {
      month: activeMonth,
      year: activeYear,
      label: periodLabel,
      today: formatTodayIso(),
    },
    summary: {
      totalIncome,
      totalExpense,
      netIncome,
      monthlyNetSavingBudget,
      thisMonthTotalBorc: Math.round(Number(stats?.thisMonthTotalBorc) || 0),
      thisMonthKalanBorc: Math.round(Number(stats?.thisMonthKalanBorc) || 0),
      thisMonthPaidBorc: Math.round(Number(stats?.thisMonthPaidBorc) || 0),
      totalDebtRemaining,
      totalDebtPaid,
      estimatedPayoffMonths,
      kumbaraTotal: Math.round(Number(stats?.kumbaraTotal) || 0),
      contactPayablesRemaining: Math.round(contactPayablesRemaining),
      contactReceivablesRemaining: Math.round(contactReceivablesRemaining),
    },
    incomes: compactIncomes,
    expenseCategories: compactCategories,
    recentExpenses,
    activeDebts,
    closedDebtsCount,
    closedDebtsTotal: Math.round(closedDebtsTotal),
    activeInstallments,
    closedInstallmentsCount,
    dueAlerts: {
      overdue: overdue.slice(0, 12),
      upcoming14Days: upcoming14Days.slice(0, 12),
    },
    contacts: {
      unpaidCount: unpaidContactItems.length,
      items: unpaidContactItems.slice(0, 12),
    },
    portfolio: {
      hasData: portfolioState.transactions.length > 0 || portfolioState.customWatchlist.length > 0,
      totalOpenPositions: holdings.filter((h) => h.quantity > 0).length,
      totalInvestedTry: Math.round(totalInvestedTry),
      totalCurrentValueTry: Math.round(totalCurrentValueTry),
      netPnlTry: Math.round(totalNetPnlTry),
      marginPct: portfolioMarginPct,
      pricedPositionsCount,
      customWatchlistCount: portfolioState.customWatchlist.length,
      holdings: holdings.slice(0, 15),
    },
    rates: cleanRates,
    rateDetails: cleanRateDetails,
    lastUpdated,
  };
}

export function formatCompactFinancialContextSummary(
  c: CompactFinancialContext,
  lang: "tr" | "en" | string = "tr"
): string {
  const isEn = String(lang || "tr").toLowerCase().startsWith("en");
  const numLocale = isEn ? "en-US" : "tr-TR";
  const fmtTl = (v: unknown) => {
    const n = Number(v);
    if (!Number.isFinite(n)) return "0 TL";
    return `${Math.round(n).toLocaleString(numLocale)} TL`;
  };
  const fmtRate = (v: unknown, dec = 2) => {
    const n = Number(v);
    if (!Number.isFinite(n) || n <= 0) return null;
    return n.toLocaleString(numLocale, { minimumFractionDigits: dec, maximumFractionDigits: dec });
  };

  const lines: string[] = [];
  const periodLabel = c.period?.label || (isEn ? "Current Period" : "Mevcut Dönem");
  const today = c.period?.today || new Date().toISOString().slice(0, 10);
  const s = c.summary;

  if (isEn) {
    lines.push(`Period: ${periodLabel} (Today: ${today})`);
    lines.push(
      `Summary: Monthly Income ${fmtTl(s.totalIncome)} | Monthly Expense ${fmtTl(s.totalExpense)} | ` +
      `Net Balance ${fmtTl(s.netIncome)} | Saving/Payoff Power (Income-Expense) ${fmtTl(s.monthlyNetSavingBudget)}`
    );
    lines.push(
      `This Month Debt/Installments: Total ${fmtTl(s.thisMonthTotalBorc)} | Remaining ${fmtTl(s.thisMonthKalanBorc)} | Paid ${fmtTl(s.thisMonthPaidBorc)}`
    );
  } else {
    lines.push(`Dönem: ${periodLabel} (Bugün: ${today})`);
    lines.push(
      `Özet: Aylık Gelir ${fmtTl(s.totalIncome)} | Aylık Gider ${fmtTl(s.totalExpense)} | ` +
      `Net Bakiye ${fmtTl(s.netIncome)} | Tasarruf/Borç Ödeme Gücü (Gelir-Gider) ${fmtTl(s.monthlyNetSavingBudget)}`
    );
    lines.push(
      `Bu Ayki Borç/Taksit: Toplam ${fmtTl(s.thisMonthTotalBorc)} | Kalan ${fmtTl(s.thisMonthKalanBorc)} | Ödenen ${fmtTl(s.thisMonthPaidBorc)}`
    );
  }
  lines.push(
    isEn
      ? `Total Remaining Debt (All Due Dates): ${fmtTl(s.totalDebtRemaining)} | Total Paid: ${fmtTl(s.totalDebtPaid)}` +
        (s.estimatedPayoffMonths ? ` | Est. Payoff (current saving power): ~${s.estimatedPayoffMonths} mo` : "")
      : `Tüm Vadeler Toplam Kalan Borç: ${fmtTl(s.totalDebtRemaining)} | Toplam Ödenen: ${fmtTl(s.totalDebtPaid)}` +
        (s.estimatedPayoffMonths ? ` | Tahmini Bitiş (mevcut tasarruf gücüyle): ~${s.estimatedPayoffMonths} ay` : "")
  );
  if (Number(s.kumbaraTotal) > 0) {
    lines.push(
      isEn ? `Piggy Bank / Savings Total: ${fmtTl(s.kumbaraTotal)}` : `Kumbara / Birikim Toplamı: ${fmtTl(s.kumbaraTotal)}`
    );
  }
  if (Number(s.contactPayablesRemaining) > 0 || Number(s.contactReceivablesRemaining) > 0) {
    lines.push(
      isEn
        ? `Contact Balances: Payable ${fmtTl(s.contactPayablesRemaining)} | Receivable ${fmtTl(s.contactReceivablesRemaining)}`
        : `Kişi Borç/Alacak Özeti: Ödenecek ${fmtTl(s.contactPayablesRemaining)} | Alacak ${fmtTl(s.contactReceivablesRemaining)}`
    );
  }

  if (c.incomes.length > 0) {
    const incText = c.incomes
      .slice(0, 10)
      .map((i) =>
        `${i.name}: ${fmtTl(i.amount)}${
          i.isRecurring ? (isEn ? " (recurring)" : " (düzenli)") : (isEn ? " (one-time)" : " (tek seferlik)")
        }`
      )
      .join("; ");
    lines.push(isEn ? `Income Items: ${incText}` : `Gelir Kalemleri: ${incText}`);
  }

  if (c.expenseCategories.length > 0) {
    const catText = c.expenseCategories
      .slice(0, 10)
      .map((cat) =>
        isEn
          ? `${cat.name}: ${fmtTl(cat.total)} (${cat.pct}%, ${cat.count} tx)`
          : `${cat.name}: ${fmtTl(cat.total)} (%${cat.pct}, ${cat.count} işlem)`
      )
      .join("; ");
    lines.push(isEn ? `Expense Categories: ${catText}` : `Gider Kategorileri: ${catText}`);
  } else {
    lines.push(
      isEn
        ? "Expense Categories: No recorded expenses for this period."
        : "Gider Kategorileri: Bu dönem için kayıtlı harcama bulunmuyor."
    );
  }

  if (c.recentExpenses.length > 0) {
    const expText = c.recentExpenses
      .slice(0, 8)
      .map((e) => `${e.description} (${e.category}, ${fmtTl(e.amount)}${e.date ? `, ${e.date}` : ""})`)
      .join("; ");
    lines.push(isEn ? `Recent Expenses: ${expText}` : `Son Harcamalar: ${expText}`);
  }

  if (c.dueAlerts.overdue.length > 0) {
    const oText = c.dueAlerts.overdue
      .map((x) =>
        isEn
          ? `[${x.type}] ${x.name}: ${fmtTl(x.amount)} (${x.daysLate} days overdue, due: ${x.dueDate})`
          : `[${x.type}] ${x.name}: ${fmtTl(x.amount)} (${x.daysLate} gün gecikmiş, vade: ${x.dueDate})`
      )
      .join("; ");
    lines.push(isEn ? `Overdue Payments: ${oText}` : `Vadesi Geçmiş Ödemeler: ${oText}`);
  } else {
    lines.push(isEn ? "Overdue Payments: None." : "Vadesi Geçmiş Ödemeler: Yok.");
  }

  if (c.dueAlerts.upcoming14Days.length > 0) {
    const uText = c.dueAlerts.upcoming14Days
      .map((x) =>
        isEn
          ? `[${x.type}] ${x.name}: ${fmtTl(x.amount)} (${x.daysLeft === 0 ? "today" : `in ${x.daysLeft} days`}, due: ${x.dueDate})`
          : `[${x.type}] ${x.name}: ${fmtTl(x.amount)} (${x.daysLeft === 0 ? "bugün" : `${x.daysLeft} gün sonra`}, vade: ${x.dueDate})`
      )
      .join("; ");
    lines.push(isEn ? `Upcoming Due Dates (Next 14 Days): ${uText}` : `Yaklaşan Vadeler (14 Gün İçinde): ${uText}`);
  }

  if (c.activeDebts.length > 0) {
    const dText = c.activeDebts
      .slice(0, 15)
      .map((d) =>
        isEn
          ? `${d.name} (${d.category}): remaining ${fmtTl(d.remaining)}${d.dueDate ? `, due ${d.dueDate}` : ""}`
          : `${d.name} (${d.category}): kalan ${fmtTl(d.remaining)}${d.dueDate ? `, vade ${d.dueDate}` : ""}`
      )
      .join("; ");
    lines.push(
      isEn ? `Active Standard Debts (${c.activeDebts.length}): ${dText}` : `Aktif Standart Borçlar (${c.activeDebts.length}): ${dText}`
    );
  } else {
    lines.push(isEn ? "Active Standard Debts: None." : "Aktif Standart Borçlar: Yok.");
  }

  if (c.closedDebtsCount > 0) {
    lines.push(
      isEn
        ? `Closed Debts: ${c.closedDebtsCount} (${fmtTl(c.closedDebtsTotal)})`
        : `Kapatılmış Borçlar: ${c.closedDebtsCount} adet (${fmtTl(c.closedDebtsTotal)})`
    );
  }

  if (c.activeInstallments.length > 0) {
    const iText = c.activeInstallments
      .slice(0, 15)
      .map((inst) =>
        isEn
          ? `${inst.name}: monthly ${fmtTl(inst.monthlyInstallment)}, remaining ${inst.remainingMonths}/${inst.totalMonths}, total remaining ${fmtTl(inst.remainingAmount)}${inst.nextDueDate ? `, next due ${inst.nextDueDate}` : ""}`
          : `${inst.name}: aylık ${fmtTl(inst.monthlyInstallment)}, kalan ${inst.remainingMonths}/${inst.totalMonths} taksit, toplam kalan ${fmtTl(inst.remainingAmount)}${inst.nextDueDate ? `, sonraki vade ${inst.nextDueDate}` : ""}`
      )
      .join("; ");
    lines.push(
      isEn
        ? `Active Installment Debts (${c.activeInstallments.length}): ${iText}`
        : `Aktif Taksitli Borçlar (${c.activeInstallments.length}): ${iText}`
    );
  } else {
    lines.push(isEn ? "Active Installment Debts: None." : "Aktif Taksitli Borçlar: Yok.");
  }

  if (c.contacts.unpaidCount > 0 && c.contacts.items.length > 0) {
    const ctText = c.contacts.items
      .slice(0, 10)
      .map((tx) =>
        isEn
          ? `${tx.person} (${tx.type}): ${fmtTl(tx.amount)}${tx.dueDate ? `, due ${tx.dueDate}` : ""}`
          : `${tx.person} (${tx.type}): ${fmtTl(tx.amount)}${tx.dueDate ? `, vade ${tx.dueDate}` : ""}`
      )
      .join("; ");
    lines.push(isEn ? `Open Contact Transactions: ${ctText}` : `Açık Rehber/Kişi İşlemleri: ${ctText}`);
  }

  const p = c.portfolio;
  if (p.hasData && p.holdings.length > 0) {
    const marginPart =
      p.marginPct !== null && p.marginPct !== undefined
        ? isEn ? ` (${p.marginPct}%)` : ` (%${p.marginPct})`
        : "";
    lines.push(
      isEn
        ? `Investment Portfolio: ${p.totalOpenPositions} open positions | Invested ${fmtTl(p.totalInvestedTry)} | Current Value ${fmtTl(p.totalCurrentValueTry)} | Net P/L ${fmtTl(p.netPnlTry)}${marginPart}`
        : `Yatırım Portföyü: ${p.totalOpenPositions} açık pozisyon | Yatırılan ${fmtTl(p.totalInvestedTry)} | Güncel Değer ${fmtTl(p.totalCurrentValueTry)} | Net Kâr/Zarar ${fmtTl(p.netPnlTry)}${marginPart}`
    );
    const hText = p.holdings
      .slice(0, 12)
      .map((h) => {
        if (isEn) {
          const valPart = h.currentValueTry !== null ? `, current ${fmtTl(h.currentValueTry)}` : ", no current price";
          const pnlPart = h.netPnlTry !== null ? `, P/L ${fmtTl(h.netPnlTry)}${h.marginPct !== null ? ` (${h.marginPct}%)` : ""}` : "";
          return `${h.symbol} (${h.market}): ${h.quantity} units, avg cost ${fmtTl(h.avgCostTry)}${valPart}${pnlPart}`;
        }
        const valPart = h.currentValueTry !== null ? `, güncel ${fmtTl(h.currentValueTry)}` : ", güncel fiyat yok";
        const pnlPart = h.netPnlTry !== null ? `, K/Z ${fmtTl(h.netPnlTry)}${h.marginPct !== null ? ` (%${h.marginPct})` : ""}` : "";
        return `${h.symbol} (${h.market}): ${h.quantity} adet, ort. maliyet ${fmtTl(h.avgCostTry)}${valPart}${pnlPart}`;
      })
      .join("; ");
    lines.push(isEn ? `Portfolio Assets: ${hText}` : `Portföy Varlıkları: ${hText}`);
  } else {
    lines.push(
      isEn
        ? "Investment Portfolio: No recorded investment transactions yet."
        : "Yatırım Portföyü: Henüz kayıtlı yatırım işlemi yok."
    );
  }

  const ratePairs: string[] = [];
  const pushRate = (label: string, key: string, unit: string, dec = 2) => {
    const sell = fmtRate(c.rates[key], dec);
    if (!sell) return;
    const buy = fmtRate(c.rateDetails[key]?.buying, dec);
    ratePairs.push(`${label}: ${sell} ${unit}${buy ? ` (${isEn ? "buy" : "alış"} ${buy})` : ""}`);
  };
  pushRate("USD", "USD", "TL");
  pushRate("EUR", "EUR", "TL");
  pushRate("GBP", "GBP", "TL");
  pushRate("Gram Altın (24K)", "GOLD_GRAM", "TL");
  pushRate("Çeyrek Altın", "GOLD_CEYREK", "TL", 0);
  pushRate("Ons Altın", "GOLD_ONS", "USD", 0);
  pushRate("Bitcoin", "BTC_USD", "USD", 0);

  if (ratePairs.length > 0) {
    lines.push(`Güncel Kurlar${c.lastUpdated ? ` (${c.lastUpdated})` : ""}: ${ratePairs.join(" | ")}`);
  } else {
    lines.push("Güncel Kurlar: Şu an canlı kur verisi mevcut değil.");
  }

  return lines.join("\n");
}

