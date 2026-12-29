/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { IncomeCardItem } from "./IncomeCardItem";
import {
  PlusCircle,
  Trash2,
  Edit,
  PiggyBank,
  Calendar,
  DollarSign,
  Wallet,
  Save,
  Download,
  Upload,
  FolderInput,
  Folder,
  Copy,
  CheckCircle2,
  X,
  Sparkles,
  Layers,
  FileSpreadsheet,
} from "lucide-react";
import { motion } from "motion/react";
import { Income } from "../types";
import { DoughnutChart, LineChart } from "./BudgetCharts";
import { useCurrency } from "../utils/CurrencyContext";
import { t } from "../utils/translations";
import { PeriodFilter } from "./PeriodFilter";
import { Capacitor } from "@capacitor/core";
import { downloadFileWithCustomName } from "../utils/fileDownloadHelper";
import { isAndroidAlarmBridgeAvailable, shareAndroidNativeBackupFile, saveAndroidNativeBackupFile } from "../utils/androidAlarmBridge";
import { AdMobBanner } from "./AdMobBanner";
import { useAuth } from "../context/AuthContext";
import { RewardedFeatureType } from "../utils/rewardedAdService";
import { FeatureAccessBadge, useFeatureAccess } from "./FeatureAccessBadge";
import { useMascotPerch } from "../utils/mascotPerch";
import {
  CategoryTileGrid,
  QuickAmountChips,
  INCOME_CATEGORY_PRESETS,
  localizeIncomePreset,
  loadCustomIncomeCategories,
  saveCustomIncomeCategory,
  buildCustomIncomeTile,
  type StoredCustomIncomeCat
} from "./CategoryTileGrid";
import { useLanguage } from "../context/LanguageContext";

interface IncomesListProps {
  incomes: Income[];
  allIncomes?: Income[];
  onSaveIncome: (income: Partial<Income>) => void;
  onDeleteIncome: (id: number) => void;
  onRestoreIncomes?: (newIncomes: Income[], mode?: "replace" | "merge", targetMonth?: number | null, targetYear?: number | null) => void;
  isPremium?: boolean;
  onUpgradeClick?: () => void;
  onOpenRewardedModal?: (feature: RewardedFeatureType, onSuccess?: () => void) => void;
  carryOverBalance?: number;
  kumbaraTotal?: number;
  language?: "tr" | "en";
  selectedMonth: number | null;
  selectedYear: number | null;
  setSelectedMonth: (month: number | null) => void;
  setSelectedYear: (year: number | null) => void;
}

interface IncomeTemplate {
  id: string;
  name: string;
  date: string;
  count: number;
  totalAmount: number;
  incomes: Income[];
}

export const IncomesList: React.FC<IncomesListProps> = ({
  incomes,
  allIncomes = [],
  onSaveIncome,
  onDeleteIncome,
  onRestoreIncomes,
  isPremium = false,
  onUpgradeClick,
  onOpenRewardedModal,
  carryOverBalance,
  kumbaraTotal = 0,
  language = "tr",
  selectedMonth,
  selectedYear,
  setSelectedMonth,
  setSelectedYear,
}) => {
  const { language: ctxLanguage, locale, getMonthName } = useLanguage();
  const activeLang = ctxLanguage || language;
  const isEn = activeLang === "en";
  const translate = (txt: string) => t(txt, activeLang as "tr" | "en");
  const { format, currencySymbol } = useCurrency();
  const auth = useAuth();
  const { hasAccess: hasIncomesProAccess } = useFeatureAccess("incomes", isPremium);
  const showAds = auth.shouldShowAds && !isPremium && !auth.isPremium && !auth.isTrialActive;

  // Add/Edit Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalTitle, setModalTitle] = useState(() => (isEn ? "Add Income" : "Gelir Ekle"));
  const incomeModalCardRef = useRef<HTMLDivElement | null>(null);
  useMascotPerch(isModalOpen, incomeModalCardRef);

  const [selectedIncomePresetId, setSelectedIncomePresetId] = useState<string | null>("inc_salary");
  const [customIncomeCats, setCustomIncomeCats] = useState<StoredCustomIncomeCat[]>(() => loadCustomIncomeCategories());
  const [isAddingCustomIncomeCat, setIsAddingCustomIncomeCat] = useState(false);
  const [customIncomeCatDraft, setCustomIncomeCatDraft] = useState("");

  // Save Template Modal
  const [isSaveTemplateModalOpen, setIsSaveTemplateModalOpen] = useState(false);
  const [saveTemplateName, setSaveTemplateName] = useState("");
  const [templateSourceScope, setTemplateSourceScope] = useState<"current_month" | "all">("current_month");

  // Load Template Modal
  const [isLoadTemplateModalOpen, setIsLoadTemplateModalOpen] = useState(false);
  const [restoreMode, setRestoreMode] = useState<"merge" | "replace">("merge");
  const fileInputRef = useRef<HTMLInputElement>(null);

  // In-App Saved Named Templates
  const [namedTemplates, setNamedTemplates] = useState<IncomeTemplate[]>(() => {
    try {
      const saved = localStorage.getItem("user_named_income_templates");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const MONTH_NAMES = Array.from({ length: 12 }, (_, idx) => getMonthName(idx, "long"));

  const selectedMonthVal = selectedMonth !== null ? selectedMonth : new Date().getMonth();
  const selectedYearVal = selectedYear !== null ? selectedYear : new Date().getFullYear();

  useEffect(() => {
    if (localStorage.getItem("auto_open_add_income") === "true") {
      localStorage.removeItem("auto_open_add_income");
      handleOpenAdd();
    }
  }, []);

  const [incomeId, setIncomeId] = useState<number | undefined>(undefined);
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState("");
  const [isRecurring, setIsRecurring] = useState<boolean>(true);
  const [incomeAlarm, setIncomeAlarm] = useState(false);

  const handleOpenAdd = () => {
    setModalTitle(isEn ? "Add Income" : "Gelir Ekle");
    setIncomeId(undefined);
    setSelectedIncomePresetId("inc_salary");
    setIsAddingCustomIncomeCat(false);
    setCustomIncomeCatDraft("");
    setName("");
    setAmount("");
    setDate(new Date().toISOString().slice(0, 10));
    setIsRecurring(true);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (inc: Income) => {
    setModalTitle(isEn ? "Edit Income" : "Gelir Düzenle");
    setIncomeId(inc.id);
    setIsAddingCustomIncomeCat(false);
    setCustomIncomeCatDraft("");
    const lower = (inc.name || "").toLowerCase();
    const matchedPreset = [
      ...INCOME_CATEGORY_PRESETS,
      ...customIncomeCats.map(buildCustomIncomeTile)
    ].find((p) => {
      const loc = localizeIncomePreset(p, activeLang);
      return (
        lower.includes(p.label.toLowerCase()) ||
        lower.includes(p.defaultName.toLowerCase()) ||
        lower.includes(loc.label.toLowerCase()) ||
        lower.includes(loc.defaultName.toLowerCase())
      );
    });
    setSelectedIncomePresetId(matchedPreset ? matchedPreset.id : null);
    setName(inc.name);
    setAmount(inc.amount.toString());
    setDate(inc.date ? inc.date.slice(0, 10) : new Date().toISOString().slice(0, 10));
    setIsRecurring(inc.isRecurring !== false);
    setIsModalOpen(true);
  };

  const handleSave = () => {
    const parsedAmount = parseFloat(amount);
    if (!name.trim()) {
      alert(isEn ? "Please enter an income title." : "Lütfen gelir adını girin.");
      return;
    }
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      alert(isEn ? "Please enter a valid income amount." : "Lütfen geçerli bir gelir tutarı girin.");
      return;
    }

    onSaveIncome({
      id: incomeId,
      name: name.trim(),
      amount: parsedAmount,
      date: date || new Date().toISOString(),
      isRecurring,
    });
    setIsModalOpen(false);
  };

  // Get incomes to be saved into template
  const getSourceIncomesForTemplate = () => {
    if (templateSourceScope === "all") {
      return allIncomes.length > 0 ? allIncomes : incomes;
    }
    return incomes;
  };

  const handleOpenSaveTemplateModal = () => {
    const defaultName = `Gelir_Sablonu_${MONTH_NAMES[selectedMonthVal]}_${selectedYearVal}`;
    setSaveTemplateName(defaultName);
    setTemplateSourceScope("current_month");
    setIsSaveTemplateModalOpen(true);
  };

  // Execute saving template
  const executeSaveTemplate = async (method: "file_picker" | "download" | "copy" | "in_app") => {
    if (!hasIncomesProAccess) {
      if (onOpenRewardedModal) {
        onOpenRewardedModal("incomes", () => executeSaveTemplate(method));
      } else {
        onUpgradeClick?.();
      }
      return;
    }

    const targetIncomes = getSourceIncomesForTemplate();
    if (targetIncomes.length === 0) {
      alert(isEn ? "No income entries found to save!" : "Kaydedilecek herhangi bir gelir bulunamadı!");
      return;
    }

    let cleanName = (saveTemplateName.trim() || `${isEn ? "Income_Template" : "Gelir_Sablonu"}_${MONTH_NAMES[selectedMonthVal]}_${selectedYearVal}`).replace(/\.json$/i, "");
    const fileName = `${cleanName}.json`;

    const exportPayload = {
      type: "income_template",
      templateName: cleanName,
      createdAt: new Date().toISOString(),
      count: targetIncomes.length,
      totalAmount: targetIncomes.reduce((s, i) => s + (Number(i.amount) || 0), 0),
      incomes: targetIncomes,
    };

    const jsonString = JSON.stringify(exportPayload, null, 2);
    const blob = new Blob([jsonString], { type: "application/json;charset=utf-8" });

    if (method === "in_app") {
      const newT: IncomeTemplate = {
        id: "inc_tpl_" + Date.now(),
        name: cleanName,
        date: new Date().toLocaleDateString(locale),
        count: targetIncomes.length,
        totalAmount: exportPayload.totalAmount,
        incomes: targetIncomes,
      };
      const updated = [newT, ...namedTemplates.filter((t) => t.name !== cleanName)];
      setNamedTemplates(updated);
      try {
        localStorage.setItem("user_named_income_templates", JSON.stringify(updated));
      } catch (err) {
        console.warn("Could not save to localStorage:", err);
      }
      alert(isEn ? `✅ Income template '${cleanName}' saved in app!` : `✅ '${cleanName}' isimli gelir şablonu başarıyla hafızaya kaydedildi!`);
      setIsSaveTemplateModalOpen(false);
      return;
    }

    if (method === "copy") {
      try {
        await navigator.clipboard.writeText(jsonString);
        alert(isEn ? "✅ Income template copied to clipboard!" : "✅ Gelir şablon verisi panoya kopyalandı!");
        setIsSaveTemplateModalOpen(false);
      } catch {
        alert(isEn ? "❌ Failed to copy to clipboard." : "❌ Panoya kopyalama başarısız oldu.");
      }
      return;
    }

    if (method === "file_picker" && !Capacitor.isNativePlatform()) {
      // 1. Check Android Native App Bridge (legacy non-Capacitor)
      if (isAndroidAlarmBridgeAvailable()) {
        try {
          const isShared = shareAndroidNativeBackupFile(fileName, jsonString, "Gelir Şablonu");
          if (isShared) {
            alert(`✅ '${fileName}' gelir şablonu paylaşım ve kayıt menüsüne başarıyla aktarıldı!`);
            setIsSaveTemplateModalOpen(false);
            return;
          }
          const isSaved = saveAndroidNativeBackupFile(fileName, jsonString);
          if (isSaved) {
            alert(`✅ '${fileName}' gelir şablonu İndirilenler klasörüne başarıyla kaydedildi!`);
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
              title: "Gelir Şablonu",
              text: `Bütçem Gelir Şablonu (${fileName})`,
              files: [testFile],
            });
            alert(`✅ '${fileName}' gelir şablonu seçilen konuma / uygulamaya başarıyla iletildi!`);
            setIsSaveTemplateModalOpen(false);
            return;
          }
        } catch (shareErr: any) {
          if (shareErr.name === "AbortError") return;
          console.warn("Share bypassed, falling back:", shareErr);
        }
      }

      // 3. Desktop File System Access API
      const isMobileDevice = typeof navigator !== "undefined" && /Android|iPhone|iPad|iPod|Mobile|wv/i.test(navigator.userAgent);
      if (!isMobileDevice && typeof window !== "undefined" && "showSaveFilePicker" in window) {
        try {
          const handle = await (window as any).showSaveFilePicker({
            suggestedName: fileName,
            types: [
              {
                description: isEn ? "JSON Income Template File" : "JSON Gelir Şablon Dosyası",
                accept: { "application/json": [".json"] },
              },
            ],
          });
          const writable = await handle.createWritable();
          await writable.write(jsonString);
          await writable.close();
          alert(
            isEn
              ? `✅ Income template saved to your chosen location: ${fileName}`
              : `✅ Gelir şablonu seçtiğiniz konuma başarıyla kaydedildi: ${fileName}`
          );
          setIsSaveTemplateModalOpen(false);
          return;
        } catch (err: any) {
          if (err.name === "AbortError") return;
          console.warn("showSaveFilePicker failed:", err);
        }
      }
    }

    // Direct clean download (Capacitor APK & Browser Safe)
    await downloadFileWithCustomName({
      fileName,
      content: jsonString,
      mimeType: "application/json",
      openShareSheet: method === "file_picker",
      onSuccess: () => {
        alert(isEn ? `✅ Income template exported as '${fileName}'!` : `✅ Gelir Şablonu '${fileName}' adıyla başarıyla dışa aktarıldı!`);
        setIsSaveTemplateModalOpen(false);
      },
      onError: () => {
        alert(isEn ? `⚠️ Could not export income template '${fileName}'.` : `⚠️ Gelir Şablonu '${fileName}' dışa aktarılamadı.`);
        setIsSaveTemplateModalOpen(false);
      }
    });
  };

  // Process imported items into current list
  const handleImportIncomesData = (incomingIncomes: any[]) => {
    if (!Array.isArray(incomingIncomes) || incomingIncomes.length === 0) {
      alert(isEn ? "No valid income entries found to import." : "Yüklenecek geçerli bir gelir kaydı bulunamadı.");
      return;
    }

    const sanitized: Income[] = incomingIncomes
      .filter((i) => i && (i.name || i.amount))
      .map((i, idx) => ({
        id: i.id || Date.now() + idx,
        name: String(i.name || (isEn ? "Income" : "Gelir")).trim(),
        amount: Number(i.amount) || 0,
        date: i.date || new Date().toISOString().slice(0, 10),
        isRecurring: i.isRecurring !== false,
      }));

    if (onRestoreIncomes) {
      onRestoreIncomes(sanitized, restoreMode, selectedMonth, selectedYear);
    } else {
      sanitized.forEach((item) => onSaveIncome(item));
    }
    setIsLoadTemplateModalOpen(false);
  };

  // Handle file select from disk
  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const content = evt.target?.result as string;
        const parsed = JSON.parse(content);
        const incoming = parsed.incomes || (Array.isArray(parsed) ? parsed : []);
        if (Array.isArray(incoming) && incoming.length > 0) {
          handleImportIncomesData(incoming);
        } else {
          alert(isEn ? "No income data found in the selected file!" : "Seçilen dosya içerisinde gelir verisi bulunamadı!");
        }
      } catch (err) {
        alert(isEn ? "Could not read file or invalid JSON format." : "Dosya okunamadı veya geçersiz bir JSON formatı.");
      }
    };
    reader.readAsText(file);
    if (e.target) e.target.value = "";
  };

  const handleDeleteNamedTemplate = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = namedTemplates.filter((t) => t.id !== id);
    setNamedTemplates(updated);
    try {
      localStorage.setItem("user_named_income_templates", JSON.stringify(updated));
    } catch {}
  };

  const totalIncomes = incomes.reduce((s, i) => s + i.amount, 0);

  // Formatting colors for doughnut items
  const colors = ["#10b981", "#3b82f6", "#f59e0b", "#8b5cf6", "#ec4899", "#14b8a6", "#64748b"];
  const doughnutData = incomes.map((i, idx) => ({
    label: i.name,
    value: i.amount,
    color: colors[idx % colors.length],
  }));

  // Historical sorted trends
  const trendSorted = [...incomes].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  const trendLabels = trendSorted.map((t) => t.name);
  const trendValues = trendSorted.map((t) => t.amount);

  return (
    <div className="space-y-6">
      {/* Hidden File Input for loading template */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".json"
        className="hidden"
        onChange={handleFileInputChange}
      />

      {/* Centered & Animated Page Title */}
      <div className="flex flex-col items-center justify-center text-center py-4 select-none">
        <motion.h2
          animate={{ y: [0, -4, 0] }}
          transition={{ repeat: Infinity, duration: 4, ease: "easeInOut" }}
          className="text-2xl sm:text-3xl font-black tracking-tight text-slate-800 dark:text-slate-100 flex items-center justify-center gap-2.5"
        >
          <PiggyBank className="w-7 h-7 text-emerald-500 animate-pulse" /> {isEn ? "INCOMES" : "GELİRLER"}
        </motion.h2>
        <div className="w-16 h-1 bg-emerald-500 rounded-full mt-2 opacity-80" />
      </div>

      <PeriodFilter
        selectedMonth={selectedMonth}
        selectedYear={selectedYear}
        setSelectedMonth={setSelectedMonth}
        setSelectedYear={setSelectedYear}
        themeColor="green"
      />

      {/* Action Header: Centered Action Buttons Bar */}
      <div className="flex flex-col gap-2.5 justify-center sm:flex-row sm:items-center">
        <div className="flex items-center justify-center gap-2 flex-wrap">
          <button
            onClick={handleOpenAdd}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black rounded-xl flex items-center gap-1.5 transition active:scale-95 shadow-md shadow-emerald-600/20 cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" /> {isEn ? "Add Income" : "Gelir Ekle"}
          </button>

          <button
            type="button"
            onClick={() => {
              if (!hasIncomesProAccess) {
                if (onOpenRewardedModal) {
                  onOpenRewardedModal("incomes", () => handleOpenSaveTemplateModal());
                } else {
                  onUpgradeClick?.();
                }
                return;
              }
              handleOpenSaveTemplateModal();
            }}
            className="px-3.5 py-2 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 rounded-xl text-xs font-bold flex items-center gap-1.5 transition active:scale-95 cursor-pointer shadow-xs"
            title={isEn ? "Save incomes to file or template" : "Gelirleri dosyaya veya şablona kaydet"}
          >
            <Save className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>{isEn ? "Save Template" : "Gelirleri Kaydet / Şablon Sakla"}</span>
            <FeatureAccessBadge featureKey="incomes" isPremiumProp={isPremium} compact hideWhenPaid />
          </button>

          <button
            type="button"
            onClick={() => {
              if (!hasIncomesProAccess) {
                if (onOpenRewardedModal) {
                  onOpenRewardedModal("incomes", () => setIsLoadTemplateModalOpen(true));
                } else {
                  onUpgradeClick?.();
                }
                return;
              }
              setIsLoadTemplateModalOpen(true);
            }}
            className="px-3.5 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold flex items-center gap-1.5 transition active:scale-95 cursor-pointer shadow-xs"
            title={isEn ? "Import incomes from saved template or file" : "Kayıtlı gelir şablonu veya dosyadan gelirleri aktar"}
          >
            <FolderInput className="w-3.5 h-3.5 text-indigo-500" />
            <span>{isEn ? "Load Template / File" : "Şablondan / Dosyadan Yükle"}</span>
            <FeatureAccessBadge featureKey="incomes" isPremiumProp={isPremium} compact hideWhenPaid />
          </button>
        </div>
      </div>

      {/* Income Summary Cards matching Dashboard Style */}
      {(() => {
        const recurringTotal = incomes.filter(i => i.isRecurring !== false).reduce((s, i) => s + (Number(i.amount) || 0), 0);
        const oneTimeTotal = incomes.filter(i => i.isRecurring === false).reduce((s, i) => s + (Number(i.amount) || 0), 0);

        return (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
            {/* 1. AYLIK TOPLAM GELİR */}
            <motion.div 
              whileHover={{ y: -2, scale: 1.02 }}
              transition={{ type: "spring", stiffness: 300, damping: 20 }}
              className="p-3.5 sm:p-4 bg-gradient-to-br from-emerald-500 via-emerald-600 to-teal-800 dark:from-emerald-950 dark:via-emerald-900 dark:to-slate-900 border-2 border-emerald-400/40 dark:border-emerald-500/40 text-white rounded-2xl space-y-1 relative overflow-hidden shadow-lg shadow-emerald-500/20 hover:shadow-xl transition-all duration-300 flex flex-col items-center justify-center text-center min-h-[92px] sm:min-h-[102px]"
            >
              <div className="flex items-center gap-1 text-[9.5px] sm:text-[10px] font-bold text-emerald-100 uppercase tracking-wide">
                <PlusCircle className="w-3 h-3 text-emerald-200" />
                <span>{isEn ? "TOTAL INCOME" : "TOPLAM GELİR"}</span>
              </div>
              <p className="text-sm sm:text-base font-black font-mono tabular-nums tracking-tight text-white">{format(totalIncomes)}</p>
              {kumbaraTotal > 0 ? (
                <span className="text-[8.5px] font-semibold text-emerald-100/95 block font-mono tabular-nums leading-tight">
                  {isEn
                    ? `Savings: -${format(kumbaraTotal)} · Left: ${format(Math.max(0, totalIncomes - kumbaraTotal))}`
                    : `Kumbara: -${format(kumbaraTotal)} · Kalan: ${format(Math.max(0, totalIncomes - kumbaraTotal))}`}
                </span>
              ) : (
                <span className="text-[8.5px] font-medium text-emerald-100/90 block">
                  {MONTH_NAMES[selectedMonthVal]} {selectedYearVal}
                </span>
              )}
            </motion.div>

            {/* 2. DÜZENLİ / SABİT GELİR */}
            <motion.div 
              whileHover={{ y: -2, scale: 1.02 }}
              transition={{ type: "spring", stiffness: 300, damping: 20 }}
              className="p-3.5 sm:p-4 bg-gradient-to-br from-blue-500 via-blue-600 to-indigo-800 dark:from-blue-950 dark:via-indigo-950 dark:to-slate-900 border-2 border-blue-400/40 dark:border-blue-500/40 text-white rounded-2xl space-y-1 relative overflow-hidden shadow-lg shadow-blue-500/20 hover:shadow-xl transition-all duration-300 flex flex-col items-center justify-center text-center min-h-[92px] sm:min-h-[102px]"
            >
              <div className="flex items-center gap-1 text-[9.5px] sm:text-[10px] font-bold text-blue-100 uppercase tracking-wide">
                <Wallet className="w-3 h-3 text-blue-200" />
                <span>{isEn ? "FIXED INCOME" : "SABİT GELİRLER"}</span>
              </div>
              <p className="text-sm sm:text-base font-black font-mono tracking-tight text-white">{format(recurringTotal)}</p>
              <span className="text-[8.5px] font-medium text-blue-100/90 block">
                {isEn ? "Salary & Recurring" : "Maaş & Düzenli Gelir"}
              </span>
            </motion.div>

            {/* 3. EK / DEĞİŞKEN GELİR */}
            <motion.div 
              whileHover={{ y: -2, scale: 1.02 }}
              transition={{ type: "spring", stiffness: 300, damping: 20 }}
              className="p-3.5 sm:p-4 bg-gradient-to-br from-amber-500 via-amber-600 to-orange-700 dark:from-amber-950 dark:via-orange-950 dark:to-slate-900 border-2 border-amber-400/40 dark:border-amber-500/40 text-white rounded-2xl space-y-1 relative overflow-hidden shadow-lg shadow-amber-500/20 hover:shadow-xl transition-all duration-300 flex flex-col items-center justify-center text-center min-h-[92px] sm:min-h-[102px]"
            >
              <div className="flex items-center gap-1 text-[9.5px] sm:text-[10px] font-bold text-amber-100 uppercase tracking-wide">
                <Sparkles className="w-3 h-3 text-amber-200" />
                <span>{isEn ? "EXTRA INCOME" : "EK KAZANÇLAR"}</span>
              </div>
              <p className="text-sm sm:text-base font-black font-mono tracking-tight text-white">{format(oneTimeTotal)}</p>
              <span className="text-[8.5px] font-medium text-amber-100/90 block">
                {isEn ? "Bonus, Side Job & Other" : "Prim, Ek İş & Diğer"}
              </span>
            </motion.div>

            {/* 4. GELİR ADEDİ */}
            <motion.div 
              whileHover={{ y: -2, scale: 1.02 }}
              transition={{ type: "spring", stiffness: 300, damping: 20 }}
              className="p-3.5 sm:p-4 bg-gradient-to-br from-teal-500 via-teal-600 to-cyan-800 dark:from-teal-950 dark:via-teal-900 dark:to-slate-900 border-2 border-teal-400/40 dark:border-teal-500/40 text-white rounded-2xl space-y-1 relative overflow-hidden shadow-lg shadow-teal-500/20 hover:shadow-xl transition-all duration-300 flex flex-col items-center justify-center text-center min-h-[92px] sm:min-h-[102px]"
            >
              <div className="flex items-center gap-1 text-[9.5px] sm:text-[10px] font-bold text-teal-100 uppercase tracking-wide">
                <PiggyBank className="w-3 h-3 text-teal-200" />
                <span>{isEn ? "ENTRIES" : "KAYIT SAYISI"}</span>
              </div>
              <p className="text-sm sm:text-base font-black font-mono tracking-tight text-white">{incomes.length} {isEn ? "Items" : "Adet"}</p>
              <span className="text-[8.5px] font-medium text-teal-100/90 block">
                {isEn ? "Active Income Entries" : "Aktif Gelir Kalemi"}
              </span>
            </motion.div>
          </div>
        );
      })()}

      <div className="grid gap-6 grid-cols-1 lg:grid-cols-12">
        {/* Left Side: Listing */}
        <div className="space-y-3 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wide">
              {isEn ? `Income Entries (${incomes.length})` : `Gelir Kayıtları (${incomes.length} Adet)`}
            </h4>
          </div>

          {incomes.length === 0 ? (
            <div className="text-center py-10 bg-white dark:bg-slate-800/50 rounded-3xl border border-dashed border-slate-200 dark:border-slate-800 p-6 space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-500 flex items-center justify-center mx-auto text-xl">
                💰
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                {isEn
                  ? `No income entries recorded for ${MONTH_NAMES[selectedMonthVal]} ${selectedYearVal} yet.`
                  : `Seçili dönemde (${MONTH_NAMES[selectedMonthVal]} ${selectedYearVal}) henüz bir gelir kaydı bulunmuyor.`}
              </p>
              <div className="flex justify-center gap-2 pt-1">
                <button
                  onClick={handleOpenAdd}
                  className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition cursor-pointer"
                >
                  {isEn ? "+ Add New Income" : "+ Yeni Gelir Ekle"}
                </button>
                {namedTemplates.length > 0 && (
                  <button
                    onClick={() => setIsLoadTemplateModalOpen(true)}
                    className="px-3.5 py-1.5 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 rounded-xl text-xs font-bold transition cursor-pointer"
                  >
                    {isEn ? "Load from Template" : "Şablondan Doldur"}
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-3 pb-2">
              {incomes.map((i) => (
                <IncomeCardItem
                  key={i.id}
                  income={i}
                  format={format}
                  onEdit={handleOpenEdit}
                  onDelete={onDeleteIncome}
                />
              ))}
            </div>
          )}
        </div>

        {/* Right Side: Visual Graphs */}
        <div className="space-y-6 lg:col-span-5">
          {incomes.length > 0 && (
            <>
              <div className="p-4 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700/50 shadow-sm space-y-2">
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wide text-center">
                  {isEn ? "Income Distribution" : "Gelir Dağılım Grafiği"}
                </h4>
                <DoughnutChart data={doughnutData} type="income" />
              </div>

              {trendValues.length > 1 && (
                <div className="p-4 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700/50 shadow-sm space-y-2">
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wide text-center">
                    {isEn ? "Income Trend" : "Gelir Eğilim Çizgisi"}
                  </h4>
                  <LineChart labels={trendLabels} values={trendValues} lineColor="#10b981" />
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Gelir Sayfası Google AdMob Banner Reklamı */}
      {showAds && <AdMobBanner className="mt-6" />}

      {/* Income Add/Edit Modal */}
      {isModalOpen && createPortal(
        <div className="fixed inset-0 bg-black/65 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 pt-14 z-[99999] overflow-y-auto overscroll-contain">
          <div
            ref={incomeModalCardRef}
            className="bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 rounded-3xl p-5 sm:p-6 w-full max-w-md space-y-4 shadow-2xl border border-slate-200/70 dark:border-slate-700/70 max-h-[86vh] overflow-y-auto my-auto relative"
          >
            <div className="flex items-center justify-between border-b pb-2.5 dark:border-slate-700">
              <h4 data-mascot-anchor="true" className="text-base font-black flex items-center gap-1.5 w-fit">
                <DollarSign className="w-5 h-5 text-emerald-500" /> {modalTitle}
              </h4>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                aria-label={isEn ? "Close" : "Kapat"}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3.5">
              {/* Amount + Quick Chips */}
              <div>
                <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-1">
                  {isEn ? `INCOME AMOUNT (${currencySymbol})` : `GELİR TUTARI (${currencySymbol})`}
                </label>
                <input
                  type="number"
                  step="any"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder={isEn ? "e.g. 2500" : "Örn: 25000"}
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl text-base font-black font-mono dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                />
                <QuickAmountChips
                  currentAmount={amount}
                  onChangeAmount={setAmount}
                  accent="emerald"
                />
              </div>

              {/* Bespoke Bütçem Pro Income Category Tile Grid */}
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                  {isEn ? "CATEGORY" : "KATEGORİ"}
                </label>
                <CategoryTileGrid
                  items={[
                    ...INCOME_CATEGORY_PRESETS.map((p) => localizeIncomePreset(p, activeLang)),
                    ...customIncomeCats.map(buildCustomIncomeTile)
                  ]}
                  selectedId={selectedIncomePresetId}
                  onSelect={(id) => {
                    const allTiles = [
                      ...INCOME_CATEGORY_PRESETS.map((p) => localizeIncomePreset(p, activeLang)),
                      ...customIncomeCats.map(buildCustomIncomeTile)
                    ];
                    const picked = allTiles.find((t) => t.id === id);
                    if (!picked) return;
                    setSelectedIncomePresetId(picked.id);
                    const wasPresetName =
                      !name.trim() ||
                      INCOME_CATEGORY_PRESETS.some((p) => {
                        const loc = localizeIncomePreset(p, activeLang);
                        return (
                          p.label.toLowerCase() === name.trim().toLowerCase() ||
                          p.defaultName.toLowerCase() === name.trim().toLowerCase() ||
                          loc.label.toLowerCase() === name.trim().toLowerCase() ||
                          loc.defaultName.toLowerCase() === name.trim().toLowerCase()
                        );
                      }) ||
                      customIncomeCats.some((c) => c.label.toLowerCase() === name.trim().toLowerCase());
                    if (wasPresetName || !incomeId) {
                      setName(picked.defaultName);
                    }
                    if (!incomeId && picked.suggestedRecurring !== undefined) {
                      setIsRecurring(picked.suggestedRecurring);
                    }
                  }}
                  onAddCustom={() => setIsAddingCustomIncomeCat((v) => !v)}
                  addLabel={isEn ? "Add" : "Ekle"}
                />

                {isAddingCustomIncomeCat && (
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="text"
                      value={customIncomeCatDraft}
                      onChange={(e) => setCustomIncomeCatDraft(e.target.value)}
                      placeholder={isEn ? "Custom income category..." : "Özel gelir kategorisi..."}
                      className="flex-1 px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const clean = customIncomeCatDraft.trim();
                        if (!clean) return;
                        const updated = saveCustomIncomeCategory(clean);
                        setCustomIncomeCats(updated);
                        const added = updated.find((c) => c.label.toLowerCase() === clean.toLowerCase());
                        if (added) {
                          setSelectedIncomePresetId(added.id);
                          setName(added.label);
                        }
                        setCustomIncomeCatDraft("");
                        setIsAddingCustomIncomeCat(false);
                      }}
                      className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer shrink-0"
                    >
                      {isEn ? "Add" : "Ekle"}
                    </button>
                  </div>
                )}
              </div>

              <div>
                <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-1">
                  {isEn ? "INCOME TITLE" : "GELİR BAŞLIĞI"}
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={isEn ? "Salary, bonus, rental income, etc." : "Maaş, prim, kira geliri vb."}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold dark:text-white"
                />
              </div>

              {/* Date + Quick Day Buttons */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                  {isEn ? "DATE" : "TAHSİLAT TARİHİ"}
                </label>
                <div className="flex items-center gap-1.5">
                  {[
                    { label: isEn ? "Today" : "Bugün", offset: 0 },
                    { label: isEn ? "Yesterday" : "Dün", offset: -1 }
                  ].map((chip) => {
                    const targetDt = new Date();
                    targetDt.setDate(targetDt.getDate() + chip.offset);
                    const iso = targetDt.toISOString().slice(0, 10);
                    const active = date === iso;
                    return (
                      <button
                        key={chip.label}
                        type="button"
                        onClick={() => setDate(iso)}
                        className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
                          active
                            ? "bg-emerald-600 text-white border-emerald-600"
                            : "bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100"
                        }`}
                      >
                        {chip.label}
                      </button>
                    );
                  })}
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="flex-1 min-w-0 px-3 py-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs dark:text-white"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-0.5">
                <input
                  type="checkbox"
                  id="isRecurring"
                  checked={isRecurring}
                  onChange={(e) => setIsRecurring(e.target.checked)}
                  className="w-4 h-4 text-emerald-600 border-slate-200 dark:border-slate-700 accent-emerald-500 rounded focus:ring-emerald-500 cursor-pointer"
                />
                <label htmlFor="isRecurring" className="text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer select-none">
                  {isEn ? "Fixed Income (Auto Carry Over Monthly)" : "Sabit Gelir (Her Ay Otomatik Devretsin)"}
                </label>
              </div>
              <div className="flex items-center gap-2 pt-0.5">
                <input
                  type="checkbox"
                  id="incomeAlarmOpt"
                  checked={hasIncomesProAccess && incomeAlarm}
                  onChange={(e) => {
                    if (!hasIncomesProAccess) {
                      if (onOpenRewardedModal) {
                        onOpenRewardedModal("incomes", () => setIncomeAlarm(true));
                      } else {
                        onUpgradeClick?.();
                      }
                    } else {
                      setIncomeAlarm(e.target.checked);
                    }
                  }}
                  onClick={(e) => {
                    if (!hasIncomesProAccess) {
                      e.preventDefault();
                      if (onOpenRewardedModal) {
                        onOpenRewardedModal("incomes", () => setIncomeAlarm(true));
                      } else {
                        onUpgradeClick?.();
                      }
                    }
                  }}
                  className="w-4 h-4 text-indigo-600 border-slate-200 dark:border-slate-700 accent-indigo-500 rounded focus:ring-indigo-500 cursor-pointer"
                />
                <label htmlFor="incomeAlarmOpt" className="text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer select-none flex items-center gap-1">
                  {isEn ? "Set Income Collection Alarm" : "Gelir Tahsilat Alarmı Kur"}
                  <FeatureAccessBadge featureKey="incomes" isPremiumProp={isPremium} compact hideWhenPaid />
                </label>
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-600 dark:bg-slate-700 dark:hover:bg-slate-600 dark:text-slate-200 rounded-2xl font-bold text-xs cursor-pointer"
              >
                {isEn ? "Cancel" : "İptal"}
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="flex-[1.5] py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-black text-xs shadow-md shadow-emerald-600/20 cursor-pointer"
              >
                {isEn ? "Save" : "Kaydet"}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Save Income Template Modal */}
      {isSaveTemplateModalOpen && createPortal(
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 my-auto"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-xl">
                  <Save className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                    {isEn ? "Save Incomes as Template" : "Gelirleri Şablon Olarak Kaydet"}
                  </h3>
                  <p className="text-xs text-slate-500 font-medium">
                    {isEn ? "Save to a file or app storage" : "İsim vererek dosya veya hafızaya kaydedin"}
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
              <label className="text-[10px] font-black uppercase text-slate-400 dark:text-slate-500 tracking-wider block">
                {isEn ? "TEMPLATE / FILE NAME" : "ŞABLON / DOSYA ADI"}
              </label>
              <div className="relative flex items-center">
                <input
                  type="text"
                  value={saveTemplateName}
                  onChange={(e) => setSaveTemplateName(e.target.value)}
                  placeholder="Income_Template_2026"
                  className="w-full pl-3.5 pr-16 py-2.5 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-800 rounded-xl font-bold text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                  autoFocus
                />
                <span className="absolute right-3 text-[10px] font-black font-mono text-slate-400 dark:text-slate-500 bg-slate-200 dark:bg-slate-800 px-1.5 py-0.5 rounded-md uppercase">
                  .json
                </span>
              </div>
              <p className="text-[10.5px] text-slate-500 dark:text-slate-400 font-medium">
                {isEn
                  ? "💡 Name your template and save it to your device or in-app storage."
                  : "💡 Şablonunuza istediğiniz ismi vererek cihazınızda dilediğiniz konuma veya uygulama içi hafızaya kaydedebilirsiniz."}
              </p>
            </div>

            <div className="flex items-center gap-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs">
              <button
                type="button"
                onClick={() => setTemplateSourceScope("current_month")}
                className={`flex-1 py-1.5 font-bold rounded-lg transition ${
                  templateSourceScope === "current_month"
                    ? "bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-xs"
                    : "text-slate-600 dark:text-slate-400"
                }`}
              >
                {isEn ? `Selected Month (${incomes.length})` : `Seçili Ay (${incomes.length} Gelir)`}
              </button>
              <button
                type="button"
                onClick={() => setTemplateSourceScope("all")}
                className={`flex-1 py-1.5 font-bold rounded-lg transition ${
                  templateSourceScope === "all"
                    ? "bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-xs"
                    : "text-slate-600 dark:text-slate-400"
                }`}
              >
                {isEn ? `All Incomes (${allIncomes.length || incomes.length})` : `Tüm Gelirler (${allIncomes.length || incomes.length})`}
              </button>
            </div>

            <div className="p-3 bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-500/20 rounded-2xl flex items-center justify-between text-xs font-bold text-emerald-800 dark:text-emerald-300">
              <span>{isEn ? "Items & Total:" : "Kaydedilecek Gelir Sayısı & Toplamı:"}</span>
              <span className="font-extrabold">
                {getSourceIncomesForTemplate().length} {isEn ? "Items" : "Adet"} • {format(getSourceIncomesForTemplate().reduce((s, i) => s + i.amount, 0))}
              </span>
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
                    <div className="font-extrabold">{isEn ? "📁 Choose Location / Share" : "📁 Konum Seç / Paylaş (Drive & Dosyalarım)"}</div>
                    <div className="text-[10px] text-emerald-200 font-normal">
                      {isEn ? "Files, Google Drive or folder selection" : "Android Dosyalarım, Google Drive veya klasör seçimi"}
                    </div>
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
                    <div className="font-extrabold">{isEn ? "💾 Save to In-App Templates" : "💾 Uygulama İçi Şablon Listesine Kaydet"}</div>
                    <div className="text-[10px] text-indigo-500 dark:text-indigo-400 font-normal">
                      {isEn ? "Stores inside app without downloading" : "Dosya indirmeden uygulama hafızasında saklar"}
                    </div>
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
                  <Download className="w-3.5 h-3.5" /> {isEn ? "Download (.json)" : "Hızlı İndir (.json)"}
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

      {/* Income Load / Template Manager Modal */}
      {isLoadTemplateModalOpen && createPortal(
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4 max-h-[90vh] flex flex-col my-auto"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-xl">
                  <FolderInput className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                    {isEn ? "Load Income Template / File" : "Gelir Şablonu / Dosyadan Yükle"}
                  </h3>
                  <p className="text-xs text-slate-500 font-medium">
                    {isEn ? "Target Period: " : "Hedef Dönem: "}
                    <span className="font-bold text-emerald-600 dark:text-emerald-400">{MONTH_NAMES[selectedMonthVal]} {selectedYearVal}</span>
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsLoadTemplateModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {isEn ? (
                <>Import recurring incomes from saved templates or a JSON file into <strong>{MONTH_NAMES[selectedMonthVal]} {selectedYearVal}</strong> with one tap.</>
              ) : (
                <>Düzenli gelirlerinizi her ay tek tek girmek yerine kayıtlı şablonlarınızdan veya dosyanızdan <strong>{MONTH_NAMES[selectedMonthVal]} {selectedYearVal}</strong> dönemine tek tıkla aktarabilirsiniz.</>
              )}
            </p>

            {/* Restore Mode Switch */}
            <div className="flex items-center gap-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs">
              <button
                type="button"
                onClick={() => setRestoreMode("merge")}
                className={`flex-1 py-1.5 font-bold rounded-lg transition flex items-center justify-center gap-1 ${
                  restoreMode === "merge"
                    ? "bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-xs"
                    : "text-slate-600 dark:text-slate-400"
                }`}
              >
                <PlusCircle className="w-3.5 h-3.5" /> {isEn ? "Append (Keep)" : "Üzerine Ekle (Koru)"}
              </button>
              <button
                type="button"
                onClick={() => setRestoreMode("replace")}
                className={`flex-1 py-1.5 font-bold rounded-lg transition flex items-center justify-center gap-1 ${
                  restoreMode === "replace"
                    ? "bg-white dark:bg-slate-700 text-amber-600 dark:text-amber-400 shadow-xs"
                    : "text-slate-600 dark:text-slate-400"
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" /> {isEn ? "Replace List" : "Listeyi Değiştir (Sıfırla)"}
              </button>
            </div>

            <div className="overflow-y-auto space-y-3 flex-1 pr-1">
              {/* In-app saved templates */}
              {namedTemplates.length > 0 && (
                <div className="space-y-2">
                  <div className="text-[11px] font-black uppercase text-slate-400 dark:text-slate-500 tracking-wider">
                    {isEn ? `SAVED TEMPLATES (${namedTemplates.length})` : `KAYITLI GELİR ŞABLONLARINIZ (${namedTemplates.length})`}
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
                            <span className="font-bold text-emerald-600 dark:text-emerald-400">{t.count} {isEn ? "Entries" : "Gelir"}</span>
                            <span>•</span>
                            <span className="font-bold text-slate-700 dark:text-slate-300">{format(t.totalAmount || 0)}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleImportIncomesData(t.incomes)}
                            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition active:scale-95 cursor-pointer shadow-xs"
                          >
                            {isEn ? "Load" : "Bu Aya Yükle"}
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handleDeleteNamedTemplate(t.id, e)}
                            className="p-1.5 text-rose-400 hover:text-rose-600 dark:hover:text-rose-300 rounded-lg transition cursor-pointer"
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

              {/* Load from File Section */}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full p-4 border-2 border-dashed border-emerald-500/40 hover:border-emerald-500 bg-emerald-50/30 dark:bg-emerald-950/10 rounded-2xl flex flex-col items-center justify-center gap-2 text-emerald-700 dark:text-emerald-300 transition active:scale-[0.99] cursor-pointer"
                >
                  <Upload className="w-5 h-5 text-emerald-600 dark:text-emerald-400 animate-bounce" />
                  <div className="text-center">
                    <span className="font-extrabold text-xs block">
                      {isEn ? "📂 Choose Income File (.json)" : "📂 Cihazdan / Klasörden Gelir Dosyası (.json) Seç"}
                    </span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 font-normal">
                      {isEn ? "Import a previously exported income JSON file" : "Önceden indirdiğiniz veya yedeklediğiniz gelir JSON dosyasını içeri aktarır"}
                    </span>
                  </div>
                </button>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setIsLoadTemplateModalOpen(false)}
                className="px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-400 rounded-xl text-xs font-bold transition cursor-pointer"
              >
                {isEn ? "Close" : "Kapat"}
              </button>
            </div>
          </motion.div>
        </div>,
        document.body
      )}
    </div>
  );
};
