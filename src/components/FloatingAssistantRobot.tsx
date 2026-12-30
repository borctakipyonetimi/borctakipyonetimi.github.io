/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { Sparkles, EyeOff, Hand, X, Heart } from "lucide-react";
import {
  ASSISTANT_COMPANIONS,
  CompanionAvatar,
  CompanionId,
  CompanionMood,
  getCompanionById
} from "./AssistantCompanionSvg";
import {
  getActiveMascotPerch,
  MASCOT_CELEBRATE_EVENT,
  MASCOT_PERCH_EVENT,
  type MascotCelebrateDetail,
  type MascotPerchDetail
} from "../utils/mascotPerch";
import { useLanguage } from "../context/LanguageContext";

interface RobotPosition {
  x: number;
  y: number;
}

interface FloatingAssistantRobotProps {
  companionId?: CompanionId;
  onSelectCompanion?: (id: CompanionId) => void;
  onOpenAssistant: () => void;
  onHideRobot: () => void;
  hasBottomBanner?: boolean;
  hasQuickAddFab?: boolean;
}

const ROBOT_WIDTH = 62;
const ROBOT_HEIGHT = 70;
const EDGE_MARGIN = 10;
const TOP_SAFE_MARGIN = 76;
const LONG_PRESS_MS = 520;
const DRAG_THRESHOLD_PX = 7;
const COMBO_WINDOW_MS = 1750;
const STORAGE_KEY_POS = "assistant_robot_pos_v1";

const HEART_MESSAGES = [
  "Ayy çok mutlu oldum! 💕",
  "Beni çok sevindirdin! ❤️",
  "Sen harikasın! 💖"
];

const HEART_MESSAGES_EN = [
  "Aww, that made me so happy! 💕",
  "You really cheered me up! ❤️",
  "You're awesome! 💖"
];

const DIZZY_MESSAGES = [
  "Başım döndüüü! 😵‍💫",
  "Dur biraz, dünya dönüyor! 💫",
  "Oy oy sersemledim! 🌀"
];

const DIZZY_MESSAGES_EN = [
  "Whoa, I'm so dizzy! 😵‍💫",
  "Hold on, the world is spinning! 💫",
  "Ooh, my head is spinning! 🌀"
];

const TAP_SEQUENCE: CompanionMood[] = ["wave", "jump", "wink", "spin", "bubble", "heart"];

export const FloatingAssistantRobot: React.FC<FloatingAssistantRobotProps> = ({
  companionId = "robot",
  onSelectCompanion,
  onOpenAssistant,
  onHideRobot,
  hasBottomBanner = false,
  hasQuickAddFab = false
}) => {
  const [action, setAction] = useState<CompanionMood>("idle");
  const [noteText, setNoteText] = useState<string>("");
  const [showHearts, setShowHearts] = useState(false);
  const [heartBurstKey, setHeartBurstKey] = useState(0);
  const [showSparkles, setShowSparkles] = useState(false);
  const [sparkleBurstKey, setSparkleBurstKey] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [perchDetail, setPerchDetail] = useState<MascotPerchDetail | null>(() => getActiveMascotPerch());
  const [isReturningFromPerch, setIsReturningFromPerch] = useState(false);
  const lastPerchIdRef = useRef<string | null>(null);
  const returnTimerRef = useRef<number | null>(null);

  const { language } = useLanguage();
  const isEn = language === "en";
  const companion = getCompanionById(companionId);
  const companionName = isEn ? companion.nameEn : companion.name;
  const companionNotes = isEn ? companion.notesEn : companion.notes;
  const heartMessages = isEn ? HEART_MESSAGES_EN : HEART_MESSAGES;
  const dizzyMessages = isEn ? DIZZY_MESSAGES_EN : DIZZY_MESSAGES;

  const actionStepRef = useRef<number>(0);
  const noteIndexRef = useRef<number>(0);
  const tapTimesRef = useRef<number[]>([]);
  const actionTimerRef = useRef<number | null>(null);
  const heartTimerRef = useRef<number | null>(null);
  const sparkleTimerRef = useRef<number | null>(null);
  const celebrateUntilRef = useRef<number>(0);
  const longPressTimerRef = useRef<number | null>(null);
  const longPressFiredRef = useRef<boolean>(false);
  const pointerDownRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const getSafeBounds = useCallback((): { minTop: number; minBottom: number } => {
    let minTop = TOP_SAFE_MARGIN;
    let minBottom = hasBottomBanner ? 142 : 84;
    if (typeof document !== "undefined") {
      try {
        const dock = document.querySelector('[data-bottom-nav-dock="true"]');
        if (dock) {
          const rect = dock.getBoundingClientRect();
          if (rect.height > 0 && rect.top < window.innerHeight) {
            minBottom = Math.max(minBottom, Math.round(window.innerHeight - rect.top) + 12);
          }
        }
        const header = document.querySelector('header[data-app-header="true"]');
        if (header) {
          const rect = header.getBoundingClientRect();
          if (rect.height > 0 && rect.bottom > 0 && rect.bottom < 220) {
            minTop = Math.max(minTop, Math.round(rect.bottom) + 8);
          }
        }
      } catch {}
    }
    return { minTop, minBottom };
  }, [hasBottomBanner]);

  const clampPosition = useCallback(
    (pos: RobotPosition): RobotPosition => {
      if (typeof window === "undefined") return pos;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const { minTop, minBottom: safeBottom } = getSafeBounds();

      const minX = EDGE_MARGIN;
      const maxX = Math.max(minX, vw - ROBOT_WIDTH - EDGE_MARGIN);
      const minY = minTop;
      let maxY = Math.max(minY, vh - ROBOT_HEIGHT - safeBottom);

      const x = Math.min(maxX, Math.max(minX, pos.x));
      let y = Math.min(maxY, Math.max(minY, pos.y));

      // Keep clear of the right-side FloatingQuickAdd FAB when active
      if (hasQuickAddFab) {
        const fabLeft = vw - 96;
        const fabTop = vh - 152;
        if (x + ROBOT_WIDTH > fabLeft && y + ROBOT_HEIGHT > fabTop) {
          maxY = Math.max(minY, fabTop - ROBOT_HEIGHT - 8);
          y = Math.min(y, maxY);
        }
      }

      return { x: Math.round(x), y: Math.round(y) };
    },
    [getSafeBounds, hasQuickAddFab]
  );

  const getDefaultPosition = useCallback((): RobotPosition => {
    if (typeof window === "undefined") return { x: 280, y: 360 };
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const { minTop, minBottom: safeBottom } = getSafeBounds();
    const extraFabClearance = hasQuickAddFab ? 72 : 16;
    const y = Math.max(
      minTop,
      vh - safeBottom - ROBOT_HEIGHT - extraFabClearance
    );
    return clampPosition({
      x: vw - ROBOT_WIDTH - EDGE_MARGIN,
      y
    });
  }, [clampPosition, getSafeBounds, hasQuickAddFab]);

  const [position, setPosition] = useState<RobotPosition>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_POS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed?.x === "number" && typeof parsed?.y === "number") {
          return parsed;
        }
      }
    } catch {}
    return { x: 300, y: 380 };
  });

  useEffect(() => {
    setPosition((prev) => {
      try {
        const saved = localStorage.getItem(STORAGE_KEY_POS);
        if (!saved) {
          return getDefaultPosition();
        }
      } catch {}
      return clampPosition(prev);
    });
  }, [clampPosition, getDefaultPosition]);

  useEffect(() => {
    const handleResize = () => {
      setPosition((prev) => clampPosition(prev));
    };
    window.addEventListener("resize", handleResize);
    window.addEventListener("orientationchange", handleResize);
    return () => {
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("orientationchange", handleResize);
    };
  }, [clampPosition]);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside);
    window.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
      window.removeEventListener("keydown", handleKey);
    };
  }, [menuOpen]);

  useEffect(() => {
    return () => {
      if (actionTimerRef.current) window.clearTimeout(actionTimerRef.current);
      if (heartTimerRef.current) window.clearTimeout(heartTimerRef.current);
      if (sparkleTimerRef.current) window.clearTimeout(sparkleTimerRef.current);
      if (longPressTimerRef.current) window.clearTimeout(longPressTimerRef.current);
      if (returnTimerRef.current) window.clearTimeout(returnTimerRef.current);
    };
  }, []);

  const clearLongPress = () => {
    if (longPressTimerRef.current) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const playMood = useCallback(
    (mood: CompanionMood, bubbleOverride?: string, durationMs?: number) => {
      if (actionTimerRef.current) {
        window.clearTimeout(actionTimerRef.current);
        actionTimerRef.current = null;
      }

      setAction("idle");
      requestAnimationFrame(() => {
        setAction(mood);

        if (mood === "heart") {
          setHeartBurstKey((k) => k + 1);
          setShowHearts(true);
          if (heartTimerRef.current) window.clearTimeout(heartTimerRef.current);
          heartTimerRef.current = window.setTimeout(() => setShowHearts(false), 1450);
        }

        if (mood === "celebrate") {
          setSparkleBurstKey((k) => k + 1);
          setShowSparkles(true);
          if (sparkleTimerRef.current) window.clearTimeout(sparkleTimerRef.current);
          sparkleTimerRef.current = window.setTimeout(() => setShowSparkles(false), 2600);
        }

        if (bubbleOverride) {
          setNoteText(bubbleOverride);
        } else if (mood === "bubble") {
          const msg = companionNotes[noteIndexRef.current % companionNotes.length];
          noteIndexRef.current += 1;
          setNoteText(msg);
        } else {
          setNoteText("");
        }

        const hold =
          durationMs ??
          (mood === "bubble"
            ? 3200
            : mood === "dizzy"
              ? 2600
              : mood === "heart"
                ? 1850
                : mood === "jump" || mood === "spin"
                  ? 920
                  : 1200);

        actionTimerRef.current = window.setTimeout(() => {
          celebrateUntilRef.current = 0;
          setAction("idle");
          setNoteText("");
        }, hold);
      });
    },
    [companionNotes]
  );

  const handleShortTap = useCallback(() => {
    const now = Date.now();
    const recent = tapTimesRef.current.filter((t) => now - t < COMBO_WINDOW_MS);
    recent.push(now);
    tapTimesRef.current = recent;

    // Rapid tap combo reactions!
    if (recent.length >= 5) {
      // 5+ consecutive rapid taps → Dizzy!
      const msg = dizzyMessages[Math.floor(Math.random() * dizzyMessages.length)];
      tapTimesRef.current = []; // reset so next tap starts fresh
      try {
        if (navigator.vibrate) navigator.vibrate([20, 35, 20]);
      } catch {}
      playMood("dizzy", msg, 2600);
      return;
    }

    if (recent.length >= 3) {
      // 3–4 consecutive rapid taps → Heart burst!
      const msg = heartMessages[Math.floor(Math.random() * heartMessages.length)];
      playMood("heart", msg, 1850);
      return;
    }

    // Normal click: cycle through all 6 distinct cute animations
    const nextAction = TAP_SEQUENCE[actionStepRef.current % TAP_SEQUENCE.length];
    actionStepRef.current += 1;
    if (nextAction === "heart") {
      playMood("heart", heartMessages[0], 1750);
    } else {
      playMood(nextAction);
    }
  }, [playMood, dizzyMessages, heartMessages]);

  // Listen for open add/edit modals so the mascot automatically perches on top of them
  useEffect(() => {
    const handlePerch = (evt: Event) => {
      const detail = (evt as CustomEvent<MascotPerchDetail | null>).detail ?? null;
      if (detail) {
        if (returnTimerRef.current) {
          window.clearTimeout(returnTimerRef.current);
          returnTimerRef.current = null;
        }
        setIsReturningFromPerch(false);
        setMenuOpen(false);
        setIsDragging(false);
        pointerDownRef.current = null;
        const isNewModal = lastPerchIdRef.current !== detail.id;
        lastPerchIdRef.current = detail.id;
        setPerchDetail(detail);
        if (isNewModal && Date.now() >= celebrateUntilRef.current) {
          if (actionTimerRef.current) {
            window.clearTimeout(actionTimerRef.current);
            actionTimerRef.current = null;
          }
          setAction("idle");
          setNoteText("");
        }
      } else if (lastPerchIdRef.current !== null) {
        lastPerchIdRef.current = null;
        setPerchDetail(null);
        setIsReturningFromPerch(true);
        if (returnTimerRef.current) window.clearTimeout(returnTimerRef.current);
        returnTimerRef.current = window.setTimeout(() => {
          setIsReturningFromPerch(false);
          returnTimerRef.current = null;
        }, 480);
      }
    };

    window.addEventListener(MASCOT_PERCH_EVENT, handlePerch);
    const initial = getActiveMascotPerch();
    if (initial) {
      lastPerchIdRef.current = initial.id;
      setPerchDetail(initial);
    }
    return () => {
      window.removeEventListener(MASCOT_PERCH_EVENT, handlePerch);
    };
  }, [playMood]);

  // Listen for debt/installment payment celebrations so the mascot cheers with the debt name
  useEffect(() => {
    const handleCelebrate = (evt: Event) => {
      const detail = (evt as CustomEvent<MascotCelebrateDetail>).detail;
      const rawName = detail?.debtName?.trim();
      const name = rawName || (isEn ? "my debt" : "borcum");
      const kind = detail?.kind || "debt";

      const trPool =
        kind === "installment"
          ? [
              `${name} taksitimi ödedim, yaşasın! 🎉`,
              `Harika! ${name} taksiti ödendi, süper! ✨`
            ]
          : kind === "partial"
            ? [
                `${name} borcumdan ödeme yaptım, yaşasın! 💪🎉`,
                `Harika! ${name} borcum biraz daha azaldı! ✨`
              ]
            : [
                `${name} borcumu ödedim, yaşasın! 🎉`,
                `Yaşasın! ${name} borcum bitti, harikayım! 🥳`,
                `Süper! ${name} borcumu kapattım! ✨🎉`
              ];

      const enPool =
        kind === "installment"
          ? [
              `Paid my ${name} installment, hooray! 🎉`,
              `Awesome! ${name} installment is paid! ✨`
            ]
          : kind === "partial"
            ? [
                `Made a payment toward ${name}, yay! 💪🎉`,
                `Nice! ${name} balance is going down! ✨`
              ]
            : [
                `I paid off my ${name} debt, hooray! 🎉`,
                `Yay! ${name} is all paid off! 🥳`,
                `Woohoo! Cleared my ${name} debt! ✨🎉`
              ];

      const pool = isEn ? enPool : trPool;
      const message = pool[Math.floor(Math.random() * pool.length)];

      setMenuOpen(false);
      celebrateUntilRef.current = Date.now() + 4600;
      try {
        if (navigator.vibrate) navigator.vibrate([25, 40, 35]);
      } catch {}
      playMood("celebrate", message, 4500);
    };

    window.addEventListener(MASCOT_CELEBRATE_EVENT, handleCelebrate);
    return () => {
      window.removeEventListener(MASCOT_CELEBRATE_EVENT, handleCelebrate);
    };
  }, [isEn, playMood]);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    longPressFiredRef.current = false;
    pointerDownRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: position.x,
      originY: position.y,
      moved: false
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}

    clearLongPress();
    longPressTimerRef.current = window.setTimeout(() => {
      if (pointerDownRef.current && !pointerDownRef.current.moved) {
        longPressFiredRef.current = true;
        setMenuOpen(true);
        setAction("idle");
        setNoteText("");
        try {
          if (navigator.vibrate) navigator.vibrate(25);
        } catch {}
      }
    }, LONG_PRESS_MS);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const down = pointerDownRef.current;
    if (!down || down.pointerId !== e.pointerId) return;

    const dx = e.clientX - down.startX;
    const dy = e.clientY - down.startY;
    if (!down.moved && Math.hypot(dx, dy) > DRAG_THRESHOLD_PX) {
      down.moved = true;
      clearLongPress();
      setIsDragging(true);
      setMenuOpen(false);
    }

    if (perchDetail) {
      return;
    }

    if (down.moved) {
      const nextPos = clampPosition({
        x: down.originX + dx,
        y: down.originY + dy
      });
      setPosition(nextPos);
    }
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLButtonElement>) => {
    const down = pointerDownRef.current;
    if (!down || down.pointerId !== e.pointerId) return;

    clearLongPress();
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}

    const wasDragged = down.moved;
    const wasLongPress = longPressFiredRef.current;
    pointerDownRef.current = null;
    setIsDragging(false);

    if (wasDragged) {
      try {
        localStorage.setItem(STORAGE_KEY_POS, JSON.stringify(position));
      } catch {}
      return;
    }

    if (wasLongPress) {
      return;
    }

    if (menuOpen) {
      setMenuOpen(false);
      return;
    }

    handleShortTap();
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    clearLongPress();
    longPressFiredRef.current = true;
    setMenuOpen(true);
    setNoteText("");
  };

  // Compute perched coordinates directly beside the modal title (Gelir Ekle, Gider Ekle, Borç Ekle, etc.)
  const isPerched = Boolean(perchDetail);
  const effectiveMood: CompanionMood = isPerched && action === "idle" ? "point" : action;
  const effectivePos: RobotPosition = (() => {
    if (!perchDetail || typeof window === "undefined") {
      return position;
    }
    const { rect, anchorRect } = perchDetail;
    const minX = 8;
    const maxX = Math.max(minX, window.innerWidth - ROBOT_WIDTH - 8);
    if (anchorRect) {
      // Place mascot directly to the right of the heading text, keeping clear of the modal's X button
      const rightEdgeLimit = rect.right - ROBOT_WIDTH - 48;
      const desiredX = anchorRect.right + 14;
      const targetX = Math.min(
        maxX,
        Math.max(minX, Math.min(desiredX, rightEdgeLimit))
      );
      const centerY = anchorRect.top + anchorRect.height / 2 - ROBOT_HEIGHT / 2;
      const targetY = Math.max(8, Math.min(window.innerHeight - ROBOT_HEIGHT - 12, centerY - 2));
      return { x: Math.round(targetX), y: Math.round(targetY) };
    }
    const targetX = Math.min(maxX, Math.max(minX, rect.right - ROBOT_WIDTH - 52));
    const targetY = Math.max(8, Math.min(window.innerHeight - ROBOT_HEIGHT - 12, rect.top + 8));
    return { x: Math.round(targetX), y: Math.round(targetY) };
  })();

  const isOnRightHalf =
    typeof window !== "undefined" ? effectivePos.x + ROBOT_WIDTH / 2 > window.innerWidth / 2 : true;

  const bodyMotionClass = isDragging
    ? ""
    : effectiveMood === "celebrate"
      ? "robot-anim-celebrate"
      : effectiveMood === "jump"
        ? "robot-anim-jump"
        : effectiveMood === "wink"
          ? "robot-anim-wink"
          : effectiveMood === "spin"
            ? "robot-anim-spin"
            : effectiveMood === "dizzy"
              ? "robot-anim-dizzy"
              : effectiveMood === "heart"
                ? "robot-anim-heart"
                : effectiveMood === "point"
                  ? "robot-anim-point"
                  : "robot-idle-float";

  const robotNode = (
    <div
      ref={containerRef}
      style={{
        transform: `translate3d(${effectivePos.x}px, ${effectivePos.y}px, 0) scale(${isPerched ? 0.84 : 1})`,
        transformOrigin: "center center",
        width: `${ROBOT_WIDTH}px`,
        height: `${ROBOT_HEIGHT}px`,
        transition:
          isDragging
            ? "none"
            : isPerched || isReturningFromPerch
              ? "transform 420ms cubic-bezier(0.34, 1.38, 0.64, 1)"
              : "none"
      }}
      className={`fixed top-0 left-0 select-none touch-none ${
        isPerched || isReturningFromPerch ? "z-[120000]" : "z-[55]"
      }`}
    >
      {/* Floating Hearts Burst on rapid taps / heart action */}
      {showHearts && (
        <div
          key={heartBurstKey}
          className="pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 w-16 h-12"
        >
          <span
            className="robot-float-heart absolute left-1 bottom-0 text-rose-500"
            style={{ ["--hx" as any]: "-8px", ["--hx2" as any]: "-16px" }}
          >
            <Heart className="w-4 h-4 fill-rose-500" />
          </span>
          <span
            className="robot-float-heart absolute left-6 bottom-1 text-pink-500"
            style={{
              animationDelay: "120ms",
              ["--hx" as any]: "2px",
              ["--hx2" as any]: "4px"
            }}
          >
            <Heart className="w-5 h-5 fill-pink-500" />
          </span>
          <span
            className="robot-float-heart absolute right-1 bottom-0 text-rose-400"
            style={{
              animationDelay: "220ms",
              ["--hx" as any]: "8px",
              ["--hx2" as any]: "16px"
            }}
          >
            <Heart className="w-3.5 h-3.5 fill-rose-400" />
          </span>
        </div>
      )}

      {/* Joyful Sparkles Burst on paid debt celebration */}
      {showSparkles && (
        <div
          key={sparkleBurstKey}
          className="pointer-events-none absolute -top-3 left-1/2 -translate-x-1/2 w-20 h-14"
        >
          <span
            className="robot-float-sparkle absolute left-0 bottom-1 text-amber-400"
            style={{ ["--sx" as any]: "-14px", ["--sx2" as any]: "-24px" }}
          >
            <Sparkles className="w-4 h-4 fill-amber-300" />
          </span>
          <span
            className="robot-float-sparkle absolute left-7 bottom-2 text-emerald-500"
            style={{ animationDelay: "120ms", ["--sx" as any]: "0px", ["--sx2" as any]: "3px" }}
          >
            <Sparkles className="w-5 h-5 fill-emerald-300" />
          </span>
          <span
            className="robot-float-sparkle absolute right-0 bottom-0 text-sky-400"
            style={{ animationDelay: "220ms", ["--sx" as any]: "12px", ["--sx2" as any]: "22px" }}
          >
            <Sparkles className="w-4 h-4 fill-sky-300" />
          </span>
          <span
            className="robot-float-heart absolute left-3 bottom-0 text-rose-500"
            style={{ animationDelay: "320ms", ["--hx" as any]: "-10px", ["--hx2" as any]: "-18px" }}
          >
            <Heart className="w-3.5 h-3.5 fill-rose-500" />
          </span>
          <span
            className="robot-float-sparkle absolute right-4 bottom-2 text-yellow-400"
            style={{ animationDelay: "460ms", ["--sx" as any]: "8px", ["--sx2" as any]: "14px" }}
          >
            <Sparkles className="w-3.5 h-3.5 fill-yellow-300" />
          </span>
        </div>
      )}

      {/* Speech Bubble Note */}
      {noteText && !menuOpen && (
        <div
          className={`robot-bubble-pop pointer-events-none absolute bottom-full mb-2 w-max ${
            action === "celebrate" ? "max-w-[235px]" : "max-w-[190px]"
          } rounded-2xl bg-white/95 dark:bg-slate-900/95 border px-3 py-1.5 text-[11px] font-bold shadow-lg backdrop-blur-md leading-snug ${
            action === "celebrate"
              ? "border-emerald-400 dark:border-emerald-400/70 text-emerald-800 dark:text-emerald-200 shadow-emerald-500/20 ring-1 ring-amber-300/60"
              : action === "dizzy"
                ? "border-amber-300 dark:border-amber-500/60 text-amber-800 dark:text-amber-200 shadow-amber-500/15"
                : action === "heart"
                  ? "border-rose-300 dark:border-rose-500/60 text-rose-700 dark:text-rose-200 shadow-rose-500/15"
                  : "border-cyan-300/80 dark:border-cyan-500/50 text-slate-800 dark:text-cyan-100 shadow-cyan-500/15"
          } ${isOnRightHalf ? "right-0 text-right" : "left-0 text-left"}`}
        >
          {noteText}
          <span
            className={`absolute -bottom-1.5 w-2.5 h-2.5 rotate-45 bg-white dark:bg-slate-900 border-r border-b ${
              action === "celebrate"
                ? "border-emerald-400 dark:border-emerald-400/70"
                : action === "dizzy"
                  ? "border-amber-300 dark:border-amber-500/60"
                  : action === "heart"
                    ? "border-rose-300 dark:border-rose-500/60"
                    : "border-cyan-300/80 dark:border-cyan-500/50"
            } ${isOnRightHalf ? "right-5" : "left-5"}`}
          />
        </div>
      )}

      {/* Long-Press Action Menu */}
      {menuOpen && (
        <div
          className={`robot-bubble-pop absolute bottom-full mb-2 w-52 rounded-2xl bg-white/95 dark:bg-slate-900/95 border border-sky-200 dark:border-cyan-500/40 p-2.5 shadow-2xl shadow-sky-900/20 backdrop-blur-md space-y-2 ${
            isOnRightHalf ? "right-0" : "left-0"
          }`}
        >
          <div className="flex items-center justify-between px-1.5 pb-1 border-b border-slate-100 dark:border-slate-800">
            <span className="text-[10px] font-black uppercase tracking-wider text-sky-600 dark:text-cyan-400">
              {isEn ? `${companionName} Assistant` : `${companionName} Asistan`}
            </span>
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              aria-label={isEn ? "Close menu" : "Menüyü kapat"}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5 rounded-md cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-1">
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onOpenAssistant();
              }}
              className="w-full px-3 py-2 rounded-xl bg-gradient-to-r from-sky-500 to-teal-500 hover:from-sky-600 hover:to-teal-600 text-white text-xs font-extrabold flex items-center gap-2 shadow-xs transition cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>{isEn ? "Open Assistant" : "Asistanı Aç"}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                const nextAction = TAP_SEQUENCE[actionStepRef.current % TAP_SEQUENCE.length];
                actionStepRef.current += 1;
                playMood(nextAction, nextAction === "heart" ? heartMessages[0] : undefined);
              }}
              className="w-full px-3 py-1.5 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-slate-800 text-xs font-bold flex items-center gap-2 transition cursor-pointer"
            >
              <Hand className="w-3.5 h-3.5 text-sky-500 shrink-0" />
              <span>{isEn ? "Do a Move" : "Hareket Yap"}</span>
            </button>
          </div>

          {/* Quick character switcher right in the menu */}
          {onSelectCompanion && (
            <div className="pt-1.5 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
              <p className="text-[9.5px] font-black uppercase tracking-wider text-slate-400 px-1">
                {isEn ? "Choose Character" : "Karakter Seç"}
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                {ASSISTANT_COMPANIONS.map((item) => {
                  const selected = item.id === companionId;
                  const itemName = isEn ? item.nameEn : item.name;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onSelectCompanion(item.id);
                        setMenuOpen(false);
                        playMood("jump", isEn ? `${itemName} is ready! ✨` : `${itemName} hazır! ✨`, 1800);
                      }}
                      title={itemName}
                      className={`p-1 rounded-xl border flex flex-col items-center justify-center transition cursor-pointer ${
                        selected
                          ? "bg-sky-50 dark:bg-sky-950/60 border-sky-400 ring-1 ring-sky-400/40"
                          : "bg-slate-50/80 dark:bg-slate-800/60 border-slate-200/80 dark:border-slate-700 hover:bg-sky-50/50"
                      }`}
                    >
                      <CompanionAvatar id={item.id} className="w-8 h-9" />
                      <span className="text-[8.5px] font-bold text-slate-600 dark:text-slate-300 leading-none mt-0.5 truncate max-w-full">
                        {itemName}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              onHideRobot();
            }}
            className="w-full px-3 py-1.5 rounded-xl text-slate-500 dark:text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-rose-600 dark:hover:text-rose-400 text-xs font-bold flex items-center gap-2 transition cursor-pointer border-t border-slate-100 dark:border-slate-800 pt-2"
          >
            <EyeOff className="w-3.5 h-3.5 shrink-0" />
            <span>{isEn ? "Hide" : "Gizle"}</span>
          </button>
        </div>
      )}

      {/* Draggable Cute Companion Button */}
      <button
        type="button"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onContextMenu={handleContextMenu}
        aria-label={
          isEn
            ? `${companionName} assistant (tap: move, rapid tap: hearts/dizzy, long press: menu, drag: move)`
            : `${companionName} asistan (tıkla: hareket, hızlı tıkla: kalp/sersemle, uzun bas: menü, sürükle: taşı)`
        }
        title={
          isEn
            ? "Tap: Move • Rapid tap: Hearts/Dizzy • Long press: Menu • Drag: Reposition"
            : "Tıkla: Hareket • Ard arda tıkla: Kalp/Sersem • Uzun bas: Menü • Sürükle: Taşı"
        }
        className={`relative w-full h-full flex items-center justify-center bg-transparent border-0 p-0 focus:outline-none cursor-grab active:cursor-grabbing ${
          isDragging ? "scale-105" : ""
        }`}
      >
        <div className={`w-full h-full flex flex-col items-center justify-center ${bodyMotionClass}`}>
          <CompanionAvatar
            id={companionId}
            mood={effectiveMood}
            className="w-[58px] h-[64px] drop-shadow-[0_6px_12px_rgba(14,165,233,0.34)]"
          />
        </div>

        {/* Soft shadow underneath */}
        <span
          className={`pointer-events-none absolute -bottom-0.5 w-8 h-1.5 rounded-full bg-slate-900/25 dark:bg-cyan-950/45 blur-[1px] ${
            isDragging ? "opacity-15 scale-75" : isPerched ? "opacity-15 scale-90" : "robot-idle-shadow"
          }`}
        />
      </button>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(robotNode, document.body) : robotNode;
};
