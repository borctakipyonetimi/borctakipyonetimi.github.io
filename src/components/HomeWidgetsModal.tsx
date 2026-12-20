/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  X,
  Plus,
  Mic,
  Receipt,
  CheckCircle2,
  Smartphone,
  Wallet,
  CalendarClock,
  Info
} from "lucide-react";
import type { Debt, Expense, InstallmentDebt } from "../types";
import {
  computeWidgetSnapshot,
  HomeWidgetType,
  isNativeWidgetPinSupported,
  requestPinAndroidWidget,
  syncWidgetDataToAndroid
} from "../utils/widgetBridge";

interface HomeWidgetsModalProps {
  isOpen: boolean;
  onClose: () => void;
  expenses: Expense[];
  debts: Debt[];
  installmentDebts: InstallmentDebt[];
  onQuickAction: (action: "quick_add" | "voice" | "receipt" | "debts") => void;
  onToast: (msg: string) => void;
}

export const HomeWidgetsModal: React.FC<HomeWidgetsModalProps> = ({
  isOpen,
  onClose,
  expenses,
  debts,
  installmentDebts,
  onQuickAction,
  onToast
}) => {
  const [guideWidget, setGuideWidget] = useState<HomeWidgetType | null>(null);
  const [pinnedIds, setPinnedIds] = useState<Record<string, boolean>>({});

  const realSnapshot = useMemo(
    () => computeWidgetSnapshot(expenses, debts, installmentDebts, false),
    [expenses, debts, installmentDebts]
  );

  const previewSnapshot = useMemo(
    () => computeWidgetSnapshot(expenses, debts, installmentDebts, true),
    [expenses, debts, installmentDebts]
  );

  const maxBar = Math.max(1, ...previewSnapshot.last7Days);
  const canNativePin = isNativeWidgetPinSupported();

  const handleAddWidget = (type: HomeWidgetType, label: string) => {
    // Always push latest REAL data to native Android SharedPreferences first
    syncWidgetDataToAndroid(realSnapshot);

    if (canNativePin) {
      const requested = requestPinAndroidWidget(type);
      if (requested) {
        setPinnedIds((prev) => ({ ...prev, [type]: true }));
        onToast(`✅ "${label}" widget ekleme isteği ana ekrana gönderildi.`);
        return;
      }
    }

    // Browser / older Android / launcher doesn't allow direct pinning → show clear guide
    setGuideWidget(type);
    onToast(`📱 "${label}" widget’ını ekleme adımları açıldı.`);
  };

  const widgetNames: Record<HomeWidgetType, string> = {
    expense_summary: "Harcama özeti (4x3)",
    monthly_summary: "Bu ay (2x2)",
    upcoming_debts: "Yaklaşan Borçlar (4x2)"
  };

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
              <h2 className="text-xl font-black tracking-tight text-slate-900 dark:text-white">
                Ana ekran widget’ları
              </h2>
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
                Bütçem Pro’yu açmadan harcamanı gör, tek dokunuşla ekle.{" "}
                {previewSnapshot.isSamplePreview
                  ? "Önizlemedeki rakamlar örnektir."
                  : "Önizleme güncel verilerinizi yansıtır."}
              </p>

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
                  {/* Simulated 4x3 Android Widget */}
                  <div className="w-full max-w-[330px] bg-white dark:bg-slate-900 rounded-[1.5rem] shadow-lg shadow-blue-900/10 border border-white/80 dark:border-slate-700/80 p-3 space-y-3">
                    {/* Blue Gradient Header */}
                    <div className="rounded-2xl bg-gradient-to-br from-[#1A73E8] via-[#1565D8] to-[#0D47C7] text-white p-3.5 shadow-inner space-y-2">
                      <div className="flex items-center justify-between text-xs font-bold">
                        <div className="flex items-center gap-1.5">
                          <span className="w-5 h-5 rounded-md bg-white/20 flex items-center justify-center">
                            <Wallet className="w-3 h-3 text-white" />
                          </span>
                          <span className="font-extrabold tracking-tight">Bütçem Pro</span>
                        </div>
                        <span className="text-white/90 font-semibold">{previewSnapshot.monthName}</span>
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

                    {/* 7-day chart */}
                    <div className="px-1 space-y-2">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-slate-500 dark:text-slate-400">
                          Son 7 gün
                        </span>
                        <span className="font-black text-slate-800 dark:text-slate-100">
                          Bugün {previewSnapshot.todayExpenseFormatted}
                        </span>
                      </div>

                      <div className="h-14 flex items-end justify-between gap-2.5 pt-1">
                        {previewSnapshot.last7Days.map((val, idx) => {
                          const isToday = idx === 6;
                          const heightPct = val > 0 ? Math.max(14, Math.round((val / maxBar) * 100)) : 8;
                          return (
                            <div
                              key={idx}
                              className="flex-1 h-full flex items-end justify-center"
                            >
                              <div
                                style={{ height: `${heightPct}%` }}
                                className={`w-full max-w-[22px] rounded-md transition-all duration-300 ${
                                  isToday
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

                {/* Card 1 Footer */}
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
                      Bu ay ne kadar harcadığın, son 7 gün ve üç hızlı düğme.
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
                  {/* Simulated 2x2 Android Widget */}
                  <div className="w-[178px] h-[178px] rounded-[1.6rem] bg-gradient-to-br from-[#2B7BF0] via-[#1565D8] to-[#0B43B8] text-white p-4 shadow-xl shadow-blue-900/25 flex flex-col justify-between">
                    <div className="flex items-center gap-1.5 text-xs font-bold">
                      <span className="w-5 h-5 rounded-md bg-white/20 flex items-center justify-center">
                        <Wallet className="w-3 h-3 text-white" />
                      </span>
                      <span>{previewSnapshot.monthName}</span>
                    </div>

                    <div className="space-y-2">
                      <p className="text-[22px] font-black tracking-tight leading-none">
                        {previewSnapshot.monthlyExpenseFormatted}
                      </p>
                      <span className="inline-block px-2 py-0.5 rounded-full bg-white/20 text-[9.5px] font-bold text-white leading-snug">
                        {previewSnapshot.diffLabel}
                      </span>
                    </div>

                    <div className="flex items-end justify-between gap-2 pt-1">
                      <span className="text-[10.5px] font-bold text-white/95 whitespace-nowrap">
                        Bugün {previewSnapshot.todayExpenseFormatted}
                      </span>
                      <div className="h-6 flex items-end gap-[3px]">
                        {previewSnapshot.last7Days.map((val, idx) => {
                          const isToday = idx === 6;
                          const pct = val > 0 ? Math.max(20, Math.round((val / maxBar) * 100)) : 14;
                          return (
                            <div
                              key={idx}
                              style={{ height: `${pct}%` }}
                              className={`w-[3.5px] rounded-full ${
                                isToday ? "bg-white" : "bg-white/45"
                              }`}
                            />
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Card 2 Footer */}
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
                      Küçük kare: bu ayki harcama ve geçen ayla farkı.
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
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onQuickAction("debts");
                    }}
                    className="w-full max-w-[330px] rounded-[1.4rem] bg-gradient-to-br from-indigo-600 via-blue-700 to-slate-900 text-white p-4 shadow-lg text-left space-y-2.5 cursor-pointer hover:brightness-105 transition"
                  >
                    <div className="flex items-center justify-between text-xs font-bold">
                      <div className="flex items-center gap-1.5">
                        <CalendarClock className="w-4 h-4 text-amber-300" />
                        <span>Yaklaşan Borçlar</span>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-white/15 text-[10px] font-bold">
                        {previewSnapshot.monthName}
                      </span>
                    </div>
                    <div className="flex items-end justify-between gap-2">
                      <div>
                        <p className="text-[11px] text-white/75 font-medium">Kalan toplam borç</p>
                        <p className="text-2xl font-black tracking-tight leading-none mt-1">
                          {previewSnapshot.remainingDebtFormatted}
                        </p>
                      </div>
                      <div className="text-right space-y-1">
                        {previewSnapshot.overdueDebtCount > 0 && (
                          <span className="block px-2 py-0.5 rounded-full bg-rose-500/85 text-[10px] font-bold">
                            {previewSnapshot.overdueDebtCount} gecikmiş
                          </span>
                        )}
                        <span className="block px-2 py-0.5 rounded-full bg-emerald-500/80 text-[10px] font-bold">
                          {previewSnapshot.upcomingDebtCount} yaklaşan
                        </span>
                      </div>
                    </div>
                  </button>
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
                      Kalan toplam borç, geciken ve 7 gün içindeki ödemeler.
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
