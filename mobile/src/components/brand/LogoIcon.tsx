import React, { useId } from 'react';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';

interface LogoIconProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

const SIZE_MAP: Record<NonNullable<LogoIconProps['size']>, number> = {
  sm: 28,
  md: 32,
  lg: 44,
  xl: 56,
};

/**
 * TrustTrade BD shieldless interlocking "TT" monogram mark
 * matching the Vault & Ledger emerald + escrow brass web identity.
 */
export const LogoIcon: React.FC<LogoIconProps> = ({ size = 'md' }) => {
  const uid = useId().replace(/:/g, '');
  const emeraldId = `tt-emerald-${uid}`;
  const brassId = `tt-brass-${uid}`;
  const px = SIZE_MAP[size];

  return (
    <Svg width={px} height={px} viewBox="15 16.5 32 32" fill="none">
      <Defs>
        <LinearGradient
          id={emeraldId}
          x1="18"
          y1="20"
          x2="32"
          y2="45"
          gradientUnits="userSpaceOnUse"
        >
          <Stop offset="0%" stopColor="#2F9474" />
          <Stop offset="55%" stopColor="#1F7A5C" />
          <Stop offset="100%" stopColor="#15573F" />
        </LinearGradient>

        <LinearGradient
          id={brassId}
          x1="29"
          y1="20"
          x2="44"
          y2="45"
          gradientUnits="userSpaceOnUse"
        >
          <Stop offset="0%" stopColor="#E6CA93" />
          <Stop offset="55%" stopColor="#C9A05B" />
          <Stop offset="100%" stopColor="#9C7A3D" />
        </LinearGradient>
      </Defs>

      {/* Left T (vault emerald) */}
      <Path
        d="M18 20 L30 20 L30 24 L26.5 24 L26.5 44 L21.5 44 L21.5 24 L18 24 Z"
        fill={`url(#${emeraldId})`}
      />

      {/* Right T (escrow brass) */}
      <Path
        d="M30 20 L44 20 L44 24 L39.5 24 L39.5 44 L34.5 44 L34.5 24 L30 24 Z"
        fill={`url(#${brassId})`}
      />

      {/* Seal diamond accent */}
      <Path d="M30.5 42 L32 39 L33.5 42 L32 45 Z" fill="#C9A05B" />
    </Svg>
  );
};
