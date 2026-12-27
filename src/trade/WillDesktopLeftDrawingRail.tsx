import {
  Crosshair,
  Lock,
  Magnet,
  Pencil,
  Ruler,
  Smile,
  Trash2,
  Type,
  Unlock,
  ZoomIn,
} from 'lucide-react';
import React, {useState} from 'react';
import type {DrawingToolType} from './tradeTypes';

interface WillDesktopLeftDrawingRailProps {
  activeTool: DrawingToolType;
  onSelectTool: (tool: DrawingToolType) => void;
  magnetEnabled: boolean;
  onToggleMagnet: () => void;
  stayInDrawingMode: boolean;
  onToggleStayInDrawingMode: () => void;
  drawingsLocked: boolean;
  onToggleDrawingsLocked: () => void;
  onZoomIn: () => void;
  onClearDrawings: () => void;
  isLightCanvas: boolean;
}

/**
 * 1:1 Floating Left Vertical Glass Drawing Rail matching the desktop screenshot:
 * 14 TradingView tools top-to-bottom with interactive hover/click flyout submenus
 * and full Light/Dark canvas contrast adaptation.
 */
export const WillDesktopLeftDrawingRail: React.FC<
  WillDesktopLeftDrawingRailProps
> = ({
  activeTool,
  onSelectTool,
  magnetEnabled,
  onToggleMagnet,
  stayInDrawingMode,
  onToggleStayInDrawingMode,
  drawingsLocked,
  onToggleDrawingsLocked,
  onZoomIn,
  onClearDrawings,
  isLightCanvas,
}) => {
  const [flyout, setFlyout] = useState<
    null | 'lines' | 'shapes' | 'positions'
  >(null);

  const railCls =
    'bg-[#0B0E11] border-white/[0.10] shadow-[0_14px_34px_rgba(0,0,0,0.45)]';

  const dividerCls = 'w-5 h-px bg-white/[0.10] my-1';

  const btnCls = (active: boolean) =>
    `relative w-[30px] h-[29px] rounded-[7px] flex items-center justify-center transition-colors cursor-pointer ${
      active
        ? 'bg-[#22262E] border border-white/[0.16] text-white shadow-[0_2px_8px_rgba(0,0,0,0.4)]'
        : 'text-[#D4D4D8] hover:text-white hover:bg-white/[0.10]'
    }`;

  const flyoutCls =
    'bg-[#0B0E11] border-white/[0.12] text-[#E4E4E7] shadow-[0_16px_38px_rgba(0,0,0,0.85)]';

  const flyoutItemCls = (active: boolean) =>
    `w-full px-2.5 py-1.5 rounded-[6px] text-left text-[11.5px] font-medium flex items-center justify-between gap-3 whitespace-nowrap cursor-pointer ${
      active
        ? 'bg-[#22262E] text-white font-semibold'
        : 'text-[#D4D4D8] hover:text-white hover:bg-white/[0.08]'
    }`;

  const isLineActive =
    activeTool === 'trendline' ||
    activeTool === 'ray' ||
    activeTool === 'hline' ||
    activeTool === 'channel';
  const isShapeActive = activeTool === 'rect';
  const isPosActive = activeTool === 'long_pos' || activeTool === 'short_pos';

  return (
    <aside
      data-testid="desktop-left-drawing-rail"
      aria-label="Drawing tools"
      data-light-canvas={isLightCanvas ? 'true' : 'false'}
      className={`pointer-events-auto absolute left-3 top-[66px] z-[26] w-[38px] rounded-[10px] border py-1.5 flex flex-col items-center gap-[2px] select-none ${railCls}`}
    >
      {/* 1. Crosshair / Cursor */}
      <button
        type="button"
        title="Crosshair / Cursor (Esc)"
        onClick={() => {
          onSelectTool('cursor');
          setFlyout(null);
        }}
        className={btnCls(activeTool === 'cursor')}
      >
        <Crosshair className="w-[17px] h-[17px]" strokeWidth={1.7} />
      </button>

      {/* 2. Trend Line / Ray / Horizontal Line / Parallel Channel */}
      <div className="relative">
        <button
          type="button"
          title="Trend Line & Lines"
          onClick={() => {
            if (!isLineActive) onSelectTool('trendline');
            setFlyout((v) => (v === 'lines' ? null : 'lines'));
          }}
          className={btnCls(isLineActive)}
        >
          <svg
            viewBox="0 0 24 24"
            className="w-[17px] h-[17px]"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
          >
            <line x1="5.5" y1="18.5" x2="18.5" y2="5.5" />
            <circle cx="5.5" cy="18.5" r="2" fill="currentColor" />
            <circle cx="18.5" cy="5.5" r="2" fill="currentColor" />
          </svg>
        </button>

        {flyout === 'lines' && (
          <div
            className={`absolute left-full top-0 ml-2 w-40 rounded-[10px] backdrop-blur-[16px] border p-1.5 z-50 space-y-0.5 ${flyoutCls}`}
          >
            {(
              [
                {id: 'trendline', label: 'Trend Line'},
                {id: 'ray', label: 'Ray'},
                {id: 'hline', label: 'Horizontal Line'},
                {id: 'channel', label: 'Parallel Channel'},
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  onSelectTool(opt.id);
                  setFlyout(null);
                }}
                className={flyoutItemCls(activeTool === opt.id)}
              >
                <span>{opt.label}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 3. Fibonacci Retracement */}
      <button
        type="button"
        title="Fib Retracement"
        onClick={() => {
          onSelectTool(activeTool === 'fib' ? 'cursor' : 'fib');
          setFlyout(null);
        }}
        className={btnCls(activeTool === 'fib')}
      >
        <svg
          viewBox="0 0 24 24"
          className="w-[17px] h-[17px]"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        >
          <path d="M4 6h16M4 10.5h16M4 15h16M4 19h16" />
          <circle cx="15" cy="6" r="1.5" fill="currentColor" />
          <circle cx="9" cy="15" r="1.5" fill="currentColor" />
        </svg>
      </button>

      {/* 4. Patterns / Geometric Shapes */}
      <div className="relative">
        <button
          type="button"
          title="Patterns & Shapes"
          onClick={() => {
            if (!isShapeActive) onSelectTool('rect');
            setFlyout((v) => (v === 'shapes' ? null : 'shapes'));
          }}
          className={btnCls(isShapeActive)}
        >
          <svg
            viewBox="0 0 24 24"
            className="w-[17px] h-[17px]"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="4,17 9,7 14,14 19,6 21,16" />
            <circle cx="4" cy="17" r="1.5" fill="currentColor" />
            <circle cx="9" cy="7" r="1.5" fill="currentColor" />
            <circle cx="14" cy="14" r="1.5" fill="currentColor" />
            <circle cx="19" cy="6" r="1.5" fill="currentColor" />
          </svg>
        </button>

        {flyout === 'shapes' && (
          <div
            className={`absolute left-full top-0 ml-2 w-40 rounded-[10px] backdrop-blur-[16px] border p-1.5 z-50 space-y-0.5 ${flyoutCls}`}
          >
            <button
              type="button"
              onClick={() => {
                onSelectTool('rect');
                setFlyout(null);
              }}
              className={flyoutItemCls(activeTool === 'rect')}
            >
              <span>Rectangle Zone</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onSelectTool('channel');
                setFlyout(null);
              }}
              className={flyoutItemCls(activeTool === 'channel')}
            >
              <span>Price Channel</span>
            </button>
          </div>
        )}
      </div>

      {/* 5. Long / Short Position (Risk/Reward) */}
      <div className="relative">
        <button
          type="button"
          title="Long / Short Position (Risk/Reward)"
          onClick={() => {
            if (!isPosActive) onSelectTool('long_pos');
            setFlyout((v) => (v === 'positions' ? null : 'positions'));
          }}
          className={btnCls(isPosActive)}
        >
          <svg
            viewBox="0 0 24 24"
            className="w-[17px] h-[17px]"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          >
            <path d="M4 7h16M4 12h16M4 17h16" />
            <circle cx="9" cy="7" r="1.6" fill="currentColor" />
            <circle cx="15" cy="12" r="1.6" fill="currentColor" />
            <circle cx="9" cy="17" r="1.6" fill="currentColor" />
          </svg>
        </button>

        {flyout === 'positions' && (
          <div
            className={`absolute left-full top-0 ml-2 w-40 rounded-[10px] backdrop-blur-[16px] border p-1.5 z-50 space-y-0.5 ${flyoutCls}`}
          >
            <button
              type="button"
              onClick={() => {
                onSelectTool('long_pos');
                setFlyout(null);
              }}
              className={flyoutItemCls(activeTool === 'long_pos')}
            >
              <span>Long Position</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onSelectTool('short_pos');
                setFlyout(null);
              }}
              className={flyoutItemCls(activeTool === 'short_pos')}
            >
              <span>Short Position</span>
            </button>
          </div>
        )}
      </div>

      {/* 6. Brush / Freehand Highlighter */}
      <button
        type="button"
        title="Brush / Freehand"
        onClick={() => {
          onSelectTool(activeTool === 'brush' ? 'cursor' : 'brush');
          setFlyout(null);
        }}
        className={btnCls(activeTool === 'brush')}
      >
        <svg
          viewBox="0 0 24 24"
          className="w-[17px] h-[17px]"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M18.5 4.5a2.1 2.1 0 0 1 1 3.5l-7.2 7.2c-.8.8-2.1 1-3.1.5l-1.1-.6c-.5-1-.3-2.3.5-3.1l7.2-7.2a2.1 2.1 0 0 1 2.7-.3Z" />
          <path d="M8.5 14.8c-1.8.2-3 1.4-3.3 3.2-.2 1.1-1.2 1.5-2.2 1.5 1.2 1 3.4 1.3 5.2.6 1.5-.6 2.3-2 2.3-3.5" />
        </svg>
      </button>

      {/* 7. Text Annotation (T) */}
      <button
        type="button"
        title="Text Annotation"
        onClick={() => {
          onSelectTool(activeTool === 'text' ? 'cursor' : 'text');
          setFlyout(null);
        }}
        className={btnCls(activeTool === 'text')}
      >
        <Type className="w-[16px] h-[16px]" strokeWidth={1.7} />
      </button>

      {/* 8. Icons / Chart Marker */}
      <button
        type="button"
        title="Marker / Arrow Icon"
        onClick={() => {
          onSelectTool(activeTool === 'marker' ? 'cursor' : 'marker');
          setFlyout(null);
        }}
        className={btnCls(activeTool === 'marker')}
      >
        <Smile className="w-[16px] h-[16px]" strokeWidth={1.6} />
      </button>

      <div className={dividerCls} />

      {/* 9. Measure / Ruler */}
      <button
        type="button"
        title="Measure (Pips / % / Bars)"
        onClick={() => {
          onSelectTool(activeTool === 'ruler' ? 'cursor' : 'ruler');
          setFlyout(null);
        }}
        className={btnCls(activeTool === 'ruler')}
      >
        <Ruler className="w-[16px] h-[16px]" strokeWidth={1.6} />
      </button>

      {/* 10. Zoom In */}
      <button
        type="button"
        title="Zoom In"
        onClick={() => {
          onZoomIn();
          setFlyout(null);
        }}
        className={btnCls(false)}
      >
        <ZoomIn className="w-[16px] h-[16px]" strokeWidth={1.6} />
      </button>

      <div className={dividerCls} />

      {/* 11. Magnet Mode */}
      <button
        type="button"
        title={magnetEnabled ? 'Magnet Mode: ON' : 'Magnet Mode: OFF'}
        onClick={onToggleMagnet}
        className={btnCls(magnetEnabled)}
      >
        <Magnet className="w-[16px] h-[16px]" strokeWidth={1.6} />
      </button>

      {/* 12. Stay in Drawing Mode */}
      <button
        type="button"
        title={
          stayInDrawingMode
            ? 'Stay in Drawing Mode: ON'
            : 'Stay in Drawing Mode: OFF'
        }
        onClick={onToggleStayInDrawingMode}
        className={btnCls(stayInDrawingMode)}
      >
        <Pencil className="w-[15px] h-[15px]" strokeWidth={1.6} />
      </button>

      {/* 13. Lock All Drawings */}
      <button
        type="button"
        title={drawingsLocked ? 'Unlock All Drawings' : 'Lock All Drawings'}
        onClick={onToggleDrawingsLocked}
        className={btnCls(drawingsLocked)}
      >
        {drawingsLocked ? (
          <Lock className="w-[15px] h-[15px]" strokeWidth={1.7} />
        ) : (
          <Unlock className="w-[15px] h-[15px]" strokeWidth={1.6} />
        )}
      </button>

      <div className={dividerCls} />

      {/* 14. Remove Drawings (Trash) */}
      <button
        type="button"
        title="Clear all drawings"
        onClick={() => {
          onClearDrawings();
          setFlyout(null);
        }}
        className="w-[30px] h-[29px] rounded-[7px] flex items-center justify-center transition-colors cursor-pointer text-[#D4D4D8] hover:text-[#F23645] hover:bg-[#F23645]/15"
      >
        <Trash2 className="w-[15px] h-[15px]" strokeWidth={1.6} />
      </button>
    </aside>
  );
};
