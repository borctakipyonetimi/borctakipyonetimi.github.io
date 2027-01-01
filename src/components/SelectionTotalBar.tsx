import React, { useState, useCallback } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
  X,
  Trash2,
} from "lucide-react";
import { useLanguage } from "../context/LanguageContext";

export interface SelectionSummaryItem {
  id: number;
  name: string;
  amount: number;
  secondaryLabel?: string;
}

interface SelectionTotalBarProps {
  items: SelectionSummaryItem[];
  primaryLabel: string;
  primaryTotal: number;
  secondaryLabel?: string;
  secondaryTotal?: number;
  tertiaryLabel?: string;
  tertiaryTotal?: number;
  format: (amount: number) => string;
  onRemoveItem?: (id: number) => void;
  onClearAll: () => void;
  onPaySelected?: () => void;
  payButtonLabel?: string;
  payDisabled?: boolean;
  sticky?: boolean;
  accentVariant?: "emerald" | "indigo";
  triggerToast?: (msg: string) => void;
}

export const SelectionTotalBar: React.FC<SelectionTotalBarProps> = ({
  items,
  primaryLabel,
  primaryTotal,
  secondaryLabel,
  secondaryTotal,
  tertiaryLabel,
  tertiaryTotal,
  format,
  onRemoveItem,
  onClearAll,
  onPaySelected,
  payButtonLabel,
  payDisabled = false,
  sticky = true,
  accentVariant = "emerald",
  triggerToast,
}) => {
  const { language } = useLanguage();
  const isEn = language === "en";
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(() => {
    try {
      const valueText = format(primaryTotal);
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(valueText).catch(() => {});
      }
      setCopied(true);
      if (triggerToast) {
        triggerToast(
          isEn
            ? `Copied total: ${valueText}`
            : `Toplam tutar kopyalandı: ${valueText}`
        );
      }
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  }, [format, primaryTotal, triggerToast, isEn]);

  const wrapperClass =
    accentVariant === "indigo"
      ? "bg-gradient-to-br from-indigo-600 via-indigo-700 to-slate-900 border-indigo-400/50 shadow-indigo-500/25"
      : "bg-gradient-to-br from-emerald-600 via-teal-600 to-slate-900 border-emerald-400/50 shadow-emerald-500/25";

  return (
    <AnimatePresence>
      {items.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: -8, scale: 0.99 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -8, scale: 0.98 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          className={`${sticky ? "sticky top-1.5 z-30" : ""} rounded-2xl border p-3.5 sm:p-4 text-white shadow-xl backdrop-blur-md ${wrapperClass}`}
          role="region"
          aria-live="polite"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            {/* Sol Blok: Seçilen Adet & Ana Ödeme Toplamı */}
            <div className="flex items-start sm:items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
                <Calculator className="w-5 h-5 text-white" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[10px] font-black uppercase tracking-wider text-white/85">
                    {primaryLabel}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-white/20 border border-white/25 text-[10px] font-black text-white leading-none">
                    {isEn ? `${items.length} selected` : `${items.length} seçili`}
                  </span>
                </div>
                <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                  <span className="text-xl sm:text-2xl font-black font-mono tracking-tight text-white leading-none">
                    {format(primaryTotal)}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="p-1 rounded-lg bg-white/15 hover:bg-white/25 text-white transition cursor-pointer shrink-0"
                    title={isEn ? "Copy total amount" : "Toplam tutarı kopyala"}
                    aria-label={isEn ? "Copy total amount" : "Toplam tutarı kopyala"}
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-200" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>

                {/* İkincil Toplam Satırı */}
                {(secondaryLabel !== undefined && secondaryTotal !== undefined) ||
                (tertiaryLabel !== undefined && tertiaryTotal !== undefined) ? (
                  <div className="flex items-center gap-3 mt-1.5 flex-wrap text-[11px] font-bold text-white/85">
                    {secondaryLabel !== undefined && secondaryTotal !== undefined && (
                      <span>
                        {secondaryLabel}:{" "}
                        <span className="font-mono font-black text-white">
                          {format(secondaryTotal)}
                        </span>
                      </span>
                    )}
                    {tertiaryLabel !== undefined && tertiaryTotal !== undefined && (
                      <span>
                        {tertiaryLabel}:{" "}
                        <span className="font-mono font-black text-white">
                          {format(tertiaryTotal)}
                        </span>
                      </span>
                    )}
                  </div>
                ) : null}
              </div>
            </div>

            {/* Sağ Blok: Detay / Temizle / Seçilenleri Öde */}
            <div className="flex items-center gap-2 flex-wrap sm:justify-end shrink-0">
              <button
                type="button"
                onClick={() => setExpanded((prev) => !prev)}
                className="px-2.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-[11px] font-bold text-white flex items-center gap-1 transition cursor-pointer"
              >
                {expanded ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
                <span>{isEn ? "Details" : "Detay"}</span>
              </button>

              <button
                type="button"
                onClick={onClearAll}
                className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-rose-500/40 border border-white/20 text-[11px] font-bold text-white flex items-center gap-1 transition cursor-pointer"
                title={isEn ? "Clear selection" : "Seçimi temizle"}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isEn ? "Clear" : "Temizle"}</span>
              </button>

              {onPaySelected && payButtonLabel && (
                <button
                  type="button"
                  onClick={onPaySelected}
                  disabled={payDisabled}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 shadow-md transition ${
                    payDisabled
                      ? "bg-white/15 text-white/50 cursor-not-allowed border border-white/15"
                      : "bg-white text-slate-900 hover:bg-emerald-50 cursor-pointer active:scale-95"
                  }`}
                >
                  <CheckCircle2 className={`w-4 h-4 ${payDisabled ? "text-white/50" : "text-emerald-600"}`} />
                  <span>{payButtonLabel}</span>
                </button>
              )}
            </div>
          </div>

          {/* Açılır Seçili Kalem Detay Listesi */}
          <AnimatePresence>
            {expanded && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.18 }}
                className="overflow-hidden"
              >
                <div className="mt-3 pt-3 border-t border-white/20 max-h-48 overflow-y-auto space-y-1.5 pr-1">
                  {items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-black/20 border border-white/10 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-white truncate">{item.name}</div>
                        {item.secondaryLabel && (
                          <div className="text-[10px] text-white/70 truncate">
                            {item.secondaryLabel}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono font-black text-white">
                          {format(item.amount)}
                        </span>
                        {onRemoveItem && (
                          <button
                            type="button"
                            onClick={() => onRemoveItem(item.id)}
                            className="p-0.5 rounded-md text-white/70 hover:text-white hover:bg-white/15 transition cursor-pointer"
                            title={isEn ? "Remove from selection" : "Seçimden çıkar"}
                            aria-label={isEn ? "Remove from selection" : "Seçimden çıkar"}
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
