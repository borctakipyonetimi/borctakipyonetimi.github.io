/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "motion/react";
import { PlusCircle, Printer, FileText, CheckCircle2, Circle, AlertCircle, Edit, Trash2, Calendar, ClipboardList, ArrowUpDown, Sparkles, Camera, X, BellRing, Copy, ArrowRightLeft, Save, Download, Upload, FolderInput, Folder, FileJson, RotateCcw, Search, Coins, Receipt, Zap, CheckSquare, Square } from "lucide-react";
import { Debt, InstallmentDebt, Expense } from "../types";
import { VirtualList } from "./VirtualList";
import { DebtItemCard, DEBT_CARD_THEMES } from "./DebtItemCard";
import { useCurrency } from "../utils/CurrencyContext";
import { parseDateParts } from "../utils/dateUtils";
import { DoughnutChart, BarChart } from "./BudgetCharts";
import { AdMobBanner } from "./AdMobBanner";
import { useAuth } from "../context/AuthContext";
import ReceiptScanner from "./ReceiptScanner";
import { DebtTimelineChart } from "./DebtTimelineChart";
import { AnimatedDebtStatusPanel } from "./AnimatedDebtStatusPanel";
import { SelectionTotalBar, type SelectionSummaryItem } from "./SelectionTotalBar";
import { jsPDF } from "jspdf";
import { t } from "../utils/translations";

import { PeriodFilter } from "./PeriodFilter";
import { ProviderBadge, ProviderSelector } from "./ProviderBadge";
import { getProviderById, detectProviderFromName } from "../data/providers";
import { Capacitor } from "@capacitor/core";
import { downloadFileWithCustomName, savePdfDocument, printHtmlReport } from "../utils/fileDownloadHelper";
import { isAndroidAlarmBridgeAvailable, shareAndroidNativeBackupFile, saveAndroidNativeBackupFile } from "../utils/androidAlarmBridge";
import { RewardedFeatureType } from "../utils/rewardedAdService";
import { FeatureAccessBadge, useFeatureAccess } from "./FeatureAccessBadge";

import { useLanguage } from "../context/LanguageContext";

const DEBT_CAT_EN: Record<string, string> = {
  "Kredi Kartı": "Credit Card",
  "Konut": "Housing",
  "Ev & Tasarruf Finansmanı": "Home & Savings Finance",
  "Araç": "Vehicle",
  "Dijital Abonelik": "Digital Subscription",
  "Yapay Zeka": "AI Subscription",
  "Sağlık": "Health",
  "Eğitim": "Education",
  "Diğer": "Other",
};

interface DebtListProps {
  debts: Debt[];
  expenses?: Expense[];
  totalIncome?: number;
  onSaveDebt: (debt: Partial<Debt>, createAlarm?: boolean) => void;
  onSaveDebtBulk?: (newDebts: Partial<Debt>[]) => void;
  onDeleteDebt: (id: number) => void;
  onToggleDebtPaid: (id: number) => void;
  onAddAlarm: (title: string, date: string) => void;
  themeColor: string;
  onSaveInstallment?: (installment: Partial<InstallmentDebt>) => void;
  installmentDebts?: InstallmentDebt[];
  isPremium?: boolean;
  onUpgradeClick?: () => void;
  onOpenRewardedModal?: (feature: RewardedFeatureType, onSuccess?: () => void) => void;

  // Selected period control props
  selectedMonth: number | null;
  selectedYear: number | null;
  setSelectedMonth: React.Dispatch<React.SetStateAction<number | null>>;
  setSelectedYear: React.Dispatch<React.SetStateAction<number | null>>;
  stats?: any;
  language?: "tr" | "en";
  focusedDebtId?: number | null;
  setFocusedDebtId?: (id: number | null) => void;
  onResetPayments?: (scope: "current_month" | "all") => void;
  triggerToast?: (msg: string, duration?: number) => void;
}

export const DebtList: React.FC<DebtListProps> = ({
  debts,
  expenses = [],
  totalIncome = 0,
  onSaveDebt,
  onSaveDebtBulk,
  onDeleteDebt,
  onToggleDebtPaid,
  onAddAlarm,
  themeColor,
  onSaveInstallment,
  installmentDebts = [],
  isPremium = false,
  onUpgradeClick,
  onOpenRewardedModal,
  selectedMonth,
  selectedYear,
  setSelectedMonth,
  setSelectedYear,
  stats,
  language = "tr",
  focusedDebtId,
  setFocusedDebtId,
  onResetPayments,
  triggerToast,
}) => {
  const { language: ctxLanguage, locale, getMonthName } = useLanguage();
  const activeLang = ctxLanguage || language;
  const isEn = activeLang === "en";
  const translate = (txt: string) => t(txt, activeLang);
  const localizeDebtCategory = (cat: string) => (isEn ? DEBT_CAT_EN[cat] || cat : cat);
  const { format, currencySymbol } = useCurrency();
  const auth = useAuth();
  const {
    hasAccess: hasDebtsProAccess,
    isPaidPremium,
    isTrialActive,
    trialDaysRemaining,
    has24HourPass
  } = useFeatureAccess("debts", isPremium);
  const showAds = auth.shouldShowAds && !isPremium && !auth.isPremium && !auth.isTrialActive;
  const [activeTab, setActiveTab] = useState<"unpaid" | "paid">("unpaid");
  const [sortBy, setSortBy] = useState<"none" | "amount_desc" | "amount_asc" | "due_date_asc" | "due_date_desc">("due_date_asc");
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedDebtIds, setSelectedDebtIds] = useState<number[]>([]);
  const itemsPerPage = 5;

  // Template Manager States
  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);
  const [isSaveTemplateModalOpen, setIsSaveTemplateModalOpen] = useState(false);
  const [templateNameInput, setTemplateNameInput] = useState("");
  const [isResetPaymentsModalOpen, setIsResetPaymentsModalOpen] = useState(false);
  const [resetScope, setResetScope] = useState<"current_month" | "all">("current_month");
  const [namedTemplates, setNamedTemplates] = useState<Array<{ id: string; name: string; date: string; count: number; totalAmount: number; debts: any[] }>>(() => {
    try {
      return JSON.parse(localStorage.getItem("user_named_debt_templates") || "[]");
    } catch {
      return [];
    }
  });
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setCurrentPage(1);
    setSelectedDebtIds([]);
  }, [activeTab, sortBy, searchQuery, selectedMonth, selectedYear]);

  // Silinen borçların seçim listesinde kalmasını engelle
  useEffect(() => {
    const validIds = new Set(debts.map((d) => d.id));
    setSelectedDebtIds((prev) => {
      const next = prev.filter((id) => validIds.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [debts]);
  
  // Edit & Add Dialog states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const debtModalCardRef = useRef<HTMLDivElement | null>(null);
  const [modalTitle, setModalTitle] = useState("");

  useEffect(() => {
    if (localStorage.getItem("auto_open_add_debt") === "true") {
      localStorage.removeItem("auto_open_add_debt");
      handleOpenAdd();
    }
  }, []);
  const [debtId, setDebtId] = useState<number | undefined>(undefined);
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [paid, setPaid] = useState("");
  const [category, setCategory] = useState("Diğer");
  const [dueDate, setDueDate] = useState("");
  const [providerId, setProviderId] = useState<string | undefined>(undefined);
  const [createAlarm, setCreateAlarm] = useState(false);
  const [isInstallment, setIsInstallment] = useState(false);
  const [installmentCount, setInstallmentCount] = useState("12");
  
  // Print & Report preview modal state
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);

  const notify = useCallback((msg: string) => {
    if (triggerToast) {
      triggerToast(msg);
    } else if (typeof window !== "undefined") {
      try {
        alert(msg);
      } catch {}
    }
  }, [triggerToast]);

  // AI OCR scanner state and callback
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const handleScanCompleted = (result: any) => {
    const cleanTitle = typeof result?.title === "string" ? result.title.trim() : "";

    let numericAmount = 0;
    if (typeof result?.amount === "number") {
      numericAmount = Number.isFinite(result.amount) && result.amount > 0 ? result.amount : 0;
    } else if (typeof result?.amount === "string") {
      let cleaned = result.amount.replace(/[^\d.,-]/g, "").trim();
      if (cleaned.includes(",") && cleaned.includes(".")) {
        cleaned =
          cleaned.lastIndexOf(",") > cleaned.lastIndexOf(".")
            ? cleaned.replace(/\./g, "").replace(",", ".")
            : cleaned.replace(/,/g, "");
      } else if (cleaned.includes(",")) {
        cleaned = cleaned.replace(",", ".");
      }
      const parsed = parseFloat(cleaned);
      numericAmount = Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    }

    const formattedAmount =
      numericAmount > 0
        ? formatNumberWithDots(String(Math.max(1, Math.round(numericAmount))))
        : "";

    let normalizedDueDate = "";
    const rawDate = typeof result?.date === "string" ? result.date.trim() : "";
    const ymdMatch = rawDate.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
    const dmyMatch = rawDate.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
    if (ymdMatch) {
      normalizedDueDate = `${ymdMatch[1]}-${ymdMatch[2].padStart(2, "0")}-${ymdMatch[3].padStart(2, "0")}`;
    } else if (dmyMatch) {
      normalizedDueDate = `${dmyMatch[3]}-${dmyMatch[2].padStart(2, "0")}-${dmyMatch[1].padStart(2, "0")}`;
    }

    let mappedCategory = "Diğer";
    if (result?.categorySuggestion) {
      const suggested = String(result.categorySuggestion).toLowerCase();
      if (/kredi|kart|banka/.test(suggested)) {
        mappedCategory = "Kredi Kartı";
      } else if (/konut|kira|aidat|ev/.test(suggested)) {
        mappedCategory = "Konut";
      } else if (/araç|akaryakıt|benzin|yakıt|otopark|ulaşım/.test(suggested)) {
        mappedCategory = "Araç";
      } else if (/sağlık|eczane|hastane|ilaç/.test(suggested)) {
        mappedCategory = "Sağlık";
      } else if (/eğitim|okul|kurs|üniversite|kitap/.test(suggested)) {
        mappedCategory = "Eğitim";
      } else {
        const directMatch = ["Kredi Kartı", "Konut", "Araç", "Sağlık", "Eğitim", "Diğer"].find(
          (c) => c.toLowerCase().includes(suggested) || suggested.includes(c.toLowerCase())
        );
        if (directMatch) {
          mappedCategory = directMatch;
        }
      }
    }

    const detectedProvider = detectProviderFromName(cleanTitle, mappedCategory);

    setModalTitle(isEn ? "Add New Debt" : "Yeni Borç Ekle");
    setDebtId(undefined);
    setName(cleanTitle);
    setAmount(formattedAmount);
    setPaid("0");
    setDueDate(normalizedDueDate);
    setCategory(mappedCategory);
    setProviderId(detectedProvider ? detectedProvider.id : undefined);
    setIsInstallment(false);
    setInstallmentCount("12");
    setCreateAlarm(Boolean(normalizedDueDate && hasDebtsProAccess));
    setIsScannerOpen(false);
    setIsModalOpen(true);
  };

  const categories = ["Kredi Kartı", "Konut", "Ev & Tasarruf Finansmanı", "Araç", "Dijital Abonelik", "Yapay Zeka", "Sağlık", "Eğitim", "Diğer"];

  const MONTH_NAMES = Array.from({ length: 12 }, (_, idx) => getMonthName(idx, "long"));

  // 1. Unpaid single debts for the selected period (or all unpaid if all-time) - MEMOIZED
  const thisMonthUnpaidSingleDebts = useMemo(() => {
    return debts.filter((d) => {
      if (d.paid >= d.amount) return false;
      if (selectedMonth === null || selectedYear === null) return true;
      const parts = parseDateParts(d.dueDate);
      if (!parts) return true;
      return parts.month === selectedMonth && parts.year === selectedYear;
    });
  }, [debts, selectedMonth, selectedYear]);

  // 2. Unpaid installments active in the selected period - MEMOIZED
  const thisMonthUnpaidInstallmentDebts = useMemo(() => {
    return installmentDebts.filter((inst) => {
      if (inst.paidInstallmentCount >= inst.installmentCount) return false;
      if (selectedMonth === null || selectedYear === null) return true;
      const startParts = parseDateParts(inst.firstDueDate);
      if (!startParts) return false;
      const monthDiff = (selectedYear - startParts.year) * 12 + (selectedMonth - startParts.month);
      const isActiveThisMonth = monthDiff >= 0 && monthDiff < inst.installmentCount;
      const isPaidThisMonth = inst.paidInstallmentCount > monthDiff;
      return isActiveThisMonth && !isPaidThisMonth;
    });
  }, [installmentDebts, selectedMonth, selectedYear]);

  // Unified items for this month's strategy priorities - MEMOIZED
  const monthlyUnifiedUnpaid = useMemo(() => {
    return [
      ...thisMonthUnpaidSingleDebts.map((d) => ({
        id: d.id,
        name: d.name,
        type: "direct" as const,
        remaining: Math.max(0, d.amount - d.paid),
        total: d.amount,
        paid: d.paid
      })),
      ...thisMonthUnpaidInstallmentDebts.map((inst) => {
        const monthly = inst.totalAmount / (inst.installmentCount || 1);
        return {
          id: inst.id,
          name: `${inst.name} (${selectedMonth !== null ? MONTH_NAMES[selectedMonth] : (isEn ? "This Month" : "Bu Ay")} ${isEn ? "Installment" : "Taksiti"})`,
          type: "installment" as const,
          remaining: monthly,
          total: monthly,
          paid: 0
        };
      })
    ];
  }, [thisMonthUnpaidSingleDebts, thisMonthUnpaidInstallmentDebts, selectedMonth, isEn]);

  // Unified items for all-time total principal burden - MEMOIZED
  const allTimeUnifiedUnpaid = useMemo(() => {
    return [
      ...debts.filter((d) => d.paid < d.amount).map((d) => ({
        id: d.id,
        name: d.name,
        type: "direct" as const,
        remaining: Math.max(0, d.amount - d.paid),
        total: d.amount,
        paid: d.paid
      })),
      ...installmentDebts.filter((inst) => inst.paidInstallmentCount < inst.installmentCount).map((inst) => {
        const monthly = inst.totalAmount / (inst.installmentCount || 1);
        const remainingPrincipal = inst.totalAmount - (inst.paidInstallmentCount * monthly);
        return {
          id: inst.id,
          name: `${inst.name} (${isEn ? `${inst.installmentCount - inst.paidInstallmentCount} left` : `Kalan ${inst.installmentCount - inst.paidInstallmentCount} Taksit`})`,
          type: "installment" as const,
          remaining: remainingPrincipal,
          total: inst.totalAmount,
          paid: inst.paidInstallmentCount * monthly
        };
      })
    ];
  }, [debts, installmentDebts, isEn]);

  // Candidates for priority action: prefer this month's obligations, or fallback to all-time if this month has none
  const priorityCandidates = useMemo(() => {
    return monthlyUnifiedUnpaid.length > 0 ? monthlyUnifiedUnpaid : allTimeUnifiedUnpaid;
  }, [monthlyUnifiedUnpaid, allTimeUnifiedUnpaid]);

  const thisMonthTotalRemaining = useMemo(() => {
    return stats?.thisMonthKalanBorc ?? monthlyUnifiedUnpaid.reduce((sum, ud) => sum + ud.remaining, 0);
  }, [stats?.thisMonthKalanBorc, monthlyUnifiedUnpaid]);

  const overallTotalRemaining = useMemo(() => {
    return stats?.remaining ?? allTimeUnifiedUnpaid.reduce((sum, ud) => sum + ud.remaining, 0);
  }, [stats?.remaining, allTimeUnifiedUnpaid]);

  const incomeVal = totalIncome || 0;
  
  const debtToIncomeRatio = incomeVal > 0 ? overallTotalRemaining / incomeVal : 0;
  const hasSmallDebts = useMemo(() => priorityCandidates.some((ud) => ud.remaining < 2000), [priorityCandidates]);
  const recommendedStrategy = (debtToIncomeRatio > 3 || !hasSmallDebts) ? "avalanche" : "snowball";

  const [activeStrategyView, setActiveStrategyView] = useState<"snowball" | "avalanche" | null>(null);
  const currentStrategyView = activeStrategyView || recommendedStrategy;

  const smallestDebt = useMemo(() => {
    return priorityCandidates.length > 0 
      ? [...priorityCandidates].sort((a, b) => a.remaining - b.remaining)[0] 
      : null;
  }, [priorityCandidates]);

  const largestDebt = useMemo(() => {
    return priorityCandidates.length > 0
      ? [...priorityCandidates].sort((a, b) => b.remaining - a.remaining)[0]
      : null;
  }, [priorityCandidates]);

  const handleSelectAllDebts = () => {
    if (selectedDebtIds.length === filteredDebts.length) {
      setSelectedDebtIds([]);
    } else {
      setSelectedDebtIds(filteredDebts.map((d) => d.id));
    }
  };

  const handleToggleSelectDebt = (id: number) => {
    if (selectedDebtIds.includes(id)) {
      setSelectedDebtIds(selectedDebtIds.filter((item) => item !== id));
    } else {
      setSelectedDebtIds([...selectedDebtIds, id]);
    }
  };

  const handleBulkAddSelectedToMonth = () => {
    if (selectedDebtIds.length === 0) return;
    const targetYear = selectedYear !== null ? selectedYear : new Date().getFullYear();
    const targetMonth = selectedMonth !== null ? selectedMonth : new Date().getMonth();
    const monthStr = String(targetMonth + 1).padStart(2, "0");

    let addedCount = 0;
    let skippedCount = 0;

    const newlyAddedNames: string[] = [];
    const itemsToSave: Partial<Debt>[] = [];

    selectedDebtIds.forEach((id) => {
      const d = debts.find((item) => item.id === id);
      if (d) {
        const dNameLower = d.name.trim().toLowerCase();

        // Check if debt with same name already exists in target month & year
        const existsInMonth = debts.some((existing) => {
          if (!existing.dueDate) return false;
          try {
            const eParts = existing.dueDate.split("-");
            if (eParts.length === 3) {
              const eYear = parseInt(eParts[0], 10);
              const eMonth = parseInt(eParts[1], 10) - 1;
              return (
                eMonth === targetMonth &&
                eYear === targetYear &&
                existing.name.trim().toLowerCase() === dNameLower
              );
            }
            const eDate = new Date(existing.dueDate);
            return (
              eDate.getMonth() === targetMonth &&
              eDate.getFullYear() === targetYear &&
              existing.name.trim().toLowerCase() === dNameLower
            );
          } catch {
            return false;
          }
        }) || newlyAddedNames.includes(dNameLower);

        if (existsInMonth) {
          skippedCount++;
          return;
        }

        let origDay = 15;
        if (d.dueDate) {
          try {
            const parts = d.dueDate.split("-");
            if (parts.length === 3) {
              const parsed = parseInt(parts[2], 10);
              if (!isNaN(parsed) && parsed >= 1 && parsed <= 31) {
                origDay = parsed;
              }
            }
          } catch {}
        }
        
        // Clamp day to max valid days in targetMonth of targetYear
        const maxDays = new Date(targetYear, targetMonth + 1, 0).getDate();
        const validDay = Math.min(origDay, maxDays);
        const dayStr = String(validDay).padStart(2, "0");
        const newDueDate = `${targetYear}-${monthStr}-${dayStr}`;

        const detected = detectProviderFromName(d.name, d.category);
        const resolvedProviderId = d.providerId || (detected ? detected.id : undefined);

        itemsToSave.push({
          name: d.name,
          amount: d.amount,
          paid: 0,
          category: d.category,
          dueDate: newDueDate,
          providerId: resolvedProviderId,
        });
        
        newlyAddedNames.push(dNameLower);
        addedCount++;
      }
    });

    if (itemsToSave.length > 0) {
      if (onSaveDebtBulk) {
        onSaveDebtBulk(itemsToSave);
      } else {
        itemsToSave.forEach((item) => onSaveDebt(item));
      }
    }

    setSelectedDebtIds([]);

    if (addedCount > 0 && skippedCount > 0) {
      alert(
        isEn
          ? `${addedCount} selected debts added to ${MONTH_NAMES[targetMonth]} ${targetYear}. (${skippedCount} skipped as already present.) 📋`
          : `Seçilen borçlardan ${addedCount} adedi ${MONTH_NAMES[targetMonth]} ${targetYear} ödenmemiş borçlarına eklendi. (${skippedCount} adet borç bu ayda zaten kayıtlı olduğu için tekrar eklenmedi.) 📋`
      );
    } else if (addedCount > 0) {
      alert(
        isEn
          ? `${addedCount} selected debts added to ${MONTH_NAMES[targetMonth]} ${targetYear}! 📋`
          : `Seçilen ${addedCount} borç ${MONTH_NAMES[targetMonth]} ${targetYear} ödenmemiş borçlarına eklendi! 📋`
      );
    } else if (skippedCount > 0) {
      alert(
        isEn
          ? `All selected debts (${skippedCount}) already exist in ${MONTH_NAMES[targetMonth]} ${targetYear}. 🛑`
          : `Seçilen borçların tamamı (${skippedCount} adet) ${MONTH_NAMES[targetMonth]} ${targetYear} listesinde zaten mevcut olduğu için ekleme yapılmadı! 🛑`
      );
    }
  };

  // --- BORÇ ŞABLONU SAKLAMA VE YÜKLEME ---
  const getSourceDebtsForTemplate = () => {
    const currentPeriodDebts = debts.filter((d) => {
      if (selectedMonth === null || selectedYear === null) return true;
      const dParts = parseDateParts(d.dueDate);
      if (!dParts) return true;
      return dParts.month === selectedMonth && dParts.year === selectedYear;
    });
    return currentPeriodDebts.length > 0 ? currentPeriodDebts : debts;
  };

  const handleOpenSaveTemplateModal = () => {
    const sourceDebts = getSourceDebtsForTemplate();
    if (sourceDebts.length === 0) {
      alert(isEn ? "No debts found to save! Please add at least one debt first." : "Saklanacak borç bulunamadı! Lütfen önce bu aya en az bir borç ekleyin.");
      return;
    }
    const defaultName = `${isEn ? "Debt_Template" : "Borc_Sablonu"}_${MONTH_NAMES[selectedMonthVal]}_${selectedYearVal}`;
    setTemplateNameInput(defaultName);
    setIsSaveTemplateModalOpen(true);
  };

  const executeSaveTemplate = async (destination: "file_picker" | "in_app" | "download" | "copy") => {
    if (!isPremium) {
      onUpgradeClick?.();
      return;
    }

    const sourceDebts = getSourceDebtsForTemplate();
    if (sourceDebts.length === 0) return;

    const templateData = sourceDebts.map((d) => {
      const detected = detectProviderFromName(d.name, d.category);
      const effectiveProviderId = d.providerId || (detected ? detected.id : undefined);
      return {
        name: d.name,
        amount: d.amount,
        category: d.category || "Diğer",
        dueDate: d.dueDate || "",
        providerId: effectiveProviderId,
      };
    });

    const jsonString = JSON.stringify(templateData, null, 2);
    let rawName = (templateNameInput || `Borc_Sablonu_${MONTH_NAMES[selectedMonthVal]}_${selectedYearVal}`).trim();
    if (!rawName) rawName = `Borc_Sablonu_${MONTH_NAMES[selectedMonthVal]}_${selectedYearVal}`;
    const baseName = rawName.replace(/\.json$/i, "");
    const fileName = `${baseName}.json`;
    const totalTemplateSum = sourceDebts.reduce((sum, d) => sum + d.amount, 0);

    // Save as fallback in localStorage single slot as well
    localStorage.setItem("saved_debt_template_json", jsonString);

    if (destination === "in_app") {
      const newTemplate = {
        id: String(Date.now()),
        name: baseName,
        date: new Date().toLocaleDateString(locale),
        count: templateData.length,
        totalAmount: totalTemplateSum,
        debts: templateData,
      };
      const updatedList = [newTemplate, ...namedTemplates.filter((t) => t.name !== baseName)];
      setNamedTemplates(updatedList);
      localStorage.setItem("user_named_debt_templates", JSON.stringify(updatedList));
      notify(isEn ? `✅ Template '${baseName}' (${templateData.length} debts) saved in app!` : `✅ '${baseName}' isimli şablon (${templateData.length} adet borç) uygulama hafızasına başarıyla kaydedildi!`);
      setIsSaveTemplateModalOpen(false);
      return;
    }

    if (destination === "copy") {
      try {
        await navigator.clipboard.writeText(jsonString);
        notify(isEn ? "✅ Template JSON copied to clipboard!" : "✅ Şablon JSON verisi panoya kopyalandı!");
        setIsSaveTemplateModalOpen(false);
      } catch {
        notify(isEn ? "⚠️ Failed to copy to clipboard." : "⚠️ Panoya kopyalama başarısız oldu.");
      }
      return;
    }

    const blob = new Blob([jsonString], { type: "application/json;charset=utf-8" });

    if (destination === "file_picker" && !Capacitor.isNativePlatform()) {
      // 1. Legacy Android WebView Bridge Check (only outside Capacitor)
      if (isAndroidAlarmBridgeAvailable()) {
        try {
          const isShared = shareAndroidNativeBackupFile(fileName, jsonString, "Borç Şablonu");
          if (isShared) {
            notify(`✅ '${fileName}' borç şablonu paylaşım ve kayıt menüsüne başarıyla aktarıldı!`);
            setIsSaveTemplateModalOpen(false);
            return;
          }
          const isSaved = saveAndroidNativeBackupFile(fileName, jsonString);
          if (isSaved) {
            notify(`✅ '${fileName}' borç şablonu İndirilenler klasörüne başarıyla kaydedildi!`);
            setIsSaveTemplateModalOpen(false);
            return;
          }
        } catch (androidErr) {
          console.warn("Android native save/share failed:", androidErr);
        }
      }

      // Check for WebView environment (calling navigator.share in WebView often crashes WebView container)
      const isWebViewEnv = typeof navigator !== "undefined" && (
        /wv|Android.*Build\/|Version\/[0-9.]+/i.test(navigator.userAgent) && !/Chrome\/[0-9.]+\s+Mobile/i.test(navigator.userAgent)
      );

      // 2. Browser Web Share API (only if safe & not in WebView)
      if (!isWebViewEnv && typeof navigator !== "undefined" && navigator.canShare) {
        try {
          const testFile = new File([blob], fileName, { type: "application/json" });
          if (navigator.canShare({ files: [testFile] })) {
            await navigator.share({
              title: "Borç Şablonu",
              text: `Bütçem Borç Şablonu (${fileName})`,
              files: [testFile],
            });
            notify(`✅ '${fileName}' borç şablonu seçilen konuma / uygulamaya başarıyla iletildi!`);
            setIsSaveTemplateModalOpen(false);
            return;
          }
        } catch (shareErr: any) {
          if (shareErr.name === "AbortError") return;
          console.warn("navigator.share bypassed, trying file picker or download:", shareErr);
        }
      }

      // 3. Desktop File System Access API
      const isMobileDevice = typeof navigator !== "undefined" && /Android|iPhone|iPad|iPod|Mobile|wv/i.test(navigator.userAgent);
      if (!isMobileDevice && typeof window !== "undefined" && "showSaveFilePicker" in window) {
        try {
          const handle = await (window as any).showSaveFilePicker({
            suggestedName: fileName,
            types: [{
              description: "JSON Borç Şablonu",
              accept: { "application/json": [".json"] }
            }]
          });
          const writable = await handle.createWritable();
          await writable.write(jsonString);
          await writable.close();
          notify(`✅ '${fileName}' borç şablonu başarıyla seçtiğiniz konuma kaydedildi!`);
          setIsSaveTemplateModalOpen(false);
          return;
        } catch (err: any) {
          if (err.name === "AbortError") return;
          console.warn("showSaveFilePicker error:", err);
        }
      }
    }

    // Direct download with custom name (Capacitor APK Cache+Documents+Share & Browser Safe)
    await downloadFileWithCustomName({
      fileName,
      content: jsonString,
      mimeType: "application/json",
      openShareSheet: destination === "file_picker",
      onSuccess: () => {
        notify(
          isEn
            ? `✅ ${templateData.length} debt templates exported as '${fileName}'!`
            : `✅ ${templateData.length} adet borç şablonu '${fileName}' adıyla dışa aktarıldı!`
        );
        setIsSaveTemplateModalOpen(false);
      },
      onError: () => {
        notify(
          isEn
            ? `⚠️ Could not export '${fileName}'.`
            : `⚠️ '${fileName}' dosyası dışa aktarılamadı.`
        );
        setIsSaveTemplateModalOpen(false);
      }
    });
  };

  const handleDeleteNamedTemplate = (id: string, name: string) => {
    if (!confirm(isEn ? `Delete template '${name}'?` : `'${name}' isimli şablonu silmek istediğinize emin misiniz?`)) return;
    const updated = namedTemplates.filter((t) => t.id !== id);
    setNamedTemplates(updated);
    localStorage.setItem("user_named_debt_templates", JSON.stringify(updated));
  };

  const handleImportTemplateItems = (items: Array<{ name: string; amount: number; category?: string; dueDate?: string; providerId?: string | null }>) => {
    if (!Array.isArray(items) || items.length === 0) {
      alert(isEn ? "No valid debt data found to import!" : "Yüklenecek geçerli borç verisi bulunamadı!");
      return;
    }

    const targetYear = selectedYear !== null ? selectedYear : new Date().getFullYear();
    const targetMonth = selectedMonth !== null ? selectedMonth : new Date().getMonth();
    const monthStr = String(targetMonth + 1).padStart(2, "0");

    let addedCount = 0;
    let skippedCount = 0;
    const itemsToSave: Partial<Debt>[] = [];
    const newlyAddedNames: string[] = [];

    items.forEach((item) => {
      if (!item.name || !item.amount) return;
      const dNameLower = item.name.trim().toLowerCase();

      // Check if debt with same name already exists in target month & year
      const existsInMonth = debts.some((existing) => {
        if (!existing.dueDate) return false;
        const eParts = parseDateParts(existing.dueDate);
        if (!eParts) return false;
        return (
          eParts.month === targetMonth &&
          eParts.year === targetYear &&
          existing.name.trim().toLowerCase() === dNameLower
        );
      }) || newlyAddedNames.includes(dNameLower);

      if (existsInMonth) {
        skippedCount++;
        return;
      }

      let origDay = 15;
      if (item.dueDate) {
        const parts = parseDateParts(item.dueDate);
        if (parts && parts.day) {
          origDay = parts.day;
        }
      }

      const maxDays = new Date(targetYear, targetMonth + 1, 0).getDate();
      const validDay = Math.min(origDay, maxDays);
      const dayStr = String(validDay).padStart(2, "0");
      const newDueDate = `${targetYear}-${monthStr}-${dayStr}`;

      // Extract providerId or auto-detect from name and category (supports both old and new templates)
      const detected = detectProviderFromName(item.name.trim(), item.category || "Diğer");
      const finalProviderId = item.providerId || (detected ? detected.id : undefined);

      itemsToSave.push({
        name: item.name.trim(),
        amount: Number(item.amount) || 0,
        paid: 0,
        category: item.category || "Diğer",
        dueDate: newDueDate,
        providerId: finalProviderId,
      });

      newlyAddedNames.push(dNameLower);
      addedCount++;
    });

    if (itemsToSave.length > 0) {
      if (onSaveDebtBulk) {
        onSaveDebtBulk(itemsToSave);
      } else {
        itemsToSave.forEach((itm) => onSaveDebt(itm));
      }
    }

    setIsTemplateModalOpen(false);

    const targetMonthName = MONTH_NAMES[targetMonth];
    if (addedCount > 0 && skippedCount > 0) {
      alert(isEn ? `📋 Loaded ${addedCount} debts into ${targetMonthName} ${targetYear}. (${skippedCount} skipped as already present.)` : `📋 Şablondan ${addedCount} adet borç ${targetMonthName} ${targetYear} dönemine yüklendi. (${skippedCount} adet borç bu ayda zaten kayıtlı olduğu için tekrar eklenmedi.)`);
    } else if (addedCount > 0) {
      alert(isEn ? `🎉 Loaded ${addedCount} debts into ${targetMonthName} ${targetYear}!` : `🎉 Şablondan ${addedCount} adet borç ${targetMonthName} ${targetYear} dönemine başarıyla yüklendi!`);
    } else if (skippedCount > 0) {
      alert(isEn ? `🛑 All ${skippedCount} debts already exist in ${targetMonthName} ${targetYear}.` : `🛑 Yüklenmek istenen borçların tamamı (${skippedCount} adet) ${targetMonthName} ${targetYear} listesinde zaten mevcut olduğu için ekleme yapılmadı.`);
    }
  };

  /**
   * Şablondan yeni ay için borçlar yüklendiğinde otomatik bildirim kurma mantığını tetikleyen fonksiyon
   */
  const createFromTemplate = (items: any[]) => {
    handleImportTemplateItems(items);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        const items = Array.isArray(parsed) ? parsed : (parsed.debts || []);
        createFromTemplate(items);
      } catch {
        alert(isEn ? "File could not be read or invalid JSON format!" : "Dosya okunamadı veya geçersiz JSON formatı!");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleLoadFromSavedStorage = () => {
    const saved = localStorage.getItem("saved_debt_template_json");
    if (!saved) {
      alert(isEn ? "No saved debt template found! Please use 'Save Template' first." : "Daha önce saklanmış herhangi bir borç şablonu bulunamadı! Lütfen önce 'Şablon Sakla' butonunu kullanarak borçlarınızı saklayın.");
      return;
    }
    try {
      const parsed = JSON.parse(saved);
      createFromTemplate(parsed);
    } catch {
      alert(isEn ? "Saved template data could not be read or is corrupted." : "Kayıtlı şablon verisi okunamadı veya bozuk.");
    }
  };

  const filteredDebts = useMemo(() => {
    return debts
      .filter((d) => {
        // 1. Tab filter
        if (activeTab === "unpaid" && d.paid >= d.amount) return false;
        if (activeTab === "paid" && d.paid < d.amount) return false;

        // 2. Search filter: match name, category, or amount
        if (searchQuery.trim()) {
          const q = searchQuery.trim().toLowerCase();
          const matchName = (d.name || "").toLowerCase().includes(q);
          const matchCategory = (d.category || "").toLowerCase().includes(q);
          const matchAmount = d.amount.toString().includes(q) || (d.amount - d.paid).toString().includes(q);
          if (!matchName && !matchCategory && !matchAmount) return false;
        }

        // 3. Period filter: strictly match selected month & year
        if (selectedMonth !== null && selectedYear !== null) {
          if (!d.dueDate) return true;
          const dParts = parseDateParts(d.dueDate);
          if (!dParts) return true;

          const selectedTime = selectedYear * 12 + selectedMonth;
          const debtTime = dParts.year * 12 + dParts.month;

          return debtTime === selectedTime;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === "amount_desc") {
          return b.amount - a.amount;
        }
        if (sortBy === "amount_asc") {
          return a.amount - b.amount;
        }
        if (sortBy === "due_date_asc" || sortBy === "due_date_desc") {
          const getDueTime = (dateStr?: string): number | null => {
            if (!dateStr || !dateStr.trim()) return null;
            const parts = parseDateParts(dateStr);
            if (parts) {
              return new Date(parts.year, parts.month, parts.day).getTime();
            }
            const parsed = new Date(dateStr).getTime();
            return Number.isFinite(parsed) ? parsed : null;
          };
          const timeA = getDueTime(a.dueDate);
          const timeB = getDueTime(b.dueDate);
          if (timeA === null && timeB === null) return 0;
          if (timeA === null) return 1;
          if (timeB === null) return -1;
          return sortBy === "due_date_asc" ? timeA - timeB : timeB - timeA;
        }
        return 0;
      });
  }, [debts, activeTab, searchQuery, selectedMonth, selectedYear, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredDebts.length / itemsPerPage));

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(1);
    }
  }, [totalPages, currentPage]);

  const paginatedDebts = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredDebts.slice(start, start + itemsPerPage);
  }, [filteredDebts, currentPage, itemsPerPage]);

  const handleToggleSelect = useCallback((id: number) => {
    setSelectedDebtIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  }, []);

  const handleSelectAllCurrentPage = useCallback(() => {
    const pageIds = paginatedDebts.map((d) => d.id);
    const allSelected = pageIds.every((id) => selectedDebtIds.includes(id));
    if (allSelected) {
      setSelectedDebtIds((prev) => prev.filter((id) => !pageIds.includes(id)));
    } else {
      setSelectedDebtIds((prev) => Array.from(new Set([...prev, ...pageIds])));
    }
  }, [paginatedDebts, selectedDebtIds]);

  const handleSelectAllFiltered = useCallback(() => {
    const allFilteredIds = filteredDebts.map((d) => d.id);
    const allSelected =
      allFilteredIds.length > 0 &&
      allFilteredIds.every((id) => selectedDebtIds.includes(id));
    if (allSelected) {
      setSelectedDebtIds((prev) => prev.filter((id) => !allFilteredIds.includes(id)));
    } else {
      setSelectedDebtIds((prev) => Array.from(new Set([...prev, ...allFilteredIds])));
    }
  }, [filteredDebts, selectedDebtIds]);

  const handleClearSelection = useCallback(() => {
    setSelectedDebtIds([]);
  }, []);

  const selectedDebtSummary = useMemo(() => {
    const selectedSet = new Set(selectedDebtIds);
    const selectedRecords = debts.filter((d) => selectedSet.has(d.id));
    let grossTotal = 0;
    let paidTotal = 0;
    let remainingTotal = 0;
    let unpaidCount = 0;

    const items: SelectionSummaryItem[] = selectedRecords.map((d) => {
      const amt = Math.max(0, Number(d.amount) || 0);
      const paid = Math.max(0, Number(d.paid) || 0);
      const rem = Math.max(0, amt - paid);
      grossTotal += amt;
      paidTotal += paid;
      remainingTotal += rem;
      if (rem > 0) unpaidCount++;
      const statusSuffix =
        rem <= 0
          ? isEn
            ? "Paid"
            : "Ödendi"
          : paid > 0
          ? isEn
            ? `Total ${format(amt)} • Paid ${format(paid)}`
            : `Toplam ${format(amt)} • Ödenen ${format(paid)}`
          : d.dueDate
          ? isEn
            ? `Due: ${d.dueDate}`
            : `Vade: ${d.dueDate}`
          : undefined;

      return {
        id: d.id,
        name: d.name,
        amount: rem > 0 ? rem : amt,
        secondaryLabel: statusSuffix,
      };
    });

    return {
      items,
      grossTotal,
      paidTotal,
      remainingTotal,
      unpaidCount,
      allOnPageSelected:
        paginatedDebts.length > 0 &&
        paginatedDebts.every((d) => selectedSet.has(d.id)),
      allFilteredSelected:
        filteredDebts.length > 0 &&
        filteredDebts.every((d) => selectedSet.has(d.id)),
    };
  }, [selectedDebtIds, debts, paginatedDebts, filteredDebts, format, isEn]);

  const handlePaySelected = useCallback(() => {
    if (selectedDebtIds.length === 0) return;
    let count = 0;
    selectedDebtIds.forEach((id) => {
      const debt = debts.find((d) => d.id === id);
      if (debt && debt.paid < debt.amount) {
        onToggleDebtPaid(id);
        count++;
      }
    });
    if (triggerToast) {
      triggerToast(
        isEn
          ? `🎉 ${count > 0 ? count : selectedDebtIds.length} debts marked as Paid!`
          : `🎉 ${count > 0 ? count : selectedDebtIds.length} adet borç 'Ödendi' olarak işaretlendi!`
      );
    }
    setSelectedDebtIds([]);
  }, [selectedDebtIds, debts, onToggleDebtPaid, triggerToast, isEn]);

  const renderPagination = (position: "top" | "bottom") => {
    if (totalPages <= 1) return null;
    return (
      <div className={`flex items-center justify-center gap-1.5 py-2.5 px-2 bg-white/60 dark:bg-slate-800/60 backdrop-blur-sm rounded-2xl border border-slate-200/50 dark:border-slate-700/50 shadow-xs ${position === "top" ? "mb-3" : "mt-3"}`}>
        <span className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider mr-2 hidden sm:inline">
          {isEn ? "Page:" : "Sayfa:"}
        </span>
        <button
          onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
          disabled={currentPage === 1}
          className="px-3 py-1.5 text-xs font-bold rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-indigo-50 dark:hover:bg-slate-600 transition cursor-pointer"
        >
          {isEn ? "Prev" : "Önceki"}
        </button>
        <div className="flex items-center gap-1 overflow-x-auto max-w-[240px] px-1 py-0.5">
          {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
            <button
              key={pageNum}
              onClick={() => setCurrentPage(pageNum)}
              className={`w-8 h-8 shrink-0 text-xs font-black rounded-xl transition-all cursor-pointer flex items-center justify-center ${
                currentPage === pageNum
                  ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/30 scale-105"
                  : "bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600"
              }`}
            >
              {pageNum}
            </button>
          ))}
        </div>
        <button
          onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
          disabled={currentPage === totalPages}
          className="px-3 py-1.5 text-xs font-bold rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-indigo-50 dark:hover:bg-slate-600 transition cursor-pointer"
        >
          {isEn ? "Next" : "Sonraki"}
        </button>
      </div>
    );
  };

  // Helpers for formatting numbers with dots (e.g., 100.000.000)
  const formatNumberWithDots = (val: string): string => {
    // Strip everything except digits
    const cleaned = val.replace(/\D/g, "");
    if (!cleaned) return "";
    return cleaned.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  };

  const parseNumberFromDots = (val: string): number => {
    const cleaned = val.replace(/\./g, "");
    return parseFloat(cleaned) || 0;
  };

  // Selected period calculations - MEMOIZED
  const selectedYearVal = selectedYear !== null ? selectedYear : new Date().getFullYear();
  const selectedMonthVal = selectedMonth !== null ? selectedMonth : new Date().getMonth();

  const debtsInPeriod = useMemo(() => {
    return debts.filter((d) => {
      if (selectedMonth === null || selectedYear === null) return true;
      if (!d.dueDate) return true;
      try {
        const dDate = new Date(d.dueDate);
        return dDate.getMonth() === selectedMonth && dDate.getFullYear() === selectedYear;
      } catch { return true; }
    });
  }, [debts, selectedMonth, selectedYear]);
  
  // Sadece o ayki ödenmemiş eklenmiş borçlar (alttaki borç kartlarıyla %100 birebir örtüşür, taksitler kesinlikle hariç)
  const currentMonthUnpaidDebts = useMemo(() => {
    return debts.filter((d) => {
      // 1. Sadece ödenmemiş borçlar
      if (d.paid >= d.amount) return false;

      // 2. Seçili ay ve yıl filtresi (alttaki borç listesiyle birebir aynı parseDateParts mantığı)
      if (selectedMonth !== null && selectedYear !== null) {
        if (!d.dueDate) return true;
        const dParts = parseDateParts(d.dueDate);
        if (!dParts) return true;

        const selectedTime = selectedYear * 12 + selectedMonth;
        const debtTime = dParts.year * 12 + dParts.month;
        return debtTime === selectedTime;
      }
      return true;
    });
  }, [debts, selectedMonth, selectedYear]);

  // O ayki ödenmemiş borç kartlarının toplam borç miktarı
  const currentMonthUnpaidDebtsTotal = useMemo(() => {
    return currentMonthUnpaidDebts.reduce((sum, d) => sum + (Number(d.amount) || 0), 0);
  }, [currentMonthUnpaidDebts]);

  const currentMonthUnpaidDebtsCount = currentMonthUnpaidDebts.length;

  const installmentsInPeriod = useMemo(() => {
    return installmentDebts.map((inst) => {
      const perMonth = inst.totalAmount / (inst.installmentCount || 1);
      if (selectedMonth === null || selectedYear === null) {
        return {
          due: inst.totalAmount,
          paid: inst.paidInstallmentCount * perMonth,
        };
      }
      const startDate = new Date(inst.firstDueDate);
      const startYear = startDate.getFullYear();
      const startMonth = startDate.getMonth();
      const monthDiffCalc = (selectedYear - startYear) * 12 + (selectedMonth - startMonth);
      const isCurrentlyActive = monthDiffCalc >= 0 && monthDiffCalc < inst.installmentCount;
      const isCurrentlyPaid = inst.paidInstallmentCount > monthDiffCalc;
      return {
        due: isCurrentlyActive ? perMonth : 0,
        paid: (isCurrentlyActive && isCurrentlyPaid) ? perMonth : 0,
      };
    });
  }, [installmentDebts, selectedMonth, selectedYear]);

  // Monthly filtered stats (used as fallback or extra if needed)
  const totalAmount = useMemo(() => {
    return debtsInPeriod.reduce((sum, d) => sum + d.amount, 0) + 
      installmentsInPeriod.reduce((sum, item) => sum + item.due, 0);
  }, [debtsInPeriod, installmentsInPeriod]);

  const totalPaid = useMemo(() => {
    return debtsInPeriod.reduce((sum, d) => sum + d.paid, 0) + 
      installmentsInPeriod.reduce((sum, item) => sum + item.paid, 0);
  }, [debtsInPeriod, installmentsInPeriod]);

  const totalRemaining = totalAmount - totalPaid;

  // True lifetime overall aggregates (un-filtered by period, representing actual total debt burden including contact-based payables)
  const currentUserLocal = localStorage.getItem("currentUser") || "anonymous";
  const spaceKeyLocal = currentUserLocal !== "anonymous" ? `user_${currentUserLocal}` : "user_anonymous";
  const savedContactTxsStrLocal = localStorage.getItem(`${spaceKeyLocal}_contacts_transactions`);
  let contactPayablesTotalLocal = 0;
  let contactPayablesPaidLocal = 0;
  if (savedContactTxsStrLocal) {
    try {
      const txs = JSON.parse(savedContactTxsStrLocal);
      if (Array.isArray(txs)) {
        txs.forEach((t: any) => {
          if (t.type === "payable") {
            const amt = Number(t.amount) || 0;
            contactPayablesTotalLocal += amt;
            if (t.isPaid) {
              contactPayablesPaidLocal += amt;
            }
          }
        });
      }
    } catch (e) {
      console.error("Error loading contact transactions in DebtList:", e);
    }
  }

  const allTimeTotalAmount = debts.reduce((sum, d) => sum + d.amount, 0) + 
    installmentDebts.reduce((sum, inst) => sum + inst.totalAmount, 0) +
    contactPayablesTotalLocal;

  const allTimeTotalPaid = debts.reduce((sum, d) => sum + d.paid, 0) + 
    installmentDebts.reduce((sum, inst) => sum + (inst.paidInstallmentCount * (inst.totalAmount / (inst.installmentCount || 1))), 0) +
    contactPayablesPaidLocal;

  const allTimeRemaining = allTimeTotalAmount - allTimeTotalPaid;

  const simpleDebtsDueThisMonth = debts.filter(d => {
    if (!d.dueDate) return d.paid < d.amount;
    try {
      const dDate = new Date(d.dueDate);
      const dMonth = dDate.getMonth();
      const dYear = dDate.getFullYear();
      
      const isUnpaid = d.paid < d.amount;
      const isDueThisMonth = dYear === selectedYearVal && dMonth === selectedMonthVal;
      
      const selectedTime = selectedYearVal * 12 + selectedMonthVal;
      const dueTime = dYear * 12 + dMonth;
      const isOverdue = selectedTime > dueTime && isUnpaid;
      
      return isDueThisMonth || isOverdue;
    } catch { return d.paid < d.amount; }
  });
  const simpleDueThisMonthAmount = simpleDebtsDueThisMonth.reduce((sum, d) => sum + (d.amount - d.paid), 0);

  const installmentsDueThisMonthAmount = installmentDebts.reduce((sum, inst) => {
    const startDate = new Date(inst.firstDueDate);
    const startYear = startDate.getFullYear();
    const startMonth = startDate.getMonth();
    const monthDiff = (selectedYearVal - startYear) * 12 + (selectedMonthVal - startMonth);
    const isActiveThisMonth = monthDiff >= 0 && monthDiff < inst.installmentCount;
    const isPaidThisMonth = inst.paidInstallmentCount > monthDiff;
    if (isActiveThisMonth && !isPaidThisMonth) {
      return sum + (inst.totalAmount / inst.installmentCount);
    }
    return sum;
  }, 0);

  let periodContactPayablesRemainingLocal = 0;
  if (savedContactTxsStrLocal) {
    try {
      const txs = JSON.parse(savedContactTxsStrLocal);
      if (Array.isArray(txs)) {
        txs.forEach((t: any) => {
          if (t.type === "payable" && !t.isPaid) {
            const amt = Number(t.amount) || 0;
            if (selectedMonthVal === null || selectedYearVal === null) {
              periodContactPayablesRemainingLocal += amt;
            } else {
              if (t.dueDate) {
                try {
                  const dDate = new Date(t.dueDate);
                  const dMonth = dDate.getMonth();
                  const dYear = dDate.getFullYear();
                  if (dYear === selectedYearVal && dMonth === selectedMonthVal) {
                    periodContactPayablesRemainingLocal += amt;
                  } else {
                    const selectedTime = selectedYearVal * 12 + selectedMonthVal;
                    const dueTime = dYear * 12 + dMonth;
                    if (selectedTime > dueTime) {
                      periodContactPayablesRemainingLocal += amt;
                    }
                  }
                } catch {
                  periodContactPayablesRemainingLocal += amt;
                }
              } else {
                periodContactPayablesRemainingLocal += amt;
              }
            }
          }
        });
      }
    } catch {}
  }

  const dueThisMonthAmount = simpleDueThisMonthAmount + installmentsDueThisMonthAmount + periodContactPayablesRemainingLocal;

  const handleOpenAdd = () => {
    setModalTitle(isEn ? "Add New Debt" : "Yeni Borç Ekle");
    setDebtId(undefined);
    setName("");
    setAmount("");
    setPaid("0");
    setCategory("Diğer");
    setDueDate("");
    setProviderId(undefined);
    setCreateAlarm(false);
    setIsInstallment(false);
    setInstallmentCount("12");
    setIsModalOpen(true);
  };

  const handleOpenEdit = useCallback((d: Debt) => {
    setModalTitle(isEn ? "Edit Debt" : "Borç Düzenle");
    setDebtId(d.id);
    setName(d.name);
    setAmount(formatNumberWithDots(d.amount.toString()));
    setPaid(formatNumberWithDots(d.paid.toString()));
    setCategory(d.category);
    setDueDate(d.dueDate || "");
    const detected = detectProviderFromName(d.name, d.category);
    setProviderId(d.providerId || (detected ? detected.id : undefined));
    setCreateAlarm(false);
    setIsInstallment(false);
    setIsModalOpen(true);
  }, [isEn]);

  useEffect(() => {
    if (focusedDebtId) {
      const d = debts.find((x) => x.id === focusedDebtId);
      if (d) {
        if (d.paid >= d.amount) {
          setActiveTab("paid");
        } else {
          setActiveTab("unpaid");
        }
        handleOpenEdit(d);
        setTimeout(() => {
          const el = document.getElementById(`debt-card-${focusedDebtId}`);
          if (el) {
            el.scrollIntoView({ behavior: "smooth", block: "center" });
            el.classList.add("ring-4", "ring-indigo-500", "scale-[1.03]");
            setTimeout(() => {
              el.classList.remove("ring-4", "ring-indigo-500", "scale-[1.03]");
            }, 3000);
          }
        }, 400);
      }
      if (setFocusedDebtId) {
        setFocusedDebtId(null);
      }
    }
  }, [focusedDebtId, debts, setFocusedDebtId]);

  const handleSave = () => {
    const parsedAmount = parseNumberFromDots(amount);
    const parsedPaid = parseNumberFromDots(paid);

    if (!name.trim()) {
      alert(isEn ? "Please enter a valid debt name." : "Lütfen geçerli bir borç adı giriniz.");
      return;
    }
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      alert(isEn ? "Please enter a debt amount greater than zero." : "Lütfen sıfırdan büyük bir borç tutarı giriniz.");
      return;
    }
    if (parsedPaid > parsedAmount) {
      alert(isEn ? "Paid amount cannot exceed total debt." : "Ödenen tutar, toplam borç tutarından büyük olamaz.");
      return;
    }

    if (isInstallment && debtId === undefined) {
      const count = parseInt(installmentCount) || 12;
      if (count <= 0) {
        alert(isEn ? "Please enter a valid installment count (at least 1)." : "Lütfen geçerli bir taksit sayısı giriniz (en az 1).");
        return;
      }
      const perMonth = parsedAmount / count;
      const paidCount = Math.min(count, Math.round(parsedPaid / perMonth));

      if (onSaveInstallment) {
        onSaveInstallment({
          name: name.trim(),
          totalAmount: parsedAmount,
          installmentCount: count,
          paidInstallmentCount: paidCount,
          firstDueDate: dueDate || new Date().toISOString().slice(0, 10),
          providerId: providerId || null,
        });
      }
    } else {
      if (createAlarm && !dueDate) {
        alert(isEn ? "Please select a valid due date to set an alarm." : "Klasik alarm kurulabilmesi için lütfen geçerli bir Vade Tarihi seçiniz.");
        return;
      }
      onSaveDebt({
        id: debtId,
        name: name.trim(),
        amount: parsedAmount,
        paid: parsedPaid,
        category,
        dueDate,
        providerId: providerId || null,
      }, isPremium ? createAlarm : false);
    }

    setIsModalOpen(false);
  };

  // Plain HTML Print & PDF trigger functions
  const handlePrint = async (isPdf = false): Promise<boolean> => {
    const filtered = filteredDebts;
    const hasAnyReportData = filtered.length > 0 || (isPdf && (installmentDebts.length > 0 || expenses.length > 0));
    if (!hasAnyReportData) {
      notify(isEn ? "No debt records found to print or export as PDF." : "Yazdırılacak veya PDF oluşturulacak borç kaydı bulunamadı.");
      return false;
    }

    if (isPdf) {
      if (isGeneratingPdf) return false;
      setIsGeneratingPdf(true);
      try {
        const doc = new jsPDF();

        // Let's safe-convert Turkish strings and currency glyphs for standard Helvetica PDF compatibility
        const safeText = (text: string | number | undefined | null) => {
          if (text === undefined || text === null) return "";
          const map: { [key: string]: string } = {
            'ç': 'c', 'Ç': 'C',
            'ğ': 'g', 'Ğ': 'G',
            'ı': 'i', 'İ': 'I',
            'ö': 'o', 'Ö': 'O',
            'ş': 's', 'Ş': 'S',
            'ü': 'u', 'Ü': 'U',
            '₺': 'TL', '€': 'EUR', '£': 'GBP'
          };
          return String(text).replace(/[çÇğĞıİöÖşŞüÜ₺€£]/g, (match) => map[match] || match);
        };
        const formatPdfVal = (val: number) => safeText(format(val));
        const clipText = (text: string | number | undefined | null, maxLen: number) => {
          const clean = safeText(text).trim();
          return clean.length > maxLen ? `${clean.slice(0, Math.max(1, maxLen - 2))}..` : clean;
        };

        // Header Banner Box
        doc.setFillColor(30, 41, 59); // slate-800
        doc.rect(0, 0, 210, 32, "F");

        // Header Text
        doc.setTextColor(255, 255, 255);
        doc.setFont("Helvetica", "bold");
        doc.setFontSize(18);
        doc.text("Butcem Pro - Borc Durum Raporu", 15, 18);

        doc.setFont("Helvetica", "normal");
        doc.setFontSize(9);
        doc.setTextColor(226, 232, 240);
        const activeText = activeTab === "unpaid" ? "Odenmemis" : activeTab === "paid" ? "Odenmis" : "Tumu";
        doc.text(`Tarih: ${new Date().toLocaleDateString("tr-TR")} | Borc Grubu: ${safeText(activeText)}`, 15, 26);

        // Section
        doc.setFontSize(11);
        doc.setFont("Helvetica", "bold");
        doc.setTextColor(15, 23, 42); // slate-900
        doc.text(safeText("Borç Detayları Listesi"), 15, 45);

        // Draw horizontal line
        doc.setDrawColor(148, 163, 184);
        doc.setLineWidth(0.5);
        doc.line(15, 48, 195, 48);

        let yPos = 56;

        // Table Header row
        doc.setFillColor(241, 245, 249); // slate-100
        doc.rect(15, yPos - 5, 180, 8, "F");

        doc.setFontSize(9);
        doc.setFont("Helvetica", "bold");
        doc.setTextColor(51, 65, 85); // slate-700
        doc.text(safeText("Borç Adı"), 18, yPos);
        doc.text(safeText("Kategori"), 70, yPos);
        doc.text(safeText("Son Ödeme"), 105, yPos);
        doc.text(safeText("Tutar"), 140, yPos);
        doc.text(safeText("Ödenen"), 168, yPos);

        // Separator
        doc.setDrawColor(226, 232, 240);
        doc.line(15, yPos + 4, 195, yPos + 4);
        yPos += 10;

        if (filtered.length === 0) {
          doc.setFont("Helvetica", "normal");
          doc.setTextColor(100, 116, 139);
          doc.text(safeText("Bu sekmede kayitli borc bulunmamaktadir."), 18, yPos);
          yPos += 10;
        } else {
          // Row elements
          filtered.forEach((d) => {
            if (yPos > 270) {
              doc.addPage();
              yPos = 25;
              doc.setFillColor(241, 245, 249);
              doc.rect(15, yPos - 5, 180, 8, "F");
              doc.setFont("Helvetica", "bold");
              doc.setTextColor(51, 65, 85);
              doc.text(safeText("Borç Adı"), 18, yPos);
              doc.text(safeText("Kategori"), 70, yPos);
              doc.text(safeText("Son Ödeme"), 105, yPos);
              doc.text(safeText("Tutar"), 140, yPos);
              doc.text(safeText("Ödenen"), 168, yPos);
              doc.line(15, yPos + 4, 195, yPos + 4);
              yPos += 10;
            }

            doc.setFont("Helvetica", "normal");
            doc.setTextColor(30, 41, 59);
            doc.text(clipText(d.name, 26), 18, yPos);
            doc.text(clipText(d.category, 16), 70, yPos);
            doc.text(safeText(d.dueDate || "Belirtilmemis"), 105, yPos);
            doc.text(formatPdfVal(d.amount), 140, yPos);
            doc.text(formatPdfVal(d.paid), 168, yPos);

            doc.setDrawColor(241, 245, 249);
            doc.line(15, yPos + 3, 195, yPos + 3);
            yPos += 8;
          });
        }

        // Totals Box
        if (yPos > 250) {
          doc.addPage();
          yPos = 25;
        }

        yPos += 5;
        doc.setFillColor(248, 250, 252); // slate-50
        doc.rect(15, yPos - 4, 180, 22, "F");
        doc.setFont("Helvetica", "bold");
        doc.setDrawColor(203, 213, 225);
        doc.rect(15, yPos - 4, 180, 22, "S");

        doc.setFontSize(9);
        doc.setTextColor(15, 23, 42);
        const totalAmount = filtered.reduce((s, d) => s + d.amount, 0);
        const totalPaid = filtered.reduce((s, d) => s + d.paid, 0);
        const totalRemaining = totalAmount - totalPaid;

        doc.text(safeText("TOPLAM BORÇ:"), 18, yPos + 2);
        doc.text(formatPdfVal(totalAmount), 54, yPos + 2);

        doc.text(safeText("TOPLAM ÖDENEN:"), 18, yPos + 9);
        doc.text(formatPdfVal(totalPaid), 54, yPos + 9);

        doc.text(safeText("KALAN ÖDENECEK BORÇ:"), 105, yPos + 5);
        doc.setFontSize(11);
        doc.setTextColor(220, 38, 38); // red-600
        doc.text(formatPdfVal(totalRemaining), 105, yPos + 12);

        // Footnote
        doc.setFontSize(8);
        doc.setTextColor(100, 116, 139);
        doc.text(safeText("Butcem Pro Akıllı Finans Yonetim Sistemi | v1.0"), 15, 285);

        // --- PAGE 2: TAKSITLI ALISVERISLER VE KREDILER ---
        doc.addPage();

        doc.setFillColor(15, 23, 42); // slate-900
        doc.rect(0, 0, 210, 24, "F");
        doc.setTextColor(255, 255, 255);
        doc.setFont("Helvetica", "bold");
        doc.setFontSize(14);
        doc.text("Butcem Pro - Taksitli Alisverisler ve Krediler", 15, 15);

        doc.setFontSize(10);
        doc.setFont("Helvetica", "bold");
        doc.setTextColor(15, 23, 42);

        const periodStr = selectedMonth !== null && selectedYear !== null
          ? `${selectedMonth + 1} / ${selectedYear}`
          : "Tum Zamanlar (Filtresiz)";
        doc.text(safeText(`Secilen Donem Taksit Detaylari (${periodStr})`), 15, 38);

        doc.setDrawColor(148, 163, 184);
        doc.setLineWidth(0.5);
        doc.line(15, 41, 195, 41);

        let tYPos = 49;

        doc.setFillColor(241, 245, 249);
        doc.rect(15, tYPos - 5, 180, 8, "F");
        doc.setFontSize(9);
        doc.setFont("Helvetica", "bold");
        doc.setTextColor(51, 65, 85);
        doc.text(safeText("Taksit / Kredi Adı"), 18, tYPos);
        doc.text(safeText("Baslangic"), 75, tYPos);
        doc.text(safeText("Taksit Durumu"), 105, tYPos);
        doc.text(safeText("Aylik Taksit"), 140, tYPos);
        doc.text(safeText("Toplam Tutar"), 168, tYPos);

        doc.setDrawColor(226, 232, 240);
        doc.line(15, tYPos + 4, 195, tYPos + 4);
        tYPos += 10;

        let instList: any[] = [];
        if (selectedMonth !== null && selectedYear !== null) {
          instList = installmentDebts.map((inst) => {
            const startDate = new Date(inst.firstDueDate || "");
            const startYear = startDate.getFullYear();
            const startMonth = startDate.getMonth();
            const monthDiff = (selectedYear - startYear) * 12 + (selectedMonth - startMonth);
            const isActive = monthDiff >= 0 && monthDiff < inst.installmentCount;
            const isPaid = inst.paidInstallmentCount > monthDiff;
            const installmentNoStr = isActive ? `${monthDiff + 1} / ${inst.installmentCount}` : "Pasif/Bitti";
            const paymentThisMonth = isActive ? (inst.totalAmount / (inst.installmentCount || 1)) : 0;
            return {
              ...inst,
              isActive,
              isPaid,
              installmentNoStr,
              paymentThisMonth
            };
          }).filter(item => item.isActive);
        } else {
          instList = installmentDebts.map((inst) => ({
            ...inst,
            isActive: true,
            isPaid: inst.paidInstallmentCount >= inst.installmentCount,
            installmentNoStr: `${inst.paidInstallmentCount} / ${inst.installmentCount}`,
            paymentThisMonth: inst.totalAmount / (inst.installmentCount || 1)
          }));
        }

        if (instList.length === 0) {
          doc.setFont("Helvetica", "normal");
          doc.setTextColor(100, 116, 139);
          doc.text(safeText("Bu doneme ait aktif taksitli harcama veya taksitli kredi bulunmuyor."), 18, tYPos + 5);
          tYPos += 15;
        } else {
          instList.forEach((inst) => {
            if (tYPos > 260) {
              doc.addPage();
              tYPos = 25;
              doc.setFillColor(241, 245, 249);
              doc.rect(15, tYPos - 5, 180, 8, "F");
              doc.setFont("Helvetica", "bold");
              doc.setTextColor(51, 65, 85);
              doc.text(safeText("Taksit / Kredi Adı"), 18, tYPos);
              doc.text(safeText("Baslangic"), 75, tYPos);
              doc.text(safeText("Taksit Durumu"), 105, tYPos);
              doc.text(safeText("Aylik Taksit"), 140, tYPos);
              doc.text(safeText("Toplam Tutar"), 168, tYPos);
              doc.line(15, tYPos + 4, 195, tYPos + 4);
              tYPos += 10;
            }

            doc.setFont("Helvetica", "normal");
            doc.setTextColor(30, 41, 59);
            doc.text(clipText(inst.name || "Taksit", 28), 18, tYPos);
            doc.text(safeText(inst.firstDueDate || "-"), 75, tYPos);

            const statusText = inst.isPaid ? "Odenmis" : `${inst.installmentNoStr}`;
            doc.text(safeText(statusText), 105, tYPos);

            const monthlyPay = inst.totalAmount / (inst.installmentCount || 1);
            doc.text(formatPdfVal(monthlyPay), 140, tYPos);
            doc.text(formatPdfVal(inst.totalAmount), 168, tYPos);

            doc.setDrawColor(241, 245, 249);
            doc.line(15, tYPos + 3, 195, tYPos + 3);
            tYPos += 9;
          });
        }

        const totalInstallmentsSum = instList.reduce((sum, item) => sum + (item.paymentThisMonth || 0), 0);
        doc.setFillColor(248, 250, 252);
        doc.rect(15, tYPos, 180, 12, "F");
        doc.setDrawColor(203, 213, 225);
        doc.rect(15, tYPos, 180, 12, "S");
        doc.setFont("Helvetica", "bold");
        doc.setTextColor(15, 23, 42);
        doc.text(safeText("SECILEN DONEM TOPLAM TAKSIT ODEMESI:"), 18, tYPos + 8);
        doc.text(formatPdfVal(totalInstallmentsSum), 140, tYPos + 8);

        doc.setFontSize(8);
        doc.setTextColor(100, 116, 139);
        doc.text(safeText("Butcem Pro Akıllı Finans Yonetim Sistemi | v1.0"), 15, 285);

        // --- PAGE 3: DONEM GIDER DETAYLARI VE HARCAMALAR ---
        doc.addPage();

        doc.setFillColor(15, 23, 42);
        doc.rect(0, 0, 210, 24, "F");
        doc.setTextColor(255, 255, 255);
        doc.setFont("Helvetica", "bold");
        doc.setFontSize(14);
        doc.text("Butcem Pro - Harcamalar ve Donemsel Giderler", 15, 15);

        doc.setFontSize(10);
        doc.setFont("Helvetica", "bold");
        doc.setTextColor(15, 23, 42);
        doc.text(safeText(`Secilen Donem Harcama ve Gider Raporu (${periodStr})`), 15, 38);

        doc.setDrawColor(148, 163, 184);
        doc.setLineWidth(0.5);
        doc.line(15, 41, 195, 41);

        let eYPos = 49;

        doc.setFillColor(241, 245, 249);
        doc.rect(15, eYPos - 5, 180, 8, "F");
        doc.setFontSize(9);
        doc.setFont("Helvetica", "bold");
        doc.setTextColor(51, 65, 85);
        doc.text(safeText("Gider Basligi"), 18, eYPos);
        doc.text(safeText("Gider Kategorisi"), 80, eYPos);
        doc.text(safeText("Harcama Tarihi"), 122, eYPos);
        doc.text(safeText("Tutar"), 165, eYPos);

        doc.setDrawColor(226, 232, 240);
        doc.line(15, eYPos + 4, 195, eYPos + 4);
        eYPos += 10;

        let filteredExpensesList: any[] = [];
        if (selectedMonth !== null && selectedYear !== null) {
          filteredExpensesList = expenses.filter((e) => {
            if (!e.date) return false;
            try {
              const expDate = new Date(e.date);
              return expDate.getMonth() === selectedMonth && expDate.getFullYear() === selectedYear;
            } catch {
              return false;
            }
          });
        } else {
          filteredExpensesList = [...expenses];
        }

        if (filteredExpensesList.length === 0) {
          doc.setFont("Helvetica", "normal");
          doc.setTextColor(100, 116, 139);
          doc.text(safeText("Bu doneme ait kayitli harcama veya bütce gideri bulunmuyor."), 18, eYPos + 5);
          eYPos += 15;
        } else {
          filteredExpensesList.forEach((exp) => {
            if (eYPos > 260) {
              doc.addPage();
              eYPos = 25;
              doc.setFillColor(241, 245, 249);
              doc.rect(15, eYPos - 5, 180, 8, "F");
              doc.setFont("Helvetica", "bold");
              doc.setTextColor(51, 65, 85);
              doc.text(safeText("Gider Basligi"), 18, eYPos);
              doc.text(safeText("Gider Kategorisi"), 80, eYPos);
              doc.text(safeText("Harcama Tarihi"), 122, eYPos);
              doc.text(safeText("Tutar"), 165, eYPos);
              doc.line(15, eYPos + 4, 195, eYPos + 4);
              eYPos += 10;
            }

            doc.setFont("Helvetica", "normal");
            doc.setTextColor(30, 41, 59);
            doc.text(clipText(exp.title || exp.description || "Gider", 30), 18, eYPos);
            doc.text(clipText(exp.category || "Genel", 18), 80, eYPos);
            doc.text(safeText(exp.date || "-"), 122, eYPos);
            doc.text(formatPdfVal(exp.amount || 0), 165, eYPos);

            doc.setDrawColor(241, 245, 249);
            doc.line(15, eYPos + 3, 195, eYPos + 3);
            eYPos += 9;
          });
        }

        const totalExpensesSum = filteredExpensesList.reduce((sum, item) => sum + (item.amount || 0), 0);
        doc.setFillColor(248, 250, 252);
        doc.rect(15, eYPos, 180, 12, "F");
        doc.setDrawColor(203, 213, 225);
        doc.rect(15, eYPos, 180, 12, "S");
        doc.setFont("Helvetica", "bold");
        doc.setTextColor(15, 23, 42);
        doc.text(safeText("SECILEN DONEM TOPLAM KAYITLI GIDER TUTARI:"), 18, eYPos + 8);
        doc.text(formatPdfVal(totalExpensesSum), 140, eYPos + 8);

        doc.setFontSize(8);
        doc.setTextColor(100, 116, 139);
        doc.text(safeText("Butcem Pro Akıllı Finans Yonetim Sistemi | v1.0"), 15, 285);

        const pdfFileName = `Butcem_Pro_Borc_Raporu_${new Date().toISOString().slice(0, 10)}.pdf`;
        const savedOk = await savePdfDocument(doc, pdfFileName);
        if (savedOk) {
          notify(
            isEn
              ? `📄 Debt Status Report (${pdfFileName}) is ready!`
              : `📄 Borç Durum Raporu (${pdfFileName}) başarıyla hazırlandı!`
          );
        } else {
          notify(
            isEn
              ? "⚠️ Could not save PDF file. Please try again."
              : "⚠️ PDF dosyası kaydedilemedi. Lütfen tekrar deneyin."
          );
        }
        return savedOk;
      } catch (pdfErr: any) {
        console.error("PDF export error:", pdfErr);
        notify(
          isEn
            ? `Error generating PDF: ${pdfErr?.message || "Unknown error"}`
            : `PDF oluşturulurken hata oluştu: ${pdfErr?.message || "Bilinmeyen hata"}`
        );
        return false;
      } finally {
        setIsGeneratingPdf(false);
      }
    }

    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; padding: 20px; color: #1e293b; background: white;">
        <div style="display: flex; align-items: center; justify-content: space-between; border-bottom: 2px solid #e2e8f0; padding-bottom: 12px; margin-bottom: 20px;">
          <div>
            <h2 style="color: #4f46e5; margin: 0; font-size: 22px; font-weight: 800;">BÜTÇEM PRO</h2>
            <p style="margin: 3px 0 0 0; font-size: 10px; color: #64748b; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px;">${isEn ? "Smart Personal Budget & Debt Management System" : "Akıllı Bireysel Bütçe ve Borç Yönetim Sistemi"}</p>
          </div>
          <div style="text-align: right;">
            <h3 style="margin: 0; font-size: 13px; color: #0f172a;">${isEn ? "Debt Status Report" : "Borç Durum Raporu"}</h3>
            <p style="margin: 3px 0 0 0; font-size: 10px; color: #64748b;">${isEn ? "Date:" : "Tarih:"} ${new Date().toLocaleDateString(locale)} ${new Date().toLocaleTimeString(locale)}</p>
          </div>
        </div>
        
        <p style="font-size: 12px; color: #475569; margin-bottom: 12px;">
          <strong>${isEn ? "Report Type:" : "Rapor Tipi:"}</strong> ${isEn ? (activeTab === "unpaid" ? "Unpaid Debts" : activeTab === "paid" ? "Paid Debts" : "All Debts") : (activeTab === "unpaid" ? "Ödenmemiş Borçlar" : activeTab === "paid" ? "Ödenmiş Borçlar" : "Tüm Borçlar")}
        </p>

        <table style="width: 100%; border-collapse: collapse; margin-top: 12px;">
          <thead>
            <tr>
              <th style="border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; font-size: 11px; background: #f1f5f9; font-weight: bold; color: #334155;">${isEn ? "Debt Name" : "Borç Adı"}</th>
              <th style="border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; font-size: 11px; background: #f1f5f9; font-weight: bold; color: #334155;">${isEn ? "Category" : "Kategori"}</th>
              <th style="border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; font-size: 11px; background: #f1f5f9; font-weight: bold; color: #334155;">${isEn ? "Due Date" : "Son Ödeme"}</th>
              <th style="border: 1px solid #cbd5e1; padding: 8px 10px; text-align: right; font-size: 11px; background: #f1f5f9; font-weight: bold; color: #334155;">${isEn ? "Total Amount" : "Toplam Tutar"}</th>
              <th style="border: 1px solid #cbd5e1; padding: 8px 10px; text-align: right; font-size: 11px; background: #f1f5f9; font-weight: bold; color: #334155;">${isEn ? "Paid Amount" : "Ödenen Tutar"}</th>
              <th style="border: 1px solid #cbd5e1; padding: 8px 10px; text-align: right; font-size: 11px; background: #f1f5f9; font-weight: bold; color: #334155;">${isEn ? "Remaining" : "Kalan Tutar"}</th>
            </tr>
          </thead>
          <tbody>
            ${filtered
              .map(
                (d) => `
              <tr>
                <td style="border: 1px solid #cbd5e1; padding: 8px 10px; font-size: 11px; color: #1e293b;">${d.name}</td>
                <td style="border: 1px solid #cbd5e1; padding: 8px 10px; font-size: 11px; color: #475569;">${localizeDebtCategory(d.category)}</td>
                <td style="border: 1px solid #cbd5e1; padding: 8px 10px; font-size: 11px; color: #475569;">${d.dueDate || (isEn ? "Not set" : "Belirtilmemiş")}</td>
                <td style="border: 1px solid #cbd5e1; padding: 8px 10px; font-size: 11px; text-align: right; color: #1e293b; font-weight: 500;">${format(d.amount)}</td>
                <td style="border: 1px solid #cbd5e1; padding: 8px 10px; font-size: 11px; text-align: right; color: #16a34a; font-weight: 500;">${format(d.paid)}</td>
                <td style="border: 1px solid #cbd5e1; padding: 8px 10px; font-size: 11px; text-align: right; color: ${d.amount - d.paid > 0 ? '#dc2626' : '#1e293b'}; font-weight: bold;">${format(d.amount - d.paid)}</td>
              </tr>
            `
              )
              .join("")}
            <tr style="font-weight: bold; background: #f8fafc;">
              <td colspan="3" style="border: 1px solid #cbd5e1; padding: 9px 10px; font-size: 11px; color: #0f172a;">${isEn ? "GRAND TOTAL" : "GENEL TOPLAM"}</td>
              <td style="border: 1px solid #cbd5e1; padding: 9px 10px; font-size: 11px; text-align: right; color: #0f172a;">${format(filtered.reduce((s, d) => s + d.amount, 0))}</td>
              <td style="border: 1px solid #cbd5e1; padding: 9px 10px; font-size: 11px; text-align: right; color: #16a34a;">${format(filtered.reduce((s, d) => s + d.paid, 0))}</td>
              <td style="border: 1px solid #cbd5e1; padding: 9px 10px; font-size: 11px; text-align: right; color: #dc2626; font-weight: 900;">${format(filtered.reduce((s, d) => s + (d.amount - d.paid), 0))}</td>
            </tr>
          </tbody>
        </table>
        
        <div style="margin-top: 28px; border-top: 1px solid #e2e8f0; padding-top: 12px; text-align: center; font-size: 10px; color: #94a3b8; font-weight: 600;">
          ${isEn ? "Bütçem Pro Personal Finance & Debt Management Platform | Secure Local Ledger" : "Bütçem Pro Bireysel Finans ve Borç Yönetim Platformu | Güvenli & Şifreli Yerel Defter"}
        </div>
      </div>
    `;

    return await printHtmlReport({
      html,
      jobName: `Butcem_Pro_Borc_Durum_Raporu_${new Date().toISOString().slice(0, 10)}`,
      pdfFallback: () => handlePrint(true),
      onStatus: (_type, text) => notify(text)
    });
  };

  return (
    <div className="space-y-4">
      {/* Centered & Animated Page Title */}
      <div className="flex flex-col items-center justify-center text-center py-4 select-none">
        <motion.h2
          animate={{ y: [0, -4, 0] }}
          transition={{ repeat: Infinity, duration: 4, ease: "easeInOut" }}
          className="text-2xl sm:text-3xl font-black tracking-tight text-slate-800 dark:text-slate-100 flex items-center justify-center gap-2.5"
        >
          <ClipboardList className="w-7 h-7 text-indigo-500 animate-pulse" /> {isEn ? "DEBT LIST" : "BORÇ LİSTESİ"}
        </motion.h2>
        <div className="w-16 h-1 bg-indigo-500 rounded-full mt-2 opacity-80" />
      </div>

      <PeriodFilter
        selectedMonth={selectedMonth}
        selectedYear={selectedYear}
        setSelectedMonth={setSelectedMonth}
        setSelectedYear={setSelectedYear}
        themeColor="blue"
      />

      {/* Mini Stats and Title Button Bar */}
      <div className="flex flex-col gap-3 justify-center sm:flex-row sm:items-center">
        <div className="flex items-center justify-center gap-2 flex-wrap">
          <button
            onClick={() => {
              if (!hasDebtsProAccess) {
                if (onOpenRewardedModal) {
                  onOpenRewardedModal("debts", () => handleOpenSaveTemplateModal());
                } else {
                  onUpgradeClick?.();
                }
                return;
              }
              handleOpenSaveTemplateModal();
            }}
            title={isEn ? "Save this month's debt list as a reusable template" : "Bu ayki borç listesini şablon olarak kaydet / konum seçerek indir"}
            className="px-3 py-1.5 bg-emerald-600/10 border border-emerald-500/25 text-emerald-600 dark:text-emerald-400 rounded-xl text-xs font-bold flex items-center gap-1 hover:bg-emerald-600/20 transition cursor-pointer"
          >
            <Save className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> {isEn ? "Save Template" : "Şablon Sakla"}
            <FeatureAccessBadge featureKey="debts" isPremiumProp={isPremium} compact hideWhenPaid />
          </button>
          <button
            onClick={() => {
              if (!hasDebtsProAccess) {
                if (onOpenRewardedModal) {
                  onOpenRewardedModal("debts", () => setIsTemplateModalOpen(true));
                } else {
                  onUpgradeClick?.();
                }
                return;
              }
              setIsTemplateModalOpen(true);
            }}
            title={isEn ? "Load a saved debt template or file into this month" : "Kayıtlı borç şablonunu veya dosyayı bu aya yükle"}
            className="px-3 py-1.5 bg-indigo-600/10 border border-indigo-500/25 text-indigo-600 dark:text-indigo-400 rounded-xl text-xs font-bold flex items-center gap-1 hover:bg-indigo-600/20 transition cursor-pointer"
          >
            <FolderInput className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" /> {isEn ? "Load Template" : "Şablondan Yükle"}
            <FeatureAccessBadge featureKey="debts" isPremiumProp={isPremium} compact hideWhenPaid />
          </button>
          {onResetPayments && (
            <button
              onClick={() => setIsResetPaymentsModalOpen(true)}
              title={isEn ? "Reset payments" : "Ödemeleri sıfırla"}
              className="px-3 py-1.5 bg-rose-600/10 border border-rose-500/25 text-rose-600 dark:text-rose-400 rounded-xl text-xs font-bold flex items-center gap-1 hover:bg-rose-600/20 transition cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" /> {isEn ? "Reset Payments" : "Ödemeleri Sıfırla"}
            </button>
          )}
          <button
            onClick={() => {
              if (!hasDebtsProAccess) {
                if (onOpenRewardedModal) {
                  onOpenRewardedModal("debts", () => setIsPrintModalOpen(true));
                } else {
                  onUpgradeClick?.();
                }
              } else {
                setIsPrintModalOpen(true);
              }
            }}
            className="px-3 py-1.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-semibold flex items-center gap-1 hover:bg-slate-50 transition cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" /> {isEn ? "Print" : "Yazdır"}
            <FeatureAccessBadge featureKey="debts" isPremiumProp={isPremium} compact hideWhenPaid />
          </button>
          <button
            type="button"
            disabled={isGeneratingPdf}
            onClick={() => {
              if (!hasDebtsProAccess) {
                if (onOpenRewardedModal) {
                  onOpenRewardedModal("debts", () => { void handlePrint(true); });
                } else {
                  onUpgradeClick?.();
                }
              } else {
                void handlePrint(true);
              }
            }}
            className="px-3 py-1.5 bg-amber-500 text-white rounded-xl text-xs font-bold flex items-center gap-1 hover:bg-amber-600 disabled:opacity-60 transition cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" /> {isGeneratingPdf ? (isEn ? "Preparing..." : "Hazırlanıyor...") : (isEn ? "Get PDF" : "PDF Al")}
            <FeatureAccessBadge featureKey="debts" isPremiumProp={isPremium} compact hideWhenPaid />
          </button>
          <button
            onClick={() => {
              if (!hasDebtsProAccess) {
                if (onOpenRewardedModal) {
                  onOpenRewardedModal("debts", () => setIsScannerOpen(true));
                } else {
                  onUpgradeClick?.();
                }
              } else {
                setIsScannerOpen(true);
              }
            }}
            className="px-3 py-1.5 bg-indigo-600/10 border border-indigo-500/25 text-indigo-600 dark:text-indigo-400 rounded-xl text-xs font-bold flex items-center gap-1 hover:bg-indigo-600/20 transition cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5" /> {isEn ? "Scan Bill (AI)" : "Fatura Tara (AI)"}
            <FeatureAccessBadge featureKey="debts" isPremiumProp={isPremium} compact hideWhenPaid />
          </button>
          <button
            onClick={handleOpenAdd}
            className="px-3 py-1.5 bg-indigo-600 text-white rounded-xl text-xs font-bold flex items-center gap-1 hover:bg-indigo-700 transition"
          >
            <PlusCircle className="w-3.5 h-3.5" /> {isEn ? "Add" : "Ekle"}
          </button>
        </div>
      </div>

      {/* Hidden file input for debt template import */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileUpload}
        accept=".json"
        className="hidden"
      />

      {/* Top Level Key Debt Aggregates Cards matching Dashboard */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-3">
        {/* 0. EKLENMİŞ BORÇLAR */}
        <motion.div 
          whileHover={{ y: -2, scale: 1.02 }}
          transition={{ type: "spring", stiffness: 300, damping: 20 }}
          title={isEn ? `Added Debts: ${format(currentMonthUnpaidDebtsTotal)} (${currentMonthUnpaidDebtsCount} records, excl. installments)` : `Eklenmiş Borçlar: ${format(currentMonthUnpaidDebtsTotal)} (${currentMonthUnpaidDebtsCount} Borç Kaydı - Taksitli borçlar hariç tutulmuştur)`}
          className="p-3.5 sm:p-4 bg-gradient-to-br from-cyan-600 via-blue-600 to-indigo-800 dark:from-cyan-950 dark:via-blue-950 dark:to-slate-900 border-2 border-cyan-400/40 dark:border-cyan-500/40 text-white rounded-2xl space-y-1 relative overflow-hidden shadow-lg shadow-cyan-600/20 hover:shadow-xl transition-all duration-300 flex flex-col items-center justify-center text-center min-h-[92px] sm:min-h-[102px] group"
        >
          <div className="flex items-center gap-1 text-[9.5px] sm:text-[10px] font-bold text-cyan-100 uppercase tracking-wide">
            <Receipt className="w-3 h-3 text-cyan-200" />
            <span>{isEn ? "ADDED DEBTS" : "EKLENMİŞ BORÇLAR"}</span>
          </div>
          <p className="text-sm sm:text-base font-black font-mono tracking-tight text-white">
            {format(currentMonthUnpaidDebtsTotal)}
          </p>
          <span className="text-[8.5px] font-medium text-cyan-100/90 block">
            {isEn ? `${currentMonthUnpaidDebtsCount} Debts • Excl. Inst.` : `${currentMonthUnpaidDebtsCount} Borç Kaydı • Taksitler Hariç`}
          </span>
        </motion.div>

        {/* 1. TOPLAM BORÇ / GENEL LİMİT */}
        <motion.div 
          whileHover={{ y: -2, scale: 1.02 }}
          transition={{ type: "spring", stiffness: 300, damping: 20 }}
          className="p-3.5 sm:p-4 bg-gradient-to-br from-indigo-500 via-indigo-600 to-indigo-800 dark:from-indigo-950 dark:via-indigo-900 dark:to-slate-900 border-2 border-indigo-400/40 dark:border-indigo-500/40 text-white rounded-2xl space-y-1 relative overflow-hidden shadow-lg shadow-indigo-500/20 hover:shadow-xl transition-all duration-300 flex flex-col items-center justify-center text-center min-h-[92px] sm:min-h-[102px]"
        >
          <div className="flex items-center gap-1 text-[9.5px] sm:text-[10px] font-bold text-indigo-100 uppercase tracking-wide">
            <ClipboardList className="w-3 h-3 text-indigo-200" />
            <span>{isEn ? "GRAND TOTAL" : "GENEL TOPLAM"}</span>
          </div>
          <p className="text-sm sm:text-base font-black font-mono tracking-tight text-white">{format(stats?.totalDebt ?? allTimeTotalAmount)}</p>
          <span className="text-[8.5px] font-medium text-indigo-100/90 block">
            {isEn ? "Active & Installment Debts" : "Aktif & Taksitli Borçlar"}
          </span>
        </motion.div>

        {/* 2. BU AY ÖDENECEK */}
        <motion.div 
          whileHover={{ y: -2, scale: 1.02 }}
          transition={{ type: "spring", stiffness: 300, damping: 20 }}
          className="p-3.5 sm:p-4 bg-gradient-to-br from-amber-500 via-amber-600 to-orange-700 dark:from-amber-950 dark:via-orange-950 dark:to-slate-900 border-2 border-amber-400/40 dark:border-amber-500/40 text-white rounded-2xl space-y-1 relative overflow-hidden shadow-lg shadow-amber-500/20 hover:shadow-xl transition-all duration-300 flex flex-col items-center justify-center text-center min-h-[92px] sm:min-h-[102px]"
        >
          <div className="flex items-center gap-1 text-[9.5px] sm:text-[10px] font-bold text-amber-100 uppercase tracking-wide">
            <Calendar className="w-3 h-3 text-amber-200" />
            <span>{isEn ? "DUE THIS MONTH" : "BU AY ÖDENECEK"}</span>
          </div>
          <p className="text-sm sm:text-base font-black font-mono tracking-tight text-white">{format(stats?.thisMonthTotalBorc ?? dueThisMonthAmount)}</p>
          <span className="text-[8.5px] font-medium text-amber-100/90 block">
            {isEn ? "Debts & Installments Due" : "Vadesi Gelen Taksit & Borçlar"}
          </span>
        </motion.div>

        {/* 3. BU AY ÖDENEN */}
        <motion.div 
          whileHover={{ y: -2, scale: 1.02 }}
          transition={{ type: "spring", stiffness: 300, damping: 20 }}
          className="p-3.5 sm:p-4 bg-gradient-to-br from-teal-500 via-teal-600 to-emerald-800 dark:from-teal-950 dark:via-emerald-950 dark:to-slate-900 border-2 border-teal-400/40 dark:border-teal-500/40 text-white rounded-2xl space-y-1 relative overflow-hidden shadow-lg shadow-teal-500/20 hover:shadow-xl transition-all duration-300 flex flex-col items-center justify-center text-center min-h-[92px] sm:min-h-[102px] group"
        >
          <div className="flex items-center justify-center gap-1.5 text-[9.5px] sm:text-[10px] font-bold text-teal-100 uppercase tracking-wide">
            <CheckCircle2 className="w-3 h-3 text-teal-200" />
            <span>{isEn ? "PAID THIS MONTH" : "BU AY ÖDENEN"}</span>
            {onResetPayments && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setIsResetPaymentsModalOpen(true);
                }}
                title={isEn ? "Reset Payments" : "Ödemeleri Sıfırla"}
                className="p-0.5 hover:bg-white/20 rounded-md transition text-teal-100 hover:text-white cursor-pointer ml-0.5"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            )}
          </div>
          <p className="text-sm sm:text-base font-black font-mono tracking-tight text-white">{format(stats?.thisMonthPaidBorc ?? (stats !== undefined ? (stats.thisMonthTotalBorc - stats.thisMonthKalanBorc) : allTimeTotalPaid))}</p>
          <span className="text-[8.5px] font-medium text-teal-100/90 block">
            {isEn ? "Settled Debts/Installments" : "Kapatılan Borç/Taksitler"}
          </span>
        </motion.div>

        {/* 4. BU AY KALAN BORÇ */}
        <motion.div 
          whileHover={{ y: -2, scale: 1.02 }}
          transition={{ type: "spring", stiffness: 300, damping: 20 }}
          className="p-3.5 sm:p-4 bg-gradient-to-br from-rose-500 via-rose-600 to-red-800 dark:from-rose-950 dark:via-rose-900 dark:to-slate-900 border-2 border-rose-400/40 dark:border-rose-500/40 text-white rounded-2xl space-y-1 relative overflow-hidden shadow-lg shadow-rose-500/20 hover:shadow-xl transition-all duration-300 flex flex-col items-center justify-center text-center min-h-[92px] sm:min-h-[102px] col-span-2 sm:col-span-1 lg:col-span-1"
        >
          <div className="flex items-center gap-1 text-[9.5px] sm:text-[10px] font-bold text-rose-100 uppercase tracking-wide">
            <AlertCircle className="w-3 h-3 text-rose-200" />
            <span>{isEn ? "REMAINING DEBT" : "KALAN BORÇ"}</span>
          </div>
          <p className="text-sm sm:text-base font-black font-mono tracking-tight text-white">{format(stats?.thisMonthKalanBorc ?? dueThisMonthAmount)}</p>
          <span className="text-[8.5px] font-medium text-rose-100/90 block">
            {isEn ? "Net Balance Remaining" : "Ödenmesi Gereken Net Bakiye"}
          </span>
        </motion.div>
      </div>

      {/* Borçlar Özel Modern Arama Çubuğu */}
      <div className="relative flex items-center w-full bg-white dark:bg-slate-800/90 backdrop-blur-md border border-slate-300/80 dark:border-slate-700/80 rounded-2xl py-2 px-3.5 shadow-sm hover:shadow-md hover:border-indigo-500/50 dark:hover:border-indigo-500/50 transition-all duration-200 group">
        <div className="p-1.5 rounded-xl bg-indigo-500/10 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 mr-2.5 shrink-0 group-focus-within:scale-105 group-focus-within:bg-indigo-600 group-focus-within:text-white transition-all duration-200">
          <Search className="w-3.5 h-3.5" />
        </div>
        <input
          type="text"
          data-search-input="true"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={!isEn ? "Borç listesinde hızlı ara... (İsim veya Kategori)" : "Quick search in debt list... (Name or Category)"}
          className="w-full bg-transparent no-forced-border text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-400 focus:outline-none border-0 ring-0 p-0"
        />
        {searchQuery ? (
          <div className="flex items-center gap-1.5 shrink-0 pl-2">
            <span className="text-[10px] font-black px-2.5 py-0.5 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 whitespace-nowrap">
              {filteredDebts.length} {!isEn ? "kayıt" : "records"}
            </span>
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/60 active:scale-90 transition cursor-pointer"
              title={isEn ? "Clear Search" : "Aramayı Temizle"}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <div className="hidden sm:flex items-center text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-lg border border-slate-200/60 dark:border-slate-700/60 shrink-0 pointer-events-none select-none">
            {filteredDebts.length} {isEn ? "DEBTS" : "BORÇ"}
          </div>
        )}
      </div>

      {/* Tabs list and sorting mechanism */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-100/80 dark:bg-slate-800/40 p-1.5 rounded-2xl border border-slate-200/40 dark:border-slate-700/60 shadow-sm">
        <div className="flex bg-slate-200/50 dark:bg-slate-800 p-1 rounded-xl flex-1">
          <button
            onClick={() => setActiveTab("unpaid")}
            className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all ${
              activeTab === "unpaid" ? "bg-white dark:bg-slate-700 text-slate-800 dark:text-white shadow-sm" : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
            }`}
          >
            {isEn ? "🚨 UNPAID" : "🚨 ÖDENMEMİŞ"}
          </button>
          <button
            onClick={() => setActiveTab("paid")}
            className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all ${
              activeTab === "paid" ? "bg-white dark:bg-slate-700 text-slate-800 dark:text-white shadow-sm" : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
            }`}
          >
            {isEn ? "🟢 PAID" : "🟢 ÖDENMİŞ"}
          </button>
        </div>

        <div className="flex items-center gap-2 px-2 shrink-0 self-stretch sm:self-center justify-between sm:justify-start">
          <div className="flex items-center gap-1.5">
            <ArrowUpDown className="w-3.5 h-3.5 text-indigo-500" />
            <span className="text-[10px] font-extrabold text-slate-400 dark:text-slate-400 uppercase tracking-wider">{isEn ? "SORT:" : "SIRALA:"}</span>
          </div>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-extrabold focus:outline-none focus:ring-1 focus:ring-indigo-500 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
          >
            <option value="none">{isEn ? "Default" : "Varsayılan"}</option>
            <option value="amount_desc">{isEn ? "Highest Amount" : "En Yüksek Tutar"}</option>
            <option value="amount_asc">{isEn ? "Lowest Amount" : "En Düşük Tutar"}</option>
            <option value="due_date_asc">{isEn ? "Due Date (Soonest First)" : "Vade Tarihi (En Yakın Önce)"}</option>
            <option value="due_date_desc">{isEn ? "Due Date (Latest First)" : "Vade Tarihi (En Uzak Önce)"}</option>
          </select>
        </div>
      </div>

      {/* Debt Cards Listing */}
      <div className="space-y-3">
        {filteredDebts.length === 0 ? (
          <div className="text-center py-8 text-xs text-slate-400 font-medium space-y-2">
            {searchQuery ? (
              <div>
                <p>{isEn ? `No debts matched "${searchQuery}".` : `"${searchQuery}" aramasına uygun borç kaydı bulunamadı.`}</p>
                <button
                  onClick={() => setSearchQuery("")}
                  className="mt-2 text-indigo-600 dark:text-indigo-400 font-bold hover:underline"
                >
                  {isEn ? "Clear Search" : "Aramayı Temizle"}
                </button>
              </div>
            ) : (
              <p>{isEn ? "No debts to display." : "Gösterilecek borç bulunmuyor."}</p>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {/* Header info badge & Batch Selection Action Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-1 py-1 mb-1">
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-2xl bg-indigo-100/90 dark:bg-indigo-950/50 border border-indigo-300/80 dark:border-indigo-800/50 text-indigo-900 dark:text-indigo-300 text-xs font-black shadow-xs">
                  <Coins className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                  <span>{isEn ? `Total ${filteredDebts.length} Debt Records (5 per page)` : `Toplam ${filteredDebts.length} Borç Kaydı (Sayfa başına 5 kart)`}</span>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={handleSelectAllCurrentPage}
                  className="px-3 py-1.5 bg-white dark:bg-slate-700 hover:bg-slate-100 dark:hover:bg-slate-600 text-slate-800 dark:text-white rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-600 shadow-xs transition cursor-pointer flex items-center gap-1.5"
                >
                  <CheckSquare className="w-4 h-4 text-indigo-500" />
                  <span>
                    {selectedDebtSummary.allOnPageSelected
                      ? (isEn ? "Deselect Page" : "Sayfa Seçimini Kaldır")
                      : (isEn ? "Select All on Page" : "Sayfadaki Tümünü Seç")}
                  </span>
                </button>
                {filteredDebts.length > paginatedDebts.length && (
                  <button
                    type="button"
                    onClick={handleSelectAllFiltered}
                    className="px-3 py-1.5 bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 rounded-xl text-xs font-bold border border-indigo-200 dark:border-indigo-800/60 shadow-xs transition cursor-pointer flex items-center gap-1.5"
                  >
                    <CheckSquare className="w-4 h-4 text-indigo-500" />
                    <span>
                      {selectedDebtSummary.allFilteredSelected
                        ? (isEn ? "Deselect All" : "Tüm Seçimi Kaldır")
                        : (isEn ? `Select All (${filteredDebts.length})` : `Tümünü Seç (${filteredDebts.length})`)}
                    </span>
                  </button>
                )}
              </div>
            </div>

            {/* Seçili Borç Toplamı Özeti */}
            <SelectionTotalBar
              items={selectedDebtSummary.items}
              primaryLabel={
                activeTab === "paid"
                  ? isEn
                    ? "Selected Paid Debts Total"
                    : "Seçili Ödenen Borç Toplamı"
                  : isEn
                  ? "Selected Total to Pay"
                  : "Seçili Ödenecek Borç Toplamı"
              }
              primaryTotal={
                activeTab === "paid"
                  ? selectedDebtSummary.grossTotal
                  : selectedDebtSummary.remainingTotal
              }
              secondaryLabel={
                selectedDebtSummary.paidTotal > 0 && activeTab !== "paid"
                  ? isEn
                    ? "Gross"
                    : "Toplam Borç"
                  : undefined
              }
              secondaryTotal={
                selectedDebtSummary.paidTotal > 0 && activeTab !== "paid"
                  ? selectedDebtSummary.grossTotal
                  : undefined
              }
              tertiaryLabel={
                selectedDebtSummary.paidTotal > 0 && activeTab !== "paid"
                  ? isEn
                    ? "Already Paid"
                    : "Ödenen"
                  : undefined
              }
              tertiaryTotal={
                selectedDebtSummary.paidTotal > 0 && activeTab !== "paid"
                  ? selectedDebtSummary.paidTotal
                  : undefined
              }
              format={format}
              onRemoveItem={handleToggleSelect}
              onClearAll={handleClearSelection}
              onPaySelected={activeTab === "unpaid" ? handlePaySelected : undefined}
              payButtonLabel={
                activeTab === "unpaid"
                  ? isEn
                    ? `Pay Selected (${selectedDebtSummary.unpaidCount})`
                    : `Seçilenleri Öde (${selectedDebtSummary.unpaidCount})`
                  : undefined
              }
              payDisabled={selectedDebtSummary.unpaidCount === 0}
              accentVariant="emerald"
              triggerToast={triggerToast}
            />

            {/* Top Pagination Control */}
            {renderPagination("top")}

            {/* Paginated Debt Cards List */}
            <div
              className="space-y-3"
              style={{
                willChange: "transform",
                transform: "translate3d(0, 0, 0)",
              }}
            >
              {paginatedDebts.map((d, itemIdx) => {
                const globalIdx = (currentPage - 1) * itemsPerPage + itemIdx;
                return (
                  <DebtItemCard
                    key={d.id}
                    d={d}
                    itemIdx={globalIdx}
                    totalCount={filteredDebts.length}
                    format={format}
                    onEdit={handleOpenEdit}
                    onDelete={onDeleteDebt}
                    onTogglePaid={onToggleDebtPaid}
                    isSelected={selectedDebtIds.includes(d.id)}
                    onToggleSelect={handleToggleSelect}
                  />
                );
              })}
            </div>

            {/* Bottom Pagination Control */}
            {renderPagination("bottom")}
          </div>
        )}
      </div>

      {/* Borç Durum Paneli */}
      <AnimatedDebtStatusPanel
        debts={debts}
        installmentDebts={installmentDebts}
        language={activeLang}
        selectedMonth={selectedMonth}
        selectedYear={selectedYear}
      />

      {/* Borç Kapama Stratejisi Öneri Kutusu */}
      <div id="debt_strategy_advisor" className="p-5 bg-gradient-to-br from-indigo-50/70 to-slate-50/80 dark:from-slate-800/80 dark:to-slate-800/60 rounded-3xl border border-indigo-100/40 dark:border-indigo-900/40 space-y-4 shadow-sm">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-indigo-500 animate-pulse" />
            <h3 className="text-xs font-black tracking-wider text-indigo-950 dark:text-indigo-200 uppercase">
              {isEn ? "DEBT PAYOFF GUIDE & STRATEGY" : "BORÇ KAPAMA REHBERİ VE STRATEJİSİ"}
            </h3>
          </div>
          <span className="px-2.5 py-1 bg-indigo-100 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-400 text-[10px] font-extrabold rounded-full flex items-center gap-1">
            {isEn ? "Debt / Income Ratio:" : "Genel Borç / Gelir Oranı:"} {debtToIncomeRatio.toFixed(1)}x
          </span>
        </div>

        {/* Quick transparent metrics breakdown */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          <div className="p-3 bg-white/90 dark:bg-slate-900/60 rounded-2xl border border-slate-200/60 dark:border-slate-800 shadow-xs">
            <span className="text-[9px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider block">
              {selectedMonth !== null
                ? (isEn ? `${MONTH_NAMES[selectedMonthVal]} Remaining` : `${MONTH_NAMES[selectedMonthVal]} Kalan Borç`)
                : (isEn ? "Remaining This Month" : "Bu Ayki Kalan Borç")}
            </span>
            <span className="text-sm font-black font-mono text-slate-800 dark:text-slate-100 mt-0.5 block">
              {format(thisMonthTotalRemaining)}
            </span>
          </div>
          <div className="p-3 bg-white/90 dark:bg-slate-900/60 rounded-2xl border border-slate-200/60 dark:border-slate-800 shadow-xs">
            <span className="text-[9px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider block">
              {isEn ? "Total Principal Remaining" : "Genel Kalan Anapara"}
            </span>
            <span className="text-sm font-black font-mono text-indigo-600 dark:text-indigo-400 mt-0.5 block">
              {format(overallTotalRemaining)}
            </span>
          </div>
          <div className="p-3 bg-white/90 dark:bg-slate-900/60 rounded-2xl border border-slate-200/60 dark:border-slate-800 shadow-xs col-span-2 sm:col-span-1">
            <span className="text-[9px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider block">
              {isEn ? "Monthly Net Income" : "Aylık Net Geliriniz"}
            </span>
            <span className="text-sm font-black font-mono text-emerald-600 dark:text-emerald-400 mt-0.5 block">
              {format(incomeVal)}
            </span>
          </div>
        </div>

        <p className="text-xs text-slate-600 dark:text-slate-300 font-semibold leading-relaxed">
          {isEn ? (
            <>
              {selectedMonth !== null ? (
                <>
                  In <strong>{MONTH_NAMES[selectedMonthVal]} {selectedYearVal}</strong>, your debt due is <strong className="text-slate-800 dark:text-slate-100 font-black">{format(thisMonthTotalRemaining)}</strong>, total remaining principal across all plans is <strong className="text-indigo-600 dark:text-indigo-400 font-black">{format(overallTotalRemaining)}</strong>, and monthly net income is <strong className="text-emerald-600 dark:text-emerald-400 font-black">{format(incomeVal)}</strong>.
                </>
              ) : (
                <>
                  Your total active debt load is <strong className="text-slate-800 dark:text-slate-100 font-black">{format(overallTotalRemaining)}</strong> and monthly net income is <strong className="text-emerald-600 dark:text-emerald-400 font-black">{format(incomeVal)}</strong>.
                </>
              )}
              {" "}Recommended payoff strategy for your budget: <span className="text-indigo-600 dark:text-indigo-400 font-black bg-indigo-50 dark:bg-indigo-950/40 px-2 py-0.5 rounded-lg border border-indigo-100/30 dark:border-indigo-900/30">{recommendedStrategy === "snowball" ? "Snowball Method" : "Avalanche Method"}</span>.
            </>
          ) : (
            <>
              {selectedMonth !== null ? (
                <>
                  <strong>{MONTH_NAMES[selectedMonthVal]} {selectedYearVal}</strong> ayında ödenmesi gereken borç yükünüz <strong className="text-slate-800 dark:text-slate-100 font-black">{format(thisMonthTotalRemaining)}</strong>, tüm vadelerdeki genel toplam kalan anapara borcunuz <strong className="text-indigo-600 dark:text-indigo-400 font-black">{format(overallTotalRemaining)}</strong> ve aylık net gelir kaynağınız <strong className="text-emerald-600 dark:text-emerald-400 font-black">{format(incomeVal)}</strong>.
                </>
              ) : (
                <>
                  Toplam aktif borç yükünüz <strong className="text-slate-800 dark:text-slate-100 font-black">{format(overallTotalRemaining)}</strong> ve aylık net gelir kaynağınız <strong className="text-emerald-600 dark:text-emerald-400 font-black">{format(incomeVal)}</strong>.
                </>
              )}
              {" "}Bu finansal verilere göre bütçeniz için en uygun borç kapatma stratejisi: <span className="text-indigo-600 dark:text-indigo-400 font-black bg-indigo-50 dark:bg-indigo-950/40 px-2 py-0.5 rounded-lg border border-indigo-100/30 dark:border-indigo-900/30">{recommendedStrategy === "snowball" ? "Kartopu (Snowball) Yöntemi" : "Çığ (Avalanche) Yöntemi"}</span>.
            </>
          )}
        </p>

        {/* Strategy Selection Buttons */}
        <div className="flex bg-slate-200/50 dark:bg-slate-900/60 p-1 rounded-2xl gap-1">
          <button
            onClick={() => setActiveStrategyView("snowball")}
            className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all relative flex items-center justify-center gap-1.5 cursor-pointer ${
              currentStrategyView === "snowball" 
                ? "bg-white dark:bg-slate-800 text-slate-800 dark:text-white shadow-sm" 
                : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
            }`}
          >
            {isEn ? "❄️ Snowball Method" : "❄️ Kartopu Yöntemi"}
            {recommendedStrategy === "snowball" && (
              <span className="w-2 h-2 bg-emerald-500 rounded-full animate-ping shrink-0" />
            )}
          </button>
          
          <button
            onClick={() => setActiveStrategyView("avalanche")}
            className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all relative flex items-center justify-center gap-1.5 cursor-pointer ${
              currentStrategyView === "avalanche" 
                ? "bg-white dark:bg-slate-800 text-slate-800 dark:text-white shadow-sm" 
                : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
            }`}
          >
            {isEn ? "⚡ Avalanche Method" : "⚡ Çığ Yöntemi"}
            {recommendedStrategy === "avalanche" && (
              <span className="w-2 h-2 bg-emerald-500 rounded-full animate-ping shrink-0" />
            )}
          </button>
        </div>

        {/* Explanation Card */}
        <div className="p-4 bg-white dark:bg-slate-900/40 rounded-2xl border border-slate-100/60 dark:border-slate-800 space-y-3 shadow-xs">
          {currentStrategyView === "snowball" ? (
            <div className="space-y-2">
              <div className="flex items-center gap-1 w-full justify-between">
                <span className="text-[10px] font-black text-blue-500 dark:text-blue-400 uppercase tracking-widest block">{isEn ? "MOMENTUM & MOTIVATION FOCUSED" : "PSİKOLOJİK MOTİVASYON ODAKLI"}</span>
                {recommendedStrategy === "snowball" && <span className="px-1.5 py-0.5 bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400 text-[8px] font-black rounded-lg">{isEn ? "BEST FIT" : "BİZE GÖRE EN UYGUNU"}</span>}
              </div>
              <h4 className="text-xs font-bold text-slate-800 dark:text-slate-100">{isEn ? "❄️ What is the Snowball Method?" : "❄️ Kartopu (Snowball) Yöntemi Nedir?"}</h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed font-semibold">
                {isEn
                  ? <>Pay off debts from the <strong>smallest remaining balance to largest</strong> first. Clearing small balances quickly builds momentum and keeps you motivated as you tackle bigger debts.</>
                  : <>Borçlarınızı faizlerinden bağımsız olarak <strong>bu ay ödenecek en küçük tutardan en büyüğe</strong> doğru sıralayıp en küçüğünü hemen kapatma üzerine kurulu psikolojik odaklı yöntemdir. Küçük borçları kapatmak size zafer hissi ve motivasyon kazandırarak büyük borçları öderken dirençli olmanızı sağlar.</>}
              </p>
              {smallestDebt ? (
                <div className="p-3 bg-indigo-500/5 dark:bg-indigo-950/10 border-l-[3px] border-indigo-500 rounded-lg text-[11px] font-medium text-slate-700 dark:text-slate-300 space-y-1">
                  <span className="font-black text-[10px] text-indigo-600 dark:text-indigo-400 block uppercase tracking-wide">{isEn ? "TOP ACTION TODAY:" : "BUGÜNKÜ AKSİYON ADAYINIZ:"}</span>
                  {isEn
                    ? <>Start with <strong className="text-indigo-600 dark:text-indigo-400 font-bold">"{smallestDebt.name}"</strong> ({format(smallestDebt.remaining)} left) to kick off your Snowball momentum!</>
                    : <>En küçük kalan bakiyeye sahip <strong className="text-indigo-600 dark:text-indigo-400 font-bold">"{smallestDebt.name}"</strong> (kalan tutar: {format(smallestDebt.remaining)}) borç kaydını öncelikli kapatıp Kartopu etkisini hemen başlatabilirsiniz!</>}
                </div>
              ) : (
                <p className="text-[10px] text-slate-400 italic">{isEn ? "No active unpaid debts to plan." : "Planlanacak aktif ödenmemiş borç bulunmamaktadır."}</p>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center gap-1 w-full justify-between">
                <span className="text-[10px] font-black text-amber-500 dark:text-amber-400 uppercase tracking-widest block">{isEn ? "COST & INTEREST OPTIMIZATION" : "MATEMATİKSEL FAİZ OPTİMİZASYONU"}</span>
                {recommendedStrategy === "avalanche" && <span className="px-1.5 py-0.5 bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400 text-[8px] font-black rounded-lg">{isEn ? "BEST FIT" : "BİZE GÖRE EN UYGUNU"}</span>}
              </div>
              <h4 className="text-xs font-bold text-slate-800 dark:text-slate-100">{isEn ? "⚡ What is the Avalanche Method?" : "⚡ Çığ (Avalanche) Yöntemi Nedir?"}</h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed font-semibold">
                {isEn
                  ? <>Focus extra cash on your <strong>largest balance due first</strong> to reduce overall financial drag and clear heavy obligations faster.</>
                  : <>Borçlarınızı <strong>bu ay ödenecek en yüksek tutara</strong> sahip olanından başlayarak kapatma üzerine kurulu rasyonel, matematiksel yöntemdir. Bütçe açısından en akılcı ve finansal maliyeti en çok düşüren yoldur.</>}
              </p>
              {largestDebt ? (
                <div className="p-3 bg-amber-500/5 dark:bg-amber-950/10 border-l-[3px] border-amber-500 rounded-lg text-[11px] font-medium text-slate-700 dark:text-slate-300 space-y-1">
                  <span className="font-black text-[10px] text-amber-600 dark:text-amber-400 block uppercase tracking-wide">{isEn ? "TOP ACTION TODAY:" : "BUGÜNKÜ AKSİYON ADAYINIZ:"}</span>
                  {isEn
                    ? <>Put extra funds toward <strong className="text-amber-600 dark:text-amber-400 font-bold">"{largestDebt.name}"</strong> ({format(largestDebt.remaining)} left) to maximize the Avalanche effect!</>
                    : <>En büyük kalan bakiyeye sahip <strong className="text-amber-600 dark:text-amber-400 font-bold">"{largestDebt.name}"</strong> (kalan tutar: {format(largestDebt.remaining)}) borç kaydına ekstra kaynak katarak Çığ etkisinden yararlanabilirsiniz!</>}
                </div>
              ) : (
                <p className="text-[10px] text-slate-400 italic">{isEn ? "No active unpaid debts to plan." : "Planlanacak aktif ödenmemiş borç bulunmamaktadır."}</p>
              )}
            </div>
          )}
        </div>

        {/* Dynamic Debt Decreasing Timeline representation built via D3 */}
        <DebtTimelineChart
          debts={debts}
          installmentDebts={installmentDebts}
          strategy={currentStrategyView}
          totalIncome={totalIncome}
        />
      </div>

      {/* Taksitli Borç Planları - Hızlı Erişim Paneli */}
      <div className="p-5 bg-white dark:bg-slate-800 rounded-3xl border border-slate-200/50 dark:border-slate-700/60 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-indigo-500" />
            <h3 className="text-xs font-black tracking-wider text-slate-800 dark:text-slate-100 uppercase">
              {isEn ? "📊 Active Installment Plans (Quick Access)" : "📊 Aktif Taksitli Borç Planlarınız (Hızlı Erişim)"}
            </h3>
          </div>
          <span className="px-2.5 py-1 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 text-[10px] font-extrabold rounded-full">
            {installmentDebts.length} {isEn ? "Active Plans" : "Aktif Plan"}
          </span>
        </div>

        {installmentDebts.length === 0 ? (
          <p className="text-xs text-slate-400 dark:text-slate-500 font-semibold italic text-center py-2">
            {isEn
              ? 'No installment plans added yet. Add one from the "Installments" tab or toggle the installment option when adding a debt above.'
              : 'Eklenmiş taksitli borç planı bulunmamaktadır. "Taksitli Borçlar" sekmesinden veya yukarıdaki borç ekleme penceresindeki taksit seçeneğinden yeni planlar oluşturabilirsiniz.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-500 dark:text-slate-400 border-collapse">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-700/50 pb-2 text-[10px] uppercase font-black tracking-wider text-slate-400">
                  <th className="py-2">{isEn ? "Plan" : "Borç Planı"}</th>
                  <th className="py-2">{isEn ? "Total Debt" : "Toplam Borç"}</th>
                  <th className="py-2">{isEn ? "Paid" : "Ödenen Vade"}</th>
                  <th className="py-2">{isEn ? "Monthly" : "Aylık Taksit"}</th>
                  <th className="py-2">{isEn ? "Remaining" : "Kalan Ödeme"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50 dark:divide-slate-700/30">
                {installmentDebts.map((inst) => {
                  const monthly = inst.totalAmount / inst.installmentCount;
                  const paidValue = inst.paidInstallmentCount * monthly;
                  const remainingValue = inst.totalAmount - paidValue;
                  const isCompleted = inst.paidInstallmentCount >= inst.installmentCount;

                  return (
                    <tr key={inst.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-900/10 transition duration-150">
                      <td className="py-2.5 font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5 font-sans">
                        <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 shrink-0" />
                        {inst.name}
                        {isCompleted && (
                          <span className="px-1.5 py-0.5 bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400 text-[8px] font-black rounded-lg">{isEn ? "PAID" : "ÖDENDİ"}</span>
                        )}
                      </td>
                      <td className="py-2.5 font-bold text-slate-700 dark:text-slate-300 font-mono">{format(inst.totalAmount)}</td>
                      <td className="py-2.5 font-bold text-slate-600 dark:text-slate-400 font-sans">
                        {inst.paidInstallmentCount} / {inst.installmentCount} {isEn ? "Mo" : "Ay"}
                      </td>
                      <td className="py-2.5 font-bold text-slate-700 dark:text-slate-300 font-mono">{format(monthly)}</td>
                      <td className="py-2.5 font-extrabold text-indigo-600 dark:text-indigo-400 font-mono">
                        {isCompleted ? format(0) : format(remainingValue)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Debt Add/Edit Dialog Modal */}
      {isModalOpen && typeof document !== "undefined" && createPortal(
        <div className="fixed inset-0 z-[99999] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 pt-14 overflow-y-auto overscroll-contain">
          <motion.div
            ref={debtModalCardRef}
            initial={{ opacity: 0, scale: 0.95, y: -10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -10 }}
            className="relative w-full max-w-sm sm:max-w-md bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 rounded-3xl p-5 sm:p-6 space-y-4 shadow-2xl border border-slate-200/60 dark:border-slate-700/60 max-h-[86vh] overflow-y-auto m-auto"
          >
            <div className="flex items-center justify-between border-b pb-2 dark:border-slate-700">
              <h4 className="text-base font-bold flex items-center gap-1.5 w-fit">
                <AlertCircle className="w-5 h-5 text-indigo-500" /> {modalTitle}
              </h4>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <ProviderSelector
                selectedProviderId={providerId}
                onSelect={(id) => setProviderId(id)}
                onClear={() => setProviderId(undefined)}
                debtNameHint={name}
                categoryHint={category}
                language={activeLang}
              />

              <div>
                <label className="text-[10px] font-bold text-slate-400 block mb-1">{isEn ? "DEBT NAME" : "BORÇ TANIMI"}</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={isEn ? "Loan, utility bill, credit card..." : "Kredi borcu, fatura vb."}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs dark:text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 block mb-1">{isEn ? "TOTAL AMOUNT" : "TOPLAM TUTAR"}</label>
                  <input
                    type="text"
                    value={amount}
                    onChange={(e) => setAmount(formatNumberWithDots(e.target.value))}
                    placeholder={isEn ? "5,000" : "₺5.000"}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs dark:text-white font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 block mb-1">{isEn ? "PAID NOW (Optional)" : "ŞİMDİ ÖDENEN (İsteğe bağlı)"}</label>
                  <input
                    type="text"
                    value={paid}
                    onChange={(e) => setPaid(formatNumberWithDots(e.target.value))}
                    placeholder="0"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs dark:text-white font-mono font-bold"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 block mb-1">{isEn ? "CATEGORY" : "BORÇ KATEGORİSİ"}</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs dark:text-white focus:outline-none"
                  >
                    {categories.map((c) => (
                      <option key={c} value={c}>
                        {localizeDebtCategory(c)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 block mb-1">{isEn ? "DUE DATE" : "VADE DETAYI (SKT)"}</label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDueDate(val);
                      if (val) {
                        setCreateAlarm(true);
                      }
                    }}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs dark:text-white"
                  />
                </div>
              </div>
              {debtId === undefined && (
                <div className="space-y-3.5 bg-slate-50/50 dark:bg-slate-900/30 p-3 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700/80">
                  <div className="flex items-center justify-between cursor-pointer select-none" 
                    onClick={() => {
                      if (!hasDebtsProAccess) {
                        if (onOpenRewardedModal) {
                          onOpenRewardedModal("debts", () => setCreateAlarm(true));
                        } else if (onUpgradeClick) {
                          onUpgradeClick();
                        }
                        return;
                      }
                      setCreateAlarm(!createAlarm);
                    }}
                  >
                    <div className="flex items-center gap-2">
                      <div className={`w-5 h-5 rounded-md border flex items-center justify-center transition-all ${!hasDebtsProAccess ? "opacity-50 bg-slate-200 dark:bg-slate-800 border-slate-300" : createAlarm ? "bg-indigo-600 border-indigo-600 text-white" : "border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900"}`}>
                        {createAlarm && hasDebtsProAccess && <CheckCircle2 className="w-3.5 h-3.5" />}
                      </div>
                      <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1">
                        {isEn ? "SET PAYMENT REMINDER ALARM ⏰" : "ÖDEME HATIRLATICI ALARMI KUR ⏰"}
                      </span>
                    </div>
                    <span className={`px-2 py-0.5 rounded text-[8.5px] font-black uppercase tracking-wider ${
                      isPaidPremium
                        ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30"
                        : isTrialActive
                        ? "bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 border border-indigo-500/30"
                        : has24HourPass
                        ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30"
                        : "bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30 flex items-center gap-1"
                    }`}>
                      {isPaidPremium
                        ? (isEn ? "👑 PRO ACTIVE" : "👑 PRO AKTİF")
                        : isTrialActive
                        ? (isEn ? `🎁 ${trialDaysRemaining}D LEFT` : `🎁 ${trialDaysRemaining} GÜN KALDI`)
                        : has24HourPass
                        ? (isEn ? "✅ 1D LEFT" : "✅ 1 GÜN KALDI")
                        : (isEn ? "🎬 AD" : "🎬 REKLAM")}
                    </span>
                  </div>
                  
                  <div className="flex items-center gap-2 cursor-pointer select-none" onClick={() => setIsInstallment(!isInstallment)}>
                    <div className={`w-5 h-5 rounded-md border flex items-center justify-center transition-all ${isInstallment ? "bg-indigo-600 border-indigo-600 text-white" : "border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900"}`}>
                      {isInstallment && <CheckCircle2 className="w-3.5 h-3.5" />}
                    </div>
                    <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300">{isEn ? "SPLIT INTO INSTALLMENTS? (CREATE PLAN)" : "BU BORÇ TAKSİTLİ Mİ? (PLAN OLUŞTUR)"}</span>
                  </div>

                  {isInstallment && (
                    <div className="space-y-1 animate-fade-in pl-6">
                      <label className="text-[10px] font-bold text-indigo-500 block mb-1">{isEn ? "INSTALLMENTS (MONTHS)" : "TAKSİT SAYISI (VADE AYI)"}</label>
                      <input
                        type="number"
                        min="1"
                        value={installmentCount}
                        onChange={(e) => setInstallmentCount(e.target.value)}
                        placeholder={isEn ? "e.g. 12" : "Örn: 12"}
                        className="w-full px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs dark:text-white font-bold font-mono"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-600 dark:bg-slate-700 dark:hover:bg-slate-600 dark:text-slate-200 rounded-xl font-bold text-xs cursor-pointer transition"
              >
                {isEn ? "Cancel" : "İptal"}
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold text-xs cursor-pointer transition active:scale-95 shadow-md shadow-indigo-600/20"
              >
                {isEn ? "Save" : "Kaydet"}
              </button>
            </div>
          </motion.div>
        </div>,
        document.body
      )}

      {/* Borç Takip Sayfası Sponsorlu Reklamı - Google AdMob Banner */}
      {showAds && (
        <AdMobBanner
          unitType="banner"
          onUpgradeClick={onUpgradeClick}
          className="mt-6"
        />
      )}

      {isPrintModalOpen && typeof document !== "undefined" && createPortal(
        <div id="print-preview-modal" className="fixed inset-0 z-[99999] bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto overscroll-contain animate-fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-2xl w-full max-w-3xl max-h-[85vh] flex flex-col overflow-hidden animate-in fade-in-50 zoom-in-95 duration-200 my-auto relative">
            {/* Header */}
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-950 select-none">
              <div className="flex items-center gap-2">
                <Printer className="w-5 h-5 text-indigo-500 animate-pulse" />
                <span className="font-extrabold text-sm text-slate-800 dark:text-slate-100 tracking-tight">{isEn ? "REPORT PREVIEW & PRINT CENTER" : "RAPOR ÖNİZLEME VE YAZDIRMA MERKEZİ"}</span>
              </div>
              <button 
                onClick={() => setIsPrintModalOpen(false)} 
                className="p-1 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-lg text-slate-500 dark:text-slate-400 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Warning / Explanation Box */}
            <div className="p-4 bg-amber-500/10 border-b border-amber-500/15 text-amber-850 dark:text-amber-400 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-amber-600" />
              <div className="space-y-1">
                <p className="font-bold">{isEn ? "Important Preview Notice:" : "Önemli Çerçeve (Iframe) Kısıtlaması:"}</p>
                <p className="font-medium text-[11px] opacity-90 leading-normal">
                  {isEn
                    ? <>In embedded preview mode, the browser print dialog may be blocked. Using <strong>"Download PDF Report"</strong> is the most reliable way to save and print your report.</>
                    : <>Bütçem Pro güvenli bir sanal ortamda çalıştığından tarayıcınızın doğrudan yazıcı iletişim penceresi engellenmiş olabilir. Bu ortamda en kararlı yöntem <strong>"PDF Raporu İndir"</strong> seçeneğidir. Raporunuzu kusursuz Türkçe karakterlerle PDF olarak indirebilir ve dilediğiniz zaman yazdırabilirsiniz.</>}
                </p>
              </div>
            </div>

            {/* Document Preview (Simulated A4 Paper) */}
            <div className="flex-1 overflow-y-auto p-3 sm:p-4 bg-slate-100 dark:bg-slate-950/40 select-text">
              <div className="bg-white text-slate-950 border border-slate-200 p-4 sm:p-8 max-w-[21cm] mx-auto shadow-md rounded-xl text-left font-sans text-[11px] min-h-[14cm]">
                <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center", justifyContent: "space-between", borderBottom: "2px solid #e2e8f0", paddingBottom: "12px", marginBottom: "16px" }}>
                  <div>
                    <h2 style={{ color: "#4f46e5", margin: 0, fontSize: "20px", fontWeight: 800 }}>BÜTÇEM PRO</h2>
                    <p style={{ margin: "3px 0 0 0", fontSize: "10px", color: "#64748b", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.5px" }}>{isEn ? "Smart Personal Budget & Debt Management System" : "Akıllı Bireysel Bütçe ve Borç Yönetim Sistemi"}</p>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <h3 style={{ margin: 0, fontSize: "12px", color: "#0f172a", fontWeight: "bold" }}>{isEn ? "Debt Status Report" : "Borç Durum Raporu"}</h3>
                    <p style={{ margin: "3px 0 0 0", fontSize: "10px", color: "#64748b" }}>{isEn ? "Date:" : "Tarih:"} {new Date().toLocaleDateString(locale)} {new Date().toLocaleTimeString(locale)}</p>
                  </div>
                </div>

                <p style={{ fontSize: "11px", color: "#475569", marginBottom: "12px" }}>
                  <strong>{isEn ? "Report Type:" : "Rapor Tipi:"}</strong> {isEn ? (activeTab === "unpaid" ? "Unpaid Debts" : activeTab === "paid" ? "Paid Debts" : "All Debts") : (activeTab === "unpaid" ? "Ödenmemiş Borçlar" : activeTab === "paid" ? "Ödenmiş Borçlar" : "Tüm Borçlar")}
                </p>

                <div className="w-full overflow-x-auto">
                  <table style={{ width: "100%", minWidth: "460px", borderCollapse: "collapse", marginTop: "8px" }}>
                    <thead>
                      <tr>
                        <th style={{ border: "1px solid #cbd5e1", padding: "7px 8px", textAlign: "left", fontSize: "10px", background: "#f1f5f9", fontWeight: "bold", color: "#334155" }}>{isEn ? "Debt Name" : "Borç Adı"}</th>
                        <th style={{ border: "1px solid #cbd5e1", padding: "7px 8px", textAlign: "left", fontSize: "10px", background: "#f1f5f9", fontWeight: "bold", color: "#334155" }}>{isEn ? "Category" : "Kategori"}</th>
                        <th style={{ border: "1px solid #cbd5e1", padding: "7px 8px", textAlign: "left", fontSize: "10px", background: "#f1f5f9", fontWeight: "bold", color: "#334155" }}>{isEn ? "Due Date" : "Son Ödeme"}</th>
                        <th style={{ border: "1px solid #cbd5e1", padding: "7px 8px", textAlign: "right", fontSize: "10px", background: "#f1f5f9", fontWeight: "bold", color: "#334155" }}>{isEn ? "Total" : "Toplam Tutar"}</th>
                        <th style={{ border: "1px solid #cbd5e1", padding: "7px 8px", textAlign: "right", fontSize: "10px", background: "#f1f5f9", fontWeight: "bold", color: "#334155" }}>{isEn ? "Paid" : "Ödenen Tutar"}</th>
                        <th style={{ border: "1px solid #cbd5e1", padding: "7px 8px", textAlign: "right", fontSize: "10px", background: "#f1f5f9", fontWeight: "bold", color: "#334155" }}>{isEn ? "Remaining" : "Kalan Tutar"}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredDebts.map((d) => (
                        <tr key={d.id}>
                          <td style={{ border: "1px solid #cbd5e1", padding: "7px 8px", color: "#1e293b" }}>{d.name}</td>
                          <td style={{ border: "1px solid #cbd5e1", padding: "7px 8px", color: "#475569" }}>{localizeDebtCategory(d.category)}</td>
                          <td style={{ border: "1px solid #cbd5e1", padding: "7px 8px", color: "#475569", whiteSpace: "nowrap" }}>{d.dueDate || (isEn ? "Not set" : "Belirtilmemiş")}</td>
                          <td style={{ border: "1px solid #cbd5e1", padding: "7px 8px", textAlign: "right", color: "#1e293b", fontWeight: "500", whiteSpace: "nowrap" }}>{format(d.amount)}</td>
                          <td style={{ border: "1px solid #cbd5e1", padding: "7px 8px", textAlign: "right", color: "#16a34a", fontWeight: "500", whiteSpace: "nowrap" }}>{format(d.paid)}</td>
                          <td style={{ border: "1px solid #cbd5e1", padding: "7px 8px", textAlign: "right", color: d.amount - d.paid > 0 ? '#dc2626' : '#1e293b', fontWeight: "bold", whiteSpace: "nowrap" }}>{format(d.amount - d.paid)}</td>
                        </tr>
                      ))}
                      <tr style={{ fontWeight: "bold", background: "#f8fafc" }}>
                        <td colSpan={3} style={{ border: "1px solid #cbd5e1", padding: "9px 8px", color: "#0f172a" }}>{isEn ? "GRAND TOTAL" : "GENEL TOPLAM"}</td>
                        <td style={{ border: "1px solid #cbd5e1", padding: "9px 8px", textAlign: "right", color: "#0f172a", whiteSpace: "nowrap" }}>{format(filteredDebts.reduce((s, d) => s + d.amount, 0))}</td>
                        <td style={{ border: "1px solid #cbd5e1", padding: "9px 8px", textAlign: "right", color: "#16a34a", whiteSpace: "nowrap" }}>{format(filteredDebts.reduce((s, d) => s + d.paid, 0))}</td>
                        <td style={{ border: "1px solid #cbd5e1", padding: "9px 8px", textAlign: "right", color: "#dc2626", fontWeight: "900", whiteSpace: "nowrap" }}>{format(filteredDebts.reduce((s, d) => s + (d.amount - d.paid), 0))}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div style={{ marginTop: "32px", borderTop: "1px solid #e2e8f0", paddingTop: "14px", textAlign: "center", fontSize: "10px", color: "#94a3b8", fontWeight: "600" }}>
                  {isEn ? "Bütçem Pro Personal Finance & Debt Management Platform | Secure Local Ledger" : "Bütçem Pro Bireysel Finans ve Borç Yönetim Platformu | Güvenli & Şifreli Yerel Defter"}
                </div>
              </div>
            </div>

            {/* Actions Footer */}
            <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex flex-col sm:flex-row gap-2 justify-end select-none">
              <button
                type="button"
                disabled={isGeneratingPdf}
                onClick={async () => {
                  const ok = await handlePrint(true);
                  if (ok) {
                    setIsPrintModalOpen(false);
                  }
                }}
                className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 active:scale-95 text-white rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition cursor-pointer shadow-sm"
              >
                <FileText className="w-4 h-4" /> {isGeneratingPdf ? (isEn ? "Preparing PDF..." : "PDF Hazırlanıyor...") : (isEn ? "Download PDF Report" : "PDF Raporu Olarak İndir")}
              </button>
              <button
                type="button"
                onClick={async () => {
                  await handlePrint(false);
                }}
                className="px-4 py-2.5 bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl font-semibold text-xs flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <Printer className="w-4 h-4" /> {isEn ? "Print / Browser Printer" : "Yazdır / Tarayıcı Yazıcısı"}
              </button>
              <button
                type="button"
                onClick={() => setIsPrintModalOpen(false)}
                className="px-4 py-2.5 bg-slate-100 dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 rounded-xl font-bold text-xs transition cursor-pointer"
              >
                {isEn ? "Close" : "Kapat"}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {isScannerOpen && (
        <ReceiptScanner
          onScanCompleted={handleScanCompleted}
          onClose={() => setIsScannerOpen(false)}
          defaultType="debt"
        />
      )}

      {/* Debt Template Save Modal */}
      {isSaveTemplateModalOpen && typeof document !== "undefined" && createPortal(
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-sm overflow-y-auto overscroll-contain animate-fade-in">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 my-auto relative"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-xl">
                  <Save className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white">{isEn ? "Save Debt Template" : "Borç Şablonunu Sakla"}</h3>
                  <p className="text-xs text-slate-500 font-medium">
                    {isEn ? "Selected Period:" : "Seçili Dönem:"} <span className="font-bold text-emerald-600 dark:text-emerald-400">{MONTH_NAMES[selectedMonthVal]} {selectedYearVal}</span>
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsSaveTemplateModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                {isEn ? "TEMPLATE NAME" : "ŞABLON ADI"}
              </label>
              <div className="relative flex items-center">
                <input
                  type="text"
                  value={templateNameInput}
                  onChange={(e) => setTemplateNameInput(e.target.value)}
                  placeholder={`${isEn ? "Debt_Template" : "Borc_Sablonu"}_${MONTH_NAMES[selectedMonthVal]}_${selectedYearVal}`}
                  className="w-full pl-3.5 pr-16 py-2.5 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-800 rounded-xl font-bold text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                  autoFocus
                />
                <span className="absolute right-3 text-[10px] font-black font-mono text-slate-400 dark:text-slate-500 bg-slate-200 dark:bg-slate-800 px-1.5 py-0.5 rounded-md uppercase">
                  .json
                </span>
              </div>
              <p className="text-[10.5px] text-slate-500 dark:text-slate-400 font-medium">
                {isEn
                  ? "💡 Name your template and save it to your device or in-app memory."
                  : "💡 Şablonunuza istediğiniz ismi vererek cihazınızda dilediğiniz klasöre veya uygulama içi hafızaya kaydedebilirsiniz."}
              </p>
            </div>

            <div className="p-3 bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-500/20 rounded-2xl flex items-center justify-between text-xs font-bold text-emerald-800 dark:text-emerald-300">
              <span>{isEn ? "Debts in Template:" : "Şablondaki Borç Sayısı:"}</span>
              <span className="font-extrabold">{getSourceDebtsForTemplate().length} {isEn ? "Items" : "Adet"}</span>
            </div>

            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => executeSaveTemplate("file_picker")}
                className="w-full p-3 bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-700 hover:to-teal-800 text-white rounded-2xl font-bold text-xs flex items-center justify-between shadow-md shadow-emerald-600/20 transition active:scale-[0.98] cursor-pointer"
              >
                <div className="flex items-center gap-2.5 text-left">
                  <Folder className="w-4 h-4 text-emerald-200" />
                  <div>
                    <div className="font-extrabold">{isEn ? "📁 Choose Location / Share (Drive & Files)" : "📁 Konum Seç / Paylaş (Drive & Dosyalarım)"}</div>
                    <div className="text-[10px] text-emerald-200 font-normal">{isEn ? "Save to Files, Google Drive, or pick a folder" : "Android Dosyalarım, Google Drive veya klasör seçimi"}</div>
                  </div>
                </div>
                <Download className="w-4 h-4 text-emerald-200" />
              </button>

              <button
                type="button"
                onClick={() => executeSaveTemplate("in_app")}
                className="w-full p-3 bg-indigo-600/10 hover:bg-indigo-600/20 border border-indigo-500/30 text-indigo-700 dark:text-indigo-300 rounded-2xl font-bold text-xs flex items-center justify-between transition active:scale-[0.98] cursor-pointer"
              >
                <div className="flex items-center gap-2.5 text-left">
                  <FolderInput className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  <div>
                    <div className="font-extrabold">{isEn ? "💾 Save to In-App Template Library" : "💾 Uygulama İçi Şablon Listesine Kaydet"}</div>
                    <div className="text-[10px] text-indigo-500 dark:text-indigo-400 font-normal">{isEn ? "Stores inside app memory without downloading" : "Dosya indirmeden uygulama hafızasında saklar"}</div>
                  </div>
                </div>
                <Save className="w-4 h-4 text-indigo-500" />
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => executeSaveTemplate("download")}
                  className="p-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition active:scale-[0.98] cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> {isEn ? "Quick Download (.json)" : "Hızlı İndir (.json)"}
                </button>
                <button
                  type="button"
                  onClick={() => executeSaveTemplate("copy")}
                  className="p-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition active:scale-[0.98] cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5 text-indigo-500" /> {isEn ? "Copy JSON" : "JSON Kopyala"}
                </button>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setIsSaveTemplateModalOpen(false)}
                className="px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-400 rounded-xl text-xs font-bold transition cursor-pointer"
              >
                {isEn ? "Cancel" : "Vazgeç"}
              </button>
            </div>
          </motion.div>
        </div>,
        document.body
      )}

      {/* Debt Template Load / Manager Modal */}
      {isTemplateModalOpen && typeof document !== "undefined" && createPortal(
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-sm overflow-y-auto overscroll-contain animate-fade-in">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4 max-h-[90vh] flex flex-col my-auto relative"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 rounded-xl">
                  <FolderInput className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white">{isEn ? "Load Debt Template" : "Borç Şablonu Yükle"}</h3>
                  <p className="text-xs text-slate-500 font-medium">
                    {isEn ? "Target Period:" : "Hedef Dönem:"} <span className="font-bold text-indigo-600 dark:text-indigo-400">{MONTH_NAMES[selectedMonthVal]} {selectedYearVal}</span>
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsTemplateModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {isEn
                ? <>Instead of entering monthly debts one by one, load them from a saved template or file into <strong>{MONTH_NAMES[selectedMonthVal]} {selectedYearVal}</strong> in one tap.</>
                : <>Borç listenizi her ay tek tek girmek yerine kayıtlı şablonlarınızdan veya dosyanızdan <strong>{MONTH_NAMES[selectedMonthVal]} {selectedYearVal}</strong> dönemine tek tıkla aktarabilirsiniz.</>}
            </p>

            <div className="overflow-y-auto space-y-3 flex-1 pr-1">
              {/* Named Templates Section */}
              {namedTemplates.length > 0 && (
                <div className="space-y-2">
                  <div className="text-[11px] font-black uppercase text-slate-400 dark:text-slate-500 tracking-wider">
                    {isEn ? `SAVED TEMPLATES (${namedTemplates.length})` : `KAYITLI ŞABLONLARINIZ (${namedTemplates.length})`}
                  </div>
                  <div className="space-y-2">
                    {namedTemplates.map((t) => (
                      <div
                        key={t.id}
                        className="p-3 bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 rounded-2xl flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="font-extrabold text-xs text-slate-800 dark:text-slate-100 truncate">
                            {t.name}
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-2 mt-0.5">
                            <span>{t.date}</span>
                            <span>•</span>
                            <span className="font-bold text-indigo-600 dark:text-indigo-400">{t.count} {isEn ? "Debts" : "Borç"}</span>
                            <span>•</span>
                            <span className="font-bold text-emerald-600 dark:text-emerald-400">{format(t.totalAmount || 0)}</span>
                          </div>
                          {Array.isArray(t.debts) && t.debts.length > 0 && (
                            <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                              {t.debts.slice(0, 6).map((td: any, idx: number) => {
                                const prov = getProviderById(td.providerId) || detectProviderFromName(td.name, td.category);
                                if (!prov) return null;
                                return (
                                  <div key={idx} className="shrink-0" title={`${td.name} (${prov.name})`}>
                                    <ProviderBadge providerId={prov.id} size="xs" showLabel={false} />
                                  </div>
                                );
                              })}
                              {t.debts.length > 6 && (
                                <span className="text-[9px] text-slate-400 font-bold self-center">+{t.debts.length - 6}</span>
                              )}
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              createFromTemplate(t.debts);
                              setIsTemplateModalOpen(false);
                            }}
                            className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition active:scale-95 cursor-pointer shadow-xs"
                          >
                            {isEn ? "Load Here" : "Bu Aya Yükle"}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteNamedTemplate(t.id, t.name)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg transition cursor-pointer"
                            title={isEn ? "Delete Template" : "Şablonu Sil"}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Source Options */}
              <div className="space-y-2 pt-1">
                <div className="text-[11px] font-black uppercase text-slate-400 dark:text-slate-500 tracking-wider">
                  {isEn ? "OTHER IMPORT OPTIONS" : "DİĞER YÜKLEME SEÇENEKLERİ"}
                </div>

                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full p-3 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 border border-slate-200/80 dark:border-slate-700 rounded-2xl font-bold text-xs flex items-center justify-between transition active:scale-[0.98] cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 text-left">
                    <FileJson className="w-4 h-4 text-amber-500" />
                    <div>
                      <div className="font-extrabold">{isEn ? "Pick JSON File from Device" : "Cihazdan / Klasörden Dosya (.json) Seç"}</div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 font-normal">{isEn ? "Choose a template file stored on your device" : "Bilgisayarınızdaki veya telefonunuzdaki şablon dosyasını seçin"}</div>
                    </div>
                  </div>
                  <Upload className="w-4 h-4 text-slate-400" />
                </button>

                <button
                  onClick={handleLoadFromSavedStorage}
                  className="w-full p-3 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 border border-slate-200/80 dark:border-slate-700 rounded-2xl font-bold text-xs flex items-center justify-between transition active:scale-[0.98] cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 text-left">
                    <Save className="w-4 h-4 text-indigo-500" />
                    <div>
                      <div className="font-extrabold">{isEn ? "Load from Last Saved Memory" : "Son Saklanan Varsayılan Hafızadan Yükle"}</div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 font-normal">{isEn ? "Restores your most recently saved debt list" : "Sistemde en son sakladığınız borç listesini yükler"}</div>
                    </div>
                  </div>
                  <ArrowRightLeft className="w-4 h-4 text-slate-400" />
                </button>
              </div>
            </div>

            <div className="pt-2 flex justify-end border-t border-slate-100 dark:border-slate-800">
              <button
                onClick={() => setIsTemplateModalOpen(false)}
                className="px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-xl text-xs font-bold transition cursor-pointer"
              >
                {isEn ? "Close" : "Kapat"}
              </button>
            </div>
          </motion.div>
        </div>,
        document.body
      )}

      {/* Reset Payments Confirmation Modal */}
      <AnimatePresence>
        {isResetPaymentsModalOpen && typeof document !== "undefined" && createPortal(
          <div className="fixed inset-0 z-[99999] flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-sm overflow-y-auto overscroll-contain animate-fade-in">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-md w-full p-5 sm:p-6 shadow-2xl space-y-4 my-auto relative"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2.5">
                  <div className="p-2.5 bg-rose-500/10 text-rose-600 dark:text-rose-400 rounded-2xl">
                    <RotateCcw className="w-5 h-5 animate-spin-reverse" />
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900 dark:text-white">{isEn ? "Reset Debt Payments" : "Borç Ödemelerini Sıfırla"}</h3>
                    <p className="text-xs text-slate-500 font-medium">{isEn ? "Safely clear payment records" : "Ödeme kayıtlarını güvenle temizleyin"}</p>
                  </div>
                </div>
                <button
                  onClick={() => setIsResetPaymentsModalOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-2xl flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <p className="text-xs text-amber-900 dark:text-amber-200 font-medium leading-relaxed">
                  {isEn
                    ? <>This will mark paid debts and installments back to <strong>"Unpaid"</strong>. Choose the period to reset and confirm:</>
                    : <>Bu işlem seçtiğiniz kapsamdaki borç ve taksitlerin ödenmiş işaretlerini kaldırarak bakiyeleri yeniden <strong>"Ödenmemiş"</strong> durumuna getirecektir. Lütfen sıfırlamak istediğiniz dönemi seçin ve onaylayın:</>}
                </p>
              </div>

              <div className="space-y-2.5 pt-1">
                {selectedMonth !== null && selectedYear !== null && (
                  <div
                    onClick={() => setResetScope("current_month")}
                    className={`p-3.5 rounded-2xl border-2 transition cursor-pointer ${
                      resetScope === "current_month"
                        ? "border-amber-500 bg-amber-50/70 dark:bg-amber-950/30 shadow-xs"
                        : "border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold text-xs text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                        🗓️ {MONTH_NAMES[selectedMonthVal]} {selectedYearVal} ({isEn ? "Selected Month" : "Seçili Ay"})
                      </span>
                      <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md ${
                        resetScope === "current_month"
                          ? "bg-amber-500 text-white"
                          : "bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300"
                      }`}>
                        {resetScope === "current_month" ? (isEn ? "SELECTED" : "SEÇİLDİ") : (isEn ? "Select" : "Seç")}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1 font-medium">
                      {isEn
                        ? "Resets paid status only for debts in this month and clears this month's logs."
                        : "Yalnızca bu aya ait borçların ödenmişliğini sıfırlar ve bu ayın ödeme dökümünü temizler."}
                    </p>
                  </div>
                )}

                <div
                  onClick={() => setResetScope("all")}
                  className={`p-3.5 rounded-2xl border-2 transition cursor-pointer ${
                    resetScope === "all"
                      ? "border-rose-500 bg-rose-50/70 dark:bg-rose-950/30 shadow-xs"
                      : "border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-xs text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                      {isEn ? "⚡ All Periods (Full Reset)" : "⚡ Tüm Dönemler (Genel Sıfırlama)"}
                    </span>
                    <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md ${
                      resetScope === "all"
                        ? "bg-rose-600 text-white"
                        : "bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300"
                    }`}>
                      {resetScope === "all" ? (isEn ? "SELECTED" : "SEÇİLDİ") : (isEn ? "Select" : "Seç")}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1 font-medium">
                    {isEn
                      ? "Resets all debts, installment paid counters, and payment history across all periods."
                      : "Tüm aylardaki borçları, taksit planlarının ödenmiş sayaçlarını ve tüm geçmiş ödemeleri tamamen sıfırlar."}
                  </p>
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsResetPaymentsModalOpen(false)}
                  className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold transition cursor-pointer"
                >
                  {isEn ? "Cancel" : "Vazgeç"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onResetPayments?.(resetScope);
                    setActiveTab("unpaid");
                    setIsResetPaymentsModalOpen(false);
                  }}
                  className="px-5 py-2.5 bg-rose-600 hover:bg-rose-700 active:scale-95 text-white rounded-xl text-xs font-black shadow-md shadow-rose-600/30 transition cursor-pointer flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{isEn ? "Yes, Reset Payments" : "Evet, Ödemeleri Sıfırla"}</span>
                </button>
              </div>
            </motion.div>
          </div>,
          document.body
        )}
      </AnimatePresence>
    </div>
  );
};
