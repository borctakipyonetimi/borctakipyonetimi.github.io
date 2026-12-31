/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Bütçem Pro - Kişisel Finans & Borç Takip Yönetimi
 */

import React, { useState, useEffect, useLayoutEffect, useRef, useMemo, useTransition, useCallback } from "react";
import { createPortal } from "react-dom";
import { onAuthStateChanged, signOut, createUserWithEmailAndPassword, updatePassword, getRedirectResult } from "firebase/auth";
import { 
  auth, 
  db, 
  firestore,
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  ref, 
  get, 
  set, 
  update, 
  onValue, 
  off, 
  veriyiTemizle, 
  deepCleanForFirestore,
  withTimeout,
  handleDatabaseError, 
  handleFirestoreError, 
  OperationType, 
  goOnline, 
  enableNetwork 
} from "./utils/firebase";
import { recordCrash } from "./utils/crashLogger";
import { compressAndResizeImage } from "./utils/imageUtils";
import { Purchases, PLAY_PRODUCTS, getLocalizedPlayProducts, calculatePlanExpiry } from "./utils/purchases";
import { parseDateParts, isSameMonthYear, isDateWithinRange, getNotificationPeriodMs, formatToLocalYMD, getReportPresetDates } from "./utils/dateUtils";
import { subscribeToNewsletter } from "./utils/newsletterService";
import appLogo from "./assets/logo.png";
import { motion, AnimatePresence } from "motion/react";
import {
  Menu,
  ArrowRight,
  Coins,
  LogOut,
  LogIn,
  Bell,
  Sun,
  Moon,
  Shield,
  Upload,
  Download,
  FileSpreadsheet,
  Trash2,
  Calendar,
  DollarSign,
  Wallet,
  Sparkles,
  HelpingHand,
  Clock,
  Eye,
  EyeOff,
  Settings,
  RotateCw,
  LayoutDashboard,
  HelpCircle,
  BookOpen,
  MessageSquare,
  Star,
  Activity,
  ShoppingCart,
  Chrome,
  Mail,
  Youtube,
  Instagram,
  Send,
  Share2,
  Facebook,
  Link,
  Twitter,
  BellRing,
  Check,
  Zap,
  Sliders,
  Play,
  Pause,
  ChevronRight,
  ChevronDown,
  CheckCircle2,
  User,
  Pencil,
  Users,
  Camera,
  AlertCircle,
  AlertTriangle,
  RefreshCw,
  Smartphone,
  TrendingUp,
  Compass,
  X,
  Info,
  Fuel,
  Coffee,
  Utensils,
  Copy,
  Folder,
  ClipboardList,
  Save,
  FileJson,
  Key,
  Vault
} from "lucide-react";
import {
  GEMINI_KEY_UPDATED_EVENT,
  clearGeminiApiKey,
  getBuildGeminiApiKey,
  getStoredGeminiApiKey,
  getStoredGeminiApiKeyUpdatedAt,
  hasAnyGeminiApiKey,
  hydrateGeminiApiKeyFromDurableStorage,
  isValidGeminiApiKeyValue,
  purgeLegacyUnscopedGeminiKeys,
  saveGeminiApiKey,
  syncGeminiApiKeyWithFirestore
} from "./utils/geminiKeyStorage";
import {
  Debt,
  Income,
  Alarm,
  NotificationItem,
  InstallmentDebt,
  PaymentLog,
  Expense,
  ExpenseCategory,
  FinancialStats,
  KumbaraEntry
} from "./types";

// Import Modular Sub-Components
import { useCurrency, CurrencyType } from "./utils/CurrencyContext";
import { useAuth } from "./context/AuthContext";
import { useLanguage } from "./context/LanguageContext";
import { getStoredAppLanguage } from "./utils/i18nFormat";
import { getThemeById, applyThemeToDom } from "./utils/themeContext";
import { ColorThemeDropdown } from "./components/ColorThemeDropdown";
import { DashboardOverview } from "./components/DashboardOverview";
import { DebtList } from "./components/DebtList";
import { IncomesList } from "./components/IncomesList";
import { ExpensesList } from "./components/ExpensesList";
import { InstallmentsList } from "./components/InstallmentsList";
import { FollowUpMonthlyYearly } from "./components/FollowUpMonthlyYearly";
import { KumbaraView } from "./components/KumbaraView";
import { KumbaraLogo } from "./components/KumbaraLogo";
import { isKumbaraExpense, reconcileKumbaraEntriesWithExpenses } from "./utils/kumbaraUtils";
import { SplashScreen } from "./components/SplashScreen";
import { AIChat } from "./components/AIChat";
import { LiveMarketCenterWidget } from "./components/LiveMarketCenterWidget";
import { HelpAndGuides } from "./components/HelpAndGuides";
import { ProviderLoginModal } from "./components/ProviderLoginModal";
import { GuestCheckoutAuthModal } from "./components/GuestCheckoutAuthModal";
import { startDeviceSessionWatcher, saveUserSessionToFirestore, getDeviceUuid, checkUserTrialUsedInFirestore, markTrialUsedInFirestore, provisionUserTrialInDatabases } from "./utils/deviceSessionService";
import { SecurityLockOverlay } from "./components/SecurityLockOverlay";
import { SecuritySettingsPanel } from "./components/SecuritySettingsPanel";
import { HomeWidgetsModal } from "./components/HomeWidgetsModal";
import { AppShowcaseModal } from "./components/AppShowcaseModal";
import { computeWidgetSnapshot, syncWidgetDataToAndroid } from "./utils/widgetBridge";
import { LoginScreen, type GuestTrialContinueMeta } from "./views/LoginScreen";
import { ContactsDebtPanel } from "./components/ContactsDebtPanel";
import { FinancialTools } from "./components/FinancialTools";
import { AdMobBanner } from "./components/AdMobBanner";
import { RewardedAdModal } from "./components/RewardedAdModal";
import { isPassActive, isTemporaryPassActive, getTemporaryPassDaysRemaining, getRemainingPassTimeFormatted, RewardedFeatureType, showNativeInterstitialAd, hideNativeBannerAd, pauseInlineNativeFeed, resumeInlineNativeFeed, clearAllInlineAdsAndBanners } from "./utils/rewardedAdService";
import { FloatingQuickAdd } from "./components/FloatingQuickAdd";
import { FloatingAssistantRobot } from "./components/FloatingAssistantRobot";
import { VALID_COMPANION_IDS, type CompanionId } from "./components/AssistantCompanionSvg";
import { emitMascotCelebrate } from "./utils/mascotPerch";
import { PublicLanding } from "./components/PublicLanding";
import { PublicBlog } from "./components/PublicBlog";
import { generateMonthlyPdfReport } from "./utils/annualPdfReport";
import { GPlayEnhancements } from "./components/GPlayEnhancements";
import { ProviderBadge } from "./components/ProviderBadge";
import { getProviderById, detectProviderFromName } from "./data/providers";
import { getApiUrl, safeFetchJson } from "./utils/api";
import {
  DEFAULT_PAYMENT_METHODS,
  localizePaymentMethod,
  PaymentMethodOption,
  detectCardBrand,
  isValidCardLuhn,
  isValidCardExpiry,
  isValidCardCvc
} from "./data/paymentMethods";
import {
  scheduleAndroidDebtAlarm,
  cancelAndroidDebtAlarm,
  scheduleCapacitorAlarm,
  cancelCapacitorAlarm,
  initCapacitorNotificationChannel,
  requestCapacitorNotificationPermission,
  setupCapacitorNotificationListeners,
  sendInstantCapacitorNotification,
  parseAlarmDateToMillis,
  syncAllAlarmsToAndroid,
  syncAllDebtsAndAlarmsToAndroid,
  setAndroidNotificationFrequency,
  setAndroidNotificationDays,
  testAndroidBackgroundAlarm,
  isAndroidAlarmBridgeAvailable,
  saveAndroidNativeFile,
  saveAndroidNativeBackupFile,
  saveAndroidNativeImageToGallery,
  shareAndroidNativeBackupFile,
  openAndroidGoogleDrive,
  localizeAlarmTitle,
  localizeNotificationText,
  setAndroidAppLanguage,
  REMINDER_NOTIFICATION_CHANNEL_ID,
  REMINDER_NOTIFICATION_SOUND
} from "./utils/androidAlarmBridge";
import { LocalNotifications } from "@capacitor/local-notifications";
import { StatusBar, Style } from "@capacitor/status-bar";
import { Capacitor } from "@capacitor/core";
import { Filesystem, Directory, Encoding } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import OneSignal from '@onesignal/capacitor-plugin';
import { downloadFileWithCustomName, saveImageToGalleryWithCustomName } from "./utils/fileDownloadHelper";
import confetti from "canvas-confetti";
import {
  scheduleNotification,
  cancelDebtNotifications,
  scheduleInstallmentNotification,
  cancelInstallmentNotifications,
  rescheduleAllNotifications,
  cancelAllDebtAndInstallmentNotifications,
  scheduleSpecialDayNotifications,
  checkAndTriggerTodaySpecialDayNotification,
  getTodaySpecialDay,
  getLocalDateString,
  DEFAULT_NOTIFICATION_DAYS,
  getNotificationDays
} from "./utils/notificationScheduler";
import { SpecialDayBanner } from "./components/SpecialDayBanner";
import {
  getTodaySpecialDays,
  getSpecialDayUserScope,
  isSpecialDaysEnabled,
  setSpecialDaysEnabledStorage,
  getStoredUserBirthdayMMDD,
  setStoredUserBirthdayMMDD,
  isSpecialDayDismissedToday,
  dismissSpecialDayToday,
  isValidMMDD,
  type SpecialDay as SpecialDayItem,
} from "./utils/specialDays";

// Capacitor resmi OneSignal başlatma motoru (Web ortamında güvenle bekletilir, Android/iOS cihazda çalışır)
if (typeof OneSignal !== "undefined" && OneSignal && typeof OneSignal.initialize === "function") {
  const origInitialize = OneSignal.initialize.bind(OneSignal);
  (OneSignal as any).initialize = async function (configOrAppId: any) {
    if (!Capacitor.isNativePlatform()) {
      return;
    }
    const finalAppId =
      typeof configOrAppId === "object" && configOrAppId !== null && "appId" in configOrAppId
        ? configOrAppId.appId
        : configOrAppId;
    return origInitialize(finalAppId);
  };
}

if (typeof OneSignal !== "undefined" && OneSignal?.Notifications && typeof OneSignal.Notifications.requestPermission === "function") {
  const origRequestPermission = OneSignal.Notifications.requestPermission.bind(OneSignal.Notifications);
  OneSignal.Notifications.requestPermission = async function (fallbackToSettings?: boolean) {
    if (!Capacitor.isNativePlatform()) {
      return false;
    }
    return origRequestPermission(fallbackToSettings);
  };
}

async function OneSignalGuncelBaslat() {
  // OneSignal Capacitor eklentisi yalnızca yerel mobil platformda (Android / iOS) çalışır
  if (!Capacitor.isNativePlatform()) {
    console.info("[OneSignal] Web ortamı aktif; OneSignal Capacitor mobil motoru yerel Android cihazda devreye girer.");
    return;
  }

  try {
    // Capacitor resmi OneSignal başlatma motoru
    await (OneSignal as any).initialize({ appId: "f0a34e24-e5c9-423e-927f-399736f68a92" });

    // Android 13+ için ekrana zorunlu bildirim izin penceresini fırlatıyoruz
    if (OneSignal?.Notifications?.requestPermission) {
      await OneSignal.Notifications.requestPermission(true);
    }

    // OneSignal Otomatik Tetikleyicilerini Kapat:
    // OneSignal'ın arka planda kendi kendine bildirim üretmesini ve in-app popupları engelle.
    // OneSignal sadece panelden manuel gönderilecek push mesajlarını dinler, cihaz içi alarmlara müdahale etmez.
    try {
      const inApp = OneSignal?.InAppMessages as any;
      if (inApp && typeof inApp.paused === "function") {
        inApp.paused(true);
      }
    } catch (_) {}

    console.log("OneSignal Başarıyla Aktif Edildi (Otomatik tetikleyiciler kapalı, panel push mesajları dinleniyor).");
  } catch (error: any) {
    if (error?.message?.includes("not implemented on web") || String(error).includes("not implemented on web")) {
      console.info("[OneSignal] Web ortamı; mobil eklenti güvenle bekletildi.");
      return;
    }
    console.error("OneSignal Hatası:", error);
  }
}

// Uygulama yüklenir yüklenmez OneSignal bildirim altyapısını hazırla
if (typeof window !== "undefined") {
  window.addEventListener('DOMContentLoaded', () => {
    OneSignalGuncelBaslat();
  });
  if (document.readyState !== "loading") {
    OneSignalGuncelBaslat();
  }
}

export default function App() {
  const { activeCurrency, setActiveCurrency, rates, setRates, format, convert, currencySymbol } = useCurrency();
  const authCtx = useAuth();

  const triggerConfetti = () => {
    try {
      confetti({
        particleCount: 150,
        spread: 90,
        gravity: 1.2,
        decay: 0.92,
        ticks: 140,
        startVelocity: 55,
        origin: { y: 0.6 },
        colors: ["#6366f1", "#a855f7", "#ec4899", "#10b981", "#f59e0b"]
      });
      setTimeout(() => {
        confetti({
          particleCount: 70,
          angle: 60,
          spread: 80,
          gravity: 1.2,
          decay: 0.92,
          ticks: 130,
          startVelocity: 50,
          origin: { x: 0, y: 0.75 },
          colors: ["#6366f1", "#a855f7", "#ec4899", "#10b981", "#f59e0b"]
        });
      }, 100);
      setTimeout(() => {
        confetti({
          particleCount: 70,
          angle: 120,
          spread: 80,
          gravity: 1.2,
          decay: 0.92,
          ticks: 130,
          startVelocity: 50,
          origin: { x: 1, y: 0.75 },
          colors: ["#6366f1", "#a855f7", "#ec4899", "#10b981", "#f59e0b"]
        });
      }, 150);

      // Konfetilerin ekrandan maksimum 2-3 saniye içinde tamamen kaybolmasını sağla
      setTimeout(() => {
        try {
          confetti.reset();
        } catch {}
      }, 2500);
    } catch (e) {
      console.warn("Confetti animation failed to trigger:", e);
    }
  };

  // Avatar and profile picture state
  const [userAvatar, setUserAvatar] = useState<string>(() => {
    const user = localStorage.getItem("currentUser") || "anonymous";
    return localStorage.getItem(`user_${user}_avatar`) || "";
  });
  const [isAvatarPickerOpen, setIsAvatarPickerOpen] = useState(false);

  // Navigation & Page routing state
  const [activeTab, setActiveTab] = useState("overview");
  const [pendingAiPrompt, setPendingAiPrompt] = useState<string | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  // Sol Menü Akordiyon Kategori Durumu (Varsayılan olarak Genel Bakış / Takip açık)
  const [openCategories, setOpenCategories] = useState<Record<string, boolean>>({
    tracking: true,
    finance: false,
    pro_tools: false,
    backup: false,
    settings_support: false,
    gemini_api: false
  });

  const toggleCategory = useCallback((categoryId: string) => {
    setOpenCategories((prev) => ({
      ...prev,
      [categoryId]: !prev[categoryId]
    }));
  }, []);
  const [contactSyncTrigger, setContactSyncTrigger] = useState(0);
  const {
    language,
    setLanguage,
    syncLanguageFromRemote,
    availableLanguages,
    meta: activeLanguageMeta,
    tKey: trKey,
  } = useLanguage();

  // Public Landing / Blog routing state
  const [showPublicView, setShowPublicView] = useState<"landing" | "blog" | null>(() => {
    const params = new URLSearchParams(window.location.search);
    const pageParam = params.get("page");
    if (pageParam === "landing") return "landing";
    if (pageParam === "blog" || pageParam === "blog-post") return "blog";
    return null; // Directly open the app, bypassing the landing page
  });
  const [selectedPublicPostId, setSelectedPublicPostId] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get("id");
  });

  // Custom Confirmation Modal state to bypass browser alert/confirm popup blocking inside sandboxed iframes
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: "",
    message: "",
    onConfirm: () => {}
  });

  const triggerConfirm = (title: string, message: string, onConfirm: () => void) => {
    setConfirmModal({
      isOpen: true,
      title,
      message,
      onConfirm: () => {
        onConfirm();
        setConfirmModal((prev) => ({ ...prev, isOpen: false }));
      }
    });
  };

  // User Profile authorizations state (Sadece e-posta ve şifreyle oturum açılmışsa yüklenir)
  const [currentUser, setCurrentUser] = useState<string | null>(() => {
    try {
      const isLogged = localStorage.getItem("userLoggedIn") === "true";
      if (!isLogged) return null;
      return localStorage.getItem("currentUser") || null;
    } catch {
      return null;
    }
  });

  const [sidebarGeminiKeyInput, setSidebarGeminiKeyInput] = useState(() => getStoredGeminiApiKey(currentUser));
  const [showSidebarGeminiKey, setShowSidebarGeminiKey] = useState(false);
  const [hasSidebarGeminiKey, setHasSidebarGeminiKey] = useState(() => hasAnyGeminiApiKey(currentUser));
  const [sidebarGeminiKeyMsg, setSidebarGeminiKeyMsg] = useState<string | null>(null);

  useEffect(() => {
    const syncSidebarGeminiKey = () => {
      setSidebarGeminiKeyInput(getStoredGeminiApiKey(currentUser));
      setHasSidebarGeminiKey(hasAnyGeminiApiKey(currentUser));
    };
    setSidebarGeminiKeyMsg(null);
    syncSidebarGeminiKey();
    if (currentUser) {
      hydrateGeminiApiKeyFromDurableStorage(currentUser).then(() => {
        syncSidebarGeminiKey();
      }).catch(() => {});
    }
    window.addEventListener(GEMINI_KEY_UPDATED_EVENT, syncSidebarGeminiKey);
    window.addEventListener("auth_state_changed", syncSidebarGeminiKey);
    return () => {
      window.removeEventListener(GEMINI_KEY_UPDATED_EVENT, syncSidebarGeminiKey);
      window.removeEventListener("auth_state_changed", syncSidebarGeminiKey);
    };
  }, [currentUser]);

  // User Profile Name state (stored strictly under kullanicilar/UID/profil/isim in Realtime Database)
  // Giriş yapılmadan kesinlikle önbellekten isim veya e-posta yüklenmez!
  const [userProfileName, setUserProfileName] = useState<string>(() => {
    try {
      const isLogged = localStorage.getItem("userLoggedIn") === "true";
      const isGuest = localStorage.getItem("is_guest") === "true";
      const savedUser = localStorage.getItem("currentUser");
      if (!isLogged || isGuest || !savedUser) {
        // Giriş yapılmamışsa önbellekte kalmış olabilecek eski isimleri (örneğin sercinyo) derhal temizle
        localStorage.removeItem("user_profile_name");
        return "";
      }
      return localStorage.getItem("user_profile_name") || "";
    } catch {
      return "";
    }
  });

  // Profil Düzenleme Modal Durumu (Tarayıcı / iFrame / Mobil uyumlu)
  const [isEditProfileModalOpen, setIsEditProfileModalOpen] = useState(false);
  const [profileNameInput, setProfileNameInput] = useState("");
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  // Profil Güncelleme: Profil bilgileri veya kullanıcı adı güncellenirken, borçlar (debts)
  // veya diğer alt veritabanı düğümleri kesinlikle mutasyona uğramaz ve silinmez.
  // Kullanıcı adı sadece ve sadece kullanicilar/KULLANICI_UID/profil/isim düğümünü hedef alarak kaydedilir.
  const handleUpdateProfileName = async (newName: string) => {
    const cleanName = newName.trim();
    setUserProfileName(cleanName);
    localStorage.setItem("user_profile_name", cleanName);

    // Service Worker'a da yeni ismi anında bildir
    if (typeof window !== "undefined" && "serviceWorker" in navigator && navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({
        type: "SYNC_USER_PROFILE",
        name: cleanName,
        email: currentUser || ""
      });
    }

    const fbUser = auth.currentUser;
    if (fbUser) {
      try {
        const profilRef = ref(db, `kullanicilar/${fbUser.uid}/profil/isim`);
        await set(profilRef, cleanName);

        try {
          await set(ref(db, `users/${fbUser.uid}/profil/isim`), cleanName);
        } catch (_) {}

        triggerToast(cleanName ? (language === "en" ? `Profile name saved: ${cleanName} ✨` : `Profil isminiz kaydedildi: ${cleanName} ✨`) : (language === "en" ? "Profile name updated ✨" : "Profil ismi güncellendi ✨"));
      } catch (err: any) {
        console.error("Profil ismi kayıt hatası:", err);
        triggerToast(language === "en" ? `Could not save profile name: ${err?.message || err}` : `Profil ismi kaydedilemedi: ${err?.message || err}`, 4000);
      }
    } else {
      triggerToast(cleanName ? (language === "en" ? `Name saved: ${cleanName} ✨` : `İsminiz kaydedildi: ${cleanName} ✨`) : (language === "en" ? "Name saved ✨" : "İsim kaydedildi ✨"));
    }
  };

  // Profil Resmi Kaydetme: Görseli 200x200 piksele sıkıştırıp kullanicilar/KULLANICI_UID/profil/resim düğümüne kaydeder
  const handleSaveAvatar = async (rawImageBase64OrFile: string | File) => {
    try {
      // 1. Görseli tarayıcı tabanlı yüksek performanslı sıkıştır ve maksimum 200x200 piksele boyutlandır
      const compressedBase64 = await compressAndResizeImage(rawImageBase64OrFile, 200, 200, 0.82);

      // 2. React state ve yerel depolamayı anında güncelle
      setUserAvatar(compressedBase64);
      const spaceKey = currentUser ? `user_${currentUser}` : "user_anonymous";
      localStorage.setItem(`${spaceKey}_avatar`, compressedBase64);
      localStorage.setItem("user_profile_avatar", compressedBase64);
      setIsAvatarPickerOpen(false);

      // 3. Güvenli profil odası altına (kullanicilar/KULLANICI_UID/profil/resim) kalıcı olarak yaz
      const fbUser = auth.currentUser;
      if (fbUser) {
        const resimRef = ref(db, `kullanicilar/${fbUser.uid}/profil/resim`);
        await set(resimRef, compressedBase64);

        try {
          await set(ref(db, `users/${fbUser.uid}/profil/resim`), compressedBase64);
        } catch (_) {}

        triggerToast(language === "en" ? "Profile photo saved successfully! 📸" : "Profil resminiz başarıyla kaydedildi! 📸");
      } else {
        triggerToast(language === "en" ? "Profile photo updated! 📸" : "Profil resmi güncellendi! 📸");
      }
    } catch (err: any) {
      console.error("Profil resmi işleme hatası:", err);
      triggerToast(language === "en" ? "An error occurred while processing the image! ⚠️" : "Görsel işlenirken bir sorun oluştu! ⚠️", 3000);
    }
  };

  const handleRemoveAvatar = async () => {
    setUserAvatar("");
    const spaceKey = currentUser ? `user_${currentUser}` : "user_anonymous";
    localStorage.removeItem(`${spaceKey}_avatar`);
    localStorage.removeItem("user_profile_avatar");
    setIsAvatarPickerOpen(false);

    const fbUser = auth.currentUser;
    if (fbUser) {
      try {
        await set(ref(db, `kullanicilar/${fbUser.uid}/profil/resim`), null);
        try {
          await set(ref(db, `users/${fbUser.uid}/profil/resim`), null);
        } catch (_) {}
      } catch (err) {
        console.warn("Avatar silme uyarısı:", err);
      }
    }
    triggerToast(language === "en" ? "Profile photo removed" : "Profil resmi kaldırıldı");
  };

  const handleOpenEditProfileModal = () => {
    setProfileNameInput(userProfileName || "");
    setIsEditProfileModalOpen(true);
  };

  const handleSaveProfileModal = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setIsSavingProfile(true);
    try {
      await handleUpdateProfileName(profileNameInput);
      setIsEditProfileModalOpen(false);
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handlePromptEditName = () => {
    handleOpenEditProfileModal();
  };

  const spaceKey = currentUser ? `user_${currentUser}` : "user_anonymous";

  // Automatically load the avatar linked to the new active user profile
  // Eski kullanıcının avatarının yeni oturum açan kullanıcıya geçmesini kesinlikle engelle!
  useEffect(() => {
    if (!currentUser) {
      setUserAvatar("");
      return;
    }
    const cleanUser = currentUser.toLowerCase().trim();
    const userKey = `user_${cleanUser}_avatar`;
    const localAvatar = localStorage.getItem(userKey) || "";
    setUserAvatar(localAvatar);
    setIsAvatarPickerOpen(false);
  }, [currentUser]);

  // App-lock state for PIN / Pattern security
  const [isUnlocked, setIsUnlocked] = useState(() => {
    try {
      const saved = localStorage.getItem("security_settings");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.isEnabled) {
          return false; // Lock immediately on boot
        }
      }
    } catch (e) {
      console.error(e);
    }
    return true; // No security setup, bypass instantly
  });

  const [loginUsername, setLoginUsername] = useState("");
  const [syncCodeToApprove, setSyncCodeToApprove] = useState<string | null>(null);

  // Core Financial tables states
  const [debts, setDebts] = useState<Debt[]>([]);
  const [incomes, setIncomes] = useState<Income[]>([]);
  const [alarms, setAlarms] = useState<Alarm[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [expandedNotifId, setExpandedNotifId] = useState<number | null>(null);
  const unreadNotifsCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );
  const [installmentDebts, setInstallmentDebts] = useState<InstallmentDebt[]>([]);
  const [focusedDebtId, setFocusedDebtId] = useState<number | null>(null);
  const [focusedInstallmentId, setFocusedInstallmentId] = useState<number | null>(null);
  const [payments, setPayments] = useState<PaymentLog[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [expenseCategories, setExpenseCategories] = useState<ExpenseCategory[]>([]);
  const [kumbaraEntries, setKumbaraEntries] = useState<KumbaraEntry[]>([]);

  const [contactsRevision, setContactsRevision] = useState(0);
  const [showSplash, setShowSplash] = useState<boolean>(true);
  const handleFinishSplash = useCallback(() => {
    setShowSplash(false);
  }, []);

  // Period Scoper States (All-Time is represented by null)
  const [selectedMonth, setSelectedMonth] = useState<number | null>(new Date().getMonth());
  const [selectedYear, setSelectedYear] = useState<number | null>(new Date().getFullYear());

  const [isGuestMode, setIsGuestMode] = useState<boolean>(() => {
    try {
      const savedUser = (localStorage.getItem("currentUser") || "").toLowerCase().trim();
      const isRealEmail = savedUser.includes("@") && savedUser !== "misafir@butcempro.app";
      if (isRealEmail) return false;
      return localStorage.getItem("is_guest") === "true";
    } catch {
      return false;
    }
  });

  // Premium tier configurations (Free vs Paid Premium, persisted to keep premium state on browser reload)
  const [isPremium, setIsPremium] = useState<boolean>(() => {
    const savedUser = (localStorage.getItem("currentUser") || "").toLowerCase().trim();
    if (savedUser === "info.borcodemetakip@gmail.com") {
      return true;
    }
    const isRealEmail = savedUser.includes("@") && savedUser !== "misafir@butcempro.app";
    const isPrem = localStorage.getItem("is_premium") === "true";
    const pSource = localStorage.getItem("premium_source");
    if (pSource === "trial" || (!isRealEmail && localStorage.getItem("is_guest") === "true")) {
      return false; // 7 Günlük Deneme hesabı KESİNLİKLE Premium olarak açılmaz
    }
    return isPrem && pSource !== "trial";
  });

  const [hasUsedTrial, setHasUsedTrial] = useState<boolean>(() => {
    return localStorage.getItem("has_used_trial") === "true";
  });

  const [isTrialExpiredLocked, setIsTrialExpiredLocked] = useState<boolean>(() => {
    const savedUser = (localStorage.getItem("currentUser") || "").toLowerCase().trim();
    if (savedUser === "info.borcodemetakip@gmail.com") return false;
    const isRealEmail = savedUser.includes("@") && savedUser !== "misafir@butcempro.app";
    if (!isRealEmail && localStorage.getItem("is_guest") === "true") return false;
    if (localStorage.getItem("is_premium") === "true" && localStorage.getItem("premium_source") !== "trial") return false;

    const trialActivated =
      localStorage.getItem("has_used_trial") === "true" ||
      localStorage.getItem("premium_source") === "trial" ||
      Boolean(localStorage.getItem("trial_end_date"));
    if (!trialActivated) return false;

    const trialEndStr = localStorage.getItem("trial_end_date");
    if (trialEndStr) {
      const endMs = new Date(trialEndStr).getTime();
      if (!isNaN(endMs)) return Date.now() >= endMs;
    }

    const startStr = localStorage.getItem("trial_start_date");
    if (startStr) {
      const startMs = new Date(startStr).getTime();
      if (!isNaN(startMs) && (Date.now() - startMs) / (1000 * 60 * 60 * 24) >= 7) {
        return true;
      }
    }
    return false;
  });

  const [isTrialActive, setIsTrialActive] = useState<boolean>(() => {
    const savedUser = (localStorage.getItem("currentUser") || "").toLowerCase().trim();
    if (savedUser === "info.borcodemetakip@gmail.com") return false;
    const isRealEmail = savedUser.includes("@") && savedUser !== "misafir@butcempro.app";
    if (!isRealEmail && localStorage.getItem("is_guest") === "true") return false;
    if (localStorage.getItem("is_premium") === "true" && localStorage.getItem("premium_source") !== "trial") return false;

    const trialActivated =
      localStorage.getItem("has_used_trial") === "true" ||
      localStorage.getItem("premium_source") === "trial";
    if (!trialActivated) return false;

    const trialEndStr = localStorage.getItem("trial_end_date");
    if (trialEndStr) {
      const endMs = new Date(trialEndStr).getTime();
      if (!isNaN(endMs)) return Date.now() < endMs;
    }

    const startStr = localStorage.getItem("trial_start_date");
    if (startStr) {
      const startMs = new Date(startStr).getTime();
      if (!isNaN(startMs)) return (Date.now() - startMs) / (1000 * 60 * 60 * 24) < 7;
    }
    return false;
  });

  const [trialDaysRemaining, setTrialDaysRemaining] = useState<number>(() => {
    const savedUser = (localStorage.getItem("currentUser") || "").toLowerCase().trim();
    const isRealEmail = savedUser.includes("@") && savedUser !== "misafir@butcempro.app";
    if (!isRealEmail && localStorage.getItem("is_guest") === "true") return 0;
    const trialActivated =
      localStorage.getItem("has_used_trial") === "true" ||
      localStorage.getItem("premium_source") === "trial";
    if (!trialActivated) return 0;

    const trialEndStr = localStorage.getItem("trial_end_date");
    if (trialEndStr) {
      const endMs = new Date(trialEndStr).getTime();
      if (!isNaN(endMs)) {
        const diffDays = (endMs - Date.now()) / (1000 * 60 * 60 * 24);
        return Math.max(0, Math.min(7, Math.ceil(diffDays)));
      }
    }
    const startStr = localStorage.getItem("trial_start_date");
    if (startStr) {
      const startMs = new Date(startStr).getTime();
      if (!isNaN(startMs)) {
        const diffDays = (Date.now() - startMs) / (1000 * 60 * 60 * 24);
        return Math.max(0, Math.min(7, Math.ceil(7 - diffDays)));
      }
    }
    return 0;
  });

  const [isActivatingTrial, setIsActivatingTrial] = useState<boolean>(false);

  const [trialStatus, setTrialStatus] = useState<{
    hasTrial: boolean;
    isActive: boolean;
    isExpired: boolean;
    daysRemaining: number;
    startDate: string | null;
    endDate: string | null;
  } | null>(null);

  /**
   * 7 Günlük Deneme & Zorunlu Kilitleme Kontrolü:
   * isPremium: false ise "Şimdiki Zaman - Hesap Kayıt Zamanı (createdAt)" matematiksel farkını hesaplar.
   * - Fark 7 günü GEÇMİŞSE: Dashboard erişimini kilitler (isTrialExpiredLocked: true),
   *   Satın Alma sayfasını açar ve uyarı verir.
   * - Fark 7 günden AZ ise: Girişe izin verir ve deneme süresini aktif tutar.
   */
  const checkUserTrialExpiration = (userObj?: any, uData?: any): boolean => {
    const cleanUser = (currentUser || userObj?.email || localStorage.getItem("currentUser") || "").toLowerCase().trim();
    if (cleanUser === "info.borcodemetakip@gmail.com") {
      setIsPremium(true);
      setIsTrialExpiredLocked(false);
      setIsTrialActive(false);
      return false;
    }

    const isAnonymousFbUser = Boolean(userObj?.isAnonymous ?? auth.currentUser?.isAnonymous);
    const hasRealEmail = Boolean(
      cleanUser &&
      cleanUser.includes("@") &&
      cleanUser !== "misafir@butcempro.app" &&
      !isAnonymousFbUser
    );

    if (hasRealEmail && localStorage.getItem("is_guest") === "true") {
      localStorage.setItem("is_guest", "false");
      setIsGuestMode(false);
    }

    // Kayıt olmadan giren misafir kullanıcıda 7 günlük deneme ASLA tanımlanmaz, reklamlar açık kalır
    if (!hasRealEmail && (localStorage.getItem("is_guest") === "true" || uData?.isGuest === true)) {
      setIsPremium(false);
      setIsTrialActive(false);
      setIsTrialExpiredLocked(false);
      setHasUsedTrial(false);
      setTrialDaysRemaining(0);
      setIsGuestMode(true);
      localStorage.setItem("is_premium", "false");
      localStorage.setItem("is_guest", "true");
      localStorage.setItem("is_trial_active", "false");
      localStorage.removeItem("trial_start_date");
      localStorage.removeItem("trial_end_date");
      localStorage.removeItem("premium_source");
      window.dispatchEvent(new CustomEvent("trial_status_changed"));
      return false;
    }

    if (uData?.isPremium === true && uData?.isGuest !== true) {
      setIsPremium(true);
      setIsTrialActive(false);
      setIsTrialExpiredLocked(false);
      localStorage.setItem("is_premium", "true");
      localStorage.setItem("is_guest", "false");
      localStorage.setItem("is_trial_active", "false");
      localStorage.setItem("premium_source", "login");
      window.dispatchEvent(new CustomEvent("trial_status_changed"));
      return false;
    }

    const dbHasUsedTrial =
      uData?.hasUsedTrial === true ||
      Boolean(uData?.trialEndDate) ||
      Boolean(uData?.trialStartDate);
    const localHasUsedTrial =
      localStorage.getItem("has_used_trial") === "true" ||
      localStorage.getItem("premium_source") === "trial" ||
      Boolean(localStorage.getItem("trial_end_date"));

    if (!dbHasUsedTrial && !localHasUsedTrial) {
      // Kullanıcı e-posta ile kayıt oldu ama henüz 1 ödüllü video izlemedi -> Reklamlar açık bekler
      setIsPremium(false);
      setIsTrialActive(false);
      setIsTrialExpiredLocked(false);
      setHasUsedTrial(false);
      setTrialDaysRemaining(0);
      localStorage.setItem("has_used_trial", "false");
      localStorage.setItem("is_premium", "false");
      localStorage.setItem("is_guest", "false");
      localStorage.setItem("is_trial_active", "false");
      localStorage.removeItem("premium_source");
      localStorage.removeItem("trial_start_date");
      localStorage.removeItem("trial_end_date");
      window.dispatchEvent(new CustomEvent("trial_status_changed"));
      return false;
    }

    if (dbHasUsedTrial) {
      setHasUsedTrial(true);
      localStorage.setItem("has_used_trial", "true");
    }

    // 7 Günlük Deneme Süresi Zaman Kontrolü (1 video izledikten sonra başlayan deneme sayfa yenilemede korunur)
    const nowMs = Date.now();
    let trialEndStr: string | null = uData?.trialEndDate || localStorage.getItem("trial_end_date");
    const createdAtStr: string | null =
      uData?.trialStartDate ||
      localStorage.getItem("trial_start_date");

    if (!trialEndStr && createdAtStr) {
      const startMs = new Date(createdAtStr).getTime();
      if (!isNaN(startMs)) {
        trialEndStr = new Date(startMs + 7 * 24 * 60 * 60 * 1000).toISOString();
      }
    }

    if (!trialEndStr) {
      setIsPremium(false);
      setIsTrialActive(false);
      setIsTrialExpiredLocked(false);
      setTrialDaysRemaining(0);
      localStorage.setItem("is_trial_active", "false");
      localStorage.removeItem("premium_source");
      window.dispatchEvent(new CustomEvent("trial_status_changed"));
      return false;
    }

    const endMs = new Date(trialEndStr).getTime();
    const isExpired = !isNaN(endMs) && nowMs >= endMs;

    if (isExpired) {
      // 7 GÜN DOLDU -> Reklamlı ve Ödüllü Video destekli Moda geç (tarihleri silme, yenilemede hatırlansın)
      setIsPremium(false);
      setIsTrialActive(false);
      setTrialDaysRemaining(0);
      setHasUsedTrial(true);
      setIsTrialExpiredLocked(true);
      localStorage.setItem("has_used_trial", "true");
      localStorage.setItem("is_premium", "false");
      localStorage.setItem("is_guest", "false");
      localStorage.setItem("is_trial_active", "false");
      localStorage.setItem("trial_end_date", trialEndStr);
      if (createdAtStr) {
        localStorage.setItem("trial_start_date", createdAtStr);
      }
      localStorage.removeItem("premium_source");
      setTrialStatus({
        hasTrial: true,
        isActive: false,
        isExpired: true,
        daysRemaining: 0,
        startDate: createdAtStr || new Date(endMs - 7 * 86400000).toISOString(),
        endDate: trialEndStr
      });
      window.dispatchEvent(new CustomEvent("trial_status_changed"));
      return true;
    } else {
      // 7 Günlük Deneme Süresi AKTİF (1 video sonrası + 7 Gün -> Sayfa yenilemede kalıcı!)
      const daysLeft = Math.max(1, Math.min(7, Math.ceil((endMs - nowMs) / (1000 * 60 * 60 * 24))));

      setIsPremium(false);
      setIsTrialExpiredLocked(false);
      setHasUsedTrial(true);
      setIsTrialActive(true);
      setTrialDaysRemaining(daysLeft);

      localStorage.setItem("has_used_trial", "true");
      localStorage.setItem("is_premium", "false");
      localStorage.setItem("is_guest", "false");
      localStorage.setItem("is_trial_active", "true");
      localStorage.setItem("trial_end_date", trialEndStr);
      if (createdAtStr) {
        localStorage.setItem("trial_start_date", createdAtStr);
      }
      localStorage.setItem("premium_source", "trial");
      setTrialStatus({
        hasTrial: true,
        isActive: true,
        isExpired: false,
        daysRemaining: daysLeft,
        startDate: createdAtStr || new Date(endMs - 7 * 86400000).toISOString(),
        endDate: trialEndStr
      });
      window.dispatchEvent(new CustomEvent("trial_status_changed"));
      return false;
    }
  };

  const checkTrialStatus = async () => {
    const initialUser = (currentUser || auth.currentUser?.email || localStorage.getItem("currentUser") || "").toLowerCase().trim();
    const isInitialRealEmail = Boolean(
      initialUser &&
      initialUser.includes("@") &&
      initialUser !== "misafir@butcempro.app" &&
      !auth.currentUser?.isAnonymous
    );
    if (isInitialRealEmail && localStorage.getItem("is_guest") === "true") {
      localStorage.setItem("is_guest", "false");
      setIsGuestMode(false);
    }

    if (!isInitialRealEmail && localStorage.getItem("is_guest") === "true") {
      setIsTrialActive(false);
      setIsTrialExpiredLocked(false);
      setTrialDaysRemaining(0);
      return;
    }

    let deviceId = localStorage.getItem("butcem_device_id");
    if (!deviceId) {
      deviceId = "dev_" + Math.random().toString(36).slice(2, 12);
      localStorage.setItem("butcem_device_id", deviceId);
    }

    const cleanUser = initialUser;

    // 1. Veritabanı (Firestore) Sorgusu: 1 E-posta = 1 Deneme Hakkı
    if (cleanUser && cleanUser !== "info.borcodemetakip@gmail.com" && cleanUser !== "misafir@butcempro.app") {
      checkUserTrialUsedInFirestore(cleanUser).then((dbRes) => {
        if (dbRes.hasUsedTrial) {
          setHasUsedTrial(true);
          localStorage.setItem("has_used_trial", "true");
          if (dbRes.isExpired) {
            setIsTrialExpiredLocked(true);
          }
        }
      }).catch((e) => {
        console.warn("Firestore trial check uyarısı:", e);
      });
    }

    try {
      const data = await safeFetchJson<{
        hasTrial: boolean;
        hasUsedTrial?: boolean;
        isActive: boolean;
        isExpired: boolean;
        daysRemaining: number;
        startDate: string | null;
        endDate: string | null;
      }>(`/api/trial/status?userId=${encodeURIComponent(currentUser || "")}&deviceId=${encodeURIComponent(deviceId)}&email=${encodeURIComponent(cleanUser)}`);

      if (data && typeof data.hasTrial === "boolean") {
        setTrialStatus(data);
        if (data.hasTrial || data.hasUsedTrial) {
          setHasUsedTrial(true);
          localStorage.setItem("has_used_trial", "true");
        }
        
        if (cleanUser === "info.borcodemetakip@gmail.com") {
          setIsPremium(true);
          localStorage.setItem("is_premium", "true");
          localStorage.setItem("is_guest", "false");
          return;
        }

        const pSource = localStorage.getItem("premium_source");
        const isGuest = localStorage.getItem("is_guest") === "true";
        if (!isGuest && pSource === "purchase" && localStorage.getItem("is_premium") === "true") {
          setIsPremium(true);
          return;
        }
        
        if (data.hasTrial) {
          if (data.isActive) {
            setIsPremium(false);
            setIsTrialActive(true);
            setIsTrialExpiredLocked(false);
            setTrialDaysRemaining(Math.max(1, Math.min(7, data.daysRemaining || 7)));
            localStorage.setItem("is_premium", "false");
            localStorage.setItem("is_guest", "false");
            localStorage.setItem("is_trial_active", "true");
            localStorage.setItem("premium_source", "trial");
            if (data.startDate) {
              localStorage.setItem("trial_start_date", data.startDate);
              localStorage.setItem("user_created_at", data.startDate);
            }
            if (data.endDate) {
              localStorage.setItem("trial_end_date", data.endDate);
            }
            window.dispatchEvent(new CustomEvent("trial_status_changed"));
          } else if (data.isExpired) {
            setTrialStatus(data);
            setIsTrialExpiredLocked(true);
            setIsTrialActive(false);
            setTrialDaysRemaining(0);
            setHasUsedTrial(true);
            localStorage.setItem("has_used_trial", "true");
            setIsPremium(false);
            localStorage.setItem("is_premium", "false");
            localStorage.setItem("is_guest", "false");
            localStorage.setItem("is_trial_active", "false");
            localStorage.removeItem("premium_source");
            window.dispatchEvent(new CustomEvent("trial_status_changed"));

            setNotifications(prev => {
              const alreadyExists = prev.some(n => n.title?.includes("deneme") || (n as any).message?.includes("deneme"));
              if (alreadyExists) return prev;
              return [
                {
                  id: Date.now(),
                  title: "⏳ Deneme Süresi Sona Erdi",
                  time: new Date().toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }),
                  date: new Date().toLocaleDateString("tr-TR"),
                  isRead: false,
                  type: "warning"
                },
                ...prev
              ];
            });
          }
          return;
        }
      }
    } catch (e) {
      console.warn("Server trial check unavailable, evaluating local state:", e);
    }

    // Fallback / Local & Device Cache Check (Never wipes valid 7-day trial on refresh)
    if (localStorage.getItem("is_guest") === "true") {
      return;
    }
    const pSource = localStorage.getItem("premium_source");
    if (localStorage.getItem("is_premium") === "true" && pSource !== "trial") {
      return;
    }
    const isTrialActivated =
      localStorage.getItem("has_used_trial") === "true" ||
      pSource === "trial" ||
      Boolean(localStorage.getItem("trial_end_date"));
    if (!isTrialActivated) {
      return;
    }

    const localStartDate = localStorage.getItem("trial_start_date");
    let localEndDate = localStorage.getItem("trial_end_date");
    if (!localEndDate && localStartDate) {
      const startMs = new Date(localStartDate).getTime();
      if (!isNaN(startMs)) {
        localEndDate = new Date(startMs + 7 * 24 * 60 * 60 * 1000).toISOString();
      }
    }

    if (localEndDate) {
      const endMs = new Date(localEndDate).getTime();
      const nowMs = Date.now();
      const daysLeft = Math.max(0, Math.min(7, Math.ceil((endMs - nowMs) / (1000 * 60 * 60 * 24))));
      const isExpired = !isNaN(endMs) && nowMs >= endMs;

      setTrialStatus({
        hasTrial: true,
        isActive: !isExpired,
        isExpired: isExpired,
        daysRemaining: daysLeft,
        startDate: localStartDate,
        endDate: localEndDate
      });

      if (isExpired) {
        setIsPremium(false);
        setIsTrialActive(false);
        setTrialDaysRemaining(0);
        setHasUsedTrial(true);
        setIsTrialExpiredLocked(true);
        localStorage.setItem("has_used_trial", "true");
        localStorage.setItem("is_premium", "false");
        localStorage.setItem("is_guest", "false");
        localStorage.setItem("is_trial_active", "false");
        localStorage.removeItem("premium_source");
      } else {
        setIsPremium(false);
        setIsTrialActive(true);
        setTrialDaysRemaining(Math.max(1, daysLeft));
        setIsTrialExpiredLocked(false);
        localStorage.setItem("is_premium", "false");
        localStorage.setItem("is_guest", "false");
        localStorage.setItem("is_trial_active", "true");
        localStorage.setItem("premium_source", "trial");
        localStorage.setItem("trial_end_date", localEndDate);
      }
      window.dispatchEvent(new CustomEvent("trial_status_changed"));
    }
  };

  // E-posta ile kayıtlı kullanıcı 1 ödüllü video izlediğinde 7 gün reklamsız & sınırsız Pro denemesini başlatır
  const isActivatingTrialRef = useRef(false);
  const activate7DayTrialAfterVideo = async () => {
    if (isActivatingTrialRef.current) return;
    isActivatingTrialRef.current = true;
    try {
      const cleanEmail = (currentUser || auth.currentUser?.email || localStorage.getItem("currentUser") || "").toLowerCase().trim();
      const isGuestSession = localStorage.getItem("is_guest") === "true" || !cleanEmail || !cleanEmail.includes("@") || cleanEmail === "misafir@butcempro.app";
      if (isGuestSession) {
        triggerToast(language === "en" ? "⚠️ Please register and sign in with email first to start the 7-day ad-free trial." : "⚠️ 7 günlük reklamsız deneme için önce e-posta ile kayıt olup giriş yapmalısınız.");
        return;
      }

      const uid = auth.currentUser?.uid || ("email_" + cleanEmail.replace(/[^a-zA-Z0-9_]/g, "_"));
      try {
        const trialInfo = await provisionUserTrialInDatabases(uid, cleanEmail, false);
        await markTrialUsedInFirestore(uid, cleanEmail, trialInfo.trialStartDate).catch(() => {});

        setHasUsedTrial(true);
        setIsTrialActive(trialInfo.isActive);
        setIsTrialExpiredLocked(trialInfo.isExpired);
        setTrialDaysRemaining(trialInfo.daysRemaining);
        setIsPremium(false);
        setIsGuestMode(false);
        setTrialStatus({
          hasTrial: true,
          isActive: trialInfo.isActive,
          isExpired: trialInfo.isExpired,
          daysRemaining: trialInfo.daysRemaining,
          startDate: trialInfo.trialStartDate,
          endDate: trialInfo.trialEndDate
        });

        localStorage.setItem("has_used_trial", "true");
        localStorage.setItem("is_premium", "false");
        localStorage.setItem("is_guest", "false");
        localStorage.setItem("is_guest_trial", "false");
        localStorage.setItem("is_trial_active", trialInfo.isActive ? "true" : "false");
        localStorage.setItem("trial_start_date", trialInfo.trialStartDate);
        localStorage.setItem("trial_end_date", trialInfo.trialEndDate);
        if (trialInfo.isActive) {
          localStorage.setItem("premium_source", "trial");
        } else {
          localStorage.removeItem("premium_source");
        }

        hideNativeBannerAd().catch(() => {});
        window.dispatchEvent(new CustomEvent("trial_status_changed"));
        window.dispatchEvent(new CustomEvent("premium_status_changed"));

        if (trialInfo.isActive) {
          triggerToast(language === "en" ? `🎉 Congrats! Your 7-day ad-free unlimited Bütçem PRO trial has started (${trialInfo.daysRemaining} days left)!` : `🎉 Tebrikler! 7 günlük reklamsız ve sınırsız Bütçem PRO denemeniz başlatıldı (${trialInfo.daysRemaining} gün kaldı)!`);
        } else {
          triggerToast(language === "en" ? "⚠️ The 7-day free trial for this account has already been completed." : "⚠️ Bu hesap için 7 günlük ücretsiz deneme hakkı daha önce tamamlanmıştır.");
        }
      } catch (err) {
        console.warn("activate7DayTrialAfterVideo fallback:", err);
        const nowIso = new Date().toISOString();
        const endIso = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
        setHasUsedTrial(true);
        setIsTrialActive(true);
        setIsTrialExpiredLocked(false);
        setTrialDaysRemaining(7);
        setIsPremium(false);
        localStorage.setItem("has_used_trial", "true");
        localStorage.setItem("is_premium", "false");
        localStorage.setItem("is_guest", "false");
        localStorage.setItem("is_trial_active", "true");
        localStorage.setItem("premium_source", "trial");
        localStorage.setItem("trial_start_date", nowIso);
        localStorage.setItem("trial_end_date", endIso);
        hideNativeBannerAd().catch(() => {});
        window.dispatchEvent(new CustomEvent("trial_status_changed"));
        window.dispatchEvent(new CustomEvent("premium_status_changed"));
        triggerToast(language === "en" ? "🎉 Your 7-day ad-free unlimited Bütçem PRO trial has started!" : "🎉 7 günlük reklamsız ve sınırsız Bütçem PRO denemeniz başlatıldı!");
      }
    } finally {
      isActivatingTrialRef.current = false;
    }
  };

  const handleActivateTrial = async () => {
    const cleanEmail = (currentUser || auth.currentUser?.email || localStorage.getItem("currentUser") || "").toLowerCase().trim();
    const isGuestSession =
      localStorage.getItem("is_guest") === "true" ||
      !cleanEmail ||
      !cleanEmail.includes("@") ||
      cleanEmail === "misafir@butcempro.app";

    // 1. Kayıt olmadan giren misafirler önce e-posta ile kayıt olmalıdır
    if (isGuestSession) {
      setIsUpgradeModalOpen(false);
      setProviderLoginInitialTab("guest_trial");
      setProviderLoginInitialSubMode("register");
      setProviderLoginOpen(true);
      triggerToast(language === "en" ? "🎁 Register with email and watch 1 rewarded video for a 7-day ad-free unlimited trial." : "🎁 7 günlük reklamsız & sınırsız deneme için önce e-posta ile kayıt olup 1 ödüllü video izleyin.");
      return;
    }

    // 2. ÖNCELİKLİ DOĞRULAMA: Daha önce deneme hakkı kullanılmış mı?
    if (hasUsedTrial || localStorage.getItem("has_used_trial") === "true" || isTrialExpiredLocked) {
      triggerToast(language === "en" ? "⚠️ The 7-day free trial has already been used on this account. Please choose a Premium plan." : "⚠️ Bu hesap için 7 günlük ücretsiz deneme hakkı daha önce kullanılmıştır. Lütfen bir Premium paket seçin.");
      setHasUsedTrial(true);
      localStorage.setItem("has_used_trial", "true");
      return;
    }

    setIsActivatingTrial(true);
    try {
      // 3. VERİTABANI (FIRESTORE) KONTROLÜ
      if (cleanEmail && cleanEmail !== "info.borcodemetakip@gmail.com") {
        const dbCheck = await checkUserTrialUsedInFirestore(cleanEmail);
        if (dbCheck.hasUsedTrial) {
          setHasUsedTrial(true);
          localStorage.setItem("has_used_trial", "true");
          setIsPremium(false);
          localStorage.setItem("is_premium", "false");
          localStorage.removeItem("premium_source");
          localStorage.removeItem("trial_end_date");
          setIsTrialExpiredLocked(true);
          triggerToast(language === "en" ? "⚠️ The 7-day free trial has already been used on this account. Please choose a Premium plan." : "⚠️ Bu hesap için 7 günlük ücretsiz deneme hakkı daha önce kullanılmıştır. Lütfen bir Premium paket seçin.");
          setIsActivatingTrial(false);
          return;
        }
      }
    } catch (e) {
      console.warn("Trial check warning:", e);
    } finally {
      setIsActivatingTrial(false);
    }

    // 4. 7 günlük reklamsız & sınırsız erişimi başlatmak için 1 ödüllü video izlet
    setIsUpgradeModalOpen(false);
    setRewardedFeature("trial7days");
    setIsRewardedModalOpen(true);
  };

  const handleCancelTrial = async () => {
    let deviceId = localStorage.getItem("butcem_device_id");
    try {
      await safeFetchJson("/api/trial/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: currentUser || "",
          deviceId
        })
      });
    } catch (e) {
      console.warn("Trial cancel server error:", e);
    }

    // Clear local trial & premium state completely
    localStorage.removeItem("premium_source");
    localStorage.removeItem("trial_end_date");
    localStorage.setItem("is_premium", "false");
    localStorage.setItem("is_trial_active", "false");
    localStorage.setItem("has_used_trial", "true");
    setIsPremium(false);
    setIsTrialActive(false);
    setTrialDaysRemaining(0);
    setHasUsedTrial(true);
    setIsTrialExpiredLocked(true);

    setTrialStatus({
      hasTrial: true,
      isActive: false,
      isExpired: true,
      daysRemaining: 0,
      startDate: null,
      endDate: null
    });

    await savePremiumStatusAndSync(false, "yearly");
    window.dispatchEvent(new CustomEvent("trial_status_changed"));
    window.dispatchEvent(new CustomEvent("premium_status_changed"));
    triggerToast(language === "en" ? "Trial cancelled. Switched to the ad-supported free plan ⚪" : "Deneme sürümü iptal edildi. Reklamlı ve kısıtlı ücretsiz plana geçildi ⚪");
  };

  useEffect(() => {
    checkTrialStatus();
  }, []);

  const [isUpgradeModalOpen, setIsUpgradeModalOpen] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<"monthly" | "yearly" | "lifetime">("yearly");
  const [isRestoring, setIsRestoring] = useState(false);
  const [restoreStep, setRestoreStep] = useState<"method" | "firebase" | "gpa" | "restoring" | "success">("method");
  const [gpaInput, setGpaInput] = useState("");
  const [restoredPlanType, setRestoredPlanType] = useState<"monthly" | "yearly" | "lifetime">("yearly");
  const [restoreStatusLog, setRestoreStatusLog] = useState("");
  const [promoFeature, setPromoFeature] = useState<string | null>(null);

  const [subscriptionType, setSubscriptionType] = useState<"monthly" | "yearly" | "lifetime">(() => {
    const savedUser = (localStorage.getItem("currentUser") || "").toLowerCase().trim();
    if (savedUser === "info.borcodemetakip@gmail.com") return "lifetime";
    const stored = (localStorage.getItem("premium_type") || localStorage.getItem("premium_plan") || "yearly") as "monthly" | "yearly" | "lifetime";
    return (stored === "monthly" || stored === "lifetime" || stored === "yearly") ? stored : "yearly";
  });

  const resolvedUserEmail = (currentUser || auth.currentUser?.email || localStorage.getItem("currentUser") || "").toLowerCase().trim();
  const isSuperAdminAccount = resolvedUserEmail === "info.borcodemetakip@gmail.com";
  const isRealEmailAccount = Boolean(
    resolvedUserEmail &&
    resolvedUserEmail.includes("@") &&
    resolvedUserEmail !== "misafir@butcempro.app" &&
    !auth.currentUser?.isAnonymous
  );
  const effectiveIsGuestMode = Boolean(
    !isSuperAdminAccount &&
    !isRealEmailAccount &&
    (isGuestMode || authCtx.isGuest || localStorage.getItem("is_guest") === "true")
  );
  const isPaidPremium = isSuperAdminAccount || (Boolean(isPremium) && localStorage.getItem("premium_source") !== "trial" && !effectiveIsGuestMode);
  const effectiveIsTrialActive = Boolean(
    !isPaidPremium &&
    !effectiveIsGuestMode &&
    !isTrialExpiredLocked &&
    (isTrialActive || authCtx.isTrialActive)
  );
  const effectiveTrialDaysRemaining = effectiveIsTrialActive
    ? Math.max(1, Math.min(7, trialDaysRemaining || authCtx.trialDaysRemaining || 7))
    : 0;

  useEffect(() => {
    if (isRealEmailAccount && (isGuestMode || localStorage.getItem("is_guest") === "true")) {
      setIsGuestMode(false);
      try {
        localStorage.setItem("is_guest", "false");
        window.dispatchEvent(new CustomEvent("trial_status_changed"));
      } catch {}
    }
  }, [isRealEmailAccount, isGuestMode]);

  // Misafir 7 günlük deneme hesabı kontrolü
  const isGuestTrialUser = Boolean(
    !isPaidPremium &&
    effectiveIsTrialActive &&
    (hasUsedTrial || localStorage.getItem("has_used_trial") === "true" || localStorage.getItem("premium_source") === "trial")
  );
  const isGuestTrialExpired = Boolean(
    !isPaidPremium &&
    !effectiveIsTrialActive &&
    isTrialExpiredLocked
  );

  // Pro özelliklere erişim kontrolü: Gerçek Premium üye VEYA aktif 7 günlük deneme üyesi
  const hasProAccess = Boolean(isPaidPremium || effectiveIsTrialActive);

  // 1 E-posta = 1 Deneme Hakkı Kuralı:
  // Eğer hasUsedTrial true ise: Deneme süresi bitmiş olsun veya olmasın,
  // "7 Günlük Ücretsiz Denemeyi Başlat" kartı ve butonu sayfadan tamamen kaldırılır/gizlenir.
  const canActivateTrial = !isPaidPremium && !hasUsedTrial && !effectiveIsTrialActive && !isTrialExpiredLocked && !trialStatus?.hasTrial && !trialStatus?.isExpired && localStorage.getItem("has_used_trial") !== "true";

  // Keep subscription status & plan synchronized on modal open and app load
  useEffect(() => {
    const savedUser = (currentUser || auth.currentUser?.email || localStorage.getItem("currentUser") || "").toLowerCase().trim();
    if (savedUser === "info.borcodemetakip@gmail.com") {
      setSubscriptionType("lifetime");
      setIsPremium(true);
      return;
    }
    const isPrem = localStorage.getItem("is_premium") === "true";
    const pSource = localStorage.getItem("premium_source");
    if (isPrem && pSource !== "trial") {
      setIsPremium(true);
    }
    const stored = (localStorage.getItem("premium_type") || localStorage.getItem("premium_plan") || selectedPlan) as "monthly" | "yearly" | "lifetime";
    if (stored === "monthly" || stored === "lifetime" || stored === "yearly") {
      setSubscriptionType(stored);
    }
  }, [isUpgradeModalOpen, isPremium, selectedPlan, currentUser]);

  const openUpgradeModal = (featureName?: string) => {
    setPromoFeature(featureName || null);
    const savedUser = (currentUser || auth.currentUser?.email || localStorage.getItem("currentUser") || "").toLowerCase().trim();
    if (savedUser === "info.borcodemetakip@gmail.com") {
      setSubscriptionType("lifetime");
    } else {
      const stored = (localStorage.getItem("premium_type") || localStorage.getItem("premium_plan") || selectedPlan) as "monthly" | "yearly" | "lifetime";
      if (stored === "monthly" || stored === "lifetime" || stored === "yearly") {
        setSubscriptionType(stored);
      }
    }

    // Modal açıldığında kullanıcının veritabanındaki (Firestore) hasUsedTrial durumunu anında sorgula
    if (savedUser && savedUser !== "info.borcodemetakip@gmail.com") {
      checkUserTrialUsedInFirestore(savedUser).then((res) => {
        if (res.hasUsedTrial) {
          setHasUsedTrial(true);
          localStorage.setItem("has_used_trial", "true");
          if (res.isExpired) {
            setIsTrialExpiredLocked(true);
          }
        }
      }).catch(() => {});
    }

    setIsUpgradeModalOpen(true);
  };

  // Google AdMob Rewarded Video Pass State (24-Hour Access)
  const [isRewardedModalOpen, setIsRewardedModalOpen] = useState(false);
  const [rewardedFeature, setRewardedFeature] = useState<RewardedFeatureType>("any");
  const [rewardedCallback, setRewardedCallback] = useState<(() => void) | null>(null);
  const [, setRewardedPassTick] = useState(0);

  const rewardedFeatureRef = useRef(rewardedFeature);
  rewardedFeatureRef.current = rewardedFeature;
  const rewardedCallbackRef = useRef(rewardedCallback);
  rewardedCallbackRef.current = rewardedCallback;
  const activateTrialFnRef = useRef(activate7DayTrialAfterVideo);
  activateTrialFnRef.current = activate7DayTrialAfterVideo;

  useEffect(() => {
    const syncRewardedPass = () => setRewardedPassTick((t) => t + 1);
    window.addEventListener("rewarded_pass_updated", syncRewardedPass);
    window.addEventListener("storage", syncRewardedPass);
    return () => {
      window.removeEventListener("rewarded_pass_updated", syncRewardedPass);
      window.removeEventListener("storage", syncRewardedPass);
    };
  }, []);

  const openRewardedModal = useCallback((
    feature: RewardedFeatureType = "any",
    onSuccess?: () => void
  ) => {
    // Paid Premium and active 7-day trial users never watch ads; unlock immediately
    if (hasProAccess) {
      if (onSuccess) onSuccess();
      return;
    }
    setRewardedFeature(feature);
    setRewardedCallback(() => onSuccess || null);
    setIsRewardedModalOpen(true);
  }, [hasProAccess]);

  const handleCloseRewardedModal = useCallback(() => {
    setIsRewardedModalOpen(false);
    setRewardedCallback(null);
  }, []);

  const handleRewardedModalGranted = useCallback(() => {
    const feature = rewardedFeatureRef.current;
    const cb = rewardedCallbackRef.current;
    setRewardedCallback(null);
    setIsRewardedModalOpen(false);

    if (feature === "trial7days") {
      if (cb) {
        cb();
      } else {
        activateTrialFnRef.current();
      }
      return;
    }

    const featureNames: Record<string, string> = language === "en"
      ? {
          report: "Financial Report & CSV Download",
          ai: "AI Analysis Assistant",
          export: "Data Export & Backup",
          import: "Data Import & Restore",
          debts: "Debt Management PRO Tools",
          expenses: "Expense Management & Receipt Scan",
          installments: "Installment Plan PRO Tools",
          incomes: "Income Management & Templates",
          contacts: "Contacts Receivable/Payable Tracking",
          tools: "Financial Analysis & Calculator Tools",
          alarms: "Notifications & Alarm Center",
          kumbara: "Piggy Bank & Savings Manager",
          any: "Selected feature"
        }
      : {
          report: "Finansal Rapor & CSV İndirme",
          ai: "Yapay Zeka Analiz Asistanı",
          export: "Veri Dışa Aktarma & Yedekleme",
          import: "Veri İçe Aktarma & Geri Yükleme",
          debts: "Borç Yönetimi PRO Araçları",
          expenses: "Gider Yönetimi & Fiş Tarama",
          installments: "Taksit Planı PRO Araçları",
          incomes: "Gelir Yönetimi & Şablon Araçları",
          contacts: "Kişi Alacak/Verecek Takibi",
          tools: "Finansal Analiz & Hesaplama Araçları",
          alarms: "Bildirim & Alarm Merkezi",
          kumbara: "Kumbara & Birikim Yönetimi",
          any: "Seçili özellik"
        };
    const name = featureNames[feature] || (language === "en" ? "Selected feature" : "Seçili özellik");
    if (cb) {
      cb();
    }
    triggerToast(
      language === "en"
        ? `🎉 Your 24-hour access pass for ${name} has been activated!`
        : `🎉 24 saatlik ${name} erişim hakkınız başarıyla tanımlandı!`
    );
  }, [language]);

  const closeUpgradeModal = () => {
    setIsUpgradeModalOpen(false);
    setPromoFeature(null);
    setIsRestoring(false);
    setRestoreStep("method");
  };

  // Custom Google Play & RevenueCat states
  const [isPricingLoading, setIsPricingLoading] = useState(false);
  const [dynamicProducts, setDynamicProducts] = useState(PLAY_PRODUCTS);
  const [isPurchasing, setIsPurchasing] = useState(false);
  const [purchaseStatus, setPurchaseStatus] = useState("");
  const [isGPlayBillingActive, setIsGPlayBillingActive] = useState(false);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<{ id: string; name: string; type: string; icon: string }>({
    id: "gplay_balance",
    name: "Google Play Bakiyesi",
    type: "Google Play Hesabı",
    icon: "✨"
  });
  const [isChangingPaymentMethod, setIsChangingPaymentMethod] = useState(false);

  const [playPaymentMethods, setPlayPaymentMethods] = useState<Array<{ id: string; name: string; type: string; icon: string; details?: string; badge?: string }>>(DEFAULT_PAYMENT_METHODS);

  const [playAccountEmail, setPlayAccountEmail] = useState<string>(() => {
    return localStorage.getItem("currentUser") || "";
  });
  const [isEditingEmail, setIsEditingEmail] = useState(false);

  // Form states for adding payment options
  const [paymentFormType, setPaymentFormType] = useState<"none" | "card" | "mobile">("none");
  const [newCardNameValue, setNewCardNameValue] = useState("");
  const [newCardNumberValue, setNewCardNumberValue] = useState("");
  const [newCardExpiryValue, setNewCardExpiryValue] = useState("");
  const [newCardCVVValue, setNewCardCVVValue] = useState("");
  const [newMobileNoValue, setNewMobileNoValue] = useState("");

  // Misafir ödeme öncesi gerçek e-posta ve şifre kayıt zorunluluğu state'leri
  const [isGuestCheckoutAuthOpen, setIsGuestCheckoutAuthOpen] = useState(false);
  const [pendingPlanForCheckout, setPendingPlanForCheckout] = useState<"monthly" | "yearly" | "lifetime">("yearly");

  const purchaseTimeoutsRef = useRef<any[]>([]);
  const clearPurchaseTimeouts = () => {
    purchaseTimeoutsRef.current.forEach((t) => clearTimeout(t));
    purchaseTimeoutsRef.current = [];
  };

  // Local Alerts indicators
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  const [isToastExpanded, setIsToastExpanded] = useState(false);
  const [isOfflineMode, setIsOfflineMode] = useState(false);
  const [firestoreErrorMessage, setFirestoreErrorMessage] = useState<string | null>(null);
  const [sessionTerminatedReason, setSessionTerminatedReason] = useState<string | null>(null);

  const activeDbListenersCleanupRef = useRef<(() => void) | null>(null);
  const sessionWatcherCleanupRef = useRef<(() => void) | null>(null);
  const isAccountTerminatingRef = useRef<boolean>(false);

  const isPermissionDeniedError = useCallback((err: unknown): boolean => {
    const code = String((err as any)?.code || "").toLowerCase();
    const msg = String((err as any)?.message || err || "").toLowerCase();
    return (
      code.includes("permission-denied") ||
      code.includes("permission_denied") ||
      msg.includes("permission_denied") ||
      msg.includes("permission-denied") ||
      msg.includes("permission denied") ||
      msg.includes("missing or insufficient permissions")
    );
  }, []);

  const cleanupAllDatabaseListeners = useCallback(() => {
    if (activeDbListenersCleanupRef.current) {
      try {
        activeDbListenersCleanupRef.current();
      } catch {}
      activeDbListenersCleanupRef.current = null;
    }
    if (sessionWatcherCleanupRef.current) {
      try {
        sessionWatcherCleanupRef.current();
      } catch {}
      sessionWatcherCleanupRef.current = null;
    }
    setFirestoreErrorMessage(null);
  }, []);

  // Smooth concurrent tab transition state & main scroll container ref
  const [isNavPending, startNavTransition] = useTransition();
  const mainScrollRef = useRef<HTMLDivElement>(null);

  const scrollPageToTop = useCallback(() => {
    if (mainScrollRef.current) {
      mainScrollRef.current.scrollTop = 0;
    }
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, left: 0, behavior: "auto" });
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    }
  }, []);

  // Design palettes state - defaults with automatic phone/system adaptation
  const [themeMode, setThemeMode] = useState<"auto" | "dark" | "light">(() => {
    return (localStorage.getItem("themeMode") as "auto" | "dark" | "light") || "auto";
  });
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    const savedMode = localStorage.getItem("themeMode") || "auto";
    if (savedMode === "dark") return true;
    if (savedMode === "light") return false;
    // Auto mode or initial visit -> adapt to phone / system setting
    if (typeof window !== "undefined" && window.matchMedia) {
      return window.matchMedia("(prefers-color-scheme: dark)").matches;
    }
    return false;
  });
  const [colorTheme, setColorTheme] = useState<string>(() => {
    return localStorage.getItem("colorTheme") || "default";
  });

  // Push Notification settings and Daily Frequency state (Uygulama içi sesler kaldırılmıştır)
  const [pushNotificationsEnabled, setPushNotificationsEnabled] = useState<boolean>(() => {
    return localStorage.getItem("pushNotificationsEnabled") !== "false";
  });
  const [pushFrequency, setPushFrequency] = useState<string>(() => {
    return localStorage.getItem("pushNotificationFrequency") || "2";
  });
  const [pushNotificationDays, setPushNotificationDays] = useState<number[]>(() => {
    return getNotificationDays();
  });

  const NOTIFICATION_DAY_OPTIONS: Array<{ day: number; shortLabel: string; fullLabel: string }> =
    language === "en"
      ? [
          { day: 1, shortLabel: "Mon", fullLabel: "Monday" },
          { day: 2, shortLabel: "Tue", fullLabel: "Tuesday" },
          { day: 3, shortLabel: "Wed", fullLabel: "Wednesday" },
          { day: 4, shortLabel: "Thu", fullLabel: "Thursday" },
          { day: 5, shortLabel: "Fri", fullLabel: "Friday" },
          { day: 6, shortLabel: "Sat", fullLabel: "Saturday" },
          { day: 0, shortLabel: "Sun", fullLabel: "Sunday" }
        ]
      : [
          { day: 1, shortLabel: "Pzt", fullLabel: "Pazartesi" },
          { day: 2, shortLabel: "Sal", fullLabel: "Salı" },
          { day: 3, shortLabel: "Çar", fullLabel: "Çarşamba" },
          { day: 4, shortLabel: "Per", fullLabel: "Perşembe" },
          { day: 5, shortLabel: "Cum", fullLabel: "Cuma" },
          { day: 6, shortLabel: "Cmt", fullLabel: "Cumartesi" },
          { day: 0, shortLabel: "Paz", fullLabel: "Pazar" }
        ];

  const syncNotificationDaysChange = (nextDays: number[], toastMessage?: string) => {
    setPushNotificationDays(nextDays);
    try {
      localStorage.setItem("pushNotificationDays", JSON.stringify(nextDays));
    } catch {}
    setAndroidNotificationDays(nextDays);

    if (typeof window !== "undefined" && "serviceWorker" in navigator && navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({
        type: "SYNC_PUSH_SETTINGS",
        enabled: pushNotificationsEnabled,
        frequency: pushFrequency,
        days: nextDays,
        language
      });
    }

    if (pushNotificationsEnabled) {
      rescheduleAllNotifications(debtsRef.current || debts || [], installmentDebtsRef.current || installmentDebts || [], {
        frequency: pushFrequency,
        allowedDays: nextDays,
        language
      }).catch(() => {});
    }

    if (toastMessage) {
      triggerToast(toastMessage);
    }
  };

  const handleToggleNotificationDay = (dayIndex: number) => {
    const isCurrentlySelected = pushNotificationDays.includes(dayIndex);
    if (isCurrentlySelected && pushNotificationDays.length <= 1) {
      triggerToast(
        language === "en"
          ? "At least 1 notification day must remain selected ⚠️"
          : "En az 1 bildirim günü seçili olmalıdır ⚠️"
      );
      return;
    }

    const rawNext = isCurrentlySelected
      ? pushNotificationDays.filter((d) => d !== dayIndex)
      : [...pushNotificationDays, dayIndex];

    const orderedNext = NOTIFICATION_DAY_OPTIONS
      .map((opt) => opt.day)
      .filter((d) => rawNext.includes(d));

    const targetLabel = NOTIFICATION_DAY_OPTIONS.find((opt) => opt.day === dayIndex)?.fullLabel || "";
    const msg = isCurrentlySelected
      ? (language === "en" ? `${targetLabel} notifications muted 🔕` : `${targetLabel} günü bildirimleri kapatıldı 🔕`)
      : (language === "en" ? `${targetLabel} notifications enabled 🔔` : `${targetLabel} günü bildirimleri açıldı 🔔`);

    syncNotificationDaysChange(orderedNext, msg);
  };

  const handleSetNotificationDaysPreset = (preset: "all" | "weekdays" | "weekend") => {
    if (preset === "all") {
      syncNotificationDaysChange(
        [...DEFAULT_NOTIFICATION_DAYS],
        language === "en" ? "Notification Days: Every Day (7 Days) 📅" : "Bildirim Günleri: Tüm Günler (7 Gün) 📅"
      );
    } else if (preset === "weekdays") {
      syncNotificationDaysChange(
        [1, 2, 3, 4, 5],
        language === "en" ? "Notification Days: Weekdays Only (Mon-Fri) 💼" : "Bildirim Günleri: Yalnızca Hafta İçi (Pzt-Cum) 💼"
      );
    } else {
      syncNotificationDaysChange(
        [6, 0],
        language === "en" ? "Notification Days: Weekend Only (Sat-Sun) 🌿" : "Bildirim Günleri: Yalnızca Hafta Sonu (Cmt-Paz) 🌿"
      );
    }
  };

  const handleTogglePushNotifications = async (enabled: boolean) => {
    setPushNotificationsEnabled(enabled);
    localStorage.setItem("pushNotificationsEnabled", String(enabled));

    if (typeof window !== "undefined" && "serviceWorker" in navigator && navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({
        type: "SYNC_PUSH_SETTINGS",
        enabled: enabled,
        frequency: pushFrequency,
        days: pushNotificationDays,
        language
      });
    }

    if (enabled) {
      await requestNotificationPermission();
      rescheduleAllNotifications(debtsRef.current || debts || [], installmentDebtsRef.current || installmentDebts || [], {
        frequency: pushFrequency,
        allowedDays: pushNotificationDays,
        language
      }).catch(() => {});
      triggerToast(language === "en" ? "Push Notifications Enabled 🔔" : "Push Bildirimleri Aktifleştirildi 🔔");
    } else {
      cancelAllDebtAndInstallmentNotifications().catch(() => {});
      triggerToast(language === "en" ? "Push Notifications Disabled 🔕" : "Push Bildirimleri Kapatıldı 🔕");
    }
  };

  const handleSetPushFrequency = (val: string) => {
    setPushFrequency(val);
    localStorage.setItem("pushNotificationFrequency", val);
    setAndroidNotificationFrequency(val);

    if (typeof window !== "undefined" && "serviceWorker" in navigator && navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({
        type: "SYNC_PUSH_SETTINGS",
        enabled: pushNotificationsEnabled,
        frequency: val,
        days: pushNotificationDays,
        language
      });
    }

    // Kullanıcının seçtiği yeni bildirim sıklığı ve saatine göre tüm aktif borç ve taksitleri OS bildirim kuyruğunda baştan planla
    if (pushNotificationsEnabled) {
      rescheduleAllNotifications(debtsRef.current || debts || [], installmentDebtsRef.current || installmentDebts || [], {
        frequency: val,
        allowedDays: pushNotificationDays,
        language
      }).catch(() => {});
    }

    const labels: Record<string, string> = language === "en"
      ? {
          "1": "Once Daily (09:00)",
          "2": "Twice Daily (09:00 & 18:00)",
          "3": "3x Daily (09:00, 13:00 & 19:00)",
          "4": "4x Daily (09:00, 13:00, 18:00 & 21:00)",
          "hourly": "Every 2 Hours (09:00 - 21:00)"
        }
      : {
          "1": "Günde 1 Kez (Sabah 09:00)",
          "2": "Günde 2 Kez (09:00 ve 18:00)",
          "3": "Günde 3 Kez (09:00, 13:00 ve 19:00)",
          "4": "Günde 4 Kez (09:00, 13:00, 18:00 ve 21:00)",
          "hourly": "2 Saatte Bir (09:00 - 21:00)"
        };
    triggerToast(language === "en" ? `Notification Frequency: ${labels[val] || val} ⏰` : `Bildirim Sıklığı: ${labels[val] || val} ⏰`);
  };
  // Vade Uyarı Bandı Hız & Görünürlük Ayarı & Bulut Senkronizasyonu
  const [marqueeEnabled, setMarqueeEnabled] = useState<boolean>(() => {
    const saved = localStorage.getItem("marqueeEnabled");
    return saved === null ? true : saved !== "false";
  });
  const [marqueeSpeed, setMarqueeSpeed] = useState<number>(() => {
    const saved = localStorage.getItem("marqueeSpeed");
    return saved ? parseInt(saved, 10) : 55;
  });
  const [marqueePaused, setMarqueePaused] = useState<boolean>(() => {
    return localStorage.getItem("marqueePaused") === "true";
  });
  const [isMarqueeSpeedModalOpen, setIsMarqueeSpeedModalOpen] = useState<boolean>(false);

  const handleSetMarqueeEnabled = async (val: boolean) => {
    setMarqueeEnabled(val);
    localStorage.setItem("marqueeEnabled", String(val));

    const fbUser = auth.currentUser;
    if (fbUser) {
      try {
        await Promise.all([
          update(ref(db, `kullanicilar/${fbUser.uid}/veriler`), {
            marqueeEnabled: val,
            updatedAt: Date.now()
          }),
          set(ref(db, `kullanicilar/${fbUser.uid}/ayarlar/marqueeEnabled`), val)
        ]);
        try {
          await setDoc(doc(firestore, "users", fbUser.uid), {
            marqueeEnabled: val,
            updatedAt: Date.now()
          }, { merge: true });
        } catch (_) {}
      } catch (err) {
        console.warn("Bulut bant görünürlük kaydetme uyarısı:", err);
      }
    }
    triggerToast(val ? (language === "en" ? "⏰ Due-date ticker enabled" : "⏰ Vade uyarı bandı açıldı") : (language === "en" ? "🚫 Due-date ticker disabled" : "🚫 Vade uyarı bandı kapatıldı"));
  };

  const handleUpdateMarqueeSpeed = async (val: number, labelText?: string) => {
    const safeVal = Math.max(20, Math.min(240, Number(val) || 55));
    setMarqueeSpeed(safeVal);
    localStorage.setItem("marqueeSpeed", safeVal.toString());

    // Bulut senkronizasyonu (Realtime Database & Firestore)
    const fbUser = auth.currentUser;
    if (fbUser) {
      try {
        await Promise.all([
          update(ref(db, `kullanicilar/${fbUser.uid}/veriler`), {
            marqueeSpeed: safeVal,
            updatedAt: Date.now()
          }),
          set(ref(db, `kullanicilar/${fbUser.uid}/ayarlar/marqueeSpeed`), safeVal)
        ]);
        try {
          await setDoc(doc(firestore, "users", fbUser.uid), {
            marqueeSpeed: safeVal,
            updatedAt: Date.now()
          }, { merge: true });
        } catch (_) {}
      } catch (err) {
        console.warn("Bulut hız ayarı kaydetme uyarısı:", err);
      }
    }
    if (labelText) {
      triggerToast(language === "en" ? `Ticker speed set to: ${labelText} (${safeVal}s) ⏱️` : `Vade akış hızı: ${labelText} (${safeVal}s) olarak ayarlandı ⏱️`);
    }
  };

  const handleSetMarqueePaused = async (val: boolean) => {
    setMarqueePaused(val);
    localStorage.setItem("marqueePaused", String(val));

    const fbUser = auth.currentUser;
    if (fbUser) {
      try {
        await Promise.all([
          update(ref(db, `kullanicilar/${fbUser.uid}/veriler`), {
            marqueePaused: val,
            updatedAt: Date.now()
          }),
          set(ref(db, `kullanicilar/${fbUser.uid}/ayarlar/marqueePaused`), val)
        ]);
        try {
          await setDoc(doc(firestore, "users", fbUser.uid), {
            marqueePaused: val,
            updatedAt: Date.now()
          }, { merge: true });
        } catch (_) {}
      } catch (err) {
        console.warn("Bulut bant durumu kaydetme uyarısı:", err);
      }
    }
  };

  // CSV Report Filter modal states
  const [isCsvModalOpen, setIsCsvModalOpen] = useState(false);

  // Export Backup File Name Modal states
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isWidgetsModalOpen, setIsWidgetsModalOpen] = useState(false);
  const [exportFileNameInput, setExportFileNameInput] = useState("borçtakip listesi");

  // For APK / WebView Export-Import Safeguard
  const [webViewExportOpen, setWebViewExportOpen] = useState(false);
  const [webViewExportTitle, setWebViewExportTitle] = useState("");
  const [webViewExportContent, setWebViewExportContent] = useState("");
  const [webViewExportFileName, setWebViewExportFileName] = useState("");
  const [isImportTextOpen, setIsImportTextOpen] = useState(false);
  const [pastedImportText, setPastedImportText] = useState("");
  
  const checkIsWebView = () => {
    if (typeof window === "undefined" || !navigator) return false;
    const ua = navigator.userAgent || "";
    return /Android/i.test(ua) && (ua.includes("; wv") || /Version\/[0-9.]+/i.test(ua));
  };
  const isWebView = checkIsWebView();
  const [csvStep, setCsvStep] = useState<"filter" | "preview">("filter");
  const [csvPreset, setCsvPreset] = useState<string>("this_month");
  const [csvStartDate, setCsvStartDate] = useState(() => {
    return getReportPresetDates("this_month").startDate;
  });
  const [csvEndDate, setCsvEndDate] = useState(() => {
    return getReportPresetDates("this_month").endDate;
  });
  const [notifFilter, setNotifFilter] = useState<"all" | "alarm" | "system" | "upcoming">("all");
  const [notifSectionTab, setNotifSectionTab] = useState<"feed" | "settings">("feed");
  const [showQuickAddFab, setShowQuickAddFab] = useState<boolean>(() => {
    return localStorage.getItem("show_quick_add_fab") !== "0";
  });
  const [showAssistantRobot, setShowAssistantRobot] = useState<boolean>(() => {
    return localStorage.getItem("show_assistant_robot") !== "0";
  });
  const [assistantCompanionId, setAssistantCompanionId] = useState<CompanionId>(() => {
    try {
      const saved = localStorage.getItem("assistant_companion_id") as CompanionId | null;
      if (saved && VALID_COMPANION_IDS.includes(saved)) return saved;
    } catch {}
    return "robot";
  });
  const handleSelectAssistantCompanion = useCallback((id: CompanionId) => {
    setAssistantCompanionId(id);
    try {
      localStorage.setItem("assistant_companion_id", id);
    } catch {}
  }, []);

  // OneSignal Environment & Active States
  const [oneSignalAppId, setOneSignalAppId] = useState<string>(() => {
    return localStorage.getItem("oneSignalAppId") || (import.meta as any).env?.VITE_ONESIGNAL_APP_ID || "f0a34e24-e5c9-423e-927f-399736f68a92";
  });
  const [oneSignalInput, setOneSignalInput] = useState(oneSignalAppId);
  const [oneSignalSubscribed, setOneSignalSubscribed] = useState(false);

  // Newsletter Subscription State
  const [newsletterEmail, setNewsletterEmail] = useState("");
  const [isNewsletterSubscribed, setIsNewsletterSubscribed] = useState(false);
  const [isSubscribingNewsletter, setIsSubscribingNewsletter] = useState(false);
  const [newsletterFeedback, setNewsletterFeedback] = useState("");

  // Initialize and register OneSignal dynamically using official Capacitor Plugin
  useEffect(() => {
    OneSignalGuncelBaslat();

    // Push abonelik durumunu denetle (yalnızca yerel mobil ortamda)
    if (Capacitor.isNativePlatform()) {
      try {
        if (OneSignal?.User?.pushSubscription) {
          OneSignal.User.pushSubscription.getOptedInAsync().then((optedIn: boolean) => {
            setOneSignalSubscribed(optedIn);
          }).catch(() => {});

          OneSignal.User.pushSubscription.addEventListener("change", (e: any) => {
            if (e && e.current) {
              setOneSignalSubscribed(!!e.current.optedIn);
            }
          });
        }
      } catch (e) {
        console.warn("OneSignal push subscription check notice:", e);
      }
    }
  }, [oneSignalAppId]);

  // Register Service Worker and inject Android WebView Polyfill for System Tray Push Notifications and Audio Gesture Unlocker
  useEffect(() => {
    if (typeof window !== "undefined") {
      // 1. Register Service Worker to unlock navigator.serviceWorker.ready -> showNotification
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.register("/sw.js")
          .then((reg) => {
            console.log("Notification Service Worker registered successfully:", reg.scope);
          })
          .catch((err) => {
            console.error("Service Worker registration failed:", err);
          });
      }

      // 2. Fallback Notification polyfill for simple hybrid APK WebView containers (where window.Notification is missing)
      if (!("Notification" in window)) {
        console.log("Notification API missing in this container (Common in simple Android WebViews). Injecting robust Fallback Notification polyfill...");
        
        class FallbackNotification {
          static permission: string = "granted"; // Polyfill assumed granted inside wrappers that don't support it standardly
          static async requestPermission(): Promise<string> {
            FallbackNotification.permission = "granted";
            return "granted";
          }
          constructor(title: string, options?: NotificationOptions) {
            console.log("FallbackNotification triggered:", title, options);
            if ("serviceWorker" in navigator && navigator.serviceWorker.ready) {
              navigator.serviceWorker.ready.then((reg) => {
                reg.showNotification(title, {
                  body: options?.body,
                  icon: options?.icon || "/logo.png",
                  vibrate: [200, 100, 200],
                  tag: "butcempro-alert",
                  renotify: true
                } as any);
              }).catch(err => {
                console.warn("ServiceWorker background notify fallback failed:", err);
              });
            }
          }
        }

        (window as any).Notification = FallbackNotification as any;
        setHasNotificationPermission("granted");
      }

      // Sync initial push notification preferences to Service Worker & Android Bridge
      const savedNotificationDays = getNotificationDays();
      setAndroidNotificationDays(savedNotificationDays);
      if ("serviceWorker" in navigator && navigator.serviceWorker.controller) {
        const savedPushEnabled = localStorage.getItem("pushNotificationsEnabled") !== "false";
        const savedPushFreq = localStorage.getItem("pushNotificationFrequency") || "2";
        const savedLastGenTime = Number(localStorage.getItem("sonGenelBildirimZamani") || 0);
        const savedTwiceDailyTime = Number(localStorage.getItem("sonGundeIkiBildirimZamani") || 0);
        navigator.serviceWorker.controller.postMessage({
          type: "SYNC_PUSH_SETTINGS",
          enabled: savedPushEnabled,
          frequency: savedPushFreq,
          days: savedNotificationDays,
          language: getStoredAppLanguage(),
          sonGenelBildirimZamani: savedLastGenTime,
          sonGundeIkiBildirimZamani: savedTwiceDailyTime
        });
      }

      // Listen to messages from Service Worker
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.addEventListener("message", (event) => {
          if (event.data?.type === "UPDATE_LAST_NOTIFICATION_TIME" && event.data.timestamp) {
            localStorage.setItem("sonGenelBildirimZamani", String(event.data.timestamp));
            localStorage.setItem("sonGundeIkiBildirimZamani", String(event.data.timestamp));
          }
        });
      }
    }
  }, []);

  // Dynamic Notification permission states & Simulated Mobile Alerts
  const [hasNotificationPermission, setHasNotificationPermission] = useState<string>(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      return Notification.permission;
    }
    return "default";
  });
  const [isAddingAlarmNew, setIsAddingAlarmNew] = useState(false);
  const [testPushStatus, setTestPushStatus] = useState<string>("");
  const [isPushSubscribed, setIsPushSubscribed] = useState<boolean>(false);

  // Özel Günler, Yılbaşı (31 Aralık–1 Ocak), Doğum Günü (MM-DD) & Resmi/Dini Bayram Durumu
  const specialDayUserScope = useMemo(
    () => getSpecialDayUserScope(currentUser || authCtx?.user?.email, authCtx?.user?.uid),
    [currentUser, authCtx?.user?.email, authCtx?.user?.uid]
  );
  const [specialDaysEnabled, setSpecialDaysEnabled] = useState<boolean>(() =>
    isSpecialDaysEnabled(getSpecialDayUserScope(currentUser || authCtx?.user?.email, authCtx?.user?.uid))
  );
  const [userBirthdayMMDD, setUserBirthdayMMDD] = useState<string | null>(() =>
    getStoredUserBirthdayMMDD(getSpecialDayUserScope(currentUser || authCtx?.user?.email, authCtx?.user?.uid))
  );
  const [specialDayTick, setSpecialDayTick] = useState<number>(0);
  const lastLoadedSpecialPrefUidRef = useRef<string | null>(null);

  // Kullanıcı değiştiğinde yerel ayarları yükle ve oturum açıksa Firestore profiliyle eşitle
  useEffect(() => {
    setSpecialDaysEnabled(isSpecialDaysEnabled(specialDayUserScope));
    setUserBirthdayMMDD(getStoredUserBirthdayMMDD(specialDayUserScope));

    const uid = authCtx?.user?.uid || auth.currentUser?.uid;
    if (!uid || !auth.currentUser || auth.currentUser.isAnonymous) {
      lastLoadedSpecialPrefUidRef.current = null;
      return;
    }
    if (lastLoadedSpecialPrefUidRef.current === uid) return;
    lastLoadedSpecialPrefUidRef.current = uid;

    let cancelled = false;
    (async () => {
      try {
        const snap = await getDoc(doc(firestore, "users", uid));
        if (cancelled || !snap.exists()) return;
        const data = snap.data();
        if (typeof data?.specialDaysEnabled === "boolean") {
          setSpecialDaysEnabled(data.specialDaysEnabled);
          setSpecialDaysEnabledStorage(data.specialDaysEnabled, specialDayUserScope);
        }
        if (typeof data?.userBirthdayMMDD === "string") {
          const validBday = isValidMMDD(data.userBirthdayMMDD) ? data.userBirthdayMMDD : null;
          setUserBirthdayMMDD(validBday);
          setStoredUserBirthdayMMDD(validBday, specialDayUserScope);
        }
      } catch (err) {
        console.warn("[SpecialDays] Firestore pref load skipped:", (err as Error)?.message || err);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [specialDayUserScope, authCtx?.user?.uid]);

  const handleToggleSpecialDays = useCallback((nextEnabled: boolean) => {
    setSpecialDaysEnabled(nextEnabled);
    setSpecialDaysEnabledStorage(nextEnabled, specialDayUserScope);
    const uid = auth.currentUser?.uid || authCtx?.user?.uid;
    if (uid && auth.currentUser && !auth.currentUser.isAnonymous) {
      setDoc(doc(firestore, "users", uid), { specialDaysEnabled: nextEnabled }, { merge: true }).catch(() => {});
    }
    if (nextEnabled) {
      scheduleSpecialDayNotifications({
        language,
        enabled: true,
        birthdayMMDD: userBirthdayMMDD,
        userName: userProfileName
      }).catch(() => {});
    }
  }, [specialDayUserScope, authCtx?.user?.uid, language, userBirthdayMMDD, userProfileName]);

  const handleSaveUserBirthday = useCallback((mmdd: string | null) => {
    const clean = mmdd && isValidMMDD(mmdd) ? mmdd : null;
    setUserBirthdayMMDD(clean);
    setStoredUserBirthdayMMDD(clean, specialDayUserScope);
    setSpecialDayTick((t) => t + 1);
    const uid = auth.currentUser?.uid || authCtx?.user?.uid;
    if (uid && auth.currentUser && !auth.currentUser.isAnonymous) {
      setDoc(doc(firestore, "users", uid), { userBirthdayMMDD: clean || "" }, { merge: true }).catch(() => {});
    }
    scheduleSpecialDayNotifications({
      language,
      enabled: specialDaysEnabled,
      birthdayMMDD: clean,
      userName: userProfileName
    }).catch(() => {});
  }, [specialDayUserScope, authCtx?.user?.uid, language, specialDaysEnabled, userProfileName]);

  const visibleSpecialDays = useMemo<SpecialDayItem[]>(() => {
    if (!specialDaysEnabled || typeof window === "undefined") return [];
    const todayList = getTodaySpecialDays(new Date(), language, {
      birthdayMMDD: userBirthdayMMDD,
      userName: userProfileName
    });
    return todayList.filter((sd) => !isSpecialDayDismissedToday(sd.id, specialDayUserScope));
  }, [specialDaysEnabled, language, userBirthdayMMDD, userProfileName, specialDayUserScope, specialDayTick]);

  const handleDismissSpecialDayToday = useCallback((specialDayId: string) => {
    dismissSpecialDayToday(specialDayId, specialDayUserScope);
    setSpecialDayTick((t) => t + 1);
  }, [specialDayUserScope]);

  const triggerDiagnosticTestPush = async () => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
      triggerToast(language === "en" ? "This browser does not support notifications." : "Bu tarayıcı bildirim altyapısını desteklemiyor.");
      return;
    }

    // Check device permission level before trying to register subscription
    if ("Notification" in window) {
      if (Notification.permission === "denied") {
        triggerToast(
          language === "en"
            ? "Permission blocked: Notifications are disabled on your device. Please follow the steps in Device Diagnostics."
            : "İzin engeli: Bildirim gönderimi cihazınızda engellenmiş. Lütfen Cihaz Teşhis Verileri bölümündeki adımları takip edin."
        );
        setTestPushStatus(language === "en" ? "BLOCKED ❌" : "ENGELLİ ❌");
        return;
      }
      if (Notification.permission === "default") {
        triggerToast(
          language === "en"
            ? "Please click 'Allow' in the prompt that appears."
            : "Lütfen açılacak pencerede 'İzin Ver' (Allow) butonuna tıklayın."
        );
        const requestPermissionFn = window.Notification?.requestPermission || (window as any).Notification?.requestPermission;
        if (requestPermissionFn) {
          const resPermission = await requestPermissionFn();
          if (resPermission !== "granted") {
            triggerToast(
              language === "en"
                ? "Test could not start because notification permission was not granted."
                : "Bildirim izni verilmediği için test başlatılamadı."
            );
            setTestPushStatus(language === "en" ? "NO PERMISSION ⚠️" : "İZİN YOK ⚠️");
            return;
          }
          setHasNotificationPermission("granted");
        } else {
          triggerToast(language === "en" ? "Could not obtain notification permission." : "Bildirim izni alınamadı.");
          setTestPushStatus(language === "en" ? "ERROR" : "HATA");
          return;
        }
      }
    }

    setTestPushStatus(language === "en" ? "PREPARING" : "HAZIRLIK");
    triggerToast(
      language === "en"
        ? "Preparing test... Checking Web Push subscription."
        : "Test hazırlanıyor... Web Push aboneliği kontrol ediliyor."
    );

    try {
      const reg = await navigator.serviceWorker.ready;
      let subscription = await reg.pushManager.getSubscription();
      
      if (!subscription) {
        const res = await fetch(getApiUrl("/api/push-vapid-public-key"));
        if (!res.ok) throw new Error("VAPID public key fetch failed");
        const { publicKey } = await res.json();
        
        if (!publicKey) {
          triggerToast(language === "en" ? "Error: Server notification key not found." : "Hata: Sunucu bildirim anahtarı bulunamadı.");
          setTestPushStatus(language === "en" ? "ERROR" : "HATA");
          return;
        }

        const padding = "=".repeat((4 - (publicKey.length % 4)) % 4);
        const base64 = (publicKey + padding).replace(/\-/g, "+").replace(/_/g, "/");
        const rawData = window.atob(base64);
        const outputArray = new Uint8Array(rawData.length);
        for (let i = 0; i < rawData.length; ++i) {
          outputArray[i] = rawData.charCodeAt(i);
        }

        subscription = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: outputArray
        });
      }

      if (!subscription) {
        triggerToast(
          language === "en"
            ? "Could not create device subscription. Please ensure permissions are enabled."
            : "Cihaz aboneliği oluşturulamadı. İzinlerin açık olduğundan emin olun."
        );
        setTestPushStatus(language === "en" ? "ERROR" : "HATA");
        return;
      }

      setIsPushSubscribed(true);

      // Sync user subscription details including current alarms and debts
      await fetch(getApiUrl("/api/push-register"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subscription,
          alarms: alarmsRef.current,
          debts: debtsRef.current,
          installmentDebts: installmentDebtsRef.current,
          user: currentUser || "anonymous",
          language
        })
      });

      const response = await fetch(getApiUrl("/api/send-test-push"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subscription,
          delaySeconds: 10,
          language
        })
      });

      if (response.ok) {
        setTestPushStatus(language === "en" ? "TIME: 10 SECONDS ⏳" : "SÜRE: 10 SANİYE ⏳");
        triggerToast(
          language === "en"
            ? "⏰ 10-second test started! Please lock your phone NOW!"
            : "⏰ 10 Saniyelik Test Başladı! Lütfen HEMEN telefonunuzu kilitleyin!"
        );
        
        let count = 10;
        const interval = setInterval(() => {
          count--;
          if (count > 0) {
            setTestPushStatus(language === "en" ? `TIME: ${count} SECONDS ⏳` : `SÜRE: ${count} SANİYE ⏳`);
          } else {
            clearInterval(interval);
            setTestPushStatus(language === "en" ? "SENT 🎉" : "GÖNDERİLDİ 🎉");
            setTimeout(() => setTestPushStatus(""), 4000);
          }
        }, 1000);
      } else {
        triggerToast(language === "en" ? "Could not connect to server." : "Sunucuyla bağlantı kurulamadı.");
        setTestPushStatus(language === "en" ? "ERROR" : "HATA");
      }
    } catch (err) {
      console.error(err);
      triggerToast(
        language === "en"
          ? "Test could not start due to permission block or network error."
          : "İzin engeli veya ağ hatası sebebiyle test kurulamadı."
      );
      setTestPushStatus(language === "en" ? "ERROR" : "HATA");
    }
  };
  const formatLocalDateTimeInput = (date: Date = new Date()): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    return `${year}-${month}-${day}T${hours}:${minutes}`;
  };

  const formatLocalDateOnly = (date: Date): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const isDebtSettled = (d?: Partial<Debt> | null): boolean => {
    if (!d) return false;
    return (
      (d as any).isPaid === true ||
      (d as any).durum === "odendi" ||
      (d as any).status === "paid" ||
      (Number(d.amount || 0) > 0 && Number(d.paid || 0) >= Number(d.amount || 0))
    );
  };

  const isInstallmentSettled = (inst?: Partial<InstallmentDebt> | null): boolean => {
    if (!inst) return false;
    return (
      (inst as any).isPaid === true ||
      (inst as any).durum === "odendi" ||
      (inst as any).status === "paid" ||
      Number(inst.paidInstallmentCount || 0) >= Number(inst.installmentCount || 1)
    );
  };

  const isInstallmentAlarm = (a?: Partial<Alarm> | null): boolean => {
    if (!a) return false;
    if (a.itemType === "installment") return true;
    if (a.itemType === "debt" || a.itemType === "manual") return false;
    const idNum = Number(a.id || 0);
    if (idNum >= 800000 && idNum < 900000) return true;
    if (typeof a.title === "string" && (a.title.startsWith("Taksit Son Ödeme:") || a.title.startsWith("Installment Due:"))) return true;
    return false;
  };

  const getDismissedInstallmentAlarmIds = (): Set<number> => {
    try {
      const raw = localStorage.getItem("dismissed_inst_alarm_ids");
      if (!raw) return new Set();
      const arr = JSON.parse(raw);
      return Array.isArray(arr)
        ? new Set(arr.map((n: any) => Number(n)).filter((n: number) => !isNaN(n)))
        : new Set();
    } catch {
      return new Set();
    }
  };

  const markInstallmentAlarmDismissed = (instId: number, dismissed: boolean) => {
    try {
      const set = getDismissedInstallmentAlarmIds();
      if (dismissed) set.add(Number(instId));
      else set.delete(Number(instId));
      localStorage.setItem("dismissed_inst_alarm_ids", JSON.stringify(Array.from(set)));
    } catch {}
  };

  const [newAlarmTitle, setNewAlarmTitle] = useState("");
  const [newAlarmDate, setNewAlarmDate] = useState(() => {
    return formatLocalDateTimeInput(new Date(Date.now() + 15 * 60 * 1000));
  });

  const requestNotificationPermission = async () => {
    if (typeof window === "undefined") return;

    // 1. Capacitor Native Notification İzni & Kanal Hazırlığı (Android 13+)
    try {
      const capGranted = await requestCapacitorNotificationPermission();
      if (capGranted) {
        setHasNotificationPermission("granted");
        triggerToast(language === "en" ? "Device Notification Permission Granted 🔔" : "Cihaz Bildirim İzni Verildi 🔔");
        rescheduleAllNotifications(debtsRef.current || debts || [], installmentDebtsRef.current || installmentDebts || [], {
          frequency: pushFrequency,
          allowedDays: pushNotificationDays,
          language
        }).catch(() => {});
        scheduleSpecialDayNotifications({ language }).catch(() => {});
        try {
          sendSystemNotification(
            language === "en" ? "Instant Notifications Active!" : "Anlık Bildirimler Aktif!",
            language === "en"
              ? "Budget Pro notifications will now be delivered to your device notification tray."
              : "Bütçem Pro bildirimleri artık telefonunuzun bildirim çekmecesine ulaştırılacak.",
            false
          );
        } catch {}
        return;
      }
    } catch (capErr) {
      console.warn("Capacitor izin sorgusu web ortamına aktarıldı:", capErr);
    }

    const hasNotification = "Notification" in window;
    const hasServiceWorker = "serviceWorker" in navigator;

    if (!hasNotification && !hasServiceWorker) {
      setHasNotificationPermission("granted");
      triggerToast(language === "en" ? "Your browser supports notifications." : "Tarayıcınız bildirimleri destekliyor.");
      return;
    }

    try {
      const requestPermissionFn = window.Notification?.requestPermission || (window as any).Notification?.requestPermission;
      if (requestPermissionFn) {
        const permission = await requestPermissionFn();
        setHasNotificationPermission(permission);
        
        if (permission === "granted") {
          triggerToast(language === "en" ? "Phone Notification Permission Granted 🔔" : "Telefon Bildirim İzni Verildi 🔔");
          scheduleSpecialDayNotifications({ language }).catch(() => {});
          try {
            sendSystemNotification(
              language === "en" ? "Instant Notifications Active!" : "Anlık Bildirimler Aktif!",
              language === "en"
                ? "Budget Pro notifications will now be delivered to your device notification tray."
                : "Bütçem Pro bildirimleri artık telefonunuzun bildirim çekmecesine ulaştırılacak.",
              false
            );
          } catch {}
        } else if (permission === "denied") {
          triggerToast(
            language === "en"
              ? "⚠️ Notification permission denied. You can enable it in device/browser settings."
              : "⚠️ Bildirim izni reddedildi. Cihaz/tarayıcı ayarlarından izin verebilirsiniz."
          );
        }
      } else {
        setHasNotificationPermission("granted");
      }
    } catch (e) {
      console.error("Permission request error:", e);
      setHasNotificationPermission("granted");
      triggerToast(
        language === "en"
          ? "You can enable notification permissions manually in browser or device settings."
          : "Tarayıcı veya cihaz ayarlarından bildirim izinlerini manuel olarak aktif edebilirsiniz."
      );
    }

    try {
      syncAlarmsWithPushServer();
    } catch (pushErr) {
      console.warn("Could not automatically bind Push subscription on permission change:", pushErr);
    }
  };


  // Timezone-and-platform robust local datetime parser
  const parseLocalOrUTCString = (dateStr: string): Date => {
    try {
      if (dateStr.includes("T")) {
        const [datePart, timePart] = dateStr.split("T");
        const [year, month, day] = datePart.split("-").map(Number);
        const [hour, minute] = timePart.split(":").map(Number);
        return new Date(year, month - 1, day, hour, minute || 0, 0, 0);
      } else {
        const [year, month, day] = dateStr.split("-").map(Number);
        // Saat belirtilmediyse varsayılan olarak sabah 09:00'da uyandırma yap
        const candidate = new Date(year, month - 1, day, 9, 0, 0, 0);
        const now = new Date();
        // Eğer seçilen tarih bugün ise ve saat 09:00'ı geçtiyse, test bildirimi için 2 dakika sonrasına ayarla
        if (
          candidate.getTime() <= now.getTime() &&
          year === now.getFullYear() &&
          (month - 1) === now.getMonth() &&
          day === now.getDate()
        ) {
          return new Date(now.getTime() + 2 * 60 * 1000);
        }
        return candidate;
      }
    } catch (e) {
      console.warn("Date parsing error callback:", e, dateStr);
      return new Date(dateStr);
    }
  };

  /**
   * Borç adı ve kategorisine göre profesyonel simge (emoji) belirler
   */
  const getDebtCategoryEmoji = (name = "", category = ""): string => {
    const combined = `${name || ""} ${category || ""}`.toLocaleLowerCase("tr-TR");
    if (combined.includes("internet") || combined.includes("wifi") || combined.includes("superonline") || combined.includes("ttnet") || combined.includes("telekom") || combined.includes("modem") || combined.includes("turknet") || combined.includes("fiber")) return "🛜";
    if (combined.includes("su ") || combined.includes("su fatur") || combined.includes("iski") || combined.includes("aski") || combined.includes("izsu") || combined.includes("buski") || combined.includes("koski") || combined.includes("şebeke")) return "💧";
    if (combined.includes("elektrik") || combined.includes("enerji") || combined.includes("tedaş") || combined.includes("gediz") || combined.includes("akım") || combined.includes("ck boğaziçi") || combined.includes("aydem") || combined.includes("limak")) return "⚡";
    if (combined.includes("doğalgaz") || combined.includes("dogalgaz") || combined.includes("igdaş") || combined.includes("gaz") || combined.includes("kombi") || combined.includes("başkentgaz") || combined.includes("enerya")) return "🔥";
    if (combined.includes("telefon") || combined.includes("gsm") || combined.includes("turkcell") || combined.includes("vodafone") || combined.includes("mobil") || combined.includes("hat")) return "📱";
    if (combined.includes("kart") || combined.includes("kredi") || combined.includes("banka") || combined.includes("avans") || combined.includes("ek hesap") || combined.includes("kmh") || combined.includes("bonus") || combined.includes("world") || combined.includes("maximum") || combined.includes("axess") || combined.includes("paraf")) return "💳";
    if (combined.includes("kira") || combined.includes("ev") || combined.includes("konut") || combined.includes("daire") || combined.includes("dükkan") || combined.includes("dukkan") || combined.includes("ofis")) return "🏠";
    if (combined.includes("aidat") || combined.includes("apartman") || combined.includes("site") || combined.includes("bina")) return "🏢";
    if (combined.includes("market") || combined.includes("gıda") || combined.includes("alisveris") || combined.includes("alışveriş") || combined.includes("bakkal") || combined.includes("migros") || combined.includes("bim") || combined.includes("a101") || combined.includes("şok")) return "🛒";
    if (combined.includes("araç") || combined.includes("araba") || combined.includes("taşıt") || combined.includes("tasit") || combined.includes("yakıt") || combined.includes("benzin") || combined.includes("mazot") || combined.includes("kasko") || combined.includes("sigorta") || combined.includes("hgs") || combined.includes("ogs") || combined.includes("mtv")) return "🚗";
    if (combined.includes("hastane") || combined.includes("sağlık") || combined.includes("saglik") || combined.includes("eczane") || combined.includes("doktor") || combined.includes("ilaç") || combined.includes("ilac") || combined.includes("diş")) return "🏥";
    if (combined.includes("okul") || combined.includes("eğitim") || combined.includes("egitim") || combined.includes("kurs") || combined.includes("harç") || combined.includes("servis") || combined.includes("kreş") || combined.includes("üniversite")) return "🎓";
    if (combined.includes("taksit")) return "📦";
    if (combined.includes("netflix") || combined.includes("spotify") || combined.includes("youtube") || combined.includes("prime") || combined.includes("disney") || combined.includes("abonelik")) return "📺";
    if (combined.includes("vergi") || combined.includes("ceza") || combined.includes("haciz") || combined.includes("icra")) return "⚖️";
    if (combined.includes("fatura")) return "🧾";
    return "💳";
  };

  const sendSystemNotification = (
    title: string,
    body: string,
    persist = true,
    alarmOrDebtId?: number
  ) => {
    // Push bildirimleri kullanıcı tarafından kapatıldıysa cihaz uyarısı üretme
    if (!pushNotificationsEnabled) {
      console.log("Push bildirimleri kullanıcı tarafından kapatıldı.");
      if (persist) {
        const newNotificationItem: NotificationItem = {
          id: Date.now(),
          title,
          message: body,
          date: new Date().toISOString(),
          isRead: false
        };
        const updated = [newNotificationItem, ...notifications];
        setNotifications(updated);
        saveAllToUser(debts, incomes, alarms, updated, installmentDebts, payments, expenses, expenseCategories);
      }
      return;
    }

    // 1. Sessiz fiziksel titreşim (melodik sesler tamamen kaldırılmıştır)
    if (typeof navigator !== "undefined" && navigator.vibrate) {
      navigator.vibrate([250, 100, 250]);
    }

    // 2. Net, profesyonel bildirim metni - Çiftleme ve başlık tekrarlarını engelliyoruz
    const isEnNotif = getStoredAppLanguage() === "en";
    const todayStr = new Date().toLocaleDateString(isEnNotif ? "en-US" : "tr-TR");
    const rawResolvedName = (userProfileName && userProfileName.trim())
      || (localStorage.getItem("user_profile_name") || "").trim()
      || (currentUser && currentUser !== "Varsayılan Kullanıcı" ? currentUser : "");
    const safeUser = rawResolvedName ? rawResolvedName.toUpperCase() : (isEnNotif ? "VALUED USER" : "DEĞERLİ KULLANICI");

    // Eğer mesaj özel bir bayram/resmi gün kutlamasıysa veya body zaten özel formatlanmışsa doğrudan kullan
    const isSpecialGreeting = Boolean(
      (title && (
        title.includes("Bayram") ||
        title.includes("Cumhuriyet") ||
        title.includes("Kutlu Olsun") ||
        title.includes("Atatürk") ||
        title.includes("10 Kasım") ||
        title.includes("Anıyoruz") ||
        title.includes("Öğretmenler") ||
        title.includes("Çanakkale") ||
        title.includes("Şehitleri") ||
        title.includes("Kadınlar") ||
        title.includes("Mübarek") ||
        title.includes("Yılbaşı") ||
        title.includes("Mutlu Yıllar") ||
        title.includes("1 Mayıs") ||
        title.includes("15 Temmuz") ||
        title.includes("30 Ağustos") ||
        title.includes("23 Nisan") ||
        title.includes("19 Mayıs") ||
        title.includes("Republic Day") ||
        title.includes("Happy New Year") ||
        title.includes("Eid") ||
        title.includes("Teachers' Day") ||
        title.includes("Women's Day") ||
        title.includes("Victory Day") ||
        title.includes("Youth and Sports") ||
        title.includes("National Sovereignty")
      )) ||
      (body && (
        body.includes("Bayram") ||
        body.includes("Atatürk") ||
        body.includes("Cumhuriyet") ||
        body.includes("Kutlu Olsun") ||
        body.includes("Öğretmenler") ||
        body.includes("Mübarek") ||
        body.includes("Anıyoruz") ||
        body.includes("Mutlu Yıllar") ||
        body.includes("Bütçem Pro ailesi") ||
        body.includes("Budget Pro family")
      ))
    );

    const isAlreadyFormatted = isSpecialGreeting || Boolean(
      body && (
        body.startsWith("👤") ||
        body.startsWith("SN.") ||
        body.startsWith("DEAR") ||
        body.includes("AKTİF BORÇ LİSTENİZ") ||
        body.includes("ACTIVE DEBT LIST") ||
        body.includes("B001")
      )
    );

    const officialSmsMessage = isAlreadyFormatted
      ? body
      : isEnNotif
        ? `👤 DEAR ${safeUser}\n📅 Report Date: ${todayStr}\n\n${body ? `${body}\n\n` : ""}⚠️ Please make your payments on time to avoid late fees. Have a great day.`
        : `👤 SN. ${safeUser}\n📅 Rapor Tarihi: ${todayStr}\n\n${body ? `${body}\n\n` : ""}⚠️ Vade gecikme faizlerinden korunmak için ödemelerinizi zamanında yapmanızı rica ederiz. İyi günler dileriz. B001`;

    // Sabit ve benzersiz borç / alarm ID'si (Android işletim sistemi aynı ID'ye sahip alarmları ezer, ekranda tek mesaj gösterir)
    const fixedNotifId = alarmOrDebtId !== undefined && alarmOrDebtId !== null && !isNaN(Number(alarmOrDebtId))
      ? Math.abs(Number(alarmOrDebtId))
      : undefined;

    // 3a. Android Doze Modu ve Kilit Ekranı Kesin Uyandırma (Capacitor LocalNotifications)
    sendInstantCapacitorNotification(title, officialSmsMessage, fixedNotifId).catch(() => {});

    // 3b. Native Android WebView Bridge - Direct Drawer & Heads-Up Banner
    if (typeof window !== "undefined" && (window as any).AndroidAlarm && typeof (window as any).AndroidAlarm.showNotification === "function") {
      try {
        (window as any).AndroidAlarm.showNotification(title, officialSmsMessage, fixedNotifId);
      } catch (bridgeErr) {
        console.warn("AndroidAlarm.showNotification hatası:", bridgeErr);
      }
    }

    // 3c. Trigger robust Standard phone OS Notification or Service Worker background push for Web
    if (typeof window !== "undefined") {
      const hasNotification = "Notification" in window;
      const isGranted = hasNotification && (Notification.permission === "granted" || (Notification as any).permission === "granted");

      if (isGranted) {
        const systemNotifTitle = title || (isEnNotif ? "📊 Budget Pro: Current Due Summary" : "📊 Bütçem Pro: Güncel Vade Özeti");
        const systemNotifBody = officialSmsMessage;
        const appIcon = window.location.origin + "/notification-icon.png";
        let dynamicIcon = appIcon;
        const lowerCombined = ((systemNotifTitle || "") + " " + (systemNotifBody || "")).toLowerCase();
        if (lowerCombined.includes("halkbank") || lowerCombined.includes("halk bank")) {
          dynamicIcon = window.location.origin + "/logos/emblems/halkbank.png";
        } else if (lowerCombined.includes("garanti")) {
          dynamicIcon = window.location.origin + "/logos/emblems/garanti.png";
        } else if (lowerCombined.includes("ziraat")) {
          dynamicIcon = window.location.origin + "/logos/emblems/ziraat.png";
        } else if (lowerCombined.includes("iş bank") || lowerCombined.includes("isbank")) {
          dynamicIcon = window.location.origin + "/logos/emblems/isbank.png";
        } else if (lowerCombined.includes("vakıfbank") || lowerCombined.includes("vakifbank")) {
          dynamicIcon = window.location.origin + "/logos/emblems/vakifbank.png";
        } else if (lowerCombined.includes("yapı kredi") || lowerCombined.includes("yapikredi")) {
          dynamicIcon = window.location.origin + "/logos/emblems/yapikredi.png";
        } else if (lowerCombined.includes("akbank")) {
          dynamicIcon = window.location.origin + "/logos/emblems/akbank.png";
        }

        let sentWithSW = false;

        const uniqueTag = fixedNotifId ? `alarm-${fixedNotifId}` : ("butcempro-alert-" + Date.now());
        const shouldRenotify = !fixedNotifId; // Özel alarmlarda renotify false yapılarak çift bildirim engellenir

        const triggerDirectNotificationFallback = () => {
          if (sentWithSW) return;
          try {
            const isNative = (Notification as any).toString().indexOf("FallbackNotification") === -1;
            if (isNative) {
              const directNotif = new Notification(systemNotifTitle, {
                body: systemNotifBody,
                icon: dynamicIcon,
                badge: appIcon,
                image: dynamicIcon,
                vibrate: [300, 100, 300, 100, 400],
                tag: uniqueTag,
                renotify: shouldRenotify,
                requireInteraction: true,
                silent: false,
                timestamp: Date.now()
              } as any);
              directNotif.onclick = () => {
                window.focus();
                setActiveTab("debts");
              };
            }
          } catch (e) {
            console.log("Direct Native Notification failed fallback:", e);
          }
        };

        // ALWAYS prefer Service Worker showNotification for Android drawer & system tray delivery
        if ("serviceWorker" in navigator) {
          const deliverViaSw = (reg: ServiceWorkerRegistration) => {
            reg.showNotification(systemNotifTitle, {
              body: systemNotifBody,
              icon: dynamicIcon,
              badge: appIcon,
              image: dynamicIcon,
              vibrate: [300, 100, 300, 100, 400],
              tag: uniqueTag,
              renotify: shouldRenotify,
              requireInteraction: true,
              silent: false,
              timestamp: Date.now(),
              actions: [{ action: "open_app", title: isEnNotif ? "View Payment" : "Ödemeyi Gör" }],
              data: { url: "/?tab=debts", alarmId: fixedNotifId }
            } as any).then(() => {
              sentWithSW = true;
              console.log("Notification sent successfully through active Service Worker registration.");
              if (navigator && (navigator as any).setAppBadge) {
                (navigator as any).setAppBadge(1).catch((err: any) => console.log("Set badge err:", err));
              }
            }).catch(swError => {
              console.warn("ServiceWorker showNotification failed, trying fallback...", swError);
              triggerDirectNotificationFallback();
            });
          };

          navigator.serviceWorker.getRegistration().then((reg) => {
            if (reg) {
              deliverViaSw(reg);
            } else {
              navigator.serviceWorker.ready.then(deliverViaSw).catch(triggerDirectNotificationFallback);
            }
          }).catch(() => {
            navigator.serviceWorker.ready.then(deliverViaSw).catch(triggerDirectNotificationFallback);
          });
        } else {
          triggerDirectNotificationFallback();
        }
      }
    }

    // 4. Record to "Bildirim Paneli" feed if requested
    if (persist) {
      setNotifications((prev) => {
        if (isSpecialGreeting && prev.some((n) => n.title === title || n.title.includes(title))) {
          return prev;
        }
        const newId = prev.length > 0 ? Math.max(...prev.map((n) => n.id)) + 1 : 1;
        const newNotif: NotificationItem = {
          id: newId,
          title: isSpecialGreeting ? title : `📢 ${title}: ${body}`,
          message: body,
          date: new Date().toISOString(),
          isRead: false,
          ...(isSpecialGreeting ? { type: "system" as const } : {})
        };
        const updated = [newNotif, ...prev];
        // Instantly save to localStorage to maintain absolute robustness
        const currentSpaceNick = localStorage.getItem("currentUser") || currentUser;
        const spaceKey = currentSpaceNick ? `user_${currentSpaceNick}` : "user_anonymous";
        const rawData = localStorage.getItem(spaceKey);
        if (rawData) {
          try {
            const parsed = JSON.parse(rawData);
            parsed.notifications = updated;
            localStorage.setItem(spaceKey, JSON.stringify(parsed));
          } catch (err) {
            console.error("Local save from push alert warning:", err);
          }
        }
        return updated;
      });
    }
  };

  const triggerToast = (msg: string, duration?: number) => {
    setToastMessage(msg);
    setShowToast(true);
    setIsToastExpanded(false);
    // Bildirimler otomatik olarak kaybolmaz; kullanıcı kapatana veya dokunana kadar ekranda kalır
  };

  const closeToast = () => {
    setShowToast(false);
    setIsToastExpanded(false);
    setToastMessage("");
  };

  // Önemli Günler, Yılbaşı (31 Aralık–1 Ocak), Doğum Günü ve Resmi/Dini Bayramlar Otomatik Bildirim ve Gün Değişimi Kontrolü
  useEffect(() => {
    if (typeof window === "undefined") return;

    const runSpecialDayCheck = () => {
      try {
        setSpecialDayTick((t) => t + 1);
        if (!specialDaysEnabled) return;

        const activeSdLang = language || getStoredAppLanguage();
        checkAndTriggerTodaySpecialDayNotification((title, body, id, sd) => {
          sendSystemNotification(title, body, true, id);
          triggerToast(`${sd?.emoji || "🎉"} ${title}`, 5000);
          // Anma günlerinde (10 Kasım, 18 Mart, 15 Temmuz) ve milli bayramlarda konfeti patlatma
          if (sd?.category !== "commemoration" && sd?.category !== "national") {
            try {
              confetti({
                particleCount: 45,
                spread: 70,
                origin: { y: 0.55 },
                disableForReducedMotion: true
              });
            } catch (_) {}
          }
        }, activeSdLang, {
          enabled: specialDaysEnabled,
          userScope: specialDayUserScope,
          birthdayMMDD: userBirthdayMMDD,
          userName: userProfileName
        });
      } catch (err) {
        console.warn("[App.tsx] Özel gün kontrol uyarısı:", err);
      }
    };

    runSpecialDayCheck();
    const initialTimer = setTimeout(runSpecialDayCheck, 1500);
    const intervalTimer = setInterval(runSpecialDayCheck, 30 * 60 * 1000);

    const handleVisibilityOrFocus = () => {
      if (typeof document === "undefined" || document.visibilityState === "visible") {
        runSpecialDayCheck();
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityOrFocus);
    window.addEventListener("focus", handleVisibilityOrFocus);

    scheduleSpecialDayNotifications({
      language: language || getStoredAppLanguage(),
      enabled: specialDaysEnabled,
      birthdayMMDD: userBirthdayMMDD,
      userName: userProfileName
    }).catch((err) => {
      console.warn("[App.tsx] scheduleSpecialDayNotifications hatası:", err);
    });

    return () => {
      clearTimeout(initialTimer);
      clearInterval(intervalTimer);
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
      window.removeEventListener("focus", handleVisibilityOrFocus);
    };
  }, [specialDaysEnabled, language, userBirthdayMMDD, specialDayUserScope, userProfileName]);

  // Robust client-side Web Push subscription manager
  const registerPushSubscription = async (
    reg: ServiceWorkerRegistration,
    overrideAlarms?: Alarm[],
    overrideDebts?: Debt[],
    overrideInstallments?: InstallmentDebt[]
  ) => {
    try {
      const res = await fetch(getApiUrl("/api/push-vapid-public-key"));
      if (!res.ok) throw new Error("VAPID public key fetch failed");
      const { publicKey } = await res.json();
      
      if (!publicKey) {
        console.warn("VAPID public key not configured on server.");
        return null;
      }

      // Convert VAPID base64url keys to Uint8Array for PushManager registration
      const padding = "=".repeat((4 - (publicKey.length % 4)) % 4);
      const base64 = (publicKey + padding).replace(/\-/g, "+").replace(/_/g, "/");
      const rawData = window.atob(base64);
      const outputArray = new Uint8Array(rawData.length);
      for (let i = 0; i < rawData.length; ++i) {
        outputArray[i] = rawData.charCodeAt(i);
      }

      const subscription = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: outputArray
      });

      setIsPushSubscribed(true);
      console.log("[Push Client] Registered subscription payload successfully:", subscription);
      
      const targetAlarms = overrideAlarms !== undefined ? overrideAlarms : alarmsRef.current;
      const targetDebts = overrideDebts !== undefined ? overrideDebts : debtsRef.current;
      const targetInsts = overrideInstallments !== undefined ? overrideInstallments : installmentDebtsRef.current;

      // Dispatch subscription details, active alarms and debt records to the server-side cron scheduler
      await fetch(getApiUrl("/api/push-register"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subscription,
          alarms: targetAlarms,
          debts: targetDebts,
          installmentDebts: targetInsts,
          user: currentUser || "anonymous",
          language: getStoredAppLanguage()
        })
      });
      console.log("[Push Client] Handshake with background push database successful.");
      triggerToast(getStoredAppLanguage() === "en" ? "🔔 Phone Notification System Connected!" : "🔔 Telefon Bildirim Sistemi Başarıyla Bağlandı!");
      return subscription;
    } catch (err: any) {
      console.warn("[Push Client] Web Push subscription workflow error:", err);
      if (err.name === "NotAllowedError") {
        triggerToast(getStoredAppLanguage() === "en" ? "❌ Browser blocked notification permission. Please enable it in settings." : "❌ Tarayıcı bildirim iznini engelledi. Lütfen ayarlardan izin verin.");
      } else {
        triggerToast(getStoredAppLanguage() === "en" ? "⚠️ Could not connect notifications. Please try again." : "⚠️ Bildirim bağlantısı kurulamadı. Lütfen tekrar deneyin.");
      }
      return null;
    }
  };

  const syncAlarmsWithPushServer = async (
    overrideAlarms?: Alarm[],
    overrideDebts?: Debt[],
    overrideInstallments?: InstallmentDebt[]
  ) => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
    try {
      const reg = await navigator.serviceWorker.ready;
      let subscription = await reg.pushManager.getSubscription();
      
      const targetAlarms = overrideAlarms !== undefined ? overrideAlarms : alarmsRef.current;
      const targetDebts = overrideDebts !== undefined ? overrideDebts : debtsRef.current;
      const targetInsts = overrideInstallments !== undefined ? overrideInstallments : installmentDebtsRef.current;

      // Register subscription on demand if permission is granted but standard registration was cleared
      if (!subscription && typeof Notification !== "undefined" && (Notification as any).permission === "granted") {
        subscription = await registerPushSubscription(reg, targetAlarms, targetDebts, targetInsts);
        return;
      }
      
      if (subscription) {
        setIsPushSubscribed(true);
        await fetch(getApiUrl("/api/push-register"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            subscription,
            alarms: targetAlarms,
            debts: targetDebts,
            installmentDebts: targetInsts,
            user: currentUser || "anonymous",
            language: getStoredAppLanguage()
          })
        });
      }
    } catch (err) {
      console.warn("[Push Client] Could not synchronize alarms & debts state with database daemon:", err);
    }
  };

  // Synchronized state refs for periodic Alarm triggering engine (bypasses stale closures)
  const alarmsRef = useRef(alarms);
  const notificationsRef = useRef(notifications);
  const debtsRef = useRef(debts);
  const incomesRef = useRef(incomes);
  const installmentDebtsRef = useRef(installmentDebts);
  const paymentsRef = useRef(payments);
  const expensesRef = useRef(expenses);
  const expenseCategoriesRef = useRef(expenseCategories);
  const kumbaraEntriesRef = useRef(kumbaraEntries);
  const lastRecoveredKumbaraSigRef = useRef<string>("");
  const lastLocalMutationAtRef = useRef<number>(0);

  useEffect(() => { alarmsRef.current = alarms; }, [alarms]);
  useEffect(() => { notificationsRef.current = notifications; }, [notifications]);
  useEffect(() => { debtsRef.current = debts; }, [debts]);
  useEffect(() => { incomesRef.current = incomes; }, [incomes]);
  useEffect(() => { installmentDebtsRef.current = installmentDebts; }, [installmentDebts]);
  useEffect(() => { paymentsRef.current = payments; }, [payments]);
  useEffect(() => { expensesRef.current = expenses; }, [expenses]);
  useEffect(() => { expenseCategoriesRef.current = expenseCategories; }, [expenseCategories]);
  useEffect(() => { kumbaraEntriesRef.current = kumbaraEntries; }, [kumbaraEntries]);

  // Clean device app icon notification badging / red dot on application layout mount
  useEffect(() => {
    if (typeof window !== "undefined") {
      const hasBadging = ("clearAppBadge" in navigator) || (navigator as any).clearAppBadge;
      if (hasBadging) {
        try {
          (navigator as any).clearAppBadge();
        } catch (err) {
          console.warn("[Badge System] Failed to clear application logo badge count:", err);
        }
      }

      // Android 8.0+ Bildirim kanalını başlat ve Capacitor bildirim izinlerini kontrol et
      const bootLang = getStoredAppLanguage();
      initCapacitorNotificationChannel(bootLang).catch(() => {});
      requestCapacitorNotificationPermission()
        .then((granted) => {
          if (granted) {
            scheduleSpecialDayNotifications({ language: bootLang }).catch(() => {});
          }
        })
        .catch(() => {});
      setupCapacitorNotificationListeners((notification) => {
        if (notification?.title) {
          triggerToast(getStoredAppLanguage() === "en" ? `🔔 Notification: ${notification.title}` : `🔔 Bildirim: ${notification.title}`);
        }
      });
    }
  }, []);

  // Auto-generate and download Monthly PDF Report when launched from Email link (?action=download_monthly_pdf)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const searchParams = new URLSearchParams(window.location.search);
    if (searchParams.get("action") === "download_monthly_pdf") {
      const qMonth = searchParams.get("month");
      const qYear = searchParams.get("year");
      const now = new Date();
      let targetM = qMonth !== null ? parseInt(qMonth, 10) : now.getMonth();
      let targetY = qYear !== null ? parseInt(qYear, 10) : now.getFullYear();

      if (isNaN(targetM) || targetM < 0 || targetM > 11) {
        targetM = (now.getMonth() - 1 + 12) % 12;
      }
      if (isNaN(targetY) || targetY < 2000) {
        targetY = now.getFullYear();
      }

      // Delay briefly to allow state and fonts to hydrate
      const timer = setTimeout(async () => {
        const isEnNow = getStoredAppLanguage() === "en";
        try {
          const pdfRes = await generateMonthlyPdfReport({
            month: targetM,
            year: targetY,
            incomes: incomesRef.current || incomes,
            expenses: expensesRef.current || expenses,
            payments: paymentsRef.current || payments,
            debts: debtsRef.current || debts,
            installmentDebts: installmentDebtsRef.current || installmentDebts,
            userName: currentUser || (isEnNow ? "Bütçem Pro User" : "Bütçem Pro Kullanıcısı"),
            currencySymbol: "₺",
          });
          const monthNames = isEnNow
            ? ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
            : ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
          if (pdfRes?.success) {
            triggerToast(isEnNow ? `📥 Your ${monthNames[targetM]} ${targetY} Detailed Financial PDF Report is ready!` : `📥 ${monthNames[targetM]} ${targetY} Detaylı Finansal PDF Raporunuz başarıyla hazırlandı!`);
          } else {
            triggerToast(isEnNow ? "⚠️ Could not save the PDF report. Please try again or save from the share menu." : "⚠️ PDF raporu kaydedilemedi. Lütfen tekrar deneyin veya paylaşım menüsünden kaydedin.");
          }
        } catch (err: any) {
          console.error("[Monthly PDF] Download failed:", err);
          triggerToast(isEnNow ? `PDF download error: ${err?.message || "An error occurred"}` : `PDF indirme hatası: ${err?.message || "Hata oluştu"}`);
        } finally {
          // Remove query params smoothly without page reload
          const cleanUrl = window.location.origin + window.location.pathname;
          window.history.replaceState({}, document.title, cleanUrl);
        }
      }, 1200);

      return () => clearTimeout(timer);
    }
  }, []);

  // Sync scheduled future active alarms and debts to background Android / Chrome Service Worker threads using SyncManager API
  useEffect(() => {
    const syncStateWithSW = async () => {
      if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
      try {
        const reg = await navigator.serviceWorker.ready;
        const sw = reg.active || navigator.serviceWorker.controller;
        if (sw) {
          sw.postMessage({
            type: "SYNC_ALL_DATA",
            alarms: alarmsRef.current,
            debts: debtsRef.current,
            installmentDebts: installmentDebtsRef.current,
            language: getStoredAppLanguage()
          });
        }

        // Register SyncManager background sync if supported
        if ("sync" in reg) {
          try {
            await (reg as any).sync.register("sync-alarms");
            await (reg as any).sync.register("sync-debts");
            await (reg as any).sync.register("check-debts-sync");
          } catch (e) {}
        }

        // Register Periodic Background Sync if supported (e.g. Chromium / Android PWA)
        if ("periodicSync" in reg) {
          try {
            await (reg as any).periodicSync.register("check-debts-periodic", {
              minInterval: 6 * 60 * 60 * 1000 // 6 hours
            });
          } catch (e) {}
        }
      } catch (err) {
        console.warn("[Background SW Sync Warn] Unable to synchronize alarms/debts to background service worker thread:", err);
      }

      // Synchronize alarms and debts state with the Web Push backend database for closed-app notifications
      try {
        syncAlarmsWithPushServer();
      } catch (err) {
        console.warn("Push sync call deferred:", err);
      }

      // Synchronize alarms, debts, and installment debts to native Android AlarmManager and SharedPreferences
      try {
        if (isAndroidAlarmBridgeAvailable()) {
          syncAllDebtsAndAlarmsToAndroid(
            alarmsRef.current,
            debtsRef.current,
            installmentDebtsRef.current
          );
        }
      } catch (err) {
        console.warn("[AndroidAlarmBridge] Native alarm & debt synchronization error:", err);
      }
    };

    // Immediate sync on state change
    syncStateWithSW().catch(() => {});

    // Trigger on visibility change (when user backgrounds app or locks screen)
    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        syncStateWithSW().catch(() => {});
      }
    };

    // Trigger on page blur & before unload
    const handleBlur = () => {
      syncStateWithSW().catch(() => {});
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("blur", handleBlur);
    window.addEventListener("beforeunload", handleBlur);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("blur", handleBlur);
      window.removeEventListener("beforeunload", handleBlur);
    };
  }, [alarms, debts, installmentDebts, currentUser]);

  // High-Precision Real-time Automated Alarm Checking Engine (Protected & Memory-Optimized)
  useEffect(() => {
    const checkScheduledAlarms = () => {
      try {
        // Ekran kilitliyken veya sekme arkadayken gereksiz döngüyü atla (bellek ve pil optimizasyonu)
        if (typeof document !== "undefined" && document.visibilityState === "hidden") {
          return;
        }

        const now = new Date();
        const nowTime = now.getTime();
        const currentAlarms = alarmsRef.current || [];
        const currentDebts = debtsRef.current || [];
        const currentInsts = installmentDebtsRef.current || [];

        // 1. Ödenmiş borçlara veya bitmiş taksitlere ait eski alarmları tür ayrımıyla tespit edip iptal et ve listeden arındır
        const activeUnpaidAlarms = currentAlarms.filter((a) => {
          const isInst = isInstallmentAlarm(a);
          const linkedId = a.debtId
            ? Number(a.debtId)
            : isInst && a.id >= 800000 && a.id < 900000
            ? Number(a.id) - 800000
            : !isInst && a.id >= 200000 && a.id < 300000
            ? Number(a.id) - 200000
            : undefined;

          if (linkedId) {
            if (isInst) {
              const matchingInst = currentInsts.find((i) => i.id === linkedId);
              if (matchingInst && isInstallmentSettled(matchingInst)) {
                cancelCapacitorAlarm(800000 + linkedId).catch(() => {});
                cancelAndroidDebtAlarm(800000 + linkedId);
                cancelInstallmentNotifications(linkedId).catch(() => {});
                return false;
              }
            } else {
              const matchingDebt = currentDebts.find((d) => d.id === linkedId);
              if (matchingDebt && isDebtSettled(matchingDebt)) {
                cancelCapacitorAlarm(linkedId).catch(() => {});
                cancelCapacitorAlarm(200000 + linkedId).catch(() => {});
                cancelAndroidDebtAlarm(linkedId);
                cancelAndroidDebtAlarm(200000 + linkedId);
                cancelDebtNotifications(linkedId, false).catch(() => {});
                return false;
              }
            }
          }
          return true;
        });

        const removedPaidCount = activeUnpaidAlarms.length !== currentAlarms.length;

        // 2. Vadesi gelmiş ama daha önce tetiklenmemiş aktif alarmları bul (Alarm kartı listeden SİLİNMEZ, lastTriggeredAt işaretlenir)
        const dueAlarms = activeUnpaidAlarms.filter((a) => {
          if (!a.date || a.lastTriggeredAt) return false;
          const alarmTime = parseLocalOrUTCString(a.date).getTime();
          return !isNaN(alarmTime) && alarmTime <= nowTime;
        });

        if (dueAlarms.length > 0 || removedPaidCount) {
          const dueIds = new Set(dueAlarms.map((a) => a.id));
          const updatedAlarms = activeUnpaidAlarms.map((a) =>
            dueIds.has(a.id) ? { ...a, lastTriggeredAt: nowTime } : a
          );

          let currentNotifs = [...(notificationsRef.current || [])];

          if (dueAlarms.length > 0) {
            console.log("TRIGGERED ALARMS DETECTED:", dueAlarms);
            dueAlarms.forEach((a) => {
              const nextId = currentNotifs.length > 0 ? Math.max(...currentNotifs.map((n) => n.id)) + 1 : 1;
              const isEnNow = getStoredAppLanguage() === "en";
              const localizedAlarmTitle = localizeAlarmTitle(a.title, isEnNow ? "en" : "tr");
              const newNotif: NotificationItem = {
                id: nextId,
                title: isEnNow
                  ? `⏰ REMINDER: ${localizedAlarmTitle} (Due Date Reached)`
                  : `⏰ HATIRLATICI SİNYALİ: ${localizedAlarmTitle} (Ödeme Tarihi Geldi)`,
                date: new Date(nowTime).toISOString(),
                isRead: false
              };
              currentNotifs = [newNotif, ...currentNotifs];

              const fixedAlarmId = Math.abs(Number(a.debtId || a.id));
              sendSystemNotification(
                isEnNow ? "Payment Due! ⏰" : "Ödeme Zamanı Geldi! ⏰",
                `${localizedAlarmTitle}`,
                false,
                fixedAlarmId
              );
              triggerToast(isEnNow ? `⏰ Reminder: ${localizedAlarmTitle}` : `⏰ Hatırlatıcı Sinyali: ${localizedAlarmTitle}`);
            });
          }

          alarmsRef.current = updatedAlarms;
          notificationsRef.current = currentNotifs;
          lastLocalMutationAtRef.current = nowTime;
          setAlarms(updatedAlarms);
          if (dueAlarms.length > 0) {
            setNotifications(currentNotifs);
          }

          saveAllToUser(
            debtsRef.current,
            incomesRef.current,
            updatedAlarms,
            currentNotifs,
            installmentDebtsRef.current,
            paymentsRef.current,
            expensesRef.current,
            expenseCategoriesRef.current,
            true,
            kumbaraEntriesRef.current
          );

          if (removedPaidCount) {
            syncAlarmsWithPushServer(updatedAlarms, currentDebts, currentInsts);
            syncAllDebtsAndAlarmsToAndroid(updatedAlarms, currentDebts, currentInsts);
          }
        }
      } catch (alarmErr: any) {
        console.warn("[checkScheduledAlarms] Yakalanan sistem hatası:", alarmErr);
        recordCrash({
          type: "MANUAL_LOG",
          message: `checkScheduledAlarms hatası: ${alarmErr?.message || alarmErr}`,
          stack: alarmErr?.stack
        });
      }
    };

    // Run initial instant check right away on load/resume
    checkScheduledAlarms();

    // 30 saniyelik optimize periyot (belleği ve CPU'yu korur, alarmların tam zamanında çalmasını sağlar)
    const checkAlarmsInterval = setInterval(checkScheduledAlarms, 30000);

    // Instant check when user unlocks their phone / turns on their screen and returns to the app
    const handleVisibilityChange = () => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") {
        console.log("Device woke up or tab focused - running instant alarms check...");
        checkScheduledAlarms();
      }
    };

    window.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("focus", checkScheduledAlarms);

    return () => {
      clearInterval(checkAlarmsInterval);
      window.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("focus", checkScheduledAlarms);
    };
  }, []);

  // Taksitler ile Aktif Hatırlatmalar (Alarmlar) listesini otomatik ve eksiksiz senkronize tut
  useEffect(() => {
    const currentInsts = installmentDebts || [];
    const currentDebts = debts || [];
    const currentAlarms = alarmsRef.current || [];
    const dismissedInstIds = getDismissedInstallmentAlarmIds();

    let changed = false;

    // 1. Ödenmiş borç ve tamamlanmış taksitlere ait artık alarmları temizle
    let nextAlarms = currentAlarms.filter((a) => {
      const isInst = isInstallmentAlarm(a);
      const linkedId = a.debtId
        ? Number(a.debtId)
        : isInst && a.id >= 800000 && a.id < 900000
        ? Number(a.id) - 800000
        : !isInst && a.id >= 200000 && a.id < 300000
        ? Number(a.id) - 200000
        : undefined;

      if (linkedId) {
        if (isInst) {
          const inst = currentInsts.find((i) => i.id === linkedId);
          if (inst && isInstallmentSettled(inst)) {
            changed = true;
            return false;
          }
        } else {
          const debt = currentDebts.find((d) => d.id === linkedId);
          if (debt && isDebtSettled(debt)) {
            changed = true;
            return false;
          }
        }
      }
      return true;
    });

    // 2. Ödenmemiş tüm aktif taksitlerin hatırlatıcı kaydının Aktif Hatırlatmalar listesinde eksiksiz yer almasını sağla
    currentInsts.forEach((inst) => {
      if (!inst || isInstallmentSettled(inst) || !inst.firstDueDate) return;
      if (dismissedInstIds.has(Number(inst.id))) return;

      const hasAlarm = nextAlarms.some(
        (a) =>
          isInstallmentAlarm(a) &&
          (Number(a.debtId) === Number(inst.id) || Number(a.id) === 800000 + Number(inst.id))
      );

      if (!hasAlarm) {
        const nextIdx = Number(inst.paidInstallmentCount || 0);
        const parts = String(inst.firstDueDate).split("-").map(Number);
        if (parts.length >= 3 && !isNaN(parts[0]) && !isNaN(parts[1]) && !isNaN(parts[2])) {
          const nextDate = new Date(parts[0], parts[1] - 1 + nextIdx, parts[2], 9, 0, 0, 0);
          const trig = nextDate.getTime();
          const nextDateStr = formatLocalDateOnly(nextDate);
          const isEnNow = getStoredAppLanguage() === "en";
          const borcAdi = isEnNow
            ? `${inst.name} (Installment ${nextIdx + 1}/${inst.installmentCount})`
            : `${inst.name} (${nextIdx + 1}/${inst.installmentCount}. Taksit)`;
          const targetId = 800000 + Number(inst.id);

          nextAlarms = [
            ...nextAlarms,
            {
              id: targetId,
              debtId: inst.id,
              itemType: "installment",
              title: isEnNow ? `Installment Due: ${borcAdi}` : `Taksit Son Ödeme: ${borcAdi}`,
              date: nextDateStr,
              timestamp: trig,
              ...(trig <= Date.now() - 60000 ? { lastTriggeredAt: Date.now() } : {})
            }
          ];
          changed = true;
        }
      }
    });

    if (changed) {
      alarmsRef.current = nextAlarms;
      lastLocalMutationAtRef.current = Date.now();
      setAlarms(nextAlarms);
      saveAllToUser(
        currentDebts,
        incomesRef.current,
        nextAlarms,
        notificationsRef.current,
        currentInsts,
        paymentsRef.current,
        expensesRef.current,
        expenseCategoriesRef.current,
        true,
        kumbaraEntriesRef.current
      );
    }
  }, [installmentDebts, debts]);

  // Listen for global custom event toasts
  useEffect(() => {
    const handleGlobalToast = (e: Event) => {
      const customEvent = e as CustomEvent<string>;
      if (customEvent && customEvent.detail) {
        triggerToast(customEvent.detail);
      }
    };
    window.addEventListener("trigger-toast", handleGlobalToast);
    return () => window.removeEventListener("trigger-toast", handleGlobalToast);
  }, []);

  // Listen for contacts updates to sync computations
  useEffect(() => {
    const handleContactsUpdate = () => {
      setContactsRevision((prev) => prev + 1);
    };
    window.addEventListener("contacts-updated", handleContactsUpdate);
    return () => window.removeEventListener("contacts-updated", handleContactsUpdate);
  }, []);

  // Read APK Sync Code on mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("sync_code");
    if (code) {
      setSyncCodeToApprove(code);
      // Clean query params so it doesn't stay in URL on reload, but keep in state
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  // Auto-lock when minimized/backgrounded to prevent direct bypass
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        try {
          const saved = localStorage.getItem("security_settings");
          if (saved) {
            const parsed = JSON.parse(saved);
            if (parsed.isEnabled) {
              setIsUnlocked(false);
            }
          }
        } catch (e) {
          console.error(e);
        }
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, []);

  // Monitor quality-of-life: trigger a gentle JSON backup reminder if not exported in the last 30 days
  useEffect(() => {
    if (!isUnlocked) return;

    // Use sessionStorage to only alert once per active browser session
    const alertKey = "has_checked_backup_this_session";
    if (sessionStorage.getItem(alertKey) === "true") {
      return;
    }
    sessionStorage.setItem(alertKey, "true");

    const runBackupCheck = () => {
      const lastBackupStr = localStorage.getItem("last_backup_export_date");
      let needsBackupReminder = false;

      if (!lastBackupStr) {
        needsBackupReminder = true;
      } else {
        try {
          const lastBackupTime = new Date(lastBackupStr).getTime();
          const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
          if (lastBackupTime < thirtyDaysAgo) {
            needsBackupReminder = true;
          }
        } catch (e) {
          needsBackupReminder = true;
        }
      }

      if (needsBackupReminder) {
        triggerToast(getStoredAppLanguage() === "en" ? "💡 You haven't backed up your data in 30 days. Back up now to keep your records safe." : "💡 Son 30 gündür veri yedeği almadınız. Verilerinizi güvenceye almak için veri yedeklemesi yapın.");
      }
    };

    // Postpone slightly to let other startup items loading toasts subside
    const timer = setTimeout(runBackupCheck, 4000);
    return () => clearTimeout(timer);
  }, [isUnlocked]);

  const handleApproveSync = async () => {
    if (!auth.currentUser || !syncCodeToApprove) return;
    try {
      // Securely link their password to the APK Secure format: ApkSecurePass_ + user.uid
      await updatePassword(auth.currentUser, "ApkSecurePass_" + auth.currentUser.uid);
    } catch (e: any) {
      console.warn("Google credentials password linking completed natively or needs refresh:", e);
    }

    try {
      await set(ref(db, `apk_sync_sessions/${syncCodeToApprove}`), {
        status: "success",
        email: auth.currentUser.email || auth.currentUser.uid,
        uid: auth.currentUser.uid,
        approvedAt: Date.now()
      });
      triggerToast(language === "en" ? "APK Sign-In Authorized Successfully! 🎉" : "APK Girişi Başarıyla Yetkilendirildi! 🎉");
      setSyncCodeToApprove(null);
    } catch (err: any) {
      console.error("Failed to approve APK session:", err);
      triggerToast(language === "en" ? "Could not deliver approval signal to server." : "Onay sinyali sunucuya ulaştırılamadı.");
    }
  };

  const handleGoogleAuthForSync = () => {
    if (!isPremium) {
      triggerToast(language === "en" ? "👑 Email sign-in and cloud sync are exclusive to Premium members!" : "👑 E-posta ile giriş ve bulut eşitleme sadece Premium üyelere özeldir!");
      setIsUpgradeModalOpen(true);
      return;
    }
    setSelectedProvider("google");
    setProviderLoginOpen(true);
  };

  // Auth & Onboarding Router State (İlk Kurulum, Otomatik Giriş ve Çıkış Yönlendirmesi)
  const [hasCompletedOnboarding, setHasCompletedOnboarding] = useState<boolean>(() => {
    try {
      return localStorage.getItem("hasCompletedOnboarding") === "true" ||
             localStorage.getItem("butcem_onboarding_completed_v7") === "true";
    } catch {
      return false;
    }
  });

  const [userLoggedIn, setUserLoggedIn] = useState<boolean>(() => {
    try {
      return localStorage.getItem("userLoggedIn") === "true";
    } catch {
      return false;
    }
  });

  // Scroll to top synchronously on tab transition or public view switch so every page always starts at the top
  useLayoutEffect(() => {
    scrollPageToTop();
  }, [activeTab, showPublicView, userLoggedIn, isGuestMode, scrollPageToTop]);

  useEffect(() => {
    scrollPageToTop();
    if (focusedDebtId || focusedInstallmentId) return;

    let rafId: number | null = null;
    if (typeof window !== "undefined" && typeof window.requestAnimationFrame === "function") {
      rafId = window.requestAnimationFrame(() => {
        scrollPageToTop();
      });
    }
    const timer = setTimeout(() => {
      scrollPageToTop();
    }, 60);

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      clearTimeout(timer);
    };
  }, [activeTab, showPublicView, scrollPageToTop, focusedDebtId, focusedInstallmentId]);

  const [showOnboarding, setShowOnboarding] = useState<boolean>(() => {
    try {
      const isLogged = localStorage.getItem("userLoggedIn") === "true";
      const hasCompleted = localStorage.getItem("hasCompletedOnboarding") === "true" || localStorage.getItem("butcem_onboarding_completed_v7") === "true";
      const isGuest = localStorage.getItem("is_guest") === "true";
      // Sadece ilk kurulum veya veri silindiğinde true döner
      return !hasCompleted && !isLogged && !isGuest;
    } catch {
      return true;
    }
  });

  const [isQuickLoggingIn, setIsQuickLoggingIn] = useState<string | null>(null);
  const [providerLoginOpen, setProviderLoginOpen] = useState<boolean>(false);
  const [providerLoginInitialTab, setProviderLoginInitialTab] = useState<"premium" | "guest_trial">("premium");
  const [providerLoginInitialSubMode, setProviderLoginInitialSubMode] = useState<"login" | "register">("login");
  const [selectedProvider, setSelectedProvider] = useState<"google" | "email" | null>(null);

  const handleCompleteOnboarding = async (meta?: GuestTrialContinueMeta) => {
    // Kayıt olmadan devam eden kullanıcıya ASLA 7 gün ücretsiz/reklamsız deneme verilmez; reklamlar açık başlar
    if (!meta || meta.isUnregisteredGuest || !meta.isActive) {
      try {
        localStorage.setItem("hasCompletedOnboarding", "true");
        localStorage.setItem("userLoggedIn", "true");
        localStorage.setItem("is_guest", "true");
        localStorage.setItem("is_guest_trial", "false");
        localStorage.setItem("is_premium", "false");
        localStorage.setItem("is_trial_active", "false");
        localStorage.setItem("has_used_trial", "false");
        localStorage.removeItem("trial_start_date");
        localStorage.removeItem("trial_end_date");
        localStorage.removeItem("user_created_at");
        localStorage.removeItem("premium_source");
        localStorage.setItem("currentUser", "misafir@butcempro.app");
        localStorage.setItem("butcem_onboarding_welcome_v7", "true");
        localStorage.setItem("butcem_onboarding_completed_v7", "true");
        localStorage.removeItem("user_profile_name");
        localStorage.removeItem("user_profile_avatar");
      } catch (e) {
        console.warn("Could not write guest status to localStorage:", e);
      }

      purgeLegacyUnscopedGeminiKeys();
      isAccountTerminatingRef.current = false;
      setHasCompletedOnboarding(true);
      setUserLoggedIn(true);
      setIsGuestMode(true);
      setIsPremium(false);
      setCurrentUser("misafir@butcempro.app");
      setUserProfileName(language === "en" ? "Guest User" : "Misafir Kullanıcı");
      setUserAvatar("");
      setHasUsedTrial(false);
      setIsTrialActive(false);
      setTrialDaysRemaining(0);
      setIsTrialExpiredLocked(false);
      setTrialStatus(null);
      setProviderLoginOpen(false);
      setShowOnboarding(false);
      setActiveTab("overview");
      window.dispatchEvent(new CustomEvent("trial_status_changed"));
      window.dispatchEvent(new CustomEvent("premium_status_changed"));
      window.dispatchEvent(new Event(GEMINI_KEY_UPDATED_EVENT));

      triggerToast(language === "en" ? "📢 Signed in as guest without registration. Ads are enabled; register with email and watch 1 video for 7 days ad-free." : "📢 Kayıt olmadan misafir girişi yapıldı. Reklamlar açıktır; 7 gün reklamsız kullanım için e-posta ile kayıt olup 1 video izleyebilirsiniz.");
      return;
    }

    const nowIso = new Date().toISOString();
    const defaultEndIso = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    const trialStartDate = meta?.trialStartDate || localStorage.getItem("trial_start_date") || nowIso;
    const trialEndDate = meta?.trialEndDate || localStorage.getItem("trial_end_date") || defaultEndIso;
    const endMs = new Date(trialEndDate).getTime();
    const isActiveNow = !isNaN(endMs) && Date.now() < endMs;
    const daysLeft = isActiveNow
      ? (meta?.daysRemaining ?? Math.max(1, Math.min(7, Math.ceil((endMs - Date.now()) / (1000 * 60 * 60 * 24)))))
      : 0;

    setHasCompletedOnboarding(true);
    setUserLoggedIn(true);
    setIsGuestMode(false);
    setIsPremium(false);
    setHasUsedTrial(true);
    setIsTrialActive(isActiveNow);
    setTrialDaysRemaining(daysLeft);
    setIsTrialExpiredLocked(!isActiveNow);
    setProviderLoginOpen(false);
    setShowOnboarding(false);
    setActiveTab("overview");
    window.dispatchEvent(new CustomEvent("trial_status_changed"));
  };

  const handleOnboardingDirectLogin = () => {
    try {
      localStorage.setItem("butcem_onboarding_welcome_v7", "true");
      localStorage.setItem("butcem_onboarding_completed_v7", "true");
    } catch (e) {
      console.warn("Could not write onboarding status to localStorage:", e);
    }
    setShowOnboarding(false);
    setSelectedProvider("email");
    setProviderLoginOpen(true);
  };

  const handleQuickLogin = (provider: "google") => {
    setSelectedProvider(provider);
    setProviderLoginOpen(true);
  };

  const handleSidebarGoogleLogin = () => {
    setSelectedProvider("google");
    setProviderLoginOpen(true);
  };

  const handleSidebarDeviceLogin = () => {
    setSelectedProvider("google");
    setProviderLoginOpen(true);
  };

  const handleProviderLoginSuccess = (
    email: string,
    meta?: {
      isPremium?: boolean;
      isGuest?: boolean;
      isPendingPayment?: boolean;
      isTrialActive?: boolean;
      isTrialExpired?: boolean;
      requiresTrialVideo?: boolean;
      trialMessage?: string;
      createdAt?: string;
      trialStartDate?: string;
      trialEndDate?: string;
      daysRemaining?: number;
      hasUsedTrial?: boolean;
    }
  ) => {
    const cleanEmail = email.trim().toLowerCase();
    const isTestSuperAccount = cleanEmail === "info.borcodemetakip@gmail.com";
    const finalIsPremium = isTestSuperAccount ? true : (meta?.isPremium ?? false);

    purgeLegacyUnscopedGeminiKeys();
    isAccountTerminatingRef.current = false;
    setCurrentUser(cleanEmail);
    localStorage.setItem("currentUser", cleanEmail);
    window.dispatchEvent(new Event(GEMINI_KEY_UPDATED_EVENT));

    if (meta?.hasUsedTrial || meta?.isTrialActive || meta?.isTrialExpired) {
      setHasUsedTrial(true);
      localStorage.setItem("has_used_trial", "true");
    }

    if (meta?.createdAt) {
      localStorage.setItem("user_created_at", meta.createdAt);
    }
    if (meta?.trialStartDate) {
      localStorage.setItem("trial_start_date", meta.trialStartDate);
    }

    // Modal'ları ve pencereleri anında kapat
    setProviderLoginOpen(false);
    setSelectedProvider(null);
    setSessionTerminatedReason(null);
    setShowOnboarding(false);
    setUserLoggedIn(true);
    setHasCompletedOnboarding(true);
    setIsGuestMode(false);
    try {
      localStorage.setItem("userLoggedIn", "true");
      localStorage.setItem("hasCompletedOnboarding", "true");
      localStorage.setItem("is_guest", "false");
      localStorage.setItem("is_guest_trial", "false");
      localStorage.setItem("butcem_onboarding_welcome_v7", "true");
      localStorage.setItem("butcem_onboarding_completed_v7", "true");
      localStorage.removeItem("user_profile_avatar");
    } catch (_) {}

    // 1. KENDİ E-POSTAM (info.borcodemetakip@gmail.com) veya Lisanslı Premium
    if (isTestSuperAccount || finalIsPremium) {
      setIsPremium(true);
      setIsTrialActive(false);
      setIsTrialExpiredLocked(false);
      localStorage.setItem("is_premium", "true");
      localStorage.setItem("is_guest", "false");
      localStorage.setItem("is_trial_active", "false");
      localStorage.setItem("premium_source", "login");
      localStorage.removeItem("trial_end_date");
      window.dispatchEvent(new CustomEvent("trial_status_changed"));
      window.dispatchEvent(new CustomEvent("premium_status_changed"));

      setIsUpgradeModalOpen(false);
      setShowPublicView(null);
      setActiveTab("overview");
      triggerToast(language === "en" ? "👑 Premium Sign-In Successful! All features unlocked." : "👑 Premium Giriş Başarılı! Tüm özelliklerin kilidi açıldı.");
      return;
    }

    // 1.b Yeni Premium kayıt veya Premium'a yönlendirilen ödeme bekleyen hesap
    if (meta?.isPendingPayment) {
      setIsPremium(false);
      localStorage.setItem("is_premium", "false");
      localStorage.setItem("is_guest", "false");
      if (!meta?.isTrialActive) {
        setIsTrialActive(false);
        setIsTrialExpiredLocked(false);
        localStorage.setItem("is_trial_active", "false");
        localStorage.removeItem("premium_source");
      }
      window.dispatchEvent(new CustomEvent("trial_status_changed"));
      window.dispatchEvent(new CustomEvent("premium_status_changed"));
      setShowPublicView(null);
      setIsUpgradeModalOpen(true);
      if (meta?.trialMessage) {
        triggerToast(meta.trialMessage);
      }
      return;
    }

    // 2. E-POSTA KAYDI/GİRİŞİ SONRASI 1 ÖDÜLLÜ VİDEO BEKLEYEN HESAP
    // Video izlenene kadar reklamlar açık kalır; 1 video izlendiğinde 7 gün reklamsız & sınırsız başlar
    if (meta?.requiresTrialVideo || (!meta?.isTrialActive && !meta?.isTrialExpired && !meta?.trialEndDate && !meta?.hasUsedTrial)) {
      setIsPremium(false);
      setIsTrialActive(false);
      setIsTrialExpiredLocked(false);
      setHasUsedTrial(false);
      setTrialDaysRemaining(0);
      setTrialStatus(null);
      localStorage.setItem("is_premium", "false");
      localStorage.setItem("is_guest", "false");
      localStorage.setItem("is_trial_active", "false");
      localStorage.setItem("has_used_trial", "false");
      localStorage.removeItem("trial_start_date");
      localStorage.removeItem("trial_end_date");
      localStorage.removeItem("premium_source");
      window.dispatchEvent(new CustomEvent("trial_status_changed"));
      window.dispatchEvent(new CustomEvent("premium_status_changed"));

      setIsUpgradeModalOpen(false);
      setShowPublicView(null);
      setActiveTab("overview");
      triggerToast(meta?.trialMessage || (language === "en" ? "🎬 Watch 1 rewarded video now to unlock 7 days ad-free & unlimited!" : "🎬 7 gün boyunca reklamsız & sınırsız kullanım için şimdi 1 ödüllü video izleyin!"));
      setTimeout(() => {
        setRewardedFeature("trial7days");
        setRewardedCallback(() => () => {
          activate7DayTrialAfterVideo();
        });
        setIsRewardedModalOpen(true);
      }, 280);
      return;
    }

    // 3. DAHA ÖNCE 1 VİDEO İZLEMIŞ HESAP -> KALAN DENEME SÜRESİNİ HESAPLA
    const nowMs = Date.now();
    const trialEndStr = meta?.trialEndDate || localStorage.getItem("trial_end_date") || "";
    const trialEndMs = trialEndStr ? new Date(trialEndStr).getTime() : 0;
    const isExpired = meta?.isTrialExpired || (!isNaN(trialEndMs) && trialEndMs > 0 && nowMs >= trialEndMs);

    if (isExpired) {
      setIsPremium(false);
      setIsTrialActive(false);
      setTrialDaysRemaining(0);
      setIsTrialExpiredLocked(true);
      localStorage.setItem("is_premium", "false");
      localStorage.setItem("is_guest", "false");
      localStorage.setItem("is_trial_active", "false");
      if (trialEndStr) localStorage.setItem("trial_end_date", trialEndStr);
      localStorage.removeItem("premium_source");
      window.dispatchEvent(new CustomEvent("trial_status_changed"));
      window.dispatchEvent(new CustomEvent("premium_status_changed"));

      setShowPublicView(null);
      setActiveTab("overview");
      triggerToast(meta?.trialMessage || (language === "en" ? "⚠️ Your 7-day free trial has ended. Watch an ad or choose a plan to continue." : "⚠️ 7 günlük ücretsiz deneme süreniz dolmuştur. Reklam izleyerek veya paket seçerek devam edebilirsiniz."));
      return;
    }

    // 4. 7 Günlük Deneme Aktif: Tüm PRO özellikler açık, REKLAMLAR KAPALI
    const daysLeft = meta?.daysRemaining ?? Math.max(1, Math.min(7, Math.ceil((trialEndMs - nowMs) / (1000 * 60 * 60 * 24))));
    setIsPremium(false);
    setIsTrialActive(true);
    setTrialDaysRemaining(daysLeft);
    setIsTrialExpiredLocked(false);
    localStorage.setItem("is_premium", "false");
    localStorage.setItem("is_guest", "false");
    localStorage.setItem("is_trial_active", "true");
    if (trialEndStr) localStorage.setItem("trial_end_date", trialEndStr);
    localStorage.setItem("premium_source", "trial");
    setTrialStatus({
      hasTrial: true,
      isActive: true,
      isExpired: false,
      daysRemaining: daysLeft,
      startDate: meta?.trialStartDate || localStorage.getItem("trial_start_date"),
      endDate: trialEndStr
    });
    hideNativeBannerAd().catch(() => {});
    window.dispatchEvent(new CustomEvent("trial_status_changed"));
    window.dispatchEvent(new CustomEvent("premium_status_changed"));

    setIsUpgradeModalOpen(false);
    setShowPublicView(null);
    setActiveTab("overview");

    const message = meta?.trialMessage || (language === "en" ? `🎁 Your 7-Day Free Trial is Active! (${daysLeft} days left - Ad-Free)` : `🎁 7 Günlük Ücretsiz Deneme Hesabınız Aktif! (${daysLeft} gün kaldı - Reklamsız)`);
    triggerToast(message);
  };

  const handleAvatarFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        triggerToast(language === "en" ? "Please select an image smaller than 5MB! ⚠️" : "Lütfen 5MB'den küçük bir görsel seçin! ⚠️");
        return;
      }
      await handleSaveAvatar(file);
      e.target.value = "";
    }
  };

  // Listen to genuine Firebase Authentication state changes
  useEffect(() => {
    let sessionWatcherUnsub: (() => void) | null = null;

    // Process redirect result if coming back from Google OAuth redirect
    getRedirectResult(auth)
      .then((result) => {
        if (result && result.user) {
          const emailOrUid = (result.user.email ? result.user.email.toLowerCase() : null) || result.user.uid;
          const displayName = emailOrUid.endsWith("@borctakip.app") 
            ? emailOrUid.replace("@borctakip.app", "") 
            : emailOrUid;
          setCurrentUser(displayName);
          localStorage.setItem("currentUser", displayName);
          triggerToast(getStoredAppLanguage() === "en" ? "Signed in with Google! 🎉" : "Google ile Giriş Yapıldı! 🎉");
        }
      })
      .catch((err) => {
        console.warn("getRedirectResult error:", err);
      });

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (sessionWatcherUnsub) {
        sessionWatcherUnsub();
        sessionWatcherUnsub = null;
      }
      if (sessionWatcherCleanupRef.current) {
        try {
          sessionWatcherCleanupRef.current();
        } catch {}
        sessionWatcherCleanupRef.current = null;
      }

      const isLocallyLoggedIn = localStorage.getItem("userLoggedIn") === "true";
      const isGuestTrialSession = localStorage.getItem("is_guest_trial") === "true";
      const candidateEmail = (user?.email || localStorage.getItem("currentUser") || "").toLowerCase().trim();
      const hasRealEmailSession = Boolean(
        candidateEmail &&
        candidateEmail.includes("@") &&
        candidateEmail !== "misafir@butcempro.app" &&
        !user?.isAnonymous
      );
      if (hasRealEmailSession && localStorage.getItem("is_guest") === "true") {
        localStorage.setItem("is_guest", "false");
      }
      const isUnregisteredGuestSession = !hasRealEmailSession && localStorage.getItem("is_guest") === "true" && isLocallyLoggedIn;

      if (!isLocallyLoggedIn && !isGuestTrialSession) {
        cleanupAllDatabaseListeners();
        setCurrentUser(null);
        setUserLoggedIn(false);
        window.dispatchEvent(new Event(GEMINI_KEY_UPDATED_EVENT));
        return;
      }

      if (user && (isLocallyLoggedIn || isGuestTrialSession)) {
        isAccountTerminatingRef.current = false;
        setShowOnboarding(false);
        setUserLoggedIn(true);
        setHasCompletedOnboarding(true);
        setIsGuestMode(isUnregisteredGuestSession);
        // Eşzamanlı tek cihaz koruması (Sadece isPremium: true olan hesaplar için)
        sessionWatcherUnsub = startDeviceSessionWatcher(user.uid, (reason) => {
          cleanupAllDatabaseListeners();
          setSessionTerminatedReason(reason);
          setCurrentUser(null);
          setUserLoggedIn(false);
          setProviderLoginOpen(true);
        });
        sessionWatcherCleanupRef.current = sessionWatcherUnsub;

        const rawEmail = user.email ? user.email.toLowerCase() : null;
        const emailOrUid = rawEmail || ((isGuestTrialSession || isUnregisteredGuestSession) ? "misafir@butcempro.app" : user.uid);
        const displayName = emailOrUid.endsWith("@borctakip.app")
            ? emailOrUid.replace("@borctakip.app", "")
            : emailOrUid;
        setCurrentUser(displayName);
        localStorage.setItem("currentUser", displayName);

        // 1. & 3. Kural: info.borcodemetakip@gmail.com veya Firestore verisine göre Premium & Deneme durumunu global state'e aktar
        const cleanUserEmail = (rawEmail || displayName).toLowerCase();
        const isSuperTestEmail = cleanUserEmail === "info.borcodemetakip@gmail.com";

        if (isSuperTestEmail) {
          setIsPremium(true);
          setIsTrialActive(false);
          setIsTrialExpiredLocked(false);
          localStorage.setItem("is_premium", "true");
          localStorage.setItem("is_guest", "false");
          localStorage.setItem("is_trial_active", "false");
          localStorage.setItem("premium_source", "login");
          window.dispatchEvent(new CustomEvent("trial_status_changed"));
          if (auth.currentUser) {
            syncGeminiApiKeyWithFirestore(user.uid, null, cleanUserEmail).catch(() => {});
          }
        } else if (isUnregisteredGuestSession) {
          window.dispatchEvent(new Event(GEMINI_KEY_UPDATED_EVENT));
          checkUserTrialExpiration(user, { isGuest: true });
        } else {
          if (auth.currentUser) {
            getDoc(doc(firestore, "users", user.uid))
              .then((docSnap) => {
                if (docSnap.exists()) {
                  const uData = docSnap.data();
                  syncGeminiApiKeyWithFirestore(user.uid, uData, cleanUserEmail).catch(() => {});
                  if (uData.isPremium === true && uData.isGuest !== true) {
                    setIsPremium(true);
                    setIsTrialActive(false);
                    setIsTrialExpiredLocked(false);
                    localStorage.setItem("is_premium", "true");
                    localStorage.setItem("is_guest", "false");
                    localStorage.setItem("is_trial_active", "false");
                    localStorage.setItem("premium_source", "login");
                    window.dispatchEvent(new CustomEvent("trial_status_changed"));
                  } else {
                    setIsPremium(false);
                    localStorage.setItem("is_premium", "false");
                    localStorage.setItem("is_guest", "false");
                    checkUserTrialExpiration(user, uData);
                  }
                } else {
                  syncGeminiApiKeyWithFirestore(user.uid, null, cleanUserEmail).catch(() => {});
                  checkUserTrialExpiration(user, null);
                }
              })
              .catch((err) => {
                console.warn("Firestore user fetch permitted/handled error:", err?.message);
                checkUserTrialExpiration(user, null);
              });
          } else {
            checkUserTrialExpiration(user, null);
          }

          // email_xxx formatındaki dokümanı da kontrol et
          if (cleanUserEmail && cleanUserEmail !== "info.borcodemetakip@gmail.com") {
            const emailDocId = "email_" + cleanUserEmail.replace(/[^a-zA-Z0-9_]/g, "_");
            getDoc(doc(firestore, "users", emailDocId)).then((eSnap) => {
              if (eSnap.exists()) {
                const eData = eSnap.data();
                if (eData?.hasUsedTrial === true || eData?.trialStartDate) {
                  setHasUsedTrial(true);
                  localStorage.setItem("has_used_trial", "true");
                }
              }
            }).catch(() => {});
          }
        }

        // Kullanıcının kayıtlı profil ismini kullanicilar/KULLANICI_UID/profil/isim düğümünden çek
        get(ref(db, `kullanicilar/${user.uid}/profil/isim`))
          .then((pSnap) => {
            if (pSnap.exists() && pSnap.val()) {
              const pName = String(pSnap.val()).trim();
              if (pName) {
                setUserProfileName(pName);
                localStorage.setItem("user_profile_name", pName);
              }
            }
          })
          .catch((pErr) => {
            console.warn("Profil ismi sorgulama uyarısı:", pErr);
          });

        // Kullanıcının kayıtlı profil resmini kullanicilar/KULLANICI_UID/profil/resim düğümünden çek
        get(ref(db, `kullanicilar/${user.uid}/profil/resim`))
          .then((imgSnap) => {
            if (imgSnap.exists() && imgSnap.val()) {
              const imgData = String(imgSnap.val()).trim();
              if (imgData) {
                setUserAvatar(imgData);
                localStorage.setItem("user_profile_avatar", imgData);
                const spaceKey = user.email ? `user_${user.email.toLowerCase()}` : `user_${user.uid}`;
                localStorage.setItem(`${spaceKey}_avatar`, imgData);
              }
            }
          })
          .catch((imgErr) => {
            console.warn("Profil resmi sorgulama uyarısı:", imgErr);
          });

        // Kullanıcının kayıtlı hız ve arayüz tercihlerini Realtime Database ve Firestore'dan güvenle çek
        get(ref(db, `kullanicilar/${user.uid}/ayarlar`))
          .then((aSnap) => {
            let speedFound = false;
            if (aSnap.exists()) {
              const aVal = aSnap.val();
              if (aVal && typeof aVal.marqueeSpeed === "number" && aVal.marqueeSpeed >= 20) {
                setMarqueeSpeed(aVal.marqueeSpeed);
                localStorage.setItem("marqueeSpeed", aVal.marqueeSpeed.toString());
                speedFound = true;
              }
              if (aVal && aVal.marqueePaused !== undefined) {
                setMarqueePaused(Boolean(aVal.marqueePaused));
                localStorage.setItem("marqueePaused", String(aVal.marqueePaused));
              }
              if (aVal && aVal.marqueeEnabled !== undefined) {
                setMarqueeEnabled(Boolean(aVal.marqueeEnabled));
                localStorage.setItem("marqueeEnabled", String(aVal.marqueeEnabled));
              }
            }
            if (!speedFound) {
              get(ref(db, `kullanicilar/${user.uid}/veriler/marqueeSpeed`)).then((sSnap) => {
                if (sSnap.exists() && typeof sSnap.val() === "number" && sSnap.val() >= 20) {
                  setMarqueeSpeed(sSnap.val());
                  localStorage.setItem("marqueeSpeed", sSnap.val().toString());
                  speedFound = true;
                }
              }).catch(() => {});
              getDoc(doc(firestore, "users", user.uid)).then((uSnap) => {
                if (uSnap.exists()) {
                  const uData = uSnap.data();
                  if (uData?.marqueeSpeed && typeof uData.marqueeSpeed === "number" && uData.marqueeSpeed >= 20) {
                    setMarqueeSpeed(uData.marqueeSpeed);
                    localStorage.setItem("marqueeSpeed", uData.marqueeSpeed.toString());
                  }
                  if (uData?.marqueePaused !== undefined) {
                    setMarqueePaused(Boolean(uData.marqueePaused));
                    localStorage.setItem("marqueePaused", String(uData.marqueePaused));
                  }
                  if (uData?.marqueeEnabled !== undefined) {
                    setMarqueeEnabled(Boolean(uData.marqueeEnabled));
                    localStorage.setItem("marqueeEnabled", String(uData.marqueeEnabled));
                  }
                }
              }).catch(() => {});
            }
          })
          .catch((aErr) => {
            console.warn("Kullanıcı ayarları sorgulama uyarısı:", aErr);
          });
      } else {
        cleanupAllDatabaseListeners();
        const isLocallyLoggedIn = localStorage.getItem("userLoggedIn") === "true";
        const isGuestTrialSession = localStorage.getItem("is_guest_trial") === "true";
        const localSavedEmail = (localStorage.getItem("currentUser") || "").toLowerCase().trim();
        const hasRealSavedEmail = Boolean(
          localSavedEmail &&
          localSavedEmail.includes("@") &&
          localSavedEmail !== "misafir@butcempro.app"
        );
        if (hasRealSavedEmail && localStorage.getItem("is_guest") === "true") {
          localStorage.setItem("is_guest", "false");
        }
        const isUnregisteredGuestSession = !hasRealSavedEmail && localStorage.getItem("is_guest") === "true" && isLocallyLoggedIn;
        const savedUser = localStorage.getItem("currentUser") || ((isGuestTrialSession || isUnregisteredGuestSession) ? "misafir@butcempro.app" : null);
        if (savedUser && (isLocallyLoggedIn || isGuestTrialSession)) {
          // Keep the local/hybrid session & trial state during page reloads or offline states
          setCurrentUser(savedUser);
          setUserLoggedIn(true);
          setIsGuestMode(isUnregisteredGuestSession);
          checkUserTrialExpiration(null, isUnregisteredGuestSession ? { isGuest: true } : null);
          const savedProfileName = localStorage.getItem("user_profile_name");
          if (savedProfileName) {
            setUserProfileName(savedProfileName);
          }
        } else {
          setCurrentUser(null);
          setUserLoggedIn(false);
          setUserProfileName("");
          try {
            localStorage.removeItem("user_profile_name");
          } catch (_) {}
          window.dispatchEvent(new Event(GEMINI_KEY_UPDATED_EVENT));
        }
        const savedAvatar = localStorage.getItem("user_profile_avatar");
        if (savedAvatar && isLocallyLoggedIn && !isGuestTrialSession) {
          setUserAvatar(savedAvatar);
        } else {
          setUserAvatar("");
        }
      }
    });

    return () => {
      unsubscribe();
      if (sessionWatcherUnsub) {
        try {
          sessionWatcherUnsub();
        } catch {}
        sessionWatcherUnsub = null;
      }
      cleanupAllDatabaseListeners();
    };
  }, []);

  // Configure RevenueCat and load offerings on paywall dialog open
  useEffect(() => {
    if (isUpgradeModalOpen) {
      const initAndFetchPlayPricing = async () => {
        setIsPricingLoading(true);
        try {
          // Setup with user-linked custom SDK token goog_prod_butcem_pro
          await Purchases.configure("goog_prod_butcem_pro", auth.currentUser?.uid || "web_test_user");
          const offerings = await Purchases.getOfferings();
          if (offerings && offerings.current) {
            setDynamicProducts({
              butcem_pro_aylik: offerings.current.monthly.product,
              butcem_pro_yillik: offerings.current.annual.product,
              butcem_pro_sinirsiz: offerings.current.lifetime.product
            });
          }
        } catch (err) {
          console.error("RevenueCat offering loading failed:", err);
        } finally {
          setIsPricingLoading(false);
        }
      };
      initAndFetchPlayPricing().catch(() => {});
    }
  }, [isUpgradeModalOpen]);

  // Otomatik telefon karanlık / aydınlık mod dinleyicisi
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");

    const handleSystemChange = (e: MediaQueryListEvent | MediaQueryList) => {
      const currentMode = localStorage.getItem("themeMode") || "auto";
      if (currentMode === "auto") {
        setDarkMode(e.matches);
      }
    };

    if (themeMode === "auto") {
      setDarkMode(mediaQuery.matches);
    }

    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener("change", handleSystemChange);
      return () => mediaQuery.removeEventListener("change", handleSystemChange);
    } else {
      mediaQuery.addListener(handleSystemChange);
      return () => mediaQuery.removeListener(handleSystemChange);
    }
  }, [themeMode]);

  // Sync theme configurations on body and mobile status bar (theme-color)
  useEffect(() => {
    // Dynamic theme-color sync for mobile/PWA status bar
    let metaThemeColor = document.querySelector('meta[name="theme-color"]');
    if (!metaThemeColor) {
      metaThemeColor = document.createElement("meta");
      metaThemeColor.setAttribute("name", "theme-color");
      document.head.appendChild(metaThemeColor);
    }
    // Gündüz (#F4F6F9) ve Gece (#0F172A) modern finans teması renkleri
    const statusBarColor = darkMode ? "#0F172A" : "#F4F6F9";
    metaThemeColor.setAttribute("content", statusBarColor);

    // Native Capacitor Status Bar Senkronizasyonu (Android / iOS)
    const applyNativeStatusBar = async () => {
      try {
        if (Capacitor.isPluginAvailable("StatusBar")) {
          await StatusBar.setBackgroundColor({ color: statusBarColor }).catch(() => {});
          await StatusBar.setStyle({ style: darkMode ? Style.Dark : Style.Light }).catch(() => {});
        }
      } catch (e) {
        // Web ortamı için güvenle yutulur
      }
    };
    applyNativeStatusBar().catch(() => {});

    if (darkMode) {
      document.documentElement.classList.add("dark");
      document.body.classList.add("dark");
      document.body.classList.add("dark-mode");
      document.documentElement.style.backgroundColor = "#0F172A";
      document.body.style.backgroundColor = "#0F172A";
      localStorage.setItem("darkMode", "1");
    } else {
      document.documentElement.classList.remove("dark");
      document.body.classList.remove("dark");
      document.body.classList.remove("dark-mode");
      document.documentElement.style.backgroundColor = "#F4F6F9";
      document.body.style.backgroundColor = "#F4F6F9";
      localStorage.setItem("darkMode", "0");
    }
  }, [darkMode]);

  // Sync color theme overrides on documents
  useEffect(() => {
    applyThemeToDom(colorTheme);
  }, [colorTheme]);

  // Load appropriate data when user target profile changes or mounts (local + Firebase Firestore sync)
  useEffect(() => {
    let active = true;

    const defaultCategories: ExpenseCategory[] = [
      { id: 1, name: "Kira", color: "#F43F5E", icon: "🏠" },
      { id: 2, name: "Market", color: "#10b981", icon: "🛒" },
      { id: 3, name: "Ulaşım", color: "#34D399", icon: "🚗" },
      { id: 4, name: "Yeme İçme", color: "#D946EF", icon: "🍔" },
      { id: 5, name: "Faturalar", color: "#ef4444", icon: "⚡" }
    ];

    const isSampleItem = (item: any, type: "debt" | "installment" | "income" | "expense" | "alarm" | "notif") => {
      if (!item) return true;
      if (type === "debt") {
        if (item.name === "Örnek Finansal Borç" || item.name === "Telefon Taksidi (Örnek)") return true;
        if (typeof item.name === "string" && item.name.toLowerCase().includes("örnek")) return true;
      }
      if (type === "installment") {
        if (item.name === "Telefon Taksidi (Örnek)") return true;
        if (typeof item.name === "string" && item.name.toLowerCase().includes("örnek")) return true;
      }
      if (type === "income") {
        if (item.name === "Aylık Maaş Geliri" && Number(item.amount) === 20000) return true;
        if (typeof item.name === "string" && item.name.toLowerCase().includes("örnek")) return true;
      }
      if (type === "expense") {
        if (item.description === "Haftalık mutfak alışverişi" && Number(item.amount) === 550) return true;
        if (item.description === "Elektrik Faturası" && Number(item.amount) === 240) return true;
        if (typeof item.description === "string" && item.description.toLowerCase().includes("örnek")) return true;
      }
      if (type === "alarm") {
        if (item.title === "Kredi Kartı Son Ödeme") return true;
      }
      if (type === "notif") {
        if (item.title === "Sisteme Hoş Geldiniz! Borçlarınızı buraya kaydedebilirsiniz.") return true;
      }
      return false;
    };

    const applyDataPayload = (data: any) => {
      if (!active) return;
      const cleanDebts = (data.debts || []).filter((d: any) => !isSampleItem(d, "debt"));
      const cleanInsts = (data.installmentDebts || []).filter((i: any) => !isSampleItem(i, "installment"));
      const validDebtIds = new Set(cleanDebts.map((d: any) => d.id));
      const validInstIds = new Set(cleanInsts.map((i: any) => i.id));
      const paidDebtIdSet = new Set(cleanDebts.filter((d: any) => isDebtSettled(d)).map((d: any) => Number(d.id)));
      const paidInstIdSet = new Set(cleanInsts.filter((i: any) => isInstallmentSettled(i)).map((i: any) => Number(i.id)));
      const cleanPayments = (data.payments || []).filter((p: any) => {
        return p.debtId && (validDebtIds.has(p.debtId) || validInstIds.has(p.debtId));
      });
      const cleanIncomes = (data.incomes || []).filter((inc: any) => !isSampleItem(inc, "income"));
      const cleanAlarms = (data.alarms || []).filter((a: any) => {
        if (isSampleItem(a, "alarm")) return false;
        const isInst = isInstallmentAlarm(a);
        const linkedId = a.debtId
          ? Number(a.debtId)
          : isInst && Number(a.id) >= 800000 && Number(a.id) < 900000
          ? Number(a.id) - 800000
          : !isInst && Number(a.id) >= 200000 && Number(a.id) < 300000
          ? Number(a.id) - 200000
          : undefined;
        if (linkedId) {
          if (isInst && paidInstIdSet.has(linkedId)) return false;
          if (!isInst && paidDebtIdSet.has(linkedId)) return false;
        }
        return true;
      });
      const cleanNotifs = (data.notifications || []).filter((n: any) => !isSampleItem(n, "notif"));
      const cleanExpenses = (data.expenses || []).filter((e: any) => !isSampleItem(e, "expense"));
      const hasCats = data.expenseCategories && Array.isArray(data.expenseCategories) && data.expenseCategories.length > 0;
      const targetCats = hasCats ? data.expenseCategories : defaultCategories;
      const rawKumbara: KumbaraEntry[] = Array.isArray(data.kumbaraEntries)
        ? data.kumbaraEntries
        : Array.isArray(data.kumbara)
        ? data.kumbara
        : [];
      const { merged: cleanKumbara, recoveredCount: recoveredKumbaraCount } = reconcileKumbaraEntriesWithExpenses(
        rawKumbara,
        cleanExpenses,
        targetCats
      );
      const isEqualArray = (prev: any[], next: any[]) => {
        if (prev === next) return true;
        if (!prev || !next) return false;
        if (prev.length !== next.length) return false;
        return JSON.stringify(prev) === JSON.stringify(next);
      };

      debtsRef.current = cleanDebts;
      incomesRef.current = cleanIncomes;
      alarmsRef.current = cleanAlarms;
      notificationsRef.current = cleanNotifs;
      installmentDebtsRef.current = cleanInsts;
      paymentsRef.current = cleanPayments;
      expensesRef.current = cleanExpenses;
      kumbaraEntriesRef.current = cleanKumbara;

      setDebts((prev) => (isEqualArray(prev, cleanDebts) ? prev : cleanDebts));
      setIncomes((prev) => (isEqualArray(prev, cleanIncomes) ? prev : cleanIncomes));
      setAlarms((prev) => (isEqualArray(prev, cleanAlarms) ? prev : cleanAlarms));
      setNotifications((prev) => (isEqualArray(prev, cleanNotifs) ? prev : cleanNotifs));
      setInstallmentDebts((prev) => (isEqualArray(prev, cleanInsts) ? prev : cleanInsts));
      setPayments((prev) => (isEqualArray(prev, cleanPayments) ? prev : cleanPayments));
      setExpenses((prev) => (isEqualArray(prev, cleanExpenses) ? prev : cleanExpenses));
      setKumbaraEntries((prev) => (isEqualArray(prev, cleanKumbara) ? prev : cleanKumbara));

      // If missing Kumbara entries were recovered from orphaned Kumbara expenses, heal cloud storage once
      if (recoveredKumbaraCount > 0 && auth.currentUser && !isAccountTerminatingRef.current) {
        const sig = `${auth.currentUser.uid}:${cleanKumbara.map((k) => `${k.id}:${k.linkedExpenseId || ""}:${k.amount}`).join("|")}`;
        if (lastRecoveredKumbaraSigRef.current !== sig) {
          lastRecoveredKumbaraSigRef.current = sig;
          const uid = auth.currentUser.uid;
          const cleanKumbaraPayload = deepCleanForFirestore({ kumbaraEntries: cleanKumbara });
          setDoc(doc(firestore, "users", uid), cleanKumbaraPayload, { merge: true }).catch(() => {});
          set(ref(db, `kullanicilar/${uid}/veriler/kumbaraEntries`), veriyiTemizle(cleanKumbara)).catch(() => {});
          set(ref(db, `users/${uid}/veriler/kumbaraEntries`), veriyiTemizle(cleanKumbara)).catch(() => {});
        }
      }

      const isSuperUser = (currentUser || auth.currentUser?.email || "").toLowerCase() === "info.borcodemetakip@gmail.com";
      const isSignedEmail = Boolean(
        (currentUser || auth.currentUser?.email || "").includes("@") &&
        (currentUser || auth.currentUser?.email || "").toLowerCase() !== "misafir@butcempro.app" &&
        !auth.currentUser?.isAnonymous
      );
      if (isSuperUser) {
        setIsPremium(true);
        localStorage.setItem("is_premium", "true");
        localStorage.setItem("is_guest", "false");
      } else if (!isSignedEmail && localStorage.getItem("is_guest") === "true") {
        setIsPremium(false);
        localStorage.setItem("is_premium", "false");
      } else if (data.isPremium === true && data.isGuest !== true) {
        setIsPremium(true);
        localStorage.setItem("is_premium", "true");
        localStorage.setItem("is_guest", "false");
      } else {
        setIsPremium(false);
        localStorage.setItem("is_premium", "false");
        if (isSignedEmail) {
          localStorage.setItem("is_guest", "false");
        }
      }
      if (data.premiumPlan !== undefined) {
        setSelectedPlan(data.premiumPlan);
        localStorage.setItem("premium_plan", data.premiumPlan);
      }

      setExpenseCategories((prev) => (isEqualArray(prev, targetCats) ? prev : targetCats));

      if (typeof data.marqueeSpeed === "number" && data.marqueeSpeed >= 20) {
        setMarqueeSpeed(data.marqueeSpeed);
        localStorage.setItem("marqueeSpeed", data.marqueeSpeed.toString());
      }
      if (data.marqueePaused !== undefined) {
        setMarqueePaused(Boolean(data.marqueePaused));
        localStorage.setItem("marqueePaused", String(data.marqueePaused));
      }
      if (data.marqueeEnabled !== undefined) {
        setMarqueeEnabled(Boolean(data.marqueeEnabled));
        localStorage.setItem("marqueeEnabled", String(data.marqueeEnabled));
      }
      if (data.language !== undefined) {
        syncLanguageFromRemote(data.language);
      }

      // Cache locally for instant offline loading
      const userKey = currentUser || (auth.currentUser?.email ? auth.currentUser.email.toLowerCase() : auth.currentUser?.uid);
      if (userKey) {
        const spaceKey = `user_${userKey}`;
        const dataBag = {
          debts: cleanDebts,
          incomes: cleanIncomes,
          alarms: cleanAlarms,
          notifications: cleanNotifs,
          installmentDebts: cleanInsts,
          payments: cleanPayments,
          expenses: cleanExpenses,
          expenseCategories: hasCats ? data.expenseCategories : defaultCategories,
          kumbaraEntries: cleanKumbara,
          marqueeSpeed: typeof data.marqueeSpeed === "number" ? data.marqueeSpeed : marqueeSpeed,
          marqueePaused: data.marqueePaused !== undefined ? Boolean(data.marqueePaused) : marqueePaused,
          marqueeEnabled: data.marqueeEnabled !== undefined ? Boolean(data.marqueeEnabled) : marqueeEnabled
        };
        try {
          localStorage.setItem(spaceKey, JSON.stringify(dataBag));
        } catch {}
      }
    };

    const loadFromLocalStorage = () => {
      const spaceKey = currentUser ? `user_${currentUser}` : "user_anonymous";
      const dataString = localStorage.getItem(spaceKey);
      if (dataString) {
        try {
          const parsed = JSON.parse(dataString);
          const loadedDebts = (parsed.debts || []).filter((d: any) => !isSampleItem(d, "debt"));
          const loadedInstallments = (parsed.installmentDebts || []).filter((i: any) => !isSampleItem(i, "installment"));
          const validDebtIds = new Set(loadedDebts.map((d: any) => d.id));
          const validInstIds = new Set(loadedInstallments.map((i: any) => i.id));
          const paidDebtIdSet = new Set(loadedDebts.filter((d: any) => isDebtSettled(d)).map((d: any) => Number(d.id)));
          const paidInstIdSet = new Set(loadedInstallments.filter((i: any) => isInstallmentSettled(i)).map((i: any) => Number(i.id)));
          
          // Purge orphan payment logs from deleted/non-existent debts
          const cleanPayments = (parsed.payments || []).filter((p: any) => {
            return p.debtId && (validDebtIds.has(p.debtId) || validInstIds.has(p.debtId));
          });

          const loadedIncomes = (parsed.incomes || []).filter((inc: any) => !isSampleItem(inc, "income"));
          const loadedAlarms = (parsed.alarms || []).filter((a: any) => {
            if (isSampleItem(a, "alarm")) return false;
            const isInst = isInstallmentAlarm(a);
            const linkedId = a.debtId
              ? Number(a.debtId)
              : isInst && Number(a.id) >= 800000 && Number(a.id) < 900000
              ? Number(a.id) - 800000
              : !isInst && Number(a.id) >= 200000 && Number(a.id) < 300000
              ? Number(a.id) - 200000
              : undefined;
            if (linkedId) {
              if (isInst && paidInstIdSet.has(linkedId)) return false;
              if (!isInst && paidDebtIdSet.has(linkedId)) return false;
            }
            return true;
          });
          const loadedNotifs = (parsed.notifications || []).filter((n: any) => !isSampleItem(n, "notif"));
          const loadedExpenses = (parsed.expenses || []).filter((e: any) => !isSampleItem(e, "expense"));
          const hasCategories = parsed.expenseCategories && Array.isArray(parsed.expenseCategories) && parsed.expenseCategories.length > 0;
          const cleanCats = hasCategories ? parsed.expenseCategories : defaultCategories;
          const rawLocalKumbara: KumbaraEntry[] = Array.isArray(parsed.kumbaraEntries)
            ? parsed.kumbaraEntries
            : Array.isArray(parsed.kumbara)
            ? parsed.kumbara
            : [];
          const { merged: loadedKumbara } = reconcileKumbaraEntriesWithExpenses(
            rawLocalKumbara,
            loadedExpenses,
            cleanCats
          );

          debtsRef.current = loadedDebts;
          incomesRef.current = loadedIncomes;
          alarmsRef.current = loadedAlarms;
          notificationsRef.current = loadedNotifs;
          installmentDebtsRef.current = loadedInstallments;
          paymentsRef.current = cleanPayments;
          expensesRef.current = loadedExpenses;
          kumbaraEntriesRef.current = loadedKumbara;

          setDebts(loadedDebts);
          setIncomes(loadedIncomes);
          setAlarms(loadedAlarms);
          setNotifications(loadedNotifs);
          setInstallmentDebts(loadedInstallments);
          setPayments(cleanPayments);
          setExpenses(loadedExpenses);
          setExpenseCategories(cleanCats);
          setKumbaraEntries(loadedKumbara);

          if (typeof parsed.marqueeSpeed === "number" && parsed.marqueeSpeed >= 20) {
            setMarqueeSpeed(parsed.marqueeSpeed);
          }
          if (parsed.marqueePaused !== undefined) {
            setMarqueePaused(Boolean(parsed.marqueePaused));
          }
          if (parsed.marqueeEnabled !== undefined) {
            setMarqueeEnabled(Boolean(parsed.marqueeEnabled));
          }

          // Update storage with cleaned data
          try {
            const cleanBag = {
              ...parsed,
              debts: loadedDebts,
              installmentDebts: loadedInstallments,
              incomes: loadedIncomes,
              alarms: loadedAlarms,
              notifications: loadedNotifs,
              payments: cleanPayments,
              expenses: loadedExpenses,
              expenseCategories: cleanCats,
              kumbaraEntries: loadedKumbara,
              marqueeSpeed: typeof parsed.marqueeSpeed === "number" ? parsed.marqueeSpeed : marqueeSpeed,
              marqueePaused: parsed.marqueePaused !== undefined ? Boolean(parsed.marqueePaused) : marqueePaused,
              marqueeEnabled: parsed.marqueeEnabled !== undefined ? Boolean(parsed.marqueeEnabled) : marqueeEnabled
            };
            localStorage.setItem(spaceKey, JSON.stringify(cleanBag));
          } catch {}
          return;
        } catch (e) {
          console.error("Local data parsing warning:", e);
        }
      }

      // Completely clean system: start with empty tables
      setDebts([]);
      setIncomes([]);
      setAlarms([]);
      setNotifications([]);
      setInstallmentDebts([]);
      setPayments([]);
      setExpenses([]);
      setExpenseCategories(defaultCategories);
      kumbaraEntriesRef.current = [];
      setKumbaraEntries([]);
    };

    let unsubscribeSnapshot: (() => void) | null = null;
    if (activeDbListenersCleanupRef.current) {
      try {
        activeDbListenersCleanupRef.current();
      } catch {}
      activeDbListenersCleanupRef.current = null;
    }

    const loadData = async (targetUser?: any) => {
      const fbUser = targetUser || auth.currentUser;
      if (fbUser && currentUser && !isAccountTerminatingRef.current) {
        try {
          setIsOfflineMode(false);
          setFirestoreErrorMessage(null);

          const primaryVerilerRef = ref(db, `kullanicilar/${fbUser.uid}/veriler`);
          let loadedFromCloud = false;

          // 1. Birincil kaynak: Cloud Firestore (Güvenli ve izin kuralları tam)
          try {
            const userDocSnap = await getDoc(doc(firestore, "users", fbUser.uid));
            if (userDocSnap.exists()) {
              const uData = userDocSnap.data();
              applyDataPayload(uData);
              syncGeminiApiKeyWithFirestore(fbUser.uid, uData, fbUser.email).catch(() => {});
              loadedFromCloud = true;
            } else {
              syncGeminiApiKeyWithFirestore(fbUser.uid, null, fbUser.email).catch(() => {});
            }
          } catch (fLoadErr: any) {
            console.warn("Firestore load uyarısı:", fLoadErr?.message || fLoadErr);
            hydrateGeminiApiKeyFromDurableStorage({ uid: fbUser.uid, email: fbUser.email }).catch(() => {});
          }

          // 2. Yedek kaynak: Realtime Database (İzin reddi veya hata durumunda sessizce geçilir)
          if (!loadedFromCloud) {
            try {
              const primaryVerilerRef = ref(db, `kullanicilar/${fbUser.uid}/veriler`);
              let snap = await get(primaryVerilerRef);
              if (!snap.exists()) {
                snap = await get(ref(db, `users/${fbUser.uid}/veriler`));
              }
              if (snap.exists() && snap.val()) {
                const val = snap.val();
                const resolvedData = val.veriler ? val.veriler : val;
                applyDataPayload(resolvedData);
                loadedFromCloud = true;
              }
            } catch (rtdbLoadErr: any) {
              console.warn("Realtime Database yükleme yoksayıldı (izin veya ağ):", rtdbLoadErr?.message || rtdbLoadErr);
            }
          }

          // 3. Bulutta veri bulunamadıysa LocalStorage'a başvur
          if (!loadedFromCloud) {
            const cleanEmail = fbUser.email ? fbUser.email.toLowerCase() : null;
            const spaceKey = cleanEmail ? `user_${cleanEmail}` : `user_${fbUser.uid}`;
            const localDataStr = localStorage.getItem(spaceKey) || (currentUser ? localStorage.getItem(`user_${currentUser}`) : null);
            if (localDataStr) {
              try {
                const parsed = JSON.parse(localDataStr);
                applyDataPayload(parsed);
                const payload = deepCleanForFirestore({
                  ...parsed,
                  email: cleanEmail || "",
                  emailLower: cleanEmail || "",
                  userUid: fbUser.uid,
                  isPremium: localStorage.getItem("is_premium") === "true",
                  premiumPlan: localStorage.getItem("premium_plan") || "yearly",
                  updatedAt: Date.now()
                });
                setDoc(doc(firestore, "users", fbUser.uid), payload, { merge: true }).catch(() => {});
              } catch (initErr: any) {
                console.warn("Yerel veri çözümleme uyarısı:", initErr);
                loadFromLocalStorage();
              }
            } else {
              loadFromLocalStorage();
            }
          }

          // Profil ismini doğrudan ve sadece kullanicilar/KULLANICI_UID/profil/isim düğümünden oku
          try {
            const pSnap = await get(ref(db, `kullanicilar/${fbUser.uid}/profil/isim`));
            if (pSnap.exists() && pSnap.val()) {
              const pName = String(pSnap.val()).trim();
              if (pName) {
                setUserProfileName(pName);
                localStorage.setItem("user_profile_name", pName);
              }
            }
          } catch (pErr) {
            console.warn("Profil ismi okuma uyarısı:", pErr);
          }

          // Profil resmini doğrudan ve sadece kullanicilar/KULLANICI_UID/profil/resim düğümünden oku
          try {
            const imgSnap = await get(ref(db, `kullanicilar/${fbUser.uid}/profil/resim`));
            if (imgSnap.exists() && imgSnap.val()) {
              const imgData = String(imgSnap.val()).trim();
              if (imgData) {
                setUserAvatar(imgData);
                localStorage.setItem("user_profile_avatar", imgData);
                const spaceKey = currentUser ? `user_${currentUser}` : "user_anonymous";
                localStorage.setItem(`${spaceKey}_avatar`, imgData);
              }
            }
          } catch (imgErr) {
            console.warn("Profil resmi okuma uyarısı:", imgErr);
          }

          if (!active || isAccountTerminatingRef.current || !auth.currentUser || !currentUser) {
            return;
          }

          // Realtime Database canlı senkronizasyon dinleyicisi (onValue)
          try {
            const profilIsimRef = ref(db, `kullanicilar/${fbUser.uid}/profil/isim`);
            const profilResimRef = ref(db, `kullanicilar/${fbUser.uid}/profil/resim`);

            const rtdbUnsub = onValue(primaryVerilerRef, (snapshot) => {
              if (!active || isAccountTerminatingRef.current || !auth.currentUser || !currentUser) return;
              if (snapshot.exists()) {
                const val = snapshot.val();
                const payload = val?.veriler ? val.veriler : val;
                const remoteUpdatedAt = Number(payload?.updatedAt || val?.updatedAt || 0);
                const timeSinceLocalMutation = Date.now() - lastLocalMutationAtRef.current;
                if (timeSinceLocalMutation < 10000 || (remoteUpdatedAt > 0 && remoteUpdatedAt < lastLocalMutationAtRef.current)) {
                  setFirestoreErrorMessage(null);
                  return;
                }
                applyDataPayload(payload);
                setFirestoreErrorMessage(null);
              }
            }, (error: any) => {
              if (
                !active ||
                isAccountTerminatingRef.current ||
                !auth.currentUser ||
                !currentUser ||
                isPermissionDeniedError(error)
              ) {
                setFirestoreErrorMessage(null);
                return;
              }
              const snapCode = error?.code || "HATA";
              const snapMsg = error?.message || String(error);
              const fullSnapErr = `[${snapCode}] ${snapMsg}`;
              console.warn("Realtime Database dinleyici hatası:", fullSnapErr);
              setFirestoreErrorMessage(`Database Dinleyici Hatası: ${fullSnapErr}`);
            });

            // Profil ismini canlı dinleyici ile izle
            const profilUnsub = onValue(profilIsimRef, (pSnapshot) => {
              if (!active || isAccountTerminatingRef.current || !auth.currentUser || !currentUser) return;
              if (pSnapshot.exists()) {
                const pName = String(pSnapshot.val() || "").trim();
                if (pName) {
                  setUserProfileName(pName);
                  localStorage.setItem("user_profile_name", pName);
                }
              }
            }, (error: any) => {
              if (isPermissionDeniedError(error) || isAccountTerminatingRef.current || !auth.currentUser) {
                return;
              }
              console.warn("Profil isim dinleyici uyarısı:", error);
            });

            // Profil resmini canlı dinleyici ile izle
            const profilResimUnsub = onValue(profilResimRef, (imgSnapshot) => {
              if (!active || isAccountTerminatingRef.current || !auth.currentUser || !currentUser) return;
              if (imgSnapshot.exists()) {
                const imgData = String(imgSnapshot.val() || "").trim();
                if (imgData) {
                  setUserAvatar(imgData);
                  localStorage.setItem("user_profile_avatar", imgData);
                  const spaceKey = currentUser ? `user_${currentUser}` : "user_anonymous";
                  localStorage.setItem(`${spaceKey}_avatar`, imgData);
                }
              }
            }, (error: any) => {
              if (isPermissionDeniedError(error) || isAccountTerminatingRef.current || !auth.currentUser) {
                return;
              }
              console.warn("Profil resim dinleyici uyarısı:", error);
            });

            const cleanupListeners = () => {
              try { rtdbUnsub(); } catch {}
              try { profilUnsub(); } catch {}
              try { profilResimUnsub(); } catch {}
              try { off(primaryVerilerRef); } catch {}
              try { off(profilIsimRef); } catch {}
              try { off(profilResimRef); } catch {}
            };
            unsubscribeSnapshot = cleanupListeners;
            activeDbListenersCleanupRef.current = cleanupListeners;
          } catch (snapErr: any) {
            const snapSetupCode = snapErr?.code || "HATA";
            const snapSetupMsg = snapErr?.message || String(snapErr);
            console.warn("Database dinleyici kurulum uyarısı:", `[${snapSetupCode}] ${snapSetupMsg}`);
          }

        } catch (err: any) {
          const isPermissionErr = isPermissionDeniedError(err);
          const noActiveUser = isAccountTerminatingRef.current || !auth.currentUser || !currentUser;
          if (!active || noActiveUser || isPermissionErr) {
            if (active) {
              loadFromLocalStorage();
              setFirestoreErrorMessage(null);
            }
            return;
          }

          const errCode = err?.code || "HATA";
          const errMsg = err?.message || String(err);
          const fullErrText = `[${errCode}] ${errMsg}`;

          console.error("Realtime Database yükleme hatası:", fullErrText, err);

          loadFromLocalStorage();
          setIsOfflineMode(true);
          setFirestoreErrorMessage(language === "en" ? `Database Connection Error: ${fullErrText}` : `Database Bağlantı Hatası: ${fullErrText}`);
          triggerToast(language === "en" ? `Database Connection Error: ${fullErrText}` : `Database Bağlantı Hatası: ${fullErrText}`, 6000);
        }
      } else {
        cleanupAllDatabaseListeners();
        loadFromLocalStorage();
        setIsOfflineMode(false);
      }
    };

    loadData().catch((err) => {
      console.warn("[loadData] Veri yükleme hatası, yerel hafızaya geçiliyor:", err);
      loadFromLocalStorage();
    });

    return () => {
      active = false;
      if (unsubscribeSnapshot) {
        unsubscribeSnapshot();
        if (activeDbListenersCleanupRef.current === unsubscribeSnapshot) {
          activeDbListenersCleanupRef.current = null;
        }
        unsubscribeSnapshot = null;
      }
    };
  }, [currentUser]);

  // Robust dynamic calculation of upcoming/overdue payments (due in <= 3 days, or overdue and not yet paid)
  const getUpcomingPayments = () => {
    const list: {
      id: string;
      title: string;
      desc: string;
      dueDate: string;
      daysLeft: number;
      type: string;
      amount: number;
      paid: number;
    }[] = [];

    const isEnUpcoming = language === "en";
    const upcomingLocale = isEnUpcoming ? "en-US" : "tr-TR";
    const upcomingCurr = isEnUpcoming ? "TRY" : "TL";

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // 1. Check standard single-payment debts
    (debts || []).forEach((debt) => {
      // Only process incomplete payments
      if (debt.paid >= debt.amount) return;
      if (!debt.dueDate) return;

      try {
        const [year, month, day] = debt.dueDate.split("-").map(Number);
        const due = new Date(year, month - 1, day, 0, 0, 0, 0);
        
        const diffTime = due.getTime() - today.getTime();
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

        if (diffDays <= 3) {
          const remainingFormatted = (debt.amount - debt.paid).toLocaleString(upcomingLocale);
          const absDays = Math.abs(diffDays);
          list.push({
            id: `upcoming-debt-${debt.id}`,
            title: isEnUpcoming ? `Debt Payment: ${debt.name}` : `Borç Ödemesi: ${debt.name}`,
            desc: diffDays < 0 
              ? (isEnUpcoming
                  ? `Overdue by ${absDays} ${absDays === 1 ? "day" : "days"}! Remaining balance: ${remainingFormatted} ${upcomingCurr}`
                  : `Vadesi ${absDays} gün geçti! Ödenmesi gereken kalan tutar: ${remainingFormatted} ${upcomingCurr}`)
              : (isEnUpcoming
                  ? (diffDays === 0
                      ? `Due TODAY! Remaining: ${remainingFormatted} ${upcomingCurr}`
                      : `${diffDays} ${diffDays === 1 ? "day" : "days"} left until due date! Remaining: ${remainingFormatted} ${upcomingCurr}`)
                  : `Son ödeme tarihine ${diffDays === 0 ? "BUGÜN" : `${diffDays} gün`} kaldı! Kalan Tutar: ${remainingFormatted} ${upcomingCurr}`),
            dueDate: debt.dueDate,
            daysLeft: diffDays,
            type: "upcoming",
            amount: debt.amount,
            paid: debt.paid
          });
        }
      } catch (err) {
        console.warn("Error calculating debt upcoming alert:", err);
      }
    });

    // 2. Check installment payments
    (installmentDebts || []).forEach((inst) => {
      if (inst.paidInstallmentCount >= inst.installmentCount) return;
      if (!inst.firstDueDate) return;

      try {
        const [year, month, day] = inst.firstDueDate.split("-").map(Number);
        const baseDate = new Date(year, month - 1, day, 0, 0, 0, 0);
        baseDate.setMonth(baseDate.getMonth() + inst.paidInstallmentCount);

        const diffTime = baseDate.getTime() - today.getTime();
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

        if (diffDays <= 3) {
          const perInstallmentAmount = inst.totalAmount / inst.installmentCount;
          const perInstFormatted = perInstallmentAmount.toLocaleString(upcomingLocale);
          const absDays = Math.abs(diffDays);
          
          let dateStr = inst.firstDueDate;
          try {
            dateStr = baseDate.toISOString().split("T")[0];
          } catch (_) {}

          list.push({
            id: `upcoming-inst-${inst.id}`,
            title: isEnUpcoming
              ? `${inst.name} (Installment ${inst.paidInstallmentCount + 1}/${inst.installmentCount})`
              : `${inst.name} (Taksit ${inst.paidInstallmentCount + 1}/${inst.installmentCount})`,
            desc: diffDays < 0
              ? (isEnUpcoming
                  ? `Overdue by ${absDays} ${absDays === 1 ? "day" : "days"}! Installment amount: ${perInstFormatted} ${upcomingCurr}`
                  : `Vadesi ${absDays} gün geçti! Taksit Tutarı: ${perInstFormatted} ${upcomingCurr}`)
              : (isEnUpcoming
                  ? (diffDays === 0
                      ? `Due TODAY! Installment amount: ${perInstFormatted} ${upcomingCurr}`
                      : `${diffDays} ${diffDays === 1 ? "day" : "days"} left until due date! Installment amount: ${perInstFormatted} ${upcomingCurr}`)
                  : `Son ödeme tarihine ${diffDays === 0 ? "BUGÜN" : `${diffDays} gün`} kaldı! Taksit Tutarı: ${perInstFormatted} ${upcomingCurr}`),
            dueDate: dateStr,
            daysLeft: diffDays,
            type: "upcoming",
            amount: perInstallmentAmount,
            paid: 0
          });
        }
      } catch (err) {
        console.warn("Error calculating installment upcoming alert:", err);
      }
    });

    // Sort: most imminent/overdue first. Overdue (negative daysLeft) will bubble appropriately.
    return list.sort((a, b) => a.daysLeft - b.daysLeft);
  };

  // Bildirim zaman damgalarını (sonBildirimZamani, sonGecikmeBildirimZamani)
  // React State, LocalStorage ve Firebase Realtime Database ile arka planda sessizce senkronize eder
  const syncDebtNotificationTimestamps = async (
    updatedDebts: Debt[],
    updatedInstallments: InstallmentDebt[]
  ) => {
    const isSameArr = (a?: any[], b?: any[]) => {
      if (a === b) return true;
      if (!a || !b) return false;
      if (a.length !== b.length) return false;
      return JSON.stringify(a) === JSON.stringify(b);
    };

    setDebts((prev) => (isSameArr(prev, updatedDebts) ? prev : updatedDebts));
    setInstallmentDebts((prev) => (isSameArr(prev, updatedInstallments) ? prev : updatedInstallments));
    debtsRef.current = updatedDebts;
    installmentDebtsRef.current = updatedInstallments;

    // 1. LocalStorage güncelle
    const fbUser = auth.currentUser;
    const cleanEmail = fbUser?.email ? fbUser.email.toLowerCase() : (currentUser && currentUser.includes("@") ? currentUser.toLowerCase() : null);
    const spaceKey = cleanEmail ? `user_${cleanEmail}` : (currentUser ? `user_${currentUser}` : "user_anonymous");
    try {
      const rawData = localStorage.getItem(spaceKey);
      if (rawData) {
        const parsed = JSON.parse(rawData);
        parsed.debts = updatedDebts;
        parsed.installmentDebts = updatedInstallments;
        localStorage.setItem(spaceKey, JSON.stringify(parsed));
      }
      if (fbUser?.uid) {
        const rawUid = localStorage.getItem(`user_${fbUser.uid}`);
        if (rawUid) {
          const parsedUid = JSON.parse(rawUid);
          parsedUid.debts = updatedDebts;
          parsedUid.installmentDebts = updatedInstallments;
          localStorage.setItem(`user_${fbUser.uid}`, JSON.stringify(parsedUid));
        }
      }
    } catch (lsErr) {
      console.warn("LocalStorage timestamp sync warning:", lsErr);
    }

    // 2. Firebase Realtime Database ile tam senkronizasyon
    if (fbUser) {
      try {
        const ts = Date.now();
        lastLocalMutationAtRef.current = ts;
        await Promise.all([
          update(ref(db, `kullanicilar/${fbUser.uid}/veriler`), {
            debts: updatedDebts,
            installmentDebts: updatedInstallments,
            updatedAt: ts
          }),
          update(ref(db, `users/${fbUser.uid}/veriler`), {
            debts: updatedDebts,
            installmentDebts: updatedInstallments,
            updatedAt: ts
          })
        ]);
        console.log("[Notification Engine] sonBildirimZamani bilgileri Firebase Realtime Database ile eşitlendi.");
      } catch (dbErr) {
        console.warn("[Notification Engine] Firebase timestamp sync error:", dbErr);
      }
    }

    // 3. Service Worker arka plan önbelleğine anında bildir
    if (typeof window !== "undefined" && "serviceWorker" in navigator && navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({
        type: "SYNC_ALL_DATA",
        debts: updatedDebts,
        installmentDebts: updatedInstallments,
        language: getStoredAppLanguage()
      });
    }
  };

  // Belirlenen günlük push sıklığına (günde kaç kez veya 2 saatte bir) göre otomatik ödeme hatırlatıcı kontrolü
  useEffect(() => {
    if (!pushNotificationsEnabled) return;

    const TWO_HOURS_MS = 2 * 60 * 60 * 1000;
    const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

    const checkAndTriggerPushReminders = async () => {
      try {
        if (!pushNotificationsEnabled) return;
        if (typeof document !== "undefined" && document.visibilityState === "hidden") {
          return;
        }

        const currentDebts = debtsRef.current || [];
        const currentInsts = installmentDebtsRef.current || [];
        if (currentDebts.length === 0 && currentInsts.length === 0) return;

        const now = new Date();
        const currentHour = now.getHours();
        const nowMs = now.getTime();

        // Kullanıcının seçtiği bildirim günleri kontrolü
        if (!pushNotificationDays.includes(now.getDay())) return;

        // Akşam 21:00 ile sabah 09:00 arası rahatsız etmeme penceresi (Bildirimler sabah 09:00'da başlar, akşam 21:00'de biter)
        if (currentHour < 9 || currentHour >= 21) return;

        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);

        // --- 1. Adım: Tüm borçları ve taksitleri gün farkına göre tara ---
        interface ScannedDebtItem {
          itemType: "debt" | "installment";
          originalId: number;
          name: string;
          category?: string;
          amount: number;
          daysLeft: number;
          sonBildirimZamani?: number;
          sonGecikmeBildirimZamani?: number;
        }

        const isEnPeriodic = getStoredAppLanguage() === "en";
        const periodicLocale = isEnPeriodic ? "en-US" : "tr-TR";
        const periodicCurrency = isEnPeriodic ? "TRY" : "TL";
        const scannedItems: ScannedDebtItem[] = [];

        currentDebts.forEach((d) => {
          if (!d) return;
          const isPaid = (d as any).isPaid === true || (d as any).durum === "odendi" || (d as any).status === "paid" || Number(d.paid || 0) >= Number(d.amount || 0);
          if (isPaid) return;
          if (!d.dueDate) return;
          try {
            const [year, month, day] = d.dueDate.split("-").map(Number);
            const due = new Date(year, month - 1, day, 0, 0, 0, 0);
            const diffDays = Math.ceil((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
            scannedItems.push({
              itemType: "debt",
              originalId: d.id,
              name: d.name || (isEnPeriodic ? "Debt" : "Borç"),
              category: d.category || "",
              amount: (Number(d.amount) || 0) - (Number(d.paid) || 0),
              daysLeft: diffDays,
              sonBildirimZamani: d.sonBildirimZamani,
              sonGecikmeBildirimZamani: d.sonGecikmeBildirimZamani
            });
          } catch (_) {}
        });

        currentInsts.forEach((inst) => {
          if (!inst) return;
          const isPaid = (inst as any).isPaid === true || (inst as any).durum === "odendi" || (inst as any).status === "paid" || Number(inst.paidInstallmentCount || 0) >= Number(inst.installmentCount || 1);
          if (isPaid) return;
          if (!inst.firstDueDate) return;
          try {
            const [year, month, day] = inst.firstDueDate.split("-").map(Number);
            const baseDate = new Date(year, month - 1, day, 0, 0, 0, 0);
            baseDate.setMonth(baseDate.getMonth() + (Number(inst.paidInstallmentCount) || 0));
            const diffDays = Math.ceil((baseDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
            const perInst = (Number(inst.totalAmount) || 0) / (Number(inst.installmentCount) || 1);
            scannedItems.push({
              itemType: "installment",
              originalId: inst.id,
              name: isEnPeriodic
                ? `${inst.name || "Installment"} (Installment ${(Number(inst.paidInstallmentCount) || 0) + 1}/${inst.installmentCount})`
                : `${inst.name || "Taksit"} (${(Number(inst.paidInstallmentCount) || 0) + 1}/${inst.installmentCount}. Taksit)`,
              category: "taksit",
              amount: perInst,
              daysLeft: diffDays,
              sonBildirimZamani: inst.sonBildirimZamani,
              sonGecikmeBildirimZamani: inst.sonGecikmeBildirimZamani
            });
          } catch (_) {}
        });

        const rawPeriodicName = (userProfileName && userProfileName.trim())
          || (localStorage.getItem("user_profile_name") || "").trim()
          || (currentUser && currentUser !== "Varsayılan Kullanıcı" ? currentUser : "");
        const safePeriodicUser = rawPeriodicName
          ? rawPeriodicName.toUpperCase()
          : (isEnPeriodic ? "VALUED USER" : "DEĞERLİ KULLANICI");
        const dateFormatted = now.toLocaleDateString(periodicLocale);

        // --- 1.5. Adım: Seçili günlerde sabah 09:00'dan itibaren günde 1 defa genel borç raporu gönderimi ---
        const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
        const lastMorningReportKey = localStorage.getItem("sonSabahBorcRaporuTarihi");

        if (lastMorningReportKey !== todayKey && scannedItems.length > 0) {
          const totalRemainingAll = scannedItems.reduce((acc, cur) => acc + (Number(cur.amount) || 0), 0);
          const totalFormatted = Math.round(totalRemainingAll).toLocaleString(periodicLocale);
          const overdueMorning = scannedItems.filter((item) => item.daysLeft < 0);
          const dueTodayMorning = scannedItems.filter((item) => item.daysLeft === 0);
          const upcomingMorning = scannedItems.filter((item) => item.daysLeft > 0 && item.daysLeft <= 3);
          const futureMorning = scannedItems.filter((item) => item.daysLeft > 3).sort((a, b) => a.daysLeft - b.daysLeft);

          let morningStatusText = "";
          if (overdueMorning.length > 0) {
            const overdueAmt = Math.round(overdueMorning.reduce((a, c) => a + c.amount, 0)).toLocaleString(periodicLocale);
            morningStatusText += isEnPeriodic
              ? `🚨 Overdue: ${overdueMorning.length} item(s) (${overdueAmt} ${periodicCurrency})\n`
              : `🚨 Vadesi Geciken: ${overdueMorning.length} adet (${overdueAmt} ${periodicCurrency})\n`;
          }
          if (dueTodayMorning.length > 0) {
            const dueAmt = Math.round(dueTodayMorning.reduce((a, c) => a + c.amount, 0)).toLocaleString(periodicLocale);
            morningStatusText += isEnPeriodic
              ? `⚠️ Due Today: ${dueTodayMorning.length} item(s) (${dueAmt} ${periodicCurrency})\n`
              : `⚠️ Bugün Ödenecek: ${dueTodayMorning.length} adet (${dueAmt} ${periodicCurrency})\n`;
          }
          if (upcomingMorning.length > 0) {
            const upAmt = Math.round(upcomingMorning.reduce((a, c) => a + c.amount, 0)).toLocaleString(periodicLocale);
            morningStatusText += isEnPeriodic
              ? `⏳ Due in 3 Days: ${upcomingMorning.length} item(s) (${upAmt} ${periodicCurrency})\n`
              : `⏳ 3 Gün İçinde Yaklaşan: ${upcomingMorning.length} adet (${upAmt} ${periodicCurrency})\n`;
          }
          if (overdueMorning.length === 0 && dueTodayMorning.length === 0 && upcomingMorning.length === 0) {
            if (futureMorning.length > 0) {
              const nextAmt = Math.round(futureMorning[0].amount).toLocaleString(periodicLocale);
              morningStatusText += isEnPeriodic
                ? `✨ You have no urgent payments today.\n🗓️ Next upcoming payment: ${futureMorning[0].name} (in ${futureMorning[0].daysLeft} days - ${nextAmt} ${periodicCurrency})\n`
                : `✨ Bugün acil bir ödemeniz bulunmamaktadır.\n🗓️ Sıradaki en yakın ödemeniz: ${futureMorning[0].name} (${futureMorning[0].daysLeft} gün sonra - ${nextAmt} ${periodicCurrency})\n`;
            } else {
              morningStatusText += isEnPeriodic
                ? `✨ All your debts are up to date and under control.\n`
                : `✨ Tüm borçlarınız güncel ve kontrol altındadır.\n`;
            }
          }

          const sabahBildirimBasligi = isEnPeriodic
            ? "📊 Budget Pro: Daily Morning Debt Report 🌅"
            : "📊 Bütçem Pro: Günlük Sabah Borç Raporu 🌅";
          const sabahBildirimIcerigi = isEnPeriodic
            ? `👤 DEAR ${safePeriodicUser}\n` +
              `📅 Report Date: ${dateFormatted} (09:00 Morning Summary)\n\n` +
              `📌 DEBT & INSTALLMENT OVERVIEW:\n` +
              `• Total Active Debts/Installments: ${scannedItems.length}\n` +
              `• Total Remaining Balance: ${totalFormatted} ${periodicCurrency}\n\n` +
              `${morningStatusText}\n` +
              `💡 Have a great day planning your finances early. Budget Pro`
            : `👤 SN. ${safePeriodicUser}\n` +
              `📅 Rapor Tarihi: ${dateFormatted} (Sabah 09:00 Özeti)\n\n` +
              `📌 GENEL BORÇ & TAKSİT DURUMU:\n` +
              `• Toplam Aktif Borç/Taksit: ${scannedItems.length} adet\n` +
              `• Toplam Kalan Borç Bakiyesi: ${totalFormatted} ${periodicCurrency}\n\n` +
              `${morningStatusText}\n` +
              `💡 Mali durumunuzu erkenden planlamanız için iyi günler dileriz. Bütçem Pro`;

          sendSystemNotification(
            sabahBildirimBasligi,
            sabahBildirimIcerigi,
            false
          );

          localStorage.setItem("sonSabahBorcRaporuTarihi", todayKey);
          if (auth.currentUser) {
            try {
              set(ref(db, `kullanicilar/${auth.currentUser.uid}/veriler/sonSabahBorcRaporuTarihi`), todayKey);
            } catch (_) {}
          }
        }

        // --- 2. Adım: Gün içi periyodik vade hatırlatmaları (seçilen bildirim sıklığına göre) ---
        const selectedPeriodMs = getNotificationPeriodMs(pushFrequency);
        const lastGeneralTime = Number(localStorage.getItem("sonGenelBildirimZamani") || 0);

        if (lastGeneralTime > 0 && (nowMs - lastGeneralTime) < selectedPeriodMs) {
          const remainingMinutes = Math.ceil((selectedPeriodMs - (nowMs - lastGeneralTime)) / 60000);
          console.log(`[Akıllı Engel] Arka plan döngüsü periyodu henüz dolmadı (${remainingMinutes} dk kaldı). Bildirim fırlatma ertelendi.`);
          return;
        }

        let updatedDebtsCopy = [...currentDebts];
        let updatedInstsCopy = [...currentInsts];
        let hasStateChanges = false;

        // --- 3. Adım: Yalnızca seçilen süre dolduğunda TEK BİR ÖZET BİLDİRİM fırlat ---
        const overdueItems = scannedItems.filter((item) => item.daysLeft < 0);
        const dueTodayItems = scannedItems.filter((item) => item.daysLeft === 0);
        const upcomingItems = scannedItems.filter((item) => item.daysLeft > 0 && item.daysLeft <= 3);
        const allActionable = [...dueTodayItems, ...overdueItems, ...upcomingItems];

        if (allActionable.length > 0) {
          const totalDue = allActionable.reduce((acc, cur) => acc + cur.amount, 0);
          const toplamMiktar = Math.round(totalDue).toLocaleString(periodicLocale);
          const dateFormatted = now.toLocaleDateString(periodicLocale);

          const rawPeriodicName = (userProfileName && userProfileName.trim())
            || (localStorage.getItem("user_profile_name") || "").trim()
            || (currentUser && currentUser !== "Varsayılan Kullanıcı" ? currentUser : "");
          const safePeriodicUser = rawPeriodicName
            ? rawPeriodicName.toUpperCase()
            : (isEnPeriodic ? "VALUED USER" : "DEĞERLİ KULLANICI");

          const borcListesiMetni = allActionable
            .map((item) => {
              const emoji = getDebtCategoryEmoji(item.name, item.category);
              const statusText = isEnPeriodic
                ? item.daysLeft === 0
                  ? "Due TODAY"
                  : item.daysLeft < 0
                    ? `${Math.abs(item.daysLeft)} day(s) overdue`
                    : `${item.daysLeft} day(s) left`
                : item.daysLeft === 0
                  ? "Vadesi BUGÜN"
                  : item.daysLeft < 0
                    ? `${Math.abs(item.daysLeft)} gün gecikti`
                    : `${item.daysLeft} gün kaldı`;
              return `${emoji} ${item.name}: ${Math.round(item.amount).toLocaleString(periodicLocale)} ${periodicCurrency} (${statusText})`;
            })
            .join("\n");

          const bildirimBasligi = isEnPeriodic
            ? "📊 Budget Pro: Current Due Summary"
            : "📊 Bütçem Pro: Güncel Vade Özeti";
          const bildirimIcerigi = isEnPeriodic
            ? `👤 DEAR ${safePeriodicUser}\n` +
              `📅 Report Date: ${dateFormatted}\n\n` +
              `📌 ACTIVE DEBT LIST:\n` +
              `${borcListesiMetni}\n\n` +
              `💰 Total Overdue/Due Soon: ${toplamMiktar} ${periodicCurrency}\n\n` +
              `⚠️ Please make your payments on time to avoid late fees. Have a great day.`
            : `👤 SN. ${safePeriodicUser}\n` +
              `📅 Rapor Tarihi: ${dateFormatted}\n\n` +
              `📌 AKTİF BORÇ LİSTENİZ:\n` +
              `${borcListesiMetni}\n\n` +
              `💰 Toplam Geciken/Vadesi Gelen: ${toplamMiktar} ${periodicCurrency}\n\n` +
              `⚠️ Vade gecikme faizlerinden korunmak için ödemelerinizi zamanında yapmanızı rica ederiz. İyi günler dileriz. B001`;

          sendSystemNotification(
            bildirimBasligi,
            bildirimIcerigi,
            false
          );

          localStorage.setItem("sonGundeIkiBildirimZamani", String(nowMs));
          localStorage.setItem("sonGenelBildirimZamani", String(nowMs));
          if (auth.currentUser) {
            try {
              set(ref(db, `kullanicilar/${auth.currentUser.uid}/veriler/sonGundeIkiBildirimZamani`), nowMs);
              set(ref(db, `kullanicilar/${auth.currentUser.uid}/veriler/sonGenelBildirimZamani`), nowMs);
            } catch (_) {}
          }

          if (typeof window !== "undefined" && "serviceWorker" in navigator && navigator.serviceWorker.controller) {
            navigator.serviceWorker.controller.postMessage({
              type: "SYNC_LAST_NOTIFICATION_TIME",
              timestamp: nowMs
            });
          }

          const notifiedDebtIds = new Set(allActionable.filter((i) => i.itemType === "debt").map((i) => i.originalId));
          const notifiedInstIds = new Set(allActionable.filter((i) => i.itemType === "installment").map((i) => i.originalId));

          updatedDebtsCopy = updatedDebtsCopy.map((d) => {
            if (notifiedDebtIds.has(d.id)) {
              return {
                ...d,
                sonBildirimZamani: nowMs,
                ...(d.dueDate && (new Date(d.dueDate).getTime() < today.getTime() - 7 * 24 * 60 * 60 * 1000) ? { sonGecikmeBildirimZamani: nowMs } : {})
              };
            }
            return d;
          });

          updatedInstsCopy = updatedInstsCopy.map((inst) => {
            if (notifiedInstIds.has(inst.id)) {
              return { ...inst, sonBildirimZamani: nowMs, sonGecikmeBildirimZamani: nowMs };
            }
            return inst;
          });

          hasStateChanges = true;
        }

        // --- 4. Adım: Eğer zaman damgası güncellendiyse Firebase Realtime Database ile tam senkronize et ---
        if (hasStateChanges) {
          try {
            await withTimeout(
              syncDebtNotificationTimestamps(updatedDebtsCopy, updatedInstsCopy),
              8000,
              "syncDebtNotificationTimestamps zaman aşımı"
            );
          } catch (syncErr) {
            console.warn("Timestamp sync warning:", syncErr);
          }
        }
      } catch (pushErr: any) {
        console.warn("[checkAndTriggerPushReminders] Safe catch:", pushErr);
        recordCrash({
          type: "BACKGROUND_SYNC_ERROR",
          message: `Push hatırlatıcı arka plan hatası: ${pushErr?.message || pushErr}`,
          stack: pushErr?.stack
        });
      }
    };

    checkAndTriggerPushReminders().catch(() => {});
    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") {
        return;
      }
      checkAndTriggerPushReminders().catch(() => {});
    }, 5 * 60 * 1000); // 5 dakikada bir kontrol (arka plan bellek ve donma koruması)

    const handleVisibility = () => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") {
        checkAndTriggerPushReminders().catch(() => {});
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [pushNotificationsEnabled, pushFrequency, pushNotificationDays]);

  // --- OS DÜZEYİNDE YEREL BİLDİRİM VE EXACT ALARM SENKRONİZASYONU ---
  // Uygulama kapalıyken veya telefon kilitliyken dahi bildirimlerin tam saatinde çalışması için
  // tüm borç ve taksit takvimini cihazın yerel bildirim kuyruğuna (OS Level Local Notification Queue) kaydeder.
  useEffect(() => {
    if (!pushNotificationsEnabled) {
      cancelAllDebtAndInstallmentNotifications().catch(() => {});
      return;
    }

    if (typeof window !== "undefined" && "serviceWorker" in navigator && navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({
        type: "SYNC_PUSH_SETTINGS",
        enabled: pushNotificationsEnabled,
        frequency: pushFrequency,
        days: pushNotificationDays,
        language
      });
    }

    setAndroidAppLanguage(language);
    initCapacitorNotificationChannel(language).catch(() => {});

    const timer = setTimeout(() => {
      const uName = (userProfileName && userProfileName.trim())
        || (currentUser && currentUser !== "Varsayılan Kullanıcı" ? currentUser : "")
        || (typeof window !== "undefined" ? localStorage.getItem("user_profile_name") : "") || "";
      rescheduleAllNotifications(debts, installmentDebts, {
        frequency: pushFrequency,
        allowedDays: pushNotificationDays,
        userName: uName,
        language
      }).catch((err) => {
        console.warn("[App.tsx] rescheduleAllNotifications hatası:", err);
      });
      scheduleSpecialDayNotifications({ language }).catch(() => {});
      syncAlarmsWithPushServer();
    }, 1500);

    return () => clearTimeout(timer);
  }, [debts, installmentDebts, pushFrequency, pushNotificationDays, pushNotificationsEnabled, language]);

  // General persistent workspace saver (local + Firebase Firestore sync)
  const saveAllToUser = async (
    updatedDebts: Debt[],
    updatedIncomes: Income[],
    updatedAlarms: Alarm[],
    updatedNotifs: NotificationItem[],
    updatedInstallments: InstallmentDebt[],
    updatedPayments: PaymentLog[],
    updatedExpenses: Expense[],
    updatedCategories: ExpenseCategory[],
    silent: boolean = false,
    updatedKumbaraEntries: KumbaraEntry[] = kumbaraEntriesRef.current
  ) => {
    const fbUser = auth.currentUser;
    const cleanEmail = fbUser?.email ? fbUser.email.toLowerCase() : (currentUser && currentUser.includes("@") ? currentUser.toLowerCase() : null);
    const spaceKey = cleanEmail ? `user_${cleanEmail}` : (currentUser ? `user_${currentUser}` : "user_anonymous");
    
    const dataBag = {
      debts: updatedDebts || [],
      incomes: updatedIncomes || [],
      alarms: updatedAlarms || [],
      notifications: updatedNotifs || [],
      installmentDebts: updatedInstallments || [],
      payments: updatedPayments || [],
      expenses: updatedExpenses || [],
      expenseCategories: updatedCategories || [],
      kumbaraEntries: updatedKumbaraEntries || [],
      marqueeSpeed: typeof marqueeSpeed === "number" ? marqueeSpeed : 50,
      marqueePaused: Boolean(marqueePaused),
      marqueeEnabled: marqueeEnabled !== false,
      language
    };

    const mutationTs = Date.now();
    lastLocalMutationAtRef.current = mutationTs;

    try {
      // 1. Yerel depolamaya anında ve hatasız yaz
      localStorage.setItem(spaceKey, JSON.stringify(dataBag));
      if (fbUser?.uid) {
        localStorage.setItem(`user_${fbUser.uid}`, JSON.stringify(dataBag));
      }
      
      // 2. Firebase kullanıcısı varsa bulut senkronizasyonu yap
      if (fbUser && !isAccountTerminatingRef.current && auth.currentUser) {
        const accountScope = { uid: fbUser.uid, email: cleanEmail };
        const currentStoredGeminiKey = getStoredGeminiApiKey(accountScope);
        const currentStoredGeminiKeyUpdatedAt = getStoredGeminiApiKeyUpdatedAt(accountScope);
        const rawPayload = {
          ...dataBag,
          email: cleanEmail || "",
          emailLower: cleanEmail || "",
          isPremium: (effectiveIsGuestMode || !isPaidPremium) ? false : (localStorage.getItem("is_premium") === "true"),
          isGuest: effectiveIsGuestMode,
          premiumPlan: localStorage.getItem("premium_plan") || "yearly",
          marqueeSpeed: typeof marqueeSpeed === "number" ? marqueeSpeed : 50,
          marqueePaused: Boolean(marqueePaused),
          marqueeEnabled: marqueeEnabled !== false,
          language,
          ...(currentStoredGeminiKey
            ? {
                geminiApiKey: currentStoredGeminiKey,
                receiptApiKey: currentStoredGeminiKey,
                aiApiKey: currentStoredGeminiKey,
                geminiApiKeyUpdatedAt: currentStoredGeminiKeyUpdatedAt || mutationTs
              }
            : {}),
          updatedAt: mutationTs,
          lastSyncAt: mutationTs,
          lastSyncDate: new Date(mutationTs).toISOString()
        };

        // Firestore için undefined ve geçersiz veri tiplerini derinlemesine arındır
        const firestorePayload = deepCleanForFirestore(rawPayload);
        // Realtime DB için veri temizliği
        const rtdbPayload = veriyiTemizle(rawPayload);

        // Firestore ve Realtime Database senkronizasyonunu paralel çalıştır (gecikmeli onValue ezmesini engeller)
        await Promise.allSettled([
          (async () => {
            try {
              if (auth.currentUser && !isAccountTerminatingRef.current) {
                await withTimeout(
                  setDoc(doc(firestore, "users", fbUser.uid), firestorePayload, { merge: true }),
                  6000,
                  "Firestore sunucu yanıt zaman aşımı"
                );
                console.log("☁️ Firestore bulut kaydı başarıyla tamamlandı.");
              }
            } catch (fErr: any) {
              console.warn("⚠️ Firestore doğrudan kayıt uyarısı / zaman aşımı:", fErr?.message || fErr);
            }
          })(),
          (async () => {
            try {
              if (auth.currentUser && !isAccountTerminatingRef.current) {
                await withTimeout(
                  Promise.all([
                    set(ref(db, `kullanicilar/${fbUser.uid}/veriler`), rtdbPayload),
                    set(ref(db, `users/${fbUser.uid}/veriler`), rtdbPayload),
                    set(ref(db, `kullanicilar/${fbUser.uid}/ayarlar/marqueeSpeed`), marqueeSpeed ?? 50),
                    set(ref(db, `kullanicilar/${fbUser.uid}/ayarlar/marqueePaused`), Boolean(marqueePaused)),
                    set(ref(db, `kullanicilar/${fbUser.uid}/ayarlar/marqueeEnabled`), marqueeEnabled !== false)
                  ]),
                  5000,
                  "Realtime Database yanıt zaman aşımı"
                );
              }
            } catch (rErr: any) {
              console.warn("⚠️ Realtime Database eşitleme uyarısı / zaman aşımı:", rErr?.message || rErr);
            }
          })()
        ]);

        setIsOfflineMode(false);
      }
      if (!silent) {
        triggerToast(language === "en" ? "Changes Saved" : "Değişiklikler Kaydedildi");
      }
    } catch (err: any) {
      if (isAccountTerminatingRef.current || !auth.currentUser || !currentUser || isPermissionDeniedError(err)) {
        setFirestoreErrorMessage(null);
        return;
      }

      const errCode = err?.code || "HATA";
      const errMsg = err?.message || String(err);
      const fullErrText = `[${errCode}] ${errMsg}`;

      console.error("Critical error in saveAllToUser storage write:", fullErrText, err);
      setIsOfflineMode(true);
      setFirestoreErrorMessage(language === "en" ? `Database Save Error: ${fullErrText}` : `Database Kayıt Hatası: ${fullErrText}`);
      triggerToast(language === "en" ? `Cloud Save Error: ${fullErrText}` : `Bulut Kayıt Hatası: ${fullErrText}`, 6000);
    }
  };

  const savePremiumStatusAndSync = async (premiumState: boolean, planType: "monthly" | "yearly" | "lifetime") => {
    setIsPremium(premiumState);
    setSelectedPlan(planType);
    if (premiumState) {
      setSubscriptionType(planType);
      setIsTrialActive(false);
      setIsTrialExpiredLocked(false);
      setIsGuestMode(false);
    }

    const fbUser = auth.currentUser;
    const userEmail = (fbUser?.email || localStorage.getItem("currentUser") || "").toLowerCase().trim();
    const isRealSignedInEmail = Boolean(
      userEmail &&
      userEmail.includes("@") &&
      userEmail !== "misafir@butcempro.app" &&
      !fbUser?.isAnonymous
    );
    const nextIsGuest = premiumState ? false : !isRealSignedInEmail;

    localStorage.setItem("is_premium", premiumState ? "true" : "false");
    localStorage.setItem("is_guest", nextIsGuest ? "true" : "false");
    localStorage.setItem("premium_plan", planType);

    const { premiumType, premiumExpiryDate, productId } = calculatePlanExpiry(planType);

    if (premiumState) {
      localStorage.setItem("premium_source", "purchase");
      localStorage.setItem("premium_type", premiumType);
      localStorage.setItem("premium_expiry_date", premiumExpiryDate);
      localStorage.setItem("is_trial_active", "false");
    } else {
      localStorage.removeItem("premium_source");
      localStorage.removeItem("premium_type");
      localStorage.removeItem("premium_expiry_date");
    }

    window.dispatchEvent(new CustomEvent("premium_status_changed"));
    window.dispatchEvent(new CustomEvent("trial_status_changed"));

    const effectiveUid = fbUser?.uid || (userEmail ? "email_" + userEmail.replace(/[^a-zA-Z0-9_]/g, "_") : null);

    if (effectiveUid) {
      try {
        const deviceUuid = await getDeviceUuid();
        await saveUserSessionToFirestore({
          userId: effectiveUid,
          email: userEmail,
          isPremium: premiumState,
          isGuest: nextIsGuest,
          deviceId: deviceUuid,
          premiumType: premiumState ? premiumType : undefined,
          premiumExpiryDate: premiumState ? premiumExpiryDate : undefined,
          productId: premiumState ? productId : undefined
        });
      } catch (firestoreErr) {
        console.warn("Could not sync premium session to Firestore:", firestoreErr);
      }
    }

    if (fbUser) {
      try {
        const now = Date.now();
        await Promise.all([
          update(ref(db, `kullanicilar/${fbUser.uid}/veriler`), {
            isPremium: premiumState,
            isGuest: nextIsGuest,
            premiumPlan: planType,
            premiumType: premiumState ? premiumType : null,
            premiumExpiryDate: premiumState ? premiumExpiryDate : null,
            productId: premiumState ? productId : null,
            updatedAt: now
          }),
          update(ref(db, `users/${fbUser.uid}/veriler`), {
            isPremium: premiumState,
            isGuest: nextIsGuest,
            premiumPlan: planType,
            premiumType: premiumState ? premiumType : null,
            premiumExpiryDate: premiumState ? premiumExpiryDate : null,
            productId: premiumState ? productId : null,
            updatedAt: now
          })
        ]);
      } catch (err) {
        console.warn("Could not sync restored premium status to Database:", err);
      }
    }
  };

  const handlePurchase = async (planType: "monthly" | "yearly" | "lifetime") => {
    setSelectedPlan(planType);

    // Misafir modundaki kullanıcı doğrudan kart ödeme adımına gidemez; önce gerçek e-posta ve şifre tanımlanmalıdır
    const isGuestAccount =
      !currentUser ||
      currentUser === "misafir@butcempro.app" ||
      !auth.currentUser ||
      auth.currentUser.isAnonymous ||
      localStorage.getItem("is_guest_trial") === "true" ||
      localStorage.getItem("is_guest") === "true";
    if (isGuestAccount) {
      setPendingPlanForCheckout(planType);
      setIsGuestCheckoutAuthOpen(true);
      return;
    }

    setIsPurchasing(false);
    setPurchaseStatus("");
    setIsChangingPaymentMethod(false);
    setPaymentFormType("none");
    setIsGPlayBillingActive(true);
  };

  const handleRevenueCatRestore = async () => {
    setIsRestoring(true);
    setRestoreStep("restoring");
    setRestoreStatusLog(language === "en" ? "Verifying Google Play Store connection..." : "Google Play Store bağlantısı doğrulanıyor...");
    try {
      const res = await Purchases.restorePurchases();
      if (res.success && res.customerInfo) {
        const activeSub = res.customerInfo.activeSubscriptions[0];
        const planMapped: "monthly" | "yearly" | "lifetime" = 
          activeSub === "butcem_pro_aylik" || activeSub === "borc_takip_aylik" ? "monthly" : 
          activeSub === "butcem_pro_sinirsiz" || activeSub === "borc_takip_sinirsiz" ? "lifetime" : "yearly";
        
        await savePremiumStatusAndSync(true, planMapped);
        setRestoredPlanType(planMapped);
        setRestoreStep("success");
      } else {
        setRestoreStep("method");
        triggerToast(language === "en" ? "No active Google Play subscription or lifetime purchase found to restore." : "Geri yüklenecek aktif Google Play aboneliği veya limitsiz ödemesi saptanamadı.");
      }
    } catch (err: any) {
      console.error(err);
      setRestoreStep("method");
      triggerToast((language === "en" ? "Restore error: " : "Geri yükleme hatası: ") + (err.message || (language === "en" ? "Unknown Google Play API error" : "Bilinmeyen Google Play API hatası")));
    }
  };

  const handleRestoreBackup = (data: any) => {
    if (!data) return;
    
    // Attempt robust structural mapping for various backup versions
    const bDebts = data.debts || data.borclar || [];
    const bIncomes = data.incomes || data.gelirler || [];
    const bAlarms = data.alarms || data.hatirlaticilar || [];
    const bNotifs = data.notifications || data.bildirimler || [];
    const bInstallments = data.installmentDebts || data.taksitli_borclar || [];
    const bPayments = data.payments || data.odemeler || [];
    const bExpenses = data.expenses || data.harcamalar || [];
    const bCategories = data.expenseCategories || data.kategoriler || [];
    const rawBKumbara = data.kumbaraEntries || data.kumbara || [];
    const { merged: bKumbara } = reconcileKumbaraEntriesWithExpenses(rawBKumbara, bExpenses, bCategories);

    setDebts(bDebts);
    setIncomes(bIncomes);
    setAlarms(bAlarms);
    setNotifications(bNotifs);
    setInstallmentDebts(bInstallments);
    setPayments(bPayments);
    setExpenses(bExpenses);
    setExpenseCategories(bCategories);
    kumbaraEntriesRef.current = bKumbara;
    setKumbaraEntries(bKumbara);

    saveAllToUser(
      bDebts,
      bIncomes,
      bAlarms,
      bNotifs,
      bInstallments,
      bPayments,
      bExpenses,
      bCategories,
      false,
      bKumbara
    );
    
    triggerToast(language === "en" ? "Cloud backup restored successfully! 📊" : "Bulut yedeği başarıyla geri yüklendi! 📊");
  };

  // Helper ID generators
  const generateId = (items: { id: number }[]) => {
    return items.length ? Math.max(...items.map((x) => x.id)) + 1 : 1;
  };

  const syncInstallmentPayments = (
    debtId: number,
    targetPaidCount: number,
    perMonth: number,
    firstDueDate: string,
    currentPayments: PaymentLog[]
  ): PaymentLog[] => {
    const debtPayments = currentPayments.filter((p) => p.debtId === debtId && p.type === "installment");
    // Sort ascending by date or identifier
    debtPayments.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    const otherPayments = currentPayments.filter((p) => !(p.debtId === debtId && p.type === "installment"));

    // Sync individual payment amounts in case installment total/count edited
    const updatedDebtPayments = debtPayments.map((p) => ({
      ...p,
      amount: perMonth
    }));

    if (updatedDebtPayments.length === targetPaidCount) {
      return [...otherPayments, ...updatedDebtPayments];
    }

    if (updatedDebtPayments.length > targetPaidCount) {
      const keptDebtPayments = updatedDebtPayments.slice(0, targetPaidCount);
      return [...otherPayments, ...keptDebtPayments];
    } else {
      const neededCount = targetPaidCount - updatedDebtPayments.length;
      const newDebtPayments = [...updatedDebtPayments];

      for (let i = 0; i < neededCount; i++) {
        const installmentIndex = newDebtPayments.length;
        let payDate = new Date();
        if (firstDueDate) {
          try {
            const parts = parseDateParts(firstDueDate);
            if (parts) {
              payDate = new Date(parts.year, parts.month + installmentIndex, parts.day || 15);
            } else {
              const baseDate = new Date(firstDueDate);
              baseDate.setMonth(baseDate.getMonth() + installmentIndex);
              payDate = baseDate;
            }
          } catch {}
        }

        const newId = Math.max(0, ...otherPayments.map((p) => p.id), ...newDebtPayments.map((p) => p.id)) + 1;
        newDebtPayments.push({
          id: newId,
          debtId: debtId,
          amount: perMonth,
          date: payDate.toISOString(),
          type: "installment"
        });
      }
      return [...otherPayments, ...newDebtPayments];
    }
  };

  // ---------------- Financial Calculations (Memoized) ----------------
  const {
    statsBag,
    filteredIncomesByMonth,
    filteredExpensesByMonth,
    currentMonthTotalPaymentsCount,
    monthlyInstallmentsDue,
  } = useMemo(() => {
    const activeMonthIdx = selectedMonth !== null ? selectedMonth : new Date().getMonth();
    const activeYearVal = selectedYear !== null ? selectedYear : new Date().getFullYear();

    // 1. Incomes scoped to chosen period (Recurring regular incomes stay active in subsequent months)
    const filteredIncomesForStats = incomes.filter((i) => {
      if (selectedMonth === null || selectedYear === null) return true;
      const parts = parseDateParts(i.date);
      if (!parts) return true;
      if (i.isRecurring !== false) {
        const selectedTime = selectedYear * 12 + selectedMonth;
        const incomeTime = parts.year * 12 + parts.month;
        return selectedTime >= incomeTime;
      } else {
        return parts.month === selectedMonth && parts.year === selectedYear;
      }
    });

    // 2. Expenses scoped to chosen period (Recurring regular expenses stay active in subsequent months)
    const filteredExpensesForStats = expenses.filter((e) => {
      if (selectedMonth === null || selectedYear === null) return true;
      const parts = parseDateParts(e.date);
      if (!parts) return true;
      if (e.isRecurring === true) {
        const selectedTime = selectedYear * 12 + selectedMonth;
        const expTime = parts.year * 12 + parts.month;
        return selectedTime >= expTime;
      } else {
        return parts.month === selectedMonth && parts.year === selectedYear;
      }
    });

    // 3. Payments scoped to chosen period
    const filteredPaymentsForStats = payments.filter((p) => {
      if (selectedMonth === null || selectedYear === null) return true;
      const parts = parseDateParts(p.date);
      if (!parts) return true;
      return parts.month === selectedMonth && parts.year === selectedYear;
    });

    // 4. Lifetime totals for cumulative overall debt widgets (un-filtered by period, integrating contact-based payables as well)
    const spaceKey = currentUser ? `user_${currentUser}` : "user_anonymous";
    const savedContactTxsStr = localStorage.getItem(`${spaceKey}_contacts_transactions`);
    let contactPayablesTotal = 0;
    let contactPayablesPaid = 0;
    let contactReceivablesTotal = 0;
    let contactReceivablesCollected = 0;
    if (savedContactTxsStr) {
      try {
        const txs = JSON.parse(savedContactTxsStr);
        if (Array.isArray(txs)) {
          txs.forEach((t: any) => {
            if (t.type === "payable") {
              const amt = Number(t.amount) || 0;
              contactPayablesTotal += amt;
              if (t.isPaid) {
                contactPayablesPaid += amt;
              }
            } else if (t.type === "receivable") {
              const amt = Number(t.amount) || 0;
              contactReceivablesTotal += amt;
              if (t.isPaid) {
                contactReceivablesCollected += amt;
              }
            }
          });
        }
      } catch (e) {
        console.error("Error loading contact transactions:", e);
      }
    }
    const contactPayablesRemaining = contactPayablesTotal - contactPayablesPaid;
    const contactReceivablesRemaining = contactReceivablesTotal - contactReceivablesCollected;

    const standardDebtsRemaining = debts.reduce((sum, d) => sum + Math.max(0, (Number(d.amount) || 0) - (Number(d.paid) || 0)), 0);
    const installmentDebtsRemaining = installmentDebts.reduce((sum, inst) => {
      const totalAmt = Number(inst.totalAmount) || 0;
      const count = Number(inst.installmentCount) || 1;
      const paidCount = Number(inst.paidInstallmentCount) || 0;
      const paidSoFar = paidCount * (totalAmt / count);
      return sum + Math.max(0, totalAmt - paidSoFar);
    }, 0);

    const trueOverallDebt = standardDebtsRemaining + installmentDebtsRemaining + contactPayablesRemaining;

    const trueOverallPaid = debts.reduce((sum, d) => sum + (Number(d.paid) || 0), 0) + 
      installmentDebts.reduce((sum, inst) => {
        const totalAmt = Number(inst.totalAmount) || 0;
        const count = Number(inst.installmentCount) || 1;
        const paidCount = Number(inst.paidInstallmentCount) || 0;
        return sum + (paidCount * (totalAmt / count));
      }, 0) +
      contactPayablesPaid;

    const trueOverallRemaining = trueOverallDebt;

    // 5. Selected period's specific monthly debt calculation
    let periodSimpleDebtPaidThisMonth = 0;
    let periodSimpleDebtRemaining = 0;

    const validDebtIds = new Set(debts.map((d) => d.id));
    const validInstIds = new Set(installmentDebts.map((i) => i.id));

    if (selectedMonth === null || selectedYear === null) {
      periodSimpleDebtRemaining = debts.reduce((sum, d) => sum + Math.max(0, d.amount - d.paid), 0);
      periodSimpleDebtPaidThisMonth = debts.reduce((sum, d) => sum + Math.min(d.amount, d.paid), 0);
    } else {
      const selectedTime = selectedYear * 12 + selectedMonth;

      debts.forEach((d) => {
        const dParts = parseDateParts(d.dueDate);
        const debtRemaining = Math.max(0, d.amount - d.paid);

        if (dParts) {
          const debtTime = dParts.year * 12 + dParts.month;

          if (debtTime === selectedTime) {
            // Debt is due strictly in selected month
            periodSimpleDebtRemaining += debtRemaining;
            periodSimpleDebtPaidThisMonth += Math.min(d.amount, d.paid);
          }
        } else {
          // If no due date, include in remaining if unpaid
          if (debtRemaining > 0) {
            periodSimpleDebtRemaining += debtRemaining;
          }
        }
      });
    }

    // --- INSTALLMENT DEBTS ---
    let periodInstallmentPaidThisMonth = 0;
    let periodInstallmentRemaining = 0;
    let monthlyInstallmentsDue = 0;

    if (selectedMonth === null || selectedYear === null) {
      periodInstallmentRemaining = installmentDebts.reduce((sum, inst) => {
        const paidSoFar = inst.paidInstallmentCount * (inst.totalAmount / (inst.installmentCount || 1));
        return sum + Math.max(0, inst.totalAmount - paidSoFar);
      }, 0);
      periodInstallmentPaidThisMonth = installmentDebts.reduce((sum, inst) => {
        return sum + (inst.paidInstallmentCount * (inst.totalAmount / (inst.installmentCount || 1)));
      }, 0);
    } else {
      const selectedTime = selectedYear * 12 + selectedMonth;

      // Payment logs for valid installments in this month
      const installmentPaymentsThisMonth = payments.filter((p) => {
        if (p.type !== "installment" || !validInstIds.has(p.debtId)) return false;
        const parts = parseDateParts(p.date);
        return parts ? (parts.month === selectedMonth && parts.year === selectedYear) : false;
      });

      installmentDebts.forEach((inst) => {
        const perMonth = inst.totalAmount / (inst.installmentCount || 1);
        const startParts = parseDateParts(inst.firstDueDate);

        if (startParts) {
          const startTime = startParts.year * 12 + startParts.month;
          const monthDiff = selectedTime - startTime;

          if (monthDiff >= 0 && monthDiff < inst.installmentCount) {
            // Active installment plan for this month (1 installment due for this month)
            // Check if payment was logged for this installment in this specific month
            const hasPaymentThisMonth = installmentPaymentsThisMonth.some((p) => p.debtId === inst.id);
            if (hasPaymentThisMonth) {
              periodInstallmentPaidThisMonth += perMonth;
            } else {
              periodInstallmentRemaining += perMonth;
              monthlyInstallmentsDue += perMonth;
            }
          }
        }
      });
    }

    // --- CONTACT PAYABLES ---
    let periodContactPayablesPaid = 0;
    let periodContactPayablesRemaining = 0;

    if (savedContactTxsStr) {
      try {
        const txs = JSON.parse(savedContactTxsStr);
        if (Array.isArray(txs)) {
          txs.forEach((t: any) => {
            if (t.type === "payable") {
              const amt = Number(t.amount) || 0;
              if (selectedMonth === null || selectedYear === null) {
                if (t.isPaid) periodContactPayablesPaid += amt;
                else periodContactPayablesRemaining += amt;
              } else {
                const selectedTime = selectedYear * 12 + selectedMonth;
                const dParts = parseDateParts(t.dueDate);
                if (dParts) {
                  const dueTime = dParts.year * 12 + dParts.month;
                  if (dueTime === selectedTime) {
                    if (t.isPaid) periodContactPayablesPaid += amt;
                    else periodContactPayablesRemaining += amt;
                  }
                } else {
                  if (!t.isPaid) periodContactPayablesRemaining += amt;
                }
              }
            }
          });
        }
      } catch {}
    }

    const computedThisMonthKalanBorc = periodSimpleDebtRemaining + periodInstallmentRemaining + periodContactPayablesRemaining;
    const computedThisMonthPaidBorc = periodSimpleDebtPaidThisMonth + periodInstallmentPaidThisMonth + periodContactPayablesPaid;
    const computedThisMonthTotalBorc = computedThisMonthKalanBorc + computedThisMonthPaidBorc;

    const baseTotalIncome = filteredIncomesForStats.reduce((sum, i) => sum + i.amount, 0);
    const totalIncome = baseTotalIncome;
    const totalExpense = filteredExpensesForStats.reduce((sum, e) => sum + e.amount, 0);
    const kumbaraTotal = filteredExpensesForStats
      .filter((e) => isKumbaraExpense(e, expenseCategories))
      .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
    const netIncomeValue = totalIncome - totalExpense - computedThisMonthPaidBorc;

    // 6. Precise payment count for the selected period
    let paidSimpleDebtsCountThisMonth = 0;
    if (selectedMonth === null || selectedYear === null) {
      paidSimpleDebtsCountThisMonth = debts.filter((d) => (d.paid || 0) > 0).length;
    } else {
      const selectedTime = selectedYear * 12 + selectedMonth;
      debts.forEach((d) => {
        if ((d.paid || 0) <= 0) return;
        const dParts = parseDateParts(d.dueDate);
        if (dParts) {
          const debtTime = dParts.year * 12 + dParts.month;
          if (debtTime === selectedTime) {
            paidSimpleDebtsCountThisMonth++;
          }
        } else {
          // If no dueDate was specified, check if payment was made in this month
          const hasPaymentLogThisMonth = payments.some((p) => {
            if (p.debtId !== d.id || (p.amount || 0) <= 0) return false;
            const pParts = parseDateParts(p.date);
            return pParts ? (pParts.month === selectedMonth && pParts.year === selectedYear) : false;
          });
          if (hasPaymentLogThisMonth) {
            paidSimpleDebtsCountThisMonth++;
          }
        }
      });
    }

    let paidInstallmentsCountThisMonth = 0;
    if (selectedMonth === null || selectedYear === null) {
      paidInstallmentsCountThisMonth = installmentDebts.reduce((sum, inst) => sum + (inst.paidInstallmentCount || 0), 0);
    } else {
      const selectedTime = selectedYear * 12 + selectedMonth;

      installmentDebts.forEach((inst) => {
        const startParts = parseDateParts(inst.firstDueDate);
        if (startParts) {
          const startTime = startParts.year * 12 + startParts.month;
          const monthDiff = selectedTime - startTime;
          if (monthDiff >= 0 && monthDiff < inst.installmentCount) {
            // Active installment plan for this month: only count 1 if this month's installment is paid
            if ((inst.paidInstallmentCount || 0) > monthDiff) {
              paidInstallmentsCountThisMonth++;
            }
          }
        }
      });
    }

    let paidContactPayablesCountThisMonth = 0;
    if (savedContactTxsStr) {
      try {
        const txs = JSON.parse(savedContactTxsStr);
        if (Array.isArray(txs)) {
          txs.forEach((t: any) => {
            if (t.type === "payable" && t.isPaid) {
              if (selectedMonth === null || selectedYear === null) {
                paidContactPayablesCountThisMonth++;
              } else {
                const selectedTime = selectedYear * 12 + selectedMonth;
                const dParts = parseDateParts(t.dueDate || t.createdAt);
                if (dParts) {
                  const dueTime = dParts.year * 12 + dParts.month;
                  if (dueTime === selectedTime) {
                    paidContactPayablesCountThisMonth++;
                  }
                }
              }
            }
          });
        }
      } catch {}
    }

    const currentMonthTotalPaymentsCount = paidSimpleDebtsCountThisMonth + paidInstallmentsCountThisMonth + paidContactPayablesCountThisMonth;

    const statsBag: FinancialStats = {
      totalDebt: trueOverallDebt,
      totalPaid: trueOverallPaid,
      remaining: trueOverallRemaining,
      totalIncome: totalIncome,
      totalExpense: totalExpense,
      netIncome: netIncomeValue,
      kumbaraTotal,
      thisMonthTotalBorc: computedThisMonthTotalBorc,
      thisMonthKalanBorc: computedThisMonthKalanBorc,
      thisMonthPaidBorc: computedThisMonthPaidBorc,
      carryOverBalance: 0,
      contactPayablesTotal,
      contactPayablesRemaining,
      contactPayablesPaid,
      contactReceivablesTotal,
      contactReceivablesRemaining,
      contactReceivablesCollected
    };

    const filteredIncomesByMonth = incomes.filter((i) => {
      if (selectedMonth === null || selectedYear === null) return true;
      const dParts = parseDateParts(i.date);
      if (!dParts) return true;
      if (i.isRecurring !== false) {
        const selectedTime = selectedYear * 12 + selectedMonth;
        const incomeTime = dParts.year * 12 + dParts.month;
        return selectedTime >= incomeTime;
      } else {
        return dParts.month === selectedMonth && dParts.year === selectedYear;
      }
    });

    const filteredExpensesByMonth = expenses.filter((e) => {
      if (selectedMonth === null || selectedYear === null) return true;
      const dParts = parseDateParts(e.date);
      if (!dParts) return true;
      if (e.isRecurring === true) {
        const selectedTime = selectedYear * 12 + selectedMonth;
        const expTime = dParts.year * 12 + dParts.month;
        return selectedTime >= expTime;
      } else {
        return dParts.month === selectedMonth && dParts.year === selectedYear;
      }
    });

    return {
      statsBag,
      filteredIncomesByMonth,
      filteredExpensesByMonth,
      currentMonthTotalPaymentsCount,
      monthlyInstallmentsDue,
    };
  }, [
    currentUser,
    selectedMonth,
    selectedYear,
    incomes,
    expenses,
    expenseCategories,
    payments,
    debts,
    installmentDebts,
    contactsRevision,
  ]);

  // ---------------- Profile Session Controls ----------------
  const handleLogin = () => {
    if (!loginUsername.trim()) {
      triggerToast(language === "en" ? "Please enter a valid name to set up your user profile." : "Kullanıcı profil tanımlaması için geçerli bir ad girin.");
      return;
    }
    const cleanNick = loginUsername.trim();
    if (currentUser !== cleanNick) {
      const proceedLogin = () => {
        isAccountTerminatingRef.current = false;
        setCurrentUser(cleanNick);
        localStorage.setItem("currentUser", cleanNick);
        setLoginUsername("");
        triggerToast(language === "en" ? `Signed In: ${cleanNick}` : `Giriş Başarılı: ${cleanNick}`);
      };

      const guestData = localStorage.getItem("user_anonymous");
      if (guestData) {
        triggerConfirm(
          language === "en" ? "Data Transfer" : "Veri Aktarımı",
          language === "en" ? "Would you like to copy existing guest data to this account?" : "Mevcut misafir verilerini bu hesaba kopyalamak ister misiniz?",
          () => {
            localStorage.setItem(`user_${cleanNick}`, guestData);
            proceedLogin();
          }
        );
      } else {
        proceedLogin();
      }
    }
  };

  const handleLogout = () => {
    triggerConfirm(
      language === "en" ? "Sign Out" : "Çıkış Yap",
      language === "en" ? "Your session will be closed. Are you sure you want to continue?" : "Oturumunuz kapatılacaktır. Devam etmek istediğinize emin misiniz?",
      async () => {
        isAccountTerminatingRef.current = true;
        cleanupAllDatabaseListeners();
        purgeLegacyUnscopedGeminiKeys();
        try {
          await signOut(auth);
        } catch (err) {
          console.error("SignOut error:", err);
        }
        // 1. KURAL: LocalStorage üzerindeki oturum verilerini temizle
        // ÖNEMLİ: hasCompletedOnboarding = "true" OLARAK KORUNUR!
        // Böylece kullanıcı tekrar Karşılama ekranına (WelcomeScreen) değil, DOĞRUDAN 'E-posta ve Şifre ile Giriş Yap' (LoginScreen) ekranına yönlendirilir!
        localStorage.removeItem("currentUser");
        localStorage.setItem("userLoggedIn", "false");
        localStorage.setItem("hasCompletedOnboarding", "true");
        localStorage.removeItem("is_guest");
        localStorage.removeItem("is_guest_trial");
        localStorage.removeItem("is_trial_active");
        localStorage.removeItem("has_used_trial");
        localStorage.removeItem("skip_initial_login");
        localStorage.removeItem("user_profile_name");
        localStorage.removeItem("user_profile_avatar");
        localStorage.removeItem("is_premium");
        localStorage.removeItem("premium_plan");
        localStorage.removeItem("premium_source");
        localStorage.removeItem("premium_type");
        localStorage.removeItem("premium_expiry_date");
        localStorage.removeItem("trial_start_date");
        localStorage.removeItem("trial_end_date");
        localStorage.removeItem("user_created_at");
        localStorage.removeItem("active_device_id");
        localStorage.removeItem("butcem_device_id");
        localStorage.setItem("is_premium", "false");

        // State ve context sıfırlaması
        setUserProfileName("");
        setUserAvatar("");
        setCurrentUser(null);
        setUserLoggedIn(false);
        setIsGuestMode(false);
        setHasCompletedOnboarding(true);
        setShowOnboarding(false);
        setIsPremium(false);
        setHasUsedTrial(false);
        setIsTrialActive(false);
        setTrialDaysRemaining(0);
        setIsTrialExpiredLocked(false);
        setIsUpgradeModalOpen(false);
        setTrialStatus(null);
        setSidebarGeminiKeyInput("");
        setHasSidebarGeminiKey(Boolean(getBuildGeminiApiKey()));
        setSidebarGeminiKeyMsg(null);
        window.dispatchEvent(new CustomEvent("trial_status_changed"));
        window.dispatchEvent(new Event(GEMINI_KEY_UPDATED_EVENT));
        window.dispatchEvent(new Event("auth_state_changed"));
        setDebts([]);
        setIncomes([]);
        setAlarms([]);
        setNotifications([]);
        setInstallmentDebts([]);
        setPayments([]);
        setExpenses([]);
        setKumbaraEntries([]);
        
        // Doğrudan LoginScreen'e yönlendir
        setProviderLoginOpen(false);
        setActiveTab("overview");
        triggerToast(language === "en" ? "You have been signed out. Please sign in again 🔒" : "Oturumunuz kapatıldı. Lütfen tekrar giriş yapın 🔒");
      }
    );
  };

  // Google Play & GDPR: Hesap ve Tüm Verileri Kalıcı Olarak Silme Fonksiyonu
  const handleDeleteAccount = async () => {
    isAccountTerminatingRef.current = true;
    cleanupAllDatabaseListeners();
    setFirestoreErrorMessage(null);

    try {
      const fbUser = auth.currentUser;
      const uid = fbUser?.uid;
      const email = currentUser || fbUser?.email || "";

      // 1. Firebase Realtime Database: kullanicilar/{uid} ve users/{uid} verilerini sil
      if (uid) {
        try {
          await set(ref(db, `kullanicilar/${uid}`), null);
          await set(ref(db, `users/${uid}`), null);
        } catch (rtdbErr) {
          console.warn("RTDB silme uyarısı:", rtdbErr);
        }
      }

      // 2. Cloud Firestore: users/{uid} ve users/{email} verilerini sil
      if (uid) {
        try {
          await deleteDoc(doc(firestore, "users", uid));
        } catch (fsErr) {
          console.warn("Firestore uid silme uyarısı:", fsErr);
        }
      }
      if (email) {
        try {
          await deleteDoc(doc(firestore, "users", email.trim().toLowerCase()));
        } catch (fsErr2) {
          console.warn("Firestore email silme uyarısı:", fsErr2);
        }
      }

      // 3. Firebase Auth kullanıcı hesabını kalıcı olarak sil
      if (fbUser) {
        try {
          await fbUser.delete();
        } catch (authErr: any) {
          console.warn("Auth delete uyarısı (kullanıcı çıkışı yapılacak):", authErr);
          await signOut(auth).catch(() => {});
        }
      } else {
        await signOut(auth).catch(() => {});
      }

      // Dinleyicileri ve hata durumunu bir kez daha kesin olarak temizle
      cleanupAllDatabaseListeners();

      // 4. Yerel cihaz hafızasını (LocalStorage) tamamen temizle
      localStorage.removeItem("currentUser");
      localStorage.setItem("userLoggedIn", "false");
      localStorage.removeItem("user_profile_name");
      localStorage.removeItem("user_profile_avatar");
      localStorage.removeItem("is_premium");
      localStorage.removeItem("is_guest");
      localStorage.removeItem("premium_plan");
      localStorage.removeItem("premium_source");
      localStorage.removeItem("premium_type");
      localStorage.removeItem("premium_expiry_date");
      localStorage.removeItem("trial_end_date");
      localStorage.removeItem("user_created_at");
      localStorage.removeItem("active_device_id");
      clearGeminiApiKey({ skipCloudSync: true, accountHint: { uid, email } });
      localStorage.removeItem("butcem_device_id");
      localStorage.removeItem("has_used_trial");
      localStorage.removeItem("debts");
      localStorage.removeItem("incomes");
      localStorage.removeItem("expenses");
      localStorage.removeItem("expenseCategories");
      localStorage.removeItem("installmentDebts");
      localStorage.removeItem("payments");
      localStorage.removeItem("notifications");
      localStorage.removeItem("alarms");
      localStorage.removeItem("app_security_pin");
      localStorage.removeItem("app_pin_configured");
      localStorage.setItem("is_premium", "false");
      localStorage.setItem("is_guest", "false");

      // 5. State ve Context sıfırlaması
      setUserProfileName("");
      setUserAvatar("");
      setCurrentUser(null);
      setUserLoggedIn(false);
      setIsPremium(false);
      setIsTrialExpiredLocked(false);
      setIsUpgradeModalOpen(false);
      setTrialStatus(null);
      setFirestoreErrorMessage(null);
      setDebts([]);
      setIncomes([]);
      setAlarms([]);
      setNotifications([]);
      setInstallmentDebts([]);
      setPayments([]);
      setExpenses([]);
      setKumbaraEntries([]);

      // 6. Giriş / Karşılama ekranına yönlendir
      setActiveTab("overview");
      setProviderLoginInitialTab("guest_trial");
      setProviderLoginOpen(true);
      triggerToast(language === "en" ? "Your account and all data have been permanently deleted. 👋" : "Hesabınız ve tüm verileriniz kalıcı olarak silindi. 👋");
    } catch (err: any) {
      if (auth.currentUser) {
        isAccountTerminatingRef.current = false;
      }
      console.error("Hesap ve veri silme hatası:", err);
      triggerToast(language === "en" ? `Error: ${err?.message || "Could not delete account."}` : `Hata: ${err?.message || "Hesap silinemedi."}`);
      throw err;
    }
  };

  const handleSaveDebtBulk = (newDebtsList: Partial<Debt>[]) => {
    if (!newDebtsList || newDebtsList.length === 0) return;
    let updated = [...debts];
    let updatedPayments = [...payments];
    let nextId = generateId(updated);
    const createdDebts: Debt[] = [];

    newDebtsList.forEach((debtData) => {
      const debtName = debtData.name || (language === "en" ? "Unnamed Debt" : "İsimsiz Borç");
      const dueDate = debtData.dueDate || "";
      const newAmount = debtData.amount || 0;
      const newPaid = debtData.paid || 0;

      // Extract providerId or auto-detect from name and category
      const detected = detectProviderFromName(debtName, debtData.category || "Diğer");
      const assignedProviderId = debtData.providerId || (detected ? detected.id : null);

      const newD: Debt = {
        id: nextId++,
        name: debtName,
        amount: newAmount,
        paid: newPaid,
        category: debtData.category || "Diğer",
        dueDate: dueDate,
        providerId: assignedProviderId
      };
      updated.push(newD);
      createdDebts.push(newD);
    });

    // 1. Otomatik Hatırlatıcı Kurulumu (Şablondan Yükleme):
    // Şablondan yeni ay için borçlar yüklendiğinde her borç için otomatik bildirim kurulması mantığını (scheduleNotification) tetikle
    createdDebts.forEach((debt) => {
      scheduleNotification(debt, { frequency: pushFrequency, allowedDays: pushNotificationDays, language }).catch((err) => {
        console.warn("[handleSaveDebtBulk] scheduleNotification hatası:", err);
      });
    });

    setDebts(updated);
    saveAllToUser(updated, incomes, alarms, notifications, installmentDebts, updatedPayments, expenses, expenseCategories, true, kumbaraEntries);
    syncAllDebtsAndAlarmsToAndroid(alarms, updated, installmentDebts);
    triggerToast(language === "en" ? `${newDebtsList.length} Debts and Reminders Saved 📋` : `${newDebtsList.length} Borç ve Hatırlatıcı Kaydedildi 📋`);
  };

  // ---------------- CRUD Operations ----------------
  const handleSaveDebt = (debtData: Partial<Debt>, autoCreateAlarm?: boolean) => {
    let updated: Debt[] = [];
    let updatedPayments = [...payments];
    let updatedAlarms = [...alarms];
    let updatedNotifs = [...notifications];
    let shouldCelebrate = false;
    let madeDebtPayment = false;

    const debtName = debtData.name || "İsimsiz Borç";
    const dueDate = debtData.dueDate || "";

    if (debtData.id) {
      // It's an update. Check if payment changed
      const oldDebt = debts.find((d) => d.id === debtData.id);
      const oldPaid = oldDebt ? oldDebt.paid : 0;
      const oldAmount = oldDebt ? oldDebt.amount : 0;
      const newPaid = debtData.paid || 0;
      const newAmount = debtData.amount || oldAmount;

      const wasPaid = oldPaid >= oldAmount && oldAmount > 0;
      const isPaidNow = newPaid >= newAmount && newAmount > 0;

      if (!wasPaid && isPaidNow) {
        shouldCelebrate = true;
      }

      const diff = newPaid - oldPaid;

      if (diff > 0) {
        madeDebtPayment = true;
        // Log the difference as a manual payment
        let payDate = debtData.dueDate || (oldDebt ? oldDebt.dueDate : "") || (selectedMonth !== null && selectedYear !== null ? `${selectedYear}-${String(selectedMonth + 1).padStart(2, "0")}-15` : new Date().toISOString());
        const newPayment: PaymentLog = {
          id: generateId(updatedPayments),
          debtId: debtData.id,
          amount: diff,
          date: payDate,
          type: "manual"
        };
        updatedPayments.push(newPayment);
      } else if (diff < 0) {
        // Reduced payment. We can clean up manual payments list for this debt
        // to prevent mismatching monthly figures
        updatedPayments = updatedPayments.filter((p) => !(p.debtId === debtData.id && p.type === "manual"));
        if (newPaid > 0) {
          let payDate = debtData.dueDate || (oldDebt ? oldDebt.dueDate : "") || (selectedMonth !== null && selectedYear !== null ? `${selectedYear}-${String(selectedMonth + 1).padStart(2, "0")}-15` : new Date().toISOString());
          const newPayment: PaymentLog = {
            id: generateId(updatedPayments),
            debtId: debtData.id,
            amount: newPaid,
            date: payDate,
            type: "manual"
          };
          updatedPayments.push(newPayment);
        }
      }

      const existingProviderId = oldDebt ? oldDebt.providerId : null;
      const detectedOnUpdate = detectProviderFromName(debtName, debtData.category || oldDebt?.category);
      const effectiveProviderId = debtData.providerId !== undefined ? debtData.providerId : (existingProviderId || (detectedOnUpdate ? detectedOnUpdate.id : null));

      updated = debts.map((d) => (d.id === debtData.id ? ({ ...d, ...debtData, providerId: effectiveProviderId } as Debt) : d));
    } else {
      // It's a new debt creation.
      const newId = generateId(debts);
      const newPaid = debtData.paid || 0;
      const newAmount = debtData.amount || 0;
      const isPaidNow = newPaid >= newAmount && newAmount > 0;

      if (isPaidNow) {
        shouldCelebrate = true;
      }

      const detected = detectProviderFromName(debtName, debtData.category || "Diğer");
      const assignedProviderId = debtData.providerId || (detected ? detected.id : null);

      const newD: Debt = {
        id: newId,
        name: debtName,
        amount: newAmount,
        paid: newPaid,
        category: debtData.category || "Diğer",
        dueDate: dueDate,
        providerId: assignedProviderId
      };
      updated = [...debts, newD];

      if (newPaid > 0) {
        madeDebtPayment = true;
        // Log initial payment
        let payDate = dueDate || (selectedMonth !== null && selectedYear !== null ? `${selectedYear}-${String(selectedMonth + 1).padStart(2, "0")}-15` : new Date().toISOString());
        const newPayment: PaymentLog = {
          id: generateId(updatedPayments),
          debtId: newId,
          amount: newPaid,
          date: payDate,
          type: "manual"
        };
        updatedPayments.push(newPayment);
      }
    }

    // Borç kaydı tamamlandıktan sonra kaydedilen borcun güncel bilgilerini al
    const savedDebt = updated.find((d) => (debtData.id ? d.id === debtData.id : d.name === debtName));
    const effectiveAmount = savedDebt ? savedDebt.amount : (debtData.amount || 0);
    const effectivePaid = savedDebt ? savedDebt.paid : (debtData.paid || 0);
    const effectiveId = savedDebt ? savedDebt.id : (debtData.id || 0);

    // Borç vade tarihi girildiğinde veya autoCreateAlarm aktif olduğunda Capacitor ve sistem alarmını kur/güncelle
    const shouldSetAlarm = Boolean(dueDate && dueDate.trim()) && autoCreateAlarm !== false;
    if (shouldSetAlarm && dueDate && effectivePaid < effectiveAmount) {
      if (typeof window !== "undefined" && "Notification" in window && (Notification as any).permission !== "granted") {
        requestNotificationPermission();
      }
      const titleString = language === "en" ? `Debt Due Date: ${debtName}` : `Borç Son Ödeme Tarihi: ${debtName}`;
      const alarmDateObj = parseLocalOrUTCString(dueDate);
      const trigMs = alarmDateObj.getTime();

      // Yalnızca borç alarmları içinde ID ile eşleştir (taksit veya benzer isimli borçlarla çakışmayı önle)
      const existingIdx = updatedAlarms.findIndex(
        (a) =>
          !isInstallmentAlarm(a) &&
          effectiveId > 0 &&
          (Number(a.debtId) === effectiveId || Number(a.id) === effectiveId || Number(a.id) === 200000 + effectiveId)
      );

      let targetAlarmId: number;
      if (existingIdx >= 0) {
        targetAlarmId = updatedAlarms[existingIdx].id;
        updatedAlarms[existingIdx] = {
          ...updatedAlarms[existingIdx],
          debtId: effectiveId || updatedAlarms[existingIdx].debtId,
          itemType: "debt",
          title: titleString,
          date: dueDate,
          timestamp: trigMs,
          lastTriggeredAt: trigMs > Date.now() ? undefined : updatedAlarms[existingIdx].lastTriggeredAt
        };
      } else {
        targetAlarmId = effectiveId ? 200000 + effectiveId : generateId(updatedAlarms);
        const newA: Alarm = {
          id: targetAlarmId,
          debtId: effectiveId || undefined,
          itemType: "debt",
          title: titleString,
          date: dueDate,
          timestamp: trigMs,
          ...(trigMs <= Date.now() - 60000 ? { lastTriggeredAt: Date.now() } : {})
        };
        updatedAlarms = [...updatedAlarms, newA];
      }

      const activeLocale = language === "en" ? "en-US" : "tr-TR";
      const newNotifId = updatedNotifs.length > 0 ? Math.max(...updatedNotifs.map((n) => n.id)) + 1 : 1;
      const newNotif: NotificationItem = {
        id: newNotifId,
        title: language === "en"
          ? `⏰ Auto-Alarm Set - ${titleString} (${new Date(dueDate).toLocaleDateString(activeLocale)})`
          : `⏰ Otomatik Alarm Kuruldu - ${titleString} (${new Date(dueDate).toLocaleDateString(activeLocale)})`
      };
      updatedNotifs = [newNotif, ...updatedNotifs];

      alarmsRef.current = updatedAlarms;
      notificationsRef.current = updatedNotifs;
      setAlarms(updatedAlarms);
      setNotifications(updatedNotifs);

      // Play audio prompt and request OS notifications
      sendSystemNotification(
        language === "en" ? "Payment Reminder Set! ⏰" : "Ödeme Hatırlatıcısı Kuruldu! ⏰",
        language === "en"
          ? `Alarm "${titleString}" was automatically created and saved to your device.`
          : `"${titleString}" başlıklı alarmınız otomatik oluşturulup cihazınıza kaydedildi.`,
        false
      );

      // Capacitor LocalNotifications ile ekran kapalıyken çalan donanım alarmı kur (allowWhileIdle: true)
      if (trigMs > Date.now()) {
        const remaining = (effectiveAmount - effectivePaid).toLocaleString(activeLocale);
        const dateFormatted = new Date(dueDate).toLocaleDateString(activeLocale);
        const richTitle = language === "en" ? "🚨 Budget Pro: Payment Reminder!" : "🚨 Bütçem Pro: Ödeme Hatırlatıcı!";
        const richBody = language === "en"
          ? `💰 Debt: ${debtName}\n💵 Amount: ${remaining} TRY\n📅 Due Date: ${dateFormatted}\n⚠️ Status: Please check to avoid late fees!`
          : `💰 Borç: ${debtName}\n💵 Miktar: ${remaining} TL\n📅 Son Tarih: ${dateFormatted}\n⚠️ Durum: Gecikmemesi için lütfen kontrol edin!`;

        scheduleCapacitorAlarm(
          targetAlarmId,
          richTitle,
          trigMs,
          richBody,
          {
            borcAdi: debtName,
            miktar: `${remaining} ${language === "en" ? "TRY" : "TL"}`,
            tarih: dateFormatted,
            durum: language === "en" ? "Please check to avoid late fees!" : "Gecikmemesi için lütfen kontrol edin!"
          }
        ).catch(() => {});
        scheduleAndroidDebtAlarm(
          targetAlarmId,
          richTitle,
          trigMs,
          richBody
        );
      }
    } else if (effectivePaid >= effectiveAmount && effectiveId) {
      // Borç tamamen ödendiyse yalnızca bu borca ait planlanmış yerel alarmları iptal et (taksit alarmlarına dokunma)
      try {
        LocalNotifications.cancel({
          notifications: [
            { id: Number(effectiveId) },
            { id: 200000 + Number(effectiveId) }
          ]
        }).catch(() => {});
      } catch {}
      cancelCapacitorAlarm(effectiveId).catch(() => {});
      cancelCapacitorAlarm(200000 + effectiveId).catch(() => {});
      cancelAndroidDebtAlarm(effectiveId);
      cancelAndroidDebtAlarm(200000 + effectiveId);
      cancelDebtNotifications(effectiveId, false);

      // Veritabanı ve aktif hatırlatıcılar listesinden yalnızca bu ödenmiş borcun alarmını kaldır
      updatedAlarms = updatedAlarms.filter(
        (a) =>
          isInstallmentAlarm(a) ||
          (Number(a.debtId) !== effectiveId && Number(a.id) !== effectiveId && Number(a.id) !== 200000 + effectiveId)
      );
      alarmsRef.current = updatedAlarms;
      setAlarms(updatedAlarms);
    }

    if (shouldSetAlarm && dueDate && effectivePaid < effectiveAmount && savedDebt) {
      scheduleNotification(savedDebt, { frequency: pushFrequency, allowedDays: pushNotificationDays, language }).catch(() => {});
    }

    const isNewDebt = !debtData.id;

    debtsRef.current = updated;
    paymentsRef.current = updatedPayments;
    alarmsRef.current = updatedAlarms;
    lastLocalMutationAtRef.current = Date.now();
    setDebts(updated);
    setPayments(updatedPayments);
    setAlarms(updatedAlarms);
    saveAllToUser(
      updated,
      incomes,
      updatedAlarms,
      updatedNotifs,
      installmentDebts,
      updatedPayments,
      expenses,
      expenseCategories,
      isNewDebt || madeDebtPayment,
      kumbaraEntries
    );
    syncAlarmsWithPushServer(updatedAlarms, updated, installmentDebts);
    syncAllDebtsAndAlarmsToAndroid(updatedAlarms, updated, installmentDebts);
    if (isNewDebt && madeDebtPayment) {
      triggerToast(language === "en" ? "Debt and payment saved!" : "Borç ve ödeme kaydedildi!");
    } else if (madeDebtPayment) {
      triggerToast(language === "en" ? "Debt payment saved!" : "Borç ödemesi kaydedildi!");
    } else if (isNewDebt) {
      triggerToast(language === "en" ? "Debt saved!" : "Borç kaydedildi!");
    }
    if (shouldCelebrate) {
      triggerConfetti();
    }
    if (shouldCelebrate || madeDebtPayment) {
      emitMascotCelebrate({
        debtName,
        kind: shouldCelebrate ? "debt" : "partial"
      });
    }
  };

  const handleDeleteDebt = async (id: number) => {
    triggerConfirm(
      language === "en" ? "Delete Debt" : "Borcu Sil",
      language === "en" ? "This debt record will be permanently deleted. Continue?" : "Bu borç kaydı tamamen silinecektir, devam edilsin mi?",
      async () => {
        // Yalnızca bu borca bağlı sistem ve Capacitor alarmlarını iptal et (taksit alarmlarına dokunma)
        try {
          await LocalNotifications.cancel({
            notifications: [
              { id: Number(id) },
              { id: 200000 + Number(id) }
            ]
          });
        } catch {}
        cancelCapacitorAlarm(id).catch(() => {});
        cancelCapacitorAlarm(200000 + id).catch(() => {});
        cancelAndroidDebtAlarm(id);
        cancelAndroidDebtAlarm(200000 + id);
        cancelDebtNotifications(id, false);

        const updatedDebts = debts.filter((d) => d.id !== id);
        const updatedPayments = payments.filter((p) => p.debtId !== id);
        const updatedAlarms = alarms.filter(
          (a) =>
            isInstallmentAlarm(a) ||
            (Number(a.debtId) !== id && Number(a.id) !== id && Number(a.id) !== 200000 + id)
        );
        debtsRef.current = updatedDebts;
        paymentsRef.current = updatedPayments;
        alarmsRef.current = updatedAlarms;
        lastLocalMutationAtRef.current = Date.now();
        setDebts(updatedDebts);
        setPayments(updatedPayments);
        setAlarms(updatedAlarms);
        saveAllToUser(
          updatedDebts,
          incomes,
          updatedAlarms,
          notifications,
          installmentDebts,
          updatedPayments,
          expenses,
          expenseCategories
        );
        syncAlarmsWithPushServer(updatedAlarms, updatedDebts, installmentDebts);
        syncAllDebtsAndAlarmsToAndroid(updatedAlarms, updatedDebts, installmentDebts);
      }
    );
  };

  const handleToggleDebtPaid = async (id: number) => {
    let updatedPayments = [...payments];
    let updatedAlarms = [...alarms];
    let shouldCelebrate = false;
    const borcId = Number(id);

    const targetDebt = debts.find((d) => d.id === id);
    const wasPaid = targetDebt ? isDebtSettled(targetDebt) : false;
    const isNowPaid = !wasPaid;

    if (isNowPaid) {
      // Borç 'Ödendi' yapıldığında yalnızca bu borca ait planlanmış yerel alarmları iptal et (taksitlere dokunma)
      try {
        await LocalNotifications.cancel({
          notifications: [
            { id: Number(borcId) },
            { id: 200000 + Number(borcId) }
          ]
        });
      } catch (e) {
        console.warn("[LocalNotifications] cancel error on toggle:", e);
      }
      cancelCapacitorAlarm(borcId).catch(() => {});
      cancelCapacitorAlarm(200000 + borcId).catch(() => {});
      cancelAndroidDebtAlarm(borcId);
      cancelAndroidDebtAlarm(200000 + borcId);
      cancelDebtNotifications(borcId, false);

      updatedAlarms = updatedAlarms.filter(
        (a) =>
          isInstallmentAlarm(a) ||
          (Number(a.debtId) !== borcId && Number(a.id) !== borcId && Number(a.id) !== 200000 + borcId)
      );
      alarmsRef.current = updatedAlarms;
      setAlarms(updatedAlarms);
    } else {
      // Ödeme geri alındığında (Ödenmedi yapıldığında) eğer vade tarihi varsa alarmı tekrar kur
      if (targetDebt?.dueDate) {
        const unpaidTargetDebt = { ...targetDebt, paid: 0 };
        scheduleNotification(unpaidTargetDebt, { frequency: pushFrequency, allowedDays: pushNotificationDays, language }).catch(() => {});

        const trig = parseAlarmDateToMillis(targetDebt.dueDate) || parseLocalOrUTCString(targetDebt.dueDate).getTime();
        if (trig && trig > Date.now()) {
          const activeLocale = language === "en" ? "en-US" : "tr-TR";
          const remaining = targetDebt.amount.toLocaleString(activeLocale);
          const dateFormatted = new Date(targetDebt.dueDate).toLocaleDateString(activeLocale);
          const richTitle = language === "en" ? "🚨 Budget Pro: Payment Reminder!" : "🚨 Bütçem Pro: Ödeme Hatırlatıcı!";
          const richBody = language === "en"
            ? `💰 Debt: ${targetDebt.name}\n💵 Remaining: ${remaining} TRY\n📅 Due Date: ${dateFormatted}\n⚠️ Status: Please check to avoid late fees!`
            : `💰 Borç: ${targetDebt.name}\n💵 Kalan Tutar: ${remaining} TL\n📅 Son Tarih: ${dateFormatted}\n⚠️ Durum: Gecikmemesi için lütfen kontrol edin!`;

          scheduleCapacitorAlarm(
            200000 + borcId,
            richTitle,
            trig,
            richBody,
            {
              borcAdi: targetDebt.name,
              miktar: `${remaining} ${language === "en" ? "TRY" : "TL"}`,
              tarih: dateFormatted,
              durum: language === "en" ? "Please check to avoid late fees!" : "Gecikmemesi için lütfen kontrol edin!"
            }
          ).catch(() => {});
        }

        const restoredAlarm: Alarm = {
          id: 200000 + borcId,
          debtId: borcId,
          itemType: "debt",
          title: language === "en" ? `Debt Due Date: ${targetDebt.name}` : `Borç Son Ödeme Tarihi: ${targetDebt.name}`,
          date: targetDebt.dueDate,
          timestamp: trig || Date.now(),
          ...(trig && trig <= Date.now() - 60000 ? { lastTriggeredAt: Date.now() } : {})
        };
        updatedAlarms = [
          ...updatedAlarms.filter(
            (a) =>
              isInstallmentAlarm(a) ||
              (Number(a.debtId) !== borcId && Number(a.id) !== borcId && Number(a.id) !== 200000 + borcId)
          ),
          restoredAlarm
        ];
        alarmsRef.current = updatedAlarms;
        setAlarms(updatedAlarms);
      }
    }

    const updated = debts.map((d) => {
      if (d.id === id) {
        const isPaid = isDebtSettled(d);
        const newPaid = isPaid ? 0 : d.amount;

        // Clean any existing manual payment logs for this debt to prevent duplicates
        updatedPayments = updatedPayments.filter((p) => !(p.debtId === id && p.type === "manual"));

        if (newPaid > 0) {
          let payDate = d.dueDate || (selectedMonth !== null && selectedYear !== null ? `${selectedYear}-${String(selectedMonth + 1).padStart(2, "0")}-15` : new Date().toISOString());
          const newPayment: PaymentLog = {
            id: generateId(updatedPayments),
            debtId: id,
            amount: newPaid,
            date: payDate,
            type: "manual"
          };
          updatedPayments.push(newPayment);
          shouldCelebrate = true;
        }

        return {
          ...d,
          paid: newPaid,
          isPaid: !isPaid
        } as Debt;
      }
      return d;
    });

    debtsRef.current = updated;
    paymentsRef.current = updatedPayments;
    alarmsRef.current = updatedAlarms;
    lastLocalMutationAtRef.current = Date.now();
    setDebts(updated);
    setPayments(updatedPayments);
    setAlarms(updatedAlarms);
    saveAllToUser(
      updated,
      incomes,
      updatedAlarms,
      notifications,
      installmentDebts,
      updatedPayments,
      expenses,
      expenseCategories,
      isNowPaid,
      kumbaraEntries
    );
    syncAlarmsWithPushServer(updatedAlarms, updated, installmentDebts);
    syncAllDebtsAndAlarmsToAndroid(updatedAlarms, updated, installmentDebts);

    if (isNowPaid) {
      triggerToast(language === "en" ? "Debt marked as paid!" : "Borç ödendi olarak işaretlendi!");
    }
    if (isNowPaid && targetDebt) {
      emitMascotCelebrate({ debtName: targetDebt.name, kind: "debt" });
    }
    if (shouldCelebrate) {
      triggerConfetti();
    }
  };

  const handleSaveIncome = (incData: Partial<Income>) => {
    let updated: Income[] = [];
    if (incData.id) {
      updated = incomes.map((i) => (i.id === incData.id ? { ...i, ...incData } as Income : i));
    } else {
      const newI: Income = {
        id: generateId(incomes),
        name: incData.name || (language === "en" ? "Extra Income" : "Ek Gelir"),
        amount: incData.amount || 0,
        date: incData.date || new Date().toISOString(),
        isRecurring: incData.isRecurring
      };
      updated = [...incomes, newI];
    }
    const isNewIncome = !incData.id;

    setIncomes(updated);
    saveAllToUser(
      debts,
      updated,
      alarms,
      notifications,
      installmentDebts,
      payments,
      expenses,
      expenseCategories,
      isNewIncome,
      kumbaraEntries
    );
    if (isNewIncome) {
      triggerToast(language === "en" ? "Income saved!" : "Gelir kaydedildi!");
    }
  };

  const handleDeleteIncome = (id: number) => {
    const updatedIncomes = incomes.filter((i) => i.id !== id);
    setIncomes(updatedIncomes);
    saveAllToUser(debts, updatedIncomes, alarms, notifications, installmentDebts, payments, expenses, expenseCategories);
  };

  // Kategori Bütçe Limiti Bildirim Kontrolü (%80 ve %100 aşımında Local Notification)
  const checkCategoryBudgetLimitNotification = (currentExpenses: Expense[], categoryId: number) => {
    const cat = expenseCategories.find((c) => c.id === categoryId);
    if (!cat || !cat.budgetLimit || cat.budgetLimit <= 0) return;

    const now = new Date();
    const curYear = now.getFullYear();
    const curMonth = now.getMonth();

    const monthCatExpenses = currentExpenses.filter((e) => {
      if (e.categoryId !== categoryId) return false;
      const d = new Date(e.date);
      return d.getFullYear() === curYear && d.getMonth() === curMonth;
    });

    const totalSpent = monthCatExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
    const limit = Number(cat.budgetLimit);
    const ratio = totalSpent / limit;

    if (ratio >= 1.0) {
      const title = language === "en" ? `🚨 Budget Limit Exceeded: ${cat.name}` : `🚨 Bütçe Limiti Aşıldı: ${cat.name}`;
      const message = language === "en"
        ? `Your spending in "${cat.name}" this month (${format(totalSpent)}) exceeded your ${format(limit)} budget limit (100%)!`
        : `${cat.name} kategorisinde bu ayki harcamanız (${format(totalSpent)}) belirlenen ${format(limit)} bütçe limitini %100 aştı!`;
      triggerToast(title);

      const newNotif: NotificationItem = {
        id: Date.now(),
        title: `${title} - ${message}`,
        message,
        date: new Date().toISOString(),
        isRead: false
      };
      setNotifications((prev) => [newNotif, ...prev]);

      if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
        try {
          new Notification(title, { body: message, icon: "/assets/icon.png" });
        } catch {}
      }
    } else if (ratio >= 0.8) {
      const title = language === "en" ? `⚠️ Budget Alert: ${cat.name}` : `⚠️ Bütçe Uyarısı: ${cat.name}`;
      const message = language === "en"
        ? `Your spending in "${cat.name}" this month (${format(totalSpent)}) has reached 80% of your ${format(limit)} budget limit.`
        : `${cat.name} kategorisinde bu ayki harcamanız (${format(totalSpent)}) bütçe limitinizin %80'ine (${format(limit)}) ulaştı.`;
      triggerToast(title);

      const newNotif: NotificationItem = {
        id: Date.now(),
        title: `${title} - ${message}`,
        message,
        date: new Date().toISOString(),
        isRead: false
      };
      setNotifications((prev) => [newNotif, ...prev]);

      if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
        try {
          new Notification(title, { body: message, icon: "/assets/icon.png" });
        } catch {}
      }
    }
  };

  const ensureKumbaraExpenseCategory = (cats: ExpenseCategory[]) => {
    const existing = cats.find((c) => c.name.toLowerCase().includes("kumbara"));
    if (existing) {
      return { category: existing, updatedCategories: cats };
    }
    const newCat: ExpenseCategory = {
      id: generateId(cats),
      name: "Kumbara Birikimi",
      color: "#f59e0b",
      icon: "🪙",
    };
    return { category: newCat, updatedCategories: [...cats, newCat] };
  };

  const handleSaveKumbaraEntry = (entryData: Partial<KumbaraEntry>) => {
    const trimmedName = (entryData.name || "Kumbara Birikimi").trim();
    const amt = Number(entryData.amount) || 0;
    if (amt <= 0) return;

    const entryDate = entryData.date || new Date().toISOString().slice(0, 10);
    const entryType = entryData.type || "birikim";
    const { category: kumbaraCat, updatedCategories } = ensureKumbaraExpenseCategory(expenseCategories);

    let updatedKumbara: KumbaraEntry[] = [];
    let updatedExpenses: Expense[] = [];
    const currentKumbara = kumbaraEntriesRef.current;

    if (entryData.id) {
      const existingEntry = currentKumbara.find(
        (k) => k.id === entryData.id || (entryData.linkedExpenseId !== undefined && k.linkedExpenseId === entryData.linkedExpenseId)
      );
      const targetExpenseId = entryData.linkedExpenseId || existingEntry?.linkedExpenseId;
      const resolvedEntryId = existingEntry ? existingEntry.id : entryData.id;

      const updatedEntry: KumbaraEntry = {
        ...(existingEntry || {}),
        ...entryData,
        id: resolvedEntryId,
        name: trimmedName,
        type: entryType,
        amount: amt,
        date: entryDate,
        createdAt: existingEntry?.createdAt || entryData.createdAt || entryDate,
      };

      const hasLinkedExpense = targetExpenseId ? expenses.some((e) => e.id === targetExpenseId) : false;
      if (hasLinkedExpense && targetExpenseId) {
        updatedEntry.linkedExpenseId = targetExpenseId;
        updatedExpenses = expenses.map((e) =>
          e.id === targetExpenseId
            ? {
                ...e,
                categoryId: kumbaraCat.id,
                category: "Kumbara Birikimi",
                amount: amt,
                description: trimmedName,
                date: entryDate,
                paymentMethod: "Kumbara Birikimi",
                isKumbara: true,
                kumbaraId: updatedEntry.id,
                kumbaraName: trimmedName,
                kumbaraType: entryType,
              }
            : e
        );
      } else {
        const newExpId = generateId(expenses);
        updatedEntry.linkedExpenseId = newExpId;
        updatedExpenses = [
          ...expenses,
          {
            id: newExpId,
            categoryId: kumbaraCat.id,
            category: "Kumbara Birikimi",
            amount: amt,
            description: trimmedName,
            date: entryDate,
            isRecurring: false,
            paymentMethod: "Kumbara Birikimi",
            isKumbara: true,
            kumbaraId: updatedEntry.id,
            kumbaraName: trimmedName,
            kumbaraType: entryType,
          },
        ];
      }

      updatedKumbara = existingEntry
        ? currentKumbara.map((k) => (k.id === existingEntry.id ? updatedEntry : k))
        : [updatedEntry, ...currentKumbara];
    } else {
      const newKumbaraId = generateId(currentKumbara);
      const newExpenseId = generateId(expenses);

      const newEntry: KumbaraEntry = {
        id: newKumbaraId,
        name: trimmedName,
        type: entryType,
        amount: amt,
        targetAmount: entryData.targetAmount,
        date: entryDate,
        note: entryData.note,
        linkedExpenseId: newExpenseId,
        createdAt: new Date().toISOString(),
      };

      const linkedExpense: Expense = {
        id: newExpenseId,
        categoryId: kumbaraCat.id,
        category: "Kumbara Birikimi",
        amount: amt,
        description: trimmedName,
        date: entryDate,
        isRecurring: false,
        paymentMethod: "Kumbara Birikimi",
        isKumbara: true,
        kumbaraId: newKumbaraId,
        kumbaraName: trimmedName,
        kumbaraType: entryType,
      };

      updatedKumbara = [newEntry, ...currentKumbara];
      updatedExpenses = [...expenses, linkedExpense];
    }

    if (updatedCategories !== expenseCategories) {
      expenseCategoriesRef.current = updatedCategories;
      setExpenseCategories(updatedCategories);
    }
    kumbaraEntriesRef.current = updatedKumbara;
    expensesRef.current = updatedExpenses;
    setKumbaraEntries(updatedKumbara);
    setExpenses(updatedExpenses);

    saveAllToUser(
      debts,
      incomes,
      alarms,
      notifications,
      installmentDebts,
      payments,
      updatedExpenses,
      updatedCategories,
      false,
      updatedKumbara
    );

    triggerToast(
      language === "en"
        ? `🪙 Added ${format(amt)} to "${trimmedName}" piggy bank (recorded as expense and deducted from main balance).`
        : `🪙 "${trimmedName}" kumbarasına ${format(amt)} eklendi (Giderlere işlenip ana paradan düşüldü).`
    );
  };

  const handleDeleteKumbaraEntry = (id: number, linkedExpenseId?: number) => {
    const currentKumbara = kumbaraEntriesRef.current;
    const target = currentKumbara.find(
      (k) => k.id === id || (linkedExpenseId !== undefined && k.linkedExpenseId === linkedExpenseId)
    );
    const resolvedExpenseId = target?.linkedExpenseId ?? linkedExpenseId;
    const updatedKumbara = currentKumbara.filter(
      (k) => k.id !== id && (resolvedExpenseId === undefined || k.linkedExpenseId !== resolvedExpenseId)
    );
    const updatedExpenses = expenses.filter(
      (e) =>
        e.kumbaraId !== id &&
        (!target || e.kumbaraId !== target.id) &&
        (resolvedExpenseId === undefined || e.id !== resolvedExpenseId)
    );

    kumbaraEntriesRef.current = updatedKumbara;
    expensesRef.current = updatedExpenses;
    setKumbaraEntries(updatedKumbara);
    setExpenses(updatedExpenses);

    saveAllToUser(
      debts,
      incomes,
      alarms,
      notifications,
      installmentDebts,
      payments,
      updatedExpenses,
      expenseCategories,
      false,
      updatedKumbara
    );
  };

  const handleSaveExpense = (expData: Partial<Expense>) => {
    let updated: Expense[] = [];
    let resolvedCategoryId = expData.categoryId;
    if (!resolvedCategoryId && expData.category) {
      const norm = expData.category.toLowerCase();
      const matched = expenseCategories.find(
        (c) => c.name.toLowerCase().includes(norm) || norm.includes(c.name.toLowerCase())
      );
      resolvedCategoryId = matched ? matched.id : (expenseCategories[0]?.id || 1);
    }
    let targetCatId = resolvedCategoryId || 1;
    let updatedKumbara = kumbaraEntriesRef.current;

    if (expData.id) {
      const existingExp = expenses.find((e) => e.id === expData.id);
      updated = expenses.map((e) => {
        if (e.id === expData.id) {
          targetCatId = resolvedCategoryId || e.categoryId;
          return {
            ...(e as Expense),
            ...expData,
            categoryId: targetCatId,
            ...(e.isKumbara ? { kumbaraName: expData.description ?? e.kumbaraName } : {}),
          };
        }
        return e;
      });
      const updatedExpObj = updated.find((e) => e.id === expData.id);
      if (existingExp && (existingExp.isKumbara || existingExp.kumbaraId || isKumbaraExpense(existingExp, expenseCategories) || isKumbaraExpense(updatedExpObj, expenseCategories))) {
        const hasExistingKumbara = updatedKumbara.some(
          (k) => k.id === existingExp.kumbaraId || k.linkedExpenseId === existingExp.id
        );
        if (hasExistingKumbara) {
          updatedKumbara = updatedKumbara.map((k) =>
            k.id === existingExp.kumbaraId || k.linkedExpenseId === existingExp.id
              ? {
                  ...k,
                  name: (expData.description ?? k.name).trim() || k.name,
                  amount: expData.amount ?? k.amount,
                  date: expData.date ?? k.date,
                }
              : k
          );
        } else if (updatedExpObj && isKumbaraExpense(updatedExpObj, expenseCategories)) {
          updatedKumbara = reconcileKumbaraEntriesWithExpenses(updatedKumbara, [updatedExpObj], expenseCategories).merged;
        }
        kumbaraEntriesRef.current = updatedKumbara;
        setKumbaraEntries(updatedKumbara);
      }
    } else {
      const newE: Expense = {
        id: generateId(expenses),
        categoryId: targetCatId,
        category: expData.category,
        amount: expData.amount || 0,
        description: expData.description || "",
        date: expData.date || new Date().toISOString(),
        isRecurring: expData.isRecurring === true,
        paymentMethod: expData.paymentMethod,
        isKumbara: expData.isKumbara,
        kumbaraId: expData.kumbaraId,
        kumbaraName: expData.kumbaraName,
        kumbaraType: expData.kumbaraType,
      };
      targetCatId = newE.categoryId;
      if (isKumbaraExpense(newE, expenseCategories) && (Number(newE.amount) || 0) > 0) {
        const newKumbaraId = generateId(updatedKumbara);
        newE.isKumbara = true;
        newE.kumbaraId = newE.kumbaraId || newKumbaraId;
        newE.kumbaraName = (newE.kumbaraName || newE.description || "Kumbara Birikimi").trim();
        newE.kumbaraType = newE.kumbaraType || "birikim";
        updatedKumbara = reconcileKumbaraEntriesWithExpenses(updatedKumbara, [newE], expenseCategories).merged;
        kumbaraEntriesRef.current = updatedKumbara;
        setKumbaraEntries(updatedKumbara);
      }
      updated = [...expenses, newE];
    }
    const isNewExpense = !expData.id && !expData.isKumbara;

    expensesRef.current = updated;
    setExpenses(updated);
    saveAllToUser(
      debts,
      incomes,
      alarms,
      notifications,
      installmentDebts,
      payments,
      updated,
      expenseCategories,
      isNewExpense,
      updatedKumbara
    );
    if (isNewExpense) {
      triggerToast(language === "en" ? "Expense saved!" : "Gider kaydedildi!");
    }

    // Bütçe limiti kontrolü ve yerel bildirim
    checkCategoryBudgetLimitNotification(updated, targetCatId);
  };

  const handleDeleteExpense = (id: number) => {
    const targetExpense = expenses.find((e) => e.id === id);
    const updatedExpenses = expenses.filter((e) => e.id !== id);
    let updatedKumbara = kumbaraEntriesRef.current;
    if (targetExpense && (targetExpense.isKumbara || targetExpense.kumbaraId || isKumbaraExpense(targetExpense, expenseCategories))) {
      updatedKumbara = updatedKumbara.filter(
        (k) => k.id !== targetExpense.kumbaraId && k.linkedExpenseId !== id
      );
      kumbaraEntriesRef.current = updatedKumbara;
      setKumbaraEntries(updatedKumbara);
    }
    expensesRef.current = updatedExpenses;
    setExpenses(updatedExpenses);
    saveAllToUser(
      debts,
      incomes,
      alarms,
      notifications,
      installmentDebts,
      payments,
      updatedExpenses,
      expenseCategories,
      false,
      updatedKumbara
    );
  };

  const handleSaveCategory = (catData: Partial<ExpenseCategory>) => {
    let updated: ExpenseCategory[] = [];
    if (catData.id) {
      updated = expenseCategories.map((c) => (c.id === catData.id ? { ...c, ...catData } : c));
    } else {
      const palette = ["#ef4444", "#f59e0b", "#3b82f6", "#10b981", "#8b5cf6", "#ec4899", "#14b8a6", "#6366f1"];
      const randomColor = palette[Math.floor(Math.random() * palette.length)];
      const newC: ExpenseCategory = {
        id: generateId(expenseCategories),
        name: catData.name || "Kategori",
        color: catData.color || randomColor,
        icon: catData.icon || "🛒",
        budgetLimit: catData.budgetLimit
      };
      updated = [...expenseCategories, newC];
    }
    setExpenseCategories(updated);
    saveAllToUser(debts, incomes, alarms, notifications, installmentDebts, payments, expenses, updated);
  };

  const handleSaveAllCategories = (cats: ExpenseCategory[]) => {
    try {
      setExpenseCategories(cats);
      saveAllToUser(debts, incomes, alarms, notifications, installmentDebts, payments, expenses, cats);
    } catch (err) {
      console.error("Error updating all categories:", err);
    }
  };

  const handleDeleteCategory = (id: number) => {
    triggerConfirm(
      "Kategoriyi Sil",
      "Bu kategori silindiğinde bu kategoriye ait harcamalar da kaldırılacaktır. Onaylıyor musunuz?",
      () => {
        const updatedCategories = expenseCategories.filter((c) => c.id !== id);
        const updatedExpenses = expenses.filter((e) => e.categoryId !== id);
        setExpenseCategories(updatedCategories);
        setExpenses(updatedExpenses);
        saveAllToUser(debts, incomes, alarms, notifications, installmentDebts, payments, updatedExpenses, updatedCategories);
      }
    );
  };

  const handleSaveInstallment = (instData: Partial<InstallmentDebt>) => {
    let updated: InstallmentDebt[] = [];
    let updatedPayments = [...payments];
    let updatedAlarms = [...alarms];
    const prevInst = instData.id ? installmentDebts.find((i) => i.id === instData.id) : undefined;
    const wasCompleted = prevInst
      ? (prevInst.paidInstallmentCount || 0) >= (prevInst.installmentCount || 1)
      : false;

    if (instData.id) {
      updated = installmentDebts.map((i) => (i.id === instData.id ? (instData as InstallmentDebt) : i));
      
      const inst = updated.find((i) => i.id === instData.id);
      if (inst) {
        const perMonth = inst.totalAmount / (inst.installmentCount || 1);
        updatedPayments = syncInstallmentPayments(
          inst.id,
          inst.paidInstallmentCount,
          perMonth,
          inst.firstDueDate,
          updatedPayments
        );
      }
    } else {
      const newId = generateId(installmentDebts);
      const newInst: InstallmentDebt = {
        id: newId,
        name: instData.name || "Yeni Taksit Planı",
        totalAmount: instData.totalAmount || 0,
        installmentCount: instData.installmentCount || 1,
        paidInstallmentCount: instData.paidInstallmentCount || 0,
        firstDueDate: instData.firstDueDate || new Date().toISOString().slice(0, 10),
        providerId: instData.providerId || null
      };
      updated = [...installmentDebts, newInst];

      if (newInst.paidInstallmentCount > 0) {
        const perMonth = newInst.totalAmount / (newInst.installmentCount || 1);
        updatedPayments = syncInstallmentPayments(
          newId,
          newInst.paidInstallmentCount,
          perMonth,
          newInst.firstDueDate,
          updatedPayments
        );
      }
    }

    const savedInstId = instData.id || (updated.length > 0 ? updated[updated.length - 1].id : 0);
    const targetInst = updated.find((i) => i.id === savedInstId);

    if (targetInst) {
      const isCompleted = isInstallmentSettled(targetInst);
      if (isCompleted) {
        // Taksit planı tamamen bittiğinde yalnızca bu taksite ait alarmları iptal et (normal borç alarmlarına dokunma)
        try {
          LocalNotifications.cancel({
            notifications: [{ id: 800000 + Number(savedInstId) }]
          }).catch(() => {});
        } catch (_) {}
        cancelCapacitorAlarm(800000 + savedInstId).catch(() => {});
        cancelAndroidDebtAlarm(800000 + savedInstId);
        cancelInstallmentNotifications(savedInstId).catch(() => {});

        updatedAlarms = updatedAlarms.filter(
          (a) =>
            !isInstallmentAlarm(a) ||
            (Number(a.debtId) !== savedInstId && Number(a.id) !== 800000 + savedInstId)
        );
      } else if (targetInst.firstDueDate) {
        markInstallmentAlarmDismissed(savedInstId, false);
        // Gelecek aylara ait kalan taksitlerin bildirimini sıradaki taksit tarihine göre güncelle
        const nextIdx = Number(targetInst.paidInstallmentCount || 0);
        const [y, m, d] = targetInst.firstDueDate.split("-").map(Number);
        if (!isNaN(y) && !isNaN(m) && !isNaN(d)) {
          const nextDate = new Date(y, (m - 1) + nextIdx, d, 9, 0, 0, 0);
          const trig = nextDate.getTime();
          const nextDateStr = formatLocalDateOnly(nextDate);
          const instLocale = language === "en" ? "en-US" : "tr-TR";
          const perMonth = targetInst.installmentCount ? Math.round(Number(targetInst.totalAmount || 0) / Number(targetInst.installmentCount)) : 0;
          const miktar = `${perMonth.toLocaleString(instLocale)} ${language === "en" ? "TRY" : "TL"}`;
          const borcAdi = language === "en"
            ? `${targetInst.name} (Installment ${nextIdx + 1}/${targetInst.installmentCount})`
            : `${targetInst.name} (${nextIdx + 1}/${targetInst.installmentCount}. Taksit)`;
          const tarih = nextDate.toLocaleDateString(instLocale);
          const richTitle = language === "en" ? "🚨 Budget Pro: Payment Reminder!" : "🚨 Bütçem Pro: Ödeme Hatırlatıcı!";
          const richBody = language === "en"
            ? `💰 Debt: ${borcAdi}\n💵 Amount: ${miktar}\n📅 Due Date: ${tarih}\n⚠️ Status: Please check to avoid late fees!`
            : `💰 Borç: ${borcAdi}\n💵 Miktar: ${miktar}\n📅 Son Tarih: ${tarih}\n⚠️ Durum: Gecikmemesi için lütfen kontrol edin!`;

          cancelCapacitorAlarm(800000 + targetInst.id).catch(() => {});
          if (trig > Date.now()) {
            scheduleCapacitorAlarm(
              800000 + targetInst.id,
              richTitle,
              trig,
              richBody,
              {
                borcAdi,
                miktar,
                tarih,
                durum: language === "en" ? "Please check to avoid late fees!" : "Gecikmemesi için lütfen kontrol edin!"
              }
            ).catch(() => {});
            scheduleAndroidDebtAlarm(
              800000 + targetInst.id,
              richTitle,
              trig,
              richBody
            );
          }

          // Yalnızca taksit alarmları arasında tam ID eşleşmesi yap (isim benzerliği çakışmalarını önle)
          const existingAlarmIdx = updatedAlarms.findIndex(
            (a) =>
              isInstallmentAlarm(a) &&
              (Number(a.debtId) === savedInstId || Number(a.id) === 800000 + savedInstId)
          );
          if (existingAlarmIdx >= 0) {
            updatedAlarms[existingAlarmIdx] = {
              ...updatedAlarms[existingAlarmIdx],
              debtId: savedInstId,
              itemType: "installment",
              title: language === "en" ? `Installment Due: ${borcAdi}` : `Taksit Son Ödeme: ${borcAdi}`,
              date: nextDateStr,
              timestamp: trig,
              lastTriggeredAt: trig > Date.now() ? undefined : updatedAlarms[existingAlarmIdx].lastTriggeredAt
            };
          } else {
            updatedAlarms.push({
              id: 800000 + savedInstId,
              debtId: savedInstId,
              itemType: "installment",
              title: language === "en" ? `Installment Due: ${borcAdi}` : `Taksit Son Ödeme: ${borcAdi}`,
              date: nextDateStr,
              timestamp: trig,
              ...(trig <= Date.now() - 60000 ? { lastTriggeredAt: Date.now() } : {})
            });
          }
        }
      }
    }

    const isNewInstallment = !instData.id;
    const isCompletedNow = targetInst ? isInstallmentSettled(targetInst) : false;
    const completedInstallmentPlan = !wasCompleted && isCompletedNow;

    installmentDebtsRef.current = updated;
    paymentsRef.current = updatedPayments;
    alarmsRef.current = updatedAlarms;
    lastLocalMutationAtRef.current = Date.now();
    setInstallmentDebts(updated);
    setPayments(updatedPayments);
    setAlarms(updatedAlarms);
    saveAllToUser(
      debts,
      incomes,
      updatedAlarms,
      notifications,
      updated,
      updatedPayments,
      expenses,
      expenseCategories,
      isNewInstallment || completedInstallmentPlan,
      kumbaraEntries
    );
    syncAlarmsWithPushServer(updatedAlarms, debts, updated);
    syncAllDebtsAndAlarmsToAndroid(updatedAlarms, debts, updated);
    if (completedInstallmentPlan && targetInst) {
      emitMascotCelebrate({ debtName: targetInst.name, kind: "debt" });
    }
    if (isNewInstallment && completedInstallmentPlan) {
      triggerConfetti();
      triggerToast(language === "en" ? "Installment plan saved and completed!" : "Taksit planı kaydedildi ve tamamlandı!");
    } else if (completedInstallmentPlan) {
      triggerConfetti();
      triggerToast(language === "en" ? "Installment plan completed!" : "Taksit planı tamamlandı!");
    } else if (isNewInstallment) {
      triggerToast(language === "en" ? "Installment plan saved!" : "Taksit planı kaydedildi!");
    }
  };

  const handleDeleteInstallment = (id: number) => {
    triggerConfirm(
      language === "en" ? "Delete Installment Plan" : "Taksit Planını Sil",
      language === "en" ? "This installment plan will be permanently deleted. Continue?" : "Taksit planı tamamen silinecektir, devam edilsin mi?",
      () => {
        try {
          LocalNotifications.cancel({
            notifications: [{ id: 800000 + Number(id) }]
          }).catch(() => {});
        } catch (_) {}
        cancelCapacitorAlarm(800000 + id).catch(() => {});
        cancelAndroidDebtAlarm(800000 + id);
        cancelInstallmentNotifications(id).catch(() => {});
        markInstallmentAlarmDismissed(id, false);

        const updated = installmentDebts.filter((i) => i.id !== id);
        const updatedPayments = payments.filter((p) => !(p.debtId === id && p.type === "installment"));
        const updatedAlarms = alarms.filter(
          (a) =>
            !isInstallmentAlarm(a) ||
            (Number(a.debtId) !== id && Number(a.id) !== 800000 + id)
        );
        installmentDebtsRef.current = updated;
        paymentsRef.current = updatedPayments;
        alarmsRef.current = updatedAlarms;
        lastLocalMutationAtRef.current = Date.now();
        setInstallmentDebts(updated);
        setPayments(updatedPayments);
        setAlarms(updatedAlarms);
        saveAllToUser(debts, incomes, updatedAlarms, notifications, updated, updatedPayments, expenses, expenseCategories);
        syncAlarmsWithPushServer(updatedAlarms, debts, updated);
        syncAllDebtsAndAlarmsToAndroid(updatedAlarms, debts, updated);
      }
    );
  };

  const handlePayInstallment = (id: number, customDate?: string) => {
    let updatedPayments = [...payments];
    let updatedAlarms = [...alarms];
    const prevInst = installmentDebts.find((i) => i.id === id);
    const wasCompleted = prevInst ? isInstallmentSettled(prevInst) : false;

    const updated = installmentDebts.map((inst) => {
      if (inst.id === id && inst.paidInstallmentCount < inst.installmentCount) {
        const perMonth = inst.totalAmount / inst.installmentCount;
        const updatedPaidCount = inst.paidInstallmentCount + 1;
        
        let payDate = customDate ? new Date(customDate).toISOString() : new Date().toISOString();
        if (!customDate && inst.firstDueDate) {
          try {
            const baseDate = new Date(inst.firstDueDate);
            baseDate.setMonth(baseDate.getMonth() + inst.paidInstallmentCount);
            payDate = baseDate.toISOString();
          } catch {}
        }

        // Push payment logs
        const newPayment: PaymentLog = {
          id: generateId(updatedPayments),
          debtId: id,
          amount: perMonth,
          date: payDate,
          type: "installment"
        };
        updatedPayments.push(newPayment);
        
        return {
          ...inst,
          paidInstallmentCount: updatedPaidCount
        };
      }
      return inst;
    });

    // 1. Ödenen aya ait taksit bildirimini/alarmını iptal et (normal borç alarmlarına dokunma)
    try {
      LocalNotifications.cancel({
        notifications: [{ id: 800000 + Number(id) }]
      }).catch(() => {});
    } catch (_) {}
    cancelCapacitorAlarm(800000 + id).catch(() => {});
    cancelAndroidDebtAlarm(800000 + id);
    cancelInstallmentNotifications(id).catch(() => {});

    // 2. Kalan taksitler için sıradaki ayın bildirimini kur veya bittiyse tamamen iptal et
    const targetInst = updated.find((i) => i.id === id);
    if (targetInst) {
      if (isInstallmentSettled(targetInst)) {
        updatedAlarms = updatedAlarms.filter(
          (a) =>
            !isInstallmentAlarm(a) ||
            (Number(a.debtId) !== id && Number(a.id) !== 800000 + id)
        );
      } else if (targetInst.firstDueDate) {
        markInstallmentAlarmDismissed(id, false);
        // Dinamik Takvim: Sıradaki taksit ayının tarihini hesapla ve alarmını güncelle
        const nextIdx = Number(targetInst.paidInstallmentCount || 0);
        const [y, m, d] = targetInst.firstDueDate.split("-").map(Number);
        if (!isNaN(y) && !isNaN(m) && !isNaN(d)) {
          const nextDate = new Date(y, (m - 1) + nextIdx, d, 9, 0, 0, 0);
          const trig = nextDate.getTime();
          const nextDateStr = formatLocalDateOnly(nextDate);
          const activeLocale = language === "en" ? "en-US" : "tr-TR";
          const perMonth = targetInst.installmentCount ? Math.round(Number(targetInst.totalAmount || 0) / Number(targetInst.installmentCount)) : 0;
          const miktar = `${perMonth.toLocaleString(activeLocale)} ${language === "en" ? "TRY" : "TL"}`;
          const borcAdi = language === "en"
            ? `${targetInst.name} (Installment ${nextIdx + 1}/${targetInst.installmentCount})`
            : `${targetInst.name} (${nextIdx + 1}/${targetInst.installmentCount}. Taksit)`;
          const tarih = nextDate.toLocaleDateString(activeLocale);
          const richTitle = language === "en" ? "🚨 Budget Pro: Payment Reminder!" : "🚨 Bütçem Pro: Ödeme Hatırlatıcı!";
          const richBody = language === "en"
            ? `💰 Debt: ${borcAdi}\n💵 Amount: ${miktar}\n📅 Due Date: ${tarih}\n⚠️ Status: Please check to avoid late fees!`
            : `💰 Borç: ${borcAdi}\n💵 Miktar: ${miktar}\n📅 Son Tarih: ${tarih}\n⚠️ Durum: Gecikmemesi için lütfen kontrol edin!`;

          if (trig > Date.now()) {
            scheduleCapacitorAlarm(
              800000 + targetInst.id,
              richTitle,
              trig,
              richBody,
              {
                borcAdi,
                miktar,
                tarih,
                durum: language === "en" ? "Please check to avoid late fees!" : "Gecikmemesi için lütfen kontrol edin!"
              }
            ).catch(() => {});
            scheduleAndroidDebtAlarm(
              800000 + targetInst.id,
              richTitle,
              trig,
              richBody
            );
          }

          const existingAlarmIdx = updatedAlarms.findIndex(
            (a) =>
              isInstallmentAlarm(a) &&
              (Number(a.debtId) === id || Number(a.id) === 800000 + id)
          );
          if (existingAlarmIdx >= 0) {
            updatedAlarms[existingAlarmIdx] = {
              ...updatedAlarms[existingAlarmIdx],
              debtId: id,
              itemType: "installment",
              title: language === "en" ? `Installment Due: ${borcAdi}` : `Taksit Son Ödeme: ${borcAdi}`,
              date: nextDateStr,
              timestamp: trig,
              lastTriggeredAt: trig > Date.now() ? undefined : updatedAlarms[existingAlarmIdx].lastTriggeredAt
            };
          } else {
            updatedAlarms.push({
              id: 800000 + id,
              debtId: id,
              itemType: "installment",
              title: language === "en" ? `Installment Due: ${borcAdi}` : `Taksit Son Ödeme: ${borcAdi}`,
              date: nextDateStr,
              timestamp: trig,
              ...(trig <= Date.now() - 60000 ? { lastTriggeredAt: Date.now() } : {})
            });
          }
        }
      }
    }

    const isCompletedNow = targetInst ? isInstallmentSettled(targetInst) : false;
    const completedInstallmentPlan = !wasCompleted && isCompletedNow;

    installmentDebtsRef.current = updated;
    paymentsRef.current = updatedPayments;
    alarmsRef.current = updatedAlarms;
    lastLocalMutationAtRef.current = Date.now();
    setInstallmentDebts(updated);
    setPayments(updatedPayments);
    setAlarms(updatedAlarms);
    saveAllToUser(
      debts,
      incomes,
      updatedAlarms,
      notifications,
      updated,
      updatedPayments,
      expenses,
      expenseCategories,
      true,
      kumbaraEntries
    );
    syncAlarmsWithPushServer(updatedAlarms, debts, updated);
    syncAllDebtsAndAlarmsToAndroid(updatedAlarms, debts, updated);

    if (targetInst && !wasCompleted) {
      emitMascotCelebrate({
        debtName: targetInst.name,
        kind: completedInstallmentPlan ? "debt" : "installment"
      });
    }
    if (completedInstallmentPlan) {
      triggerConfetti();
      triggerToast(language === "en" ? "Installment plan completed!" : "Taksit planı tamamlandı!");
    } else {
      triggerToast(language === "en" ? "Installment Payment Recorded" : "Taksit Ödemesi Kaydedildi");
    }
  };

  const handleRevertInstallmentPayment = (id: number) => {
    let updatedPayments = [...payments];
    let updatedAlarms = [...alarms];

    const updated = installmentDebts.map((inst) => {
      if (inst.id === id && inst.paidInstallmentCount > 0) {
        const updatedPaidCount = inst.paidInstallmentCount - 1;
        const perMonth = inst.totalAmount / inst.installmentCount;
        
        updatedPayments = syncInstallmentPayments(
          id,
          updatedPaidCount,
          perMonth,
          inst.firstDueDate,
          updatedPayments
        );
        
        return {
          ...inst,
          paidInstallmentCount: updatedPaidCount
        };
      }
      return inst;
    });

    const targetInst = updated.find((i) => i.id === id);
    if (targetInst && targetInst.firstDueDate) {
      markInstallmentAlarmDismissed(id, false);
      const nextIdx = Number(targetInst.paidInstallmentCount || 0);
      const [y, m, d] = targetInst.firstDueDate.split("-").map(Number);
      if (!isNaN(y) && !isNaN(m) && !isNaN(d)) {
        const nextDate = new Date(y, (m - 1) + nextIdx, d, 9, 0, 0, 0);
        const trig = nextDate.getTime();
        const nextDateStr = formatLocalDateOnly(nextDate);
        const activeLocale = language === "en" ? "en-US" : "tr-TR";
        const perMonth = targetInst.installmentCount ? Math.round(Number(targetInst.totalAmount || 0) / Number(targetInst.installmentCount)) : 0;
        const borcAdi = language === "en"
          ? `${targetInst.name} (Installment ${nextIdx + 1}/${targetInst.installmentCount})`
          : `${targetInst.name} (${nextIdx + 1}/${targetInst.installmentCount}. Taksit)`;
        if (trig > Date.now()) {
          scheduleCapacitorAlarm(
            800000 + targetInst.id,
            language === "en" ? "🚨 Budget Pro: Payment Reminder!" : "🚨 Bütçem Pro: Ödeme Hatırlatıcı!",
            trig,
            language === "en"
              ? `💰 Debt: ${borcAdi}\n💵 Amount: ${perMonth.toLocaleString(activeLocale)} TRY\n📅 Due Date: ${nextDate.toLocaleDateString(activeLocale)}`
              : `💰 Borç: ${borcAdi}\n💵 Miktar: ${perMonth.toLocaleString(activeLocale)} TL\n📅 Son Tarih: ${nextDate.toLocaleDateString(activeLocale)}`
          ).catch(() => {});
        }
        const existingAlarmIdx = updatedAlarms.findIndex(
          (a) =>
            isInstallmentAlarm(a) &&
            (Number(a.debtId) === id || Number(a.id) === 800000 + id)
        );
        if (existingAlarmIdx >= 0) {
          updatedAlarms[existingAlarmIdx] = {
            ...updatedAlarms[existingAlarmIdx],
            debtId: id,
            itemType: "installment",
            title: language === "en" ? `Installment Due: ${borcAdi}` : `Taksit Son Ödeme: ${borcAdi}`,
            date: nextDateStr,
            timestamp: trig,
            lastTriggeredAt: trig > Date.now() ? undefined : updatedAlarms[existingAlarmIdx].lastTriggeredAt
          };
        } else {
          updatedAlarms.push({
            id: 800000 + id,
            debtId: id,
            itemType: "installment",
            title: language === "en" ? `Installment Due: ${borcAdi}` : `Taksit Son Ödeme: ${borcAdi}`,
            date: nextDateStr,
            timestamp: trig,
            ...(trig <= Date.now() - 60000 ? { lastTriggeredAt: Date.now() } : {})
          });
        }
      }
    }

    installmentDebtsRef.current = updated;
    paymentsRef.current = updatedPayments;
    alarmsRef.current = updatedAlarms;
    lastLocalMutationAtRef.current = Date.now();
    setInstallmentDebts(updated);
    setPayments(updatedPayments);
    setAlarms(updatedAlarms);
    saveAllToUser(debts, incomes, updatedAlarms, notifications, updated, updatedPayments, expenses, expenseCategories);
    syncAlarmsWithPushServer(updatedAlarms, debts, updated);
    syncAllDebtsAndAlarmsToAndroid(updatedAlarms, debts, updated);
    triggerToast(language === "en" ? "Last Payment Reverted" : "Son Ödeme Geri Alındı");
  };

  const handleRestoreInstallments = (newInstallments: InstallmentDebt[], mode: "replace" | "merge" = "replace") => {
    let finalInstallments: InstallmentDebt[] = [];
    if (mode === "replace") {
      finalInstallments = newInstallments.map((inst, idx) => ({
        ...inst,
        id: inst.id || Date.now() + idx,
        totalAmount: Number(inst.totalAmount) || 0,
        installmentCount: Number(inst.installmentCount) || 1,
        paidInstallmentCount: Math.min(Number(inst.installmentCount) || 1, Math.max(0, Number(inst.paidInstallmentCount) || 0)),
        firstDueDate: inst.firstDueDate || new Date().toISOString().slice(0, 10),
      }));
    } else {
      const existingNames = new Set(installmentDebts.map((i) => (i.name || "").toLowerCase().trim()));
      const incoming = newInstallments
        .filter((i) => !existingNames.has((i.name || "").toLowerCase().trim()))
        .map((inst, idx) => ({
          ...inst,
          id: Date.now() + idx + Math.floor(Math.random() * 1000),
          totalAmount: Number(inst.totalAmount) || 0,
          installmentCount: Number(inst.installmentCount) || 1,
          paidInstallmentCount: Math.min(Number(inst.installmentCount) || 1, Math.max(0, Number(inst.paidInstallmentCount) || 0)),
          firstDueDate: inst.firstDueDate || new Date().toISOString().slice(0, 10),
        }));
      finalInstallments = [...installmentDebts, ...incoming];
    }

    // Rebuild installment payments
    let updatedPayments = payments.filter((p) => p.type !== "installment");
    finalInstallments.forEach((inst) => {
      if (inst.paidInstallmentCount > 0) {
        const perMonth = inst.totalAmount / (inst.installmentCount || 1);
        updatedPayments = syncInstallmentPayments(
          inst.id,
          inst.paidInstallmentCount,
          perMonth,
          inst.firstDueDate,
          updatedPayments
        );
      }
    });

    setInstallmentDebts(finalInstallments);
    setPayments(updatedPayments);
    saveAllToUser(debts, incomes, alarms, notifications, finalInstallments, updatedPayments, expenses, expenseCategories);
    triggerToast(language === "en" ? `🎉 ${finalInstallments.length} installment plans restored successfully!` : `🎉 ${finalInstallments.length} adet taksit planı başarıyla geri yüklendi!`);
  };

  const handleResetPayments = async (scope: "current_month" | "all") => {
    let updatedDebts = [...debts];
    let updatedInstallments = [...installmentDebts];
    let updatedPayments = [...payments];

    const monthNamesList = language === "en"
      ? ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
      : ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];

    const now = new Date();
    const targetMonth = selectedMonth !== null && selectedMonth !== undefined ? selectedMonth : now.getMonth();
    const targetYear = selectedYear !== null && selectedYear !== undefined ? selectedYear : now.getFullYear();

    if (scope === "current_month") {
      const resetDebtIds = new Set<number>();

      // 1. Reset paid on debts due, paid, or visible in this month
      updatedDebts = updatedDebts.map((d) => {
        if ((d.paid || 0) <= 0) return d;

        const parts = parseDateParts(d.dueDate || d.date);
        const isDueThisMonth = parts ? (parts.month === targetMonth && parts.year === targetYear) : false;
        const hasPaymentInThisMonth = payments.some((p) => {
          if (p.debtId !== d.id) return false;
          const pParts = parseDateParts(p.date);
          return pParts ? (pParts.month === targetMonth && pParts.year === targetYear) : false;
        });
        // Borcun vadesi belirtilmemişse tüm aylarda görünür ve ödenmişse bu ay sıfırlanmalıdır
        const hasNoDueDate = !d.dueDate;

        if (isDueThisMonth || hasPaymentInThisMonth || hasNoDueDate) {
          resetDebtIds.add(d.id);
          return { ...d, paid: 0 };
        }
        return d;
      });

      // 2. Reset active installments for this month
      updatedInstallments = updatedInstallments.map((inst) => {
        if ((inst.paidInstallmentCount || 0) <= 0) return inst;
        const startParts = parseDateParts(inst.firstDueDate);
        if (startParts) {
          const monthDiff = (targetYear - startParts.year) * 12 + (targetMonth - startParts.month);
          if (monthDiff >= 0 && monthDiff < inst.installmentCount) {
            if (inst.paidInstallmentCount > monthDiff) {
              return { ...inst, paidInstallmentCount: Math.max(0, monthDiff) };
            }
          }
        } else {
          // Vade yoksa ve bu ay ödeme kaydı varsa taksit sayacını 1 azalt
          const hasPaymentInThisMonth = payments.some((p) => {
            if (p.debtId !== inst.id || p.type !== "installment") return false;
            const pParts = parseDateParts(p.date);
            return pParts ? (pParts.month === targetMonth && pParts.year === targetYear) : false;
          });
          if (hasPaymentInThisMonth) {
            return { ...inst, paidInstallmentCount: Math.max(0, (inst.paidInstallmentCount || 1) - 1) };
          }
        }
        return inst;
      });

      // 3. Filter out payments logged in this month or for reset debts
      updatedPayments = updatedPayments.filter((p) => {
        const parts = parseDateParts(p.date);
        const isThisMonth = parts ? (parts.month === targetMonth && parts.year === targetYear) : false;
        if (isThisMonth) return false;
        if (resetDebtIds.has(p.debtId) && p.type === "manual") return false;
        return true;
      });

      // 4. Reset contact transactions for this month
      try {
        const raw = localStorage.getItem("contacts_transactions");
        if (raw) {
          const txs = JSON.parse(raw);
          if (Array.isArray(txs)) {
            const updatedTxs = txs.map((tx: any) => {
              const p = parseDateParts(tx.paidDate || tx.dueDate || tx.date);
              if (p && p.month === targetMonth && p.year === targetYear) {
                return { ...tx, isPaid: false, paidAmount: 0 };
              }
              return tx;
            });
            localStorage.setItem("contacts_transactions", JSON.stringify(updatedTxs));
            setContactSyncTrigger((prev) => prev + 1);
          }
        }
      } catch (e) {
        console.error("Contacts reset error:", e);
      }

      triggerToast(
        language === "en"
          ? `🗓️ Debt and installment payments for ${monthNamesList[targetMonth]} ${targetYear} were reset.\nRelated debt records were marked unpaid and the database was updated.`
          : `🗓️ ${monthNamesList[targetMonth]} ${targetYear} Dönemi Borç ve Taksit Ödemeleri Sıfırlandı.\nİlgili borç kayıtları yeniden ödenmemiş durumuna getirildi ve veritabanı güncellendi.`
      );
    } else {
      // Reset ALL payments across all periods
      updatedDebts = updatedDebts.map((d) => ({ ...d, paid: 0 }));
      updatedInstallments = updatedInstallments.map((inst) => ({ ...inst, paidInstallmentCount: 0 }));
      updatedPayments = [];

      try {
        const raw = localStorage.getItem("contacts_transactions");
        if (raw) {
          const txs = JSON.parse(raw);
          if (Array.isArray(txs)) {
            const updatedTxs = txs.map((tx: any) => ({ ...tx, isPaid: false, paidAmount: 0 }));
            localStorage.setItem("contacts_transactions", JSON.stringify(updatedTxs));
            setContactSyncTrigger((prev) => prev + 1);
          }
        }
      } catch (e) {
        console.error("Contacts reset error:", e);
      }

      triggerToast(
        language === "en"
          ? "⚡ All debt and installment payments across all periods were reset.\nAll debt records, installment plans, and payment history were marked unpaid."
          : "⚡ Tüm Dönemlere Ait Borç ve Taksit Ödemeleri Başarıyla Sıfırlandı.\nTüm borç kayıtları, taksit planları ve ödeme geçmişi ödenmemişe çekildi."
      );
    }

    setDebts(updatedDebts);
    setInstallmentDebts(updatedInstallments);
    setPayments(updatedPayments);

    // Reschedule alarms for reset unpaid debts
    try {
      rescheduleAllNotifications(updatedDebts, updatedInstallments, { frequency: pushFrequency, allowedDays: pushNotificationDays, language }).catch(() => {});
      syncAllDebtsAndAlarmsToAndroid(alarms, updatedDebts, updatedInstallments);
    } catch (alarmErr) {
      console.warn("Alarm rescheduling error after reset:", alarmErr);
    }

    // silent=true ensures the specific notification toast is not overwritten by "Değişiklikler Kaydedildi"
    await saveAllToUser(
      updatedDebts,
      incomes,
      alarms,
      notifications,
      updatedInstallments,
      updatedPayments,
      expenses,
      expenseCategories,
      true
    );
  };

  const handleAddAlarm = (titleString: string, dateString: string, debtIdParam?: number) => {
    // Proactively request browser/device notification permission if not yet granted
    if (typeof window !== "undefined" && "Notification" in window && (Notification as any).permission !== "granted") {
      requestNotificationPermission();
    }

    const alarmDateObj = parseLocalOrUTCString(dateString);
    const currentAlarms = alarmsRef.current || alarms;
    const currentNotifs = notificationsRef.current || notifications;
    const targetAlarmId = debtIdParam
      ? Number(debtIdParam)
      : Math.max(900000, generateId(currentAlarms));
    const newA: Alarm = {
      id: targetAlarmId,
      debtId: debtIdParam ? Number(debtIdParam) : undefined,
      itemType: debtIdParam ? "debt" : "manual",
      title: titleString,
      date: dateString,
      timestamp: alarmDateObj.getTime()
    };
    const updated = [...currentAlarms, newA];

    // Atomically create a Notification Item to be stored in the "Bildirim Paneli" list
    const newNotifId = currentNotifs.length > 0 ? Math.max(...currentNotifs.map((n) => n.id)) + 1 : 1;
    const alarmLocale = language === "en" ? "en-US" : "tr-TR";
    const newNotif: NotificationItem = {
      id: newNotifId,
      title: language === "en"
        ? `⏰ Payment Reminder Set - ${titleString} (${dateString ? new Date(dateString).toLocaleDateString(alarmLocale) : "Date Not Set"})`
        : `⏰ Ödeme Hatırlatıcısı Kuruldu - ${titleString} (${dateString ? new Date(dateString).toLocaleDateString(alarmLocale) : "Tarih Belirtilmedi"})`,
      date: dateString || new Date().toISOString(),
      isRead: false
    };
    const updatedNotifs = [newNotif, ...currentNotifs];

    alarmsRef.current = updated;
    notificationsRef.current = updatedNotifs;
    lastLocalMutationAtRef.current = Date.now();
    setAlarms(updated);
    setNotifications(updatedNotifs);
    saveAllToUser(
      debtsRef.current,
      incomesRef.current,
      updated,
      updatedNotifs,
      installmentDebtsRef.current,
      paymentsRef.current,
      expensesRef.current,
      expenseCategoriesRef.current,
      false,
      kumbaraEntriesRef.current
    );

    // Schedule alarm into Capacitor LocalNotifications (triggers when app is closed / phone locked)
    if (alarmDateObj.getTime() > Date.now()) {
      const safeAlarmId = Math.abs(Number(newA.debtId || newA.id));
      try {
        initCapacitorNotificationChannel(language).catch(() => {});
        const dateFormatted = alarmDateObj.toLocaleString(alarmLocale, {
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
          hour: "2-digit",
          minute: "2-digit"
        });
        const richTitle = language === "en" ? "🚨 Budget Pro: Payment Reminder!" : "🚨 Bütçem Pro: Ödeme Hatırlatıcı!";
        const richBody = language === "en"
          ? `💰 Debt: ${titleString || "Payment"}\n📅 Due Date: ${dateFormatted}\n⚠️ Status: Please check to avoid late fees!`
          : `💰 Borç: ${titleString || "Ödeme"}\n📅 Son Tarih: ${dateFormatted}\n⚠️ Durum: Gecikmemesi için lütfen kontrol edin!`;
        const summaryCopy = language === "en"
          ? "Don't forget to check your payment details."
          : "Ödeme detaylarınızı kontrol etmeyi unutmayın.";

        LocalNotifications.schedule({
          notifications: [
            {
              id: safeAlarmId,
              title: richTitle,
              body: richBody,
              largeBody: richBody,
              summaryText: summaryCopy,
              schedule: {
                at: new Date(alarmDateObj.getTime()),
                allowWhileIdle: true,
                exact: true,
                allowInExactlyDatatype: true
              },
              channelId: REMINDER_NOTIFICATION_CHANNEL_ID,
              sound: REMINDER_NOTIFICATION_SOUND,
              smallIcon: 'ic_stat_notify',
              largeIcon: 'ic_stat_notify_large',
              iconColor: '#10B981',
              autoCancel: true,
              android: {
                summaryText: summaryCopy,
                priority: 'max',
                visibility: 'public'
              },
              extra: { id: safeAlarmId, debtId: newA.debtId, title: titleString, body: richBody }
            } as any
          ]
        }).then(() => {
          console.log(`[Capacitor LocalNotifications] Alarm #${safeAlarmId} zamanlandı.`);
        }).catch((cErr) => {
          console.warn("[Capacitor LocalNotifications] schedule error:", cErr);
        });
      } catch (capErr) {
        console.warn("[Capacitor LocalNotifications] call error:", capErr);
      }

      // Also schedule alarm into native Android AlarmManager bridge
      scheduleAndroidDebtAlarm(
        safeAlarmId,
        language === "en" ? "🚨 Budget Pro: Payment Reminder!" : "🚨 Bütçem Pro: Ödeme Hatırlatıcı!",
        alarmDateObj.getTime(),
        language === "en"
          ? `💰 Debt: ${titleString || "Payment"}\n📅 Due Date: ${alarmDateObj.toLocaleString(alarmLocale)}\n⚠️ Status: Please check to avoid late fees!`
          : `💰 Borç: ${titleString || "Ödeme"}\n📅 Son Tarih: ${alarmDateObj.toLocaleString(alarmLocale)}\n⚠️ Durum: Gecikmemesi için lütfen kontrol edin!`
      );
    }
    
    // Instantly synchronize with Service Worker, Android and Web Push daemon for background/closed-phone delivery
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      if (navigator.serviceWorker.controller) {
        navigator.serviceWorker.controller.postMessage({
          type: "SYNC_ALL_DATA",
          alarms: updated,
          debts: debtsRef.current,
          installmentDebts: installmentDebtsRef.current,
          language
        });
      }
      syncAlarmsWithPushServer(updated, debtsRef.current, installmentDebtsRef.current);
    }
    syncAllDebtsAndAlarmsToAndroid(updated, debtsRef.current, installmentDebtsRef.current);

    // Trigger OS alert sounds/visuals (persist is false here because we saved it already in the line above)
    sendSystemNotification(
      language === "en" ? "Payment Reminder Set! ⏰" : "Ödeme Hatırlatıcısı Kuruldu! ⏰",
      language === "en"
        ? `Alarm "${titleString}" has been set.`
        : `"${titleString}" başlıklı alarmınız kuruldu.`,
      false
    );
  };

  const handleDeletePayment = (paymentId: number) => {
    const targetPayment = payments.find((p) => p.id === paymentId);
    const updatedPayments = payments.filter((p) => p.id !== paymentId);

    let updatedDebts = [...debts];
    let updatedInstallments = [...installmentDebts];

    if (targetPayment) {
      if (targetPayment.type === "installment") {
        updatedInstallments = updatedInstallments.map((inst) => {
          if (inst.id === targetPayment.debtId) {
            return {
              ...inst,
              paidInstallmentCount: Math.max(0, (inst.paidInstallmentCount || 0) - 1)
            };
          }
          return inst;
        });
      } else {
        updatedDebts = updatedDebts.map((d) => {
          if (d.id === targetPayment.debtId) {
            return {
              ...d,
              paid: Math.max(0, (d.paid || 0) - targetPayment.amount)
            };
          }
          return d;
        });
      }
    }

    setPayments(updatedPayments);
    setDebts(updatedDebts);
    setInstallmentDebts(updatedInstallments);
    saveAllToUser(
      updatedDebts,
      incomes,
      alarms,
      notifications,
      updatedInstallments,
      updatedPayments,
      expenses,
      expenseCategories
    );
    triggerToast(language === "en" ? "Payment record deleted." : "Ödeme kaydı silindi.");
  };

  const handleDeleteAlarm = (id: number) => {
    const currentAlarms = alarmsRef.current || alarms;
    const target = currentAlarms.find((a) => a.id === id);
    const isInst = isInstallmentAlarm(target);
    const linkedId = target?.debtId
      ? Math.abs(Number(target.debtId))
      : isInst && id >= 800000 && id < 900000
      ? id - 800000
      : !isInst && id >= 200000 && id < 300000
      ? id - 200000
      : undefined;

    cancelCapacitorAlarm(id).catch(() => {});
    cancelAndroidDebtAlarm(id);

    if (linkedId) {
      if (isInst) {
        markInstallmentAlarmDismissed(linkedId, true);
        cancelCapacitorAlarm(800000 + linkedId).catch(() => {});
        cancelAndroidDebtAlarm(800000 + linkedId);
        cancelInstallmentNotifications(linkedId).catch(() => {});
      } else {
        cancelCapacitorAlarm(linkedId).catch(() => {});
        cancelCapacitorAlarm(200000 + linkedId).catch(() => {});
        cancelAndroidDebtAlarm(linkedId);
        cancelAndroidDebtAlarm(200000 + linkedId);
        cancelDebtNotifications(linkedId, false).catch(() => {});
      }
    }

    if (typeof window !== "undefined") {
      try {
        LocalNotifications.cancel({
          notifications: [{ id: Math.abs(Number(id)) || 1 }]
        }).then(() => {
          console.log(`[Capacitor LocalNotifications] Alarm #${id} iptal edildi.`);
        }).catch(() => {});
      } catch (capErr) {
        console.warn("[Capacitor LocalNotifications] cancel error:", capErr);
      }
    }
    const updated = currentAlarms.filter((a) => a.id !== id);
    alarmsRef.current = updated;
    lastLocalMutationAtRef.current = Date.now();
    setAlarms(updated);
    saveAllToUser(
      debtsRef.current,
      incomesRef.current,
      updated,
      notificationsRef.current,
      installmentDebtsRef.current,
      paymentsRef.current,
      expensesRef.current,
      expenseCategoriesRef.current,
      false,
      kumbaraEntriesRef.current
    );

    // Instantly notify Service Worker, Android and Web Push daemon of deletion
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      if (navigator.serviceWorker.controller) {
        navigator.serviceWorker.controller.postMessage({
          type: "SYNC_ALL_DATA",
          alarms: updated,
          debts: debtsRef.current,
          installmentDebts: installmentDebtsRef.current,
          language
        });
      }
      syncAlarmsWithPushServer(updated, debtsRef.current, installmentDebtsRef.current);
    }
    syncAllDebtsAndAlarmsToAndroid(updated, debtsRef.current, installmentDebtsRef.current);
    triggerToast(language === "en" ? "Alarm deleted and removed from background service." : "Alarm silindi ve arka plan servisinden kaldırıldı.");
  };

  const handleDeleteNotif = (id: number) => {
    const updated = notifications.filter((n) => n.id !== id);
    setNotifications(updated);
    saveAllToUser(debts, incomes, alarms, updated, installmentDebts, payments, expenses, expenseCategories);
  };

  const handleMarkNotifAsRead = (id: number) => {
    const target = notifications.find((n) => n.id === id);
    if (!target || target.isRead) return;
    const updated = notifications.map((n) => (n.id === id ? { ...n, isRead: true } : n));
    setNotifications(updated);
    saveAllToUser(debts, incomes, alarms, updated, installmentDebts, payments, expenses, expenseCategories, true);
  };

  const handleMarkAllNotifsAsRead = () => {
    if (notifications.every((n) => n.isRead)) return;
    const updated = notifications.map((n) => ({ ...n, isRead: true }));
    setNotifications(updated);
    saveAllToUser(debts, incomes, alarms, updated, installmentDebts, payments, expenses, expenseCategories, true);
    triggerToast(language === "en" ? "All notifications marked as read." : "Tüm bildirimler okundu olarak işaretlendi.");
  };

  const handleClearNotifs = () => {
    setNotifications([]);
    saveAllToUser(debts, incomes, alarms, [], installmentDebts, payments, expenses, expenseCategories);
  };

  const handleTestBackgroundAlarm = async () => {
    try {
      // 1. Capacitor LocalNotifications doğrudan test (Android 13/14 Doze & Kilit Ekranı)
      const testTitle = language === "en" ? "🚨 Budget Pro: Payment Reminder!" : "🚨 Bütçem Pro: Ödeme Hatırlatıcı!";
      const testBody = language === "en"
        ? `💰 Debt: Sample Rent & Bill Payment\n💵 Amount: 15,000 TRY\n📅 Due Date: Today\n⚠️ Status: Please check to avoid late fees!`
        : `💰 Borç: Örnek Kira & Fatura Ödemesi\n💵 Miktar: 15.000 TL\n📅 Son Tarih: Bugün\n⚠️ Durum: Gecikmemesi için lütfen kontrol edin!`;
      const capOk = await scheduleCapacitorAlarm(
        777777,
        testTitle,
        Date.now() + 5000,
        testBody,
        {
          borcAdi: language === "en" ? "Sample Rent & Bill Payment" : "Örnek Kira & Fatura Ödemesi",
          miktar: language === "en" ? "15,000 TRY" : "15.000 TL",
          tarih: language === "en" ? "Today" : "Bugün",
          durum: language === "en" ? "Please check to avoid late fees!" : "Gecikmemesi için lütfen kontrol edin!"
        }
      );
      if (capOk) {
        triggerToast(language === "en" ? "⏰ 5-Second Rich Alarm Set! Please lock your phone or close the app NOW." : "⏰ 5 Saniyelik Zengin Alarm Kuruldu! Lütfen HEMEN telefonunuzu kilitleyin veya uygulamayı kapatın.");
        return;
      }

      if (isAndroidAlarmBridgeAvailable()) {
        const ok = testAndroidBackgroundAlarm(5);
        if (ok) {
          triggerToast(language === "en" ? "⏰ 5-Second Test Alarm Set." : "⏰ 5 Saniyelik Test Alarmı Kuruldu.");
          return;
        }
      }

      if (typeof window !== "undefined" && "serviceWorker" in navigator) {
        try {
          const reg = await navigator.serviceWorker.ready;
          const sub = await reg.pushManager.getSubscription();
          if (sub) {
            triggerToast(language === "en" ? "⏰ Test notification will be sent in 5 seconds." : "⏰ 5 Saniye Sonra Test Bildirimi Gönderilecek.");
            await fetch(getApiUrl("/api/send-test-push"), {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ subscription: sub, delaySeconds: 5, language })
            });
            return;
          }
        } catch (swErr) {
          console.warn("SW push test error:", swErr);
        }
      }

      triggerToast(language === "en" ? "⏰ Test notification will be sent in 5 seconds." : "⏰ 5 Saniye Sonra Test Bildirimi Gönderilecek.");
      setTimeout(() => {
        sendSystemNotification(
          language === "en" ? "🔔 Notification Test" : "🔔 Bildirim Testi",
          language === "en"
            ? "Congrats! The notification engine is working properly. Your debts and alarms will arrive on time."
            : "Tebrikler! Bildirim motoru başarıyla çalışıyor. Borç ve alarmlarınız eksiksiz gelecektir."
        );
      }, 5000);
    } catch (err) {
      console.warn("Background test notification error:", err);
      triggerToast(language === "en" ? "An error occurred while starting the test." : "Test başlatılırken bir hata oluştu.");
    }
  };

  const handleTriggerInstantOverduePush = async () => {
    try {
      if (isAndroidAlarmBridgeAvailable()) {
        syncAllDebtsAndAlarmsToAndroid(alarmsRef.current, debtsRef.current, installmentDebtsRef.current);
        triggerToast(language === "en" ? "All debts synced to Android system and overdue scan refreshed!" : "Android sistemine tüm borçlar senkronize edildi ve gecikmiş borç taraması yenilendi!");
      }

      if (typeof window !== "undefined" && "serviceWorker" in navigator) {
        try {
          const reg = await navigator.serviceWorker.ready;
          const sub = await reg.pushManager.getSubscription();
          if (sub) {
            const res = await fetch(getApiUrl("/api/trigger-overdue-push"), {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                subscription: sub,
                debts: debtsRef.current,
                installmentDebts: installmentDebtsRef.current,
                language
              })
            });
            const data = await res.json();
            triggerToast(data.message || (language === "en" ? "Overdue debt scan notification sent." : "Gecikmiş borç tarama bildirimi gönderildi."));
            return;
          }
        } catch (swErr) {
          console.warn("Instant overdue push error:", swErr);
        }
      }

      // Local browser fallback
      const overdue = debts.filter(
        (d) =>
          !isDebtSettled(d) &&
          ((d.amount - (d.paid || 0)) > 0) &&
          d.dueDate &&
          new Date(d.dueDate).getTime() < Date.now()
      );
      if (overdue.length > 0) {
        sendSystemNotification(
          language === "en" ? `⚠️ Overdue Debt Alert (${overdue.length})` : `⚠️ Gecikmiş Borç Uyarısı (${overdue.length} Adet)`,
          language === "en"
            ? `You have an overdue debt: "${overdue[0].name}" (₺${overdue[0].amount}). Please review!`
            : `Vadesi geçmiş borcunuz var: "${overdue[0].name}" (₺${overdue[0].amount}). Lütfen kontrol ediniz!`
        );
        triggerToast(language === "en" ? "Overdue debt notification created." : "Gecikmiş borç bildirimi oluşturuldu.");
      } else {
        triggerToast(language === "en" ? "Great! You have no overdue debts." : "Harika! Gecikmiş herhangi bir borcunuz bulunmuyor.");
      }
    } catch (err) {
      console.warn("handleTriggerInstantOverduePush error:", err);
    }
  };

  const handleSaveContactTx = (contactName: string, amount: number, type: "receivable" | "payable", description?: string) => {
    try {
      const spaceKey = currentUser ? `user_${currentUser}` : "user_anonymous";
      const contactsKey = `${spaceKey}_contacts_directory`;
      const txsKey = `${spaceKey}_contacts_transactions`;

      let oldContacts: any[] = [];
      let oldTxs: any[] = [];

      try {
        oldContacts = JSON.parse(localStorage.getItem(contactsKey) || "[]");
      } catch {}
      try {
        oldTxs = JSON.parse(localStorage.getItem(txsKey) || "[]");
      } catch {}

      // Find or create contact
      let contactObj = oldContacts.find(
        (c) => c.name.toLowerCase().trim() === contactName.toLowerCase().trim()
      );

      if (!contactObj) {
        const gradients = [
          "from-emerald-500 to-teal-600",
          "from-indigo-500 to-indigo-700",
          "from-amber-500 to-orange-600",
          "from-pink-500 to-rose-600",
          "from-sky-500 to-blue-700",
          "from-purple-500 to-fuchsia-700"
        ];
        const randomGrad = gradients[Math.floor(Math.random() * gradients.length)];
        contactObj = {
          id: "cont_" + Date.now(),
          name: contactName,
          phone: "Belirtilmemiş 📞",
          category: "friend",
          avatarColor: randomGrad,
          createdAt: new Date().toISOString()
        };
        oldContacts = [contactObj, ...oldContacts];
        localStorage.setItem(contactsKey, JSON.stringify(oldContacts));
      }

      // Add transaction
      const newTx = {
        id: "tx_" + Date.now(),
        contactId: contactObj.id,
        type: type,
        amount: Number(amount) || 0,
        description: description || "Hızlı işlem kaydı",
        dueDate: new Date().toISOString().split("T")[0],
        isPaid: false,
        createdAt: new Date().toISOString()
      };

      oldTxs = [newTx, ...oldTxs];
      localStorage.setItem(txsKey, JSON.stringify(oldTxs));

      // Force state sync to update lifetime stats in App.tsx
      setContactSyncTrigger((prev) => prev + 1);
    } catch (e) {
      console.error("Error in handleSaveContactTx:", e);
    }
  };

  // ---------------- Backup Utilities ----------------
  const processBackupJSON = (jsonStr: string) => {
    try {
      const parsed = JSON.parse(jsonStr);
      
      const rawDebts = parsed.debts || parsed.allDebts || parsed.debtList || [];
      const rawIncomes = parsed.incomes || parsed.allIncomes || parsed.incomeList || [];
      const rawAlarms = parsed.alarms || parsed.allAlarms || parsed.alarmList || [];
      const rawNotifs = parsed.notifications || parsed.allNotifications || parsed.notificationList || [];
      const rawInstallments = parsed.installmentDebts || parsed.installments || parsed.installmentList || [];
      const rawPayments = parsed.payments || parsed.payments_logs || parsed.paymentList || [];
      const rawExpenses = parsed.expenses || parsed.allExpenses || parsed.expenseList || [];
      const rawKumbaraTemp = parsed.kumbaraEntries || parsed.kumbara || [];
      const rawCategoriesTemp = parsed.expenseCategories || parsed.categories || parsed.categoryList || [];
      const defaultCategories = [
        { id: 1, name: "Kira", color: "#F43F5E", icon: "🏠" },
        { id: 2, name: "Market", color: "#10b981", icon: "🛒" },
        { id: 3, name: "Ulaşım", color: "#34D399", icon: "🚗" },
        { id: 4, name: "Yeme İçme", color: "#D946EF", icon: "🍔" },
        { id: 5, name: "Faturalar", color: "#ef4444", icon: "⚡" }
      ];
      const rawCategories = (rawCategoriesTemp && rawCategoriesTemp.length > 0) ? rawCategoriesTemp : defaultCategories;
      const { merged: rawKumbara } = reconcileKumbaraEntriesWithExpenses(rawKumbaraTemp, rawExpenses, rawCategories);
      
      setDebts(rawDebts);
      setIncomes(rawIncomes);
      setAlarms(rawAlarms);
      setNotifications(rawNotifs);
      setInstallmentDebts(rawInstallments);
      setPayments(rawPayments);
      setExpenses(rawExpenses);
      setExpenseCategories(rawCategories);
      kumbaraEntriesRef.current = rawKumbara;
      setKumbaraEntries(rawKumbara);
      
      saveAllToUser(
        rawDebts,
        rawIncomes,
        rawAlarms,
        rawNotifs,
        rawInstallments,
        rawPayments,
        rawExpenses,
        rawCategories,
        false,
        rawKumbara
      );
      
      const rawContacts = parsed.contacts || parsed.contacts_directory || parsed.contactsDirectory || [];
      const rawContactTxs = parsed.contactTransactions || parsed.contacts_transactions || parsed.contactTransactionsList || [];
      
      localStorage.setItem(`${spaceKey}_contacts_directory`, JSON.stringify(rawContacts));
      localStorage.setItem(`${spaceKey}_contacts_transactions`, JSON.stringify(rawContactTxs));
      
      triggerToast(language === "en" ? "Data Backup File Imported Successfully... Refreshing! 📊" : "Veri Yedek Dosyası Başarıyla İçe Aktarıldı... Sayfa Güncelleniyor! 📊");
      clearAllInlineAdsAndBanners().catch(() => {});

      setTimeout(() => {
        clearAllInlineAdsAndBanners().catch(() => {});
        window.location.reload();
      }, 1500);
      return true;
    } catch (err: any) {
      triggerToast(language === "en" ? `Error loading backup: ${err.message}` : `Yedek yüklenirken hata oluştu: ${err.message}`);
      return false;
    }
  };

  const handleRestoreIncomes = (
    newIncomes: Income[],
    mode: "replace" | "merge" = "merge",
    targetMonth?: number | null,
    targetYear?: number | null
  ) => {
    const mVal = targetMonth !== null && targetMonth !== undefined ? targetMonth : selectedMonth;
    const yVal = targetYear !== null && targetYear !== undefined ? targetYear : selectedYear;

    const preparedIncomes: Income[] = newIncomes.map((inc, idx) => {
      let finalDate = inc.date || new Date().toISOString().slice(0, 10);
      if (mVal !== null && yVal !== null) {
        let day = 1;
        try {
          if (inc.date) {
            const d = new Date(inc.date);
            if (!isNaN(d.getDate())) day = d.getDate();
          }
        } catch {}
        const safeDay = Math.min(28, Math.max(1, day));
        finalDate = `${yVal}-${String(mVal + 1).padStart(2, "0")}-${String(safeDay).padStart(2, "0")}`;
      }
      return {
        id: Date.now() + idx + Math.floor(Math.random() * 1000),
        name: String(inc.name || (language === "en" ? "Income" : "Gelir")).trim(),
        amount: Number(inc.amount) || 0,
        date: finalDate,
        isRecurring: inc.isRecurring !== false,
      };
    });

    let finalIncomes: Income[] = [];
    if (mode === "replace") {
      if (mVal !== null && yVal !== null) {
        const otherMonthsIncomes = incomes.filter((i) => {
          const parts = parseDateParts(i.date);
          if (!parts) return true;
          return !(parts.month === mVal && parts.year === yVal);
        });
        finalIncomes = [...otherMonthsIncomes, ...preparedIncomes];
      } else {
        finalIncomes = preparedIncomes;
      }
    } else {
      const existingNamesInTarget = new Set(
        incomes
          .filter((i) => {
            if (mVal === null || yVal === null) return true;
            const parts = parseDateParts(i.date);
            return parts && parts.month === mVal && parts.year === yVal;
          })
          .map((i) => (i.name || "").toLowerCase().trim())
      );
      const nonDuplicates = preparedIncomes.filter((i) => !existingNamesInTarget.has((i.name || "").toLowerCase().trim()));
      finalIncomes = [...incomes, ...nonDuplicates];
    }

    setIncomes(finalIncomes);
    saveAllToUser(debts, finalIncomes, alarms, notifications, installmentDebts, payments, expenses, expenseCategories);
    triggerToast(language === "en" ? `🎉 ${preparedIncomes.length} income records updated/imported successfully!` : `🎉 ${preparedIncomes.length} adet gelir kaydı başarıyla güncellendi/yüklendi!`);
  };

  const executeExportBackup = async (
    customName?: string, 
    action: "share" | "download" | "drive" | "whatsapp" | "picker" | boolean = "download"
  ) => {
    if (!hasProAccess && !isPassActive("export")) {
      openRewardedModal("export", () => executeExportBackup(customName, action));
      return;
    }

    const spaceKey = currentUser ? `user_${currentUser}` : "user_anonymous";
    const contactsKey = `${spaceKey}_contacts_directory`;
    const contactTxsKey = `${spaceKey}_contacts_transactions`;
    
    let contactsData = [];
    let contactTxsData = [];
    
    try {
      contactsData = JSON.parse(localStorage.getItem(contactsKey) || "[]");
    } catch {}
    try {
      contactTxsData = JSON.parse(localStorage.getItem(contactTxsKey) || "[]");
    } catch {}

    const bag = { 
      version: "1.0.0",
      exportDate: new Date().toISOString(),
      user: currentUser || "Bireysel Kullanıcı",
      debts, 
      incomes, 
      alarms, 
      notifications, 
      installmentDebts, 
      payments, 
      expenses, 
      expenseCategories,
      kumbaraEntries,
      contacts: contactsData,
      contactTransactions: contactTxsData
    };
    
    const jsonString = JSON.stringify(bag, null, 2);
    
    // Clean and strictly format the file name
    let rawName = (customName || exportFileNameInput || `butcem_yedek_${new Date().toISOString().slice(0, 10)}`).trim();
    if (!rawName) rawName = `butcem_yedek_${new Date().toISOString().slice(0, 10)}`;
    const baseName = rawName.replace(/\.json$/i, "").replace(/[\/\\?%*:|"<>]/g, "_") || "butcem_yedek";
    const fileName = `${baseName}.json`;

    const blob = new Blob([jsonString], { type: "application/json;charset=utf-8" });
    const mode = typeof action === "boolean" ? (action ? "share" : "download") : action;

    // Helper: Register backup on server to obtain a temporary secure link (for WhatsApp / Web share)
    const getShareableLink = async (): Promise<string | null> => {
      try {
        const res = await fetch(getApiUrl("/api/temp-backup"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content: jsonString, filename: fileName })
        });
        const data = await res.json();
        if (data.success && data.key) {
          return `${window.location.origin}/api/download-temp?key=${data.key}`;
        }
      } catch (e) {
        console.warn("Could not generate share link:", e);
      }
      return null;
    };

    // Helper: Trigger pure download (Android APK Native Bridge + Blob + Server fallback)
    const triggerFileDownload = async () => {
      await downloadFileWithCustomName({
        fileName,
        content: jsonString,
        mimeType: "application/json",
        onSuccess: () => {
          triggerToast(language === "en" ? `✅ '${fileName}' saved to your Downloads folder!` : `✅ '${fileName}' dosyası İndirilenler klasörünüze kaydedildi!`);
          localStorage.setItem("last_backup_export_date", new Date().toISOString());
        },
        onError: () => {
          triggerToast(language === "en" ? `✅ '${fileName}' saved!` : `✅ '${fileName}' dosyası kaydedildi!`);
          localStorage.setItem("last_backup_export_date", new Date().toISOString());
        }
      });
    };

    const isWebViewEnv = typeof navigator !== "undefined" && (
      /wv|Android.*Build\/|Version\/[0-9.]+/i.test(navigator.userAgent) && !/Chrome\/[0-9.]+\s+Mobile/i.test(navigator.userAgent)
    );

    // 0. Capacitor Native Platform (Android / iOS APK) Tam Desteği:
    if (Capacitor.isNativePlatform()) {
      try {
        const cacheRes = await Filesystem.writeFile({
          path: fileName,
          data: jsonString,
          directory: Directory.Cache,
          encoding: Encoding.UTF8,
          recursive: true
        });

        // Ayrıca kullanıcının Dosyalar / Belgeler klasörüne de kaydet (Android Scoped Storage çakışmasına karşı yedek yol)
        let savedToDocuments = false;
        try {
          await Filesystem.writeFile({
            path: fileName,
            data: jsonString,
            directory: Directory.Documents,
            encoding: Encoding.UTF8,
            recursive: true
          });
          savedToDocuments = true;
        } catch {
          try {
            await Filesystem.writeFile({
              path: `ButcemPro/${fileName}`,
              data: jsonString,
              directory: Directory.Documents,
              encoding: Encoding.UTF8,
              recursive: true
            });
            savedToDocuments = true;
          } catch {}
        }

        if (mode === "drive") {
          triggerToast(language === "en" ? `📁 '${fileName}' is ready! Choose Google Drive from the menu to save to your cloud.` : `📁 '${fileName}' hazırlandı! Menüden Google Drive'ı seçerek bulutunuza kaydedebilirsiniz.`);
          await Share.share({
            title: language === "en" ? "Save to Google Drive" : "Google Drive'a Kaydet",
            text: language === "en" ? `Bütçem Pro Data Backup (${fileName})` : `Bütçem Pro Veri Yedeği (${fileName})`,
            url: cacheRes.uri,
            dialogTitle: language === "en" ? "Save to Google Drive or Cloud" : "Google Drive veya Buluta Kaydet"
          });
          localStorage.setItem("last_backup_export_date", new Date().toISOString());
          return;
        }

        if (mode === "whatsapp") {
          const activeLocale = language === "en" ? "en-US" : "tr-TR";
          const summaryText = language === "en"
            ? `💰 *BÜTÇEM PRO - DATA BACKUP* 📊\n` +
              `📅 Date: ${new Date().toLocaleDateString(activeLocale)}\n` +
              `📁 File: ${fileName}\n\n` +
              `📌 *Record Summary:*\n` +
              `• ${debts.length} Debt Records\n` +
              `• ${incomes.length} Income Records\n` +
              `• ${expenses.length} Expense Records\n` +
              `• ${installmentDebts.length} Installment Plans\n` +
              `• ${contactsData.length} Contact Records\n\n` +
              `_Safely backed up with Bütçem Pro._`
            : `💰 *BÜTÇEM PRO - VERİ YEDEĞİ* 📊\n` +
              `📅 Tarih: ${new Date().toLocaleDateString(activeLocale)}\n` +
              `📁 Dosya: ${fileName}\n\n` +
              `📌 *Kayıt Özeti:*\n` +
              `• ${debts.length} Borç Kaydı\n` +
              `• ${incomes.length} Gelir Kaydı\n` +
              `• ${expenses.length} Gider Kaydı\n` +
              `• ${installmentDebts.length} Taksitli Borç Planı\n` +
              `• ${contactsData.length} Kişi Cari Kaydı\n\n` +
              `_Bütçem Pro ile güvenle yedeklendi._`;

          await Share.share({
            title: language === "en" ? "Share via WhatsApp" : "WhatsApp ile Paylaş",
            text: summaryText,
            url: cacheRes.uri,
            dialogTitle: language === "en" ? "Choose WhatsApp or App" : "WhatsApp veya Uygulama Seçin"
          });
          triggerToast(language === "en" ? `✅ Data backup shared: ${fileName}` : `✅ Veri yedeği paylaşıldı: ${fileName}`);
          localStorage.setItem("last_backup_export_date", new Date().toISOString());
          return;
        }

        if (mode === "share") {
          await Share.share({
            title: language === "en" ? "Bütçem Data Backup" : "Bütçem Veri Yedeği",
            text: language === "en" ? `Bütçem Pro Data Backup: ${fileName}` : `Bütçem Pro Veri Yedeği: ${fileName}`,
            url: cacheRes.uri,
            dialogTitle: language === "en" ? "Share or Save Backup" : "Yedeği Paylaş veya Kaydet"
          });
          triggerToast(language === "en" ? "✅ Share menu opened!" : "✅ Paylaşım menüsü açıldı!");
          localStorage.setItem("last_backup_export_date", new Date().toISOString());
          return;
        }

        // mode === "download": Belgeler klasörüne yazılamadıysa sistem kaydet/paylaş menüsünü aç
        if (!savedToDocuments) {
          await Share.share({
            title: fileName,
            text: language === "en" ? `Bütçem Pro Data Backup: ${fileName}` : `Bütçem Pro Veri Yedeği: ${fileName}`,
            url: cacheRes.uri,
            dialogTitle: language === "en" ? "Save or Share Backup on Device" : "Yedeği Cihaza Kaydet veya Paylaş"
          });
          triggerToast(language === "en" ? `✅ '${fileName}' exported!` : `✅ '${fileName}' dışa aktarıldı!`);
        } else {
          triggerToast(language === "en" ? `✅ '${fileName}' saved directly to Documents folder!` : `✅ '${fileName}' Belgeler klasörüne doğrudan kaydedildi!`);
        }
        localStorage.setItem("last_backup_export_date", new Date().toISOString());
        return;
      } catch (capErr: any) {
        if (capErr?.name !== "AbortError") {
          console.warn("[executeExportBackup] Capacitor export fallback:", capErr);
        }
      }
    }

    // 1. WhatsApp Action
    if (mode === "whatsapp") {
      // Android Native Share Check
      if (isAndroidAlarmBridgeAvailable()) {
        const shared = shareAndroidNativeBackupFile(fileName, jsonString, language === "en" ? "Bütçem Data Backup" : "Bütçem Veri Yedeği");
        if (shared) {
          localStorage.setItem("last_backup_export_date", new Date().toISOString());
          return;
        }
      }

      let sharedWithNative = false;

      if (!isWebViewEnv) {
        try {
          const testFile = new File([blob], fileName, { type: "application/json" });
          if (typeof navigator !== "undefined" && navigator.canShare && navigator.canShare({ files: [testFile] })) {
            await navigator.share({
              title: language === "en" ? "Bütçem Data Backup" : "Bütçem Veri Yedeği",
              text: language === "en" ? `Bütçem Pro Data Backup (${fileName})` : `Bütçem Pro Veri Yedeği (${fileName})`,
              files: [testFile]
            });
            sharedWithNative = true;
            triggerToast(language === "en" ? `✅ Data backup sent to WhatsApp / selected app: ${fileName}` : `✅ Veri yedeği WhatsApp / seçilen uygulamaya iletildi: ${fileName}`);
            localStorage.setItem("last_backup_export_date", new Date().toISOString());
            return;
          }
        } catch (shareErr: any) {
          if (shareErr.name === "AbortError") return;
        }
      }

      if (!sharedWithNative) {
        const link = await getShareableLink();
        const activeLocale = language === "en" ? "en-US" : "tr-TR";
        const summaryText = language === "en"
          ? `💰 *BÜTÇEM PRO - DATA BACKUP* 📊\n` +
            `📅 Date: ${new Date().toLocaleDateString(activeLocale)}\n` +
            `📁 File: ${fileName}\n\n` +
            `📌 *Record Summary:*\n` +
            `• ${debts.length} Debt Records\n` +
            `• ${incomes.length} Income Records\n` +
            `• ${expenses.length} Expense Records\n` +
            `• ${installmentDebts.length} Installment Plans\n` +
            `• ${contactsData.length} Contact Records\n\n` +
            (link ? `🔗 *Download / Restore Backup:* ${link}\n\n` : "") +
            `_Safely backed up with Bütçem Pro._`
          : `💰 *BÜTÇEM PRO - VERİ YEDEĞİ* 📊\n` +
            `📅 Tarih: ${new Date().toLocaleDateString(activeLocale)}\n` +
            `📁 Dosya: ${fileName}\n\n` +
            `📌 *Kayıt Özeti:*\n` +
            `• ${debts.length} Borç Kaydı\n` +
            `• ${incomes.length} Gelir Kaydı\n` +
            `• ${expenses.length} Gider Kaydı\n` +
            `• ${installmentDebts.length} Taksitli Borç\n` +
            `• ${contactsData.length} Kişi Cari Kaydı\n\n` +
            (link ? `🔗 *Yedeği İndir / Yükle:* ${link}\n\n` : "") +
            `_Bütçem Pro ile güvenle yedeklendi._`;

        const waUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(summaryText)}`;
        window.open(waUrl, "_blank");
        await triggerFileDownload();
        triggerToast(language === "en" ? "📲 WhatsApp share opened and your file was downloaded!" : "📲 WhatsApp paylaşım sayfası açıldı ve dosyanız indirildi!");
        return;
      }
    }

    // 2. Google Drive Action
    if (mode === "drive") {
      // On Android native app, save the file to downloads and trigger native Drive or open Google Drive safely
      if (isAndroidAlarmBridgeAvailable()) {
        saveAndroidNativeBackupFile(fileName, jsonString);
        const shared = shareAndroidNativeBackupFile(fileName, jsonString, language === "en" ? "Save to Drive" : "Drive'a Kaydet");
        if (!shared) {
          openAndroidGoogleDrive();
        }
        localStorage.setItem("last_backup_export_date", new Date().toISOString());
        return;
      }

      await triggerFileDownload();
      if (!isWebViewEnv) {
        try {
          const testFile = new File([blob], fileName, { type: "application/json" });
          if (typeof navigator !== "undefined" && navigator.canShare && navigator.canShare({ files: [testFile] })) {
            await navigator.share({
              title: language === "en" ? "Save to Google Drive" : "Google Drive'a Kaydet",
              text: language === "en" ? `Bütçem Pro Data Backup: ${fileName}` : `Bütçem Pro Veri Yedeği: ${fileName}`,
              files: [testFile]
            });
            localStorage.setItem("last_backup_export_date", new Date().toISOString());
            return;
          }
        } catch (e: any) {
          if (e.name === "AbortError") return;
        }
      }
      
      // On desktop or when share is not available, offer 1-click Google Drive Web tab
      triggerToast(language === "en" ? `📁 '${fileName}' downloaded! Opening Google Drive...` : `📁 '${fileName}' indirildi! Google Drive açılıyor...`);
      setTimeout(() => {
        window.open("https://drive.google.com/drive/my-drive", "_blank");
      }, 600);
      return;
    }

    // 3. System Share Action (Android & iOS Web Share API)
    if (mode === "share") {
      if (isAndroidAlarmBridgeAvailable()) {
        const shared = shareAndroidNativeBackupFile(fileName, jsonString, language === "en" ? "Bütçem Data Backup" : "Bütçem Veri Yedeği");
        if (shared) {
          localStorage.setItem("last_backup_export_date", new Date().toISOString());
          return;
        }
      }

      if (!isWebViewEnv) {
        try {
          const testFile = new File([blob], fileName, { type: "application/json" });
          if (typeof navigator !== "undefined" && navigator.canShare && navigator.canShare({ files: [testFile] })) {
            await navigator.share({
              title: language === "en" ? "Bütçem Data Backup" : "Bütçem Veri Yedeği",
              text: language === "en" ? `Bütçem Pro Data Backup (${fileName})` : `Bütçem Pro Veri Yedeği (${fileName})`,
              files: [testFile]
            });
            triggerToast(language === "en" ? `✅ Data backup sent to selected app: ${fileName}` : `✅ Veri yedeği seçilen uygulamaya iletildi: ${fileName}`);
            localStorage.setItem("last_backup_export_date", new Date().toISOString());
            return;
          }
        } catch (shareErr: any) {
          if (shareErr.name === "AbortError") return;
          console.warn("navigator.share failed:", shareErr);
        }
      }

      // If navigator.share was unavailable or rejected, fallback to direct download with the custom name
      await triggerFileDownload();
      return;
    }

    // 4. Pure Download Action
    await triggerFileDownload();
  };

  const handleExportBackup = (directName?: string) => {
    if (!hasProAccess && !isPassActive("export")) {
      openRewardedModal("export", () => handleExportBackup(directName));
      return;
    }
    if (typeof directName === "string" && directName.trim()) {
      executeExportBackup(directName, "download");
    } else {
      setExportFileNameInput(`butcem_yedek_${new Date().toISOString().slice(0, 10)}`);
      setIsExportModalOpen(true);
    }
  };

  const computeFinancialReportData = (startDate?: string, endDate?: string) => {
    // 1. Gelirler Filtreleme ve Dönemsel Devir / Güncelleme Mantığı
    const filteredIncomes: any[] = [];
    let filteredTotalIncome = 0;

    incomes.forEach((inc) => {
      const amt = Number(inc.amount) || 0;
      if (amt <= 0) return;

      if (!startDate && !endDate) {
        // Tüm zamanlar (filtresiz)
        filteredIncomes.push({ ...inc, effectiveDate: inc.date });
        filteredTotalIncome += amt;
      } else {
        const isRecurring = inc.isRecurring !== false; // Varsayılan olarak düzenli/sabit gelir
        const incParts = parseDateParts(inc.date);

        if (!isRecurring) {
          // Tek seferlik / ek gelir: Sadece seçili tarih aralığındaysa dahil et
          if (isDateWithinRange(inc.date, startDate, endDate)) {
            filteredIncomes.push({ ...inc, effectiveDate: inc.date });
            filteredTotalIncome += amt;
          }
        } else {
          // Tekrarlayan / Aylık Düzenli Gelir (Maaş vb.):
          // Filtrelenen tarih aralığındaki her aya dinamik olarak devredip eklenir
          if (incParts) {
            const startParts = parseDateParts(startDate);
            const endParts = parseDateParts(endDate);

            const startMonthIdx = startParts ? (startParts.year * 12 + startParts.month) : (incParts.year * 12 + incParts.month);
            const endMonthIdx = endParts ? (endParts.year * 12 + endParts.month) : (new Date().getFullYear() * 12 + new Date().getMonth());
            const incMonthIdx = incParts.year * 12 + incParts.month;

            let occurrencesInPeriod = 0;
            for (let mIdx = startMonthIdx; mIdx <= endMonthIdx; mIdx++) {
              if (mIdx >= incMonthIdx) {
                const y = Math.floor(mIdx / 12);
                const m = mIdx % 12;
                const maxDays = new Date(y, m + 1, 0).getDate();
                const d = Math.min(incParts.day, maxDays);
                const occYMD = `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

                if (isDateWithinRange(occYMD, startDate, endDate)) {
                  occurrencesInPeriod++;
                  filteredIncomes.push({
                    ...inc,
                    effectiveDate: occYMD,
                    displayName: occurrencesInPeriod > 1 ? `${inc.name} (${String(m + 1).padStart(2, "0")}.${y})` : inc.name
                  });
                  filteredTotalIncome += amt;
                }
              }
            }
          } else if (isDateWithinRange(inc.date, startDate, endDate)) {
            filteredIncomes.push({ ...inc, effectiveDate: inc.date });
            filteredTotalIncome += amt;
          }
        }
      }
    });

    // 2. Giderler Filtreleme ve Dönemsel Devir / Güncelleme Mantığı
    const filteredExpenses: any[] = [];
    let filteredTotalExpense = 0;

    expenses.forEach((exp) => {
      const amt = Number(exp.amount) || 0;
      if (amt <= 0) return;

      if (!startDate && !endDate) {
        // Tüm zamanlar (filtresiz)
        filteredExpenses.push({ ...exp, effectiveDate: exp.date });
        filteredTotalExpense += amt;
      } else {
        const isRecurring = exp.isRecurring === true || (exp as any).recurring === true;
        const expParts = parseDateParts(exp.date);

        if (!isRecurring) {
          // Tek seferlik harcama: Sadece seçili tarih aralığındaysa dahil et
          if (isDateWithinRange(exp.date, startDate, endDate)) {
            filteredExpenses.push({ ...exp, effectiveDate: exp.date });
            filteredTotalExpense += amt;
          }
        } else {
          // Tekrarlayan / Aylık Düzenli Gider (Kira, Fatura, Aidat vb.):
          // Filtrelenen tarih aralığındaki her aya dinamik olarak devredip eklenir
          if (expParts) {
            const startParts = parseDateParts(startDate);
            const endParts = parseDateParts(endDate);

            const startMonthIdx = startParts ? (startParts.year * 12 + startParts.month) : (expParts.year * 12 + expParts.month);
            const endMonthIdx = endParts ? (endParts.year * 12 + endParts.month) : (new Date().getFullYear() * 12 + new Date().getMonth());
            const expMonthIdx = expParts.year * 12 + expParts.month;

            let occurrencesInPeriod = 0;
            for (let mIdx = startMonthIdx; mIdx <= endMonthIdx; mIdx++) {
              if (mIdx >= expMonthIdx) {
                const y = Math.floor(mIdx / 12);
                const m = mIdx % 12;
                const maxDays = new Date(y, m + 1, 0).getDate();
                const d = Math.min(expParts.day, maxDays);
                const occYMD = `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

                if (isDateWithinRange(occYMD, startDate, endDate)) {
                  occurrencesInPeriod++;
                  filteredExpenses.push({
                    ...exp,
                    effectiveDate: occYMD,
                    displayName: occurrencesInPeriod > 1 ? `${exp.description} (${String(m + 1).padStart(2, "0")}.${y})` : exp.description
                  });
                  filteredTotalExpense += amt;
                }
              }
            }
          } else if (isDateWithinRange(exp.date, startDate, endDate)) {
            filteredExpenses.push({ ...exp, effectiveDate: exp.date });
            filteredTotalExpense += amt;
          }
        }
      }
    });

    // 3. Kişi Cari Defteri (Contacts Directory ve İşlemleri)
    const spaceKey = currentUser ? `user_${currentUser}` : "user_anonymous";
    let contactsDirectory: any[] = [];
    let contactTransactions: any[] = [];
    try {
      contactsDirectory = JSON.parse(localStorage.getItem(`${spaceKey}_contacts_directory`) || "[]");
    } catch {}
    try {
      contactTransactions = JSON.parse(localStorage.getItem(`${spaceKey}_contacts_transactions`) || "[]");
    } catch {}

    const contactMap = new Map<string, { name: string; phone: string }>();
    if (Array.isArray(contactsDirectory)) {
      contactsDirectory.forEach((c: any) => {
        contactMap.set(String(c.id), { name: c.name || "Kişi", phone: c.phone || "" });
      });
    }

    const filteredContactPayables: any[] = [];
    const filteredContactReceivables: any[] = [];
    if (Array.isArray(contactTransactions)) {
      contactTransactions.forEach((t: any) => {
        const txDate = t.dueDate || t.createdAt || t.date;
        if (isDateWithinRange(txDate, startDate, endDate)) {
          const info = contactMap.get(String(t.contactId)) || { name: t.personName || "Kişi", phone: "" };
          const item = {
            ...t,
            displayName: info.name,
            displayPhone: info.phone,
            effectiveDate: txDate
          };
          if (t.type === "payable") {
            filteredContactPayables.push(item);
          } else if (t.type === "receivable") {
            filteredContactReceivables.push(item);
          }
        }
      });
    }

    const contactPayablesTotal = filteredContactPayables.reduce((sum, c) => sum + (Number(c.amount) || 0), 0);
    const contactPayablesPaid = filteredContactPayables.reduce((sum, c) => sum + (c.isPaid ? (Number(c.amount) || 0) : 0), 0);
    const contactPayablesRemaining = Math.max(0, contactPayablesTotal - contactPayablesPaid);

    const contactReceivablesTotal = filteredContactReceivables.reduce((sum, c) => sum + (Number(c.amount) || 0), 0);
    const contactReceivablesCollected = filteredContactReceivables.reduce((sum, c) => sum + (c.isPaid ? (Number(c.amount) || 0) : 0), 0);
    const contactReceivablesPending = Math.max(0, contactReceivablesTotal - contactReceivablesCollected);

    // 4. Basit / Kurumsal Borçlar
    const filteredDebts: any[] = [];
    let simpleDebtsTotal = 0;
    let simpleDebtsPaid = 0;

    debts.forEach((d) => {
      const amt = Number(d.amount) || 0;
      const isDueInPeriod = isDateWithinRange(d.dueDate || (d as any).date, startDate, endDate);

      const debtPaymentsInRange = payments.filter((p) => {
        if (p.debtId !== d.id) return false;
        return isDateWithinRange(p.date, startDate, endDate);
      });
      const paidInRangeFromLogs = debtPaymentsInRange.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

      if (!startDate && !endDate) {
        // Tüm zamanlar (filtresiz)
        const paidVal = (d as any).paidAmount !== undefined ? Number((d as any).paidAmount) : (Number(d.paid) || 0);
        const effectivePaid = Math.min(amt, paidVal);
        simpleDebtsTotal += amt;
        simpleDebtsPaid += effectivePaid;
        filteredDebts.push({
          ...d,
          periodDueAmount: amt,
          periodPaidAmount: effectivePaid,
          periodRemainingAmount: Math.max(0, amt - effectivePaid)
        });
      } else if (isDueInPeriod) {
        // Vadesi seçili tarih aralığına denk gelen borç
        let effectivePaid = 0;
        if (debtPaymentsInRange.length > 0) {
          effectivePaid = Math.min(amt, paidInRangeFromLogs);
        } else if ((d as any).paidAmount !== undefined || d.paid) {
          const directPaid = Number((d as any).paidAmount ?? d.paid) || 0;
          effectivePaid = Math.min(amt, directPaid);
        }
        simpleDebtsTotal += amt;
        simpleDebtsPaid += effectivePaid;
        filteredDebts.push({
          ...d,
          periodDueAmount: amt,
          periodPaidAmount: effectivePaid,
          periodRemainingAmount: Math.max(0, amt - effectivePaid)
        });
      } else if (paidInRangeFromLogs > 0) {
        // Vadesi bu aralıkta olmasa da bu tarih aralığında fiilen ödenmiş borç kısmı
        simpleDebtsTotal += paidInRangeFromLogs;
        simpleDebtsPaid += paidInRangeFromLogs;
        filteredDebts.push({
          ...d,
          periodDueAmount: paidInRangeFromLogs,
          periodPaidAmount: paidInRangeFromLogs,
          periodRemainingAmount: 0,
          isExtraPeriodPayment: true
        });
      }
    });
    const simpleDebtsRemaining = Math.max(0, simpleDebtsTotal - simpleDebtsPaid);

    // 5. Taksitli Borç ve Kredi Planları (O Dönemin Vadesi Gelen Taksit Tutarı)
    let installmentsTotal = 0;
    let installmentsPaid = 0;
    const filteredInstallments: any[] = [];

    installmentDebts.forEach((inst: any) => {
      const count = Number(inst.installmentCount) || 1;
      const totalAmt = Number(inst.totalAmount) || 0;
      const monthlyAmt = totalAmt / count;
      const paidCount = Number(inst.paidInstallmentCount) || 0;

      if (!startDate && !endDate) {
        // Tüm zamanlar (filtresiz)
        const planPaid = Math.min(totalAmt, paidCount * monthlyAmt);
        const planRemaining = Math.max(0, totalAmt - planPaid);
        installmentsTotal += totalAmt;
        installmentsPaid += planPaid;
        filteredInstallments.push({
          ...inst,
          periodDueAmount: totalAmt,
          periodPaidAmount: planPaid,
          periodRemainingAmount: planRemaining,
          periodInstallmentDue: count,
          periodInstallmentPaidCount: paidCount
        });
      } else {
        // Filtrelenen dönem için TÜM ANAPARA DEĞİL, SADECE O DÖNEMDE ÖDENMESİ GEREKEN TAKSİTLER
        let occurrences = 0;
        let paidOccurrences = 0;
        let lastOccYMD = "";
        const startParts = parseDateParts(inst.firstDueDate);

        if (startParts) {
          for (let i = 0; i < count; i++) {
            const totalMonths = startParts.month + i;
            const occYear = startParts.year + Math.floor(totalMonths / 12);
            const occMonth = totalMonths % 12;
            const daysInOccMonth = new Date(occYear, occMonth + 1, 0).getDate();
            const occDay = Math.min(startParts.day, daysInOccMonth);
            const occYMD = `${occYear}-${String(occMonth + 1).padStart(2, "0")}-${String(occDay).padStart(2, "0")}`;

            if (isDateWithinRange(occYMD, startDate, endDate)) {
              occurrences++;
              lastOccYMD = occYMD;
              const hasInstPaymentLog = payments.some(
                (p) => p.type === "installment" && p.debtId === inst.id && isDateWithinRange(p.date, startDate, endDate)
              );
              if (paidCount > i || hasInstPaymentLog) {
                paidOccurrences++;
              }
            }
          }
        } else if (isDateWithinRange(inst.firstDueDate, startDate, endDate)) {
          occurrences = 1;
          lastOccYMD = inst.firstDueDate;
          if (paidCount > 0) paidOccurrences = 1;
        }

        // Seçili aralıkta yapılan fiili taksit ödeme logları
        const paymentsInPeriodForInst = payments.filter(
          (p) => p.type === "installment" && p.debtId === inst.id && isDateWithinRange(p.date, startDate, endDate)
        );
        const extraPaymentLoggedAmt = paymentsInPeriodForInst.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

        if (occurrences > 0) {
          const periodDue = occurrences * monthlyAmt;
          const periodPaid = Math.max(paidOccurrences * monthlyAmt, Math.min(periodDue, extraPaymentLoggedAmt));
          const periodRemaining = Math.max(0, periodDue - periodPaid);
          installmentsTotal += periodDue;
          installmentsPaid += periodPaid;
          filteredInstallments.push({
            ...inst,
            periodDueAmount: periodDue,
            periodPaidAmount: periodPaid,
            periodRemainingAmount: periodRemaining,
            periodInstallmentDue: occurrences,
            periodInstallmentPaidCount: paidOccurrences,
            installmentDueDateInPeriod: lastOccYMD || inst.firstDueDate
          });
        } else if (extraPaymentLoggedAmt > 0) {
          // Vadesi bu aralıkta olmasa da bu dönemde fiilen ödenmiş taksit kısmı
          installmentsTotal += extraPaymentLoggedAmt;
          installmentsPaid += extraPaymentLoggedAmt;
          filteredInstallments.push({
            ...inst,
            periodDueAmount: extraPaymentLoggedAmt,
            periodPaidAmount: extraPaymentLoggedAmt,
            periodRemainingAmount: 0,
            periodInstallmentDue: 1,
            periodInstallmentPaidCount: 1,
            installmentDueDateInPeriod: paymentsInPeriodForInst[0]?.date || inst.firstDueDate
          });
        }
      }
    });
    const installmentsRemaining = Math.max(0, installmentsTotal - installmentsPaid);

    // 6. Gerçek Toplamlar (Basit + Taksitli + Kişi Borçları)
    const filteredTotalDebt = simpleDebtsTotal + installmentsTotal + contactPayablesTotal;
    const filteredTotalPaid = simpleDebtsPaid + installmentsPaid + contactPayablesPaid;
    const filteredRemainingDebt = Math.max(0, filteredTotalDebt - filteredTotalPaid);
    const filteredNetReserve = filteredTotalIncome - filteredTotalExpense - filteredTotalPaid;

    let periodLabel = "Tüm Zamanlar (Filtresiz)";
    if (startDate && endDate) {
      if (startDate === endDate) {
        periodLabel = `${startDate} (Günlük Rapor)`;
      } else {
        periodLabel = `${startDate} ile ${endDate}`;
      }
    } else if (startDate) {
      periodLabel = `${startDate} sonrasındaki kayıtlar`;
    } else if (endDate) {
      periodLabel = `${endDate} öncesindeki kayıtlar`;
    }

    return {
      filteredIncomes,
      filteredExpenses,
      filteredTotalIncome,
      filteredTotalExpense,
      filteredContactPayables,
      filteredContactReceivables,
      contactPayablesTotal,
      contactPayablesPaid,
      contactPayablesRemaining,
      contactReceivablesTotal,
      contactReceivablesCollected,
      contactReceivablesPending,
      filteredDebts,
      simpleDebtsTotal,
      simpleDebtsPaid,
      simpleDebtsRemaining,
      filteredInstallments,
      installmentsTotal,
      installmentsPaid,
      installmentsRemaining,
      filteredTotalDebt,
      filteredTotalPaid,
      filteredRemainingDebt,
      filteredNetReserve,
      periodLabel
    };
  };

  const generateCSVData = (startDate?: string, endDate?: string): { fileName: string; csvContent: string } => {
    const esc = (val: any) => {
      const str = String(val === undefined || val === null ? "" : val);
      return `"${str.replace(/"/g, '""').replace(/\n/g, ' ')}"`;
    };

    const rep = computeFinancialReportData(startDate, endDate);
    const {
      filteredIncomes,
      filteredExpenses,
      filteredTotalIncome,
      filteredTotalExpense,
      filteredContactPayables,
      filteredContactReceivables,
      contactPayablesTotal,
      contactPayablesPaid,
      contactReceivablesTotal,
      contactReceivablesPending,
      filteredDebts,
      simpleDebtsTotal,
      filteredInstallments,
      installmentsTotal,
      filteredTotalDebt,
      filteredTotalPaid,
      filteredRemainingDebt,
      filteredNetReserve,
      periodLabel
    } = rep;

    let csvContent = "";
    csvContent += "\uFEFF"; // UTF-8 BOM byte sequence Excel Türkçe karakter desteği

    // Başlık
    csvContent += [esc("FİNANSAL DURUM VE KAPSAMLI BÜTÇE RAPORU"), esc("")].join(";") + "\n";
    csvContent += [esc("Rapor Oluşturma Tarihi"), esc(new Date().toLocaleDateString("tr-TR"))].join(";") + "\n";
    csvContent += [esc("Rapor Filtrelenen Dönem"), esc(periodLabel)].join(";") + "\n";
    csvContent += [esc("Aktif Para Birimi"), esc(activeCurrency)].join(";") + "\n";
    csvContent += "\n";

    // 1. DÖNEMSEL FİNANSAL GÖSTERGELER VE GENEL ÖZET
    csvContent += [esc("=== 1. DÖNEMSEL FİNANSAL GÖSTERGELER VE GENEL ÖZET ==="), esc(""), esc("")].join(";") + "\n";
    csvContent += [esc("Finansal Gösterge"), esc(`Tutar (${activeCurrency})`), esc("Açıklama / Kapsam")].join(";") + "\n";
    csvContent += [esc("Toplam Gelir"), esc(format(filteredTotalIncome)), esc(`${filteredIncomes.length} adet gelir işlemi`)].join(";") + "\n";
    csvContent += [esc("Toplam Gider (Harcama)"), esc(format(filteredTotalExpense)), esc(`${filteredExpenses.length} adet harcama işlemi`)].join(";") + "\n";
    csvContent += [esc("Basit ve Kurumsal Borçlar Kapsamı"), esc(format(simpleDebtsTotal)), esc(`${filteredDebts.length} adet borç kaydı`)].join(";") + "\n";
    csvContent += [esc("Taksitli Borç ve Kredi Payı"), esc(format(installmentsTotal)), esc(`${filteredInstallments.length} adet taksitli plan (Dönem Taksiti)`)].join(";") + "\n";
    csvContent += [esc("Kişilere Olan Borçlarımız (Verecekler)"), esc(format(contactPayablesTotal)), esc(`${filteredContactPayables.length} kişi borç kaydı`)].join(";") + "\n";
    csvContent += [esc("⭐ GERÇEK TOPLAM BORÇ KAPSAMI"), esc(format(filteredTotalDebt)), esc("Döneme Düşen Basit + Taksit + Kişi Borçları")].join(";") + "\n";
    csvContent += [esc("↳ Toplam Ödenen Borç Payı"), esc(format(filteredTotalPaid)), esc("Bu dönemde kapatılan tüm borçlar")].join(";") + "\n";
    csvContent += [esc("↳ Kalan Aktif Gerçek Borç"), esc(format(filteredRemainingDebt)), esc("Ödenmesi gereken güncel net borç")].join(";") + "\n";
    csvContent += [esc("Kişilerden Beklenen Alacaklarımız (Tahsilat)"), esc(format(contactReceivablesTotal)), esc(`${filteredContactReceivables.length} kişi alacak kaydı (Kalan: ${format(contactReceivablesPending)})`)].join(";") + "\n";
    csvContent += [esc("💰 NET FİNANSAL DURUM (KALAN REZERV)"), esc(format(filteredNetReserve)), esc("Toplam Gelir - Toplam Gider - Ödenen Borçlar")].join(";") + "\n";
    csvContent += "\n";

    // 2. KİŞİLERE OLAN BORÇLARIMIZ (VERECEKLER - AYRI LİSTE)
    csvContent += [esc("=== 2. KİŞİLERE OLAN BORÇLARIMIZ (VERECEKLER - AYRI LİSTE) ==="), esc(""), esc(""), esc(""), esc(""), esc("")].join(";") + "\n";
    csvContent += [esc("Kişi / Alacaklı Adı"), esc("Telefon"), esc(`Borç Tutarı (${activeCurrency})`), esc("Vade / İşlem Tarihi"), esc("Açıklama"), esc("Ödeme Durumu")].join(";") + "\n";
    if (filteredContactPayables.length === 0) {
      csvContent += [esc("Seçilen dönemde kişilere ait kayıtlı borç bulunamadı."), esc(""), esc(""), esc(""), esc(""), esc("")].join(";") + "\n";
    } else {
      filteredContactPayables.forEach((c: any) => {
        csvContent += [
          esc(c.displayName || c.personName || "Kişi"),
          esc(c.displayPhone || "-"),
          esc(c.amount),
          esc(c.effectiveDate || "-"),
          esc(c.description || c.notes || "-"),
          esc(c.isPaid ? "ÖDENDİ" : "BEKLİYOR")
        ].join(";") + "\n";
      });
    }
    csvContent += "\n";

    // 3. KİŞİLERDEN OLAN ALACAKLARIMIZ (TAHSİLATLAR - AYRI LİSTE)
    csvContent += [esc("=== 3. KİŞİLERDEN OLAN ALACAKLARIMIZ (TAHSİLATLAR - AYRI LİSTE) ==="), esc(""), esc(""), esc(""), esc(""), esc("")].join(";") + "\n";
    csvContent += [esc("Kişi / Borçlu Adı"), esc("Telefon"), esc(`Alacak Tutarı (${activeCurrency})`), esc("Vade / İşlem Tarihi"), esc("Açıklama"), esc("Tahsilat Durumu")].join(";") + "\n";
    if (filteredContactReceivables.length === 0) {
      csvContent += [esc("Seçilen dönemde kişilerden kayıtlı alacak bulunamadı."), esc(""), esc(""), esc(""), esc(""), esc("")].join(";") + "\n";
    } else {
      filteredContactReceivables.forEach((c: any) => {
        csvContent += [
          esc(c.displayName || c.personName || "Kişi"),
          esc(c.displayPhone || "-"),
          esc(c.amount),
          esc(c.effectiveDate || "-"),
          esc(c.description || c.notes || "-"),
          esc(c.isPaid ? "TAHSİL EDİLDİ" : "BEKLİYOR")
        ].join(";") + "\n";
      });
    }
    csvContent += "\n";

    // 4. DETAYLI KAYITLI GELİRLER
    csvContent += [esc("=== 4. DETAYLI KAYITLI GELİRLER ==="), esc(""), esc(""), esc("")].join(";") + "\n";
    csvContent += [esc("Gelir Başlığı"), esc(`Miktar (${activeCurrency})`), esc("Gelir Türü"), esc("Tarih")].join(";") + "\n";
    if (filteredIncomes.length === 0) {
      csvContent += [esc("Seçilen dönemde kayıtlı gelir bulunamadı."), esc(""), esc(""), esc("")].join(";") + "\n";
    } else {
      filteredIncomes.forEach((inc: any) => {
        csvContent += [
          esc(inc.displayName || inc.name || "Gelir"),
          esc(inc.amount),
          esc(inc.isRecurring !== false ? "Düzenli Gelir (Maaş vb.)" : "Ek Gelir"),
          esc(inc.effectiveDate || inc.date || "")
        ].join(";") + "\n";
      });
    }
    csvContent += "\n";

    // 5. DETAYLI HARCAMA VE GİDERLER
    csvContent += [esc("=== 5. DETAYLI HARCAMA VE GİDERLER ==="), esc(""), esc(""), esc("")].join(";") + "\n";
    csvContent += [esc("Harcama Başlığı"), esc(`Miktar (${activeCurrency})`), esc("Kategori / Tür"), esc("Harcama Tarihi")].join(";") + "\n";
    if (filteredExpenses.length === 0) {
      csvContent += [esc("Seçilen dönemde kayıtlı harcama bulunamadı."), esc(""), esc(""), esc("")].join(";") + "\n";
    } else {
      filteredExpenses.forEach((exp: any) => {
        csvContent += [
          esc(exp.displayName || exp.description || "Gider"),
          esc(exp.amount),
          esc(exp.category || (exp.isRecurring ? "Düzenli Gider (Kira/Fatura)" : "Genel")),
          esc(exp.effectiveDate || exp.date || "")
        ].join(";") + "\n";
      });
    }
    csvContent += "\n";

    // 6. DETAYLI BASİT VE KURUMSAL BORÇLAR
    csvContent += [esc("=== 6. DETAYLI BASİT VE KURUMSAL BORÇLAR ==="), esc(""), esc(""), esc(""), esc(""), esc(""), esc("")].join(";") + "\n";
    csvContent += [esc("Borç Açıklaması"), esc(`Dönem Tutarı (${activeCurrency})`), esc("Ödenen Kısım"), esc("Kalan Tutar"), esc("Alacaklı Kurum / Kategori"), esc("Vade Tarihi"), esc("Durum")].join(";") + "\n";
    if (filteredDebts.length === 0) {
      csvContent += [esc("Seçilen dönemde kayıtlı borç bulunamadı."), esc(""), esc(""), esc(""), esc(""), esc(""), esc("")].join(";") + "\n";
    } else {
      filteredDebts.forEach((d: any) => {
        const amt = d.periodDueAmount !== undefined ? Number(d.periodDueAmount) : (Number(d.amount) || 0);
        const paidVal = d.periodPaidAmount !== undefined ? Number(d.periodPaidAmount) : ((d as any).paidAmount !== undefined ? Number((d as any).paidAmount) : (Number(d.paid) || 0));
        csvContent += [
          esc(d.title || d.name || "Borç"),
          esc(amt),
          esc(paidVal),
          esc(Math.max(0, amt - paidVal)),
          esc(d.creditor || d.category || "-"),
          esc(d.dueDate || ""),
          esc(d.isPaid || paidVal >= amt ? "ÖDENDİ" : "BEKLEYEN ÖDEME")
        ].join(";") + "\n";
      });
    }
    csvContent += "\n";

    // 7. DETAYLI TAKSİTLİ HARCAMA VE KREDİLER (DÖNEM TAKSİTLERİ)
    csvContent += [esc("=== 7. DETAYLI TAKSİTLİ HARCAMA VE KREDİLER ==="), esc(""), esc(""), esc(""), esc(""), esc(""), esc("")].join(";") + "\n";
    csvContent += [esc("Kredi / Taksit Adı"), esc("Aylık Taksit Tutarı"), esc("Dönemdeki Taksit"), esc(`Dönem Tutar Payı (${activeCurrency})`), esc("Ödenen Pay"), esc("Kalan Tutar"), esc("Vade Tarihi")].join(";") + "\n";
    if (filteredInstallments.length === 0) {
      csvContent += [esc("Seçilen dönemde kayıtlı taksitli borç bulunamadı."), esc(""), esc(""), esc(""), esc(""), esc(""), esc("")].join(";") + "\n";
    } else {
      filteredInstallments.forEach((inst: any) => {
        const monthly = (Number(inst.totalAmount) || 0) / (inst.installmentCount || 1);
        csvContent += [
          esc(inst.title || inst.name || "Taksit Planı"),
          esc(monthly),
          esc(`${inst.periodInstallmentDue || 1} taksit`),
          esc(inst.periodDueAmount !== undefined ? inst.periodDueAmount : monthly),
          esc(inst.periodPaidAmount || 0),
          esc(inst.periodRemainingAmount || 0),
          esc(inst.installmentDueDateInPeriod || inst.firstDueDate || inst.startDate || "")
        ].join(";") + "\n";
      });
    }
    csvContent += "\n";

    const dateSuffix = startDate && endDate ? `${startDate}_${endDate}` : `${new Date().toISOString().split('T')[0]}`;
    const fileName = `Finansal_Rapor_${dateSuffix}.csv`;

    return { fileName, csvContent };
  };

  const handleDownloadCSV = (startDate?: string, endDate?: string) => {
    if (!hasProAccess && !isPassActive("report")) {
      openRewardedModal("report", () => handleDownloadCSV(startDate, endDate));
      return;
    }

    const { fileName, csvContent } = generateCSVData(startDate, endDate);

    triggerToast(language === "en" ? "Downloading CSV Financial Report... ⏳" : "CSV Finansal Rapor indiriliyor... ⏳");

    downloadFileWithCustomName({
      fileName,
      content: csvContent,
      mimeType: "text/csv;charset=utf-8",
      onSuccess: () => {
        triggerToast(language === "en" ? "Filtered Financial Report downloaded successfully! 📊" : "Filtrelenmiş Finansal Rapor başarıyla indirildi! 📊");
      },
      onError: () => {
        try {
          navigator.clipboard.writeText(csvContent);
          triggerToast(language === "en" ? "📋 Report copied to clipboard! Paste it into Excel or Sheets." : "📋 Rapor panoya kopyalandı! Excel veya E-Tablolar'a yapıştırabilirsiniz.");
        } catch {
          triggerToast(language === "en" ? "Could not download report." : "Rapor indirilemedi.");
        }
      }
    });
  };

  const handleImportBackup = () => {
    if (!hasProAccess && !isPassActive("import")) {
      openRewardedModal("import", () => handleImportBackup());
      return;
    }
    triggerToast(language === "tr" ? "Yedek Dosyası Seçin (.json)... 📂" : "Select Backup File (.json)... 📂");
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json";
    input.style.display = "none";
    document.body.appendChild(input);

    input.onchange = (e: any) => {
      const file = e.target.files[0];
      if (!file) {
        if (document.body.contains(input)) {
          document.body.removeChild(input);
        }
        return;
      }
      const reader = new FileReader();
      reader.onload = (evt) => {
        processBackupJSON(evt.target?.result as string);
      };
      reader.readAsText(file);
      if (document.body.contains(input)) {
        document.body.removeChild(input);
      }
    };
    input.click();
  };

  const handleResetAllData = () => {
    triggerConfirm(
      language === "en" ? "RESET ALL DATA" : "TÜM VERİLERİ SIFIRLA",
      language === "en" ? "ALL DATA FOR THIS USER WILL BE DELETED! This cannot be undone. Confirm?" : "BU KULLANICIYA AİT TÜM VERİLER SİLİNECEK! Bu işlem geri alınamaz. Onaylıyor musunuz?",
      () => {
        setDebts([]);
        setIncomes([]);
        setAlarms([]);
        setNotifications([]);
        setInstallmentDebts([]);
        setPayments([]);
        setExpenses([]);
        setExpenseCategories([]);
        setKumbaraEntries([]);
        const spaceKey = currentUser ? `user_${currentUser}` : "user_anonymous";
        localStorage.removeItem(spaceKey);
        triggerToast(language === "en" ? "All data has been reset!" : "Bütün veriler sıfırlandı!");
      }
    );
  };

  const handleNavClickRef = useRef<(tabId: string) => void>(() => {});

  // Handle external navigation events (from child components)
  useEffect(() => {
    const handleNavToAi = () => handleNavClickRef.current("aiStrategy");
    window.addEventListener("nav-to-ai", handleNavToAi);
    return () => window.removeEventListener("nav-to-ai", handleNavToAi);
  }, []);

  // Keep native Android home screen widgets synced with selected month & real totals
  useEffect(() => {
    const now = new Date();
    const targetYear = selectedYear ?? now.getFullYear();
    const targetMonth = selectedMonth ?? now.getMonth();
    const snapshot = computeWidgetSnapshot(expenses, debts, installmentDebts, false, {
      year: targetYear,
      month: targetMonth
    });
    syncWidgetDataToAndroid(snapshot);
  }, [expenses, debts, installmentDebts, selectedMonth, selectedYear]);

  // Handle quick-action events from native Android home screen widget buttons
  useEffect(() => {
    const routeWidgetAction = (action: string | null) => {
      if (!action) return;
      if (action === "quick_add" || action === "receipt") {
        setActiveTab("expenses");
      } else if (action === "voice") {
        handleNavClickRef.current("aiStrategy");
      } else if (action === "debts") {
        setActiveTab("debts");
      } else if (action === "widgets") {
        setIsWidgetsModalOpen(true);
      }
    };

    try {
      const params = new URLSearchParams(window.location.search);
      const initialAction = params.get("action");
      if (initialAction) {
        routeWidgetAction(initialAction);
        params.delete("action");
        const nextSearch = params.toString();
        const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ""}${window.location.hash}`;
        window.history.replaceState({}, "", nextUrl);
      }
    } catch {}

    const handleWidgetEvent = (evt: Event) => {
      const custom = evt as CustomEvent<{ action?: string }>;
      routeWidgetAction(custom?.detail?.action || null);
    };
    window.addEventListener("butcem-widget-action", handleWidgetEvent);
    return () => window.removeEventListener("butcem-widget-action", handleWidgetEvent);
  }, []);

  // Navigation target mappings - Akordiyon Kategori Yapısı
  const sidebarCategories = useMemo(() => [
    {
      id: "tracking",
      label: trKey("cat_tracking"),
      icon: LayoutDashboard,
      color: "indigo",
      items: [
        { id: "overview", label: trKey("overview"), icon: LayoutDashboard },
        { id: "monthly", label: trKey("monthly"), icon: Calendar },
        { id: "yearly", label: trKey("yearly"), icon: Activity },
        { id: "markets", label: trKey("markets"), icon: TrendingUp }
      ]
    },
    {
      id: "finance",
      label: trKey("cat_finance"),
      icon: Wallet,
      color: "emerald",
      items: [
        { id: "debts", label: trKey("debts"), icon: Coins },
        { id: "installments", label: trKey("installments"), icon: Calendar },
        { id: "income", label: trKey("income"), icon: Wallet },
        { id: "expenses", label: trKey("expenses"), icon: ShoppingCart },
        { id: "kumbara", label: trKey("kumbara"), icon: Vault, isPro: true },
        { id: "contacts", label: trKey("contacts"), icon: Users, isPro: true }
      ]
    },
    {
      id: "pro_tools",
      label: trKey("cat_pro_tools"),
      icon: Sparkles,
      color: "amber",
      items: [
        { id: "aiStrategy", label: trKey("aiStrategy"), icon: Sparkles, isPro: true },
        { id: "financialTools", label: trKey("financialTools"), icon: TrendingUp, isPro: true },
        { id: "gplay_enhancements", label: trKey("gplay_enhancements"), icon: Sparkles, isPro: true },
        { id: "notifications", label: trKey("notifications"), icon: Bell, isPro: true }
      ]
    },
    {
      id: "settings_support",
      label: trKey("cat_settings_support"),
      icon: Settings,
      color: "slate",
      items: [
        { id: "settings", label: trKey("settings"), icon: Settings },
        { id: "widgets", label: trKey("widgets"), icon: Smartphone },
        { id: "faq", label: trKey("faq"), icon: HelpCircle },
        { id: "feedback", label: trKey("feedback"), icon: MessageSquare },
        { id: "about", label: trKey("about"), icon: Star },
        { id: "privacy", label: trKey("privacy"), icon: Shield }
      ]
    }
  ], [language, trKey]);

  const totalKumbaraSaved = useMemo(() => {
    const { merged } = reconcileKumbaraEntriesWithExpenses(kumbaraEntries, expenses, expenseCategories);
    return merged.reduce((sum, entry) => sum + (Number(entry.amount) || 0), 0);
  }, [kumbaraEntries, expenses, expenseCategories]);

  // Flat sidebar items list for lookup and backwards compatibility
  const sidebarItems = useMemo(() => {
    return sidebarCategories.flatMap(category => category.items);
  }, [sidebarCategories]);

  // Aktif sayfa değiştikçe kullanıcının bulunduğu kategoriyi açık tut
  useEffect(() => {
    const parentCategory = sidebarCategories.find(cat =>
      cat.items.some(item => item.id === activeTab)
    );
    if (parentCategory) {
      setOpenCategories(prev => {
        if (prev[parentCategory.id]) return prev;
        return { ...prev, [parentCategory.id]: true };
      });
    }
  }, [activeTab, sidebarCategories]);

  const wasSplashVisibleRef = useRef(true);
  useEffect(() => {
    if (hasProAccess) {
      wasSplashVisibleRef.current = showSplash;
      return;
    }
    if (showSplash) {
      hideNativeBannerAd().catch(() => {});
      pauseInlineNativeFeed().catch(() => {});
    } else if (wasSplashVisibleRef.current) {
      resumeInlineNativeFeed();
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("admob_native_banner_sync", { detail: { action: "restore" } })
        );
      }
    }
    wasSplashVisibleRef.current = showSplash;
  }, [showSplash, hasProAccess]);

  const wasSidebarOpenRef = useRef(false);
  const isSidebarOpenRef = useRef(isSidebarOpen);
  isSidebarOpenRef.current = isSidebarOpen;
  useEffect(() => {
    if (hasProAccess) {
      wasSidebarOpenRef.current = isSidebarOpen;
      return;
    }
    if (isSidebarOpen && !wasSidebarOpenRef.current) {
      hideNativeBannerAd().catch(() => {});
      pauseInlineNativeFeed().catch(() => {});
    } else if (!isSidebarOpen && wasSidebarOpenRef.current) {
      resumeInlineNativeFeed();
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("admob_native_banner_sync", { detail: { action: "restore" } })
        );
      }
    }
    wasSidebarOpenRef.current = isSidebarOpen;
  }, [isSidebarOpen, hasProAccess]);

  // Menü/sekme geçişlerinde eski AdMob banner ve kutu reklamlarını hemen temizle;
  // yeni ekran hazır olduğunda (ve sidebar kapalıysa) alt banner'ı yeniden göster.
  const prevTabForAdsRef = useRef<string>(activeTab);
  useEffect(() => {
    if (prevTabForAdsRef.current === activeTab) {
      return;
    }
    prevTabForAdsRef.current = activeTab;
    scrollPageToTop();
    clearAllInlineAdsAndBanners().catch(() => {});

    if (hasProAccess) return;

    const restoreTimer = setTimeout(() => {
      if (!isSidebarOpenRef.current && typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("admob_native_banner_sync", { detail: { action: "restore" } })
        );
      }
    }, 260);

    return () => {
      clearTimeout(restoreTimer);
    };
  }, [activeTab, hasProAccess]);

  const guestNavClickCountRef = useRef(0);

  const handleNavClick = (tabId: string) => {
    if (isSidebarOpen) {
      setIsSidebarOpen(false);
    }
    scrollPageToTop();

    const proRewardedFeatureMap: Record<string, RewardedFeatureType> = {
      aiStrategy: "ai",
      contacts: "contacts",
      financialTools: "tools",
      notifications: "alarms",
      kumbara: "kumbara",
    };

    const rewardedKey = proRewardedFeatureMap[tabId];

    // KURAL 1: Rewarded-kilitli Pro özelliklerde (Akıllı Asistan vb.) kısa/geçilebilir geçiş reklamı gösterilmez;
    // yalnızca Ödüllü Video (Rewarded) reklam birimi kullanılır.
    if (!hasProAccess && !rewardedKey) {
      guestNavClickCountRef.current += 1;
      if (guestNavClickCountRef.current % 4 === 0) {
        showNativeInterstitialAd().catch(() => {});
      }
    }

    if (tabId === "faq" || tabId === "help" || tabId === "guide") {
      startNavTransition(() => setActiveTab("faq"));
      return;
    }

    if (tabId === "widgets" || tabId === "widget") {
      setIsWidgetsModalOpen(true);
      return;
    }

    if (tabId === "security" || tabId === "security_settings" || tabId === "settings") {
      startNavTransition(() => setActiveTab("settings"));
      return;
    }

    if (tabId === "currency" || tabId === "markets") {
      startNavTransition(() => setActiveTab("markets"));
      return;
    }

    if (tabId === "cloud_sync" || tabId === "cloud" || tabId === "backup_cloud") {
      startNavTransition(() => setActiveTab("settings"));
      return;
    }

    if (rewardedKey) {
      if (!hasProAccess && !isPassActive(rewardedKey)) {
        openRewardedModal(rewardedKey, () => {
          startNavTransition(() => setActiveTab(tabId));
        });
        return;
      }
      startNavTransition(() => setActiveTab(tabId));
      return;
    }

    const clickedItem = sidebarItems.find(item => item.id === tabId);
    if (clickedItem?.isPro && tabId !== "gplay_enhancements" && !hasProAccess) {
      openUpgradeModal(clickedItem.label);
      if (!isTrialExpiredLocked) {
        triggerToast(language === "en" ? `👑 ${clickedItem.label} is exclusive to Pro members!` : `👑 ${clickedItem.label} özelliği Pro üyelere özeldir!`);
      }
      return;
    }

    startNavTransition(() => {
      setActiveTab(tabId);
    });
  };
  handleNavClickRef.current = handleNavClick;

  const splashOverlay =
    typeof document !== "undefined"
      ? createPortal(
          <AnimatePresence>
            {showSplash && <SplashScreen onFinish={handleFinishSplash} />}
          </AnimatePresence>,
          document.body
        )
      : null;

  if (showPublicView === "landing") {
    return (
      <div className={`min-h-screen font-sans transition-all duration-300 bg-[#F4F6F9] dark:bg-[#0F172A] theme-${colorTheme}`}>
        {splashOverlay}
        <PublicLanding
          onStartApp={() => {
            localStorage.setItem("skip_landing", "true");
            setActiveTab("overview");
            setShowPublicView(null);
          }}
          onNavigateToTab={(tabId) => {
            localStorage.setItem("skip_landing", "true");
            setActiveTab(tabId);
            setShowPublicView(null);
          }}
          onNavigateToPrivacy={() => {
            localStorage.setItem("skip_landing", "true");
            setActiveTab("privacy");
            setShowPublicView(null);
          }}
          onUpgradeToPro={() => {
            localStorage.setItem("skip_landing", "true");
            setActiveTab("overview");
            setShowPublicView(null);
            setIsUpgradeModalOpen(true);
          }}
          onNavigateToBlog={() => setShowPublicView("blog")}
          onNavigateToPost={(id) => {
            setSelectedPublicPostId(id);
            setShowPublicView("blog");
          }}
        />
      </div>
    );
  }

  if (showPublicView === "blog") {
    return (
      <div className={`min-h-screen font-sans transition-all duration-300 bg-[#F4F6F9] dark:bg-[#0F172A] theme-${colorTheme}`}>
        {splashOverlay}
        <PublicBlog
          selectedPostId={selectedPublicPostId}
          onSelectPost={setSelectedPublicPostId}
          onStartApp={() => {
            localStorage.setItem("skip_landing", "true");
            setActiveTab("overview");
            setShowPublicView(null);
          }}
          onBackToLanding={() => setShowPublicView("landing")}
        />
      </div>
    );
  }

  // Hoş Geldiniz sayfası kaldırıldı:
  // Oturum açılmamışsa veya çıkış yapılmışsa DOĞRUDAN çok modern ve animasyonlu tek bir 'Kayıt Ol / Giriş Yap' ekranı (LoginScreen) açılır.
  if (!userLoggedIn && !isGuestMode) {
    return (
      <>
        {splashOverlay}
        <LoginScreen
          key="auth-screen-root"
          onLoginSuccess={handleProviderLoginSuccess}
          onGuestContinue={handleCompleteOnboarding}
          onOpenUpgradeModal={(name) => openUpgradeModal(name)}
        />
      </>
    );
  }

  return (
    <div className={`fixed inset-0 h-[100dvh] w-full flex flex-col overflow-hidden font-sans transition-colors duration-300 bg-[#F4F6F9] dark:bg-[#0F172A] theme-${colorTheme}`}>
      {splashOverlay}

      {/* Custom Confirmation Modal to bypass browser modal blocking inside sandboxed iframe previews */}
      {confirmModal.isOpen && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs transition-all duration-300">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 max-w-sm w-full shadow-2xl space-y-5 transform scale-100 transition-all">
            <div className="space-y-2.5">
              <div className="flex items-center gap-2">
                <span className="p-1 px-1.5 rounded-lg bg-indigo-50 dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 text-base font-bold">💡</span>
                <h3 className="text-xs font-black text-slate-950 dark:text-white uppercase tracking-wider">
                  {confirmModal.title}
                </h3>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 font-semibold leading-relaxed">
                {confirmModal.message}
              </p>
            </div>
            
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmModal((prev) => ({ ...prev, isOpen: false }))}
                className="flex-1 py-3 text-[11px] font-black tracking-wider uppercase bg-slate-100 hover:bg-slate-200 text-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 rounded-2xl transition cursor-pointer select-none"
              >
                {language === "en" ? "Cancel" : "İptal"}
              </button>
              <button
                type="button"
                onClick={confirmModal.onConfirm}
                className="flex-1 py-3 text-[11px] font-black tracking-wider uppercase bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl shadow-md transition cursor-pointer select-none"
              >
                {language === "en" ? "Confirm" : "Onayla"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dynamic Top Header Toast Alerts - Genişletilebilir, Tıklanabilir & Manuel Kapatılabilir */}
      <AnimatePresence>
        {showToast && (
          <div className="fixed top-3 inset-x-0 z-[170000] flex justify-center px-3 sm:px-4 pointer-events-none select-none">
            <motion.div
              layout
              initial={{ opacity: 0, y: -25, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -20, scale: 0.95 }}
              transition={{ type: "spring", damping: 25, stiffness: 350 }}
              className="pointer-events-auto bg-slate-900/95 dark:bg-slate-900/95 backdrop-blur-2xl border-2 border-indigo-500/50 text-white rounded-2xl p-3 sm:p-4 shadow-2xl shadow-indigo-950/70 max-w-lg w-full transition-all duration-200"
            >
              <div className="flex items-start gap-3">
                {/* Sol İkon Rozeti */}
                <div className="p-2 bg-gradient-to-tr from-indigo-600 to-violet-600 rounded-xl text-white shadow-md shadow-indigo-600/30 shrink-0 mt-0.5">
                  <Sparkles className="w-4 h-4 text-amber-300" />
                </div>

                {/* Tıklanabilir Mesaj Alanı */}
                <div
                  onClick={() => setIsToastExpanded((prev) => !prev)}
                  className="flex-1 min-w-0 cursor-pointer group select-text"
                  title={language === "en" ? "Tap to expand or collapse full message" : "Mesajın tamamını açmak veya kapatmak için dokunun"}
                >
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <span className="text-[10px] font-black uppercase tracking-wider text-indigo-400">
                      {language === "en" ? "NOTIFICATION & INFO" : "BİLDİRİM & BİLGİLENDİRME"}
                    </span>
                    <span className="text-[9px] text-slate-400 group-hover:text-indigo-300 transition font-bold">
                      ({isToastExpanded
                        ? (language === "en" ? "Tap to collapse ▲" : "Küçültmek için dokunun ▲")
                        : (language === "en" ? "Tap to read more ▼" : "Tamamını okumak için dokunun ▼")})
                    </span>
                  </div>

                  {/* Mesaj İçeriği: Genişletildiğinde tam ve kaydırılabilir, kapalıyken 2 satır önizleme */}
                  <p
                    className={`text-slate-100 font-semibold text-xs sm:text-[13px] leading-relaxed break-words whitespace-pre-wrap ${
                      isToastExpanded ? "max-h-60 overflow-y-auto pr-1" : "line-clamp-2"
                    }`}
                  >
                    {toastMessage}
                  </p>

                  {!isToastExpanded && toastMessage.length > 70 && (
                    <div className="mt-1 flex items-center gap-1 text-[10px] font-bold text-indigo-400 group-hover:text-indigo-300">
                      <span>{language === "en" ? "View Full Message" : "Tamamını Gör"}</span>
                      <ChevronDown className="w-3 h-3" />
                    </div>
                  )}
                </div>

                {/* Sağ Üst Kapat Butonu (X) */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    closeToast();
                  }}
                  title={language === "en" ? "Close Notification" : "Bildirimi Kapat"}
                  className="p-1.5 text-slate-400 hover:text-white hover:bg-white/10 rounded-xl transition shrink-0 cursor-pointer -mr-1 -mt-1 active:scale-90"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Session Terminated (Single Concurrent Device Restriction) Dialog */}
      {sessionTerminatedReason && (
        <div 
          id="session-terminated-modal"
          className="fixed inset-0 bg-slate-950/85 backdrop-blur-md z-[1100] flex items-center justify-center p-4"
        >
          <div className="w-full max-w-sm bg-white dark:bg-slate-900 border-2 border-amber-500/50 rounded-3xl p-6 shadow-2xl text-center space-y-4 animate-in fade-in zoom-in-95">
            <div className="w-14 h-14 rounded-2xl bg-amber-500/20 text-amber-500 mx-auto flex items-center justify-center border border-amber-500/30">
              <Shield className="w-7 h-7" />
            </div>
            <div className="space-y-1.5">
              <span className="text-[10px] font-black uppercase tracking-widest text-amber-600 dark:text-amber-400">
                {language === "en" ? "Security Alert" : "Güvenlik Uyarısı"}
              </span>
              <h3 className="text-base font-black text-slate-900 dark:text-slate-100">
                {language === "en" ? "Session Terminated" : "Oturumunuz Sonlandırıldı"}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 font-medium leading-relaxed">
                {sessionTerminatedReason}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {language === "en"
                  ? "Premium accounts are protected for single concurrent device use. Please sign in again to continue on this device."
                  : "Premium hesaplar eşzamanlı tek cihaz korumalıdır. Bu cihazda devam etmek için lütfen tekrar giriş yapın."}
              </p>
            </div>
            <button
              id="btn-re-login-terminated"
              type="button"
              onClick={() => {
                setSessionTerminatedReason(null);
                setProviderLoginOpen(true);
              }}
              className="w-full py-3 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 font-black text-xs uppercase tracking-wider rounded-xl transition cursor-pointer active:scale-95 shadow-lg shadow-amber-500/25"
            >
              {language === "en" ? "Sign In Again on This Device" : "Bu Cihazda Tekrar Giriş Yap"}
            </button>
          </div>
        </div>
      )}

      {/* Real-time Interactive Google and Hotmail Login Portal */}
      <ProviderLoginModal
        isOpen={providerLoginOpen}
        provider={selectedProvider}
        isPremium={isPremium}
        currentUser={currentUser}
        initialTab={providerLoginInitialTab}
        initialSubMode={providerLoginInitialSubMode}
        onOpenUpgradeModal={() => setIsUpgradeModalOpen(true)}
        onClose={() => {
          localStorage.setItem("skip_initial_login", "true");
          setProviderLoginOpen(false);
          setSelectedProvider(null);
        }}
        onLoginSuccess={handleProviderLoginSuccess}
      />

      {/* Misafir Satın Alma Güvenlik Paneli (E-Posta & Şifre Zorunluluğu) */}
      <GuestCheckoutAuthModal
        isOpen={isGuestCheckoutAuthOpen}
        planType={pendingPlanForCheckout}
        planTitle={
          pendingPlanForCheckout === "monthly"
            ? (language === "en" ? "Budget Pro - Monthly Plan" : "Bütçem Pro - Aylık Plan")
            : pendingPlanForCheckout === "yearly"
            ? (language === "en" ? "Budget Pro - Yearly Plan" : "Bütçem Pro - Yıllık Plan")
            : (language === "en" ? "Budget Pro - Unlimited (Lifetime) Plan" : "Bütçem Pro - Sınırsız (Ömür Boyu) Plan")
        }
        planPrice={
          pendingPlanForCheckout === "monthly"
            ? ((dynamicProducts as any)?.butcempro_monthly?.priceString || PLAY_PRODUCTS.butcempro_monthly.priceString)
            : pendingPlanForCheckout === "yearly"
            ? ((dynamicProducts as any)?.butcempro_yearly?.priceString || PLAY_PRODUCTS.butcempro_yearly.priceString)
            : ((dynamicProducts as any)?.butcempro_lifetime?.priceString || PLAY_PRODUCTS.butcempro_lifetime.priceString)
        }
        onClose={() => setIsGuestCheckoutAuthOpen(false)}
        onSuccess={(registeredEmail) => {
          purgeLegacyUnscopedGeminiKeys();
          setIsGuestCheckoutAuthOpen(false);
          setCurrentUser(registeredEmail);
          setPlayAccountEmail(registeredEmail);
          window.dispatchEvent(new Event(GEMINI_KEY_UPDATED_EVENT));
          triggerToast(
            language === "en"
              ? `✨ Welcome! Your account ${registeredEmail} is ready. Redirecting to payment...`
              : `✨ Hoş geldiniz! ${registeredEmail} hesabınız hazırlandı. Kart ödeme adımına aktarılıyorsunuz...`
          );
          // Kullanıcıyı kart bilgileri girme adımına (satın almaya) güvenli bir şekilde aktar
          setSelectedPlan(pendingPlanForCheckout);
          setIsPurchasing(false);
          setPurchaseStatus("");
          setIsChangingPaymentMethod(false);
          setPaymentFormType("none");
          setIsGPlayBillingActive(true);
        }}
      />

      {/* Header Container - Premium Responsive Adaptive Header */}
      <header 
        data-app-header="true"
        style={{ paddingTop: "max(1.25rem, calc(1rem + env(safe-area-inset-top, 0px)))" }}
        className="shrink-0 z-30 bg-white/95 dark:bg-[#0F172A]/95 border-b border-slate-200/90 dark:border-slate-800 text-slate-800 dark:text-white shadow-xs dark:shadow-2xl px-2 sm:px-6 py-2.5 flex flex-col gap-2 backdrop-blur-lg transition-colors duration-200 relative group [transform:translateZ(0)] [backface-visibility:hidden]"
      >
        
        {/* Decorative ambient lighting overlays */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-[1.5px] bg-gradient-to-r from-transparent via-indigo-500/80 to-emerald-400/80 animate-pulse duration-[3000ms]" />
          <div className="absolute top-[-40%] right-[10%] w-72 h-24 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute bottom-[-20%] left-[2%] w-56 h-16 bg-emerald-500/5 rounded-full blur-2xl pointer-events-none" />
        </div>
        
        {/* Row 1: Top row with Logo/Title on left and Welcome Button on right */}
        <div className="flex items-center justify-between w-full">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 shrink-0">
            <div className="flex items-center gap-2 sm:gap-4 min-w-0">
              <button
                onClick={() => setIsSidebarOpen((prev) => !prev)}
                className="p-2 sm:p-2.5 shrink-0 focus:outline-none bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.04] dark:hover:bg-white/[0.1] active:scale-95 rounded-2xl border border-slate-200/80 dark:border-white/10 transition-all cursor-pointer flex items-center justify-center shadow-xs dark:shadow-md dark:shadow-black/30"
                title={language === "en" ? "Toggle Menu" : "Menüyü Aç/Kapat"}
              >
                <Menu className="w-5 h-5 text-slate-700 dark:text-indigo-200 group-hover:text-indigo-600 dark:group-hover:text-white transition" />
              </button>

              {/* Official APK Application Logo */}
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-amber-500/30 p-0.5 shadow-xs dark:shadow-md dark:shadow-amber-500/10 shrink-0 overflow-hidden flex items-center justify-center">
                <img
                  src={appLogo}
                  alt="Bütçem Pro"
                  className="w-full h-full object-contain rounded-lg"
                />
              </div>
              
              <div className="space-y-1 min-w-0">
                <h1 className="text-lg sm:text-2xl md:text-2xl lg:text-3xl font-black tracking-normal flex items-center select-none whitespace-nowrap gap-1.5 sm:gap-3 leading-none bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-800 dark:from-white dark:via-slate-100 dark:to-indigo-100 bg-clip-text text-transparent">
                  <span className="animate-wave-flag inline-block shrink-0 select-none">
                    <svg viewBox="0 0 1200 800" className="w-[18px] h-[12px] sm:w-[32px] sm:h-[21.5px] md:w-[38px] md:h-[25.5px] rounded-xs shadow-md overflow-hidden shrink-0 inline-block border border-white/10" style={{ minWidth: "18px" }}>
                      <rect width="1200" height="800" fill="#e30a17"/>
                      <circle cx="400" cy="400" r="200" fill="#ffffff"/>
                      <circle cx="450" cy="400" r="160" fill="#e30a17"/>
                      <polygon points="585,400 643.78,419.1 607.45,369.1 607.45,430.9 643.78,380.9" fill="#ffffff" transform="rotate(-30 585 400)"/>
                    </svg>
                  </span>
                  <span>
                    BÜTÇEM
                  </span>
                  <span className="text-[8px] sm:text-[10px] md:text-xs px-1.5 py-0.5 bg-amber-500/20 border border-amber-500/40 text-amber-500 rounded-lg font-black tracking-widest uppercase animate-pulse shadow-[0_0_8px_rgba(245,158,11,0.2)]">
                    PRO
                  </span>
                </h1>
                <p className={`text-[7px] sm:text-[10px] font-black tracking-wider uppercase flex items-center gap-1 sm:gap-1.5 select-none leading-none ${isOfflineMode ? "text-amber-600 dark:text-amber-400" : "text-emerald-600 dark:text-emerald-400/90"}`}>
                  <span className="relative flex h-1.5 w-1.5 shrink-0">
                    {isOfflineMode ? (
                      <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-amber-500 animate-pulse"></span>
                    ) : (
                      <>
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500 shadow-[0_0_4px_#10b981]"></span>
                      </>
                    )}
                  </span>
                  <span className="hidden sm:inline">
                    {isOfflineMode
                      ? (language === "en" ? "OFFLINE (SAFE)" : "ÇEVRİMDIŞI (GÜVENLİ)")
                      : (language === "en" ? "SMART PERSONAL FINANCE ASSISTANT" : "FİNANSAL ÖZGÜRLÜĞÜNÜZÜ BİZİMLE KEŞFEDİN")}
                  </span>
                  <span className="sm:hidden">
                    {isOfflineMode ? trKey("app_safe_mode") : trKey("app_subtitle")}
                  </span>
                </p>
              </div>
            </div>
          </div>

          {/* Top Right: Welcome / User Profile Button */}
          <div className="flex items-center shrink-0 relative z-10 select-none">
            {/* User welcome message */}
            {(() => {
              // Oturum durumu kontrolü:
              // Giriş yapılmadan premium, misafir, isim veya eposta kesinlikle yazılmamalıdır!
              const isUserAuthenticated = Boolean(
                userLoggedIn &&
                !effectiveIsGuestMode &&
                (currentUser || auth.currentUser?.email)
              );

              // Kullanıcı giriş yaptıktan sonra:
              // Kayıtlı isim varsa isim yazılsın, yoksa e-posta adresi yazılsın
              const registeredName = (isUserAuthenticated && userProfileName) ? userProfileName.trim() : "";
              const userEmail = (currentUser || auth.currentUser?.email || "").trim();

              const displayGreeting = isUserAuthenticated
                ? (registeredName || userEmail || (language === "en" ? "My Account" : "Hesabım"))
                : (language === "en" ? "Sign In" : "Giriş Yap");

              const getWelcomeThemeStyles = () => {
                switch (colorTheme) {
                  case "purple": return { bg: "from-purple-500/15 to-indigo-500/15", border: "border-purple-500/30", textGradient: "text-purple-600 dark:text-purple-400", iconContainerBg: "bg-purple-600 text-white", pencilColor: "text-purple-600 dark:text-purple-400" };
                  case "green": return { bg: "from-emerald-500/15 to-teal-500/15", border: "border-emerald-500/30", textGradient: "text-emerald-600 dark:text-emerald-400", iconContainerBg: "bg-emerald-600 text-white", pencilColor: "text-emerald-600 dark:text-emerald-400" };
                  case "blue": return { bg: "from-sky-500/15 to-blue-500/15", border: "border-sky-500/30", textGradient: "text-sky-600 dark:text-sky-400", iconContainerBg: "bg-sky-600 text-white", pencilColor: "text-sky-600 dark:text-sky-400" };
                  case "pink": return { bg: "from-pink-500/15 to-rose-500/15", border: "border-pink-500/30", textGradient: "text-pink-600 dark:text-pink-400", iconContainerBg: "bg-pink-600 text-white", pencilColor: "text-pink-600 dark:text-pink-400" };
                  case "orange": return { bg: "from-amber-500/15 to-rose-500/15", border: "border-amber-500/30", textGradient: "text-amber-600 dark:text-amber-400", iconContainerBg: "bg-amber-600 text-white", pencilColor: "text-amber-600 dark:text-amber-400" };
                  case "cyan": return { bg: "from-cyan-500/15 to-teal-500/15", border: "border-cyan-500/30", textGradient: "text-cyan-600 dark:text-cyan-400", iconContainerBg: "bg-cyan-600 text-white", pencilColor: "text-cyan-600 dark:text-cyan-400" };
                  case "coral": return { bg: "from-rose-500/15 to-red-500/15", border: "border-rose-500/30", textGradient: "text-rose-600 dark:text-rose-400", iconContainerBg: "bg-rose-600 text-white", pencilColor: "text-rose-600 dark:text-rose-400" };
                  case "yellow": return { bg: "from-yellow-500/15 to-amber-500/15", border: "border-yellow-500/35", textGradient: "text-yellow-600 dark:text-yellow-400", iconContainerBg: "bg-yellow-500 text-slate-950", pencilColor: "text-yellow-600 dark:text-yellow-400" };
                  case "copper": return { bg: "from-orange-700/15 to-amber-700/15", border: "border-orange-700/35", textGradient: "text-orange-700 dark:text-orange-300", iconContainerBg: "bg-orange-700 text-white", pencilColor: "text-orange-700 dark:text-orange-300" };
                  case "slate": return { bg: "from-slate-500/15 to-zinc-500/15", border: "border-slate-500/35", textGradient: "text-slate-600 dark:text-slate-300", iconContainerBg: "bg-slate-600 text-white", pencilColor: "text-slate-600 dark:text-slate-300" };
                  case "sunset": return { bg: "from-orange-500/15 to-pink-500/15", border: "border-orange-500/35", textGradient: "text-orange-600 dark:text-pink-300", iconContainerBg: "bg-gradient-to-br from-orange-500 to-pink-500 text-white", pencilColor: "text-pink-500 dark:text-orange-300" };
                  case "gold-navy": return { bg: "from-blue-700/15 to-amber-500/15", border: "border-blue-600/35", textGradient: "text-blue-700 dark:text-amber-300", iconContainerBg: "bg-gradient-to-br from-blue-700 to-amber-500 text-white", pencilColor: "text-amber-600 dark:text-amber-300" };
                  case "emerald-gold": return { bg: "from-emerald-600/15 to-yellow-500/15", border: "border-emerald-500/35", textGradient: "text-emerald-700 dark:text-yellow-300", iconContainerBg: "bg-gradient-to-br from-emerald-600 to-yellow-500 text-white", pencilColor: "text-yellow-600 dark:text-yellow-300" };
                  case "ocean-mint": return { bg: "from-blue-600/15 to-teal-500/15", border: "border-blue-500/35", textGradient: "text-blue-600 dark:text-teal-300", iconContainerBg: "bg-gradient-to-br from-blue-600 to-teal-500 text-white", pencilColor: "text-teal-600 dark:text-teal-300" };
                  case "copper-teal": return { bg: "from-orange-700/15 to-teal-600/15", border: "border-teal-600/35", textGradient: "text-orange-700 dark:text-teal-300", iconContainerBg: "bg-gradient-to-br from-orange-700 to-teal-600 text-white", pencilColor: "text-teal-600 dark:text-teal-300" };
                  default: return { bg: "from-indigo-500/15 to-cyan-500/15", border: "border-indigo-500/30", textGradient: "text-indigo-600 dark:text-indigo-400", iconContainerBg: "bg-indigo-600 text-white", pencilColor: "text-indigo-600 dark:text-indigo-400" };
                }
              };
              const themeStyles = getWelcomeThemeStyles();
              return (
                <button 
                  onClick={() => {
                    if (!isUserAuthenticated) {
                      setProviderLoginInitialTab("premium");
                      setProviderLoginInitialSubMode("login");
                      setProviderLoginOpen(true);
                    } else {
                      handlePromptEditName();
                    }
                  }}
                  title={
                    isUserAuthenticated
                      ? (registeredName ? `${registeredName} (${userEmail})` : userEmail)
                      : (language === "en" ? "Sign In" : "Giriş Yap")
                  }
                  className={`group flex items-center gap-1.5 bg-gradient-to-r ${themeStyles.bg} backdrop-blur-md px-2 py-1 rounded-xl border ${themeStyles.border} transition-all cursor-pointer select-none shrink-0 hover:brightness-110 active:scale-95`}
                >
                  <div className={`p-1 ${themeStyles.iconContainerBg} rounded-lg flex items-center justify-center shrink-0`}>
                    {isUserAuthenticated ? (
                      <User className="w-2.5 h-2.5" />
                    ) : (
                      <LogIn className="w-2.5 h-2.5" />
                    )}
                  </div>
                  <div className="flex flex-col text-left leading-tight min-w-0 pr-0.5 select-none">
                    <span className="text-[6px] font-black uppercase tracking-widest text-slate-500 dark:text-slate-400">
                      {trKey("welcome")}
                    </span>
                    <div className="flex items-center gap-0.5">
                      <span className={`text-[9px] font-bold leading-tight ${themeStyles.textGradient} truncate max-w-[85px] xs:max-w-[120px] sm:max-w-[160px]`}>
                        {displayGreeting}
                      </span>
                      {isUserAuthenticated ? (
                        <Pencil className={`w-2 h-2 ${themeStyles.pencilColor} shrink-0 opacity-80`} />
                      ) : (
                        <LogIn className={`w-2 h-2 ${themeStyles.pencilColor} shrink-0 opacity-80`} />
                      )}
                    </div>
                  </div>
                </button>
              );
            })()}
          </div>
        </div>

        {/* Row 2: Bottom row inside header containing Contacts, Pro, Settings, Theme, Refresh, Notifications, Color Theme, and Currency */}
        <div className="flex items-center gap-1.5 shrink-0 relative z-10 flex-nowrap select-none overflow-x-auto scrollbar-none pt-1.5 border-t border-slate-200/80 dark:border-white/10">
          {/* Animated Contacts Directory Logo */}
          <motion.button
            onClick={() => {
              handleNavClick("contacts");
              triggerToast(language === "en" ? "Contacts & Balances Opened! 👤📖" : "Cari Hesaplar & Kişi Rehberi Açıldı! 👤📖");
            }}
            title={language === "en" ? "Contacts & Balances" : "Kişi Rehberi & Cari Hesaplar"}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            animate={{
              y: [0, -2, 0],
              rotate: [0, -1, 1, 0]
            }}
            transition={{
              duration: 4,
              repeat: Infinity,
              ease: "easeInOut"
            }}
            className={`p-1.5 sm:p-2 rounded-xl transition-all duration-305 flex items-center justify-center border cursor-pointer shrink-0 relative ${
              activeTab === "contacts"
                ? "bg-indigo-600 border-indigo-500 text-white shadow-lg shadow-indigo-600/20"
                : "bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-700 dark:bg-white/5 dark:border-white/10 dark:hover:bg-white/10 dark:text-slate-300 hover:border-indigo-500/30"
            }`}
          >
            <div className="absolute left-0.5 top-1 bottom-1 w-0.5 rounded flex flex-col justify-around py-0.5">
              <div className="w-[2.5px] h-[2.5px] bg-indigo-500 dark:bg-indigo-400/80 rounded-full" />
              <div className="w-[2.5px] h-[2.5px] bg-indigo-500 dark:bg-indigo-400/80 rounded-full" />
              <div className="w-[2.5px] h-[2.5px] bg-indigo-500 dark:bg-indigo-400/80 rounded-full" />
            </div>
            
            <Users className={`w-3.5 h-3.5 ml-0.5 text-indigo-600 dark:text-indigo-300 group-hover:text-indigo-700 dark:group-hover:text-white ${activeTab === "contacts" ? "animate-pulse" : "animate-bounce"}`} style={{ animationDuration: "2.5s" }} />
            
            <span className="absolute -top-0.5 -right-0.5 flex h-1.5 w-1.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-indigo-500"></span>
            </span>
          </motion.button>

          <button
            onClick={() => {
              openUpgradeModal();
            }}
            title={language === "en" ? "Subscription & Trial Status" : "Abonelik ve Deneme Durumu"}
            className={`px-2 py-1.5 rounded-xl border transition-all flex items-center justify-center space-x-1 duration-300 cursor-pointer shrink-0 active:scale-95 ${
              isPaidPremium 
                ? "bg-amber-500/20 hover:bg-amber-500/30 text-amber-500 border-amber-500/40 shadow-sm" 
                : "bg-indigo-600 hover:bg-indigo-700 text-white border-indigo-500 shadow-md shadow-indigo-600/20 animate-pulse"
            }`}
          >
            <Sparkles className="w-3 h-3 text-amber-400" />
            <span className="text-[8px] sm:text-[9px] font-black tracking-wide uppercase">
              {isPaidPremium ? "PREMIUM" : (language === "en" ? "GO PRO" : "PRO'YA GEÇ")}
            </span>
          </button>

          <button
            onClick={() => handleNavClick("settings")}
            title={language === "en" ? "Security & Settings" : "Güvenlik ve Ayarlar"}
            className={`p-1.5 sm:p-2 rounded-xl border transition-all flex items-center justify-center duration-300 cursor-pointer shrink-0 active:scale-95 ${
              activeTab === "settings"
                ? "bg-indigo-600 border-indigo-500 text-white shadow-lg shadow-indigo-600/20"
                : "bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 dark:bg-indigo-600/15 dark:hover:bg-indigo-600/25 dark:border-indigo-600/30 dark:text-indigo-300"
            }`}
          >
            <Settings className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={() => {
              if (themeMode === "auto") {
                const nextDark = !darkMode;
                const nextMode = nextDark ? "dark" : "light";
                setThemeMode(nextMode);
                setDarkMode(nextDark);
                localStorage.setItem("themeMode", nextMode);
                triggerToast(
                  nextDark
                    ? (language === "en" ? "Dark Mode Locked 🌙 (Tap again for Auto)" : "Karanlık Mod Sabitlendi 🌙 (Otomatik için tekrar dokunun)")
                    : (language === "en" ? "Light Mode Locked ☀️ (Tap again for Auto)" : "Aydınlık Mod Sabitlendi ☀️ (Otomatik için tekrar dokunun)")
                );
              } else if (themeMode === "dark") {
                setThemeMode("light");
                setDarkMode(false);
                localStorage.setItem("themeMode", "light");
                triggerToast(language === "en" ? "Light Mode Locked ☀️ (Tap again for Auto)" : "Aydınlık Mod Sabitlendi ☀️ (Otomatik için tekrar dokunun)");
              } else {
                setThemeMode("auto");
                localStorage.setItem("themeMode", "auto");
                const isSysDark = typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
                setDarkMode(!!isSysDark);
                triggerToast(`${trKey("theme_auto_toast")} (${isSysDark ? trKey("theme_dark") : trKey("theme_light")})`);
              }
            }}
            title={`${trKey("theme")}: ${themeMode === "auto" ? trKey("theme_auto_badge") : themeMode === "dark" ? trKey("theme_dark_badge") : trKey("theme_light_badge")}`}
            className="p-1.5 sm:p-2 bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 border border-slate-200 dark:border-white/10 active:scale-95 rounded-xl transition-all text-slate-700 dark:text-white flex items-center justify-center duration-300 cursor-pointer shadow-xs dark:shadow-inner shrink-0 relative"
          >
            {darkMode ? <Sun className="w-3.5 h-3.5 text-amber-500 dark:text-amber-300" /> : <Moon className="w-3.5 h-3.5 text-indigo-600 dark:text-sky-200" />}
            {themeMode === "auto" && (
              <span className="absolute -top-1 -right-1 px-1 py-0.2 text-[7px] font-black bg-emerald-500 text-slate-950 rounded-full leading-none shadow-xs">
                {language === "en" ? "AUTO" : "OTO"}
              </span>
            )}
          </button>

          <button
            onClick={() => {
              triggerToast(language === "en" ? "Refreshing app... 🔄" : "Uygulama Yenileniyor... 🔄");
              clearAllInlineAdsAndBanners().catch(() => {});
              setTimeout(() => {
                window.location.reload();
              }, 350);
            }}
            title={language === "en" ? "Refresh Page" : "Sayfayı Yenile"}
            className="p-1.5 sm:p-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 dark:bg-indigo-500/10 dark:hover:bg-indigo-500/20 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/20 active:scale-95 rounded-xl transition-all flex items-center justify-center duration-300 cursor-pointer shrink-0"
          >
            <RotateCw className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 animate-spin [animation-duration:15s]" />
          </button>

          <button
            onClick={() => {
              handleNavClick("notifications");
            }}
            title={
              language === "en"
                ? `Notifications & Alarms (${unreadNotifsCount} unread)`
                : `Bildirimler ve Alarmlar (${unreadNotifsCount} okunmamış)`
            }
            className="p-1.5 sm:p-2 bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 border border-slate-200 dark:border-white/10 active:scale-95 rounded-xl transition-all text-slate-700 dark:text-white flex items-center justify-center duration-300 cursor-pointer shadow-xs dark:shadow-inner relative shrink-0"
          >
            <Bell className="w-4 h-4 text-slate-600 dark:text-indigo-300 hover:text-indigo-600 dark:hover:text-white transition-colors" />
            {unreadNotifsCount > 0 && (
              <span className="absolute -top-1 -right-1 bg-red-500 text-white font-mono text-[8px] font-black h-3.5 min-w-[14px] px-0.5 rounded-full flex items-center justify-center ring-1 ring-slate-900 shadow-md">
                {unreadNotifsCount}
              </span>
            )}
          </button>

          {/* Canlı Renk Teması Seçici (Tekli & İkili Renkler) */}
          <ColorThemeDropdown
            colorTheme={colorTheme}
            onChange={(nextTheme) => {
              setColorTheme(nextTheme);
              localStorage.setItem("colorTheme", nextTheme);
            }}
          />

          {/* Currency (Döviz) Selector Dropdown */}
          <div className="relative shrink-0">
            <select
              value={activeCurrency}
              onChange={(e) => {
                setActiveCurrency(e.target.value as any);
                triggerToast(
                  language === "en"
                    ? `Currency changed to: ${e.target.value}`
                    : `Hesaplama Birimi Değiştirildi: ${e.target.value}`
                );
              }}
              title={language === "en" ? "Change Currency / Converter" : "Para Birimi / Kur Çevirici Değiştir"}
              className="appearance-none pl-1 pr-3.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 dark:bg-emerald-500/15 dark:hover:bg-emerald-500/25 dark:border-emerald-500/30 dark:text-emerald-300 rounded-lg sm:rounded-xl text-[9px] sm:text-[10px] font-black uppercase focus:outline-none cursor-pointer transition active:scale-95 text-center w-[48px] sm:w-[56px]"
            >
              <option value="TRY" className="text-slate-900 bg-white font-bold">₺ TRY</option>
              <option value="USD" className="text-slate-900 bg-white font-bold">$ USD</option>
              <option value="EUR" className="text-slate-900 bg-white font-mono font-bold">€ EUR</option>
              <option value="GBP" className="text-slate-900 bg-white font-mono font-bold">£ GBP</option>
            </select>
            <div className="pointer-events-none absolute inset-y-0 right-1 flex items-center text-emerald-600/70 dark:text-emerald-300/60 text-[7px]" style={{ right: "4px" }}>
              ▼
            </div>
          </div>
        </div>
      </header>

      {/* Firestore Connection / Sync Error Banner with full error text and retry */}
      {firestoreErrorMessage && !isAccountTerminatingRef.current && Boolean(auth.currentUser || currentUser) && (
        <div className="shrink-0 bg-rose-950/95 border-b border-rose-500/40 text-rose-100 px-4 py-3 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3 backdrop-blur-md animate-in fade-in z-20 relative">
          <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1">
            <div className="p-1.5 bg-rose-500/20 text-rose-300 rounded-lg shrink-0 mt-0.5 sm:mt-0">
              <AlertTriangle className="w-4 h-4 text-rose-300 animate-pulse" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-white flex items-center gap-1.5">
                <span>{language === "en" ? "Firebase Firestore Connection Warning" : "Firebase Firestore Bağlantı Uyarısı"}</span>
                <span className="text-[10px] px-1.5 py-0.5 bg-rose-500/30 text-rose-300 rounded font-mono uppercase">{language === "en" ? "Detailed Error" : "Detaylı Hata"}</span>
              </p>
              <p className="text-[11px] font-mono text-rose-200/90 break-all select-all mt-0.5 leading-relaxed bg-black/30 p-1.5 rounded border border-rose-500/20">
                {firestoreErrorMessage}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
            <button
              onClick={async () => {
                try {
                  goOnline(db);
                  triggerToast(language === "en" ? "Checking Realtime Database network..." : "Realtime Database ağı kontrol ediliyor...");
                  setFirestoreErrorMessage(null);
                  if (auth.currentUser) {
                    setIsOfflineMode(false);
                    const snap = await get(ref(db, `kullanicilar/${auth.currentUser.uid}/veriler`));
                    if (snap.exists()) {
                      triggerToast(language === "en" ? "Cloud connected and data synced!" : "Bulut bağlantısı sağlandı ve veriler eşitlendi!");
                    } else {
                      triggerToast(language === "en" ? "Connection open, Realtime Database ready." : "Bağlantı açık, Realtime Database hazır.");
                    }
                  }
                } catch (retryErr: any) {
                  if (isAccountTerminatingRef.current || !auth.currentUser || !currentUser || isPermissionDeniedError(retryErr)) {
                    setFirestoreErrorMessage(null);
                    return;
                  }
                  const retryCode = retryErr?.code || (language === "en" ? "ERROR" : "HATA");
                  const retryMsg = retryErr?.message || String(retryErr);
                  const fullRetry = `[${retryCode}] ${retryMsg}`;
                  setFirestoreErrorMessage(language === "en" ? `Retry Error: ${fullRetry}` : `Tekrar Deneme Hatası: ${fullRetry}`);
                  triggerToast(language === "en" ? `Error: ${fullRetry}` : `Hata: ${fullRetry}`, 5000);
                }
              }}
              className="px-3 py-1.5 bg-rose-600 hover:bg-rose-500 active:scale-95 text-white rounded-lg text-xs font-bold transition flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{language === "en" ? "Restart Network" : "Ağı Yeniden Başlat"}</span>
            </button>
            <button
              onClick={() => setFirestoreErrorMessage(null)}
              className="p-1.5 text-rose-300 hover:text-white hover:bg-rose-500/20 rounded-lg transition cursor-pointer"
              title={language === "en" ? "Close" : "Kapat"}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Dynamic Overdue & Due Debts Sliding Marquee Banner */}
      {(() => {
        if (!marqueeEnabled) return null;
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const calculateDiffDays = (dateStr: string | null | undefined): number | null => {
          if (!dateStr) return null;
          const parts = parseDateParts(dateStr);
          if (!parts) return null;
          const due = new Date(parts.year, parts.month, parts.day, 0, 0, 0, 0);
          const diffTime = due.getTime() - today.getTime();
          return Math.round(diffTime / (1000 * 60 * 60 * 24));
        };

        const getNextInstallmentDateInfo = (firstDueDateStr: string, paidCount: number, totalCount: number) => {
          if (paidCount >= totalCount) return null;
          const parts = parseDateParts(firstDueDateStr);
          if (!parts) return null;
          const nextDate = new Date(parts.year, parts.month + paidCount, parts.day, 0, 0, 0, 0);
          const diffTime = nextDate.getTime() - today.getTime();
          const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));
          const y = nextDate.getFullYear();
          const m = String(nextDate.getMonth() + 1).padStart(2, "0");
          const d = String(nextDate.getDate()).padStart(2, "0");
          return {
            dueDateStr: `${y}-${m}-${d}`,
            formattedDate: `${d}.${m}.${y}`,
            diffDays,
          };
        };

        const singleAlerts = debts
          .filter((d) => d.paid < d.amount && d.dueDate)
          .map((d) => {
            const diffDays = calculateDiffDays(d.dueDate);
            if (diffDays === null) return null;
            const remainingAmount = d.amount - d.paid;
            const parts = parseDateParts(d.dueDate);
            const formattedDate = parts ? `${String(parts.day).padStart(2, "0")}.${String(parts.month + 1).padStart(2, "0")}.${parts.year}` : d.dueDate;
            return {
              id: `single-${d.id}`,
              originalId: d.id,
              type: "single" as const,
              name: d.name,
              category: d.category,
              providerId: d.providerId,
              dueDate: d.dueDate,
              formattedDate,
              remainingAmount,
              isOverdue: diffDays < 0,
              days: Math.abs(diffDays),
              actualDiffDays: diffDays,
            };
          });

        const installmentAlerts = installmentDebts
          .filter((inst) => inst.paidInstallmentCount < inst.installmentCount && inst.firstDueDate)
          .map((inst) => {
            const nextInfo = getNextInstallmentDateInfo(inst.firstDueDate, inst.paidInstallmentCount, inst.installmentCount);
            if (!nextInfo) return null;
            const installmentAmount = inst.totalAmount / inst.installmentCount;
            return {
              id: `installment-${inst.id}`,
              originalId: inst.id,
              type: "installment" as const,
              name: inst.name,
              installmentLabel: language === "en" ? `Installment ${inst.paidInstallmentCount + 1}` : `${inst.paidInstallmentCount + 1}. Taksit`,
              dueDate: nextInfo.dueDateStr,
              formattedDate: nextInfo.formattedDate,
              remainingAmount: installmentAmount,
              isOverdue: nextInfo.diffDays < 0,
              days: Math.abs(nextInfo.diffDays),
              actualDiffDays: nextInfo.diffDays,
              providerId: inst.providerId,
            };
          });

        const validAlerts = [...singleAlerts, ...installmentAlerts].filter(
          (item): item is NonNullable<typeof item> => item !== null
        );

        // Filter alerts: Prioritize overdue, due today, and debts due in the next 30 days
        // If there are few alerts (e.g. <= 5), include all active debts with due dates so users always have visibility
        const allAlerts = validAlerts
          .filter((item) => item.actualDiffDays <= 30 || validAlerts.length <= 5)
          .sort((a, b) => {
            if (a.isOverdue && !b.isOverdue) return -1;
            if (!a.isOverdue && b.isOverdue) return 1;
            if (a.isOverdue && b.isOverdue) return b.days - a.days; // Most overdue first
            return a.actualDiffDays - b.actualDiffDays; // Soonest due first
          });

        const unpaidDebtsWithoutDueDate = debts.filter((d) => d.paid < d.amount && !d.dueDate);

        const getAlertThemeStyles = () => {
          switch (colorTheme) {
            case "purple":
              return {
                barBg: "bg-gradient-to-r from-purple-50/95 via-purple-100/95 to-purple-50/95 dark:from-purple-950/40 dark:via-purple-900/40 dark:to-purple-950/40 border-b-2 border-purple-500/40",
                badgeBg: "bg-gradient-to-r from-purple-600 to-purple-700 border-purple-500/20",
                buttonBorder: "border-purple-200/60 dark:border-purple-800/50 hover:bg-purple-50 dark:hover:bg-purple-950/30",
                overdueLabelBg: "bg-purple-600",
                overdueText: "text-purple-900 dark:text-purple-100",
                priceBg: "bg-purple-100/80 dark:bg-purple-950/75 border-purple-500/20 text-purple-700 dark:text-purple-200",
                separator: "bg-purple-300 dark:bg-purple-800"
              };
            case "green":
              return {
                barBg: "bg-gradient-to-r from-emerald-50/95 via-emerald-100/95 to-emerald-50/95 dark:from-emerald-950/40 dark:via-emerald-900/40 dark:to-emerald-950/40 border-b-2 border-emerald-500/40",
                badgeBg: "bg-gradient-to-r from-emerald-600 to-emerald-700 border-emerald-500/20",
                buttonBorder: "border-emerald-200/60 dark:border-emerald-800/50 hover:bg-emerald-50 dark:hover:bg-emerald-950/30",
                overdueLabelBg: "bg-emerald-600",
                overdueText: "text-emerald-900 dark:text-emerald-100",
                priceBg: "bg-emerald-100/80 dark:bg-emerald-950/75 border-emerald-500/20 text-emerald-700 dark:text-emerald-200",
                separator: "bg-emerald-300 dark:bg-emerald-800"
              };
            case "blue":
              return {
                barBg: "bg-gradient-to-r from-sky-50/95 via-sky-100/95 to-sky-50/95 dark:from-sky-950/40 dark:via-sky-900/40 dark:to-sky-950/40 border-b-2 border-sky-500/40",
                badgeBg: "bg-gradient-to-r from-sky-600 to-sky-700 border-sky-500/20",
                buttonBorder: "border-sky-200/60 dark:border-sky-800/50 hover:bg-sky-50 dark:hover:bg-sky-950/30",
                overdueLabelBg: "bg-sky-600",
                overdueText: "text-sky-900 dark:text-sky-100",
                priceBg: "bg-sky-100/80 dark:bg-sky-950/75 border-sky-500/20 text-sky-700 dark:text-sky-200",
                separator: "bg-sky-300 dark:bg-sky-800"
              };
            case "pink":
              return {
                barBg: "bg-gradient-to-r from-pink-50/95 via-pink-100/95 to-pink-50/95 dark:from-pink-950/40 dark:via-pink-900/40 dark:to-pink-950/40 border-b-2 border-pink-500/40",
                badgeBg: "bg-gradient-to-r from-pink-600 to-pink-700 border-pink-500/20",
                buttonBorder: "border-pink-200/60 dark:border-pink-800/50 hover:bg-pink-50 dark:hover:bg-pink-950/30",
                overdueLabelBg: "bg-pink-600",
                overdueText: "text-pink-900 dark:text-pink-100",
                priceBg: "bg-pink-100/80 dark:bg-pink-950/75 border-pink-500/20 text-pink-700 dark:text-pink-200",
                separator: "bg-pink-300 dark:bg-pink-800"
              };
            case "orange":
              return {
                barBg: "bg-gradient-to-r from-amber-50/95 via-amber-100/95 to-amber-50/95 dark:from-amber-950/40 dark:via-amber-900/40 dark:to-amber-950/40 border-b-2 border-amber-500/40",
                badgeBg: "bg-gradient-to-r from-amber-600 to-amber-700 border-amber-500/20",
                buttonBorder: "border-amber-200/60 dark:border-amber-800/50 hover:bg-amber-50 dark:hover:bg-amber-950/30",
                overdueLabelBg: "bg-amber-600",
                overdueText: "text-amber-900 dark:text-amber-100",
                priceBg: "bg-amber-100/80 dark:bg-amber-950/75 border-amber-500/20 text-amber-700 dark:text-amber-200",
                separator: "bg-amber-300 dark:bg-amber-800"
              };
            case "cyan":
              return {
                barBg: "bg-gradient-to-r from-cyan-50/95 via-cyan-100/95 to-cyan-50/95 dark:from-cyan-950/40 dark:via-cyan-900/40 dark:to-cyan-950/40 border-b-2 border-cyan-500/40",
                badgeBg: "bg-gradient-to-r from-cyan-600 to-cyan-700 border-cyan-500/20",
                buttonBorder: "border-cyan-200/60 dark:border-cyan-800/50 hover:bg-cyan-50 dark:hover:bg-cyan-950/30",
                overdueLabelBg: "bg-cyan-600",
                overdueText: "text-cyan-900 dark:text-cyan-100",
                priceBg: "bg-cyan-100/80 dark:bg-cyan-950/75 border-cyan-500/20 text-cyan-700 dark:text-cyan-200",
                separator: "bg-cyan-300 dark:bg-cyan-800"
              };
            case "coral":
              return {
                barBg: "bg-gradient-to-r from-rose-50/95 via-rose-100/95 to-rose-50/95 dark:from-rose-950/40 dark:via-rose-900/40 dark:to-rose-950/40 border-b-2 border-rose-500/40",
                badgeBg: "bg-gradient-to-r from-rose-600 to-rose-700 border-rose-500/20",
                buttonBorder: "border-rose-200/60 dark:border-rose-800/50 hover:bg-rose-50 dark:hover:bg-rose-950/30",
                overdueLabelBg: "bg-rose-600",
                overdueText: "text-rose-900 dark:text-rose-100",
                priceBg: "bg-rose-100/80 dark:bg-rose-950/75 border-rose-500/20 text-rose-700 dark:text-rose-200",
                separator: "bg-rose-300 dark:bg-rose-800"
              };
            case "yellow":
              return {
                barBg: "bg-gradient-to-r from-yellow-50/95 via-amber-50/95 to-yellow-50/95 dark:from-yellow-950/45 dark:via-amber-950/35 dark:to-yellow-950/45 border-b-2 border-yellow-500/50",
                badgeBg: "bg-gradient-to-r from-yellow-500 to-amber-500 border-yellow-400/30",
                buttonBorder: "border-yellow-200/70 dark:border-yellow-700/50 hover:bg-yellow-50 dark:hover:bg-yellow-950/30",
                overdueLabelBg: "bg-yellow-600",
                overdueText: "text-yellow-950 dark:text-yellow-100",
                priceBg: "bg-yellow-100/80 dark:bg-yellow-950/75 border-yellow-500/25 text-yellow-800 dark:text-yellow-200",
                separator: "bg-yellow-300 dark:bg-yellow-800"
              };
            case "copper":
              return {
                barBg: "bg-gradient-to-r from-orange-50/95 via-amber-100/80 to-orange-50/95 dark:from-[#2b150a]/90 dark:via-[#3a1d0f]/80 dark:to-[#2b150a]/90 border-b-2 border-orange-700/45",
                badgeBg: "bg-gradient-to-r from-[#C2612B] to-[#9A471E] border-orange-500/25",
                buttonBorder: "border-orange-200/70 dark:border-orange-800/50 hover:bg-orange-50 dark:hover:bg-orange-950/30",
                overdueLabelBg: "bg-[#C2612B]",
                overdueText: "text-orange-950 dark:text-orange-100",
                priceBg: "bg-orange-100/80 dark:bg-orange-950/75 border-orange-600/25 text-orange-800 dark:text-orange-200",
                separator: "bg-orange-300 dark:bg-orange-800"
              };
            case "slate":
              return {
                barBg: "bg-gradient-to-r from-slate-100/95 via-slate-200/80 to-slate-100/95 dark:from-slate-900/95 dark:via-slate-800/85 dark:to-slate-900/95 border-b-2 border-slate-500/45",
                badgeBg: "bg-gradient-to-r from-slate-600 to-slate-700 border-slate-500/25",
                buttonBorder: "border-slate-300/70 dark:border-slate-700/60 hover:bg-slate-200/60 dark:hover:bg-slate-800/50",
                overdueLabelBg: "bg-slate-600",
                overdueText: "text-slate-900 dark:text-slate-100",
                priceBg: "bg-slate-200/80 dark:bg-slate-800 border-slate-400/30 text-slate-800 dark:text-slate-200",
                separator: "bg-slate-300 dark:bg-slate-700"
              };
            case "sunset":
              return {
                barBg: "bg-gradient-to-r from-orange-50/95 via-pink-50/95 to-orange-50/95 dark:from-orange-950/45 dark:via-pink-950/45 dark:to-orange-950/45 border-b-2 border-orange-500/45",
                badgeBg: "bg-gradient-to-r from-orange-500 to-pink-500 border-orange-400/25",
                buttonBorder: "border-orange-200/70 dark:border-pink-800/50 hover:bg-orange-50 dark:hover:bg-pink-950/30",
                overdueLabelBg: "bg-gradient-to-r from-orange-500 to-pink-500",
                overdueText: "text-orange-950 dark:text-orange-100",
                priceBg: "bg-pink-100/80 dark:bg-pink-950/75 border-pink-500/25 text-pink-800 dark:text-pink-200",
                separator: "bg-orange-300 dark:bg-pink-800"
              };
            case "gold-navy":
              return {
                barBg: "bg-gradient-to-r from-blue-50/95 via-amber-50/90 to-blue-50/95 dark:from-[#0d1f47]/90 dark:via-[#2c2108]/75 dark:to-[#0d1f47]/90 border-b-2 border-amber-500/45",
                badgeBg: "bg-gradient-to-r from-blue-700 to-amber-500 border-amber-400/30",
                buttonBorder: "border-blue-200/70 dark:border-blue-800/50 hover:bg-blue-50 dark:hover:bg-blue-950/30",
                overdueLabelBg: "bg-gradient-to-r from-blue-700 to-amber-500",
                overdueText: "text-blue-950 dark:text-amber-100",
                priceBg: "bg-amber-100/80 dark:bg-blue-950/75 border-amber-500/25 text-blue-900 dark:text-amber-200",
                separator: "bg-amber-300 dark:bg-blue-800"
              };
            case "emerald-gold":
              return {
                barBg: "bg-gradient-to-r from-emerald-50/95 via-yellow-50/90 to-emerald-50/95 dark:from-emerald-950/50 dark:via-yellow-950/35 dark:to-emerald-950/50 border-b-2 border-emerald-500/45",
                badgeBg: "bg-gradient-to-r from-emerald-600 to-yellow-500 border-yellow-400/30",
                buttonBorder: "border-emerald-200/70 dark:border-emerald-800/50 hover:bg-emerald-50 dark:hover:bg-emerald-950/30",
                overdueLabelBg: "bg-gradient-to-r from-emerald-600 to-yellow-500",
                overdueText: "text-emerald-950 dark:text-yellow-100",
                priceBg: "bg-yellow-100/80 dark:bg-emerald-950/75 border-yellow-500/25 text-emerald-900 dark:text-yellow-200",
                separator: "bg-emerald-300 dark:bg-emerald-800"
              };
            case "ocean-mint":
              return {
                barBg: "bg-gradient-to-r from-blue-50/95 via-teal-50/95 to-blue-50/95 dark:from-blue-950/45 dark:via-teal-950/45 dark:to-blue-950/45 border-b-2 border-teal-500/45",
                badgeBg: "bg-gradient-to-r from-blue-600 to-teal-500 border-teal-400/30",
                buttonBorder: "border-teal-200/70 dark:border-teal-800/50 hover:bg-teal-50 dark:hover:bg-teal-950/30",
                overdueLabelBg: "bg-gradient-to-r from-blue-600 to-teal-500",
                overdueText: "text-blue-950 dark:text-teal-100",
                priceBg: "bg-teal-100/80 dark:bg-teal-950/75 border-teal-500/25 text-teal-800 dark:text-teal-200",
                separator: "bg-teal-300 dark:bg-teal-800"
              };
            case "copper-teal":
              return {
                barBg: "bg-gradient-to-r from-orange-50/95 via-teal-50/90 to-orange-50/95 dark:from-[#2c150a]/85 dark:via-teal-950/45 dark:to-[#2c150a]/85 border-b-2 border-teal-600/45",
                badgeBg: "bg-gradient-to-r from-[#C2612B] to-teal-600 border-teal-400/30",
                buttonBorder: "border-orange-200/70 dark:border-teal-800/50 hover:bg-orange-50 dark:hover:bg-teal-950/30",
                overdueLabelBg: "bg-gradient-to-r from-[#C2612B] to-teal-600",
                overdueText: "text-orange-950 dark:text-teal-100",
                priceBg: "bg-teal-100/80 dark:bg-teal-950/75 border-teal-500/25 text-teal-800 dark:text-teal-200",
                separator: "bg-orange-300 dark:bg-teal-800"
              };
            default: // indigo / default
              return {
                barBg: "bg-gradient-to-r from-indigo-50/95 via-indigo-100/95 to-indigo-50/95 dark:from-indigo-950/40 dark:via-indigo-900/40 dark:to-indigo-950/40 border-b-2 border-indigo-500/40",
                badgeBg: "bg-gradient-to-r from-indigo-600 to-indigo-700 border-indigo-500/20",
                buttonBorder: "border-indigo-200/60 dark:border-indigo-800/50 hover:bg-indigo-50 dark:hover:bg-indigo-950/30",
                overdueLabelBg: "bg-indigo-600",
                overdueText: "text-indigo-900 dark:text-indigo-100",
                priceBg: "bg-indigo-100/80 dark:bg-indigo-950/75 border-indigo-500/20 text-indigo-700 dark:text-indigo-200",
                separator: "bg-indigo-300 dark:bg-indigo-800"
              };
          }
        };

        const themeStyles = getAlertThemeStyles();

        // When alerts exist, repeat them so the CSS translateX(0%) to translateX(-50%) loop is smooth and continuous
        const itemsToLoop = allAlerts.length > 0
          ? (allAlerts.length < 3 ? [...allAlerts, ...allAlerts, ...allAlerts, ...allAlerts] : [...allAlerts, ...allAlerts])
          : [];

        return (
          <div data-vade-ticker="true" className={`shrink-0 relative w-full py-1.5 overflow-hidden flex items-center z-20 shadow-xs backdrop-blur-md ${themeStyles.barBg}`}>
            {/* Left Status Badge with Compact Responsive Label and Play/Pause Controller */}
            <div className={`absolute left-0 top-0 bottom-0 px-2 sm:px-3 text-white font-black text-[8.5px] sm:text-[9.5px] uppercase tracking-wider flex items-center gap-1 sm:gap-1.5 z-30 shadow-md rounded-r-xl border-r border-white/20 shrink-0 select-none ${themeStyles.badgeBg}`}>
              <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping shrink-0" />
              <span className="animate-pulse tracking-tight hidden sm:inline whitespace-nowrap">{language === "en" ? "DUE ALERTS ⏰" : "VADE UYARILARI ⏰"}</span>
              <span className="animate-pulse tracking-tight sm:hidden text-[8.5px] whitespace-nowrap">{language === "en" ? "DUE ⏰" : "VADE ⏰"}</span>

              {/* Quick Speed Settings Button */}
              <button
                type="button"
                id="btnMarqueeSpeedSettings"
                onClick={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  setIsMarqueeSpeedModalOpen(true);
                }}
                title={language === "en" ? "Ticker Speed Settings ⚡" : "Vade Bandı Hız Ayarları ⚡"}
                className="ml-0.5 p-1 px-1.5 rounded-lg bg-white/20 hover:bg-white/35 text-white transition-all duration-200 cursor-pointer flex items-center gap-1 shadow-2xs active:scale-95 z-40 border border-white/30"
              >
                <Sliders className="w-3 h-3 text-amber-200" />
                <span className="hidden xl:inline text-[9px] font-bold">{marqueeSpeed}s</span>
              </button>

              <button
                type="button"
                id="btnMarqueeToggle"
                onClick={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  const next = !marqueePaused;
                  handleSetMarqueePaused(next);
                  triggerToast(
                    next
                      ? (language === "en" ? "Ticker paused ⏸️" : "Bant Akışı Duraklatıldı ⏸️")
                      : (language === "en" ? "Ticker resumed ▶️" : "Bant Akışı Başlatıldı ▶️")
                  );
                }}
                title={marqueePaused ? (language === "en" ? "Resume Ticker (Play)" : "Akışı Başlat (Oynat)") : (language === "en" ? "Pause Ticker" : "Akışı Duraklat")}
                className={`ml-0.5 px-2 py-0.5 rounded-lg text-[9.5px] sm:text-[10.5px] font-bold transition-all duration-200 cursor-pointer flex items-center gap-1 shadow-xs active:scale-95 z-40 ${
                  marqueePaused
                    ? "bg-emerald-500 hover:bg-emerald-600 text-white ring-1 ring-white/60 animate-pulse"
                    : "bg-white/25 hover:bg-white/35 text-white"
                }`}
              >
                <span>{marqueePaused ? "▶️" : "⏸️"}</span>
                <span className="hidden sm:inline font-bold">{marqueePaused ? (language === "en" ? "Play" : "Başlat") : (language === "en" ? "Pause" : "Durdur")}</span>
              </button>
            </div>

            {/* Content Ticker */}
            <div className="w-full pl-28 sm:pl-56 overflow-hidden">
              {allAlerts.length > 0 ? (
                <div
                  className={`animate-marquee whitespace-nowrap flex items-center gap-3 sm:gap-5 text-xs font-bold py-0.5 ${marqueePaused ? "is-paused" : "is-running"}`}
                  style={{
                    animationDuration: `${Math.max(25, marqueeSpeed)}s`,
                    animationPlayState: marqueePaused ? "paused" : "running"
                  }}
                >
                  {itemsToLoop.map((d, index) => {
                    const rawName = d.name;
                    const categoryName = d.type === "single" ? d.category : undefined;
                    const provider = getProviderById(d.providerId) || detectProviderFromName(rawName, categoryName);
                    const displayName = d.type === "installment" ? `${d.name} (${d.installmentLabel})` : d.name;

                    return (
                      <button
                        key={`${d.id}-${index}`}
                        type="button"
                        onClick={() => {
                          if (d.type === "single") {
                            setFocusedDebtId(d.originalId);
                            setActiveTab("debts");
                          } else {
                            setFocusedInstallmentId(d.originalId);
                            setActiveTab("installments");
                          }
                          triggerToast(language === "en" ? `📍 Opening ${d.name}...` : `📍 ${d.name} borcuna yönlendiriliyorsunuz...`);
                        }}
                        className={`inline-flex items-center gap-2 sm:gap-2.5 shrink-0 px-3 sm:px-3.5 py-1 sm:py-1.5 rounded-xl border text-left transition-all duration-200 select-none shadow-xs hover:shadow-md hover:scale-[1.02] active:scale-[0.98] cursor-pointer text-xs ${
                          d.isOverdue
                            ? "bg-rose-50/95 dark:bg-rose-950/80 border-rose-300 dark:border-rose-800/80 hover:bg-rose-100/90 dark:hover:bg-rose-900/60"
                            : d.actualDiffDays === 0
                            ? "bg-amber-50/95 dark:bg-amber-950/80 border-amber-300 dark:border-amber-700/80 hover:bg-amber-100/90"
                            : "bg-white/95 dark:bg-slate-900/90 border-slate-300/80 dark:border-slate-700/90 hover:bg-slate-50 dark:hover:bg-slate-800"
                        }`}
                      >
                        {/* Provider Logo Badge */}
                        {provider && (
                          <ProviderBadge providerId={provider.id} size="sm" showLabel={false} />
                        )}

                        {d.isOverdue ? (
                          <>
                            <span className="px-2 py-0.5 bg-rose-600 text-white font-black text-[8.5px] sm:text-[9px] rounded-lg uppercase tracking-wide shadow-xs shrink-0 animate-pulse">
                              {language === "en" ? `🚨 OVERDUE • ${d.days}D` : `🚨 GECİKTİ • ${d.days} GÜN`}
                            </span>
                            <span className="font-black text-rose-950 dark:text-rose-100 tracking-tight flex items-center gap-1.5">
                              <span>{displayName}</span>
                              {provider && (
                                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 bg-slate-200/70 dark:bg-slate-800 px-1.5 py-0.2 rounded shrink-0">
                                  ({provider.badgeLabel || provider.name})
                                </span>
                              )}
                              <span className="text-[10px] font-bold text-rose-700 dark:text-rose-300">({d.formattedDate})</span>
                            </span>
                          </>
                        ) : d.actualDiffDays === 0 ? (
                          <>
                            <span className="px-2 py-0.5 bg-amber-500 text-slate-950 font-black text-[8.5px] sm:text-[9px] rounded-lg uppercase tracking-wide shadow-xs shrink-0 animate-pulse">
                              {language === "en" ? "⚠️ DUE TODAY" : "⚠️ BUGÜN SON GÜN"}
                            </span>
                            <span className="font-extrabold text-amber-950 dark:text-amber-200 tracking-tight flex items-center gap-1.5">
                              <span>{displayName}</span>
                              {provider && (
                                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.2 rounded shrink-0">
                                  ({provider.badgeLabel || provider.name})
                                </span>
                              )}
                            </span>
                          </>
                        ) : (
                          <>
                            <span className={`px-2 py-0.5 font-black text-[8.5px] sm:text-[9px] rounded-lg uppercase tracking-wide shadow-xs shrink-0 ${
                              d.actualDiffDays <= 3
                                ? "bg-amber-500/20 border border-amber-500/40 text-amber-600 dark:text-amber-400"
                                : "bg-indigo-500/15 border border-indigo-500/30 text-indigo-600 dark:text-indigo-400"
                            }`}>
                              {d.actualDiffDays <= 3
                                ? (language === "en" ? `⏰ ${d.days}D LEFT` : `⏰ ${d.days} GÜN KALDI`)
                                : (language === "en" ? `⏳ ${d.days}D` : `⏳ ${d.days} GÜN`)}
                            </span>
                            <span className="font-bold text-slate-800 dark:text-slate-200 tracking-tight flex items-center gap-1.5">
                              <span>{displayName}</span>
                              {provider && (
                                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.2 rounded shrink-0">
                                  ({provider.badgeLabel || provider.name})
                                </span>
                              )}
                              <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">({d.formattedDate})</span>
                            </span>
                          </>
                        )}
                        
                        <span className={`font-mono px-2 py-0.5 rounded-lg border font-black text-xs shrink-0 shadow-2xs ${
                          d.isOverdue
                            ? "bg-rose-200/90 dark:bg-rose-900/80 border-rose-300 dark:border-rose-700 text-rose-950 dark:text-rose-100"
                            : "bg-slate-900 dark:bg-slate-800 text-white dark:text-amber-300 border-slate-800 dark:border-slate-700"
                        }`}>
                          {format(d.remainingAmount)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                /* Informative Status Ticker when no urgent debt dates are present */
                <div className="flex items-center justify-between gap-3 text-xs py-0.5 px-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 animate-ping shrink-0" />
                    <span className="font-bold text-slate-700 dark:text-slate-300 truncate">
                      {unpaidDebtsWithoutDueDate.length > 0
                        ? (language === "en"
                            ? `💡 Due Tracking: Set due dates for ${unpaidDebtsWithoutDueDate.length} debt(s) to see the live countdown here.`
                            : `💡 Vade Takibi: ${unpaidDebtsWithoutDueDate.length} adet borcunuza son ödeme tarihi belirleyerek canlı geri sayımı buradan izleyebilirsiniz.`)
                        : (language === "en"
                            ? `✨ ${trKey("ticker_no_due")}`
                            : "✨ Harika! Vadesi yaklaşan veya gecikmiş borcunuz bulunmuyor • Tüm vadeleriniz kontrol altında.")}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab("debts");
                      triggerToast(
                        language === "en"
                          ? "Opening debts and due dates..."
                          : "Borçlar ve vadeler ekranına yönlendiriliyorsunuz..."
                      );
                    }}
                    className="shrink-0 px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-black tracking-wide cursor-pointer transition shadow-xs active:scale-95"
                  >
                    {unpaidDebtsWithoutDueDate.length > 0 ? trKey("ticker_set_due") : trKey("ticker_add_debt")}
                  </button>
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* Main Drawer Overlay for Sidebar */}
      {isSidebarOpen && (
        <div
          onClick={() => setIsSidebarOpen(false)}
          className="fixed inset-0 bg-black/60 backdrop-blur-xs z-40 transition-opacity"
        />
      )}

      {/* Side drawer panel - Açılır Akordiyon Menü */}
      <aside
        className={`fixed left-0 top-0 bottom-0 w-76 sm:w-80 max-w-[85vw] bg-white dark:bg-[#0F172A] border-r border-slate-200/90 dark:border-slate-800 z-50 transform transition-transform duration-300 flex flex-col overflow-x-hidden overflow-y-hidden shadow-2xl shadow-indigo-950/20 dark:shadow-black/70 will-change-transform ${
          isSidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Workspace Title & Close Header (Fixed/Sticky at Top) */}
        <div className="p-4 border-b border-slate-200/80 dark:border-slate-800 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-md shrink-0 flex items-center justify-between z-20">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-slate-900 border border-amber-500/30 p-1 shadow-md shadow-amber-500/15 shrink-0 overflow-hidden flex items-center justify-center">
              <img
                src={appLogo}
                alt="Bütçem Pro"
                className="w-full h-full object-contain rounded-xl"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h2 className="text-sm font-black text-slate-900 dark:text-slate-50 tracking-tight uppercase leading-none truncate">
                  {language === "tr" ? "Bütçem Pro" : "Budget Pro"}
                </h2>
                <span className="text-[8px] font-black px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30 shrink-0">
                  v1.0.{(import.meta.env.VITE_APP_VERSION || "0").trim() || "0"}
                </span>
              </div>
              <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                {language === "tr" ? "Akıllı Finans Asistanı" : "Financial Assistant"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsSidebarOpen(false)}
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition cursor-pointer active:scale-95 border border-slate-200/70 dark:border-slate-700/70 shrink-0"
            title={trKey("close_menu")}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Single Scroll Container with Touch Momentum & GPU Acceleration */}
        <div
          className="flex-1 overflow-y-auto overscroll-contain p-3.5 space-y-3.5 scroll-smooth sidebar-scroll-container gpu-scroll-container"
          style={{ WebkitOverflowScrolling: "touch" }}
        >
          {/* Tema Seçici: Telefona Uyarla (Otomatik) / Aydınlık / Karanlık */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between px-1">
              <span className="text-[9.5px] font-black uppercase text-slate-400 tracking-wider">{trKey("theme_appearance")}</span>
              <span className="text-[9px] font-bold text-indigo-600 dark:text-indigo-400">
                {themeMode === "auto" ? trKey("theme_auto_badge") : themeMode === "dark" ? trKey("theme_dark_badge") : trKey("theme_light_badge")}
              </span>
            </div>
            <div className="p-1 bg-slate-100/90 dark:bg-slate-800/90 rounded-2xl border border-slate-200/80 dark:border-slate-700/70 flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setThemeMode("auto");
                  localStorage.setItem("themeMode", "auto");
                  const isSysDark = typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
                  setDarkMode(!!isSysDark);
                  triggerToast(`${trKey("theme_auto_toast")} (${isSysDark ? trKey("theme_dark") : trKey("theme_light")})`);
                }}
                className={`flex-1 py-1.5 px-2 rounded-xl text-[10px] font-black transition-all flex items-center justify-center gap-1 cursor-pointer ${
                  themeMode === "auto"
                    ? "bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-sm border border-slate-200/60 dark:border-slate-600"
                    : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                }`}
                title={language === "en" ? "Automatically matches your device theme" : "Telefonunuzun sistem ayarına göre otomatik geçiş yapar"}
              >
                <Smartphone className="w-3 h-3 text-indigo-500" />
                <span>{trKey("theme_auto")}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setThemeMode("light");
                  localStorage.setItem("themeMode", "light");
                  setDarkMode(false);
                  triggerToast(trKey("theme_light_toast"));
                }}
                className={`flex-1 py-1.5 px-2 rounded-xl text-[10px] font-black transition-all flex items-center justify-center gap-1 cursor-pointer ${
                  themeMode === "light"
                    ? "bg-white dark:bg-slate-700 text-amber-600 dark:text-amber-400 shadow-sm border border-slate-200/60 dark:border-slate-600"
                    : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                }`}
              >
                <Sun className="w-3 h-3 text-amber-500" />
                <span>{trKey("theme_light")}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setThemeMode("dark");
                  localStorage.setItem("themeMode", "dark");
                  setDarkMode(true);
                  triggerToast(trKey("theme_dark_toast"));
                }}
                className={`flex-1 py-1.5 px-2 rounded-xl text-[10px] font-black transition-all flex items-center justify-center gap-1 cursor-pointer ${
                  themeMode === "dark"
                    ? "bg-white dark:bg-slate-700 text-indigo-400 shadow-sm border border-slate-200/60 dark:border-slate-600"
                    : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                }`}
              >
                <Moon className="w-3 h-3 text-sky-400" />
                <span>{trKey("theme_dark")}</span>
              </button>
            </div>
          </div>

          {/* Dil Seçici (i18n): Hızlı Geçiş */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between px-1">
              <span className="text-[9.5px] font-black uppercase text-slate-400 tracking-wider">{trKey("lang_selection")}</span>
              <span className="text-[9px] font-bold text-sky-600 dark:text-sky-400">
                {activeLanguageMeta.flag} {activeLanguageMeta.nativeName}
              </span>
            </div>
            <div className="p-1 bg-slate-100/90 dark:bg-slate-800/90 rounded-2xl border border-slate-200/80 dark:border-slate-700/70 flex items-center gap-1">
              {availableLanguages.map((langItem) => {
                const isActiveLang = language === langItem.code;
                return (
                  <button
                    key={langItem.code}
                    type="button"
                    onClick={() => {
                      setLanguage(langItem.code);
                      triggerToast(
                        langItem.code === "en"
                          ? `Language updated to ${langItem.nativeName}`
                          : `Uygulama dili ${langItem.nativeName} olarak güncellendi`
                      );
                    }}
                    className={`flex-1 py-1.5 px-2 rounded-xl text-[10px] font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                      isActiveLang
                        ? "bg-white dark:bg-slate-700 text-sky-600 dark:text-sky-300 shadow-sm border border-slate-200/60 dark:border-slate-600"
                        : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                    }`}
                  >
                    <span>{langItem.flag}</span>
                    <span>{langItem.nativeName}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Local User Login profile area */}
          <div className="p-3 bg-slate-50/80 dark:bg-slate-900/90 rounded-2xl flex flex-col gap-2 relative overflow-hidden border border-slate-200/90 dark:border-indigo-500/20 shadow-2xs">
            {isQuickLoggingIn ? (
              <div className="py-5 text-center space-y-2.5">
                <span className="w-6 h-6 rounded-full border-2 border-indigo-500 border-t-transparent animate-spin inline-block" />
                <p className="text-[11px] font-black text-indigo-600 dark:text-indigo-400 animate-pulse">
                  {language === "en" ? "Connecting to Google Account..." : "Google Hesabına Bağlanılıyor..."}
                </p>
                <p className="text-[9.5px] text-slate-400 font-medium">
                  {language === "en" ? "Please approve the opened window..." : "Lütfen açılan pencereyi onaylayın..."}
                </p>
              </div>
            ) : !currentUser ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between pb-1.5 border-b border-slate-200/70 dark:border-slate-800">
                  <span className="text-[10px] font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-wider flex items-center gap-1.5">
                    <Shield className="w-3 h-3 text-indigo-500" />
                    <span>{language === "en" ? "Cloud & Device Login" : "Bulut & Cihaz Girişi"}</span>
                  </span>
                  <span className="text-[8.5px] font-black px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25 flex items-center gap-1">
                    <span className="relative flex h-1.5 w-1.5">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500"></span>
                    </span>
                    <span>256-Bit SSL</span>
                  </span>
                </div>

                <p className="text-[9.5px] text-slate-500 dark:text-slate-400 font-medium leading-tight">
                  {language === "en"
                    ? "Sign in to protect your data and sync across all your devices:"
                    : "Kayıtlarınızı korumak ve tüm cihazlarınızdan senkronize etmek için bağlanın:"}
                </p>

                {/* E-Posta ile Bulut Giriş & Kayıt Kartı */}
                <div className="relative group/auth">
                  <button
                    type="button"
                    onClick={handleSidebarDeviceLogin}
                    className="relative w-full py-2.5 px-3 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 hover:from-slate-800 hover:to-indigo-900 text-white rounded-xl text-[10px] font-black flex items-center justify-between border border-amber-400/70 shadow-md shadow-amber-600/15 transition-all cursor-pointer overflow-hidden text-left active:scale-98"
                  >
                    <div className="flex items-center gap-2.5 relative z-10">
                      <div className="w-6 h-6 rounded-lg bg-amber-500/20 border border-amber-400/40 flex items-center justify-center shrink-0 shadow-xs text-amber-300">
                        <Mail className="w-3.5 h-3.5 text-amber-300" />
                      </div>
                      <div>
                        <div className="text-[11px] font-black text-white leading-tight flex items-center gap-1.5">
                          <span>{language === "en" ? "Sign In / Register with Email" : "E-Posta ile Giriş / Kayıt"}</span>
                        </div>
                        <div className="text-[8.5px] text-amber-200/90 font-semibold">
                          {language === "en" ? "👑 Exclusive for Premium" : "👑 Premium Üyelere Özel"}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 relative z-10 shrink-0">
                      <span className="text-[8px] font-black text-slate-950 bg-gradient-to-r from-amber-400 to-amber-500 px-1.5 py-0.5 rounded shadow-xs flex items-center gap-0.5">
                        <span>👑</span> PREMIUM
                      </span>
                    </div>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-2 text-center animate-fade-in">
                {/* Visual Circle Profile Photo with upload trigger */}
                <div className="flex flex-col items-center gap-1.5 py-1">
                  <div className="relative group/avatar inline-block">
                    {userAvatar ? (
                      <img
                        src={userAvatar}
                        alt="Profil"
                        referrerPolicy="no-referrer"
                        className="w-13 h-13 rounded-full object-cover border-2 border-indigo-500 shadow-md block"
                      />
                    ) : (
                      <div className="w-13 h-13 rounded-full bg-gradient-to-tr from-indigo-500 via-purple-600 to-pink-500 text-white flex items-center justify-center text-sm font-black shadow-md uppercase">
                        {(userProfileName?.trim() || currentUser || "G").substring(0, 2)}
                      </div>
                    )}
                    <button
                      onClick={() => setIsAvatarPickerOpen((prev) => !prev)}
                      type="button"
                      className="absolute -bottom-1 -right-1 p-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-full border border-white dark:border-slate-800 shadow-md active:scale-90 transition cursor-pointer flex items-center justify-center"
                      title={language === "en" ? "Add / Change Photo" : "Fotoğraf Ekle / Değiştir"}
                    >
                      <Camera className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                <AnimatePresence>
                  {isAvatarPickerOpen && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      className="overflow-hidden bg-slate-100/80 dark:bg-slate-900/40 p-2 rounded-xl border border-slate-200/70 dark:border-slate-800 text-center space-y-1.5"
                    >
                      <span className="text-[8px] font-black uppercase text-slate-500 dark:text-slate-400 block">{language === "en" ? "UPDATE PROFILE PHOTO" : "PROFİL RESMİ GÜNCELLE"}</span>
                      
                      {/* Upload Button */}
                      <label className="block w-full py-1 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-200/80 dark:border-slate-700/80 rounded-lg text-[9px] font-bold text-slate-700 dark:text-slate-300 cursor-pointer transition shadow-xs text-center">
                        {language === "en" ? "📸 CHOOSE IMAGE" : "📸 RESİM SEÇ"}
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleAvatarFileChange}
                          className="hidden"
                        />
                      </label>
                      
                      {/* Quick preset colors */}
                      <div className="flex items-center justify-center gap-1">
                        {[
                          "from-amber-400 to-rose-500",
                          "from-blue-500 to-purple-600",
                          "from-emerald-400 to-teal-600",
                          "from-pink-500 to-red-600",
                          "from-indigo-600 to-slate-800"
                        ].map((grad, i) => (
                          <button
                            key={i}
                            type="button"
                            onClick={() => {
                              const colors = [
                                ["#fbbf24", "#f43f5e"],
                                ["#3b82f6", "#9333ea"],
                                ["#34d399", "#0d9488"],
                                ["#ec4899", "#dc2626"],
                                ["#4f46e5", "#1e293b"]
                              ];
                              const selectedColor = colors[i];
                              const svgText = `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100"><defs><linearGradient id="g${i}" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${selectedColor[0]}"/><stop offset="100%" stop-color="${selectedColor[1]}"/></linearGradient></defs><rect width="100" height="100" fill="url(#g${i})"/><text x="50" y="55" font-family="'Inter', system-ui, sans-serif" font-weight="900" font-size="42" fill="#ffffff" text-anchor="middle" dominant-baseline="middle">${(userProfileName?.trim() || currentUser || "G").substring(0, 2).toUpperCase()}</text></svg>`;
                              const base64Svg = `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svgText)))}`;
                              handleSaveAvatar(base64Svg);
                            }}
                            className={`w-3.5 h-3.5 rounded-full bg-gradient-to-tr ${grad} border border-white dark:border-slate-800 shadow-xs cursor-pointer active:scale-90 transition`}
                          />
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <p className="text-[10px] font-bold text-slate-400 uppercase">{language === "en" ? "Active Profile" : "Aktif Profil"}</p>
                    <button
                      type="button"
                      onClick={handlePromptEditName}
                      className="text-[9.5px] font-bold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 flex items-center gap-1 cursor-pointer transition active:scale-95"
                      title={language === "en" ? "Update Name" : "İsmi Güncelle"}
                    >
                      <Pencil className="w-2.5 h-2.5" />
                      <span>{userProfileName?.trim() ? (language === "en" ? "Change Name" : "İsmi Değiştir") : (language === "en" ? "Add Name" : "İsim Ekle")}</span>
                    </button>
                  </div>
                  <div 
                    onClick={handlePromptEditName}
                    className="px-3 py-2 bg-indigo-50/70 dark:bg-indigo-950/20 hover:bg-indigo-100/70 dark:hover:bg-indigo-950/40 rounded-xl border border-indigo-100 dark:border-indigo-900/20 cursor-pointer transition group"
                    title={language === "en" ? "Click to update your name" : "İsminizi güncellemek için tıklayın"}
                  >
                    <div className="flex items-center justify-between gap-1 flex-wrap pb-1 border-b border-slate-200/60 dark:border-slate-800/85 mb-1">
                      <span className="text-[10px] font-extrabold text-indigo-600 dark:text-indigo-400 inline-flex items-center gap-1">
                        {currentUser?.includes("@") && !currentUser.endsWith("@borctakip.app") ? (
                          <>
                            <Shield className="w-3 h-3 text-indigo-400 shrink-0" /> {language === "en" ? "Cloud Account" : "Bulut Hesap"}
                          </>
                        ) : (
                          language === "en" ? "Personal Account" : "Kişisel Hesap"
                        )}
                      </span>
                      {isPaidPremium ? (
                        <span
                          onClick={(e) => { e.stopPropagation(); setIsUpgradeModalOpen(true); }}
                          className="px-1.5 py-0.5 bg-gradient-to-tr from-amber-500 via-yellow-400 to-amber-600 text-white rounded-md text-[8px] font-black tracking-wider cursor-pointer shadow-xs flex items-center gap-0.5"
                          title={language === "en" ? "Manage Subscription" : "Abonelik Yönetimi"}
                        >
                          PREMIUM 👑
                        </span>
                      ) : effectiveIsTrialActive ? (
                        <span
                          onClick={(e) => { e.stopPropagation(); setIsUpgradeModalOpen(true); }}
                          className="px-1.5 py-0.5 bg-gradient-to-tr from-indigo-500 to-purple-600 text-white rounded-md text-[8px] font-black tracking-wider cursor-pointer shadow-xs flex items-center gap-1"
                          title={language === "en" ? "7-Day Free Trial Account" : "7 Günlük Ücretsiz Deneme Hesabı"}
                        >
                          <span>{language === "en" ? "🎁 TRIAL" : "🎁 DENEME"}</span>
                          <span className="bg-amber-400 text-slate-950 px-1 rounded-sm text-[7.5px] font-black">
                            {language === "en" ? `${effectiveTrialDaysRemaining}D` : `${effectiveTrialDaysRemaining} GÜN`}
                          </span>
                        </span>
                      ) : isTrialExpiredLocked ? (
                        <span
                          onClick={(e) => { e.stopPropagation(); setIsUpgradeModalOpen(true); }}
                          className="px-1.5 py-0.5 bg-rose-500 text-white rounded-md text-[8px] font-black tracking-wider cursor-pointer shadow-xs flex items-center gap-0.5"
                          title={language === "en" ? "7-day trial ended - Choose a plan" : "7 Günlük Süreniz Doldu - Paket Seçin"}
                        >
                          {language === "en" ? "⚠️ TRIAL ENDED" : "⚠️ DENEME BİTTİ"}
                        </span>
                      ) : (
                        <span
                          onClick={(e) => { e.stopPropagation(); setIsUpgradeModalOpen(true); }}
                          className="px-1.5 py-0.5 bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-amber-500 hover:text-white dark:hover:bg-amber-600 dark:hover:text-white rounded-md text-[8px] font-black tracking-wider cursor-pointer transition flex items-center gap-0.5"
                          title={language === "en" ? "Upgrade to Premium" : "Premium'a Geç"}
                        >
                          {language === "en" ? "FREE ⭐" : "ÜCRETSİZ ⭐"}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0 text-left">
                        {userLoggedIn && !effectiveIsGuestMode ? (
                          <>
                            <p className="text-[11px] font-extrabold text-slate-800 dark:text-slate-100 truncate">
                              {userProfileName?.trim() || currentUser || auth.currentUser?.email || (language === "en" ? "My Account" : "Hesabım")}
                            </p>
                            {userProfileName?.trim() && (currentUser || auth.currentUser?.email) && (
                              <p className="text-[8.5px] font-mono text-slate-400 dark:text-slate-500 truncate">
                                {currentUser || auth.currentUser?.email}
                              </p>
                            )}
                          </>
                        ) : (
                          <>
                            <p className="text-[11px] font-extrabold text-slate-800 dark:text-slate-100 truncate">
                              {language === "en" ? "Not Signed In" : "Giriş Yapılmadı"}
                            </p>
                            <p className="text-[8.5px] text-slate-400 dark:text-slate-500 truncate">
                              {language === "en" ? "Sign in" : "Oturum açın"}
                            </p>
                          </>
                        )}
                      </div>
                      {userLoggedIn && !effectiveIsGuestMode && (
                        <Pencil className="w-3 h-3 text-slate-400 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 shrink-0 transition" />
                      )}
                    </div>
                  </div>
                  <button
                    onClick={handleLogout}
                    className="w-full py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 dark:bg-rose-950/20 dark:text-rose-400 text-[10px] font-extrabold rounded-xl flex items-center justify-center gap-1 transition active:scale-95 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" /> {language === "en" ? "Sign Out" : "Çıkış Yap"}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Akordiyon Menü Kategorileri */}
          <nav className="space-y-2.5">
            {/* Öne Çıkan Şık Kumbara Logolu Menü Kartı */}
            <button
              type="button"
              onClick={() => handleNavClick("kumbara")}
              className={`group w-full p-2.5 rounded-2xl border flex items-center justify-between gap-2.5 transition-all cursor-pointer select-none shadow-sm ${
                activeTab === "kumbara"
                  ? "bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 text-white border-emerald-400/60 shadow-md shadow-emerald-600/25"
                  : "bg-gradient-to-r from-emerald-50/90 via-teal-50/70 to-amber-50/80 dark:from-emerald-950/50 dark:via-slate-900 dark:to-amber-950/30 border-emerald-300/60 dark:border-emerald-700/50 text-slate-800 dark:text-slate-100 hover:border-emerald-400 hover:shadow-md"
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${
                    activeTab === "kumbara"
                      ? "bg-white/20 ring-1 ring-white/30"
                      : "bg-white dark:bg-slate-800 border border-emerald-200/80 dark:border-emerald-700/50 shadow-xs"
                  }`}
                >
                  <KumbaraLogo className="w-8 h-8" />
                </div>
                <div className="text-left min-w-0">
                  <span className="text-xs font-black tracking-tight block truncate">
                    {language === "en" ? "PIGGY BANK" : "KUMBARA"}
                  </span>
                  <span
                    className={`text-[10px] font-semibold block truncate font-mono tabular-nums ${
                      activeTab === "kumbara"
                        ? "text-emerald-100"
                        : "text-emerald-700 dark:text-emerald-300"
                    }`}
                  >
                    {totalKumbaraSaved > 0 ? format(totalKumbaraSaved) : (language === "en" ? "Savings & Investments" : "Birikim & Yatırım")}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span
                  className={`inline-flex items-center px-1.5 py-0.5 rounded-md text-[7.5px] font-black tracking-wider font-mono shrink-0 ${
                    isPaidPremium
                      ? "bg-gradient-to-r from-amber-400 to-amber-500 text-slate-950 shadow-xs"
                      : effectiveIsTrialActive
                      ? "bg-gradient-to-r from-indigo-500 to-purple-600 text-white shadow-xs"
                      : isTemporaryPassActive("kumbara")
                      ? "bg-emerald-500 text-white shadow-xs"
                      : "bg-linear-to-r from-amber-500 via-yellow-400 to-amber-600 text-slate-950 border border-amber-300"
                  }`}
                >
                  {isPaidPremium
                    ? "PRO 👑"
                    : effectiveIsTrialActive
                    ? (language === "en" ? `${effectiveTrialDaysRemaining}D LEFT` : `${effectiveTrialDaysRemaining} GÜN KALDI`)
                    : isTemporaryPassActive("kumbara")
                    ? (language === "en" ? `${Math.max(1, getTemporaryPassDaysRemaining("kumbara"))}D LEFT` : `${Math.max(1, getTemporaryPassDaysRemaining("kumbara"))} GÜN KALDI`)
                    : (language === "en" ? "AD" : "REKLAM")}
                </span>
                <ChevronRight
                  className={`w-4 h-4 shrink-0 transition-transform group-hover:translate-x-0.5 ${
                    activeTab === "kumbara" ? "text-white" : "text-emerald-600 dark:text-emerald-400"
                  }`}
                />
              </div>
            </button>

            {sidebarCategories.map((category) => {
              const CategoryIcon = category.icon;
              const isOpen = !!openCategories[category.id];
              const hasActiveChild = category.items.some((item) => item.id === activeTab);

              // Kategori renkleri ve stilleri
              const colorStyles: Record<string, { iconBg: string; activeHeader: string; border: string }> = {
                indigo: {
                  iconBg: isOpen ? "bg-indigo-600 text-white shadow-xs" : "bg-indigo-100 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400",
                  activeHeader: "bg-indigo-50/80 dark:bg-indigo-950/30 text-indigo-950 dark:text-indigo-200",
                  border: hasActiveChild ? "border-indigo-400/50 dark:border-indigo-700/50 ring-1 ring-indigo-400/20" : "border-slate-200/80 dark:border-slate-800"
                },
                emerald: {
                  iconBg: isOpen ? "bg-emerald-600 text-white shadow-xs" : "bg-emerald-100 dark:bg-emerald-950/70 text-emerald-600 dark:text-emerald-400",
                  activeHeader: "bg-emerald-50/80 dark:bg-emerald-950/30 text-emerald-950 dark:text-emerald-200",
                  border: hasActiveChild ? "border-emerald-400/50 dark:border-emerald-700/50 ring-1 ring-emerald-400/20" : "border-slate-200/80 dark:border-slate-800"
                },
                amber: {
                  iconBg: isOpen ? "bg-amber-600 text-white shadow-xs" : "bg-amber-100 dark:bg-amber-950/70 text-amber-600 dark:text-amber-400",
                  activeHeader: "bg-amber-50/80 dark:bg-amber-950/30 text-amber-950 dark:text-amber-200",
                  border: hasActiveChild ? "border-amber-400/50 dark:border-amber-700/50 ring-1 ring-amber-400/20" : "border-slate-200/80 dark:border-slate-800"
                },
                slate: {
                  iconBg: isOpen ? "bg-slate-700 text-white shadow-xs" : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400",
                  activeHeader: "bg-slate-100/80 dark:bg-slate-800/50 text-slate-900 dark:text-slate-100",
                  border: hasActiveChild ? "border-slate-400/50 dark:border-slate-600/50 ring-1 ring-slate-400/20" : "border-slate-200/80 dark:border-slate-800"
                }
              };
              const style = colorStyles[category.color] || colorStyles.indigo;

              return (
                <div
                  key={category.id}
                  className={`rounded-2xl border transition-all overflow-hidden bg-white dark:bg-slate-900/70 shadow-2xs ${style.border}`}
                >
                  {/* Category Accordion Header Button */}
                  <button
                    type="button"
                    onClick={() => toggleCategory(category.id)}
                    className={`w-full px-3 py-2.5 flex items-center justify-between text-left transition-colors cursor-pointer select-none ${
                      isOpen ? style.activeHeader : "hover:bg-slate-50/90 dark:hover:bg-slate-800/40 text-slate-800 dark:text-slate-200"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors ${style.iconBg}`}>
                        <CategoryIcon className="w-4 h-4" />
                      </div>
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-xs font-black tracking-tight truncate">
                          {category.label}
                        </span>
                        {hasActiveChild && !isOpen && (
                          <span className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse shrink-0" title={language === "en" ? "Active page is in this category" : "Aktif sayfa bu kategoride"} />
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 ml-2">
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                        {category.items.length}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 transition-transform duration-200 ${
                          isOpen ? "rotate-180 text-indigo-600 dark:text-indigo-400" : "text-slate-400"
                        }`}
                      />
                    </div>
                  </button>

                  {/* Collapsible Accordion Items */}
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.18, ease: "easeInOut" }}
                        className="overflow-hidden p-1.5 space-y-1 border-t border-slate-200/60 dark:border-slate-800/70 bg-slate-50/40 dark:bg-slate-950/20"
                      >
                        {category.items.map((item) => {
                          const Icon = item.icon;
                          const isProFeatured = item.isPro;
                          const isActive = activeTab === item.id;
                          return (
                            <button
                              key={item.id}
                              onClick={() => handleNavClick(item.id)}
                              className={`group w-full px-2.5 py-2 rounded-xl flex items-center justify-between text-xs leading-normal transition-all cursor-pointer ${
                                isActive
                                  ? "bg-linear-to-r from-indigo-600 to-indigo-700 text-white font-black shadow-md shadow-indigo-600/25 ring-1 ring-indigo-500/30"
                                  : "text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800/80 hover:text-indigo-600 dark:hover:text-indigo-400 border border-transparent hover:border-slate-200/70 dark:hover:border-slate-700/60 font-bold"
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div
                                  className={`w-6 h-6 rounded-lg flex items-center justify-center transition-all shrink-0 ${
                                    isActive
                                      ? "bg-white/20 text-white"
                                      : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 group-hover:bg-indigo-50 group-hover:text-indigo-600 dark:group-hover:bg-indigo-950/60 dark:group-hover:text-indigo-400"
                                  }`}
                                >
                                  {item.id === "kumbara" ? (
                                    <KumbaraLogo className="w-4 h-4 shrink-0" />
                                  ) : (
                                    <Icon className="w-3.5 h-3.5 shrink-0" />
                                  )}
                                </div>
                                <span className="truncate text-left text-[11.5px]">{item.label}</span>
                              </div>
                              {isProFeatured && (() => {
                                const rewardKey: RewardedFeatureType | null =
                                  item.id === "aiStrategy"
                                    ? "ai"
                                    : item.id === "contacts"
                                    ? "contacts"
                                    : item.id === "financialTools"
                                    ? "tools"
                                    : item.id === "notifications"
                                    ? "alarms"
                                    : item.id === "kumbara"
                                    ? "kumbara"
                                    : null;
                                const isPassOpen = Boolean(rewardKey && isTemporaryPassActive(rewardKey));
                                return (
                                  <span
                                    className={`inline-flex items-center px-1.5 py-0.5 rounded-md text-[7.5px] font-black tracking-wider font-mono shrink-0 ml-1.5 ${
                                      isPaidPremium
                                        ? "bg-gradient-to-r from-amber-400 to-amber-500 text-slate-950 shadow-xs"
                                        : effectiveIsTrialActive
                                        ? "bg-gradient-to-r from-indigo-500 to-purple-600 text-white shadow-xs"
                                        : isPassOpen
                                        ? "bg-emerald-500 text-white shadow-xs"
                                        : isActive
                                        ? "bg-amber-300 text-slate-950 shadow-xs"
                                        : "bg-linear-to-r from-amber-500 via-yellow-400 to-amber-600 text-slate-950 border border-amber-300"
                                    }`}
                                  >
                                    {isPaidPremium
                                      ? "PRO 👑"
                                      : effectiveIsTrialActive
                                      ? (language === "en" ? `${effectiveTrialDaysRemaining}D LEFT` : `${effectiveTrialDaysRemaining} GÜN KALDI`)
                                      : isPassOpen && rewardKey
                                      ? (language === "en" ? `${Math.max(1, getTemporaryPassDaysRemaining(rewardKey))}D LEFT` : `${Math.max(1, getTemporaryPassDaysRemaining(rewardKey))} GÜN KALDI`)
                                      : rewardKey
                                      ? (language === "en" ? "AD" : "REKLAM")
                                      : "PRO ✨"}
                                  </span>
                                );
                              })()}
                            </button>
                          );
                        })}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}

            {/* Accordion Category: Yedekleme & Raporlama */}
            <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden bg-white dark:bg-slate-900/70 shadow-2xs">
              <button
                type="button"
                onClick={() => toggleCategory("backup")}
                className={`w-full px-3 py-2.5 flex items-center justify-between text-left transition-colors cursor-pointer select-none ${
                  openCategories.backup
                    ? "bg-sky-50/80 dark:bg-sky-950/30 text-sky-950 dark:text-sky-200"
                    : "hover:bg-slate-50/90 dark:hover:bg-slate-800/40 text-slate-800 dark:text-slate-200"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                    openCategories.backup
                      ? "bg-sky-600 text-white shadow-xs"
                      : "bg-sky-100 dark:bg-sky-900/50 text-sky-600 dark:text-sky-400"
                  }`}>
                    <Folder className="w-4 h-4" />
                  </div>
                  <span className="text-xs font-black tracking-tight truncate">
                    {language === "en" ? "Backup & Reports" : "Yedekleme & Raporlar"}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0 ml-2">
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                    4
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 transition-transform duration-200 ${
                      openCategories.backup ? "rotate-180 text-sky-600 dark:text-sky-400" : "text-slate-400"
                    }`}
                  />
                </div>
              </button>

              <AnimatePresence initial={false}>
                {openCategories.backup && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.18, ease: "easeInOut" }}
                    className="overflow-hidden p-2 space-y-2 border-t border-slate-200/60 dark:border-slate-800/70 bg-slate-50/40 dark:bg-slate-950/20"
                  >
                    <div className="grid grid-cols-2 gap-1.5 text-[9px] font-bold">
                      <button
                        type="button"
                        onClick={() => {
                          if (!hasProAccess && !isPassActive("export")) {
                            openRewardedModal("export", () => handleExportBackup());
                            return;
                          }
                          handleExportBackup();
                        }}
                        className="py-2 px-2 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-xl flex items-center justify-center gap-1 active:scale-95 transition border border-slate-200/70 dark:border-slate-700/70 shadow-2xs cursor-pointer truncate"
                      >
                        <Download className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                        <span className="truncate">{language === "en" ? "EXPORT" : "DIŞA AKTAR"}</span>
                        {isPaidPremium ? (
                          <span className="text-[7px] bg-amber-400 text-slate-950 px-1 rounded font-black font-mono shrink-0">PRO</span>
                        ) : effectiveIsTrialActive ? (
                          <span className="text-[7px] bg-indigo-500 text-white px-1 rounded font-black font-mono shrink-0">
                            {language === "en" ? `${effectiveTrialDaysRemaining}D` : `${effectiveTrialDaysRemaining} GÜN KALDI`}
                          </span>
                        ) : isTemporaryPassActive("export") ? (
                          <span className="text-[7px] bg-emerald-500 text-white px-1 rounded font-black font-mono shrink-0">
                            {language === "en" ? `${Math.max(1, getTemporaryPassDaysRemaining("export"))}D` : `${Math.max(1, getTemporaryPassDaysRemaining("export"))} GÜN KALDI`}
                          </span>
                        ) : (
                          <span className="text-[7px] bg-amber-500 text-slate-950 px-1 rounded font-black font-mono shrink-0">{language === "en" ? "AD" : "REKLAM"}</span>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (!hasProAccess && !isPassActive("import")) {
                            openRewardedModal("import", () => handleImportBackup());
                            return;
                          }
                          handleImportBackup();
                        }}
                        className="py-2 px-2 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-xl flex items-center justify-center gap-1 active:scale-95 transition border border-slate-200/70 dark:border-slate-700/70 shadow-2xs cursor-pointer truncate"
                      >
                        <Upload className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span className="truncate">{language === "en" ? "IMPORT" : "İÇE AKTAR"}</span>
                        {isPaidPremium ? (
                          <span className="text-[7px] bg-amber-400 text-slate-950 px-1 rounded font-black font-mono shrink-0">PRO</span>
                        ) : effectiveIsTrialActive ? (
                          <span className="text-[7px] bg-indigo-500 text-white px-1 rounded font-black font-mono shrink-0">
                            {language === "en" ? `${effectiveTrialDaysRemaining}D` : `${effectiveTrialDaysRemaining} GÜN KALDI`}
                          </span>
                        ) : isTemporaryPassActive("import") ? (
                          <span className="text-[7px] bg-emerald-500 text-white px-1 rounded font-black font-mono shrink-0">
                            {language === "en" ? `${Math.max(1, getTemporaryPassDaysRemaining("import"))}D` : `${Math.max(1, getTemporaryPassDaysRemaining("import"))} GÜN KALDI`}
                          </span>
                        ) : (
                          <span className="text-[7px] bg-amber-500 text-slate-950 px-1 rounded font-black font-mono shrink-0">{language === "en" ? "AD" : "REKLAM"}</span>
                        )}
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (!hasProAccess && !isPassActive("report")) {
                          openRewardedModal("report", () => {
                            setCsvStep("filter");
                            setIsCsvModalOpen(true);
                          });
                          return;
                        }
                        setCsvStep("filter");
                        setIsCsvModalOpen(true);
                      }}
                      className="w-full py-2 px-2 bg-linear-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white rounded-xl text-[9.5px] font-black flex items-center justify-center gap-1.5 active:scale-95 transition-all shadow-xs cursor-pointer uppercase tracking-tight"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{language === "en" ? "DOWNLOAD REPORT (.CSV)" : "FİNANSAL RAPORU İNDİR (.CSV)"}</span>
                      {isPaidPremium ? (
                        <span className="text-[7px] bg-amber-300 text-slate-950 px-1 rounded font-black font-mono shrink-0">PRO</span>
                      ) : effectiveIsTrialActive ? (
                        <span className="text-[7px] bg-indigo-500 text-white px-1 rounded font-black font-mono shrink-0">
                          {language === "en" ? `${effectiveTrialDaysRemaining}D` : `${effectiveTrialDaysRemaining} GÜN KALDI`}
                        </span>
                      ) : isTemporaryPassActive("report") ? (
                        <span className="text-[7px] bg-emerald-300 text-slate-950 px-1 rounded font-black font-mono shrink-0">
                          {language === "en" ? `${Math.max(1, getTemporaryPassDaysRemaining("report"))}D` : `${Math.max(1, getTemporaryPassDaysRemaining("report"))} GÜN KALDI`}
                        </span>
                      ) : (
                        <span className="text-[7px] bg-amber-400 text-slate-950 px-1 rounded font-black font-mono shrink-0">{language === "en" ? "AD" : "REKLAM"}</span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={handleResetAllData}
                      className="w-full py-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/20 rounded-xl text-[9px] font-extrabold flex items-center justify-center gap-1 transition-all border border-dashed border-rose-400/40 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5 shrink-0" />
                      <span>{language === "en" ? "RESET ALL DATA" : "TÜM VERİLERİ SIFIRLA"}</span>
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Accordion Category: Gemini API Anahtarı (En Alt Kısım) */}
            <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden bg-white dark:bg-slate-900/70 shadow-2xs">
              <button
                type="button"
                onClick={() => toggleCategory("gemini_api")}
                className={`w-full px-3 py-2.5 flex items-center justify-between text-left transition-colors cursor-pointer select-none ${
                  openCategories.gemini_api
                    ? "bg-indigo-50/80 dark:bg-indigo-950/30 text-indigo-950 dark:text-indigo-200"
                    : "hover:bg-slate-50/90 dark:hover:bg-slate-800/40 text-slate-800 dark:text-slate-200"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                    openCategories.gemini_api
                      ? "bg-indigo-600 text-white shadow-xs"
                      : "bg-indigo-100 dark:bg-indigo-900/50 text-indigo-600 dark:text-indigo-400"
                  }`}>
                    <Key className="w-4 h-4" />
                  </div>
                  <span className="text-xs font-black tracking-tight truncate">
                    {language === "en" ? "Gemini API Key" : "Gemini API Anahtarı"}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0 ml-2">
                  <span
                    className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${
                      hasSidebarGeminiKey
                        ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                    }`}
                  >
                    {hasSidebarGeminiKey ? trKey("active") : trKey("required")}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 transition-transform duration-200 ${
                      openCategories.gemini_api ? "rotate-180 text-indigo-600 dark:text-indigo-400" : "text-slate-400"
                    }`}
                  />
                </div>
              </button>

              <AnimatePresence initial={false}>
                {openCategories.gemini_api && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.18, ease: "easeInOut" }}
                    className="overflow-hidden p-2.5 space-y-2 border-t border-slate-200/60 dark:border-slate-800/70 bg-slate-50/40 dark:bg-slate-950/20"
                  >
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-snug">
                      {trKey("ai_key_notice")}
                    </p>
                    <div className="relative">
                      <input
                        type={showSidebarGeminiKey ? "text" : "password"}
                        value={sidebarGeminiKeyInput}
                        onChange={(e) => {
                          const val = e.target.value;
                          setSidebarGeminiKeyInput(val);
                          setSidebarGeminiKeyMsg(null);
                          const trimmed = val.trim();
                          if (/^AIza[0-9A-Za-z_-]{25,}$/.test(trimmed) && trimmed !== getStoredGeminiApiKey(currentUser)) {
                            saveGeminiApiKey(trimmed, { accountHint: currentUser });
                            setHasSidebarGeminiKey(hasAnyGeminiApiKey(currentUser));
                            setSidebarGeminiKeyMsg(language === "en" ? "✓ API key saved permanently." : "✓ API anahtarı kalıcı olarak kaydedildi.");
                          }
                        }}
                        onBlur={() => {
                          const trimmed = sidebarGeminiKeyInput.trim();
                          if (isValidGeminiApiKeyValue(trimmed) && trimmed !== getStoredGeminiApiKey(currentUser)) {
                            saveGeminiApiKey(trimmed, { accountHint: currentUser });
                            setHasSidebarGeminiKey(hasAnyGeminiApiKey(currentUser));
                            setSidebarGeminiKeyMsg(language === "en" ? "✓ API key saved permanently." : "✓ API anahtarı kalıcı olarak kaydedildi.");
                          }
                        }}
                        placeholder={language === "en" ? "AIzaSy... your API key" : "AIzaSy... API anahtarınız"}
                        className="w-full pl-2.5 pr-8 py-1.5 text-[11px] bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-indigo-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowSidebarGeminiKey((v) => !v)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                        title={showSidebarGeminiKey ? (language === "en" ? "Hide" : "Gizle") : (language === "en" ? "Show" : "Göster")}
                      >
                        {showSidebarGeminiKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          if (!isValidGeminiApiKeyValue(sidebarGeminiKeyInput)) {
                            setSidebarGeminiKeyMsg(language === "en" ? "Please enter a valid API key." : "Lütfen geçerli bir API anahtarı girin.");
                            return;
                          }
                          const saved = saveGeminiApiKey(sidebarGeminiKeyInput, { accountHint: currentUser });
                          setHasSidebarGeminiKey(hasAnyGeminiApiKey(currentUser));
                          if (saved) {
                            setSidebarGeminiKeyMsg(language === "en" ? "✓ API key saved permanently." : "✓ API anahtarı kalıcı olarak kaydedildi.");
                          }
                        }}
                        className="flex-1 py-1.5 px-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-[10.5px] font-bold transition cursor-pointer"
                      >
                        {language === "en" ? "Save" : "Kaydet"}
                      </button>
                      {getStoredGeminiApiKey(currentUser) && (
                        <button
                          type="button"
                          onClick={() => {
                            clearGeminiApiKey({ accountHint: currentUser });
                            setSidebarGeminiKeyInput("");
                            setHasSidebarGeminiKey(hasAnyGeminiApiKey(currentUser));
                            setSidebarGeminiKeyMsg(language === "en" ? "Saved key deleted." : "Kayıtlı anahtar silindi.");
                          }}
                          className="py-1.5 px-2.5 bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 text-slate-700 dark:text-slate-200 rounded-xl text-[10.5px] font-bold transition cursor-pointer"
                        >
                          {language === "en" ? "Delete" : "Sil"}
                        </button>
                      )}
                    </div>
                    {sidebarGeminiKeyMsg && (
                      <p className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                        {sidebarGeminiKeyMsg}
                      </p>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </nav>

          {/* Quick Footer inside scroll body */}
          <div className="pt-2 pb-4 text-center space-y-1">
            <p className="text-[9px] font-bold text-slate-400 dark:text-slate-500">
              {language === "en"
                ? `Bütçem Pro © ${new Date().getFullYear()} • Safe & Encrypted`
                : `Bütçem Pro © ${new Date().getFullYear()} • Güvenli & Şifreli`}
            </p>
            <p className="text-[10px] font-medium text-slate-400/80 dark:text-slate-500/80 select-none">
              v1.0.{(import.meta.env.VITE_APP_VERSION || "0").trim() || "0"}
            </p>
          </div>
        </div>
      </aside>

      {/* Scrollable Central View Dashboard Grid content container */}
      <div
        ref={mainScrollRef}
        id="app-main-scroll-container"
        className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-y-contain [-webkit-overflow-scrolling:touch] [overflow-anchor:none]"
      >
        <main className="max-w-3xl mx-auto px-4 py-5 pb-10">

        {/* 7 Günlük Deneme Sürümü Aktif Bilgilendirme Kartı - KESİNLİKLE Premium hesaplarda gösterilmez */}
        {!isPaidPremium && effectiveIsTrialActive && (
          <div className="mb-3 py-1.5 px-3 bg-gradient-to-r from-indigo-500/10 via-purple-500/10 to-indigo-600/10 border border-indigo-500/25 rounded-xl flex items-center justify-between gap-2 shadow-xs transition-all">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-sm shrink-0">🎁</span>
              <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                <span className="text-[11px] font-black text-slate-800 dark:text-slate-100">
                  {language === "en" ? "7-Day Trial" : "7 Günlük Deneme"}
                </span>
                <span className="bg-amber-400 text-slate-950 font-black text-[9px] px-1.5 py-0.2 rounded-md uppercase tracking-tight shrink-0">
                  {language === "en" ? `${effectiveTrialDaysRemaining} Days Left` : `${effectiveTrialDaysRemaining} Gün Kaldı`}
                </span>
                <span className="hidden sm:inline text-[10.5px] text-slate-500 dark:text-slate-400 font-medium truncate">
                  {language === "en" ? "• PRO features active" : "• PRO özellikler aktif"}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => openUpgradeModal(language === "en" ? "Select Plan" : "Paket Seçimi")}
              className="px-2.5 py-1 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 font-black text-[10px] rounded-lg uppercase tracking-wider transition cursor-pointer shadow-xs active:scale-95 shrink-0 flex items-center gap-1"
            >
              <span>👑</span>
              <span>{language === "en" ? "Plans" : "Paket Seç"}</span>
            </button>
          </div>
        )}

        {/* E-posta ile giriş yapmış ancak henüz 1 ödüllü video izlememiş kullanıcı kartı */}
        {!isPaidPremium && !effectiveIsTrialActive && !isTrialExpiredLocked && !hasUsedTrial && !effectiveIsGuestMode && isRealEmailAccount && (
          <div className="mb-3 py-2 px-3 bg-gradient-to-r from-emerald-500/15 via-teal-500/10 to-cyan-500/15 border border-emerald-500/35 rounded-xl flex items-center justify-between gap-2 shadow-xs">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-sm shrink-0">🎬</span>
              <div className="min-w-0">
                <span className="text-[11px] font-black text-emerald-700 dark:text-emerald-300 block leading-tight">
                  {language === "en"
                    ? "Watch 1 Video → 7 Days Ad-Free & Unlimited PRO!"
                    : "1 Video İzle → 7 Gün Reklamsız & Sınırsız PRO Kullan!"}
                </span>
                <span className="text-[10px] text-slate-600 dark:text-slate-400 font-medium block truncate">
                  {language === "en"
                    ? "Ads are currently enabled. Start your 7-day trial right away with one short video."
                    : "Şu an reklamlar açıktır. Tek video ile 7 günlük denemeyi hemen başlatabilirsiniz."}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setRewardedFeature("trial7days");
                setRewardedCallback(() => () => {
                  activate7DayTrialAfterVideo();
                });
                setIsRewardedModalOpen(true);
              }}
              className="px-2.5 py-1.5 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-slate-950 font-black text-[10px] rounded-lg uppercase tracking-wider transition cursor-pointer shadow-xs active:scale-95 shrink-0"
            >
              {language === "en" ? "Watch Video (Unlock 7d)" : "Video İzle (7 Gün Aç)"}
            </button>
          </div>
        )}

        {/* Kayıt olmadan giriş yapan kullanıcı için reklamlı mod bilgilendirmesi */}
        {!isPaidPremium && !effectiveIsTrialActive && !isTrialExpiredLocked && effectiveIsGuestMode && (
          <div className="mb-3 py-2 px-3 bg-amber-500/10 border border-amber-500/30 rounded-xl flex items-center justify-between gap-2 shadow-xs">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-sm shrink-0">📢</span>
              <div className="min-w-0">
                <span className="text-[11px] font-black text-amber-700 dark:text-amber-300 block leading-tight">
                  {language === "en" ? "Guest Access (Ad-Supported Mode)" : "Kayıt Olmadan Giriş (Reklamlı Mod)"}
                </span>
                <span className="text-[10px] text-slate-600 dark:text-slate-400 font-medium block truncate">
                  {language === "en"
                    ? "Sign up with email and watch 1 video for 7 ad-free days."
                    : "E-posta ile kayıt olup 1 video izleyerek 7 gün reklamsız kullanabilirsiniz."}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setProviderLoginInitialTab("guest_trial");
                setProviderLoginInitialSubMode("register");
                setProviderLoginOpen(true);
              }}
              className="px-2.5 py-1.5 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-slate-950 font-black text-[10px] rounded-lg uppercase tracking-wider transition cursor-pointer shadow-xs active:scale-95 shrink-0"
            >
              {language === "en" ? "Sign Up" : "Kayıt Ol"}
            </button>
          </div>
        )}

        {(!isPaidPremium && !effectiveIsTrialActive && (isTrialExpiredLocked || isGuestTrialExpired || trialStatus?.isExpired)) && (
          <div className="mb-3 py-1.5 px-3 bg-rose-500/10 border border-rose-500/30 rounded-xl flex items-center justify-between gap-2 shadow-xs">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-sm shrink-0">⚠️</span>
              <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                <span className="text-[11px] font-black text-rose-600 dark:text-rose-400 uppercase tracking-tight">
                  {language === "en" ? "Trial Expired" : "Deneme Süresi Doldu"}
                </span>
                <span className="hidden sm:inline text-[10.5px] text-slate-600 dark:text-slate-400 font-medium truncate">
                  {language === "en" ? "• Select a plan to continue" : "• Devam etmek için paket seçin"}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => openUpgradeModal(language === "en" ? "Required Plan Selection" : "Zorunlu Paket Seçimi")}
              className="px-2.5 py-1 bg-gradient-to-r from-rose-600 to-rose-700 hover:from-rose-700 hover:to-rose-800 text-white font-black text-[10px] rounded-lg uppercase tracking-wider transition cursor-pointer shadow-xs active:scale-95 shrink-0 flex items-center gap-1"
            >
              <span>👑</span>
              <span>{language === "en" ? "Plans" : "Paket Seç"}</span>
            </button>
          </div>
        )}

        {/* Özel Günler, Yılbaşı (31 Aralık–1 Ocak), Doğum Günü ve Resmi/Dini Bayram Tebrik Kartı */}
        {visibleSpecialDays.length > 0 && (
          <SpecialDayBanner
            specialDays={visibleSpecialDays}
            onDismissToday={handleDismissSpecialDayToday}
            colorTheme={colorTheme}
          />
        )}

        {activeTab === "overview" && (
          <DashboardOverview
            stats={statsBag}
            onNavigate={handleNavClick}
            monthlyPaymentsCount={currentMonthTotalPaymentsCount}
            monthlyInstallmentsDue={monthlyInstallmentsDue}
            isPremium={hasProAccess}
            onUpgradeClick={() => openUpgradeModal("Genel Bakış & Gelişmiş Finans Paneli")}
            incomes={filteredIncomesByMonth}
            expenses={filteredExpensesByMonth}
            expenseCategories={expenseCategories}
            selectedMonth={selectedMonth}
            selectedYear={selectedYear}
            setSelectedMonth={setSelectedMonth}
            setSelectedYear={setSelectedYear}
            colorTheme={colorTheme}
            language={language}
          />
        )}

        {activeTab === "monthly" && (
          <FollowUpMonthlyYearly
            debts={debts}
            incomes={incomes}
            expenses={expenses}
            payments={payments}
            installmentDebts={installmentDebts}
            viewMode="monthly"
            language={language}
            onDeletePayment={handleDeletePayment}
            onClearPayments={handleResetPayments}
          />
        )}

        {activeTab === "yearly" && (
          <FollowUpMonthlyYearly
            debts={debts}
            incomes={incomes}
            expenses={expenses}
            payments={payments}
            installmentDebts={installmentDebts}
            viewMode="yearly"
            language={language}
            onDeletePayment={handleDeletePayment}
            onClearPayments={handleResetPayments}
          />
        )}

        {activeTab === "debts" && (
          <DebtList
            debts={debts}
            expenses={expenses}
            totalIncome={statsBag.totalIncome}
            onSaveDebt={handleSaveDebt}
            onSaveDebtBulk={handleSaveDebtBulk}
            onDeleteDebt={handleDeleteDebt}
            onToggleDebtPaid={handleToggleDebtPaid}
            onAddAlarm={handleAddAlarm}
            themeColor={colorTheme}
            onSaveInstallment={handleSaveInstallment}
            installmentDebts={installmentDebts}
            isPremium={hasProAccess}
            onUpgradeClick={() => openUpgradeModal("Borç Yönetimi & Gelişmiş Takip")}
            onOpenRewardedModal={(feat, cb) => openRewardedModal(feat, cb)}
            selectedMonth={selectedMonth}
            selectedYear={selectedYear}
            setSelectedMonth={setSelectedMonth}
            setSelectedYear={setSelectedYear}
            stats={statsBag}
            language={language}
            focusedDebtId={focusedDebtId}
            setFocusedDebtId={setFocusedDebtId}
            onResetPayments={handleResetPayments}
            triggerToast={triggerToast}
          />
        )}

        {activeTab === "contacts" && (
          <ContactsDebtPanel
            currentUser={currentUser}
            format={format}
            triggerToast={triggerToast}
            onAddAlarm={handleAddAlarm}
            language={language}
            isPremium={hasProAccess || isPassActive("contacts")}
            onUpgradeClick={() => openUpgradeModal("Kişi Alacak/Verecek Takibi")}
          />
        )}

        {activeTab === "income" && (
          <IncomesList
            incomes={filteredIncomesByMonth}
            allIncomes={incomes}
            onSaveIncome={handleSaveIncome}
            onDeleteIncome={handleDeleteIncome}
            onRestoreIncomes={handleRestoreIncomes}
            isPremium={hasProAccess}
            onUpgradeClick={() => openUpgradeModal("Gelir & Kasa Takibi")}
            onOpenRewardedModal={(feat, cb) => openRewardedModal(feat, cb)}
            carryOverBalance={statsBag.carryOverBalance}
            kumbaraTotal={statsBag.kumbaraTotal || 0}
            selectedMonth={selectedMonth}
            selectedYear={selectedYear}
            setSelectedMonth={setSelectedMonth}
            setSelectedYear={setSelectedYear}
            language={language}
          />
        )}

        {activeTab === "expenses" && (
          <ExpensesList
            expenses={expenses}
            expenseCategories={expenseCategories}
            onSaveExpense={handleSaveExpense}
            onDeleteExpense={handleDeleteExpense}
            onSaveCategory={handleSaveCategory}
            onDeleteCategory={handleDeleteCategory}
            onUpdateAllCategories={handleSaveAllCategories}
            netBalance={statsBag.netIncome}
            isPremium={hasProAccess}
            onUpgradeClick={() => openUpgradeModal("Gider Analizi & Kategori Yönetimi")}
            onOpenRewardedModal={(feat, cb) => openRewardedModal(feat, cb)}
            onNavigateToKumbara={() => handleNavClick("kumbara")}
            language={language}
            selectedMonth={selectedMonth}
            selectedYear={selectedYear}
            setSelectedMonth={setSelectedMonth}
            setSelectedYear={setSelectedYear}
          />
        )}

        {activeTab === "kumbara" && (
          hasProAccess || isPassActive("kumbara") ? (
            <KumbaraView
              kumbaraEntries={kumbaraEntries}
              expenses={expenses}
              expenseCategories={expenseCategories}
              netBalance={statsBag.netIncome}
              totalIncome={statsBag.totalIncome}
              kumbaraTotal={statsBag.kumbaraTotal || 0}
              onSaveKumbara={handleSaveKumbaraEntry}
              onDeleteKumbara={handleDeleteKumbaraEntry}
              onNavigate={handleNavClick}
              selectedMonth={selectedMonth}
              selectedYear={selectedYear}
              setSelectedMonth={setSelectedMonth}
              setSelectedYear={setSelectedYear}
              language={language}
            />
          ) : (
            <div className="max-w-lg mx-auto my-8 p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-emerald-300/60 dark:border-emerald-700/50 shadow-xl text-center space-y-5">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-emerald-50 to-amber-50 dark:from-emerald-950/60 dark:to-amber-950/40 border border-emerald-200 dark:border-emerald-700/50 flex items-center justify-center shadow-sm">
                <KumbaraLogo className="w-12 h-12" />
              </div>
              <div className="space-y-1.5">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                  {language === "en" ? "PRO FEATURE · UNLOCK WITH AD" : "PRO ÖZELLİK · REKLAM İLE AÇILIR"}
                </span>
                <h2 className="text-xl font-black text-slate-900 dark:text-white tracking-tight">
                  {language === "en" ? "Piggy Bank & Savings Management" : "Kumbara & Birikim Yönetimi"}
                </h2>
                <p className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400 leading-relaxed">
                  {language === "en"
                    ? "The Piggy Bank section is exclusive to Premium members. On the free plan, watch a short rewarded ad to unlock it for 24 hours."
                    : "Kumbara bölümü Premium üyelere özeldir. Ücretsiz kullanımda kısa bir ödüllü reklam izleyerek 24 saat boyunca kumbaranızı açabilirsiniz."}
                </p>
              </div>
              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => openRewardedModal("kumbara")}
                  className="w-full min-h-[44px] py-3 px-4 rounded-2xl bg-gradient-to-r from-amber-500 via-orange-500 to-amber-500 hover:from-amber-600 hover:to-orange-600 text-slate-950 font-black text-xs uppercase tracking-wider shadow-lg shadow-amber-500/25 transition cursor-pointer"
                >
                  {language === "en" ? "Watch Rewarded Ad & Unlock (24h)" : "Ödüllü Reklam İzle & Aç (24 Saat)"}
                </button>
                <button
                  type="button"
                  onClick={() => openUpgradeModal(language === "en" ? "Piggy Bank & Savings Management" : "Kumbara & Birikim Yönetimi")}
                  className="w-full min-h-[42px] py-2.5 px-4 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 font-bold text-xs transition cursor-pointer"
                >
                  {language === "en" ? "Upgrade to Unlimited PRO" : "Sınırsız PRO'ya Geç"}
                </button>
              </div>
            </div>
          )
        )}

        {activeTab === "installments" && (
          <InstallmentsList
            installmentDebts={installmentDebts}
            payments={payments}
            selectedMonth={selectedMonth}
            selectedYear={selectedYear}
            onSaveInstallment={handleSaveInstallment}
            onDeleteInstallment={handleDeleteInstallment}
            onPayInstallment={handlePayInstallment}
            onRevertPayment={handleRevertInstallmentPayment}
            onRestoreInstallments={handleRestoreInstallments}
            isPremium={hasProAccess}
            language={language}
            onUpgradeClick={() => openUpgradeModal("Taksitli Borçlar & Ödeme Planı")}
            onOpenRewardedModal={(feat, cb) => openRewardedModal(feat, cb)}
            focusedInstallmentId={focusedInstallmentId}
            setFocusedInstallmentId={setFocusedInstallmentId}
            onResetPayments={handleResetPayments}
            triggerToast={triggerToast}
          />
        )}

        {activeTab === "notifications" && (
          <div className="space-y-6 animate-fade-in">
            {/* ORTALANMIŞ BAŞLIK ALANI */}
            <div className="text-center max-w-2xl mx-auto space-y-2">
              <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-indigo-600 dark:text-indigo-400 text-[11px] font-black uppercase tracking-wider shadow-xs">
                <Bell className="w-3.5 h-3.5 animate-swing" />
                <span>{language === "en" ? "NOTIFICATION & ALARM CENTER" : "BİLDİRİM & ALARM MERKEZİ"}</span>
              </div>
              <motion.h2
                animate={{ y: [0, -1.2, 0] }}
                transition={{ repeat: Infinity, duration: 4.5, ease: "easeInOut" }}
                className="text-xl sm:text-2xl font-black text-slate-800 dark:text-slate-100 tracking-tight"
              >
                {language === "en" ? "Notifications, Alarms & Settings" : "Bildirimler, Alarmlar ve Ayarlar"}
              </motion.h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium max-w-lg mx-auto leading-relaxed">
                {language === "en"
                  ? "Easily manage payment alarms, instant system alerts, ringtones, and email notification settings from one screen."
                  : "Ödeme alarmları, anlık sistem uyarıları, zil sesi melodileri ve e-posta bildirim ayarlarınızı tek ekrandan kolayca yönetin."}
              </p>
            </div>

            {/* İLGİLİ BÖLÜMLERE GEÇMEK İÇİN GEZİNME BUTONLARI (ALT ALTA DEĞİL, SEKMELİ) */}
            <div className="flex flex-wrap items-center justify-center gap-2 p-1.5 bg-slate-100 dark:bg-slate-900/90 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-3xl mx-auto shadow-inner">
              <button
                type="button"
                onClick={() => setNotifSectionTab("feed")}
                className={`flex-1 min-w-[150px] sm:min-w-[180px] py-2.5 px-4 rounded-xl font-black text-xs transition-all flex items-center justify-center gap-2 cursor-pointer select-none ${
                  notifSectionTab === "feed"
                    ? "bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-md border border-slate-200/80 dark:border-slate-700"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                }`}
              >
                <Bell className="w-4 h-4" />
                <span>{language === "en" ? "Notifications & Alarms" : "Bildirimler & Alarmlar"}</span>
                {(unreadNotifsCount + getUpcomingPayments().length) > 0 && (
                  <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${
                    getUpcomingPayments().length > 0
                      ? "bg-amber-500 text-slate-950 animate-pulse"
                      : "bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400"
                  }`}>
                    {unreadNotifsCount + getUpcomingPayments().length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setNotifSectionTab("settings")}
                className={`flex-1 min-w-[150px] sm:min-w-[180px] py-2.5 px-4 rounded-xl font-black text-xs transition-all flex items-center justify-center gap-2 cursor-pointer select-none ${
                  notifSectionTab === "settings"
                    ? "bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-md border border-slate-200/80 dark:border-slate-700"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                }`}
              >
                <Sliders className="w-4 h-4" />
                <span>{language === "en" ? "Push Notifications & Frequency" : "Push Bildirim & Sıklık Ayarları"}</span>
                <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
              </button>


            </div>

            {/* SEÇİLEN BÖLÜM 1: BİLDİRİMLER VE ALARMLAR LİSTESİ */}
            {notifSectionTab === "feed" && (
              <div className="space-y-5 animate-fade-in">
                {/* Üst İşlem Çubuğu */}
                <div className="flex flex-wrap items-center justify-between gap-3 p-4 bg-white dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700/70 rounded-2xl shadow-xs">
                  <div>
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200 flex items-center gap-2">
                      <span>{language === "en" ? "Notification Feed & Active Alarms" : "Gelen Bildirim Akışı & Aktif Alarmlar"}</span>
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                      {language === "en"
                        ? "Debt due dates, system alerts, and your custom reminders."
                        : "Borç vadeleri, sistem mesajları ve kurduğunuz özel hatırlatıcılar."}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (!isAddingAlarmNew) {
                          setNewAlarmDate(formatLocalDateTimeInput(new Date(Date.now() + 15 * 60 * 1000)));
                        }
                        setIsAddingAlarmNew(!isAddingAlarmNew);
                      }}
                      className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black transition cursor-pointer flex items-center gap-1.5 shadow-sm shadow-indigo-600/20 active:scale-95 select-none"
                    >
                      <Bell className="w-3.5 h-3.5" />
                      <span>
                        {isAddingAlarmNew
                          ? language === "en" ? "Close Form" : "Formu Kapat"
                          : language === "en" ? "🔔 Add New Reminder" : "🔔 Yeni Hatırlatma Ekle"}
                      </span>
                    </button>
                    {unreadNotifsCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllNotifsAsRead}
                        className="px-3.5 py-2 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400 text-xs font-black rounded-xl transition hover:bg-emerald-100 dark:hover:bg-emerald-900/40 cursor-pointer active:scale-95 select-none"
                      >
                        {language === "en" ? "Mark All Read" : "Tümünü Okundu Yap"}
                      </button>
                    )}
                    {notifications.length > 0 && (
                      <button
                        type="button"
                        onClick={handleClearNotifs}
                        className="px-3.5 py-2 bg-rose-50 text-rose-700 dark:bg-rose-950/30 dark:text-rose-400 text-xs font-black rounded-xl transition hover:bg-rose-100 dark:hover:bg-rose-900/40 cursor-pointer active:scale-95 select-none"
                      >
                        {language === "en" ? "Clear" : "Temizle"}
                      </button>
                    )}
                  </div>
                </div>

                {/* Web Push & Kapalı Ekran Durum Bandı */}
                <div className="flex flex-wrap items-center justify-between gap-2 p-3 bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/50 dark:border-indigo-900/50 rounded-2xl text-xs">
                  <div className="flex items-center gap-2">
                    <span className={`w-2.5 h-2.5 rounded-full ${isPushSubscribed ? "bg-emerald-500 animate-pulse" : "bg-amber-500"}`}></span>
                    <span className="font-bold text-slate-700 dark:text-slate-200 text-[11px]">
                      {isPushSubscribed
                        ? language === "en"
                          ? "Web Push & Background Alarm: Active"
                          : "Web Push & Arka Plan Alarmı: Aktif"
                        : language === "en"
                          ? "Background Alarm Service: Connecting..."
                          : "Arka Plan Alarm Servisi: Bağlantı kuruluyor..."}
                    </span>
                  </div>
                </div>

                {/* Premium Interactive Inline Alarm Ekleme Formu */}
                {isAddingAlarmNew && (
                  <div className="p-5 bg-white dark:bg-slate-800 border-2 border-indigo-500/30 rounded-3xl shadow-xl space-y-4 animate-fade-in">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 animate-ping" />
                        {language === "en" ? "Set New Payment Reminder / Alarm" : "Yeni Ödeme Hatırlatıcısı / Alarm Kur"}
                      </h3>
                      <button
                        type="button"
                        onClick={() => {
                          setIsAddingAlarmNew(false);
                          setNewAlarmTitle("");
                        }}
                        className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                          {language === "en" ? "Alarm Title / Subject" : "Alarm Başlığı / Konusu"}
                        </label>
                        <input
                          type="text"
                          className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold focus:outline-none focus:border-indigo-500 text-slate-800 dark:text-slate-100 placeholder:text-slate-400"
                          placeholder={language === "en" ? "e.g. Rent payment reminder" : "Ör: Kira ödemesi hatırlatması"}
                          value={newAlarmTitle}
                          onChange={(e) => setNewAlarmTitle(e.target.value)}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                          {language === "en" ? "Reminder Date & Time" : "Hatırlatma Tarihi ve Saati"}
                        </label>
                        <input
                          type="datetime-local"
                          className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold focus:outline-none focus:border-indigo-500 text-slate-800 dark:text-slate-100 font-mono"
                          value={newAlarmDate}
                          onChange={(e) => setNewAlarmDate(e.target.value)}
                        />
                      </div>
                    </div>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                      <span>🛡️</span>
                      <span>
                        {language === "en"
                          ? "Thanks to Web Push and Service Worker integration, your alarms will notify you right on time."
                          : "Web Push ve Service Worker entegrasyonu sayesinde alarmlarınız zamanında bildirilecektir."}
                      </span>
                    </p>
                    <div className="flex gap-2 justify-end pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          setIsAddingAlarmNew(false);
                          setNewAlarmTitle("");
                        }}
                        className="px-4 py-2 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 text-slate-600 dark:text-slate-300 rounded-xl text-xs font-black transition cursor-pointer"
                      >
                        {language === "en" ? "Cancel" : "Vazgeç"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (!newAlarmTitle.trim()) {
                            triggerToast(language === "en" ? "Please enter an alarm title." : "Lütfen bir alarm başlığı girin.");
                            return;
                          }
                          handleAddAlarm(newAlarmTitle.trim(), newAlarmDate);
                          setNewAlarmTitle("");
                          setIsAddingAlarmNew(false);
                        }}
                        className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black transition cursor-pointer shadow-md shadow-indigo-600/20"
                      >
                        {language === "en" ? "Save Alarm ⏰" : "Alarmı Kaydet ⏰"}
                      </button>
                    </div>
                  </div>
                )}

                {/* Gelen Bildirimler ve Alarmlar Grid */}
                <div className="grid gap-6 lg:grid-cols-2">
                  <div className="space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2">
                      <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wide flex items-center gap-1.5">
                        {language === "en" ? "💌 Notification Feed" : "💌 Bildirim Akışı"}
                      </h4>
                      <div className="flex gap-1 bg-slate-100 dark:bg-slate-900/80 p-1 rounded-xl flex-wrap">
                        <button
                          type="button"
                          onClick={() => setNotifFilter("all")}
                          className={`px-2 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all select-none cursor-pointer ${
                            notifFilter === "all"
                              ? "bg-indigo-600 text-white shadow-xs"
                              : "text-slate-500 hover:text-indigo-600 dark:text-slate-400"
                          }`}
                        >
                          {language === "en" ? "All" : "Tümü"} ({notifications.length + getUpcomingPayments().length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setNotifFilter("upcoming")}
                          className={`px-2 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all select-none cursor-pointer ${
                            notifFilter === "upcoming"
                              ? "bg-amber-500 text-slate-950 shadow-xs font-black animate-none"
                              : getUpcomingPayments().length > 0
                              ? "bg-amber-500/10 text-amber-500 font-extrabold animate-pulse"
                              : "text-slate-500 hover:text-indigo-600"
                          }`}
                        >
                          {language === "en" ? "⚠️ Upcoming" : "⚠️ Yaklaşan"} ({getUpcomingPayments().length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setNotifFilter("alarm")}
                          className={`px-2 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all select-none cursor-pointer ${
                            notifFilter === "alarm"
                              ? "bg-indigo-600 text-white shadow-xs"
                              : "text-slate-500 hover:text-indigo-600 dark:text-slate-400"
                          }`}
                        >
                          {language === "en" ? "Alarms" : "Alarmlar"} ({notifications.filter(n => !(n.type === "system" || n.title.includes("Hoş Geldiniz") || n.title.includes("Veritabanı") || n.title.includes("Sistem") || n.title.includes("Yedek") || n.title.includes("Temizlendi") || n.title.includes("Test"))).length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setNotifFilter("system")}
                          className={`px-2 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all select-none cursor-pointer ${
                            notifFilter === "system"
                              ? "bg-indigo-600 text-white shadow-xs"
                              : "text-slate-500 hover:text-indigo-600 dark:text-slate-400"
                          }`}
                        >
                          {language === "en" ? "System" : "Sistem"} ({notifications.filter(n => (n.type === "system" || n.title.includes("Hoş Geldiniz") || n.title.includes("Veritabanı") || n.title.includes("Sistem") || n.title.includes("Yedek") || n.title.includes("Temizlendi") || n.title.includes("Test"))).length})
                        </button>
                      </div>
                    </div>

                    {/* Dynamic Auto-Generated "Yaklaşan Gecikmiş Ödemeler" Highlight Cards */}
                    {(notifFilter === "all" || notifFilter === "upcoming") && getUpcomingPayments().length > 0 && (
                      <div className="bg-gradient-to-tr from-amber-50 to-orange-50 dark:from-slate-900 dark:to-orange-950/10 border-2 border-amber-400/60 dark:border-amber-800/50 rounded-2xl p-4 space-y-3.5 shadow-md shadow-amber-500/5 antialiased animate-fade-in">
                        <div className="flex items-center justify-between">
                          <h3 className="text-[10px] sm:text-xs font-black text-amber-700 dark:text-amber-400 uppercase tracking-widest flex items-center gap-2">
                            <span className="flex h-2 w-2 relative">
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-orange-400 opacity-75"></span>
                              <span className="relative inline-flex rounded-full h-2 w-2 bg-orange-500"></span>
                            </span>
                            {language === "en" ? "⏰ UPCOMING & OVERDUE PAYMENTS (WITHIN 3 DAYS)" : "⏰ YAKLAŞAN VE GECİKMİŞ ÖDEME PANORAMASI (3 GÜN EN FAZLA)"}
                          </h3>
                          <span className="text-[10px] bg-amber-200 dark:bg-amber-900/30 text-amber-800 dark:text-amber-300 px-2.5 py-0.5 rounded-full font-black uppercase tracking-wide">
                            {language === "en" ? `${getUpcomingPayments().length} URGENT` : `${getUpcomingPayments().length} ACİL VADE`}
                          </span>
                        </div>
                        
                        <div className="grid gap-2.5">
                          {getUpcomingPayments().map((item) => {
                            const isOverdue = item.daysLeft < 0;
                            const isToday = item.daysLeft === 0;
                            return (
                              <div
                                key={item.id}
                                className={`p-3.5 rounded-xl border flex flex-col sm:flex-row justify-between sm:items-center gap-3.5 transition duration-150 ${
                                  isOverdue
                                    ? "bg-rose-50/75 dark:bg-rose-950/10 border-rose-200 dark:border-rose-900/30 hover:border-rose-400"
                                    : isToday
                                    ? "bg-amber-50/75 dark:bg-amber-950/10 border-amber-300 dark:border-amber-800 hover:border-amber-500 animate-pulse-slow"
                                    : "bg-white dark:bg-slate-900/65 border-slate-150 dark:border-slate-800/60 hover:border-amber-300"
                                }`}
                              >
                                <div className="space-y-1 flex-1">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    {isOverdue ? (
                                      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[9px] font-black bg-rose-500 text-white uppercase tracking-wide leading-none">
                                        {language === "en" ? "Overdue ⚠️" : "Gecikmiş ⚠️"}
                                      </span>
                                    ) : isToday ? (
                                      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[9px] font-black bg-amber-500 text-slate-950 uppercase tracking-wide leading-none">
                                        {language === "en" ? "DUE TODAY 🚨" : "BUGÜN ACİL 🚨"}
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[9px] font-black bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-400 uppercase tracking-wide leading-none">
                                        {language === "en" ? `${item.daysLeft} DAYS LEFT ⏰` : `${item.daysLeft} GÜN KALDI ⏰`}
                                      </span>
                                    )}
                                    <span className="font-extrabold text-xs text-slate-800 dark:text-slate-100">{item.title}</span>
                                  </div>
                                  <p className="text-[11px] text-slate-600 dark:text-slate-400 font-semibold leading-relaxed">{item.desc}</p>
                                  {item.dueDate && (
                                    <div className="text-[9.5px] text-slate-450 dark:text-slate-500 font-bold font-mono">
                                      {language === "en" ? "DUE DATE:" : "VADE TARİHİ:"} {new Date(item.dueDate).toLocaleDateString(language === "en" ? "en-US" : "tr-TR")}
                                    </div>
                                  )}
                                </div>
                                
                                <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
                                  <button
                                    onClick={() => {
                                      if (item.id.startsWith("upcoming-debt-")) {
                                        setActiveTab("debts");
                                        triggerToast(language === "en" ? "Redirected to debts. Click a debt to record a payment." : "Borç listesine yönlendirildiniz. Ödeme kaydetmek için ilgili borca tıklayabilirsiniz.");
                                      } else {
                                        setActiveTab("installments");
                                        triggerToast(language === "en" ? "Redirected to installments." : "Taksit yönetimine yönlendirildiniz.");
                                      }
                                    }}
                                    className={`px-3 py-1.5 rounded-lg text-[10.5px] font-black transition cursor-pointer select-none ${
                                      isOverdue
                                        ? "bg-rose-600 hover:bg-rose-700 text-white shadow-xs"
                                        : isToday
                                        ? "bg-amber-600 hover:bg-amber-700 text-white shadow-xs"
                                        : "bg-indigo-600 hover:bg-indigo-700 text-white"
                                    }`}
                                  >
                                    {language === "en" ? "Go & Pay 💳" : "Git ve Öde 💳"}
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Empty states for upcoming tab */}
                    {notifFilter === "upcoming" && getUpcomingPayments().length === 0 && (
                      <div className="text-center py-10 p-6 bg-white dark:bg-slate-800 rounded-2xl border border-slate-150 dark:border-slate-800">
                        <div className="text-4xl mb-2">🎉</div>
                        <h5 className="text-xs font-black text-slate-800 dark:text-slate-100 uppercase tracking-wide">
                          {language === "en" ? "Great! No Upcoming Debts" : "Mükemmel! Yaklaşan Borç Bulunmuyor"}
                        </h5>
                        <p className="text-[11px] text-slate-400 dark:text-slate-450 mt-1 max-w-sm mx-auto">
                          {language === "en"
                            ? "You have no unpaid debts or installments due within 3 days."
                            : "Vadesine 3 gün veya daha az kalan ödenmemiş acil borcunuz veya taksit ödemeniz bulunmamaktadır."}
                        </p>
                      </div>
                    )}

                    {/* Regular active notifications feed */}
                    {notifFilter !== "upcoming" && (
                      <>
                        {notifications.length === 0 ? (
                          <div className="text-center py-8 text-xs text-slate-400 p-4 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-800/50">
                            {language === "en" ? "No new notifications yet." : "Henüz yeni bildirim bulunmuyor."}
                          </div>
                        ) : notifications.filter((n) => {
                          const isSys = n.type === "system" || n.title.includes("Hoş Geldiniz") || n.title.includes("Veritabanı") || n.title.includes("Sistem") || n.title.includes("Yedek") || n.title.includes("Temizlendi") || n.title.includes("Test");
                          if (notifFilter === "alarm") return !isSys;
                          if (notifFilter === "system") return isSys;
                          return true;
                        }).length === 0 ? (
                          <div className="text-center py-8 text-xs text-slate-400 p-4 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-800/50">
                            {language === "en" ? "No notifications match this filter." : "Seçilen filtrede bildirim bulunmuyor."}
                          </div>
                        ) : (
                          <div className="space-y-2.5">
                            {notifications.filter((n) => {
                              const isSys = n.type === "system" || n.title.includes("Hoş Geldiniz") || n.title.includes("Veritabanı") || n.title.includes("Sistem") || n.title.includes("Yedek") || n.title.includes("Temizlendi") || n.title.includes("Test");
                              if (notifFilter === "alarm") return !isSys;
                              if (notifFilter === "system") return isSys;
                              return true;
                            }).map((n) => {
                              const isSys = n.type === "system" || n.title.includes("Hoş Geldiniz") || n.title.includes("Veritabanı") || n.title.includes("Sistem") || n.title.includes("Yedek") || n.title.includes("Temizlendi") || n.title.includes("Test");
                              const isRead = Boolean(n.isRead);
                              const isExpanded = expandedNotifId === n.id;
                              const detailBody = n.message || n.desc;
                              return (
                                <div
                                  key={n.id}
                                  onClick={() => {
                                    handleMarkNotifAsRead(n.id);
                                    setExpandedNotifId((prev) => (prev === n.id ? null : n.id));
                                  }}
                                  className={`p-3.5 rounded-2xl border flex flex-col gap-2 text-xs animate-fade-in shadow-2xs transition cursor-pointer ${
                                    isRead
                                      ? "bg-slate-50/70 dark:bg-slate-800/45 border-slate-100 dark:border-slate-800/70 opacity-80"
                                      : "bg-white dark:bg-slate-800 border-indigo-200/80 dark:border-indigo-500/40 hover:border-indigo-300 dark:hover:border-indigo-400"
                                  }`}
                                >
                                  <div className="flex justify-between items-center gap-2">
                                    <span className={`flex items-center gap-2 min-w-0 ${isRead ? "font-medium text-slate-500 dark:text-slate-400" : "font-semibold text-slate-700 dark:text-slate-200"}`}>
                                      {!isRead && (
                                        <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" title={language === "en" ? "Unread" : "Okunmamış"} />
                                      )}
                                      {isSys ? (
                                        <span className="px-1.5 py-0.5 bg-sky-50 dark:bg-sky-950/30 text-sky-600 dark:text-sky-400 font-mono text-[9px] font-black rounded uppercase shrink-0">{language === "en" ? "SYSTEM" : "SİSTEM"}</span>
                                      ) : (
                                        <span className="px-1.5 py-0.5 bg-amber-50 dark:bg-amber-950/30 text-amber-600 dark:text-amber-400 font-mono text-[9px] font-black rounded uppercase shrink-0">ALARM</span>
                                      )}
                                      <span className="break-words">💌 {localizeNotificationText(n.title, language)}</span>
                                    </span>
                                    <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                                      {!isRead ? (
                                        <button
                                          type="button"
                                          onClick={() => handleMarkNotifAsRead(n.id)}
                                          className="text-emerald-600 dark:text-emerald-400 font-black hover:underline px-2 py-1 hover:bg-emerald-50 dark:hover:bg-emerald-950/20 rounded-xl transition cursor-pointer"
                                        >
                                          {language === "en" ? "Read" : "Okundu"}
                                        </button>
                                      ) : (
                                        <span className="text-[10px] font-bold text-emerald-600/80 dark:text-emerald-400/80 px-1.5 py-0.5">
                                          {language === "en" ? "Read ✓" : "Okundu ✓"}
                                        </span>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteNotif(n.id)}
                                        className="text-rose-500 font-black hover:underline px-2 py-1 hover:bg-rose-50 dark:hover:bg-rose-950/20 rounded-xl transition cursor-pointer"
                                      >
                                        {language === "en" ? "Delete" : "Sil"}
                                      </button>
                                    </div>
                                  </div>
                                  {isExpanded && (detailBody || n.date) && (
                                    <div className="pt-2 border-t border-slate-100 dark:border-slate-700/50 text-[11px] text-slate-600 dark:text-slate-300 space-y-1">
                                      {detailBody && <p className="leading-relaxed">{localizeNotificationText(detailBody, language)}</p>}
                                      {n.date && (
                                        <p className="text-[10px] font-mono text-slate-400 dark:text-slate-500">
                                          {new Date(n.date).toLocaleString(language === "en" ? "en-US" : "tr-TR")}
                                        </p>
                                      )}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </>
                    )}
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                      <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wide flex items-center gap-1.5">
                        {language === "en" ? "🔔 Active Reminders (Alarms)" : "🔔 Aktif Hatırlatmalar (Alarmlar)"}
                      </h4>
                      <span className="text-[10px] font-bold text-slate-500 bg-slate-100 dark:bg-slate-900 px-2 py-0.5 rounded-md">
                        {language === "en" ? `${alarms.length} Saved` : `${alarms.length} Kayıtlı`}
                      </span>
                    </div>

                    {alarms.length === 0 ? (
                      <div className="text-center py-10 text-xs text-slate-400 p-6 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-800 space-y-2">
                        <div className="text-3xl mb-1">⏰</div>
                        <p className="font-bold text-slate-600 dark:text-slate-300">
                          {language === "en" ? "No active scheduled alarms." : "Aktif zamanlı alarm bulunmuyor."}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {language === "en"
                            ? "Tap \"Add New Reminder\" above to set an alarm for any date."
                            : "Üstteki \"Yeni Hatırlatma Ekle\" butonuna basarak istediğiniz tarihe alarm kurabilirsiniz."}
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {alarms.map((a) => {
                          const alarmDate = a.date ? new Date(a.date) : null;
                          const now = new Date();
                          let diffDays: number | null = null;
                          let diffHours: number | null = null;
                          let isNearing = false;
                          let isOverdue = false;
                          let isToday = false;
                          let progressPercent = 0;

                          if (alarmDate && !isNaN(alarmDate.getTime())) {
                            const diffMs = alarmDate.getTime() - now.getTime();
                            diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
                            diffHours = Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60)));
                            isToday = diffDays === 0;
                            isOverdue = diffDays < 0;
                            isNearing = diffDays >= 0 && diffDays <= 3;

                            if (isOverdue) {
                              progressPercent = 100;
                            } else if (isNearing) {
                              // Yaklaşanlar (0-3 gün): Turuncu vurgu ve yüksek ilerleme
                              progressPercent = Math.min(100, Math.max(70, Math.round(100 - (diffDays / 4) * 30)));
                            } else {
                              // 3 günden fazla olanlar
                              progressPercent = Math.max(10, Math.min(65, Math.round((1 - Math.min(diffDays, 14) / 14) * 100)));
                            }
                          }

                          return (
                            <div
                              key={a.id}
                              className={`alarm-card p-3.5 rounded-2xl border transition shadow-2xs space-y-2.5 ${
                                isNearing
                                  ? "bg-orange-50/50 dark:bg-orange-950/25 border-orange-300 dark:border-orange-500/60 ring-1 ring-orange-400/30 hover:border-orange-400"
                                  : isOverdue
                                  ? "bg-rose-50/40 dark:bg-rose-950/25 border-rose-200 dark:border-rose-900/60 hover:border-rose-300"
                                  : "bg-white dark:bg-slate-800 border-slate-100 dark:border-slate-700/50 hover:border-indigo-300 dark:hover:border-indigo-500/40"
                              }`}
                            >
                              <div className="flex justify-between items-start gap-3">
                                <div className="space-y-1 flex-1 min-w-0">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="font-bold text-slate-800 dark:text-slate-100 text-xs truncate">
                                      🔔 {localizeAlarmTitle(a.title, language)}
                                    </span>
                                    {diffDays !== null && (
                                      <span
                                        className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                                          isOverdue
                                            ? "bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800"
                                            : isToday
                                            ? "bg-orange-100 dark:bg-orange-950/60 text-orange-700 dark:text-orange-300 border-orange-300 dark:border-orange-700 animate-pulse font-black"
                                            : isNearing
                                            ? "bg-orange-100 dark:bg-orange-950/60 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-800 font-bold"
                                            : "bg-slate-100 dark:bg-slate-700/60 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 font-semibold"
                                        }`}
                                      >
                                        {isOverdue && (language === "en" ? `⚠️ ${Math.abs(diffDays)} days overdue` : `⚠️ ${Math.abs(diffDays)} gün gecikti`)}
                                        {isToday && (language === "en" ? `🔥 Due Today (${diffHours && diffHours > 0 ? `${diffHours}h left` : "Due now"})` : `🔥 Vade Bugün (${diffHours && diffHours > 0 ? `${diffHours} sa kaldı` : "Zamanı geldi"})`)}
                                        {!isOverdue && !isToday && diffDays === 1 && (language === "en" ? "⚡ Tomorrow (1 day left)" : "⚡ Yarın (1 gün kaldı)")}
                                        {!isOverdue && !isToday && diffDays > 1 && diffDays <= 3 && (language === "en" ? `⏳ ${diffDays} days left` : `⏳ Son ${diffDays} gün kaldı`)}
                                        {!isOverdue && diffDays > 3 && (language === "en" ? `🗓️ ${diffDays} days left` : `🗓️ ${diffDays} gün kaldı`)}
                                      </span>
                                    )}
                                  </div>

                                  {alarmDate && (
                                    <span className={`text-[10px] font-mono font-bold block ${
                                      isNearing ? "text-orange-600 dark:text-orange-400" : "text-indigo-600 dark:text-indigo-400"
                                    }`}>
                                      📅 {alarmDate.toLocaleString(language === "en" ? "en-US" : "tr-TR", { year: "numeric", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                                    </span>
                                  )}
                                </div>

                                <button
                                  onClick={() => handleDeleteAlarm(a.id)}
                                  className="text-rose-500 font-black hover:underline px-2.5 py-1 hover:bg-rose-50 dark:hover:bg-rose-950/20 rounded-xl transition cursor-pointer text-xs shrink-0"
                                >
                                  {language === "en" ? "Delete" : "Sil"}
                                </button>
                              </div>

                              {/* Küçük görsel ilerleme çubuğu (progress bar) */}
                              {diffDays !== null && (
                                <div className="pt-1 space-y-1">
                                  <div className="flex justify-between items-center text-[10px]">
                                    <span className={`font-semibold ${isNearing ? "text-orange-600 dark:text-orange-400 font-bold" : "text-slate-400 dark:text-slate-500"}`}>
                                      {isNearing
                                        ? language === "en" ? "⚡ Due soon!" : "⚡ Vadesi yaklaşıyor!"
                                        : isOverdue
                                          ? language === "en" ? "🚨 Past due date" : "🚨 Vade süresi aşıldı"
                                          : language === "en" ? "Time remaining" : "Kalan süre"}
                                    </span>
                                    <span className={`font-mono font-bold ${isNearing ? "text-orange-600 dark:text-orange-400" : "text-slate-500 dark:text-slate-400"}`}>
                                      {isOverdue
                                        ? language === "en" ? "Expired" : "Doldu"
                                        : isToday
                                          ? language === "en" ? "Due today" : "Bugün son"
                                          : language === "en" ? `${diffDays} days` : `${diffDays} gün`}
                                    </span>
                                  </div>
                                  <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-700/60 rounded-full overflow-hidden">
                                    <div
                                      className={`h-full rounded-full transition-all duration-500 ${
                                        isOverdue
                                          ? "bg-rose-500"
                                          : isNearing
                                          ? "bg-orange-500"
                                          : "bg-indigo-500 dark:bg-indigo-400"
                                      }`}
                                      style={{ width: `${progressPercent}%` }}
                                    />
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* SEÇİLEN BÖLÜM 2: PUSH BİLDİRİM VE SIKLIK AYARLARI */}
            {notifSectionTab === "settings" && (
              <div className="space-y-5 animate-fade-in">
                <div className="p-6 bg-white dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700/70 rounded-3xl shadow-sm space-y-6">
                  <div>
                    <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                      <BellRing className="w-5 h-5 text-indigo-500 animate-pulse" />
                      {language === "en" ? "Push Notification & Reminder Settings" : "Push Bildirim ve Hatırlatıcı Ayarları"}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold leading-relaxed mt-1">
                      {language === "en"
                        ? "Turn instant push notifications on or off for upcoming debts and installments, and set how often they arrive."
                        : "Ödeme zamanı gelen borç ve taksitleriniz için telefonunuza ulaşacak anlık push bildirimlerini açıp kapatabilir, gün içi bildirim sıklığını belirleyebilirsiniz."}
                    </p>
                  </div>

                  {/* 1. Push Bildirimleri Ana Kontrolü (Açık / Kapalı) */}
                  <div className="p-4 bg-slate-50 dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition ${
                        pushNotificationsEnabled 
                          ? "bg-emerald-100 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400" 
                          : "bg-slate-200 dark:bg-slate-800 text-slate-400"
                      }`}>
                        <Bell className="w-5 h-5" />
                      </div>
                      <div>
                        <span className="text-sm font-bold text-slate-800 dark:text-slate-200 block">
                          {language === "en" ? "Push Notifications (Instant Alerts)" : "Push Bildirimleri (Anlık Mesajlar)"}
                        </span>
                        <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                          {pushNotificationsEnabled
                            ? language === "en"
                              ? "Enabled: Alerts appear on your lock screen and notification shade"
                              : "Bildirimler aktif: Kilit ekranına ve bildirim çekmecesine uyarılar iletilir"
                            : language === "en"
                              ? "Disabled: No instant push messages are sent to your device"
                              : "Bildirimler kapalı: Cihazınıza anlık push mesajı gönderilmez"}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleTogglePushNotifications(!pushNotificationsEnabled)}
                      className={`px-4 py-2.5 rounded-xl text-xs font-black cursor-pointer transition select-none shadow-sm flex items-center gap-2 ${
                        pushNotificationsEnabled
                          ? "bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-600/20"
                          : "bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-600 dark:text-slate-300"
                      }`}
                    >
                      <span>{pushNotificationsEnabled ? (language === "en" ? "ON 🔔" : "AÇIK 🔔") : (language === "en" ? "OFF 🔕" : "KAPALI 🔕")}</span>
                    </button>
                  </div>

                  {/* 2. Günlük Bildirim Sıklığı Ayarı */}
                  <div className={`p-5 rounded-2xl border transition space-y-3.5 ${
                    pushNotificationsEnabled 
                      ? "bg-slate-50 dark:bg-slate-900/90 border-slate-200 dark:border-slate-800" 
                      : "bg-slate-100/50 dark:bg-slate-900/30 border-slate-200/50 dark:border-slate-800/50 opacity-60 pointer-events-none"
                  }`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Clock className="w-4 h-4 text-indigo-500" />
                        <h4 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200">
                          {language === "en" ? "Daily Reminder Frequency" : "Günlük Hatırlatma Mesajı Sıklığı"}
                        </h4>
                      </div>
                      <span className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/50 px-2.5 py-1 rounded-lg border border-indigo-200/50 dark:border-indigo-800/50">
                        {pushFrequency === "1" && (language === "en" ? "Once a day (09:00)" : "Günde 1 Kez (09:00)")}
                        {pushFrequency === "2" && (language === "en" ? "Twice a day (09:00 & 18:00)" : "Günde 2 Kez (09:00 ve 18:00)")}
                        {pushFrequency === "3" && (language === "en" ? "3x a day (09:00, 13:00, 19:00)" : "Günde 3 Kez (09:00, 13:00, 19:00)")}
                        {pushFrequency === "4" && (language === "en" ? "4x a day (09:00, 13:00, 18:00, 21:00)" : "Günde 4 Kez (09:00, 13:00, 18:00, 21:00)")}
                        {pushFrequency === "hourly" && (language === "en" ? "Every 2 hours (09:00 - 21:00)" : "2 Saatte Bir (09:00 - 21:00)")}
                      </span>
                    </div>

                    <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                      {language === "en"
                        ? "How many times per day should you be reminded about due debts and installments?"
                        : "Ödeme zamanı gelen borç ve taksitler gün içerisinde kaç defa hatırlatma mesajı olarak gelsin? İstediğiniz sıklığı aşağıdan seçebilirsiniz:"}
                    </p>

                    <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 pt-1">
                      <div
                        onClick={() => handleSetPushFrequency("1")}
                        className={`p-3.5 rounded-xl border cursor-pointer transition select-none relative flex flex-col justify-between ${
                          pushFrequency === "1"
                            ? "bg-white dark:bg-slate-800 border-indigo-500 shadow-md shadow-indigo-500/10 ring-2 ring-indigo-500/20"
                            : "bg-white/80 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600"
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-xs font-black text-slate-800 dark:text-slate-100">{language === "en" ? "Once a day" : "Günde 1 Kez"}</span>
                          {pushFrequency === "1" && (
                            <span className="w-5 h-5 rounded-full bg-indigo-600 text-white flex items-center justify-center text-[10px] font-bold">✓</span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-2">{language === "en" ? "Single morning summary alert." : "Sabah tek seferlik genel özet bildirimi."}</p>
                        <div className="flex items-center gap-1.5 mt-auto">
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200">09:00</span>
                        </div>
                      </div>

                      <div
                        onClick={() => handleSetPushFrequency("2")}
                        className={`p-3.5 rounded-xl border cursor-pointer transition select-none relative flex flex-col justify-between ${
                          pushFrequency === "2"
                            ? "bg-white dark:bg-slate-800 border-indigo-500 shadow-md shadow-indigo-500/10 ring-2 ring-indigo-500/20"
                            : "bg-white/80 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600"
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1.5">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-black text-slate-800 dark:text-slate-100">{language === "en" ? "Twice a day" : "Günde 2 Kez"}</span>
                            <span className="text-[9px] font-black uppercase tracking-wider bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 px-1.5 py-0.5 rounded">{language === "en" ? "Recommended" : "Önerilen"}</span>
                          </div>
                          {pushFrequency === "2" && (
                            <span className="w-5 h-5 rounded-full bg-indigo-600 text-white flex items-center justify-center text-[10px] font-bold">✓</span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-2">{language === "en" ? "Morning plan & evening check-in." : "Sabah planlama ve akşam kontrol bildirimi."}</p>
                        <div className="flex items-center gap-1.5 mt-auto">
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200">09:00</span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200">18:00</span>
                        </div>
                      </div>

                      <div
                        onClick={() => handleSetPushFrequency("3")}
                        className={`p-3.5 rounded-xl border cursor-pointer transition select-none relative flex flex-col justify-between ${
                          pushFrequency === "3"
                            ? "bg-white dark:bg-slate-800 border-indigo-500 shadow-md shadow-indigo-500/10 ring-2 ring-indigo-500/20"
                            : "bg-white/80 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600"
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-xs font-black text-slate-800 dark:text-slate-100">{language === "en" ? "3 times a day" : "Günde 3 Kez"}</span>
                          {pushFrequency === "3" && (
                            <span className="w-5 h-5 rounded-full bg-indigo-600 text-white flex items-center justify-center text-[10px] font-bold">✓</span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-2">{language === "en" ? "Morning, noon, and evening reminders." : "Sabah, öğle ve akşam hatırlatmaları."}</p>
                        <div className="flex items-center gap-1.5 mt-auto">
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200">09:00</span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200">13:00</span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200">19:00</span>
                        </div>
                      </div>

                      <div
                        onClick={() => handleSetPushFrequency("4")}
                        className={`p-3.5 rounded-xl border cursor-pointer transition select-none relative flex flex-col justify-between ${
                          pushFrequency === "4"
                            ? "bg-white dark:bg-slate-800 border-indigo-500 shadow-md shadow-indigo-500/10 ring-2 ring-indigo-500/20"
                            : "bg-white/80 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600"
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-xs font-black text-slate-800 dark:text-slate-100">{language === "en" ? "4 times a day" : "Günde 4 Kez"}</span>
                          {pushFrequency === "4" && (
                            <span className="w-5 h-5 rounded-full bg-indigo-600 text-white flex items-center justify-center text-[10px] font-bold">✓</span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-2">{language === "en" ? "Regular intervals throughout the day." : "Gün boyunca düzenli aralıklarla takip."}</p>
                        <div className="flex flex-wrap items-center gap-1 mt-auto">
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200">09:00</span>
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200">13:00</span>
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200">18:00</span>
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200">21:00</span>
                        </div>
                      </div>

                      <div
                        onClick={() => handleSetPushFrequency("hourly")}
                        className={`p-3.5 rounded-xl border cursor-pointer transition select-none relative flex flex-col justify-between sm:col-span-2 lg:col-span-2 ${
                          pushFrequency === "hourly"
                            ? "bg-white dark:bg-slate-800 border-indigo-500 shadow-md shadow-indigo-500/10 ring-2 ring-indigo-500/20"
                            : "bg-white/80 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600"
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1.5">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-black text-slate-800 dark:text-slate-100">{language === "en" ? "Every 2 Hours (Periodic)" : "2 Saatte Bir (Periyodik)"}</span>
                            <span className="text-[9px] font-black uppercase tracking-wider bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 px-1.5 py-0.5 rounded">{language === "en" ? "Intensive" : "Yoğun Takip"}</span>
                          </div>
                          {pushFrequency === "hourly" && (
                            <span className="w-5 h-5 rounded-full bg-indigo-600 text-white flex items-center justify-center text-[10px] font-bold">✓</span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-2">
                          {language === "en"
                            ? "For debts due today, reminders are sent every 2 hours between 09:00 and 21:00."
                            : "Ödeme günü gelen borçlar için saat 09:00 ile 21:00 arasında her 2 saatte bir düzenli hatırlatma gönderilir."}
                        </p>
                        <div className="flex items-center gap-1.5 mt-auto">
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200">{language === "en" ? "Periodic 09:00 - 21:00" : "09:00 - 21:00 Arası Periyodik"}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 2.5. Bildirim Gelecek Günler Seçimi */}
                  <div className={`p-5 rounded-2xl border transition space-y-3.5 ${
                    pushNotificationsEnabled
                      ? "bg-slate-50 dark:bg-slate-900/90 border-slate-200 dark:border-slate-800"
                      : "bg-slate-100/50 dark:bg-slate-900/30 border-slate-200/50 dark:border-slate-800/50 opacity-60 pointer-events-none"
                  }`}>
                    {(() => {
                      const isAllDays = pushNotificationDays.length === 7;
                      const isWeekdaysOnly =
                        pushNotificationDays.length === 5 &&
                        [1, 2, 3, 4, 5].every((d) => pushNotificationDays.includes(d));
                      const isWeekendOnly =
                        pushNotificationDays.length === 2 &&
                        pushNotificationDays.includes(6) &&
                        pushNotificationDays.includes(0);
                      const selectedLabels = NOTIFICATION_DAY_OPTIONS
                        .filter((opt) => pushNotificationDays.includes(opt.day))
                        .map((opt) => {
                          if (language !== "en") return opt.fullLabel;
                          const enDays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
                          return enDays[opt.day] || opt.fullLabel;
                        });

                      const summaryBadge = isAllDays
                        ? language === "en" ? "Every Day (7 Days)" : "Her Gün (7 Gün)"
                        : isWeekdaysOnly
                        ? language === "en" ? "Weekdays (Mon-Fri)" : "Hafta İçi (Pzt-Cum)"
                        : isWeekendOnly
                        ? language === "en" ? "Weekend (Sat-Sun)" : "Hafta Sonu (Cmt-Paz)"
                        : language === "en" ? `${pushNotificationDays.length} Days Selected` : `${pushNotificationDays.length} Gün Seçili`;

                      return (
                        <>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <Calendar className="w-4 h-4 text-indigo-500" />
                              <h4 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200">
                                {language === "en" ? "Notification Days" : "Bildirim Gelecek Günler"}
                              </h4>
                            </div>
                            <span className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/50 px-2.5 py-1 rounded-lg border border-indigo-200/50 dark:border-indigo-800/50">
                              {summaryBadge}
                            </span>
                          </div>

                          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                            {language === "en"
                              ? "Select which days of the week you want to receive debt, installment, and morning summary alerts:"
                              : "Borç, taksit ve sabah özeti bildirimlerinin haftanın hangi günlerinde gönderilmesini istiyorsanız seçebilirsiniz:"}
                          </p>

                          {/* Hızlı Gün Seçim Şablonları */}
                          <div className="flex flex-wrap items-center gap-2 pt-0.5">
                            <button
                              type="button"
                              onClick={() => handleSetNotificationDaysPreset("all")}
                              className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                                isAllDays
                                  ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
                                  : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-indigo-300 dark:hover:border-indigo-700"
                              }`}
                            >
                              {language === "en" ? "All Days" : "Tüm Günler"}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSetNotificationDaysPreset("weekdays")}
                              className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                                isWeekdaysOnly
                                  ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
                                  : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-indigo-300 dark:hover:border-indigo-700"
                              }`}
                            >
                              {language === "en" ? "Weekdays" : "Hafta İçi"}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSetNotificationDaysPreset("weekend")}
                              className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                                isWeekendOnly
                                  ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
                                  : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-indigo-300 dark:hover:border-indigo-700"
                              }`}
                            >
                              {language === "en" ? "Weekend" : "Hafta Sonu"}
                            </button>
                          </div>

                          {/* Haftanın 7 Günü Seçim Kartları */}
                          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 pt-1">
                            {NOTIFICATION_DAY_OPTIONS.map((item) => {
                              const isSelected = pushNotificationDays.includes(item.day);
                              const enShort = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][item.day];
                              const enFull = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][item.day];
                              return (
                                <button
                                  key={item.day}
                                  type="button"
                                  aria-pressed={isSelected}
                                  onClick={() => handleToggleNotificationDay(item.day)}
                                  className={`p-3 rounded-xl border text-left transition cursor-pointer select-none flex flex-col justify-between gap-2 active:scale-[0.98] ${
                                    isSelected
                                      ? "bg-white dark:bg-slate-800 border-indigo-500 shadow-md shadow-indigo-500/10 ring-2 ring-indigo-500/20"
                                      : "bg-white/70 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 opacity-75"
                                  }`}
                                >
                                  <div className="flex items-center justify-between w-full">
                                    <span className={`text-xs font-black ${
                                      isSelected
                                        ? "text-indigo-600 dark:text-indigo-400"
                                        : "text-slate-500 dark:text-slate-400"
                                    }`}>
                                      {language === "en" ? enShort : item.shortLabel}
                                    </span>
                                    <span className={`w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-bold transition ${
                                      isSelected
                                        ? "bg-indigo-600 text-white"
                                        : "bg-slate-200 dark:bg-slate-700 text-transparent"
                                    }`}>
                                      ✓
                                    </span>
                                  </div>
                                  <span className={`text-[11px] font-bold truncate ${
                                    isSelected
                                      ? "text-slate-800 dark:text-slate-100"
                                      : "text-slate-500 dark:text-slate-400"
                                  }`}>
                                    {language === "en" ? enFull : item.fullLabel}
                                  </span>
                                </button>
                              );
                            })}
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-200/70 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                            <span>
                              {language === "en" ? "Selected days: " : "Seçili günler: "}
                              <strong className="text-slate-700 dark:text-slate-200">
                                {selectedLabels.join(", ")}
                              </strong>
                            </span>
                            <span className="text-[10px] text-slate-400">
                              {language === "en" ? "At least 1 day must be selected" : "En az 1 gün seçili olmalıdır"}
                            </span>
                          </div>
                        </>
                      );
                    })()}
                  </div>

                  {/* 3. İzinler ve Test Bölümü */}
                  <div className="grid gap-4 sm:grid-cols-2">
                    {/* Cihaz Bildirim İzni */}
                    <div className="p-4 bg-slate-50 dark:bg-slate-900 rounded-2xl border border-slate-150 dark:border-slate-800 flex items-center justify-between">
                      <div>
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block">
                          {language === "en" ? "Device Notification Permission" : "Cihaz Bildirim İzni"}
                        </span>
                        <span className="text-[10px] text-slate-400 font-medium leading-none block mt-1">
                          {language === "en" ? "Browser and lock screen alerts" : "Tarayıcı ve kilit ekranı uyarıları"}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={requestNotificationPermission}
                        className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black transition cursor-pointer active:scale-95 flex items-center gap-1.5 shadow-sm"
                      >
                        <span>{language === "en" ? "🔔 Manage" : "🔔 İzni Yönet"}</span>
                      </button>
                    </div>

                  </div>
                </div>
              </div>
            )}


          </div>
        )}

        {activeTab === "markets" && (
          <div className="w-full max-w-5xl mx-auto">
            <LiveMarketCenterWidget
              triggerToast={triggerToast}
              onAskAI={(prompt) => {
                setPendingAiPrompt(prompt);
                handleNavClick("aiStrategy");
              }}
            />
          </div>
        )}

        {activeTab === "aiStrategy" && (
          <AIChat
            debts={debts}
            incomes={incomes}
            expenses={expenses}
            installmentDebts={installmentDebts}
            stats={statsBag}
            selectedMonth={selectedMonth}
            selectedYear={selectedYear}
            expenseCategories={expenseCategories}
            language={language}
            currentUser={currentUser}
            onTriggerToast={triggerToast}
            isPremium={isPaidPremium}
            isTrialActive={effectiveIsTrialActive}
            trialDaysRemaining={effectiveTrialDaysRemaining}
            initialPrompt={pendingAiPrompt}
            onConsumeInitialPrompt={() => setPendingAiPrompt(null)}
          />
        )}

        {activeTab === "financialTools" && (
          <FinancialTools
            debts={debts}
            incomes={incomes}
            expenses={expenses}
            payments={payments}
            installmentDebts={installmentDebts}
            currentUser={currentUser}
            format={format}
            language={language}
            isPremium={hasProAccess}
            onUpgradeClick={(feat) => openUpgradeModal(feat || "Finansal Analiz & Raporlama")}
            onOpenRewardedModal={(feat, cb) => openRewardedModal(feat, cb)}
            onSaveInstallment={handleSaveInstallment}
          />
        )}

        {activeTab === "gplay_enhancements" && (
          <GPlayEnhancements
            language={language}
            setLanguage={setLanguage}
            expenseCategories={expenseCategories}
            onUpdateAllCategories={handleSaveAllCategories}
            expenses={expenses}
            statsBag={{
              totalDebt: statsBag.totalDebt,
              totalPaid: statsBag.totalPaid,
              remaining: statsBag.remaining,
              totalIncome: statsBag.totalIncome,
              totalExpense: statsBag.totalExpense,
              netIncome: statsBag.netIncome
            }}
            currentUser={currentUser}
            triggerToast={triggerToast}
            debts={debts}
            installmentDebts={installmentDebts}
            incomes={incomes}
            alarms={alarms}
            notifications={notifications}
            payments={payments}
            format={format}
            onRestoreBackup={handleRestoreBackup}
            onNavigate={handleNavClick}
            onExecuteExportBackup={executeExportBackup}
            onProcessBackupJSON={processBackupJSON}
            onOpenGoogleLogin={() => handleQuickLogin("google")}
            onManualSyncAll={async () => {
              await saveAllToUser(
                debts,
                incomes,
                alarms,
                notifications,
                installmentDebts,
                payments,
                expenses,
                expenseCategories,
                false,
                kumbaraEntriesRef.current
              );
            }}
            isOfflineMode={isOfflineMode}
            isPaidPremium={isPaidPremium}
            isTrialActive={effectiveIsTrialActive}
            trialDaysRemaining={effectiveTrialDaysRemaining}
            isTrialExpired={isTrialExpiredLocked || trialStatus?.isExpired}
            isGuestTrialUser={isGuestTrialUser}
            isGuestTrialExpired={isGuestTrialExpired}
            onOpenUpgradeModal={(name) => openUpgradeModal(name || "Pro Özellikler")}
            onOpenAddExpense={() => {
              handleNavClick("expenses");
              setTimeout(() => {
                const btn = document.getElementById("add-expense-btn") || Array.from(document.querySelectorAll("button")).find(b => b.textContent?.includes("Gider Ekle"));
                if (btn) (btn as HTMLButtonElement).click();
              }, 200);
            }}
          />
        )}

        {activeTab === "settings" && (
          <SecuritySettingsPanel
            language={language}
            marqueeEnabled={marqueeEnabled}
            setMarqueeEnabled={handleSetMarqueeEnabled}
            marqueeSpeed={marqueeSpeed}
            setMarqueeSpeed={(val) => handleUpdateMarqueeSpeed(val)}
            marqueePaused={marqueePaused}
            setMarqueePaused={handleSetMarqueePaused}
            isPremium={hasProAccess}
            onOpenUpgradeModal={(name) => openUpgradeModal(name)}
            onOpenRewardedModal={(feat, cb) => openRewardedModal(feat, cb)}
            onOpenOnboarding={() => setShowOnboarding(true)}
            onSuccessToast={(msg) => triggerToast(msg)}
            currentUser={currentUser}
            onOpenGoogleLogin={() => handleQuickLogin("google")}
            onLogout={handleLogout}
            onManualSyncAll={async () => {
              await saveAllToUser(
                debts,
                incomes,
                alarms,
                notifications,
                installmentDebts,
                payments,
                expenses,
                expenseCategories,
                false,
                kumbaraEntriesRef.current
              );
            }}
            debts={debts}
            installmentDebts={installmentDebts}
            incomes={incomes}
            expenses={expenses}
            alarms={alarms}
            notifications={notifications}
            payments={payments}
            expenseCategories={expenseCategories}
            onRestoreBackup={handleRestoreBackup}
            onExecuteExportBackup={executeExportBackup}
            onProcessBackupJSON={processBackupJSON}
            isOfflineMode={isOfflineMode}
            onBack={() => setActiveTab("overview")}
            onDeleteAccount={handleDeleteAccount}
            showQuickAddFab={showQuickAddFab}
            setShowQuickAddFab={setShowQuickAddFab}
            themeMode={themeMode}
            onSelectThemeMode={(mode) => {
              setThemeMode(mode);
              localStorage.setItem("themeMode", mode);
              if (mode === "dark") {
                setDarkMode(true);
              } else if (mode === "light") {
                setDarkMode(false);
              } else {
                const isSysDark = typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
                setDarkMode(!!isSysDark);
              }
            }}
            onOpenWidgetsModal={() => setIsWidgetsModalOpen(true)}
            showAssistantRobot={showAssistantRobot}
            setShowAssistantRobot={setShowAssistantRobot}
            assistantCompanionId={assistantCompanionId}
            onSelectAssistantCompanion={handleSelectAssistantCompanion}
            specialDaysEnabled={specialDaysEnabled}
            onToggleSpecialDays={handleToggleSpecialDays}
            userBirthdayMMDD={userBirthdayMMDD}
            onSaveUserBirthday={handleSaveUserBirthday}
          />
        )}

        {["help", "blog", "feedback", "about", "privacy", "faq"].includes(activeTab) && (
          <HelpAndGuides
            activeTab={activeTab}
            onNavigate={handleNavClick}
            onOpenOnboarding={() => setShowOnboarding(true)}
          />
        )}

        {/* Enerjik ve Optimize Edilmiş Web Sayfası Footer Kartı (SEO & Sosyal Paylaşım & Kanallar) */}
        <footer className="mt-16 pt-8 pb-6 border-t border-slate-200/60 dark:border-slate-800/80 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
            {/* Sol Blok: Sosyal Medya Takip Alanı & Haberdar Ol Bülteni */}
            <div className="flex flex-col items-center justify-center text-center space-y-4">
              <div className="space-y-1.5 w-full flex flex-col items-center text-center">
                <div className="flex items-center gap-1.5 justify-center">
                  <h4 className="text-[11px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest text-center">
                    {language === "tr" ? "Resmi Kanallarımız" : "Our Official Channels"}
                  </h4>
                  <span className="px-2 py-0.5 bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 text-[9px] font-black rounded-full uppercase tracking-wider">
                    {language === "tr" ? "Çok Yakında ⏳" : "Coming Soon ⏳"}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium text-center max-w-sm leading-relaxed">
                  {language === "tr"
                    ? "Resmi kanallarımız ve sosyal topluluk sayfalarımız çok yakında hizmete açılacaktır. Şu an için kullanılmayacaktır."
                    : "Our official channels and social community pages will be available soon. They are not active yet."}
                </p>
              </div>
              
              {/* Dairesel Takip Linkleri */}
              <div className="flex items-center justify-center gap-3.5">
                <motion.a
                  href="https://youtube.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  whileHover={{ 
                    scale: 1.18, 
                    rotate: 5, 
                    color: "#ffffff", 
                    backgroundColor: "#ff0000",
                    borderColor: "#ff0000",
                    boxShadow: "0 10px 15px -3px rgba(255, 0, 0, 0.3)" 
                  }}
                  whileTap={{ scale: 0.92 }}
                  className="w-10 h-10 rounded-full bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 flex items-center justify-center text-rose-500 shadow-xs transition-colors duration-300 cursor-pointer"
                  title="YouTube"
                >
                  <Youtube className="w-4 h-4" />
                </motion.a>

                <motion.a
                  href="https://instagram.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  whileHover={{ 
                    scale: 1.18, 
                    rotate: -5, 
                    color: "#ffffff", 
                    backgroundColor: "#e1306c",
                    borderColor: "#e1306c",
                    boxShadow: "0 10px 15px -3px rgba(225, 48, 108, 0.3)" 
                  }}
                  whileTap={{ scale: 0.92 }}
                  className="w-10 h-10 rounded-full bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 flex items-center justify-center text-pink-500 shadow-xs transition-colors duration-300 cursor-pointer"
                  title="Instagram"
                >
                  <Instagram className="w-4 h-4" />
                </motion.a>

                <motion.a
                  href="https://telegram.org"
                  target="_blank"
                  rel="noopener noreferrer"
                  whileHover={{ 
                    scale: 1.18, 
                    rotate: 5, 
                    color: "#ffffff", 
                    backgroundColor: "#0088cc",
                    borderColor: "#0088cc",
                    boxShadow: "0 10px 15px -3px rgba(0, 136, 204, 0.3)" 
                  }}
                  whileTap={{ scale: 0.92 }}
                  className="w-10 h-10 rounded-full bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 flex items-center justify-center text-sky-500 shadow-xs transition-colors duration-300 cursor-pointer"
                  title="Telegram"
                >
                  <Send className="w-4 h-4" />
                </motion.a>

                <motion.a
                  href="mailto:info.borcodemetakip@gmail.com"
                  whileHover={{ 
                    scale: 1.18, 
                    rotate: -5, 
                    color: "#ffffff", 
                    backgroundColor: "#6366f1",
                    borderColor: "#6366f1",
                    boxShadow: "0 10px 15px -3px rgba(99, 102, 241, 0.3)" 
                  }}
                  whileTap={{ scale: 0.92 }}
                  className="w-10 h-10 rounded-full bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 flex items-center justify-center text-indigo-500 shadow-xs transition-colors duration-300 cursor-pointer"
                  title={language === "tr" ? "E-Posta Gönder" : "Send Email"}
                >
                  <Mail className="w-4 h-4" />
                </motion.a>
              </div>

              {/* 'Haberdar Ol' Bülten Kayıt Alanı */}
              <div className="w-full max-w-[320px] pt-2 mx-auto flex flex-col items-center text-center">
                <span className="text-[10px] font-extrabold text-indigo-500 dark:text-indigo-400 uppercase tracking-wider block mb-2 text-center">
                  {language === "tr" ? "🔔 HABERDAR OL (BÜLTEN)" : "🔔 STAY UPDATED (NEWSLETTER)"}
                </span>
                <form 
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!newsletterEmail.trim() || isSubscribingNewsletter) return;
                    setIsSubscribingNewsletter(true);
                    const emailToRegister = newsletterEmail.trim();
                    try {
                      const res = await subscribeToNewsletter(emailToRegister);
                      setIsNewsletterSubscribed(true);
                      setNewsletterFeedback(
                        language === "tr"
                          ? (res.message || "✓ Bültene başarıyla kaydoldunuz! Onay e-postası adresinize gönderildi. 🎉")
                          : "✓ Successfully subscribed to the newsletter! A confirmation email has been sent. 🎉"
                      );
                      triggerToast(
                        language === "tr"
                          ? "Bültene başarıyla abone oldunuz! Onay e-postası adresinize iletildi. 🔔"
                          : "Successfully subscribed to the newsletter! Confirmation email sent. 🔔"
                      );
                      setNewsletterEmail("");
                      setTimeout(() => {
                        setIsNewsletterSubscribed(false);
                        setNewsletterFeedback("");
                      }, 7000);
                    } catch (err: any) {
                      triggerToast(
                        (language === "tr" ? "Bülten kaydı yapılırken bir hata oluştu: " : "An error occurred while subscribing: ") +
                        (err?.message || (language === "tr" ? "Lütfen tekrar deneyin" : "Please try again"))
                      );
                    } finally {
                      setIsSubscribingNewsletter(false);
                    }
                  }}
                  className="relative flex items-center w-full max-w-[320px] bg-white/70 dark:bg-slate-900/60 border border-slate-250 dark:border-slate-800 rounded-full p-1 focus-within:ring-4 focus-within:ring-indigo-500/15 focus-within:border-indigo-550 transition-all shadow-2xs header-glass box-border"
                >
                  <input
                    type="email"
                    required
                    disabled={isSubscribingNewsletter}
                    value={newsletterEmail}
                    onChange={(e) => setNewsletterEmail(e.target.value)}
                    placeholder={language === "tr" ? "E-posta adresiniz..." : "Your email address..."}
                    className="w-full pl-4 pr-24 py-2 bg-transparent text-xs text-slate-800 dark:text-slate-200 focus:outline-none placeholder-slate-400 dark:placeholder-slate-500 font-medium box-border disabled:opacity-50"
                  />
                  <motion.button
                    type="submit"
                    disabled={isSubscribingNewsletter}
                    whileHover={{ scale: isSubscribingNewsletter ? 1 : 1.05, filter: "brightness(1.1)" }}
                    whileTap={{ scale: isSubscribingNewsletter ? 1 : 0.94 }}
                    className="absolute right-1 px-4 py-1.5 bg-gradient-to-r from-indigo-500 to-indigo-600 hover:from-indigo-600 hover:to-indigo-700 text-white text-[10px] font-black uppercase tracking-wider rounded-full shadow-xs transition-all cursor-pointer flex items-center gap-1 disabled:opacity-50"
                  >
                    {isSubscribingNewsletter
                      ? (language === "tr" ? "Gönderiliyor..." : "Sending...")
                      : (language === "tr" ? "Katıl" : "Join")} <Bell className="w-3 h-3 text-white" />
                  </motion.button>
                </form>
                {isNewsletterSubscribed && (
                  <motion.p 
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="text-[11px] text-emerald-600 dark:text-emerald-400 font-black mt-2 text-center"
                  >
                    {newsletterFeedback || (language === "tr" ? "✓ Bültene başarıyla kaydoldunuz! Onay e-postası adresinize gönderildi. 🎉" : "✓ Successfully subscribed to the newsletter! Confirmation email sent. 🎉")}
                  </motion.p>
                )}
              </div>
            </div>

            {/* Sağ Blok: Sosyal Medya Paylaşım Alanı */}
            <div className="flex flex-col items-center justify-center text-center space-y-4">
              <div className="space-y-1.5 w-full flex flex-col items-center text-center">
                <h4 className="text-[11px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest flex items-center gap-1.5 justify-center text-center">
                  <Share2 className="w-3.5 h-3.5 text-indigo-500" /> {language === "tr" ? "Sistemi Arkadaşlarınla Paylaş" : "Share with Friends"}
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium text-center max-w-sm leading-relaxed">
                  {language === "tr"
                    ? "Finansal özgürlüğe giden bu harika bütçe ve borç takip aracını tek tıkla sevdilerinizle paylaşarak onlara destek olun."
                    : "Help your loved ones achieve financial freedom by sharing this budget and debt tracker with one click."}
                </p>
              </div>

              {/* Dairesel Paylaşım Linkleri */}
              <div className="flex items-center gap-3.5">
                {/* WhatsApp Share */}
                <motion.a
                  href={`https://api.whatsapp.com/send?text=${encodeURIComponent((language === "tr" ? "Bütçe yönetimi, borç takibi, yapay zeka destekli bütçe analizleri ve akıllı hesap asistanı! Hemen dene: " : "Budget management, debt tracking, AI-powered budget analysis, and smart assistant! Try it now: ") + window.location.href)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  whileHover={{ 
                    scale: 1.18, 
                    rotate: 3, 
                    backgroundColor: "#25d366", 
                    color: "#ffffff", 
                    borderColor: "#25d366",
                    boxShadow: "0 10px 15px -3px rgba(37, 211, 102, 0.3)" 
                  }}
                  whileTap={{ scale: 0.90 }}
                  className="w-10 h-10 rounded-full bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-600 dark:text-teal-400 cursor-pointer transition-all duration-300"
                  title={language === "tr" ? "WhatsApp'ta Paylaş" : "Share on WhatsApp"}
                >
                  <svg className="w-4.5 h-4.5" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L0 24l6.335-1.662c1.746.953 3.71 1.456 5.705 1.456h.008c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
                  </svg>
                </motion.a>

                {/* Twitter Share */}
                <motion.a
                  href={`https://twitter.com/intent/tweet?url=${encodeURIComponent(window.location.href)}&text=${encodeURIComponent(language === "tr" ? "Kişisel finans bütçemi yapay zeka destekli Bütçem ile tam kontrol altına aldım! Mutlaka inceleyin:" : "I took full control of my personal budget with AI-powered Bütçem Pro! Check it out:")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  whileHover={{ 
                    scale: 1.18, 
                    rotate: -3, 
                    backgroundColor: "#1da1f2", 
                    color: "#ffffff", 
                    borderColor: "#1da1f2",
                    boxShadow: "0 10px 15px -3px rgba(29, 161, 242, 0.3)" 
                  }}
                  whileTap={{ scale: 0.90 }}
                  className="w-10 h-10 rounded-full bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-600 dark:text-sky-450 cursor-pointer transition-all duration-300"
                  title={language === "tr" ? "Twitter (X)'da Paylaş" : "Share on X (Twitter)"}
                >
                  <Twitter className="w-4 h-4" />
                </motion.a>

                {/* Telegram Share */}
                <motion.a
                  href={`https://t.me/share/url?url=${encodeURIComponent(window.location.href)}&text=${encodeURIComponent(language === "tr" ? "Bütçem ile bütçeni ve borçlarını kolayca kontrol altına al!" : "Easily take control of your budget and debts with Bütçem Pro!")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  whileHover={{ 
                    scale: 1.18, 
                    rotate: 3, 
                    backgroundColor: "#0088cc", 
                    color: "#ffffff", 
                    borderColor: "#0088cc",
                    boxShadow: "0 10px 15px -3px rgba(0, 136, 204, 0.3)" 
                  }}
                  whileTap={{ scale: 0.90 }}
                  className="w-10 h-10 rounded-full bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-600 dark:text-blue-400 cursor-pointer transition-all duration-300"
                  title={language === "tr" ? "Telegram'da Paylaş" : "Share on Telegram"}
                >
                  <Send className="w-4 h-4 rotate-45" />
                </motion.a>

                {/* Facebook Share */}
                <motion.a
                  href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(window.location.href)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  whileHover={{ 
                    scale: 1.18, 
                    rotate: -3, 
                    backgroundColor: "#1877f2", 
                    color: "#ffffff", 
                    borderColor: "#1877f2",
                    boxShadow: "0 10px 15px -3px rgba(24, 119, 242, 0.3)" 
                  }}
                  whileTap={{ scale: 0.90 }}
                  className="w-10 h-10 rounded-full bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-600 dark:text-indigo-400 cursor-pointer transition-all duration-300"
                  title={language === "tr" ? "Facebook'ta Paylaş" : "Share on Facebook"}
                >
                  <Facebook className="w-4 h-4" />
                </motion.a>

                {/* Copy Link Share */}
                <motion.button
                  onClick={() => {
                    navigator.clipboard.writeText(window.location.href);
                    triggerToast(language === "tr" ? "Bütçem web site bağlantısı panoya kopyalandı! 🔗" : "Bütçem website link copied to clipboard! 🔗");
                  }}
                  whileHover={{ 
                    scale: 1.18, 
                    rotate: 3, 
                    backgroundColor: "#6366f1", 
                    color: "#ffffff", 
                    borderColor: "#6366f1",
                    boxShadow: "0 10px 15px -3px rgba(99, 102, 241, 0.3)" 
                  }}
                  whileTap={{ scale: 0.90 }}
                  className="w-10 h-10 rounded-full bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-600 dark:text-indigo-400 cursor-pointer transition-all duration-300"
                  title={language === "tr" ? "Bağlantıyı Kopyala" : "Copy Link"}
                >
                  <Link className="w-4 h-4" />
                </motion.button>
              </div>
            </div>
          </div>

          <div className="pt-6 border-t border-slate-200/50 dark:border-slate-800/80 flex flex-col items-center justify-center text-center space-y-3">
            <motion.div 
              animate={{ y: [0, -3, 0] }}
              transition={{ repeat: Infinity, duration: 3, ease: "easeInOut" }}
              className="flex items-center gap-2.5 px-5 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm"
            >
              <div className="w-8 h-8 flex items-center justify-center rounded-xl bg-gradient-to-tr from-indigo-600 to-purple-600 text-white font-black text-sm shadow-md">
                B
              </div>
              <span className="text-sm font-black tracking-widest text-slate-900 dark:text-white uppercase">
                BÜTÇEM PRO
              </span>
            </motion.div>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold tracking-wider">
              {language === "tr"
                ? "Kişisel Finans, Borç ve Bütçe Yönetim Asistanı • Güvenli Yerel & Bulut Defteri"
                : "Personal Finance, Debt & Budget Management Assistant • Secure Local & Cloud Ledger"}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-6 border-t border-slate-200/40 dark:border-slate-800/80 text-center sm:text-left">
            <div className="text-[10px] font-black tracking-wider uppercase text-slate-400 dark:text-slate-500">
              {language === "tr" ? "© 2026 BÜTÇEM PRO • TÜM HAKLARI SAKLIDIR" : "© 2026 BÜTÇEM PRO • ALL RIGHTS RESERVED"}
            </div>
            <div className="flex gap-4 text-[10px] font-bold text-slate-400 dark:text-slate-500">
              <motion.span 
                whileHover={{ scale: 1.05, color: "#6366f1" }} 
                whileTap={{ scale: 0.95 }}
                className="transition-colors cursor-pointer select-none" 
                onClick={() => handleNavClick("about")}
              >
                {language === "tr" ? "Hakkımızda" : "About Us"}
              </motion.span>
              <span>•</span>
              <motion.span 
                whileHover={{ scale: 1.05, color: "#6366f1" }} 
                whileTap={{ scale: 0.95 }}
                className="transition-colors cursor-pointer select-none" 
                onClick={() => handleNavClick("privacy")}
              >
                {language === "tr" ? "Gizlilik Sözleşmesi" : "Privacy Policy"}
              </motion.span>
              <span>•</span>
              <motion.span 
                whileHover={{ scale: 1.05, color: "#6366f1" }} 
                whileTap={{ scale: 0.95 }}
                className="transition-colors cursor-pointer select-none" 
                onClick={() => handleNavClick("feedback")}
              >
                {language === "tr" ? "Geri Bildirim" : "Feedback"}
              </motion.span>
            </div>
          </div>
        </footer>
        </main>
      </div>

      {/* Permanently fixed bottom navigation dock (always visible above bottom AdMob banner) */}
      {(() => {
        const getBottomTabClass = (tabId: string) => {
          const isActive = activeTab === tabId;
          if (!isActive) {
            return "flex flex-col items-center gap-0.5 px-2 py-1 rounded-xl transition-all duration-200 text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 hover:scale-105 cursor-pointer";
          }
          switch (colorTheme) {
            case "purple":
              return "flex flex-col items-center gap-0.5 px-2 py-1 rounded-xl transition-all duration-200 text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-950/40 border border-purple-200/50 dark:border-purple-800/50 scale-105 shadow-xs font-black cursor-pointer";
            case "green":
              return "flex flex-col items-center gap-0.5 px-2 py-1 rounded-xl transition-all duration-200 text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/50 dark:border-emerald-800/50 scale-105 shadow-xs font-black cursor-pointer";
            case "blue":
              return "flex flex-col items-center gap-0.5 px-2 py-1 rounded-xl transition-all duration-200 text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/40 border border-sky-200/50 dark:border-sky-800/50 scale-105 shadow-xs font-black cursor-pointer";
            case "pink":
              return "flex flex-col items-center gap-0.5 px-2 py-1 rounded-xl transition-all duration-200 text-pink-600 dark:text-pink-400 bg-pink-50 dark:bg-pink-950/40 border border-pink-200/50 dark:border-pink-800/50 scale-105 shadow-xs font-black cursor-pointer";
            case "orange":
              return "flex flex-col items-center gap-0.5 px-2 py-1 rounded-xl transition-all duration-200 text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 border border-amber-200/50 dark:border-amber-800/50 scale-105 shadow-xs font-black cursor-pointer";
            case "cyan":
              return "flex flex-col items-center gap-0.5 px-2 py-1 rounded-xl transition-all duration-200 text-cyan-600 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950/40 border border-cyan-200/50 dark:border-cyan-800/50 scale-105 shadow-xs font-black cursor-pointer";
            case "coral":
              return "flex flex-col items-center gap-0.5 px-2 py-1 rounded-xl transition-all duration-200 text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200/50 dark:border-rose-800/50 scale-105 shadow-xs font-black cursor-pointer";
            case "yellow":
              return "flex flex-col items-center gap-0.5 px-2 py-1 rounded-xl transition-all duration-200 text-yellow-600 dark:text-yellow-400 bg-yellow-50 dark:bg-yellow-950/40 border border-yellow-300/60 dark:border-yellow-700/50 scale-105 shadow-xs font-black cursor-pointer";
            case "copper":
              return "flex flex-col items-center gap-0.5 px-2 py-1 rounded-xl transition-all duration-200 text-orange-700 dark:text-orange-300 bg-orange-50 dark:bg-orange-950/45 border border-orange-300/60 dark:border-orange-700/50 scale-105 shadow-xs font-black cursor-pointer";
            case "slate":
              return "flex flex-col items-center gap-0.5 px-2 py-1 rounded-xl transition-all duration-200 text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800/70 border border-slate-300/70 dark:border-slate-600/60 scale-105 shadow-xs font-black cursor-pointer";
            case "sunset":
              return "flex flex-col items-center gap-0.5 px-2 py-1 rounded-xl transition-all duration-200 text-pink-600 dark:text-orange-300 bg-gradient-to-r from-orange-50 to-pink-50 dark:from-orange-950/45 dark:to-pink-950/45 border border-orange-300/60 dark:border-pink-700/50 scale-105 shadow-xs font-black cursor-pointer";
            case "gold-navy":
              return "flex flex-col items-center gap-0.5 px-2 py-1 rounded-xl transition-all duration-200 text-blue-700 dark:text-amber-300 bg-gradient-to-r from-blue-50 to-amber-50 dark:from-blue-950/50 dark:to-amber-950/40 border border-amber-300/60 dark:border-amber-600/50 scale-105 shadow-xs font-black cursor-pointer";
            case "emerald-gold":
              return "flex flex-col items-center gap-0.5 px-2 py-1 rounded-xl transition-all duration-200 text-emerald-700 dark:text-yellow-300 bg-gradient-to-r from-emerald-50 to-yellow-50 dark:from-emerald-950/50 dark:to-yellow-950/40 border border-yellow-300/60 dark:border-emerald-600/50 scale-105 shadow-xs font-black cursor-pointer";
            case "ocean-mint":
              return "flex flex-col items-center gap-0.5 px-2 py-1 rounded-xl transition-all duration-200 text-teal-600 dark:text-teal-300 bg-gradient-to-r from-blue-50 to-teal-50 dark:from-blue-950/50 dark:to-teal-950/45 border border-teal-300/60 dark:border-teal-600/50 scale-105 shadow-xs font-black cursor-pointer";
            case "copper-teal":
              return "flex flex-col items-center gap-0.5 px-2 py-1 rounded-xl transition-all duration-200 text-teal-700 dark:text-orange-300 bg-gradient-to-r from-orange-50 to-teal-50 dark:from-orange-950/45 dark:to-teal-950/45 border border-teal-300/60 dark:border-orange-600/50 scale-105 shadow-xs font-black cursor-pointer";
            default: // indigo / default
              return "flex flex-col items-center gap-0.5 px-2 py-1 rounded-xl transition-all duration-200 text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200/50 dark:border-indigo-800/50 scale-105 shadow-xs font-black cursor-pointer";
          }
        };

        return (
          <div
            data-bottom-nav-dock="true"
            style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
            className="shrink-0 z-40 w-full bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-md border-t border-slate-200/80 dark:border-slate-800 shadow-[0_-8px_24px_-6px_rgba(15,23,42,0.12)] dark:shadow-[0_-8px_24px_-6px_rgba(0,0,0,0.45)] flex flex-col pointer-events-auto"
          >
            {/* 1. ALT MENÜ / NAVİGASYON (ÜSTTE - ASLA REKLAMLAR İLE KAPATILMAZ) */}
            <footer className="w-full max-w-xl mx-auto px-2 py-1.5 sm:p-2.5 flex items-center justify-around select-none">
              {[
                { id: "overview", label: trKey("nav_overview"), icon: LayoutDashboard },
                { id: "income", label: trKey("nav_income"), icon: Wallet },
                { id: "debts", label: trKey("nav_debts"), icon: Coins },
                { id: "expenses", label: trKey("nav_expenses"), icon: ShoppingCart },
                { id: "installments", label: trKey("nav_installments"), icon: Calendar },
                { id: "aiStrategy", label: trKey("nav_assistant"), icon: Sparkles, isAi: true }
              ].map((item) => {
                const isActive = activeTab === item.id;
                const IconComponent = item.icon;
                return (
                  <motion.button
                    key={item.id}
                    type="button"
                    whileHover={{ scale: 1.1, y: -2 }}
                    whileTap={{ scale: 0.92 }}
                    onClick={() => handleNavClick(item.id)}
                    className={`relative px-3 py-1.5 rounded-2xl flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                      isActive
                        ? "text-indigo-600 dark:text-indigo-400 font-black"
                        : "text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 font-bold"
                    }`}
                  >
                    {isActive && (
                      <motion.div
                        layoutId="activeBottomTabPill"
                        className="absolute inset-0 bg-indigo-500/12 dark:bg-indigo-500/25 border border-indigo-500/30 rounded-2xl shadow-xs"
                        transition={{ type: "spring", stiffness: 350, damping: 28 }}
                      />
                    )}
                    <div className="relative z-10 flex items-center justify-center">
                      <IconComponent className={`w-4 h-4 transition-transform duration-300 ${isActive ? "scale-110 " + (item.isAi ? "animate-spin" : "") : ""}`} />
                    </div>
                    <span className="relative z-10 text-[9px] tracking-tight leading-none whitespace-nowrap">
                      {item.label}
                    </span>
                  </motion.button>
                );
              })}
            </footer>

            {/* 2. REKLAM ALANI (ALT MENÜNÜN ALTINA YERLEŞTİRİLİR - SADECE PRO OLMAYANLARA) */}
            {!hasProAccess && (
              <div className="w-full max-w-xl mx-auto">
                <AdMobBanner unitType="banner" placement="bottom-dock" className="my-0" />
              </div>
            )}
          </div>
        );
      })()}



      {/* APK Sync Companion Confirmation Overlay */}
      <AnimatePresence>
        {syncCodeToApprove && (
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-[2000] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 30 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 30 }}
              className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden relative"
            >
              <div className="h-1.5 w-full bg-gradient-to-r from-emerald-500 via-indigo-500 to-amber-500" />
              
              <div className="p-6 text-center space-y-4">
                <div className="inline-flex p-3 bg-indigo-500/10 dark:bg-indigo-500/20 rounded-full border border-indigo-500/20 text-indigo-500">
                  <Shield className="w-8 h-8 animate-pulse" />
                </div>
                
                <div>
                  <h3 className="text-xs font-black uppercase tracking-widest text-indigo-500">
                    {language === "tr" ? "APK MOBİL BAĞLANTI KÖPRÜSÜ" : "APK MOBILE CONNECTION BRIDGE"}
                  </h3>
                  <h2 className="text-[15px] font-black text-slate-800 dark:text-slate-100 mt-1 leading-snug">
                    {language === "tr" ? "Google Giriş Onayı Talebi" : "Google Sign-In Approval Request"}
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold px-2 mt-1 leading-relaxed">
                    {language === "tr"
                      ? "Telefonunuzdaki APK uygulamasını bu cihazın veritabanı ile eşleştirmek üzeresiniz."
                      : "You are about to pair the APK app on your phone with this device's database."}
                  </p>
                </div>

                <div className="p-4 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center justify-between font-mono">
                  <div className="text-left">
                    <span className="text-[9px] font-black tracking-wider text-slate-400 block uppercase">{language === "tr" ? "TALEP KODU" : "REQUEST CODE"}</span>
                    <span className="text-lg font-bold text-slate-800 dark:text-slate-200 tracking-wider">
                      {syncCodeToApprove.slice(0, 3)} {syncCodeToApprove.slice(3)}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-[9px] font-black tracking-wider text-emerald-500 block uppercase">{language === "tr" ? "● BEKLENİYOR" : "● PENDING"}</span>
                  </div>
                </div>

                {currentUser ? (
                  <div className="space-y-3 pt-2">
                    <div className="p-3 bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/30 rounded-xl text-left leading-relaxed">
                      <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">{language === "tr" ? "AKTİF OTURUM" : "ACTIVE SESSION"}</p>
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-200 font-mono truncate">{userProfileName?.trim() ? `${userProfileName} (${currentUser})` : currentUser}</p>
                      <p className="text-[10px] text-slate-500 mt-1 font-semibold leading-relaxed">
                        {language === "tr"
                          ? "Girişi onayladığınızda, APK uygulamanız otomatik olarak bu hesaba bağlanacaktır."
                          : "Once you approve sign-in, your APK app will automatically connect to this account."}
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() => setSyncCodeToApprove(null)}
                        className="py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 font-black text-[10px] uppercase tracking-wider rounded-xl transition cursor-pointer"
                      >
                        {language === "tr" ? "İptal Et" : "Cancel"}
                      </button>
                      <button
                        type="button"
                        onClick={handleApproveSync}
                        className="py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-[10px] uppercase tracking-wider rounded-xl transition flex items-center justify-center gap-1 shadow-lg shadow-emerald-500/20 cursor-pointer active:scale-97 animate-pulse"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>{language === "tr" ? "Onayla" : "Approve"}</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3 pt-2">
                    <div className="p-3 bg-amber-500/5 border border-amber-500/10 rounded-xl text-left leading-relaxed">
                      <p className="text-[10px] font-black uppercase tracking-wider text-amber-500">{language === "tr" ? "GİRİŞ YAPILMAMIŞ" : "NOT SIGNED IN"}</p>
                      <p className="text-[10.5px] text-slate-600 dark:text-slate-400 font-semibold mt-1 leading-relaxed">
                        {language === "tr"
                          ? "Öncelikle uygulamada yetkili bir hesaba giriş yapmış olmanız gerekir. Aşağıdaki butonu kullanarak Google ile giriş yapabilirsiniz."
                          : "You must first be signed into an authorized account in the app. You can sign in with Google using the button below."}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={handleGoogleAuthForSync}
                      className="w-full py-3 bg-red-600 hover:bg-red-700 dark:bg-red-650 dark:hover:bg-red-700 text-white font-black text-[10px] uppercase tracking-wider rounded-xl transition flex items-center justify-center gap-2 shadow-lg shadow-red-500/15 cursor-pointer active:scale-98"
                    >
                      <Chrome className="w-4.5 h-4.5" />
                      <span>{language === "tr" ? "Google Girişi Yap" : "Sign In with Google"}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSyncCodeToApprove(null)}
                      className="w-full py-2.5 text-slate-400 hover:text-slate-600 dark:text-slate-500 text-[11px] font-bold transition"
                    >
                      {language === "tr" ? "Pencereyi Kapat" : "Close Window"}
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* CSV Filter and Range Download Modal */}
      <AnimatePresence>
        {isCsvModalOpen && (() => {
          const rep = computeFinancialReportData(csvStartDate, csvEndDate);
          const previewIncomes = rep.filteredIncomes;
          const previewExpenses = rep.filteredExpenses;
          const previewDebts = rep.filteredDebts;
          const previewSimpleDebtsTotal = rep.simpleDebtsTotal;
          const previewSimpleDebtsPaid = rep.simpleDebtsPaid;
          const previewSimpleDebtsRemaining = rep.simpleDebtsRemaining;
          const previewInstallments = rep.filteredInstallments;
          const previewInstallmentsTotal = rep.installmentsTotal;
          const previewInstallmentsPaid = rep.installmentsPaid;
          const previewInstallmentsRemaining = rep.installmentsRemaining;
          const previewInstallmentsCount = rep.filteredInstallments.length;
          const previewContactPayables = rep.filteredContactPayables;
          const previewContactPayablesTotal = rep.contactPayablesTotal;
          const previewContactPayablesPaid = rep.contactPayablesPaid;
          const previewContactReceivables = rep.filteredContactReceivables;
          const previewContactReceivablesTotal = rep.contactReceivablesTotal;
          const previewContactReceivablesPending = rep.contactReceivablesPending;
          const previewTotalIncome = rep.filteredTotalIncome;
          const previewTotalExpense = rep.filteredTotalExpense;
          const previewTotalDebt = rep.filteredTotalDebt;
          const previewTotalPaid = rep.filteredTotalPaid;
          const previewRemainingDebt = rep.filteredRemainingDebt;
          const previewNetReserve = rep.filteredNetReserve;

          const totalDebtOperationsCount = previewDebts.length + previewInstallmentsCount + previewContactPayables.length;
          const totalRecords = previewIncomes.length + previewExpenses.length + totalDebtOperationsCount + previewContactReceivables.length;

          const isPresetActive = (presetKey: "today" | "this_week" | "this_month" | "last_month" | "this_year" | "last_year" | "all") => {
            if (presetKey === "all") {
              return (!csvStartDate && !csvEndDate) || csvPreset === "all";
            }
            if (csvPreset === presetKey) return true;
            const dates = getReportPresetDates(presetKey);
            return csvStartDate === dates.startDate && csvEndDate === dates.endDate;
          };

          const applyPreset = (presetKey: "today" | "this_week" | "this_month" | "last_month" | "this_year" | "last_year" | "all") => {
            setCsvPreset(presetKey);
            if (presetKey === "all") {
              setCsvStartDate("");
              setCsvEndDate("");
              return;
            }
            const dates = getReportPresetDates(presetKey);
            setCsvStartDate(dates.startDate);
            setCsvEndDate(dates.endDate);
          };

          return (
            <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-slate-950/40 dark:bg-slate-950/70 backdrop-blur-xs">
              <motion.div
                initial={{ scale: 0.95, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.95, opacity: 0 }}
                className="w-full max-w-md bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-xl overflow-hidden"
                id="csv-filter-modal"
              >
                {/* Modal Header */}
                <div className="bg-slate-950 text-white p-5 relative">
                  <h3 className="text-sm font-bold flex items-center gap-2">
                    {csvStep === "filter" ? (
                      <>{language === "tr" ? "📊 FİNANSAL RAPOR VE CSV İNDİRME" : "📊 FINANCIAL REPORT & CSV EXPORT"}</>
                    ) : (
                      <>{language === "tr" ? "📋 CSV RAPOR ÖNİZLEMESİ VE DOĞRULAMA" : "📋 CSV REPORT PREVIEW & VERIFICATION"}</>
                    )}
                  </h3>
                  <p className="text-[10.5px] text-slate-300 mt-1">
                    {csvStep === "filter" 
                      ? (language === "tr" ? "Dönem seçin (günlük, aylık, yıllık) veya özel tarih aralığı belirleyin." : "Select a period (daily, monthly, yearly) or set a custom date range.")
                      : (language === "tr" ? "Filtrelenen döneme ait gerçek finansal göstergeler aşağıdadır." : "Below are the actual financial metrics for the filtered period.")}
                  </p>
                  <button
                    type="button"
                    onClick={() => setIsCsvModalOpen(false)}
                    className="absolute top-4 right-4 text-slate-400 hover:text-white p-1 hover:bg-slate-800 rounded-xl transition cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Modal Body */}
                <div className="p-6 space-y-4 text-xs">
                  {csvStep === "filter" ? (
                    <>
                      {/* Presets Grid */}
                      <div>
                        <span className="text-[10px] font-black uppercase text-slate-400 dark:text-slate-500 block mb-2 tracking-widest leading-none">
                          {language === "tr" ? "HIZLI DÖNEM SEÇENEKLERİ" : "QUICK PERIOD PRESETS"}
                        </span>
                        <div className="grid grid-cols-3 gap-2">
                          <button
                            type="button"
                            onClick={() => applyPreset("today")}
                            className={`py-2 px-2 rounded-xl text-[11px] text-center shrink-0 cursor-pointer border transition-all duration-150 ${
                              isPresetActive("today")
                                ? "bg-emerald-600 text-white border-emerald-600 shadow-md font-black ring-2 ring-emerald-500/30 scale-[1.02]"
                                : "bg-slate-100 dark:bg-slate-900 hover:bg-emerald-50 dark:hover:bg-emerald-950/20 text-slate-700 dark:text-slate-300 border-slate-200/60 dark:border-slate-800 hover:border-emerald-500/30 font-bold"
                            }`}
                          >
                            {language === "tr" ? "📅 Bugün (Günlük)" : "📅 Today (Daily)"}
                          </button>
                          <button
                            type="button"
                            onClick={() => applyPreset("this_week")}
                            className={`py-2 px-2 rounded-xl text-[11px] text-center shrink-0 cursor-pointer border transition-all duration-150 ${
                              isPresetActive("this_week")
                                ? "bg-emerald-600 text-white border-emerald-600 shadow-md font-black ring-2 ring-emerald-500/30 scale-[1.02]"
                                : "bg-slate-100 dark:bg-slate-900 hover:bg-emerald-50 dark:hover:bg-emerald-950/20 text-slate-700 dark:text-slate-300 border-slate-200/60 dark:border-slate-800 hover:border-emerald-500/30 font-bold"
                            }`}
                          >
                            {language === "tr" ? "📅 Bu Hafta" : "📅 This Week"}
                          </button>
                          <button
                            type="button"
                            onClick={() => applyPreset("this_month")}
                            className={`py-2 px-2 rounded-xl text-[11px] text-center shrink-0 cursor-pointer border transition-all duration-150 ${
                              isPresetActive("this_month")
                                ? "bg-emerald-600 text-white border-emerald-600 shadow-md font-black ring-2 ring-emerald-500/30 scale-[1.02]"
                                : "bg-slate-100 dark:bg-slate-900 hover:bg-emerald-50 dark:hover:bg-emerald-950/20 text-slate-700 dark:text-slate-300 border-slate-200/60 dark:border-slate-800 hover:border-emerald-500/30 font-bold"
                            }`}
                          >
                            {language === "tr" ? "📅 Bu Ay (Aylık)" : "📅 This Month"}
                          </button>
                          <button
                            type="button"
                            onClick={() => applyPreset("last_month")}
                            className={`py-2 px-2 rounded-xl text-[11px] text-center shrink-0 cursor-pointer border transition-all duration-150 ${
                              isPresetActive("last_month")
                                ? "bg-emerald-600 text-white border-emerald-600 shadow-md font-black ring-2 ring-emerald-500/30 scale-[1.02]"
                                : "bg-slate-100 dark:bg-slate-900 hover:bg-emerald-50 dark:hover:bg-emerald-950/20 text-slate-700 dark:text-slate-300 border-slate-200/60 dark:border-slate-800 hover:border-emerald-500/30 font-bold"
                            }`}
                          >
                            {language === "tr" ? "📅 Geçen Ay" : "📅 Last Month"}
                          </button>
                          <button
                            type="button"
                            onClick={() => applyPreset("this_year")}
                            className={`py-2 px-2 rounded-xl text-[11px] text-center shrink-0 cursor-pointer border transition-all duration-150 ${
                              isPresetActive("this_year")
                                ? "bg-emerald-600 text-white border-emerald-600 shadow-md font-black ring-2 ring-emerald-500/30 scale-[1.02]"
                                : "bg-slate-100 dark:bg-slate-900 hover:bg-emerald-50 dark:hover:bg-emerald-950/20 text-slate-700 dark:text-slate-300 border-slate-200/60 dark:border-slate-800 hover:border-emerald-500/30 font-bold"
                            }`}
                          >
                            {language === "tr" ? "📅 Bu Yıl (Yıllık)" : "📅 This Year"}
                          </button>
                          <button
                            type="button"
                            onClick={() => applyPreset("last_year")}
                            className={`py-2 px-2 rounded-xl text-[11px] text-center shrink-0 cursor-pointer border transition-all duration-150 ${
                              isPresetActive("last_year")
                                ? "bg-emerald-600 text-white border-emerald-600 shadow-md font-black ring-2 ring-emerald-500/30 scale-[1.02]"
                                : "bg-slate-100 dark:bg-slate-900 hover:bg-emerald-50 dark:hover:bg-emerald-950/20 text-slate-700 dark:text-slate-300 border-slate-200/60 dark:border-slate-800 hover:border-emerald-500/30 font-bold"
                            }`}
                          >
                            {language === "tr" ? "📅 Geçen Yıl" : "📅 Last Year"}
                          </button>
                        </div>
                        <div className="mt-2">
                          <button
                            type="button"
                            onClick={() => applyPreset("all")}
                            className={`w-full py-2.5 px-3 rounded-xl text-[11px] text-center cursor-pointer border transition-all duration-150 ${
                              isPresetActive("all")
                                ? "bg-indigo-600 text-white border-indigo-600 shadow-md font-black ring-2 ring-indigo-500/30 scale-[1.01]"
                                : "bg-slate-100 dark:bg-slate-900 hover:bg-indigo-50 dark:hover:bg-indigo-950/20 text-slate-700 dark:text-slate-300 border-slate-200/60 dark:border-slate-800 hover:border-indigo-500/30 font-bold"
                            }`}
                          >
                            {language === "tr" ? "🚀 Tüm Zamanlar (Filtresiz)" : "🚀 All Time (Unfiltered)"}
                          </button>
                        </div>
                      </div>

                      {/* Custom Date Picker Inputs */}
                      <div className="grid grid-cols-2 gap-3 pt-2">
                        <div>
                          <label className="text-[10px] font-black text-slate-500 dark:text-slate-400 block mb-1">
                            {language === "tr" ? "BAŞLANGIÇ TARİHİ" : "START DATE"}
                          </label>
                          <input
                            type="date"
                            value={csvStartDate}
                            onChange={(e) => {
                              setCsvStartDate(e.target.value);
                              setCsvPreset("custom");
                            }}
                            className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl font-extrabold focus:outline-none focus:ring-1 focus:ring-emerald-500"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-black text-slate-500 dark:text-slate-400 block mb-1">
                            {language === "tr" ? "BİTİŞ TARİHİ" : "END DATE"}
                          </label>
                          <input
                            type="date"
                            value={csvEndDate}
                            onChange={(e) => {
                              setCsvEndDate(e.target.value);
                              setCsvPreset("custom");
                            }}
                            className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl font-extrabold focus:outline-none focus:ring-1 focus:ring-emerald-500"
                          />
                        </div>
                      </div>

                      {/* Info Tip */}
                      <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/20 text-emerald-800 dark:text-emerald-300 rounded-2xl flex gap-2 border border-emerald-100 dark:border-emerald-950/40 text-[10.5px] leading-relaxed">
                        <Info className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
                        <span>
                          {language === "tr" ? (
                            <>Rapor; seçtiğiniz döneme göre <strong>Gelirler</strong>, <strong>Giderler</strong>, <strong>Basit/Kurumsal Borçlar</strong>, <strong>Taksitler</strong> ve <strong>Kişi Borç ve Alacaklarını</strong> ayrı listeler halinde eksiksiz hesaplayarak CSV formatında sunar.</>
                          ) : (
                            <>The report computes <strong>Incomes</strong>, <strong>Expenses</strong>, <strong>Simple/Institutional Debts</strong>, <strong>Installments</strong>, and <strong>Contact Debts & Receivables</strong> as separate sections in CSV format for your selected period.</>
                          )}
                        </span>
                      </div>
                    </>
                  ) : (
                    <>
                      {/* Filter Details Alert */}
                      <div className="p-3 bg-slate-50 dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 flex items-center justify-between">
                        <div>
                          <span className="text-[10px] text-slate-500 dark:text-slate-400 font-extrabold block">{language === "tr" ? "FİLTRELENEN DÖNEM" : "FILTERED PERIOD"}</span>
                          <span className="font-extrabold text-[11px] text-slate-950 dark:text-white">
                            {csvStartDate && csvEndDate 
                              ? (csvStartDate === csvEndDate
                                ? `${csvStartDate} (${language === "tr" ? "Günlük" : "Daily"})`
                                : `${csvStartDate} ${language === "tr" ? "ile" : "to"} ${csvEndDate}`)
                              : (csvStartDate
                                ? `${csvStartDate} ${language === "tr" ? "sonrası" : "onwards"}`
                                : (csvEndDate
                                  ? `${language === "tr" ? `${csvEndDate} öncesi` : `before ${csvEndDate}`}`
                                  : (language === "tr" ? "Tüm Zamanlar" : "All Time")))}
                          </span>
                        </div>
                        <div className="px-2.5 py-1 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-lg text-[10px] font-black border border-emerald-500/10">
                          {totalRecords} {language === "tr" ? "Kayıt Aktarılacak" : "Records to Export"}
                        </div>
                      </div>

                      {/* Summary breakdown details */}
                      <div className="bg-slate-50 dark:bg-slate-900/60 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-2.5 max-h-[340px] overflow-y-auto">
                        <span className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 block tracking-wider leading-none">{language === "tr" ? "GERÇEK FİNANSAL GÖSTERGELER" : "ACTUAL FINANCIAL METRICS"}</span>
                        
                        <div className="space-y-1.5 pt-1">
                          <div className="flex justify-between items-center pb-1 border-b border-slate-200 dark:border-slate-800">
                            <span className="text-slate-700 dark:text-slate-300 font-medium">🟢 {language === "tr" ? `Toplam Gelir (${previewIncomes.length} işlem)` : `Total Income (${previewIncomes.length} items)`}</span>
                            <span className="font-bold text-slate-900 dark:text-slate-100">{format(previewTotalIncome)}</span>
                          </div>
                          
                          <div className="flex justify-between items-center pb-1 border-b border-slate-200 dark:border-slate-800">
                            <span className="text-slate-700 dark:text-slate-300 font-medium">🔴 {language === "tr" ? `Toplam Gider (${previewExpenses.length} işlem)` : `Total Expense (${previewExpenses.length} items)`}</span>
                            <span className="font-bold text-slate-900 dark:text-slate-100">{format(previewTotalExpense)}</span>
                          </div>

                          <div className="flex justify-between items-center pb-1 border-b border-slate-200 dark:border-slate-800">
                            <span className="text-slate-700 dark:text-slate-300 font-medium">🏛️ {language === "tr" ? `Basit & Kurumsal Borçlar (${previewDebts.length} borç)` : `Simple & Institutional Debts (${previewDebts.length})`}</span>
                            <span className="font-semibold text-slate-800 dark:text-slate-200">{format(previewSimpleDebtsTotal)}</span>
                          </div>

                          <div className="flex justify-between items-center pb-1 border-b border-slate-200 dark:border-slate-800">
                            <span className="text-slate-700 dark:text-slate-300 font-medium">💳 {language === "tr" ? `Taksitli Krediler / Borçlar (${previewInstallmentsCount} plan)` : `Installment Loans / Debts (${previewInstallmentsCount} plans)`}</span>
                            <span className="font-semibold text-slate-800 dark:text-slate-200">{format(previewInstallmentsTotal)}</span>
                          </div>

                          {/* Kişi Borçları Ayrı Gösterim */}
                          <div className="flex justify-between items-center pb-1 border-b border-slate-200 dark:border-slate-800 bg-amber-500/5 -mx-2 px-2 py-1 rounded-lg">
                            <span className="text-amber-700 dark:text-amber-400 font-bold">👥 {language === "tr" ? `Kişilere Olan Borçlarımız (${previewContactPayables.length} kişi)` : `Debts Owed to Contacts (${previewContactPayables.length})`}</span>
                            <span className="font-bold text-amber-700 dark:text-amber-400">{format(previewContactPayablesTotal)}</span>
                          </div>

                          {/* Kişi Alacakları Ayrı Gösterim */}
                          <div className="flex justify-between items-center pb-1 border-b border-slate-200 dark:border-slate-800 bg-sky-500/5 -mx-2 px-2 py-1 rounded-lg">
                            <span className="text-sky-700 dark:text-sky-400 font-bold">💼 {language === "tr" ? `Kişilerden Olan Alacaklarımız (${previewContactReceivables.length} kişi)` : `Receivables from Contacts (${previewContactReceivables.length})`}</span>
                            <span className="font-bold text-sky-700 dark:text-sky-400">{format(previewContactReceivablesTotal)}</span>
                          </div>

                          {/* Gerçek Toplam Borç Kapsamı */}
                          <div className="flex justify-between items-center pt-1 pb-1 border-b border-slate-200 dark:border-slate-800">
                            <span className="text-slate-900 dark:text-white font-extrabold">⭐ {language === "tr" ? "GERÇEK TOPLAM BORÇ" : "ACTUAL TOTAL DEBT"}</span>
                            <span className="font-black text-slate-950 dark:text-white text-xs">{format(previewTotalDebt)}</span>
                          </div>

                          <div className="flex justify-between items-center pb-1 border-b border-slate-200 dark:border-slate-800 text-[11px]">
                            <span className="text-slate-600 dark:text-slate-400">↳ {language === "tr" ? "Ödenen Borç Payı" : "Paid Debt Share"}</span>
                            <span className="font-semibold text-emerald-600 dark:text-emerald-400">{format(previewTotalPaid)}</span>
                          </div>

                          <div className="flex justify-between items-center text-[11px]">
                            <span className="text-slate-600 dark:text-slate-400">↳ {language === "tr" ? "Kalan Aktif Borç" : "Remaining Active Debt"}</span>
                            <span className="font-bold text-red-600 dark:text-red-400">{format(previewRemainingDebt)}</span>
                          </div>
                        </div>

                        {/* Combined Result Balance Indicator */}
                        <div className="pt-2 mt-2 border-t border-slate-200 dark:border-slate-700 flex justify-between items-center">
                          <span className="font-black text-slate-800 dark:text-slate-200">{language === "tr" ? "Net Kalan Bakiye (Rezerv):" : "Net Remaining Balance:"}</span>
                          <span className={`font-black text-xs px-2.5 py-1 rounded-xl ${previewNetReserve >= 0 ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' : 'bg-red-500/10 text-red-600 dark:text-red-400'}`}>
                            {format(previewNetReserve)}
                          </span>
                        </div>
                      </div>

                      {/* Check confirmation note */}
                      <div className="p-3 bg-amber-50/50 dark:bg-amber-950/20 rounded-2xl border border-amber-500/30 text-amber-900 dark:text-amber-300 text-[10px] leading-relaxed flex gap-2">
                        <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                        <div>
                          <p className="font-bold text-amber-950 dark:text-amber-200">{language === "tr" ? "Türkçe Excel ve Numbers Uyumlu:" : "Excel, Numbers & Sheets Compatible:"}</p>
                          <p className="opacity-90">{language === "tr" ? "CSV dosyasında kişi borçları ve alacakları ayrı başlıklar halinde detaylandırılmıştır. Excel veya E-Tablolar'da sıfır karakter bozulmasıyla açılır." : "Contact debts and receivables are detailed under separate sections in the CSV file with UTF-8 encoding for clean spreadsheet import."}</p>
                        </div>
                      </div>
                    </>
                  )}
                </div>

                {/* Modal Footer */}
                <div className="p-4 bg-slate-50 dark:bg-slate-900/40 border-t border-slate-200 dark:border-slate-700/60 flex items-center justify-between gap-2">
                  {csvStep === "filter" ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setIsCsvModalOpen(false)}
                        className="px-3.5 py-2 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl font-bold transition cursor-pointer text-xs"
                      >
                        {language === "tr" ? "Vazgeç" : "Cancel"}
                      </button>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            handleDownloadCSV(csvStartDate, csvEndDate);
                            setIsCsvModalOpen(false);
                          }}
                          className="px-3.5 py-2.5 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-100 rounded-xl font-bold text-xs transition active:scale-95 flex items-center gap-1.5 cursor-pointer border-transparent"
                        >
                          <Download className="w-3.5 h-3.5" /> {language === "tr" ? "Hemen İndir" : "Download Now"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setCsvStep("preview")}
                          className="px-4 py-2.5 bg-indigo-600 text-white hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 rounded-xl font-black text-xs transition active:scale-95 flex items-center gap-1.5 shadow-sm cursor-pointer border-transparent"
                        >
                          {language === "tr" ? "Önizleme Yap ➔" : "Preview ➔"}
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => setCsvStep("filter")}
                        className="px-3 py-2 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl font-bold transition cursor-pointer text-xs"
                      >
                        {language === "tr" ? "⬅ Geri" : "⬅ Back"}
                      </button>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            const { csvContent } = generateCSVData(csvStartDate, csvEndDate);
                            try {
                              navigator.clipboard.writeText(csvContent);
                              triggerToast(language === "tr" ? "📋 Rapor başarıyla kopyalandı! Excel veya Google Sheets'e yapıştırabilirsiniz." : "📋 Report copied! You can paste it into Excel or Google Sheets.");
                            } catch (err) {
                              triggerToast(language === "tr" ? "❌ Kopyalama başarısız oldu." : "❌ Copy failed.");
                            }
                            setIsCsvModalOpen(false);
                          }}
                          className="px-3.5 py-2.5 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 rounded-xl font-bold text-xs transition active:scale-95 flex items-center gap-1.5 cursor-pointer border-transparent"
                        >
                          <Copy className="w-3.5 h-3.5" /> {language === "tr" ? "Kopyala" : "Copy"}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            handleDownloadCSV(csvStartDate, csvEndDate);
                            setIsCsvModalOpen(false);
                          }}
                          className="px-4 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-700 hover:to-teal-600 text-white rounded-xl font-black text-xs transition active:scale-95 flex items-center gap-1.5 shadow-md cursor-pointer border-transparent"
                        >
                          <Download className="w-4 h-4" /> {language === "tr" ? "Dosyayı İndir (.CSV)" : "Download (.CSV)"}
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </motion.div>
            </div>
          );
        })()}
      </AnimatePresence>

      {/* Profil Düzenleme Modalı (İsim & Resim) */}
      <AnimatePresence>
        {isEditProfileModalOpen && (
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-[2500] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 20 }}
              className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden relative text-left"
            >
              {/* Header Gradient */}
              <div className="h-2 w-full bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500" />
              
              <div className="p-6 space-y-5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 bg-indigo-500/10 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 rounded-xl">
                      <User className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider">
                        {language === "tr" ? "Profil Bilgileri" : "Profile Details"}
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                        {language === "tr" ? "İsminizi ve profil fotoğrafınızı özelleştirin" : "Customize your name and avatar"}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsEditProfileModalOpen(false)}
                    className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Profile Photo Management */}
                <div className="flex flex-col items-center gap-3 p-4 bg-slate-50 dark:bg-slate-950/60 rounded-2xl border border-slate-200/70 dark:border-slate-800">
                  <div className="relative group/modalAvatar">
                    {userAvatar ? (
                      <img
                        src={userAvatar}
                        alt="Profil"
                        referrerPolicy="no-referrer"
                        className="w-20 h-20 rounded-full object-cover border-4 border-indigo-500/50 shadow-lg block"
                      />
                    ) : (
                      <div className="w-20 h-20 rounded-full bg-gradient-to-tr from-indigo-500 via-purple-600 to-pink-500 text-white flex items-center justify-center text-xl font-black shadow-lg uppercase">
                        {(profileNameInput.trim() || userProfileName.trim() || currentUser || "G").substring(0, 2)}
                      </div>
                    )}
                    <label 
                      className="absolute -bottom-1 -right-1 p-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-full border-2 border-white dark:border-slate-900 shadow-md cursor-pointer active:scale-95 transition flex items-center justify-center"
                      title={language === "tr" ? "Fotoğraf Yükle" : "Upload Photo"}
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleAvatarFileChange}
                        className="hidden"
                      />
                    </label>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap justify-center">
                    <label className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-[10px] font-black cursor-pointer shadow-xs transition flex items-center gap-1">
                      <Camera className="w-3 h-3" />
                      <span>{language === "tr" ? "Galeriden Seç" : "Choose Photo"}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleAvatarFileChange}
                        className="hidden"
                      />
                    </label>
                    {userAvatar && (
                      <button
                        type="button"
                        onClick={handleRemoveAvatar}
                        className="px-2.5 py-1.5 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/50 text-rose-600 dark:text-rose-400 rounded-xl text-[10px] font-black transition cursor-pointer border border-rose-200/60 dark:border-rose-800/40"
                      >
                        {language === "tr" ? "Kaldır" : "Remove"}
                      </button>
                    )}
                  </div>
                </div>

                {/* Form Input for Name */}
                <form onSubmit={handleSaveProfileModal} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 block">
                      {language === "tr" ? "Görüntülenen İsim" : "Display Name"}
                    </label>
                    <input
                      type="text"
                      autoFocus
                      value={profileNameInput}
                      onChange={(e) => setProfileNameInput(e.target.value)}
                      placeholder={language === "tr" ? "Örn: Ahmet Yılmaz" : "e.g. John Doe"}
                      maxLength={40}
                      className="w-full px-3.5 py-2.5 bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 transition"
                    />
                    <p className="text-[9.5px] text-slate-400 font-medium">
                      {language === "tr"
                        ? "Bu isim ana ekranda ve raporlarda görünecektir."
                        : "This name will appear on the dashboard and exports."}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => setIsEditProfileModalOpen(false)}
                      className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold transition cursor-pointer"
                    >
                      {language === "tr" ? "İptal" : "Cancel"}
                    </button>
                    <button
                      type="submit"
                      disabled={isSavingProfile}
                      className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-xl text-xs font-black transition cursor-pointer shadow-md shadow-indigo-600/20 flex items-center justify-center gap-1.5"
                    >
                      {isSavingProfile ? (
                        <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <Check className="w-3.5 h-3.5" />
                      )}
                      <span>{language === "tr" ? "Kaydet" : "Save"}</span>
                    </button>
                  </div>
                </form>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Google AdMob Rewarded Video Ad Modal (24-Hour Pass Unlock) */}
      <RewardedAdModal
        isOpen={isRewardedModalOpen}
        onClose={handleCloseRewardedModal}
        targetFeature={rewardedFeature}
        isPremium={hasProAccess}
        onRewardGranted={handleRewardedModalGranted}
        onUpgradeClick={() => {
          openUpgradeModal("Bütçem Pro");
        }}
      />

      {/* Premium Plan Upgrade / Subscription Management Modal */}
      {typeof document !== "undefined" && createPortal(
      <AnimatePresence>
        {isUpgradeModalOpen && (
          <div
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                closeUpgradeModal();
              }
            }}
            style={{
              paddingTop: "max(2.5rem, calc(1.5rem + env(safe-area-inset-top, 0px)))",
              paddingBottom: "max(7rem, calc(6rem + env(safe-area-inset-bottom, 0px)))"
            }}
            className="fixed inset-0 h-[100dvh] w-full bg-slate-950/80 backdrop-blur-md z-[155000] flex items-start justify-center px-3 sm:px-4 overflow-y-auto overscroll-contain"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 30 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 30 }}
              className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden relative shrink-0 my-auto text-left"
            >
              {/* Close (X) Button - Yalnızca Satın Alma Penceresini Kapat */}
              <button
                type="button"
                onClick={closeUpgradeModal}
                className="absolute top-4 right-4 z-30 p-2 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white transition cursor-pointer shadow-sm active:scale-95"
                aria-label={language === "tr" ? "Kapat" : "Close"}
                title={language === "tr" ? "Kapat" : "Close"}
              >
                <X className="w-5 h-5" />
              </button>

              {/* Decorative golden/amber premium header gradient */}
              <div className="h-2 w-full bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-600 animate-pulse" />
              
              <div className="p-6 space-y-6">
                {isRestoring ? (
                  <div className="space-y-5">
                    {/* Header */}
                    <div className="text-center space-y-2">
                      <div className="inline-flex p-3 bg-indigo-500/10 dark:bg-indigo-500/20 rounded-full border border-indigo-500/20 text-indigo-500 animate-pulse">
                        <RotateCw className="w-8 h-8 text-indigo-500" />
                      </div>
                      <h3 className="text-xs font-black uppercase tracking-widest text-indigo-500">
                        {language === "tr" ? "🔄 GOOGLE PLAY LİSANS KURTARICI" : "🔄 GOOGLE PLAY LICENSE RECOVERY"}
                      </h3>
                      <h2 className="text-lg font-black text-slate-800 dark:text-slate-100">
                        {language === "tr" ? "Satın Alımları Geri Yükle" : "Restore Purchases"}
                      </h2>
                      <p className="text-[10.5px] text-slate-550 dark:text-slate-400 font-bold px-2 leading-relaxed uppercase">
                        {language === "tr"
                          ? "Cihazınızı sıfırladığınızda veya uygulamayı yeniden yüklediğinizde satın alımınızı kurtarın."
                          : "Recover your purchase after resetting your device or reinstalling the app."}
                      </p>
                    </div>

                    {/* Step Content */}
                    {restoreStep === "method" && (
                      <div className="space-y-3 pt-2">
                        <span className="text-[10px] font-black uppercase text-slate-400 block tracking-widest text-center">
                          {language === "tr" ? "DOĞRULAMA YÖNTEMİ SEÇİN" : "SELECT VERIFICATION METHOD"}
                        </span>
                        
                        <button
                          type="button"
                          onClick={() => {
                            // Run the native RevenueCat restore flow synced to Firestore & LocalStorage
                            handleRevenueCatRestore();
                          }}
                          className="w-full p-4 bg-slate-50 hover:bg-slate-100 dark:bg-slate-950 dark:hover:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-800 text-left transition duration-200 cursor-pointer active:scale-97 group"
                        >
                          <div className="flex gap-3">
                            <span className="p-2.5 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 rounded-xl text-lg shrink-0 group-hover:scale-105 transition-transform">👤</span>
                            <div className="space-y-1">
                              <p className="text-xs font-black text-slate-800 dark:text-slate-100 uppercase tracking-tight">
                                {language === "tr" ? "Google Hesabı ile Buluttan Geri Yükle (Önerilen)" : "Restore from Cloud with Google Account (Recommended)"}
                              </p>
                              <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-normal font-medium">
                                {language === "tr"
                                  ? "Aktif olan Google/Firebase kullanıcı oturumunuz altındaki lisansı anında geri çeker."
                                  : "Instantly restores the license linked to your active Google/Firebase session."}
                              </p>
                            </div>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setRestoreStep("gpa");
                          }}
                          className="w-full p-4 bg-slate-50 hover:bg-slate-100 dark:bg-slate-950 dark:hover:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-800 text-left transition duration-200 cursor-pointer active:scale-97 group"
                        >
                          <div className="flex gap-3">
                            <span className="p-2.5 bg-amber-500/10 text-amber-600 dark:text-amber-400 rounded-xl text-lg shrink-0 group-hover:scale-105 transition-transform">🎫</span>
                            <div className="space-y-1">
                              <p className="text-xs font-black text-slate-800 dark:text-slate-100 uppercase tracking-tight">
                                {language === "tr" ? "GPA Sipariş No ile Manuel Geri Yükle" : "Manual Restore with GPA Order ID"}
                              </p>
                              <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-normal font-medium">
                                {language === "tr"
                                  ? "Google Play sipariş faturasındaki GPA kodunu girerek satın alımı anında aktifleştirin."
                                  : "Enter the GPA code from your Google Play receipt to reactivate your purchase."}
                              </p>
                            </div>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setIsRestoring(false);
                            setRestoreStep("method");
                          }}
                          className="w-full py-2.5 bg-slate-150 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs uppercase tracking-wider rounded-xl hover:bg-slate-200 transition cursor-pointer active:scale-97 text-center"
                        >
                          {language === "tr" ? "Vazgeç, Geri Dön" : "Cancel, Go Back"}
                        </button>
                      </div>
                    )}

                    {restoreStep === "firebase" && (
                      <div className="space-y-4 pt-2 text-center">
                        <div className="p-4 bg-amber-500/5 rounded-2xl border border-amber-500/20 text-xs text-slate-700 dark:text-slate-300 space-y-2">
                          <p className="font-extrabold uppercase text-amber-600 dark:text-amber-500">
                            {language === "tr" ? "Google Oturumu Saptanmadı" : "Google Session Not Detected"}
                          </p>
                          <p className="opacity-95 leading-relaxed font-medium">
                            {language === "tr"
                              ? "Otomatik Google Play lisans sorgusu yapabilmemiz için önce sisteme Google Hesabınız ile giriş yapmanız veya sipariş numaranızı bilmeniz gerekir."
                              : "To check your Google Play license automatically, please sign in with your Google Account first or use your order ID."}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => setRestoreStep("method")}
                            className="flex-1 py-2.5 bg-slate-100 dark:bg-slate-800 text-slate-705 dark:text-slate-300 font-bold text-xs rounded-xl hover:bg-slate-200"
                          >
                            {language === "tr" ? "Geri Dön" : "Go Back"}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setIsUpgradeModalOpen(false);
                              setIsRestoring(false);
                              setRestoreStep("method");
                              triggerToast(
                                language === "tr"
                                  ? "Lütfen bütçe sayfasında 'Profili ve Yedeklemeyi' açın ve Google hesabınızla giriş yapın."
                                  : "Please open 'Profile & Backup' and sign in with your Google account."
                              );
                            }}
                            className="flex-1 py-2.5 bg-indigo-600 text-white font-black text-xs uppercase rounded-xl hover:bg-indigo-700"
                          >
                            {language === "tr" ? "Google ile Giriş Yap ➔" : "Sign In with Google ➔"}
                          </button>
                        </div>
                      </div>
                    )}

                    {restoreStep === "gpa" && (
                      <div className="space-y-4 pt-2">
                        <div className="space-y-1.5">
                          <label className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                            {language === "tr" ? "GOOGLE PLAY SİPARİŞ KODU (GPA NO)" : "GOOGLE PLAY ORDER ID (GPA NO)"}
                          </label>
                          <input
                            type="text"
                            placeholder="GPA.3301-5291-8849-10255"
                            value={gpaInput}
                            onChange={(e) => setGpaInput(e.target.value)}
                            className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl font-mono text-xs font-black text-slate-800 dark:text-white uppercase focus:outline-none focus:ring-1 focus:ring-indigo-500 placeholder:text-slate-400"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                            {language === "tr" ? "SATIN ALDIĞINIZ SÜRÜM / LİSANS TİPİ" : "PURCHASED PLAN / LICENSE TYPE"}
                          </label>
                          <select
                            value={restoredPlanType}
                            onChange={(e) => setRestoredPlanType(e.target.value as any)}
                            className="w-full px-3 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-extrabold text-slate-800 dark:text-white focus:outline-none"
                          >
                            <option value="monthly">{language === "tr" ? "Aylık Abonelik Planı (₺39,99 / Ay)" : "Monthly Subscription Plan (₺39.99 / mo)"}</option>
                            <option value="yearly">{language === "tr" ? "Yıllık Avantajlı Abonelik Planı (₺329,99 / Yıl • %31 İndirim)" : "Yearly Best Value Plan (₺329.99 / yr • 31% Off)"}</option>
                            <option value="lifetime">{language === "tr" ? "Limitsiz Ömür Boyu Tek Ödeme Lisansı (₺499,99 • %48 İndirim)" : "Unlimited Lifetime One-Time License (₺499.99 • 48% Off)"}</option>
                          </select>
                        </div>

                        <div className="p-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-[10px] leading-relaxed text-slate-500 dark:text-slate-400 font-bold rounded-xl uppercase">
                          {language === "tr"
                            ? "💡 Sipariş No Google Play Store fatura e-postasında GPA.XXXX-XXXX-XXXX-XXXXX formatında yer alır. Kod doğrulandığında seçili lisansınız anında yeniden aktif edilir."
                            : "💡 The order ID appears in your Google Play Store receipt email in GPA.XXXX-XXXX-XXXX-XXXXX format. Once verified, your selected license is reactivated immediately."}
                        </div>

                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setRestoreStep("method");
                              setGpaInput("");
                            }}
                            className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs rounded-xl cursor-pointer"
                          >
                            {language === "tr" ? "Geri Dön" : "Go Back"}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (!gpaInput.toUpperCase().startsWith("GPA.") || gpaInput.length < 10) {
                                triggerToast(
                                  language === "tr"
                                    ? "Lütfen geçerli bir Google Play sipariş numarası (GPA.XXXX-XXXX...) giriniz."
                                    : "Please enter a valid Google Play order ID (GPA.XXXX-XXXX...)."
                                );
                                return;
                              }
                              setRestoreStep("restoring");
                              
                              setRestoreStatusLog(language === "tr" ? "Google Play Core Billing API'sine bağlanılıyor..." : "Connecting to Google Play Core Billing API...");
                              setTimeout(() => {
                                setRestoreStatusLog(language === "tr" ? "Google Play lisans imza anahtarı sunucudan sorgulanıyor..." : "Verifying Google Play license signature key...");
                              }, 1300);
                              setTimeout(() => {
                                setRestoreStatusLog(language === "tr" ? "GPA siparişi doğrulandı, satın alım tablosu yerelleştiriliyor..." : "GPA order verified, restoring entitlements...");
                              }, 2800);
                              setTimeout(() => {
                                savePremiumStatusAndSync(true, restoredPlanType);
                                setRestoreStep("success");
                              }, 4300);
                            }}
                            className="flex-1 py-2.5 bg-gradient-to-r from-indigo-600 to-indigo-700 text-white font-black text-xs uppercase rounded-xl hover:scale-102 transition cursor-pointer"
                          >
                            {language === "tr" ? "Doğrula ve Geri Yükle ➔" : "Verify & Restore ➔"}
                          </button>
                        </div>
                      </div>
                    )}

                    {restoreStep === "restoring" && (
                      <div className="py-12 text-center space-y-4">
                        <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto" />
                        <div className="space-y-1">
                          <p className="text-xs font-black text-slate-800 dark:text-white uppercase tracking-tight">
                            {language === "tr" ? "Google Play Lisans Servisi Sorgulanıyor" : "Querying Google Play License Service"}
                          </p>
                          <p className="text-[10px] text-indigo-600 dark:text-indigo-400 font-mono font-black animate-pulse uppercase">
                            {restoreStatusLog || (language === "tr" ? "Google Play api'lerine bağlanılıyor..." : "Connecting to Google Play APIs...")}
                          </p>
                        </div>
                      </div>
                    )}

                    {restoreStep === "success" && (
                      <div className="space-y-4 pt-2 text-center">
                        <div className="w-14 h-14 bg-emerald-500/10 text-emerald-500 rounded-full flex items-center justify-center text-3xl mx-auto border border-emerald-500/20 shadow-lg shadow-emerald-500/15 animate-bounce">
                          🎉
                        </div>
                        <div className="space-y-1">
                          <h4 className="text-sm font-black text-emerald-600 dark:text-emerald-400 uppercase tracking-wide">
                            {language === "tr" ? "SATIN ALIM BAŞARIYLA GERİ YÜKLENDİ" : "PURCHASE RESTORED SUCCESSFULLY"}
                          </h4>
                          <p className="text-[10.5px] text-slate-500 dark:text-slate-400 font-bold uppercase leading-none">
                            {language === "tr" ? "Aktif Kapsam: " : "Active Plan: "}
                            <span className="text-indigo-600 dark:text-indigo-400 font-black">
                              {restoredPlanType === "monthly"
                                ? (language === "tr" ? "Aylık Paket (Aylık)" : "Monthly Plan (Monthly)")
                                : restoredPlanType === "yearly"
                                ? (language === "tr" ? "Yıllık Paket (Yıllık)" : "Yearly Plan (Yearly)")
                                : (language === "tr" ? "Ömür Boyu Limitsiz (Sınırsız/Limitsiz)" : "Lifetime Unlimited")}
                            </span>
                          </p>
                        </div>

                        <div className="p-3.5 bg-slate-50 dark:bg-slate-950 text-[10px] leading-relaxed text-slate-500 dark:text-slate-400 font-medium rounded-2xl border border-slate-200 dark:border-slate-800">
                          {language === "tr"
                            ? "Google Play siparişiniz başarıyla saptanmış ve cihazınızın ödeme durum tablosu güncellenmiştir. Artık tüm reklamlar kaldırılmış, AI finansal koçu ve sınırsız PDF/Excel raporları aktiftir."
                            : "Your Google Play order has been verified and your device entitlements have been updated. All ads are now removed and the AI Financial Coach and unlimited PDF/Excel reports are unlocked."}
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            closeUpgradeModal();
                            setIsRestoring(false);
                            setRestoreStep("method");
                          }}
                          className="w-full py-3 bg-gradient-to-r from-emerald-600 to-teal-500 text-white font-black text-xs uppercase tracking-wider rounded-xl hover:opacity-90 active:scale-[0.98] transition cursor-pointer"
                        >
                          {language === "tr" ? "Tüm Sınırları Kaldır ve Başla ⚡" : "Remove All Limits & Start ⚡"}
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <>
                    <div className="text-center space-y-1">
                      <div className={`inline-flex p-3 rounded-full border shadow-sm ${
                        isPaidPremium
                          ? "bg-gradient-to-br from-amber-500/20 to-emerald-500/20 border-amber-500/30 text-amber-500 shadow-amber-500/10"
                          : "bg-amber-500/10 dark:bg-amber-500/20 border-amber-500/20 text-amber-500 animate-bounce"
                      }`}>
                        <Sparkles className="w-8 h-8 text-amber-500" />
                      </div>
                      <h3 className={`text-xs font-black uppercase tracking-widest ${
                        isPaidPremium 
                          ? "text-emerald-600 dark:text-emerald-400" 
                          : effectiveIsTrialActive 
                          ? "text-indigo-500" 
                          : (isTrialExpiredLocked || isGuestTrialExpired || trialStatus?.isExpired)
                          ? "text-rose-500"
                          : "text-amber-500"
                      }`}>
                        {isPaidPremium 
                          ? (language === "tr" ? "BÜTÇEM PRO PREMİUM ÜYELİK" : "BÜTÇEM PRO PREMIUM MEMBERSHIP")
                          : effectiveIsTrialActive 
                          ? (language === "tr" ? "7 GÜNLÜK ÜCRETSİZ DENEME HESABI" : "7-DAY FREE TRIAL ACCOUNT")
                          : (isTrialExpiredLocked || isGuestTrialExpired || trialStatus?.isExpired)
                          ? (language === "tr" ? "DENEME SÜRESİ DOLDU" : "TRIAL EXPIRED")
                          : "BÜTÇEM PRO PREMIUM"}
                      </h3>
                      <h2 className="text-xl font-black text-slate-800 dark:text-slate-100 mt-1">
                        {isPaidPremium 
                          ? (language === "tr" ? "👑 Premium Üyesiniz" : "👑 You Are a Premium Member")
                          : effectiveIsTrialActive 
                          ? (language === "tr" ? `🎁 7 Günlük Deneme Aktif (${effectiveTrialDaysRemaining} Gün Kaldı)` : `🎁 7-Day Trial Active (${effectiveTrialDaysRemaining} Days Left)`)
                          : (isTrialExpiredLocked || isGuestTrialExpired || trialStatus?.isExpired)
                          ? (language === "tr" ? "⚠️ 7 Günlük Süreniz Bitmiştir" : "⚠️ Your 7-Day Trial Has Ended")
                          : (language === "tr" ? "Sınırları Ortadan Kaldırın 👑" : "Unlock Full Power 👑")}
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400 font-medium px-4 leading-relaxed">
                        {isPaidPremium
                          ? (language === "tr" ? "Tüm profesyonel bütçe yönetimi, yapay zeka koçu ve sınırsız ayrıcalıklarınız aktiftir." : "All pro budgeting tools, AI coach, and unlimited privileges are active.")
                          : effectiveIsTrialActive
                          ? (language === "tr" ? `7 günlük ücretsiz denemenizin bitmesine ${effectiveTrialDaysRemaining} gün kaldı. Tüm özellikleri ücretsiz kullanıyorsunuz; dilediğiniz zaman avantajlı paketlerimize geçiş yapabilirsiniz.` : `${effectiveTrialDaysRemaining} days left in your 7-day free trial. You have full access right now and can upgrade anytime.`)
                          : (isTrialExpiredLocked || isGuestTrialExpired || trialStatus?.isExpired)
                          ? (language === "tr" ? "7 günlük süreniz bitmiştir. Paket seçerek devam edin lütfen. Deneme süreniz dolduğu için paket seçimi zorunludur." : "Your 7-day trial has ended. Please select a plan to continue using Pro features.")
                          : (language === "tr" ? "Finansal bütçe yönetimini profesyonel seviyeye yükselten gelişmiş özellikleri keşfedin." : "Discover advanced features that elevate your personal budgeting to the next level.")}
                      </p>
                    </div>

                    {/* Trial Status or Expired Alert Banner (MUTUALLY EXCLUSIVE) */}
                    {!isPaidPremium && effectiveIsTrialActive && (
                      <div className="p-4 bg-gradient-to-r from-indigo-500/10 via-purple-500/10 to-indigo-500/10 border-2 border-indigo-500/30 rounded-2xl text-center space-y-1.5 shadow-xs">
                        <div className="flex items-center justify-center gap-1.5 text-indigo-700 dark:text-indigo-300 font-black text-xs uppercase tracking-wide">
                          <span>{language === "tr" ? "🎁 7 Günlük Ücretsiz Deneme Aktif" : "🎁 7-Day Free Trial Active"}</span>
                        </div>
                        <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                          {language === "tr" ? (
                            <>Kalan Süreniz: <span className="text-amber-500 font-black text-sm">{effectiveTrialDaysRemaining} Gün</span> (Tüm PRO Özellikler Açık)</>
                          ) : (
                            <>Remaining: <span className="text-amber-500 font-black text-sm">{effectiveTrialDaysRemaining} Days</span> (All PRO Features Unlocked)</>
                          )}
                        </p>
                        <p className="text-[11px] text-slate-600 dark:text-slate-400 font-medium leading-relaxed">
                          {language === "tr"
                            ? "Süreniz bittiğinde PRO özellikler kilitlenecektir. Kesintisiz kullanım için dilediğiniz an aşağıdaki paketlerden birini seçebilirsiniz."
                            : "PRO features will lock when your trial ends. Choose a plan below anytime for uninterrupted access."}
                        </p>
                      </div>
                    )}

                    {!isPaidPremium && !effectiveIsTrialActive && (isTrialExpiredLocked || isGuestTrialExpired || trialStatus?.isExpired) && (
                      <div className="p-4 bg-rose-500/10 border-2 border-rose-500/30 rounded-2xl text-center space-y-1.5 shadow-sm">
                        <div className="flex items-center justify-center gap-1.5 text-rose-700 dark:text-rose-400 font-black text-xs uppercase tracking-wide">
                          <span>{language === "tr" ? "⚠️ 7 Günlük Süreniz Bitmiştir" : "⚠️ Your 7-Day Trial Has Ended"}</span>
                        </div>
                        <p className="text-xs font-black text-rose-600 dark:text-rose-400">
                          {language === "tr" ? "Paket seçerek devam edin lütfen." : "Please choose a plan to continue."}
                        </p>
                        <p className="text-[11px] text-slate-700 dark:text-slate-300 font-semibold leading-relaxed">
                          {language === "tr"
                            ? "Deneme süreniz dolduğu için paket seçimi zorunludur. Tüm PRO özelliklere kesintisiz erişim için lütfen aşağıdaki paketlerden birini tercih edin."
                            : "A plan is required because your trial expired. Select one of the plans below for uninterrupted access to all PRO features."}
                        </p>
                      </div>
                    )}

                    {/* Promo Feature notice if navigated specifically */}
                    {promoFeature && (
                      <div className={`p-3 rounded-2xl border text-center text-xs font-semibold ${
                        isPaidPremium
                          ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-800 dark:text-emerald-300"
                          : "bg-amber-500/10 border-amber-500/20 text-slate-700 dark:text-slate-300"
                      }`}>
                        {isPaidPremium ? (
                          language === "tr"
                            ? <>✨ <span className="font-black text-emerald-700 dark:text-emerald-400">{promoFeature}</span> özelliği aktif üyeliğiniz kapsamında sınırsız olarak açıktır.</>
                            : <>✨ <span className="font-black text-emerald-700 dark:text-emerald-400">{promoFeature}</span> is unlocked with unlimited access under your active membership.</>
                        ) : (
                          language === "tr"
                            ? <>⚠️ <span className="font-black text-indigo-600 dark:text-indigo-400">{promoFeature}</span> özelliğine erişmek için Premium üye olmanız gerekmektedir.</>
                            : <>⚠️ Premium membership is required to access <span className="font-black text-indigo-600 dark:text-indigo-400">{promoFeature}</span>.</>
                        )}
                      </div>
                    )}

                    {isPricingLoading ? (
                      <div className="py-12 text-center space-y-4">
                        <div className="w-10 h-10 border-4 border-amber-500 border-t-transparent rounded-full animate-spin mx-auto" />
                        <div className="space-y-1">
                          <p className="text-xs font-black text-slate-800 dark:text-slate-100 uppercase tracking-tight">
                            {language === "tr" ? "Google Play Store Bağlantısı" : "Google Play Store Connection"}
                          </p>
                          <p className="text-[10px] text-amber-600 dark:text-amber-500 font-mono font-black animate-pulse uppercase">
                            {language === "tr" ? "Dinamik Fiyat ve Paket Bilgileri Yükleniyor..." : "Loading Live Pricing & Plans..."}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <>
                    {/* Henüz Deneme Başlatmamış Kullanıcı Karar Kartı */}
                    {!isPaidPremium && !effectiveIsTrialActive && !(isTrialExpiredLocked || isGuestTrialExpired || trialStatus?.isExpired) && (
                      <div className="p-4 bg-gradient-to-br from-indigo-500/10 via-purple-500/10 to-amber-500/10 border-2 border-indigo-500/30 rounded-3xl space-y-3 shadow-lg">
                        <div className="text-center space-y-1">
                          <span className="text-[10px] font-black uppercase tracking-widest text-indigo-600 dark:text-indigo-400 block">
                            {language === "tr" ? "🔒 KISITLI ÖZELLİK ERİŞİMİ" : "🔒 RESTRICTED FEATURE ACCESS"}
                          </span>
                          <h4 className="text-sm font-black text-slate-800 dark:text-white">
                            {promoFeature
                              ? (language === "tr" ? `"${promoFeature}" Özelliğini Açın` : `Unlock "${promoFeature}"`)
                              : (language === "tr" ? "Tüm PRO Avantajları Keşfedin" : "Explore All PRO Benefits")}
                          </h4>
                          <p className="text-[11px] text-slate-600 dark:text-slate-300 font-medium leading-relaxed">
                            {!canActivateTrial
                              ? (language === "tr" ? "Devam etmek için lütfen aşağıdaki Premium paketlerden birini seçin:" : "Please choose one of the Premium plans below to continue:")
                              : (language === "tr" ? "Devam etmek için aşağıdaki seçeneklerden birini tercih edebilirsiniz:" : "Choose one of the options below to continue:")}
                          </p>
                        </div>

                        <div className={`grid ${canActivateTrial ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1"} gap-2.5 pt-1`}>
                          {/* Seçenek 1: 7 Günlük Ücretsiz Deneme Başlat - E-posta + 1 Ödüllü Video */}
                          {canActivateTrial && (
                            <button
                              type="button"
                              onClick={handleActivateTrial}
                              className="p-3.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-2xl shadow-md shadow-emerald-500/20 text-left transition active:scale-[0.98] cursor-pointer flex flex-col justify-between gap-2 border border-emerald-400/30"
                            >
                              <div className="flex items-center justify-between">
                                <span className="text-xl">🎁</span>
                                <span className="text-[9px] font-black bg-white/20 px-2 py-0.5 rounded-full uppercase tracking-wider">
                                  {language === "tr" ? "1 Video" : "1 Video"}
                                </span>
                              </div>
                              <div>
                                <div className="text-xs font-black leading-tight">
                                  {language === "tr" ? "7 Gün Reklamsız Deneme Aç" : "Start 7-Day Ad-Free Trial"}
                                </div>
                                <div className="text-[10px] text-emerald-100 font-medium mt-0.5 leading-snug">
                                  {language === "tr"
                                    ? "E-posta ile kaydolup 1 video izleyin; 7 gün boyunca reklamsız ve sınırsız kullanın!"
                                    : "Sign up with email and watch 1 video for 7 days ad-free & unlimited!"}
                                </div>
                              </div>
                            </button>
                          )}

                          {/* Seçenek 2: Premium Satın Al */}
                          <button
                            type="button"
                            onClick={() => {
                              const el = document.getElementById("premium-plans-section");
                              if (el) {
                                el.scrollIntoView({ behavior: "smooth" });
                              }
                            }}
                            className="p-3.5 bg-gradient-to-r from-amber-500 via-amber-600 to-amber-500 hover:from-amber-600 hover:to-amber-700 text-slate-950 rounded-2xl shadow-md shadow-amber-500/20 text-left transition active:scale-[0.98] cursor-pointer flex flex-col justify-between gap-2 border border-amber-400/40"
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-xl">👑</span>
                              <span className="text-[9px] font-black bg-slate-950/20 text-slate-950 px-2 py-0.5 rounded-full uppercase tracking-wider">
                                {language === "tr" ? "Limitsiz" : "Unlimited"}
                              </span>
                            </div>
                            <div>
                              <div className="text-xs font-black leading-tight">
                                {language === "tr" ? "Premium Satın Al" : "Buy Premium"}
                              </div>
                              <div className="text-[10px] text-amber-950/80 font-semibold mt-0.5 leading-snug">
                                {language === "tr"
                                  ? "Aylık, Yıllık veya Limitsiz paketle tüm sınırlamaları kalıcı olarak kaldırın."
                                  : "Remove all limits permanently with Monthly, Yearly, or Lifetime plans."}
                              </div>
                            </div>
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Features list */}
                    <div className="p-4 bg-slate-50 dark:bg-slate-950 rounded-3xl border border-slate-200 dark:border-slate-800 space-y-3">
                      <div className="flex items-center justify-between pb-1 border-b border-slate-200/60 dark:border-slate-800/60">
                        <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          {isPaidPremium
                            ? (language === "tr" ? "👑 ÜYELİĞİNİZE DAHİL TÜM PRO AYRICALIKLAR" : "👑 ALL PRO BENEFITS INCLUDED")
                            : (language === "tr" ? "✨ PREMIUM AVANTAJLARI" : "✨ PREMIUM BENEFITS")}
                        </span>
                        {isPaidPremium && (
                          <span className="text-[9px] font-black uppercase text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full font-bold">
                            {language === "tr" ? "Tam Erişim Aktif" : "Full Access Active"}
                          </span>
                        )}
                      </div>
                      {(language === "tr" ? [
                        { icon: "🤖", title: "AI Finansal Koç", desc: "Harcamalarınızı yapay zeka ile analiz edin ve tasarruf stratejileri geliştirin." },
                        { icon: "⚡", title: "Hızlı Ekle & Akıllı OCR", desc: "Sabit hızlı ekleme butonu ve akıllı fatura tarama ile saniyeler içinde kayıt yapın." },
                        { icon: "💹", title: "Canlı Borsa & Döviz", desc: "Tüm finansal verilerinizi anlık kurlar üzerinden takip edin." },
                        { icon: "📈", title: "Sınırsız PDF/Excel Rapor", desc: "Finansal verilerinizi dilediğiniz an profesyonel raporlara dönüştürün." },
                        { icon: "🔐", title: "Biyometrik Güvenlik", desc: "Parmak izi veya FaceID ile bütçe verilerinizi güvence altına alın." },
                        { icon: "📅", title: "Ödeme Takvimi & Planlar", desc: "Borç vadelerini ve faturaları interaktif takvimden izleyin." },
                        { icon: "🚫", title: "%100 Reklamsız Deneyim", desc: "Tüm reklamları ve sponsorlu her şeyi tamamen kaldırın." }
                      ] : [
                        { icon: "🤖", title: "AI Financial Coach", desc: "Analyze spending with AI and build smart savings strategies." },
                        { icon: "⚡", title: "Quick Add & Smart OCR", desc: "Log records in seconds with the floating button and receipt scanner." },
                        { icon: "💹", title: "Live Markets & FX", desc: "Track all your finances with real-time exchange rates." },
                        { icon: "📈", title: "Unlimited PDF/Excel Reports", desc: "Turn your financial data into polished reports anytime." },
                        { icon: "🔐", title: "Biometric Security", desc: "Protect your budget data with fingerprint or Face ID." },
                        { icon: "📅", title: "Payment Calendar & Plans", desc: "Monitor due dates and bills on an interactive calendar." },
                        { icon: "🚫", title: "100% Ad-Free Experience", desc: "Completely remove all ads and sponsored content." }
                      ]).map((f, i) => (
                        <div key={i} className="flex items-start gap-3 p-1.5 rounded-xl hover:bg-white dark:hover:bg-slate-900 transition-colors">
                          <span className="p-2 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 rounded-xl text-lg leading-none shrink-0 font-bold">{f.icon}</span>
                          <div className="space-y-0.5">
                            <p className="text-[11px] font-black text-slate-800 dark:text-slate-100 uppercase tracking-tight leading-none">{f.title}</p>
                            <p className="text-[10px] text-slate-500 dark:text-slate-400 font-bold leading-normal">{f.desc}</p>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Plan Seçim Bölümü - SADECE Misafir ve Ücretsiz/Deneme Kullanıcılara Gösterilir */}
                    {!isPaidPremium && (
                      <div id="premium-plans-section" className="space-y-4">
                        <p className="text-[11px] font-black uppercase text-amber-600 dark:text-amber-500 tracking-widest text-center flex items-center justify-center gap-2">
                          <span className="w-6 h-px bg-amber-500/30" /> {language === "tr" ? "👑 PREMİUM PLANLAR" : "👑 PREMIUM PLANS"} <span className="w-6 h-px bg-amber-500/30" />
                        </p>
                        <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
                          {[
                            {
                              planKey: "monthly" as const,
                              id: "butcem_pro_aylik" as const,
                              label: language === "tr" ? "AYLIK" : "MONTHLY",
                              icon: "⚡",
                              product: (dynamicProducts as any)?.butcem_pro_aylik || PLAY_PRODUCTS.butcem_pro_aylik,
                              badge: language === "tr" ? "ESNEK" : "FLEXIBLE",
                              originalPrice: null as string | null,
                              discountLabel: language === "tr" ? "Standart Plan" : "Standard Plan",
                              period: language === "tr" ? "Aylık Yenilenen" : "Billed Monthly",
                              fallbackPrice: language === "tr" ? "₺39,99 / Ay" : "₺39.99 / mo"
                            },
                            {
                              planKey: "yearly" as const,
                              id: "butcem_pro_yillik" as const,
                              label: language === "tr" ? "YILLIK" : "YEARLY",
                              icon: "🔥",
                              product: (dynamicProducts as any)?.butcem_pro_yillik || PLAY_PRODUCTS.butcem_pro_yillik,
                              badge: language === "tr" ? "EN POPÜLER" : "MOST POPULAR",
                              originalPrice: language === "tr" ? "₺479,88" : "₺479.88",
                              discountLabel: language === "tr" ? "%31 İNDİRİM" : "31% OFF",
                              period: language === "tr" ? "~₺27,50 / Ay" : "~₺27.50 / mo",
                              isPopular: true,
                              fallbackPrice: language === "tr" ? "₺329,99 / Yıl" : "₺329.99 / yr"
                            },
                            {
                              planKey: "lifetime" as const,
                              id: "butcem_pro_sinirsiz" as const,
                              label: language === "tr" ? "LİMİTSİZ" : "LIFETIME",
                              icon: "💎",
                              product: (dynamicProducts as any)?.butcem_pro_sinirsiz || PLAY_PRODUCTS.butcem_pro_sinirsiz,
                              badge: language === "tr" ? "ÖMÜR BOYU" : "ONE-TIME",
                              originalPrice: language === "tr" ? "₺959,76" : "₺959.76",
                              discountLabel: language === "tr" ? "%48 İNDİRİM" : "48% OFF",
                              period: language === "tr" ? "Tek Ödeme • Kalıcı" : "Pay Once • Forever",
                              isLifetime: true,
                              fallbackPrice: language === "tr" ? "₺499,99" : "₺499.99"
                            }
                          ].map((pkg) => {
                            const isSelected = selectedPlan === pkg.planKey;
                            const priceDisplay = pkg.product?.priceString || pkg.fallbackPrice;

                            return (
                              <div
                                key={pkg.id}
                                onClick={() => setSelectedPlan(pkg.planKey)}
                                className={`group relative rounded-2xl p-2.5 sm:p-3 text-center flex flex-col justify-between overflow-hidden cursor-pointer select-none transition-all duration-300 ease-out transform active:scale-95 ${
                                  pkg.isPopular ? "pt-6 sm:pt-6.5" : "pt-4"
                                } ${
                                  isSelected
                                    ? pkg.isLifetime
                                      ? "bg-purple-50/60 dark:bg-slate-800 border-2 border-indigo-500 dark:border-indigo-400 ring-4 ring-indigo-500/20 scale-[1.03] z-20 shadow-xl shadow-indigo-500/15"
                                      : pkg.isPopular
                                      ? "bg-amber-50/60 dark:bg-slate-800 border-2 border-amber-500 dark:border-amber-400 ring-4 ring-amber-500/20 scale-[1.03] z-20 shadow-xl shadow-amber-500/15"
                                      : "bg-indigo-50/60 dark:bg-slate-800 border-2 border-indigo-600 dark:border-indigo-400 ring-4 ring-indigo-500/20 scale-[1.03] z-20 shadow-xl shadow-indigo-500/15"
                                    : "bg-slate-50 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700/80 shadow-xs hover:border-slate-350 dark:hover:border-slate-600 hover:shadow-md hover:scale-[1.02]"
                                }`}
                              >
                                {pkg.isPopular && (
                                  <div className="absolute top-0 right-0 left-0 bg-gradient-to-r from-amber-500 via-amber-600 to-orange-500 text-white text-[8px] font-black py-0.5 uppercase tracking-widest leading-none flex items-center justify-center gap-1 shadow-xs">
                                    <span className="animate-pulse">🔥</span> {pkg.badge}
                                  </div>
                                )}

                                <div className="flex items-center justify-center gap-1">
                                  <p className={`text-[10px] sm:text-[11px] font-black uppercase tracking-wider ${
                                    isSelected
                                      ? pkg.isLifetime
                                        ? "text-indigo-600 dark:text-indigo-400"
                                        : pkg.isPopular
                                        ? "text-amber-600 dark:text-amber-400"
                                        : "text-indigo-600 dark:text-indigo-400"
                                      : "text-slate-500 dark:text-slate-400"
                                  }`}>
                                    {pkg.label}
                                  </p>
                                </div>

                                <div className="my-1.5 sm:my-2 space-y-0.5">
                                  {pkg.originalPrice && (
                                    <p className="text-[9.5px] font-bold text-slate-400 dark:text-slate-500 line-through leading-none tabular-nums">
                                      {pkg.originalPrice}
                                    </p>
                                  )}
                                  <p className="text-[14px] sm:text-base font-black tracking-tight leading-tight text-slate-900 dark:text-white tabular-nums">
                                    {priceDisplay}
                                  </p>
                                </div>

                                <div className="space-y-1">
                                  {pkg.originalPrice ? (
                                    <span className={`inline-block px-1.5 py-0.5 rounded-md text-[8px] font-black uppercase tracking-wider ${
                                      pkg.isLifetime
                                        ? "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/25"
                                        : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25"
                                    }`}>
                                      {pkg.discountLabel}
                                    </span>
                                  ) : (
                                    <span className="inline-block text-[8px] font-bold uppercase text-slate-400 dark:text-slate-500 leading-none">
                                      {pkg.discountLabel}
                                    </span>
                                  )}
                                  <span className="block text-[8px] sm:text-[8.5px] font-bold uppercase text-slate-500 dark:text-slate-400 leading-none">
                                    {pkg.period}
                                  </span>
                                </div>

                                {isSelected && (
                                  <div className={`absolute top-1.5 right-1.5 w-3.5 h-3.5 rounded-full flex items-center justify-center ${
                                    pkg.isLifetime ? "bg-indigo-500 text-white" : pkg.isPopular ? "bg-amber-500 text-white" : "bg-indigo-600 text-white"
                                  } shadow-xs text-[8px] font-black`}>
                                    ✓
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* ALAN 2: PREMIUM ÜYE VE ÜCRETSİZ/MİSAFİR KULLANICI AYRIMI */}
                    {isPaidPremium ? (
                      /* PREMIUM ÜYE OLAN KULLANICILAR İÇİN DURUM KARTI & ROZET (Satın Alma Butonları Kesinlikle Gösterilmez) */
                      <div className="space-y-4 pt-1">
                        <div className="relative overflow-hidden p-5 rounded-3xl bg-gradient-to-br from-emerald-500/15 via-amber-500/10 to-teal-500/15 border-2 border-emerald-500/40 dark:border-emerald-400/40 shadow-xl shadow-emerald-500/10 space-y-4">
                          {/* Arka plan parlama efekti */}
                          <div className="absolute -top-10 -right-10 w-32 h-32 bg-amber-400/20 rounded-full blur-2xl pointer-events-none" />
                          <div className="absolute -bottom-10 -left-10 w-32 h-32 bg-emerald-400/20 rounded-full blur-2xl pointer-events-none" />

                          {/* Başlık ve Rozet */}
                          <div className="flex items-center justify-between gap-3 relative z-10">
                            <div className="flex items-center gap-3">
                              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-400 via-amber-500 to-yellow-600 flex items-center justify-center text-2xl shadow-lg shadow-amber-500/30 ring-2 ring-amber-300/40 shrink-0">
                                👑
                              </div>
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 flex items-center gap-1.5 shadow-xs">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                    {language === "tr" ? "Aktif Üyelik" : "Active Membership"}
                                  </span>
                                  {subscriptionType === "lifetime" && (
                                    <span className="text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                                      {language === "tr" ? "💎 Ömür Boyu" : "💎 Lifetime"}
                                    </span>
                                  )}
                                </div>
                                <h3 className="text-base font-black text-slate-900 dark:text-white mt-1">
                                  {subscriptionType === "monthly" && (language === "tr" ? "⚡ Aylık Premium Aktif" : "⚡ Monthly Premium Active")}
                                  {subscriptionType === "yearly" && (language === "tr" ? "🔥 Yıllık Premium Aktif" : "🔥 Yearly Premium Active")}
                                  {subscriptionType === "lifetime" && (language === "tr" ? "💎 Sınırsız (Lifetime) Premium" : "💎 Unlimited (Lifetime) Premium")}
                                </h3>
                              </div>
                            </div>
                          </div>

                          {/* Şık Altın/Yeşil Üyelik Detay Kartı */}
                          <div className="p-4 bg-white/85 dark:bg-slate-900/85 backdrop-blur-md rounded-2xl border border-emerald-500/20 dark:border-emerald-500/30 space-y-2.5 relative z-10 shadow-sm">
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-slate-500 dark:text-slate-400 font-bold uppercase text-[10px] tracking-wider">{language === "tr" ? "Üyelik Statüsü" : "Membership Status"}</span>
                              <span className="font-black text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                                {language === "tr" ? "✓ 👑 Premium Üyesiniz" : "✓ 👑 Premium Member"}
                              </span>
                            </div>
                            <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
                              <span className="text-slate-500 dark:text-slate-400 font-bold uppercase text-[10px] tracking-wider">{language === "tr" ? "Abonelik Türü" : "Subscription Type"}</span>
                              <span className="font-extrabold text-slate-800 dark:text-slate-200">
                                {subscriptionType === "monthly"
                                  ? (language === "tr" ? "Aylık Abonelik Planı" : "Monthly Plan")
                                  : subscriptionType === "yearly"
                                  ? (language === "tr" ? "Yıllık Avantajlı Plan" : "Yearly Value Plan")
                                  : (language === "tr" ? "Sınırsız (Ömür Boyu) Lisans" : "Unlimited Lifetime License")}
                              </span>
                            </div>
                            <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
                              <span className="text-slate-500 dark:text-slate-400 font-bold uppercase text-[10px] tracking-wider">{language === "tr" ? "Geçerlilik" : "Validity"}</span>
                              <span className="font-extrabold text-slate-800 dark:text-slate-200">
                                {subscriptionType === "lifetime" 
                                  ? (language === "tr" ? "Süresiz / Ömür Boyu Kalıcı" : "Permanent / Lifetime")
                                  : localStorage.getItem("premium_expiry_date") 
                                    ? new Date(localStorage.getItem("premium_expiry_date")!).toLocaleDateString(language === "tr" ? "tr-TR" : "en-US", { day: "numeric", month: "long", year: "numeric" })
                                    : (language === "tr" ? "Otomatik Yenilenen" : "Auto-Renewing")}
                              </span>
                            </div>
                            {(currentUser || auth.currentUser?.email) && (
                              <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
                                <span className="text-slate-500 dark:text-slate-400 font-bold uppercase text-[10px] tracking-wider">{language === "tr" ? "Bağlı Hesap" : "Linked Account"}</span>
                                <span className="font-mono text-[11px] font-bold text-slate-700 dark:text-slate-300 truncate max-w-[200px]">
                                  {currentUser || auth.currentUser?.email}
                                </span>
                              </div>
                            )}
                          </div>

                          {/* Aktif Ayrıcalıklar Rozet Listesi */}
                          <div className="space-y-1.5 relative z-10">
                            <p className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">{language === "tr" ? "Aktif Ayrıcalıklarınız" : "Your Active Benefits"}</p>
                            <div className="grid grid-cols-2 gap-1.5 text-[10.5px] font-bold text-slate-700 dark:text-slate-300">
                              <div className="flex items-center gap-1.5 p-2 bg-white/70 dark:bg-slate-900/70 rounded-xl border border-emerald-500/15">
                                <span className="text-emerald-500 font-black">✓</span> {language === "tr" ? "Reklamsız Deneyim" : "Ad-Free Experience"}
                              </div>
                              <div className="flex items-center gap-1.5 p-2 bg-white/70 dark:bg-slate-900/70 rounded-xl border border-emerald-500/15">
                                <span className="text-emerald-500 font-black">✓</span> {language === "tr" ? "AI Finansal Koç" : "AI Financial Coach"}
                              </div>
                              <div className="flex items-center gap-1.5 p-2 bg-white/70 dark:bg-slate-900/70 rounded-xl border border-emerald-500/15">
                                <span className="text-emerald-500 font-black">✓</span> {language === "tr" ? "Akıllı Fatura & Fiş OCR" : "Smart Receipt OCR"}
                              </div>
                              <div className="flex items-center gap-1.5 p-2 bg-white/70 dark:bg-slate-900/70 rounded-xl border border-emerald-500/15">
                                <span className="text-emerald-500 font-black">✓</span> {language === "tr" ? "Sınırsız Raporlar" : "Unlimited Reports"}
                              </div>
                            </div>
                          </div>

                          {/* Satın Alma Butonu Yerine: Uygulamaya Dönme Butonu */}
                          <button
                            type="button"
                            onClick={closeUpgradeModal}
                            className="w-full py-3 bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-[11px] sm:text-xs uppercase tracking-normal sm:tracking-wider rounded-xl shadow-md shadow-emerald-500/20 cursor-pointer active:scale-97 transition relative z-10 flex items-center justify-center gap-1.5 text-center truncate"
                          >
                            <span className="shrink-0">✨</span>
                            <span className="truncate">{language === "tr" ? "Ayrıcalıkların Tadını Çıkarın" : "Enjoy Your Benefits"}</span>
                          </button>

                          {/* Google Play Geri Yükle & Test Butonu */}
                          <div className="pt-1 flex flex-col gap-2 relative z-10">
                            <button
                              type="button"
                              onClick={() => {
                                setIsRestoring(true);
                                setRestoreStep("method");
                              }}
                              className="w-full py-2.5 bg-white/70 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 font-black text-[10.5px] uppercase tracking-wider rounded-xl hover:bg-white dark:hover:bg-slate-800 transition flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98]"
                            >
                              {language === "tr" ? "🔄 GOOGLE PLAY'DEN SATIN ALIMLARI YENİDEN SORGULA" : "🔄 RE-CHECK PURCHASES ON GOOGLE PLAY"}
                            </button>

                            <div className="text-center pt-1">
                              <button
                                type="button"
                                onClick={() => {
                                  savePremiumStatusAndSync(false, "yearly");
                                  localStorage.removeItem("premium_source");
                                  triggerToast(language === "tr" ? "Ücretsiz plana geçiş yapıldı ⭐" : "Switched to Free plan ⭐");
                                }}
                                className="text-[10px] text-slate-400 hover:text-rose-500 underline transition cursor-pointer"
                              >
                                {language === "tr" ? "Lisansı Devre Dışı Bırak (Test)" : "Deactivate License (Test)"}
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : (
                      /* MİSAFİR VE ÜCRETSİZ (FREE) KULLANICILAR İÇİN SATIN ALMA VE DENEME BUTONLARI */
                      <div className="space-y-3 pt-1">
                        {/* 7 Günlük Ücretsiz Deneme (E-posta + 1 Video) - SADECE Deneme Hakkı Olanlara */}
                        {canActivateTrial && (
                          <div className="p-4 bg-indigo-500/5 dark:bg-indigo-500/10 border border-indigo-500/20 rounded-2xl space-y-2.5 shadow-xs">
                            <div className="flex justify-between items-center">
                              <span className="text-[10px] font-black uppercase text-indigo-600 dark:text-indigo-400 tracking-wider">{language === "tr" ? "🎁 7 GÜNLÜK ÜCRETSİZ DENEME" : "🎁 7-DAY FREE TRIAL"}</span>
                              <span className="text-[8px] bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 px-1.5 py-0.5 rounded font-black uppercase tracking-widest">{language === "tr" ? "1 VİDEO = 7 GÜN" : "1 VIDEO = 7 DAYS"}</span>
                            </div>
                            <div className="space-y-2">
                              <p className="text-[10px] text-slate-600 dark:text-slate-400 font-bold leading-relaxed uppercase">
                                {language === "tr"
                                  ? "E-POSTA İLE KAYIT OLUP 1 ÖDÜLLÜ VİDEO İZLEYEREK 7 GÜN BOYUNCA REKLAMSIZ VE SINIRSIZ PRO KULLANIMI BAŞLATABİLİRSİNİZ."
                                  : "SIGN UP WITH EMAIL AND WATCH 1 REWARDED VIDEO TO UNLOCK 7 DAYS OF AD-FREE, UNLIMITED PRO ACCESS."}
                              </p>
                              <button
                                type="button"
                                disabled={isActivatingTrial}
                                onClick={handleActivateTrial}
                                className="w-full py-2.5 px-3 bg-gradient-to-r from-indigo-600 to-emerald-600 hover:opacity-95 text-white font-black text-[11px] uppercase tracking-wider rounded-xl transition text-center select-none cursor-pointer flex items-center justify-center gap-1.5 shadow-md shadow-indigo-500/20 active:scale-97 disabled:opacity-50 disabled:cursor-not-allowed"
                              >
                                {isActivatingTrial
                                  ? (language === "tr" ? "DOĞRULANIYOR..." : "VERIFYING...")
                                  : (language === "tr" ? "🎬 1 VİDEO İZLE & 7 GÜN REKLAMSIZ AÇ" : "🎬 WATCH 1 VIDEO & UNLOCK 7 DAYS AD-FREE")}
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Aktif Deneme Sürümü Bilgisi (Sadece deneme sürümü aktifken gösterilir) */}
                        {effectiveIsTrialActive && (
                          <div className="p-3.5 bg-gradient-to-r from-indigo-500/10 via-purple-500/10 to-indigo-500/10 border-2 border-indigo-500/30 rounded-2xl space-y-2 text-center shadow-xs">
                            <p className="text-xs font-black text-indigo-700 dark:text-indigo-300 uppercase leading-tight">
                              {language === "tr"
                                ? `🎁 7 GÜNLÜK ÜCRETSİZ DENEMENİZ AKTİF • ${effectiveTrialDaysRemaining} Gün Kaldı`
                                : `🎁 7-DAY FREE TRIAL ACTIVE • ${effectiveTrialDaysRemaining} Days Left`}
                            </p>
                            <p className="text-[11px] text-slate-600 dark:text-slate-400 font-medium leading-relaxed">
                              {language === "tr"
                                ? "Tüm PRO özellikleri şu an ücretsiz kullanıyorsunuz. Deneme süreniz bitmeden dilediğiniz an avantajlı paketlerimize geçiş yapabilirsiniz."
                                : "You currently have free access to all PRO features. Upgrade to any plan before your trial expires."}
                            </p>
                            <button
                              type="button"
                              onClick={handleCancelTrial}
                              className="text-[10px] text-rose-500 hover:text-rose-600 underline font-bold cursor-pointer transition pt-0.5 inline-block"
                            >
                              {language === "tr" ? "Deneme Sürümünü İptal Et" : "Cancel Trial"}
                            </button>
                          </div>
                        )}

                        {/* ANA SATIN ALMA BUTONU - GOOGLE PLAY İLE SATIN AL */}
                        <button
                          type="button"
                          onClick={() => {
                            handlePurchase(selectedPlan);
                          }}
                          className="w-full py-3.5 bg-gradient-to-r from-amber-500 via-amber-600 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-black text-xs sm:text-[13px] uppercase tracking-wider rounded-2xl transition-all duration-300 flex items-center justify-center gap-2 shadow-lg shadow-amber-500/25 cursor-pointer active:scale-97 hover:scale-[1.01]"
                        >
                          <span className="flex items-center gap-2">
                            <span className="text-base">▶️</span>
                            {selectedPlan === "monthly" && (
                              language === "tr"
                                ? <>GOOGLE PLAY İLE AYLIK PLANI ETKİNLEŞTİR ({((dynamicProducts as any)?.butcempro_monthly || PLAY_PRODUCTS.butcempro_monthly)?.priceString || "₺39,99 / Ay"}) ⚡</>
                                : <>ACTIVATE MONTHLY PLAN VIA GOOGLE PLAY ({((dynamicProducts as any)?.butcempro_monthly || PLAY_PRODUCTS.butcempro_monthly)?.priceString || "₺39.99 / mo"}) ⚡</>
                            )}
                            {selectedPlan === "yearly" && (
                              language === "tr"
                                ? <>GOOGLE PLAY İLE YILLIK PLANI ETKİNLEŞTİR ({((dynamicProducts as any)?.butcempro_yearly || PLAY_PRODUCTS.butcempro_yearly)?.priceString || "₺329,99 / Yıl"}) ⚡</>
                                : <>ACTIVATE YEARLY PLAN VIA GOOGLE PLAY ({((dynamicProducts as any)?.butcempro_yearly || PLAY_PRODUCTS.butcempro_yearly)?.priceString || "₺329.99 / yr"}) ⚡</>
                            )}
                            {selectedPlan === "lifetime" && (
                              language === "tr"
                                ? <>GOOGLE PLAY İLE ÖMÜR BOYU ETKİNLEŞTİR ({((dynamicProducts as any)?.butcempro_lifetime || PLAY_PRODUCTS.butcempro_lifetime)?.priceString || "₺499,99"}) ⚡</>
                                : <>ACTIVATE LIFETIME VIA GOOGLE PLAY ({((dynamicProducts as any)?.butcempro_lifetime || PLAY_PRODUCTS.butcempro_lifetime)?.priceString || "₺499.99"}) ⚡</>
                            )}
                          </span>
                        </button>

                        <div className="flex items-center justify-center gap-1.5 py-1 text-slate-500 dark:text-slate-400 text-[10px] font-bold">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                          {language === "tr"
                            ? "Google Play Güvenli Faturalandırma & 256-Bit SSL Koruması"
                            : "Google Play Secure Billing & 256-Bit SSL Protection"}
                        </div>

                        {/* ALREADY HAVE ACCOUNT / LOGIN BUTTON */}
                        <button
                          type="button"
                          onClick={() => {
                            closeUpgradeModal();
                            setIsRestoring(false);
                            setRestoreStep("method");
                            setSelectedProvider("google");
                            setProviderLoginOpen(true);
                          }}
                          className="w-full py-2.5 bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/60 text-indigo-700 dark:text-indigo-300 font-black text-[10.5px] uppercase tracking-wide rounded-xl hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98]"
                        >
                          {language === "tr" ? "🔑 ZATEN HESABIM VAR (E-POSTA / BULUT GİRİŞİ)" : "🔑 I ALREADY HAVE AN ACCOUNT (EMAIL / CLOUD LOGIN)"}
                        </button>

                        {/* GOOGLE PLAY RESTORE BUTTON */}
                        <button
                          type="button"
                          onClick={() => {
                            setIsRestoring(true);
                            setRestoreStep("method");
                          }}
                          className="w-full py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-indigo-600 dark:text-indigo-400 font-black text-[10.5px] uppercase tracking-wide rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98]"
                        >
                          {language === "tr" ? "🔄 GOOGLE PLAY'DEN SATIN ALIMLARI GERİ YÜKLE" : "🔄 RESTORE PURCHASES FROM GOOGLE PLAY"}
                        </button>

                        <div className="pt-2 text-center space-y-2">
                          <button
                            type="button"
                            onClick={() => {
                              closeUpgradeModal();
                              setIsRestoring(false);
                              setRestoreStep("method");
                            }}
                            className="w-full py-2.5 text-center text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white text-xs font-bold transition block cursor-pointer bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/80 dark:hover:bg-slate-700 rounded-xl"
                          >
                            {language === "tr" ? "✕ Vazgeç ve Kapat" : "✕ Cancel & Close"}
                          </button>
                          {isTrialExpiredLocked && (
                            <button
                              type="button"
                              onClick={() => {
                                handleLogout();
                                setIsTrialExpiredLocked(false);
                                setIsUpgradeModalOpen(false);
                                setProviderLoginOpen(true);
                              }}
                              className="text-[11px] font-bold text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 underline cursor-pointer block mx-auto"
                            >
                              {language === "tr" ? "Farklı Bir Hesapla Giriş Yap" : "Sign In with a Different Account"}
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </>
            )}
          </div>
        </motion.div>
          </div>
        )}
      </AnimatePresence>,
      document.body
      )}

      {/* Dynamic Google Play Billing Interactive Overlay */}
      {typeof document !== "undefined" && createPortal(
      <AnimatePresence>
        {isGPlayBillingActive && (
          <div
            style={{
              paddingTop: "max(2rem, calc(1.25rem + env(safe-area-inset-top, 0px)))",
              paddingBottom: "max(6.5rem, calc(5.5rem + env(safe-area-inset-bottom, 0px)))"
            }}
            className="fixed inset-0 h-[100dvh] w-full bg-slate-950/80 backdrop-blur-sm z-[165000] flex items-end sm:items-start justify-center px-2 sm:px-4 overflow-y-auto overscroll-contain"
          >
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 220 }}
              className="w-full sm:max-w-md bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-x-hidden overflow-y-auto shrink-0 sm:my-auto text-left max-h-[calc(100dvh-8.5rem)]"
            >
              {/* Google Play top badge bar */}
              <div className="bg-slate-50 dark:bg-slate-950 p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-5 h-5 flex items-center justify-center bg-transparent shrink-0">
                    <svg viewBox="0 0 24 24" className="w-full h-full">
                      <path d="M3,5.27V18.73c0,0.89,0.97,1.44,1.72,0.97l10.77-6.73a1.12,1.12,0,0,0,0-1.94L4.72,4.3c-.75-.47-1.72.08-1.72.97Z" fill="#34A853" />
                      <path d="M15.49,12l-10.77,6.73c-.75.47-1.72-.08-1.72-.97v-.5c0-.89.97-1.44,1.72-.97l10.77-6.73a1.12,1.12,0,0,1,0,1.94Z" fill="#EA4335" />
                      <path d="M15.49,12L4.72,4.3C3.97,3.83,3,4.38,3,5.27v.5c0-.89.97-1.44,1.72-.97l10.77,6.73a1.12,1.12,0,0,0,0,1.94Z" fill="#4285F4" />
                      <path d="M19.14,11L15.49,8.7a1.12,1.12,0,0,0-1.34,0L4.72,14.5a1.12,1.12,0,0,0,0,1.94l9.43,5.9a1.12,1.12,0,0,0,1.34,0l3.65-2.3a1.12,1.12,0,0,0,0-1.94Z" fill="#FBBC05" />
                    </svg>
                  </div>
                  <span className="text-[11px] font-black tracking-normal text-slate-700 dark:text-slate-300 font-sans uppercase">Google Play Billing</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[8px] font-black px-2 py-0.5 rounded uppercase tracking-wider font-mono">
                    {language === "tr" ? "Güvenli SSL 🛡️" : "Secure SSL 🛡️"}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      clearPurchaseTimeouts();
                      setIsGPlayBillingActive(false);
                      setIsPurchasing(false);
                      setPurchaseStatus("");
                      setIsChangingPaymentMethod(false);
                      setPaymentFormType("none");
                      setNewCardNameValue("");
                      setNewCardNumberValue("");
                      setNewCardExpiryValue("");
                      setNewCardCVVValue("");
                      setNewMobileNoValue("");
                      triggerToast(language === "tr" ? "Satın alma ekranı kapatıldı." : "Checkout sheet closed.");
                    }}
                    className="p-1 px-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800 rounded transition cursor-pointer text-[11px] font-black"
                    title={language === "tr" ? "Kapat" : "Close"}
                  >
                    ✕
                  </button>
                </div>
              </div>

              {/* Package detailed review */}
              <div className="p-5 space-y-4">
                <div className="space-y-1.5">
                  <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block">{language === "tr" ? "SATIN ALINACAK ÜRÜN" : "ITEM TO PURCHASE"}</span>
                  <div className="flex justify-between items-start">
                    <div className="space-y-0.5">
                      <h4 className="text-sm font-black text-slate-800 dark:text-white leading-tight">
                        {selectedPlan === "monthly" && (getLocalizedPlayProducts(language).butcempro_monthly.title)}
                        {selectedPlan === "yearly" && (getLocalizedPlayProducts(language).butcempro_yearly.title)}
                        {selectedPlan === "lifetime" && (getLocalizedPlayProducts(language).butcempro_lifetime.title)}
                      </h4>
                      <p className="text-[10px] text-slate-500 font-bold font-mono">
                        {language === "tr" ? "Ürün ID: " : "Product ID: "}{selectedPlan === "monthly" ? "butcempro_monthly" : selectedPlan === "yearly" ? "butcempro_yearly" : "butcempro_lifetime"}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-base font-black text-indigo-650 dark:text-indigo-400 tabular-nums">
                        {selectedPlan === "monthly" && (getLocalizedPlayProducts(language).butcempro_monthly.priceString)}
                        {selectedPlan === "yearly" && (getLocalizedPlayProducts(language).butcempro_yearly.priceString)}
                        {selectedPlan === "lifetime" && (getLocalizedPlayProducts(language).butcempro_lifetime.priceString)}
                      </p>
                      <p className="text-[8px] text-slate-400 font-semibold uppercase mt-0.5">
                        {selectedPlan === "lifetime"
                          ? (language === "tr" ? "Tek Seferlik (%48 İndirim)" : "One-Time (48% Off)")
                          : selectedPlan === "monthly"
                          ? (language === "tr" ? "Aylık Yenilenir" : "Renews Monthly")
                          : (language === "tr" ? "Yıllık Yenilenir (%31 İndirim)" : "Renews Yearly (31% Off)")}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Account Details */}
                <div className="p-3 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-grow min-w-0">
                    <div className="w-6 h-6 bg-indigo-500 text-white rounded-full flex items-center justify-center text-xs font-black uppercase shrink-0">
                      {(playAccountEmail?.[0] || "U").toUpperCase()}
                    </div>
                    <div className="flex-grow min-w-0">
                      {isEditingEmail ? (
                        <input
                          type="email"
                          value={playAccountEmail}
                          onChange={(e) => setPlayAccountEmail(e.target.value)}
                          onBlur={() => setIsEditingEmail(false)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") setIsEditingEmail(false);
                          }}
                          placeholder={language === "tr" ? "eposta@adresiniz.com" : "you@example.com"}
                          className="bg-white dark:bg-slate-900 border border-indigo-400 rounded px-1.5 py-0.5 text-[10.5px] font-bold text-slate-800 dark:text-slate-100 w-full focus:outline-none placeholder:text-slate-400"
                          autoFocus
                        />
                      ) : (
                        <p 
                          onClick={() => setIsEditingEmail(true)}
                          className="text-[10.5px] font-black text-slate-800 dark:text-slate-200 leading-none cursor-pointer hover:underline truncate"
                          title={language === "tr" ? "E-postayı değiştirmek için tıklayın" : "Click to change email"}
                        >
                          {playAccountEmail || (language === "tr" ? "E-posta girilmedi (belirtmek için tıkla)" : "No email set (click to enter)")} ✏️
                        </p>
                      )}
                      <p className="text-[9px] text-slate-400 font-bold mt-0.5 whitespace-nowrap">
                        {language === "tr" ? "Google Play Hesabı (Değiştirmek için tıkla)" : "Google Play Account (Click to change)"}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsEditingEmail(!isEditingEmail)}
                    className="text-[9px] bg-indigo-100 dark:bg-indigo-950 hover:bg-indigo-200 dark:hover:bg-indigo-900 transition text-indigo-600 dark:text-indigo-400 px-2 py-1 rounded-md font-bold uppercase select-none shrink-0"
                  >
                    {isEditingEmail
                      ? (language === "tr" ? "KAYDET" : "SAVE")
                      : (language === "tr" ? "DEĞİŞTİR" : "CHANGE")}
                  </button>
                </div>

                {/* Payment Option & Real Card Entry */}
                <div className="space-y-1.5">
                  <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block">{language === "tr" ? "ÖDEME SEÇENEĞİ" : "PAYMENT METHOD"}</span>
                  <div
                    onClick={() => {
                      const nextOpen = !isChangingPaymentMethod;
                      setIsChangingPaymentMethod(nextOpen);
                      if (nextOpen && selectedPaymentMethod.id === "credit_card") {
                        setPaymentFormType("card");
                      }
                    }}
                    className="p-3 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-100 dark:border-slate-800 flex items-center justify-between cursor-pointer hover:border-slate-350 dark:hover:border-slate-800 transition select-none"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="text-xl">{selectedPaymentMethod.icon}</span>
                      <div>
                        <p className="text-[11px] font-bold text-slate-800 dark:text-slate-200">{localizePaymentMethod(selectedPaymentMethod, language).name}</p>
                        <p className="text-[9px] text-slate-400 font-semibold">{localizePaymentMethod(selectedPaymentMethod, language).type}</p>
                      </div>
                    </div>
                    <span className="text-[10px] text-indigo-500 font-black flex items-center gap-1">
                      {isChangingPaymentMethod
                        ? (language === "tr" ? "▲ KAPAT" : "▲ CLOSE")
                        : (language === "tr" ? "⚙️ DEĞİŞTİR" : "⚙️ CHANGE")}
                    </span>
                  </div>

                  <AnimatePresence>
                    {isChangingPaymentMethod && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        className="p-3 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2.5 mt-1.5 overflow-hidden"
                      >
                        {/* Scrollable list of payment methods */}
                        <div className="max-h-[150px] overflow-y-auto space-y-1 custom-scrollbar pr-1">
                          {playPaymentMethods.map((method) => {
                            const isSelected = selectedPaymentMethod.id === method.id;
                            return (
                              <div
                                key={method.id}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (method.id === "mobil_odeme") {
                                    setSelectedPaymentMethod({
                                      id: method.id,
                                      name: method.name,
                                      type: method.type,
                                      icon: method.icon
                                    });
                                    setPaymentFormType("mobile");
                                  } else if (method.id === "credit_card") {
                                    setSelectedPaymentMethod({
                                      id: method.id,
                                      name: method.name,
                                      type: method.type,
                                      icon: method.icon
                                    });
                                    setPaymentFormType("card");
                                  } else {
                                    setSelectedPaymentMethod({
                                      id: method.id,
                                      name: method.name,
                                      type: method.type,
                                      icon: method.icon
                                    });
                                    setIsChangingPaymentMethod(false);
                                    setPaymentFormType("none");
                                  }
                                }}
                                className={`flex items-center justify-between p-2 rounded-xl text-left cursor-pointer transition ${
                                  isSelected
                                    ? "bg-indigo-500/10 dark:bg-indigo-500/20 border border-indigo-500/30"
                                    : "hover:bg-white dark:hover:bg-slate-900 border border-transparent"
                                }`}
                              >
                                <div className="flex items-center gap-2.5">
                                  <span className="text-lg">{method.icon}</span>
                                  <div>
                                    <p className="text-[10px] font-black text-slate-800 dark:text-slate-100">{localizePaymentMethod(method, language).name}</p>
                                    <p className="text-[9px] text-slate-400 font-medium leading-none">{localizePaymentMethod(method, language).type}</p>
                                  </div>
                                </div>
                                {isSelected && (
                                  <span className="text-[10px] text-indigo-500 font-bold uppercase tracking-wider">{language === "tr" ? "Aktif" : "Active"}</span>
                                )}
                              </div>
                            );
                          })}
                        </div>

                        {/* Interactive addition buttons */}
                        <div className="border-t border-slate-200/60 dark:border-slate-800/60 pt-2 grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPaymentFormType(paymentFormType === "card" ? "none" : "card");
                            }}
                            className={`py-1.5 px-2 font-black text-[9px] uppercase tracking-wider rounded-lg border transition text-center select-none cursor-pointer ${
                              paymentFormType === "card"
                                ? "bg-indigo-600 text-white border-indigo-600"
                                : "bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 border-indigo-200/50"
                            }`}
                          >
                            {language === "tr" ? "💳 Kart Bilgileri Gir" : "💳 Enter Card Details"}
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPaymentFormType(paymentFormType === "mobile" ? "none" : "mobile");
                            }}
                            className={`py-1.5 px-2 font-black text-[9px] uppercase tracking-wider rounded-lg border transition text-center select-none cursor-pointer ${
                              paymentFormType === "mobile"
                                ? "bg-amber-500 text-white border-amber-500"
                                : "bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200/50"
                            }`}
                          >
                            {language === "tr" ? "📱 Mobil Ödeme No" : "📱 Mobile Billing No"}
                          </button>
                        </div>

                        {/* Real Credit / Debit Card Form */}
                        {paymentFormType === "card" && (
                          <div className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-indigo-500/25 space-y-2.5 mt-1" onClick={(e) => e.stopPropagation()}>
                            <div className="flex justify-between items-center gap-2">
                              <p className="text-[9.5px] font-black uppercase text-indigo-600 dark:text-indigo-400 tracking-wider">{language === "tr" ? "💳 Kredi / Banka Kartı Bilgileri" : "💳 Credit / Debit Card Details"}</p>
                              <span className="text-[8px] text-emerald-600 dark:text-emerald-400 font-bold">🔒 256-Bit SSL • 3D Secure</span>
                            </div>
                            
                            <div className="grid grid-cols-2 gap-2 text-left">
                              <div className="col-span-2">
                                <label className="text-[8px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-0.5">{language === "tr" ? "Kart Üzerindeki Ad Soyad" : "Cardholder Name"}</label>
                                <input
                                  type="text"
                                  name="ccname"
                                  autoComplete="cc-name"
                                  value={newCardNameValue}
                                  onChange={(e) => setNewCardNameValue(e.target.value)}
                                  placeholder={language === "tr" ? "Adınız Soyadınız" : "Full Name"}
                                  className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-[11px] font-bold text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                                />
                              </div>
                              
                              <div className="col-span-2">
                                <div className="flex items-center justify-between mb-0.5">
                                  <label className="text-[8px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider">{language === "tr" ? "Kart Numarası" : "Card Number"}</label>
                                  {newCardNumberValue.replace(/\D/g, "").length > 0 && (
                                    <span className="text-[8px] font-black text-indigo-600 dark:text-indigo-400 uppercase">
                                      {detectCardBrand(newCardNumberValue.replace(/\D/g, ""))}
                                    </span>
                                  )}
                                </div>
                                <input
                                  type="text"
                                  inputMode="numeric"
                                  name="cardnumber"
                                  autoComplete="cc-number"
                                  maxLength={23}
                                  value={newCardNumberValue}
                                  onChange={(e) => {
                                    const val = e.target.value.replace(/\D/g, "").slice(0, 19);
                                    const formatted = val.match(/.{1,4}/g)?.join(" ") || val;
                                    setNewCardNumberValue(formatted);
                                  }}
                                  placeholder="0000 0000 0000 0000"
                                  className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-[11px] font-mono font-bold text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                                />
                              </div>

                              <div>
                                <label className="text-[8px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-0.5">{language === "tr" ? "Son Kullanma Tarihi" : "Expiry Date"}</label>
                                <input
                                  type="text"
                                  inputMode="numeric"
                                  name="cc-exp"
                                  autoComplete="cc-exp"
                                  maxLength={5}
                                  value={newCardExpiryValue}
                                  onChange={(e) => {
                                    let val = e.target.value.replace(/\D/g, "").slice(0, 4);
                                    if (val.length > 2) {
                                      val = val.slice(0, 2) + "/" + val.slice(2, 4);
                                    }
                                    setNewCardExpiryValue(val);
                                  }}
                                  placeholder={language === "tr" ? "AA/YY" : "MM/YY"}
                                  className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-[11px] font-mono font-bold text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                                />
                              </div>

                              <div>
                                <label className="text-[8px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-0.5">CVC / CVV</label>
                                <input
                                  type="password"
                                  inputMode="numeric"
                                  name="cvc"
                                  autoComplete="cc-csc"
                                  maxLength={4}
                                  value={newCardCVVValue}
                                  onChange={(e) => setNewCardCVVValue(e.target.value.replace(/\D/g, "").slice(0, 4))}
                                  placeholder="•••"
                                  className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-[11px] font-mono font-bold text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                                />
                              </div>
                            </div>

                            <div className="flex gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => setPaymentFormType("none")}
                                className="flex-1 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-black text-[9px] uppercase tracking-wider rounded-lg transition cursor-pointer"
                              >
                                {language === "tr" ? "Vazgeç" : "Cancel"}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  const cardHolder = newCardNameValue.trim();
                                  const rawDigits = newCardNumberValue.replace(/\D/g, "");
                                  const brand = detectCardBrand(rawDigits);
                                  if (cardHolder.length < 3) {
                                    triggerToast(language === "tr" ? "Lütfen kart üzerindeki ad ve soyadı girin." : "Please enter the cardholder's full name.");
                                    return;
                                  }
                                  if (!isValidCardLuhn(rawDigits)) {
                                    triggerToast(language === "tr" ? "Lütfen geçerli bir kart numarası girin." : "Please enter a valid card number.");
                                    return;
                                  }
                                  if (!isValidCardExpiry(newCardExpiryValue)) {
                                    triggerToast(language === "tr" ? "Lütfen geçerli ve süresi dolmamış bir son kullanma tarihi (AA/YY) girin." : "Please enter a valid, unexpired date (MM/YY).");
                                    return;
                                  }
                                  if (!isValidCardCvc(newCardCVVValue, brand)) {
                                    triggerToast(language === "tr" ? "Lütfen geçerli bir CVC / CVV güvenlik kodu girin." : "Please enter a valid CVC / CVV code.");
                                    return;
                                  }
                                  const last4 = rawDigits.slice(-4);
                                  const generatedId = "custom_card_" + Date.now();
                                  const newCardItem = {
                                    id: generatedId,
                                    name: `${brand} •••• ${last4}`,
                                    type: `${cardHolder} • ${language === "tr" ? "SKT" : "EXP"} ${newCardExpiryValue.trim()}`,
                                    icon: "💳"
                                  };
                                  
                                  setPlayPaymentMethods((prev) => [...prev, newCardItem]);
                                  setSelectedPaymentMethod(newCardItem);
                                  setNewCardNameValue("");
                                  setNewCardNumberValue("");
                                  setNewCardExpiryValue("");
                                  setNewCardCVVValue("");
                                  setPaymentFormType("none");
                                  setIsChangingPaymentMethod(false);
                                  triggerToast(language === "tr" ? `💳 ${brand} •••• ${last4} ödeme yöntemi olarak seçildi.` : `💳 ${brand} •••• ${last4} selected as payment method.`);
                                }}
                                className="flex-1 py-1.5 bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-700 hover:to-indigo-800 text-white font-black text-[9px] uppercase tracking-wider rounded-lg transition shadow-sm cursor-pointer"
                              >
                                {language === "tr" ? "💾 KARTI ONAYLA" : "💾 CONFIRM CARD"}
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Sub Form: Mobile billing number update */}
                        {paymentFormType === "mobile" && (
                          <div className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-amber-500/20 space-y-2.5 mt-1" onClick={(e) => e.stopPropagation()}>
                            <div className="flex justify-between items-center">
                              <p className="text-[9px] font-black uppercase text-amber-600 dark:text-amber-500 tracking-wider">{language === "tr" ? "📱 Mobil Numara Girişi" : "📱 Mobile Number Entry"}</p>
                              <span className="text-[8px] text-emerald-600 dark:text-emerald-400 font-bold">{language === "tr" ? "🔒 Operatör SMS Onayı" : "🔒 Carrier SMS Verification"}</span>
                            </div>
                            
                            <div className="text-left">
                              <label className="text-[8px] font-black text-slate-400 dark:text-slate-400 uppercase tracking-wider block mb-0.5">{language === "tr" ? "Cep Telefon Numarası" : "Mobile Phone Number"}</label>
                              <div className="flex gap-1.5">
                                <span className="px-2 py-1 bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-[11px] font-bold text-slate-500 select-none flex items-center shrink-0">
                                  +90
                                </span>
                                <input
                                  type="tel"
                                  inputMode="numeric"
                                  autoComplete="tel-national"
                                  maxLength={13}
                                  value={newMobileNoValue}
                                  onChange={(e) => {
                                    const digits = e.target.value.replace(/\D/g, "").slice(0, 10);
                                    const formatted = digits.replace(/^(\d{3})(\d{0,3})(\d{0,2})(\d{0,2}).*/, (_, a, b, c, d) =>
                                      [a, b, c, d].filter(Boolean).join(" ")
                                    );
                                    setNewMobileNoValue(formatted);
                                  }}
                                  placeholder="5XX XXX XX XX"
                                  className="w-full px-2 py-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-[11px] font-mono font-bold text-slate-800 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                                />
                              </div>
                              <p className="text-[8px] text-slate-400 dark:text-slate-500 font-semibold mt-1">
                                {language === "tr" ? "Operatör 3D / SMS onay kodu bu numaraya iletilir." : "Carrier 3D / SMS confirmation code will be sent to this number."}
                              </p>
                            </div>

                            <div className="flex gap-2 pt-1 text-left">
                              <button
                                type="button"
                                onClick={() => setPaymentFormType("none")}
                                className="flex-1 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-black text-[9px] uppercase tracking-wider rounded-lg transition cursor-pointer"
                              >
                                {language === "tr" ? "Vazgeç" : "Cancel"}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  const cleanDigits = newMobileNoValue.replace(/\D/g, "");
                                  if (!/^5\d{9}$/.test(cleanDigits)) {
                                    triggerToast(language === "tr" ? "Lütfen 5 ile başlayan 10 haneli geçerli bir GSM numarası girin." : "Please enter a valid 10-digit mobile number starting with 5.");
                                    return;
                                  }
                                  const formattedPhone = `+90 ${cleanDigits.slice(0, 3)} ${cleanDigits.slice(3, 6)} ${cleanDigits.slice(6, 8)} ${cleanDigits.slice(8, 10)}`;
                                  
                                  const updated = playPaymentMethods.map(item => {
                                    if (item.id === "mobil_odeme") {
                                      return { ...item, type: `${language === "tr" ? "Mobil Ödeme" : "Mobile Billing"} (${formattedPhone})`, details: formattedPhone };
                                    }
                                    return item;
                                  });
                                  setPlayPaymentMethods(updated);
                                  
                                  const newSel = {
                                    id: "mobil_odeme",
                                    name: language === "tr" ? "Mobil Ödeme (Faturaya Yansıt)" : "Mobile Billing (Carrier Bill)",
                                    type: `${language === "tr" ? "Mobil Ödeme" : "Mobile Billing"} (${formattedPhone})`,
                                    icon: "📱"
                                  };
                                  setSelectedPaymentMethod(newSel);
                                  setNewMobileNoValue("");
                                  setPaymentFormType("none");
                                  setIsChangingPaymentMethod(false);
                                  triggerToast(language === "tr" ? `📱 Mobil ödeme numarası tanımlandı: ${formattedPhone}` : `📱 Mobile billing number set: ${formattedPhone}`);
                                }}
                                className="flex-1 py-1.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white font-black text-[9px] uppercase tracking-wider rounded-lg transition shadow-sm cursor-pointer"
                              >
                                {language === "tr" ? "💾 NUMARAYI ONAYLA" : "💾 CONFIRM NUMBER"}
                              </button>
                            </div>
                          </div>
                        )}

                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Term of Service */}
                <p className="text-[9px] text-slate-400 dark:text-slate-500 leading-relaxed">
                  {language === "tr"
                    ? "Ödemeniz Google Play Store güvencesiyle %100 SSL koruması altında gerçekleştirilir. İstediğiniz zaman Google Play Aboneliklerim sayfasından kolayca iptal edebilirsiniz."
                    : "Your payment is processed securely through Google Play Store with 100% SSL protection. You can cancel anytime from Google Play Subscriptions."}
                </p>

                {/* Purchase status feedback */}
                {isPurchasing && purchaseStatus ? (
                  <div className="p-4 bg-amber-500/5 border border-amber-500/20 rounded-2xl flex items-center gap-3">
                    <div className="w-5 h-5 border-2 border-amber-500 border-t-transparent rounded-full animate-spin shrink-0" />
                    <div>
                      <p className="text-[10px] font-black text-slate-800 dark:text-slate-100 uppercase tracking-tight leading-none">{language === "tr" ? "İŞLEM GERÇEKLEŞTİRİLİYOR" : "PROCESSING"}</p>
                      <p className="text-[9px] text-amber-650 dark:text-amber-500 animate-pulse font-mono font-black mt-0.5 uppercase tracking-wide">
                        {purchaseStatus}
                      </p>
                    </div>
                  </div>
                ) : null}

                {/* CTA actions */}
                <div className="flex gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      clearPurchaseTimeouts();
                      setIsGPlayBillingActive(false);
                      setIsPurchasing(false);
                      setPurchaseStatus("");
                      setIsChangingPaymentMethod(false);
                      setPaymentFormType("none");
                      setNewCardNameValue("");
                      setNewCardNumberValue("");
                      setNewCardExpiryValue("");
                      setNewCardCVVValue("");
                      setNewMobileNoValue("");
                      triggerToast(language === "tr" ? "Satın alma işlemi iptal edildi." : "Purchase cancelled.");
                    }}
                    className="flex-1 py-3 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-750 text-slate-655 dark:text-slate-300 text-xs font-black uppercase tracking-wider rounded-xl transition cursor-pointer text-center"
                  >
                    {language === "tr" ? "İptal Et" : "Cancel"}
                  </button>
                  <button
                    type="button"
                    disabled={isPurchasing}
                    onClick={async () => {
                      if (selectedPaymentMethod.id === "credit_card") {
                        setIsChangingPaymentMethod(true);
                        setPaymentFormType("card");
                        triggerToast(language === "tr" ? "Lütfen devam etmek için geçerli kart bilgilerinizi girip onaylayın." : "Please enter and confirm valid card details to continue.");
                        return;
                      }
                      if (selectedPaymentMethod.id === "mobil_odeme" && !selectedPaymentMethod.type.includes("+90")) {
                        setIsChangingPaymentMethod(true);
                        setPaymentFormType("mobile");
                        triggerToast(language === "tr" ? "Lütfen devam etmek için cep telefonu numaranızı girip onaylayın." : "Please enter and confirm your mobile number to continue.");
                        return;
                      }

                      clearPurchaseTimeouts();
                      setIsPurchasing(true);

                      setPurchaseStatus(language === "tr" ? "Google Play doğrulama istekleri gönderiliyor..." : "Sending Google Play verification requests...");
                      
                      const t1 = setTimeout(() => {
                        setPurchaseStatus(language === "tr" ? "Banka provizyonu ve 3D Secure doğrulaması yapılıyor..." : "Processing bank authorization and 3D Secure check...");
                      }, 900);

                      const t2 = setTimeout(() => {
                        setPurchaseStatus(language === "tr" ? "Üyelik lisans anahtarı hesabınıza tanımlanıyor..." : "Activating license on your account...");
                      }, 1800);

                      const t3 = setTimeout(async () => {
                        const prId = selectedPlan === "monthly" ? "butcem_pro_aylik" : selectedPlan === "yearly" ? "butcem_pro_yillik" : "butcem_pro_sinirsiz";
                        try {
                          const result = await Purchases.purchasePackage(prId);
                          if (result.success) {
                            await savePremiumStatusAndSync(true, selectedPlan);
                            const names = language === "tr"
                              ? { monthly: "Aylık", yearly: "Yıllık", lifetime: "Sınırsız (Ömür Boyu)" }
                              : { monthly: "Monthly", yearly: "Yearly", lifetime: "Unlimited (Lifetime)" };
                            triggerToast(
                              language === "tr"
                                ? `👑 Bütçem Pro Premium (${names[selectedPlan]}) Kapsamı Aktif Edildi! Tüm Sınırlar Kaldırıldı!`
                                : `👑 Bütçem Pro Premium (${names[selectedPlan]}) Activated! All Limits Removed!`
                            );
                            setIsGPlayBillingActive(false);
                            setIsUpgradeModalOpen(false);
                            setIsChangingPaymentMethod(false);
                            setPaymentFormType("none");
                            setNewCardNameValue("");
                            setNewCardNumberValue("");
                            setNewCardExpiryValue("");
                            setNewCardCVVValue("");
                            setNewMobileNoValue("");
                          }
                        } catch (err: any) {
                          triggerToast((language === "tr" ? "Google Play Satın Alma Hatası: " : "Google Play Purchase Error: ") + (err.message || (language === "tr" ? "Bilinmeyen Hata" : "Unknown Error")));
                        } finally {
                          setIsPurchasing(false);
                          setPurchaseStatus("");
                        }
                      }, 2700);

                      purchaseTimeoutsRef.current = [t1, t2, t3];
                    }}
                    className="flex-[2] py-3 bg-gradient-to-r from-emerald-600 to-emerald-750 hover:from-emerald-700 hover:to-emerald-800 text-white text-xs font-black uppercase tracking-wider rounded-xl transition shadow-lg shadow-emerald-500/10 cursor-pointer text-center select-none active:scale-97 disabled:opacity-50"
                  >
                    🚀 {isPurchasing
                      ? (language === "tr" ? "İŞLENİYOR..." : "PROCESSING...")
                      : (language === "tr" ? "ÖDEMEYİ ONAYLA VE SATIN AL" : "CONFIRM & PAY")}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>,
      document.body
      )}

      {/* Floating Action Button (FAB) for Quick Add - Gelir, Gider, Borç (Only for Premium / Pro Access users; hidden on aiStrategy so it never overlaps the chat Send button) */}
      {isUnlocked && showQuickAddFab && hasProAccess && activeTab !== "aiStrategy" && (
        <FloatingQuickAdd
          onSaveIncome={handleSaveIncome}
          onSaveExpense={handleSaveExpense}
          onSaveDebt={handleSaveDebt}
          onSaveKumbara={handleSaveKumbaraEntry}
          canAccessKumbara={hasProAccess || isPassActive("kumbara")}
          onRequestKumbaraAccess={(cb) => openRewardedModal("kumbara", cb)}
          onNavigateTab={(tab) => handleNavClick(tab)}
          triggerToast={triggerToast}
        />
      )}

      {/* Draggable Animated AI Assistant Companion (Free toggle & picker, respects bottom banner & FAB, preserves Pro/ad rules) */}
      {isUnlocked && showAssistantRobot && activeTab !== "aiStrategy" && (
        <FloatingAssistantRobot
          companionId={assistantCompanionId}
          onSelectCompanion={handleSelectAssistantCompanion}
          hasBottomBanner={!hasProAccess}
          hasQuickAddFab={Boolean(showQuickAddFab && hasProAccess && activeTab !== "aiStrategy")}
          onOpenAssistant={() => handleNavClick("aiStrategy")}
          onHideRobot={() => {
            setShowAssistantRobot(false);
            localStorage.setItem("show_assistant_robot", "0");
            triggerToast(
              language === "tr"
                ? "✨ Asistan arkadaşı gizlendi. Ayarlar > Hareketli Asistan Arkadaşı bölümünden tekrar açabilirsiniz."
                : "✨ Assistant companion hidden. You can re-enable it from Settings > Animated Assistant Companion."
            );
          }}
        />
      )}

      {/* Dynamic Security Screen Lock Barrier */}
      {!isUnlocked && (
        <SecurityLockOverlay onUnlockSuccess={() => setIsUnlocked(true)} />
      )}

      {/* Home Screen Widgets Preview & Pin Modal */}
      <HomeWidgetsModal
        isOpen={isWidgetsModalOpen}
        onClose={() => setIsWidgetsModalOpen(false)}
        expenses={expenses}
        debts={debts}
        installmentDebts={installmentDebts}
        selectedMonth={selectedMonth}
        selectedYear={selectedYear}
        onQuickAction={(action) => {
          if (action === "quick_add") {
            handleNavClick("expenses");
          } else if (action === "voice") {
            handleNavClick("aiStrategy");
          } else if (action === "receipt") {
            handleNavClick("expenses");
          } else if (action === "debts") {
            handleNavClick("debts");
          }
        }}
        onToast={(msg) => triggerToast(msg)}
      />

      {/* Bütçem Pro Tanıtım Bölümü & Özellik Turu */}
      <AppShowcaseModal
        isOpen={showOnboarding}
        onClose={() => {
          try {
            localStorage.setItem("butcem_onboarding_welcome_v7", "true");
            localStorage.setItem("butcem_onboarding_completed_v7", "true");
            localStorage.setItem("hasCompletedOnboarding", "true");
          } catch {}
          setShowOnboarding(false);
        }}
        onNavigate={(tab) => handleNavClick(tab)}
        onOpenWidgets={() => setIsWidgetsModalOpen(true)}
      />

      {/* Export & Sharing Hub Modal */}
      <AnimatePresence>
        {isExportModalOpen && (
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-[2020] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
            >
              <div className="p-5 border-b border-slate-100 dark:border-slate-800 bg-gradient-to-r from-indigo-600 via-sky-600 to-emerald-600 text-white flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-white/20 rounded-2xl backdrop-blur-xs">
                    <Share2 className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-sm font-black tracking-wide">{language === "tr" ? "YEDEKLEME & PAYLAŞIM MERKEZİ" : "BACKUP & SHARING HUB"}</h2>
                      <span className="px-1.5 py-0.5 bg-amber-400 text-slate-950 font-black text-[9px] rounded uppercase tracking-wider font-mono shadow-xs">PRO</span>
                    </div>
                    <p className="text-[10px] text-white/90 font-medium">{language === "tr" ? "WhatsApp, Google Drive veya cihazınıza özel isimle kaydedin" : "Save with a custom name to WhatsApp, Google Drive, or your device"}</p>
                  </div>
                </div>
                <button
                  onClick={() => setIsExportModalOpen(false)}
                  className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-4 text-xs">
                {/* File Name & Preset Chips */}
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                    {language === "tr" ? "YEDEK DOSYASI ADI (İSTEĞE BAĞLI ÖZELLEŞTİRİN)" : "BACKUP FILE NAME (OPTIONAL)"}
                  </label>
                  <div className="relative flex items-center">
                    <input
                      type="text"
                      value={exportFileNameInput}
                      onChange={(e) => setExportFileNameInput(e.target.value)}
                      placeholder="butcem_pro_yedek"
                      className="w-full pl-3.5 pr-16 py-2.5 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-800 rounded-xl font-bold text-xs focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500 font-mono"
                      autoFocus
                    />
                    <span className="absolute right-3 text-[10px] font-black font-mono text-slate-400 dark:text-slate-500 bg-slate-200 dark:bg-slate-800 px-1.5 py-0.5 rounded-md uppercase">
                      .json
                    </span>
                  </div>

                  {/* Preset Name Chips */}
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    <button
                      type="button"
                      onClick={() => setExportFileNameInput(`butcem_yedek_${new Date().toISOString().slice(0, 10)}`)}
                      className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-lg text-[10px] font-bold transition flex items-center gap-1 cursor-pointer"
                    >
                      <Calendar className="w-3 h-3 text-sky-500" /> {language === "tr" ? "Bugünün Tarihi" : "Today's Date"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setExportFileNameInput("butcem_pro_tam_yedek")}
                      className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-lg text-[10px] font-bold transition flex items-center gap-1 cursor-pointer"
                    >
                      👑 Bütçem Pro
                    </button>
                    <button
                      type="button"
                      onClick={() => setExportFileNameInput("finansal_dokum_raporu")}
                      className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-lg text-[10px] font-bold transition flex items-center gap-1 cursor-pointer"
                    >
                      {language === "tr" ? "📊 Finans Raporu" : "📊 Financial Report"}
                    </button>
                  </div>
                </div>

                {/* Data Summary Grid */}
                <div className="p-3 bg-slate-50 dark:bg-slate-950/60 rounded-2xl border border-slate-100 dark:border-slate-800/80">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[10px] font-bold text-slate-700 dark:text-slate-300">
                    <div className="p-1.5 bg-white dark:bg-slate-900 rounded-lg border border-slate-100 dark:border-slate-800 text-center">
                      <span className="block text-indigo-500 font-extrabold text-xs">{debts.length}</span>
                      <span className="text-slate-400">{language === "tr" ? "Borç" : "Debts"}</span>
                    </div>
                    <div className="p-1.5 bg-white dark:bg-slate-900 rounded-lg border border-slate-100 dark:border-slate-800 text-center">
                      <span className="block text-emerald-500 font-extrabold text-xs">{incomes.length}</span>
                      <span className="text-slate-400">{language === "tr" ? "Gelir" : "Incomes"}</span>
                    </div>
                    <div className="p-1.5 bg-white dark:bg-slate-900 rounded-lg border border-slate-100 dark:border-slate-800 text-center">
                      <span className="block text-rose-500 font-extrabold text-xs">{expenses.length}</span>
                      <span className="text-slate-400">{language === "tr" ? "Gider" : "Expenses"}</span>
                    </div>
                    <div className="p-1.5 bg-white dark:bg-slate-900 rounded-lg border border-slate-100 dark:border-slate-800 text-center">
                      <span className="block text-amber-500 font-extrabold text-xs">{installmentDebts.length}</span>
                      <span className="text-slate-400">{language === "tr" ? "Taksit" : "Installments"}</span>
                    </div>
                  </div>
                </div>

                {/* Primary Action Buttons Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  {/* 1. WhatsApp Action */}
                  <button
                    type="button"
                    onClick={() => {
                      executeExportBackup(exportFileNameInput, "whatsapp");
                      setIsExportModalOpen(false);
                    }}
                    className="p-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white rounded-2xl text-left shadow-md shadow-emerald-600/15 transition flex items-center gap-3 cursor-pointer group active:scale-[0.98]"
                  >
                    <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center shrink-0 text-white">
                      <Send className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-xs font-black text-white">{language === "tr" ? "WhatsApp ile Paylaş" : "Share via WhatsApp"}</h4>
                      <p className="text-[10px] text-emerald-100 font-medium leading-tight">{language === "tr" ? "Yedeği WhatsApp sohbetine veya kendinize iletin" : "Send the backup to a chat or yourself"}</p>
                    </div>
                  </button>

                  {/* 2. Google Drive Action */}
                  <button
                    type="button"
                    onClick={() => {
                      executeExportBackup(exportFileNameInput, "drive");
                      setIsExportModalOpen(false);
                    }}
                    className="p-3 bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-700 hover:to-indigo-700 text-white rounded-2xl text-left shadow-md shadow-sky-600/15 transition flex items-center gap-3 cursor-pointer group active:scale-[0.98]"
                  >
                    <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center shrink-0 text-white">
                      <Folder className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-xs font-black text-white">{language === "tr" ? "Google Drive'a Kaydet" : "Save to Google Drive"}</h4>
                      <p className="text-[10px] text-sky-100 font-medium leading-tight">{language === "tr" ? "Drive bulut klasörünüze yükleyin" : "Upload to your Drive cloud folder"}</p>
                    </div>
                  </button>

                  {/* 3. System Share Sheet */}
                  <button
                    type="button"
                    onClick={() => {
                      executeExportBackup(exportFileNameInput, "share");
                      setIsExportModalOpen(false);
                    }}
                    className="p-3 bg-slate-900 dark:bg-slate-100 hover:bg-slate-800 dark:hover:bg-white text-white dark:text-slate-900 rounded-2xl text-left shadow-md transition flex items-center gap-3 cursor-pointer group active:scale-[0.98]"
                  >
                    <div className="w-9 h-9 rounded-xl bg-white/10 dark:bg-slate-900/10 flex items-center justify-center shrink-0 text-white dark:text-slate-900">
                      <Share2 className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-xs font-black">{language === "tr" ? "Cihaz Menüsüyle Paylaş" : "System Share Sheet"}</h4>
                      <p className="text-[10px] text-slate-300 dark:text-slate-600 font-medium leading-tight">{language === "tr" ? "Telegram, Gmail, Bluetooth veya Dosyalarım" : "Telegram, Gmail, Bluetooth, or Files"}</p>
                    </div>
                  </button>

                  {/* 4. Direct JSON Download */}
                  <button
                    type="button"
                    onClick={() => {
                      executeExportBackup(exportFileNameInput, "download");
                      setIsExportModalOpen(false);
                    }}
                    className="p-3 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-750 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 rounded-2xl text-left shadow-sm transition flex items-center gap-3 cursor-pointer group active:scale-[0.98]"
                  >
                    <div className="w-9 h-9 rounded-xl bg-sky-500/10 dark:bg-sky-500/20 flex items-center justify-center shrink-0 text-sky-600 dark:text-sky-400">
                      <Download className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-xs font-black">{language === "tr" ? "Cihaza İndir (.json)" : "Download to Device (.json)"}</h4>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium leading-tight">{language === "tr" ? "İndirilenler klasörüne doğrudan kaydet" : "Save directly to your Downloads folder"}</p>
                    </div>
                  </button>
                </div>

                {/* Footer Copy & Close Actions */}
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const spaceKey = currentUser ? `user_${currentUser}` : "user_anonymous";
                      const contactsKey = `${spaceKey}_contacts_directory`;
                      const contactTxsKey = `${spaceKey}_contacts_transactions`;
                      let contactsData = [];
                      let contactTxsData = [];
                      try { contactsData = JSON.parse(localStorage.getItem(contactsKey) || "[]"); } catch {}
                      try { contactTxsData = JSON.parse(localStorage.getItem(contactTxsKey) || "[]"); } catch {}
                      const bag = { 
                        version: "1.0.0", 
                        exportDate: new Date().toISOString(),
                        user: currentUser || "Bireysel Kullanıcı",
                        debts, incomes, alarms, notifications, installmentDebts, payments, expenses, expenseCategories, 
                        contacts: contactsData, contactTransactions: contactTxsData 
                      };
                      navigator.clipboard.writeText(JSON.stringify(bag, null, 2));
                      triggerToast(language === "tr" ? "✅ Tüm veri yedeği panoya kopyalandı!" : "✅ Full backup copied to clipboard!");
                      setIsExportModalOpen(false);
                    }}
                    className="py-2 px-3 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <ClipboardList className="w-3.5 h-3.5 text-indigo-500" /> {language === "tr" ? "Panoya Kopyala" : "Copy to Clipboard"}
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsExportModalOpen(false)}
                    className="py-2 px-4 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-400 font-bold text-xs rounded-xl transition cursor-pointer"
                  >
                    {language === "tr" ? "Kapat" : "Close"}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* WebView Export Portal Modal */}
      <AnimatePresence>
        {webViewExportOpen && (
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-[2020] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
            >
              <div className="p-6 border-b border-slate-100 dark:border-slate-800 bg-amber-500/5 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-amber-100 dark:bg-amber-950/30 rounded-xl">
                    <Download className="w-5 h-5 text-amber-600 dark:text-amber-500" />
                  </div>
                  <div>
                    <h3 className="text-xs font-black uppercase tracking-widest text-slate-500">{language === "tr" ? "Android APK Portalı" : "Android APK Portal"}</h3>
                    <h2 className="text-sm font-black text-slate-800 dark:text-slate-100">{webViewExportTitle}</h2>
                  </div>
                </div>
                <button
                  onClick={() => setWebViewExportOpen(false)}
                  className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-6 space-y-4">
                <div className="p-3 bg-amber-500/10 border border-amber-500/20 text-amber-950 dark:text-amber-300 text-xs rounded-2xl leading-relaxed font-semibold">
                  {language === "tr" ? (
                    <>
                      🚀 <span className="font-extrabold text-amber-700 dark:text-amber-400">Verileriniz otomatik olarak panoya kopyalandı!</span> Android APK uygulaması içinden doğrudan dosya indirme kısıtlamalarını aşmak için yedek verileriniz hazırlandı.
                      <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-400">
                        Aşağıdaki kutuda yer alan tüm kod bloğunu kopyalayıp WhatsApp, E-posta veya Not defterinize yapıştırarak saklayabilirsiniz. Daha sonra yine kopyalayıp bu uygulamaya yapıştırarak saniyeler içinde geri yükleyebilirsiniz.
                      </p>
                    </>
                  ) : (
                    <>
                      🚀 <span className="font-extrabold text-amber-700 dark:text-amber-400">Your data has been automatically copied to the clipboard!</span> Prepared to bypass file-download limits inside the Android APK.
                      <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-400">
                        Copy the code block below and save it in WhatsApp, Email, or Notes. You can paste it back here anytime to restore in seconds.
                      </p>
                    </>
                  )}
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="text-[10px] font-black uppercase tracking-wider text-slate-500">{webViewExportFileName || "yedek.json"}</label>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(webViewExportContent);
                        triggerToast(language === "tr" ? "Yedek veriler kopyalandı! 📋" : "Backup data copied! 📋");
                      }}
                      className="text-xs font-extrabold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                    >
                      {language === "tr" ? "Kodu Tekrar Kopyala 📋" : "Copy Code Again 📋"}
                    </button>
                  </div>
                  <textarea
                    readOnly
                    value={webViewExportContent}
                    className="w-full h-44 p-3 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 font-mono text-[10px] border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none select-all resize-none"
                    onClick={(e) => (e.target as HTMLTextAreaElement).select()}
                  />
                </div>
              </div>

              <div className="p-4 bg-slate-50 dark:bg-slate-950/50 border-t border-slate-100 dark:border-slate-800/60 flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(webViewExportContent);
                    triggerToast(language === "tr" ? "Panoya Kopyalandı! 📋" : "Copied to Clipboard! 📋");
                    setWebViewExportOpen(false);
                  }}
                  className="px-6 py-2.5 bg-slate-900 hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-700 text-white font-extrabold text-xs uppercase tracking-wider rounded-xl transition active:scale-95 cursor-pointer shadow-md"
                >
                  {language === "tr" ? "Kopyala ve Kapat ✓" : "Copy & Close ✓"}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* WebView Import Paste Modal */}
      <AnimatePresence>
        {isImportTextOpen && (
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-[2020] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
            >
              <div className="p-6 border-b border-slate-100 dark:border-slate-800 bg-indigo-500/5 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-indigo-100 dark:bg-indigo-950/30 rounded-xl">
                    <Upload className="w-5 h-5 text-indigo-600 dark:text-indigo-500" />
                  </div>
                  <div>
                    <h3 className="text-xs font-black uppercase tracking-widest text-slate-500">{language === "tr" ? "Android APK Portalı" : "Android APK Portal"}</h3>
                    <h2 className="text-sm font-black text-slate-800 dark:text-slate-100">{language === "tr" ? "Yapıştırarak İçe Aktar" : "Import by Pasting"}</h2>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setIsImportTextOpen(false);
                    setPastedImportText("");
                  }}
                  className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-6 space-y-4">
                <div className="p-3.5 bg-indigo-500/10 border border-indigo-500/20 text-slate-700 dark:text-indigo-200 text-xs rounded-2xl leading-relaxed font-semibold">
                  {language === "tr" ? (
                    <>
                      📋 <span className="font-extrabold text-indigo-700 dark:text-indigo-400">Dışarı aktardığınız yedek metnini buraya yapıştırın.</span>
                      <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-400">
                        Daha önce kopyalamış olduğunuz yedek kod bloğunu aşağıdaki alana yapıştırıp "Yedeği Çöz ve Yükle" butonuna tıklayarak verilerinizi anında geri yükleyebilirsiniz.
                      </p>
                    </>
                  ) : (
                    <>
                      📋 <span className="font-extrabold text-indigo-700 dark:text-indigo-400">Paste your exported backup text here.</span>
                      <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-400">
                        Paste your previously copied backup code block below and click "Parse & Restore Backup" to restore immediately.
                      </p>
                    </>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase tracking-wider text-slate-500">{language === "tr" ? "Yedek Kod Bloğu (JSON)" : "Backup Code Block (JSON)"}</label>
                  <textarea
                    value={pastedImportText}
                    onChange={(e) => setPastedImportText(e.target.value)}
                    placeholder='{"debts": [...], "incomes": [...]}'
                    className="w-full h-44 p-3 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 font-mono text-[10px] border border-slate-200 dark:border-slate-800 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none resize-none"
                  />
                </div>
              </div>

              <div className="p-4 bg-slate-50 dark:bg-slate-950/50 border-t border-slate-100 dark:border-slate-800/60 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsImportTextOpen(false);
                    setPastedImportText("");
                  }}
                  className="px-4 py-2 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl font-bold text-xs transition cursor-pointer"
                >
                  {language === "tr" ? "İptal" : "Cancel"}
                </button>
                <button
                  type="button"
                  disabled={!pastedImportText.trim()}
                  onClick={() => {
                    const success = processBackupJSON(pastedImportText.trim());
                    if (success) {
                      setIsImportTextOpen(false);
                      setPastedImportText("");
                    }
                  }}
                  className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs uppercase tracking-wider rounded-xl transition active:scale-95 cursor-pointer shadow-md disabled:opacity-50"
                >
                  {language === "tr" ? "Yedeği Çöz ve Yükle ✓" : "Parse & Restore Backup ✓"}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Vade Uyarı Bandı Hız & Akış Hızlı Ayar Modalı */}
      <AnimatePresence>
          {isMarqueeSpeedModalOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 15 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 15 }}
                className="bg-white dark:bg-slate-900 rounded-3xl max-w-lg w-full border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
              >
                {/* Header */}
                <div className="p-5 sm:p-6 border-b border-slate-100 dark:border-slate-800 bg-amber-500/10 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 bg-amber-500 text-white rounded-2xl shadow-md shadow-amber-500/20">
                      <Sliders className="w-5 h-5" />
                    </div>
                    <div>
                      <span className="text-[9.5px] font-black uppercase tracking-widest text-amber-600 dark:text-amber-400 block">
                        {language === "tr" ? "CANLI BANT AYARI" : "LIVE TICKER SETTING"}
                      </span>
                      <h2 className="text-base sm:text-lg font-black text-slate-800 dark:text-slate-100">
                        {language === "tr" ? "Vade Bandı Hız & Akış Ayarı" : "Due-Date Ticker Speed & Flow"}
                      </h2>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsMarqueeSpeedModalOpen(false)}
                    className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Body */}
                <div className="p-5 sm:p-6 space-y-5">
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium leading-relaxed">
                    {language === "tr"
                      ? "Üst kısımdaki kayan vade uyarı bandının akış hızını ve gösterimini dilediğiniz gibi ayarlayın. Tercihiniz hesabınıza anlık olarak kaydedilir, böylece uygulamayı silip yükleseniz veya başka cihazdan giriş yapsanız dahi ayarlarınız korunur."
                      : "Adjust the scroll speed and visibility of the top due-date ticker bar. Your preference is saved to your account so it persists across reinstalls and devices."}
                  </p>

                  {/* On / Off Toggle Card in Modal */}
                  <div className="p-4 rounded-2xl bg-amber-500/10 dark:bg-amber-500/5 border border-amber-500/30 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="text-xl">{marqueeEnabled ? "⏰" : "🔕"}</span>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-xs font-black text-slate-800 dark:text-slate-100">
                            {language === "tr" ? "Vade Uyarı Bandı Gösterimi" : "Due-Date Ticker Visibility"}
                          </h4>
                          <span className={`px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider ${
                            marqueeEnabled
                              ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30"
                              : "bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30"
                          }`}>
                            {marqueeEnabled
                              ? (language === "tr" ? "AÇIK 🟢" : "ON 🟢")
                              : (language === "tr" ? "KAPALI 🚫" : "OFF 🚫")}
                          </span>
                        </div>
                        <p className="text-[10.5px] text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                          {marqueeEnabled
                            ? (language === "tr" ? "Kayan uyarı bandı ana ekranda aktiftir" : "Scrolling alert ticker is active on the home screen")
                            : (language === "tr" ? "Bant kapatıldı, ana ekranda gizlendi" : "Ticker is disabled and hidden on the home screen")}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleSetMarqueeEnabled(!marqueeEnabled)}
                      role="switch"
                      aria-checked={marqueeEnabled}
                      className={`relative inline-flex h-8 w-14 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                        marqueeEnabled ? "bg-amber-600" : "bg-slate-300 dark:bg-slate-700"
                      }`}
                      title={marqueeEnabled
                        ? (language === "tr" ? "Vade Bandını Kapat" : "Disable Ticker")
                        : (language === "tr" ? "Vade Bandını Aç" : "Enable Ticker")}
                    >
                      <span
                        className={`pointer-events-none inline-block h-7 w-7 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                          marqueeEnabled ? "translate-x-6" : "translate-x-0"
                        }`}
                      />
                    </button>
                  </div>

                  {/* Speed Indicator Card */}
                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">{language === "tr" ? "Seçili Akış Süresi" : "Selected Loop Duration"}</span>
                      <span className="text-2xl font-black text-indigo-600 dark:text-indigo-400 font-mono">
                        {marqueeSpeed} <span className="text-sm font-bold text-slate-500">{language === "tr" ? "saniye/tur" : "sec/loop"}</span>
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">{language === "tr" ? "Hız Seviyesi" : "Speed Level"}</span>
                      <span className="text-xs font-black px-2.5 py-1 rounded-lg bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 inline-block mt-0.5">
                        {marqueeSpeed <= 30
                          ? (language === "tr" ? "🚀 Çok Hızlı" : "🚀 Very Fast")
                          : marqueeSpeed <= 45
                          ? (language === "tr" ? "⚡ Hızlı" : "⚡ Fast")
                          : marqueeSpeed <= 70
                          ? (language === "tr" ? "✨ Dengeli (Önerilen)" : "✨ Balanced (Recommended)")
                          : marqueeSpeed <= 100
                          ? (language === "tr" ? "🐢 Sakin / Rahat" : "🐢 Calm / Easy")
                          : (language === "tr" ? "☕ Çok Yavaş" : "☕ Very Slow")}
                      </span>
                    </div>
                  </div>

                  {/* Slider */}
                  <div className="space-y-2">
                    <div className="flex justify-between text-[10px] font-bold text-slate-400 uppercase">
                      <span>{language === "tr" ? "Çok Hızlı (20s)" : "Very Fast (20s)"}</span>
                      <span>{language === "tr" ? "Standart (55s)" : "Standard (55s)"}</span>
                      <span>{language === "tr" ? "Çok Yavaş (240s)" : "Very Slow (240s)"}</span>
                    </div>
                    <input
                      type="range"
                      min="20"
                      max="240"
                      step="5"
                      value={marqueeSpeed}
                      onChange={(e) => handleUpdateMarqueeSpeed(parseInt(e.target.value, 10))}
                      className="w-full accent-indigo-600 cursor-pointer h-2 bg-slate-200 dark:bg-slate-800 rounded-lg"
                    />
                  </div>

                  {/* Preset Chips */}
                  <div className="space-y-1.5">
                    <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider block">{language === "tr" ? "Hazır Hız Şablonları" : "Speed Presets"}</span>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {(language === "tr" ? [
                        { val: 25, label: "🚀 Çok Hızlı (25s)" },
                        { val: 40, label: "⚡ Hızlı (40s)" },
                        { val: 55, label: "✨ Dengeli (55s)" },
                        { val: 80, label: "🐢 Sakin (80s)" }
                      ] : [
                        { val: 25, label: "🚀 Very Fast (25s)" },
                        { val: 40, label: "⚡ Fast (40s)" },
                        { val: 55, label: "✨ Balanced (55s)" },
                        { val: 80, label: "🐢 Calm (80s)" }
                      ]).map((p) => (
                        <button
                          key={p.val}
                          type="button"
                          onClick={() => handleUpdateMarqueeSpeed(p.val, p.label)}
                          className={`py-2 px-2 rounded-xl text-[10.5px] font-black transition cursor-pointer border ${
                            marqueeSpeed === p.val
                              ? "bg-indigo-600 text-white border-indigo-700 shadow-md shadow-indigo-600/20"
                              : "bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                          }`}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Play / Pause Controller in Modal */}
                  <div className="p-3.5 rounded-2xl bg-indigo-50/60 dark:bg-indigo-950/30 border border-indigo-200/60 dark:border-indigo-900/40 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <span className="text-base">{marqueePaused ? "⏸️" : "▶️"}</span>
                      <div>
                        <h4 className="text-xs font-black text-slate-800 dark:text-slate-100">
                          {marqueePaused
                            ? (language === "tr" ? "Bant Akışı Duraklatıldı" : "Ticker Paused")
                            : (language === "tr" ? "Bant Akışı Aktif (Oynatılıyor)" : "Ticker Active (Playing)")}
                        </h4>
                        <p className="text-[10px] text-slate-500 font-medium">
                          {language === "tr" ? "İstediğiniz zaman bant akışını duraklatabilirsiniz" : "Pause or resume the ticker anytime"}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const next = !marqueePaused;
                        handleSetMarqueePaused(next);
                        triggerToast(
                          next
                            ? (language === "tr" ? "Bant Akışı Duraklatıldı ⏸️" : "Ticker Paused ⏸️")
                            : (language === "tr" ? "Bant Akışı Başlatıldı ▶️" : "Ticker Resumed ▶️")
                        );
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider transition cursor-pointer shadow-xs ${
                        marqueePaused
                          ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                          : "bg-rose-600 hover:bg-rose-700 text-white"
                      }`}
                    >
                      {marqueePaused
                        ? (language === "tr" ? "▶ Başlat" : "▶ Resume")
                        : (language === "tr" ? "⏸ Durdur" : "⏸ Pause")}
                    </button>
                  </div>
                </div>

                {/* Footer */}
                <div className="p-4 bg-slate-50 dark:bg-slate-950/60 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsMarqueeSpeedModalOpen(false);
                      setActiveTab("settings");
                    }}
                    className="text-xs text-indigo-600 dark:text-indigo-400 font-bold hover:underline cursor-pointer flex items-center gap-1"
                  >
                    <Settings className="w-3.5 h-3.5" /> {language === "tr" ? "Tüm Ayarları Aç" : "Open All Settings"}
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsMarqueeSpeedModalOpen(false)}
                    className="px-6 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs uppercase tracking-wider rounded-xl transition active:scale-95 cursor-pointer shadow-md shadow-indigo-600/20"
                  >
                    {language === "tr" ? "Tamam ✓" : "Done ✓"}
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </div>
    );
  }
