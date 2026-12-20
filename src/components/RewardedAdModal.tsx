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
  ArrowRight,
  ShieldCheck,
  FileSpreadsheet,
  Film,
  Award,
  Play,
  Sparkles,
  Activity,
  AlertCircle,
  Vault
} from "lucide-react";
import { Capacitor } from "@capacitor/core";
import {
  grant24HourPass,
  getRemainingPassTimeFormatted,
  RewardedFeatureType,
  showNativeRewardedAd,
  isUserAdFree
} from "../utils/rewardedAdService";

interface RewardedAdModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetFeature?: RewardedFeatureType;
  onRewardGranted?: () => void;
  onUpgradeClick?: () => void;
  isPremium?: boolean;
}

// Live High-Definition Video Creatives
const VIDEO_AD_SOURCES = [
  "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
  "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4",
  "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
  "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4"
];

const REQUIRED_WATCH_SECONDS = 10; // 10 seconds required viewing

export const RewardedAdModal: React.FC<RewardedAdModalProps> = ({
  isOpen,
  onClose,
  targetFeature = "any",
  onRewardGranted,
  onUpgradeClick,
  isPremium
}) => {
  const [isPlayingAd, setIsPlayingAd] = useState(false);
  const [isNativeAdLoading, setIsNativeAdLoading] = useState(false);
  const [adFeedbackMessage, setAdFeedbackMessage] = useState<string | null>(null);
  const [countdown, setCountdown] = useState(REQUIRED_WATCH_SECONDS);
  const [adFinished, setAdFinished] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [isVideoPaused, setIsVideoPaused] = useState(false);
  const [videoProgress, setVideoProgress] = useState(0);
  const [activePassTime, setActivePassTime] = useState<string | null>(null);
  const [videoIndex, setVideoIndex] = useState(0);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const timerRef = useRef<any>(null);
  const videoStartTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fallbackTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevOpenRef = useRef(false);
  const rewardClaimedRef = useRef(false);
  const isMountedRef = useRef(true);

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const onRewardGrantedRef = useRef(onRewardGranted);
  onRewardGrantedRef.current = onRewardGranted;

  const effectiveIsPremium = Boolean(
    isPremium || isUserAdFree()
  );

  // Premium users NEVER see rewarded ads - grant once and close immediately without re-render loops
  useEffect(() => {
    if (isOpen && effectiveIsPremium && !rewardClaimedRef.current) {
      rewardClaimedRef.current = true;
      onCloseRef.current();
      if (onRewardGrantedRef.current) {
        onRewardGrantedRef.current();
      }
    }
  }, [isOpen, effectiveIsPremium]);

  // Initialize ONLY when the modal transitions from closed to open
  useEffect(() => {
    if (isOpen && !effectiveIsPremium && !prevOpenRef.current) {
      rewardClaimedRef.current = false;
      if (fallbackTimeoutRef.current) {
        clearTimeout(fallbackTimeoutRef.current);
        fallbackTimeoutRef.current = null;
      }
      if (videoStartTimeoutRef.current) {
        clearTimeout(videoStartTimeoutRef.current);
        videoStartTimeoutRef.current = null;
      }
      setIsPlayingAd(false);
      setIsNativeAdLoading(false);
      setAdFeedbackMessage(null);
      setCountdown(REQUIRED_WATCH_SECONDS);
      setAdFinished(false);
      setVideoProgress(0);
      setIsVideoPaused(false);
      setActivePassTime(getRemainingPassTimeFormatted(targetFeature));
      setVideoIndex(Math.floor(Math.random() * VIDEO_AD_SOURCES.length));
    } else if (!isOpen && prevOpenRef.current) {
      setIsPlayingAd(false);
      setIsNativeAdLoading(false);
      setAdFeedbackMessage(null);
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      if (fallbackTimeoutRef.current) {
        clearTimeout(fallbackTimeoutRef.current);
        fallbackTimeoutRef.current = null;
      }
      if (videoStartTimeoutRef.current) {
        clearTimeout(videoStartTimeoutRef.current);
        videoStartTimeoutRef.current = null;
      }
    }
    prevOpenRef.current = isOpen;
  }, [isOpen, targetFeature, effectiveIsPremium]);

  // Clean up timers on unmount
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      if (fallbackTimeoutRef.current) {
        clearTimeout(fallbackTimeoutRef.current);
        fallbackTimeoutRef.current = null;
      }
      if (videoStartTimeoutRef.current) {
        clearTimeout(videoStartTimeoutRef.current);
        videoStartTimeoutRef.current = null;
      }
    };
  }, []);

  // Handle Video Time Update and Sync Progress
  const handleTimeUpdate = () => {
    if (!videoRef.current) return;
    const current = videoRef.current.currentTime || 0;
    const duration = videoRef.current.duration || REQUIRED_WATCH_SECONDS;
    setVideoProgress((current / duration) * 100);

    if (current >= REQUIRED_WATCH_SECONDS && !adFinished) {
      setAdFinished(true);
      setCountdown(0);
    }
  };

  const handleVideoEnded = () => {
    setAdFinished(true);
    setCountdown(0);
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  // In-app fallback video runner
  const startInAppVideo = () => {
    setIsPlayingAd(true);
    setCountdown(REQUIRED_WATCH_SECONDS);
    setAdFinished(false);
    setVideoProgress(0);
    setIsVideoPaused(false);

    if (videoStartTimeoutRef.current) {
      clearTimeout(videoStartTimeoutRef.current);
    }
    videoStartTimeoutRef.current = setTimeout(() => {
      videoStartTimeoutRef.current = null;
      if (videoRef.current) {
        try {
          videoRef.current.currentTime = 0;
          videoRef.current.muted = true;
          setIsMuted(true);
          const playPromise = videoRef.current.play();
          if (playPromise !== undefined) {
            playPromise.catch((err) => {
              console.info("[RewardedAd] Video autoplay notice:", err);
            });
          }
        } catch (playErr) {
          console.info("[RewardedAd] Play attempt handled:", playErr);
        }
      }
    }, 80);

    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          if (timerRef.current) {
            clearInterval(timerRef.current);
            timerRef.current = null;
          }
          setAdFinished(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  // Main Action: Trigger Native Rewarded Ad or Web Video Player
  const handleStartWatchVideo = async (e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (isNativeAdLoading || rewardClaimedRef.current) return;

    // 1. CAPACITOR ANDROID/IOS NATIVE ADMOB REWARDED AD FLOW
    if (Capacitor.isNativePlatform()) {
      setIsNativeAdLoading(true);
      setAdFeedbackMessage("Google AdMob Test Ödüllü Reklamı Yükleniyor...");

      try {
        const result = await showNativeRewardedAd({
          onRewarded: () => {
            console.log("[RewardedAdModal] Native AdMob reward confirmed by SDK!");
            if (isMountedRef.current) {
              setIsNativeAdLoading(false);
              setAdFeedbackMessage(null);
            }
            handleClaimReward();
          },
          onDismissed: () => {
            console.log("[RewardedAdModal] Native AdMob ad dismissed.");
            if (isMountedRef.current) {
              setIsNativeAdLoading(false);
              setAdFeedbackMessage(null);
            }
          },
          onError: (err) => {
            console.warn("[RewardedAdModal] Native AdMob failed to load, falling back to simulator:", err);
            if (!isMountedRef.current || !prevOpenRef.current) return;
            setIsNativeAdLoading(false);
            setAdFeedbackMessage("Native reklam yüklenemedi. Test simülasyon videosuna aktarılıyor...");
            if (fallbackTimeoutRef.current) clearTimeout(fallbackTimeoutRef.current);
            fallbackTimeoutRef.current = setTimeout(() => {
              fallbackTimeoutRef.current = null;
              if (!isMountedRef.current || !prevOpenRef.current) return;
              setAdFeedbackMessage(null);
              startInAppVideo();
            }, 600);
          }
        });

        if (!result.success && isMountedRef.current && prevOpenRef.current && !rewardClaimedRef.current) {
          setIsNativeAdLoading(false);
          setAdFeedbackMessage("Native reklam yüklenemedi. Test simülasyon videosuna aktarılıyor...");
          if (fallbackTimeoutRef.current) clearTimeout(fallbackTimeoutRef.current);
          fallbackTimeoutRef.current = setTimeout(() => {
            fallbackTimeoutRef.current = null;
            if (!isMountedRef.current || !prevOpenRef.current) return;
            setAdFeedbackMessage(null);
            startInAppVideo();
          }, 500);
        }
        return;
      } catch (nativeErr: any) {
        console.warn("[RewardedAdModal] Native showRewardedAd caught exception:", nativeErr);
        if (isMountedRef.current) {
          setIsNativeAdLoading(false);
          startInAppVideo();
        }
        return;
      }
    }

    // 2. WEB / BROWSER FLOW
    startInAppVideo();
  };

  const toggleVideoPlay = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!videoRef.current) return;
    if (videoRef.current.paused) {
      videoRef.current.play().catch(() => {});
      setIsVideoPaused(false);
    } else {
      videoRef.current.pause();
      setIsVideoPaused(true);
    }
  };

  const toggleMute = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!videoRef.current) return;
    videoRef.current.muted = !videoRef.current.muted;
    setIsMuted(videoRef.current.muted);
  };

  const closeImmediately = (callbackAfterClose?: () => void) => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (fallbackTimeoutRef.current) {
      clearTimeout(fallbackTimeoutRef.current);
      fallbackTimeoutRef.current = null;
    }
    if (videoStartTimeoutRef.current) {
      clearTimeout(videoStartTimeoutRef.current);
      videoStartTimeoutRef.current = null;
    }
    if (isMountedRef.current) {
      setIsPlayingAd(false);
      setIsNativeAdLoading(false);
      setAdFeedbackMessage(null);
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
    if (rewardClaimedRef.current) return;
    rewardClaimedRef.current = true;

    // 1. Grant 24-hour pass ONLY for non-trial7days features
    if (targetFeature !== "trial7days") {
      grant24HourPass(targetFeature);
    }

    // 2. Return directly to the main screen without extra transition curtains or delays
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
  }> = {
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
      title: "Yapay Zekâ Finans Danışmanı (Gemini AI)",
      shortName: "Yapay Zeka Analizi",
      desc: "Yapay zeka ile kişiselleştirilmiş bütçe analizi, kartopu borç kapatma stratejileri ve finansal tavsiyeler.",
      icon: BrainCircuit,
      color: "from-indigo-600 via-purple-600 to-indigo-700",
      badge: "SADECE YAPAY ZEKA KİLİDİ"
    },
    export: {
      title: "Veri Dışa Aktarma & Yedekleme",
      shortName: "Dışa Aktarma",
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
      desc: "Kısa bir video izleyerek bu özelliği 24 saat boyunca sınırsız kullanın.",
      icon: Gift,
      color: "from-amber-500 to-orange-600",
      badge: "24 SAATLİK ERİŞİM"
    }
  };

  const featureInfo = featureTitleMap[targetFeature] || featureTitleMap.any;
  const FeatureIcon = featureInfo.icon;

  // ==========================================
  // 1. FULLSCREEN VIDEO AD PLAYER
  // ==========================================
  if (isPlayingAd) {
    const playerContent = (
      <div
        className="fixed inset-0 z-[160000] w-screen h-screen bg-[#0f172a] text-white flex flex-col justify-between select-none overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header Bar with Badges & Timer */}
        <div className="relative z-30 flex items-center justify-between w-full px-4 sm:px-6 py-3 bg-gradient-to-b from-[#0f172a] via-[#0f172a]/70 to-transparent">
          <div className="flex items-center gap-2 sm:gap-3">
            <span className="px-2.5 py-1 bg-amber-500 text-black text-[11px] sm:text-xs font-black uppercase rounded-lg tracking-wider flex items-center gap-1.5 shadow-md">
              <Film className="w-3.5 h-3.5 text-black" /> SPONSORLU VİDEO REKLAM
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Audio Toggle */}
            <button
              type="button"
              onClick={toggleMute}
              className="p-2 text-white bg-[#0f172a]/80 hover:bg-[#0f172a] rounded-xl border border-white/20 transition cursor-pointer"
              title={isMuted ? "Sesi Aç" : "Sesi Kapat"}
            >
              {isMuted ? <VolumeX className="w-4 h-4 text-amber-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
            </button>

            {/* Countdown / Reward Badge */}
            <div className={`px-3.5 py-1.5 rounded-xl font-mono font-black text-xs sm:text-sm flex items-center gap-2 shadow-lg border ${
              adFinished 
                ? "bg-emerald-600 text-white border-emerald-400 animate-pulse" 
                : "bg-[#0f172a]/90 text-amber-400 border-amber-500/50"
            }`}>
              {adFinished ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-white" />
                  <span>ÖDÜL HAZIR!</span>
                </>
              ) : (
                <>
                  <Clock className="w-4 h-4 animate-spin text-amber-400" />
                  <span>Ödüle: {countdown} sn</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Top Progress Bar */}
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-white/20 z-40">
          <div
            className="h-full bg-gradient-to-r from-amber-400 via-orange-500 to-emerald-400 transition-all duration-300 ease-linear"
            style={{ width: `${Math.min(100, Math.max(videoProgress, ((REQUIRED_WATCH_SECONDS - countdown) / REQUIRED_WATCH_SECONDS) * 100))}%` }}
          />
        </div>

        {/* Center Video Stage (HTML5 Real Video Element) */}
        <div 
          className="relative flex-1 flex items-center justify-center bg-[#0f172a] cursor-pointer overflow-hidden"
          onClick={toggleVideoPlay}
        >
          <video
            ref={videoRef}
            src={VIDEO_AD_SOURCES[videoIndex]}
            className="w-full h-full object-contain"
            playsInline
            autoPlay
            muted={isMuted}
            onTimeUpdate={handleTimeUpdate}
            onEnded={handleVideoEnded}
          />

          {/* Pause overlay icon */}
          {isVideoPaused && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/40 backdrop-blur-xs">
              <div className="w-16 h-16 rounded-full bg-amber-500 text-black flex items-center justify-center shadow-xl animate-scale-up">
                <Play className="w-8 h-8 fill-current ml-1" />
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
                  ? "Tebrikler! Video tamamlandı. Ödülünüzü alarak 7 gün boyunca reklamsız & sınırsız PRO kullanıma geçebilirsiniz."
                  : "Tebrikler! Reklam tamamlandı. Ödülünüzü alarak özelliği 24 saatliğine aktif edebilirsiniz." 
                : "Ödülü kazanmak için videoyu en az 10 saniye boyunca izleyin."}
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
                <span>{targetFeature === "trial7days" ? "7 GÜN REKLAMSIZ BAŞLAT" : "ÖDÜLÜ AL & KİLİDİ AÇ"}</span>
              </button>
            ) : (
              <button
                type="button"
                disabled
                className="w-full sm:w-auto px-5 py-2.5 bg-white/10 text-slate-400 font-bold text-xs rounded-xl flex items-center justify-center gap-2 cursor-not-allowed border border-white/10"
              >
                <Clock className="w-4 h-4 text-slate-400 animate-spin" />
                <span>Lütfen bekleyin ({countdown}s)...</span>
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
                <Zap className="w-3 h-3" /> {targetFeature === "trial7days" ? featureInfo.badge : `${featureInfo.badge} (1 GÜN)`}
              </span>
              <h3 className="text-lg font-black text-slate-900 dark:text-white mt-1.5">
                {featureInfo.title}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-1 leading-relaxed">
                {featureInfo.desc}
              </p>
            </div>
          </div>

          {/* Ad Feedback or Status Message */}
          {adFeedbackMessage && (
            <div className="p-3 bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 rounded-2xl flex items-center gap-2 text-xs text-indigo-700 dark:text-indigo-300 font-bold animate-fade-in">
              <Activity className="w-4 h-4 animate-spin shrink-0 text-indigo-500" />
              <span>{adFeedbackMessage}</span>
            </div>
          )}

          {/* Ad Policy / Specific unlock rule notice */}
          <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200/80 dark:border-slate-700/70 space-y-2">
            <div className="text-[10px] font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-indigo-500 shrink-0" />
              <span>GOOGLE ADMOB TEST REKLAM PROTOKOLÜ:</span>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-400 font-medium leading-relaxed">
              {targetFeature === "trial7days" ? (
                <>
                  Google Test Ödüllü Video reklamı tamamlandığında hesabınız için{" "}
                  <strong className="text-slate-900 dark:text-slate-200 font-bold">
                    7 gün boyunca tüm reklamlar kapanır ve tüm PRO özellikler sınırsız açılır.
                  </strong>
                </>
              ) : (
                <>
                  Google Test Ödüllü Video reklamı tamamlandığında{" "}
                  <strong className="text-slate-900 dark:text-slate-200 font-bold">
                    sadece {featureInfo.shortName}
                  </strong>{" "}
                  özelliği 24 saatliğine (1 tam gün) anında açılır.
                </>
              )}
            </p>
          </div>

          {/* Active pass status indicator if already unlocked */}
          {activePassTime && targetFeature !== "trial7days" && (
            <div className="p-3 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-300 dark:border-emerald-800 rounded-xl flex items-center justify-between text-xs">
              <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-bold">
                <CheckCircle2 className="w-4 h-4" />
                <span>{featureInfo.shortName} Süreniz Aktif:</span>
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
                  <span>Google Test Reklamı Yükleniyor...</span>
                </>
              ) : (
                <>
                  <PlayCircle className="w-4 h-4 text-slate-950 fill-current" />
                  <span>
                    {targetFeature === "trial7days"
                      ? "1 Video İzle & 7 Gün Reklamsız Aç"
                      : "Ödüllü Reklamı Başlat & Aç (24 Saat)"}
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
                <span>Reklamsız & Sınırsız PRO'ya Geç</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
  return typeof document !== "undefined" ? createPortal(offerContent, document.body) : offerContent;
};
