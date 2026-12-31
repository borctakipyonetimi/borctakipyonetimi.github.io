/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useLayoutEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Shield,
  Key,
  CheckCircle,
  AlertCircle,
  HelpCircle,
  AlertTriangle,
  Lock,
  Sliders,
  Sparkles,

  Play,
  Pause,
  Cloud,
  HardDrive,
  RefreshCw,
  Upload,
  Download,
  Share2,
  Calendar,
  ShieldCheck,
  Zap,
  User,
  Fingerprint,
  ChevronLeft,
  ChevronRight,
  Settings as SettingsIcon,
  Check,
  Folder,
  Trash2,
  LogOut,
  Sun,
  Moon,
  Smartphone,
  Palette,
  Database,
  Smile,
  FileJson,
  LayoutGrid,
  Gauge,
  Compass,
  Globe,
  PartyPopper,
  Cake
} from "lucide-react";
import { isPassActive } from "../utils/rewardedAdService";
import { useFeatureAccess } from "./FeatureAccessBadge";
import { downloadFileWithCustomName } from "../utils/fileDownloadHelper";
import { ASSISTANT_COMPANIONS, CompanionAvatar, type CompanionId } from "./AssistantCompanionSvg";
import { useLanguage } from "../context/LanguageContext";
import {
  formatMMDDLabel,
  getDaysInMonthForBirthday,
  isValidMMDD,
} from "../utils/specialDays";

interface SecuritySettingsPanelProps {
  language?: string;
  onSuccessToast: (msg: string) => void;
  onDeleteAccount?: () => Promise<void> | void;
  marqueeSpeed?: number;
  setMarqueeSpeed?: (speed: number) => void;
  marqueePaused?: boolean;
  setMarqueePaused?: (paused: boolean) => void;
  marqueeEnabled?: boolean;
  setMarqueeEnabled?: (enabled: boolean) => void;
  isPremium?: boolean;
  onOpenUpgradeModal?: (featureName?: string) => void;
  onOpenRewardedModal?: (feature: "ai" | "export" | "import", onSuccess: () => void) => void;
  onOpenOnboarding?: () => void;
  currentUser?: string | null;
  onOpenGoogleLogin?: () => void;
  onManualSyncAll?: () => Promise<void>;
  debts?: any[];
  installmentDebts?: any[];
  incomes?: any[];
  expenses?: any[];
  alarms?: any[];
  notifications?: any[];
  payments?: any[];
  expenseCategories?: any[];
  onRestoreBackup?: (backupData: any) => Promise<boolean | void> | void;
  onExecuteExportBackup?: (customName?: string, action?: any) => void;
  onProcessBackupJSON?: (jsonStr: string) => boolean | Promise<boolean>;
  isOfflineMode?: boolean;
  initialTab?: "cloud" | "security" | "settings";
  onBack?: () => void;
  onLogout?: () => void;
  showQuickAddFab?: boolean;
  setShowQuickAddFab?: (show: boolean) => void;
  themeMode?: "auto" | "dark" | "light";
  onSelectThemeMode?: (mode: "auto" | "dark" | "light") => void;
  onOpenWidgetsModal?: () => void;
  showAssistantRobot?: boolean;
  setShowAssistantRobot?: (show: boolean) => void;
  assistantCompanionId?: CompanionId;
  onSelectAssistantCompanion?: (id: CompanionId) => void;
  specialDaysEnabled?: boolean;
  onToggleSpecialDays?: (enabled: boolean) => void;
  userBirthdayMMDD?: string | null;
  onSaveUserBirthday?: (mmdd: string | null) => void;
}

export const SecuritySettingsPanel: React.FC<SecuritySettingsPanelProps> = ({
  language = "tr",
  onSuccessToast,
  marqueeSpeed: propMarqueeSpeed,
  setMarqueeSpeed: propSetMarqueeSpeed,
  marqueePaused: propMarqueePaused,
  setMarqueePaused: propSetMarqueePaused,
  marqueeEnabled: propMarqueeEnabled,
  setMarqueeEnabled: propSetMarqueeEnabled,
  isPremium = false,
  onOpenUpgradeModal,
  onOpenRewardedModal,
  onOpenOnboarding,
  currentUser = null,
  onOpenGoogleLogin,
  onLogout,
  onManualSyncAll,
  debts = [],
  installmentDebts = [],
  incomes = [],
  expenses = [],
  alarms = [],
  notifications = [],
  payments = [],
  expenseCategories = [],
  onRestoreBackup,
  onExecuteExportBackup,
  onProcessBackupJSON,
  initialTab = "cloud",
  onBack,
  onDeleteAccount,
  showQuickAddFab = true,
  setShowQuickAddFab,
  themeMode = "auto",
  onSelectThemeMode,
  onOpenWidgetsModal,
  showAssistantRobot = true,
  setShowAssistantRobot,
  assistantCompanionId = "robot",
  onSelectAssistantCompanion,
  specialDaysEnabled = true,
  onToggleSpecialDays,
  userBirthdayMMDD = null,
  onSaveUserBirthday,
}) => {
  const exportAccess = useFeatureAccess("export", isPremium);
  const importAccess = useFeatureAccess("import", isPremium);
  const { language: activeLanguage, setLanguage: setAppLanguage, availableLanguages, meta: activeLangMeta, tKey, getMonthName } = useLanguage();
  const isEn = activeLanguage === "en";
  type SettingsView = "home" | "language" | "pin" | "theme" | "companion" | "marquee" | "cloud_sync" | "backup_name" | "birthday";
  const [currentView, setCurrentView] = useState<SettingsView>("home");
  const [bdayMonth, setBdayMonth] = useState<number>(() => {
    if (userBirthdayMMDD && isValidMMDD(userBirthdayMMDD)) return Number(userBirthdayMMDD.split("-")[0]);
    return 1;
  });
  const [bdayDay, setBdayDay] = useState<number>(() => {
    if (userBirthdayMMDD && isValidMMDD(userBirthdayMMDD)) return Number(userBirthdayMMDD.split("-")[1]);
    return 1;
  });

  useEffect(() => {
    if (userBirthdayMMDD && isValidMMDD(userBirthdayMMDD)) {
      setBdayMonth(Number(userBirthdayMMDD.split("-")[0]));
      setBdayDay(Number(userBirthdayMMDD.split("-")[1]));
    }
  }, [userBirthdayMMDD]);

  // Delete Account State
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);

  // Cloud Sync state
  const [isCloudSyncing, setIsCloudSyncing] = useState<boolean>(false);
  const [syncStatusStep, setSyncStatusStep] = useState<string>("");
  const [syncProgress, setSyncProgress] = useState<number>(0);
  const [lastSyncTime, setLastSyncTime] = useState<string>(() => {
    return localStorage.getItem("last_cloud_sync_timestamp") || (isEn ? "Not synced yet" : "Henüz eşitlenmedi");
  });
  const [isAutoSyncActive, setIsAutoSyncActive] = useState<boolean>(() => {
    return localStorage.getItem("auto_cloud_sync_active") !== "false";
  });
  const [customBackupName, setCustomBackupName] = useState<string>(() => {
    return `butcem_pro_yedek_${new Date().toISOString().slice(0, 10)}`;
  });
  const [isRestoring, setIsRestoring] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const panelTopRef = useRef<HTMLDivElement>(null);

  const scrollSettingsToTop = () => {
    if (typeof document !== "undefined") {
      const mainContainer = document.getElementById("app-main-scroll-container");
      if (mainContainer) {
        mainContainer.scrollTop = 0;
        try {
          mainContainer.scrollTo({ top: 0, left: 0, behavior: "auto" });
        } catch {}
      }
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    }
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, left: 0, behavior: "auto" });
    }
    // Walk up any scrollable ancestor containers
    let node: HTMLElement | null = panelTopRef.current?.parentElement || null;
    while (node) {
      if (node.scrollTop > 0) {
        node.scrollTop = 0;
      }
      node = node.parentElement;
    }
  };

  useLayoutEffect(() => {
    scrollSettingsToTop();
    const rafId = window.requestAnimationFrame(() => {
      scrollSettingsToTop();
    });
    const timerId = window.setTimeout(() => {
      scrollSettingsToTop();
    }, 60);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
    };
  }, [currentView]);

  // Keep initialTab prop accepted for backward compatibility; always open on the flat grouped list.
  useEffect(() => {
    if (initialTab) {
      setCurrentView("home");
    }
  }, [initialTab]);

  const handleRunCloudSyncNow = async () => {
    if (!isPremium) {
      onSuccessToast(isEn ? "⭐ Real-time Cloud Sync is a Bütçem PRO feature." : "⭐ Anlık Bulut Senkronizasyonu Bütçem PRO özelliğidir.");
      if (onOpenUpgradeModal) onOpenUpgradeModal(isEn ? "Real-time Cloud Sync (Firebase)" : "Anlık Bulut Senkronizasyonu (Firebase)");
      return;
    }
    if (isCloudSyncing) return;
    setIsCloudSyncing(true);
    setSyncProgress(25);
    setSyncStatusStep(isEn ? "1/3 Scanning local database and packaging records..." : "1/3 Yerel veritabanı taranıyor ve kayıtlar paketleniyor...");

    try {
      await new Promise((resolve) => setTimeout(resolve, 400));
      setSyncProgress(65);
      setSyncStatusStep(isEn ? "2/3 Uploading via Firebase Firestore 256-bit SSL/TLS..." : "2/3 Firebase Firestore 256-Bit SSL/TLS şifreli bulut tüneline aktarılıyor...");

      if (onManualSyncAll) {
        // Maksimum 7.5 saniye bekle; ağ takılmasında %65'te kilitlenmeyi kesin olarak engelle
        await Promise.race([
          onManualSyncAll(),
          new Promise((_, reject) =>
            setTimeout(
              () => reject(new Error(isEn ? "Timeout: Cloud server took too long or network is weak." : "Zaman aşımı: Bulut sunucusuna erişim çok uzun sürdü veya ağ bağlantısı zayıf.")),
              7500
            )
          )
        ]);
      }

      await new Promise((resolve) => setTimeout(resolve, 500));
      setSyncProgress(100);
      setSyncStatusStep(isEn ? "3/3 Sync completed successfully!" : "3/3 Senkronizasyon başarıyla tamamlandı!");

      const now = new Date();
      const loc = isEn ? "en-US" : "tr-TR";
      const timeStr = `${now.toLocaleDateString(loc)} ${now.toLocaleTimeString(loc, { hour: "2-digit", minute: "2-digit", second: "2-digit" })}`;
      setLastSyncTime(timeStr);
      localStorage.setItem("last_cloud_sync_timestamp", timeStr);

      onSuccessToast(isEn ? "☁️ All your data has been synced to Firebase Firestore cloud!" : "☁️ Tüm verileriniz Firebase Firestore bulutuna başarıyla senkronize edildi!");
    } catch (err: any) {
      console.error("Bulut Senkronizasyon Hatası:", err);
      const isTimeout =
        err?.message?.toLowerCase().includes("zaman aşımı") ||
        err?.message?.toLowerCase().includes("timeout") ||
        String(err).toLowerCase().includes("timeout");

      const message = isTimeout
        ? (isEn
            ? "⚠️ Cloud sync timed out (network latency). Your data is safe on this device."
            : "⚠️ Bulut senkronizasyonu zaman aşımına uğradı (Ağ gecikmesi). Verileriniz cihazınızda güvendedir.")
        : (isEn
            ? `⚠️ Cloud sync warning: ${err?.message || "Connection failed"}. Your local data is safe.`
            : `⚠️ Bulut eşitleme uyarısı: ${err?.message || "Bağlantı kurulamadı"}. Verileriniz yerelde korundu.`);

      setSyncStatusStep(isEn ? "⚠️ Sync delayed: Local records preserved." : "⚠️ Eşitleme gecikmesi: Yerel kayıtlar korundu.");
      onSuccessToast(message);
    } finally {
      setTimeout(() => {
        setIsCloudSyncing(false);
        setSyncProgress(0);
        setSyncStatusStep("");
      }, 1500);
    }
  };

  const handleToggleAutoSync = () => {
    if (!isPremium) {
      onSuccessToast(isEn ? "⭐ Auto Cloud Sync is a Bütçem PRO feature." : "⭐ Otomatik Bulut Senkronizasyonu Bütçem PRO özelliğidir.");
      if (onOpenUpgradeModal) onOpenUpgradeModal(isEn ? "Auto Cloud Sync" : "Otomatik Bulut Senkronizasyonu");
      return;
    }
    const next = !isAutoSyncActive;
    setIsAutoSyncActive(next);
    localStorage.setItem("auto_cloud_sync_active", String(next));
    onSuccessToast(
      next
        ? (isEn ? "Auto Background Cloud Sync Enabled 🔄" : "Otomatik Arka Plan Bulut Senkronizasyonu Aktif Edildi 🔄")
        : (isEn ? "Auto Cloud Sync Paused ⏸️" : "Otomatik Bulut Senkronizasyonu Duraklatıldı ⏸️")
    );
  };

  const handleTriggerDriveExport = async (action: "download" | "drive" | "whatsapp" | "share") => {
    const hasExportAccess = isPremium || isPassActive("export");
    if (!hasExportAccess) {
      if (onOpenRewardedModal) {
        onOpenRewardedModal("export", () => handleTriggerDriveExport(action));
        return;
      }
      if (onOpenUpgradeModal) {
        onOpenUpgradeModal(isEn ? "Cloud Backup & Google Drive Sync" : "Bulut Yedekleme & Google Drive Entegrasyonu");
      }
      return;
    }

    if (onExecuteExportBackup) {
      onExecuteExportBackup(customBackupName, action);
      const now = new Date();
      const loc = isEn ? "en-US" : "tr-TR";
      const timeStr = `${now.toLocaleDateString(loc)} ${now.toLocaleTimeString(loc, { hour: "2-digit", minute: "2-digit", second: "2-digit" })}`;
      setLastSyncTime(timeStr);
      localStorage.setItem("last_cloud_sync_timestamp", timeStr);
      return;
    }

    try {
      const backupData = {
        version: "1.0.0",
        exportDate: new Date().toISOString(),
        user: currentUser || "anonymous",
        debts,
        installmentDebts,
        incomes,
        expenses,
        alarms,
        notifications,
        payments,
        expenseCategories,
      };
      const jsonString = JSON.stringify(backupData, null, 2);
      const finalFileName = customBackupName.endsWith(".json") ? customBackupName : `${customBackupName}.json`;
      await downloadFileWithCustomName({
        fileName: finalFileName,
        content: jsonString,
        mimeType: "application/json;charset=utf-8",
        openShareSheet: action !== "download",
        onSuccess: () => {
          onSuccessToast(isEn ? `📁 '${finalFileName}' exported successfully!` : `📁 '${finalFileName}' başarıyla dışa aktarıldı!`);
        },
        onError: () => {
          onSuccessToast(isEn ? "An error occurred while downloading the file." : "Dosya indirme sırasında bir hata oluştu.");
        }
      });
    } catch (err) {
      console.error(err);
      onSuccessToast(isEn ? "An error occurred while downloading the file." : "Dosya indirme sırasında bir hata oluştu.");
    }
  };

  const handleFileInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const hasImportAccess = isPremium || isPassActive("import");
    if (!hasImportAccess) {
      if (onOpenRewardedModal) {
        onOpenRewardedModal("import", () => fileInputRef.current?.click());
      } else {
        onSuccessToast(isEn ? "⭐ Backup Restore is a Bütçem PRO feature." : "⭐ Yedek Dosyası Geri Yükleme Bütçem PRO özelliğidir.");
        if (onOpenUpgradeModal) onOpenUpgradeModal(isEn ? "Backup Restore" : "Yedek Dosyası Geri Yükleme");
      }
      if (e.target) e.target.value = "";
      return;
    }

    const file = e.target.files?.[0];
    if (!file) return;

    setIsRestoring(true);
    try {
      const text = await file.text();
      if (onProcessBackupJSON) {
        await onProcessBackupJSON(text);
      } else {
        const parsed = JSON.parse(text);
        if (onRestoreBackup) {
          await onRestoreBackup(parsed);
        }
      }
      onSuccessToast(isEn ? "🎉 Backup file restored and applied successfully!" : "🎉 Yedek dosyanız başarıyla geri yüklendi ve sisteme işlendi!");
    } catch (err) {
      console.error(err);
      onSuccessToast(isEn ? "⚠️ Failed to read backup file. Please choose a valid JSON backup." : "⚠️ Yedek dosyası okunurken hata oluştu. Lütfen geçerli bir JSON yedeği seçin.");
    } finally {
      setIsRestoring(false);
      if (e.target) e.target.value = "";
    }
  };

  // Local state fallbacks for banner speed & visibility
  const [localMarqueeEnabled, setLocalMarqueeEnabled] = useState<boolean>(() => {
    if (propMarqueeEnabled !== undefined) return propMarqueeEnabled;
    const saved = localStorage.getItem("marqueeEnabled");
    return saved === null ? true : saved !== "false";
  });

  const [localMarqueeSpeed, setLocalMarqueeSpeed] = useState<number>(() => {
    if (propMarqueeSpeed !== undefined) return propMarqueeSpeed;
    const saved = localStorage.getItem("marqueeSpeed");
    return saved ? parseInt(saved, 10) : 55;
  });

  const [localMarqueePaused, setLocalMarqueePaused] = useState<boolean>(() => {
    if (propMarqueePaused !== undefined) return propMarqueePaused;
    return false;
  });

  const currentMarqueeEnabled = propMarqueeEnabled !== undefined ? propMarqueeEnabled : localMarqueeEnabled;
  const currentMarqueeSpeed = propMarqueeSpeed !== undefined ? propMarqueeSpeed : localMarqueeSpeed;
  const currentMarqueePaused = propMarqueePaused !== undefined ? propMarqueePaused : localMarqueePaused;

  const handleToggleMarqueeEnabled = () => {
    const next = !currentMarqueeEnabled;
    setLocalMarqueeEnabled(next);
    if (propSetMarqueeEnabled) propSetMarqueeEnabled(next);
    localStorage.setItem("marqueeEnabled", String(next));
    onSuccessToast(next ? (isEn ? "⏰ Due-date ticker enabled" : "⏰ Vade uyarı bandı açıldı") : (isEn ? "🚫 Due-date ticker hidden" : "🚫 Vade uyarı bandı kapatıldı"));
  };

  const handleUpdateMarqueeSpeed = (val: number, labelText?: string) => {
    setLocalMarqueeSpeed(val);
    if (propSetMarqueeSpeed) propSetMarqueeSpeed(val);
    localStorage.setItem("marqueeSpeed", val.toString());
    if (labelText) {
      onSuccessToast(isEn ? `Ticker scroll speed set to ${labelText} (${val}s) ⏱️` : `Vade uyarıları akış hızı: ${labelText} (${val}s) olarak ayarlandı ⏱️`);
    }
  };

  const handleToggleMarqueePaused = () => {
    const next = !currentMarqueePaused;
    setLocalMarqueePaused(next);
    if (propSetMarqueePaused) propSetMarqueePaused(next);
    onSuccessToast(next ? (isEn ? "Ticker paused ⏸️" : "Vade bandı akışı duraklatıldı ⏸️") : (isEn ? "Ticker resumed ▶️" : "Vade bandı akışı başlatıldı ▶️"));
  };

  const [biometricLock, setBiometricLock] = useState<boolean>(() => {
    try {
      return localStorage.getItem("biometric_lock") === "true";
    } catch {
      return false;
    }
  });

  const handleToggleBiometricLock = () => {
    onSuccessToast(
      !isEn
        ? "🔒 Biyometrik Giriş (Parmak İzi / Yüz Tanıma) özelliği şimdilik kapalıdır. Çok yakında yeni güncelleme ile aktif edilecektir! ✨"
        : "🔒 Biometric Login (Fingerprint / Face ID) is temporarily disabled. Coming very soon in the next update! ✨"
    );
  };

  const [settings, setSettings] = useState(() => {
    try {
      const saved = localStorage.getItem("security_settings");
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error(e);
    }
    return {
      isEnabled: false,
      type: "pin",
      pinCode: "",
      biometricsEnabled: true,
      recoveryQuestion: "İlkokul öğretmeninizin adı nedir?",
      recoveryAnswer: "",
    };
  });

  // UI Flow modes: "idle" | "set_pin"
  const [setupMode, setSetupMode] = useState<"idle" | "set_pin">("idle");
  const [pinTemp, setPinTemp] = useState("");
  const [pinConfirm, setPinConfirm] = useState("");
  const [recoveryQuestion, setRecoveryQuestion] = useState("İlkokul öğretmeninizin adı nedir?");
  const [recoveryAnswer, setRecoveryAnswer] = useState("");
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [validationError, setValidationError] = useState("");

  const saveSettings = (newSettings: any) => {
    setSettings(newSettings);
    localStorage.setItem("security_settings", JSON.stringify(newSettings));
  };

  const handleToggleSecurity = () => {
    if (settings.isEnabled) {
      const next = {
        ...settings,
        isEnabled: false,
        pinCode: "",
        recoveryAnswer: "",
      };
      saveSettings(next);
      onSuccessToast(isEn ? "Screen Lock Security Disabled! 🔓" : "Ekran Kilidi Güvenliği Devre Dışı Bırakıldı! 🔓");
    } else {
      startSetupFlow();
    }
  };

  const startSetupFlow = () => {
    setValidationError("");
    setSetupMode("set_pin");
    setPinTemp("");
    setPinConfirm("");
    setRecoveryAnswer("");
    setStep(1);
  };

  const handlePinNext = (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError("");

    if (pinTemp.length !== 4 || isNaN(Number(pinTemp))) {
      setValidationError(isEn ? "Passcode must be a 4-digit numeric code." : "Şifre 4 haneli sayısal bir kod olmalıdır.");
      return;
    }

    setStep(2);
  };

  const handlePinConfirmNext = (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError("");

    if (pinTemp !== pinConfirm) {
      setValidationError(isEn ? "Entered PIN codes do not match. Please try again." : "Girdiğiniz PIN kodları uyuşmuyor. Lütfen tekrar deneyin.");
      setPinConfirm("");
      return;
    }

    setStep(3);
  };

  const handleRecoverySave = (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError("");

    if (!recoveryAnswer.trim()) {
      setValidationError(isEn ? "Please enter a valid answer for the recovery question." : "Lütfen şifre kurtarma sorusu için geçerli bir cevap girin.");
      return;
    }

    const next = {
      ...settings,
      isEnabled: true,
      type: "pin",
      pinCode: pinTemp,
      recoveryQuestion: recoveryQuestion,
      recoveryAnswer: recoveryAnswer.trim().toLowerCase(),
      biometricsEnabled: settings.biometricsEnabled,
    };
    saveSettings(next);
    setSetupMode("idle");
    onSuccessToast(isEn ? "4-Digit Security PIN & Recovery Question Enabled! 🔒🛡️" : "4 Haneli Güvenlik PIN Kodu ve Kurtarma Şifresi Başarıyla Etkinleştirildi! 🔒🛡️");
  };

  const activeCompanionMeta =
    ASSISTANT_COMPANIONS.find((c) => c.id === assistantCompanionId) || ASSISTANT_COMPANIONS[0];

  const themeModeLabel =
    themeMode === "light"
      ? (isEn ? "Light" : "Gündüz")
      : themeMode === "dark"
      ? (isEn ? "Dark" : "Gece")
      : (isEn ? "System" : "Sistem");

  const handleTriggerRestoreClick = () => {
    if (!importAccess.hasAccess) {
      if (onOpenRewardedModal) {
        onOpenRewardedModal("import", () => fileInputRef.current?.click());
        return;
      }
      onSuccessToast(isEn ? "⭐ Backup Restore is a Bütçem PRO feature." : "⭐ Yedek Dosyası Geri Yükleme Bütçem PRO özelliğidir.");
      if (onOpenUpgradeModal) onOpenUpgradeModal(isEn ? "Backup Restore" : "Yedek Dosyası Geri Yükleme");
      return;
    }
    fileInputRef.current?.click();
  };

  const renderToggle = (checked: boolean, onClick: () => void, title: string, activeColor = "bg-emerald-500", muted = false) => (
    <button
      type="button"
      onClick={onClick}
      role="switch"
      aria-checked={checked}
      title={title}
      className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
        muted
          ? "bg-slate-300 dark:bg-slate-700/80 opacity-75"
          : checked
          ? activeColor
          : "bg-slate-300 dark:bg-slate-700"
      }`}
    >
      <span
        className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
          checked && !muted ? "translate-x-5" : "translate-x-0"
        }`}
      />
    </button>
  );

  const subViewMeta: Record<Exclude<SettingsView, "home">, { title: string; subtitle: string; icon: React.ReactNode; iconBg: string }> = {
    language: {
      title: tKey("lang_section_title"),
      subtitle: tKey("lang_section_desc"),
      icon: <Globe className="w-5 h-5" />,
      iconBg: "bg-sky-500/15 text-sky-600 dark:text-sky-400",
    },
    companion: {
      title: isEn ? "Companion Character" : "Karakter Seçimi",
      subtitle: isEn ? "Pick your animated on-screen assistant" : "Ekrandaki hareketli asistan arkadaşını seç",
      icon: <CompanionAvatar id={assistantCompanionId} className="w-7 h-8" />,
      iconBg: "bg-cyan-500/15 text-cyan-600 dark:text-cyan-400",
    },
    theme: {
      title: tKey("setting_theme_mode"),
      subtitle: isEn ? "Light, dark, or match your device setting" : "Gündüz, gece veya telefon ayarlarıyla senkron",
      icon: <Palette className="w-5 h-5" />,
      iconBg: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
    },
    marquee: {
      title: isEn ? "Ticker Speed & Flow" : "Bant Hızı & Akış",
      subtitle: isEn ? "Adjust the speed and playback of the due-date ticker" : "Vade uyarı bandının akış hızını ve durumunu ayarla",
      icon: <Gauge className="w-5 h-5" />,
      iconBg: "bg-orange-500/15 text-orange-600 dark:text-orange-400",
    },
    pin: {
      title: isEn ? "App Lock (PIN)" : "Uygulama Kilidi (PIN)",
      subtitle: isEn ? "4-digit passcode and recovery question" : "4 haneli şifre ve kurtarma sorusu yönetimi",
      icon: <Lock className="w-5 h-5" />,
      iconBg: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
    },
    cloud_sync: {
      title: isEn ? "Cloud Sync" : "Bulut Eşitleme",
      subtitle: isEn ? "Real-time Firebase Firestore synchronization" : "Firebase Firestore anlık senkronizasyon",
      icon: <Cloud className="w-5 h-5" />,
      iconBg: "bg-sky-500/15 text-sky-600 dark:text-sky-400",
    },
    backup_name: {
      title: isEn ? "Backup File Name" : "Yedek Dosya Adı",
      subtitle: isEn ? "Choose the name for exported JSON files" : "Dışa aktarılacak JSON dosyasının adını belirle",
      icon: <FileJson className="w-5 h-5" />,
      iconBg: "bg-indigo-500/15 text-indigo-600 dark:text-indigo-400",
    },
    birthday: {
      title: tKey("setting_birthday"),
      subtitle: tKey("setting_birthday_subtitle"),
      icon: <Cake className="w-5 h-5" />,
      iconBg: "bg-fuchsia-500/15 text-fuchsia-600 dark:text-fuchsia-400",
    },
  };

  return (
    <div ref={panelTopRef} className="w-full space-y-5 pb-24 [overflow-anchor:none]">
      {/* Hidden JSON file input always mounted so Restore works straight from the flat list */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        onChange={handleFileInputChange}
        className="hidden"
      />

      {/* Top Header Bar */}
      <div className="flex items-center justify-between gap-3 px-1">
        <div className="flex items-center gap-3 min-w-0">
          {(currentView !== "home" || onBack) && (
            <button
              type="button"
              onClick={() => {
                if (currentView !== "home") {
                  setCurrentView("home");
                } else if (onBack) {
                  onBack();
                }
              }}
              className="w-10 h-10 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center transition cursor-pointer shrink-0 active:scale-95 shadow-xs"
              title={tKey("back")}
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-black text-slate-900 dark:text-white tracking-tight truncate">
                {currentView === "home"
                  ? tKey("settings_title")
                  : subViewMeta[currentView].title}
              </h1>
              {currentView === "home" && isPremium && (
                <span className="px-2 py-0.5 bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-400 text-[10px] font-black rounded-lg uppercase tracking-wider shrink-0">
                  PRO
                </span>
              )}
            </div>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
              {currentView === "home"
                ? tKey("settings_subtitle")
                : subViewMeta[currentView].subtitle}
            </p>
          </div>
        </div>

        {currentView === "home" && (
          <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300 shrink-0 shadow-xs">
            <span className={`w-2 h-2 rounded-full ${currentUser ? "bg-emerald-500 animate-pulse" : "bg-amber-500"}`} />
            <span className="max-w-[160px] truncate">{currentUser ? currentUser : tKey("guest_mode")}</span>
          </div>
        )}
      </div>

      {/* ============================================================ */}
      {/* HOME: CLEAN FLAT GROUPED SECTIONS (NO NESTED ACCORDIONS)      */}
      {/* ============================================================ */}
      {currentView === "home" && (
        <div className="space-y-6">
          {/* Compact PRO banner when not Premium */}
          {!isPremium && onOpenUpgradeModal && (
            <button
              type="button"
              onClick={() => onOpenUpgradeModal(isEn ? "Bütçem PRO All Features" : "Bütçem PRO Tüm Özellikler")}
              className="w-full p-4 rounded-3xl bg-gradient-to-r from-amber-500/15 via-indigo-500/10 to-sky-500/15 border border-amber-400/40 dark:border-amber-500/30 flex items-center justify-between gap-3 text-left transition hover:brightness-105 active:scale-[0.99] cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-black text-slate-900 dark:text-white truncate">
                    {tKey("upgrade_title")}
                  </div>
                  <div className="text-[11px] font-medium text-slate-600 dark:text-slate-300 truncate">
                    {tKey("upgrade_subtitle")}
                  </div>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
            </button>
          )}

          {/* GROUP 1: GÖRÜNÜM & DENEYİM */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-2 px-1.5 text-[11px] font-black uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
              <Palette className="w-3.5 h-3.5" />
              <span>{tKey("group_appearance")}</span>
            </div>

            <div className="bg-white dark:bg-slate-900/95 border border-slate-200/90 dark:border-slate-800/90 rounded-3xl overflow-hidden divide-y divide-slate-100 dark:divide-slate-800/80 shadow-xs">
              {/* Uygulama Dili (i18n) */}
              <button
                type="button"
                onClick={() => setCurrentView("language")}
                className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition cursor-pointer"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400 border border-sky-500/20 flex items-center justify-center shrink-0">
                    <Globe className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[15px] font-bold text-slate-900 dark:text-slate-100 truncate">
                      {tKey("lang_section_title")}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-sm font-bold text-slate-500 dark:text-slate-300 flex items-center gap-1.5">
                    <span>{activeLangMeta.flag}</span>
                    <span>{activeLangMeta.nativeName}</span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </div>
              </button>

              {/* Maskot Toggle */}
              {setShowAssistantRobot && (
                <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-pink-500/15 text-pink-600 dark:text-pink-400 border border-pink-500/20 flex items-center justify-center shrink-0">
                      <Smile className="w-5 h-5" />
                    </div>
                    <div className="text-[15px] font-bold text-slate-900 dark:text-slate-100 truncate">
                      {tKey("setting_mascot")}
                    </div>
                  </div>
                  {renderToggle(
                    showAssistantRobot,
                    () => {
                      const next = !showAssistantRobot;
                      setShowAssistantRobot(next);
                      localStorage.setItem("show_assistant_robot", next ? "1" : "0");
                      onSuccessToast(next ? (isEn ? "✨ Assistant companion shown" : "✨ Asistan arkadaşı gösteriliyor") : (isEn ? "✨ Assistant companion hidden" : "✨ Asistan arkadaşı gizlendi"));
                    },
                    isEn ? "Show/Hide Animated Assistant Companion" : "Hareketli Asistan Arkadaşını Göster/Gizle",
                    "bg-emerald-500"
                  )}
                </div>
              )}

              {/* Karakter Seçimi */}
              {setShowAssistantRobot && onSelectAssistantCompanion && (
                <button
                  type="button"
                  onClick={() => setCurrentView("companion")}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition cursor-pointer"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-500/20 flex items-center justify-center shrink-0">
                      <CompanionAvatar id={assistantCompanionId} className="w-7 h-8" />
                    </div>
                    <div className="text-[15px] font-bold text-slate-900 dark:text-slate-100 truncate">
                      {tKey("setting_mascot_char")}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-sm font-bold text-slate-500 dark:text-slate-300">
                      {isEn ? activeCompanionMeta.nameEn : activeCompanionMeta.name}
                    </span>
                    <ChevronRight className="w-4 h-4 text-slate-400" />
                  </div>
                </button>
              )}

              {/* Tema Modu */}
              <button
                type="button"
                onClick={() => setCurrentView("theme")}
                className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition cursor-pointer"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/20 flex items-center justify-center shrink-0">
                    {themeMode === "light" ? <Sun className="w-5 h-5" /> : themeMode === "dark" ? <Moon className="w-5 h-5" /> : <Smartphone className="w-5 h-5" />}
                  </div>
                  <div className="text-[15px] font-bold text-slate-900 dark:text-slate-100 truncate">
                    {tKey("setting_theme_mode")}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-sm font-bold text-slate-500 dark:text-slate-300">
                    {themeModeLabel}
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </div>
              </button>

              {/* Ana Ekran Widget'ları */}
              {onOpenWidgetsModal && (
                <button
                  type="button"
                  onClick={onOpenWidgetsModal}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition cursor-pointer"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-blue-500/15 text-blue-600 dark:text-blue-400 border border-blue-500/20 flex items-center justify-center shrink-0">
                      <LayoutGrid className="w-5 h-5" />
                    </div>
                    <div className="text-[15px] font-bold text-slate-900 dark:text-slate-100 truncate">
                      {tKey("setting_widgets")}
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>
              )}

              {/* Özel Gün Kutlamaları Toggle */}
              {onToggleSpecialDays && (
                <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/20 flex items-center justify-center shrink-0">
                      <PartyPopper className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[15px] font-bold text-slate-900 dark:text-slate-100 truncate">
                        {tKey("setting_special_days")}
                      </div>
                      <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                        {tKey("setting_special_days_desc")}
                      </div>
                    </div>
                  </div>
                  {renderToggle(
                    Boolean(specialDaysEnabled),
                    () => {
                      const next = !specialDaysEnabled;
                      onToggleSpecialDays(next);
                      onSuccessToast(next ? tKey("setting_special_days_on_toast") : tKey("setting_special_days_off_toast"));
                    },
                    tKey("setting_special_days"),
                    "bg-amber-500"
                  )}
                </div>
              )}

              {/* Doğum Günü (İsteğe Bağlı, MM-DD) */}
              {onSaveUserBirthday && specialDaysEnabled && (
                <button
                  type="button"
                  onClick={() => setCurrentView("birthday")}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition cursor-pointer"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-fuchsia-500/15 text-fuchsia-600 dark:text-fuchsia-400 border border-fuchsia-500/20 flex items-center justify-center shrink-0">
                      <Cake className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[15px] font-bold text-slate-900 dark:text-slate-100 truncate">
                        {tKey("setting_birthday")}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-sm font-bold text-slate-500 dark:text-slate-300">
                      {userBirthdayMMDD && isValidMMDD(userBirthdayMMDD)
                        ? formatMMDDLabel(userBirthdayMMDD, activeLanguage)
                        : tKey("setting_birthday_not_set")}
                    </span>
                    <ChevronRight className="w-4 h-4 text-slate-400" />
                  </div>
                </button>
              )}

              {/* Hızlı Ekleme Butonu (FAB) */}
              <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 flex items-center justify-center shrink-0">
                    <Zap className="w-5 h-5" />
                  </div>
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-[15px] font-bold text-slate-900 dark:text-slate-100 truncate">
                      {tKey("setting_quick_add")}
                    </span>
                    {!isPremium && (
                      <span className="text-[10px] font-black uppercase text-amber-600 dark:text-amber-400 shrink-0">
                        PRO
                      </span>
                    )}
                  </div>
                </div>
                {renderToggle(
                  Boolean(showQuickAddFab && isPremium),
                  () => {
                    if (!isPremium) {
                      onSuccessToast(isEn ? "⭐ Quick Add Button (FAB) is a Bütçem PRO feature." : "⭐ Hızlı Ekleme Butonu (FAB) Ayarı Bütçem PRO özelliğidir.");
                      if (onOpenUpgradeModal) onOpenUpgradeModal(isEn ? "Quick Add Button (FAB)" : "Hızlı Ekleme Butonu (FAB) Ayarı");
                      return;
                    }
                    const next = !showQuickAddFab;
                    if (setShowQuickAddFab) setShowQuickAddFab(next);
                    localStorage.setItem("show_quick_add_fab", next ? "1" : "0");
                    onSuccessToast(next ? (isEn ? "⚡ Quick Add Button Shown" : "⚡ Hızlı Ekleme Butonu Gösteriliyor") : (isEn ? "⚡ Quick Add Button Hidden" : "⚡ Hızlı Ekleme Butonu Gizlendi"));
                  },
                  !isPremium ? (isEn ? "PRO Exclusive Feature (Locked)" : "Pro Üyelere Özel Özellik (Kilitli)") : (isEn ? "Show/Hide Quick Add Button" : "Hızlı Ekleme Butonunu Göster/Gizle"),
                  "bg-indigo-500",
                  !isPremium
                )}
              </div>

              {/* Vade Uyarı Bandı Toggle */}
              <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-orange-500/15 text-orange-600 dark:text-orange-400 border border-orange-500/20 flex items-center justify-center shrink-0">
                    <Sliders className="w-5 h-5" />
                  </div>
                  <div className="text-[15px] font-bold text-slate-900 dark:text-slate-100 truncate">
                    {tKey("setting_ticker")}
                  </div>
                </div>
                {renderToggle(
                  currentMarqueeEnabled,
                  handleToggleMarqueeEnabled,
                  currentMarqueeEnabled ? (isEn ? "Hide Due-Date Ticker" : "Vade Uyarı Bandını Kapat") : (isEn ? "Show Due-Date Ticker" : "Vade Uyarı Bandını Aç"),
                  "bg-amber-500"
                )}
              </div>

              {/* Bant Hızı & Akış */}
              {currentMarqueeEnabled && (
                <button
                  type="button"
                  onClick={() => setCurrentView("marquee")}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition cursor-pointer"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400 border border-teal-500/20 flex items-center justify-center shrink-0">
                      <Gauge className="w-5 h-5" />
                    </div>
                    <div className="text-[15px] font-bold text-slate-900 dark:text-slate-100 truncate">
                      {isEn ? "Ticker Speed & Flow" : "Bant Hızı & Akış"}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-sm font-bold text-slate-500 dark:text-slate-300">
                      {currentMarqueePaused ? (isEn ? "Paused" : "Duraklatıldı") : `${currentMarqueeSpeed}s`}
                    </span>
                    <ChevronRight className="w-4 h-4 text-slate-400" />
                  </div>
                </button>
              )}

              {/* Uygulama Turu */}
              {onOpenOnboarding && (
                <button
                  type="button"
                  onClick={onOpenOnboarding}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition cursor-pointer"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-violet-500/15 text-violet-600 dark:text-violet-400 border border-violet-500/20 flex items-center justify-center shrink-0">
                      <Compass className="w-5 h-5" />
                    </div>
                    <div className="text-[15px] font-bold text-slate-900 dark:text-slate-100 truncate">
                      {isEn ? "App Walkthrough Tour" : "Uygulama Tanıtım Turu"}
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>
              )}
            </div>
          </section>

          {/* GROUP 2: GÜVENLİK & GİZLİLİK */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-2 px-1.5 text-[11px] font-black uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
              <Shield className="w-3.5 h-3.5" />
              <span>{tKey("group_security")}</span>
            </div>

            <div className="bg-white dark:bg-slate-900/95 border border-slate-200/90 dark:border-slate-800/90 rounded-3xl overflow-hidden divide-y divide-slate-100 dark:divide-slate-800/80 shadow-xs">
              {/* Uygulama Kilidi (PIN) */}
              <button
                type="button"
                onClick={() => setCurrentView("pin")}
                className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition cursor-pointer"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center justify-center shrink-0">
                    <Lock className="w-5 h-5" />
                  </div>
                  <div className="text-[15px] font-bold text-slate-900 dark:text-slate-100 truncate">
                    {isEn ? "App Lock" : "Uygulama Kilidi"}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className={`text-sm font-bold ${settings.isEnabled ? "text-emerald-600 dark:text-emerald-400" : "text-slate-400 dark:text-slate-500"}`}>
                    {settings.isEnabled ? (isEn ? "On" : "Açık") : (isEn ? "Off" : "Kapalı")}
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </div>
              </button>

              {/* Biyometrik Kilit */}
              <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-purple-500/15 text-purple-600 dark:text-purple-400 border border-purple-500/20 flex items-center justify-center shrink-0">
                    <Fingerprint className="w-5 h-5" />
                  </div>
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-[15px] font-bold text-slate-900 dark:text-slate-100 truncate">
                      {isEn ? "Biometric Lock" : "Biyometrik Kilit"}
                    </span>
                    <span className="text-[10px] font-black uppercase text-purple-600 dark:text-purple-400 shrink-0">
                      {isEn ? "Soon" : "Yakında"}
                    </span>
                  </div>
                </div>
                {renderToggle(biometricLock, handleToggleBiometricLock, isEn ? "Biometric Lock (Coming Soon)" : "Biyometrik Kilit (Çok Yakında)", "bg-purple-500", true)}
              </div>
            </div>
          </section>

          {/* GROUP 3: VERİ & DEPOLAMA (2×2 QUICK ACTION GRID + CLEAN ROWS) */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-2 px-1.5 text-[11px] font-black uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
              <Database className="w-3.5 h-3.5" />
              <span>{tKey("group_data")}</span>
            </div>

            <div className="bg-white dark:bg-slate-900/95 border border-slate-200/90 dark:border-slate-800/90 rounded-3xl overflow-hidden shadow-xs">
              {/* 2×2 Grid matching the reference screenshot */}
              <div className="p-3.5 space-y-2.5">
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleTriggerDriveExport("download")}
                    className="h-12 px-3 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/90 dark:hover:bg-slate-700/80 border border-slate-200/80 dark:border-slate-700/80 text-slate-800 dark:text-slate-100 text-sm font-bold flex items-center justify-center gap-2 transition active:scale-[0.98] cursor-pointer"
                  >
                    <Download className="w-4 h-4 text-sky-500 shrink-0" />
                    <span className="truncate">{isEn ? "Backup" : "Yedekle"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleTriggerRestoreClick}
                    className="h-12 px-3 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/90 dark:hover:bg-slate-700/80 border border-slate-200/80 dark:border-slate-700/80 text-slate-800 dark:text-slate-100 text-sm font-bold flex items-center justify-center gap-2 transition active:scale-[0.98] cursor-pointer"
                  >
                    {!importAccess.hasAccess ? (
                      <Lock className="w-4 h-4 text-amber-500 shrink-0" />
                    ) : (
                      <Upload className="w-4 h-4 text-indigo-500 shrink-0" />
                    )}
                    <span className="truncate">{isRestoring ? tKey("loading") : (isEn ? "Restore" : "Geri Yükle")}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleTriggerDriveExport("drive")}
                    className="h-12 px-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold flex items-center justify-center gap-2 transition active:scale-[0.98] shadow-sm cursor-pointer"
                  >
                    {!exportAccess.hasAccess ? (
                      <Lock className="w-4 h-4 text-emerald-100 shrink-0" />
                    ) : (
                      <Folder className="w-4 h-4 text-white shrink-0" />
                    )}
                    <span className="truncate">Google Drive</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleTriggerDriveExport("share")}
                    className="h-12 px-3 rounded-2xl bg-slate-600 hover:bg-slate-700 dark:bg-slate-600/90 dark:hover:bg-slate-500 text-white text-sm font-bold flex items-center justify-center gap-2 transition active:scale-[0.98] shadow-sm cursor-pointer"
                  >
                    <Share2 className="w-4 h-4 text-white shrink-0" />
                    <span className="truncate">{isEn ? "Share" : "Paylaş"}</span>
                  </button>
                </div>

                {isRestoring && (
                  <div className="px-3 py-2 rounded-xl bg-sky-500/10 border border-sky-500/20 text-xs font-bold text-sky-700 dark:text-sky-300 flex items-center gap-2">
                    <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
                    <span>{isEn ? "Reading backup file and restoring..." : "Yedek dosyası okunuyor ve sisteme işleniyor..."}</span>
                  </div>
                )}
              </div>

              <div className="border-t border-slate-100 dark:border-slate-800/80 divide-y divide-slate-100 dark:divide-slate-800/80">
                {/* Bulut Eşitleme */}
                <button
                  type="button"
                  onClick={() => setCurrentView("cloud_sync")}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition cursor-pointer"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400 border border-sky-500/20 flex items-center justify-center shrink-0">
                      <Cloud className="w-5 h-5" />
                    </div>
                    <div className="text-[15px] font-bold text-slate-900 dark:text-slate-100 truncate">
                      {isEn ? "Cloud Sync" : "Bulut Eşitleme"}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-xs font-bold text-slate-500 dark:text-slate-400 max-w-[110px] truncate">
                      {isCloudSyncing
                        ? (isEn ? "Syncing..." : "Eşitleniyor...")
                        : (lastSyncTime === "Henüz eşitlenmedi" || lastSyncTime === "Not synced yet")
                        ? (isEn ? "Not synced" : "Eşitlenmedi")
                        : (isEn ? "Synced" : "Eşitlendi")}
                    </span>
                    <ChevronRight className="w-4 h-4 text-slate-400" />
                  </div>
                </button>

                {/* Otomatik Bulut Eşitleme */}
                <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center justify-center shrink-0">
                      <RefreshCw className="w-5 h-5" />
                    </div>
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-[15px] font-bold text-slate-900 dark:text-slate-100 truncate">
                        {isEn ? "Auto Sync" : "Otomatik Eşitleme"}
                      </span>
                      {!isPremium && (
                        <span className="text-[10px] font-black uppercase text-amber-600 dark:text-amber-400 shrink-0">
                          PRO
                        </span>
                      )}
                    </div>
                  </div>
                  {renderToggle(
                    isAutoSyncActive && isPremium,
                    handleToggleAutoSync,
                    !isPremium ? (isEn ? "PRO Feature" : "Pro Üyelere Özel Özellik") : (isEn ? "Toggle Auto Cloud Sync" : "Otomatik Bulut Eşitlemeyi Aç/Kapat"),
                    "bg-emerald-500",
                    !isPremium
                  )}
                </div>

                {/* Yedek Dosya Adı */}
                <button
                  type="button"
                  onClick={() => setCurrentView("backup_name")}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition cursor-pointer"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 flex items-center justify-center shrink-0">
                      <FileJson className="w-5 h-5" />
                    </div>
                    <div className="text-[15px] font-bold text-slate-900 dark:text-slate-100 truncate">
                      {isEn ? "Backup File Name" : "Yedek Dosya Adı"}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0 max-w-[44%]">
                    <span className="text-xs font-mono font-bold text-slate-500 dark:text-slate-400 truncate">
                      {customBackupName}.json
                    </span>
                    <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </div>
                </button>
              </div>
            </div>
          </section>

          {/* GROUP 4: HESAP & GÜVENLİK */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-2 px-1.5 text-[11px] font-black uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
              <User className="w-3.5 h-3.5" />
              <span>{tKey("group_account")}</span>
            </div>

            <div className="bg-white dark:bg-slate-900/95 border border-slate-200/90 dark:border-slate-800/90 rounded-3xl overflow-hidden divide-y divide-slate-100 dark:divide-slate-800/80 shadow-xs">
              {/* Aktif Hesap / Giriş Yap */}
              <button
                type="button"
                onClick={() => onOpenGoogleLogin && onOpenGoogleLogin()}
                className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition cursor-pointer"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 flex items-center justify-center shrink-0">
                    <User className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[15px] font-bold text-slate-900 dark:text-slate-100 truncate">
                      {currentUser ? (isEn ? "Active Account" : "Aktif Hesap") : (isEn ? "Sign In" : "Giriş Yap")}
                    </div>
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                      {currentUser || (isEn ? "Guest session • Sign in for cloud sync" : "Misafir oturumu • Bulut için giriş yap")}
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>

              {/* Çıkış Yap */}
              {currentUser && onLogout && (
                <button
                  type="button"
                  onClick={onLogout}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition cursor-pointer"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/20 flex items-center justify-center shrink-0">
                      <LogOut className="w-5 h-5" />
                    </div>
                    <div className="text-[15px] font-bold text-slate-900 dark:text-slate-100 truncate">
                      {isEn ? "Sign Out" : "Çıkış Yap"}
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>
              )}

              {/* Hesabı Kalıcı Sil */}
              <button
                type="button"
                onClick={() => setIsDeleteModalOpen(true)}
                className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-rose-50 dark:hover:bg-rose-950/25 transition cursor-pointer"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/20 flex items-center justify-center shrink-0">
                    <Trash2 className="w-5 h-5" />
                  </div>
                  <div className="text-[15px] font-bold text-rose-600 dark:text-rose-400 truncate">
                    {isEn ? "Delete Account & Data" : "Hesabı ve Verileri Sil"}
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-rose-400 shrink-0" />
              </button>
            </div>
          </section>
        </div>
      )}

      {/* ============================================================ */}
      {/* FOCUSED SUB-VIEW: UYGULAMA DİLİ (MULTI-LANGUAGE)              */}
      {/* ============================================================ */}
      {currentView === "language" && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden divide-y divide-slate-100 dark:divide-slate-800/80 shadow-xs">
            {availableLanguages.map((langItem) => {
              const isSelected = activeLanguage === langItem.code;
              return (
                <button
                  key={langItem.code}
                  type="button"
                  onClick={() => {
                    setAppLanguage(langItem.code);
                    onSuccessToast(
                      langItem.code === "en"
                        ? `Language updated to ${langItem.nativeName}`
                        : `Uygulama dili ${langItem.nativeName} olarak güncellendi`
                    );
                  }}
                  className={`w-full px-4 py-4 flex items-center justify-between gap-3 text-left transition cursor-pointer ${
                    isSelected
                      ? "bg-sky-500/10 dark:bg-sky-500/15"
                      : "hover:bg-slate-50 dark:hover:bg-slate-800/60"
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-11 h-11 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-2xl shrink-0">
                      {langItem.flag}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[15px] font-black text-slate-900 dark:text-white truncate">
                        {langItem.nativeName}
                      </div>
                      <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                        {langItem.name} • {langItem.locale}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {isSelected && (
                      <span className="px-2.5 py-1 rounded-xl bg-sky-600 text-white text-[10px] font-black uppercase tracking-wider flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" />
                        {isEn ? "Active" : "Aktif"}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="p-4 bg-sky-50 dark:bg-sky-950/25 border border-sky-200/70 dark:border-sky-900/40 rounded-2xl flex items-start gap-3">
            <Globe className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
            <p className="text-xs font-medium text-sky-900 dark:text-sky-200 leading-relaxed">
              {tKey("lang_section_desc")}
            </p>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* FOCUSED SUB-VIEW: DOĞUM GÜNÜ (MM-DD, İSTEĞE BAĞLI)            */}
      {/* ============================================================ */}
      {currentView === "birthday" && onSaveUserBirthday && (() => {
        const maxDays = getDaysInMonthForBirthday(bdayMonth);
        const safeDay = Math.min(bdayDay, maxDays);
        const previewMMDD = `${String(bdayMonth).padStart(2, "0")}-${String(safeDay).padStart(2, "0")}`;
        return (
          <div className="space-y-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 space-y-5 shadow-xs">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-fuchsia-500/15 text-fuchsia-600 dark:text-fuchsia-400 border border-fuchsia-500/20 flex items-center justify-center shrink-0">
                  <Cake className="w-6 h-6" />
                </div>
                <div className="min-w-0">
                  <div className="text-base font-black text-slate-900 dark:text-white">
                    {formatMMDDLabel(previewMMDD, activeLanguage)}
                  </div>
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {tKey("setting_birthday_subtitle")}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1.5">
                  <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {tKey("setting_birthday_month")}
                  </span>
                  <select
                    value={bdayMonth}
                    onChange={(e) => {
                      const nextM = Number(e.target.value);
                      setBdayMonth(nextM);
                      const limit = getDaysInMonthForBirthday(nextM);
                      if (bdayDay > limit) setBdayDay(limit);
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-fuchsia-500"
                  >
                    {Array.from({ length: 12 }, (_, idx) => (
                      <option key={idx + 1} value={idx + 1}>
                        {getMonthName(idx, "long")}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1.5">
                  <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {tKey("setting_birthday_day")}
                  </span>
                  <select
                    value={safeDay}
                    onChange={(e) => setBdayDay(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-fuchsia-500"
                  >
                    {Array.from({ length: maxDays }, (_, idx) => (
                      <option key={idx + 1} value={idx + 1}>
                        {idx + 1}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    onSaveUserBirthday(previewMMDD);
                    onSuccessToast(tKey("setting_birthday_saved_toast"));
                    setCurrentView("home");
                  }}
                  className="flex-1 px-4 py-2.5 rounded-xl bg-fuchsia-600 hover:bg-fuchsia-700 text-white text-sm font-black transition cursor-pointer active:scale-[0.98]"
                >
                  {tKey("setting_birthday_save")}
                </button>
                {userBirthdayMMDD && (
                  <button
                    type="button"
                    onClick={() => {
                      onSaveUserBirthday(null);
                      onSuccessToast(tKey("setting_birthday_cleared_toast"));
                      setCurrentView("home");
                    }}
                    className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-sm font-bold transition cursor-pointer"
                  >
                    {tKey("setting_birthday_clear")}
                  </button>
                )}
              </div>
            </div>

            <div className="p-4 bg-fuchsia-50 dark:bg-fuchsia-950/25 border border-fuchsia-200/70 dark:border-fuchsia-900/40 rounded-2xl flex items-start gap-3">
              <Shield className="w-4 h-4 text-fuchsia-600 dark:text-fuchsia-400 shrink-0 mt-0.5" />
              <p className="text-xs font-medium text-fuchsia-900 dark:text-fuchsia-200 leading-relaxed">
                {tKey("setting_birthday_privacy_note")}
              </p>
            </div>
          </div>
        );
      })()}

      {/* ============================================================ */}
      {/* FOCUSED SUB-VIEW: KARAKTER SEÇİMİ                             */}
      {/* ============================================================ */}
      {currentView === "companion" && onSelectAssistantCompanion && setShowAssistantRobot && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 space-y-4 shadow-xs">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {ASSISTANT_COMPANIONS.map((item) => {
              const isSelected = item.id === assistantCompanionId;
              const displayName = isEn ? item.nameEn : item.name;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectAssistantCompanion(item.id);
                    if (!showAssistantRobot) {
                      setShowAssistantRobot(true);
                      localStorage.setItem("show_assistant_robot", "1");
                    }
                    onSuccessToast(
                      isEn
                        ? `✨ Assistant companion changed to "${displayName}"!`
                        : `✨ Asistan karakteri "${displayName}" olarak değiştirildi!`
                    );
                  }}
                  className={`relative p-4 rounded-2xl border flex flex-col items-center justify-center gap-2 transition cursor-pointer active:scale-98 ${
                    isSelected
                      ? "bg-sky-50 dark:bg-sky-950/50 border-sky-500 ring-2 ring-sky-500/25 shadow-xs"
                      : "bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 hover:border-sky-300 dark:hover:border-cyan-600"
                  }`}
                >
                  {isSelected && (
                    <span className="absolute top-2.5 right-2.5 w-5 h-5 rounded-full bg-sky-500 text-white flex items-center justify-center">
                      <Check className="w-3 h-3 stroke-[3]" />
                    </span>
                  )}
                  <CompanionAvatar id={item.id} className="w-14 h-16" />
                  <span className="text-sm font-extrabold text-slate-800 dark:text-slate-100">
                    {displayName}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium text-center">
            {isEn
              ? "Tap once for fun moves, tap repeatedly for hearts and dizzy reactions! Long-press to open the Assistant."
              : "Tek tıkta farklı hareketler, ard arda tıkta kalp ve sersemleme tepkileri! Uzun basarak Asistanı açabilirsin."}
          </p>
        </div>
      )}

      {/* ============================================================ */}
      {/* FOCUSED SUB-VIEW: TEMA MODU                                   */}
      {/* ============================================================ */}
      {currentView === "theme" && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden divide-y divide-slate-100 dark:divide-slate-800 shadow-xs">
          {[
            {
              mode: "light" as const,
              title: isEn ? "Light Mode" : "Gündüz Modu",
              desc: isEn ? "Clean soft light (#F4F6F9) interface" : "Yumuşak krem (#F4F6F9) aydınlık arayüz",
              icon: <Sun className="w-5 h-5" />,
              iconCls: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
              toast: isEn ? "☀️ Light Mode Enabled!" : "☀️ Gündüz Modu Etkinleştirildi!",
            },
            {
              mode: "dark" as const,
              title: isEn ? "Dark Mode" : "Gece Modu",
              desc: isEn ? "Deep charcoal (#0F172A) dark interface" : "Derin antrasit (#0F172A) karanlık arayüz",
              icon: <Moon className="w-5 h-5" />,
              iconCls: "bg-indigo-500/15 text-indigo-600 dark:text-indigo-400",
              toast: isEn ? "🌙 Dark Mode Enabled!" : "🌙 Gece Modu Etkinleştirildi!",
            },
            {
              mode: "auto" as const,
              title: isEn ? "Sync with System" : "Sistemle Senkron",
              desc: isEn ? "Automatically matches your device theme" : "Telefonun tema ayarına göre otomatik değişir",
              icon: <Smartphone className="w-5 h-5" />,
              iconCls: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
              toast: isEn ? "📱 System Auto Theme Mode Enabled!" : "📱 Telefona Uyumlu Otomatik Mod Etkinleştirildi!",
            },
          ].map((opt) => {
            const selected = themeMode === opt.mode;
            return (
              <button
                key={opt.mode}
                type="button"
                onClick={() => {
                  if (onSelectThemeMode) onSelectThemeMode(opt.mode);
                  onSuccessToast(opt.toast);
                }}
                className="w-full px-4 py-4 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition cursor-pointer"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${opt.iconCls}`}>
                    {opt.icon}
                  </div>
                  <div className="min-w-0">
                    <div className="text-[15px] font-bold text-slate-900 dark:text-slate-100">{opt.title}</div>
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{opt.desc}</div>
                  </div>
                </div>
                {selected && (
                  <span className="w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center shrink-0">
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* ============================================================ */}
      {/* FOCUSED SUB-VIEW: BANT HIZI & AKIŞ                            */}
      {/* ============================================================ */}
      {currentView === "marquee" && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 space-y-5 shadow-xs">
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                {currentMarqueePaused ? <Play className="w-5 h-5" /> : <Pause className="w-5 h-5" />}
              </div>
              <div>
                <div className="text-sm font-black text-slate-800 dark:text-slate-100">
                  {currentMarqueePaused ? (isEn ? "Ticker Paused" : "Akış Duraklatıldı") : (isEn ? "Ticker Playing" : "Akış Oynatılıyor")}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                  {currentMarqueePaused
                    ? (isEn ? "Ticker is currently stopped" : "Bant şu anda sabit duruyor")
                    : (isEn ? "Alerts scroll at the selected speed" : "Uyarılar belirlenen hızda kayıyor")}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={handleToggleMarqueePaused}
              className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition cursor-pointer active:scale-95 ${
                currentMarqueePaused
                  ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                  : "bg-rose-600 hover:bg-rose-700 text-white"
              }`}
            >
              {currentMarqueePaused ? (isEn ? "Resume" : "Başlat") : (isEn ? "Pause" : "Duraklat")}
            </button>
          </div>

          <div className="p-4 rounded-2xl bg-amber-500/5 border border-amber-500/20 flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                {isEn ? "Scroll Duration" : "Akış Süresi"}
              </span>
              <span className="text-2xl font-black text-amber-600 dark:text-amber-400 font-mono">
                {currentMarqueeSpeed} <span className="text-xs font-bold text-slate-500">{isEn ? "sec/loop" : "sn/tur"}</span>
              </span>
            </div>
            <span className="text-xs font-black px-3 py-1.5 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300">
              {currentMarqueeSpeed <= 30
                ? (isEn ? "Very Fast" : "Çok Hızlı")
                : currentMarqueeSpeed <= 45
                ? (isEn ? "Fast" : "Hızlı")
                : currentMarqueeSpeed <= 70
                ? (isEn ? "Balanced" : "Dengeli")
                : currentMarqueeSpeed <= 100
                ? (isEn ? "Calm" : "Sakin")
                : (isEn ? "Very Slow" : "Çok Yavaş")}
            </span>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-[10px] font-bold text-slate-400 uppercase">
              <span>{isEn ? "Fast (20s)" : "Hızlı (20s)"}</span>
              <span>{isEn ? "Standard (55s)" : "Standart (55s)"}</span>
              <span>{isEn ? "Slow (240s)" : "Yavaş (240s)"}</span>
            </div>
            <input
              type="range"
              min="20"
              max="240"
              step="5"
              value={currentMarqueeSpeed}
              onChange={(e) => handleUpdateMarqueeSpeed(parseInt(e.target.value, 10))}
              className="w-full accent-amber-600 cursor-pointer h-2 bg-slate-200 dark:bg-slate-800 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            {[
              { val: 25, label: isEn ? "Very Fast (25s)" : "Çok Hızlı (25s)" },
              { val: 40, label: isEn ? "Fast (40s)" : "Hızlı (40s)" },
              { val: 55, label: isEn ? "Balanced (55s)" : "Dengeli (55s)" },
              { val: 80, label: isEn ? "Calm (80s)" : "Sakin (80s)" },
            ].map((p) => (
              <button
                key={p.val}
                type="button"
                onClick={() => handleUpdateMarqueeSpeed(p.val, p.label)}
                className={`py-2.5 px-3 rounded-xl text-xs font-bold transition cursor-pointer border ${
                  currentMarqueeSpeed === p.val
                    ? "bg-amber-600 text-white border-amber-700"
                    : "bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* FOCUSED SUB-VIEW: UYGULAMA KİLİDİ (PIN)                       */}
      {/* ============================================================ */}
      {currentView === "pin" && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 space-y-5 shadow-xs">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                  settings.isEnabled
                    ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                    : "bg-indigo-500/15 text-indigo-600 dark:text-indigo-400"
                }`}>
                  <Shield className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-sm font-black text-slate-900 dark:text-white">
                    {isEn ? "4-Digit PIN Protection" : "4 Haneli PIN Koruması"}
                  </div>
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {settings.isEnabled
                      ? (isEn ? "Passcode lock is currently active" : "Şifre kilidi şu anda aktif")
                      : (isEn ? "Direct access without passcode" : "Şifresiz doğrudan erişim açık")}
                  </div>
                </div>
              </div>
              {renderToggle(
                settings.isEnabled,
                handleToggleSecurity,
                settings.isEnabled ? (isEn ? "Disable PIN Lock" : "PIN Kilidini Kapat") : (isEn ? "Enable PIN Lock" : "PIN Kilidini Aç"),
                "bg-emerald-500"
              )}
            </div>

            {settings.isEnabled && setupMode === "idle" && (
              <button
                type="button"
                onClick={startSetupFlow}
                className="w-full py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-black flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <Key className="w-4 h-4 text-indigo-500" />
                <span>{isEn ? "Change PIN & Recovery Question" : "Şifreyi ve Kurtarma Sorusunu Değiştir"}</span>
              </button>
            )}

            <AnimatePresence mode="wait">
              {setupMode === "set_pin" && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="p-4 bg-indigo-50/60 dark:bg-indigo-950/25 border border-indigo-200 dark:border-indigo-900/40 rounded-2xl space-y-4 overflow-hidden"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-slate-800 dark:text-slate-100">
                      {step === 1
                        ? (isEn ? "Set New PIN Code" : "Yeni PIN Kodunu Belirle")
                        : step === 2
                        ? (isEn ? "Confirm PIN Code" : "PIN Kodunu Doğrula")
                        : (isEn ? "Recovery Question" : "Kurtarma Sorusu")}
                    </span>
                    <span className="text-xs font-black text-indigo-600 dark:text-indigo-400">
                      {isEn ? `Step ${step} / 3` : `Adım ${step} / 3`}
                    </span>
                  </div>

                  {step === 1 && (
                    <form onSubmit={handlePinNext} className="space-y-3">
                      <input
                        type="password"
                        inputMode="numeric"
                        maxLength={4}
                        value={pinTemp}
                        onChange={(e) => setPinTemp(e.target.value.replace(/\D/g, ""))}
                        className="w-full text-center tracking-[0.6em] text-xl font-black bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-2xl py-3 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100"
                        placeholder="••••"
                      />
                      {validationError && (
                        <div className="p-2.5 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/40 text-rose-600 text-xs font-bold rounded-xl flex items-center gap-2">
                          <AlertCircle className="w-4 h-4 shrink-0" />
                          <span>{validationError}</span>
                        </div>
                      )}
                      <div className="flex gap-2 justify-end">
                        <button
                          type="button"
                          onClick={() => setSetupMode("idle")}
                          className="px-4 py-2 bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold rounded-xl cursor-pointer"
                        >
                          {isEn ? "Cancel" : "İptal"}
                        </button>
                        <button
                          type="submit"
                          disabled={pinTemp.length !== 4}
                          className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black rounded-xl disabled:opacity-50 cursor-pointer"
                        >
                          {isEn ? "Continue" : "Devam Et"}
                        </button>
                      </div>
                    </form>
                  )}

                  {step === 2 && (
                    <form onSubmit={handlePinConfirmNext} className="space-y-3">
                      <input
                        type="password"
                        inputMode="numeric"
                        maxLength={4}
                        value={pinConfirm}
                        onChange={(e) => setPinConfirm(e.target.value.replace(/\D/g, ""))}
                        className="w-full text-center tracking-[0.6em] text-xl font-black bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-2xl py-3 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100"
                        placeholder="••••"
                      />
                      {validationError && (
                        <div className="p-2.5 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/40 text-rose-600 text-xs font-bold rounded-xl flex items-center gap-2">
                          <AlertCircle className="w-4 h-4 shrink-0" />
                          <span>{validationError}</span>
                        </div>
                      )}
                      <div className="flex gap-2 justify-end">
                        <button
                          type="button"
                          onClick={() => setStep(1)}
                          className="px-4 py-2 bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold rounded-xl cursor-pointer"
                        >
                          {isEn ? "Back" : "Geri"}
                        </button>
                        <button
                          type="submit"
                          disabled={pinConfirm.length !== 4}
                          className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black rounded-xl disabled:opacity-50 cursor-pointer"
                        >
                          {isEn ? "Recovery Question" : "Kurtarma Sorusu"}
                        </button>
                      </div>
                    </form>
                  )}

                  {step === 3 && (
                    <form onSubmit={handleRecoverySave} className="space-y-3">
                      <select
                        value={recoveryQuestion}
                        onChange={(e) => setRecoveryQuestion(e.target.value)}
                        className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-2xl py-2.5 px-3.5 text-xs font-bold text-slate-800 dark:text-slate-100 cursor-pointer"
                      >
                        <option value="İlkokul öğretmeninizin adı nedir?">
                          {isEn ? "What is your elementary school teacher's name?" : "İlkokul öğretmeninizin adı nedir?"}
                        </option>
                        <option value="En sevdiğiniz evcil hayvanın adı nedir?">
                          {isEn ? "What is your favorite pet's name?" : "En sevdiğiniz evcil hayvanın adı nedir?"}
                        </option>
                        <option value="Doğduğunuz şehir hangisidir?">
                          {isEn ? "What city were you born in?" : "Doğduğunuz şehir hangisidir?"}
                        </option>
                        <option value="İlk arabanızın markası nedir?">
                          {isEn ? "What was the make of your first car?" : "İlk arabanızın markası nedir?"}
                        </option>
                      </select>
                      <input
                        type="text"
                        maxLength={40}
                        value={recoveryAnswer}
                        onChange={(e) => setRecoveryAnswer(e.target.value)}
                        placeholder={isEn ? "Your secret answer..." : "Gizli yanıtınız..."}
                        className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-2xl py-2.5 px-3.5 text-xs font-bold text-slate-800 dark:text-slate-100"
                      />
                      {validationError && (
                        <div className="p-2.5 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/40 text-rose-600 text-xs font-bold rounded-xl flex items-center gap-2">
                          <AlertCircle className="w-4 h-4 shrink-0" />
                          <span>{validationError}</span>
                        </div>
                      )}
                      <div className="flex gap-2 justify-end">
                        <button
                          type="button"
                          onClick={() => setStep(2)}
                          className="px-4 py-2 bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold rounded-xl cursor-pointer"
                        >
                          {isEn ? "Back" : "Geri"}
                        </button>
                        <button
                          type="submit"
                          disabled={!recoveryAnswer.trim()}
                          className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black rounded-xl disabled:opacity-50 cursor-pointer"
                        >
                          {isEn ? "Save & Enable" : "Kaydet & Başlat"}
                        </button>
                      </div>
                    </form>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="p-4 bg-slate-50 dark:bg-slate-900/80 rounded-2xl border border-slate-200/80 dark:border-slate-800 flex gap-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed font-medium">
            <HelpCircle className="w-4 h-4 mt-0.5 shrink-0 text-indigo-500" />
            <span>
              {isEn
                ? "After 5 wrong attempts the lock pauses for 30 seconds. If you forget your PIN, you can reset it using your recovery question."
                : "Şifre 5 kez yanlış girildiğinde sistem 30 saniye beklemeye geçer. Unutursan kurtarma sorusuyla kilidi sıfırlayabilirsin."}
            </span>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* FOCUSED SUB-VIEW: BULUT EŞİTLEME                              */}
      {/* ============================================================ */}
      {currentView === "cloud_sync" && (
        <div className="bg-gradient-to-br from-sky-600 via-indigo-600 to-sky-800 rounded-3xl p-6 text-white shadow-lg space-y-5">
          <div className="space-y-1.5">
            <span className="text-[10px] font-black uppercase tracking-widest text-sky-200 flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5" />
              FIREBASE FIRESTORE
            </span>
            <h3 className="text-lg font-black">{isEn ? "Real-time Cloud Sync" : "Anlık Bulut Senkronizasyonu"}</h3>
            <p className="text-xs text-sky-100/90 font-medium leading-relaxed">
              {isEn
                ? "Your debts, income, expenses, and installment plans are backed up to the 256-bit encrypted cloud in one tap."
                : "Borç, gelir, harcama ve taksit planların 256-bit şifreli buluta tek dokunuşla aktarılır."}
            </p>
          </div>

          <button
            type="button"
            onClick={handleRunCloudSyncNow}
            disabled={isCloudSyncing}
            className={`w-full py-3.5 rounded-2xl font-black text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 active:scale-[0.98] ${
              !isPremium
                ? "bg-amber-400 hover:bg-amber-300 text-slate-950"
                : "bg-white hover:bg-slate-100 text-sky-700"
            }`}
          >
            {!isPremium ? (
              <>
                <Lock className="w-4 h-4 text-slate-950" />
                <span>{isEn ? "Upgrade to PRO & Sync" : "PRO'ya Yükselt & Eşitle"}</span>
              </>
            ) : (
              <>
                <RefreshCw className={`w-4 h-4 ${isCloudSyncing ? "animate-spin" : ""}`} />
                <span>{isCloudSyncing ? (isEn ? "Syncing..." : "Senkronize Ediliyor...") : (isEn ? "Sync to Cloud Now" : "Şimdi Buluta Eşitle")}</span>
              </>
            )}
          </button>

          {isCloudSyncing && (
            <div className="p-3.5 bg-black/25 rounded-2xl space-y-2 border border-white/10">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="truncate">{syncStatusStep}</span>
                <span>{syncProgress}%</span>
              </div>
              <div className="w-full h-2 bg-white/20 rounded-full overflow-hidden">
                <div className="h-full bg-emerald-400 transition-all duration-300 rounded-full" style={{ width: `${syncProgress}%` }} />
              </div>
            </div>
          )}

          <div className="flex items-center justify-between text-xs text-sky-100/85 pt-3 border-t border-white/15">
            <span>{isEn ? "Last:" : "Son:"} <strong className="text-white">{lastSyncTime}</strong></span>
            <span className="flex items-center gap-1 font-bold">
              <ShieldCheck className="w-4 h-4 text-emerald-300" />
              SSL/TLS
            </span>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* FOCUSED SUB-VIEW: YEDEK DOSYA ADI                             */}
      {/* ============================================================ */}
      {currentView === "backup_name" && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 space-y-4 shadow-xs">
          <div className="space-y-2">
            <label className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
              {isEn ? "File Name (.json)" : "Dosya Adı (.json)"}
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={customBackupName}
                onChange={(e) => setCustomBackupName(e.target.value)}
                placeholder={isEn ? "butcem_pro_backup" : "butcem_pro_yedek"}
                className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl text-sm font-bold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500 font-mono"
              />
              <span className="text-xs font-mono font-black text-slate-400 shrink-0">.json</span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setCustomBackupName(`${isEn ? "butcem_backup" : "butcem_yedek"}_${new Date().toISOString().slice(0, 10)}`)}
              className="px-3.5 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
            >
              <Calendar className="w-3.5 h-3.5 text-sky-500" /> {isEn ? "Today's Date" : "Bugünün Tarihi"}
            </button>
            <button
              type="button"
              onClick={() => setCustomBackupName(isEn ? "butcem_pro_full_backup" : "butcem_pro_tam_yedek")}
              className="px-3.5 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold transition cursor-pointer"
            >
              {isEn ? "Bütçem Pro Full Backup" : "Bütçem Pro Tam Yedek"}
            </button>
          </div>

          <div className="p-3.5 bg-amber-50 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-900/40 rounded-2xl flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <p className="text-xs text-amber-800 dark:text-amber-300 font-medium leading-relaxed">
              {isEn
                ? "Restoring overwrites your current data. We recommend exporting a fresh backup first."
                : "Geri yükleme mevcut verilerin üzerine yazar. Öncesinde güncel yedeğini almanı öneririz."}
            </p>
          </div>
        </div>
      )}

      {/* Onay Pop-Up Modalı (Hesap ve Veri Silme) */}
      {isDeleteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 border border-rose-500/40 rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-4 text-center">
            <div className="w-16 h-16 rounded-full bg-rose-500/15 text-rose-500 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-8 h-8 animate-bounce" />
            </div>
            
            <div className="space-y-2">
              <h3 className="text-lg font-black text-slate-900 dark:text-white">
                {isEn ? "Delete Your Account & All Data?" : "Hesabınızı ve Verilerinizi Silmek İstiyor Musunuz?"}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed font-medium">
                {isEn ? (
                  <>
                    This action is <strong className="text-rose-600 dark:text-rose-400 font-black">IRREVERSIBLE</strong>. Your cloud data under{" "}
                    <code className="bg-slate-100 dark:bg-slate-800 px-1 py-0.5 rounded text-[11px] font-mono text-rose-500">kullanicilar/{currentUser || "userId"}</code>,{" "}
                    your Firebase Auth account, and all debts, income, expenses, installments, and settings will be permanently deleted.
                  </>
                ) : (
                  <>
                    Bu işlem <strong className="text-rose-600 dark:text-rose-400 font-black">GERİ ALINAMAZ</strong>. Firebase RTDB üzerindeki{" "}
                    <code className="bg-slate-100 dark:bg-slate-800 px-1 py-0.5 rounded text-[11px] font-mono text-rose-500">kullanicilar/{currentUser || "userId"}</code>{" "}
                    verileriniz, Firebase Auth kullanıcı kaydınız, tüm borç, gelir, gider, taksit ve ayar kayıtlarınız kalıcı olarak silinecektir.
                  </>
                )}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-3">
              <button
                type="button"
                disabled={isDeletingAccount}
                onClick={() => setIsDeleteModalOpen(false)}
                className="w-full py-3 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-2xl text-xs font-black transition active:scale-95 cursor-pointer disabled:opacity-50"
              >
                {isEn ? "Cancel" : "Vazgeç"}
              </button>
              
              <button
                type="button"
                disabled={isDeletingAccount}
                onClick={async () => {
                  setIsDeletingAccount(true);
                  try {
                    if (onDeleteAccount) {
                      await onDeleteAccount();
                    }
                    setIsDeleteModalOpen(false);
                  } catch (err: any) {
                    console.error("Hesap silme hatası:", err);
                    onSuccessToast(isEn ? `Error: ${err?.message || "Could not delete account."}` : `Hata: ${err?.message || "Hesap silinemedi."}`);
                  } finally {
                    setIsDeletingAccount(false);
                  }
                }}
                className="w-full py-3 bg-rose-600 hover:bg-rose-700 text-white rounded-2xl text-xs font-black transition active:scale-95 shadow-lg shadow-rose-600/30 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isDeletingAccount ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>{isEn ? "Deleting..." : "Siliniyor..."}</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-4 h-4" />
                    <span>{isEn ? "Yes, Delete Permanently" : "Evet, Kalıcı Olarak Sil"}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
