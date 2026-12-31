/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from "react";
import {
  ArrowRight,
  Calendar,
  Edit,
  Plus,
  PlusCircle,
  ShieldCheck,
  Target,
  Trash2,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import { Expense, ExpenseCategory, KumbaraEntry, KumbaraType } from "../types";
import { useCurrency } from "../utils/CurrencyContext";
import { normalizeToYMD, parseDateParts } from "../utils/dateUtils";
import { reconcileKumbaraEntriesWithExpenses } from "../utils/kumbaraUtils";
import { PeriodFilter } from "./PeriodFilter";
import { KumbaraLogo } from "./KumbaraLogo";
import { useLanguage } from "../context/LanguageContext";

interface KumbaraViewProps {
  kumbaraEntries: KumbaraEntry[];
  expenses: Expense[];
  expenseCategories?: ExpenseCategory[];
  netBalance: number;
  totalIncome: number;
  kumbaraTotal: number;
  onSaveKumbara: (entry: Partial<KumbaraEntry>) => void;
  onDeleteKumbara: (id: number, linkedExpenseId?: number) => void;
  onNavigate: (tab: string) => void;
  selectedMonth: number | null;
  selectedYear: number | null;
  setSelectedMonth: (month: number | null) => void;
  setSelectedYear: (year: number | null) => void;
  language?: "tr" | "en";
}

const KUMBARA_TYPE_META: Record<
  KumbaraType,
  { label: string; labelEn: string; badgeClass: string; barClass: string }
> = {
  birikim: {
    label: "Birikim",
    labelEn: "Savings",
    badgeClass:
      "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-300/60 dark:border-emerald-700/50",
    barClass: "from-emerald-500 to-teal-500",
  },
  yatirim: {
    label: "Yatırım",
    labelEn: "Investment",
    badgeClass:
      "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border-amber-300/60 dark:border-amber-700/50",
    barClass: "from-amber-500 to-orange-500",
  },
  acil_durum: {
    label: "Acil Durum",
    labelEn: "Emergency",
    badgeClass:
      "bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300 border-sky-300/60 dark:border-sky-700/50",
    barClass: "from-sky-500 to-indigo-500",
  },
  hedef: {
    label: "Hedef",
    labelEn: "Goal",
    badgeClass:
      "bg-violet-100 text-violet-800 dark:bg-violet-950/60 dark:text-violet-300 border-violet-300/60 dark:border-violet-700/50",
    barClass: "from-violet-500 to-purple-500",
  },
};

const QUICK_KUMBARA_PRESETS: Array<{ name: string; labelEn: string; type: KumbaraType }> = [
  { name: "Altın Kumbaram", labelEn: "Gold Savings", type: "yatirim" },
  { name: "Yatırım Fonu", labelEn: "Investment Fund", type: "yatirim" },
  { name: "Acil Durum", labelEn: "Emergency Fund", type: "acil_durum" },
  { name: "Döviz / Nakit", labelEn: "FX / Cash", type: "birikim" },
  { name: "Tatil Kumbarası", labelEn: "Vacation Fund", type: "hedef" },
];

export const KumbaraView: React.FC<KumbaraViewProps> = ({
  kumbaraEntries,
  expenses,
  expenseCategories,
  netBalance,
  totalIncome,
  kumbaraTotal,
  onSaveKumbara,
  onDeleteKumbara,
  onNavigate,
  selectedMonth,
  selectedYear,
  setSelectedMonth,
  setSelectedYear,
  language = "tr",
}) => {
  const { language: ctxLanguage, locale } = useLanguage();
  const activeLang = ctxLanguage || language;
  const { format } = useCurrency();
  const isTr = activeLang !== "en";

  const [editingId, setEditingId] = useState<number | undefined>(undefined);
  const [editingLinkedExpenseId, setEditingLinkedExpenseId] = useState<number | undefined>(undefined);
  const [name, setName] = useState("");
  const [type, setType] = useState<KumbaraType>("birikim");
  const [amount, setAmount] = useState("");
  const [targetAmount, setTargetAmount] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [note, setNote] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [showAllHistory, setShowAllHistory] = useState(false);

  const resetForm = () => {
    setEditingId(undefined);
    setEditingLinkedExpenseId(undefined);
    setName("");
    setType("birikim");
    setAmount("");
    setTargetAmount("");
    setDate(new Date().toISOString().slice(0, 10));
    setNote("");
    setFormError(null);
  };

  const handleEdit = (entry: KumbaraEntry) => {
    setEditingId(entry.id);
    setEditingLinkedExpenseId(entry.linkedExpenseId);
    setName(entry.name);
    setType(entry.type || "birikim");
    setAmount(String(entry.amount || ""));
    setTargetAmount(entry.targetAmount ? String(entry.targetAmount) : "");
    setDate(normalizeToYMD(entry.date) || (entry.date ? entry.date.slice(0, 10) : new Date().toISOString().slice(0, 10)));
    setNote(entry.note || "");
    setFormError(null);
    if (typeof window !== "undefined") {
      document.getElementById("kumbara-entry-form")?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  };

  const handleQuickDepositToJar = (jarName: string, jarType: KumbaraType, jarTarget?: number) => {
    setEditingId(undefined);
    setName(jarName);
    setType(jarType);
    setAmount("");
    setTargetAmount(jarTarget ? String(jarTarget) : "");
    setDate(new Date().toISOString().slice(0, 10));
    setNote("");
    setFormError(null);
    if (typeof window !== "undefined") {
      document.getElementById("kumbara-amount-input")?.focus();
      document.getElementById("kumbara-entry-form")?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedName = name.trim();
    const parsedAmount = parseFloat(amount.replace(",", "."));
    const parsedTarget = targetAmount.trim() ? parseFloat(targetAmount.replace(",", ".")) : undefined;

    if (!trimmedName) {
      setFormError(isTr ? "Lütfen bir kumbara ismi giriniz (ör: Altın Kumbaram)." : "Please enter a piggy bank name.");
      return;
    }
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      setFormError(isTr ? "Lütfen sıfırdan büyük geçerli bir tutar giriniz." : "Please enter a valid positive amount.");
      return;
    }
    if (parsedTarget !== undefined && (isNaN(parsedTarget) || parsedTarget <= 0)) {
      setFormError(isTr ? "Hedef tutar geçerli bir pozitif sayı olmalıdır." : "Target amount must be a valid positive number.");
      return;
    }

    onSaveKumbara({
      id: editingId,
      linkedExpenseId: editingLinkedExpenseId,
      name: trimmedName,
      type,
      amount: parsedAmount,
      targetAmount: parsedTarget,
      date: date || new Date().toISOString().slice(0, 10),
      note: note.trim() || undefined,
    });

    resetForm();
  };

  // Reconcile stored entries with any Kumbara-tagged expenses (recovers past/orphaned savings)
  const effectiveEntries = useMemo(() => {
    return reconcileKumbaraEntriesWithExpenses(kumbaraEntries, expenses, expenseCategories).merged;
  }, [kumbaraEntries, expenses, expenseCategories]);

  const sortByDateDesc = (a: KumbaraEntry, b: KumbaraEntry) => {
    const ka = normalizeToYMD(a.date) || a.date || "";
    const kb = normalizeToYMD(b.date) || b.date || "";
    if (kb !== ka) return kb.localeCompare(ka);
    return (Number(b.id) || 0) - (Number(a.id) || 0);
  };

  // All-time total saved in Kumbara
  const overallKumbaraSaved = useMemo(() => {
    return effectiveEntries.reduce((sum, entry) => sum + (Number(entry.amount) || 0), 0);
  }, [effectiveEntries]);

  // Period-filtered entries
  const periodEntries = useMemo(() => {
    return effectiveEntries
      .filter((entry) => {
        if (selectedMonth === null || selectedYear === null) return true;
        const parts = parseDateParts(entry.date);
        if (!parts) return true;
        return parts.month === selectedMonth && parts.year === selectedYear;
      })
      .sort(sortByDateDesc);
  }, [effectiveEntries, selectedMonth, selectedYear]);

  const displayedHistory = useMemo(() => {
    if (showAllHistory) {
      return [...effectiveEntries].sort(sortByDateDesc);
    }
    return periodEntries;
  }, [effectiveEntries, periodEntries, showAllHistory]);

  // Grouped jars by normalized Kumbara name (all-time)
  const groupedJars = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        displayName: string;
        type: KumbaraType;
        total: number;
        count: number;
        targetAmount?: number;
        lastDate: string;
      }
    >();

    effectiveEntries.forEach((entry) => {
      const displayName = (entry.name || "Kumbara").trim();
      const key = displayName.toLocaleLowerCase("tr-TR");
      const existing = map.get(key);
      const amt = Number(entry.amount) || 0;
      const entryYmd = normalizeToYMD(entry.date) || entry.date || "";
      if (existing) {
        existing.total += amt;
        existing.count += 1;
        if (entry.targetAmount && entry.targetAmount > (existing.targetAmount || 0)) {
          existing.targetAmount = entry.targetAmount;
        }
        if (entryYmd && entryYmd > existing.lastDate) {
          existing.lastDate = entryYmd;
        }
      } else {
        map.set(key, {
          key,
          displayName,
          type: entry.type || "birikim",
          total: amt,
          count: 1,
          targetAmount: entry.targetAmount,
          lastDate: entryYmd,
        });
      }
    });

    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [effectiveEntries]);

  const periodKumbaraTotal = useMemo(() => {
    const fromPeriodEntries = periodEntries.reduce((sum, entry) => sum + (Number(entry.amount) || 0), 0);
    return Math.max(Number(kumbaraTotal) || 0, fromPeriodEntries);
  }, [kumbaraTotal, periodEntries]);

  const incomeAfterKumbara = Math.max(0, totalIncome - periodKumbaraTotal);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col items-center justify-center text-center py-3 select-none">
        <div className="flex items-center justify-center gap-3">
          <div className="p-2 rounded-2xl bg-gradient-to-br from-emerald-500/15 via-teal-500/15 to-amber-500/15 border border-emerald-500/25 shadow-sm">
            <KumbaraLogo className="w-11 h-11" />
          </div>
          <div className="text-left">
            <h2 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white">
              {isTr ? "KUMBARA & BİRİKİM" : "PIGGY BANK & SAVINGS"}
            </h2>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {isTr
                ? "Yatırım ve birikimleriniz giderlere eklenir, toplam ana paranızdan otomatik düşülür."
                : "Deposits are logged under Expenses and automatically deducted from your main balance."}
            </p>
          </div>
        </div>
        <div className="w-16 h-1 bg-gradient-to-r from-emerald-500 to-amber-500 rounded-full mt-2.5 opacity-90" />
      </div>

      {/* Period Selector */}
      <PeriodFilter
        selectedMonth={selectedMonth}
        selectedYear={selectedYear}
        setSelectedMonth={setSelectedMonth}
        setSelectedYear={setSelectedYear}
        themeColor="green"
      />

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-600 via-teal-700 to-emerald-900 border border-emerald-400/40 text-white shadow-lg shadow-emerald-600/20 flex flex-col justify-between min-h-[104px]">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-emerald-100">
              {isTr ? "TOPLAM KUMBARA BİRİKİMİ" : "TOTAL PIGGY BANK"}
            </span>
            <KumbaraLogo className="w-6 h-6 shrink-0" />
          </div>
          <p className="text-xl sm:text-2xl font-black font-mono tabular-nums tracking-tight mt-1">
            {format(overallKumbaraSaved)}
          </p>
          <span className="text-[11px] font-medium text-emerald-100/90">
            {groupedJars.length} {isTr ? "farklı kumbara" : "jars"} · {effectiveEntries.length}{" "}
            {isTr ? "işlem (tüm zamanlar)" : "deposits (all-time)"}
          </span>
        </div>

        <div className="p-4 rounded-2xl bg-gradient-to-br from-amber-500 via-amber-600 to-orange-700 border border-amber-300/40 text-white shadow-lg shadow-amber-500/20 flex flex-col justify-between min-h-[104px]">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-amber-100">
              {selectedMonth === null || selectedYear === null
                ? (isTr ? "TÜM DÖNEMLER AKTARILAN" : "ALL-TIME TRANSFERRED")
                : (isTr ? "SEÇİLİ DÖNEM AKTARILAN" : "PERIOD TRANSFERRED")}
            </span>
            <TrendingUp className="w-4 h-4 text-amber-100" />
          </div>
          <p className="text-xl sm:text-2xl font-black font-mono tabular-nums tracking-tight mt-1">
            {periodKumbaraTotal > 0 ? `-${format(periodKumbaraTotal)}` : format(0)}
          </p>
          <span className="text-[11px] font-medium text-amber-100/90">
            {periodKumbaraTotal === 0 && overallKumbaraSaved > 0
              ? (isTr
                  ? `Önceki aylarda toplam ${format(overallKumbaraSaved)} birikim var`
                  : `${format(overallKumbaraSaved)} saved in other periods`)
              : (isTr ? "Giderler → Kumbara Birikimi olarak düşüldü" : "Deducted as Kumbara Expense")}
          </span>
        </div>

        <div className="p-4 rounded-2xl bg-gradient-to-br from-slate-800 via-slate-900 to-indigo-950 border border-slate-700 text-white shadow-lg flex flex-col justify-between min-h-[104px]">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-300">
              {isTr ? "KALAN ANA PARA (NET)" : "REMAINING MAIN BALANCE"}
            </span>
            <Wallet className="w-4 h-4 text-indigo-300" />
          </div>
          <p className="text-xl sm:text-2xl font-black font-mono tabular-nums tracking-tight mt-1">
            {format(netBalance)}
          </p>
          <span className="text-[11px] font-medium text-slate-300">
            {isTr ? "Gelir (kumbara sonrası):" : "Income after piggy bank:"}{" "}
            <strong className="font-mono tabular-nums text-emerald-300">{format(incomeAfterKumbara)}</strong>
          </span>
        </div>
      </div>

      {/* Main Layout: Left Form & Right Jars/History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Add / Edit Kumbara Form */}
        <form
          id="kumbara-entry-form"
          onSubmit={handleSubmit}
          className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-sm space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <div className="flex items-center gap-2.5">
              <KumbaraLogo className="w-8 h-8 shrink-0" />
              <div>
                <h3 className="text-sm font-black text-slate-900 dark:text-white">
                  {editingId
                    ? isTr
                      ? "Kumbara Kaydını Düzenle"
                      : "Edit Savings Entry"
                    : isTr
                    ? "Kumbaraya Para Ekle"
                    : "Add Money to Piggy Bank"}
                </h3>
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {isTr ? "Birikim, yatırım veya hedef oluşturun" : "Create savings, investment, or goal"}
                </p>
              </div>
            </div>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="min-h-[36px] px-2.5 py-1 rounded-xl text-xs font-bold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" /> {isTr ? "İptal" : "Cancel"}
              </button>
            )}
          </div>

          {/* Quick Name Chips */}
          <div>
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 block mb-1.5">
              {isTr ? "HIZLI KUMBARA SEÇİMİ" : "QUICK PRESETS"}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_KUMBARA_PRESETS.map((preset) => {
                const isChosen = name.trim().toLocaleLowerCase("tr-TR") === preset.name.toLocaleLowerCase("tr-TR");
                return (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() => {
                      setName(isTr ? preset.name : preset.labelEn);
                      setType(preset.type);
                      setFormError(null);
                    }}
                    className={`min-h-[34px] px-2.5 py-1 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
                      isChosen
                        ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                        : "bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-400"
                    }`}
                  >
                    {isTr ? preset.name : preset.labelEn}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Kumbara İsmi */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              {isTr ? "Kumbara İsmi *" : "Piggy Bank Name *"}
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={isTr ? "Örn: Altın Birikimim, Borsa Yatırımı" : "e.g. Gold Savings, Stock Fund"}
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          {/* Birikim Türü */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              {isTr ? "Birikim / Yatırım Türü" : "Type"}
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(KUMBARA_TYPE_META) as KumbaraType[]).map((key) => {
                const meta = KUMBARA_TYPE_META[key];
                const active = type === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setType(key)}
                    className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                      active
                        ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                        : "bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-400"
                    }`}
                  >
                    {isTr ? meta.label : meta.labelEn}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Tutar & Hedef */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                {isTr ? "Eklenecek Tutar *" : "Amount *"}
              </label>
              <input
                id="kumbara-amount-input"
                type="number"
                step="any"
                min="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white text-sm font-mono tabular-nums font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                {isTr ? "Hedef (Opsiyonel)" : "Target (Optional)"}
              </label>
              <input
                type="number"
                step="any"
                min="0"
                value={targetAmount}
                onChange={(e) => setTargetAmount(e.target.value)}
                placeholder={isTr ? "Örn: 50000" : "e.g. 50000"}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white text-sm font-mono tabular-nums font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          {/* Tarih & Not */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                {isTr ? "Tarih" : "Date"}
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                {isTr ? "Not (Opsiyonel)" : "Note (Optional)"}
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={isTr ? "Örn: Maaştan ayrılan" : "e.g. Monthly transfer"}
                className="w-full min-h-[44px] px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          {/* Deduction Notice */}
          <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
            <ShieldCheck className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <span className="font-semibold leading-relaxed">
              {isTr
                ? "Eklediğiniz tutar Giderler bölümüne 'Kumbara Birikimi' olarak işlenir ve toplam ana paranızdan (gelirinizden) otomatik düşülür."
                : "Added funds are recorded in Expenses under 'Kumbara Birikimi' and deducted from your total main balance."}
            </span>
          </div>

          {formError && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs font-bold text-rose-700 dark:text-rose-300">
              {formError}
            </div>
          )}

          <button
            type="submit"
            className="w-full min-h-[46px] py-3 px-4 rounded-2xl bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 hover:opacity-95 text-white font-black text-sm shadow-lg shadow-emerald-600/25 flex items-center justify-center gap-2 transition active:scale-[0.99] cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" />
            {editingId
              ? isTr
                ? "Kumbara Kaydını Güncelle"
                : "Update Savings Entry"
              : isTr
              ? "Kumbaraya Aktar ve Ana Paradan Düş"
              : "Deposit & Deduct from Balance"}
          </button>

          <button
            type="button"
            onClick={() => onNavigate("expenses")}
            className="w-full min-h-[40px] py-2 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
          >
            <span>{isTr ? "Giderler'deki Kumbara Kartını Gör" : "View Kumbara Card in Expenses"}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </form>

        {/* Right: Active Kumbara Jars + History */}
        <div className="lg:col-span-7 space-y-5">
          {/* Grouped Jars */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-sm space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {isTr ? "AKTİF KUMBARALARIM" : "MY PIGGY BANKS"} ({groupedJars.length})
              </h3>
              <span className="text-xs font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                {format(overallKumbaraSaved)}
              </span>
            </div>

            {groupedJars.length === 0 ? (
              <div className="text-center py-8 px-4 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/30 space-y-2">
                <KumbaraLogo className="w-12 h-12 mx-auto" />
                <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                  {isTr ? "Henüz kumbara birikimi eklenmedi" : "No piggy bank deposits yet"}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                  {isTr
                    ? "Sol taraftaki formdan ilk birikim veya yatırım kumbaranızı oluşturabilirsiniz."
                    : "Use the form to add your first savings or investment deposit."}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {groupedJars.map((jar) => {
                  const meta = KUMBARA_TYPE_META[jar.type] || KUMBARA_TYPE_META.birikim;
                  const pct =
                    jar.targetAmount && jar.targetAmount > 0
                      ? Math.min(100, Math.round((jar.total / jar.targetAmount) * 100))
                      : null;

                  return (
                    <div
                      key={jar.key}
                      className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 space-y-3 flex flex-col justify-between"
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h4 className="text-sm font-black text-slate-900 dark:text-white truncate">
                              {jar.displayName}
                            </h4>
                            <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                              <span
                                className={`px-2 py-0.5 text-[10px] font-bold rounded-lg border ${meta.badgeClass}`}
                              >
                                {isTr ? meta.label : meta.labelEn}
                              </span>
                              <span className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold">
                                {jar.count} {isTr ? "aktarım" : "entries"}
                              </span>
                            </div>
                          </div>
                          <p className="text-base font-black font-mono tabular-nums text-emerald-600 dark:text-emerald-400 shrink-0">
                            {format(jar.total)}
                          </p>
                        </div>

                        {pct !== null && jar.targetAmount && (
                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                              <span className="flex items-center gap-1">
                                <Target className="w-3 h-3 text-emerald-500" />
                                {isTr ? "Hedef:" : "Goal:"} {format(jar.targetAmount)}
                              </span>
                              <span className="font-mono tabular-nums font-bold text-emerald-600 dark:text-emerald-400">
                                {isTr ? `%${pct}` : `${pct}%`}
                              </span>
                            </div>
                            <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                              <div
                                className={`h-full rounded-full bg-gradient-to-r ${meta.barClass}`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleQuickDepositToJar(jar.displayName, jar.type, jar.targetAmount)}
                        className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        {isTr ? "Bu Kumbaraya Para Ekle" : "Add Funds"}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Deposit History */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-sm space-y-3.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {isTr ? "BİRİKİM / AKTARIM GEÇMİŞİ" : "DEPOSIT HISTORY"} ({displayedHistory.length})
              </h3>
              <button
                type="button"
                onClick={() => setShowAllHistory((v) => !v)}
                className="min-h-[34px] px-3 py-1 rounded-xl border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                {showAllHistory
                  ? isTr
                    ? "Seçili Dönemi Göster"
                    : "Show Selected Period"
                  : isTr
                  ? "Tüm Geçmişi Göster"
                  : "Show All History"}
              </button>
            </div>

            {displayedHistory.length === 0 ? (
              <div className="text-center py-6 px-4 text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-950/40 rounded-2xl space-y-2.5">
                <p>
                  {effectiveEntries.length > 0 && !showAllHistory
                    ? (isTr
                        ? `Seçili dönemde aktarım yok, ancak önceki/diğer aylarda ${effectiveEntries.length} adet kumbara kaydı (${format(overallKumbaraSaved)}) bulunuyor.`
                        : `No deposits in the selected period, but there are ${effectiveEntries.length} deposit(s) (${format(overallKumbaraSaved)}) in other periods.`)
                    : (isTr
                        ? "Bu dönemde henüz kumbara aktarımı bulunmuyor."
                        : "No deposits recorded for this period.")}
                </p>
                {effectiveEntries.length > 0 && !showAllHistory && (
                  <button
                    type="button"
                    onClick={() => setShowAllHistory(true)}
                    className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition cursor-pointer"
                  >
                    {isTr
                      ? `Tüm Geçmişi Göster (${effectiveEntries.length})`
                      : `Show All History (${effectiveEntries.length})`}
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-2.5">
                {displayedHistory.map((entry) => {
                  const meta = KUMBARA_TYPE_META[entry.type] || KUMBARA_TYPE_META.birikim;
                  let formattedDate = entry.date;
                  try {
                    const parts = parseDateParts(entry.date);
                    if (parts) {
                      formattedDate = new Date(parts.year, parts.month, parts.day).toLocaleDateString(locale);
                    } else {
                      formattedDate = new Date(entry.date).toLocaleDateString(locale);
                    }
                  } catch {}

                  return (
                    <div
                      key={entry.id}
                      className="p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-black text-slate-900 dark:text-white truncate">
                            {entry.name}
                          </span>
                          <span
                            className={`px-2 py-0.5 text-[10px] font-bold rounded-lg border ${meta.badgeClass}`}
                          >
                            {isTr ? meta.label : meta.labelEn}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex-wrap">
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3 h-3" /> {formattedDate}
                          </span>
                          {entry.note && (
                            <>
                              <span>·</span>
                              <span className="truncate max-w-[200px]">{entry.note}</span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <div className="text-right">
                          <span className="text-sm sm:text-base font-black font-mono tabular-nums text-amber-600 dark:text-amber-400 block">
                            -{format(entry.amount)}
                          </span>
                          <span className="text-[10px] font-semibold text-slate-400 block">
                            {isTr ? "Ana paradan düşüldü" : "Deducted"}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleEdit(entry)}
                          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 transition cursor-pointer"
                          title={isTr ? "Düzenle" : "Edit"}
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteKumbara(entry.id, entry.linkedExpenseId)}
                          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/50 text-rose-600 dark:text-rose-400 hover:bg-rose-100 transition cursor-pointer"
                          title={isTr ? "Sil" : "Delete"}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default KumbaraView;
