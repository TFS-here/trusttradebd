import { useId } from 'react';

/**
 * TrustTradeBD — Brand Logo Component
 *
 * Standalone interlocking "TT" monogram mark using the Vault & Ledger
 * emerald (#1F7A5C / #2F9474) and escrow-seal brass (#C9A05B) palette.
 *
 * Props:
 *   size — 'sm' | 'md' | 'lg' (default: 'md')
 */
const LogoIcon = ({ size = 'md', className = '' }) => {
  const rawId = useId();
  const uid = rawId.replace(/:/g, '');
  const emeraldId = `tt-emerald-${uid}`;
  const brassId = `tt-brass-${uid}`;

  const dims = { sm: 'w-7 h-7', md: 'w-8 h-8', lg: 'w-11 h-11' };
  const dimClass = dims[size] || dims.md;

  return (
    <div className={`relative shrink-0 ${dimClass} ${className}`}>
      <svg
        className={dimClass}
        viewBox="15 16.5 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={emeraldId} x1="18" y1="20" x2="32" y2="45" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#2F9474" />
            <stop offset="55%" stopColor="#1F7A5C" />
            <stop offset="100%" stopColor="#15573F" />
          </linearGradient>

          <linearGradient id={brassId} x1="29" y1="20" x2="44" y2="45" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#E6CA93" />
            <stop offset="55%" stopColor="#C9A05B" />
            <stop offset="100%" stopColor="#9C7A3D" />
          </linearGradient>
        </defs>

        {/* Left T (vault emerald) */}
        <path
          d="M18 20 L30 20 L30 24 L26.5 24 L26.5 44 L21.5 44 L21.5 24 L18 24 Z"
          fill={`url(#${emeraldId})`}
        />

        {/* Right T (escrow brass) */}
        <path
          d="M30 20 L44 20 L44 24 L39.5 24 L39.5 44 L34.5 44 L34.5 24 L30 24 Z"
          fill={`url(#${brassId})`}
        />

        {/* Seal diamond accent */}
        <path
          d="M30.5 42 L32 39 L33.5 42 L32 45 Z"
          fill="#C9A05B"
        />
      </svg>
    </div>
  );
};

export default LogoIcon;
