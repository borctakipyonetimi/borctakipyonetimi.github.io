/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useMemo } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "motion/react";
import { 
  Plus, 
  X, 
  TrendingUp, 
  TrendingDown, 
  CreditCard, 
  Calendar, 
  Tag, 
  Wallet, 
  Bell, 
  Sparkles,
  CheckCircle2,
  ShieldCheck
} from "lucide-react";
import { Debt, Expense, Income, KumbaraEntry, KumbaraType } from "../types";
import { detectProviderFromName } from "../data/providers";
import { KumbaraLogo } from "./KumbaraLogo";
import { useMascotPerch } from "../utils/mascotPerch";
import {
  CategoryTileGrid,
  QuickAmountChips,
  INCOME_CATEGORY_PRESETS,
  localizeIncomePreset,
  localizeExpenseCategoryName,
  loadCustomIncomeCategories,
  saveCustomIncomeCategory,
  buildCustomIncomeTile,
  type StoredCustomIncomeCat,
  getExpenseTileVisual
} from "./CategoryTileGrid";
import { useLanguage } from "../context/LanguageContext";
import { useCurrency } from "../utils/CurrencyContext";

interface FloatingQuickAddProps {
  onSaveIncome?: (income: Partial<Income>) => void;
  onSaveExpense?: (expense: Partial<Expense>) => void;
  onSaveDebt?: (debt: Partial<Debt>, createAlarm?: boolean) => void;
  onSaveKumbara?: (entry: Partial<KumbaraEntry>) => void;
  canAccessKumbara?: boolean;
  onRequestKumbaraAccess?: (onSuccess: () => void) => void;
  onNavigateTab?: (tab: string) => void;
  triggerToast?: (msg: string) => void;
}

export const FloatingQuickAdd: React.FC<FloatingQuickAddProps> = ({
  onSaveIncome,
  onSaveExpense,
  onSaveDebt,
  onSaveKumbara,
  canAccessKumbara = true,
  onRequestKumbaraAccess,
  onNavigateTab,
  triggerToast,
}) => {
  const { language } = useLanguage();
  const { currencySymbol } = useCurrency();
  const isEn = language === "en";
  const [isOpen, setIsOpen] = useState(false);
  const [activeModal, setActiveModal] = useState<"income" | "expense" | "debt" | "kumbara" | null>(null);
  const quickModalCardRef = useRef<HTMLDivElement | null>(null);
  useMascotPerch(Boolean(activeModal), quickModalCardRef);

  // Income Form State
  const [incomeName, setIncomeName] = useState("");
  const [incomeAmount, setIncomeAmount] = useState("");
  const [incomeDate, setIncomeDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [incomeRecurring, setIncomeRecurring] = useState(false);
  const [selectedIncomePresetId, setSelectedIncomePresetId] = useState<string | null>(null);
  const [customIncomeCats, setCustomIncomeCats] = useState<StoredCustomIncomeCat[]>(() => loadCustomIncomeCategories());
  const [isAddingCustomIncomeCat, setIsAddingCustomIncomeCat] = useState(false);
  const [customIncomeCatInput, setCustomIncomeCatInput] = useState("");

  // Expense Form State
  const [expenseDesc, setExpenseDesc] = useState("");
  const [expenseAmount, setExpenseAmount] = useState("");
  const [expenseCategory, setExpenseCategory] = useState("Market & Mutfak");
  const [expenseMethod, setExpenseMethod] = useState("Kredi Kartı");
  const [expenseDate, setExpenseDate] = useState(() => new Date().toISOString().slice(0, 10));

  // Debt Form State
  const [debtName, setDebtName] = useState("");
  const [debtAmount, setDebtAmount] = useState("");
  const [debtCategory, setDebtCategory] = useState("Kredi Kartı");
  const [debtDueDate, setDebtDueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [debtAlarm, setDebtAlarm] = useState(false);

  // Kumbara Form State
  const [kumbaraName, setKumbaraName] = useState("");
  const [kumbaraType, setKumbaraType] = useState<KumbaraType>("birikim");
  const [kumbaraAmount, setKumbaraAmount] = useState("");
  const [kumbaraDate, setKumbaraDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [kumbaraNote, setKumbaraNote] = useState("");
  const [kumbaraError, setKumbaraError] = useState<string | null>(null);

  // Reset form helper
  const resetForms = () => {
    setIncomeName("");
    setIncomeAmount("");
    setIncomeDate(new Date().toISOString().slice(0, 10));
    setIncomeRecurring(false);
    setSelectedIncomePresetId(null);
    setIsAddingCustomIncomeCat(false);
    setCustomIncomeCatInput("");

    setExpenseDesc("");
    setExpenseAmount("");
    setExpenseCategory("Market & Mutfak");
    setExpenseMethod("Kredi Kartı");
    setExpenseDate(new Date().toISOString().slice(0, 10));

    setDebtName("");
    setDebtAmount("");
    setDebtCategory("Kredi Kartı");
    setDebtDueDate(new Date().toISOString().slice(0, 10));
    setDebtAlarm(false);

    setKumbaraName("");
    setKumbaraType("birikim");
    setKumbaraAmount("");
    setKumbaraDate(new Date().toISOString().slice(0, 10));
    setKumbaraNote("");
    setKumbaraError(null);
  };

  const handleOpenAction = (type: "income" | "expense" | "debt" | "kumbara") => {
    if (type === "kumbara" && !canAccessKumbara) {
      setIsOpen(false);
      if (onRequestKumbaraAccess) {
        onRequestKumbaraAccess(() => {
          resetForms();
          setActiveModal("kumbara");
        });
      }
      return;
    }
    resetForms();
    setIsOpen(false);
    setActiveModal(type);
  };

  const handleCloseModal = () => {
    setActiveModal(null);
    resetForms();
  };

  // Submit Income
  const handleSubmitIncome = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAmount = parseFloat(incomeAmount.replace(",", "."));
    if (!incomeName.trim()) {
      alert(isEn ? "Please enter an income title." : "Lütfen gelir adını giriniz.");
      return;
    }
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      alert(isEn ? "Please enter a valid amount." : "Lütfen geçerli bir tutar giriniz.");
      return;
    }

    if (onSaveIncome) {
      onSaveIncome({
        name: incomeName.trim(),
        amount: parsedAmount,
        date: incomeDate || new Date().toISOString().slice(0, 10),
        isRecurring: incomeRecurring,
      });
      triggerToast?.(isEn ? `💰 "${incomeName.trim()}" income saved!` : `💰 "${incomeName.trim()}" geliri başarıyla kaydedildi!`);
    }
    handleCloseModal();
  };

  // Submit Expense
  const handleSubmitExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAmount = parseFloat(expenseAmount.replace(",", "."));
    if (!expenseDesc.trim()) {
      alert(isEn ? "Please enter an expense description." : "Lütfen harcama açıklamasını giriniz.");
      return;
    }
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      alert(isEn ? "Please enter a valid amount." : "Lütfen geçerli bir tutar giriniz.");
      return;
    }

    if (onSaveExpense) {
      onSaveExpense({
        description: expenseDesc.trim(),
        amount: parsedAmount,
        category: expenseCategory,
        date: expenseDate || new Date().toISOString().slice(0, 10),
        paymentMethod: expenseMethod,
      });
      triggerToast?.(isEn ? `🛒 "${expenseDesc.trim()}" expense added!` : `🛒 "${expenseDesc.trim()}" gideri başarıyla eklendi!`);
    }
    handleCloseModal();
  };

  // Submit Debt
  const handleSubmitDebt = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAmount = parseFloat(debtAmount.replace(",", "."));
    if (!debtName.trim()) {
      alert(isEn ? "Please enter a debt name." : "Lütfen borç adını giriniz.");
      return;
    }
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      alert(isEn ? "Please enter a valid debt amount." : "Lütfen geçerli bir borç tutarı giriniz.");
      return;
    }

    if (onSaveDebt) {
      const detected = detectProviderFromName(debtName.trim(), debtCategory);
      onSaveDebt(
        {
          name: debtName.trim(),
          amount: parsedAmount,
          paid: 0,
          category: debtCategory,
          dueDate: debtDueDate || new Date().toISOString().slice(0, 10),
          providerId: detected ? detected.id : null,
        },
        debtAlarm
      );
      triggerToast?.(isEn ? `💳 "${debtName.trim()}" debt added!` : `💳 "${debtName.trim()}" borcu başarıyla eklendi!`);
    }
    handleCloseModal();
  };

  // Submit Kumbara
  const handleSubmitKumbara = (e: React.FormEvent) => {
    e.preventDefault();
    setKumbaraError(null);
    const parsedAmount = parseFloat(kumbaraAmount.replace(",", "."));
    if (!kumbaraName.trim()) {
      setKumbaraError(isEn ? "Please enter a piggy bank name." : "Lütfen kumbara ismini giriniz.");
      return;
    }
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      setKumbaraError(isEn ? "Please enter a valid amount greater than zero." : "Lütfen sıfırdan büyük geçerli bir tutar giriniz.");
      return;
    }

    if (onSaveKumbara) {
      onSaveKumbara({
        name: kumbaraName.trim(),
        type: kumbaraType,
        amount: parsedAmount,
        date: kumbaraDate || new Date().toISOString().slice(0, 10),
        note: kumbaraNote.trim() || undefined,
      });
    }
    handleCloseModal();
  };

  const expenseCategories: Array<{ value: string; label: string }> = [
    { value: "Market & Mutfak", label: "Market" },
    { value: "Kira & Aidat", label: "Kira" },
    { value: "Faturalar", label: "Fatura" },
    { value: "Ulaşım & Yakıt", label: "Ulaşım" },
    { value: "Yemek & Kafe", label: "Yemek" },
    { value: "Abonelikler", label: "Abonelik" },
    { value: "Eğlence & Sosyal", label: "Eğlence" },
    { value: "Sağlık", label: "Sağlık" },
    { value: "Giyim", label: "Giyim" },
    { value: "Eğitim", label: "Eğitim" },
    { value: "Kişisel Bakım", label: "Bakım" },
    { value: "Bağış", label: "Bağış" },
    { value: "Birikim", label: "Birikim" },
    { value: "Teknoloji", label: "Teknoloji" },
    { value: "Borç Ödemesi", label: "Borç" },
    { value: "Diğer", label: "Diğer" },
  ];

  const incomeTileItems = useMemo(
    () => [
      ...INCOME_CATEGORY_PRESETS.map((p) => localizeIncomePreset(p, language)),
      ...customIncomeCats.map(buildCustomIncomeTile),
    ],
    [customIncomeCats, language]
  );

  const expenseTileItems = useMemo(
    () =>
      expenseCategories.map((cat) => {
        const visual = getExpenseTileVisual(cat.value);
        return {
          id: cat.value,
          label: isEn ? localizeExpenseCategoryName(cat.value, language) : cat.label,
          icon: visual.icon,
          tintBg: visual.tintBg,
          tintText: visual.tintText,
          activeBg: visual.activeBg,
          activeRing: visual.activeRing,
        };
      }),
    [isEn, language]
  );

  const handleSelectIncomeTile = (tileId: string) => {
    setSelectedIncomePresetId(tileId);
    const rawPreset = INCOME_CATEGORY_PRESETS.find((p) => p.id === tileId);
    const preset = rawPreset ? localizeIncomePreset(rawPreset, language) : undefined;
    const custom = customIncomeCats.find((c) => c.id === tileId);
    const chosenLabel = preset?.defaultName || custom?.label || "";
    if (!chosenLabel) return;

    const currentTrim = incomeName.trim();
    const isPresetName =
      !currentTrim ||
      INCOME_CATEGORY_PRESETS.some((p) => {
        const loc = localizeIncomePreset(p, language);
        return (
          p.label === currentTrim ||
          p.defaultName === currentTrim ||
          loc.label === currentTrim ||
          loc.defaultName === currentTrim
        );
      }) ||
      customIncomeCats.some((c) => c.label === currentTrim);
    if (isPresetName) {
      setIncomeName(chosenLabel);
    }
    if (rawPreset?.suggestedRecurring !== undefined) {
      setIncomeRecurring(Boolean(rawPreset.suggestedRecurring));
    }
  };

  const handleAddCustomIncomeCat = () => {
    const clean = customIncomeCatInput.trim();
    if (!clean) return;
    const updated = saveCustomIncomeCategory(clean);
    setCustomIncomeCats(updated);
    const added = updated.find((c) => c.label.toLowerCase() === clean.toLowerCase());
    if (added) {
      setSelectedIncomePresetId(added.id);
      setIncomeName(added.label);
    }
    setCustomIncomeCatInput("");
    setIsAddingCustomIncomeCat(false);
  };

  const debtCategories = [
    { value: "Kredi Kartı", label: isEn ? "Credit Card" : "Kredi Kartı" },
    { value: "Konut", label: isEn ? "Housing" : "Konut" },
    { value: "Araç", label: isEn ? "Vehicle" : "Araç" },
    { value: "Sağlık", label: isEn ? "Health" : "Sağlık" },
    { value: "Eğitim", label: isEn ? "Education" : "Eğitim" },
    { value: "Diğer", label: isEn ? "Other" : "Diğer" },
  ];

  return (
    <>
      {/* Backdrop when FAB menu is opened */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsOpen(false)}
            className="fixed inset-0 bg-slate-950/40 backdrop-blur-[2px] z-40 transition-opacity"
          />
        )}
      </AnimatePresence>

      {/* Floating Action Button (FAB) Container */}
      <div className="fixed bottom-20 right-4 sm:bottom-20 sm:right-6 z-50 flex flex-col items-end pointer-events-none select-none">
        {/* Child Bubble Options */}
        <AnimatePresence>
          {isOpen && (
            <motion.div
              initial="closed"
              animate="open"
              exit="closed"
              variants={{
                open: { transition: { staggerChildren: 0.06, delayChildren: 0.02 } },
                closed: { transition: { staggerChildren: 0.04, staggerDirection: -1 } },
              }}
              className="flex flex-col items-end gap-3 mb-3 pointer-events-auto"
            >
              {/* 1. Gelir Ekle */}
              <motion.div
                variants={{
                  open: { opacity: 1, y: 0, scale: 1 },
                  closed: { opacity: 0, y: 15, scale: 0.8 },
                }}
                className="flex items-center gap-2.5"
              >
                <span className="px-3 py-1.5 rounded-full bg-white dark:bg-slate-900 border border-emerald-500/30 text-emerald-700 dark:text-emerald-400 font-extrabold text-xs shadow-lg backdrop-blur-md">
                  {isEn ? "Add Income" : "Gelir Ekle"}
                </span>
                <button
                  type="button"
                  onClick={() => handleOpenAction("income")}
                  title={isEn ? "Add New Income" : "Yeni Gelir Ekle"}
                  className="w-12 h-12 rounded-full bg-gradient-to-tr from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white shadow-xl shadow-emerald-600/30 flex items-center justify-center transition-all duration-200 active:scale-95 border-2 border-white/30 cursor-pointer"
                >
                  <TrendingUp className="w-5 h-5" />
                </button>
              </motion.div>

              {/* 2. Gider Ekle */}
              <motion.div
                variants={{
                  open: { opacity: 1, y: 0, scale: 1 },
                  closed: { opacity: 0, y: 15, scale: 0.8 },
                }}
                className="flex items-center gap-2.5"
              >
                <span className="px-3 py-1.5 rounded-full bg-white dark:bg-slate-900 border border-rose-500/30 text-rose-700 dark:text-rose-400 font-extrabold text-xs shadow-lg backdrop-blur-md">
                  {isEn ? "Add Expense" : "Gider Ekle"}
                </span>
                <button
                  type="button"
                  onClick={() => handleOpenAction("expense")}
                  title={isEn ? "Add New Expense" : "Yeni Harcama/Gider Ekle"}
                  className="w-12 h-12 rounded-full bg-gradient-to-tr from-rose-600 to-red-500 hover:from-rose-500 hover:to-red-400 text-white shadow-xl shadow-rose-600/30 flex items-center justify-center transition-all duration-200 active:scale-95 border-2 border-white/30 cursor-pointer"
                >
                  <TrendingDown className="w-5 h-5" />
                </button>
              </motion.div>

              {/* 3. Borç Ekle */}
              <motion.div
                variants={{
                  open: { opacity: 1, y: 0, scale: 1 },
                  closed: { opacity: 0, y: 15, scale: 0.8 },
                }}
                className="flex items-center gap-2.5"
              >
                <span className="px-3 py-1.5 rounded-full bg-white dark:bg-slate-900 border border-amber-500/30 text-amber-700 dark:text-amber-400 font-extrabold text-xs shadow-lg backdrop-blur-md">
                  {isEn ? "Add Debt" : "Borç Ekle"}
                </span>
                <button
                  type="button"
                  onClick={() => handleOpenAction("debt")}
                  title={isEn ? "Add New Debt" : "Yeni Borç Ekle"}
                  className="w-12 h-12 rounded-full bg-gradient-to-tr from-amber-600 to-orange-500 hover:from-amber-500 hover:to-orange-400 text-white shadow-xl shadow-amber-600/30 flex items-center justify-center transition-all duration-200 active:scale-95 border-2 border-white/30 cursor-pointer"
                >
                  <CreditCard className="w-5 h-5" />
                </button>
              </motion.div>

              {/* 4. Kumbara Ekle */}
              <motion.div
                variants={{
                  open: { opacity: 1, y: 0, scale: 1 },
                  closed: { opacity: 0, y: 15, scale: 0.8 },
                }}
                className="flex items-center gap-2.5"
              >
                <span className="px-3 py-1.5 rounded-full bg-white dark:bg-slate-900 border border-teal-500/35 text-teal-700 dark:text-teal-300 font-extrabold text-xs shadow-lg backdrop-blur-md">
                  {isEn ? "Add Savings" : "Kumbara Ekle"}
                </span>
                <button
                  type="button"
                  onClick={() => handleOpenAction("kumbara")}
                  title={isEn ? "Add Piggy Bank / Savings" : "Kumbara / Birikim Ekle"}
                  className="w-12 h-12 rounded-full bg-gradient-to-tr from-emerald-600 via-teal-500 to-amber-500 hover:from-emerald-500 hover:to-amber-400 text-white shadow-xl shadow-teal-600/30 flex items-center justify-center transition-all duration-200 active:scale-95 border-2 border-white/30 cursor-pointer"
                >
                  <KumbaraLogo className="w-7 h-7" />
                </button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Primary Round FAB Trigger Button */}
        <motion.button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          whileTap={{ scale: 0.92 }}
          whileHover={{ scale: 1.05 }}
          title={isOpen ? (isEn ? "Close Menu" : "Menüyü Kapat") : (isEn ? "Quick Add (Income, Expense, Debt, Savings)" : "Hızlı Ekle (Gelir, Gider, Borç, Kumbara)")}
          className="pointer-events-auto w-14 h-14 rounded-full bg-gradient-to-tr from-indigo-600 via-indigo-500 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white shadow-2xl shadow-indigo-600/40 flex items-center justify-center transition-all duration-300 border-2 border-white/30 cursor-pointer group focus:outline-none focus:ring-4 focus:ring-indigo-500/30"
          aria-label={isEn ? "Quick Financial Add Menu" : "Hızlı Finansal Ekleme Menüsü"}
        >
          <motion.div
            animate={{ rotate: isOpen ? 135 : 0 }}
            transition={{ type: "spring", stiffness: 350, damping: 25 }}
          >
            <Plus className="w-7 h-7" />
          </motion.div>
        </motion.button>
      </div>

      {/* QUICK ADD MODALS */}
      {typeof document !== "undefined" && createPortal(
        <AnimatePresence>
          {activeModal && (
            <div className="fixed inset-0 z-[99999] flex items-center justify-center p-3 pt-14 sm:p-4 sm:pt-14 bg-slate-950/75 backdrop-blur-sm overflow-y-auto overscroll-contain animate-fade-in">
              <motion.div
                ref={quickModalCardRef}
                initial={{ opacity: 0, scale: 0.94, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.94, y: 12 }}
                transition={{ type: "spring", damping: 26, stiffness: 320 }}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-md w-full p-5 sm:p-6 shadow-2xl relative my-auto max-h-[86vh] overflow-y-auto"
              >
                {/* Modal Header */}
                <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-3">
                    <div
                      className={`p-2.5 rounded-2xl text-white shadow-md ${
                        activeModal === "income"
                          ? "bg-gradient-to-tr from-emerald-600 to-teal-500 shadow-emerald-500/30"
                          : activeModal === "expense"
                          ? "bg-gradient-to-tr from-rose-600 to-red-500 shadow-rose-500/30"
                          : activeModal === "kumbara"
                          ? "bg-gradient-to-tr from-emerald-600 via-teal-500 to-amber-500 shadow-teal-500/30"
                          : "bg-gradient-to-tr from-amber-600 to-orange-500 shadow-amber-500/30"
                      }`}
                    >
                      {activeModal === "income" && <TrendingUp className="w-5 h-5" />}
                      {activeModal === "expense" && <TrendingDown className="w-5 h-5" />}
                      {activeModal === "debt" && <CreditCard className="w-5 h-5" />}
                      {activeModal === "kumbara" && <KumbaraLogo className="w-6 h-6" />}
                    </div>
                    <div>
                      <h3 data-mascot-anchor="true" className="text-base font-black text-slate-900 dark:text-white w-fit">
                        {activeModal === "income" && (isEn ? "Quick Add Income" : "Hızlı Gelir Ekle")}
                        {activeModal === "expense" && (isEn ? "Quick Add Expense" : "Hızlı Gider Ekle")}
                        {activeModal === "debt" && (isEn ? "Quick Add Debt" : "Hızlı Borç Ekle")}
                        {activeModal === "kumbara" && (isEn ? "Quick Add Savings" : "Hızlı Kumbara Birikimi Ekle")}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                        {activeModal === "income" && (isEn ? "Salary, bonus or other income entry" : "Maaş, prim veya diğer kazanç kaydı")}
                        {activeModal === "expense" && (isEn ? "Daily spending or bill payment" : "Günlük harcama veya fatura ödemesi")}
                        {activeModal === "debt" && (isEn ? "Bank, credit card or personal debt" : "Banka, kredi kartı veya kişi borcu")}
                        {activeModal === "kumbara" && (isEn ? "Savings transfer (deducted from balance)" : "Birikim & yatırım aktarımı (ana paradan düşülür)")}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleCloseModal}
                    className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* 1. GELİR FORMU */}
                {activeModal === "income" && (
                  <form onSubmit={handleSubmitIncome} className="space-y-3.5 pt-4">
                    <div className="rounded-2xl border border-emerald-200/70 dark:border-emerald-900/50 bg-emerald-50/40 dark:bg-emerald-950/20 p-3 space-y-2">
                      <label className="block text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                        {isEn ? `Amount (${currencySymbol})` : `Tutar (${currencySymbol})`}
                      </label>
                      <input
                        type="number"
                        step="any"
                        required
                        min="0.01"
                        value={incomeAmount}
                        onChange={(e) => setIncomeAmount(e.target.value)}
                        placeholder="0.00"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-lg font-mono tabular-nums font-black focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                      <QuickAmountChips
                        currentAmount={incomeAmount}
                        onChangeAmount={setIncomeAmount}
                        accent="emerald"
                      />
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                          {isEn ? "Income Category" : "Gelir Kategorisi"}
                        </label>
                        {isAddingCustomIncomeCat && (
                          <button
                            type="button"
                            onClick={() => {
                              setIsAddingCustomIncomeCat(false);
                              setCustomIncomeCatInput("");
                            }}
                            className="text-[11px] font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                          >
                            {isEn ? "Cancel" : "İptal"}
                          </button>
                        )}
                      </div>
                      <CategoryTileGrid
                        items={incomeTileItems}
                        selectedId={selectedIncomePresetId}
                        onSelect={handleSelectIncomeTile}
                        onAddCustom={() => setIsAddingCustomIncomeCat((v) => !v)}
                        addLabel={isEn ? "Add" : "Ekle"}
                      />
                      {isAddingCustomIncomeCat && (
                        <div className="flex items-center gap-2 pt-1">
                          <input
                            type="text"
                            value={customIncomeCatInput}
                            onChange={(e) => setCustomIncomeCatInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                handleAddCustomIncomeCat();
                              }
                            }}
                            placeholder={isEn ? "Custom category name (e.g. Dividend)" : "Özel kategori adı (örn: Temettü)"}
                            className="flex-1 px-3 py-2 rounded-xl border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                          />
                          <button
                            type="button"
                            onClick={handleAddCustomIncomeCat}
                            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                          >
                            {isEn ? "Add" : "Ekle"}
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                          {isEn ? "Income Title" : "Gelir Başlığı"}
                        </label>
                        <input
                          type="text"
                          required
                          value={incomeName}
                          onChange={(e) => setIncomeName(e.target.value)}
                          placeholder={isEn ? "e.g. Monthly Salary, Bonus" : "Örn: Aylık Maaş, Ek Prim"}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                          {isEn ? "Date" : "Tarih"}
                        </label>
                        <input
                          type="date"
                          value={incomeDate}
                          onChange={(e) => setIncomeDate(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        />
                      </div>
                    </div>

                    <label className="flex items-center gap-2.5 p-3 rounded-2xl bg-emerald-500/5 border border-emerald-500/20 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={incomeRecurring}
                        onChange={(e) => setIncomeRecurring(e.target.checked)}
                        className="w-4 h-4 text-emerald-600 rounded focus:ring-emerald-500 cursor-pointer"
                      />
                      <span className="text-xs font-bold text-emerald-950 dark:text-emerald-300">
                        {isEn ? "Recurring Income (Renews Monthly)" : "Düzenli / Tekrarlayan Gelir (Her Ay Yenilenir)"}
                      </span>
                    </label>

                    <div className="pt-2 flex items-center justify-between">
                      {onNavigateTab && (
                        <button
                          type="button"
                          onClick={() => {
                            handleCloseModal();
                            onNavigateTab("income");
                          }}
                          className="text-xs text-indigo-600 dark:text-indigo-400 font-bold hover:underline"
                        >
                          {isEn ? "Go to Income Page →" : "Gelirler Sayfasına Git →"}
                        </button>
                      )}
                      <div className="flex items-center gap-2 ml-auto">
                        <button
                          type="button"
                          onClick={handleCloseModal}
                          className="px-4 py-2 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-xl text-xs font-bold hover:bg-slate-200 transition"
                        >
                          {isEn ? "Cancel" : "Vazgeç"}
                        </button>
                        <button
                          type="submit"
                          className="px-5 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 text-white rounded-xl text-xs font-black shadow-md shadow-emerald-600/30 hover:opacity-95 transition"
                        >
                          {isEn ? "Save Income" : "Geliri Kaydet"}
                        </button>
                      </div>
                    </div>
                  </form>
                )}

                {/* 2. GİDER FORMU */}
                {activeModal === "expense" && (
                  <form onSubmit={handleSubmitExpense} className="space-y-3.5 pt-4">
                    <div className="rounded-2xl border border-rose-200/70 dark:border-rose-900/50 bg-rose-50/40 dark:bg-rose-950/20 p-3 space-y-2">
                      <label className="block text-[11px] font-bold text-rose-700 dark:text-rose-400">
                        {isEn ? `Amount (${currencySymbol})` : `Tutar (${currencySymbol})`}
                      </label>
                      <input
                        type="number"
                        step="any"
                        required
                        min="0.01"
                        value={expenseAmount}
                        onChange={(e) => setExpenseAmount(e.target.value)}
                        placeholder="0.00"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-lg font-mono tabular-nums font-black focus:outline-none focus:ring-2 focus:ring-rose-500"
                      />
                      <QuickAmountChips
                        currentAmount={expenseAmount}
                        onChangeAmount={setExpenseAmount}
                        accent="rose"
                      />
                    </div>

                    <div className="space-y-2">
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                        {isEn ? "Category" : "Kategori"}
                      </label>
                      <CategoryTileGrid
                        items={expenseTileItems}
                        selectedId={expenseCategory}
                        onSelect={(catValue) => setExpenseCategory(catValue)}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {isEn ? "Expense Description" : "Harcama Açıklaması"}
                      </label>
                      <input
                        type="text"
                        required
                        value={expenseDesc}
                        onChange={(e) => setExpenseDesc(e.target.value)}
                        placeholder={isEn ? "e.g. Weekly Groceries, Fuel" : "Örn: Haftalık Market Alışverişi, Benzin"}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                          {isEn ? "Payment Method" : "Ödeme Yöntemi"}
                        </label>
                        <select
                          value={expenseMethod}
                          onChange={(e) => setExpenseMethod(e.target.value)}
                          className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-rose-500"
                        >
                          <option value="Kredi Kartı">{isEn ? "💳 Credit Card" : "💳 Kredi Kartı"}</option>
                          <option value="Nakit">{isEn ? "💵 Cash" : "💵 Nakit"}</option>
                          <option value="Banka Kartı">{isEn ? "🏦 Debit Card / Transfer" : "🏦 Banka Kartı / Havale"}</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                          {isEn ? "Date" : "Tarih"}
                        </label>
                        <input
                          type="date"
                          value={expenseDate}
                          onChange={(e) => setExpenseDate(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
                        />
                      </div>
                    </div>

                    <div className="pt-2 flex items-center justify-between">
                      {onNavigateTab && (
                        <button
                          type="button"
                          onClick={() => {
                            handleCloseModal();
                            onNavigateTab("expenses");
                          }}
                          className="text-xs text-indigo-600 dark:text-indigo-400 font-bold hover:underline"
                        >
                          {isEn ? "Go to Expenses Page →" : "Giderler Sayfasına Git →"}
                        </button>
                      )}
                      <div className="flex items-center gap-2 ml-auto">
                        <button
                          type="button"
                          onClick={handleCloseModal}
                          className="px-4 py-2 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-xl text-xs font-bold hover:bg-slate-200 transition"
                        >
                          {isEn ? "Cancel" : "Vazgeç"}
                        </button>
                        <button
                          type="submit"
                          className="px-5 py-2 bg-gradient-to-r from-rose-600 to-red-600 text-white rounded-xl text-xs font-black shadow-md shadow-rose-600/30 hover:opacity-95 transition"
                        >
                          {isEn ? "Save Expense" : "Gideri Kaydet"}
                        </button>
                      </div>
                    </div>
                  </form>
                )}

                {/* 3. BORÇ FORMU */}
                {activeModal === "debt" && (
                  <form onSubmit={handleSubmitDebt} className="space-y-4 pt-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {isEn ? "Debt / Creditor Name" : "Borç / Kurum Adı"}
                      </label>
                      <input
                        type="text"
                        required
                        value={debtName}
                        onChange={(e) => setDebtName(e.target.value)}
                        placeholder={isEn ? "e.g. Credit Card, Home Rent, Personal Loan" : "Örn: Akbank Kredi Kartı, Ev Kirası, Ahmet Borcu"}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                        autoFocus
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                          {isEn ? `Total Amount (${currencySymbol})` : `Toplam Tutar (${currencySymbol})`}
                        </label>
                        <input
                          type="number"
                          step="any"
                          required
                          min="0.01"
                          value={debtAmount}
                          onChange={(e) => setDebtAmount(e.target.value)}
                          placeholder="0.00"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white text-sm font-mono font-bold focus:outline-none focus:ring-2 focus:ring-amber-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                          {isEn ? "Category" : "Kategori"}
                        </label>
                        <select
                          value={debtCategory}
                          onChange={(e) => setDebtCategory(e.target.value)}
                          className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-amber-500"
                        >
                          {debtCategories.map((cat) => (
                            <option key={cat.value} value={cat.value}>
                              {cat.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {isEn ? "Due Date" : "Son Ödeme / Vade Tarihi"}
                      </label>
                      <input
                        type="date"
                        value={debtDueDate}
                        onChange={(e) => setDebtDueDate(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                      />
                    </div>

                    <label className="flex items-center gap-2.5 p-3 rounded-2xl bg-amber-500/5 border border-amber-500/20 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={debtAlarm}
                        onChange={(e) => setDebtAlarm(e.target.checked)}
                        className="w-4 h-4 text-amber-600 rounded focus:ring-amber-500 cursor-pointer"
                      />
                      <span className="text-xs font-bold text-amber-950 dark:text-amber-300 flex items-center gap-1.5">
                        <Bell className="w-3.5 h-3.5 text-amber-500" />
                        {isEn ? "Set Reminder / Alarm for Due Date" : "Son Ödeme Günü İçin Hatırlatıcı / Alarm Kur"}
                      </span>
                    </label>

                    <div className="pt-2 flex items-center justify-between">
                      {onNavigateTab && (
                        <button
                          type="button"
                          onClick={() => {
                            handleCloseModal();
                            onNavigateTab("debts");
                          }}
                          className="text-xs text-indigo-600 dark:text-indigo-400 font-bold hover:underline"
                        >
                          {isEn ? "Go to Debts Page →" : "Borçlar Sayfasına Git →"}
                        </button>
                      )}
                      <div className="flex items-center gap-2 ml-auto">
                        <button
                          type="button"
                          onClick={handleCloseModal}
                          className="px-4 py-2 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-xl text-xs font-bold hover:bg-slate-200 transition"
                        >
                          {isEn ? "Cancel" : "Vazgeç"}
                        </button>
                        <button
                          type="submit"
                          className="px-5 py-2 bg-gradient-to-r from-amber-600 to-orange-600 text-white rounded-xl text-xs font-black shadow-md shadow-amber-600/30 hover:opacity-95 transition"
                        >
                          {isEn ? "Save Debt" : "Borcu Kaydet"}
                        </button>
                      </div>
                    </div>
                  </form>
                )}

                {/* 4. KUMBARA FORMU */}
                {activeModal === "kumbara" && (
                  <form onSubmit={handleSubmitKumbara} className="space-y-3.5 pt-4">
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { label: isEn ? "Gold Savings" : "Altın Kumbaram", t: "yatirim" as KumbaraType },
                        { label: isEn ? "Investment Fund" : "Yatırım Fonu", t: "yatirim" as KumbaraType },
                        { label: isEn ? "Emergency Fund" : "Acil Durum", t: "acil_durum" as KumbaraType },
                        { label: isEn ? "Vacation Goal" : "Tatil Kumbarası", t: "hedef" as KumbaraType },
                      ].map((chip) => (
                        <button
                          key={chip.label}
                          type="button"
                          onClick={() => {
                            setKumbaraName(chip.label);
                            setKumbaraType(chip.t);
                            setKumbaraError(null);
                          }}
                          className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
                            kumbaraName === chip.label
                              ? "bg-emerald-600 text-white border-emerald-600"
                              : "bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                          }`}
                        >
                          {chip.label}
                        </button>
                      ))}
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {isEn ? "Piggy Bank Name" : "Kumbara İsmi"}
                      </label>
                      <input
                        type="text"
                        required
                        value={kumbaraName}
                        onChange={(e) => setKumbaraName(e.target.value)}
                        placeholder={isEn ? "e.g. Gold Savings, Investment Account" : "Örn: Altın Birikimim, Yatırım Hesabı"}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        autoFocus
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                          {isEn ? `Amount (${currencySymbol})` : `Tutar (${currencySymbol})`}
                        </label>
                        <input
                          type="number"
                          step="any"
                          required
                          min="0.01"
                          value={kumbaraAmount}
                          onChange={(e) => setKumbaraAmount(e.target.value)}
                          placeholder="0.00"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white text-sm font-mono tabular-nums font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                          {isEn ? "Type" : "Tür"}
                        </label>
                        <select
                          value={kumbaraType}
                          onChange={(e) => setKumbaraType(e.target.value as KumbaraType)}
                          className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        >
                          <option value="birikim">{isEn ? "Savings" : "Birikim"}</option>
                          <option value="yatirim">{isEn ? "Investment" : "Yatırım"}</option>
                          <option value="acil_durum">{isEn ? "Emergency" : "Acil Durum"}</option>
                          <option value="hedef">{isEn ? "Goal" : "Hedef"}</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                          {isEn ? "Date" : "Tarih"}
                        </label>
                        <input
                          type="date"
                          value={kumbaraDate}
                          onChange={(e) => setKumbaraDate(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                          {isEn ? "Note (Optional)" : "Not (Opsiyonel)"}
                        </label>
                        <input
                          type="text"
                          value={kumbaraNote}
                          onChange={(e) => setKumbaraNote(e.target.value)}
                          placeholder={isEn ? "Short description" : "Kısa açıklama"}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        />
                      </div>
                    </div>

                    <div className="p-2.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/40 flex items-start gap-2 text-[11px] font-semibold text-amber-900 dark:text-amber-200">
                      <ShieldCheck className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                      <span>
                        {isEn
                          ? 'Added to Expenses as "Piggy Bank Savings" and deducted from your main balance.'
                          : 'Giderler bölümüne "Kumbara Birikimi" olarak eklenir ve toplam ana paranızdan düşülür.'}
                      </span>
                    </div>

                    {kumbaraError && (
                      <p className="text-xs font-bold text-rose-600 dark:text-rose-400">{kumbaraError}</p>
                    )}

                    <div className="pt-2 flex items-center justify-between">
                      {onNavigateTab && (
                        <button
                          type="button"
                          onClick={() => {
                            handleCloseModal();
                            onNavigateTab("kumbara");
                          }}
                          className="text-xs text-teal-600 dark:text-teal-400 font-bold hover:underline cursor-pointer"
                        >
                          {isEn ? "Go to Savings Page →" : "Kumbara Sayfasına Git →"}
                        </button>
                      )}
                      <div className="flex items-center gap-2 ml-auto">
                        <button
                          type="button"
                          onClick={handleCloseModal}
                          className="px-4 py-2 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-xl text-xs font-bold hover:bg-slate-200 transition cursor-pointer"
                        >
                          {isEn ? "Cancel" : "Vazgeç"}
                        </button>
                        <button
                          type="submit"
                          className="px-5 py-2 bg-gradient-to-r from-emerald-600 via-teal-600 to-amber-600 text-white rounded-xl text-xs font-black shadow-md shadow-teal-600/30 hover:opacity-95 transition cursor-pointer"
                        >
                          {isEn ? "Add to Savings" : "Kumbaraya Ekle"}
                        </button>
                      </div>
                    </div>
                  </form>
                )}
              </motion.div>
            </div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </>
  );
};

export default FloatingQuickAdd;
