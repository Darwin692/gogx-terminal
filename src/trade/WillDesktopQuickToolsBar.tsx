import {Crosshair} from 'lucide-react';
import React, {useCallback, useEffect, useRef, useState} from 'react';
import type {DrawingToolType} from './tradeTypes';

const QUICK_BAR_POS_KEY = 'willvestia_desktop_quickbar_pos_v1';

interface WillDesktopQuickToolsBarProps {
  containerRef: React.RefObject<HTMLDivElement | null>;
  activeTool: DrawingToolType;
  onSelectTool: (tool: DrawingToolType) => void;
}

/**
 * Compact horizontal solid matte-black (#0B0E11) draggable quick-tools bar
 * matching the left vertical drawing rail thickness (38px) & reference Image 1.
 * Includes a 6-dot drag grip on the left and stays clamped inside the chart stage.
 */
export const WillDesktopQuickToolsBar: React.FC<
  WillDesktopQuickToolsBarProps
> = ({containerRef, activeTool, onSelectTool}) => {
  const barRef = useRef<HTMLDivElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [pos, setPos] = useState<{x: number; y: number}>(() => {
    try {
      const raw = window.localStorage.getItem(QUICK_BAR_POS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {x?: number; y?: number};
        if (
          typeof parsed.x === 'number' &&
          typeof parsed.y === 'number' &&
          Number.isFinite(parsed.x) &&
          Number.isFinite(parsed.y)
        ) {
          return {x: parsed.x, y: parsed.y};
        }
      }
    } catch {
      // ignore
    }
    return {x: 122, y: 66};
  });

  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const clampPos = useCallback(
    (nextX: number, nextY: number) => {
      const stage = containerRef.current;
      const box = barRef.current;
      if (!stage) return {x: Math.max(58, nextX), y: Math.max(56, nextY)};
      const boxW = box?.offsetWidth || 256;
      const boxH = box?.offsetHeight || 38;
      const pad = 10;
      const maxX = Math.max(pad, stage.clientWidth - boxW - 88);
      const maxY = Math.max(56, stage.clientHeight - boxH - 56);
      return {
        x: Math.min(maxX, Math.max(58, nextX)),
        y: Math.min(maxY, Math.max(56, nextY)),
      };
    },
    [containerRef],
  );

  useEffect(() => {
    const sync = () => {
      setPos((prev) => {
        const next = clampPos(prev.x, prev.y);
        return next.x === prev.x && next.y === prev.y ? prev : next;
      });
    };
    const raf = window.requestAnimationFrame(sync);
    window.addEventListener('resize', sync);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', sync);
    };
  }, [clampPos]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('button')) return;
    e.stopPropagation();
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX: pos.x,
      origY: pos.y,
    };
    setDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    e.stopPropagation();
    e.preventDefault();
    const next = clampPos(
      st.origX + (e.clientX - st.startX),
      st.origY + (e.clientY - st.startY),
    );
    setPos(next);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    e.stopPropagation();
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
    dragRef.current = null;
    setDragging(false);
    try {
      window.localStorage.setItem(QUICK_BAR_POS_KEY, JSON.stringify(pos));
    } catch {
      // ignore
    }
  };

  const toolBtnCls = (active: boolean) =>
    `w-[29px] h-[28px] rounded-[7px] flex items-center justify-center transition-colors cursor-pointer ${
      active
        ? 'bg-[#22262E] border border-white/[0.16] text-white shadow-[0_2px_8px_rgba(0,0,0,0.4)]'
        : 'text-[#D4D4D8] hover:text-white hover:bg-white/[0.10]'
    }`;

  return (
    <div
      ref={barRef}
      data-testid="desktop-quick-tools-bar"
      role="toolbar"
      aria-label="Quick drawing tools"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      style={{
        transform: `translate3d(${Math.round(pos.x)}px, ${Math.round(pos.y)}px, 0)`,
      }}
      className={`pointer-events-auto absolute top-0 left-0 z-[27] h-[38px] px-1.5 rounded-[10px] bg-[#0B0E11] border border-white/[0.10] shadow-[0_12px_30px_rgba(0,0,0,0.44)] inline-flex items-center gap-0.5 select-none touch-none ${
        dragging ? 'cursor-grabbing ring-1 ring-white/25' : 'cursor-grab'
      }`}
    >
      {/* 6-Dot Drag Handle */}
      <div
        aria-hidden="true"
        title="Drag toolbar"
        className="w-[16px] h-full flex items-center justify-center text-white/40 hover:text-white/70 shrink-0 mr-0.5"
      >
        <svg viewBox="0 0 8 16" className="w-[7px] h-[14px] fill-current">
          <circle cx="2" cy="3" r="1.05" />
          <circle cx="6" cy="3" r="1.05" />
          <circle cx="2" cy="8" r="1.05" />
          <circle cx="6" cy="8" r="1.05" />
          <circle cx="2" cy="13" r="1.05" />
          <circle cx="6" cy="13" r="1.05" />
        </svg>
      </div>

      {/* 1. Fib Retracement / Grid */}
      <button
        type="button"
        title="Fib Retracement"
        onClick={() => onSelectTool(activeTool === 'fib' ? 'cursor' : 'fib')}
        className={toolBtnCls(activeTool === 'fib')}
      >
        <svg
          viewBox="0 0 20 20"
          className="w-[15px] h-[15px]"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        >
          <rect x="3.5" y="3.5" width="13" height="13" rx="1.5" />
          <path d="M3.5 8h13M3.5 12h13M8 3.5v13M12 3.5v13" />
        </svg>
      </button>

      {/* 2. Parallel Channel */}
      <button
        type="button"
        title="Parallel Channel"
        onClick={() =>
          onSelectTool(activeTool === 'channel' ? 'cursor' : 'channel')
        }
        className={toolBtnCls(activeTool === 'channel')}
      >
        <svg
          viewBox="0 0 20 20"
          className="w-[15px] h-[15px]"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        >
          <path d="M3.5 13.5h13M3.5 9.5h13M5 5.5h10" />
          <circle cx="13" cy="9.5" r="1.4" fill="currentColor" />
        </svg>
      </button>

      {/* 3. Brush / Highlighter */}
      <button
        type="button"
        title="Brush / Freehand"
        onClick={() => onSelectTool(activeTool === 'brush' ? 'cursor' : 'brush')}
        className={toolBtnCls(activeTool === 'brush')}
      >
        <svg
          viewBox="0 0 24 24"
          className="w-[15px] h-[15px]"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M18.5 4.5a2.1 2.1 0 0 1 1 3.5l-7.2 7.2c-.8.8-2.1 1-3.1.5l-1.1-.6c-.5-1-.3-2.3.5-3.1l7.2-7.2a2.1 2.1 0 0 1 2.7-.3Z" />
          <path d="M8.5 14.8c-1.8.2-3 1.4-3.3 3.2-.2 1.1-1.2 1.5-2.2 1.5 1.2 1 3.4 1.3 5.2.6 1.5-.6 2.3-2 2.3-3.5" />
        </svg>
      </button>

      {/* 4. Rectangle Zone */}
      <button
        type="button"
        title="Rectangle Zone"
        onClick={() => onSelectTool(activeTool === 'rect' ? 'cursor' : 'rect')}
        className={toolBtnCls(activeTool === 'rect')}
      >
        <svg
          viewBox="0 0 20 20"
          className="w-[15px] h-[15px]"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        >
          <rect x="4" y="4.5" width="12" height="11" rx="1.2" />
          <circle cx="4" cy="4.5" r="1.3" fill="currentColor" />
          <circle cx="16" cy="15.5" r="1.3" fill="currentColor" />
        </svg>
      </button>

      {/* 5. Trend Line */}
      <button
        type="button"
        title="Trend Line"
        onClick={() =>
          onSelectTool(activeTool === 'trendline' ? 'cursor' : 'trendline')
        }
        className={toolBtnCls(activeTool === 'trendline')}
      >
        <svg
          viewBox="0 0 24 24"
          className="w-[15px] h-[15px]"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.65"
        >
          <line x1="5" y1="19" x2="19" y2="5" />
          <circle cx="5" cy="19" r="2" fill="currentColor" />
          <circle cx="19" cy="5" r="2" fill="currentColor" />
        </svg>
      </button>

      {/* 6. Crosshair / Cursor */}
      <button
        type="button"
        title="Crosshair / Cursor"
        onClick={() => onSelectTool('cursor')}
        className={toolBtnCls(activeTool === 'cursor')}
      >
        <Crosshair className="w-[15px] h-[15px]" strokeWidth={1.7} />
      </button>

      {/* 7. Horizontal Line */}
      <button
        type="button"
        title="Horizontal Line"
        onClick={() => onSelectTool(activeTool === 'hline' ? 'cursor' : 'hline')}
        className={toolBtnCls(activeTool === 'hline')}
      >
        <svg
          viewBox="0 0 20 20"
          className="w-[15px] h-[15px]"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        >
          <path d="M3 6h14M3 10h14M3 14h14" />
          <circle cx="10" cy="10" r="1.4" fill="currentColor" />
        </svg>
      </button>
    </div>
  );
};
