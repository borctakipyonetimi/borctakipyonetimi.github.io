/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  X,
  Plus,
  Mic,
  Receipt,
  CheckCircle2,
  Smartphone,
  ChevronLeft,
  ChevronRight,
  Info,
  Calendar
} from "lucide-react";
import type { Debt, Expense, InstallmentDebt } from "../types";
import {
  computeWidgetSnapshot,
  HomeWidgetType,
  isNativeWidgetPinSupported,
  requestPinAndroidWidget,
  shiftMonthTarget,
  syncWidgetDataToAndroid
} from "../utils/widgetBridge";

interface HomeWidgetsModalProps {
  isOpen: boolean;
  onClose: () => void;
  expenses: Expense[];
  debts: Debt[];
  installmentDebts: InstallmentDebt[];
  selectedMonth?: number | null;
  selectedYear?: number | null;
  onQuickAction: (action: "quick_add" | "voice" | "receipt" | "debts") => void;
  onToast: (msg: string) => void;
}

const BrandLogo: React.FC<{ sizeClass?: string }> = ({ sizeClass = "w-5 h-5" }) => (
  <img
    src="/logo.png"
    alt="Bütçem Pro"
    className={`${sizeClass} rounded-md object-cover ring-1 ring-white/35 shadow-xs shrink-0`}
  />
);

export const HomeWidgetsModal: React.FC<HomeWidgetsModalProps> = ({
  isOpen,
  onClose,
  expenses,
  debts,
  installmentDebts,
  selectedMonth,
  selectedYear,
  onQuickAction,
  onToast
}) => {
  const [guideWidget, setGuideWidget] = useState<HomeWidgetType | null>(null);
  const [pinnedIds, setPinnedIds] = useState<Record<string, boolean>>({});
  const [previewTarget, setPreviewTarget] = useState<{ year: number; month: number }>(() => {
    const now = new Date();
    return {
      year: selectedYear ?? now.getFullYear(),
      month: selectedMonth ?? now.getMonth()
    };
  });

  // Reset preview month to the app's currently selected month whenever the modal opens
  useEffect(() => {
    if (!isOpen) return;
    const now = new Date();
    setPreviewTarget({
      year: selectedYear ?? now.getFullYear(),
      month: selectedMonth ?? now.getMonth()
    });
  }, [isOpen, selectedMonth, selectedYear]);

  const now = new Date();
  const isAtCurrentMonth =
    previewTarget.year === now.getFullYear() && previewTarget.month === now.getMonth();

  const handleShiftMonth = (delta: number) => {
    setPreviewTarget((prev) => shiftMonthTarget(prev.year, prev.month, delta));
  };

  const handleResetToCurrentMonth = () => {
    const current = new Date();
    setPreviewTarget({ year: current.getFullYear(), month: current.getMonth() });
  };

  const realSnapshot = useMemo(
    () => computeWidgetSnapshot(expenses, debts, installmentDebts, false, previewTarget),
    [expenses, debts, installmentDebts, previewTarget]
  );

  const previewSnapshot = useMemo(
    () => computeWidgetSnapshot(expenses, debts, installmentDebts, true, previewTarget),
    [expenses, debts, installmentDebts, previewTarget]
  );

  const maxBar = Math.max(1, ...previewSnapshot.last7Days);
  const canNativePin = isNativeWidgetPinSupported();

  const handleAddWidget = (type: HomeWidgetType, label: string) => {
    // Always push latest REAL data for the chosen month (plus ±6 month snapshots) to Android
    syncWidgetDataToAndroid(realSnapshot);

    if (canNativePin) {
      const requested = requestPinAndroidWidget(type);
      if (requested) {
        setPinnedIds((prev) => ({ ...prev, [type]: true }));
        onToast(`✅ "${label}" (${realSnapshot.monthLabel}) ana ekrana gönderildi.`);
        return;
      }
    }

    setGuideWidget(type);
    onToast(`📱 "${label}" widget’ını ekleme adımları açıldı.`);
  };

  const widgetNames: Record<HomeWidgetType, string> = {
    expense_summary: "Harcama özeti (4x3)",
    monthly_summary: "Bu ay (2x2)",
    upcoming_debts: "Yaklaşan Borçlar (4x2)"
  };

  const visibleDebts = previewSnapshot.upcomingDebts.slice(0, 3);
  const extraDebtCount = Math.max(0, previewSnapshot.upcomingDebts.length - visibleDebts.length);

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[2100] flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm p-0 sm:p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 40, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 40, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 320, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[92vh] bg-slate-50 dark:bg-slate-950 rounded-t-[2rem] sm:rounded-[2rem] border border-slate-200/80 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="px-6 pt-5 pb-3 flex items-center justify-between border-b border-slate-200/70 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0">
              <div className="flex items-center gap-2.5">
                <BrandLogo sizeClass="w-7 h-7" />
                <h2 className="text-xl font-black tracking-tight text-slate-900 dark:text-white">
                  Ana ekran widget’ları
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Kapat"
                className="w-9 h-9 rounded-full flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="overflow-y-auto px-5 py-4 space-y-5 flex-1">
              <p className="text-sm font-medium text-slate-600 dark:text-slate-300 leading-relaxed px-1">
                Uygulamada seçtiğiniz ay otomatik olarak widget’lara yansır; isterseniz doğrudan widget üzerinden de ay değiştirebilirsiniz.{" "}
                {previewSnapshot.isSamplePreview
                  ? "Önizlemedeki rakamlar örnektir."
                  : "Önizleme güncel verilerinizi yansıtır."}
              </p>

              {/* Global Month Selector Bar */}
              <div className="flex items-center justify-between gap-2 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl px-3 py-2 shadow-xs">
                <button
                  type="button"
                  onClick={() => handleShiftMonth(-1)}
                  aria-label="Önceki ay"
                  className="w-9 h-9 rounded-xl flex items-center justify-center bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>

                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-[#0B63CE] dark:text-blue-400" />
                  <span className="text-sm font-black text-slate-900 dark:text-white tracking-tight">
                    {previewSnapshot.monthLabel}
                  </span>
                  {!isAtCurrentMonth && (
                    <button
                      type="button"
                      onClick={handleResetToCurrentMonth}
                      className="text-[11px] font-bold text-[#0B63CE] dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 px-2 py-0.5 rounded-full hover:bg-blue-100 dark:hover:bg-blue-900/60 transition cursor-pointer"
                    >
                      Bugün
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => handleShiftMonth(1)}
                  aria-label="Sonraki ay"
                  className="w-9 h-9 rounded-xl flex items-center justify-center bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>

              {/* Inline Step-by-Step Guide (shown when OS doesn't support direct pin) */}
              <AnimatePresence>
                {guideWidget && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="p-4 rounded-2xl bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800/70 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 text-blue-700 dark:text-blue-300 font-black text-xs">
                          <Smartphone className="w-4 h-4 shrink-0" />
                          <span>{widgetNames[guideWidget]} Nasıl Eklenir?</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setGuideWidget(null)}
                          className="text-blue-500 hover:text-blue-700 dark:text-blue-400 cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                      <ol className="text-xs font-medium text-slate-700 dark:text-slate-200 space-y-1.5 list-decimal list-inside leading-relaxed">
                        <li>Telefonunuzun ana ekranında boş bir alana uzun basın.</li>
                        <li>
                          Açılan menüden <strong>Widget’lar</strong> (Araçlar) bölümüne dokunun.
                        </li>
                        <li>
                          Listede <strong>Bütçem Pro</strong>’yu bulup{" "}
                          <strong>{widgetNames[guideWidget]}</strong> widget’ını ana ekrana sürükleyin.
                        </li>
                      </ol>
                      <p className="text-[11px] font-medium text-blue-700/80 dark:text-blue-300/80 flex items-center gap-1.5 pt-0.5">
                        <Info className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          Android 8.0+ APK sürümünde &ldquo;Ana ekrana ekle&rdquo; butonu doğrudan ekleme penceresini açar.
                        </span>
                      </p>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* CARD 1: Harcama özeti (4x3) */}
              <div className="bg-white dark:bg-slate-900 rounded-[1.75rem] p-4 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
                <div className="bg-blue-50/90 dark:bg-slate-800/70 rounded-[1.35rem] p-4 sm:p-5 flex items-center justify-center">
                  <div className="w-full max-w-[330px] bg-white dark:bg-slate-900 rounded-[1.5rem] shadow-lg shadow-blue-900/10 border border-white/80 dark:border-slate-700/80 p-3 space-y-3">
                    {/* Blue Gradient Header */}
                    <div className="rounded-2xl bg-gradient-to-br from-[#1A73E8] via-[#1565D8] to-[#0D47C7] text-white p-3.5 shadow-inner space-y-2">
                      <div className="flex items-center justify-between gap-2 text-xs font-bold">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <BrandLogo sizeClass="w-5 h-5" />
                          <span className="font-extrabold tracking-tight truncate">Bütçem Pro</span>
                        </div>
                        <div className="flex items-center gap-0.5 bg-white/15 rounded-full px-1 py-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleShiftMonth(-1)}
                            aria-label="Önceki ay"
                            className="w-4 h-4 flex items-center justify-center rounded-full hover:bg-white/20 cursor-pointer"
                          >
                            <ChevronLeft className="w-3 h-3" />
                          </button>
                          <span className="text-[10.5px] text-white/95 font-bold px-1">
                            {previewSnapshot.monthName}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleShiftMonth(1)}
                            aria-label="Sonraki ay"
                            className="w-4 h-4 flex items-center justify-center rounded-full hover:bg-white/20 cursor-pointer"
                          >
                            <ChevronRight className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      <div className="flex items-end justify-between gap-2 pt-0.5">
                        <div>
                          <p className="text-[11px] font-medium text-white/80">Bu ay harcadığın</p>
                          <p className="text-2xl font-black tracking-tight leading-none mt-1">
                            {previewSnapshot.monthlyExpenseFormatted}
                          </p>
                        </div>
                        <span className="px-2.5 py-1 rounded-full bg-white/20 backdrop-blur-xs text-[10px] font-bold text-white whitespace-nowrap">
                          {previewSnapshot.diffLabel}
                        </span>
                      </div>
                    </div>

                    {/* 7-day / monthly chart */}
                    <div className="px-1 space-y-2">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-slate-500 dark:text-slate-400">
                          {previewSnapshot.chartLabel}
                        </span>
                        <span className="font-black text-slate-800 dark:text-slate-100">
                          {previewSnapshot.secondaryLabel}
                        </span>
                      </div>

                      <div className="h-14 flex items-end justify-between gap-2.5 pt-1">
                        {previewSnapshot.last7Days.map((val, idx) => {
                          const isHighlight = previewSnapshot.isCurrentMonth ? idx === 6 : val === maxBar && val > 0;
                          const heightPct = val > 0 ? Math.max(14, Math.round((val / maxBar) * 100)) : 8;
                          return (
                            <div
                              key={idx}
                              className="flex-1 h-full flex items-end justify-center"
                            >
                              <div
                                style={{ height: `${heightPct}%` }}
                                className={`w-full max-w-[22px] rounded-md transition-all duration-300 ${
                                  isHighlight
                                    ? "bg-[#0B63CE]"
                                    : val > 0
                                      ? "bg-[#9EC5F8] dark:bg-blue-500/45"
                                      : "bg-slate-200 dark:bg-slate-700"
                                }`}
                              />
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* 3 Quick Action Buttons */}
                    <div className="grid grid-cols-3 gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onQuickAction("quick_add");
                        }}
                        className="py-2 rounded-xl bg-[#0B63CE] hover:bg-[#0953AD] text-white text-xs font-extrabold flex items-center justify-center gap-1 shadow-xs transition cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                        <span>Ekle</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onQuickAction("voice");
                        }}
                        className="py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-700 text-[#0B63CE] dark:text-blue-400 text-xs font-extrabold flex items-center justify-center gap-1 transition cursor-pointer"
                      >
                        <Mic className="w-3.5 h-3.5" />
                        <span>Sesle</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onQuickAction("receipt");
                        }}
                        className="py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-700 text-[#0B63CE] dark:text-blue-400 text-xs font-extrabold flex items-center justify-center gap-1 transition cursor-pointer"
                      >
                        <Receipt className="w-3.5 h-3.5" />
                        <span>Fiş</span>
                      </button>
                    </div>
                  </div>
                </div>

                <div className="space-y-3 px-1">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-lg font-black text-slate-900 dark:text-white tracking-tight">
                        Harcama özeti
                      </h3>
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                        4x3
                      </span>
                    </div>
                    <p className="text-sm font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                      Seçili ay harcamanız, grafik, ay değiştirme ve üç hızlı düğme.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleAddWidget("expense_summary", "Harcama özeti")}
                    className="w-full py-3.5 rounded-2xl bg-[#0B63CE] hover:bg-[#0953AD] active:scale-[0.99] text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-md shadow-blue-600/20 transition cursor-pointer"
                  >
                    {pinnedIds.expense_summary ? (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Ana ekrana gönderildi</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-4 h-4 stroke-[2.5]" />
                        <span>Ana ekrana ekle</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* CARD 2: Bu ay (2x2) */}
              <div className="bg-white dark:bg-slate-900 rounded-[1.75rem] p-4 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
                <div className="bg-blue-50/90 dark:bg-slate-800/70 rounded-[1.35rem] p-6 flex items-center justify-center">
                  <div className="w-[192px] h-[192px] rounded-[1.6rem] bg-gradient-to-br from-[#2B7BF0] via-[#1565D8] to-[#0B43B8] text-white p-3.5 shadow-xl shadow-blue-900/25 flex flex-col justify-between">
                    <div className="flex items-center justify-between gap-1 text-[11px] font-bold">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <BrandLogo sizeClass="w-5 h-5" />
                        <span className="truncate font-extrabold">{previewSnapshot.monthName}</span>
                      </div>
                      <div className="flex items-center gap-0.5 bg-white/15 rounded-full px-0.5 py-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleShiftMonth(-1)}
                          aria-label="Önceki ay"
                          className="w-4 h-4 flex items-center justify-center rounded-full hover:bg-white/20 cursor-pointer"
                        >
                          <ChevronLeft className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleShiftMonth(1)}
                          aria-label="Sonraki ay"
                          className="w-4 h-4 flex items-center justify-center rounded-full hover:bg-white/20 cursor-pointer"
                        >
                          <ChevronRight className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <p className="text-[10px] font-medium text-white/75">Bütçem Pro</p>
                      <p className="text-[22px] font-black tracking-tight leading-none">
                        {previewSnapshot.monthlyExpenseFormatted}
                      </p>
                      <span className="inline-block px-2 py-0.5 rounded-full bg-white/20 text-[9.5px] font-bold text-white leading-snug">
                        {previewSnapshot.diffLabel}
                      </span>
                    </div>

                    <div className="flex items-end justify-between gap-2 pt-1">
                      <span className="text-[10px] font-bold text-white/95 truncate">
                        {previewSnapshot.secondaryLabel}
                      </span>
                      <div className="h-6 flex items-end gap-[3px] shrink-0">
                        {previewSnapshot.last7Days.map((val, idx) => {
                          const isHighlight = previewSnapshot.isCurrentMonth ? idx === 6 : val === maxBar && val > 0;
                          const pct = val > 0 ? Math.max(20, Math.round((val / maxBar) * 100)) : 14;
                          return (
                            <div
                              key={idx}
                              style={{ height: `${pct}%` }}
                              className={`w-[3.5px] rounded-full ${
                                isHighlight ? "bg-white" : "bg-white/45"
                              }`}
                            />
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-3 px-1">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-lg font-black text-slate-900 dark:text-white tracking-tight">
                        Bu ay
                      </h3>
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                        2x2
                      </span>
                    </div>
                    <p className="text-sm font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                      Kompakt kare: Bütçem Pro logosu, ay seçimi ve aylık özet.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleAddWidget("monthly_summary", "Bu ay")}
                    className="w-full py-3.5 rounded-2xl bg-[#0B63CE] hover:bg-[#0953AD] active:scale-[0.99] text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-md shadow-blue-600/20 transition cursor-pointer"
                  >
                    {pinnedIds.monthly_summary ? (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Ana ekrana gönderildi</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-4 h-4 stroke-[2.5]" />
                        <span>Ana ekrana ekle</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* CARD 3: Yaklaşan Borçlar (4x2) */}
              <div className="bg-white dark:bg-slate-900 rounded-[1.75rem] p-4 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
                <div className="bg-indigo-50/90 dark:bg-slate-800/70 rounded-[1.35rem] p-4 sm:p-5 flex items-center justify-center">
                  <div className="w-full max-w-[330px] rounded-[1.4rem] bg-gradient-to-br from-indigo-600 via-blue-700 to-slate-900 text-white p-3.5 shadow-lg space-y-2.5">
                    {/* Header with Logo + Month Switcher */}
                    <div className="flex items-center justify-between gap-2 text-xs font-bold">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <BrandLogo sizeClass="w-5 h-5" />
                        <span className="font-extrabold tracking-tight truncate">Yaklaşan Borçlar</span>
                      </div>
                      <div className="flex items-center gap-0.5 bg-white/15 rounded-full px-1 py-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleShiftMonth(-1)}
                          aria-label="Önceki ay"
                          className="w-4 h-4 flex items-center justify-center rounded-full hover:bg-white/20 cursor-pointer"
                        >
                          <ChevronLeft className="w-3 h-3" />
                        </button>
                        <span className="text-[10px] font-bold px-1">
                          {previewSnapshot.monthName}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleShiftMonth(1)}
                          aria-label="Sonraki ay"
                          className="w-4 h-4 flex items-center justify-center rounded-full hover:bg-white/20 cursor-pointer"
                        >
                          <ChevronRight className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    {/* Real Upcoming Debt Items List */}
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onQuickAction("debts");
                      }}
                      className="w-full text-left space-y-1.5 cursor-pointer hover:brightness-110 transition"
                    >
                      {visibleDebts.length > 0 ? (
                        <div className="space-y-1.5">
                          {visibleDebts.map((item) => (
                            <div
                              key={item.id}
                              className="flex items-center justify-between gap-2 bg-white/10 rounded-xl px-2.5 py-1.5"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span
                                  className={`w-2 h-2 rounded-full shrink-0 ${
                                    item.isOverdue
                                      ? "bg-rose-400"
                                      : item.isSoon
                                        ? "bg-amber-300"
                                        : "bg-emerald-300"
                                  }`}
                                />
                                <span className="text-[11px] font-bold text-white truncate">
                                  {item.title}
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <span
                                  className={`text-[9.5px] font-semibold ${
                                    item.isOverdue
                                      ? "text-rose-200"
                                      : item.isSoon
                                        ? "text-amber-200"
                                        : "text-indigo-200"
                                  }`}
                                >
                                  {item.dueLabel}
                                </span>
                                <span className="text-[11px] font-black text-white">
                                  {item.amountFormatted}
                                </span>
                              </div>
                            </div>
                          ))}
                          {extraDebtCount > 0 && (
                            <p className="text-[10px] font-semibold text-indigo-200 text-right pr-1">
                              +{extraDebtCount} borç daha
                            </p>
                          )}
                        </div>
                      ) : (
                        <div className="bg-white/10 rounded-xl px-3 py-2.5 text-center text-[11px] font-semibold text-indigo-100">
                          {previewSnapshot.monthName} ayında yaklaşan borç yok
                        </div>
                      )}

                      {/* Summary Footer */}
                      <div className="flex items-end justify-between gap-2 pt-1">
                        <div className="min-w-0">
                          <p className="text-[10px] text-white/75 font-medium truncate">
                            {previewSnapshot.debtsHeadlineLabel}
                          </p>
                          <p className="text-xl font-black tracking-tight leading-none mt-0.5">
                            {previewSnapshot.debtsHeadlineAmount}
                          </p>
                        </div>
                        <div className="text-right space-y-1 shrink-0">
                          {previewSnapshot.overdueDebtCount > 0 && (
                            <span className="block px-2 py-0.5 rounded-full bg-rose-500/85 text-[9.5px] font-bold">
                              {previewSnapshot.overdueDebtCount} gecikmiş
                            </span>
                          )}
                          <span className="block px-2 py-0.5 rounded-full bg-emerald-500/80 text-[9.5px] font-bold">
                            {previewSnapshot.upcomingDebtCount} yaklaşan
                          </span>
                        </div>
                      </div>
                    </button>
                  </div>
                </div>

                <div className="space-y-3 px-1">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-lg font-black text-slate-900 dark:text-white tracking-tight">
                        Yaklaşan Borçlar
                      </h3>
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                        4x2
                      </span>
                    </div>
                    <p className="text-sm font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                      Seçili ayın yaklaşan ve geciken borç listesi, kalan tutar ve ay seçici.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleAddWidget("upcoming_debts", "Yaklaşan Borçlar")}
                    className="w-full py-3.5 rounded-2xl bg-[#0B63CE] hover:bg-[#0953AD] active:scale-[0.99] text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-md shadow-blue-600/20 transition cursor-pointer"
                  >
                    {pinnedIds.upcoming_debts ? (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Ana ekrana gönderildi</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-4 h-4 stroke-[2.5]" />
                        <span>Ana ekrana ekle</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
