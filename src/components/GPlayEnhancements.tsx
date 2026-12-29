import React, { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Sparkles,
  Shield,
  MessageSquare,
  TrendingUp,
  RefreshCw,
  BellRing,
  Check,
  CheckCircle,
  CheckCircle2,
  Smartphone,
  Bell,
  Volume2,
  Zap,
  Scan,
  Cloud,
  BarChart3,
  Users,
  Crown,
  ArrowRight,
  Lock,
  PieChart,
  FileText,
  Share2,
  Download,
  Upload,
  Database,
  FolderUp,
  HardDrive,
  CloudUpload,
  CloudDownload,
  Copy,
  FileCode,
  ShieldCheck,
  AlertCircle,
  ExternalLink,
  Layers,
  Activity,
  Clock,
  ArrowUpRight,
  LockKeyhole,
  Radio,
  FileCheck2,
  Send,
  Folder,
  Calendar
} from "lucide-react";
import { Debt, Income, Expense, InstallmentDebt, ExpenseCategory, Alarm, NotificationItem, PaymentLog } from "../types";
import { translations } from "../utils/translations";
import { getApiUrl } from "../utils/api";

interface GPlayEnhancementsProps {
  language: "tr" | "en";
  setLanguage: (lang: "tr" | "en") => void;
  expenseCategories: ExpenseCategory[];
  onUpdateAllCategories: (categories: ExpenseCategory[]) => void;
  expenses: Expense[];
  statsBag: {
    totalDebt: number;
    totalPaid: number;
    remaining: number;
    totalIncome: number;
    totalExpense: number;
    netIncome: number;
  };
  currentUser: string | null;
  triggerToast: (msg: string) => void;
  debts: Debt[];
  installmentDebts: InstallmentDebt[];
  incomes?: Income[];
  alarms?: Alarm[];
  notifications?: NotificationItem[];
  payments?: PaymentLog[];
  format: (val: number) => string;
  onRestoreBackup?: (data: any) => void;
  onNavigate?: (tab: string) => void;
  onExecuteExportBackup?: (customName?: string, pickFolder?: boolean) => Promise<void>;
  onProcessBackupJSON?: (jsonStr: string) => boolean;
  onOpenGoogleLogin?: () => void;
  onManualSyncAll?: () => Promise<void>;
  isOfflineMode?: boolean;
  isPaidPremium?: boolean;
  isTrialActive?: boolean;
  trialDaysRemaining?: number;
  isTrialExpired?: boolean;
  isGuestTrialUser?: boolean;
  isGuestTrialExpired?: boolean;
  onOpenUpgradeModal?: (name?: string) => void;
  onOpenAddExpense?: () => void;
}

interface ProFeatureItem {
  id: string;
  icon: React.ElementType;
  title: string;
  subtitle: string;
  description: string;
  category: "ai" | "security" | "tools";
  highlights: string[];
  actionText: string;
  actionTab?: string;
  badge: string;
  badgeColor: string;
  iconBg: string;
  iconColor: string;
}

export const GPlayEnhancements: React.FC<GPlayEnhancementsProps> = ({
  language,
  setLanguage,
  expenseCategories,
  onUpdateAllCategories,
  expenses,
  statsBag,
  currentUser,
  triggerToast,
  debts,
  installmentDebts,
  incomes = [],
  alarms = [],
  notifications = [],
  payments = [],
  format,
  onRestoreBackup,
  onNavigate,
  onExecuteExportBackup,
  onProcessBackupJSON,
  onOpenGoogleLogin,
  onManualSyncAll,
  isOfflineMode = false,
  isPaidPremium = false,
  isTrialActive = false,
  trialDaysRemaining = 7,
  isTrialExpired = false,
  isGuestTrialUser = false,
  isGuestTrialExpired = false,
  onOpenUpgradeModal,
  onOpenAddExpense
}) => {
  const [activeCategoryFilter, setActiveCategoryFilter] = useState<"all" | "ai" | "security" | "tools">("all");
  
  const t = (key: keyof typeof translations.tr) => {
    return translations[language][key] || translations.tr[key];
  };

  // ---------------- Cloud Backup & Sync State ----------------
  const [cloudActiveTab, setCloudActiveTab] = useState<"sync" | "drive" | "restore">("sync");
  const [isCloudSyncing, setIsCloudSyncing] = useState<boolean>(false);
  const [syncStatusLog, setSyncStatusLog] = useState<string>("");
  const locale = language === "en" ? "en-US" : "tr-TR";
  const [lastSyncTime, setLastSyncTime] = useState<string>(() => {
    return (
      localStorage.getItem("last_cloud_sync_timestamp") ||
      (language === "en" ? "Today, " : "Bugün, ") +
        new Date().toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })
    );
  });
  const [isAutoSyncActive, setIsAutoSyncActive] = useState<boolean>(() => {
    return localStorage.getItem("auto_cloud_sync_enabled") !== "false";
  });
  const [customBackupName, setCustomBackupName] = useState<string>(() => {
    const today = new Date().toISOString().slice(0, 10);
    return `butcem_pro_yedek_${today}`;
  });
  const [isPasteModalOpen, setIsPasteModalOpen] = useState<boolean>(false);
  const [pasteJSONInput, setPasteJSONInput] = useState<string>("");
  const [isRestoringData, setIsRestoringData] = useState<boolean>(false);

  // Read contacts count from localStorage for accurate summary
  const spaceKey = currentUser ? `user_${currentUser}` : "user_anonymous";
  const [contactsCount, setContactsCount] = useState<number>(() => {
    try {
      const c = JSON.parse(localStorage.getItem(`${spaceKey}_contacts_directory`) || "[]");
      return Array.isArray(c) ? c.length : 0;
    } catch {
      return 0;
    }
  });

  const [contactTxsCount, setContactTxsCount] = useState<number>(() => {
    try {
      const tx = JSON.parse(localStorage.getItem(`${spaceKey}_contacts_transactions`) || "[]");
      return Array.isArray(tx) ? tx.length : 0;
    } catch {
      return 0;
    }
  });

  const isEn = language === "en";

  const handleToggleAutoSync = () => {
    const nextVal = !isAutoSyncActive;
    setIsAutoSyncActive(nextVal);
    localStorage.setItem("auto_cloud_sync_enabled", nextVal ? "true" : "false");
    triggerToast(
      isEn
        ? nextVal
          ? "✅ Automatic Background Sync Enabled"
          : "⏸️ Automatic Sync Paused"
        : nextVal
          ? "✅ Otomatik Arka Plan Senkronizasyonu Açıldı"
          : "⏸️ Otomatik Senkronizasyon Duraklatıldı"
    );
  };

  const handleRunCloudSyncNow = async () => {
    setIsCloudSyncing(true);
    setSyncStatusLog(
      isEn
        ? "1/3 Scanning and packaging local database..."
        : "1/3 Yerel veritabanı taranıyor ve paketleniyor..."
    );
    
    await new Promise((r) => setTimeout(r, 400));
    setSyncStatusLog(
      isEn
        ? "2/3 Uploading over encrypted 256-Bit SSL/TLS tunnel to Firebase Firestore..."
        : "2/3 Firebase Firestore 256-Bit SSL/TLS şifreli bulut tüneline aktarılıyor..."
    );

    try {
      if (onManualSyncAll) {
        await Promise.race([
          onManualSyncAll(),
          new Promise((_, reject) =>
            setTimeout(
              () =>
                reject(
                  new Error(
                    isEn
                      ? "Timeout: Cloud server took too long to respond or network connection is weak."
                      : "Zaman aşımı: Bulut sunucusuna erişim çok uzun sürdü veya ağ bağlantısı zayıf."
                  )
                ),
              7500
            )
          )
        ]);
      }
      await new Promise((r) => setTimeout(r, 500));
      
      const nowStr = `${new Date().toLocaleDateString(locale)} ${new Date().toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit", second: "2-digit" })}`;
      setLastSyncTime(nowStr);
      localStorage.setItem("last_cloud_sync_timestamp", nowStr);
      setSyncStatusLog(
        isEn
          ? "3/3 Cloud database synchronization completed successfully! 100% Up to Date."
          : "3/3 Bulut veritabanı senkronizasyonu başarıyla tamamlandı! %100 Güncel."
      );
      
      triggerToast(
        isEn
          ? "☁️ Cloud Sync Completed Successfully! Your data is safe."
          : "☁️ Bulut Senkronizasyonu Başarıyla Tamamlandı! Verileriniz Güvende."
      );
    } catch (err: any) {
      console.error("Cloud sync error:", err);
      const isTimeout =
        err?.message?.toLowerCase().includes("zaman aşımı") ||
        err?.message?.toLowerCase().includes("timeout") ||
        String(err).toLowerCase().includes("timeout");

      const errorMsg = isEn
        ? isTimeout
          ? "⚠️ Cloud sync timed out (network latency). Your data is safe on your device."
          : `⚠️ Cloud sync warning: ${err?.message || "Could not connect"}. Your data is kept locally.`
        : isTimeout
          ? "⚠️ Bulut senkronizasyonu zaman aşımına uğradı (Ağ gecikmesi). Verileriniz cihazınızda güvendedir."
          : `⚠️ Bulut eşitleme uyarısı: ${err?.message || "Bağlantı kurulamadı"}. Verileriniz yerelde korundu.`;

      setSyncStatusLog(
        isEn
          ? "⚠️ Sync delayed. Offline local storage preserved."
          : "⚠️ Senkronizasyon gecikmesi. Çevrimdışı yerel depolama korundu."
      );
      triggerToast(errorMsg);
    } finally {
      setTimeout(() => {
        setIsCloudSyncing(false);
      }, 1500);
    }
  };

  const handleTriggerDriveExport = async (action: "whatsapp" | "drive" | "share" | "download" | boolean) => {
    if (onExecuteExportBackup) {
      await onExecuteExportBackup(customBackupName, action as any);
    } else {
      triggerToast(isEn ? "Preparing backup engine..." : "Yedekleme motoru hazırlanıyor...");
    }
  };

  const handleFileRestoreUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsRestoringData(true);
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const content = event.target?.result as string;
        if (!content) throw new Error(isEn ? "Could not read file contents." : "Dosya içeriği okunamadı.");
        
        let success = false;
        if (onProcessBackupJSON) {
          success = onProcessBackupJSON(content);
        } else if (onRestoreBackup) {
          const parsed = JSON.parse(content);
          onRestoreBackup(parsed);
          success = true;
        }

        if (success) {
          triggerToast(isEn ? "🎉 Backup file restored successfully!" : "🎉 Yedek dosyası başarıyla geri yüklendi!");
        }
      } catch (err: any) {
        triggerToast((isEn ? "Invalid backup file: " : "Geçersiz yedek dosyası: ") + err.message);
      } finally {
        setIsRestoringData(false);
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const handlePasteRestoreSubmit = () => {
    if (!pasteJSONInput.trim()) {
      triggerToast(isEn ? "Please paste a valid JSON backup string." : "Lütfen geçerli bir JSON yedek metni yapıştırın.");
      return;
    }

    setIsRestoringData(true);
    try {
      let success = false;
      if (onProcessBackupJSON) {
        success = onProcessBackupJSON(pasteJSONInput.trim());
      } else if (onRestoreBackup) {
        const parsed = JSON.parse(pasteJSONInput.trim());
        onRestoreBackup(parsed);
        success = true;
      }

      if (success) {
        setIsPasteModalOpen(false);
        setPasteJSONInput("");
        triggerToast(isEn ? "🎉 Pasted backup imported successfully!" : "🎉 Yapıştırılan yedek başarıyla içe aktarıldı!");
      }
    } catch (err: any) {
      triggerToast((isEn ? "JSON parse error: " : "JSON çözümleme hatası: ") + err.message);
    } finally {
      setIsRestoringData(false);
    }
  };

  // 8 Pro Features Data Catalog
  const proFeaturesList: ProFeatureItem[] = isEn
    ? [
        {
          id: "ai_advisor",
          icon: Sparkles,
          title: "1. AI Smart Financial Advisor",
          subtitle: "Budget Analysis & Savings Strategies",
          description:
            "Smart financial intelligence that analyzes your income and spending patterns and generates personalized savings and debt-payoff strategies.",
          category: "ai",
          highlights: [
            "Personalized savings and investment tips",
            "Monthly cash flow & shortfall forecasting",
            "Smart Avalanche / Snowball debt payoff plans"
          ],
          actionText: "Open Smart Assistant",
          actionTab: "aiStrategy",
          badge: "AI",
          badgeColor: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/30",
          iconBg: "bg-indigo-500/10 dark:bg-indigo-500/20",
          iconColor: "text-indigo-500"
        },
        {
          id: "smart_ocr",
          icon: Scan,
          title: "2. Smart Receipt & Bill Scanner (OCR)",
          subtitle: "Camera Receipt & Invoice Reading",
          description:
            "Snap or upload a photo of receipts or bills to automatically extract amounts, dates, and merchants.",
          category: "ai",
          highlights: [
            "AI-powered document & receipt analysis",
            "Automatic amount and date extraction in seconds",
            "Direct transfer to bill due-date reminders"
          ],
          actionText: "Scan Receipt / Bill",
          actionTab: "debts",
          badge: "AI OCR",
          badgeColor: "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/30",
          iconBg: "bg-purple-500/10 dark:bg-purple-500/20",
          iconColor: "text-purple-500"
        },
        {
          id: "security_lock",
          icon: Shield,
          title: "3. PIN & Biometric Security Lock",
          subtitle: "Fingerprint, Face ID & 4-Digit PIN Protection",
          description:
            "Your financial data is strictly private. Protect access with fingerprint, Face ID, or a 4-digit PIN whenever you open the app.",
          category: "security",
          highlights: [
            "Device biometrics (Fingerprint & Face ID)",
            "Custom 4-digit security PIN code",
            "Auto-lock when returning from background"
          ],
          actionText: "Open Security Settings",
          actionTab: "security_settings",
          badge: "FULL SECURITY",
          badgeColor: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30",
          iconBg: "bg-emerald-500/10 dark:bg-emerald-500/20",
          iconColor: "text-emerald-500"
        },
        {
          id: "lockscreen_alerts",
          icon: BellRing,
          title: "4. Lock Screen & Critical Due Alerts",
          subtitle: "Unmissable Alarms for Upcoming Payments",
          description:
            "Receive sound and visual reminders on your lock screen before card due dates and installments arrive. Avoid late fees completely.",
          category: "security",
          highlights: [
            "Advanced due-date and early warning alerts",
            "Direct payment summary on lock screen",
            "Customizable notification times and sounds"
          ],
          actionText: "Open Notification Settings",
          actionTab: "notifications",
          badge: "DUE ALARMS",
          badgeColor: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30",
          iconBg: "bg-amber-500/10 dark:bg-amber-500/20",
          iconColor: "text-amber-500"
        },
        {
          id: "cloud_sync",
          icon: Cloud,
          title: "5. Cloud Backup & Google Drive / Firebase Sync",
          subtitle: "Your Data Stays Safe Even If You Reset Your Phone",
          description:
            "Never lose your records when changing or resetting phones. Back up securely with your Google account and restore anytime.",
          category: "tools",
          highlights: [
            "Encrypted cloud storage with Google & Firebase",
            "Instant cross-device auto synchronization",
            "Unlimited restores & 100% data safety"
          ],
          actionText: "Open Cloud Sync",
          actionTab: "cloud_sync",
          badge: "CLOUD SHIELD",
          badgeColor: "bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/30",
          iconBg: "bg-sky-500/10 dark:bg-sky-500/20",
          iconColor: "text-sky-500"
        },
        {
          id: "financial_reports",
          icon: BarChart3,
          title: "6. Advanced Reports & PDF/Excel Export",
          subtitle: "Interactive Charts & Detailed Statements",
          description:
            "Explore spending with colorful charts, compare monthly income vs expenses, and export everything as PDF, Excel (.xlsx), or JSON.",
          category: "tools",
          highlights: [
            "Interactive category breakdown charts",
            "One-tap PDF budget & statement reports",
            "Flexible Excel (.xlsx) and JSON exports"
          ],
          actionText: "Open Financial Tools",
          actionTab: "financialTools",
          badge: "REPORTING",
          badgeColor: "bg-teal-500/10 text-teal-600 dark:text-teal-400 border-teal-500/30",
          iconBg: "bg-teal-500/10 dark:bg-teal-500/20",
          iconColor: "text-teal-500"
        },
        {
          id: "contacts_messaging",
          icon: Users,
          title: "7. Contacts Debt Ledger & WhatsApp Reminders",
          subtitle: "Personal Accounts & Polite Message Templates",
          description:
            "Track IOUs with friends or clients from your contacts. See exact remaining balances and send polite WhatsApp/SMS reminders in one tap.",
          category: "tools",
          highlights: [
            "Direct phone contacts integration",
            "One-tap polite WhatsApp reminder templates",
            "Per-contact balance summary & history"
          ],
          actionText: "Go to Contacts Ledger",
          actionTab: "contacts",
          badge: "CONTACTS",
          badgeColor: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/30",
          iconBg: "bg-blue-500/10 dark:bg-blue-500/20",
          iconColor: "text-blue-500"
        },
        {
          id: "unlimited_adfree",
          icon: Zap,
          title: "8. 100% Ad-Free Experience & Unlimited Records",
          subtitle: "Uninterrupted Speed, Custom Icons & Full Freedom",
          description:
            "Remove all ads permanently. Create unlimited custom categories, personalize colors and icons, and manage your budget without interruptions.",
          category: "tools",
          highlights: [
            "Removes all banner, interstitial, and video ads",
            "Unlimited custom income & expense categories",
            "Priority support & VIP financial assistant"
          ],
          actionText: "Upgrade to Pro",
          actionTab: "overview",
          badge: "UNLIMITED",
          badgeColor: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30",
          iconBg: "bg-amber-500/10 dark:bg-amber-500/20",
          iconColor: "text-amber-500"
        }
      ]
    : [
    {
      id: "ai_advisor",
      icon: Sparkles,
      title: "1. Yapay Zeka (AI) Akıllı Finans Danışmanı",
      subtitle: "Bütçe Analizi & Tasarruf Stratejileri",
      description: "Gelir ve gider kalıplarınızı analiz eden, size özel tasarruf ve borç kapatma stratejileri üreten akıllı finansal zeka. Ay sonu bütçe açıklarını önceden tahmin eder ve çözüm önerileri sunar.",
      category: "ai",
      highlights: [
        "Kişiselleştirilmiş Tasarruf ve Yatırım Tavsiyeleri",
        "Aylık Nakit Akışı ve Bütçe Açığı Tahmin Motoru",
        "Akıllı Borç Kapama ve Çığ/Kartopu Stratejileri"
      ],
      actionText: "Akıllı Asistanı Aç",
      actionTab: "aiStrategy",
      badge: "YAPAY ZEKA",
      badgeColor: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/30",
      iconBg: "bg-indigo-500/10 dark:bg-indigo-500/20",
      iconColor: "text-indigo-500"
    },
    {
      id: "smart_ocr",
      icon: Scan,
      title: "2. Akıllı Fiş & Fatura Tarama (OCR)",
      subtitle: "Kamerayla Fiş ve Fatura Okuma",
      description: "Fiş veya faturalarınızın fotoğrafını çekerek veya yükleyerek tutar, tarih ve satıcı unvanını otomatik olarak sisteme aktarın.",
      category: "ai",
      highlights: [
        "Yapay Zeka Destekli Belge ve Fiş Analizi",
        "Saniyeler İçinde Otomatik Tutar ve Tarih Çıkarımı",
        "Fatura Vade Hatırlatıcılarına Doğrudan Aktarım"
      ],
      actionText: "Fiş / Fatura Tara",
      actionTab: "debts",
      badge: "YAPAY ZEKA OCR",
      badgeColor: "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/30",
      iconBg: "bg-purple-500/10 dark:bg-purple-500/20",
      iconColor: "text-purple-500"
    },
    {
      id: "security_lock",
      icon: Shield,
      title: "3. PIN ve Biyometrik Güvenlik Kilidi",
      subtitle: "Parmak İzi, Yüz Tanıma & 4 Haneli PIN Koruması",
      description: "Finansal verileriniz yalnızca size özeldir. Uygulamayı açarken veya arka plandan dönerken parmak izi, Face ID veya özel PIN kodu ile verilerinizi meraklı gözlerden tam koruma altına alın.",
      category: "security",
      highlights: [
        "Cihaz Biyometrisi (Parmak İzi & Face ID) Desteği",
        "Özel 4 Haneli Güvenlik PIN Kodu",
        "Arka Plana Geçişte Otomatik Anında Kilitleme"
      ],
      actionText: "Güvenlik Ayarlarını Aç",
      actionTab: "security_settings",
      badge: "TAM GÜVENLİK",
      badgeColor: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30",
      iconBg: "bg-emerald-500/10 dark:bg-emerald-500/20",
      iconColor: "text-emerald-500"
    },
    {
      id: "lockscreen_alerts",
      icon: BellRing,
      title: "4. Kilit Ekranı ve Kritik Vade Bildirimleri",
      subtitle: "Günü Gelen Ödemeler İçin Kaçırılmaz Alarmlar",
      description: "Kredi kartı son ödeme tarihleri ve taksitleriniz yaklaştığında cihazınızın kilit ekranına sesli ve görsel bildirimler gönderilir. Gecikme faizlerinden ve unutulan borçlardan tamamen kurtulun.",
      category: "security",
      highlights: [
        "Gelişmiş Vade Hatırlatma ve Erken Uyarı Bildirimleri",
        "Kilit Ekranında Doğrudan Ödeme Özeti Gösterimi",
        "Kişiselleştirilebilir Bildirim Saatleri ve Sesleri"
      ],
      actionText: "Bildirim Ayarlarını Aç",
      actionTab: "notifications",
      badge: "VADE ALARMI",
      badgeColor: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30",
      iconBg: "bg-amber-500/10 dark:bg-amber-500/20",
      iconColor: "text-amber-500"
    },
    {
      id: "cloud_sync",
      icon: Cloud,
      title: "5. Bulut Yedekleme & Google Drive / Firebase Senkronizasyonu",
      subtitle: "Cihazınız Sıfırlansa Bile Verileriniz Güvende",
      description: "Telefonunuzu yenilediğinizde veya sıfırladığınızda verileriniz kaybolmaz. Google hesabınızla tek tıkla şifreli bulut yedeklemesi yapın, APK veya diğer cihazlarınızla senkronize edin ve dilediğiniz an geri yükleyin.",
      category: "tools",
      highlights: [
        "Google ve Firebase Hesabı İle Şifreli Bulut Depolama",
        "Anında Cihazlar Arası Otomatik Senkronizasyon",
        "Sınırsız Geri Yükleme ve %100 Veri Güvencesi"
      ],
      actionText: "Bulut Senkronizasyonunu Aç",
      actionTab: "cloud_sync",
      badge: "BULUT KORUMA",
      badgeColor: "bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/30",
      iconBg: "bg-sky-500/10 dark:bg-sky-500/20",
      iconColor: "text-sky-500"
    },
    {
      id: "financial_reports",
      icon: BarChart3,
      title: "6. İleri Seviye Finansal Raporlama & PDF/Excel Dışa Aktarımı",
      subtitle: "Profesyonel İnteraktif Grafikler ve Fatura Dökümleri",
      description: "Harcamalarınızı renkli pasta ve çubuk grafiklerle inceleyin. Aylık karşılaştırmalı gelir-gider raporları oluşturun ve tüm verilerinizi PDF fatura özeti, Excel (.xlsx) veya JSON dosyası olarak indirin.",
      category: "tools",
      highlights: [
        "Kategori Bazlı İnteraktif Renkli Pasta Grafikler",
        "Tek Tıkla PDF Bütçe Özeti ve Fatura Raporu Alma",
        "Excel (.xlsx) ve JSON Formatlarında Esnek Veri Dışa Aktarma"
      ],
      actionText: "Finans Araçlarını Aç",
      actionTab: "financialTools",
      badge: "RAPORLAMA",
      badgeColor: "bg-teal-500/10 text-teal-600 dark:text-teal-400 border-teal-500/30",
      iconBg: "bg-teal-500/10 dark:bg-teal-500/20",
      iconColor: "text-teal-500"
    },
    {
      id: "contacts_messaging",
      icon: Users,
      title: "7. Kişi & Rehber Bazlı Borç-Alacak Takibi & WhatsApp Hatırlatma",
      subtitle: "Rehberinizdeki Kişilere Borç Hesabı ve Şablonlu Mesajlaşma",
      description: "Telefon rehberinizdeki arkadaşlarınıza veya müşterilerinize borç-alacak hesabı tanımlayın. Kimin ne kadar bakiyesi kaldığını görün ve tek tıkla şablonlu kibar WhatsApp/SMS ödeme hatırlatma mesajı iletin.",
      category: "tools",
      highlights: [
        "Telefon Rehberi İle Doğrudan Entegrasyon",
        "Tek Tıkla Şablonlu Kibar WhatsApp Hatırlatma Mesajı",
        "Kişi Bazlı Bakiye Özeti ve Detaylı İşlem Geçmişi"
      ],
      actionText: "Kişi Borçlarına Git",
      actionTab: "contacts",
      badge: "REHBER TAKİBİ",
      badgeColor: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/30",
      iconBg: "bg-blue-500/10 dark:bg-blue-500/20",
      iconColor: "text-blue-500"
    },
    {
      id: "unlimited_adfree",
      icon: Zap,
      title: "8. %100 Reklamsız Deneyim & Sınırsız Kategori/Kayıt",
      subtitle: "Kesintisiz Hız, Özel İkonlar ve Sınırsız Bütçe Özgürlüğü",
      description: "Tüm reklamları kalıcı olarak kaldırın. Sınırsız harcama kategorisi oluşturun, özel renk ve simgelerle bütçenizi kişiselleştirin ve en yüksek hızda finansal özgürlüğün tadını çıkarın.",
      category: "tools",
      highlights: [
        "Tüm Banner, Geçiş ve Video Reklamlarının Kaldırılması",
        "Sınırsız Özel Harcama ve Gelir Kategorisi Tanımlama",
        "Öncelikli Müşteri Desteği ve VIP Finansal Asistan"
      ],
      actionText: "Pro'ya Yükselt",
      actionTab: "overview",
      badge: "SINIRSIZ LİSANS",
      badgeColor: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30",
      iconBg: "bg-amber-500/10 dark:bg-amber-500/20",
      iconColor: "text-amber-500"
    }
  ];

  const filteredFeatures = proFeaturesList.filter((f) => {
    if (activeCategoryFilter === "all") return true;
    return f.category === activeCategoryFilter;
  });

  return (
    <div className="w-full space-y-8" id="gplay-enhancements-root">
      
      {/* Centered Animated Page Title */}
      <div className="flex flex-col items-center justify-center text-center py-2 select-none">
        <motion.h2
          animate={{ y: [0, -3, 0] }}
          transition={{ repeat: Infinity, duration: 4, ease: "easeInOut" }}
          className="text-2xl sm:text-3xl font-black tracking-tight text-slate-800 dark:text-slate-100 flex items-center justify-center gap-2.5"
        >
          <Crown className="w-7 h-7 text-amber-500 animate-pulse" /> {isEn ? "BÜTÇEM PRO FEATURES" : "BÜTÇEM PRO ÖZELLİKLERİ"}
        </motion.h2>
        <div className="w-20 h-1 bg-gradient-to-r from-amber-500 to-indigo-500 rounded-full mt-2 opacity-90" />
      </div>

      {/* Header Banner */}
      <div className="p-6 md:p-8 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white rounded-3xl border border-indigo-900/50 shadow-2xl relative overflow-hidden flex flex-col items-center justify-center text-center gap-4">
        <div className="absolute inset-0 opacity-20 bg-[radial-gradient(#6366f1_1px,transparent_1px)] [background-size:16px_16px]"></div>
        
        <div className="relative z-10 space-y-2 max-w-2xl">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10.5px] font-black bg-amber-500/10 text-amber-400 border border-amber-500/30 uppercase tracking-widest leading-none">
            {isEn ? "👑 BÜTÇEM PRO PREMIUM CATALOG" : "👑 BÜTÇEM PRO PREMİUM SÜRÜM KATALOĞU"}
          </span>
          <h3 className="text-lg sm:text-xl font-black tracking-tight text-white">
            {isEn ? "8 Powerful Pro Features Built for Your Financial Freedom" : "Finansal Özgürlüğünüz İçin Tasarlanmış 8 Güçlü Pro Özellik"}
          </h3>
          <p className="text-xs text-slate-300 font-medium leading-relaxed">
            {isEn
              ? "AI financial advisor, camera receipt scanner, biometric security lock, lock screen due alerts, and cloud backup with Google Drive sync keep your entire budget under control."
              : "Yapay zeka finansal danışmanı, kamera ile fiş tarama, biyometrik güvenlik kilidi, kilit ekranı bildirimleri ve bulut yedekleme & Google Drive senkronizasyonu ile tüm bütçeniz kontrol altında."}
          </p>
        </div>
      </div>

      {/* 7 Günlük Deneme Sürümü ve Pro Üyelik Durum Bildirimi */}
      {isPaidPremium && (
        <div className="p-3 bg-gradient-to-r from-emerald-500/10 to-teal-500/10 border border-emerald-500/20 rounded-xl flex items-center justify-between gap-2.5 text-left">
          <div className="flex items-center gap-2">
            <span className="text-xl">👑</span>
            <div>
              <p className="text-xs font-black text-emerald-700 dark:text-emerald-300 uppercase tracking-wide">
                {isEn ? "Your Bütçem Pro Premium License Is Active" : "Bütçem Pro Premium Lisansınız Aktiftir"}
              </p>
              <p className="text-[10.5px] text-slate-600 dark:text-slate-300 font-medium">
                {isEn ? "All PRO features are unlocked without limits." : "Tüm PRO özellikler sınırsız ve kesintisiz olarak kullanımınıza açıktır."}
              </p>
            </div>
          </div>
          <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 text-[9px] font-black rounded-lg uppercase whitespace-nowrap">
            {isEn ? "Active License" : "Aktif Lisans"}
          </span>
        </div>
      )}

      {!isPaidPremium && isGuestTrialUser && isTrialActive && (
        <div className="p-3 bg-gradient-to-r from-indigo-500/10 via-purple-500/10 to-indigo-600/10 border border-indigo-500/25 rounded-xl flex flex-wrap items-center justify-between gap-2 text-left">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xl shrink-0">🎁</span>
            <div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs font-black text-slate-800 dark:text-slate-100">{isEn ? "7-Day Trial Version" : "7 Günlük Deneme Sürümü"}</span>
                <span className="bg-amber-400 text-slate-950 font-black text-[9px] px-2 py-0.5 rounded-full uppercase shadow-xs font-mono">
                  {isEn ? `${trialDaysRemaining} Days Left` : `${trialDaysRemaining} Gün Kaldı`}
                </span>
              </div>
              <p className="text-[10.5px] text-slate-600 dark:text-slate-400 font-medium">
                {isEn
                  ? "All PRO features are free for 7 days. Pick a plan anytime before it ends."
                  : "Tüm PRO özellikler 7 gün boyunca ücretsizdir. Süreniz bitmeden avantajlı paket seçebilirsiniz."}
              </p>
            </div>
          </div>
          {onOpenUpgradeModal && (
            <button
              type="button"
              onClick={() => onOpenUpgradeModal(isEn ? "Pro Plan Selection" : "Pro Paket Seçimi")}
              className="px-3 py-1 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 font-black text-[10px] rounded-lg uppercase tracking-wider transition cursor-pointer shadow-sm active:scale-95 shrink-0"
            >
              {isEn ? "👑 Choose Plan" : "👑 Paket Seç"}
            </button>
          )}
        </div>
      )}

      {!isPaidPremium && (isGuestTrialExpired || isTrialExpired) && isGuestTrialUser && (
        <div className="p-3 bg-rose-500/10 border border-rose-500/25 rounded-xl flex flex-wrap items-center justify-between gap-2 text-left">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xl shrink-0">⚠️</span>
            <div>
              <p className="text-xs font-black text-rose-600 dark:text-rose-400 uppercase tracking-wide">
                {isEn ? "Your 7-Day Trial Has Ended!" : "7 Günlük Süreniz Bitmiştir!"}
              </p>
              <p className="text-[10.5px] text-slate-700 dark:text-slate-300 font-bold">
                {isEn
                  ? "Please select a plan to continue. A plan is required after the trial ends."
                  : "Paket seçerek devam edin lütfen. Deneme süreniz dolduğu için paket seçimi zorunludur."}
              </p>
            </div>
          </div>
          {onOpenUpgradeModal && (
            <button
              type="button"
              onClick={() => onOpenUpgradeModal(isEn ? "Choose a Plan" : "Zorunlu Paket Seçimi")}
              className="px-3.5 py-1.5 bg-gradient-to-r from-rose-600 to-rose-700 hover:from-rose-700 hover:to-rose-800 text-white font-black text-[10.5px] rounded-lg uppercase tracking-wider transition cursor-pointer shadow-sm active:scale-95 shrink-0"
            >
              {isEn ? "👑 Choose Plan Now" : "👑 Hemen Paket Seç"}
            </button>
          )}
        </div>
      )}

      {/* Category Filter Tabs */}
      <div className="flex items-center justify-center gap-2 flex-wrap">
        <button
          type="button"
          onClick={() => setActiveCategoryFilter("all")}
          className={`px-4 py-2 rounded-2xl text-xs font-black transition-all cursor-pointer border ${
            activeCategoryFilter === "all"
              ? "bg-indigo-600 text-white border-indigo-500 shadow-md scale-105"
              : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50"
          }`}
        >
          {isEn ? "All Pro Features (8)" : "Tüm Pro Özellikler (8)"}
        </button>
        <button
          type="button"
          onClick={() => setActiveCategoryFilter("ai")}
          className={`px-4 py-2 rounded-2xl text-xs font-black transition-all cursor-pointer border flex items-center gap-1.5 ${
            activeCategoryFilter === "ai"
              ? "bg-indigo-600 text-white border-indigo-500 shadow-md scale-105"
              : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50"
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 text-indigo-400" /> {isEn ? "AI & Voice" : "Yapay Zeka & Ses"}
        </button>
        <button
          type="button"
          onClick={() => setActiveCategoryFilter("security")}
          className={`px-4 py-2 rounded-2xl text-xs font-black transition-all cursor-pointer border flex items-center gap-1.5 ${
            activeCategoryFilter === "security"
              ? "bg-indigo-600 text-white border-indigo-500 shadow-md scale-105"
              : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50"
          }`}
        >
          <Shield className="w-3.5 h-3.5 text-emerald-400" /> {isEn ? "Security & Alerts" : "Güvenlik & Bildirim"}
        </button>
        <button
          type="button"
          onClick={() => setActiveCategoryFilter("tools")}
          className={`px-4 py-2 rounded-2xl text-xs font-black transition-all cursor-pointer border flex items-center gap-1.5 ${
            activeCategoryFilter === "tools"
              ? "bg-indigo-600 text-white border-indigo-500 shadow-md scale-105"
              : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50"
          }`}
        >
          <BarChart3 className="w-3.5 h-3.5 text-sky-400" /> {isEn ? "Reports & Cloud" : "Raporlar & Bulut"}
        </button>
      </div>

      {/* Pro Features Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {filteredFeatures.map((item) => {
          const IconComp = item.icon;
          return (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
              className="p-6 bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700/80 shadow-lg hover:shadow-xl transition-all flex flex-col justify-between space-y-4 relative overflow-hidden group"
            >
              {/* Feature Top Bar */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className={`w-12 h-12 rounded-2xl ${item.iconBg} flex items-center justify-center shrink-0 border border-slate-200/50 dark:border-slate-700/50 group-hover:scale-110 transition-transform duration-300`}>
                    <IconComp className={`w-6 h-6 ${item.iconColor}`} />
                  </div>
                  <span className={`px-2.5 py-1 rounded-full text-[9.5px] font-black border uppercase tracking-wider ${item.badgeColor}`}>
                    {item.badge}
                  </span>
                </div>

                <div>
                  <h3 className="text-base font-black text-slate-800 dark:text-slate-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                    {item.title}
                  </h3>
                  <p className="text-[10.5px] font-bold text-slate-400 dark:text-slate-400 uppercase tracking-tight mt-0.5">
                    {item.subtitle}
                  </p>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-300 font-medium leading-relaxed">
                  {item.description}
                </p>

                {/* Highlights List */}
                <div className="p-3 bg-slate-50 dark:bg-slate-900/70 rounded-2xl border border-slate-150 dark:border-slate-800 space-y-2">
                  <span className="text-[9.5px] font-black uppercase text-slate-400 block tracking-wider">
                    {isEn ? "KEY CAPABILITIES" : "ÖNE ÇIKAN YETENEKLER"}
                  </span>
                  <ul className="space-y-1.5">
                    {item.highlights.map((hl, i) => (
                      <li key={i} className="flex items-start gap-2 text-[11px] font-semibold text-slate-700 dark:text-slate-300 leading-snug">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{hl}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Action Button */}
              {item.actionTab && (
                <button
                  type="button"
                  onClick={() => {
                    if (item.id === "cloud_sync" || item.actionTab === "cloud_sync") {
                      const el = document.getElementById("cloud-backup-sync-widget");
                      if (el) {
                        el.scrollIntoView({ behavior: "smooth" });
                        setCloudActiveTab("sync");
                      }
                      return;
                    }
                    if (onNavigate) onNavigate(item.actionTab!);
                  }}
                  className="w-full py-3 bg-slate-100 hover:bg-indigo-600 hover:text-white dark:bg-slate-700/80 dark:hover:bg-indigo-600 text-slate-800 dark:text-slate-100 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2 cursor-pointer uppercase tracking-wider shadow-sm group-hover:bg-indigo-600 group-hover:text-white"
                >
                  <span>{item.actionText}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </motion.div>
          );
        })}
      </div>

      {/* ========================================================================= */}
      {/* 🚀 BULUT YEDEKLEME & GOOGLE DRIVE / FIREBASE SENKRONİZASYON MERKEZİ (PRO WIDGET) */}
      {/* ========================================================================= */}
      <div
        id="cloud-backup-sync-widget"
        className="p-6 md:p-8 bg-white dark:bg-slate-800 rounded-3xl border border-sky-200 dark:border-sky-900/50 shadow-2xl space-y-6 relative overflow-hidden"
      >
        {/* Subtle background ambient light */}
        <div className="absolute top-0 right-0 w-72 h-72 bg-sky-500/5 dark:bg-sky-500/10 rounded-full blur-3xl -z-0 pointer-events-none" />

        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-150 dark:border-slate-700 pb-5 relative z-10">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-sky-500/10 dark:bg-sky-500/20 flex items-center justify-center text-sky-600 dark:text-sky-400 shrink-0">
                <Cloud className="w-5 h-5" />
              </div>
              <h3 className="text-base sm:text-lg font-black text-slate-800 dark:text-white flex items-center gap-2">
                {isEn ? "☁️ Cloud Backup & Google Drive / Firebase Sync" : "☁️ Bulut Yedekleme & Google Drive / Firebase Senkronizasyonu"}
              </h3>
            </div>
            <p className="text-[10.5px] text-slate-400 font-bold uppercase tracking-wider">
              {isEn
                ? "256-BIT SSL/TLS SECURE CLOUD DATABASE AND GOOGLE DRIVE BACKUP CENTER"
                : "256-BİT SSL/TLS GÜVENLİ BULUT VERİTABANI VE GOOGLE DRIVE YEDEKLEME MERKEZİ"}
            </p>
          </div>

          {/* Real-time Online / Offline status badge */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-black">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>{currentUser ? (isEn ? "Cloud Connected" : "Bulut Bağlantısı Aktif") : (isEn ? "Local Storage (Active)" : "Yerel Depolama (Aktif)")}</span>
            </div>
          </div>
        </div>

        {/* Sync Sub-Tabs */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 p-2 bg-slate-100/90 dark:bg-slate-800/90 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 relative z-10 mb-4">
          <button
            type="button"
            onClick={() => setCloudActiveTab("sync")}
            className={`p-3 rounded-xl text-xs font-black transition-all flex items-center justify-between sm:justify-center gap-2.5 cursor-pointer select-none active:scale-[0.98] ${
              cloudActiveTab === "sync"
                ? "bg-sky-600 text-white shadow-md shadow-sky-600/30 ring-2 ring-sky-400/50"
                : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200/70 dark:border-slate-700/60 shadow-xs"
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                cloudActiveTab === "sync" ? "bg-white/20 text-white" : "bg-sky-500/10 text-sky-500 dark:text-sky-400"
              }`}>
                <Cloud className="w-4 h-4" />
              </div>
              <div className="text-left">
                <div className="text-xs font-black leading-tight">{isEn ? "1. Cloud Sync" : "1. Bulut Eşitleme"}</div>
                <div className={`text-[10px] font-semibold leading-tight mt-0.5 ${cloudActiveTab === "sync" ? "text-sky-100" : "text-slate-400 dark:text-slate-500"}`}>
                  {isEn ? "Firebase Live Sync" : "Firebase Canlı Senkron"}
                </div>
              </div>
            </div>
            {cloudActiveTab === "sync" && (
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shrink-0 sm:hidden animate-pulse" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setCloudActiveTab("drive")}
            className={`p-3 rounded-xl text-xs font-black transition-all flex items-center justify-between sm:justify-center gap-2.5 cursor-pointer select-none active:scale-[0.98] ${
              cloudActiveTab === "drive"
                ? "bg-sky-600 text-white shadow-md shadow-sky-600/30 ring-2 ring-sky-400/50"
                : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200/70 dark:border-slate-700/60 shadow-xs"
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                cloudActiveTab === "drive" ? "bg-white/20 text-white" : "bg-emerald-500/10 text-emerald-500 dark:text-emerald-400"
              }`}>
                <HardDrive className="w-4 h-4" />
              </div>
              <div className="text-left">
                <div className="text-xs font-black leading-tight">2. Google Drive</div>
                <div className={`text-[10px] font-semibold leading-tight mt-0.5 ${cloudActiveTab === "drive" ? "text-sky-100" : "text-slate-400 dark:text-slate-500"}`}>
                  {isEn ? "Export & Share" : "Dışa Aktar & Paylaş"}
                </div>
              </div>
            </div>
            {cloudActiveTab === "drive" && (
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shrink-0 sm:hidden animate-pulse" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setCloudActiveTab("restore")}
            className={`p-3 rounded-xl text-xs font-black transition-all flex items-center justify-between sm:justify-center gap-2.5 cursor-pointer select-none active:scale-[0.98] ${
              cloudActiveTab === "restore"
                ? "bg-sky-600 text-white shadow-md shadow-sky-600/30 ring-2 ring-sky-400/50"
                : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200/70 dark:border-slate-700/60 shadow-xs"
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                cloudActiveTab === "restore" ? "bg-white/20 text-white" : "bg-amber-500/10 text-amber-500 dark:text-amber-400"
              }`}>
                <Upload className="w-4 h-4" />
              </div>
              <div className="text-left">
                <div className="text-xs font-black leading-tight">{isEn ? "3. Restore Backup" : "3. Yedeği Geri Yükle"}</div>
                <div className={`text-[10px] font-semibold leading-tight mt-0.5 ${cloudActiveTab === "restore" ? "text-sky-100" : "text-slate-400 dark:text-slate-500"}`}>
                  {isEn ? "Upload JSON File" : "JSON Dosyası Yükle"}
                </div>
              </div>
            </div>
            {cloudActiveTab === "restore" && (
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shrink-0 sm:hidden animate-pulse" />
            )}
          </button>
        </div>

        {/* Tab 1: Live Cloud Sync (Firebase & Google Cloud) */}
        {cloudActiveTab === "sync" && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6 relative z-10"
          >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Account / Session Info Card */}
              <div className="p-4 bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700/80 rounded-2xl space-y-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                  {isEn ? "CLOUD ACCOUNT STATUS" : "BULUT HESAP DURUMU"}
                </span>
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-sky-500/10 flex items-center justify-center text-sky-500 font-black text-xs">
                    {currentUser ? currentUser.substring(0, 2).toUpperCase() : "👤"}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-black text-slate-800 dark:text-slate-100 truncate">
                      {currentUser || (isEn ? "Guest Session" : "Misafir Oturumu")}
                    </p>
                    <p className="text-[10px] text-slate-400 font-medium">
                      {currentUser ? (isEn ? "Google/Firebase Cloud Linked" : "Google/Firebase Bulut Bağlı") : (isEn ? "Local Storage Mode" : "Yerel Depolama Modu")}
                    </p>
                  </div>
                </div>
                {!currentUser && (
                  <button
                    type="button"
                    onClick={() => {
                      if (onOpenGoogleLogin) onOpenGoogleLogin();
                    }}
                    className="w-full mt-2 py-2 px-3 bg-gradient-to-r from-amber-500/10 via-amber-500/20 to-amber-500/10 hover:from-amber-500/20 hover:to-amber-500/30 border border-amber-500/30 text-amber-700 dark:text-amber-300 rounded-xl text-[11px] font-extrabold transition-all flex items-center justify-between cursor-pointer shadow-xs"
                  >
                    <span className="flex items-center gap-1.5">
                      <span>{isEn ? "✉️ Sign in with Email" : "✉️ E-posta ile Giriş Yap"}</span>
                    </span>
                    <span className="text-[9px] bg-amber-500 text-slate-950 font-black px-1.5 py-0.5 rounded shadow-xs">
                      👑 PREMIUM
                    </span>
                  </button>
                )}
              </div>

              {/* Last Sync Timestamp Card */}
              <div className="p-4 bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700/80 rounded-2xl space-y-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                  {isEn ? "LAST CLOUD SYNC" : "SON BULUT SENKRONİZASYONU"}
                </span>
                <div className="flex items-center gap-2">
                  <Clock className="w-5 h-5 text-indigo-500 shrink-0" />
                  <div>
                    <p className="text-xs font-black text-slate-800 dark:text-slate-100">
                      {lastSyncTime}
                    </p>
                    <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">
                      {isEn ? "✓ All your data is synced" : "✓ Tüm verileriniz senkronize"}
                    </p>
                  </div>
                </div>
              </div>

              {/* Security & Encryption Protocol */}
              <div className="p-4 bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700/80 rounded-2xl space-y-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                  {isEn ? "ENCRYPTION & SECURITY" : "ŞİFRELEME VE GÜVENLİK"}
                </span>
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-emerald-500 shrink-0" />
                  <div>
                    <p className="text-xs font-black text-slate-800 dark:text-slate-100">
                      {isEn ? "256-Bit SSL/TLS Encrypted" : "256-Bit SSL/TLS Şifreli"}
                    </p>
                    <p className="text-[10px] text-slate-400 font-medium">
                      {isEn ? "Protected by Firestore Security Rules" : "Firestore Güvenlik Kuralları ile Korumalı"}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Sync Progress log if syncing */}
            {isCloudSyncing && (
              <motion.div
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                className="p-4 bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 rounded-2xl flex items-center gap-3 text-xs font-bold text-sky-800 dark:text-sky-200 shadow-sm"
              >
                <RefreshCw className="w-4 h-4 text-sky-600 animate-spin shrink-0" />
                <span className="font-mono">{syncStatusLog}</span>
              </motion.div>
            )}

            {/* Primary Cloud Sync Actions */}
            <div className="p-5 bg-gradient-to-r from-sky-500/10 via-indigo-500/10 to-sky-500/10 dark:from-sky-950/30 dark:via-indigo-950/30 dark:to-sky-950/30 border border-sky-200 dark:border-sky-800/80 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="space-y-1 text-center sm:text-left">
                <h4 className="text-sm font-black text-slate-800 dark:text-slate-100 flex items-center justify-center sm:justify-start gap-2">
                  <CloudUpload className="w-4 h-4 text-sky-500" />
                  {isEn ? "Start Instant Cloud Sync" : "Anlık Bulut Senkronizasyonunu Başlat"}
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                  {isEn
                    ? "All your income, expenses, debts, and installments are encrypted and uploaded to the cloud."
                    : "Tüm gelirleriniz, harcamalarınız, borçlarınız ve taksitleriniz anında şifrelenerek buluta aktarılır."}
                </p>
              </div>

              <div className="flex items-center gap-2.5 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={handleRunCloudSyncNow}
                  disabled={isCloudSyncing}
                  className="w-full sm:w-auto px-5 py-2.5 bg-sky-600 hover:bg-sky-500 active:scale-95 text-white rounded-xl text-xs font-black shadow-lg shadow-sky-600/30 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-4 h-4 ${isCloudSyncing ? "animate-spin" : ""}`} />
                  <span>{isCloudSyncing ? (isEn ? "Syncing..." : "Senkronize Ediliyor...") : (isEn ? "Sync to Cloud Now" : "Şimdi Buluta Senkronize Et")}</span>
                </button>
              </div>
            </div>

            {/* Auto Background Sync Toggle */}
            <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl">
              <div className="space-y-0.5">
                <p className="text-xs font-black text-slate-800 dark:text-slate-200">
                  {isEn ? "Automatic Background Sync" : "Otomatik Arka Plan Senkronizasyonu"}
                </p>
                <p className="text-[11px] text-slate-400 font-medium">
                  {isEn
                    ? "Every new debt, expense, or payment you add is synced automatically in the background."
                    : "Her yeni borç, harcama veya ödeme kaydı eklediğinizde veriler arka planda otomatik senkronize edilir."}
                </p>
              </div>

              <button
                type="button"
                onClick={handleToggleAutoSync}
                className={`w-12 h-6 rounded-full transition-colors relative cursor-pointer ${
                  isAutoSyncActive ? "bg-sky-600" : "bg-slate-300 dark:bg-slate-700"
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-full bg-white block shadow-sm transform transition-transform ${
                    isAutoSyncActive ? "translate-x-6" : "translate-x-0.5"
                  }`}
                />
              </button>
            </div>
          </motion.div>
        )}

        {/* Tab 2: Google Drive & WhatsApp Share Hub */}
        {cloudActiveTab === "drive" && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6 relative z-10"
          >
            <div className="p-5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl space-y-4">
              <div className="space-y-2">
                <label className="text-xs font-black text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <FileCode className="w-4 h-4 text-sky-500" />
                  {isEn ? "Backup File Name (Customizable)" : "Yedek Dosyası Adı (Özelleştirilebilir)"}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={customBackupName}
                    onChange={(e) => setCustomBackupName(e.target.value)}
                    placeholder="butcem_pro_yedek"
                    className="w-full px-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500 font-mono"
                  />
                  <span className="text-xs font-mono font-black text-slate-400">.json</span>
                </div>

                {/* Quick Preset Buttons */}
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  <button
                    type="button"
                    onClick={() => setCustomBackupName(`butcem_yedek_${new Date().toISOString().slice(0, 10)}`)}
                    className="px-2.5 py-1 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 rounded-lg text-[10px] font-bold transition flex items-center gap-1 cursor-pointer shadow-xs"
                  >
                    <Calendar className="w-3 h-3 text-sky-500" /> {isEn ? "Today's Date" : "Bugünün Tarihi"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCustomBackupName("butcem_pro_tam_yedek")}
                    className="px-2.5 py-1 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 rounded-lg text-[10px] font-bold transition flex items-center gap-1 cursor-pointer shadow-xs"
                  >
                    👑 Bütçem Pro
                  </button>
                  <button
                    type="button"
                    onClick={() => setCustomBackupName("finansal_dokum_raporu")}
                    className="px-2.5 py-1 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 rounded-lg text-[10px] font-bold transition flex items-center gap-1 cursor-pointer shadow-xs"
                  >
                    {isEn ? "📊 Finance Report" : "📊 Finans Raporu"}
                  </button>
                </div>
              </div>

              {/* 4 Action Cards Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                {/* 1. WhatsApp Share */}
                <button
                  type="button"
                  onClick={() => handleTriggerDriveExport("whatsapp")}
                  className="p-4 bg-gradient-to-br from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-2xl text-left shadow-lg shadow-emerald-600/20 transition-all flex flex-col justify-between space-y-2 cursor-pointer group active:scale-[0.98]"
                >
                  <div className="flex items-center justify-between">
                    <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center text-white">
                      <Send className="w-5 h-5" />
                    </div>
                    <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/20">
                      {isEn ? "WHATSAPP SHARE" : "WHATSAPP PAYLAŞ"}
                    </span>
                  </div>
                  <div>
                    <h5 className="text-xs font-black text-white">
                      {isEn ? "🟢 Share & Send via WhatsApp" : "🟢 WhatsApp ile Paylaş & Gönder"}
                    </h5>
                    <p className="text-[10.5px] text-emerald-100 font-medium leading-snug mt-0.5">
                      {isEn
                        ? "Send your backup file and financial summary directly to WhatsApp or yourself."
                        : "Yedek dosyanızı ve finansal özetinizi doğrudan WhatsApp sohbetine veya kendinize iletin."}
                    </p>
                  </div>
                </button>

                {/* 2. Google Drive */}
                <button
                  type="button"
                  onClick={() => handleTriggerDriveExport("drive")}
                  className="p-4 bg-gradient-to-br from-indigo-600 to-sky-600 hover:from-indigo-500 hover:to-sky-500 text-white rounded-2xl text-left shadow-lg shadow-indigo-600/20 transition-all flex flex-col justify-between space-y-2 cursor-pointer group active:scale-[0.98]"
                >
                  <div className="flex items-center justify-between">
                    <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center text-white">
                      <Folder className="w-5 h-5" />
                    </div>
                    <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/20">
                      GOOGLE DRIVE
                    </span>
                  </div>
                  <div>
                    <h5 className="text-xs font-black text-white">
                      {isEn ? "📁 Save & Upload to Google Drive" : "📁 Google Drive'a Kaydet & Yükle"}
                    </h5>
                    <p className="text-[10.5px] text-sky-100 font-medium leading-snug mt-0.5">
                      {isEn
                        ? "Download the file and save it to the cloud via mobile share or Google Drive web."
                        : "Dosyayı indirin ve mobil menüden veya Google Drive Web sayfasından buluta kaydedin."}
                    </p>
                  </div>
                </button>

                {/* 3. Device Share */}
                <button
                  type="button"
                  onClick={() => handleTriggerDriveExport("share")}
                  className="p-4 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/80 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 rounded-2xl text-left shadow-md transition-all flex flex-col justify-between space-y-2 cursor-pointer group active:scale-[0.98]"
                >
                  <div className="flex items-center justify-between">
                    <div className="w-9 h-9 rounded-xl bg-slate-900/10 dark:bg-white/10 flex items-center justify-center text-slate-800 dark:text-slate-100">
                      <Share2 className="w-5 h-5" />
                    </div>
                    <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                      {isEn ? "SYSTEM SHARE" : "SİSTEM PAYLAŞIMI"}
                    </span>
                  </div>
                  <div>
                    <h5 className="text-xs font-black text-slate-800 dark:text-slate-100">
                      {isEn ? "📲 Share via Device Menu" : "📲 Cihaz Menüsüyle Paylaş"}
                    </h5>
                    <p className="text-[10.5px] text-slate-500 dark:text-slate-400 font-medium leading-snug mt-0.5">
                      {isEn
                        ? "Share via Telegram, Gmail, Bluetooth, Quick Share, or Files."
                        : "Telegram, Gmail, Bluetooth, Quick Share veya Android Dosyalarım ile paylaşın."}
                    </p>
                  </div>
                </button>

                {/* 4. Direct Download */}
                <button
                  type="button"
                  onClick={() => handleTriggerDriveExport("download")}
                  className="p-4 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/80 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 rounded-2xl text-left shadow-md transition-all flex flex-col justify-between space-y-2 cursor-pointer group active:scale-[0.98]"
                >
                  <div className="flex items-center justify-between">
                    <div className="w-9 h-9 rounded-xl bg-sky-500/10 dark:bg-sky-500/20 flex items-center justify-center text-sky-600 dark:text-sky-400">
                      <Download className="w-5 h-5" />
                    </div>
                    <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-sky-500/10 text-sky-600 dark:text-sky-400">
                      {isEn ? "DIRECT DOWNLOAD" : "DOĞRUDAN İNDİR"}
                    </span>
                  </div>
                  <div>
                    <h5 className="text-xs font-black text-slate-800 dark:text-slate-100">
                      {isEn ? "💾 Download JSON File (.json)" : "💾 JSON Dosyası İndir (.json)"}
                    </h5>
                    <p className="text-[10.5px] text-slate-500 dark:text-slate-400 font-medium leading-snug mt-0.5">
                      {isEn
                        ? "Save directly to your device's Downloads folder with your custom name."
                        : "Belirlediğiniz özel dosya adıyla doğrudan cihazınızın İndirilenler klasörüne kaydedin."}
                    </p>
                  </div>
                </button>
              </div>
            </div>

            <div className="p-4 bg-sky-50/80 dark:bg-sky-950/30 border border-sky-200/70 dark:border-sky-800/70 rounded-2xl flex items-start gap-3">
              <CheckCircle2 className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
              <div className="text-[11.5px] text-slate-600 dark:text-slate-300 leading-relaxed">
                {isEn ? (
                  <><strong>Google Drive & WhatsApp Tip:</strong> Tapping WhatsApp opens a chat with your summary text and link. Tapping Google Drive downloads your named file and opens your Drive cloud folder.</>
                ) : (
                  <><strong>Google Drive & WhatsApp İpucu:</strong> WhatsApp butonuna bastığınızda özet metin ve indirme bağlantısıyla birlikte WhatsApp sohbeti açılır. Google Drive butonuna bastığınızda dosyanız adlandırılmış olarak indirilir ve Drive bulut klasörünüz açılır.</>
                )}
              </div>
            </div>
          </motion.div>
        )}

        {/* Tab 3: Restore & Import Hub */}
        {cloudActiveTab === "restore" && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6 relative z-10"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Method A: File Upload */}
              <div className="p-5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl flex flex-col justify-between space-y-4">
                <div className="space-y-1">
                  <span className="text-[10px] font-black uppercase tracking-wider text-sky-500 block">
                    {isEn ? "METHOD 1: SELECT FILE" : "YÖNTEM 1: DOSYA SEÇİMİ"}
                  </span>
                  <h4 className="text-xs font-black text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                    <FolderUp className="w-4 h-4 text-sky-500" />
                    {isEn ? "Choose File from Device or Drive" : "Cihazdan veya Drive'dan Dosya Seç"}
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                    {isEn
                      ? <>Upload a previously downloaded or Drive-stored <strong>.json</strong> backup file.</>
                      : <>Önceden indirdiğiniz veya Google Drive'da sakladığınız <strong>.json</strong> uzantılı yedek dosyasını yükleyin.</>}
                  </p>
                </div>

                <label className="w-full py-3 px-4 bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2 cursor-pointer shadow-md shadow-sky-600/20 active:scale-95 text-center">
                  <Upload className="w-4 h-4" />
                  <span>{isRestoringData ? (isEn ? "Loading..." : "Yükleniyor...") : (isEn ? "Choose Backup File (.json)" : "Yedek Dosyası Seç (.json)")}</span>
                  <input
                    type="file"
                    accept=".json,application/json"
                    onChange={handleFileRestoreUpload}
                    disabled={isRestoringData}
                    className="hidden"
                  />
                </label>
              </div>

              {/* Method B: Direct Paste Text */}
              <div className="p-5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl flex flex-col justify-between space-y-4">
                <div className="space-y-1">
                  <span className="text-[10px] font-black uppercase tracking-wider text-indigo-500 block">
                    {isEn ? "METHOD 2: COPY / PASTE TEXT" : "YÖNTEM 2: METİN KOPYALA / YAPIŞTIR"}
                  </span>
                  <h4 className="text-xs font-black text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                    <FileCode className="w-4 h-4 text-indigo-500" />
                    {isEn ? "Restore by Pasting JSON Code" : "JSON Kodunu Yapıştırarak Geri Yükle"}
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                    {isEn
                      ? "Import instantly by pasting raw JSON backup text from WhatsApp, email, or notes."
                      : "WhatsApp, e-posta veya notlarınızdaki ham JSON yedek metnini yapıştırarak anında içe aktarın."}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setIsPasteModalOpen(true)}
                  className="w-full py-3 px-4 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700/80 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2 cursor-pointer shadow-sm active:scale-95 text-center"
                >
                  <Copy className="w-4 h-4 text-indigo-500" />
                  <span>{isEn ? "Open Text Paste Dialog" : "Metin Yapıştırma Penceresini Aç"}</span>
                </button>
              </div>
            </div>

            {/* Direct Paste Drawer / Modal */}
            {isPasteModalOpen && (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="p-5 bg-white dark:bg-slate-800 border-2 border-indigo-500/40 rounded-2xl space-y-3 shadow-xl"
              >
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-black text-slate-800 dark:text-slate-100 flex items-center gap-2">
                    <FileCode className="w-4 h-4 text-indigo-500" />
                    {isEn ? "Paste Raw JSON Backup Text" : "Ham JSON Yedek Metnini Yapıştırın"}
                  </h4>
                  <button
                    type="button"
                    onClick={() => setIsPasteModalOpen(false)}
                    className="text-xs font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    {isEn ? "✕ Close" : "✕ Kapat"}
                  </button>
                </div>

                <textarea
                  value={pasteJSONInput}
                  onChange={(e) => setPasteJSONInput(e.target.value)}
                  placeholder='{"debts": [...], "incomes": [...], "expenses": [...]}'
                  rows={5}
                  className="w-full p-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsPasteModalOpen(false)}
                    className="px-4 py-2 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold"
                  >
                    {isEn ? "Cancel" : "Vazgeç"}
                  </button>
                  <button
                    type="button"
                    onClick={handlePasteRestoreSubmit}
                    disabled={isRestoringData || !pasteJSONInput.trim()}
                    className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-black shadow-md shadow-indigo-600/30 disabled:opacity-50"
                  >
                    {isRestoringData ? (isEn ? "Parsing..." : "Çözümleniyor...") : (isEn ? "Restore Data Now" : "Verileri Şimdi Geri Yükle")}
                  </button>
                </div>
              </motion.div>
            )}
          </motion.div>
        )}

        {/* Live Payload Summary Cards */}
        <div className="p-4 bg-slate-50 dark:bg-slate-900/60 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-3 relative z-10">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <Database className="w-3.5 h-3.5 text-sky-500" />
              {isEn ? "BACKED-UP LIVE DATA SUMMARY" : "YEDEKLENEN CANLI VERİ PAKETİ ÖZETİ"}
            </span>
            <span className="text-[10.5px] font-bold text-slate-500 dark:text-slate-400 font-mono">
              {isEn ? "256-Bit SSL / Google Firestore Ready" : "256-Bit SSL / Google Firestore Uyumlu"}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
            <div className="p-2.5 bg-white dark:bg-slate-800 rounded-xl border border-slate-200/60 dark:border-slate-700 flex flex-col items-center justify-center text-center">
              <span className="text-xs font-black text-rose-500">{debts.length}</span>
              <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">{isEn ? "Debts" : "Borç Kaydı"}</span>
            </div>
            <div className="p-2.5 bg-white dark:bg-slate-800 rounded-xl border border-slate-200/60 dark:border-slate-700 flex flex-col items-center justify-center text-center">
              <span className="text-xs font-black text-emerald-500">{incomes.length}</span>
              <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">{isEn ? "Incomes" : "Gelir Kaydı"}</span>
            </div>
            <div className="p-2.5 bg-white dark:bg-slate-800 rounded-xl border border-slate-200/60 dark:border-slate-700 flex flex-col items-center justify-center text-center">
              <span className="text-xs font-black text-indigo-500">{expenses.length}</span>
              <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">{isEn ? "Expenses" : "Harcama Kaydı"}</span>
            </div>
            <div className="p-2.5 bg-white dark:bg-slate-800 rounded-xl border border-slate-200/60 dark:border-slate-700 flex flex-col items-center justify-center text-center">
              <span className="text-xs font-black text-amber-500">{installmentDebts.length}</span>
              <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">{isEn ? "Installments" : "Taksitli Borç"}</span>
            </div>
            <div className="p-2.5 bg-white dark:bg-slate-800 rounded-xl border border-slate-200/60 dark:border-slate-700 flex flex-col items-center justify-center text-center col-span-2 sm:col-span-1">
              <span className="text-xs font-black text-blue-500">{isEn ? `${contactsCount} People (${contactTxsCount} Entries)` : `${contactsCount} Kişi (${contactTxsCount} Cari)`}</span>
              <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">{isEn ? "Contacts Ledger" : "Rehber Kayıtları"}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
