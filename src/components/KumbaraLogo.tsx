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
  const bodyGradId = `kumbara-vault-body-${uid}`;
  const doorGradId = `kumbara-vault-door-${uid}`;
  const coinGradId = `kumbara-vault-coin-${uid}`;
  const ringGradId = `kumbara-vault-ring-${uid}`;

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={bodyGradId} x1="10" y1="18" x2="54" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#10B981" />
          <stop offset="55%" stopColor="#0D9488" />
          <stop offset="100%" stopColor="#065F46" />
        </linearGradient>
        <linearGradient id={doorGradId} x1="16" y1="26" x2="48" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#064E3B" stopOpacity="0.65" />
          <stop offset="100%" stopColor="#042F2E" stopOpacity="0.88" />
        </linearGradient>
        <linearGradient id={coinGradId} x1="25" y1="3" x2="39" y2="18" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="50%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
        <linearGradient id={ringGradId} x1="23" y1="30" x2="41" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDE68A" />
          <stop offset="55%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
      </defs>

      {/* Dropping Gold Coin */}
      <circle cx="32" cy="10.5" r="7" fill={`url(#${coinGradId})`} stroke="#FEF9C3" strokeWidth="1.4" />
      <text
        x="32"
        y="13.5"
        textAnchor="middle"
        fill="#78350F"
        fontSize="8.5"
        fontWeight="900"
        fontFamily="monospace"
      >
        ₺
      </text>

      {/* Vault Stand Feet */}
      <rect x="16" y="54.5" width="7" height="4.5" rx="2.2" fill="#064E3B" />
      <rect x="41" y="54.5" width="7" height="4.5" rx="2.2" fill="#064E3B" />

      {/* Outer Vault Chassis */}
      <rect
        x="10"
        y="18"
        width="44"
        height="38"
        rx="11"
        fill={`url(#${bodyGradId})`}
        stroke="#6EE7B7"
        strokeWidth="1.4"
      />

      {/* Top Coin Slot */}
      <rect x="24" y="20.8" width="16" height="2.6" rx="1.3" fill="#022C22" />

      {/* Inner Recessed Vault Door */}
      <rect
        x="16"
        y="26"
        width="32"
        height="24.5"
        rx="6.5"
        fill={`url(#${doorGradId})`}
        stroke="#34D399"
        strokeOpacity="0.6"
        strokeWidth="1.2"
      />

      {/* Left Metallic Hinges */}
      <rect x="13" y="30" width="3.5" height="5" rx="1.5" fill="#FCD34D" />
      <rect x="13" y="41.5" width="3.5" height="5" rx="1.5" fill="#FCD34D" />

      {/* Precision Vault Combination Dial */}
      <circle
        cx="32"
        cy="38.2"
        r="8.2"
        fill="#064E3B"
        stroke={`url(#${ringGradId})`}
        strokeWidth="2.2"
      />
      <path
        d="M32 32.5V34.8M32 41.6V43.9M26.3 38.2H28.6M35.4 38.2H37.7"
        stroke="#FDE68A"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <circle cx="32" cy="38.2" r="2.6" fill={`url(#${coinGradId})`} />

      {/* Subtle Top Bevel Highlight */}
      <path
        d="M17 20.5H21.5M42.5 20.5H47"
        stroke="#ECFDF5"
        strokeOpacity="0.55"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
};

export default KumbaraLogo;
