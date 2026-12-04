/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { ArrowLeft, Award, CheckCircle2, Droplets, Flame, PlusCircle, RotateCcw, Sparkles, Sprout, Volume2, VolumeX, X } from "lucide-react";
import { motion } from "motion/react";
import { MoneyFlowerProgress, MoneyFlowersState } from "../types";
import {
  createEmptyFlowerProgress,
  DEFAULT_BLOOM_POINTS,
  FLOWER_STAGE_LABELS,
  getLocalDateKey,
  MAX_FLOWER_STAGE,
  MONEY_FLOWERS_CATALOG,
  MoneyFlowerDefinition,
} from "../data/moneyFlowers";

interface MoneyFlowersGardenProps {
  state: MoneyFlowersState;
  onSelectFlower: (flowerId: string) => void;
  onWaterSelectedFlower: () => { ok: boolean; reason?: string; bloomed?: boolean; earnedPoints?: number };
  onPlantSeed: () => { ok: boolean; reason?: string; plantedName?: string };
  onRestartBloomedFlower: (flowerId: string) => void;
  onDismissMonthlyNotice?: () => void;
  onNavigate: (tabId: string) => void;
  colorTheme?: string;
}

const playGardenTone = (kind: "water" | "bloom" | "select") => {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    if (kind === "water") {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(980, now + 0.14);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.24);
    } else if (kind === "bloom") {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        const start = now + idx * 0.07;
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.07, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.26);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.28);
      });
    } else {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(640, now);
      gain.gain.setValueAtTime(0.04, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.12);
    }

    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 600);
  } catch {
    // Web Audio unavailable in silent/restricted environments
  }
};

interface FlowerStageArtworkProps {
  flower: MoneyFlowerDefinition;
  stage: number;
  sizeClass?: string;
  compact?: boolean;
  showBees?: boolean;
}

const AnimatedBeeSvg: React.FC<{
  x: number;
  y: number;
  variant: "left" | "right";
}> = ({ x, y, variant }) => (
  <g transform={`translate(${x}, ${y})`}>
    <g className={variant === "left" ? "bee-orbit-left" : "bee-orbit-right"}>
      {/* Soft nectar trail & golden honey drop */}
      <circle cx={variant === "left" ? 13 : -13} cy="9" r="2.2" fill="#F59E0B" fillOpacity="0.85" />
      <circle cx={variant === "left" ? 17 : -17} cy="13" r="1.4" fill="#FDE047" fillOpacity="0.8" />
      {/* Fluttering wings */}
      <g className="bee-wing-flutter">
        <ellipse cx="-2.5" cy="-6" rx="4.6" ry="3.2" transform="rotate(-24 -2.5 -6)" fill="#E0F2FE" fillOpacity="0.92" stroke="#7DD3FC" strokeWidth="0.7" />
        <ellipse cx="2.8" cy="-6" rx="4.2" ry="3" transform="rotate(22 2.8 -6)" fill="#E0F2FE" fillOpacity="0.92" stroke="#7DD3FC" strokeWidth="0.7" />
      </g>
      {/* Bee body */}
      <ellipse cx="0" cy="0" rx="8.2" ry="5.6" fill="#FACC15" stroke="#78350F" strokeWidth="1.2" />
      {/* Stripes */}
      <path d="M-2.5 -5 C-2 0 -2 0 -2.5 5" stroke="#1E293B" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M1.8 -5.3 C2.3 0 2.3 0 1.8 5.3" stroke="#1E293B" strokeWidth="1.8" strokeLinecap="round" />
      {/* Head & eye */}
      <circle cx={variant === "left" ? 6.5 : -6.5} cy="-0.6" r="2.8" fill="#1E293B" />
      <circle cx={variant === "left" ? 7.3 : -7.3} cy="-1.2" r="0.8" fill="#FFFFFF" />
      {/* Honey bucket */}
      <path d="M-1 4.5 C-1 7.8 2 8.2 2.5 4.8 Z" fill="#F59E0B" />
    </g>
  </g>
);

const FlowerBloomHead: React.FC<{
  flower: MoneyFlowerDefinition;
  scale: number;
  isBud?: boolean;
}> = ({ flower, scale, isBud = false }) => {
  const { petalPrimary, petalSecondary, centerColor, shape } = flower;

  if (isBud) {
    return (
      <g transform={`translate(100, 82) scale(${scale})`}>
        <path
          d="M0 -22 C-12 -10 -11 10 0 14 C11 10 12 -10 0 -22 Z"
          fill={petalPrimary}
          stroke={petalSecondary}
          strokeWidth="1.8"
        />
        <path d="M-8 6 C-4 14 4 14 8 6 C4 12 -4 12 -8 6 Z" fill="#10B981" />
        <path d="M-3 -14 C-1 -6 0 2 0 10" stroke={petalSecondary} strokeOpacity="0.65" strokeWidth="1.5" strokeLinecap="round" />
      </g>
    );
  }

  return (
    <g transform={`translate(100, 72) scale(${scale})`}>
      {shape === "tulip" && (
        <g>
          <path d="M-16 8 C-24 -10 -16 -32 -4 -28 C-2 -14 -4 0 -16 8 Z" fill={petalSecondary} />
          <path d="M16 8 C24 -10 16 -32 4 -28 C2 -14 4 0 16 8 Z" fill={petalSecondary} />
          <path d="M0 -34 C-14 -24 -16 6 0 14 C16 6 14 -24 0 -34 Z" fill={petalPrimary} />
          <circle cx="0" cy="-6" r="5" fill={centerColor} />
        </g>
      )}

      {shape === "sunflower" && (
        <g>
          {Array.from({ length: 12 }).map((_, idx) => (
            <ellipse
              key={idx}
              cx="0"
              cy="-22"
              rx="6"
              ry="13"
              transform={`rotate(${idx * 30})`}
              fill={idx % 2 === 0 ? petalPrimary : petalSecondary}
            />
          ))}
          <circle cx="0" cy="0" r="13" fill={centerColor} stroke={petalSecondary} strokeWidth="2.5" />
          <circle cx="-4" cy="-3" r="2" fill="#FEF08A" fillOpacity="0.6" />
        </g>
      )}

      {shape === "lotus" && (
        <g>
          <ellipse cx="-18" cy="2" rx="12" ry="7" transform="rotate(-24 -18 2)" fill={petalSecondary} />
          <ellipse cx="18" cy="2" rx="12" ry="7" transform="rotate(24 18 2)" fill={petalSecondary} />
          <ellipse cx="-11" cy="-8" rx="8" ry="15" transform="rotate(-26 -11 -8)" fill={petalPrimary} />
          <ellipse cx="11" cy="-8" rx="8" ry="15" transform="rotate(26 11 -8)" fill={petalPrimary} />
          <ellipse cx="0" cy="-12" rx="9" ry="18" fill={petalSecondary} stroke={petalPrimary} strokeWidth="1.6" />
          <circle cx="0" cy="-2" r="5.5" fill={centerColor} />
        </g>
      )}

      {shape === "rose" && (
        <g>
          <circle cx="-11" cy="-3" r="13" fill={petalSecondary} />
          <circle cx="11" cy="-3" r="13" fill={petalSecondary} />
          <circle cx="0" cy="-12" r="14" fill={petalPrimary} />
          <circle cx="0" cy="3" r="13" fill={petalPrimary} />
          <path
            d="M-6 -4 C-8 -12 6 -14 8 -6 C9 2 -3 7 -8 1 C-4 4 4 2 3 -4 C2 -7 -2 -6 -2 -3"
            fill="none"
            stroke={centerColor}
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </g>
      )}

      {shape === "orchid" && (
        <g>
          <ellipse cx="0" cy="-20" rx="8" ry="14" fill={petalSecondary} />
          <ellipse cx="-18" cy="-4" rx="13" ry="8" transform="rotate(-14 -18 -4)" fill={petalPrimary} />
          <ellipse cx="18" cy="-4" rx="13" ry="8" transform="rotate(14 18 -4)" fill={petalPrimary} />
          <ellipse cx="-11" cy="12" rx="8" ry="12" transform="rotate(28 -11 12)" fill={petalSecondary} />
          <ellipse cx="11" cy="12" rx="8" ry="12" transform="rotate(-28 11 12)" fill={petalSecondary} />
          <circle cx="0" cy="1" r="7.5" fill={centerColor} stroke={petalPrimary} strokeWidth="2" />
        </g>
      )}

      {shape === "lavender" && (
        <g>
          <line x1="0" y1="14" x2="0" y2="-32" stroke="#059669" strokeWidth="3.5" strokeLinecap="round" />
          {[
            [-7, -26], [7, -26],
            [-9, -17], [9, -17],
            [-10, -8], [10, -8],
            [-8, 1], [8, 1],
            [0, -33],
          ].map(([cx, cy], idx) => (
            <ellipse
              key={idx}
              cx={cx}
              cy={cy}
              rx="6.2"
              ry="7.5"
              fill={idx % 2 === 0 ? petalPrimary : petalSecondary}
            />
          ))}
          <circle cx="0" cy="-16" r="3" fill={centerColor} />
        </g>
      )}

      {shape === "daisy" && (
        <g>
          {Array.from({ length: 10 }).map((_, idx) => (
            <ellipse
              key={idx}
              cx="0"
              cy="-19"
              rx="5.5"
              ry="13"
              transform={`rotate(${idx * 36})`}
              fill={idx % 2 === 0 ? petalSecondary : petalPrimary}
            />
          ))}
          <circle cx="0" cy="0" r="9.5" fill={centerColor} stroke="#FFFFFF" strokeWidth="1.5" />
        </g>
      )}

      {shape === "clover" && (
        <g>
          <circle cx="-11" cy="-11" r="11.5" fill={petalPrimary} />
          <circle cx="11" cy="-11" r="11.5" fill={petalSecondary} />
          <circle cx="-11" cy="9" r="11.5" fill={petalSecondary} />
          <circle cx="11" cy="9" r="11.5" fill={petalPrimary} />
          <circle cx="0" cy="-1" r="6" fill={centerColor} />
        </g>
      )}
    </g>
  );
};

export const FlowerStageArtwork: React.FC<FlowerStageArtworkProps> = ({
  flower,
  stage,
  sizeClass = "w-56 h-56",
  compact = false,
  showBees = false,
}) => {
  const uid = useId().replace(/:/g, "");
  const potGradId = `pot-${uid}`;
  const soilGradId = `soil-${uid}`;
  const leafGradId = `leaf-${uid}`;
  const safeStage = Math.max(0, Math.min(MAX_FLOWER_STAGE, stage));

  return (
    <svg
      viewBox="0 0 200 200"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={sizeClass}
      aria-label={`${flower.name} - ${FLOWER_STAGE_LABELS[safeStage]}`}
    >
      <defs>
        <linearGradient id={potGradId} x1="65" y1="142" x2="135" y2="188" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F59E0B" />
          <stop offset="55%" stopColor="#D97706" />
          <stop offset="100%" stopColor="#92400E" />
        </linearGradient>
        <linearGradient id={soilGradId} x1="62" y1="138" x2="138" y2="152" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#78350F" />
          <stop offset="100%" stopColor="#451A03" />
        </linearGradient>
        <linearGradient id={leafGradId} x1="55" y1="90" x2="145" y2="145" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#34D399" />
          <stop offset="65%" stopColor="#10B981" />
          <stop offset="100%" stopColor="#047857" />
        </linearGradient>
      </defs>

      {/* Soft Stage Aura */}
      {safeStage >= 3 && !compact && (
        <circle
          cx="100"
          cy="76"
          r={safeStage === 4 ? 58 : 42}
          fill={flower.glowColor}
          className="flower-soft-glow"
        />
      )}

      {/* Terracotta / Gold Planter Pot */}
      <ellipse cx="100" cy="186" rx="44" ry="7" fill="#0F172A" fillOpacity="0.16" />
      <path
        d="M66 146 H134 L125 184 C124 187 121 189 117 189 H83 C79 189 76 187 75 184 Z"
        fill={`url(#${potGradId})`}
      />
      <rect x="58" y="136" width="84" height="14" rx="7" fill="#FBBF24" stroke="#B45309" strokeWidth="1.5" />
      <ellipse cx="100" cy="138" rx="34" ry="5.5" fill={`url(#${soilGradId})`} />

      {/* Stage 0: Seed nestled in soil */}
      {safeStage === 0 && (
        <g>
          <ellipse cx="100" cy="135" rx="9" ry="6" fill="#D97706" stroke="#FEF3C7" strokeWidth="1.4" />
          <path d="M96 134 C99 131 102 131 104 134" stroke="#FEF3C7" strokeWidth="1.4" strokeLinecap="round" />
        </g>
      )}

      {/* Stage 1: Tiny Sprout */}
      {safeStage === 1 && (
        <g>
          <path d="M100 137 V112" stroke="#10B981" strokeWidth="4.5" strokeLinecap="round" />
          <g className="flower-leaf-sway">
            <path d="M100 116 C87 114 82 103 86 98 C93 99 99 107 100 116 Z" fill={`url(#${leafGradId})`} />
          </g>
          <g className="flower-leaf-sway-alt">
            <path d="M100 118 C113 116 118 105 114 100 C107 101 101 109 100 118 Z" fill={`url(#${leafGradId})`} />
          </g>
        </g>
      )}

      {/* Stage 2+: Sturdy Stem & Rich Leaves */}
      {safeStage >= 2 && (
        <g>
          <path
            d={safeStage === 2 ? "M100 137 V92" : "M100 137 V76"}
            stroke="#059669"
            strokeWidth="5.5"
            strokeLinecap="round"
          />
          <g className="flower-leaf-sway">
            <path
              d="M99 124 C74 122 61 108 63 97 C76 96 92 108 99 124 Z"
              fill={`url(#${leafGradId})`}
              stroke="#6EE7B7"
              strokeOpacity="0.45"
              strokeWidth="1.2"
            />
          </g>
          <g className="flower-leaf-sway-alt">
            <path
              d="M101 117 C126 115 139 101 137 90 C124 89 108 101 101 117 Z"
              fill={`url(#${leafGradId})`}
              stroke="#6EE7B7"
              strokeOpacity="0.45"
              strokeWidth="1.2"
            />
          </g>
          {safeStage >= 3 && (
            <g className="flower-leaf-sway">
              <path
                d="M99 100 C82 97 74 87 77 79 C87 80 95 89 99 100 Z"
                fill={`url(#${leafGradId})`}
              />
            </g>
          )}
        </g>
      )}

      {/* Stage 3: Budding Crown */}
      {safeStage === 3 && (
        <g className="flower-head-bob">
          <FlowerBloomHead flower={flower} scale={1.1} isBud />
        </g>
      )}

      {/* Stage 4: Full Radiant Bloom */}
      {safeStage === 4 && (
        <g className="flower-head-bob">
          <FlowerBloomHead flower={flower} scale={1.18} />
        </g>
      )}

      {/* Sparkles & Bees Collecting Honey for Full Bloom */}
      {safeStage === 4 && !compact && (
        <>
          <circle cx="52" cy="48" r="3" fill="#FDE047" />
          <circle cx="148" cy="44" r="3.5" fill="#38BDF8" />
          <circle cx="154" cy="84" r="2.2" fill="#F472B6" />
          <circle cx="46" cy="88" r="2.2" fill="#34D399" />
          {showBees && (
            <>
              <AnimatedBeeSvg x={46} y={56} variant="left" />
              <AnimatedBeeSvg x={152} y={50} variant="right" />
            </>
          )}
        </>
      )}
    </svg>
  );
};

export const MoneyFlowersGarden: React.FC<MoneyFlowersGardenProps> = ({
  state,
  onSelectFlower,
  onWaterSelectedFlower,
  onPlantSeed,
  onRestartBloomedFlower,
  onDismissMonthlyNotice,
  onNavigate,
  colorTheme = "default",
}) => {
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem("garden_sound_enabled") !== "false";
    } catch {
      return true;
    }
  });
  const [splashKey, setSplashKey] = useState(0);
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);
  const bannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    };
  }, []);

  const showTempBanner = useCallback((msg: string) => {
    setFeedbackBanner(msg);
    if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    bannerTimerRef.current = setTimeout(() => setFeedbackBanner(null), 3200);
  }, []);

  const todayStr = getLocalDateKey();

  const selectedFlower = useMemo(
    () =>
      MONEY_FLOWERS_CATALOG.find((f) => f.id === state.selectedFlowerId) ||
      MONEY_FLOWERS_CATALOG[0],
    [state.selectedFlowerId]
  );

  const selectedProgress: MoneyFlowerProgress = useMemo(
    () => state.flowers[selectedFlower.id] || createEmptyFlowerProgress(),
    [state.flowers, selectedFlower.id]
  );

  const isWateredToday = selectedProgress.lastWateredDate === todayStr;
  const stageIndex = Math.max(0, Math.min(MAX_FLOWER_STAGE, selectedProgress.stage));
  const stageLabel = FLOWER_STAGE_LABELS[stageIndex];
  const progressPercent = Math.round((stageIndex / MAX_FLOWER_STAGE) * 100);
  const hasEnoughWater = state.waterDrops >= selectedFlower.waterCostPerDay;

  const totalBlooms = useMemo(
    () =>
      Object.values(state.flowers).reduce(
        (sum, item) => sum + (Number(item?.bloomCount) || 0),
        0
      ),
    [state.flowers]
  );

  const lastBloomedFlower = useMemo(() => {
    if (!state.lastBloomedFlowerId) return null;
    const prog = state.flowers[state.lastBloomedFlowerId];
    if (!prog || prog.stage < MAX_FLOWER_STAGE) return null;
    return MONEY_FLOWERS_CATALOG.find((f) => f.id === state.lastBloomedFlowerId) || null;
  }, [state.flowers, state.lastBloomedFlowerId]);

  const isLatestBloomedSelected = Boolean(
    lastBloomedFlower && lastBloomedFlower.id === selectedFlower.id
  );
  const showBeesOnStage = stageIndex === MAX_FLOWER_STAGE;
  const showMonthlyResetBanner = Boolean(
    state.monthlyResetNoticeMonth && state.monthlyResetNoticeMonth === state.currentMonthKey
  );

  const accentGradient = useMemo(() => {
    switch (colorTheme) {
      case "green":
        return "from-emerald-600 via-teal-600 to-green-700";
      case "purple":
        return "from-purple-600 via-fuchsia-600 to-indigo-700";
      case "blue":
        return "from-sky-600 via-blue-600 to-cyan-700";
      case "pink":
        return "from-pink-600 via-rose-600 to-fuchsia-700";
      case "orange":
        return "from-amber-500 via-orange-600 to-amber-700";
      case "cyan":
        return "from-cyan-600 via-teal-600 to-sky-700";
      case "coral":
        return "from-rose-600 via-red-600 to-pink-700";
      default:
        return "from-indigo-600 via-emerald-600 to-teal-700";
    }
  }, [colorTheme]);

  const handleWaterClick = () => {
    const res = onWaterSelectedFlower();
    if (!res.ok) {
      if (res.reason === "already_watered") {
        showTempBanner("Bu çiçeği bugün zaten suladınız. Yarın tekrar sulayabilir veya koleksiyondan başka bir çiçek seçebilirsiniz.");
      } else if (res.reason === "no_water") {
        showTempBanner("Su damlanız kalmadı! Yeni gelir, gider, borç veya taksit ekleyerek +2 💧 su kazanın.");
      }
      return;
    }

    setSplashKey((k) => k + 1);
    if (soundEnabled) {
      playGardenTone(res.bloomed ? "bloom" : "water");
    }
    const ptsMsg = res.earnedPoints ? ` (+${res.earnedPoints} ⭐ Puan)` : "";
    showTempBanner(
      res.bloomed
        ? `🌸 Harika! ${selectedFlower.name} tam çiçek açtı ve arılar bal toplamaya geldi!${ptsMsg}`
        : `💧 ${selectedFlower.name} sulandı ve bir sonraki aşamaya yaklaştı!`
    );
  };

  const handlePlantSeedClick = () => {
    const res = onPlantSeed();
    if (!res.ok) {
      showTempBanner("Hediye tohumunuz kalmadı! Borç ödediğinizde veya taksit planını tamamladığınızda +1 🌱 hediye tohum kazanırsınız.");
      return;
    }
    if (soundEnabled) {
      playGardenTone("select");
    }
    showTempBanner(`🌱 ${res.plantedName || selectedFlower.name} için hediye tohum ekildi! Şimdi hemen sulayabilirsiniz 💧`);
  };

  const handleFlowerSelect = (flowerId: string) => {
    onSelectFlower(flowerId);
    if (soundEnabled) {
      playGardenTone("select");
    }
  };

  const toggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    try {
      localStorage.setItem("garden_sound_enabled", String(next));
    } catch {}
  };

  return (
    <div className="space-y-4 pb-8 max-w-4xl mx-auto animate-fade-in">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 shadow-sm">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => onNavigate("overview")}
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition cursor-pointer shrink-0"
            title="Genel Bakışa Dön"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <h1 className="text-sm sm:text-base font-black text-slate-900 dark:text-slate-100 tracking-tight truncate flex items-center gap-1.5">
              <span>Para Çiçekleri</span>
              <span className="text-emerald-600 dark:text-emerald-400">· Bahçem</span>
            </h1>
            <p className="text-[10.5px] sm:text-xs font-semibold text-slate-500 dark:text-slate-400 truncate">
              Finansal işlemlerinle su kazan, çiçeğini her gün sulayıp büyüt
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={toggleSound}
          className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition cursor-pointer shrink-0"
          title={soundEnabled ? "Sesi Kapat" : "Sesi Aç"}
        >
          {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
        </button>
      </div>

      {/* Live HUD Stats Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="bg-white dark:bg-slate-900 border border-sky-200 dark:border-sky-800/60 rounded-2xl p-3 flex items-center gap-2.5 shadow-sm">
          <div className="w-9 h-9 rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
            <Droplets className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block truncate">
              Güncel Su
            </span>
            <span className="text-base sm:text-lg font-black text-sky-600 dark:text-sky-400 tabular-nums">
              💧 {state.waterDrops}
            </span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800/60 rounded-2xl p-3 flex items-center gap-2.5 shadow-sm">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <Sprout className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block truncate">
              Hediye Tohum
            </span>
            <span className="text-base sm:text-lg font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
              🌱 {state.seedCount || 0}
            </span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-violet-200 dark:border-violet-800/60 rounded-2xl p-3 flex items-center gap-2.5 shadow-sm">
          <div className="w-9 h-9 rounded-xl bg-violet-500/15 text-violet-600 dark:text-violet-400 flex items-center justify-center shrink-0">
            <Award className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block truncate">
              Bahçe Puanı
            </span>
            <span className="text-base sm:text-lg font-black text-violet-600 dark:text-violet-400 tabular-nums">
              ⭐ {state.points || 0}
            </span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800/60 rounded-2xl p-3 flex items-center gap-2.5 shadow-sm">
          <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <Flame className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block truncate">
              Açan · Seri
            </span>
            <span className="text-sm sm:text-base font-black text-amber-600 dark:text-amber-400 tabular-nums block truncate">
              🌸 {totalBlooms} · {state.streakDays}g
            </span>
          </div>
        </div>
      </div>

      {/* Monthly Reset Banner */}
      {showMonthlyResetBanner && (
        <div className="rounded-2xl bg-gradient-to-r from-amber-50 via-emerald-50 to-sky-50 dark:from-amber-950/40 dark:via-emerald-950/30 dark:to-slate-900 border border-amber-300/70 dark:border-amber-700/60 px-3.5 py-2.5 flex items-start justify-between gap-2.5 shadow-sm">
          <div className="text-xs font-bold text-slate-800 dark:text-slate-200 leading-snug">
            🗓️ <span className="font-black">Yeni Ay Bahçesi Başladı!</span> Geçen ay büyüttüğünüz çiçekler yeniden tohuma döndü. Biriken tüm puanlarınız (⭐ {state.points || 0}) ve tohumlarınız korundu.
          </div>
          {onDismissMonthlyNotice && (
            <button
              type="button"
              onClick={onDismissMonthlyNotice}
              className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-slate-500 shrink-0 cursor-pointer"
              title="Kapat"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {/* Active Bees Honey Notification Banner when latest bloomed flower is another flower */}
      {lastBloomedFlower && !isLatestBloomedSelected && (
        <div className="rounded-2xl bg-amber-50/90 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/60 px-3.5 py-2.5 flex items-center justify-between gap-2 shadow-sm">
          <div className="text-xs font-bold text-amber-900 dark:text-amber-200 min-w-0 truncate">
            🐝🍯 Arılar en son açan <span className="font-black">{lastBloomedFlower.name}</span> çiçeğinden bal topluyor!
          </div>
          <button
            type="button"
            onClick={() => handleFlowerSelect(lastBloomedFlower.id)}
            className="px-2.5 py-1 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-black shrink-0 transition cursor-pointer"
          >
            Gör →
          </button>
        </div>
      )}

      {/* Main Botanical Stage Card */}
      <div className="relative overflow-hidden rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-lg">
        <div className={`bg-gradient-to-r ${accentGradient} px-4 py-3 text-white flex items-center justify-between gap-2`}>
          <div className="min-w-0">
            <span className="text-[10px] font-black uppercase tracking-widest text-white/80 block">
              Seçili Çiçeğin · +{selectedFlower.completionPoints || DEFAULT_BLOOM_POINTS} ⭐ Puan
            </span>
            <h2 className="text-base sm:text-lg font-black tracking-tight truncate">
              {selectedFlower.name}
            </h2>
          </div>
          <div className="text-right shrink-0">
            <span className="text-[10px] font-bold text-white/80 block">Büyüme Aşaması</span>
            <span className="text-xs sm:text-sm font-black tabular-nums">
              {stageIndex + 1}/{MAX_FLOWER_STAGE + 1} · {stageLabel}
            </span>
          </div>
        </div>

        <div className="p-4 sm:p-6 flex flex-col items-center text-center space-y-4 bg-gradient-to-b from-emerald-50/45 via-white to-sky-50/35 dark:from-slate-900 dark:via-slate-900 dark:to-emerald-950/20">
          {showBeesOnStage && (
            <div className="px-3 py-1 rounded-xl bg-amber-100/90 dark:bg-amber-950/50 border border-amber-300/80 dark:border-amber-700/60 text-amber-900 dark:text-amber-200 text-[11px] font-black flex items-center gap-1.5 shadow-xs">
              <span>🐝</span>
              <span>
                {isLatestBloomedSelected
                  ? "En Son Açan Çiçek · Arılar Bal Topluyor!"
                  : "Arılar Çiçekten Bal Topluyor!"}
              </span>
              <span>🍯</span>
            </div>
          )}

          {/* Interactive Pot & Splash Stage */}
          <div className="relative flex items-center justify-center py-2">
            {splashKey > 0 && (
              <div
                key={splashKey}
                className="water-drop-splash pointer-events-none absolute top-3 z-20 flex items-center gap-1.5 text-sky-500 font-black text-lg"
                aria-hidden="true"
              >
                <span>💧</span>
                <span>💧</span>
                <span>💧</span>
              </div>
            )}

            <motion.div
              key={`${selectedFlower.id}-${stageIndex}`}
              initial={{ scale: 0.94, opacity: 0.7 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.35, ease: "easeOut" }}
            >
              <FlowerStageArtwork
                flower={selectedFlower}
                stage={stageIndex}
                sizeClass="w-48 h-48 sm:w-56 sm:h-56"
                showBees={showBeesOnStage}
              />
            </motion.div>
          </div>

          {/* Flower Description & Stage Progress */}
          <div className="w-full max-w-md space-y-2.5">
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              {selectedFlower.description}
            </p>

            {/* Step Segments */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-600 dark:text-slate-300 tabular-nums">
                <span>Aşama İlerlemesi: {stageLabel}</span>
                <span>%{progressPercent}</span>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {FLOWER_STAGE_LABELS.map((lbl, idx) => {
                  const reached = idx <= stageIndex;
                  return (
                    <div key={lbl} className="space-y-1">
                      <div
                        className={`h-2 rounded-full transition-colors duration-300 ${
                          reached
                            ? "bg-gradient-to-r from-emerald-500 to-teal-500"
                            : "bg-slate-200 dark:bg-slate-800"
                        }`}
                      />
                      <span
                        className={`block text-[9px] font-bold truncate ${
                          idx === stageIndex
                            ? "text-emerald-700 dark:text-emerald-400"
                            : "text-slate-400 dark:text-slate-500"
                        }`}
                      >
                        {lbl}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {selectedProgress.bloomCount > 0 && (
              <div className="text-[11px] font-black text-emerald-700 dark:text-emerald-400">
                Bu çiçek şimdiye kadar {selectedProgress.bloomCount} kez tam açtı!
              </div>
            )}
          </div>

          {/* Feedback Banner */}
          {feedbackBanner && (
            <div className="w-full max-w-md px-3.5 py-2.5 rounded-2xl bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800 text-xs font-bold text-sky-900 dark:text-sky-200">
              {feedbackBanner}
            </div>
          )}

          {/* Water Action Button */}
          <div className="w-full max-w-md space-y-2.5 pt-1">
            {isWateredToday ? (
              <div className="w-full min-h-[46px] px-4 py-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700/60 text-emerald-800 dark:text-emerald-300 font-black text-xs sm:text-sm flex items-center justify-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Bugün Sulandı · Yarın Tekrar Sula</span>
              </div>
            ) : hasEnoughWater ? (
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={handleWaterClick}
                className="w-full min-h-[48px] px-5 py-3 rounded-2xl bg-gradient-to-r from-sky-500 via-cyan-500 to-emerald-500 hover:from-sky-600 hover:to-emerald-600 text-white font-black text-xs sm:text-sm uppercase tracking-wider shadow-lg shadow-sky-500/25 flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <Droplets className="w-4 h-4 shrink-0" />
                <span>
                  {stageIndex < MAX_FLOWER_STAGE
                    ? `Çiçeği Sula (-${selectedFlower.waterCostPerDay} 💧)`
                    : `Çiçeği Besle & Hasat Et (-${selectedFlower.waterCostPerDay} 💧)`}
                </span>
              </motion.button>
            ) : (
              <div className="space-y-2">
                <div className="px-4 py-2.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-amber-800 dark:text-amber-200 text-xs font-bold">
                  Su damlanız yetersiz (💧 {state.waterDrops}). Yeni finansal kayıt ekleyerek hemen su kazanın!
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      localStorage.setItem("auto_open_add_income", "true");
                      onNavigate("income");
                    }}
                    className="py-2 px-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black transition cursor-pointer flex items-center justify-center gap-1"
                  >
                    <PlusCircle className="w-3.5 h-3.5" />
                    <span>Gelir (+2💧)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      localStorage.setItem("auto_open_add_expense", "true");
                      onNavigate("expenses");
                    }}
                    className="py-2 px-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-black transition cursor-pointer flex items-center justify-center gap-1"
                  >
                    <PlusCircle className="w-3.5 h-3.5" />
                    <span>Gider (+2💧)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      localStorage.setItem("auto_open_add_debt", "true");
                      onNavigate("debts");
                    }}
                    className="py-2 px-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-black transition cursor-pointer flex items-center justify-center gap-1"
                  >
                    <PlusCircle className="w-3.5 h-3.5" />
                    <span>Borç (+2💧)</span>
                  </button>
                </div>
              </div>
            )}

            {(state.seedCount || 0) > 0 && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={handlePlantSeedClick}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-2xl bg-gradient-to-r from-emerald-600 to-lime-600 hover:from-emerald-700 hover:to-lime-700 text-white font-black text-xs sm:text-sm shadow-md shadow-emerald-600/20 flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <Sprout className="w-4 h-4 shrink-0" />
                <span>
                  Hediye Tohum Ek &amp; Sulamaya Aç ({state.seedCount} 🌱)
                </span>
              </motion.button>
            )}

            {stageIndex === MAX_FLOWER_STAGE && (
              <button
                type="button"
                onClick={() => {
                  onRestartBloomedFlower(selectedFlower.id);
                  showTempBanner(`🌱 ${selectedFlower.name} yeni bir büyüme döngüsü için tohumdan yeniden başlatıldı!`);
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Bu Çiçeği Tohumdan Tekrar Büyüt</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* How to Earn Water, Seeds & Points Strip */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 shadow-sm space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs sm:text-sm font-black text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-sky-500" />
            <span>Otomatik Su, Tohum &amp; Puan Kazanımı</span>
          </h3>
          <span className="text-[10.5px] font-bold text-slate-500 dark:text-slate-400 tabular-nums">
            Toplam Su: 💧 {state.totalWaterEarned} · Aylık Yenilenme: {state.currentMonthKey}
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-center">
          <button
            type="button"
            onClick={() => {
              localStorage.setItem("auto_open_add_income", "true");
              onNavigate("income");
            }}
            className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/50 hover:border-emerald-400 transition cursor-pointer"
          >
            <div className="text-xs font-black text-emerald-700 dark:text-emerald-300">Yeni Gelir</div>
            <div className="text-[11px] font-black text-sky-600 dark:text-sky-400 mt-0.5">+2 💧 Su</div>
          </button>
          <button
            type="button"
            onClick={() => {
              localStorage.setItem("auto_open_add_expense", "true");
              onNavigate("expenses");
            }}
            className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200/80 dark:border-rose-800/50 hover:border-rose-400 transition cursor-pointer"
          >
            <div className="text-xs font-black text-rose-700 dark:text-rose-300">Yeni Gider</div>
            <div className="text-[11px] font-black text-sky-600 dark:text-sky-400 mt-0.5">+2 💧 Su</div>
          </button>
          <button
            type="button"
            onClick={() => {
              localStorage.setItem("auto_open_add_debt", "true");
              onNavigate("debts");
            }}
            className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200/80 dark:border-indigo-800/50 hover:border-indigo-400 transition cursor-pointer"
          >
            <div className="text-xs font-black text-indigo-700 dark:text-indigo-300">Yeni Borç</div>
            <div className="text-[11px] font-black text-sky-600 dark:text-sky-400 mt-0.5">+2 💧 Su</div>
          </button>
          <button
            type="button"
            onClick={() => onNavigate("debts")}
            className="p-2.5 rounded-xl bg-lime-50 dark:bg-lime-950/30 border border-lime-200/80 dark:border-lime-800/50 hover:border-lime-400 transition cursor-pointer"
          >
            <div className="text-xs font-black text-lime-800 dark:text-lime-300">Borç Ödemesi</div>
            <div className="text-[11px] font-black text-emerald-600 dark:text-emerald-400 mt-0.5">+1 🌱 Hediye Tohum</div>
          </button>
          <button
            type="button"
            onClick={() => onNavigate("installments")}
            className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/50 hover:border-amber-400 transition cursor-pointer"
          >
            <div className="text-xs font-black text-amber-700 dark:text-amber-300">Taksit Bitimi</div>
            <div className="text-[11px] font-black text-emerald-600 dark:text-emerald-400 mt-0.5">+1 🌱 Tohum (+2💧 Yeni)</div>
          </button>
          <div className="p-2.5 rounded-xl bg-violet-50 dark:bg-violet-950/30 border border-violet-200/80 dark:border-violet-800/50">
            <div className="text-xs font-black text-violet-700 dark:text-violet-300">Çiçek Tamamla</div>
            <div className="text-[11px] font-black text-violet-600 dark:text-violet-400 mt-0.5">+100⭐ (+120⭐ Orkidem)</div>
          </div>
        </div>
        <p className="text-[10.5px] font-semibold text-slate-500 dark:text-slate-400">
          🗓️ Her ay başında büyütülen çiçekler yeniden tohuma döner ve tekrar yetiştirilir; kazandığınız ⭐ puanlar kalıcı olarak birikir.
        </p>
      </div>

      {/* Selectable 15-Flower Collection */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 sm:p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-xs sm:text-sm font-black text-slate-900 dark:text-slate-100">
              Çiçek Seçimi ({MONEY_FLOWERS_CATALOG.length} Tür)
            </h3>
            <p className="text-[10.5px] font-semibold text-slate-500 dark:text-slate-400">
              İstediğin çiçeği seçip büyütebilir, istediğin zaman türler arasında geçiş yapabilirsin
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
          {MONEY_FLOWERS_CATALOG.map((flower) => {
            const prog = state.flowers[flower.id] || createEmptyFlowerProgress();
            const isSelected = flower.id === selectedFlower.id;
            const fStage = Math.max(0, Math.min(MAX_FLOWER_STAGE, prog.stage));
            const wateredToday = prog.lastWateredDate === todayStr;
            const hasActiveBee = state.lastBloomedFlowerId === flower.id && fStage === MAX_FLOWER_STAGE;

            return (
              <button
                key={flower.id}
                type="button"
                onClick={() => handleFlowerSelect(flower.id)}
                className={`group text-left p-2.5 rounded-2xl border transition-all cursor-pointer flex flex-col items-center text-center gap-1.5 ${
                  isSelected
                    ? "bg-emerald-50/90 dark:bg-emerald-950/40 border-2 border-emerald-500 shadow-md ring-2 ring-emerald-500/20"
                    : "bg-slate-50/70 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700/70 hover:border-emerald-400/70 hover:bg-white dark:hover:bg-slate-800"
                }`}
              >
                <div className="relative w-16 h-16 flex items-center justify-center">
                  <FlowerStageArtwork
                    flower={flower}
                    stage={MAX_FLOWER_STAGE}
                    sizeClass="w-16 h-16"
                    compact
                  />
                  {hasActiveBee && (
                    <span
                      className="absolute -top-0.5 -left-1 px-1 py-0.5 rounded-md bg-amber-400/95 text-slate-900 text-[10px] font-black shadow-xs"
                      title="Arılar şu an bu çiçekten bal topluyor"
                    >
                      🐝🍯
                    </span>
                  )}
                  {wateredToday && (
                    <span
                      className="absolute -top-0.5 -right-0.5 w-5 h-5 rounded-full bg-emerald-500 text-white text-[10px] font-black flex items-center justify-center shadow-xs"
                      title="Bugün sulandı"
                    >
                      ✓
                    </span>
                  )}
                </div>

                <div className="w-full min-w-0">
                  <span className="text-[11.5px] font-black text-slate-900 dark:text-slate-100 block truncate">
                    {flower.name}
                  </span>
                  <span className="text-[9.5px] font-bold text-slate-500 dark:text-slate-400 block truncate">
                    {FLOWER_STAGE_LABELS[fStage]} ({fStage + 1}/5)
                  </span>
                </div>

                <div className="flex items-center justify-center gap-1.5 flex-wrap">
                  <span className="text-[9.5px] font-black text-violet-600 dark:text-violet-400 tabular-nums">
                    +{flower.completionPoints || DEFAULT_BLOOM_POINTS}⭐
                  </span>
                  {prog.bloomCount > 0 && (
                    <span className="text-[9.5px] font-black text-amber-600 dark:text-amber-400 tabular-nums">
                      · 🌸 {prog.bloomCount}x
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default MoneyFlowersGarden;
