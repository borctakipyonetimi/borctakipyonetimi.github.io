/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";

export type CompanionId = "robot" | "cat" | "bunny" | "bear" | "penguin" | "dog";
export type CompanionMood = "idle" | "wave" | "jump" | "wink" | "spin" | "bubble" | "heart" | "dizzy" | "point" | "celebrate";

export interface CompanionOption {
  id: CompanionId;
  name: string;
  nameEn: string;
  accent: string;
  notes: string[];
  notesEn: string[];
}

export const ASSISTANT_COMPANIONS: CompanionOption[] = [
  {
    id: "robot",
    name: "Robot",
    nameEn: "Robot",
    accent: "#06B6D4",
    notes: [
      "Merhaba! Ben buradayım ✨",
      "Uzun basıp Asistanı açabilirsin!",
      "Harcama analizi için hazırım 🤖",
      "Bütçeni birlikte takip edelim 💙"
    ],
    notesEn: [
      "Hello! I'm right here ✨",
      "Long-press to open the Assistant!",
      "Ready to analyze your spending 🤖",
      "Let's track your budget together 💙"
    ]
  },
  {
    id: "cat",
    name: "Kedi",
    nameEn: "Cat",
    accent: "#0EA5E9",
    notes: [
      "Miyav! Bütçen güvende mi? 🐾",
      "Tıkla, patimle selam vereyim!",
      "Uzun basıp Asistanı açabilirsin 😸",
      "Bugün tasarruf günü olsun ✨"
    ],
    notesEn: [
      "Meow! Is your budget safe? 🐾",
      "Tap me for a paw wave!",
      "Long-press to open the Assistant 😸",
      "Let's make today a saving day ✨"
    ]
  },
  {
    id: "bunny",
    name: "Tavşan",
    nameEn: "Bunny",
    accent: "#14B8A6",
    notes: [
      "Zıp zıp! Birikimler büyüyor 🥕",
      "Uzun basıp Asistanı açabilirsin!",
      "Harcamaları kontrol edelim mi? 💙",
      "Sevgiyle buradayım ✨"
    ],
    notesEn: [
      "Hop hop! Your savings are growing 🥕",
      "Long-press to open the Assistant!",
      "Shall we check your expenses? 💙",
      "Always here with love ✨"
    ]
  },
  {
    id: "bear",
    name: "Ayıcık",
    nameEn: "Bear",
    accent: "#D97706",
    notes: [
      "Sarılayım mı? Harika gidiyorsun 🧸",
      "Borçlarını unutmam, buradayım!",
      "Uzun basıp Asistanı açabilirsin 🍯",
      "Biraz birikim yapmaya ne dersin?"
    ],
    notesEn: [
      "Need a hug? You're doing great 🧸",
      "I won't forget your due dates!",
      "Long-press to open the Assistant 🍯",
      "How about saving a little today?"
    ]
  },
  {
    id: "penguin",
    name: "Penguen",
    nameEn: "Penguin",
    accent: "#2563EB",
    notes: [
      "Cik! Bütçen buz gibi net 🐧",
      "Kanat çırptım, sana selam!",
      "Uzun basıp Asistanı açabilirsin ❄️",
      "Giderlerini beraber planlayalım!"
    ],
    notesEn: [
      "Squawk! Your budget is crystal clear 🐧",
      "Flapping my wings to say hi!",
      "Long-press to open the Assistant ❄️",
      "Let's plan your expenses together!"
    ]
  },
  {
    id: "dog",
    name: "Köpekçik",
    nameEn: "Puppy",
    accent: "#F59E0B",
    notes: [
      "Hav hav! Her zaman yanındayım 🐶",
      "Kuyruk sallıyorum, çok mutluyum!",
      "Uzun basıp Asistanı açabilirsin!",
      "Ödemeleri vaktinde yakalayalım ✨"
    ],
    notesEn: [
      "Woof woof! Always by your side 🐶",
      "Wagging my tail, so happy to help!",
      "Long-press to open the Assistant!",
      "Let's catch every payment on time ✨"
    ]
  }
];

export const VALID_COMPANION_IDS: CompanionId[] = ["robot", "cat", "bunny", "bear", "penguin", "dog"];

export function getCompanionById(id?: string | null): CompanionOption {
  return ASSISTANT_COMPANIONS.find((c) => c.id === id) || ASSISTANT_COMPANIONS[0];
}

interface CompanionEyesProps {
  mood: CompanionMood;
  leftX: number;
  rightX: number;
  y: number;
  eyeColor?: string;
  eyeColor2?: string;
  cheekColor?: string;
  smileColor?: string;
  smileY?: number;
  isDarkVisor?: boolean;
}

const CompanionFaceExpressions: React.FC<CompanionEyesProps> = ({
  mood,
  leftX,
  rightX,
  y,
  eyeColor = "#0F172A",
  eyeColor2,
  cheekColor = "#FB7185",
  smileColor = "#0F172A",
  smileY,
  isDarkVisor = false
}) => {
  const sy = smileY ?? y + 6.4;
  const cx = (leftX + rightX) / 2;
  const rightEyeColor = eyeColor2 || eyeColor;
  const eyeLookShift = mood === "point" ? -1.4 : 0;

  return (
    <g>
      {/* Blushing cheeks */}
      <ellipse
        cx={leftX - 4.8}
        cy={y + 5.8}
        rx="2.9"
        ry="1.6"
        fill={mood === "heart" || mood === "celebrate" ? "#F43F5E" : cheekColor}
        opacity={mood === "heart" || mood === "celebrate" ? 0.72 : isDarkVisor ? 0.52 : 0.42}
      />
      <ellipse
        cx={rightX + 4.8}
        cy={y + 5.8}
        rx="2.9"
        ry="1.6"
        fill={mood === "heart" || mood === "celebrate" ? "#F43F5E" : cheekColor}
        opacity={mood === "heart" || mood === "celebrate" ? 0.72 : isDarkVisor ? 0.52 : 0.42}
      />

      {mood === "heart" ? (
        <>
          <path
            d={`M${leftX} ${y + 3.6} C${leftX - 4.2} ${y + 0.8} ${leftX - 4.4} ${y - 3.6} ${leftX} ${y - 1.2} C${leftX + 4.4} ${y - 3.6} ${leftX + 4.2} ${y + 0.8} ${leftX} ${y + 3.6} Z`}
            fill="#F43F5E"
          />
          <path
            d={`M${rightX} ${y + 3.6} C${rightX - 4.2} ${y + 0.8} ${rightX - 4.4} ${y - 3.6} ${rightX} ${y - 1.2} C${rightX + 4.4} ${y - 3.6} ${rightX + 4.2} ${y + 0.8} ${rightX} ${y + 3.6} Z`}
            fill="#F43F5E"
          />
        </>
      ) : mood === "dizzy" ? (
        <>
          {/* Spiral dizzy eyes */}
          <path
            d={`M${leftX} ${y} m-3.2,0 a3.2,3.2 0 1,1 6.4,0 a2.1,2.1 0 1,1 -4.2,0 a1.1,1.1 0 1,1 2.2,0`}
            stroke={isDarkVisor ? "#FDE047" : "#0F172A"}
            strokeWidth="1.9"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d={`M${rightX} ${y} m-3.2,0 a3.2,3.2 0 1,1 6.4,0 a2.1,2.1 0 1,1 -4.2,0 a1.1,1.1 0 1,1 2.2,0`}
            stroke={isDarkVisor ? "#FDE047" : "#0F172A"}
            strokeWidth="1.9"
            strokeLinecap="round"
            fill="none"
          />
        </>
      ) : mood === "wink" ? (
        <>
          <circle cx={leftX} cy={y} r="3.2" fill={eyeColor} />
          <circle cx={leftX - 1.1} cy={y - 1.1} r="1.2" fill="#FFFFFF" />
          <path
            d={`M${rightX - 3.6} ${y + 0.5} Q${rightX} ${y - 3.1} ${rightX + 3.6} ${y + 0.5}`}
            stroke={rightEyeColor}
            strokeWidth="2.5"
            strokeLinecap="round"
            fill="none"
          />
        </>
      ) : mood === "jump" || mood === "spin" || mood === "celebrate" ? (
        <>
          <path
            d={`M${leftX - 3.5} ${y + 0.8} Q${leftX} ${y - 3.8} ${leftX + 3.5} ${y + 0.8}`}
            stroke={eyeColor}
            strokeWidth="2.6"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d={`M${rightX - 3.5} ${y + 0.8} Q${rightX} ${y - 3.8} ${rightX + 3.5} ${y + 0.8}`}
            stroke={rightEyeColor}
            strokeWidth="2.6"
            strokeLinecap="round"
            fill="none"
          />
        </>
      ) : (
        <>
          <g className="robot-eye-blink">
            <ellipse cx={leftX + eyeLookShift} cy={y} rx="3.2" ry="3.7" fill={eyeColor} />
            <circle cx={leftX + eyeLookShift - 1.05} cy={y - 1.25} r="1.25" fill="#FFFFFF" />
          </g>
          <g className="robot-eye-blink">
            <ellipse cx={rightX + eyeLookShift} cy={y} rx="3.2" ry="3.7" fill={rightEyeColor} />
            <circle cx={rightX + eyeLookShift - 1.05} cy={y - 1.25} r="1.25" fill="#FFFFFF" />
          </g>
        </>
      )}

      {/* Mouth / Expression */}
      {mood === "dizzy" ? (
        <path
          d={`M${cx - 3.5} ${sy + 0.8} Q${cx - 1.7} ${sy - 1.8} ${cx} ${sy + 0.4} T${cx + 3.5} ${sy + 0.4}`}
          stroke={isDarkVisor ? "#FDE047" : smileColor}
          strokeWidth="1.9"
          strokeLinecap="round"
          fill="none"
        />
      ) : mood === "heart" ? (
        <path
          d={`M${cx - 4} ${sy - 0.5} Q${cx} ${sy + 4.4} ${cx + 4} ${sy - 0.5}`}
          stroke={isDarkVisor ? "#FDA4AF" : "#E11D48"}
          strokeWidth="2.2"
          strokeLinecap="round"
          fill="none"
        />
      ) : mood === "jump" || mood === "spin" || mood === "celebrate" ? (
        <path
          d={`M${cx - 4} ${sy - 0.3} Q${cx} ${sy + 4.2} ${cx + 4} ${sy - 0.3}`}
          stroke={smileColor}
          strokeWidth="2.1"
          strokeLinecap="round"
          fill="none"
        />
      ) : (
        <path
          d={`M${cx - 3.4} ${sy} Q${cx} ${sy + 2.9} ${cx + 3.4} ${sy}`}
          stroke={smileColor}
          strokeWidth="2"
          strokeLinecap="round"
          fill="none"
        />
      )}
    </g>
  );
};

interface CompanionAvatarProps {
  id: CompanionId;
  mood?: CompanionMood;
  className?: string;
}

export const CompanionAvatar: React.FC<CompanionAvatarProps> = ({
  id,
  mood = "idle",
  className = "w-[58px] h-[64px]"
}) => {
  const isWaving = mood === "wave";
  const isCelebrating = mood === "celebrate";
  const isPointing = mood === "point";
  const isDizzy = mood === "dizzy";
  const leftArmClass = isPointing ? "robot-point-arm" : isCelebrating ? "robot-wave-arm-left" : "";
  const rightArmClass = isCelebrating ? "robot-wave-arm-celebrate" : isWaving ? "robot-wave-arm" : "";

  return (
    <svg
      viewBox="0 0 80 88"
      className={`${className} pointer-events-none select-none`}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="cBotShell" x1="16" y1="14" x2="64" y2="74" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="55%" stopColor="#E0F2FE" />
          <stop offset="100%" stopColor="#99F6E4" />
        </linearGradient>
        <linearGradient id="cBotAccent" x1="12" y1="10" x2="68" y2="76" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0EA5E9" />
          <stop offset="50%" stopColor="#06B6D4" />
          <stop offset="100%" stopColor="#14B8A6" />
        </linearGradient>
        <linearGradient id="cBotVisor" x1="22" y1="24" x2="58" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0F172A" />
          <stop offset="100%" stopColor="#164E63" />
        </linearGradient>
        <linearGradient id="cCatBlue" x1="16" y1="14" x2="64" y2="78" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="55%" stopColor="#0EA5E9" />
          <stop offset="100%" stopColor="#0284C7" />
        </linearGradient>
        <linearGradient id="cBunnyGrad" x1="18" y1="8" x2="62" y2="80" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#CCFBF1" />
        </linearGradient>
        <linearGradient id="cBearGrad" x1="16" y1="16" x2="64" y2="78" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDE68A" />
          <stop offset="55%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
        <linearGradient id="cPengGrad" x1="18" y1="16" x2="62" y2="80" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3B82F6" />
          <stop offset="100%" stopColor="#1E3A8A" />
        </linearGradient>
        <linearGradient id="cDogGrad" x1="16" y1="16" x2="64" y2="78" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDE68A" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
      </defs>

      {/* Orbiting stars halo when dizzy! */}
      {isDizzy && (
        <g className="robot-star-orbit">
          <circle cx="24" cy="11" r="2.6" fill="#FACC15" />
          <path d="M56 7 L57.2 9.8 L60 11 L57.2 12.2 L56 15 L54.8 12.2 L52 11 L54.8 9.8 Z" fill="#FDE047" />
          <circle cx="40" cy="4.5" r="2" fill="#38BDF8" />
        </g>
      )}

      {/* Festive sparkles halo when celebrating a paid debt! */}
      {isCelebrating && (
        <g>
          <path d="M12 16 L13.4 19.6 L17 21 L13.4 22.4 L12 26 L10.6 22.4 L7 21 L10.6 19.6 Z" fill="#FACC15" />
          <path d="M68 14 L69.5 18 L73.5 19.5 L69.5 21 L68 25 L66.5 21 L62.5 19.5 L66.5 18 Z" fill="#10B981" />
          <circle cx="22" cy="9" r="2.2" fill="#F43F5E" />
          <circle cx="58" cy="8" r="2.4" fill="#38BDF8" />
          <path d="M40 3 L41.2 6 L44.2 7.2 L41.2 8.4 L40 11.4 L38.8 8.4 L35.8 7.2 L38.8 6 Z" fill="#F59E0B" />
        </g>
      )}

      {id === "robot" && (
        <g>
          <line x1="40" y1="19" x2="40" y2="10" stroke="url(#cBotAccent)" strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="40" cy="8.5" r="4.4" fill="#22D3EE" className="robot-antenna-glow" />
          <circle cx="38.8" cy="7.2" r="1.4" fill="#FFFFFF" opacity="0.85" />
          <rect x="11" y="31" width="6.5" height="14" rx="3.2" fill="url(#cBotAccent)" />
          <rect x="62.5" y="31" width="6.5" height="14" rx="3.2" fill="url(#cBotAccent)" />
          <g className={leftArmClass}>
            <rect x="16" y="55" width="8.5" height="16" rx="4.2" transform="rotate(14 20 57)" fill="url(#cBotAccent)" />
            <circle cx="17.5" cy="70" r="3.4" fill="#E0F2FE" />
          </g>
          <g className={rightArmClass}>
            <rect x="55.5" y="55" width="8.5" height="16" rx="4.2" transform="rotate(-14 60 57)" fill="url(#cBotAccent)" />
            <circle cx="62.5" cy="70" r="3.4" fill="#E0F2FE" />
          </g>
          <rect x="24" y="53" width="32" height="24" rx="11" fill="url(#cBotShell)" stroke="url(#cBotAccent)" strokeWidth="2.4" />
          <circle cx="40" cy="65" r="5.5" fill="url(#cBotAccent)" />
          <path d="M40 61.8 L41 64 L43.2 65 L41 66 L40 68.2 L39 66 L36.8 65 L39 64 Z" fill="#FFFFFF" />
          <rect x="16.5" y="18.5" width="47" height="36" rx="15" fill="url(#cBotShell)" stroke="url(#cBotAccent)" strokeWidth="2.8" />
          <path d="M26 23.5 H50" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" opacity="0.85" />
          <rect x="23" y="26" width="34" height="21" rx="9" fill="url(#cBotVisor)" />
          <CompanionFaceExpressions
            mood={mood}
            leftX={33}
            rightX={47}
            y={35}
            eyeColor="#38BDF8"
            eyeColor2="#5EEAD4"
            cheekColor="#22D3EE"
            smileColor="#7DD3FC"
            smileY={41.2}
            isDarkVisor
          />
        </g>
      )}

      {id === "cat" && (
        <g>
          {/* Cute Cat Ears */}
          <path d="M21 31 L19 14 L34 24 Z" fill="url(#cCatBlue)" stroke="#0284C7" strokeWidth="2" strokeLinejoin="round" />
          <path d="M23.5 27 L22.5 19 L30 24.5 Z" fill="#BAE6FD" />
          <path d="M59 31 L61 14 L46 24 Z" fill="url(#cCatBlue)" stroke="#0284C7" strokeWidth="2" strokeLinejoin="round" />
          <path d="M56.5 27 L57.5 19 L50 24.5 Z" fill="#BAE6FD" />
          {/* Little Tail */}
          <path d="M57 69 Q69 65 66 54" stroke="#0284C7" strokeWidth="5" strokeLinecap="round" fill="none" />
          {/* Paws */}
          <g className={leftArmClass}>
            <rect x="15" y="55" width="9" height="15" rx="4.5" transform="rotate(14 19 57)" fill="#0284C7" />
          </g>
          <g className={rightArmClass}>
            <rect x="56" y="55" width="9" height="15" rx="4.5" transform="rotate(-14 60 57)" fill="#0284C7" />
          </g>
          {/* Chubby Body */}
          <rect x="23" y="50" width="34" height="28" rx="14" fill="url(#cCatBlue)" />
          <ellipse cx="40" cy="67" rx="11" ry="9" fill="#E0F2FE" />
          {/* Little Feet */}
          <ellipse cx="32" cy="79" rx="6" ry="3.8" fill="#0369A1" />
          <ellipse cx="48" cy="79" rx="6" ry="3.8" fill="#0369A1" />
          {/* Chubby Head */}
          <ellipse cx="40" cy="39" rx="22" ry="19" fill="url(#cCatBlue)" />
          <ellipse cx="40" cy="43" rx="16.5" ry="12.5" fill="#F0F9FF" opacity="0.92" />
          {/* Forehead stripes */}
          <path d="M36 22 V26 M40 21 V27 M44 22 V26" stroke="#0369A1" strokeWidth="2.2" strokeLinecap="round" />
          {/* Whiskers */}
          <path d="M18 40 L24 41 M18 45 L24 44 M62 40 L56 41 M62 45 L56 44" stroke="#0369A1" strokeWidth="1.7" strokeLinecap="round" opacity="0.7" />
          {/* Tiny Nose */}
          <path d="M38.2 42.2 H41.8 L40 44.5 Z" fill="#FB7185" />
          <CompanionFaceExpressions mood={mood} leftX={32} rightX={48} y={37.5} eyeColor="#0F172A" smileY={46} />
        </g>
      )}

      {id === "bunny" && (
        <g>
          {/* Tall floppy ears */}
          <ellipse cx="29" cy="18" rx="6.5" ry="14.5" transform="rotate(-10 29 18)" fill="url(#cBunnyGrad)" stroke="#14B8A6" strokeWidth="2" />
          <ellipse cx="29" cy="19" rx="3.4" ry="9.5" transform="rotate(-10 29 19)" fill="#99F6E4" />
          <ellipse cx="51" cy="18" rx="6.5" ry="14.5" transform="rotate(10 51 18)" fill="url(#cBunnyGrad)" stroke="#14B8A6" strokeWidth="2" />
          <ellipse cx="51" cy="19" rx="3.4" ry="9.5" transform="rotate(10 51 19)" fill="#99F6E4" />
          {/* Arms */}
          <g className={leftArmClass}>
            <ellipse cx="19" cy="61" rx="5" ry="8" transform="rotate(20 19 61)" fill="#99F6E4" stroke="#14B8A6" strokeWidth="1.8" />
          </g>
          <g className={rightArmClass}>
            <ellipse cx="61" cy="61" rx="5" ry="8" transform="rotate(-20 61 61)" fill="#99F6E4" stroke="#14B8A6" strokeWidth="1.8" />
          </g>
          {/* Body */}
          <ellipse cx="40" cy="66" rx="16.5" ry="14" fill="url(#cBunnyGrad)" stroke="#14B8A6" strokeWidth="2" />
          <ellipse cx="40" cy="68" rx="9" ry="7.5" fill="#CCFBF1" />
          {/* Feet */}
          <ellipse cx="32" cy="79" rx="6" ry="3.8" fill="#5EEAD4" />
          <ellipse cx="48" cy="79" rx="6" ry="3.8" fill="#5EEAD4" />
          {/* Head */}
          <ellipse cx="40" cy="43" rx="20.5" ry="17.5" fill="url(#cBunnyGrad)" stroke="#14B8A6" strokeWidth="2.2" />
          {/* Cute nose */}
          <ellipse cx="40" cy="45.5" rx="2.6" ry="1.8" fill="#FB7185" />
          <CompanionFaceExpressions mood={mood} leftX={32} rightX={48} y={40.5} eyeColor="#0F172A" smileY={48.5} />
        </g>
      )}

      {id === "bear" && (
        <g>
          {/* Round Ears */}
          <circle cx="22" cy="24" r="8" fill="#D97706" />
          <circle cx="22" cy="24" r="4.5" fill="#FEF3C7" />
          <circle cx="58" cy="24" r="8" fill="#D97706" />
          <circle cx="58" cy="24" r="4.5" fill="#FEF3C7" />
          {/* Arms */}
          <g className={leftArmClass}>
            <ellipse cx="18" cy="62" rx="5.2" ry="8.5" transform="rotate(20 18 62)" fill="#D97706" />
          </g>
          <g className={rightArmClass}>
            <ellipse cx="62" cy="62" rx="5.2" ry="8.5" transform="rotate(-20 62 62)" fill="#D97706" />
          </g>
          {/* Body */}
          <ellipse cx="40" cy="65" rx="17" ry="14" fill="url(#cBearGrad)" />
          <ellipse cx="40" cy="67" rx="10" ry="8.5" fill="#FEF3C7" />
          {/* Feet */}
          <ellipse cx="32" cy="79" rx="6" ry="3.8" fill="#B45309" />
          <ellipse cx="48" cy="79" rx="6" ry="3.8" fill="#B45309" />
          {/* Head */}
          <ellipse cx="40" cy="40" rx="22" ry="18.5" fill="url(#cBearGrad)" />
          {/* Snout */}
          <ellipse cx="40" cy="45.5" rx="9" ry="6.5" fill="#FEF3C7" />
          <ellipse cx="40" cy="43.5" rx="3.2" ry="2.2" fill="#451A03" />
          <CompanionFaceExpressions mood={mood} leftX={31.5} rightX={48.5} y={37.5} eyeColor="#451A03" smileColor="#451A03" smileY={47} />
        </g>
      )}

      {id === "penguin" && (
        <g>
          {/* Flippers */}
          <g className={leftArmClass}>
            <ellipse cx="18" cy="57" rx="5.2" ry="13" transform="rotate(24 18 57)" fill="#1E3A8A" />
          </g>
          <g className={rightArmClass}>
            <ellipse cx="62" cy="57" rx="5.2" ry="13" transform="rotate(-24 62 57)" fill="#1E3A8A" />
          </g>
          {/* Orange Feet */}
          <ellipse cx="32" cy="79" rx="6.5" ry="3.8" fill="#F59E0B" />
          <ellipse cx="48" cy="79" rx="6.5" ry="3.8" fill="#F59E0B" />
          {/* Round Penguin Body */}
          <ellipse cx="40" cy="50" rx="22" ry="29" fill="url(#cPengGrad)" />
          {/* White belly & face */}
          <ellipse cx="40" cy="59" rx="14.5" ry="17.5" fill="#FFFFFF" />
          <ellipse cx="33" cy="39" rx="9.5" ry="10.5" fill="#FFFFFF" />
          <ellipse cx="47" cy="39" rx="9.5" ry="10.5" fill="#FFFFFF" />
          {/* Little scarf */}
          <rect x="24" y="48" width="32" height="5.5" rx="2.7" fill="#06B6D4" />
          <rect x="44" y="51" width="6" height="10" rx="2.5" fill="#0891B2" />
          {/* Cute Beak */}
          <path d="M36 42.5 Q40 40 44 42.5 L40 46.8 Z" fill="#F59E0B" />
          <CompanionFaceExpressions mood={mood} leftX={32.5} rightX={47.5} y={37.5} eyeColor="#0F172A" smileColor="transparent" />
        </g>
      )}

      {id === "dog" && (
        <g>
          {/* Floppy Ears */}
          <ellipse cx="19" cy="36" rx="6.8" ry="13" transform="rotate(18 19 36)" fill="#B45309" />
          <ellipse cx="61" cy="36" rx="6.8" ry="13" transform="rotate(-18 61 36)" fill="#B45309" />
          {/* Little Wagging Tail */}
          <path d="M56 68 Q68 62 65 52" stroke="#B45309" strokeWidth="5.5" strokeLinecap="round" fill="none" />
          {/* Paws */}
          <g className={leftArmClass}>
            <ellipse cx="19" cy="63" rx="4.8" ry="8" transform="rotate(18 19 63)" fill="#D97706" />
          </g>
          <g className={rightArmClass}>
            <ellipse cx="61" cy="63" rx="4.8" ry="8" transform="rotate(-18 61 63)" fill="#D97706" />
          </g>
          {/* Body */}
          <ellipse cx="40" cy="65" rx="16.5" ry="14" fill="url(#cDogGrad)" />
          <ellipse cx="40" cy="67" rx="9.5" ry="8" fill="#FFFFFF" opacity="0.92" />
          {/* Blue Collar */}
          <rect x="26" y="51" width="28" height="4.8" rx="2.4" fill="#0EA5E9" />
          <circle cx="40" cy="56" r="2.8" fill="#FACC15" />
          {/* Feet */}
          <ellipse cx="32" cy="79" rx="6" ry="3.8" fill="#B45309" />
          <ellipse cx="48" cy="79" rx="6" ry="3.8" fill="#B45309" />
          {/* Head */}
          <ellipse cx="40" cy="39" rx="21.5" ry="18.5" fill="url(#cDogGrad)" />
          <ellipse cx="40" cy="45" rx="11.5" ry="8.5" fill="#FFFFFF" opacity="0.95" />
          <ellipse cx="40" cy="42.5" rx="3.4" ry="2.4" fill="#1E293B" />
          {/* Cute tongue peeking out on happy moods */}
          {(mood === "heart" || mood === "jump" || mood === "wave" || mood === "point" || mood === "celebrate") && (
            <ellipse cx="40" cy="49.5" rx="2.6" ry="3.2" fill="#FB7185" />
          )}
          <CompanionFaceExpressions mood={mood} leftX={32} rightX={48} y={37} eyeColor="#1E293B" smileColor="#1E293B" smileY={46.8} />
        </g>
      )}

      {/* Animated pointing hand indicator pointing left toward the modal title */}
      {isPointing && (
        <g className="robot-pointer-nudge">
          <path
            d="M17 53 H4.5 C2.8 53 2.8 57 4.5 57 H11.5 C10 58 10 61.5 12.2 61.5 H16.8 C19.5 61.5 21 59.5 21 56.5 V55 C21 53.5 19.3 53 17 53 Z"
            fill="#FFFFFF"
            stroke="#0EA5E9"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <circle cx="4.5" cy="55" r="1.4" fill="#38BDF8" />
        </g>
      )}
    </svg>
  );
};
