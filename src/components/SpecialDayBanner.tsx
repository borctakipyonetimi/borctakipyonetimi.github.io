import React, { useMemo, useState, useCallback } from "react";
import { motion, AnimatePresence } from "motion/react";
import { X, Sparkles, CalendarDays, EyeOff, PartyPopper } from "lucide-react";
import confetti from "canvas-confetti";
import {
  formatMMDDLabel,
  type SpecialDay,
  type SpecialDayCategory,
} from "../utils/specialDays";
import { useLanguage } from "../context/LanguageContext";
import type { TranslationKey } from "../utils/translations";

interface SpecialDayBannerProps {
  specialDays: SpecialDay[];
  onDismissToday: (specialDayId: string) => void;
  onCloseTemporary?: (specialDayId: string) => void;
  colorTheme?: string;
}

interface CategoryThemeConfig {
  cardClass: string;
  badgeClass: string;
  badgeKey: TranslationKey;
  subTextClass: string;
  iconBgClass: string;
  actionBtnClass: string;
  allowCelebrationFx: boolean;
  sparkleColors: string[];
}

function getCategoryConfig(category: SpecialDayCategory, colorTheme: string): CategoryThemeConfig {
  switch (category) {
    case "new_year":
      return {
        cardClass:
          "bg-gradient-to-br from-slate-900 via-indigo-950 to-emerald-950 text-white border border-amber-400/40 shadow-lg shadow-indigo-950/30",
        badgeClass: "bg-amber-400/20 text-amber-200 border border-amber-300/35",
        badgeKey: "special_day_badge_new_year",
        subTextClass: "text-indigo-100/90",
        iconBgClass: "bg-gradient-to-br from-amber-400/25 to-emerald-400/20 border border-amber-300/35",
        actionBtnClass: "bg-amber-400/20 hover:bg-amber-400/30 text-amber-100 border border-amber-300/35",
        allowCelebrationFx: true,
        sparkleColors: ["#FBBF24", "#34D399", "#A5B4FC", "#FDE68A"],
      };
    case "birthday":
      return {
        cardClass:
          "bg-gradient-to-br from-fuchsia-700 via-purple-700 to-amber-600 text-white border border-amber-200/40 shadow-lg shadow-fuchsia-900/25",
        badgeClass: "bg-white/20 text-amber-100 border border-white/30",
        badgeKey: "special_day_badge_birthday",
        subTextClass: "text-purple-50/95",
        iconBgClass: "bg-white/20 border border-white/30",
        actionBtnClass: "bg-white/20 hover:bg-white/30 text-white border border-white/30",
        allowCelebrationFx: true,
        sparkleColors: ["#FDE68A", "#F9A8D4", "#C4B5FD", "#6EE7B7"],
      };
    case "national":
      return {
        cardClass:
          "bg-gradient-to-br from-red-700 via-rose-700 to-red-900 text-white border border-red-400/40 shadow-lg shadow-red-950/25",
        badgeClass: "bg-white/15 text-white border border-white/25",
        badgeKey: "special_day_badge_national",
        subTextClass: "text-red-50/90",
        iconBgClass: "bg-white/15 border border-white/25",
        actionBtnClass: "bg-white/15 hover:bg-white/25 text-white border border-white/25",
        allowCelebrationFx: false,
        sparkleColors: [],
      };
    case "commemoration":
      return {
        cardClass:
          "bg-gradient-to-br from-slate-800 via-slate-900 to-zinc-900 text-slate-100 border border-slate-500/40 shadow-md",
        badgeClass: "bg-slate-700/80 text-slate-200 border border-slate-500/40",
        badgeKey: "special_day_badge_commemoration",
        subTextClass: "text-slate-300",
        iconBgClass: "bg-slate-700/60 border border-slate-500/35",
        actionBtnClass: "bg-slate-700/60 text-slate-200 border border-slate-500/35",
        allowCelebrationFx: false,
        sparkleColors: [],
      };
    case "religious":
      return {
        cardClass:
          "bg-gradient-to-br from-emerald-700 via-teal-700 to-emerald-900 text-white border border-emerald-300/35 shadow-lg shadow-emerald-950/25",
        badgeClass: "bg-amber-300/20 text-amber-100 border border-amber-200/35",
        badgeKey: "special_day_badge_religious",
        subTextClass: "text-emerald-50/90",
        iconBgClass: "bg-white/15 border border-emerald-200/30",
        actionBtnClass: "bg-white/15 hover:bg-white/25 text-white border border-white/25",
        allowCelebrationFx: true,
        sparkleColors: ["#FDE68A", "#6EE7B7", "#5EEAD4", "#FFFFFF"],
      };
    case "celebration":
    default: {
      const themeAccent =
        colorTheme === "green"
          ? "from-emerald-600 via-teal-600 to-green-800 border-emerald-300/40"
          : colorTheme === "purple"
          ? "from-violet-600 via-purple-700 to-indigo-800 border-violet-300/40"
          : colorTheme === "rose" || colorTheme === "coral"
          ? "from-rose-600 via-pink-600 to-orange-700 border-rose-300/40"
          : colorTheme === "amber" || colorTheme === "copper"
          ? "from-amber-600 via-orange-600 to-yellow-800 border-amber-300/40"
          : "from-indigo-600 via-blue-700 to-indigo-900 border-indigo-300/40";
      return {
        cardClass: `bg-gradient-to-br ${themeAccent} text-white border shadow-lg`,
        badgeClass: "bg-white/20 text-white border border-white/30",
        badgeKey: "special_day_badge_celebration",
        subTextClass: "text-white/90",
        iconBgClass: "bg-white/15 border border-white/25",
        actionBtnClass: "bg-white/15 hover:bg-white/25 text-white border border-white/25",
        allowCelebrationFx: true,
        sparkleColors: ["#FDE68A", "#A5B4FC", "#6EE7B7", "#FFFFFF"],
      };
    }
  }
}

const SPARKLE_POSITIONS = [
  { top: "14%", left: "6%", size: 12, delay: "0s", duration: "2.8s" },
  { top: "22%", right: "10%", size: 14, delay: "0.6s", duration: "3.2s" },
  { bottom: "18%", left: "18%", size: 10, delay: "1.1s", duration: "2.6s" },
  { top: "55%", right: "24%", size: 11, delay: "0.3s", duration: "3.4s" },
  { bottom: "16%", right: "6%", size: 13, delay: "1.5s", duration: "2.9s" },
];

const SpecialDayBadgeGraphic: React.FC<{ day: SpecialDay }> = ({ day }) => {
  if (day.category === "new_year") {
    const displayYear = day.id === "yilbasi-arifesi" ? new Date().getFullYear() + 1 : new Date().getFullYear();
    return (
      <div className="relative flex flex-col items-center justify-center w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-br from-amber-400/30 to-emerald-400/20 border border-amber-300/40 shrink-0 select-none shadow-inner">
        <span className="text-xl sm:text-2xl leading-none special-float">{day.emoji || "✨"}</span>
        <span className="text-[9px] font-black tracking-wider text-amber-200 mt-0.5 leading-none">
          {displayYear}
        </span>
      </div>
    );
  }

  return (
    <div className="relative flex items-center justify-center w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-white/15 border border-white/25 shrink-0 select-none shadow-inner">
      <span className="text-2xl sm:text-3xl leading-none filter drop-shadow-sm special-float">
        {day.emoji || "🎉"}
      </span>
    </div>
  );
};

export const SpecialDayBanner: React.FC<SpecialDayBannerProps> = ({
  specialDays,
  onDismissToday,
  onCloseTemporary,
  colorTheme = "default",
}) => {
  const { language, tKey } = useLanguage();
  const [activeIndex, setActiveIndex] = useState(0);

  const safeDays = useMemo(() => (Array.isArray(specialDays) ? specialDays.filter(Boolean) : []), [specialDays]);
  const currentIndex = safeDays.length > 0 ? Math.min(activeIndex, safeDays.length - 1) : 0;
  const activeDay = safeDays[currentIndex] || null;

  const handleCelebrate = useCallback((day: SpecialDay, cfg: CategoryThemeConfig) => {
    if (!cfg.allowCelebrationFx) return;
    try {
      confetti({
        particleCount: 40,
        spread: 68,
        startVelocity: 26,
        origin: { y: 0.45 },
        colors: cfg.sparkleColors.length > 0 ? cfg.sparkleColors : undefined,
        disableForReducedMotion: true,
      });
    } catch {
      // ignore confetti errors in restricted webviews
    }
  }, []);

  if (!activeDay) return null;

  const cfg = getCategoryConfig(activeDay.category, colorTheme);
  const dateLabel = activeDay.mmdd
    ? formatMMDDLabel(activeDay.mmdd, language)
    : formatMMDDLabel(
        `${String(activeDay.month).padStart(2, "0")}-${String(activeDay.day).padStart(2, "0")}`,
        language
      );

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={activeDay.id}
        initial={{ opacity: 0, y: -8, scale: 0.99 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -8, scale: 0.98 }}
        transition={{ duration: 0.28, ease: "easeOut" }}
        className={`relative mb-3.5 p-3.5 sm:p-4 rounded-2xl overflow-hidden ${cfg.cardClass}`}
        role="status"
        aria-live="polite"
      >
        {/* Hafif GPU tabanlı yıldız/parıltı katmanı (Anma günlerinde devre dışı) */}
        {cfg.allowCelebrationFx && (
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            <div className="absolute -top-10 -right-10 w-36 h-36 rounded-full bg-white/10 blur-2xl" />
            {SPARKLE_POSITIONS.map((pos, idx) => (
              <svg
                key={idx}
                viewBox="0 0 24 24"
                width={pos.size}
                height={pos.size}
                fill={cfg.sparkleColors[idx % cfg.sparkleColors.length] || "#FDE68A"}
                className="absolute special-twinkle opacity-75"
                style={{
                  top: pos.top,
                  bottom: (pos as any).bottom,
                  left: pos.left,
                  right: (pos as any).right,
                  animationDelay: pos.delay,
                  animationDuration: pos.duration,
                }}
              >
                <path d="M12 0L14.6 9.4L24 12L14.6 14.6L12 24L9.4 14.6L0 12L9.4 9.4L12 0Z" />
              </svg>
            ))}
          </div>
        )}

        <div className="relative z-10 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <SpecialDayBadgeGraphic day={activeDay} />

            <div className="min-w-0 flex-1">
              {/* Üst Rozet ve Tarih */}
              <div className="flex items-center gap-1.5 flex-wrap mb-1">
                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-black uppercase tracking-wider ${cfg.badgeClass}`}>
                  {cfg.allowCelebrationFx && <Sparkles className="w-2.5 h-2.5" />}
                  {tKey(cfg.badgeKey)}
                </span>
                {dateLabel && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-white/75">
                    <CalendarDays className="w-3 h-3" />
                    {dateLabel}
                  </span>
                )}
              </div>

              {/* Başlık & Kutlama Mesajı */}
              <h4 className="text-xs sm:text-sm font-black tracking-tight text-white leading-snug">
                {activeDay.title}
              </h4>
              <p className={`text-[11px] sm:text-xs font-medium leading-relaxed mt-0.5 ${cfg.subTextClass}`}>
                {activeDay.message}
              </p>

              {/* Alt Eylemler */}
              <div className="flex items-center gap-2 flex-wrap mt-2.5">
                {cfg.allowCelebrationFx && (
                  <button
                    type="button"
                    onClick={() => handleCelebrate(activeDay, cfg)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition cursor-pointer active:scale-95 ${cfg.actionBtnClass}`}
                  >
                    <PartyPopper className="w-3.5 h-3.5" />
                    <span>{tKey("special_day_celebrate_btn")}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onDismissToday(activeDay.id)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-white/80 hover:text-white hover:bg-white/10 transition cursor-pointer"
                >
                  <EyeOff className="w-3 h-3" />
                  <span>{tKey("special_day_dismiss_today")}</span>
                </button>

                {safeDays.length > 1 && (
                  <div className="flex items-center gap-1 ml-auto">
                    {safeDays.map((d, idx) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => setActiveIndex(idx)}
                        className={`w-2 h-2 rounded-full transition cursor-pointer ${
                          idx === currentIndex ? "bg-white scale-110" : "bg-white/40 hover:bg-white/70"
                        }`}
                        title={d.name}
                        aria-label={d.name}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Kapat Butonu (bugün için bir daha gösterme kaydını da tutar) */}
          <button
            type="button"
            onClick={() => (onCloseTemporary ? onCloseTemporary(activeDay.id) : onDismissToday(activeDay.id))}
            className="p-1.5 rounded-xl text-white/80 hover:text-white hover:bg-white/15 transition shrink-0 cursor-pointer"
            title={tKey("special_day_close")}
            aria-label={tKey("special_day_close")}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </motion.div>
    </AnimatePresence>
  );
};
