import {ChevronRight, ChevronUp, Eye, EyeOff} from 'lucide-react';
import React, {useEffect, useRef, useState} from 'react';
import type {ActiveChartIndicatorRow} from './terminalIndicatorUtils';
import type {EditableIndicatorKey} from './WillIndicatorEditorModal';

interface WillFloatingIndicatorListProps {
  items: ActiveChartIndicatorRow[];
  isLightCanvas: boolean;
  onToggleVisibility: (key: EditableIndicatorKey) => void;
  onEditIndicator?: (key: EditableIndicatorKey) => void;
  onOpenIndicators: () => void;
  defaultExpanded?: boolean;
}

/**
 * Floating boxless active-indicator overlay (1:1 Images 1 & 2):
 * - Displays strictly the real indicators added by the user (zero placeholder rows).
 * - Each row floats cleanly over the chart with its name + Eye / EyeOff live toggle.
 * - Directly underneath sits the square translucent `^` button to collapse back into `> N`.
 * - Automatically flips to crisp dark ink & translucent slate controls on white canvas (#FFFFFF).
 */
export const WillFloatingIndicatorList: React.FC<
  WillFloatingIndicatorListProps
> = ({
  items,
  isLightCanvas,
  onToggleVisibility,
  onEditIndicator,
  onOpenIndicators,
  defaultExpanded,
}) => {
  const [expanded, setExpanded] = useState(
    defaultExpanded !== undefined ? defaultExpanded : items.length > 0,
  );
  const prevCountRef = useRef(items.length);

  // Auto-expand when user adds a new indicator so it appears immediately on the chart
  useEffect(() => {
    if (items.length > prevCountRef.current) {
      setExpanded(true);
    } else if (items.length === 0) {
      setExpanded(false);
    }
    prevCountRef.current = items.length;
  }, [items.length]);

  const controlSurfaceCls = isLightCanvas
    ? 'bg-[rgba(15,23,42,0.08)] hover:bg-[rgba(15,23,42,0.14)] border-[#0F172A]/[0.14] hover:border-[#0F172A]/25 text-[#0F172A] shadow-[0_4px_12px_rgba(15,23,42,0.08)]'
    : 'bg-[rgba(14,14,18,0.68)] hover:bg-[rgba(24,24,30,0.82)] border-white/[0.11] hover:border-white/25 text-[#E4E4E7] shadow-[0_6px_18px_rgba(0,0,0,0.55)]';

  if (items.length === 0) {
    return (
      <button
        type="button"
        data-testid="floating-indicators-counter"
        onClick={onOpenIndicators}
        title="Add indicators"
        aria-label="Add indicators (0 active)"
        className={`pointer-events-auto h-[30px] px-2.5 rounded-[8px] backdrop-blur-[12px] border inline-flex items-center gap-1.5 text-[12px] font-medium cursor-pointer transition-colors ${controlSurfaceCls}`}
      >
        <ChevronRight
          className={`w-3.5 h-3.5 ${
            isLightCanvas ? 'text-[#334155]' : 'text-[#A1A1AA]'
          }`}
          strokeWidth={2}
        />
        <span className="tabular-nums leading-none">0</span>
      </button>
    );
  }

  if (!expanded) {
    return (
      <button
        type="button"
        data-testid="floating-indicators-counter"
        onClick={() => setExpanded(true)}
        title={`Show ${items.length} active ${items.length === 1 ? 'indicator' : 'indicators'}`}
        aria-label={`Show ${items.length} active indicators`}
        className={`pointer-events-auto h-[30px] px-2.5 rounded-[8px] backdrop-blur-[12px] border inline-flex items-center gap-1.5 text-[12px] font-medium cursor-pointer transition-colors ${controlSurfaceCls}`}
      >
        <ChevronRight
          className={`w-3.5 h-3.5 ${
            isLightCanvas ? 'text-[#334155]' : 'text-[#A1A1AA]'
          }`}
          strokeWidth={2}
        />
        <span className="tabular-nums leading-none">{items.length}</span>
      </button>
    );
  }

  return (
    <div
      data-testid="floating-indicators-list"
      className="pointer-events-none flex flex-col items-start gap-2"
    >
      <div className="pointer-events-none flex flex-col items-start gap-1.5">
        {items.map((item) => {
          const textCls = isLightCanvas
            ? item.visible
              ? 'text-[#1E293B] hover:text-[#0F172A]'
              : 'text-[#64748B] hover:text-[#334155]'
            : item.visible
              ? 'text-[#8B92A0] hover:text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]'
              : 'text-[#68707D] hover:text-[#D4D4D8] drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]';

          const eyeCls = isLightCanvas
            ? item.visible
              ? 'text-[#1E293B] hover:text-[#0F172A]'
              : 'text-[#64748B] hover:text-[#0F172A]'
            : item.visible
              ? 'text-[#E4E4E7] hover:text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]'
              : 'text-[#A1A1AA] hover:text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]';

          return (
            <div
              key={item.key}
              className="pointer-events-auto inline-flex items-center gap-2.5 leading-none"
            >
              <button
                type="button"
                onClick={() => onEditIndicator?.(item.key)}
                title={`Configure ${item.label}`}
                className={`text-[13px] font-medium tracking-[-0.01em] transition-colors cursor-pointer ${textCls}`}
              >
                {item.label}
              </button>
              <button
                type="button"
                onClick={() => onToggleVisibility(item.key)}
                aria-label={
                  item.visible
                    ? `Hide ${item.label}`
                    : `Show ${item.label}`
                }
                title={item.visible ? 'Hide indicator' : 'Show indicator'}
                className={`p-0.5 transition-colors cursor-pointer ${eyeCls}`}
              >
                {item.visible ? (
                  <Eye className="w-[15px] h-[15px]" strokeWidth={1.7} />
                ) : (
                  <EyeOff className="w-[15px] h-[15px]" strokeWidth={1.7} />
                )}
              </button>
            </div>
          );
        })}
      </div>

      {/* Translucent square collapse button (^) right underneath the active indicators */}
      <button
        type="button"
        data-testid="floating-indicators-collapse"
        onClick={() => setExpanded(false)}
        aria-label="Collapse indicators list"
        title="Collapse indicators list"
        className={`pointer-events-auto w-[30px] h-[30px] rounded-[8px] backdrop-blur-[12px] border flex items-center justify-center cursor-pointer transition-colors ${controlSurfaceCls}`}
      >
        <ChevronUp className="w-4 h-4" strokeWidth={2} />
      </button>
    </div>
  );
};
