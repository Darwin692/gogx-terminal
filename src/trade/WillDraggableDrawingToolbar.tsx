import {MoreHorizontal} from 'lucide-react';
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  TvAlertIcon,
  TvCrosshairIcon,
  TvIndicatorsIcon,
  TvTextIcon,
  TvTrashIcon,
} from './TradingViewIcons';
import type {DrawingToolType} from './tradeTypes';

interface WillDraggableDrawingToolbarProps {
  orientation: 'horizontal' | 'vertical';
  containerRef: React.RefObject<HTMLDivElement | null>;
  initialPos: {x: number; y: number};
  activeTool: DrawingToolType;
  onSelectTool: (tool: DrawingToolType) => void;
  onClearDrawings: () => void;
  onOpenIndicators?: () => void;
  onOpenAlerts?: () => void;
  activeAlertsCount?: number;
  isLightCanvas?: boolean;
}

export const WillDraggableDrawingToolbar: React.FC<
  WillDraggableDrawingToolbarProps
> = ({
  orientation,
  containerRef,
  initialPos,
  activeTool,
  onSelectTool,
  onClearDrawings,
  onOpenIndicators,
  onOpenAlerts,
  activeAlertsCount = 0,
  isLightCanvas = false,
}) => {
  const barRef = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState<{x: number; y: number}>(initialPos);
  const [isDragging, setIsDragging] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  const dragStateRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);

  const clampPosition = useCallback(
    (nextX: number, nextY: number) => {
      const container = containerRef.current;
      const bar = barRef.current;
      if (!container || !bar) {
        return {x: Math.max(8, nextX), y: Math.max(8, nextY)};
      }
      const pad = 8;
      const maxX = Math.max(pad, container.clientWidth - bar.offsetWidth - pad);
      const maxY = Math.max(
        pad,
        container.clientHeight - bar.offsetHeight - pad,
      );
      return {
        x: Math.min(maxX, Math.max(pad, nextX)),
        y: Math.min(maxY, Math.max(pad, nextY)),
      };
    },
    [containerRef],
  );

  // Re-clamp on mount and viewport / container resize
  useEffect(() => {
    const clampNow = () => {
      setPos((prev) => clampPosition(prev.x, prev.y));
    };
    const frame = window.requestAnimationFrame(clampNow);
    window.addEventListener('resize', clampNow);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('resize', clampNow);
    };
  }, [clampPosition]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    const isGrip = Boolean(target?.closest('[data-drag-grip="true"]'));
    const isButton = Boolean(target?.closest('button'));
    if (isButton && !isGrip) return;

    e.stopPropagation();
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture unavailable
    }
    dragStateRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: pos.x,
      origY: pos.y,
      moved: false,
    };
    setIsDragging(true);
    setMoreOpen(false);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragStateRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    e.stopPropagation();
    e.preventDefault();
    const dx = e.clientX - st.startClientX;
    const dy = e.clientY - st.startClientY;
    if (Math.abs(dx) > 2 || Math.abs(dy) > 2) st.moved = true;
    const clamped = clampPosition(st.origX + dx, st.origY + dy);
    setPos(clamped);
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragStateRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    e.stopPropagation();
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
    dragStateRef.current = null;
    setIsDragging(false);
  };

  const isHorizontal = orientation === 'horizontal';
  const nodeFill = isLightCanvas ? '#FFFFFF' : '#141418';

  const toolBtnCls = (active: boolean) =>
    `w-[34px] h-[34px] rounded-[8px] flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
      isLightCanvas
        ? active
          ? 'bg-[#0F172A]/[0.10] text-[#2563EB]'
          : 'text-[#1E293B] hover:text-[#0F172A] hover:bg-[#0F172A]/[0.07]'
        : active
          ? 'bg-white/[0.12] text-[#60A5FA]'
          : 'text-[#D4D4D8] hover:text-white hover:bg-white/[0.07]'
    }`;

  return (
    <div
      ref={barRef}
      data-testid={`draggable-drawing-toolbar-${orientation}`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishDrag}
      onPointerCancel={finishDrag}
      style={{
        transform: `translate3d(${Math.round(pos.x)}px, ${Math.round(pos.y)}px, 0)`,
      }}
      className={`pointer-events-auto absolute top-0 left-0 z-[26] touch-none select-none rounded-[12px] backdrop-blur-[12px] border transition-shadow ${
        isLightCanvas
          ? 'bg-[rgba(255,255,255,0.84)] border-[#0F172A]/[0.14] shadow-[0_12px_30px_rgba(15,23,42,0.14)]'
          : 'bg-[rgba(14,14,18,0.72)] border-white/[0.10] shadow-[0_14px_34px_rgba(0,0,0,0.68)]'
      } ${
        isDragging
          ? isLightCanvas
            ? 'cursor-grabbing ring-1 ring-[#0F172A]/25'
            : 'cursor-grabbing ring-1 ring-white/25'
          : 'cursor-grab'
      } ${
        isHorizontal
          ? 'h-[44px] px-2 inline-flex items-center gap-1'
          : 'w-[44px] py-2 flex flex-col items-center gap-1'
      }`}
    >
      {/* 6-Dot Drag Grip Handle */}
      <div
        data-drag-grip="true"
        title="Drag toolbar"
        className={`flex items-center justify-center transition-colors cursor-grab active:cursor-grabbing ${
          isLightCanvas
            ? 'text-[#0F172A]/35 hover:text-[#0F172A]/75'
            : 'text-white/35 hover:text-white/75'
        } ${
          isHorizontal
            ? 'px-1.5 h-full flex-col gap-[3px]'
            : 'py-1.5 w-full flex-col gap-[3px]'
        }`}
      >
        {isHorizontal ? (
          <>
            <div className="flex gap-[3px]">
              <span className="w-[2.5px] h-[2.5px] rounded-full bg-current" />
              <span className="w-[2.5px] h-[2.5px] rounded-full bg-current" />
            </div>
            <div className="flex gap-[3px]">
              <span className="w-[2.5px] h-[2.5px] rounded-full bg-current" />
              <span className="w-[2.5px] h-[2.5px] rounded-full bg-current" />
            </div>
            <div className="flex gap-[3px]">
              <span className="w-[2.5px] h-[2.5px] rounded-full bg-current" />
              <span className="w-[2.5px] h-[2.5px] rounded-full bg-current" />
            </div>
          </>
        ) : (
          <>
            <div className="flex gap-[3px]">
              <span className="w-[2.5px] h-[2.5px] rounded-full bg-current" />
              <span className="w-[2.5px] h-[2.5px] rounded-full bg-current" />
              <span className="w-[2.5px] h-[2.5px] rounded-full bg-current" />
            </div>
            <div className="flex gap-[3px]">
              <span className="w-[2.5px] h-[2.5px] rounded-full bg-current" />
              <span className="w-[2.5px] h-[2.5px] rounded-full bg-current" />
              <span className="w-[2.5px] h-[2.5px] rounded-full bg-current" />
            </div>
          </>
        )}
      </div>

      {isHorizontal ? (
        <>
          {/* 1. Position / Risk-Reward Grid Tool (Matches Images 1 & 2) */}
          <button
            type="button"
            title="Long Position / Risk-Reward"
            onClick={() =>
              onSelectTool(activeTool === 'long_pos' ? 'cursor' : 'long_pos')
            }
            className={toolBtnCls(activeTool === 'long_pos')}
          >
            <svg
              viewBox="0 0 24 24"
              className="w-[20px] h-[20px]"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.4"
            >
              <rect x="4" y="4" width="16" height="16" rx="1.5" />
              <path d="M9.3 4v16M14.7 4v16M4 9.3h16M4 14.7h16" />
              <circle cx="4" cy="20" r="1.5" fill={nodeFill} />
              <circle cx="20" cy="4" r="1.5" fill={nodeFill} />
            </svg>
          </button>

          {/* 2. Fibonacci Retracement */}
          <button
            type="button"
            title="Fibonacci retracement"
            onClick={() =>
              onSelectTool(activeTool === 'fib' ? 'cursor' : 'fib')
            }
            className={toolBtnCls(activeTool === 'fib')}
          >
            <svg
              viewBox="0 0 24 24"
              className="w-[20px] h-[20px]"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
            >
              <path d="M5 18h14M5 14h14M5 10h9" />
              <path d="M5.5 10 15.5 5.5" />
              <circle cx="5.5" cy="10" r="1.6" fill={nodeFill} />
              <circle cx="15.5" cy="5.5" r="1.6" fill={nodeFill} />
            </svg>
          </button>

          {/* 3. Brush / Channel */}
          <button
            type="button"
            title="Brush / Channel"
            onClick={() =>
              onSelectTool(activeTool === 'channel' ? 'cursor' : 'channel')
            }
            className={toolBtnCls(activeTool === 'channel')}
          >
            <svg
              viewBox="0 0 24 24"
              className="w-[20px] h-[20px]"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M18.5 4.5a2.1 2.1 0 0 1 1 3.5l-7.2 7.2c-.8.8-2.1 1-3.1.5l-1.1-.6c-.5-1-.3-2.3.5-3.1l7.2-7.2a2.1 2.1 0 0 1 2.7-.3Z" />
              <path d="M8.5 14.8c-1.8.2-3 1.4-3.3 3.2-.2 1.1-1.2 1.5-2.2 1.5 1.2 1 3.4 1.3 5.2.6 1.5-.6 2.3-2 2.3-3.5" />
            </svg>
          </button>

          {/* 4. Rectangle */}
          <button
            type="button"
            title="Rectangle"
            onClick={() =>
              onSelectTool(activeTool === 'rect' ? 'cursor' : 'rect')
            }
            className={toolBtnCls(activeTool === 'rect')}
          >
            <svg
              viewBox="0 0 24 24"
              className="w-[20px] h-[20px]"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.4"
            >
              <rect x="5" y="5" width="14" height="14" />
              <circle cx="5" cy="5" r="1.6" fill={nodeFill} />
              <circle cx="19" cy="5" r="1.6" fill={nodeFill} />
              <circle cx="5" cy="19" r="1.6" fill={nodeFill} />
              <circle cx="19" cy="19" r="1.6" fill={nodeFill} />
            </svg>
          </button>

          {/* 5. Trend Line */}
          <button
            type="button"
            title="Trend line"
            onClick={() =>
              onSelectTool(activeTool === 'trendline' ? 'cursor' : 'trendline')
            }
            className={toolBtnCls(activeTool === 'trendline')}
          >
            <svg
              viewBox="0 0 24 24"
              className="w-[20px] h-[20px]"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.4"
            >
              <line x1="6" y1="18" x2="18" y2="6" />
              <circle cx="5.5" cy="18.5" r="1.9" fill={nodeFill} />
              <circle cx="18.5" cy="5.5" r="1.9" fill={nodeFill} />
            </svg>
          </button>

          {/* 6. Horizontal Line */}
          <button
            type="button"
            title="Horizontal line"
            onClick={() =>
              onSelectTool(activeTool === 'hline' ? 'cursor' : 'hline')
            }
            className={toolBtnCls(activeTool === 'hline')}
          >
            <svg
              viewBox="0 0 24 24"
              className="w-[20px] h-[20px]"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
            >
              <path d="M4 6.5h16M4 12h16M4 17.5h16" />
              <circle cx="15" cy="6.5" r="1.9" fill={nodeFill} />
              <circle cx="9.5" cy="12" r="1.9" fill={nodeFill} />
              <circle cx="15.5" cy="17.5" r="1.9" fill={nodeFill} />
            </svg>
          </button>
        </>
      ) : (
        <>
          <button
            type="button"
            title="Crosshair / Cursor"
            onClick={() => onSelectTool('cursor')}
            className={toolBtnCls(activeTool === 'cursor')}
          >
            <TvCrosshairIcon className="w-[19px] h-[19px]" />
          </button>

          <button
            type="button"
            title="Trend line"
            onClick={() =>
              onSelectTool(activeTool === 'trendline' ? 'cursor' : 'trendline')
            }
            className={toolBtnCls(activeTool === 'trendline')}
          >
            <svg
              viewBox="0 0 24 24"
              className="w-[20px] h-[20px]"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.4"
            >
              <line x1="6" y1="18" x2="18" y2="6" />
              <circle cx="5.5" cy="18.5" r="1.9" fill={nodeFill} />
              <circle cx="18.5" cy="5.5" r="1.9" fill={nodeFill} />
            </svg>
          </button>

          <button
            type="button"
            title="Brush / Channel"
            onClick={() =>
              onSelectTool(activeTool === 'channel' ? 'cursor' : 'channel')
            }
            className={toolBtnCls(activeTool === 'channel')}
          >
            <svg
              viewBox="0 0 24 24"
              className="w-[20px] h-[20px]"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M18.5 4.5a2.1 2.1 0 0 1 1 3.5l-7.2 7.2c-.8.8-2.1 1-3.1.5l-1.1-.6c-.5-1-.3-2.3.5-3.1l7.2-7.2a2.1 2.1 0 0 1 2.7-.3Z" />
              <path d="M8.5 14.8c-1.8.2-3 1.4-3.3 3.2-.2 1.1-1.2 1.5-2.2 1.5 1.2 1 3.4 1.3 5.2.6 1.5-.6 2.3-2 2.3-3.5" />
            </svg>
          </button>

          <button
            type="button"
            title="Rectangle"
            onClick={() =>
              onSelectTool(activeTool === 'rect' ? 'cursor' : 'rect')
            }
            className={toolBtnCls(activeTool === 'rect')}
          >
            <svg
              viewBox="0 0 24 24"
              className="w-[20px] h-[20px]"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.4"
            >
              <rect x="5" y="5" width="14" height="14" />
              <circle cx="5" cy="5" r="1.6" fill={nodeFill} />
              <circle cx="19" cy="5" r="1.6" fill={nodeFill} />
              <circle cx="5" cy="19" r="1.6" fill={nodeFill} />
              <circle cx="19" cy="19" r="1.6" fill={nodeFill} />
            </svg>
          </button>

          <button
            type="button"
            title="Fibonacci / Pattern"
            onClick={() =>
              onSelectTool(activeTool === 'fib' ? 'cursor' : 'fib')
            }
            className={toolBtnCls(activeTool === 'fib')}
          >
            <svg
              viewBox="0 0 24 24"
              className="w-[20px] h-[20px]"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="4,17 9,11 14,15 20,7" />
              <circle cx="4" cy="17" r="1.7" fill={nodeFill} />
              <circle cx="9" cy="11" r="1.7" fill={nodeFill} />
              <circle cx="14" cy="15" r="1.7" fill={nodeFill} />
              <circle cx="20" cy="7" r="1.7" fill={nodeFill} />
            </svg>
          </button>
        </>
      )}

      {/* More (...) Popover Trigger */}
      <div className="relative">
        <button
          type="button"
          title="More tools"
          onClick={() => setMoreOpen((v) => !v)}
          className={toolBtnCls(moreOpen)}
        >
          <MoreHorizontal className="w-[17px] h-[17px]" strokeWidth={1.8} />
        </button>

        {moreOpen && (
          <div
            className={`absolute z-40 rounded-[10px] backdrop-blur-[14px] border p-1.5 flex items-center gap-1 ${
              isLightCanvas
                ? 'bg-[rgba(255,255,255,0.95)] border-[#0F172A]/[0.14] shadow-[0_14px_34px_rgba(15,23,42,0.16)]'
                : 'bg-[rgba(14,14,18,0.94)] border-white/[0.10] shadow-[0_14px_34px_rgba(0,0,0,0.85)]'
            } ${
              isHorizontal ? 'right-0 top-full mt-2' : 'left-full bottom-0 ml-2'
            }`}
          >
            <button
              type="button"
              title="Cursor"
              onClick={() => {
                onSelectTool('cursor');
                setMoreOpen(false);
              }}
              className={toolBtnCls(activeTool === 'cursor')}
            >
              <TvCrosshairIcon className="w-4 h-4" />
            </button>
            <button
              type="button"
              title="Short Position"
              onClick={() => {
                onSelectTool(
                  activeTool === 'short_pos' ? 'cursor' : 'short_pos',
                );
                setMoreOpen(false);
              }}
              className={toolBtnCls(activeTool === 'short_pos')}
            >
              <span className="text-[10.5px] font-mono font-bold">S/P</span>
            </button>
            <button
              type="button"
              title="Text"
              onClick={() => {
                onSelectTool('text');
                setMoreOpen(false);
              }}
              className={toolBtnCls(activeTool === 'text')}
            >
              <TvTextIcon className="w-4 h-4" />
            </button>
            {onOpenIndicators && (
              <button
                type="button"
                title="Indicators"
                onClick={() => {
                  setMoreOpen(false);
                  onOpenIndicators();
                }}
                className={toolBtnCls(false)}
              >
                <TvIndicatorsIcon className="w-4 h-4" />
              </button>
            )}
            {onOpenAlerts && (
              <button
                type="button"
                title="Alerts"
                onClick={() => {
                  setMoreOpen(false);
                  onOpenAlerts();
                }}
                className={`relative ${toolBtnCls(false)}`}
              >
                <TvAlertIcon className="w-4 h-4" />
                {activeAlertsCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[#22C55E]" />
                )}
              </button>
            )}
            <button
              type="button"
              title="Clear drawings"
              onClick={() => {
                onClearDrawings();
                setMoreOpen(false);
              }}
              className="w-[34px] h-[34px] rounded-[7px] text-[#F23645] hover:bg-[#F23645]/15 flex items-center justify-center cursor-pointer"
            >
              <TvTrashIcon className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
