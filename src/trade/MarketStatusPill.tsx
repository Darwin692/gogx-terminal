import React, {useEffect, useMemo, useRef, useState} from 'react';
import {getMarketScheduleStatus} from './marketHours';

export interface MarketStatusPillProps {
  symbol: string;
  category?: string;
  marketOpen?: boolean;
  isLightCanvas?: boolean;
  compact?: boolean;
}

/**
 * TradingView-inspired compact Market Status Pill (`●` + `≈`) for GOGX Terminal.
 * - Open: bright green active dot (#00E676 with subtle glow) + crisp warm-accent `≈` icon
 * - Closed: muted neutral gray dot (#6B7280, no glow/pulse) + dim gray `≈` icon (#4B5563)
 * - Hover / tap popover in 100% English, 100% White-Label (zero external broker names)
 */
export const MarketStatusPill: React.FC<MarketStatusPillProps> = ({
  symbol,
  category,
  marketOpen,
  isLightCanvas = false,
  compact = false,
}) => {
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [tick, setTick] = useState(0);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Refresh schedule status every 30s so tooltip & open/closed state stay synced to real ET clock
  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), 30_000);
    return () => window.clearInterval(id);
  }, []);

  // Dismiss tap popover on outside pointer down
  useEffect(() => {
    if (!popoverOpen) return;
    const onOutside = (e: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setPopoverOpen(false);
      }
    };
    window.addEventListener('pointerdown', onOutside);
    return () => window.removeEventListener('pointerdown', onOutside);
  }, [popoverOpen]);

  const schedule = useMemo(() => {
    void tick;
    return getMarketScheduleStatus(symbol, category);
  }, [symbol, category, tick]);

  const isOpen = marketOpen !== undefined ? marketOpen && schedule.isOpen : schedule.isOpen;
  const tooltipText = isOpen
    ? 'Market Open · Real-Time Feed'
    : `Market Closed · Opens ${schedule.nextOpenText}`;

  return (
    <div
      ref={containerRef}
      className="relative inline-flex items-center shrink-0"
      onMouseEnter={() => setPopoverOpen(true)}
      onMouseLeave={() => setPopoverOpen(false)}
    >
      <button
        type="button"
        data-testid="market-status-pill"
        data-market-open={isOpen ? 'true' : 'false'}
        aria-label={tooltipText}
        title={tooltipText}
        onClick={(e) => {
          e.stopPropagation();
          setPopoverOpen((v) => !v);
        }}
        className={`inline-flex items-center justify-center rounded-full border transition-colors cursor-pointer select-none ${
          compact ? 'h-[20px] px-[7px] gap-[5px]' : 'h-[22px] px-[8px] gap-[5px]'
        } ${
          isLightCanvas
            ? 'bg-[#F1F5F9]/95 border-[#0F172A]/[0.12] hover:bg-[#E2E8F0]'
            : 'bg-[#161920]/95 border-white/[0.10] hover:border-white/[0.18]'
        }`}
      >
        {/* Status dot (●) */}
        <span
          className={`rounded-full shrink-0 ${compact ? 'w-[6px] h-[6px]' : 'w-[6.5px] h-[6.5px]'}`}
          style={{
            backgroundColor: isOpen ? '#00E676' : '#6B7280',
            boxShadow: isOpen ? '0 0 6px rgba(0, 230, 118, 0.72)' : 'none',
          }}
        />

        {/* Double wavy lines (≈) — continuous real-time feed icon */}
        <svg
          viewBox="0 0 14 10"
          className={compact ? 'w-[11px] h-[8px]' : 'w-[12px] h-[8.5px]'}
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M1 3.2C2.4 1.6 4.1 1.6 5.5 3.2C6.9 4.8 8.6 4.8 10 3.2C11 2.1 12.1 1.9 13 2.5"
            stroke={
              isOpen
                ? isLightCanvas
                  ? '#D97706'
                  : '#FBBF24'
                : '#4B5563'
            }
            strokeWidth="1.45"
            strokeLinecap="round"
          />
          <path
            d="M1 7.2C2.4 5.6 4.1 5.6 5.5 7.2C6.9 8.8 8.6 8.8 10 7.2C11 6.1 12.1 5.9 13 6.5"
            stroke={
              isOpen
                ? isLightCanvas
                  ? '#D97706'
                  : '#FBBF24'
                : '#4B5563'
            }
            strokeWidth="1.45"
            strokeLinecap="round"
          />
        </svg>
      </button>

      {/* Clean White-Label Popover / Tooltip */}
      {popoverOpen && (
        <div
          role="tooltip"
          className={`absolute left-0 top-full mt-1.5 z-50 whitespace-nowrap rounded-[8px] border px-2.5 py-1.5 text-[11px] font-medium shadow-xl pointer-events-none ${
            isLightCanvas
              ? 'bg-white/98 border-[#0F172A]/12 text-[#0F172A]'
              : 'bg-[#14171F]/98 border-white/[0.12] text-[#E4E4E7]'
          }`}
        >
          <div className="flex items-center gap-1.5">
            <span
              className="w-[6px] h-[6px] rounded-full shrink-0"
              style={{
                backgroundColor: isOpen ? '#00E676' : '#6B7280',
                boxShadow: isOpen ? '0 0 5px rgba(0, 230, 118, 0.7)' : 'none',
              }}
            />
            <span>{tooltipText}</span>
          </div>
        </div>
      )}
    </div>
  );
};
