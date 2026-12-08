import React from 'react';
import { VARIANT_MAP } from '../data/variantCatalog.js';

/**
 * 100% Inline SVG Icons, Game Emblems & Theme-Adaptive Variant Symbols.
 */

export function SudoVerseEmblem({ className = 'w-14 h-14' }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      {/* Tactile 3D tile base */}
      <rect x="4" y="6" width="56" height="54" rx="15" fill="var(--border-card-lip)" />
      <rect x="4" y="3" width="56" height="53" rx="15" fill="var(--bg-card)" stroke="var(--border-card)" strokeWidth="2" />
      {/* Clean 3x3 puzzle grid */}
      <rect x="14" y="12" width="36" height="36" rx="6" stroke="var(--ink-primary)" strokeWidth="2.2" />
      <path d="M26 12v36M38 12v36M14 24h36M14 36h36" stroke="var(--border-cell)" strokeWidth="1.8" />
      {/* Playful colored game pieces */}
      <rect x="16.5" y="14.5" width="7" height="7" rx="2" fill="var(--accent-coral)" />
      <circle cx="32" cy="30" r="3.6" fill="var(--ink-player)" />
      <rect x="40.5" y="38.5" width="7" height="7" rx="2" fill="var(--accent-teal)" />
    </svg>
  );
}

export function SoloCardIllustration({ className = 'w-16 h-16' }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <rect x="8" y="10" width="48" height="46" rx="10" fill="var(--bg-subtle)" stroke="var(--border-card)" strokeWidth="2" />
      <path d="M24 10v46M40 10v46M8 25h48M8 41h48" stroke="var(--border-cell)" strokeWidth="1.6" />
      <circle cx="16" cy="18" r="4.5" fill="var(--accent-coral)" />
      <path d="M20 21L32 33L48 33" stroke="var(--accent-teal)" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="44" y="45" width="8" height="7" rx="2" fill="var(--ink-player)" />
    </svg>
  );
}

export function VariantSymbol({ variantId, size = 20, className = '' }) {
  const colorVarMap = {
    classic: 'var(--ink-player)',
    thermo: 'var(--v-thermo)',
    palindrome: 'var(--v-palindrome)',
    between: 'var(--v-between)',
    whispers: 'var(--v-whispers)',
    killer: 'var(--v-killer)',
    arrow: 'var(--v-arrow)',
    zipper: 'var(--v-zipper)',
    kropki: 'var(--ink-primary)',
    xv: 'var(--v-xv-x)',
    sandwich: 'var(--v-zipper)',
    evenodd: 'var(--v-even)',
    hybrid: 'var(--v-palindrome)',
  };
  const color = colorVarMap[variantId] || 'var(--ink-player)';
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    className,
    'aria-hidden': true,
  };

  switch (variantId) {
    case 'classic':
      return (
        <svg {...common}>
          <rect x="3.5" y="3.5" width="17" height="17" rx="3" stroke={color} strokeWidth="2" />
          <path d="M9.2 3.5v17M14.8 3.5v17M3.5 9.2h17M3.5 14.8h17" stroke={color} strokeWidth="1.4" strokeOpacity="0.7" />
        </svg>
      );
    case 'thermo':
      return (
        <svg {...common}>
          <circle cx="7.5" cy="16.5" r="3.8" fill={color} fillOpacity="0.25" stroke={color} strokeWidth="2" />
          <path d="M10.4 13.6L17.5 6.5" stroke={color} strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case 'palindrome':
      return (
        <svg {...common}>
          <path d="M4.5 17.5L9.5 12L14.5 12L19.5 6.5" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="4.5" cy="17.5" r="2" fill={color} />
          <circle cx="19.5" cy="6.5" r="2" fill={color} />
        </svg>
      );
    case 'between':
      return (
        <svg {...common}>
          <circle cx="6" cy="17.5" r="3.1" stroke={color} strokeWidth="2" />
          <circle cx="18" cy="6.5" r="3.1" stroke={color} strokeWidth="2" />
          <path d="M8.5 15L15.5 9" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'whispers':
      return (
        <svg {...common}>
          <path d="M4 15.5L8.5 8.5L14 15.5L20 8.5" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'killer':
      return (
        <svg {...common}>
          <rect x="4" y="4.5" width="16" height="15" rx="2.5" stroke={color} strokeWidth="2" strokeDasharray="3.2 2.4" />
          <text x="7" y="11.2" fill={color} fontSize="6.5" fontWeight="800" fontFamily="monospace">15</text>
        </svg>
      );
    case 'arrow':
      return (
        <svg {...common}>
          <circle cx="7" cy="17" r="3.2" stroke={color} strokeWidth="2" />
          <path d="M9.5 14.5L18.5 5.5" stroke={color} strokeWidth="2.1" strokeLinecap="round" />
          <path d="M13.5 5.5H18.5V10.5" stroke={color} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'zipper':
      return (
        <svg {...common}>
          <path d="M4.5 16.5L12 12L19.5 7.5" stroke={color} strokeWidth="2.3" strokeLinecap="round" />
          <polygon points="12,8.4 15.6,12 12,15.6 8.4,12" fill={color} />
        </svg>
      );
    case 'kropki':
      return (
        <svg {...common}>
          <circle cx="8" cy="12" r="4" fill="var(--v-kropki-w-fill)" stroke="var(--v-kropki-w-stroke)" strokeWidth="1.8" />
          <circle cx="16" cy="12" r="4" fill="var(--v-kropki-b-fill)" stroke="var(--v-kropki-b-stroke)" strokeWidth="1.8" />
        </svg>
      );
    case 'xv':
      return (
        <svg {...common}>
          <text x="3" y="16" fill="var(--v-xv-x)" fontSize="11.5" fontWeight="800" fontFamily="monospace">X</text>
          <text x="12.6" y="16" fill="var(--v-xv-v)" fontSize="11.5" fontWeight="800" fontFamily="monospace">V</text>
        </svg>
      );
    case 'sandwich':
      return (
        <svg {...common}>
          <path d="M5 6.5H19M5 17.5H19" stroke={color} strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="8.5" cy="12" r="1.7" fill="var(--ink-primary)" />
          <circle cx="12" cy="12" r="1.7" fill={color} />
          <circle cx="15.5" cy="12" r="1.7" fill="var(--ink-primary)" />
        </svg>
      );
    case 'evenodd':
      return (
        <svg {...common}>
          <rect x="3.5" y="6.5" width="9" height="9" rx="2" fill="var(--v-even)" fillOpacity="0.24" stroke="var(--v-even)" strokeWidth="1.8" />
          <circle cx="16.2" cy="13.2" r="4.3" fill="var(--v-odd)" fillOpacity="0.24" stroke="var(--v-odd)" strokeWidth="1.8" />
        </svg>
      );
    case 'hybrid':
      return (
        <svg {...common}>
          <polygon points="12,3 20,7.5 20,16.5 12,21 4,16.5 4,7.5" stroke={color} strokeWidth="1.9" fill={color} fillOpacity="0.16" />
          <circle cx="12" cy="12" r="3" fill="var(--accent-coral)" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <rect x="4" y="4" width="16" height="16" rx="3" stroke={color} strokeWidth="1.8" />
        </svg>
      );
  }
}

export function ModeTagBadge({ variantId, compact = false }) {
  const meta = VARIANT_MAP[variantId] || VARIANT_MAP.classic;
  return (
    <span
      title={meta.name}
      style={{
        backgroundColor: 'var(--bg-subtle)',
        borderColor: 'var(--border-card)',
        color: 'var(--ink-secondary)',
      }}
      className={`inline-flex items-center gap-1 rounded-full border font-semibold ${
        compact ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-0.5 text-[11px]'
      }`}
    >
      <VariantSymbol variantId={variantId} size={compact ? 12 : 13} />
      <span>{meta.shortName}</span>
    </span>
  );
}

// --- Clean Friendly UI Icons ---

const SvgIcon = ({ children, className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    {children}
  </svg>
);

export const IconPlay = (p) => (
  <SvgIcon {...p}><polygon points="6,4 20,12 6,20" fill="currentColor" stroke="none" /></SvgIcon>
);
export const IconSun = (p) => (
  <SvgIcon {...p}>
    <circle cx="12" cy="12" r="4.2" />
    <path d="M12 2.5v2.2M12 19.3v2.2M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6" />
  </SvgIcon>
);
export const IconMoon = (p) => (
  <SvgIcon {...p}><path d="M20.5 14.5A8.5 8.5 0 1 1 9.5 3.5a6.7 6.7 0 0 0 11 11z" /></SvgIcon>
);
export const IconStar = ({ filled = false, className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <polygon points="12 2.8 14.9 8.7 21.4 9.6 16.7 14.2 17.8 20.7 12 17.6 6.2 20.7 7.3 14.2 2.6 9.6 9.1 8.7 12 2.8" />
  </svg>
);
export const IconHeart = ({ filled = true, className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <path d="M20.4 4.9a5.2 5.2 0 0 0-7.4 0L12 5.9l-1-1a5.2 5.2 0 0 0-7.4 7.4l1 1L12 20.7l7.4-7.4 1-1a5.2 5.2 0 0 0 0-7.4z" />
  </svg>
);
export const IconLock = (p) => (
  <SvgIcon {...p}>
    <rect x="5" y="11" width="14" height="10" rx="2.5" />
    <path d="M8 11V7.5a4 4 0 0 1 8 0V11" />
  </SvgIcon>
);
export const IconSettings = (p) => (
  <SvgIcon {...p}>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
  </SvgIcon>
);
export const IconPower = (p) => (
  <SvgIcon {...p}><path d="M12 2v10" /><path d="M18.4 6.6a9 9 0 1 1-12.77.04" /></SvgIcon>
);
export const IconArrowLeft = (p) => (
  <SvgIcon {...p}><path d="M19 12H5" /><path d="M12 19l-7-7 7-7" /></SvgIcon>
);
export const IconClock = (p) => (
  <SvgIcon {...p}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></SvgIcon>
);
export const IconCheck = (p) => (
  <SvgIcon {...p}><path d="M20 6L9 17l-5-5" /></SvgIcon>
);
export const IconHelp = (p) => (
  <SvgIcon {...p}><circle cx="12" cy="12" r="9.5" /><path d="M9.2 9.2a2.8 2.8 0 0 1 5.4 1c0 1.8-2.6 2.3-2.6 4" /><circle cx="12" cy="17.2" r="0.6" fill="currentColor" /></SvgIcon>
);
export const IconPlus = (p) => (
  <SvgIcon {...p}><path d="M12 5v14M5 12h14" /></SvgIcon>
);
export const IconEdit = (p) => (
  <SvgIcon {...p}><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></SvgIcon>
);
export const IconTrash = (p) => (
  <SvgIcon {...p}><path d="M3 6h18" /><path d="M8 6V4h8v2" /><path d="M19 6l-1 14H6L5 6" /></SvgIcon>
);
export const IconCopy = (p) => (
  <SvgIcon {...p}><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></SvgIcon>
);
export const IconDownload = (p) => (
  <SvgIcon {...p}><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="M7 10l5 5 5-5" /><path d="M12 15V3" /></SvgIcon>
);
export const IconUndo = (p) => (
  <SvgIcon {...p}><path d="M9 14L4 9l5-5" /><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" /></SvgIcon>
);
export const IconErase = (p) => (
  <SvgIcon {...p}><path d="M20 20H7L3 16l9-9 8 8-5 5" /><path d="M6.5 12.5L13 19" /></SvgIcon>
);
export const IconPencil = (p) => (
  <SvgIcon {...p}><path d="M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" /></SvgIcon>
);
export const IconRestart = (p) => (
  <SvgIcon {...p}><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /></SvgIcon>
);
export const IconChevronUp = (p) => (
  <SvgIcon {...p}><path d="M18 15l-6-6-6 6" /></SvgIcon>
);
export const IconChevronDown = (p) => (
  <SvgIcon {...p}><path d="M6 9l6 6 6-6" /></SvgIcon>
);
export const IconClose = (p) => (
  <SvgIcon {...p}><path d="M18 6L6 18M6 6l12 12" /></SvgIcon>
);
export const IconSparkles = (p) => (
  <SvgIcon {...p}><path d="M12 3l1.8 4.8L18.5 9.5l-4.7 1.7L12 16l-1.8-4.8-4.7-1.7 4.7-1.7Z" /><path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9Z" /></SvgIcon>
);
export const IconTrophy = (p) => (
  <SvgIcon {...p}><path d="M6 9H4a2 2 0 0 1-2-2V5h4" /><path d="M18 9h2a2 2 0 0 0 2-2V5h-4" /><path d="M6 4h12v6a6 6 0 0 1-12 0V4z" /><path d="M12 16v4" /><path d="M8 20h8" /></SvgIcon>
);
export const IconInfinity = (p) => (
  <SvgIcon {...p}><path d="M18.2 8.5c2 0 3.3 1.5 3.3 3.5s-1.3 3.5-3.3 3.5c-2.5 0-4.2-3.5-6.2-3.5s-3.7 3.5-6.2 3.5C3.8 15.5 2.5 14 2.5 12s1.3-3.5 3.3-3.5c2.5 0 4.2 3.5 6.2 3.5s3.7-3.5 6.2-3.5z" /></SvgIcon>
);
export const IconUsers = (p) => (
  <SvgIcon {...p}>
    <circle cx="9" cy="8.5" r="3" />
    <path d="M3.5 19a5.5 5.5 0 0 1 11 0" />
    <circle cx="16.5" cy="9.5" r="2.3" />
    <path d="M16.5 14a4.2 4.2 0 0 1 4 4.5" />
  </SvgIcon>
);
export const IconBot = (p) => (
  <SvgIcon {...p}>
    <rect x="4" y="8" width="16" height="11" rx="3" />
    <path d="M12 4v4" />
    <circle cx="12" cy="3.5" r="1" fill="currentColor" stroke="none" />
    <circle cx="9" cy="13.5" r="1.2" fill="currentColor" stroke="none" />
    <circle cx="15" cy="13.5" r="1.2" fill="currentColor" stroke="none" />
  </SvgIcon>
);
export const IconFlag = (p) => (
  <SvgIcon {...p}>
    <path d="M5 4v17" />
    <path d="M5 5h12l-2.5 4.5L17 14H5" />
  </SvgIcon>
);
export const IconDice = (p) => (
  <SvgIcon {...p}>
    <rect x="3.5" y="3.5" width="17" height="17" rx="3.5" />
    <circle cx="8.5" cy="8.5" r="1.2" fill="currentColor" stroke="none" />
    <circle cx="15.5" cy="8.5" r="1.2" fill="currentColor" stroke="none" />
    <circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none" />
    <circle cx="8.5" cy="15.5" r="1.2" fill="currentColor" stroke="none" />
    <circle cx="15.5" cy="15.5" r="1.2" fill="currentColor" stroke="none" />
  </SvgIcon>
);
export const IconUser = (p) => (
  <SvgIcon {...p}>
    <circle cx="12" cy="8.5" r="3.5" />
    <path d="M5 19.5a7 7 0 0 1 14 0" />
  </SvgIcon>
);
export const IconLogOut = (p) => (
  <SvgIcon {...p}>
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
    <path d="M16 17l5-5-5-5" />
    <path d="M21 12H9" />
  </SvgIcon>
);
export const IconPodium = (p) => (
  <SvgIcon {...p}>
    <rect x="3" y="12" width="5" height="8" rx="1" />
    <rect x="9.5" y="6" width="5" height="14" rx="1" />
    <rect x="16" y="10" width="5" height="10" rx="1" />
  </SvgIcon>
);
export const IconZap = (p) => (
  <SvgIcon {...p}>
    <polygon points="13 2 4 14 11 14 10 22 20 10 13 10 13 2" />
  </SvgIcon>
);
export const IconShield = (p) => (
  <SvgIcon {...p}>
    <path d="M12 3l7 3v5c0 5-3.2 8.4-7 10-3.8-1.6-7-5-7-10V6l7-3z" />
  </SvgIcon>
);
export const IconEye = (p) => (
  <SvgIcon {...p}>
    <path d="M2.5 12s3.8-6.5 9.5-6.5S21.5 12 21.5 12s-3.8 6.5-9.5 6.5S2.5 12 2.5 12Z" />
    <circle cx="12" cy="12" r="2.8" />
  </SvgIcon>
);
export const IconLink = (p) => (
  <SvgIcon {...p}>
    <path d="M7 10l-3 3 3 3" />
    <path d="M4 13h16" />
    <path d="M17 8l3 3-3 3" />
  </SvgIcon>
);

/**
 * Crisp 100% Inline SVG Icons for all 13 Mode 3: SABOTAGE Power-Ups.
 */
export function PowerUpIcon({ type, size = 22, className = '' }) {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: '2',
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    className,
    'aria-hidden': true,
  };

  switch (type) {
    case 'ink_fog':
      return (
        <svg {...common}>
          <path d="M6.5 17.5h11a4 4 0 0 0 .8-7.9A5.5 5.5 0 0 0 7.6 8.3 3.8 3.8 0 0 0 6.5 17.5Z" fill="currentColor" fillOpacity="0.2" />
          <circle cx="9.5" cy="13.5" r="1.2" fill="currentColor" stroke="none" />
          <circle cx="14.5" cy="12" r="1.5" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'phantom_mask':
      return (
        <svg {...common}>
          <path d="M4 9.5c2.5-2 5-2 8-2s5.5 0 8 2v2.8c0 3-2.5 5.2-5 5.2-1.4 0-2.3-.7-3-1.6-.7.9-1.6 1.6-3 1.6-2.5 0-5-2.2-5-5.2V9.5Z" fill="currentColor" fillOpacity="0.16" />
          <circle cx="9" cy="12" r="1.2" fill="currentColor" stroke="none" />
          <circle cx="15" cy="12" r="1.2" fill="currentColor" stroke="none" />
          <path d="M12 4.5v1.5" />
        </svg>
      );
    case 'rule_blackout':
      return (
        <svg {...common}>
          <path d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6Z" />
          <circle cx="12" cy="12" r="2.5" />
          <path d="M4 4l16 16" strokeWidth="2.3" />
        </svg>
      );
    case 'earthquake_shake':
      return (
        <svg {...common}>
          <path d="M2.5 13h3l2.2-6 3.1 11 2.7-8 2.2 5 1.8-2h4" strokeWidth="2.2" />
          <path d="M5 19h14" strokeOpacity="0.5" />
        </svg>
      );
    case 'board_flip':
      return (
        <svg {...common}>
          <path d="M7 7a6 6 0 0 1 10.2-1.5" />
          <path d="M17.5 3v3.5H14" />
          <path d="M17 17a6 6 0 0 1-10.2 1.5" />
          <path d="M6.5 21v-3.5H10" />
          <rect x="9.2" y="9.2" width="5.6" height="5.6" rx="1" />
        </svg>
      );
    case 'mirror_lock':
      return (
        <svg {...common}>
          <rect x="5" y="10.5" width="14" height="10" rx="2.5" fill="currentColor" fillOpacity="0.14" />
          <path d="M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3" />
          <path d="M9.5 14l5 4M14.5 14l-5 4" strokeWidth="1.9" />
        </svg>
      );
    case 'numpad_scramble':
      return (
        <svg {...common}>
          <path d="M4 7h4l6 10h6" />
          <path d="M17.5 14.5L20 17l-2.5 2.5" />
          <path d="M4 17h4l2-3.3" />
          <path d="M13.5 9.2L14 7h6" />
          <path d="M17.5 4.5L20 7l-2.5 2.5" />
        </svg>
      );
    case 'insight_reveal':
      return (
        <svg {...common}>
          <path d="M9 18h6" />
          <path d="M10 21h4" />
          <path d="M12 3a6 6 0 0 0-3.7 10.7c.7.6 1.2 1.4 1.4 2.3h4.6c.2-.9.7-1.7 1.4-2.3A6 6 0 0 0 12 3Z" fill="currentColor" fillOpacity="0.18" />
          <path d="M12 7v3M10.5 8.5h3" strokeWidth="1.8" />
        </svg>
      );
    case 'candidate_scan':
      return (
        <svg {...common}>
          <rect x="4" y="4" width="16" height="16" rx="3" />
          <path d="M9.5 4v16M14.5 4v16M4 9.5h16M4 14.5h16" strokeOpacity="0.45" strokeWidth="1.4" />
          <circle cx="12" cy="12" r="3.2" strokeWidth="2.1" />
        </svg>
      );
    case 'aegis_shield':
      return (
        <svg {...common}>
          <path d="M12 3l7.5 3v5.5c0 4.8-3.2 8.2-7.5 9.8-4.3-1.6-7.5-5-7.5-9.8V6L12 3Z" fill="currentColor" fillOpacity="0.18" />
          <path d="M9.2 12l2 2 3.8-4" strokeWidth="2.2" />
        </svg>
      );
    case 'heart_mend':
      return (
        <svg {...common}>
          <path d="M20.2 5.4a5 5 0 0 0-7.2 0L12 6.4l-1-1a5 5 0 0 0-7.2 7.1l1 1L12 20.5l7.2-7 1-1a5 5 0 0 0 0-7.1Z" fill="currentColor" fillOpacity="0.2" />
          <path d="M12 9.5v5M9.5 12h5" strokeWidth="2.1" />
        </svg>
      );
    case 'chrono_freeze':
      return (
        <svg {...common}>
          <circle cx="12" cy="13" r="7.5" fill="currentColor" fillOpacity="0.12" />
          <path d="M9.5 2.5h5M12 2.5v3" />
          <path d="M12 9v8M8.5 13h7M9.6 10.6l4.8 4.8M14.4 10.6l-4.8 4.8" strokeWidth="1.7" />
        </svg>
      );
    case 'backpack_pilfer':
      return (
        <svg {...common}>
          <rect x="5" y="7" width="14" height="13" rx="3" fill="currentColor" fillOpacity="0.15" />
          <path d="M9 7V5.5a3 3 0 0 1 6 0V7" />
          <path d="M12 11v5M9.5 13.5L12 11l2.5 2.5" strokeWidth="2.1" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8" />
        </svg>
      );
  }
}

export function ThemeToggleButton({ theme, onToggle, className = '' }) {
  const isDark = theme === 'dark';
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      className={`btn-soft-3d flex h-10 w-10 items-center justify-center rounded-xl ${className}`}
    >
      {isDark ? (
        <IconSun className="h-[18px] w-[18px] text-[var(--accent-amber)]" />
      ) : (
        <IconMoon className="h-[18px] w-[18px] text-[var(--ink-secondary)]" />
      )}
    </button>
  );
}
