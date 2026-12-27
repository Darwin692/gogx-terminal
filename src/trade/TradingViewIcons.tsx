import React from 'react';

export interface TvIconProps {
  className?: string;
  filled?: boolean;
}

const baseProps = (className?: string) => ({
  viewBox: '0 0 28 28',
  fill: 'none',
  xmlns: 'http://www.w3.org/2000/svg',
  className: className || 'w-[18px] h-[18px]',
  'aria-hidden': true as const,
});

/* ============================================================================
   LEFT DRAWING RAIL — AUTHENTIC TRADINGVIEW VECTOR SVGS (UNIFORM 1.5PX STROKE)
============================================================================ */

/** Crosshair (+) with open center gap and precision center dot */
export const TvCrosshairIcon: React.FC<TvIconProps> = ({className}) => (
  <svg {...baseProps(className)}>
    <path
      d="M14 4.5v6M14 17.5v6M4.5 14h6M17.5 14h6"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
    <circle cx="14" cy="14" r="1.25" fill="currentColor" />
  </svg>
);

/** Trend Line: Diagonal line with two hollow circular anchor nodes */
export const TvTrendlineIcon: React.FC<TvIconProps> = ({className}) => (
  <svg {...baseProps(className)}>
    <path
      d="M8 20L20 8"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
    <circle cx="6.2" cy="21.8" r="2.2" stroke="currentColor" strokeWidth="1.5" />
    <circle cx="21.8" cy="6.2" r="2.2" stroke="currentColor" strokeWidth="1.5" />
  </svg>
);

/** Fib Retracement: 4 parallel horizontal levels with corner nodes */
export const TvFibIcon: React.FC<TvIconProps> = ({className}) => (
  <svg {...baseProps(className)}>
    <path
      d="M4.5 7.5h15M4.5 12h19M4.5 16.5h19M8.5 21h15"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
    <circle cx="21.5" cy="7.5" r="2" stroke="currentColor" strokeWidth="1.5" />
    <circle cx="6.5" cy="21" r="2" stroke="currentColor" strokeWidth="1.5" />
  </svg>
);

/** Parallel Channel: Two parallel diagonal lines with anchor nodes */
export const TvChannelIcon: React.FC<TvIconProps> = ({className}) => (
  <svg {...baseProps(className)}>
    <path
      d="M7 15.8l9.8-9.8M11.2 22l9.8-9.8"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
    <circle cx="5.5" cy="17.2" r="1.9" stroke="currentColor" strokeWidth="1.5" />
    <circle cx="18.2" cy="4.5" r="1.9" stroke="currentColor" strokeWidth="1.5" />
    <circle cx="22.5" cy="10.8" r="1.9" stroke="currentColor" strokeWidth="1.5" />
  </svg>
);

/** Rectangle: Box with 2 diagonal corner hollow anchor nodes */
export const TvRectIcon: React.FC<TvIconProps> = ({className}) => (
  <svg {...baseProps(className)}>
    <path
      d="M8.5 7.5h13v11M6.5 9.5v11h13"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <circle cx="6.5" cy="7.5" r="2" stroke="currentColor" strokeWidth="1.5" />
    <circle cx="21.5" cy="20.5" r="2" stroke="currentColor" strokeWidth="1.5" />
  </svg>
);

/** Serif Text (T) matching TradingView's iconic T annotation tool */
export const TvTextIcon: React.FC<TvIconProps> = ({className}) => (
  <svg {...baseProps(className)}>
    <path
      d="M7 8.5V6.5h14v2M14 6.5v15M11 21.5h6"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/** Long Position (Risk/Reward projection) */
export const TvLongPosIcon: React.FC<TvIconProps> = ({className}) => (
  <svg {...baseProps(className)}>
    <rect
      x="5.5"
      y="5.5"
      width="17"
      height="9.5"
      rx="1"
      fill="currentColor"
      fillOpacity="0.12"
      stroke="currentColor"
      strokeWidth="1.5"
    />
    <rect
      x="5.5"
      y="15"
      width="17"
      height="7.5"
      rx="1"
      stroke="currentColor"
      strokeWidth="1.5"
    />
    <circle cx="5.5" cy="15" r="1.7" fill="currentColor" />
    <circle cx="22.5" cy="5.5" r="1.7" fill="currentColor" />
  </svg>
);

/** Short Position (Inverted Risk/Reward projection) */
export const TvShortPosIcon: React.FC<TvIconProps> = ({className}) => (
  <svg {...baseProps(className)}>
    <rect
      x="5.5"
      y="5.5"
      width="17"
      height="7.5"
      rx="1"
      stroke="currentColor"
      strokeWidth="1.5"
    />
    <rect
      x="5.5"
      y="13"
      width="17"
      height="9.5"
      rx="1"
      fill="currentColor"
      fillOpacity="0.12"
      stroke="currentColor"
      strokeWidth="1.5"
    />
    <circle cx="5.5" cy="13" r="1.7" fill="currentColor" />
    <circle cx="22.5" cy="22.5" r="1.7" fill="currentColor" />
  </svg>
);

/** Horizontal Line with centered hollow circular anchor node */
export const TvHlineIcon: React.FC<TvIconProps> = ({className}) => (
  <svg {...baseProps(className)}>
    <path
      d="M4 14h7.8M16.2 14H24"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
    <circle cx="14" cy="14" r="2.2" stroke="currentColor" strokeWidth="1.5" />
  </svg>
);

/** Ray: Anchor node at bottom-left extending diagonally to an open ray */
export const TvRayIcon: React.FC<TvIconProps> = ({className}) => (
  <svg {...baseProps(className)}>
    <path
      d="M8.5 19.5L22.5 5.5M17.5 5.5h5v5"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <circle cx="6.5" cy="21.5" r="2.1" stroke="currentColor" strokeWidth="1.5" />
  </svg>
);

/** Measure / Ruler: 45-degree diagonal technical ruler with tick marks */
export const TvRulerIcon: React.FC<TvIconProps> = ({className}) => (
  <svg {...baseProps(className)}>
    <path
      d="M17.8 4.8l5.4 5.4L10.2 23.2l-5.4-5.4L17.8 4.8z"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
    <path
      d="M14.8 7.8l2 2M12.3 10.3l2.6 2.6M9.8 12.8l2 2M7.3 15.3l2.6 2.6"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
  </svg>
);

/** Zoom In: Magnifier glass with + inside */
export const TvZoomInIcon: React.FC<TvIconProps> = ({className}) => (
  <svg {...baseProps(className)}>
    <circle cx="12.5" cy="12.5" r="6.8" stroke="currentColor" strokeWidth="1.5" />
    <path
      d="M17.4 17.4L23 23M12.5 9.7v5.6M9.7 12.5h5.6"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
  </svg>
);

/** Horseshoe Magnet (upright U-magnet matching TradingView rail) */
export const TvMagnetIcon: React.FC<TvIconProps> = ({className}) => (
  <svg {...baseProps(className)}>
    <path
      d="M8 6.5h3.2v8a2.8 2.8 0 0 0 5.6 0v-8H20v8a6 6 0 0 1-12 0v-8z"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
    <path
      d="M8 10h3.2M16.8 10H20"
      stroke="currentColor"
      strokeWidth="1.5"
    />
  </svg>
);

/** Lock / Unlock Drawings */
export const TvLockIcon: React.FC<TvIconProps> = ({className}) => (
  <svg {...baseProps(className)}>
    <rect
      x="6.8"
      y="12.5"
      width="14.4"
      height="10.2"
      rx="2"
      stroke="currentColor"
      strokeWidth="1.5"
    />
    <path
      d="M10 12.5V9.5a4 4 0 0 1 8 0v3"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
    <circle cx="14" cy="17.5" r="1.2" fill="currentColor" />
  </svg>
);

export const TvUnlockIcon: React.FC<TvIconProps> = ({className}) => (
  <svg {...baseProps(className)}>
    <rect
      x="6.8"
      y="12.5"
      width="14.4"
      height="10.2"
      rx="2"
      stroke="currentColor"
      strokeWidth="1.5"
    />
    <path
      d="M10 12.5V9.5a4 4 0 0 1 7.6-1.7"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
    <circle cx="14" cy="17.5" r="1.2" fill="currentColor" />
  </svg>
);

/** Hide / Show Drawings Eye */
export const TvEyeIcon: React.FC<TvIconProps> = ({className}) => (
  <svg {...baseProps(className)}>
    <path
      d="M4.5 14s3.6-6 9.5-6 9.5 6 9.5 6-3.6 6-9.5 6-9.5-6-9.5-6z"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
    <circle cx="14" cy="14" r="2.6" stroke="currentColor" strokeWidth="1.5" />
  </svg>
);

export const TvEyeOffIcon: React.FC<TvIconProps> = ({className}) => (
  <svg {...baseProps(className)}>
    <path
      d="M4.5 14s3.6-6 9.5-6 9.5 6 9.5 6-3.6 6-9.5 6-9.5-6-9.5-6z"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
      opacity="0.55"
    />
    <path
      d="M6 22L22 6"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
  </svg>
);

/** Remove Objects / Trash Bin */
export const TvTrashIcon: React.FC<TvIconProps> = ({className}) => (
  <svg {...baseProps(className)}>
    <path
      d="M6.5 8.5h15M11 8.5V6.5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M8.8 8.5l.9 13a1.5 1.5 0 0 0 1.5 1.4h5.6a1.5 1.5 0 0 0 1.5-1.4l.9-13M12 12.2v7M16 12.2v7"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/** Favorites Star */
export const TvStarIcon: React.FC<TvIconProps> = ({className, filled}) => (
  <svg {...baseProps(className)}>
    <path
      d="M14 4.8l2.7 5.5 6.1.9-4.4 4.3 1 6.1L14 18.7l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L14 4.8z"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
  </svg>
);

/* ============================================================================
   TOP CHART TOOLBAR & FLOATING BOTTOM NAV — TRADINGVIEW 1.5PX VECTOR SVGS
============================================================================ */

export const TvCandlesIcon: React.FC<TvIconProps> = ({className}) => (
  <svg {...baseProps(className)}>
    <path
      d="M9.5 4.5v3M9.5 18.5v5M18.5 6.5v4M18.5 20.5v3"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
    <rect
      x="7"
      y="7.5"
      width="5"
      height="11"
      rx="0.8"
      stroke="currentColor"
      strokeWidth="1.5"
    />
    <rect
      x="16"
      y="10.5"
      width="5"
      height="10"
      rx="0.8"
      fill="currentColor"
      fillOpacity="0.2"
      stroke="currentColor"
      strokeWidth="1.5"
    />
  </svg>
);

export const TvIndicatorsIcon: React.FC<TvIconProps> = ({className}) => (
  <svg {...baseProps(className)}>
    <path
      d="M5 19.5l4.2-4.8 3.2 2.4L17 10.5"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M19.5 11.5c0-1.6.9-2.5 2.4-2.5h.6M18 14h3.5M19.5 11.5v8M21.5 15.5l3 4M24.5 15.5l-3 4"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const TvAlertIcon: React.FC<TvIconProps> = ({className}) => (
  <svg {...baseProps(className)}>
    <circle cx="14" cy="15" r="7.5" stroke="currentColor" strokeWidth="1.5" />
    <path
      d="M6.5 8.5L9.5 6M21.5 8.5L18.5 6M14 12v6M11 15h6"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
  </svg>
);

export const TvReplayIcon: React.FC<TvIconProps> = ({className}) => (
  <svg {...baseProps(className)}>
    <path
      d="M13.5 8.5L7.5 14l6 5.5V8.5zM21 8.5L15 14l6 5.5V8.5z"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
  </svg>
);

export const TvUndoIcon: React.FC<TvIconProps> = ({className}) => (
  <svg {...baseProps(className)}>
    <path
      d="M10.5 8.5L6 13l4.5 4.5M6.5 13h9.5a5.5 5.5 0 0 1 0 11h-2"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const TvRedoIcon: React.FC<TvIconProps> = ({className}) => (
  <svg {...baseProps(className)}>
    <path
      d="M17.5 8.5L22 13l-4.5 4.5M21.5 13H12a5.5 5.5 0 0 0 0 11h2"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const TvSettingsIcon: React.FC<TvIconProps> = ({className}) => (
  <svg {...baseProps(className)}>
    <path
      d="M14 5l7.5 4.3v9.4L14 23l-7.5-4.3V9.3L14 5z"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
    <circle cx="14" cy="14" r="3.2" stroke="currentColor" strokeWidth="1.5" />
  </svg>
);

export const TvFullscreenIcon: React.FC<TvIconProps> = ({className}) => (
  <svg {...baseProps(className)}>
    <path
      d="M6 11V6h5M17 6h5v5M22 17v5h-5M11 22H6v-5"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const TvCameraIcon: React.FC<TvIconProps> = ({className}) => (
  <svg {...baseProps(className)}>
    <path
      d="M5 10a2 2 0 0 1 2-2h2.4l1.4-2h6.4l1.4 2H21a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V10z"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
    <circle cx="14" cy="15" r="3.5" stroke="currentColor" strokeWidth="1.5" />
  </svg>
);

export const TvCanvasBgIcon: React.FC<TvIconProps> = ({className}) => (
  <svg {...baseProps(className)}>
    <rect
      x="5"
      y="5"
      width="18"
      height="18"
      rx="3"
      stroke="currentColor"
      strokeWidth="1.5"
    />
    <path
      d="M5.5 22.5L22.5 5.5"
      stroke="currentColor"
      strokeWidth="1.5"
    />
    <path
      d="M14 14l8.5 8.5H14V14z"
      fill="currentColor"
      fillOpacity="0.28"
    />
  </svg>
);

export const TvSearchIcon: React.FC<TvIconProps> = ({className}) => (
  <svg {...baseProps(className)}>
    <circle cx="12.5" cy="12.5" r="6.5" stroke="currentColor" strokeWidth="1.5" />
    <path
      d="M17.3 17.3L22.5 22.5"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
  </svg>
);

export const TvPointerIcon: React.FC<TvIconProps> = ({className}) => (
  <svg {...baseProps(className)}>
    <path
      d="M8.5 5.5l11.5 9.2-5.1 1.3 2.4 5.1-2.2 1-2.4-5.1-4.2 3.5V5.5z"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
  </svg>
);

/** TradingView Brush Tool: technical angled paintbrush + fluid stroke curve */
export const TvBrushPathIcon: React.FC<TvIconProps> = ({className}) => (
  <svg {...baseProps(className)}>
    <path
      d="M18.8 5.4a1.8 1.8 0 0 1 2.5 2.5l-7.2 7.2-3-.5-.5-3 8.2-6.2z"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
    <path
      d="M10.6 14.6c-1.8.2-3.1 1.5-3.3 3.4-.1 1-.7 1.8-1.8 2.2 1.8.7 4.2.5 5.5-.9.9-1 1.1-2.4.6-3.7"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/** TradingView Technical Pattern / ABCD Harmonic Zigzag */
export const TvPatternFlagIcon: React.FC<TvIconProps> = ({className}) => (
  <svg {...baseProps(className)}>
    <path
      d="M5.5 19.5l5.2-10 5.6 7.5 6.2-9.5"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <circle cx="5.5" cy="19.5" r="1.6" stroke="currentColor" strokeWidth="1.5" />
    <circle cx="10.7" cy="9.5" r="1.6" stroke="currentColor" strokeWidth="1.5" />
    <circle cx="16.3" cy="17" r="1.6" stroke="currentColor" strokeWidth="1.5" />
    <circle cx="22.5" cy="7.5" r="1.6" stroke="currentColor" strokeWidth="1.5" />
  </svg>
);

/** Continuous Drawing Mode: Pencil + small Padlock (TradingView rail tool) */
export const TvStayDrawingIcon: React.FC<TvIconProps> = ({className}) => (
  <svg {...baseProps(className)}>
    <path
      d="M5.8 19.8l1.2-4.2L16.2 6.4a1.5 1.5 0 0 1 2.1 0l1.4 1.4a1.5 1.5 0 0 1 0 2.1l-9.2 9.2-4.7.7z"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
    <rect
      x="15.5"
      y="16.2"
      width="7"
      height="5.3"
      rx="1.2"
      stroke="currentColor"
      strokeWidth="1.5"
    />
    <path
      d="M17.2 16.2v-1.4a1.8 1.8 0 0 1 3.6 0v1.4"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
  </svg>
);

/* ============================================================================
   FLOATING BOTTOM-CENTER CHART NAVIGATION BAR ICONS (-, +, <, >, ↻)
============================================================================ */

export const TvNavMinusIcon: React.FC<TvIconProps> = ({className}) => (
  <svg
    viewBox="0 0 20 20"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className || 'w-4 h-4'}
    aria-hidden="true"
  >
    <path
      d="M5 10h10"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
  </svg>
);

export const TvNavPlusIcon: React.FC<TvIconProps> = ({className}) => (
  <svg
    viewBox="0 0 20 20"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className || 'w-4 h-4'}
    aria-hidden="true"
  >
    <path
      d="M10 5v10M5 10h10"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
  </svg>
);

export const TvNavLeftIcon: React.FC<TvIconProps> = ({className}) => (
  <svg
    viewBox="0 0 20 20"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className || 'w-4 h-4'}
    aria-hidden="true"
  >
    <path
      d="M12.2 5.5L7.8 10l4.4 4.5"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const TvNavRightIcon: React.FC<TvIconProps> = ({className}) => (
  <svg
    viewBox="0 0 20 20"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className || 'w-4 h-4'}
    aria-hidden="true"
  >
    <path
      d="M7.8 5.5L12.2 10l-4.4 4.5"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const TvNavResetIcon: React.FC<TvIconProps> = ({className}) => (
  <svg
    viewBox="0 0 20 20"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className || 'w-4 h-4'}
    aria-hidden="true"
  >
    <path
      d="M5.5 7.8A5.2 5.2 0 1 1 5.2 11M5.2 4.6v3.4h3.4"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
