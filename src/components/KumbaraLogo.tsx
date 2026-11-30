/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useId } from "react";

interface KumbaraLogoProps {
  className?: string;
}

export const KumbaraLogo: React.FC<KumbaraLogoProps> = ({ className = "w-7 h-7" }) => {
  const uid = useId().replace(/:/g, "");
  const bodyGradId = `kumbara-body-${uid}`;
  const coinGradId = `kumbara-coin-${uid}`;
  const shineGradId = `kumbara-shine-${uid}`;

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={bodyGradId} x1="10" y1="20" x2="54" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#10B981" />
          <stop offset="55%" stopColor="#0D9488" />
          <stop offset="100%" stopColor="#0F766E" />
        </linearGradient>
        <linearGradient id={coinGradId} x1="25" y1="4" x2="39" y2="20" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDE047" />
          <stop offset="55%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
        <linearGradient id={shineGradId} x1="16" y1="22" x2="40" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Drop Coin */}
      <circle cx="33" cy="12" r="7.5" fill={`url(#${coinGradId})`} stroke="#FEF08A" strokeWidth="1.5" />
      <text
        x="33"
        y="15"
        textAnchor="middle"
        fill="#78350F"
        fontSize="8.5"
        fontWeight="900"
        fontFamily="monospace"
      >
        ₺
      </text>

      {/* Piggy Ear */}
      <path
        d="M21 24C19 18 24 15 27.5 19.5"
        fill="#0D9488"
        stroke="#A7F3D0"
        strokeWidth="1.2"
        strokeLinecap="round"
      />

      {/* Piggy Tail */}
      <path
        d="M52 34C56.5 33 58 28.5 54.5 27C52 26 51.5 29.5 54.5 30.5"
        stroke="#F59E0B"
        strokeWidth="2.4"
        strokeLinecap="round"
      />

      {/* Piggy Legs */}
      <rect x="20" y="47" width="6.5" height="9" rx="3" fill="#0F766E" />
      <rect x="38" y="47" width="6.5" height="9" rx="3" fill="#0F766E" />

      {/* Main Piggy Body */}
      <rect x="13" y="21" width="40" height="30" rx="15" fill={`url(#${bodyGradId})`} />

      {/* Snout */}
      <rect x="8" y="30" width="9" height="12" rx="4.5" fill="#14B8A6" stroke="#CCFBF1" strokeWidth="1.2" />
      <circle cx="11.5" cy="34.5" r="1.1" fill="#064E3B" />
      <circle cx="11.5" cy="37.8" r="1.1" fill="#064E3B" />

      {/* Top Coin Slot */}
      <rect x="27" y="23.5" width="12" height="2.6" rx="1.3" fill="#064E3B" />

      {/* Subtle Highlight */}
      <path
        d="M20 27C25 24 38 24 44 28"
        stroke={`url(#${shineGradId})`}
        strokeWidth="2.5"
        strokeLinecap="round"
      />

      {/* Friendly Eye */}
      <circle cx="21" cy="31" r="2" fill="#FFFFFF" />
      <circle cx="20.6" cy="31" r="1" fill="#0F172A" />

      {/* Gold Accent Emblem on Side */}
      <circle cx="37" cy="37" r="6" fill="#FEF3C7" fillOpacity="0.18" stroke="#FCD34D" strokeWidth="1.3" />
      <path
        d="M34.5 37.2L36.3 39L39.8 35"
        stroke="#FDE047"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

export default KumbaraLogo;
