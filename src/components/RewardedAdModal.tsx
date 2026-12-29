/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import {
  PlayCircle,
  Clock,
  CheckCircle2,
  X,
  Volume2,
  VolumeX,
  Download,
  Upload,
  BrainCircuit,
  Gift,
  Zap,
  ShieldCheck,
  FileSpreadsheet,
  Film,
  Award,
  Play,
  Sparkles,
  Activity,
  AlertCircle,
  Vault,
  RefreshCw
} from "lucide-react";
import { Capacitor } from "@capacitor/core";
import {
  grant24HourPass,
  getRemainingPassTimeFormatted,
  RewardedFeatureType,
  showNativeRewardedAd,
  isUserAdFree
} from "../utils/rewardedAdService";
import { useLanguage } from "../context/LanguageContext";

interface RewardedAdModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetFeature?: RewardedFeatureType;
  onRewardGranted?: () => void;
  onUpgradeClick?: () => void;
  isPremium?: boolean;
}

// Self-contained web preview rewarded spot duration & slides (APK always uses real native AdMob SDK)
const WEB_PREVIEW_DURATION_SEC = 15;

interface PreviewSlide {
  badge: string;
  title: string;
  desc: string;
  accent: string;
  icon: React.ElementType;
}

const WEB_PREVIEW_SLIDES: PreviewSlide[] = [
  {
    badge: "BÜTÇEM PRO",
    title: "Borçlarınızı ve Taksitlerinizi Tek Ekranda Yönetin",
    desc: "Yaklaşan ve gecikmiş vadeleri otomatik takip edin, ödeme planınızı kolayca dengeleyin.",
    accent: "from-emerald-500/25 via-teal-500/15 to-transparent border-emerald-400/35",
    icon: ShieldCheck
  },
  {
    badge: "CANLI PİYASA",
    title: "Döviz, Altın, BIST ve Kripto Portföy Takibi",
    desc: "Alım-satım kayıtlarınıza göre ortalama maliyet ve güncel kâr/zarar hesabını anında görün.",
    accent: "from-amber-500/25 via-orange-500/15 to-transparent border-amber-400/35",
    icon: Activity
  },
  {
    badge: "BÜTÇEM PRO ASİSTAN",
    title: "Kişisel Finans Koçunuz Yanınızda",
    desc: "Gelir, gider ve borç verilerinize bağlı kalarak birebir sorularınıza doğal yanıtlar alın.",
    accent: "from-teal-500/25 via-cyan-500/15 to-transparent border-teal-400/35",
    icon: Sparkles
  }
];

function formatSecondsMMSS(sec: number): string {
  const safe = Math.max(0, Math.ceil(Number.isFinite(sec) ? sec : 0));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export const RewardedAdModal: React.FC<RewardedAdModalProps> = ({
  isOpen,
  onClose,
  targetFeature = "any",
  onRewardGranted,
  onUpgradeClick,
  isPremium
}) => {
  const { language } = useLanguage();
  const isEn = language === "en";
  const previewSlides: PreviewSlide[] = isEn
    ? [
        {
          badge: "BÜTÇEM PRO",
          title: "Manage Your Debts and Installments in One Screen",
          desc: "Automatically track upcoming and overdue due dates and balance your payment plan effortlessly.",
          accent: "from-emerald-500/25 via-teal-500/15 to-transparent border-emerald-400/35",
          icon: ShieldCheck
        },
        {
          badge: "LIVE MARKETS",
          title: "FX, Gold, BIST & Crypto Portfolio Tracking",
          desc: "Instantly view average cost and live profit/loss calculated from your buy/sell records.",
          accent: "from-amber-500/25 via-orange-500/15 to-transparent border-amber-400/35",
          icon: Activity
        },
        {
          badge: "BÜTÇEM PRO ASSISTANT",
          title: "Your Personal Finance Coach by Your Side",
          desc: "Get natural, data-backed answers grounded in your income, expenses, and debts.",
          accent: "from-teal-500/25 via-cyan-500/15 to-transparent border-teal-400/35",
          icon: Sparkles
        }
      ]
    : WEB_PREVIEW_SLIDES;

  const [isPlayingAd, setIsPlayingAd] = useState(false);
  const [isNativeAdLoading, setIsNativeAdLoading] = useState(false);
  const [adFeedbackMessage, setAdFeedbackMessage] = useState<string | null>(null);
  const [adErrorMessage, setAdErrorMessage] = useState<string | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
  const [adFinished, setAdFinished] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [isVideoPaused, setIsVideoPaused] = useState(false);
  const [videoProgress, setVideoProgress] = useState(0);
  const [activePassTime, setActivePassTime] = useState<string | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);

  const previewTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const prevOpenRef = useRef(false);
  const rewardClaimedRef = useRef(false);
  const rewardVerifiedRef = useRef(false);
  const isMountedRef = useRef(true);

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const onRewardGrantedRef = useRef(onRewardGranted);
  onRewardGrantedRef.current = onRewardGranted;

  const effectiveIsPremium = Boolean(isPremium || isUserAdFree());

  const stopPreviewTimer = () => {
    if (previewTimerRef.current) {
      clearInterval(previewTimerRef.current);
      previewTimerRef.current = null;
    }
  };

  // Premium / active 7-day trial users NEVER see rewarded ads
  useEffect(() => {
    if (isOpen && effectiveIsPremium && !rewardClaimedRef.current) {
      rewardClaimedRef.current = true;
      onCloseRef.current();
      if (onRewardGrantedRef.current) {
        onRewardGrantedRef.current();
      }
    }
  }, [isOpen, effectiveIsPremium]);

  // Reset state whenever the modal transitions from closed to open
  useEffect(() => {
    if (isOpen && !effectiveIsPremium && !prevOpenRef.current) {
      rewardClaimedRef.current = false;
      rewardVerifiedRef.current = false;
      stopPreviewTimer();
      setIsPlayingAd(false);
      setIsNativeAdLoading(false);
      setAdFeedbackMessage(null);
      setAdErrorMessage(null);
      setRemainingSeconds(null);
      setAdFinished(false);
      setVideoProgress(0);
      setElapsedMs(0);
      setIsVideoPaused(false);
      setActivePassTime(getRemainingPassTimeFormatted(targetFeature));
    } else if (!isOpen && prevOpenRef.current) {
      stopPreviewTimer();
      setIsPlayingAd(false);
      setIsNativeAdLoading(false);
      setAdFeedbackMessage(null);
      setAdErrorMessage(null);
      setElapsedMs(0);
      rewardVerifiedRef.current = false;
    }
    prevOpenRef.current = isOpen;
  }, [isOpen, targetFeature, effectiveIsPremium]);

  // Clean up timers on unmount
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      stopPreviewTimer();
    };
  }, []);

  // Drive self-contained web preview rewarded countdown (pausable, never fails with 403)
  useEffect(() => {
    if (!isPlayingAd || adFinished || isVideoPaused) {
      stopPreviewTimer();
      return;
    }

    const totalMs = WEB_PREVIEW_DURATION_SEC * 1000;
    const tickMs = 100;

    previewTimerRef.current = setInterval(() => {
      setElapsedMs((prev) => {
        const next = Math.min(totalMs, prev + tickMs);
        const pct = (next / totalMs) * 100;
        const remSec = Math.max(0, (totalMs - next) / 1000);
        setVideoProgress(pct);
        setRemainingSeconds(remSec);
        if (next >= totalMs) {
          stopPreviewTimer();
          rewardVerifiedRef.current = true;
          setAdFinished(true);
        }
        return next;
      });
    }, tickMs);

    return () => stopPreviewTimer();
  }, [isPlayingAd, adFinished, isVideoPaused]);

  // Close web preview player early WITHOUT granting reward
  const handleCloseWebVideoEarly = () => {
    stopPreviewTimer();
    setIsPlayingAd(false);
    setAdFinished(false);
    setVideoProgress(0);
    setElapsedMs(0);
    setRemainingSeconds(null);
    setIsVideoPaused(false);
    rewardVerifiedRef.current = false;
    setAdErrorMessage(
      isEn
        ? "The feature was not unlocked because the video was not watched to the end. Complete the rewarded video to unlock it."
        : "Video sonuna kadar izlenmediği için özellik açılmadı. Kilidi açmak için ödüllü videoyu tamamlayın."
    );
  };

  // Web-only self-contained preview rewarded spot (no dead external MP4 URLs!)
  const startWebRewardedVideo = () => {
    stopPreviewTimer();
    setAdErrorMessage(null);
    setIsPlayingAd(true);
    setElapsedMs(0);
    setRemainingSeconds(WEB_PREVIEW_DURATION_SEC);
    setAdFinished(false);
    setVideoProgress(0);
    setIsVideoPaused(false);
    rewardVerifiedRef.current = false;
  };

  // Main Action: Strictly use Native AdMob Rewarded Video on Android/iOS (NO interstitial / NO short timer fallback)
  const handleStartWatchVideo = async (e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (isNativeAdLoading || rewardClaimedRef.current) return;

    setAdErrorMessage(null);
    rewardVerifiedRef.current = false;

    // 1. CAPACITOR ANDROID/IOS NATIVE ADMOB REWARDED VIDEO FLOW
    if (Capacitor.isNativePlatform()) {
      setIsNativeAdLoading(true);
      setAdFeedbackMessage(isEn ? "Loading rewarded video ad..." : "Ödüllü video reklam yükleniyor...");

      try {
        const result = await showNativeRewardedAd({
          onRewarded: () => {
            console.log("[RewardedAdModal] Native AdMob reward confirmed by SDK!");
            rewardVerifiedRef.current = true;
            if (isMountedRef.current) {
              setIsNativeAdLoading(false);
              setAdFeedbackMessage(null);
              setAdErrorMessage(null);
            }
            handleClaimReward();
          },
          onNotRewarded: () => {
            console.log("[RewardedAdModal] Native AdMob video closed before reward earned.");
            rewardVerifiedRef.current = false;
            if (isMountedRef.current) {
              setIsNativeAdLoading(false);
              setAdFeedbackMessage(null);
              setAdErrorMessage(
                isEn
                  ? "The feature was not unlocked because the ad video was not watched to the end. Complete the rewarded video to unlock it."
                  : "Reklam videosu sonuna kadar izlenmediği için özellik açılmadı. Kilidi açmak için ödüllü videoyu tamamlayın."
              );
            }
          },
          onDismissed: () => {
            console.log("[RewardedAdModal] Native AdMob ad dismissed.");
            if (isMountedRef.current) {
              setIsNativeAdLoading(false);
              setAdFeedbackMessage(null);
            }
          },
          onError: (err) => {
            console.warn("[RewardedAdModal] Native AdMob rewarded video failed:", err);
            rewardVerifiedRef.current = false;
            if (!isMountedRef.current || !prevOpenRef.current) return;
            setIsNativeAdLoading(false);
            setAdFeedbackMessage(null);
            setAdErrorMessage(
              isEn
                ? "The rewarded video ad could not be loaded right now. Please check your internet connection and try again."
                : "Ödüllü video reklam şu anda yüklenemedi. Lütfen internet bağlantınızı kontrol edip tekrar deneyin."
            );
          }
        });

        if (!result.success && isMountedRef.current && prevOpenRef.current && !rewardClaimedRef.current && !rewardVerifiedRef.current) {
          setIsNativeAdLoading(false);
          setAdFeedbackMessage(null);
          setAdErrorMessage(
            isEn
              ? "The rewarded video ad could not be started right now. Please try again in a few seconds."
              : "Ödüllü video reklam şu anda başlatılamadı. Lütfen birkaç saniye sonra tekrar deneyin."
          );
        }
        return;
      } catch (nativeErr: any) {
        console.warn("[RewardedAdModal] Native showRewardedAd caught exception:", nativeErr);
        rewardVerifiedRef.current = false;
        if (isMountedRef.current) {
          setIsNativeAdLoading(false);
          setAdFeedbackMessage(null);
          setAdErrorMessage(
            isEn
              ? "The rewarded video ad could not be loaded right now. Please try again."
              : "Ödüllü video reklam şu anda yüklenemedi. Lütfen tekrar deneyin."
          );
        }
        return;
      }
    }

    // 2. WEB / BROWSER PREVIEW FLOW (waits strictly for full video playback end event)
    startWebRewardedVideo();
  };

  const toggleVideoPlay = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (adFinished) return;
    setIsVideoPaused((prev) => !prev);
  };

  const toggleMute = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setIsMuted((prev) => !prev);
  };

  const closeImmediately = (callbackAfterClose?: () => void) => {
    stopPreviewTimer();
    if (isMountedRef.current) {
      setIsPlayingAd(false);
      setIsNativeAdLoading(false);
      setAdFeedbackMessage(null);
      setAdErrorMessage(null);
      setElapsedMs(0);
    }
    onCloseRef.current();
    if (callbackAfterClose) {
      callbackAfterClose();
    }
  };

  const handleClaimReward = (e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    // Strictly block unlock unless reward completion event has been verified
    if (!rewardVerifiedRef.current || rewardClaimedRef.current) return;
    rewardClaimedRef.current = true;

    // 1. Grant 24-hour pass ONLY for non-trial7days features
    if (targetFeature !== "trial7days") {
      grant24HourPass(targetFeature);
    }

    // 2. Close modal and invoke target feature callback
    closeImmediately(() => {
      if (onRewardGrantedRef.current) {
        onRewardGrantedRef.current();
      }
    });
  };

  if (!isOpen || effectiveIsPremium) return null;

  const featureTitleMap: Record<string, {
    title: string;
    shortName: string;
    desc: string;
    icon: React.ElementType;
    color: string;
    badge: string;
  }> = isEn
    ? {
        trial7days: {
          title: "7 Days Ad-Free & Unlimited PRO Access",
          shortName: "7-Day Ad-Free Trial",
          desc: "You signed in with your email account! Watch 1 one-time rewarded video to remove all ads and unlock every PRO feature for 7 days.",
          icon: Sparkles,
          color: "from-emerald-500 via-teal-500 to-cyan-600",
          badge: "1 VIDEO = 7 DAYS AD-FREE"
        },
        report: {
          title: "Financial Report & CSV Export",
          shortName: "Financial Report",
          desc: "Download a filtered CSV financial report covering all income, expenses, direct/corporate debts, installments, and contact ledgers in one tap.",
          icon: FileSpreadsheet,
          color: "from-emerald-600 via-teal-600 to-green-700",
          badge: "FINANCIAL REPORT UNLOCK ONLY"
        },
        ai: {
          title: "Bütçem Pro Assistant · Smart Finance Coach",
          shortName: "Bütçem Pro Assistant",
          desc: "Personal finance coaching and monthly analysis reports integrated directly with your income, expenses, debts, and portfolio.",
          icon: BrainCircuit,
          color: "from-emerald-600 via-teal-600 to-emerald-700",
          badge: "ASSISTANT UNLOCK ONLY"
        },
        export: {
          title: "Data Export & Backup",
          shortName: "Data Backup",
          desc: "Download and share all your debts, installments, income, and budget records as JSON, CSV, WhatsApp, or Google Drive backups.",
          icon: Download,
          color: "from-blue-600 via-cyan-600 to-teal-600",
          badge: "EXPORT UNLOCK ONLY"
        },
        import: {
          title: "Data Import & Restore",
          shortName: "Data Import",
          desc: "Upload your saved JSON backup files or backup codes to instantly restore all of your records.",
          icon: Upload,
          color: "from-emerald-600 via-teal-600 to-cyan-700",
          badge: "IMPORT UNLOCK ONLY"
        },
        debts: {
          title: "Debt Management PRO Tools",
          shortName: "Debts Pro Tools",
          desc: "Unlock debt template save/load, AI invoice scanning, printing, PDF reports, and payment reminder alarms for 24 hours.",
          icon: Zap,
          color: "from-indigo-600 via-blue-600 to-cyan-600",
          badge: "DEBTS PRO UNLOCK"
        },
        expenses: {
          title: "Expense & AI Receipt Scan Tools",
          shortName: "Expenses Pro Tools",
          desc: "Use AI receipt scanning, autofill, and expense reminder alarms for 24 hours.",
          icon: Sparkles,
          color: "from-rose-600 via-pink-600 to-orange-600",
          badge: "EXPENSES PRO UNLOCK"
        },
        installments: {
          title: "Installment Plan PRO Tools",
          shortName: "Installments Pro Tools",
          desc: "Unlock JSON/CSV export, backup restore, printing, and PDF report generation for installment plans for 24 hours.",
          icon: FileSpreadsheet,
          color: "from-violet-600 via-indigo-600 to-blue-700",
          badge: "INSTALLMENTS PRO UNLOCK"
        },
        incomes: {
          title: "Income Templates & Collection Alarms",
          shortName: "Income Pro Tools",
          desc: "Enjoy unlimited income template save/load and collection reminder alarms for 24 hours.",
          icon: Gift,
          color: "from-emerald-600 via-green-600 to-teal-700",
          badge: "INCOME PRO UNLOCK"
        },
        contacts: {
          title: "Contacts Receivable & Payable Ledger",
          shortName: "Contacts Ledger",
          desc: "Unlock contact-based tracking for money you have lent to or borrowed from others for 24 hours.",
          icon: ShieldCheck,
          color: "from-sky-600 via-indigo-600 to-purple-700",
          badge: "CONTACTS UNLOCK"
        },
        tools: {
          title: "Financial Analysis & Calculators",
          shortName: "Financial Analysis",
          desc: "Get unlimited access to budget health, interactive charts, financial calculators, and payment calendar for 24 hours.",
          icon: Activity,
          color: "from-indigo-600 via-purple-600 to-pink-600",
          badge: "ANALYSIS UNLOCK"
        },
        alarms: {
          title: "Smart Payment Alarms & Notifications",
          shortName: "Notifications & Alarms",
          desc: "Use due date alerts, payment reminder alarms, and the notification center for 24 hours.",
          icon: AlertCircle,
          color: "from-amber-500 via-orange-600 to-rose-600",
          badge: "ALARMS UNLOCK"
        },
        kumbara: {
          title: "Piggy Bank & Savings Manager (PRO)",
          shortName: "Piggy Bank & Savings",
          desc: "Unlock savings goals, investment tracking, and automatic expense deduction from savings balances for 24 hours.",
          icon: Vault,
          color: "from-emerald-600 via-teal-600 to-amber-500",
          badge: "PIGGY BANK PRO UNLOCK"
        },
        any: {
          title: "Locked Financial Feature",
          shortName: "Selected Feature",
          desc: "Watch the rewarded video ad to the end to unlock this feature for 24 hours.",
          icon: Gift,
          color: "from-amber-500 to-orange-600",
          badge: "24-HOUR ACCESS"
        }
      }
    : {
        trial7days: {
          title: "7 Gün Reklamsız & Sınırsız PRO Kullanım",
          shortName: "7 Günlük Reklamsız Deneme",
          desc: "E-posta hesabınızla giriş yaptınız! Tek seferlik 1 ödüllü video izleyerek 7 gün boyunca tüm reklamları kaldırın ve tüm PRO özelliklerin kilidini açın.",
          icon: Sparkles,
          color: "from-emerald-500 via-teal-500 to-cyan-600",
          badge: "1 VİDEO İLE 7 GÜN REKLAMSIZ"
        },
        report: {
          title: "Finansal Rapor & CSV İndirme",
          shortName: "Finansal Rapor",
          desc: "Tüm gelir, gider, basit/kurumsal borçlar, taksitler ve kişi cari hesaplarını içeren filtreli finansal raporu CSV formatında tek tuşla indirin.",
          icon: FileSpreadsheet,
          color: "from-emerald-600 via-teal-600 to-green-700",
          badge: "SADECE FİNANSAL RAPOR KİLİDİ"
        },
        ai: {
          title: "Bütçem Pro Asistan · Akıllı Finans Koçu",
          shortName: "Bütçem Pro Asistan",
          desc: "Gelir, gider, borç ve portföy verilerinize entegre kişisel finans koçluğu ve aylık analiz raporları.",
          icon: BrainCircuit,
          color: "from-emerald-600 via-teal-600 to-emerald-700",
          badge: "SADECE BÜTÇEM PRO ASİSTAN KİLİDİ"
        },
        export: {
          title: "Veri Dışa Aktarma & Yedekleme",
          shortName: "Veri Yedeği Alma",
          desc: "Tüm borç, taksit, gelir ve bütçe kayıtlarınızı JSON, CSV, WhatsApp ve Google Drive formatlarında tek tuşla indirin ve paylaşın.",
          icon: Download,
          color: "from-blue-600 via-cyan-600 to-teal-600",
          badge: "SADECE DIŞA AKTARMA KİLİDİ"
        },
        import: {
          title: "Veri İçe Aktarma & Geri Yükleme",
          shortName: "İçe Aktarma",
          desc: "Daha önce aldığınız JSON yedek dosyalarını veya yedek kodlarını sisteme yükleyerek tüm verilerinizi anında geri getirin.",
          icon: Upload,
          color: "from-emerald-600 via-teal-600 to-cyan-700",
          badge: "SADECE İÇE AKTARMA KİLİDİ"
        },
        debts: {
          title: "Borç Yönetimi PRO Araçları",
          shortName: "Borçlar Pro Araçları",
          desc: "Borç şablonu kaydetme/yükleme, fatura tarama (AI), yazdırma, PDF rapor alma ve ödeme hatırlatıcı alarmı özelliklerini 24 saat boyunca açın.",
          icon: Zap,
          color: "from-indigo-600 via-blue-600 to-cyan-600",
          badge: "BORÇLAR PRO KİLİDİ"
        },
        expenses: {
          title: "Gider & AI Fiş Tarama Araçları",
          shortName: "Giderler Pro Araçları",
          desc: "Yapay zeka ile fiş tarama, otomatik doldurma ve gider hatırlatma alarmı özelliklerini 24 saat boyunca kullanın.",
          icon: Sparkles,
          color: "from-rose-600 via-pink-600 to-orange-600",
          badge: "GİDERLER PRO KİLİDİ"
        },
        installments: {
          title: "Taksit Planı PRO Araçları",
          shortName: "Taksitler Pro Araçları",
          desc: "Taksit planlarını JSON/CSV dışa aktarma, yedekten geri yükleme, yazdırma ve PDF rapor oluşturma araçlarını 24 saatliğine açın.",
          icon: FileSpreadsheet,
          color: "from-violet-600 via-indigo-600 to-blue-700",
          badge: "TAKSİTLER PRO KİLİDİ"
        },
        incomes: {
          title: "Gelir Şablonları & Tahsilat Alarmları",
          shortName: "Gelirler Pro Araçları",
          desc: "Gelir şablonu saklama/yükleme ve gelir tahsilat hatırlatıcı alarmı özelliklerini 24 saat boyunca sınırsız kullanın.",
          icon: Gift,
          color: "from-emerald-600 via-green-600 to-teal-700",
          badge: "GELİRLER PRO KİLİDİ"
        },
        contacts: {
          title: "Kişi Alacak & Verecek Cari Takibi",
          shortName: "Kişi Cari Takibi",
          desc: "Kişilere verdiğiniz ve aldığınız borçları kişi bazlı cari hesaplarla takip etme bölümünü 24 saatliğine açın.",
          icon: ShieldCheck,
          color: "from-sky-600 via-indigo-600 to-purple-700",
          badge: "CARİ TAKİP KİLİDİ"
        },
        tools: {
          title: "Finansal Analiz & Hesaplayıcılar",
          shortName: "Finansal Analiz",
          desc: "Bütçe sağlığı, interaktif grafikler, mali hesaplayıcılar ve ödeme takvimine 24 saat boyunca sınırsız erişin.",
          icon: Activity,
          color: "from-indigo-600 via-purple-600 to-pink-600",
          badge: "FİNANSAL ANALİZ KİLİDİ"
        },
        alarms: {
          title: "Akıllı Ödeme Alarmları & Bildirimler",
          shortName: "Bildirimler & Alarmlar",
          desc: "Vade uyarıları, ödeme hatırlatma alarmları ve bildirim yönetimi panelini 24 saat boyunca kullanın.",
          icon: AlertCircle,
          color: "from-amber-500 via-orange-600 to-rose-600",
          badge: "ALARM & BİLDİRİM KİLİDİ"
        },
        kumbara: {
          title: "Kumbara & Birikim Yönetimi (PRO)",
          shortName: "Kumbara & Birikim",
          desc: "Hedef kumbaraları oluşturma, yatırım ve birikim takibi ile giderlerden otomatik ana para düşümü özelliğini 24 saat boyunca açın.",
          icon: Vault,
          color: "from-emerald-600 via-teal-600 to-amber-500",
          badge: "KUMBARA PRO KİLİDİ"
        },
        any: {
          title: "Kısıtlı Finansal Özellik",
          shortName: "Seçili Özellik",
          desc: "Ödüllü video reklamı sonuna kadar izleyerek bu özelliği 24 saat boyunca sınırsız kullanın.",
          icon: Gift,
          color: "from-amber-500 to-orange-600",
          badge: "24 SAATLİK ERİŞİM"
        }
      };

  const featureInfo = featureTitleMap[targetFeature] || featureTitleMap.any;
  const FeatureIcon = featureInfo.icon;

  // ==========================================
  // 1. WEB-ONLY FULLSCREEN REWARDED VIDEO PLAYER
  // ==========================================
  if (isPlayingAd) {
    const playerContent = (
      <div
        className="fixed inset-0 z-[160000] w-screen h-screen bg-[#0f172a] text-white flex flex-col justify-between select-none overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header Bar */}
        <div className="relative z-30 flex items-center justify-between w-full px-4 sm:px-6 py-3 bg-gradient-to-b from-[#0f172a] via-[#0f172a]/70 to-transparent">
          <div className="flex items-center gap-2 sm:gap-3">
            <span className="px-2.5 py-1 bg-amber-500 text-black text-[11px] sm:text-xs font-black uppercase rounded-lg tracking-wider flex items-center gap-1.5 shadow-md">
              <Film className="w-3.5 h-3.5 text-black" /> {isEn ? "REWARDED VIDEO AD" : "ÖDÜLLÜ VİDEO REKLAM"}
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Audio Toggle */}
            <button
              type="button"
              onClick={toggleMute}
              className="p-2 text-white bg-[#0f172a]/80 hover:bg-[#0f172a] rounded-xl border border-white/20 transition cursor-pointer"
              title={isMuted ? (isEn ? "Unmute" : "Sesi Aç") : (isEn ? "Mute" : "Sesi Kapat")}
            >
              {isMuted ? <VolumeX className="w-4 h-4 text-amber-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
            </button>

            {/* Video Status Badge */}
            <div className={`px-3.5 py-1.5 rounded-xl font-mono font-black text-xs sm:text-sm flex items-center gap-2 shadow-lg border ${
              adFinished
                ? "bg-emerald-600 text-white border-emerald-400 animate-pulse"
                : "bg-[#0f172a]/90 text-amber-400 border-amber-500/50"
            }`}>
              {adFinished ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-white" />
                  <span>{isEn ? "REWARD READY!" : "ÖDÜL HAZIR!"}</span>
                </>
              ) : (
                <>
                  <Clock className="w-4 h-4 text-amber-400" />
                  <span>
                    {remainingSeconds !== null
                      ? isEn
                        ? `Left: ${formatSecondsMMSS(remainingSeconds)}`
                        : `Kalan: ${formatSecondsMMSS(remainingSeconds)}`
                      : isEn
                        ? "Loading..."
                        : "Yükleniyor..."}
                  </span>
                </>
              )}
            </div>

            {/* Early close button (does NOT grant reward) */}
            {!adFinished && (
              <button
                type="button"
                onClick={handleCloseWebVideoEarly}
                className="p-2 text-slate-200 bg-[#0f172a]/80 hover:bg-rose-600 rounded-xl border border-white/20 transition cursor-pointer"
                title={isEn ? "Close video (no reward)" : "Videoyu Kapat (Ödül verilmez)"}
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Top Progress Bar tied to real video playback */}
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-white/20 z-40">
          <div
            className="h-full bg-gradient-to-r from-amber-400 via-orange-500 to-emerald-400 transition-all duration-200 ease-linear"
            style={{ width: `${Math.min(100, videoProgress)}%` }}
          />
        </div>

        {/* Center Self-Contained Animated Web Preview Stage */}
        <div
          className="relative flex-1 flex items-center justify-center bg-gradient-to-br from-[#061812] via-[#0b1f1a] to-[#0f172a] cursor-pointer overflow-hidden px-4 sm:px-6"
          onClick={toggleVideoPlay}
        >
          {(() => {
            const slideIdx = Math.min(
              previewSlides.length - 1,
              Math.floor(elapsedMs / ((WEB_PREVIEW_DURATION_SEC * 1000) / previewSlides.length))
            );
            const activeSlide = previewSlides[slideIdx];
            const SlideIcon = activeSlide.icon;
            return (
              <div className="relative w-full max-w-md mx-auto">
                <div className={`rounded-3xl border bg-gradient-to-br ${activeSlide.accent} backdrop-blur-sm p-6 sm:p-8 text-center shadow-2xl transition-all duration-500`}>
                  <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-slate-950/60 border border-white/15 flex items-center justify-center shadow-inner">
                    <SlideIcon className="w-8 h-8 text-amber-300" />
                  </div>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-amber-200 text-[10px] font-black tracking-widest uppercase border border-white/15 mb-3">
                    {activeSlide.badge}
                  </span>
                  <h4 className="text-lg sm:text-xl font-black text-white leading-snug">
                    {activeSlide.title}
                  </h4>
                  <p className="mt-2.5 text-xs sm:text-sm text-slate-200/85 leading-relaxed font-medium">
                    {activeSlide.desc}
                  </p>

                  {/* Slide indicator bars */}
                  <div className="mt-6 flex items-center justify-center gap-2">
                    {previewSlides.map((_, idx) => (
                      <div
                        key={idx}
                        className={`h-1.5 rounded-full transition-all duration-300 ${
                          idx === slideIdx
                            ? "w-8 bg-amber-400"
                            : idx < slideIdx
                              ? "w-4 bg-emerald-400/80"
                              : "w-4 bg-white/20"
                        }`}
                      />
                    ))}
                  </div>

                  <p className="mt-4 text-[10px] text-slate-400 font-medium">
                    {isEn
                      ? "Web preview mode • Real Google AdMob video plays in Android APK"
                      : "Web ön izleme modu • Android APK’da gerçek Google AdMob videosu oynatılır"}
                  </p>
                </div>
              </div>
            );
          })()}

          {isVideoPaused && !adFinished && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/45 backdrop-blur-xs">
              <div className="flex flex-col items-center gap-2">
                <div className="w-16 h-16 rounded-full bg-amber-500 text-black flex items-center justify-center shadow-xl">
                  <Play className="w-8 h-8 fill-current ml-1" />
                </div>
                <span className="text-xs font-bold text-amber-200">
                  {isEn ? "Tap to resume" : "Devam etmek için dokunun"}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Reward Bar */}
        <div
          style={{ paddingBottom: "max(1.25rem, calc(1rem + env(safe-area-inset-bottom, 0px)))" }}
          className="relative z-30 p-4 sm:p-6 bg-gradient-to-t from-black via-black/80 to-transparent flex flex-col sm:flex-row items-center justify-between gap-3"
        >
          <div className="text-center sm:text-left">
            <p className="text-xs sm:text-sm font-black text-amber-300 flex items-center justify-center sm:justify-start gap-1.5">
              <Sparkles className="w-4 h-4 text-amber-400" /> {featureInfo.title}
            </p>
            <p className="text-[11px] text-slate-300 font-medium">
              {adFinished
                ? targetFeature === "trial7days"
                  ? isEn
                    ? "Congratulations! Video complete. Claim your reward for 7 days of ad-free & unlimited PRO access."
                    : "Tebrikler! Video tamamlandı. Ödülünüzü alarak 7 gün boyunca reklamsız & sınırsız PRO kullanıma geçebilirsiniz."
                  : isEn
                    ? "Congratulations! Ad complete. Claim your reward to unlock this feature for 24 hours."
                    : "Tebrikler! Reklam tamamlandı. Ödülünüzü alarak özelliği 24 saatliğine aktif edebilirsiniz."
                : isEn
                  ? "Watch the video to the end to earn the reward. Closing early will not unlock the feature."
                  : "Ödülü kazanmak için videoyu sonuna kadar izleyin. Erken kapatırsanız özellik açılmaz."}
            </p>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            {adFinished ? (
              <button
                type="button"
                onClick={handleClaimReward}
                className="w-full sm:w-auto px-6 py-3 bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600 hover:from-emerald-600 hover:to-teal-600 text-white font-black text-xs sm:text-sm uppercase tracking-wider rounded-xl shadow-lg shadow-emerald-500/30 flex items-center justify-center gap-2 animate-bounce cursor-pointer"
              >
                <Award className="w-5 h-5" />
                <span>
                  {targetFeature === "trial7days"
                    ? isEn ? "START 7 DAYS AD-FREE" : "7 GÜN REKLAMSIZ BAŞLAT"
                    : isEn ? "CLAIM REWARD & UNLOCK" : "ÖDÜLÜ AL & KİLİDİ AÇ"}
                </span>
              </button>
            ) : (
              <button
                type="button"
                disabled
                className="w-full sm:w-auto px-5 py-2.5 bg-white/10 text-slate-400 font-bold text-xs rounded-xl flex items-center justify-center gap-2 cursor-not-allowed border border-white/10"
              >
                <Clock className="w-4 h-4 text-slate-400" />
                <span>
                  {remainingSeconds !== null
                    ? isEn
                      ? `Video playing (${formatSecondsMMSS(remainingSeconds)})`
                      : `Video devam ediyor (${formatSecondsMMSS(remainingSeconds)})`
                    : isEn
                      ? "Preparing video..."
                      : "Video hazırlanıyor..."}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
    return typeof document !== "undefined" ? createPortal(playerContent, document.body) : playerContent;
  }

  // ==========================================
  // 2. OFFER / CONFIRMATION MODAL VIEW
  // ==========================================
  const offerContent = (
    <div
      style={{
        paddingTop: "max(2.5rem, calc(1.5rem + env(safe-area-inset-top, 0px)))",
        paddingBottom: "max(7rem, calc(6rem + env(safe-area-inset-bottom, 0px)))"
      }}
      className="fixed inset-0 h-[100dvh] w-full z-[150000] flex items-start justify-center px-3 sm:px-4 bg-[#0f172a]/90 overflow-y-auto overscroll-contain"
      onClick={() => closeImmediately()}
    >
      <div
        className="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden shrink-0 my-auto text-slate-900 dark:text-white"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            closeImmediately();
          }}
          className="absolute top-3.5 right-3.5 p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition z-20 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Offer Screen Content */}
        <div className="p-6 space-y-5">
          {/* Header with feature icon */}
          <div className="text-center space-y-3">
            <div className={`w-16 h-16 mx-auto rounded-2xl bg-gradient-to-tr ${featureInfo.color} flex items-center justify-center shadow-lg shadow-indigo-500/20 text-white`}>
              <FeatureIcon className="w-8 h-8" />
            </div>
            <div>
              <span className="px-2.5 py-0.5 bg-amber-500/10 text-amber-600 dark:text-amber-400 text-[10px] font-black uppercase rounded-full tracking-wider border border-amber-500/20 inline-flex items-center gap-1">
                <Zap className="w-3 h-3" />{" "}
                {targetFeature === "trial7days"
                  ? featureInfo.badge
                  : isEn
                    ? `${featureInfo.badge} (1 DAY)`
                    : `${featureInfo.badge} (1 GÜN)`}
              </span>
              <h3 className="text-lg font-black text-slate-900 dark:text-white mt-1.5">
                {featureInfo.title}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-1 leading-relaxed">
                {featureInfo.desc}
              </p>
            </div>
          </div>

          {/* Ad Loading Message */}
          {adFeedbackMessage && (
            <div className="p-3 bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 rounded-2xl flex items-center gap-2 text-xs text-indigo-700 dark:text-indigo-300 font-bold animate-fade-in">
              <Activity className="w-4 h-4 animate-spin shrink-0 text-indigo-500" />
              <span>{adFeedbackMessage}</span>
            </div>
          )}

          {/* Incomplete / Load Error Message (Feature stays strictly locked) */}
          {adErrorMessage && (
            <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-2xl flex items-start gap-2 text-xs text-rose-700 dark:text-rose-300 font-bold animate-fade-in">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-500 mt-0.5" />
              <span>{adErrorMessage}</span>
            </div>
          )}

          {/* Ad Policy / Specific unlock rule notice */}
          <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200/80 dark:border-slate-700/70 space-y-2">
            <div className="text-[10px] font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-indigo-500 shrink-0" />
              <span>{isEn ? "REWARDED VIDEO AD RULE:" : "ÖDÜLLÜ VİDEO REKLAM KURALI:"}</span>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-400 font-medium leading-relaxed">
              {targetFeature === "trial7days" ? (
                isEn ? (
                  <>
                    When you watch the rewarded video ad to the end and the reward is confirmed,{" "}
                    <strong className="text-slate-900 dark:text-slate-200 font-bold">
                      all ads will be removed and every PRO feature will unlock for 7 days.
                    </strong>
                  </>
                ) : (
                  <>
                    Ödüllü video reklamı sonuna kadar izlenip ödül onaylandığında hesabınız için{" "}
                    <strong className="text-slate-900 dark:text-slate-200 font-bold">
                      7 gün boyunca tüm reklamlar kapanır ve tüm PRO özellikler sınırsız açılır.
                    </strong>
                  </>
                )
              ) : isEn ? (
                <>
                  When you watch the rewarded video ad to the end and the reward is confirmed,{" "}
                  <strong className="text-slate-900 dark:text-slate-200 font-bold">
                    only {featureInfo.shortName}
                  </strong>{" "}
                  will be unlocked for 24 hours (1 full day). Closing the video early will not unlock it.
                </>
              ) : (
                <>
                  Ödüllü video reklamı sonuna kadar izlenip ödül onaylandığında{" "}
                  <strong className="text-slate-900 dark:text-slate-200 font-bold">
                    sadece {featureInfo.shortName}
                  </strong>{" "}
                  özelliği 24 saatliğine (1 tam gün) açılır. Videoyu erken kapatırsanız kilit açılmaz.
                </>
              )}
            </p>
          </div>

          {/* Active pass status indicator if already unlocked */}
          {activePassTime && targetFeature !== "trial7days" && (
            <div className="p-3 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-300 dark:border-emerald-800 rounded-xl flex items-center justify-between text-xs">
              <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-bold">
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {isEn ? `${featureInfo.shortName} Pass Active:` : `${featureInfo.shortName} Süreniz Aktif:`}
                </span>
              </div>
              <span className="font-mono font-black text-emerald-600 dark:text-emerald-400">
                {activePassTime}
              </span>
            </div>
          )}

          {/* Video Start Action Button */}
          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              disabled={isNativeAdLoading}
              onClick={handleStartWatchVideo}
              className="w-full py-3.5 px-4 bg-gradient-to-r from-amber-500 via-orange-500 to-amber-500 hover:from-amber-600 hover:to-orange-600 disabled:opacity-50 text-slate-950 font-black text-xs uppercase tracking-wider rounded-2xl shadow-lg shadow-amber-500/25 active:scale-95 transition flex items-center justify-center gap-2 cursor-pointer"
            >
              {isNativeAdLoading ? (
                <>
                  <Activity className="w-4 h-4 text-slate-950 animate-spin" />
                  <span>{isEn ? "Loading Rewarded Video..." : "Ödüllü Video Yükleniyor..."}</span>
                </>
              ) : (
                <>
                  <PlayCircle className="w-4 h-4 text-slate-950 fill-current" />
                  <span>
                    {adErrorMessage
                      ? isEn ? "Retry Rewarded Video" : "Ödüllü Videoyu Tekrar Dene"
                      : targetFeature === "trial7days"
                        ? isEn ? "Watch Video & Unlock 7 Days Ad-Free" : "Ödüllü Video İzle & 7 Gün Reklamsız Aç"
                        : isEn ? "Watch Rewarded Video & Unlock (24h)" : "Ödüllü Video İzle & Aç (24 Saat)"}
                  </span>
                </>
              )}
            </button>

            {onUpgradeClick && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  closeImmediately(() => onUpgradeClick());
                }}
                className="w-full py-2.5 px-4 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-750 text-slate-600 dark:text-slate-300 font-bold text-xs rounded-2xl transition active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                <span>{isEn ? "Upgrade to Ad-Free & Unlimited PRO" : "Reklamsız & Sınırsız PRO'ya Geç"}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
  return typeof document !== "undefined" ? createPortal(offerContent, document.body) : offerContent;
};
