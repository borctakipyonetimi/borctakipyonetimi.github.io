/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { createPortal } from "react-dom";
import { InstallmentCardItem } from "./InstallmentCardItem";
import { SelectionTotalBar, type SelectionSummaryItem } from "./SelectionTotalBar";
import { PlusCircle, CalendarDays, Wallet, Edit, Trash2, Calendar, RotateCcw, Printer, FileText, Download, Upload, Save, Folder, FileJson, CheckCircle2, Copy, X, AlertCircle, CheckSquare } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { InstallmentDebt, PaymentLog } from "../types";
import { useCurrency } from "../utils/CurrencyContext";
import { AdMobBanner } from "./AdMobBanner";
import { useAuth } from "../context/AuthContext";
import { InstallmentsPortalChart } from "./BudgetCharts";
import { t } from "../utils/translations";
import { jsPDF } from "jspdf";
import { ProviderBadge, ProviderSelector } from "./ProviderBadge";
import { getProviderById, detectProviderFromName } from "../data/providers";
import { Capacitor } from "@capacitor/core";
import { downloadFileWithCustomName, savePdfDocument, printHtmlReport } from "../utils/fileDownloadHelper";
import { isAndroidAlarmBridgeAvailable, shareAndroidNativeBackupFile, saveAndroidNativeBackupFile } from "../utils/androidAlarmBridge";
import { RewardedFeatureType } from "../utils/rewardedAdService";
import { FeatureAccessBadge, useFeatureAccess } from "./FeatureAccessBadge";

import { useLanguage } from "../context/LanguageContext";

interface InstallmentsListProps {
  installmentDebts: InstallmentDebt[];
  payments?: PaymentLog[];
  selectedMonth?: number | null;
  selectedYear?: number | null;
  onSaveInstallment: (inst: Partial<InstallmentDebt>) => void;
  onDeleteInstallment: (id: number) => void;
  onPayInstallment: (id: number, paymentDate?: string) => void;
  onRevertPayment?: (id: number) => void;
  onRestoreInstallments?: (installments: InstallmentDebt[], mode: "replace" | "merge") => void;
  isPremium?: boolean;
  language?: "tr" | "en";
  onUpgradeClick?: () => void;
  onOpenRewardedModal?: (feature: RewardedFeatureType, onSuccess?: () => void) => void;
  focusedInstallmentId?: number | null;
  setFocusedInstallmentId?: (id: number | null) => void;
  onResetPayments?: (scope: "current_month" | "all") => void;
  triggerToast?: (msg: string) => void;
}

export const InstallmentsList: React.FC<InstallmentsListProps> = ({
  installmentDebts,
  payments = [],
  selectedMonth,
  selectedYear,
  onSaveInstallment,
  onDeleteInstallment,
  onPayInstallment,
  onRevertPayment,
  onRestoreInstallments,
  isPremium = false,
  language = "tr",
  onUpgradeClick,
  onOpenRewardedModal,
  focusedInstallmentId,
  setFocusedInstallmentId,
  onResetPayments,
  triggerToast,
}) => {
  const { language: ctxLanguage, locale, getMonthName } = useLanguage();
  const activeLang = ctxLanguage || language;
  const isEn = activeLang === "en";
  const translate = (txt: string) => t(txt, activeLang);
  const { format } = useCurrency();
  const auth = useAuth();
  const { hasAccess: hasInstallmentsProAccess } = useFeatureAccess("installments", isPremium);
  const showAds = auth.shouldShowAds && !isPremium && !auth.isPremium && !auth.isTrialActive;
  const [isModalOpen, setIsModalOpen] = useState(false);
  const instModalCardRef = useRef<HTMLDivElement | null>(null);
  const [modalTitle, setModalTitle] = useState("");
  const [selectedInstallmentIds, setSelectedInstallmentIds] = useState<number[]>([]);
  const [instId, setInstId] = useState<number | undefined>(undefined);
  const [name, setName] = useState("");

  // Silinen taksitlerin seçim listesinde kalmasını engelle
  useEffect(() => {
    const validIds = new Set(installmentDebts.map((i) => i.id));
    setSelectedInstallmentIds((prev) => {
      const next = prev.filter((id) => validIds.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [installmentDebts]);

  const handleToggleSelectInstallment = useCallback((id: number) => {
    setSelectedInstallmentIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }, []);

  const handleSelectAllActiveInstallments = useCallback(() => {
    const activeIds = installmentDebts
      .filter((i) => i.paidInstallmentCount < i.installmentCount)
      .map((i) => i.id);
    const targetIds = activeIds.length > 0 ? activeIds : installmentDebts.map((i) => i.id);
    const allSelected =
      targetIds.length > 0 && targetIds.every((id) => selectedInstallmentIds.includes(id));
    if (allSelected) {
      setSelectedInstallmentIds([]);
    } else {
      setSelectedInstallmentIds(targetIds);
    }
  }, [installmentDebts, selectedInstallmentIds]);

  const handleClearInstallmentSelection = useCallback(() => {
    setSelectedInstallmentIds([]);
  }, []);

  const selectedInstallmentSummary = useMemo(() => {
    const selectedSet = new Set(selectedInstallmentIds);
    const selectedPlans = installmentDebts.filter((i) => selectedSet.has(i.id));
    let monthlyTotal = 0;
    let remainingTotal = 0;
    let activeCount = 0;

    const items: SelectionSummaryItem[] = selectedPlans.map((inst) => {
      const singlePayment = inst.installmentCount > 0 ? inst.totalAmount / inst.installmentCount : 0;
      const leftCount = Math.max(0, inst.installmentCount - inst.paidInstallmentCount);
      const remaining = leftCount * singlePayment;
      const isCompleted = leftCount === 0;
      if (!isCompleted) {
        monthlyTotal += singlePayment;
        remainingTotal += remaining;
        activeCount++;
      }
      return {
        id: inst.id,
        name: inst.name,
        amount: isCompleted ? 0 : singlePayment,
        secondaryLabel: isCompleted
          ? isEn
            ? "Completed"
            : "Tamamlandı"
          : isEn
          ? `${leftCount} inst. left • Remaining: ${format(remaining)}`
          : `${leftCount} taksit kaldı • Kalan toplam: ${format(remaining)}`,
      };
    });

    const activeIds = installmentDebts
      .filter((i) => i.paidInstallmentCount < i.installmentCount)
      .map((i) => i.id);
    const targetIds = activeIds.length > 0 ? activeIds : installmentDebts.map((i) => i.id);
    const allTargetSelected =
      targetIds.length > 0 && targetIds.every((id) => selectedSet.has(id));

    return {
      items,
      monthlyTotal,
      remainingTotal,
      activeCount,
      allTargetSelected,
      hasActiveTargets: activeIds.length > 0,
    };
  }, [selectedInstallmentIds, installmentDebts, format, isEn]);

  const handlePaySelectedInstallments = useCallback(() => {
    if (selectedInstallmentIds.length === 0) return;
    let paidCount = 0;
    selectedInstallmentIds.forEach((id) => {
      const inst = installmentDebts.find((i) => i.id === id);
      if (inst && inst.paidInstallmentCount < inst.installmentCount) {
        onPayInstallment(id);
        paidCount++;
      }
    });
    if (triggerToast && paidCount > 0) {
      triggerToast(
        isEn
          ? `🎉 Paid 1 installment for ${paidCount} selected plan(s)!`
          : `🎉 Seçilen ${paidCount} taksit planı için 1'er taksit ödendi!`
      );
    }
    setSelectedInstallmentIds([]);
  }, [selectedInstallmentIds, installmentDebts, onPayInstallment, triggerToast, isEn]);
  const [totalAmount, setTotalAmount] = useState("");
  const [installmentCount, setInstallmentCount] = useState("");
  const [paidInstallmentCount, setPaidInstallmentCount] = useState("0");
  const [firstDueDate, setFirstDueDate] = useState("");
  const [providerId, setProviderId] = useState<string | undefined>(undefined);

  // Export & Import / Backup & Restore States
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [exportFileName, setExportFileName] = useState("");
  const [importMode, setImportMode] = useState<"replace" | "merge">("merge");
  const [importedPreviewList, setImportedPreviewList] = useState<InstallmentDebt[] | null>(null);
  const [importError, setImportError] = useState<string>("");
  const importFileInputRef = useRef<HTMLInputElement>(null);

  // Reset payments states
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  const [resetScope, setResetScope] = useState<"current_month" | "all">("current_month");

  // State for Installment Payment Modal with Date Picker
  const [payModalInst, setPayModalInst] = useState<InstallmentDebt | null>(null);
  const [payDate, setPayDate] = useState<string>("");
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);

  const notify = (msg: string) => {
    if (triggerToast) {
      triggerToast(msg);
    } else if (typeof window !== "undefined") {
      try {
        alert(msg);
      } catch {}
    }
  };

  const handleOpenPayModal = (inst: InstallmentDebt) => {
    setPayModalInst(inst);
    let defaultDate = new Date().toISOString().slice(0, 10);
    if (inst.firstDueDate) {
      try {
        const parts = inst.firstDueDate.split("-");
        if (parts.length === 3) {
          const year = parseInt(parts[0], 10);
          const month = parseInt(parts[1], 10) - 1 + inst.paidInstallmentCount;
          const day = parseInt(parts[2], 10);
          const targetDate = new Date(year, month, day);
          const yStr = targetDate.getFullYear();
          const mStr = String(targetDate.getMonth() + 1).padStart(2, "0");
          const dStr = String(targetDate.getDate()).padStart(2, "0");
          defaultDate = `${yStr}-${mStr}-${dStr}`;
        }
      } catch {}
    }
    setPayDate(defaultDate);
  };

  const handleConfirmPayment = () => {
    if (!payModalInst) return;
    onPayInstallment(payModalInst.id, payDate || new Date().toISOString().slice(0, 10));
    setPayModalInst(null);
  };

  // --- TAKSİT DIŞA VE İÇE AKTARMA (YEDEKLEME & GERİ YÜKLEME) ---
  const handleOpenExportModal = () => {
    if (installmentDebts.length === 0) {
      notify(isEn ? "There are no installment plans to export. Please add an installment plan first." : "Dışa aktarılacak taksitli borç planı bulunmuyor. Lütfen önce bir taksit planı ekleyin.");
      return;
    }
    setExportFileName(`${isEn ? "Installment_Debts" : "Taksitli_Borclar"}_${new Date().toISOString().slice(0, 10)}`);
    setIsExportModalOpen(true);
  };

  const executeExportInstallments = async (pickFolder: boolean = false) => {
    if (installmentDebts.length === 0) {
      notify(isEn ? "No installment plan to download." : "İndirilecek taksit planı bulunmuyor.");
      return;
    }
    const jsonString = JSON.stringify(installmentDebts, null, 2);
    const defaultPrefix = isEn ? "Installment_Debts" : "Taksitli_Borclar";
    let rawName = (exportFileName || `${defaultPrefix}_${new Date().toISOString().slice(0, 10)}`).trim();
    if (!rawName) rawName = `${defaultPrefix}_${new Date().toISOString().slice(0, 10)}`;
    const baseName = rawName.replace(/\.json$/i, "");
    const fileName = `${baseName}.json`;

    const blob = new Blob([jsonString], { type: "application/json;charset=utf-8" });

    if (pickFolder && !Capacitor.isNativePlatform()) {
      // 1. Legacy Android WebView Bridge Check (only outside Capacitor)
      if (isAndroidAlarmBridgeAvailable()) {
        try {
          const isShared = shareAndroidNativeBackupFile(fileName, jsonString, isEn ? "Installment Debt Plans" : "Taksitli Borç Planları");
          if (isShared) {
            notify(isEn ? `✅ '${fileName}' backup sent to share/save menu!` : `✅ '${fileName}' taksit yedeği paylaşım ve kayıt menüsüne başarıyla aktarıldı!`);
            setIsExportModalOpen(false);
            return;
          }
          const isSaved = saveAndroidNativeBackupFile(fileName, jsonString);
          if (isSaved) {
            notify(isEn ? `✅ '${fileName}' backup saved to Downloads!` : `✅ '${fileName}' taksit yedeği İndirilenler klasörüne başarıyla kaydedildi!`);
            setIsExportModalOpen(false);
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
              title: isEn ? "Installment Debt Plans" : "Taksitli Borç Planları",
              text: isEn ? `Budget Pro Installment Plans (${fileName})` : `Bütçem Taksit Planları (${fileName})`,
              files: [testFile],
            });
            notify(isEn ? `✅ '${fileName}' backup shared successfully!` : `✅ '${fileName}' taksit yedeği seçilen konuma / uygulamaya başarıyla iletildi!`);
            setIsExportModalOpen(false);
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
              description: "JSON Taksitli Borçlar Dosyası",
              accept: { "application/json": [".json"] }
            }]
          });
          const writable = await handle.createWritable();
          await writable.write(jsonString);
          await writable.close();
          notify(isEn ? `✅ '${fileName}' backup saved to your chosen location!` : `✅ '${fileName}' taksit yedeği başarıyla seçtiğiniz konuma kaydedildi!`);
          setIsExportModalOpen(false);
          return;
        } catch (err: any) {
          if (err.name === "AbortError") return;
          console.warn("showSaveFilePicker error:", err);
        }
      }
    }

    // Direct clean download (Capacitor APK & Browser Safe)
    await downloadFileWithCustomName({
      fileName,
      content: jsonString,
      mimeType: "application/json",
      openShareSheet: pickFolder,
      onSuccess: () => {
        notify(isEn ? `✅ ${installmentDebts.length} installment plans exported as '${fileName}'!` : `✅ ${installmentDebts.length} adet taksit planı '${fileName}' adıyla dışa aktarıldı!`);
        setIsExportModalOpen(false);
      },
      onError: () => {
        notify(isEn ? `⚠️ Failed to export '${fileName}'.` : `⚠️ '${fileName}' dosyası dışa aktarılamadı.`);
        setIsExportModalOpen(false);
      }
    });
  };

  const handleExportCsv = async () => {
    if (installmentDebts.length === 0) {
      notify(isEn ? "There are no installment plans to export." : "Dışa aktarılacak taksitli borç planı bulunmuyor.");
      return;
    }
    const header = isEn
      ? "Plan Name,Total Debt,Installment Count,Paid Installments,Remaining Installments,Monthly Payment,First Due Date\n"
      : "Plan Adı,Toplam Borç,Taksit Sayısı,Ödenen Taksit,Kalan Taksit,Aylık Taksit Tutarı,İlk Vade Tarihi\n";
    const rows = installmentDebts.map((i) => {
      const single = i.totalAmount / (i.installmentCount || 1);
      const remaining = (i.installmentCount || 1) - (i.paidInstallmentCount || 0);
      return `"${(i.name || "").replace(/"/g, '""')}",${i.totalAmount},${i.installmentCount},${i.paidInstallmentCount || 0},${remaining},${single.toFixed(2)},${i.firstDueDate || ""}`;
    }).join("\n");
    const csvContent = "\uFEFF" + header + rows;
    const fileName = `${isEn ? "Installment_Debts" : "Taksitli_Borclar"}_${new Date().toISOString().slice(0, 10)}.csv`;
    await downloadFileWithCustomName({
      fileName,
      content: csvContent,
      mimeType: "text/csv;charset=utf-8",
      openShareSheet: true,
      onSuccess: () => {
        notify(isEn ? `✅ ${installmentDebts.length} installment plans exported as CSV/Excel!` : `✅ ${installmentDebts.length} adet taksit planı CSV/Excel olarak indirildi!`);
        setIsExportModalOpen(false);
      },
      onError: () => {
        notify(isEn ? "⚠️ Failed to export CSV file." : "⚠️ CSV dosyası dışa aktarılamadı.");
      }
    });
  };

  const handleOpenImportModal = () => {
    setImportedPreviewList(null);
    setImportError("");
    setIsImportModalOpen(true);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const content = ev.target?.result as string;
        const parsed = JSON.parse(content);
        let list: any[] = [];
        if (Array.isArray(parsed)) {
          list = parsed;
        } else if (parsed && Array.isArray(parsed.installmentDebts)) {
          list = parsed.installmentDebts;
        } else if (parsed && Array.isArray(parsed.installments)) {
          list = parsed.installments;
        } else {
          throw new Error(isEn ? "No valid installment debt list found in file." : "Dosya içinde geçerli taksitli borç listesi bulunamadı.");
        }

        const validList: InstallmentDebt[] = list.filter((i) => i && i.name && i.totalAmount).map((item, idx) => ({
          id: item.id || Date.now() + idx,
          name: String(item.name).trim(),
          totalAmount: Number(item.totalAmount) || 0,
          installmentCount: Number(item.installmentCount) || 1,
          paidInstallmentCount: Math.min(Number(item.installmentCount) || 1, Math.max(0, Number(item.paidInstallmentCount) || 0)),
          firstDueDate: item.firstDueDate || new Date().toISOString().slice(0, 10),
        }));

        if (validList.length === 0) {
          throw new Error(isEn ? "No valid installment plans found in file." : "Dosyada geçerli taksit planı bulunamadı.");
        }

        setImportedPreviewList(validList);
        setImportError("");
      } catch (err: any) {
        setImportError(err.message || (isEn ? "JSON file could not be read or has invalid format." : "JSON dosyası okunamadı veya hatalı formatta."));
        setImportedPreviewList(null);
      }
    };
    reader.readAsText(file);
  };

  const handleConfirmRestoreInstallments = () => {
    if (!importedPreviewList || importedPreviewList.length === 0) return;
    if (onRestoreInstallments) {
      onRestoreInstallments(importedPreviewList, importMode);
      setIsImportModalOpen(false);
      setImportedPreviewList(null);
    } else {
      alert(isEn ? "Restore operation could not be completed." : "Geri yükleme işlemi gerçekleştirilemedi.");
    }
  };

  const formatNumberWithDots = (val: string): string => {
    const cleaned = val.replace(/\D/g, "");
    if (!cleaned) return "";
    return cleaned.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  };

  const parseNumberFromDots = (val: string): number => {
    const cleaned = val.replace(/\./g, "");
    return parseFloat(cleaned) || 0;
  };

  const handleOpenAdd = () => {
    setModalTitle(isEn ? "New Installment Plan" : "Yeni Taksitli Borç Planı");
    setInstId(undefined);
    setName("");
    setTotalAmount("");
    setInstallmentCount("");
    setPaidInstallmentCount("0");
    setFirstDueDate(new Date().toISOString().slice(0, 10));
    setProviderId(undefined);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (inst: InstallmentDebt) => {
    setModalTitle(isEn ? "Edit Installment Plan" : "Taksitli Borç Düzenle");
    setInstId(inst.id);
    setName(inst.name);
    setTotalAmount(formatNumberWithDots(inst.totalAmount.toString()));
    setInstallmentCount(inst.installmentCount.toString());
    setPaidInstallmentCount(inst.paidInstallmentCount.toString());
    setFirstDueDate(inst.firstDueDate ? inst.firstDueDate.slice(0, 10) : new Date().toISOString().slice(0, 10));
    setProviderId(inst.providerId);
    setIsModalOpen(true);
  };

  useEffect(() => {
    if (focusedInstallmentId) {
      const inst = installmentDebts.find((x) => x.id === focusedInstallmentId);
      if (inst) {
        handleOpenEdit(inst);
        setTimeout(() => {
          const el = document.getElementById(`installment-card-${focusedInstallmentId}`);
          if (el) {
            el.scrollIntoView({ behavior: "smooth", block: "center" });
            el.classList.add("ring-4", "ring-indigo-500", "scale-[1.03]");
            setTimeout(() => {
              el.classList.remove("ring-4", "ring-indigo-500", "scale-[1.03]");
            }, 3000);
          }
        }, 400);
      }
      if (setFocusedInstallmentId) {
        setFocusedInstallmentId(null);
      }
    }
  }, [focusedInstallmentId, installmentDebts, setFocusedInstallmentId]);

  const handleSave = () => {
    const parsedTotal = parseNumberFromDots(totalAmount);
    const parsedCount = parseInt(installmentCount);
    const parsedPaid = parseInt(paidInstallmentCount) || 0;

    if (!name.trim()) {
      alert(isEn ? "Please enter a plan name." : "Lütfen borç planı adını belirtin.");
      return;
    }
    if (isNaN(parsedTotal) || parsedTotal <= 0) {
      alert(isEn ? "Please enter a valid total amount." : "Lütfen toplam borç tutarını geçerli girin.");
      return;
    }
    if (isNaN(parsedCount) || parsedCount <= 0) {
      alert(isEn ? "Please enter a valid number of installments." : "Lütfen geçerli taksit sayısını belirtin.");
      return;
    }
    if (parsedPaid < 0 || parsedPaid > parsedCount) {
      alert(isEn ? "Paid installments must be between 0 and total installments." : "Ödenen taksit adedi geçerli aralıkta olmalıdır (0 ile taksit adedi arası).");
      return;
    }

    onSaveInstallment({
      id: instId,
      name: name.trim(),
      totalAmount: parsedTotal,
      installmentCount: parsedCount,
      paidInstallmentCount: parsedPaid,
      firstDueDate: firstDueDate || new Date().toISOString().slice(0, 10),
      providerId: providerId || null,
    });
    setIsModalOpen(false);
  };

  const currentMonthDue = installmentDebts.reduce((sum, inst) => {
    if (inst.paidInstallmentCount >= inst.installmentCount) return sum;
    return sum + (inst.totalAmount / inst.installmentCount);
  }, 0);

  const totalRemaining = installmentDebts.reduce((sum, inst) => {
    const single = inst.totalAmount / inst.installmentCount;
    return sum + (inst.installmentCount - inst.paidInstallmentCount) * single;
  }, 0);

  const handlePrint = async (isPdf = false): Promise<boolean> => {
    if (installmentDebts.length === 0) {
      notify(isEn ? "No installment records found to print or download. Please add a plan first." : "Yazdırılacak veya indirilecek taksit kaydı bulunmuyor. Lütfen önce bir taksit planı ekleyin.");
      return false;
    }

    if (isPdf) {
      if (isGeneratingPdf) return false;
      setIsGeneratingPdf(true);
      try {
        const doc = new jsPDF();
        const safeText = (text: string | number | undefined | null) => {
          if (text === undefined || text === null) return "";
          const map: { [key: string]: string } = {
            'ç': 'c', 'Ç': 'C', 'ğ': 'g', 'Ğ': 'G', 'ı': 'i', 'İ': 'I',
            'ö': 'o', 'Ö': 'O', 'ş': 's', 'Ş': 'S', 'ü': 'u', 'Ü': 'U',
            '₺': 'TL', '€': 'EUR', '£': 'GBP'
          };
          return String(text).replace(/[çÇğĞıİöÖşŞüÜ₺€£]/g, (match) => map[match] || match);
        };
        const formatPdfVal = (val: number) => safeText(format(val));
        const clipText = (text: string | number | undefined | null, maxLen: number) => {
          const clean = safeText(text).trim();
          return clean.length > maxLen ? `${clean.slice(0, Math.max(1, maxLen - 2))}..` : clean;
        };

        doc.setFillColor(30, 41, 59);
        doc.rect(0, 0, 210, 32, "F");
        doc.setTextColor(255, 255, 255);
        doc.setFont("Helvetica", "bold");
        doc.setFontSize(18);
        doc.text(isEn ? "Butcem Pro - Installment Debt Report" : "Butcem Pro - Taksitli Borc Raporu", 15, 18);
        doc.setFont("Helvetica", "normal");
        doc.setFontSize(9);
        doc.setTextColor(226, 232, 240);
        doc.text(
          isEn
            ? `Date: ${new Date().toLocaleDateString(locale)} | Plans: ${installmentDebts.length}`
            : `Tarih: ${new Date().toLocaleDateString(locale)} | Plan Sayisi: ${installmentDebts.length}`,
          15,
          26
        );

        let yPos = 45;
        doc.setTextColor(15, 23, 42);
        doc.setFont("Helvetica", "bold");
        doc.setFontSize(11);
        doc.text(safeText(isEn ? "Active Installment Plans" : "Aktif Taksit Planları Listesi"), 15, yPos);
        doc.setDrawColor(148, 163, 184);
        doc.line(15, yPos + 3, 195, yPos + 3);
        yPos += 12;

        doc.setFillColor(241, 245, 249);
        doc.rect(15, yPos - 5, 180, 8, "F");
        doc.setFontSize(9);
        doc.setTextColor(51, 65, 85);
        doc.text(safeText(isEn ? "Plan Name" : "Plan Adı"), 18, yPos);
        doc.text(safeText(isEn ? "Total Amount" : "Toplam Tutar"), 82, yPos);
        doc.text(safeText(isEn ? "Paid" : "Taksit"), 122, yPos);
        doc.text(safeText(isEn ? "Monthly" : "Aylik Taksit"), 145, yPos);
        doc.text(safeText(isEn ? "Remaining" : "Kalan Borç"), 172, yPos);
        yPos += 10;

        installmentDebts.forEach((inst) => {
          if (yPos > 265) {
            doc.addPage();
            yPos = 25;
            doc.setFillColor(241, 245, 249);
            doc.rect(15, yPos - 5, 180, 8, "F");
            doc.setFont("Helvetica", "bold");
            doc.setTextColor(51, 65, 85);
            doc.text(safeText(isEn ? "Plan Name" : "Plan Adı"), 18, yPos);
            doc.text(safeText(isEn ? "Total Amount" : "Toplam Tutar"), 82, yPos);
            doc.text(safeText(isEn ? "Paid" : "Taksit"), 122, yPos);
            doc.text(safeText(isEn ? "Monthly" : "Aylik Taksit"), 145, yPos);
            doc.text(safeText(isEn ? "Remaining" : "Kalan Borç"), 172, yPos);
            yPos += 10;
          }
          doc.setFont("Helvetica", "normal");
          doc.setTextColor(30, 41, 59);
          const count = inst.installmentCount || 1;
          const paidCount = inst.paidInstallmentCount || 0;
          const single = inst.totalAmount / count;
          const remaining = Math.max(0, (count - paidCount) * single);
          doc.text(clipText(inst.name || (isEn ? "Installment" : "Taksit"), 28), 18, yPos);
          doc.text(formatPdfVal(inst.totalAmount), 82, yPos);
          doc.text(`${paidCount}/${count}`, 122, yPos);
          doc.text(formatPdfVal(single), 145, yPos);
          doc.text(formatPdfVal(remaining), 172, yPos);
          doc.setDrawColor(241, 245, 249);
          doc.line(15, yPos + 3, 195, yPos + 3);
          yPos += 8;
        });

        if (yPos > 255) {
          doc.addPage();
          yPos = 25;
        }
        yPos += 4;
        doc.setFillColor(248, 250, 252);
        doc.rect(15, yPos, 180, 14, "F");
        doc.setDrawColor(203, 213, 225);
        doc.rect(15, yPos, 180, 14, "S");
        doc.setFont("Helvetica", "bold");
        doc.setFontSize(9);
        doc.setTextColor(15, 23, 42);
        doc.text(
          safeText(
            isEn
              ? `TOTAL REMAINING INSTALLMENT LOAD (${installmentDebts.length} PLANS):`
              : `TOPLAM KALAN TAKSIT YUKU (${installmentDebts.length} PLAN):`
          ),
          18,
          yPos + 9
        );
        doc.setTextColor(220, 38, 38);
        doc.text(formatPdfVal(totalRemaining), 145, yPos + 9);

        const pdfName = `${isEn ? "Installment_Debts" : "Taksitli_Borclar"}_${new Date().toISOString().slice(0, 10)}.pdf`;
        const savedOk = await savePdfDocument(doc, pdfName);
        if (savedOk) {
          notify(isEn ? `📄 Installment Debt Report (${pdfName}) is ready!` : `📄 Taksitli Borç Raporu (${pdfName}) başarıyla hazırlandı!`);
        } else {
          notify(isEn ? "⚠️ Failed to save PDF file. Please try again." : "⚠️ PDF dosyası kaydedilemedi. Lütfen tekrar deneyin.");
        }
        return savedOk;
      } catch (pdfErr: any) {
        console.error("PDF export error:", pdfErr);
        notify(isEn ? `Error creating PDF: ${pdfErr?.message || "Unknown error"}` : `PDF oluşturulurken hata oluştu: ${pdfErr?.message || "Bilinmeyen hata"}`);
        return false;
      } finally {
        setIsGeneratingPdf(false);
      }
    }

    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; padding: 20px; color: #0f172a; background: #ffffff;">
        <div style="border-bottom: 2px solid #6366f1; padding-bottom: 12px; margin-bottom: 18px; display: flex; justify-content: space-between; align-items: center;">
          <div>
            <h1 style="font-size: 20px; margin: 0 0 4px 0; color: #1e1b4b;">${isEn ? "Bütçem Pro - Installment Debt Plan Report" : "Bütçem Pro - Taksitli Borç Planı Raporu"}</h1>
            <div style="font-size: 11px; color: #64748b;">${isEn ? "Report Date:" : "Rapor Tarihi:"} ${new Date().toLocaleDateString(locale)} ${new Date().toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })}</div>
          </div>
        </div>
        <table style="width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 12px;">
          <thead>
            <tr>
              <th style="border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; background-color: #f8fafc; font-weight: 700; color: #334155;">#</th>
              <th style="border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; background-color: #f8fafc; font-weight: 700; color: #334155;">${isEn ? "Plan Name" : "Taksit Plan Adı"}</th>
              <th style="border: 1px solid #cbd5e1; padding: 8px 10px; text-align: right; background-color: #f8fafc; font-weight: 700; color: #334155;">${isEn ? "Total Debt" : "Toplam Borç"}</th>
              <th style="border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; background-color: #f8fafc; font-weight: 700; color: #334155;">${isEn ? "Progress" : "Taksit Durumu"}</th>
              <th style="border: 1px solid #cbd5e1; padding: 8px 10px; text-align: right; background-color: #f8fafc; font-weight: 700; color: #334155;">${isEn ? "Monthly Payment" : "Aylık Taksit"}</th>
              <th style="border: 1px solid #cbd5e1; padding: 8px 10px; text-align: right; background-color: #f8fafc; font-weight: 700; color: #334155;">${isEn ? "Remaining Balance" : "Kalan Borç Tutarı"}</th>
            </tr>
          </thead>
          <tbody>
            ${installmentDebts.map((inst, idx) => {
              const single = inst.totalAmount / (inst.installmentCount || 1);
              const rem = Math.max(0, ((inst.installmentCount || 1) - (inst.paidInstallmentCount || 0)) * single);
              return `
                <tr style="background-color: ${idx % 2 === 0 ? "#ffffff" : "#f8fafc"};">
                  <td style="border: 1px solid #cbd5e1; padding: 8px 10px;">${idx + 1}</td>
                  <td style="border: 1px solid #cbd5e1; padding: 8px 10px;"><strong>${inst.name}</strong></td>
                  <td style="border: 1px solid #cbd5e1; padding: 8px 10px; text-align: right;">${format(inst.totalAmount)}</td>
                  <td style="border: 1px solid #cbd5e1; padding: 8px 10px;">${inst.paidInstallmentCount || 0} / ${inst.installmentCount || 1} ${isEn ? "Paid" : "Ödendi"}</td>
                  <td style="border: 1px solid #cbd5e1; padding: 8px 10px; text-align: right;">${format(single)} / ${isEn ? "Mo" : "Ay"}</td>
                  <td style="border: 1px solid #cbd5e1; padding: 8px 10px; text-align: right;"><strong>${format(rem)}</strong></td>
                </tr>
              `;
            }).join("")}
          </tbody>
        </table>
        <div style="margin-top: 20px; padding: 12px; background: #eef2ff; border: 1px solid #c7d2fe; border-radius: 8px; font-weight: bold; font-size: 12px; color: #1e1b4b;">
          ${isEn ? `Total Remaining Installment Load: ${format(totalRemaining)} | Total Plans: ${installmentDebts.length}` : `Toplam Kalan Taksit Yükü: ${format(totalRemaining)} | Toplam Plan: ${installmentDebts.length} Adet`}
        </div>
      </div>
    `;

    return await printHtmlReport({
      html,
      jobName: `Taksitli_Borclar_${new Date().toISOString().slice(0, 10)}`,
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
          <CalendarDays className="w-7 h-7 text-indigo-500 animate-pulse" /> {isEn ? "INSTALLMENT DEBTS" : "TAKSİTLİ BORÇLAR"}
        </motion.h2>
        <div className="w-16 h-1 bg-indigo-500 rounded-full mt-2 opacity-80" />
      </div>

      <div className="flex flex-col gap-3 justify-center sm:flex-row sm:items-center">
        <div className="flex items-center justify-center gap-2 flex-wrap">
          <button
            onClick={() => {
              if (!hasInstallmentsProAccess) {
                if (onOpenRewardedModal) {
                  onOpenRewardedModal("installments", () => handleOpenExportModal());
                } else {
                  onUpgradeClick?.();
                }
                return;
              }
              handleOpenExportModal();
            }}
            title={isEn ? "Save / download installment debt plans as file" : "Taksitli borç planlarını dosya olarak kaydet / indir"}
            className="px-3 py-1.5 bg-emerald-600/10 border border-emerald-500/25 text-emerald-600 dark:text-emerald-400 rounded-xl text-xs font-bold flex items-center gap-1 hover:bg-emerald-600/20 transition cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> {isEn ? "Export" : "Taksitleri İndir"}
            <FeatureAccessBadge featureKey="installments" isPremiumProp={isPremium} compact hideWhenPaid />
          </button>
          <button
            onClick={() => {
              if (!hasInstallmentsProAccess) {
                if (onOpenRewardedModal) {
                  onOpenRewardedModal("installments", () => handleOpenImportModal());
                } else {
                  onUpgradeClick?.();
                }
                return;
              }
              handleOpenImportModal();
            }}
            title={isEn ? "Restore installment plans from backup file" : "Yedek dosyasından taksitli borçları geri yükle"}
            className="px-3 py-1.5 bg-indigo-600/10 border border-indigo-500/25 text-indigo-600 dark:text-indigo-400 rounded-xl text-xs font-bold flex items-center gap-1 hover:bg-indigo-600/20 transition cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" /> {isEn ? "Restore" : "Geri Yükle"}
            <FeatureAccessBadge featureKey="installments" isPremiumProp={isPremium} compact hideWhenPaid />
          </button>
          {onResetPayments && (
            <button
              onClick={() => setIsResetModalOpen(true)}
              title={isEn ? "Reset installment payments" : "Taksit ödemelerini sıfırla"}
              className="px-3 py-1.5 bg-rose-600/10 border border-rose-500/25 text-rose-600 dark:text-rose-400 rounded-xl text-xs font-bold flex items-center gap-1 hover:bg-rose-600/20 transition cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" /> {isEn ? "Reset Payments" : "Ödemeleri Sıfırla"}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (!hasInstallmentsProAccess) {
                if (onOpenRewardedModal) {
                  onOpenRewardedModal("installments", () => { void handlePrint(false); });
                } else {
                  onUpgradeClick?.();
                }
                return;
              }
              void handlePrint(false);
            }}
            className="px-3 py-1.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-semibold flex items-center gap-1 hover:bg-slate-50 dark:hover:bg-slate-700 transition cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" /> {isEn ? "Print" : "Yazdır"}
            <FeatureAccessBadge featureKey="installments" isPremiumProp={isPremium} compact hideWhenPaid />
          </button>
          <button
            type="button"
            disabled={isGeneratingPdf}
            onClick={() => {
              if (!hasInstallmentsProAccess) {
                if (onOpenRewardedModal) {
                  onOpenRewardedModal("installments", () => { void handlePrint(true); });
                } else {
                  onUpgradeClick?.();
                }
                return;
              }
              void handlePrint(true);
            }}
            className="px-3 py-1.5 bg-amber-500 text-white rounded-xl text-xs font-bold flex items-center gap-1 hover:bg-amber-600 disabled:opacity-60 transition cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" /> {isGeneratingPdf ? (isEn ? "Preparing..." : "Hazırlanıyor...") : (isEn ? "Get PDF" : "PDF Al")}
            <FeatureAccessBadge featureKey="installments" isPremiumProp={isPremium} compact hideWhenPaid />
          </button>
          <button
            onClick={handleOpenAdd}
            className="px-3 py-1.5 bg-indigo-600 text-white rounded-xl text-xs font-bold flex items-center gap-1 hover:bg-indigo-700 transition shadow-sm cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" /> {isEn ? "Add Plan" : "Taksit Planı Ekle"}
          </button>
        </div>
      </div>

      {/* Installment Summary Cards matching Dashboard Style */}
      {(() => {
        const totalPaid = installmentDebts.reduce((s, i) => s + ((Number(i.paidInstallmentCount) || 0) * (Number(i.totalAmount) / (Number(i.installmentCount) || 1))), 0);
        const activeCount = installmentDebts.filter(i => (i.paidInstallmentCount || 0) < (i.installmentCount || 1)).length;

        const now = new Date();
        const targetMonth = selectedMonth !== null && selectedMonth !== undefined ? selectedMonth : now.getMonth();
        const targetYear = selectedYear !== null && selectedYear !== undefined ? selectedYear : now.getFullYear();
        const targetTime = targetYear * 12 + targetMonth;

        // 1. Bu ay ödenen taksit tutarı (loglardan hesaplanır)
        const installmentPaymentsThisMonth = (payments || []).filter((p) => {
          if (p.type !== "installment") return false;
          try {
            const pDate = new Date(p.date);
            if (isNaN(pDate.getTime())) return false;
            return pDate.getMonth() === targetMonth && pDate.getFullYear() === targetYear;
          } catch {
            return false;
          }
        });
        const thisMonthPaidLogs = installmentPaymentsThisMonth.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

        // 2. Taksit planları üzerinden bu ay planlanan ve sayaç/tarih bazlı ödenen tutarlar
        let scheduledForMonth = 0;
        let paidForMonthByCounter = 0;

        installmentDebts.forEach((inst) => {
          const count = Number(inst.installmentCount) || 1;
          const paidCount = Number(inst.paidInstallmentCount) || 0;
          const perMonth = (Number(inst.totalAmount) || 0) / count;

          if (paidCount >= count) {
            // Tamamen ödenmiş plan
            return;
          }

          let isDueInTargetMonth = true;
          let targetMonthIndex = -1;

          if (inst.firstDueDate) {
            try {
              const parts = inst.firstDueDate.split("-");
              if (parts.length >= 2) {
                const startYear = parseInt(parts[0], 10);
                const startMonth = parseInt(parts[1], 10) - 1;
                const startTime = startYear * 12 + startMonth;
                targetMonthIndex = targetTime - startTime;

                if (targetMonthIndex < 0 || targetMonthIndex >= count) {
                  isDueInTargetMonth = false;
                }
              }
            } catch {}
          }

          if (isDueInTargetMonth) {
            scheduledForMonth += perMonth;

            // Eğer taksit sayacı bu ayın taksitini geçmişse, bu ayın taksiti ödenmiş kabul edilir
            if (targetMonthIndex >= 0 && paidCount > targetMonthIndex) {
              paidForMonthByCounter += perMonth;
            }
          }
        });

        // Toplam bu ayki taksit yükümlülüğü
        const baseMonthlyDue = scheduledForMonth > 0 ? scheduledForMonth : currentMonthDue;
        const thisMonthPaid = Math.max(paidForMonthByCounter, thisMonthPaidLogs);
        const thisMonthTotal = Math.max(baseMonthlyDue, thisMonthPaid);
        // Bu ay kalan taksit borcu (Bu ayki ödenen taksitlerden kalan olacak)
        const thisMonthRemaining = Math.max(0, thisMonthTotal - thisMonthPaid);

        return (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
            {/* 1. TOPLAM KALAN TAKSİT BORCU */}
            <motion.div 
              whileHover={{ y: -2, scale: 1.02 }}
              transition={{ type: "spring", stiffness: 300, damping: 20 }}
              className="p-3 sm:p-3.5 bg-gradient-to-br from-indigo-500 via-indigo-600 to-indigo-800 dark:from-indigo-950 dark:via-indigo-900 dark:to-slate-900 border-2 border-indigo-400/40 dark:border-indigo-500/40 text-white rounded-2xl relative overflow-hidden shadow-lg shadow-indigo-500/20 hover:shadow-xl transition-all duration-300 flex flex-col justify-between text-center min-h-[104px] sm:min-h-[114px]"
            >
              <div className="flex items-center justify-center gap-1 text-[9.5px] sm:text-[10px] font-bold text-indigo-100 uppercase tracking-wide">
                <Wallet className="w-3 h-3 text-indigo-200" />
                <span>{isEn ? "REMAINING LOAD" : "KALAN TAKSİT YÜKÜ"}</span>
              </div>
              <div className="my-0.5">
                <p className="text-sm sm:text-base font-black font-mono tracking-tight text-white leading-tight">{format(totalRemaining)}</p>
                <span className="text-[8px] sm:text-[8.5px] font-medium text-indigo-100/90 block">
                  {isEn ? "Remaining Across All Plans" : "Tüm Planların Kalanı"}
                </span>
              </div>
              <div className="w-full pt-1 border-t border-white/20 text-[8px] sm:text-[8.5px] font-bold text-indigo-200">
                {isEn ? "Total Principal Balance" : "Genel Anapara Borcu"}
              </div>
            </motion.div>

            {/* 2. BU AY ÖDENECEK TAKSİT & KALAN TAKSİT BORCU */}
            <motion.div 
              whileHover={{ y: -2, scale: 1.02 }}
              transition={{ type: "spring", stiffness: 300, damping: 20 }}
              className="p-3 sm:p-3.5 bg-gradient-to-br from-violet-500 via-violet-600 to-purple-800 dark:from-violet-950 dark:via-purple-950 dark:to-slate-900 border-2 border-violet-400/40 dark:border-violet-500/40 text-white rounded-2xl relative overflow-hidden shadow-lg shadow-violet-500/20 hover:shadow-xl transition-all duration-300 flex flex-col justify-between text-center min-h-[104px] sm:min-h-[114px]"
            >
              <div className="flex items-center justify-center gap-1 text-[9.5px] sm:text-[10px] font-bold text-violet-100 uppercase tracking-wide">
                <CalendarDays className="w-3 h-3 text-violet-200" />
                <span>{isEn ? "DUE THIS MONTH" : "BU AY TAKSİT"}</span>
              </div>
              <div className="my-0.5">
                <p className="text-sm sm:text-base font-black font-mono tracking-tight text-white leading-tight">
                  {format(thisMonthTotal)}
                </p>
                <span className="text-[8px] sm:text-[8.5px] font-medium text-violet-100/90 block">
                  {isEn ? "Total Due This Month" : "Bu Ay Toplam Taksit"}
                </span>
              </div>
              <div className="w-full pt-1 border-t border-white/20 space-y-1">
                <div className="flex items-center justify-between text-[8px] sm:text-[8.5px] font-bold bg-amber-400/25 px-1.5 py-0.5 rounded text-amber-100 shadow-xs" title={isEn ? "Remaining balance from this month's installments" : "Bu ayki ödenen taksitlerden kalan borç"}>
                  <span className="text-amber-200 font-extrabold">{isEn ? "Left This Mo:" : "Bu Ay Kalan:"}</span>
                  <span className="font-mono font-black">{format(thisMonthRemaining)}</span>
                </div>
                <div className="flex items-center justify-between text-[7.5px] sm:text-[8px] font-semibold text-violet-200/90 px-1">
                  <span>{isEn ? "Paid:" : "Ödenen:"}</span>
                  <span className="font-mono font-bold text-emerald-300">{format(thisMonthPaid)}</span>
                </div>
              </div>
            </motion.div>

            {/* 3. ÖDENEN TAKSİT TOPLAMI */}
            <motion.div 
              whileHover={{ y: -2, scale: 1.02 }}
              transition={{ type: "spring", stiffness: 300, damping: 20 }}
              className="p-3 sm:p-3.5 bg-gradient-to-br from-teal-500 via-teal-600 to-emerald-800 dark:from-teal-950 dark:via-emerald-950 dark:to-slate-900 border-2 border-teal-400/40 dark:border-teal-500/40 text-white rounded-2xl relative overflow-hidden shadow-lg shadow-teal-500/20 hover:shadow-xl transition-all duration-300 flex flex-col justify-between text-center min-h-[104px] sm:min-h-[114px]"
            >
              <div className="flex items-center justify-center gap-1 text-[9.5px] sm:text-[10px] font-bold text-teal-100 uppercase tracking-wide">
                <CheckCircle2 className="w-3 h-3 text-teal-200" />
                <span>{isEn ? "PAID AMOUNT" : "ÖDENEN KISIM"}</span>
              </div>
              <div className="my-0.5">
                <p className="text-sm sm:text-base font-black font-mono tracking-tight text-white leading-tight">{format(totalPaid)}</p>
                <span className="text-[8px] sm:text-[8.5px] font-medium text-teal-100/90 block">
                  {isEn ? "Paid So Far" : "Şimdiye Kadar Kapatılan"}
                </span>
              </div>
              <div className="w-full pt-1 border-t border-white/20 text-[8px] sm:text-[8.5px] font-bold text-teal-200">
                {isEn ? "Total Paid Off" : "Toplam Kapatılan Tutar"}
              </div>
            </motion.div>

            {/* 4. AKTİF TAKSİT PLANLARI */}
            <motion.div 
              whileHover={{ y: -2, scale: 1.02 }}
              transition={{ type: "spring", stiffness: 300, damping: 20 }}
              className="p-3 sm:p-3.5 bg-gradient-to-br from-amber-500 via-amber-600 to-orange-700 dark:from-amber-950 dark:via-orange-950 dark:to-slate-900 border-2 border-amber-400/40 dark:border-amber-500/40 text-white rounded-2xl relative overflow-hidden shadow-lg shadow-amber-500/20 hover:shadow-xl transition-all duration-300 flex flex-col justify-between text-center min-h-[104px] sm:min-h-[114px]"
            >
              <div className="flex items-center justify-center gap-1 text-[9.5px] sm:text-[10px] font-bold text-amber-100 uppercase tracking-wide">
                <Calendar className="w-3 h-3 text-amber-200" />
                <span>{isEn ? "ACTIVE PLANS" : "AKTİF PLANLAR"}</span>
              </div>
              <div className="my-0.5">
                <p className="text-sm sm:text-base font-black font-mono tracking-tight text-white leading-tight">{activeCount} / {installmentDebts.length} {isEn ? "Plans" : "Plan"}</p>
                <span className="text-[8px] sm:text-[8.5px] font-medium text-amber-100/90 block">
                  {isEn ? "Ongoing Installments" : "Devam Eden Taksitler"}
                </span>
              </div>
              <div className="w-full pt-1 border-t border-white/20 text-[8px] sm:text-[8.5px] font-bold text-amber-200">
                {isEn ? "Active Count" : "Kalan Aktif Sayısı"}
              </div>
            </motion.div>
          </div>
        );
      })()}

      {installmentDebts.length === 0 ? (
        <div className="text-center py-8 text-xs text-slate-400 font-medium">
          {isEn ? "No active installment debt plans found." : "Kayıtlı aktif taksitli borç planı bulunmuyor."}
        </div>
      ) : (
        <div className="space-y-3">
          {/* Seçim Araç Çubuğu */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-2xl bg-indigo-100/90 dark:bg-indigo-950/50 border border-indigo-300/80 dark:border-indigo-800/50 text-indigo-900 dark:text-indigo-300 text-xs font-black shadow-xs w-fit">
              <CalendarDays className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
              <span>
                {isEn
                  ? `${installmentDebts.length} Installment Plan(s)`
                  : `Toplam ${installmentDebts.length} Taksit Planı`}
              </span>
            </div>

            <button
              type="button"
              onClick={handleSelectAllActiveInstallments}
              className="px-3 py-1.5 bg-white dark:bg-slate-700 hover:bg-slate-100 dark:hover:bg-slate-600 text-slate-800 dark:text-white rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-600 shadow-xs transition cursor-pointer flex items-center gap-1.5 w-fit"
            >
              <CheckSquare className="w-4 h-4 text-indigo-500" />
              <span>
                {selectedInstallmentSummary.allTargetSelected
                  ? isEn
                    ? "Deselect All"
                    : "Tüm Seçimi Kaldır"
                  : selectedInstallmentSummary.hasActiveTargets
                  ? isEn
                    ? "Select All Active"
                    : "Aktif Taksitlerin Tümünü Seç"
                  : isEn
                  ? "Select All"
                  : "Tümünü Seç"}
              </span>
            </button>
          </div>

          {/* Seçili Taksit Toplamı Özeti */}
          <SelectionTotalBar
            items={selectedInstallmentSummary.items}
            primaryLabel={
              isEn
                ? "Selected Monthly Installment Total"
                : "Seçili Aylık Taksit Ödeme Toplamı"
            }
            primaryTotal={selectedInstallmentSummary.monthlyTotal}
            secondaryLabel={isEn ? "Remaining Balance Total" : "Kalan Toplam Borç"}
            secondaryTotal={selectedInstallmentSummary.remainingTotal}
            format={format}
            onRemoveItem={handleToggleSelectInstallment}
            onClearAll={handleClearInstallmentSelection}
            onPaySelected={handlePaySelectedInstallments}
            payButtonLabel={
              isEn
                ? `Pay 1 Inst. (${selectedInstallmentSummary.activeCount})`
                : `1 Taksit Öde (${selectedInstallmentSummary.activeCount})`
            }
            payDisabled={selectedInstallmentSummary.activeCount === 0}
            accentVariant="indigo"
            triggerToast={triggerToast}
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pb-2">
            {installmentDebts.map((inst) => (
              <InstallmentCardItem
                key={inst.id}
                inst={inst}
                format={format}
                onEdit={handleOpenEdit}
                onDelete={onDeleteInstallment}
                onRevert={onRevertPayment}
                onPay={handleOpenPayModal}
                isSelected={selectedInstallmentIds.includes(inst.id)}
                onToggleSelect={handleToggleSelectInstallment}
              />
            ))}
          </div>
        </div>
      )}

      <InstallmentsPortalChart installmentDebts={installmentDebts} />

      {showAds && (
        <AdMobBanner unitType="banner" className="opacity-95 py-1" />
      )}

      {/* Installment Add/Edit Modal and Form */}
      {isModalOpen && typeof document !== "undefined" && createPortal(
        <div className="fixed inset-0 z-[99999] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 pt-14 overflow-y-auto overscroll-contain animate-fade-in">
          <div
            ref={instModalCardRef}
            className="bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 rounded-3xl p-5 sm:p-6 w-full max-w-sm sm:max-w-md space-y-4 shadow-2xl border border-slate-200/60 dark:border-slate-700/60 max-h-[86vh] overflow-y-auto my-auto relative"
          >
            <h4 className="text-base font-bold border-b pb-2 dark:border-slate-700">
              <span className="inline-flex items-center gap-1.5 w-fit">
                <CalendarDays className="w-5 h-5 text-indigo-500" /> {modalTitle}
              </span>
            </h4>
            <div className="space-y-3">
              <ProviderSelector
                selectedProviderId={providerId}
                onSelect={(id) => setProviderId(id)}
                onClear={() => setProviderId(undefined)}
                debtNameHint={name}
                language={activeLang}
              />

              <div>
                <label className="text-[10px] font-bold text-slate-400 block mb-1">{isEn ? "PLAN NAME" : "BORÇ PLANI ADI"}</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={isEn ? "Appliance loan, phone plan, etc." : "Beyaz eşya kredisi vb."}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs dark:text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 block mb-1">{isEn ? "TOTAL AMOUNT" : "TOPLAM TUTAR"}</label>
                  <input
                    type="text"
                    value={totalAmount}
                    onChange={(e) => setTotalAmount(formatNumberWithDots(e.target.value))}
                    placeholder={isEn ? "12,000" : "₺12.000"}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs dark:text-white font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 block mb-1">{isEn ? "INSTALLMENT COUNT" : "TAKSİT SAYISI"}</label>
                  <input
                    type="number"
                    value={installmentCount}
                    onChange={(e) => setInstallmentCount(e.target.value)}
                    placeholder="12"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs dark:text-white"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 block mb-1">{isEn ? "PAID INSTALLMENTS" : "ÖDENMİŞ TAKSİT"}</label>
                  <input
                    type="number"
                    value={paidInstallmentCount}
                    onChange={(e) => setPaidInstallmentCount(e.target.value)}
                    placeholder="0"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs dark:text-white"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 block mb-1">{isEn ? "FIRST DUE DATE" : "İLK ÖDEME TARİHİ"}</label>
                  <input
                    type="date"
                    value={firstDueDate}
                    onChange={(e) => setFirstDueDate(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs dark:text-white"
                  />
                </div>
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                onClick={() => setIsModalOpen(false)}
                className="flex-1 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 dark:bg-slate-700 dark:hover:bg-slate-600 dark:text-slate-200 rounded-xl font-bold text-xs"
              >
                {isEn ? "Cancel" : "İptal"}
              </button>
              <button
                onClick={handleSave}
                className="flex-1 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold text-xs"
              >
                {isEn ? "Save" : "Kaydet"}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Custom Payment Date Modal for Installments */}
      {payModalInst && typeof document !== "undefined" && createPortal(
        <div className="fixed inset-0 z-[9999] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto overscroll-contain animate-fade-in">
          <div className="bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 rounded-3xl p-5 sm:p-6 w-full max-w-sm space-y-4 shadow-2xl border border-indigo-100 dark:border-slate-700 max-h-[90vh] overflow-y-auto my-auto relative">
            <h4 className="text-base font-bold flex items-center gap-2 border-b pb-2 dark:border-slate-700 text-indigo-600 dark:text-indigo-400">
              <Wallet className="w-5 h-5 text-indigo-500" /> {isEn ? "Record Installment Payment" : "Taksit Ödemesi Kaydet"}
            </h4>

            <div className="bg-indigo-50/70 dark:bg-slate-900/60 p-3 rounded-2xl space-y-1">
              <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                {payModalInst.name}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 flex justify-between">
                <span>{isEn ? "Installment #:" : "Taksit Adedi:"}</span>
                <span className="font-bold text-indigo-600 dark:text-indigo-400">
                  {payModalInst.paidInstallmentCount + 1} / {payModalInst.installmentCount}
                </span>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 flex justify-between">
                <span>{isEn ? "Amount Due:" : "Ödenecek Tutar:"}</span>
                <span className="font-extrabold text-slate-800 dark:text-slate-100">
                  {format(payModalInst.totalAmount / payModalInst.installmentCount)}
                </span>
              </div>
            </div>

            <div>
              <label className="text-[10px] font-bold text-slate-400 block mb-1">
                {isEn ? "PAYMENT DATE / MONTH" : "ÖDEME TARİHİ / AİT OLDUĞU AY"}
              </label>
              <input
                type="date"
                value={payDate}
                onChange={(e) => setPayDate(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs dark:text-white font-medium"
              />
              <p className="text-[10px] text-slate-400 mt-1 italic">
                {isEn
                  ? "* This payment will be reflected in the budget and reports for the selected month."
                  : "* Bu taksit ödemesi seçtiğiniz tarihin ait olduğu ayın bütçe ve ödeme raporlarına yansıtılacaktır."}
              </p>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                onClick={() => setPayModalInst(null)}
                className="flex-1 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 dark:bg-slate-700 dark:hover:bg-slate-600 dark:text-slate-200 rounded-xl font-bold text-xs cursor-pointer"
              >
                {isEn ? "Cancel" : "İptal"}
              </button>
              <button
                onClick={handleConfirmPayment}
                className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-black text-xs transition active:scale-95 shadow-md shadow-emerald-600/20 cursor-pointer"
              >
                {isEn ? "Confirm Payment" : "Ödemeyi Onayla"}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Taksitleri Dışa Aktar (İndir) Modal */}
      <AnimatePresence>
        {isExportModalOpen && typeof document !== "undefined" && createPortal(
          <div className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-sm overflow-y-auto overscroll-contain animate-fade-in">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-md w-full p-5 sm:p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto my-auto relative"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <div className="p-2 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-xl">
                    <Download className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900 dark:text-white">{isEn ? "Export Installment Debts" : "Taksitli Borçları İndir"}</h3>
                    <p className="text-xs text-slate-500 font-medium">{isEn ? "Back up your installment plans as JSON" : "Taksit planlarınızı JSON olarak yedekleyin"}</p>
                  </div>
                </div>
                <button
                  onClick={() => setIsExportModalOpen(false)}
                  className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg transition cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                  {isEn ? "FILE NAME" : "DOSYA ADI"}
                </label>
                <div className="relative flex items-center">
                  <input
                    type="text"
                    value={exportFileName}
                    onChange={(e) => setExportFileName(e.target.value)}
                    placeholder={isEn ? "Installment_Debts_Backup" : "Taksitli_Borclar_Yedek"}
                    className="w-full pl-3.5 pr-16 py-2.5 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-800 rounded-xl font-bold text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                    autoFocus
                  />
                  <span className="absolute right-3 text-[10px] font-black font-mono text-slate-400 dark:text-slate-500 bg-slate-200 dark:bg-slate-800 px-1.5 py-0.5 rounded-md uppercase">
                    .json
                  </span>
                </div>
              </div>

              <div className="p-3.5 bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-500/20 rounded-2xl space-y-1 text-xs text-emerald-900 dark:text-emerald-300">
                <div className="flex justify-between font-bold">
                  <span>{isEn ? "Total Plans:" : "Toplam Plan Sayısı:"}</span>
                  <span>{installmentDebts.length} {isEn ? "Plans" : "Adet"}</span>
                </div>
                <div className="flex justify-between font-bold">
                  <span>{isEn ? "Total Remaining Debt:" : "Kalan Toplam Borç:"}</span>
                  <span>{format(totalRemaining)}</span>
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  onClick={() => executeExportInstallments(true)}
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

                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => executeExportInstallments(false)}
                    className="p-2.5 bg-slate-900 dark:bg-slate-100 hover:bg-slate-800 dark:hover:bg-white text-white dark:text-slate-900 rounded-xl font-bold text-xs flex items-center justify-center gap-1 transition active:scale-[0.98] cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> {isEn ? "Get .JSON" : ".JSON İndir"}
                  </button>
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="p-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs flex items-center justify-center gap-1 transition active:scale-[0.98] cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" /> .CSV Excel
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(JSON.stringify(installmentDebts, null, 2));
                        notify(isEn ? "✅ Installment plans copied to clipboard!" : "✅ Taksit planları verisi panoya kopyalandı!");
                        setIsExportModalOpen(false);
                      } catch {
                        notify(isEn ? "⚠️ Failed to copy to clipboard." : "⚠️ Panoya kopyalama başarısız oldu.");
                      }
                    }}
                    className="p-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-xl font-bold text-xs flex items-center justify-center gap-1 transition active:scale-[0.98] cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5 text-indigo-500" /> {isEn ? "Copy" : "Kopyala"}
                  </button>
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => setIsExportModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-400 rounded-xl text-xs font-bold transition cursor-pointer"
                >
                  {isEn ? "Close" : "Kapat"}
                </button>
              </div>
            </motion.div>
          </div>,
          document.body
        )}
      </AnimatePresence>

      {/* Taksitleri İçe Aktar (Geri Yükle) Modal */}
      <AnimatePresence>
        {isImportModalOpen && typeof document !== "undefined" && createPortal(
          <div className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-sm overflow-y-auto overscroll-contain animate-fade-in">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-lg w-full p-5 sm:p-6 shadow-2xl space-y-4 max-h-[90vh] flex flex-col my-auto relative"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <div className="p-2 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 rounded-xl">
                    <Upload className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900 dark:text-white">{isEn ? "Restore Installment Debts" : "Taksitli Borçları Geri Yükle"}</h3>
                    <p className="text-xs text-slate-500 font-medium">{isEn ? "Import installment plans from a JSON file" : "JSON dosyasından taksit planlarını aktarın"}</p>
                  </div>
                </div>
                <button
                  onClick={() => setIsImportModalOpen(false)}
                  className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg transition cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <input
                ref={importFileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleFileChange}
                className="hidden"
              />

              <div className="space-y-3 overflow-y-auto flex-1 pr-1">
                <div
                  onClick={() => importFileInputRef.current?.click()}
                  className="border-2 border-dashed border-indigo-200 dark:border-indigo-800 hover:border-indigo-500 p-6 rounded-2xl text-center cursor-pointer bg-indigo-50/30 dark:bg-indigo-950/20 transition group"
                >
                  <FileJson className="w-8 h-8 text-indigo-500 mx-auto mb-2 group-hover:scale-110 transition" />
                  <div className="font-extrabold text-xs text-slate-800 dark:text-slate-100">
                    {isEn ? "Select Installment Backup File (.json)" : "Taksit Yedek Dosyasını (.json) Seçin"}
                  </div>
                  <div className="text-[10px] text-slate-500 mt-1">
                    {isEn ? "Click to choose a backup file from your device" : "Cihazınızdaki yedek dosyasını yüklemek için tıklayın"}
                  </div>
                </div>

                {importError && (
                  <div className="p-3 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 rounded-xl flex items-center gap-2 text-rose-600 dark:text-rose-400 text-xs font-bold">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{importError}</span>
                  </div>
                )}

                {importedPreviewList && (
                  <div className="space-y-3">
                    <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-500/20 rounded-2xl space-y-2">
                      <div className="flex items-center justify-between text-xs font-extrabold text-emerald-800 dark:text-emerald-300">
                        <span>{isEn ? "✅ Plans Found:" : "✅ Okunan Taksit Planı:"}</span>
                        <span>{importedPreviewList.length} {isEn ? "Plans" : "Adet"}</span>
                      </div>
                      <div className="max-h-36 overflow-y-auto space-y-1 pr-1 text-[11px]">
                        {importedPreviewList.map((inst, idx) => (
                          <div key={idx} className="flex justify-between py-1 border-b border-emerald-500/10 text-slate-700 dark:text-slate-300">
                            <span className="font-bold truncate max-w-[200px]">{inst.name}</span>
                            <span>{format(inst.totalAmount)} ({inst.installmentCount} {isEn ? "Inst." : "Taksit"})</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black uppercase text-slate-400 block tracking-wider">
                        {isEn ? "IMPORT MODE" : "YÜKLEME MODU"}
                      </label>
                      <div className="grid grid-cols-2 gap-2 text-xs font-bold">
                        <button
                          type="button"
                          onClick={() => setImportMode("merge")}
                          className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                            importMode === "merge"
                              ? "border-indigo-600 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 ring-2 ring-indigo-500/20"
                              : "border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                          }`}
                        >
                          <div className="font-extrabold">{isEn ? "➕ Merge" : "➕ Üzerine Ekle"}</div>
                          <div className="text-[10px] font-normal opacity-80">{isEn ? "Keep existing plans and add new ones" : "Mevcut taksitleri korur, yeni olanları ekler"}</div>
                        </button>
                        <button
                          type="button"
                          onClick={() => setImportMode("replace")}
                          className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                            importMode === "replace"
                              ? "border-indigo-600 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 ring-2 ring-indigo-500/20"
                              : "border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                          }`}
                        >
                          <div className="font-extrabold">{isEn ? "🔄 Replace List" : "🔄 Listeyi Değiştir"}</div>
                          <div className="text-[10px] font-normal opacity-80">{isEn ? "Clear current list and load backup" : "Mevcut listeyi temizler ve yedektekileri yükler"}</div>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsImportModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-400 rounded-xl text-xs font-bold transition cursor-pointer"
                >
                  {isEn ? "Cancel" : "İptal"}
                </button>
                {importedPreviewList && (
                  <button
                    type="button"
                    onClick={handleConfirmRestoreInstallments}
                    className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black transition active:scale-95 shadow-md shadow-indigo-600/20 cursor-pointer"
                  >
                    {isEn ? `Confirm Restore (${importedPreviewList.length})` : `Geri Yüklemeyi Onayla (${importedPreviewList.length})`}
                  </button>
                )}
              </div>
            </motion.div>
          </div>,
          document.body
        )}
      </AnimatePresence>

      {/* Reset Payments Confirmation Modal for Installments */}
      <AnimatePresence>
        {isResetModalOpen && typeof document !== "undefined" && createPortal(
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
                    <h3 className="text-base font-extrabold text-slate-900 dark:text-white">{isEn ? "Reset Installment Payments" : "Taksit Ödemelerini Sıfırla"}</h3>
                    <p className="text-xs text-slate-500 font-medium">{isEn ? "Safely clear payment records" : "Ödeme kayıtlarını güvenle temizleyin"}</p>
                  </div>
                </div>
                <button
                  onClick={() => setIsResetModalOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-2xl flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <p className="text-xs text-amber-900 dark:text-amber-200 font-medium leading-relaxed">
                  {isEn
                    ? "This will reset paid counters on your installment plans. Choose the period to reset and confirm:"
                    : "Bu işlem taksit planlarının ödenmişlik sayaçlarını sıfırlayacaktır. Lütfen sıfırlamak istediğiniz dönemi belirleyin ve onaylayın:"}
                </p>
              </div>

              <div className="space-y-2.5 pt-1">
                {selectedMonth !== null && selectedMonth !== undefined && selectedYear !== null && selectedYear !== undefined && (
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
                        🗓️ {getMonthName(selectedMonth, "long")} {selectedYear} ({isEn ? "Selected Month" : "Seçili Ay"})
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
                        ? "Reverts only this month's installment payments and clears this month's logs."
                        : "Yalnızca bu aya ait taksit ödemelerini geri çeker ve bu ayın ödeme kayıtlarını temizler."}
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
                      ? "Resets paid counters on all installment plans and clears all payment records."
                      : "Tüm taksit planlarının ödenmiş sayaçlarını ve kayıtlı tüm taksit ödemelerini sıfırlar."}
                  </p>
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsResetModalOpen(false)}
                  className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold transition cursor-pointer"
                >
                  {isEn ? "Cancel" : "Vazgeç"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onResetPayments?.(resetScope);
                    setIsResetModalOpen(false);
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
