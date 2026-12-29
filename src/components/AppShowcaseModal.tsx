/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "motion/react";
import {
  X,
  ChevronRight,
  ChevronLeft,
  Wallet,
  CreditCard,
  BarChart3,
  LayoutGrid,
  Sparkles,
  ShieldCheck,
  Bell,
  Cloud,
  Lock,
  Check,
  Smartphone,
  Palette,
  ArrowRight,
  FileJson,
  CalendarClock,
} from "lucide-react";
import { ASSISTANT_COMPANIONS, CompanionAvatar } from "./AssistantCompanionSvg";
import { useLanguage } from "../context/LanguageContext";

interface AppShowcaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate?: (tab: string) => void;
  onOpenWidgets?: () => void;
}

interface SlideItem {
  id: string;
  eyebrow: string;
  title: string;
  description: string;
  gradient: string;
  accentText: string;
  accentBg: string;
  highlights: { icon: React.ReactNode; title: string; desc: string }[];
  renderVisual: () => React.ReactNode;
  ctaLabel?: string;
  ctaAction?: "overview" | "debts" | "expenses" | "widgets" | "assistant" | "settings";
}

function buildSlides(isEn: boolean): SlideItem[] {
  return [
    {
      id: "welcome",
      eyebrow: isEn ? "WELCOME" : "HOŞ GELDİN",
      title: isEn ? "Your money is under control with Bütçem Pro" : "Bütçem Pro ile paran kontrol altında",
      description: isEn
        ? "Manage income, expenses, debts, installments, and all your subscriptions on one clean, easy screen."
        : "Gelir, gider, borç, taksit ve tüm aboneliklerini tek ekranda sade ve anlaşılır biçimde yönet.",
      gradient: "from-sky-500/20 via-indigo-500/15 to-cyan-500/10",
      accentText: "text-sky-600 dark:text-sky-400",
      accentBg: "bg-sky-600",
      highlights: [
        {
          icon: <Wallet className="w-4 h-4 text-sky-500" />,
          title: isEn ? "Net Balance Summary" : "Net Bakiye Özeti",
          desc: isEn ? "See monthly income, expenses, and remaining balance at a glance." : "Aylık gelir, gider ve kalan tutarı anında gör.",
        },
        {
          icon: <CalendarClock className="w-4 h-4 text-indigo-500" />,
          title: isEn ? "Upcoming Payments" : "Yaklaşan Ödemeler",
          desc: isEn ? "Never miss a due debt or installment again." : "Vadesi gelen hiçbir borç veya taksit gözden kaçmasın.",
        },
        {
          icon: <Sparkles className="w-4 h-4 text-cyan-500" />,
          title: isEn ? "Clean & Fast Interface" : "Sade & Hızlı Arayüz",
          desc: isEn ? "Comfortable day and night modes that are easy on the eyes." : "Göz yormayan gündüz ve gece modlarıyla rahat kullanım.",
        },
      ],
      renderVisual: () => (
        <div className="relative flex flex-col items-center justify-center py-4">
          <div className="w-24 h-24 rounded-[28px] bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700/80 shadow-xl shadow-sky-500/15 flex items-center justify-center overflow-hidden p-2">
            <img
              src="/logo.png"
              alt="Bütçem Pro"
              className="w-full h-full object-contain rounded-2xl"
            />
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2 w-full max-w-[300px]">
            <div className="rounded-2xl bg-white/90 dark:bg-slate-900/90 border border-slate-200/70 dark:border-slate-800 p-2.5 text-center shadow-xs">
              <div className="text-[10px] font-bold text-slate-400">{isEn ? "Income" : "Gelir"}</div>
              <div className="text-xs font-black text-emerald-600 dark:text-emerald-400 mt-0.5">
                {isEn ? "Steady" : "Düzenli"}
              </div>
            </div>
            <div className="rounded-2xl bg-white/90 dark:bg-slate-900/90 border border-slate-200/70 dark:border-slate-800 p-2.5 text-center shadow-xs">
              <div className="text-[10px] font-bold text-slate-400">{isEn ? "Debts" : "Borçlar"}</div>
              <div className="text-xs font-black text-rose-600 dark:text-rose-400 mt-0.5">
                {isEn ? "Tracked" : "Takipte"}
              </div>
            </div>
            <div className="rounded-2xl bg-white/90 dark:bg-slate-900/90 border border-slate-200/70 dark:border-slate-800 p-2.5 text-center shadow-xs">
              <div className="text-[10px] font-bold text-slate-400">{isEn ? "Cloud" : "Bulut"}</div>
              <div className="text-xs font-black text-sky-600 dark:text-sky-400 mt-0.5">
                {isEn ? "Safe" : "Güvende"}
              </div>
            </div>
          </div>
        </div>
      ),
      ctaLabel: isEn ? "Go to Overview" : "Ana Sayfaya Git",
      ctaAction: "overview",
    },
    {
      id: "debts",
      eyebrow: isEn ? "DEBT & INSTALLMENT TRACKING" : "BORÇ & TAKSİT TAKİBİ",
      title: isEn ? "All debts and smart reminders" : "Tüm borçlar ve akıllı hatırlatıcılar",
      description: isEn
        ? "Easily add bank loans, cards, subscriptions, AI memberships, and housing savings plans like FuzulEv / Eminevim."
        : "Banka kredileri, kartlar, abonelikler, yapay zeka üyelikleri ve FuzulEv / Eminevim gibi konut finansmanlarını kolayca ekle.",
      gradient: "from-rose-500/20 via-orange-500/15 to-amber-500/10",
      accentText: "text-rose-600 dark:text-rose-400",
      accentBg: "bg-rose-600",
      highlights: [
        {
          icon: <CreditCard className="w-4 h-4 text-rose-500" />,
          title: isEn ? "Built-in Bank & Platform Logos" : "Hazır Kurum & Platform Logoları",
          desc: isEn ? "Banks, streaming services, AI tools, and savings finance companies." : "Banka, dijital yayın, yapay zeka ve tasarruf finansmanı şirketleri.",
        },
        {
          icon: <Bell className="w-4 h-4 text-amber-500" />,
          title: isEn ? "Smart Notification System" : "Akıllı Bildirim Sistemi",
          desc: isEn ? "Paid debts drop off reminders automatically—no spam alerts." : "Ödenen borçlar hatırlatıcıdan otomatik düşer, gereksiz uyarı gelmez.",
        },
        {
          icon: <Check className="w-4 h-4 text-emerald-500" />,
          title: isEn ? "Installment Progress Bar" : "Taksit İlerleme Çubuğu",
          desc: isEn ? "Track how many installments are paid and months remaining at a glance." : "Kaç taksit ödendi, kaç ay kaldı tek bakışta takip et.",
        },
      ],
      renderVisual: () => (
        <div className="w-full max-w-[310px] mx-auto space-y-2.5 py-2">
          {[
            {
              name: isEn ? "Housing Finance" : "Konut Finansmanı",
              sub: isEn ? "Installment 8 / 60" : "Taksit 8 / 60",
              amount: isEn ? "Scheduled" : "Planlı",
              color: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
              bar: "w-1/4 bg-emerald-500"
            },
            {
              name: isEn ? "AI & Subscriptions" : "Yapay Zeka & Abonelikler",
              sub: isEn ? "Monthly renewal" : "Aylık yenileme",
              amount: isEn ? "With reminder" : "Hatırlatıcılı",
              color: "bg-indigo-500/15 text-indigo-600 dark:text-indigo-400",
              bar: "w-2/3 bg-indigo-500"
            },
            {
              name: isEn ? "Loan & Installment Debt" : "Kredi & Taksitli Borç",
              sub: isEn ? "Marked as paid" : "Ödendi işaretlendi",
              amount: isEn ? "Done" : "Tamam",
              color: "bg-sky-500/15 text-sky-600 dark:text-sky-400",
              bar: "w-full bg-sky-500"
            },
          ].map((row) => (
            <div
              key={row.name}
              className="rounded-2xl bg-white/95 dark:bg-slate-900/95 border border-slate-200/80 dark:border-slate-800 p-3 shadow-xs space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-black text-slate-900 dark:text-slate-100">
                    {row.name}
                  </div>
                  <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                    {row.sub}
                  </div>
                </div>
                <span className={`px-2 py-0.5 rounded-lg text-[10px] font-black ${row.color}`}>
                  {row.amount}
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div className={`h-full rounded-full ${row.bar}`} />
              </div>
            </div>
          ))}
        </div>
      ),
      ctaLabel: isEn ? "Go to Debts" : "Borçlarıma Git",
      ctaAction: "debts",
    },
    {
      id: "budget",
      eyebrow: isEn ? "INCOME & EXPENSES" : "GELİR & GİDER",
      title: isEn ? "Log and analyze your spending instantly" : "Harcamalarını anında kaydet ve analiz et",
      description: isEn
        ? "Track daily expenses by category, add your income, and see clearly where your money goes at month end."
        : "Günlük harcamalarını kategori bazlı takip et, gelirlerini ekle ve ay sonunda paranı nereye harcadığını net biçimde gör.",
      gradient: "from-emerald-500/20 via-teal-500/15 to-sky-500/10",
      accentText: "text-emerald-600 dark:text-emerald-400",
      accentBg: "bg-emerald-600",
      highlights: [
        {
          icon: <BarChart3 className="w-4 h-4 text-emerald-500" />,
          title: isEn ? "Visual Summaries" : "Grafikli Özetler",
          desc: isEn ? "Follow 7-day and monthly spending trends with clear charts." : "Son 7 gün ve aylık harcama trendlerini anlaşılır grafiklerle izle.",
        },
        {
          icon: <Wallet className="w-4 h-4 text-teal-500" />,
          title: isEn ? "Category Control" : "Kategori Bazlı Kontrol",
          desc: isEn ? "Balance your budget with grocery, bill, transport, and custom categories." : "Market, fatura, ulaşım ve özel kategorilerle bütçeni dengede tut.",
        },
        {
          icon: <ArrowRight className="w-4 h-4 text-sky-500" />,
          title: isEn ? "Quick Add Button" : "Hızlı Ekleme Düğmesi",
          desc: isEn ? "Record entries in one tap from the bar or the floating button." : "İster alttan ister yüzen butondan tek dokunuşla kayıt oluştur.",
        },
      ],
      renderVisual: () => (
        <div className="w-full max-w-[300px] mx-auto rounded-3xl bg-white/95 dark:bg-slate-900/95 border border-slate-200/80 dark:border-slate-800 p-4 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-400">{isEn ? "Weekly Breakdown" : "Haftalık Dağılım"}</span>
            <span className="text-[11px] font-black text-emerald-600 dark:text-emerald-400">
              {isEn ? "Balanced Budget" : "Dengeli Bütçe"}
            </span>
          </div>
          <div className="h-24 flex items-end justify-between gap-2 px-1">
            {[38, 66, 44, 82, 58, 28, 72].map((h, idx) => (
              <div key={idx} className="flex-1 flex flex-col items-center gap-1.5">
                <div
                  className={`w-full rounded-t-xl transition-all ${
                    idx === 6
                      ? "bg-emerald-500"
                      : "bg-sky-500/30 dark:bg-sky-400/25"
                  }`}
                  style={{ height: `${h}%` }}
                />
                <span className="text-[9px] font-bold text-slate-400">
                  {(isEn ? ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"] : ["Pt", "Sa", "Ça", "Pe", "Cu", "Ct", "Pz"])[idx]}
                </span>
              </div>
            ))}
          </div>
        </div>
      ),
      ctaLabel: isEn ? "Go to Expenses" : "Giderlere Git",
      ctaAction: "expenses",
    },
    {
      id: "widgets",
      eyebrow: isEn ? "WIDGETS & PERSONALIZATION" : "WİDGET & KİŞİSELLEŞTİRME",
      title: isEn ? "Home screen widgets and a look made for you" : "Ana ekran widget’ları ve sana özel görünüm",
      description: isEn
        ? "Check your spending summary from your phone home screen without opening the app; switch day, night, or system themes anytime."
        : "Uygulamayı açmadan telefon ana ekranından harcama özetini gör; gündüz, gece veya sistem temasını ve akış bandını ayarla.",
      gradient: "from-blue-500/20 via-indigo-500/15 to-violet-500/10",
      accentText: "text-blue-600 dark:text-blue-400",
      accentBg: "bg-blue-600",
      highlights: [
        {
          icon: <LayoutGrid className="w-4 h-4 text-blue-500" />,
          title: isEn ? "Home Screen Widgets" : "Ana Ekran Widget’ları",
          desc: isEn ? "4×3 Expense summary, 2×2 This month card, and 4×2 Upcoming debts." : "4×3 Harcama özeti, 2×2 Bu ay kartı ve 4×2 Yaklaşan borçlar.",
        },
        {
          icon: <Palette className="w-4 h-4 text-amber-500" />,
          title: isEn ? "Light, Dark & System Mode" : "Gündüz, Gece & Sistem Modu",
          desc: isEn ? "Automatically adapts to your phone's appearance." : "Telefonunun görünümüne otomatik uyum sağlar.",
        },
        {
          icon: <Smartphone className="w-4 h-4 text-violet-500" />,
          title: isEn ? "Clean & Grouped Settings" : "Sade & Gruplu Ayarlar",
          desc: isEn ? "Organized menu without clutter so you find things fast." : "İç içe olmayan, aradığını hemen bulacağın düzenli menü.",
        },
      ],
      renderVisual: () => (
        <div className="w-full max-w-[300px] mx-auto rounded-3xl bg-gradient-to-br from-[#0B63CE] to-indigo-700 p-4 text-white shadow-lg shadow-blue-600/25 space-y-3">
          <div className="flex items-center justify-between text-[11px] font-bold opacity-90">
            <span>Bütçem Pro Widget</span>
            <span>4×3</span>
          </div>
          <div className="text-lg font-black tracking-tight">{isEn ? "Expense Summary" : "Harcama Özeti"}</div>
          <div className="grid grid-cols-3 gap-2 pt-1">
            <div className="rounded-xl bg-white/20 py-2 text-center text-[10px] font-black">
              {isEn ? "+ Add" : "+ Ekle"}
            </div>
            <div className="rounded-xl bg-white/15 py-2 text-center text-[10px] font-bold">
              {isEn ? "Voice" : "Sesle"}
            </div>
            <div className="rounded-xl bg-white/15 py-2 text-center text-[10px] font-bold">
              {isEn ? "Receipt" : "Fiş"}
            </div>
          </div>
        </div>
      ),
      ctaLabel: isEn ? "Open Widgets" : "Widget’ları Aç",
      ctaAction: "widgets",
    },
    {
      id: "assistant",
      eyebrow: isEn ? "SMART ASSISTANT & MASCOT" : "AKILLI ASİSTAN & MASKOT",
      title: isEn ? "Choose your cute assistant buddy" : "Sevimli asistan arkadaşını seç",
      description: isEn
        ? "Pick from a robot or 5 cute animal characters. Tap for playful moves, rapid-tap for hearts and dizzy reactions!"
        : "Robot veya 5 sevimli hayvancık karakterinden istediğini seç. Tek tıkta farklı hareketler, ard arda tıkta kalp ve sersemleme tepkileri!",
      gradient: "from-cyan-500/20 via-sky-500/15 to-pink-500/15",
      accentText: "text-cyan-600 dark:text-cyan-400",
      accentBg: "bg-cyan-600",
      highlights: [
        {
          icon: <Sparkles className="w-4 h-4 text-cyan-500" />,
          title: isEn ? "6 Different Characters" : "6 Farklı Karakter",
          desc: isEn ? "Robot, Cat, Bunny, Bear, Penguin, and Puppy options." : "Robot, Kedi, Tavşan, Ayıcık, Penguen ve Köpekçik seçenekleri.",
        },
        {
          icon: <Smartphone className="w-4 h-4 text-pink-500" />,
          title: isEn ? "Draggable & Safe Positioning" : "Sürüklenebilir & Güvenli Konum",
          desc: isEn ? "Stays out of the way of bottom ads and buttons." : "Alt reklam ve butonların üstünü kapatmadan kenarda bekler.",
        },
        {
          icon: <ArrowRight className="w-4 h-4 text-sky-500" />,
          title: isEn ? "Long-Press to Open Assistant" : "Uzun Basıp Asistanı Aç",
          desc: isEn ? "Reach the smart assistant menu anytime with one gesture." : "Akıllı asistan menüsüne dilediğin an tek hareketle ulaş.",
        },
      ],
      renderVisual: () => (
        <div className="w-full max-w-[310px] mx-auto grid grid-cols-3 gap-2.5 py-2">
          {ASSISTANT_COMPANIONS.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl bg-white/95 dark:bg-slate-900/95 border border-slate-200/80 dark:border-slate-800 py-2.5 px-2 flex flex-col items-center gap-1 shadow-xs"
            >
              <CompanionAvatar id={item.id} className="w-10 h-11" />
              <span className="text-[10px] font-extrabold text-slate-700 dark:text-slate-200">
                {isEn ? item.nameEn : item.name}
              </span>
            </div>
          ))}
        </div>
      ),
      ctaLabel: isEn ? "Open Smart Assistant" : "Akıllı Asistanı Aç",
      ctaAction: "assistant",
    },
    {
      id: "security",
      eyebrow: isEn ? "SECURITY & CLOUD BACKUP" : "GÜVENLİK & BULUT YEDEKLEME",
      title: isEn ? "Encrypted data, backups always ready" : "Verilerin şifreli, yedeğin her an hazır",
      description: isEn
        ? "Protect your app with a 4-digit PIN lock. Export JSON backups, save to Google Drive, or sync with Firebase so you never lose a thing."
        : "4 haneli PIN kilidiyle uygulamanı koru. JSON yedek al, Google Drive’a kaydet veya Firebase bulut eşitlemesiyle cihaz değiştirsen bile hiçbir şey kaybetme.",
      gradient: "from-violet-500/20 via-indigo-500/15 to-emerald-500/10",
      accentText: "text-emerald-600 dark:text-emerald-400",
      accentBg: "bg-emerald-600",
      highlights: [
        {
          icon: <Lock className="w-4 h-4 text-emerald-500" />,
          title: isEn ? "4-Digit PIN & Recovery Question" : "4 Haneli PIN & Kurtarma Sorusu",
          desc: isEn ? "Only you can access your financial data." : "Şifrenle yalnızca sen erişebilirsin.",
        },
        {
          icon: <Cloud className="w-4 h-4 text-sky-500" />,
          title: isEn ? "Firebase Cloud Sync" : "Firebase Bulut Eşitleme",
          desc: isEn ? "Your data stays backed up in an encrypted cloud." : "Verilerin şifreli bulut ortamında yedekli kalır.",
        },
        {
          icon: <FileJson className="w-4 h-4 text-indigo-500" />,
          title: isEn ? "One-Tap Backup & Restore" : "Tek Dokunuşla Yedekle & Geri Yükle",
          desc: isEn ? "Download locally, save to Google Drive, or share." : "Cihaza indir, Google Drive’a kaydet veya paylaş.",
        },
      ],
      renderVisual: () => (
        <div className="w-full max-w-[300px] mx-auto rounded-3xl bg-white/95 dark:bg-slate-900/95 border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm flex flex-col items-center text-center space-y-3">
          <div className="w-16 h-16 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <ShieldCheck className="w-9 h-9" />
          </div>
          <div className="space-y-1">
            <div className="text-sm font-black text-slate-900 dark:text-white">
              {isEn ? "Full Data Control" : "Tam Veri Kontrolü"}
            </div>
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 leading-relaxed">
              {isEn
                ? "PIN lock, local backup, Google Drive, and account deletion are always available in Settings."
                : "PIN kilidi, yerel yedekleme, Google Drive ve hesap silme seçenekleri Ayarlar’da her an elinin altında."}
            </div>
          </div>
        </div>
      ),
      ctaLabel: isEn ? "Finish & Start" : "Tamamla & Başla",
      ctaAction: "overview",
    },
  ];
}

function buildOverviewCards(isEn: boolean) {
  return [
    {
      title: isEn ? "Net Balance & Summary" : "Net Bakiye & Özet",
      desc: isEn ? "View income, expenses, and debt balance at a glance." : "Gelir, gider ve borç dengeni tek bakışta gör.",
      icon: <Wallet className="w-5 h-5" />,
      cls: "bg-sky-500/15 text-sky-600 dark:text-sky-400",
    },
    {
      title: isEn ? "Debt & Installment Tracking" : "Borç & Taksit Takibi",
      desc: isEn ? "Track banks, subscriptions, AI tools, and housing finance." : "Banka, abonelik, AI ve konut finansmanı takipleri.",
      icon: <CreditCard className="w-5 h-5" />,
      cls: "bg-rose-500/15 text-rose-600 dark:text-rose-400",
    },
    {
      title: isEn ? "Smart Reminders" : "Akıllı Hatırlatıcılar",
      desc: isEn ? "Timely notifications for upcoming due dates." : "Vadesi yaklaşan ödemeler için zamanında bildirim.",
      icon: <Bell className="w-5 h-5" />,
      cls: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
    },
    {
      title: isEn ? "Home Screen Widgets" : "Ana Ekran Widget’ları",
      desc: isEn ? "Track expenses and debts without opening the app." : "Uygulamayı açmadan harcama ve borç takibi.",
      icon: <LayoutGrid className="w-5 h-5" />,
      cls: "bg-blue-500/15 text-blue-600 dark:text-blue-400",
    },
    {
      title: isEn ? "Mascot & Smart Assistant" : "Maskot & Akıllı Asistan",
      desc: isEn ? "6 animated characters and quick assistant access." : "6 animasyonlu karakter ve hızlı asistan erişimi.",
      icon: <Sparkles className="w-5 h-5" />,
      cls: "bg-cyan-500/15 text-cyan-600 dark:text-cyan-400",
    },
    {
      title: isEn ? "PIN & Cloud Backup" : "PIN & Bulut Yedekleme",
      desc: isEn ? "Encrypted protection, JSON and Google Drive backups." : "Şifreli koruma, JSON ve Google Drive yedekleri.",
      icon: <ShieldCheck className="w-5 h-5" />,
      cls: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
    },
  ];
}

export const AppShowcaseModal: React.FC<AppShowcaseModalProps> = ({
  isOpen,
  onClose,
  onNavigate,
  onOpenWidgets,
}) => {
  const { language } = useLanguage();
  const isEn = language === "en";
  const slides = useMemo(() => buildSlides(isEn), [isEn]);
  const overviewCards = useMemo(() => buildOverviewCards(isEn), [isEn]);

  const [mode, setMode] = useState<"tour" | "overview">("tour");
  const [slideIndex, setSlideIndex] = useState(0);
  const bodyRef = useRef<HTMLDivElement>(null);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    if (isOpen) {
      setSlideIndex(0);
      setMode("tour");
      requestAnimationFrame(() => {
        if (bodyRef.current) bodyRef.current.scrollTop = 0;
      });
    }
  }, [isOpen]);

  useEffect(() => {
    if (bodyRef.current) {
      bodyRef.current.scrollTop = 0;
    }
  }, [slideIndex, mode]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (mode === "tour" && e.key === "ArrowRight" && slideIndex < slides.length - 1) {
        setSlideIndex((i) => i + 1);
      }
      if (mode === "tour" && e.key === "ArrowLeft" && slideIndex > 0) {
        setSlideIndex((i) => i - 1);
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isOpen, mode, slideIndex, slides.length, onClose]);

  if (!isOpen || typeof document === "undefined") return null;

  const slide = slides[slideIndex];
  const isLast = slideIndex === slides.length - 1;

  const handleCta = () => {
    const action = slide.ctaAction;
    onClose();
    if (action === "widgets" && onOpenWidgets) {
      onOpenWidgets();
    } else if (action === "assistant" && onNavigate) {
      onNavigate("aiStrategy");
    } else if (action && onNavigate) {
      onNavigate(action);
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || mode !== "tour") return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const diff = touchStartX.current - endX;
    touchStartX.current = null;
    if (Math.abs(diff) < 55) return;
    if (diff > 0 && slideIndex < slides.length - 1) {
      setSlideIndex((i) => i + 1);
    } else if (diff < 0 && slideIndex > 0) {
      setSlideIndex((i) => i - 1);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[150000] flex items-center justify-center bg-slate-950/75 backdrop-blur-md p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? "Bütçem Pro Tour" : "Bütçem Pro Tanıtım"}
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 12 }}
        transition={{ duration: 0.22, ease: "easeOut" }}
        onClick={(e) => e.stopPropagation()}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="w-full max-w-lg max-h-[90dvh] flex flex-col bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-[28px] shadow-2xl overflow-hidden"
      >
        {/* Top Header */}
        <div className="px-4 py-3.5 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-3 shrink-0 bg-white/95 dark:bg-slate-950/95">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/logo.png"
              alt="Bütçem Pro"
              className="w-8 h-8 rounded-xl object-contain bg-slate-100 dark:bg-slate-900 p-0.5 border border-slate-200/70 dark:border-slate-800 shrink-0"
            />
            <div className="min-w-0">
              <div className="text-sm font-black text-slate-900 dark:text-white leading-tight truncate">
                {isEn ? "Bütçem Pro Tour" : "Bütçem Pro Tanıtım"}
              </div>
              <div className="text-[10.5px] font-semibold text-slate-500 dark:text-slate-400">
                {mode === "tour"
                  ? isEn
                    ? `Step ${slideIndex + 1} / ${slides.length}`
                    : `Adım ${slideIndex + 1} / ${slides.length}`
                  : isEn
                    ? "All Features"
                    : "Tüm Özellikler"}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center bg-slate-100 dark:bg-slate-900 p-0.5 rounded-xl border border-slate-200/70 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setMode("tour")}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-black transition cursor-pointer ${
                  mode === "tour"
                    ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs"
                    : "text-slate-500 dark:text-slate-400"
                }`}
              >
                {isEn ? "Tour" : "Tur"}
              </button>
              <button
                type="button"
                onClick={() => setMode("overview")}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-black transition cursor-pointer ${
                  mode === "overview"
                    ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs"
                    : "text-slate-500 dark:text-slate-400"
                }`}
              >
                {isEn ? "Summary" : "Özet"}
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-900 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center transition cursor-pointer"
              aria-label={isEn ? "Close" : "Kapat"}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div
          ref={bodyRef}
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain [overflow-anchor:none]"
        >
          {mode === "tour" ? (
            <AnimatePresence mode="wait">
              <motion.div
                key={slide.id}
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -16 }}
                transition={{ duration: 0.2, ease: "easeOut" }}
                className="p-5 space-y-5"
              >
                {/* Hero Visual Stage */}
                <div
                  className={`rounded-3xl bg-gradient-to-br ${slide.gradient} border border-slate-200/70 dark:border-slate-800/80 p-4`}
                >
                  {slide.renderVisual()}
                </div>

                {/* Copy */}
                <div className="space-y-1.5 text-center px-1">
                  <div className={`text-[10.5px] font-black uppercase tracking-[0.16em] ${slide.accentText}`}>
                    {slide.eyebrow}
                  </div>
                  <h2 className="text-xl font-black text-slate-900 dark:text-white tracking-tight leading-snug">
                    {slide.title}
                  </h2>
                  <p className="text-[13px] font-medium text-slate-600 dark:text-slate-300 leading-relaxed">
                    {slide.description}
                  </p>
                </div>

                {/* Highlights */}
                <div className="bg-slate-50 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800 rounded-2xl divide-y divide-slate-200/60 dark:divide-slate-800/80 overflow-hidden">
                  {slide.highlights.map((h) => (
                    <div key={h.title} className="px-3.5 py-3 flex items-start gap-3">
                      <div className="w-8 h-8 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 flex items-center justify-center shrink-0 mt-0.5 shadow-xs">
                        {h.icon}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-black text-slate-900 dark:text-slate-100">
                          {h.title}
                        </div>
                        <div className="text-[11.5px] font-medium text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                          {h.desc}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            </AnimatePresence>
          ) : (
            <div className="p-5 space-y-5">
              {/* Overview Hero */}
              <div className="rounded-3xl bg-gradient-to-br from-sky-600 via-indigo-600 to-cyan-700 p-5 text-white shadow-md flex items-center gap-4">
                <div className="w-16 h-16 rounded-2xl bg-white p-1.5 shadow-md shrink-0">
                  <img
                    src="/logo.png"
                    alt="Bütçem Pro"
                    className="w-full h-full object-contain rounded-xl"
                  />
                </div>
                <div className="min-w-0">
                  <h2 className="text-lg font-black leading-tight">
                    Bütçem Pro
                  </h2>
                  <p className="text-xs text-sky-100 font-medium leading-relaxed mt-1">
                    {isEn
                      ? "Income, expenses, debts, installments, widgets, and smart backup in one app."
                      : "Gelir, gider, borç, taksit, widget ve akıllı yedekleme tek uygulamada."}
                  </p>
                </div>
              </div>

              {/* Clean 2-col Feature Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {overviewCards.map((card) => (
                  <div
                    key={card.title}
                    className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 space-y-2"
                  >
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${card.cls}`}>
                      {card.icon}
                    </div>
                    <div className="text-sm font-black text-slate-900 dark:text-white">
                      {card.title}
                    </div>
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400 leading-relaxed">
                      {card.desc}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer Controls */}
        <div className="px-4 py-3.5 border-t border-slate-100 dark:border-slate-800/80 bg-white/95 dark:bg-slate-950/95 shrink-0 space-y-3">
          {mode === "tour" && (
            <div className="flex items-center justify-center gap-1.5">
              {slides.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSlideIndex(idx)}
                  aria-label={isEn ? `Step ${idx + 1}` : `Adım ${idx + 1}`}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    idx === slideIndex
                      ? `w-6 ${slide.accentBg}`
                      : "w-2 bg-slate-300 dark:bg-slate-700 hover:bg-slate-400"
                  }`}
                />
              ))}
            </div>
          )}

          {mode === "tour" ? (
            <div className="flex items-center gap-2.5">
              {slideIndex > 0 ? (
                <button
                  type="button"
                  onClick={() => setSlideIndex((i) => Math.max(0, i - 1))}
                  className="h-11 px-4 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-900 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-black flex items-center justify-center gap-1 transition cursor-pointer shrink-0"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>{isEn ? "Back" : "Geri"}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onClose}
                  className="h-11 px-4 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-900 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-bold transition cursor-pointer shrink-0"
                >
                  {isEn ? "Close" : "Kapat"}
                </button>
              )}

              {!isLast ? (
                <button
                  type="button"
                  onClick={() => setSlideIndex((i) => Math.min(slides.length - 1, i + 1))}
                  className={`flex-1 h-11 rounded-2xl ${slide.accentBg} hover:brightness-110 text-white text-sm font-black flex items-center justify-center gap-1.5 shadow-sm transition active:scale-[0.98] cursor-pointer`}
                >
                  <span>{isEn ? "Next" : "İleri"}</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleCta}
                  className="flex-1 h-11 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-black flex items-center justify-center gap-1.5 shadow-sm transition active:scale-[0.98] cursor-pointer"
                >
                  <span>{isEn ? "Let's Start" : "Başlayalım"}</span>
                  <Check className="w-4 h-4 stroke-[3]" />
                </button>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="w-full h-11 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-black transition active:scale-[0.98] cursor-pointer"
            >
              {isEn ? "Done, Close" : "Tamam, Kapat"}
            </button>
          )}
        </div>
      </motion.div>
    </div>,
    document.body
  );
};
