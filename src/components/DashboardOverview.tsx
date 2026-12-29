/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { Sparkles, PlusCircle, ArrowUpRight, TrendingUp, ShieldAlert, Award, HelpingHand, Bell, Coins, Edit, Check, X, Info, Settings, RefreshCw, CalendarDays, ClipboardCheck, Trash2, Calendar, CheckCircle2, Users, ChevronLeft, ChevronRight } from "lucide-react";
import { motion } from "motion/react";
import { FinancialStats, Income, Expense, ExpenseCategory } from "../types";
import { BarChart, DoughnutChart, LineChart } from "./BudgetCharts";
import { useCurrency } from "../utils/CurrencyContext";
import { AdMobBanner } from "./AdMobBanner";
import { useAuth } from "../context/AuthContext";
import { t } from "../utils/translations";
import { useLanguage } from "../context/LanguageContext";
import { localizeExpenseCategoryName } from "./CategoryTileGrid";

interface DashboardOverviewProps {
  stats: FinancialStats;
  onNavigate: (tab: string) => void;
  monthlyPaymentsCount: number;
  monthlyInstallmentsDue: number;
  isPremium?: boolean;
  onUpgradeClick?: () => void;
  incomes?: Income[];
  expenses?: Expense[];
  expenseCategories?: ExpenseCategory[];
  selectedMonth: number | null;
  selectedYear: number | null;
  setSelectedMonth: (m: number | null) => void;
  setSelectedYear: (y: number | null) => void;
  colorTheme?: string;
  language?: "tr" | "en";
}

interface CountUpNumberProps {
  value: number;
  formatFn: (val: number) => string;
  duration?: number;
}

export const CountUpNumber: React.FC<CountUpNumberProps> = React.memo(({ value, formatFn, duration = 850 }) => {
  const [displayValue, setDisplayValue] = useState<number>(() => (typeof value === "number" && !isNaN(value) ? value : 0));
  const prevValueRef = useRef<number>(value);
  const animFrameRef = useRef<number | null>(null);

  useEffect(() => {
    const startValue = prevValueRef.current;
    const targetValue = typeof value === "number" && !isNaN(value) ? value : 0;
    
    // Eğer değer değişmediyse animasyon başlatma (CPU/RAM koruması)
    if (Math.abs(targetValue - startValue) < 0.01) {
      setDisplayValue(targetValue);
      return;
    }

    const startTime = performance.now();

    const animate = (currentTime: number) => {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      
      // Smooth cubic ease-out curve
      const easeProgress = 1 - Math.pow(1 - progress, 3);
      const current = startValue + (targetValue - startValue) * easeProgress;
      
      setDisplayValue(current);

      if (progress < 1) {
        animFrameRef.current = requestAnimationFrame(animate);
      } else {
        setDisplayValue(targetValue);
        prevValueRef.current = targetValue;
      }
    };

    animFrameRef.current = requestAnimationFrame(animate);

    return () => {
      if (animFrameRef.current !== null) {
        cancelAnimationFrame(animFrameRef.current);
      }
    };
  }, [value, duration]);

  const hasDecimals = value % 1 !== 0;
  const numToFormat = hasDecimals ? displayValue : Math.round(displayValue);

  return <>{formatFn(numToFormat)}</>;
});

export const DashboardOverview: React.FC<DashboardOverviewProps> = React.memo(({
  stats,
  onNavigate,
  monthlyPaymentsCount,
  monthlyInstallmentsDue,
  isPremium = false,
  onUpgradeClick,
  incomes = [],
  expenses = [],
  expenseCategories = [],
  selectedMonth,
  selectedYear,
  setSelectedMonth,
  setSelectedYear,
  colorTheme = "indigo",
  language = "tr",
}) => {
  const { language: ctxLanguage, getMonthName } = useLanguage();
  const activeLang = ctxLanguage || language;
  const isEn = activeLang === "en";
  const monthsList = useMemo(
    () => Array.from({ length: 12 }, (_, i) => getMonthName(i, "long")),
    [getMonthName]
  );
  const translate = (txt: string) => t(txt, activeLang as "tr" | "en");
  const { format, currencySymbol, rates, setRates, activeCurrency, isFetching, lastUpdated, updateRatesFromAPI, rateDetails } = useCurrency();
  const auth = useAuth();
  const showAds = auth.shouldShowAds && !isPremium && !auth.isPremium && !auth.isTrialActive;
  const hasContent = (incomes && incomes.length > 0) || (expenses && expenses.length > 0) || (stats && stats.totalDebt > 0);
  const [budgetGoal, setBudgetGoal] = useState<number>(() => {
    const email = localStorage.getItem("currentUser") || "anonymous";
    const saved = localStorage.getItem(`budget_goal_${email}`);
    return saved ? parseFloat(saved) : 10000;
  });
  const [isEditingGoal, setIsEditingGoal] = useState(false);
  const [goalInput, setGoalInput] = useState(budgetGoal.toString());

  // Exchange rate custom manual edit controls
  const [isEditingRates, setIsEditingRates] = useState(false);
  const [usdRateInput, setUsdRateInput] = useState(() => (rates.USD != null && rates.USD > 0 ? String(rates.USD) : ""));
  const [eurRateInput, setEurRateInput] = useState(() => (rates.EUR != null && rates.EUR > 0 ? String(rates.EUR) : ""));
  const [gbpRateInput, setGbpRateInput] = useState(() => (rates.GBP != null && rates.GBP > 0 ? String(rates.GBP) : ""));

  // Synchronize manual input states when online exchange rates update successfully in background
  useEffect(() => {
    if (!isEditingRates) {
      setUsdRateInput(rates.USD != null && rates.USD > 0 ? String(rates.USD) : "");
      setEurRateInput(rates.EUR != null && rates.EUR > 0 ? String(rates.EUR) : "");
      setGbpRateInput(rates.GBP != null && rates.GBP > 0 ? String(rates.GBP) : "");
    }
  }, [rates.USD, rates.EUR, rates.GBP, isEditingRates]);

  // Flash element glow and sweep pulse effect on rates key values update
  const [ratesFlash, setRatesFlash] = useState(false);
  const isInitialRatesRef = useRef(true);

  useEffect(() => {
    if (isInitialRatesRef.current) {
      isInitialRatesRef.current = false;
      return;
    }
    setRatesFlash(true);
    const t = setTimeout(() => setRatesFlash(false), 850);
    return () => clearTimeout(t);
  }, [rates.USD, rates.EUR, rates.GBP]);

  const activeRate = rates[activeCurrency] || 1;

  useEffect(() => {
    const email = localStorage.getItem("currentUser") || "anonymous";
    const saved = localStorage.getItem(`budget_goal_${email}`);
    const val = saved ? parseFloat(saved) : 10000;
    setBudgetGoal((prev) => (prev !== val ? val : prev));
    
    // Convert to currently active currency for form input
    const localizedVal = val / activeRate;
    const nextGoalStr = Number(localizedVal.toFixed(2)).toString();
    setGoalInput((prev) => (prev !== nextGoalStr ? nextGoalStr : prev));
  }, [stats.totalExpense, activeRate]);

  const handleSaveGoal = useCallback(() => {
    const parsed = parseFloat(goalInput);
    if (!isNaN(parsed) && parsed >= 0) {
      const email = localStorage.getItem("currentUser") || "anonymous";
      // Convert localized view input back to original Turkish Lira (TRY) storage baseline
      const curRate = rates[activeCurrency] || 1;
      const tryBaseVal = Number((parsed * curRate).toFixed(2));
      setBudgetGoal(tryBaseVal);
      localStorage.setItem(`budget_goal_${email}`, tryBaseVal.toString());
      setIsEditingGoal(false);
    }
  }, [goalInput, rates, activeCurrency]);

  const paymentProgress = useMemo(() => {
    return stats.totalDebt > 0 ? (stats.totalPaid / stats.totalDebt) * 100 : 0;
  }, [stats.totalDebt, stats.totalPaid]);

  // Formatted data arrays for animated SVG graphs (memoized to eliminate infinite re-renders)
  const comparativeChartData = useMemo(() => [
    { label: isEn ? "Total Debt" : "Toplam Borç", value: stats.totalDebt, color: "#1e3a8a" },
    { label: isEn ? "Contact Debts" : "Kişi Borcu", value: stats.contactPayablesRemaining ?? stats.contactPayablesTotal ?? 0, color: "#8b5cf6" },
    { label: isEn ? "Income" : "Gelir", value: stats.totalIncome, color: "#10b981" },
    { label: isEn ? "Expense" : "Gider", value: stats.totalExpense, color: "#ef4444" },
    { label: isEn ? "Net Left" : "Net Kalan", value: stats.netIncome, color: stats.netIncome >= 0 ? "#f59e0b" : "#ef4444" },
  ], [isEn, stats.totalDebt, stats.contactPayablesRemaining, stats.contactPayablesTotal, stats.totalIncome, stats.totalExpense, stats.netIncome]);

  const paidRemainingData = useMemo(() => [
    { label: selectedMonth !== null ? (isEn ? "Paid This Mo" : "Bu Ay Ödenen") : (isEn ? "Paid Debt" : "Ödenen Borç"), value: selectedMonth !== null ? (stats.thisMonthPaidBorc ?? 0) : stats.totalPaid, color: "#10b981" },
    { label: selectedMonth !== null ? (isEn ? "Left This Mo" : "Bu Ay Kalan") : (isEn ? "Remaining Debt" : "Kalan Borç"), value: selectedMonth !== null ? stats.thisMonthKalanBorc : stats.remaining, color: "#ef4444" },
  ], [isEn, selectedMonth, stats.thisMonthPaidBorc, stats.totalPaid, stats.thisMonthKalanBorc, stats.remaining]);

  const trendLabels = useMemo(() => [0, 1, 2, 3, 4, 5].map((i) => getMonthName(i, "long")), [getMonthName]);
  
  const trendValues = useMemo(() => [
    stats.totalDebt * 1.3,
    stats.totalDebt * 1.15,
    stats.totalDebt * 1.1,
    stats.totalDebt * 1.05,
    stats.totalDebt * 1.02,
    stats.totalDebt,
  ].map(v => Math.max(v, 0)), [stats.totalDebt]);

  const incomeDoughnutData = useMemo(() => {
    const incomeColors = ["#10b981", "#3b82f6", "#f59e0b", "#8b5cf6", "#ec4899", "#14b8a6", "#64748b"];
    return incomes.map((i, idx) => ({
      label: i.name,
      value: i.amount,
      color: incomeColors[idx % incomeColors.length],
    }));
  }, [incomes]);

  const expenseDoughnutData = useMemo(() => {
    const categoryTotals = expenses.reduce((acc: { [key: number]: number }, e) => {
      acc[e.categoryId] = (acc[e.categoryId] || 0) + e.amount;
      return acc;
    }, {});

    const expenseColors = [
      "#ef4444",
      "#f59e0b",
      "#3b82f6",
      "#10b981",
      "#8b5cf6",
      "#ec4899",
      "#14b8a6",
      "#6366f1",
    ];
    return expenseCategories
      .map((c, idx) => ({
        label: localizeExpenseCategoryName(c.name, activeLang),
        value: categoryTotals[c.id] || 0,
        color: c.color || expenseColors[idx % expenseColors.length],
      }))
      .filter((item) => item.value > 0);
  }, [expenses, expenseCategories, activeLang]);

  return (
    <div className="space-y-3.5">
      {/* Centered & Animated Page Title */}
      <div className="flex flex-col items-center justify-center text-center py-2 select-none">
        <motion.h2
          animate={{ y: [0, -3, 0] }}
          transition={{ repeat: Infinity, duration: 4, ease: "easeInOut" }}
          className="text-base sm:text-xl font-black tracking-tight text-slate-800 dark:text-slate-100 flex items-center justify-center gap-2"
        >
          {isEn ? "🚀 ANALYZE YOUR FINANCIAL FUTURE" : "🚀 FİNANSAL GELECEĞİNİZİ ANALİZ EDİN"}
        </motion.h2>
        <div className="w-10 h-1 bg-indigo-500 rounded-full mt-2 opacity-90 shadow-[0_0_8px_rgba(79,70,229,0.5)]" />
      </div>

      {/* Modern Greeting & Operations Banner (Kompakt & Şık) */}
      <div className="bg-gradient-to-br from-indigo-600/10 via-slate-500/5 to-emerald-500/5 p-2.5 sm:p-3 rounded-xl border border-indigo-500/15 dark:border-indigo-500/10 flex flex-col items-center justify-center text-center gap-1.5 relative overflow-hidden group">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(99,102,241,0.08),transparent_50%)]" />
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: "easeOut" }}
          className="flex flex-col items-center text-center relative z-10"
        >
          <div className="flex items-center gap-1.5 mb-1">
            {auth.isPremium ? (
              <div className="p-0.5 px-1.5 bg-indigo-500 text-white text-[8px] font-black rounded shadow-xs uppercase tracking-widest">
                {isEn ? "👑 PREMIUM ACTIVE" : "👑 PREMİUM AKTİF"}
              </div>
            ) : auth.isTrialActive && auth.trialDaysRemaining > 0 ? (
              <div className="p-0.5 px-1.5 bg-indigo-500 text-white text-[8px] font-black rounded shadow-xs uppercase tracking-widest">
                {isEn ? `🎁 TRIAL • ${auth.trialDaysRemaining} DAYS LEFT` : `🎁 DENEME • ${auth.trialDaysRemaining} GÜN KALDI`}
              </div>
            ) : (
              <div className="p-0.5 px-1.5 bg-slate-600 text-white text-[8px] font-black rounded shadow-xs uppercase tracking-widest">
                {isEn ? "🆓 FREE MODE" : "🆓 ÜCRETSİZ MOD"}
              </div>
            )}
            <div className="p-0.5 px-1.5 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-[8px] font-black rounded border border-emerald-500/20 uppercase tracking-widest">
              {isEn ? "AI POWERED" : "AI DESTEKLİ"}
            </div>
          </div>
          <p className="text-[11px] sm:text-xs text-slate-800 dark:text-slate-100 font-extrabold max-w-md leading-relaxed">
            {isEn
              ? "Take steps toward financial freedom with Bütçem Pro. Track your spending smartly, plan your debts, and build your future with confidence. 👑"
              : "Bütçem Pro ile finansal özgürlüğünüze giden yolda adım atın. Harcamalarınızı akıllıca takip edin, borçlarınızı planlayın ve geleceğinizi güvenle inşa edin. 👑"}
          </p>
          <p className="text-[9px] sm:text-[10px] text-slate-500 dark:text-slate-400 font-bold mt-1 flex items-center gap-1 uppercase tracking-tighter">
            <CheckCircle2 className="w-2.5 h-2.5 text-emerald-500 shrink-0" /> {isEn ? "Full Control" : "Tam Kontrol"} <span className="text-slate-300">|</span> <CheckCircle2 className="w-2.5 h-2.5 text-indigo-500 shrink-0" /> {isEn ? "Smart Analysis" : "Akıllı Analiz"} <span className="text-slate-300">|</span> <CheckCircle2 className="w-2.5 h-2.5 text-amber-500 shrink-0" /> {isEn ? "Maximum Security" : "Maksimum Güvenlik"}
          </p>
        </motion.div>
      </div>


      {/* Relocated Filter Section on overview screen (Kompakt ve Hizalı Tasarım) */}
      {(() => {
        let themeCardBg = "bg-gradient-to-r from-indigo-100 via-sky-100/90 to-blue-100 dark:from-slate-900/95 dark:via-indigo-950/50 dark:to-slate-900";
        let themeBorder = "border-2 border-indigo-400/90 dark:border-indigo-700/50";
        let themeIconBg = "bg-gradient-to-tr from-indigo-600 to-blue-500 text-white shadow-md shadow-indigo-500/30";
        let themeIconText = "text-white";
        let themeFocusRing = "focus:ring-indigo-500";
        let themeBtnHover = "hover:bg-indigo-200/80 text-indigo-950 dark:hover:bg-indigo-950/50 dark:hover:text-indigo-300";
        let themeLabelColor = "text-indigo-800 dark:text-indigo-300";
        let themeSelectBorder = "border-indigo-300/90 dark:border-slate-700/80";
        
        if (colorTheme === "green") {
          themeCardBg = "bg-gradient-to-r from-emerald-100 via-teal-100/90 to-green-100 dark:from-slate-900/95 dark:via-emerald-950/40 dark:to-slate-900";
          themeBorder = "border-2 border-emerald-400/90 dark:border-emerald-700/50";
          themeIconBg = "bg-gradient-to-tr from-emerald-600 to-teal-500 text-white shadow-md shadow-emerald-500/30";
          themeIconText = "text-white";
          themeFocusRing = "focus:ring-emerald-500";
          themeBtnHover = "hover:bg-emerald-200/80 text-emerald-950 dark:hover:bg-emerald-950/50 dark:hover:text-emerald-300";
          themeLabelColor = "text-emerald-800 dark:text-emerald-300";
          themeSelectBorder = "border-emerald-300/90 dark:border-slate-700/80";
        } else if (colorTheme === "purple") {
          themeCardBg = "bg-gradient-to-r from-purple-100 via-fuchsia-100/90 to-violet-100 dark:from-slate-900/95 dark:via-purple-950/40 dark:to-slate-900";
          themeBorder = "border-2 border-purple-400/90 dark:border-purple-700/50";
          themeIconBg = "bg-gradient-to-tr from-purple-600 to-fuchsia-500 text-white shadow-md shadow-purple-500/30";
          themeIconText = "text-white";
          themeFocusRing = "focus:ring-purple-500";
          themeBtnHover = "hover:bg-purple-200/80 text-purple-950 dark:hover:bg-purple-950/50 dark:hover:text-purple-300";
          themeLabelColor = "text-purple-800 dark:text-purple-300";
          themeSelectBorder = "border-purple-300/90 dark:border-slate-700/80";
        } else if (colorTheme === "blue") {
          themeCardBg = "bg-gradient-to-r from-sky-100 via-blue-100/90 to-cyan-100 dark:from-slate-900/95 dark:via-sky-950/40 dark:to-slate-900";
          themeBorder = "border-2 border-sky-400/90 dark:border-sky-700/50";
          themeIconBg = "bg-gradient-to-tr from-sky-600 to-blue-500 text-white shadow-md shadow-sky-500/30";
          themeIconText = "text-white";
          themeFocusRing = "focus:ring-sky-500";
          themeBtnHover = "hover:bg-sky-200/80 text-sky-950 dark:hover:bg-sky-950/50 dark:hover:text-sky-300";
          themeLabelColor = "text-sky-800 dark:text-sky-300";
          themeSelectBorder = "border-sky-300/90 dark:border-slate-700/80";
        } else if (colorTheme === "pink") {
          themeCardBg = "bg-gradient-to-r from-pink-100 via-rose-100/90 to-fuchsia-100 dark:from-slate-900/95 dark:via-pink-950/40 dark:to-slate-900";
          themeBorder = "border-2 border-pink-400/90 dark:border-pink-700/50";
          themeIconBg = "bg-gradient-to-tr from-pink-600 to-rose-500 text-white shadow-md shadow-pink-500/30";
          themeIconText = "text-white";
          themeFocusRing = "focus:ring-pink-500";
          themeBtnHover = "hover:bg-pink-200/80 text-pink-950 dark:hover:bg-pink-950/50 dark:hover:text-pink-300";
          themeLabelColor = "text-pink-800 dark:text-pink-300";
          themeSelectBorder = "border-pink-300/90 dark:border-slate-700/80";
        } else if (colorTheme === "orange") {
          themeCardBg = "bg-gradient-to-r from-amber-100 via-orange-100/90 to-yellow-100 dark:from-slate-900/95 dark:via-amber-950/40 dark:to-slate-900";
          themeBorder = "border-2 border-amber-400/90 dark:border-amber-700/50";
          themeIconBg = "bg-gradient-to-tr from-amber-600 to-orange-500 text-white shadow-md shadow-amber-500/30";
          themeIconText = "text-white";
          themeFocusRing = "focus:ring-amber-500";
          themeBtnHover = "hover:bg-amber-200/80 text-amber-950 dark:hover:bg-amber-950/50 dark:hover:text-amber-300";
          themeLabelColor = "text-amber-800 dark:text-amber-300";
          themeSelectBorder = "border-amber-300/90 dark:border-slate-700/80";
        } else if (colorTheme === "cyan") {
          themeCardBg = "bg-gradient-to-r from-cyan-100 via-teal-100/90 to-sky-100 dark:from-slate-900/95 dark:via-cyan-950/40 dark:to-slate-900";
          themeBorder = "border-2 border-cyan-400/90 dark:border-cyan-700/50";
          themeIconBg = "bg-gradient-to-tr from-cyan-600 to-teal-500 text-white shadow-md shadow-cyan-500/30";
          themeIconText = "text-white";
          themeFocusRing = "focus:ring-cyan-500";
          themeBtnHover = "hover:bg-cyan-200/80 text-cyan-950 dark:hover:bg-cyan-950/50 dark:hover:text-cyan-300";
          themeLabelColor = "text-cyan-800 dark:text-cyan-300";
          themeSelectBorder = "border-cyan-300/90 dark:border-slate-700/80";
        } else if (colorTheme === "coral") {
          themeCardBg = "bg-gradient-to-r from-rose-100 via-pink-100/90 to-red-100 dark:from-slate-900/95 dark:via-rose-950/40 dark:to-slate-900";
          themeBorder = "border-2 border-rose-400/90 dark:border-rose-700/50";
          themeIconBg = "bg-gradient-to-tr from-rose-600 to-red-500 text-white shadow-md shadow-rose-500/30";
          themeIconText = "text-white";
          themeFocusRing = "focus:ring-rose-500";
          themeBtnHover = "hover:bg-rose-200/80 text-rose-950 dark:hover:bg-rose-950/50 dark:hover:text-rose-300";
          themeLabelColor = "text-rose-800 dark:text-rose-300";
          themeSelectBorder = "border-rose-300/90 dark:border-slate-700/80";
        } else if (colorTheme === "yellow") {
          themeCardBg = "bg-gradient-to-r from-yellow-100 via-amber-100/90 to-yellow-50 dark:from-slate-900/95 dark:via-yellow-950/45 dark:to-slate-900";
          themeBorder = "border-2 border-yellow-400/90 dark:border-yellow-600/60";
          themeIconBg = "bg-gradient-to-tr from-yellow-500 to-amber-400 text-slate-950 shadow-md shadow-yellow-500/30";
          themeIconText = "text-slate-950";
          themeFocusRing = "focus:ring-yellow-500";
          themeBtnHover = "hover:bg-yellow-200/80 text-yellow-950 dark:hover:bg-yellow-950/50 dark:hover:text-yellow-300";
          themeLabelColor = "text-yellow-800 dark:text-yellow-300";
          themeSelectBorder = "border-yellow-300/90 dark:border-slate-700/80";
        } else if (colorTheme === "copper") {
          themeCardBg = "bg-gradient-to-r from-orange-100 via-amber-100/80 to-orange-100 dark:from-slate-900/95 dark:via-[#3a1d0f]/70 dark:to-slate-900";
          themeBorder = "border-2 border-orange-600/70 dark:border-orange-700/60";
          themeIconBg = "bg-gradient-to-tr from-[#C2612B] to-[#E08E5B] text-white shadow-md shadow-orange-700/30";
          themeIconText = "text-white";
          themeFocusRing = "focus:ring-orange-600";
          themeBtnHover = "hover:bg-orange-200/80 text-orange-950 dark:hover:bg-orange-950/50 dark:hover:text-orange-300";
          themeLabelColor = "text-orange-800 dark:text-orange-300";
          themeSelectBorder = "border-orange-300/90 dark:border-slate-700/80";
        } else if (colorTheme === "slate") {
          themeCardBg = "bg-gradient-to-r from-slate-200/90 via-slate-100 to-zinc-200/80 dark:from-slate-900/95 dark:via-slate-800/80 dark:to-slate-900";
          themeBorder = "border-2 border-slate-400/90 dark:border-slate-600/70";
          themeIconBg = "bg-gradient-to-tr from-slate-600 to-slate-500 text-white shadow-md shadow-slate-500/30";
          themeIconText = "text-white";
          themeFocusRing = "focus:ring-slate-500";
          themeBtnHover = "hover:bg-slate-300/70 text-slate-900 dark:hover:bg-slate-700/60 dark:hover:text-slate-200";
          themeLabelColor = "text-slate-700 dark:text-slate-300";
          themeSelectBorder = "border-slate-300/90 dark:border-slate-700/80";
        } else if (colorTheme === "sunset") {
          themeCardBg = "bg-gradient-to-r from-orange-100 via-rose-100/90 to-pink-100 dark:from-orange-950/50 dark:via-slate-900 dark:to-pink-950/50";
          themeBorder = "border-2 border-orange-400/90 dark:border-pink-600/60";
          themeIconBg = "bg-gradient-to-tr from-orange-500 to-pink-500 text-white shadow-md shadow-pink-500/30";
          themeIconText = "text-white";
          themeFocusRing = "focus:ring-pink-500";
          themeBtnHover = "hover:bg-pink-200/70 text-orange-950 dark:hover:bg-pink-950/50 dark:hover:text-orange-200";
          themeLabelColor = "text-pink-800 dark:text-orange-300";
          themeSelectBorder = "border-orange-300/90 dark:border-pink-800/60";
        } else if (colorTheme === "gold-navy") {
          themeCardBg = "bg-gradient-to-r from-blue-100 via-indigo-50 to-amber-100 dark:from-[#0f224d]/90 dark:via-slate-900 dark:to-amber-950/45";
          themeBorder = "border-2 border-amber-400/85 dark:border-amber-500/55";
          themeIconBg = "bg-gradient-to-tr from-blue-700 to-amber-500 text-white shadow-md shadow-blue-700/30";
          themeIconText = "text-white";
          themeFocusRing = "focus:ring-amber-500";
          themeBtnHover = "hover:bg-amber-200/70 text-blue-950 dark:hover:bg-blue-950/50 dark:hover:text-amber-200";
          themeLabelColor = "text-blue-900 dark:text-amber-300";
          themeSelectBorder = "border-amber-300/90 dark:border-blue-800/60";
        } else if (colorTheme === "emerald-gold") {
          themeCardBg = "bg-gradient-to-r from-emerald-100 via-teal-50 to-yellow-100 dark:from-emerald-950/55 dark:via-slate-900 dark:to-yellow-950/40";
          themeBorder = "border-2 border-emerald-400/90 dark:border-yellow-500/55";
          themeIconBg = "bg-gradient-to-tr from-emerald-600 to-yellow-500 text-white shadow-md shadow-emerald-600/30";
          themeIconText = "text-white";
          themeFocusRing = "focus:ring-emerald-500";
          themeBtnHover = "hover:bg-emerald-200/70 text-emerald-950 dark:hover:bg-emerald-950/50 dark:hover:text-yellow-200";
          themeLabelColor = "text-emerald-900 dark:text-yellow-300";
          themeSelectBorder = "border-emerald-300/90 dark:border-yellow-800/50";
        } else if (colorTheme === "ocean-mint") {
          themeCardBg = "bg-gradient-to-r from-blue-100 via-sky-50 to-teal-100 dark:from-blue-950/50 dark:via-slate-900 dark:to-teal-950/50";
          themeBorder = "border-2 border-teal-400/90 dark:border-teal-500/55";
          themeIconBg = "bg-gradient-to-tr from-blue-600 to-teal-500 text-white shadow-md shadow-teal-500/30";
          themeIconText = "text-white";
          themeFocusRing = "focus:ring-teal-500";
          themeBtnHover = "hover:bg-teal-200/70 text-blue-950 dark:hover:bg-teal-950/50 dark:hover:text-teal-200";
          themeLabelColor = "text-teal-900 dark:text-teal-300";
          themeSelectBorder = "border-teal-300/90 dark:border-blue-800/50";
        } else if (colorTheme === "copper-teal") {
          themeCardBg = "bg-gradient-to-r from-orange-100 via-amber-50/70 to-teal-100 dark:from-[#331a0e]/75 dark:via-slate-900 dark:to-teal-950/55";
          themeBorder = "border-2 border-teal-500/70 dark:border-teal-500/55";
          themeIconBg = "bg-gradient-to-tr from-[#C2612B] to-teal-600 text-white shadow-md shadow-teal-600/30";
          themeIconText = "text-white";
          themeFocusRing = "focus:ring-teal-500";
          themeBtnHover = "hover:bg-teal-200/70 text-orange-950 dark:hover:bg-teal-950/50 dark:hover:text-teal-200";
          themeLabelColor = "text-teal-900 dark:text-orange-300";
          themeSelectBorder = "border-teal-300/90 dark:border-orange-800/50";
        }

        return (
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            whileHover={{ scale: 1.005 }}
            className={`py-2 px-2.5 sm:py-2.5 sm:px-3.5 rounded-xl border ${themeCardBg} ${themeBorder} shadow-md shadow-indigo-200/50 dark:shadow-black/30 flex flex-nowrap items-center justify-between gap-1.5 sm:gap-2 text-xs transition-all duration-300 relative overflow-hidden [transform:translateZ(0)]`}
          >
            {/* Decorative subtle ambient backing */}
            <div className="absolute inset-0 bg-gradient-to-r from-white/30 via-transparent to-white/20 pointer-events-none" />
            <div className="absolute top-0 right-0 w-28 h-28 bg-indigo-400/15 dark:bg-indigo-500/10 rounded-full blur-xl pointer-events-none" />

            {/* Left title and current period display */}
            <div className="flex items-center gap-1.5 sm:gap-2 relative z-10 shrink-0 min-w-0">
              <div className={`p-1.5 rounded-lg shrink-0 transition-all duration-300 ${themeIconBg} ${themeIconText} shadow-xs`}>
                <Calendar className="w-3.5 h-3.5 animate-pulse" />
              </div>
              <div className="min-w-0 shrink-0 flex flex-col justify-center">
                <span className={`text-[7.5px] sm:text-[8.5px] font-black uppercase ${themeLabelColor} block leading-tight tracking-wider whitespace-nowrap`}>
                  {isEn ? "FILTERED PERIOD" : "FİLTRELENEN DÖNEM"}
                </span>
                <span className="font-black text-slate-900 dark:text-slate-100 uppercase tracking-tight text-[11px] sm:text-[13px] flex items-center gap-1 sm:gap-1.5 whitespace-nowrap leading-tight mt-0.5">
                  {selectedMonth !== null && selectedYear !== null 
                    ? `${monthsList[selectedMonth]} ${selectedYear}`
                    : (isEn ? "🔒 ALL TIME" : "🔒 TÜM ZAMANLAR")}
                  <span className="inline-flex w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping shrink-0" />
                </span>
              </div>
            </div>

            {/* Right period navigation buttons (Single inline row, never wraps or slips down) */}
            <div className="flex items-center gap-1 sm:gap-1.5 flex-nowrap shrink-0 relative z-10 justify-end ml-auto">
              <button
                type="button"
                onClick={() => {
                  if (selectedMonth === null || selectedYear === null) {
                    const now = new Date();
                    setSelectedMonth(now.getMonth());
                    setSelectedYear(now.getFullYear());
                  } else if (selectedMonth === 0) {
                    setSelectedMonth(11);
                    setSelectedYear(selectedYear - 1);
                  } else {
                    setSelectedMonth(selectedMonth - 1);
                  }
                }}
                disabled={selectedMonth === null}
                className={`p-1.5 sm:px-2.5 sm:py-1 border ${themeSelectBorder} bg-white/95 dark:bg-slate-900 text-slate-800 dark:text-slate-200 rounded-lg cursor-pointer disabled:opacity-40 select-none text-[10px] font-black transition-all duration-200 shadow-xs flex items-center gap-0.5 shrink-0 ${themeBtnHover}`}
                title={isEn ? "Previous Month" : "Önceki Ay"}
              >
                <ChevronLeft className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden md:inline">{isEn ? "Prev" : "Önceki"}</span>
              </button>

              <select
                value={selectedMonth === null ? "all" : selectedMonth}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === "all") {
                    setSelectedMonth(null);
                  } else {
                    setSelectedMonth(parseInt(val));
                    if (selectedYear === null) setSelectedYear(new Date().getFullYear());
                  }
                }}
                className={`px-1 sm:px-1.5 py-1 bg-white/95 dark:bg-slate-900 border ${themeSelectBorder} rounded-lg font-black text-slate-800 dark:text-slate-100 cursor-pointer text-[10px] sm:text-[10.5px] shadow-xs focus:outline-none focus:ring-1 ${themeFocusRing} shrink-0 max-w-[80px] sm:max-w-[110px] truncate`}
              >
                <option value="all">{isEn ? "All Months" : "Tüm Aylar"}</option>
                {monthsList.map((m, idx) => (
                  <option key={idx} value={idx}>{m}</option>
                ))}
              </select>

              <select
                value={selectedYear === null ? "all" : selectedYear}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === "all") {
                    setSelectedYear(null);
                    setSelectedMonth(null);
                  } else {
                    setSelectedYear(parseInt(val));
                    if (selectedMonth === null) setSelectedMonth(new Date().getMonth());
                  }
                }}
                disabled={selectedMonth === null}
                className={`px-1.5 py-1 bg-white/95 dark:bg-slate-900 border ${themeSelectBorder} rounded-lg font-black text-slate-800 dark:text-slate-100 disabled:opacity-40 cursor-pointer text-[10.5px] shadow-xs focus:outline-none focus:ring-1 ${themeFocusRing} shrink-0`}
              >
                <option value="all">{isEn ? "Year" : "Yıl"}</option>
                {[2025, 2026, 2027, 2028].map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => {
                  if (selectedMonth === null || selectedYear === null) {
                    const now = new Date();
                    setSelectedMonth(now.getMonth());
                    setSelectedYear(now.getFullYear());
                  } else if (selectedMonth === 11) {
                    setSelectedMonth(0);
                    setSelectedYear(selectedYear + 1);
                  } else {
                    setSelectedMonth(selectedMonth + 1);
                  }
                }}
                disabled={selectedMonth === null}
                className={`p-1.5 sm:px-2.5 sm:py-1 border ${themeSelectBorder} bg-white/95 dark:bg-slate-900 text-slate-800 dark:text-slate-200 rounded-lg cursor-pointer disabled:opacity-40 select-none text-[10px] font-black transition-all duration-200 shadow-xs flex items-center gap-0.5 shrink-0 ${themeBtnHover}`}
                title={isEn ? "Next Month" : "Sonraki Ay"}
              >
                <span className="hidden md:inline">{isEn ? "Next" : "Sonraki"}</span>
                <ChevronRight className="w-3.5 h-3.5 shrink-0" />
              </button>
            </div>
          </motion.div>
        );
      })()}

      {/* Animated Fast Action Buttons: Borç Ekle, Gelir Ekle, Gider Ekle (Compact 3 side-by-side) */}
      {(() => {
        const getActionStyle = () => {
          if (colorTheme === "green") {
            return {
              debt: "bg-gradient-to-br from-teal-500 via-teal-600 to-emerald-800 dark:from-teal-950 dark:via-emerald-950 dark:to-slate-900 border-2 border-teal-400/50 dark:border-teal-500/40 text-white shadow-lg shadow-teal-500/25 hover:shadow-xl",
              income: "bg-gradient-to-br from-emerald-500 via-emerald-600 to-teal-800 dark:from-emerald-950 dark:via-teal-950 dark:to-slate-900 border-2 border-emerald-400/50 dark:border-emerald-500/40 text-white shadow-lg shadow-emerald-500/25 hover:shadow-xl",
              expense: "bg-gradient-to-br from-rose-500 via-rose-600 to-red-800 dark:from-rose-950 dark:via-rose-900 dark:to-slate-900 border-2 border-rose-400/50 dark:border-rose-500/40 text-white shadow-lg shadow-rose-500/25 hover:shadow-xl",
              badge: "bg-white/20 text-white border border-white/30"
            };
          } else if (colorTheme === "purple") {
            return {
              debt: "bg-gradient-to-br from-purple-500 via-purple-600 to-indigo-800 dark:from-purple-950 dark:via-indigo-950 dark:to-slate-900 border-2 border-purple-400/50 dark:border-purple-500/40 text-white shadow-lg shadow-purple-500/25 hover:shadow-xl",
              income: "bg-gradient-to-br from-emerald-500 via-emerald-600 to-teal-800 dark:from-emerald-950 dark:via-teal-950 dark:to-slate-900 border-2 border-emerald-400/50 dark:border-emerald-500/40 text-white shadow-lg shadow-emerald-500/25 hover:shadow-xl",
              expense: "bg-gradient-to-br from-rose-500 via-rose-600 to-red-800 dark:from-rose-950 dark:via-rose-900 dark:to-slate-900 border-2 border-rose-400/50 dark:border-rose-500/40 text-white shadow-lg shadow-rose-500/25 hover:shadow-xl",
              badge: "bg-white/20 text-white border border-white/30"
            };
          } else if (colorTheme === "blue") {
            return {
              debt: "bg-gradient-to-br from-sky-500 via-sky-600 to-blue-800 dark:from-sky-950 dark:via-blue-950 dark:to-slate-900 border-2 border-sky-400/50 dark:border-sky-500/40 text-white shadow-lg shadow-sky-500/25 hover:shadow-xl",
              income: "bg-gradient-to-br from-emerald-500 via-emerald-600 to-teal-800 dark:from-emerald-950 dark:via-teal-950 dark:to-slate-900 border-2 border-emerald-400/50 dark:border-emerald-500/40 text-white shadow-lg shadow-emerald-500/25 hover:shadow-xl",
              expense: "bg-gradient-to-br from-rose-500 via-rose-600 to-red-800 dark:from-rose-950 dark:via-rose-900 dark:to-slate-900 border-2 border-rose-400/50 dark:border-rose-500/40 text-white shadow-lg shadow-rose-500/25 hover:shadow-xl",
              badge: "bg-white/20 text-white border border-white/30"
            };
          } else if (colorTheme === "pink") {
            return {
              debt: "bg-gradient-to-br from-pink-500 via-pink-600 to-rose-800 dark:from-pink-950 dark:via-rose-950 dark:to-slate-900 border-2 border-pink-400/50 dark:border-pink-500/40 text-white shadow-lg shadow-pink-500/25 hover:shadow-xl",
              income: "bg-gradient-to-br from-emerald-500 via-emerald-600 to-teal-800 dark:from-emerald-950 dark:via-teal-950 dark:to-slate-900 border-2 border-emerald-400/50 dark:border-emerald-500/40 text-white shadow-lg shadow-emerald-500/25 hover:shadow-xl",
              expense: "bg-gradient-to-br from-rose-500 via-rose-600 to-red-800 dark:from-rose-950 dark:via-rose-900 dark:to-slate-900 border-2 border-rose-400/50 dark:border-rose-500/40 text-white shadow-lg shadow-rose-500/25 hover:shadow-xl",
              badge: "bg-white/20 text-white border border-white/30"
            };
          } else if (colorTheme === "orange") {
            return {
              debt: "bg-gradient-to-br from-amber-500 via-amber-600 to-orange-800 dark:from-amber-950 dark:via-orange-950 dark:to-slate-900 border-2 border-amber-400/50 dark:border-amber-500/40 text-white shadow-lg shadow-amber-500/25 hover:shadow-xl",
              income: "bg-gradient-to-br from-emerald-500 via-emerald-600 to-teal-800 dark:from-emerald-950 dark:via-teal-950 dark:to-slate-900 border-2 border-emerald-400/50 dark:border-emerald-500/40 text-white shadow-lg shadow-emerald-500/25 hover:shadow-xl",
              expense: "bg-gradient-to-br from-rose-500 via-rose-600 to-red-800 dark:from-rose-950 dark:via-rose-900 dark:to-slate-900 border-2 border-rose-400/50 dark:border-rose-500/40 text-white shadow-lg shadow-rose-500/25 hover:shadow-xl",
              badge: "bg-white/20 text-white border border-white/30"
            };
          } else if (colorTheme === "cyan") {
            return {
              debt: "bg-gradient-to-br from-cyan-500 via-cyan-600 to-teal-800 dark:from-cyan-950 dark:via-teal-950 dark:to-slate-900 border-2 border-cyan-400/50 dark:border-cyan-500/40 text-white shadow-lg shadow-cyan-500/25 hover:shadow-xl",
              income: "bg-gradient-to-br from-emerald-500 via-emerald-600 to-teal-800 dark:from-emerald-950 dark:via-teal-950 dark:to-slate-900 border-2 border-emerald-400/50 dark:border-emerald-500/40 text-white shadow-lg shadow-emerald-500/25 hover:shadow-xl",
              expense: "bg-gradient-to-br from-rose-500 via-rose-600 to-red-800 dark:from-rose-950 dark:via-rose-900 dark:to-slate-900 border-2 border-rose-400/50 dark:border-rose-500/40 text-white shadow-lg shadow-rose-500/25 hover:shadow-xl",
              badge: "bg-white/20 text-white border border-white/30"
            };
          } else if (colorTheme === "coral") {
            return {
              debt: "bg-gradient-to-br from-rose-500 via-rose-600 to-red-800 dark:from-rose-950 dark:via-rose-900 dark:to-slate-900 border-2 border-rose-400/50 dark:border-rose-500/40 text-white shadow-lg shadow-rose-500/25 hover:shadow-xl",
              income: "bg-gradient-to-br from-emerald-500 via-emerald-600 to-teal-800 dark:from-emerald-950 dark:via-teal-950 dark:to-slate-900 border-2 border-emerald-400/50 dark:border-emerald-500/40 text-white shadow-lg shadow-emerald-500/25 hover:shadow-xl",
              expense: "bg-gradient-to-br from-rose-500 via-rose-600 to-red-800 dark:from-rose-950 dark:via-rose-900 dark:to-slate-900 border-2 border-rose-400/50 dark:border-rose-500/40 text-white shadow-lg shadow-rose-500/25 hover:shadow-xl",
              badge: "bg-white/20 text-white border border-white/30"
            };
          } else if (colorTheme === "yellow") {
            return {
              debt: "bg-gradient-to-br from-yellow-500 via-amber-500 to-yellow-700 dark:from-yellow-950 dark:via-amber-950 dark:to-slate-900 border-2 border-yellow-400/60 dark:border-yellow-500/45 text-white shadow-lg shadow-yellow-500/25 hover:shadow-xl",
              income: "bg-gradient-to-br from-emerald-500 via-emerald-600 to-teal-800 dark:from-emerald-950 dark:via-teal-950 dark:to-slate-900 border-2 border-emerald-400/50 dark:border-emerald-500/40 text-white shadow-lg shadow-emerald-500/25 hover:shadow-xl",
              expense: "bg-gradient-to-br from-rose-500 via-rose-600 to-red-800 dark:from-rose-950 dark:via-rose-900 dark:to-slate-900 border-2 border-rose-400/50 dark:border-rose-500/40 text-white shadow-lg shadow-rose-500/25 hover:shadow-xl",
              badge: "bg-white/20 text-white border border-white/30"
            };
          } else if (colorTheme === "copper") {
            return {
              debt: "bg-gradient-to-br from-[#C2612B] via-[#A64D1F] to-[#6E3319] dark:from-[#431e0d] dark:via-[#2e150a] dark:to-slate-900 border-2 border-orange-400/50 dark:border-orange-600/45 text-white shadow-lg shadow-orange-700/25 hover:shadow-xl",
              income: "bg-gradient-to-br from-emerald-500 via-emerald-600 to-teal-800 dark:from-emerald-950 dark:via-teal-950 dark:to-slate-900 border-2 border-emerald-400/50 dark:border-emerald-500/40 text-white shadow-lg shadow-emerald-500/25 hover:shadow-xl",
              expense: "bg-gradient-to-br from-rose-500 via-rose-600 to-red-800 dark:from-rose-950 dark:via-rose-900 dark:to-slate-900 border-2 border-rose-400/50 dark:border-rose-500/40 text-white shadow-lg shadow-rose-500/25 hover:shadow-xl",
              badge: "bg-white/20 text-white border border-white/30"
            };
          } else if (colorTheme === "slate") {
            return {
              debt: "bg-gradient-to-br from-slate-500 via-slate-600 to-slate-800 dark:from-slate-800 dark:via-slate-900 dark:to-slate-950 border-2 border-slate-400/50 dark:border-slate-500/45 text-white shadow-lg shadow-slate-500/25 hover:shadow-xl",
              income: "bg-gradient-to-br from-emerald-500 via-emerald-600 to-teal-800 dark:from-emerald-950 dark:via-teal-950 dark:to-slate-900 border-2 border-emerald-400/50 dark:border-emerald-500/40 text-white shadow-lg shadow-emerald-500/25 hover:shadow-xl",
              expense: "bg-gradient-to-br from-rose-500 via-rose-600 to-red-800 dark:from-rose-950 dark:via-rose-900 dark:to-slate-900 border-2 border-rose-400/50 dark:border-rose-500/40 text-white shadow-lg shadow-rose-500/25 hover:shadow-xl",
              badge: "bg-white/20 text-white border border-white/30"
            };
          } else if (colorTheme === "sunset") {
            return {
              debt: "bg-gradient-to-br from-orange-500 via-rose-500 to-pink-700 dark:from-orange-950 dark:via-pink-950 dark:to-slate-900 border-2 border-orange-400/55 dark:border-pink-500/45 text-white shadow-lg shadow-pink-500/25 hover:shadow-xl",
              income: "bg-gradient-to-br from-emerald-500 via-emerald-600 to-teal-800 dark:from-emerald-950 dark:via-teal-950 dark:to-slate-900 border-2 border-emerald-400/50 dark:border-emerald-500/40 text-white shadow-lg shadow-emerald-500/25 hover:shadow-xl",
              expense: "bg-gradient-to-br from-rose-500 via-rose-600 to-red-800 dark:from-rose-950 dark:via-rose-900 dark:to-slate-900 border-2 border-rose-400/50 dark:border-rose-500/40 text-white shadow-lg shadow-rose-500/25 hover:shadow-xl",
              badge: "bg-white/20 text-white border border-white/30"
            };
          } else if (colorTheme === "gold-navy") {
            return {
              debt: "bg-gradient-to-br from-blue-700 via-blue-800 to-amber-600 dark:from-[#0e204b] dark:via-slate-900 dark:to-amber-950 border-2 border-amber-400/55 dark:border-amber-500/45 text-white shadow-lg shadow-blue-700/25 hover:shadow-xl",
              income: "bg-gradient-to-br from-emerald-500 via-emerald-600 to-teal-800 dark:from-emerald-950 dark:via-teal-950 dark:to-slate-900 border-2 border-emerald-400/50 dark:border-emerald-500/40 text-white shadow-lg shadow-emerald-500/25 hover:shadow-xl",
              expense: "bg-gradient-to-br from-rose-500 via-rose-600 to-red-800 dark:from-rose-950 dark:via-rose-900 dark:to-slate-900 border-2 border-rose-400/50 dark:border-rose-500/40 text-white shadow-lg shadow-rose-500/25 hover:shadow-xl",
              badge: "bg-white/20 text-white border border-white/30"
            };
          } else if (colorTheme === "emerald-gold") {
            return {
              debt: "bg-gradient-to-br from-emerald-600 via-teal-600 to-yellow-600 dark:from-emerald-950 dark:via-slate-900 dark:to-yellow-950 border-2 border-yellow-400/55 dark:border-yellow-500/45 text-white shadow-lg shadow-emerald-600/25 hover:shadow-xl",
              income: "bg-gradient-to-br from-emerald-500 via-emerald-600 to-teal-800 dark:from-emerald-950 dark:via-teal-950 dark:to-slate-900 border-2 border-emerald-400/50 dark:border-emerald-500/40 text-white shadow-lg shadow-emerald-500/25 hover:shadow-xl",
              expense: "bg-gradient-to-br from-rose-500 via-rose-600 to-red-800 dark:from-rose-950 dark:via-rose-900 dark:to-slate-900 border-2 border-rose-400/50 dark:border-rose-500/40 text-white shadow-lg shadow-rose-500/25 hover:shadow-xl",
              badge: "bg-white/20 text-white border border-white/30"
            };
          } else if (colorTheme === "ocean-mint") {
            return {
              debt: "bg-gradient-to-br from-blue-600 via-sky-600 to-teal-600 dark:from-blue-950 dark:via-slate-900 dark:to-teal-950 border-2 border-teal-400/55 dark:border-teal-500/45 text-white shadow-lg shadow-teal-500/25 hover:shadow-xl",
              income: "bg-gradient-to-br from-emerald-500 via-emerald-600 to-teal-800 dark:from-emerald-950 dark:via-teal-950 dark:to-slate-900 border-2 border-emerald-400/50 dark:border-emerald-500/40 text-white shadow-lg shadow-emerald-500/25 hover:shadow-xl",
              expense: "bg-gradient-to-br from-rose-500 via-rose-600 to-red-800 dark:from-rose-950 dark:via-rose-900 dark:to-slate-900 border-2 border-rose-400/50 dark:border-rose-500/40 text-white shadow-lg shadow-rose-500/25 hover:shadow-xl",
              badge: "bg-white/20 text-white border border-white/30"
            };
          } else if (colorTheme === "copper-teal") {
            return {
              debt: "bg-gradient-to-br from-[#C2612B] via-[#8F4A2B] to-teal-700 dark:from-[#3d1c0d] dark:via-slate-900 dark:to-teal-950 border-2 border-teal-400/50 dark:border-orange-500/45 text-white shadow-lg shadow-teal-600/25 hover:shadow-xl",
              income: "bg-gradient-to-br from-emerald-500 via-emerald-600 to-teal-800 dark:from-emerald-950 dark:via-teal-950 dark:to-slate-900 border-2 border-emerald-400/50 dark:border-emerald-500/40 text-white shadow-lg shadow-emerald-500/25 hover:shadow-xl",
              expense: "bg-gradient-to-br from-rose-500 via-rose-600 to-red-800 dark:from-rose-950 dark:via-rose-900 dark:to-slate-900 border-2 border-rose-400/50 dark:border-rose-500/40 text-white shadow-lg shadow-rose-500/25 hover:shadow-xl",
              badge: "bg-white/20 text-white border border-white/30"
            };
          } else { // default indigo
            return {
              debt: "bg-gradient-to-br from-indigo-500 via-indigo-600 to-purple-800 dark:from-indigo-950 dark:via-purple-950 dark:to-slate-900 border-2 border-indigo-400/50 dark:border-indigo-500/40 text-white shadow-lg shadow-indigo-500/25 hover:shadow-xl",
              income: "bg-gradient-to-br from-emerald-500 via-emerald-600 to-teal-800 dark:from-emerald-950 dark:via-teal-950 dark:to-slate-900 border-2 border-emerald-400/50 dark:border-emerald-500/40 text-white shadow-lg shadow-emerald-500/25 hover:shadow-xl",
              expense: "bg-gradient-to-br from-rose-500 via-rose-600 to-red-800 dark:from-rose-950 dark:via-rose-900 dark:to-slate-900 border-2 border-rose-400/50 dark:border-rose-500/40 text-white shadow-lg shadow-rose-500/25 hover:shadow-xl",
              badge: "bg-white/20 text-white border border-white/30"
            };
          }
        };

        const customStyle = getActionStyle();

        return (
          <div className="grid grid-cols-3 gap-2 sm:gap-3 pt-1">
            {/* 1. Borç Ekle */}
            <motion.button
              type="button"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 20, delay: 0.05 }}
              whileHover={{ 
                scale: 1.025, 
                y: -2,
                boxShadow: "0 10px 16px -4px rgba(99, 102, 241, 0.25)",
                transition: { type: "spring", stiffness: 400, damping: 15 }
              }}
              whileTap={{ scale: 0.96 }}
              onClick={() => {
                localStorage.setItem("auto_open_add_debt", "true");
                onNavigate("debts");
              }}
              className={`relative overflow-hidden p-2 sm:p-2.5 rounded-xl border flex flex-col items-center justify-center text-center gap-1 sm:gap-1.5 transition-all duration-300 cursor-pointer group ${customStyle.debt}`}
              id="quick-add-debt-btn"
            >
              <motion.div 
                className="absolute inset-0 bg-white/10 rounded-xl -z-10"
                animate={{
                  scale: [1, 1.06, 1],
                  opacity: [0.2, 0.5, 0.2]
                }}
                transition={{
                  duration: 2.8,
                  repeat: Infinity,
                  ease: "easeInOut"
                }}
              />

              <motion.div 
                className={`p-1 sm:p-1.5 rounded-lg shadow-inner flex items-center justify-center shrink-0 transition-all duration-300 ${customStyle.badge}`}
                whileHover={{ 
                  scale: 1.1,
                  boxShadow: "0 0 10px rgba(255, 255, 255, 0.5)"
                }}
                transition={{ type: "spring", stiffness: 300, damping: 12 }}
              >
                <TrendingUp className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white" />
              </motion.div>

              <div className="flex flex-col space-y-0.2 z-10 w-full px-0.5">
                <span className="text-[9.5px] sm:text-[11px] font-black uppercase tracking-wider text-white truncate">
                  {!isEn ? "BORÇ EKLE" : "ADD DEBT"}
                </span>
                <span className="text-[7.5px] sm:text-[8.5px] font-bold text-white/85 leading-none truncate block">
                  {!isEn ? "Kredi & Kart" : "Loans & Credit"}
                </span>
              </div>
            </motion.button>

            {/* 2. Gelir Ekle */}
            <motion.button
              type="button"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 20, delay: 0.1 }}
              whileHover={{ 
                scale: 1.025, 
                y: -2,
                boxShadow: "0 10px 16px -4px rgba(16, 185, 129, 0.25)",
                transition: { type: "spring", stiffness: 400, damping: 15 }
              }}
              whileTap={{ scale: 0.96 }}
              onClick={() => {
                localStorage.setItem("auto_open_add_income", "true");
                onNavigate("income");
              }}
              className={`relative overflow-hidden p-2 sm:p-2.5 rounded-xl border flex flex-col items-center justify-center text-center gap-1 sm:gap-1.5 transition-all duration-300 cursor-pointer group ${customStyle.income}`}
              id="quick-add-income-btn"
            >
              <motion.div 
                className="absolute inset-0 bg-white/10 rounded-xl -z-10"
                animate={{
                  scale: [1, 1.06, 1],
                  opacity: [0.2, 0.5, 0.2]
                }}
                transition={{
                  duration: 2.8,
                  repeat: Infinity,
                  ease: "easeInOut",
                  delay: 0.3
                }}
              />
              
              <motion.div 
                className="p-1 sm:p-1.5 bg-white/20 text-white border border-white/30 rounded-lg shadow-inner flex items-center justify-center shrink-0 transition-all duration-300"
                whileHover={{ 
                  rotate: 180, 
                  scale: 1.1,
                  boxShadow: "0 0 10px rgba(255, 255, 255, 0.5)"
                }}
                transition={{ type: "spring", stiffness: 300, damping: 12 }}
              >
                <PlusCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white" />
              </motion.div>
              
              <div className="flex flex-col space-y-0.2 z-10 w-full px-0.5">
                <span className="text-[9.5px] sm:text-[11px] font-black uppercase tracking-wider text-white truncate">
                  {!isEn ? "GELİR EKLE" : "ADD INCOME"}
                </span>
                <span className="text-[7.5px] sm:text-[8.5px] font-bold text-white/85 leading-none truncate block">
                  {!isEn ? "Maaş & Ek Kazanç" : "Salary & Earns"}
                </span>
              </div>
            </motion.button>

            {/* 3. Gider Ekle */}
            <motion.button
              type="button"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 20, delay: 0.15 }}
              whileHover={{ 
                scale: 1.025, 
                y: -2,
                boxShadow: "0 10px 16px -4px rgba(239, 68, 68, 0.25)",
                transition: { type: "spring", stiffness: 400, damping: 15 }
              }}
              whileTap={{ scale: 0.96 }}
              onClick={() => {
                localStorage.setItem("auto_open_add_expense", "true");
                onNavigate("expenses");
              }}
              className={`relative overflow-hidden p-2 sm:p-2.5 rounded-xl border flex flex-col items-center justify-center text-center gap-1 sm:gap-1.5 transition-all duration-300 cursor-pointer group ${customStyle.expense}`}
              id="quick-add-expense-btn"
            >
              <motion.div 
                className="absolute inset-0 bg-white/10 rounded-xl -z-10"
                animate={{
                  scale: [1, 1.06, 1],
                  opacity: [0.2, 0.5, 0.2]
                }}
                transition={{
                  duration: 2.8,
                  repeat: Infinity,
                  ease: "easeInOut",
                  delay: 0.6
                }}
              />

              <motion.div 
                className="p-1 sm:p-1.5 bg-white/20 text-white border border-white/30 rounded-lg shadow-inner flex items-center justify-center shrink-0 transition-all duration-300"
                whileHover={{ 
                  y: -2, 
                  x: 2, 
                  scale: 1.1,
                  boxShadow: "0 0 10px rgba(255, 255, 255, 0.5)"
                }}
                transition={{ type: "spring", stiffness: 300, damping: 12 }}
              >
                <ArrowUpRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 rotate-90 text-white" />
              </motion.div>

              <div className="flex flex-col space-y-0.2 z-10 w-full px-0.5">
                <span className="text-[9.5px] sm:text-[11px] font-black uppercase tracking-wider text-white truncate">
                  {!isEn ? "GİDER EKLE" : "ADD EXPENSE"}
                </span>
                <span className="text-[7.5px] sm:text-[8.5px] font-bold text-white/85 leading-none truncate block">
                  {!isEn ? "Fatura & Market" : "Bills & Market"}
                </span>
              </div>
            </motion.button>
          </div>
        );
      })()}

      {/* 1. CARİ AY BORÇ DURUMU KARTI (ÖNCELİKLİ & BELİRGİN GÖSTERİM - Kompakt) */}
      <div className="pt-1">
        <motion.div
          whileHover={{ 
            scale: 1.008, 
            y: -1.5, 
            boxShadow: "0 15px 25px -8px rgba(99, 102, 241, 0.3)",
            borderColor: "rgba(129, 140, 248, 0.7)" 
          }}
          transition={{ type: "spring", stiffness: 300, damping: 20 }}
          className="relative overflow-hidden flex flex-col justify-between p-3 sm:p-3.5 rounded-2xl bg-gradient-to-br from-indigo-600 via-indigo-700 to-purple-800 dark:from-indigo-950 dark:via-purple-950/80 dark:to-slate-900 border-2 border-indigo-400/40 dark:border-indigo-500/40 text-white shadow-lg shadow-indigo-500/20 transition-all duration-300"
        >
          {/* Ambient luminous glow accents */}
          <div className="absolute top-0 right-0 w-36 h-36 bg-white/10 rounded-full blur-2xl pointer-events-none" />
          <div className="absolute bottom-0 left-1/3 w-28 h-28 bg-purple-400/15 rounded-full blur-xl pointer-events-none" />

          {/* Top header row */}
          <div className="flex flex-wrap items-center justify-between gap-1.5 pb-2.5 border-b border-white/20 relative z-10">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-xl bg-white/20 text-white border border-white/30 shadow-xs flex items-center justify-center">
                <CalendarDays className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <h3 className="text-xs sm:text-[13px] font-black tracking-tight text-white uppercase">
                    {!isEn ? "Cari Ay Borç Durumu" : "Current Month Debt Overview"}
                  </h3>
                  <span className="text-[8.5px] font-black px-2 py-0.2 rounded-full bg-white/20 text-white border border-white/30 shadow-xs">
                    {selectedMonth !== null && selectedYear !== null
                      ? `${monthsList[selectedMonth]} ${selectedYear}`
                      : (!isEn ? "Cari Ay / Dönem" : "Current Period")}
                  </span>
                </div>
                <p className="text-[9.5px] text-indigo-100/90 font-medium">
                  {!isEn
                    ? "Vadesi gelen borçlar, taksit yükümlülüğü ve ödeme tamamlama oranı"
                    : "Due loans, monthly installment pressure and settlement progress"}
                </p>
              </div>
            </div>
            <span className="text-[8.5px] font-black px-2 py-0.2 rounded-full bg-indigo-400/30 text-white border border-indigo-300/40">
              {selectedMonth !== null ? (!isEn ? "Filtrelenmiş Ay" : "Month Filtered") : (!isEn ? "Bu Ayın Özeti" : "Current Month")}
            </span>
          </div>

          {/* 2 Primary Stats Blocks: Bu Ayki Toplam & Bu Ay Kalan */}
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3 pt-2.5 relative z-10">
            <div className="p-2.5 sm:p-3 bg-white/15 dark:bg-[rgba(15,23,42,0.65)] rounded-xl border border-white/25 shadow-inner flex flex-col items-center justify-center text-center">
              <span className="text-[9.5px] sm:text-[10px] font-black text-indigo-100 uppercase tracking-wide">
                {!isEn ? "Bu Ayki Toplam Borç" : "Monthly Total Debt"}
              </span>
              <p className="text-sm sm:text-xl font-black font-mono text-white mt-0.5 tracking-tight drop-shadow-xs">
                <CountUpNumber value={stats.thisMonthTotalBorc} formatFn={format} />
              </p>
            </div>

            <div className="p-2.5 sm:p-3 bg-rose-500/30 dark:bg-[rgba(15,23,42,0.72)] rounded-xl border-2 border-rose-300/50 dark:border-rose-400/40 flex flex-col items-center justify-center text-center shadow-inner">
              <span className="text-[9.5px] sm:text-[10px] font-black text-rose-200 uppercase tracking-wide">
                {!isEn ? "Bu Ay Kalan Borç" : "Month Remaining"}
              </span>
              <p className="text-sm sm:text-xl font-black font-mono text-rose-100 mt-0.5 tracking-tight drop-shadow-xs">
                <CountUpNumber value={stats.thisMonthKalanBorc} formatFn={format} />
              </p>
            </div>
          </div>
          
          {/* Bottom details row */}
          <div className="flex flex-wrap items-center justify-between text-[9.5px] sm:text-[10px] font-semibold text-indigo-100 mt-2.5 pt-2 border-t border-white/15 gap-1.5 relative z-10">
            <div className="flex items-center gap-1.5">
              <span>{!isEn ? "Bu Ay Kapatılan:" : "Settled this month:"}</span>
              <span className="font-bold font-mono text-emerald-300 bg-emerald-400/20 border border-emerald-300/30 px-1.5 py-0.2 rounded-full">
                <CountUpNumber value={selectedMonth !== null ? (stats.thisMonthPaidBorc ?? 0) : (stats.thisMonthTotalBorc - stats.thisMonthKalanBorc)} formatFn={format} />
              </span>
            </div>
            <span className="text-[9px] text-indigo-200/90 font-medium">
              {!isEn ? "Cari aya ait vadesi gelen borç ve kapatılan bakiye" : "Current month maturing debt and settled balance"}
            </span>
          </div>
        </motion.div>
      </div>

      {/* 2. GENEL FİNANSAL GÖSTERGELER (Cari Ay Borç Durumu Kartının Doğrudan Altına Taşındı) */}
      <div className="space-y-2 pt-1">
        <div className="flex items-center gap-1.5 px-1">
          <div className="p-1 rounded-lg bg-indigo-600 text-white shadow-xs flex items-center justify-center">
            <TrendingUp className="w-3 h-3" />
          </div>
          <span className="text-[10.5px] font-black tracking-wider text-slate-800 dark:text-slate-100 uppercase">
            {!isEn ? "Genel Finansal Göstergeler" : "General Financial Balances"}
          </span>
          <div className="h-px bg-slate-200 dark:bg-slate-800 flex-1" />
        </div>

        {/* 6 Temel Finansal Gösterge Kartı: Gündüz ve Gece Modunda Parlak Renkli Gösterim (Kompakt) */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 sm:gap-2.5">
          {/* 1. TOPLAM BORÇ */}
          <motion.div 
            whileHover={{ y: -2, scale: 1.02 }}
            transition={{ type: "spring", stiffness: 300, damping: 20 }}
            className="p-2.5 sm:p-3 bg-gradient-to-br from-indigo-500 via-indigo-600 to-indigo-800 dark:from-indigo-950 dark:via-indigo-900 dark:to-slate-900 border-2 border-indigo-400/40 dark:border-indigo-500/40 text-white rounded-xl space-y-0.5 relative overflow-hidden group shadow-md shadow-indigo-500/20 hover:shadow-lg transition-all duration-300 flex flex-col items-center justify-center text-center min-h-[76px] sm:min-h-[84px]"
          >
            <div className="flex items-center gap-1 text-[8.5px] sm:text-[9.5px] font-bold text-indigo-100 uppercase tracking-wide">
              <Coins className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-indigo-200" />
              <span>{!isEn ? "TOPLAM BORÇ" : "TOTAL DEBT"}</span>
            </div>
            <p className="text-xs sm:text-sm font-black font-mono tracking-tight text-white">
              <CountUpNumber value={stats.totalDebt} formatFn={format} />
            </p>
          </motion.div>

          {/* 2. KİŞİ BORÇLARI TOPLAMI */}
          <motion.div 
            whileHover={{ y: -2, scale: 1.02 }}
            transition={{ type: "spring", stiffness: 300, damping: 20 }}
            onClick={() => onNavigate("contacts")}
            className="p-2.5 sm:p-3 bg-gradient-to-br from-purple-500 via-purple-600 to-purple-800 dark:from-purple-950 dark:via-purple-900 dark:to-slate-900 border-2 border-purple-400/40 dark:border-purple-500/40 text-white rounded-xl space-y-0.5 relative overflow-hidden group shadow-md shadow-purple-500/20 hover:shadow-lg transition-all duration-300 flex flex-col items-center justify-center text-center min-h-[76px] sm:min-h-[84px] cursor-pointer"
          >
            <div className="flex items-center gap-1 text-[8.5px] sm:text-[9.5px] font-bold text-purple-100 uppercase tracking-wide">
              <Users className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-purple-200" />
              <span>{!isEn ? "KİŞİ BORÇLARI" : "CONTACTS"}</span>
              <ArrowUpRight className="w-2.5 h-2.5 opacity-80 group-hover:opacity-100 group-hover:translate-x-0.5 transition" />
            </div>
            <p className="text-xs sm:text-sm font-black font-mono tracking-tight text-white">
              <CountUpNumber value={stats.contactPayablesRemaining ?? stats.contactPayablesTotal ?? 0} formatFn={format} />
            </p>
            {(stats.contactReceivablesRemaining !== undefined && stats.contactReceivablesRemaining > 0) && (
              <span className="text-[8px] font-medium text-purple-200 block truncate max-w-full">
                {!isEn ? "Alacak: " : "Recv: "}<CountUpNumber value={stats.contactReceivablesRemaining} formatFn={format} />
              </span>
            )}
          </motion.div>

          {/* 3. AYLIK GELİR */}
          <motion.div 
            whileHover={{ y: -2, scale: 1.02 }}
            transition={{ type: "spring", stiffness: 300, damping: 20 }}
            className="p-2.5 sm:p-3 bg-gradient-to-br from-emerald-500 via-emerald-600 to-teal-800 dark:from-emerald-950 dark:via-teal-950 dark:to-slate-900 border-2 border-emerald-400/40 dark:border-emerald-500/40 text-white rounded-xl space-y-0.5 relative overflow-hidden shadow-md shadow-emerald-500/20 hover:shadow-lg transition-all duration-300 flex flex-col items-center justify-center text-center min-h-[76px] sm:min-h-[84px]"
          >
            <div className="flex items-center gap-1 text-[8.5px] sm:text-[9.5px] font-bold text-emerald-100 uppercase tracking-wide">
              <PlusCircle className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-emerald-200" />
              <span>{!isEn ? "AYLIK GELİR" : "MONTHLY INCOME"}</span>
            </div>
            <p className="text-xs sm:text-sm font-black font-mono tabular-nums tracking-tight text-white">
              <CountUpNumber value={stats.totalIncome} formatFn={format} />
            </p>
            {(stats.kumbaraTotal || 0) > 0 && (
              <span className="text-[8px] font-medium text-emerald-100/95 block truncate max-w-full font-mono tabular-nums">
                {!isEn ? "Kumbara sonrası: " : "After savings: "}
                <CountUpNumber value={Math.max(0, stats.totalIncome - (stats.kumbaraTotal || 0))} formatFn={format} />
              </span>
            )}
          </motion.div>

          {/* 4. AYLIK GİDER */}
          <motion.div 
            whileHover={{ y: -2, scale: 1.02 }}
            transition={{ type: "spring", stiffness: 300, damping: 20 }}
            className="p-2.5 sm:p-3 bg-gradient-to-br from-rose-500 via-rose-600 to-red-800 dark:from-rose-950 dark:via-rose-900 dark:to-slate-900 border-2 border-rose-400/40 dark:border-rose-500/40 text-white rounded-xl space-y-0.5 relative overflow-hidden shadow-md shadow-rose-500/20 hover:shadow-lg transition-all duration-300 flex flex-col items-center justify-center text-center min-h-[76px] sm:min-h-[84px]"
          >
            <div className="flex items-center gap-1 text-[8.5px] sm:text-[9.5px] font-bold text-rose-100 uppercase tracking-wide">
              <ArrowUpRight className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-rose-200" />
              <span>{!isEn ? "AYLIK GİDER" : "MONTHLY EXPENSE"}</span>
            </div>
            <p className="text-xs sm:text-sm font-black font-mono tabular-nums tracking-tight text-white">
              <CountUpNumber value={stats.totalExpense} formatFn={format} />
            </p>
            {(stats.kumbaraTotal || 0) > 0 && (
              <span className="text-[8px] font-medium text-rose-100/95 block truncate max-w-full font-mono tabular-nums">
                {isEn ? "Savings: " : "Kumbara: "}<CountUpNumber value={stats.kumbaraTotal || 0} formatFn={format} />
              </span>
            )}
          </motion.div>

          {/* 5. BU AY ÖDENEN KISIM */}
          <motion.div 
            whileHover={{ y: -2, scale: 1.02 }}
            transition={{ type: "spring", stiffness: 300, damping: 20 }}
            className="p-2.5 sm:p-3 bg-gradient-to-br from-teal-500 via-teal-600 to-cyan-800 dark:from-teal-950 dark:via-teal-900 dark:to-slate-900 border-2 border-teal-400/40 dark:border-teal-500/40 text-white rounded-xl space-y-0.5 relative overflow-hidden group shadow-md shadow-teal-500/20 hover:shadow-lg transition-all duration-300 flex flex-col items-center justify-center text-center min-h-[76px] sm:min-h-[84px]"
          >
            <div className="flex items-center gap-1 text-[8.5px] sm:text-[9.5px] font-bold text-teal-100 uppercase tracking-wide">
              <CheckCircle2 className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-teal-200" />
              <span>
                {!isEn
                  ? (selectedMonth !== null ? "BU AY ÖDENEN" : "ÖDENEN KISIM")
                  : (selectedMonth !== null ? "REPAID MONTH" : "TOTAL REPAID")}
              </span>
            </div>
            <p className="text-xs sm:text-sm font-black font-mono tracking-tight text-white">
              <CountUpNumber value={selectedMonth !== null ? (stats.thisMonthPaidBorc ?? 0) : stats.totalPaid} formatFn={format} />
            </p>
          </motion.div>

          {/* 6. NET KALAN REZERV */}
          <motion.div 
            whileHover={{ y: -2, scale: 1.02 }}
            transition={{ type: "spring", stiffness: 300, damping: 20 }}
            className={`p-2.5 sm:p-3 text-white rounded-xl space-y-0.5 relative overflow-hidden shadow-md hover:shadow-lg transition-all duration-300 flex flex-col items-center justify-center text-center min-h-[76px] sm:min-h-[84px] ${
              stats.netIncome >= 0 
                ? "bg-gradient-to-br from-blue-500 via-blue-600 to-indigo-800 dark:from-blue-950 dark:via-blue-900 dark:to-slate-900 border-2 border-blue-400/40 shadow-blue-500/20" 
                : "bg-gradient-to-br from-amber-500 via-rose-600 to-red-800 dark:from-rose-950 dark:via-rose-900 dark:to-slate-900 border-2 border-rose-400/40 shadow-rose-500/20"
            }`}
          >
            <div className="flex items-center gap-1 text-[8.5px] sm:text-[9.5px] font-bold text-blue-100 uppercase tracking-wide">
              <Sparkles className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-amber-200 animate-pulse" />
              <span>{!isEn ? "NET KALAN" : "NET SURPLUS"}</span>
            </div>
            <p className="text-xs sm:text-sm font-black font-mono tracking-tight text-white">
              <CountUpNumber value={stats.netIncome} formatFn={format} />
            </p>
          </motion.div>
        </div>
      </div>

      {/* 3. CARİ TAKSİT & ÖDEME İLERLEMESİ KARTLARI: GÜNDÜZ VE GECE MODUNDA PARLAK RENKLİ (Kompakt) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 sm:gap-3 pt-1 items-stretch">
        {/* Card: Bu Ay Ödenecek Taksit */}
        <motion.div
          whileHover={{ 
            scale: 1.01, 
            y: -1.5, 
            boxShadow: "0 14px 25px -8px rgba(139, 92, 246, 0.3)",
            borderColor: "rgba(167, 139, 250, 0.7)" 
          }}
          transition={{ type: "spring", stiffness: 300, damping: 20 }}
          className="relative overflow-hidden flex flex-col justify-between p-3 sm:p-3.5 rounded-2xl bg-gradient-to-br from-violet-600 via-purple-700 to-indigo-900 dark:from-violet-950 dark:via-slate-900 dark:to-purple-950 border-2 border-violet-400/40 dark:border-violet-500/40 text-white shadow-lg shadow-purple-500/20 transition-all duration-300"
        >
          <div className="absolute top-0 right-0 w-28 h-28 bg-white/10 rounded-full blur-xl pointer-events-none" />
          
          <div className="flex items-center gap-2.5 relative z-10">
            <div className="p-2 bg-white/20 text-white rounded-xl flex items-center justify-center shrink-0 shadow-inner border border-white/30">
              <CalendarDays className="w-4 h-4 animate-pulse" />
            </div>
            
            <div className="flex-1 min-w-0">
              <span className="text-[10px] sm:text-[10.5px] font-black tracking-wider text-violet-100 uppercase block mb-0.5">
                {translate("Bu Ay Ödenecek Taksit")}
              </span>
              <div className="flex items-baseline gap-1.5 flex-wrap">
                <span className="text-lg sm:text-xl font-black font-mono text-white tracking-tight leading-none drop-shadow-xs">
                  <CountUpNumber value={monthlyInstallmentsDue} formatFn={format} />
                </span>
              </div>
            </div>
          </div>

          <div className="mt-3 pt-2.5 border-t border-white/15 flex items-center justify-between text-[9.5px] sm:text-[10px] font-semibold text-violet-100 relative z-10">
            <span>{translate("Aktif Ödeme Planları")}</span>
            <span className="font-bold text-white bg-white/20 border border-white/30 px-2 py-0.2 rounded-full shadow-xs text-[9px]">
              {isEn ? "Current Installment Load" : "Cari Taksit Yükümlülüğü"}
            </span>
          </div>
        </motion.div>

        {/* Card: Ödeme İlerlemesi & Bu Ay Yapılan Ödeme Adedi */}
        <motion.div
          whileHover={{ 
            scale: 1.01, 
            y: -1.5, 
            boxShadow: "0 14px 25px -8px rgba(16, 185, 129, 0.3)",
            borderColor: "rgba(52, 211, 153, 0.7)" 
          }}
          transition={{ type: "spring", stiffness: 300, damping: 20 }}
          className="relative overflow-hidden flex flex-col justify-between p-3 sm:p-3.5 rounded-2xl bg-gradient-to-br from-emerald-600 via-teal-700 to-cyan-900 dark:from-emerald-950 dark:via-slate-900 dark:to-teal-950 border-2 border-emerald-400/40 dark:border-emerald-500/40 text-white shadow-lg shadow-emerald-500/20 transition-all duration-300"
        >
          <div className="absolute top-0 right-0 w-28 h-28 bg-white/10 rounded-full blur-xl pointer-events-none" />

          <div className="flex items-center justify-between gap-2 relative z-10">
            <div className="flex items-center gap-2">
              <div className="p-2 bg-white/20 text-white rounded-xl flex items-center justify-center shrink-0 border border-white/30 shadow-inner">
                <ClipboardCheck className="w-4 h-4" />
              </div>
              <div>
                <span className="text-[10px] sm:text-[10.5px] font-black tracking-wider text-emerald-100 uppercase block leading-none">
                  {translate("Ödeme İlerlemesi")}
                </span>
                <span className="text-[9px] font-bold text-emerald-200 mt-0.5 block">
                  {monthlyPaymentsCount} {translate("Adet Ödeme Belgelendi")}
                </span>
              </div>
            </div>
            
            <span className="px-2 py-0.5 bg-white/20 border border-white/30 text-white text-[11px] font-black rounded-lg font-mono shadow-xs">
              %{paymentProgress.toFixed(1)}
            </span>
          </div>

          <div className="mt-4 space-y-1.5 relative z-10">
            <div className="w-full bg-black/25 dark:bg-slate-900/70 h-3 rounded-full overflow-hidden flex shadow-inner relative border border-white/15">
              <motion.div
                className="h-full bg-gradient-to-r from-emerald-300 via-teal-200 to-cyan-200 rounded-full shadow-sm"
                initial={{ width: 0 }}
                animate={{ width: `${Math.min(paymentProgress, 100)}%` }}
                transition={{ duration: 1.5, ease: "easeOut" }}
              />
            </div>
            <div className="flex items-center justify-between text-[9.5px] text-emerald-100 font-medium">
              <span><CountUpNumber value={stats.totalPaid} formatFn={format} /> {!isEn ? "kapatıldı" : "settled"}</span>
              <span className="font-bold text-white drop-shadow-xs">{isEn ? "Goal:" : "Hedef:"} <CountUpNumber value={stats.totalDebt} formatFn={format} /></span>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Sponsor / Google AdMob Banner section for free tier & visitors - Placed above AI & Alarms section */}
      {showAds && (
        <AdMobBanner
          unitType="banner"
          onUpgradeClick={onUpgradeClick}
          upgradeLabel={isEn ? "💎 GO PRO" : "💎 PRO'YA GEÇ"}
          className="pt-2.5 pb-1"
        />
      )}

      {/* Bütçe Hedefi Belirleme ve Kontrol Paneli */}
      {(() => {
        const totalExpense = stats.totalExpense;
        const isOverGoal = totalExpense > budgetGoal;
        const expensePercentage = budgetGoal > 0 ? (totalExpense / budgetGoal) * 100 : 0;
        const isCloseToGoal = !isOverGoal && expensePercentage >= 85;

        return (
          <motion.div
            layout
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            className={`p-6 rounded-3xl border transition-all duration-500 overflow-hidden relative shadow-sm ${
              isOverGoal
                ? "bg-rose-50/70 dark:bg-rose-950/20 border-rose-300 dark:border-rose-900/60 shadow-[0_0_20px_rgba(239,68,68,0.12)]"
                : isCloseToGoal
                ? "bg-amber-50/70 dark:bg-amber-950/20 border-amber-400 dark:border-amber-900/60 shadow-[0_0_15px_rgba(245,158,11,0.08)]"
                : "bg-white dark:bg-slate-800 border-slate-200/50 dark:border-slate-700/50"
            }`}
          >
            {/* Dynamic danger/warning heartbeat pulse border overlay */}
            {(isOverGoal || isCloseToGoal) && (
              <motion.div
                className="absolute inset-0 pointer-events-none rounded-3xl border-2 z-20"
                animate={{
                  borderColor: isOverGoal
                    ? ["rgba(239,68,68,0.15)", "rgba(239,68,68,0.75)", "rgba(239,68,68,0.15)"]
                    : ["rgba(245,158,11,0.15)", "rgba(245,158,11,0.6)", "rgba(245,158,11,0.15)"],
                  boxShadow: isOverGoal
                    ? [
                        "inset 0 0 8px rgba(239,68,68,0.05)",
                        "inset 0 0 22px rgba(239,68,68,0.22)",
                        "inset 0 0 8px rgba(239,68,68,0.05)"
                      ]
                    : [
                        "inset 0 0 6px rgba(245,158,11,0.02)",
                        "inset 0 0 18px rgba(245,158,11,0.16)",
                        "inset 0 0 6px rgba(245,158,11,0.02)"
                      ]
                }}
                transition={{
                  repeat: Infinity,
                  duration: 2,
                  ease: "easeInOut"
                }}
              />
            )}

            {/* Ambient dynamic micro-glow */}
            <div
              className="absolute -right-12 -top-12 w-32 h-32 rounded-full blur-3xl opacity-10 dark:opacity-20 transition-all duration-500"
              style={{
                backgroundColor: isOverGoal ? "#ef4444" : isCloseToGoal ? "#f59e0b" : "#10b981",
              }}
            />

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-700/40 relative z-10">
              <div className="flex items-center gap-3">
                <div className={`p-2.5 rounded-2xl relative ${
                  isOverGoal
                    ? "bg-rose-100 dark:bg-rose-900/40 text-rose-600 dark:text-rose-400"
                    : isCloseToGoal
                    ? "bg-amber-100 dark:bg-amber-900/40 text-amber-600 dark:text-amber-400"
                    : "bg-emerald-100 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400"
                }`}>
                  {/* Expanding echo ripple rings */}
                  {(isOverGoal || isCloseToGoal) && (
                    <motion.span
                      className={`absolute inset-0 rounded-2xl ${
                        isOverGoal ? "bg-rose-400/30" : "bg-amber-400/30"
                      }`}
                      animate={{ scale: [1, 1.4, 1], opacity: [0.65, 0, 0.65] }}
                      transition={{
                        repeat: Infinity,
                        duration: 1.8,
                        ease: "easeOut"
                      }}
                    />
                  )}
                  <Coins className="w-5 h-5 relative z-10" />
                </div>
                <div>
                  <h4 className="text-sm font-black text-slate-800 dark:text-slate-100 leading-tight flex flex-wrap items-center gap-2">
                    {isEn ? "Monthly Budget Goal Planner" : "Aylık Bütçe Hedefi Planlayıcı"}
                    {isOverGoal && (
                      <motion.span
                        animate={{ scale: [1, 1.05, 1] }}
                        transition={{ repeat: Infinity, duration: 1.5, ease: "easeInOut" }}
                        className="px-2 py-0.5 text-[9px] font-black tracking-wider bg-rose-600 text-white rounded-full uppercase shadow-[0_0_10px_rgba(239,68,68,0.45)] select-none shrink-0"
                      >
                        {isEn ? "LIMIT EXCEEDED! 🚨" : "LİMİT AŞILDI! 🚨"}
                      </motion.span>
                    )}
                    {isCloseToGoal && (
                      <motion.span
                        animate={{ scale: [1, 1.03, 1] }}
                        transition={{ repeat: Infinity, duration: 1.5, ease: "easeInOut" }}
                        className="px-2 py-0.5 text-[9px] font-black tracking-wider bg-amber-500 text-slate-950 rounded-full uppercase shadow-[0_0_8px_rgba(245,158,11,0.35)] select-none shrink-0"
                      >
                        {isEn ? "ALMOST THERE! ⚠️" : "YAKLAŞILDI! ⚠️"}
                      </motion.span>
                    )}
                  </h4>
                  <p className="text-[10px] text-slate-600 dark:text-slate-300 font-extrabold tracking-wider uppercase pt-0.5">
                    {isEn ? "Financial Expense Limit Tracker" : "Mali Gider Limit Takip Sistemi"}
                  </p>
                </div>
              </div>

              {/* Goal Input Controls / Display */}
              <div className="flex items-center gap-2 shrink-0">
                {isEditingGoal ? (
                  <div className="flex items-center gap-1 bg-slate-50 dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-700/60 shadow-inner">
                    <span className="text-xs text-indigo-500 font-bold pl-2">{currencySymbol}</span>
                    <input
                      type="number"
                      value={goalInput}
                      onChange={(e) => setGoalInput(e.target.value)}
                      className="w-24 bg-transparent border-none text-xs text-slate-800 dark:text-slate-200 font-bold font-mono outline-hidden px-1 py-1"
                      placeholder={isEn ? "Target budget" : "Hedef bütçe"}
                      autoFocus
                    />
                    <button
                      onClick={handleSaveGoal}
                      className="p-1.5 bg-emerald-500 hover:bg-emerald-600 text-white rounded-lg transition active:scale-95 shrink-0 cursor-pointer"
                      title={isEn ? "Save" : "Kaydet"}
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => {
                        setIsEditingGoal(false);
                        const curRate = rates[activeCurrency] || 1;
                        setGoalInput(Number((budgetGoal / curRate).toFixed(2)).toString());
                      }}
                      className="p-1.5 bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-400 rounded-lg transition active:scale-95 shrink-0 cursor-pointer"
                      title={isEn ? "Cancel" : "İptal"}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <p className="text-xs text-slate-700 dark:text-slate-300 font-bold">
                      {isEn ? "Target Goal:" : "Belirlenen Hedef:"} <span className="font-extrabold text-slate-900 dark:text-white font-mono">{format(budgetGoal)}</span>
                    </p>
                    <button
                      onClick={() => {
                        const curRate = rates[activeCurrency] || 1;
                        setGoalInput(Number((budgetGoal / curRate).toFixed(2)).toString());
                        setIsEditingGoal(true);
                      }}
                      className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-700/60 text-slate-500 dark:text-slate-400 rounded-xl transition cursor-pointer"
                      title={isEn ? "Edit Goal" : "Hedefi Düzenle"}
                    >
                      <Edit className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Visual Progress and Numerical Breakdowns */}
            <div className="grid md:grid-cols-12 gap-6 pt-5 relative z-10 font-sans">
              {/* Detailed Numbers */}
              <div className="md:col-span-5 space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-3 bg-slate-50/50 dark:bg-slate-900/30 rounded-2xl border border-slate-100 dark:border-slate-800/40">
                    <span className="text-[9px] font-black tracking-widest text-slate-600 dark:text-slate-300 uppercase block">
                      {isEn ? "TOTAL EXPENSE" : "TOPLAM GİDER"}
                    </span>
                    <span className="text-sm font-black text-rose-600 dark:text-rose-400 font-mono leading-none block mt-1.5">
                      {format(totalExpense)}
                    </span>
                  </div>

                  <div className="p-3 bg-slate-50/50 dark:bg-slate-900/30 rounded-2xl border border-slate-100 dark:border-slate-800/40">
                    <span className="text-[9px] font-black tracking-widest text-slate-600 dark:text-slate-300 uppercase block">
                      {isEn ? "BUDGET GOAL" : "BÜTÇE HEDEFİ"}
                    </span>
                    <span className="text-sm font-black text-slate-700 dark:text-slate-300 font-mono leading-none block mt-1.5">
                      {format(budgetGoal)}
                    </span>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-linear-to-r from-slate-50/70 to-slate-100/30 dark:from-slate-900/40 dark:to-slate-900/10 border border-slate-100/80 dark:border-slate-800/60">
                  <p className="text-[10px] text-slate-600 dark:text-slate-300 font-extrabold tracking-wider uppercase">
                    {isEn ? "SPENDING / LIMIT STATUS" : "HARCAMA / LİMİT DURUMU"}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 font-semibold pt-1.5 leading-relaxed">
                    {isEn ? (
                      <>You have spent <span className="font-extrabold text-indigo-500 dark:text-indigo-400">{expensePercentage.toFixed(1)}%</span> of your total budget.</>
                    ) : (
                      <>Toplam bütçenizin <span className="font-extrabold text-indigo-500 dark:text-indigo-400">%{expensePercentage.toFixed(1)}</span> kadarını harcadınız.</>
                    )}
                  </p>
                </div>
              </div>

              {/* Progress Slider Bar and Warnings */}
              <div className="md:col-span-7 flex flex-col justify-center space-y-4">
                <div className="space-y-2">
                  <div className="flex justify-between text-xs font-bold text-slate-400 dark:text-slate-500">
                    <span>{isEn ? "Expense Progress" : "Gider İlerlemesi"}</span>
                    <span className={isOverGoal ? "text-rose-500 font-black" : isCloseToGoal ? "text-amber-500 font-black" : "text-emerald-500 font-black"}>
                      {isEn ? `${expensePercentage.toFixed(1)}%` : `%${expensePercentage.toFixed(1)}`}
                    </span>
                  </div>

                  <div className="w-full bg-slate-100 dark:bg-slate-700/50 h-3.5 rounded-full overflow-hidden flex shadow-inner">
                    <motion.div
                      layout
                      initial={{ width: 0 }}
                      animate={
                        isOverGoal
                          ? {
                              width: `${Math.min(expensePercentage, 100)}%`,
                              opacity: [0.8, 1, 0.8]
                            }
                          : isCloseToGoal
                          ? {
                              width: `${Math.min(expensePercentage, 100)}%`,
                              opacity: [0.9, 1, 0.9]
                            }
                          : { width: `${Math.min(expensePercentage, 100)}%` }
                      }
                      transition={
                        (isOverGoal || isCloseToGoal)
                          ? {
                              width: { duration: 0.8, ease: "easeOut" },
                              opacity: { repeat: Infinity, duration: 1.6, ease: "easeInOut" }
                            }
                          : { duration: 0.8, ease: "easeOut" }
                      }
                      className={`h-full rounded-full ${
                        isOverGoal
                          ? "bg-gradient-to-r from-red-600 to-rose-500 shadow-[0_0_10px_rgba(239,68,68,0.5)]"
                          : isCloseToGoal
                          ? "bg-gradient-to-r from-amber-500 to-amber-400 shadow-[0_0_8px_rgba(245,158,11,0.4)]"
                          : "bg-gradient-to-r from-emerald-500 to-teal-400"
                      }`}
                    />
                  </div>
                </div>

                {/* Alarm Status Block */}
                {isOverGoal ? (
                  <motion.div
                    initial={{ scale: 0.98, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="p-3.5 bg-rose-500/10 dark:bg-rose-950/30 border border-rose-200/40 dark:border-rose-900/40 rounded-2xl flex items-start gap-3"
                  >
                    <ShieldAlert className="w-5 h-5 text-rose-500 shrink-0 mt-0.5 animate-bounce" />
                    <div>
                      <p className="text-xs font-black text-rose-700 dark:text-rose-400">
                        {isEn ? "Budget Overrun Warning!" : "Bütçe Aşımı Uyarısı!"}
                      </p>
                      <p className="text-[10px] text-rose-600/90 dark:text-rose-300 font-medium leading-relaxed pt-0.5">
                        {isEn ? (
                          <>You exceeded your monthly spending limit by <span className="font-extrabold font-mono text-xs">{format(totalExpense - budgetGoal)}</span>. Consider taking saving measures.</>
                        ) : (
                          <>Aylık harcama limitinizi <span className="font-extrabold font-mono text-xs">{format(totalExpense - budgetGoal)}</span> geçtiniz. Tasarruf tedbirleri almanız gerekebilir.</>
                        )}
                      </p>
                    </div>
                  </motion.div>
                ) : isCloseToGoal ? (
                  <motion.div
                    initial={{ scale: 0.98, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="p-3.5 bg-amber-500/10 dark:bg-amber-950/30 border border-amber-200/40 dark:border-amber-900/40 rounded-2xl flex items-start gap-3"
                  >
                    <Bell className="w-5 h-5 text-amber-500 shrink-0 mt-0.5 animate-pulse" />
                    <div>
                      <p className="text-xs font-black text-amber-700 dark:text-amber-400">
                        {isEn ? "Approaching Critical Limit" : "Kritik Sınıra Yaklaştınız"}
                      </p>
                      <p className="text-[10px] text-amber-600/90 dark:text-amber-300 font-medium leading-relaxed pt-0.5">
                        {isEn
                          ? `Your expense ratio is critical (${expensePercentage.toFixed(1)}%). Consider deferring non-essential spending to stay within your target.`
                          : `Giderlerinizin oranı kritiktir (%${expensePercentage.toFixed(1)}). Hedefinizin aşılmaması için zorunlu olmayan yeni harcamalarınızı erteleyebilirsiniz.`}
                      </p>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    initial={{ scale: 0.98, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="p-3.5 bg-emerald-500/10 dark:bg-emerald-950/30 border border-emerald-200/40 dark:border-emerald-900/40 rounded-2xl flex items-start gap-3"
                  >
                    <Award className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-black text-emerald-700 dark:text-emerald-400">
                        {isEn ? "Your Budget Is Balanced" : "Bütçeniz Dengede"}
                      </p>
                      <p className="text-[10px] text-emerald-600/90 dark:text-emerald-300 font-medium leading-relaxed pt-0.5">
                        {isEn
                          ? "Your expenses are within normal limits. Monthly spending remains safely below your budget goal."
                          : "Giderleriniz normal değerlerdedir. Aylık harcamalarınız belirlediğiniz hedef bütçenin güvenli sınırları altında seyrediyor."}
                      </p>
                    </div>
                  </motion.div>
                )}
              </div>
            </div>
          </motion.div>
        );
      })()}

      {/* Visual Analytics Sections Grid */}
      <div className="grid gap-6 md:grid-cols-2">
        {/* Paid vs Remaining doughnut */}
        <div className="p-4 bg-white dark:bg-slate-800 rounded-3xl border border-slate-200/40 dark:border-slate-700/50 shadow-sm flex flex-col justify-between">
          <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wide text-center mb-2">
            {isEn ? "Paid / Remaining Debt Split" : "Ödenen / Kalan Borç Dağılımı"}
          </h4>
          <div className="flex-1 flex items-center justify-center">
            <DoughnutChart data={paidRemainingData} />
          </div>
        </div>

        {/* Line curves chart trend */}
        <div className="p-5 bg-white dark:bg-slate-800 rounded-3xl border border-slate-200/40 dark:border-slate-700/50 shadow-sm space-y-4 flex flex-col justify-between">
          <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wide">
            {isEn ? "6-Month Projected Debt Trend" : "6 Aylık Tahmini Borç Eğilimi"}
          </h4>
          <div className="flex-grow">
            <LineChart labels={trendLabels} values={trendValues} lineColor="#3b82f6" />
          </div>
        </div>
      </div>

      {/* İkinci Sponsor Reklamı - Alt Kısmı İçin Google AdMob Native Card */}
      {showAds && (
        <AdMobBanner
          unitType="native"
          onUpgradeClick={onUpgradeClick}
          className="mt-6"
        />
      )}
    </div>
  );
});
