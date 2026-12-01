import React from 'react';
import { VARIANT_MAP } from '../data/variantCatalog.js';

/**
 * 100% Inline SVG Icons & Custom Variant Symbol Tags (zero external assets).
 */

export function SudoVerseEmblem({ className = 'w-10 h-10' }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <rect x="4" y="4" width="40" height="40" rx="10" fill="#1b1f27" stroke="#373f51" strokeWidth="1.5" />
      <rect x="11" y="11" width="26" height="26" rx="3" stroke="#9ca3af" strokeWidth="1.8" />
      <path d="M19.7 11v26M28.3 11v26M11 19.7h26M11 28.3h26" stroke="#6b7280" strokeWidth="1.2" strokeOpacity="0.7" />
      <circle cx="24" cy="24" r="3.4" fill="#6085a8" />
    </svg>
  );
}

export function VariantSymbol({ variantId, size = 20, className = '' }) {
  const color = VARIANT_MAP[variantId]?.color || '#6085a8';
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
          <rect x="3.5" y="3.5" width="17" height="17" rx="2.5" stroke={color} strokeWidth="1.8" />
          <path d="M9.2 3.5v17M14.8 3.5v17M3.5 9.2h17M3.5 14.8h17" stroke={color} strokeWidth="1.3" strokeOpacity="0.75" />
        </svg>
      );
    case 'thermo':
      return (
        <svg {...common}>
          <circle cx="7.5" cy="16.5" r="3.8" fill={color} fillOpacity="0.28" stroke={color} strokeWidth="1.8" />
          <path d="M10.4 13.6L17.5 6.5" stroke={color} strokeWidth="2.8" strokeLinecap="round" />
        </svg>
      );
    case 'palindrome':
      return (
        <svg {...common}>
          <path d="M4.5 17.5L9.5 12L14.5 12L19.5 6.5" stroke={color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="4.5" cy="17.5" r="1.8" fill={color} />
          <circle cx="19.5" cy="6.5" r="1.8" fill={color} />
        </svg>
      );
    case 'between':
      return (
        <svg {...common}>
          <circle cx="6" cy="17.5" r="3" stroke={color} strokeWidth="1.8" />
          <circle cx="18" cy="6.5" r="3" stroke={color} strokeWidth="1.8" />
          <path d="M8.3 15.2L15.7 8.8" stroke={color} strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'whispers':
      return (
        <svg {...common}>
          <path d="M4 15.5L8.5 8.5L14 15.5L20 8.5" stroke={color} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'killer':
      return (
        <svg {...common}>
          <rect x="4" y="4.5" width="16" height="15" rx="2" stroke={color} strokeWidth="1.8" strokeDasharray="3.2 2.4" />
          <text x="7" y="11" fill={color} fontSize="6.5" fontWeight="700" fontFamily="monospace">15</text>
        </svg>
      );
    case 'arrow':
      return (
        <svg {...common}>
          <circle cx="7" cy="17" r="3.2" stroke={color} strokeWidth="1.8" />
          <path d="M9.5 14.5L18.5 5.5" stroke={color} strokeWidth="1.9" strokeLinecap="round" />
          <path d="M13.5 5.5H18.5V10.5" stroke={color} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'zipper':
      return (
        <svg {...common}>
          <path d="M4.5 16.5L12 12L19.5 7.5" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
          <polygon points="12,8.5 15.5,12 12,15.5 8.5,12" fill={color} />
        </svg>
      );
    case 'kropki':
      return (
        <svg {...common}>
          <circle cx="8" cy="12" r="4" fill="#e5e7eb" stroke="#13161c" strokeWidth="1.5" />
          <circle cx="16" cy="12" r="4" fill="#13161c" stroke="#e5e7eb" strokeWidth="1.6" />
        </svg>
      );
    case 'xv':
      return (
        <svg {...common}>
          <text x="3.2" y="16" fill={color} fontSize="11" fontWeight="800" fontFamily="monospace">X</text>
          <text x="12.8" y="16" fill="#e5e7eb" fontSize="11" fontWeight="800" fontFamily="monospace">V</text>
        </svg>
      );
    case 'sandwich':
      return (
        <svg {...common}>
          <path d="M5 6.5H19M5 17.5H19" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="8.5" cy="12" r="1.6" fill="#e5e7eb" />
          <circle cx="12" cy="12" r="1.6" fill={color} />
          <circle cx="15.5" cy="12" r="1.6" fill="#e5e7eb" />
        </svg>
      );
    case 'evenodd':
      return (
        <svg {...common}>
          <rect x="3.5" y="6.5" width="9" height="9" rx="1.8" fill={color} fillOpacity="0.25" stroke={color} strokeWidth="1.7" />
          <circle cx="16.2" cy="13.2" r="4.3" fill="#8e7cc3" fillOpacity="0.25" stroke="#8e7cc3" strokeWidth="1.7" />
        </svg>
      );
    case 'hybrid':
      return (
        <svg {...common}>
          <polygon points="12,3 20,7.5 20,16.5 12,21 4,16.5 4,7.5" stroke={color} strokeWidth="1.7" fill={color} fillOpacity="0.16" />
          <circle cx="12" cy="12" r="3" fill="#c99352" />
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
        borderColor: `${meta.color}48`,
        backgroundColor: `${meta.color}18`,
        color: '#e5e7eb',
      }}
      className={`inline-flex items-center gap-1 rounded-md border font-medium ${
        compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-[11px]'
      }`}
    >
      <VariantSymbol variantId={variantId} size={compact ? 12 : 14} />
      <span>{meta.shortName}</span>
    </span>
  );
}

// --- Clean Minimal UI Icons ---

const SvgIcon = ({ children, className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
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
export const IconUser = (p) => (
  <SvgIcon {...p}><circle cx="12" cy="8" r="4" /><path d="M4 20c0-4 3.6-6 8-6s8 2 8 6" /></SvgIcon>
);
export const IconUsers = (p) => (
  <SvgIcon {...p}><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c0-3.4 3-5.2 6.5-5.2s6.5 1.8 6.5 5.2" /><circle cx="17" cy="9" r="2.8" /><path d="M17 14.5c2.6 0 4.5 1.3 4.5 4.2" /></SvgIcon>
);
export const IconSwords = (p) => (
  <SvgIcon {...p}><path d="M14.5 17.5L3 6V3h3l11.5 11.5" /><path d="M13 19l6-6" /><path d="M16 16l4 4" /><path d="M19 3h2v2L9.5 16.5" /><path d="M5 13l6 6" /><path d="M4 20l4-4" /></SvgIcon>
);
export const IconShield = (p) => (
  <SvgIcon {...p}><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z" /></SvgIcon>
);
export const IconInfinity = (p) => (
  <SvgIcon {...p}><path d="M18.2 8.5c2 0 3.3 1.5 3.3 3.5s-1.3 3.5-3.3 3.5c-2.5 0-4.2-3.5-6.2-3.5s-3.7 3.5-6.2 3.5C3.8 15.5 2.5 14 2.5 12s1.3-3.5 3.3-3.5c2.5 0 4.2 3.5 6.2 3.5s3.7-3.5 6.2-3.5z" /></SvgIcon>
);
export const IconSparkles = (p) => (
  <SvgIcon {...p}><path d="M12 3l1.8 4.8L18.5 9.5l-4.7 1.7L12 16l-1.8-4.8-4.7-1.7 4.7-1.7Z" /><path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9Z" /></SvgIcon>
);
export const IconTrophy = (p) => (
  <SvgIcon {...p}><path d="M6 9H4a2 2 0 0 1-2-2V5h4" /><path d="M18 9h2a2 2 0 0 0 2-2V5h-4" /><path d="M6 4h12v6a6 6 0 0 1-12 0V4z" /><path d="M12 16v4" /><path d="M8 20h8" /></SvgIcon>
);
