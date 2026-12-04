/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useId } from "react";

interface FlowerDrawerLogoProps {
  className?: string;
  animate?: boolean;
}

export const FlowerDrawerLogo: React.FC<FlowerDrawerLogoProps> = ({
  className = "w-7 h-7",
  animate = true,
}) => {
  const uid = useId().replace(/:/g, "");
  const petalGradId = `flower-petal-${uid}`;
  const petalAltGradId = `flower-petal-alt-${uid}`;
  const centerGradId = `flower-center-${uid}`;
  const leafGradId = `flower-leaf-${uid}`;
  const glowGradId = `flower-glow-${uid}`;

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={glowGradId} cx="50%" cy="42%" r="48%">
          <stop offset="0%" stopColor="#FDE047" stopOpacity="0.65" />
          <stop offset="55%" stopColor="#F472B6" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#10B981" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={petalGradId} x1="20" y1="8" x2="44" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FB7185" />
          <stop offset="55%" stopColor="#EC4899" />
          <stop offset="100%" stopColor="#BE185D" />
        </linearGradient>
        <linearGradient id={petalAltGradId} x1="16" y1="14" x2="48" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDE68A" />
          <stop offset="55%" stopColor="#F472B6" />
          <stop offset="100%" stopColor="#DB2777" />
        </linearGradient>
        <radialGradient id={centerGradId} cx="45%" cy="40%" r="55%">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="65%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#B45309" />
        </radialGradient>
        <linearGradient id={leafGradId} x1="18" y1="36" x2="46" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#34D399" />
          <stop offset="60%" stopColor="#10B981" />
          <stop offset="100%" stopColor="#047857" />
        </linearGradient>
      </defs>

      {/* Soft Aura Glow */}
      <circle
        cx="32"
        cy="26"
        r="21"
        fill={`url(#${glowGradId})`}
        className={animate ? "flower-soft-glow" : undefined}
      />

      {/* Stem */}
      <path
        d="M32 54V28"
        stroke="#059669"
        strokeWidth="3.2"
        strokeLinecap="round"
      />

      {/* Left Swaying Leaf */}
      <g className={animate ? "flower-leaf-sway" : undefined}>
        <path
          d="M31 46C22 46 15 41 14 35C21 34 28 38 31 46Z"
          fill={`url(#${leafGradId})`}
          stroke="#6EE7B7"
          strokeOpacity="0.55"
          strokeWidth="1"
        />
        <path
          d="M17.5 37.5C22 39 26.5 41.5 30 45"
          stroke="#ECFDF5"
          strokeOpacity="0.6"
          strokeWidth="1"
          strokeLinecap="round"
        />
      </g>

      {/* Right Swaying Leaf */}
      <g className={animate ? "flower-leaf-sway-alt" : undefined}>
        <path
          d="M33 43C42 43 49 38 50 32C43 31 36 35 33 43Z"
          fill={`url(#${leafGradId})`}
          stroke="#6EE7B7"
          strokeOpacity="0.55"
          strokeWidth="1"
        />
        <path
          d="M46.5 34.5C42 36 37.5 38.5 34 42"
          stroke="#ECFDF5"
          strokeOpacity="0.6"
          strokeWidth="1"
          strokeLinecap="round"
        />
      </g>

      {/* Flower Head */}
      <g className={animate ? "flower-head-bob" : undefined}>
        {/* Back Petals */}
        <ellipse cx="22" cy="18" rx="6.2" ry="9.5" transform="rotate(-38 22 18)" fill={`url(#${petalAltGradId})`} />
        <ellipse cx="42" cy="18" rx="6.2" ry="9.5" transform="rotate(38 42 18)" fill={`url(#${petalAltGradId})`} />
        <ellipse cx="21" cy="29" rx="6" ry="8.5" transform="rotate(-118 21 29)" fill={`url(#${petalAltGradId})`} />
        <ellipse cx="43" cy="29" rx="6" ry="8.5" transform="rotate(118 43 29)" fill={`url(#${petalAltGradId})`} />

        {/* Main Crown Petals */}
        <ellipse cx="32" cy="14" rx="6.5" ry="10" fill={`url(#${petalGradId})`} />
        <ellipse cx="23.5" cy="23.5" rx="6.2" ry="9.2" transform="rotate(-65 23.5 23.5)" fill={`url(#${petalGradId})`} />
        <ellipse cx="40.5" cy="23.5" rx="6.2" ry="9.2" transform="rotate(65 40.5 23.5)" fill={`url(#${petalGradId})`} />
        <ellipse cx="32" cy="31" rx="6" ry="8.5" fill={`url(#${petalGradId})`} />

        {/* Golden Center */}
        <circle
          cx="32"
          cy="23"
          r="6.8"
          fill={`url(#${centerGradId})`}
          stroke="#FEF9C3"
          strokeWidth="1.3"
        />
        <circle cx="30" cy="21" r="1.8" fill="#FFFFFF" fillOpacity="0.7" />
      </g>

      {/* Small Sparkling Dewdot */}
      <circle cx="50" cy="13" r="1.6" fill="#38BDF8" />
      <circle cx="13" cy="16" r="1.3" fill="#FDE047" />
    </svg>
  );
};

export default FlowerDrawerLogo;
