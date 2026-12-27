import {
  ArrowLeftRight,
  Check,
  ChevronDown,
  LayoutDashboard,
  Minus,
  Plus,
  Settings,
  Volume2,
  X,
} from 'lucide-react';
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  formatTradePrice,
  formatUsdMoney,
  type WillTradeAccount,
  type WillTradeMarketItem,
} from './tradeTypes';

export interface FloatingAtmConfig {
  enabled: boolean;
  slPct: number;
  tpPct: number;
  autoBreakEven: boolean;
}

export interface FloatingExecutionSettings {
  oneClickTrading: boolean;
  confirmOrders: boolean;
  soundEnabled: boolean;
}

interface WillFloatingBuySellWidgetProps {
  visible: boolean;
  onClose: () => void;
  containerRef: React.RefObject<HTMLDivElement | null>;
  pos: {x: number; y: number} | null;
  onChangePos: (next: {x: number; y: number}) => void;
  isLightCanvas: boolean;
  isDemo: boolean;
  activeAccount: WillTradeAccount | null;
  accounts: WillTradeAccount[];
  tradingBalanceUsd: number;
  todayRealizedPnl: number;
  totalUnrealizedPnl: number;
  activeMarket: WillTradeMarketItem;
  askPrice: number;
  bidPrice: number;
  decimals: number;
  riskUsd: string;
  onChangeRiskUsd: (v: string) => void;
  leverage: number;
  onChangeLeverage: (lev: number) => void;
  atmConfig: FloatingAtmConfig;
  onChangeAtmConfig: (next: FloatingAtmConfig) => void;
  execSettings: FloatingExecutionSettings;
  onChangeExecSettings: (next: FloatingExecutionSettings) => void;
  submittingOrder: boolean;
  onSelectAccount?: (acct: WillTradeAccount) => void;
  onOpenTransfer: () => void;
  onBackToDashboard?: () => void;
  onExecuteOrder: (side: 'buy' | 'sell') => void;
  mobileCompact?: boolean;
}

const LEVERAGE_OPTIONS = [1, 5, 10, 20, 50, 100];
const RISK_STEP_PRESETS = [10, 25, 50, 100, 250, 500, 1000];

/**
 * 1:1 Draggable Floating Execution Widget matching the reference screenshot:
 * - Row 1 (Drag handle): Emerald live dot · GOGX ▾ | $10,462.57 | P&L: +$562.57 (+1.42%)
 * - Row 2: [BUY 1.08435]  [- 0.3 / $100 +]  [SELL 1.08405]  [ATM]  [⚙]  [×]
 * Freely draggable anywhere inside the chart stage with smart viewport clamping,
 * preserving its dragged position when hidden and reopened.
 */
export const WillFloatingBuySellWidget: React.FC<
  WillFloatingBuySellWidgetProps
> = ({
  visible,
  onClose,
  containerRef,
  pos,
  onChangePos,
  isLightCanvas,
  isDemo,
  activeAccount,
  accounts,
  tradingBalanceUsd,
  todayRealizedPnl,
  totalUnrealizedPnl,
  activeMarket,
  askPrice,
  bidPrice,
  decimals,
  riskUsd,
  onChangeRiskUsd,
  leverage,
  onChangeLeverage,
  atmConfig,
  onChangeAtmConfig,
  execSettings,
  onChangeExecSettings,
  submittingOrder,
  onSelectAccount,
  onOpenTransfer,
  onBackToDashboard,
  onExecuteOrder,
  mobileCompact = false,
}) => {
  const widgetRef = useRef<HTMLDivElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [acctMenuOpen, setAcctMenuOpen] = useState(false);
  const [atmMenuOpen, setAtmMenuOpen] = useState(false);
  const [gearMenuOpen, setGearMenuOpen] = useState(false);
  const [editingRisk, setEditingRisk] = useState(false);
  const [pendingConfirmSide, setPendingConfirmSide] = useState<
    null | 'buy' | 'sell'
  >(null);

  const dragRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const clampPos = useCallback(
    (nextX: number, nextY: number) => {
      const stage = containerRef.current;
      const box = widgetRef.current;
      if (!stage) return {x: Math.max(12, nextX), y: Math.max(12, nextY)};
      const boxW = box?.offsetWidth || 384;
      const boxH = box?.offsetHeight || 82;
      const pad = 10;
      const maxX = Math.max(pad, stage.clientWidth - boxW - pad);
      const maxY = Math.max(pad, stage.clientHeight - boxH - pad);
      return {
        x: Math.min(maxX, Math.max(pad, nextX)),
        y: Math.min(maxY, Math.max(pad, nextY)),
      };
    },
    [containerRef],
  );

  // Compute default position (mobile: under `> N` badge; desktop: centered above bottom dock)
  const effectivePos = useMemo(() => {
    if (pos) return pos;
    if (mobileCompact) {
      return {x: 12, y: 108};
    }
    const stageW = containerRef.current?.clientWidth || 1280;
    const stageH = containerRef.current?.clientHeight || 720;
    return {
      x: Math.max(68, Math.round((stageW - 396) / 2)),
      y: Math.max(68, stageH - 118),
    };
  }, [pos, containerRef, mobileCompact]);

  // Keep inside viewport on window resize
  useEffect(() => {
    if (!visible) return;
    const syncBounds = () => {
      const stage = containerRef.current;
      if (!stage) return;
      const target =
        pos ??
        (mobileCompact
          ? {x: 12, y: 108}
          : {
              x: Math.max(68, Math.round((stage.clientWidth - 396) / 2)),
              y: Math.max(68, stage.clientHeight - 118),
            });
      const clamped = clampPos(target.x, target.y);
      if (!pos || clamped.x !== pos.x || clamped.y !== pos.y) {
        onChangePos(clamped);
      }
    };
    const raf = window.requestAnimationFrame(syncBounds);
    window.addEventListener('resize', syncBounds);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', syncBounds);
    };
  }, [visible, pos, clampPos, onChangePos, containerRef, mobileCompact]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (
      target?.closest('button') ||
      target?.closest('input') ||
      target?.closest('select') ||
      target?.closest('[data-popover="true"]')
    ) {
      return;
    }
    e.stopPropagation();
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    dragRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: effectivePos.x,
      origY: effectivePos.y,
    };
    setIsDragging(true);
    setAcctMenuOpen(false);
    setAtmMenuOpen(false);
    setGearMenuOpen(false);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    e.stopPropagation();
    e.preventDefault();
    const next = clampPos(
      st.origX + (e.clientX - st.startClientX),
      st.origY + (e.clientY - st.startClientY),
    );
    onChangePos(next);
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
    setIsDragging(false);
  };

  const parsedRisk = Math.max(1, Number(riskUsd) || 100);
  const notionalUsd = parsedRisk * Math.max(1, leverage);
  const estimatedLots = useMemo(() => {
    const rawLots = notionalUsd / 3333;
    return Math.max(0.01, Math.min(99.9, rawLots));
  }, [notionalUsd]);

  const equityUsd = tradingBalanceUsd + totalUnrealizedPnl;
  const totalPnlUsd = Number(
    (todayRealizedPnl + totalUnrealizedPnl).toFixed(2),
  );
  const baseEquity = Math.max(
    1,
    Number(activeAccount?.initialBalanceUsd || tradingBalanceUsd || 10000),
  );
  const pnlPct = (totalPnlUsd / baseEquity) * 100;
  const pnlPositive = totalPnlUsd >= 0;

  const formatSignedMoney = (v: number) => {
    const abs = Math.abs(v).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    if (v < -0.005) return `-$${abs}`;
    if (v > 0.005) return `+$${abs}`;
    return '$0.00';
  };

  const stepRisk = (delta: number) => {
    const idx = RISK_STEP_PRESETS.indexOf(Math.round(parsedRisk));
    if (idx !== -1) {
      const next = Math.max(
        0,
        Math.min(RISK_STEP_PRESETS.length - 1, idx + delta),
      );
      onChangeRiskUsd(String(RISK_STEP_PRESETS[next]));
      return;
    }
    onChangeRiskUsd(String(Math.max(5, Math.round(parsedRisk + delta * 25))));
  };

  const triggerOrder = (side: 'buy' | 'sell') => {
    if (submittingOrder) return;
    if (activeMarket.marketOpen === false) {
      onExecuteOrder(side);
      return;
    }
    if (execSettings.confirmOrders || !execSettings.oneClickTrading) {
      setPendingConfirmSide(side);
      return;
    }
    onExecuteOrder(side);
  };

  if (!visible) return null;

  const surfaceCls =
    'bg-[#0B0E11] border-white/[0.12] text-white shadow-[0_16px_42px_rgba(0,0,0,0.52)]';

  return (
    <div
      ref={widgetRef}
      data-testid="desktop-buy-sell-card"
      data-light-canvas={isLightCanvas ? 'true' : 'false'}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      style={{
        transform: `translate3d(${Math.round(effectivePos.x)}px, ${Math.round(effectivePos.y)}px, 0)`,
      }}
      className={`pointer-events-auto absolute top-0 left-0 z-[32] rounded-[12px] border select-none touch-none ${
        mobileCompact
          ? 'w-[min(368px,calc(100%-24px))] flex items-stretch'
          : 'w-[396px] max-w-[calc(100vw-80px)]'
      } ${surfaceCls} ${
        isDragging ? 'cursor-grabbing ring-1 ring-white/25' : 'cursor-grab'
      }`}
    >
      {mobileCompact && (
        <div
          aria-hidden="true"
          className="w-[18px] shrink-0 flex items-center justify-center border-r border-white/[0.06] text-white/35"
        >
          <svg viewBox="0 0 8 18" className="w-2 h-4 fill-current">
            <circle cx="2" cy="3" r="1.15" />
            <circle cx="6" cy="3" r="1.15" />
            <circle cx="2" cy="9" r="1.15" />
            <circle cx="6" cy="9" r="1.15" />
            <circle cx="2" cy="15" r="1.15" />
            <circle cx="6" cy="15" r="1.15" />
          </svg>
        </div>
      )}
      <div className={mobileCompact ? 'flex-1 min-w-0' : ''}>
      {/* ROW 1: DRAG HEADER — GOGX ▾ | $10,462.57 | P&L: +$562.57 (+1.42%) */}
      <div
        className={`${
          mobileCompact ? 'px-2 py-[6px] text-[10.5px]' : 'px-3 py-[6px] text-[11px]'
        } border-b border-white/[0.08] flex items-center justify-between gap-1.5 leading-none`}
      >
        {/* Leverage & Account Dropdown Trigger */}
        <div className="relative flex items-center gap-1.5 shrink-0">
          <span
            className={`w-[7px] h-[7px] rounded-full shrink-0 ${
              isDemo
                ? 'bg-[#F59E0B] shadow-[0_0_8px_#F59E0B]'
                : 'bg-[#10B981] shadow-[0_0_8px_#10B981]'
            }`}
          />
          <button
            type="button"
            data-testid="desktop-account-capsule"
            onClick={() => {
              setAcctMenuOpen((v) => !v);
              setAtmMenuOpen(false);
              setGearMenuOpen(false);
            }}
            className="inline-flex items-center gap-1 font-bold tracking-[0.02em] text-white hover:text-white/90 cursor-pointer"
          >
            <span>{isDemo ? 'DEMO' : 'WILL'}</span>
            <span className="font-semibold text-[#D4D4D8]">{leverage}X</span>
            <ChevronDown className="w-3 h-3 text-[#8E8E93]" strokeWidth={2} />
          </button>

          {acctMenuOpen && (
            <div
              data-popover="true"
              className="absolute left-0 top-full mt-2.5 w-[276px] rounded-[12px] bg-[rgba(15,16,20,0.97)] backdrop-blur-[18px] border border-white/[0.12] shadow-[0_20px_50px_rgba(0,0,0,0.92)] p-3 z-50 space-y-2.5"
            >
              <div>
                <div className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#8E8E93] mb-1.5">
                  Leverage Multiplier
                </div>
                <div className="grid grid-cols-6 gap-1">
                  {LEVERAGE_OPTIONS.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => onChangeLeverage(opt)}
                      className={`h-7 rounded-[6px] font-mono text-[11px] font-bold cursor-pointer transition-colors ${
                        leverage === opt
                          ? 'bg-white text-black'
                          : 'bg-white/[0.06] text-[#D4D4D8] hover:bg-white/[0.12]'
                      }`}
                    >
                      {opt}X
                    </button>
                  ))}
                </div>
              </div>

              {accounts.length > 0 && (
                <div className="pt-2 border-t border-white/[0.08] space-y-1 max-h-40 overflow-y-auto">
                  <div className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#8E8E93] mb-1">
                    Trading Accounts
                  </div>
                  {accounts.map((acct) => (
                    <button
                      key={acct.id}
                      type="button"
                      onClick={() => {
                        onSelectAccount?.(acct);
                        setAcctMenuOpen(false);
                      }}
                      className={`w-full px-2.5 py-1.5 rounded-[7px] border flex items-center justify-between text-left text-[11.5px] cursor-pointer ${
                        activeAccount?.id === acct.id
                          ? 'bg-white/[0.10] border-white/20 text-white'
                          : 'bg-white/[0.03] border-white/[0.06] text-[#D4D4D8] hover:bg-white/[0.07]'
                      }`}
                    >
                      <span className="font-mono font-bold truncate">
                        {acct.accountCode}
                      </span>
                      <span className="font-mono font-semibold tabular-nums">
                        {formatUsdMoney(acct.balanceUsd)}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-2 gap-1.5 pt-1.5 border-t border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => {
                    setAcctMenuOpen(false);
                    onOpenTransfer();
                  }}
                  className="h-8 rounded-[7px] bg-white/[0.07] hover:bg-white/[0.12] border border-white/[0.09] text-[11px] font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeftRight className="w-3 h-3" />
                  <span>Funds</span>
                </button>
                {onBackToDashboard && (
                  <button
                    type="button"
                    onClick={() => {
                      setAcctMenuOpen(false);
                      onBackToDashboard();
                    }}
                    className="h-8 rounded-[7px] bg-white hover:bg-[#E4E4E7] text-black text-[11px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <LayoutDashboard className="w-3 h-3" />
                    <span>Dashboard</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        <span className="h-3 w-px bg-white/[0.14] shrink-0" />

        {/* Live Account Balance */}
        <span className="font-mono font-bold text-white tabular-nums whitespace-nowrap">
          {formatUsdMoney(equityUsd)}
        </span>

        {/* Live P&L */}
        <div className="ml-auto min-w-0 flex items-center gap-1 font-mono tabular-nums whitespace-nowrap text-[10.5px] overflow-hidden">
          <span className="text-[#8E8E93] font-sans shrink-0">P&amp;L:</span>
          <span
            className={`truncate ${
              pnlPositive
                ? 'text-[#089981] font-semibold'
                : 'text-[#F23645] font-semibold'
            }`}
          >
            {formatSignedMoney(totalPnlUsd)} ({pnlPct >= 0 ? '+' : ''}
            {pnlPct.toFixed(2)}%)
          </span>
        </div>
      </div>

      {/* ROW 2: EXECUTION BAR — BUY | - 0.1 / $25 + | SELL | ATM | ⚙ | × */}
      <div
        className={
          mobileCompact
            ? 'px-1.5 py-1.5 flex items-center gap-1'
            : 'px-2.5 py-2 flex items-center gap-1.5'
        }
      >
        {/* BUY CTA — 2-line centered vertical stack (zero overflow on desktop & mobile) */}
        <button
          type="button"
          data-testid="desktop-buy-cta"
          disabled={submittingOrder}
          aria-disabled={submittingOrder || activeMarket.marketOpen === false}
          onClick={() => triggerOrder('buy')}
          className={`flex-1 min-w-0 ${
            mobileCompact ? 'h-[38px] px-1.5' : 'h-[40px] px-2'
          } rounded-[8px] bg-[#089981] hover:bg-[#078570] active:scale-[0.98] disabled:opacity-50 ${
            activeMarket.marketOpen === false ? 'opacity-50' : ''
          } text-white flex flex-col items-center justify-center overflow-hidden leading-none cursor-pointer shadow-[0_4px_14px_rgba(8,153,129,0.28)] transition-all`}
        >
          <span
            className={`${
              mobileCompact ? 'text-[8.5px]' : 'text-[9.5px]'
            } font-bold tracking-[0.06em] uppercase opacity-95`}
          >
            BUY
          </span>
          <span
            className={`${
              mobileCompact
                ? 'text-[clamp(9.5px,2.7vw,11.5px)]'
                : 'text-[12px]'
            } font-mono font-bold tabular-nums max-w-full truncate mt-[2px]`}
          >
            {formatTradePrice(askPrice, decimals)}
          </span>
        </button>

        {/* Volume / USD Stepper */}
        <div
          className={`${
            mobileCompact
              ? 'h-[38px] px-0.5 gap-0.5'
              : 'h-[40px] px-1 gap-1'
          } rounded-[8px] bg-[#15181E] border border-white/[0.10] inline-flex items-center shrink-0`}
        >
          <button
            type="button"
            onClick={() => stepRisk(-1)}
            aria-label="Decrease order size"
            className="w-5 h-5 rounded-[5px] text-[#A1A1AA] hover:text-white hover:bg-white/[0.08] flex items-center justify-center cursor-pointer"
          >
            <Minus className="w-3 h-3" strokeWidth={2.2} />
          </button>

          {editingRisk ? (
            <input
              type="number"
              min={1}
              autoFocus
              value={riskUsd}
              onChange={(e) => onChangeRiskUsd(e.target.value)}
              onBlur={() => setEditingRisk(false)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === 'Escape') {
                  setEditingRisk(false);
                }
              }}
              aria-label="Order margin in USD"
              className="w-[42px] bg-black/60 rounded px-1 py-0.5 text-center font-mono text-[11px] font-bold text-white outline-none border border-white/20"
            />
          ) : (
            <button
              type="button"
              onClick={() => setEditingRisk(true)}
              title="Click to edit order size (USD)"
              className={`${
                mobileCompact ? 'min-w-[34px]' : 'min-w-[42px]'
              } flex flex-col items-center justify-center leading-none font-mono tabular-nums cursor-text`}
            >
              <span className="text-[11px] font-bold text-white">
                {estimatedLots.toFixed(estimatedLots < 1 ? 1 : 1)}
              </span>
              <span className="text-[9.5px] text-[#A1A1AA] mt-[2px]">
                ${Math.round(parsedRisk)}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => stepRisk(1)}
            aria-label="Increase order size"
            className="w-5 h-5 rounded-[5px] text-[#A1A1AA] hover:text-white hover:bg-white/[0.08] flex items-center justify-center cursor-pointer"
          >
            <Plus className="w-3 h-3" strokeWidth={2.2} />
          </button>
        </div>

        {/* SELL CTA — 2-line centered vertical stack (zero overflow on desktop & mobile) */}
        <button
          type="button"
          data-testid="desktop-sell-cta"
          disabled={submittingOrder}
          aria-disabled={submittingOrder || activeMarket.marketOpen === false}
          onClick={() => triggerOrder('sell')}
          className={`flex-1 min-w-0 ${
            mobileCompact ? 'h-[38px] px-1.5' : 'h-[40px] px-2'
          } rounded-[8px] bg-[#F23645] hover:bg-[#DC2636] active:scale-[0.98] disabled:opacity-50 ${
            activeMarket.marketOpen === false ? 'opacity-50' : ''
          } text-white flex flex-col items-center justify-center overflow-hidden leading-none cursor-pointer shadow-[0_4px_14px_rgba(242,54,69,0.28)] transition-all`}
        >
          <span
            className={`${
              mobileCompact ? 'text-[8.5px]' : 'text-[9.5px]'
            } font-bold tracking-[0.06em] uppercase opacity-95`}
          >
            SELL
          </span>
          <span
            className={`${
              mobileCompact
                ? 'text-[clamp(9.5px,2.7vw,11.5px)]'
                : 'text-[12px]'
            } font-mono font-bold tabular-nums max-w-full truncate mt-[2px]`}
          >
            {formatTradePrice(bidPrice, decimals)}
          </span>
        </button>

        {/* ATM Button */}
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => {
              setAtmMenuOpen((v) => !v);
              setAcctMenuOpen(false);
              setGearMenuOpen(false);
            }}
            title="Auto ATM (Stop Loss / Take Profit / Break-Even)"
            className={`${
              mobileCompact
                ? 'h-[38px] px-1.5 rounded-[8px] text-[9.5px]'
                : 'h-[40px] px-2.5 rounded-[8px] text-[11px]'
            } border font-semibold cursor-pointer transition-colors ${
              atmMenuOpen || atmConfig.enabled
                ? 'bg-[#22262E] border-white/25 text-white'
                : 'bg-[#15181E] border-white/[0.10] text-[#E4E4E7] hover:text-white hover:bg-[#1E222A]'
            }`}
          >
            ATM
          </button>

          {atmMenuOpen && (
            <div
              data-popover="true"
              className="absolute right-0 top-full mt-2 w-[244px] rounded-[11px] bg-[rgba(15,16,20,0.97)] backdrop-blur-[18px] border border-white/[0.12] shadow-[0_20px_50px_rgba(0,0,0,0.92)] p-3 z-50 space-y-2.5 text-xs"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-white">
                  Auto ATM Brackets
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onChangeAtmConfig({
                      ...atmConfig,
                      enabled: !atmConfig.enabled,
                    })
                  }
                  className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                    atmConfig.enabled
                      ? 'bg-[#089981]/25 text-[#34D399]'
                      : 'bg-white/[0.08] text-[#A1A1AA]'
                  }`}
                >
                  {atmConfig.enabled ? 'ON' : 'OFF'}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="text-[10px] text-[#8E8E93]">
                    Stop Loss (%)
                  </span>
                  <input
                    type="number"
                    step="0.05"
                    min="0.05"
                    value={atmConfig.slPct}
                    onChange={(e) =>
                      onChangeAtmConfig({
                        ...atmConfig,
                        enabled: true,
                        slPct: Math.max(0.05, Number(e.target.value) || 0.5),
                      })
                    }
                    className="w-full h-7 px-2 rounded-[6px] bg-[#0A0A0D] border border-white/[0.10] font-mono text-white outline-none"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] text-[#8E8E93]">
                    Take Profit (%)
                  </span>
                  <input
                    type="number"
                    step="0.05"
                    min="0.05"
                    value={atmConfig.tpPct}
                    onChange={(e) =>
                      onChangeAtmConfig({
                        ...atmConfig,
                        enabled: true,
                        tpPct: Math.max(0.05, Number(e.target.value) || 1.0),
                      })
                    }
                    className="w-full h-7 px-2 rounded-[6px] bg-[#0A0A0D] border border-white/[0.10] font-mono text-white outline-none"
                  />
                </label>
              </div>

              <button
                type="button"
                onClick={() =>
                  onChangeAtmConfig({
                    ...atmConfig,
                    autoBreakEven: !atmConfig.autoBreakEven,
                  })
                }
                className="w-full px-2.5 py-1.5 rounded-[7px] bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] flex items-center justify-between text-[11px] text-[#E4E4E7] cursor-pointer"
              >
                <span>Auto Break-Even (1R)</span>
                <span
                  className={`w-4 h-4 rounded flex items-center justify-center ${
                    atmConfig.autoBreakEven
                      ? 'bg-[#089981] text-white'
                      : 'bg-white/10 text-transparent'
                  }`}
                >
                  <Check className="w-3 h-3" strokeWidth={2.5} />
                </span>
              </button>
            </div>
          )}
        </div>

        {/* Execution Gear Button */}
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => {
              setGearMenuOpen((v) => !v);
              setAcctMenuOpen(false);
              setAtmMenuOpen(false);
            }}
            aria-label="Execution settings"
            title="Execution settings"
            className={`${
              mobileCompact ? 'w-[24px] h-[38px]' : 'w-[28px] h-[40px]'
            } rounded-[7px] text-[#A1A1AA] hover:text-white hover:bg-white/[0.08] flex items-center justify-center cursor-pointer transition-colors`}
          >
            <Settings className="w-[14px] h-[14px]" strokeWidth={1.7} />
          </button>

          {gearMenuOpen && (
            <div
              data-popover="true"
              className="absolute right-0 top-full mt-2 w-[226px] rounded-[11px] bg-[#0B0E11] border border-white/[0.12] shadow-[0_20px_50px_rgba(0,0,0,0.92)] p-2.5 z-50 space-y-1.5 text-[11.5px]"
            >
              <div className="px-1 text-[10px] font-bold uppercase tracking-wider text-[#8E8E93]">
                Execution Preferences
              </div>
              <button
                type="button"
                onClick={() =>
                  onChangeExecSettings({
                    ...execSettings,
                    oneClickTrading: !execSettings.oneClickTrading,
                    confirmOrders: execSettings.oneClickTrading,
                  })
                }
                className="w-full px-2 py-1.5 rounded-[7px] hover:bg-white/[0.07] flex items-center justify-between text-[#E4E4E7] cursor-pointer"
              >
                <span>One-Click Trading</span>
                <span
                  className={`text-[10px] font-bold ${
                    execSettings.oneClickTrading
                      ? 'text-[#089981]'
                      : 'text-[#8E8E93]'
                  }`}
                >
                  {execSettings.oneClickTrading ? 'ON' : 'OFF'}
                </span>
              </button>
              <button
                type="button"
                onClick={() =>
                  onChangeExecSettings({
                    ...execSettings,
                    confirmOrders: !execSettings.confirmOrders,
                  })
                }
                className="w-full px-2 py-1.5 rounded-[7px] hover:bg-white/[0.07] flex items-center justify-between text-[#E4E4E7] cursor-pointer"
              >
                <span>Order Confirmation</span>
                <span
                  className={`text-[10px] font-bold ${
                    execSettings.confirmOrders
                      ? 'text-[#089981]'
                      : 'text-[#8E8E93]'
                  }`}
                >
                  {execSettings.confirmOrders ? 'ON' : 'OFF'}
                </span>
              </button>
              <button
                type="button"
                onClick={() =>
                  onChangeExecSettings({
                    ...execSettings,
                    soundEnabled: !execSettings.soundEnabled,
                  })
                }
                className="w-full px-2 py-1.5 rounded-[7px] hover:bg-white/[0.07] flex items-center justify-between text-[#E4E4E7] cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Volume2 className="w-3.5 h-3.5 text-[#A1A1AA]" />
                  <span>Execution Sound</span>
                </span>
                <span
                  className={`text-[10px] font-bold ${
                    execSettings.soundEnabled
                      ? 'text-[#089981]'
                      : 'text-[#8E8E93]'
                  }`}
                >
                  {execSettings.soundEnabled ? 'ON' : 'OFF'}
                </span>
              </button>
            </div>
          )}
        </div>

        {/* Close (×) Button */}
        <button
          type="button"
          aria-label="Close Buy/Sell widget"
          title="Hide Buy/Sell widget"
          onClick={onClose}
          className={`${
            mobileCompact ? 'w-[22px] h-[38px]' : 'w-[24px] h-[40px]'
          } rounded-[7px] text-[#8E8E93] hover:text-white hover:bg-white/[0.08] flex items-center justify-center cursor-pointer transition-colors shrink-0`}
        >
          <X className="w-[14px] h-[14px]" strokeWidth={1.8} />
        </button>
      </div>

      {/* Inline Order Confirmation Strip (when Confirm Orders is enabled) */}
      {pendingConfirmSide && (
        <div
          data-popover="true"
          className="px-3 py-2 border-t border-white/[0.08] bg-black/45 rounded-b-[11px] flex items-center justify-between gap-2 text-[11px]"
        >
          <span className="text-[#D4D4D8] truncate">
            Confirm{' '}
            <strong
              className={
                pendingConfirmSide === 'buy'
                  ? 'text-[#089981]'
                  : 'text-[#F23645]'
              }
            >
              {pendingConfirmSide.toUpperCase()}
            </strong>{' '}
            ${Math.round(parsedRisk)} ({leverage}X)?
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setPendingConfirmSide(null)}
              className="h-6 px-2 rounded bg-white/[0.08] text-[#D4D4D8] hover:text-white cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                const side = pendingConfirmSide;
                setPendingConfirmSide(null);
                onExecuteOrder(side);
              }}
              className={`h-6 px-2.5 rounded font-bold text-white cursor-pointer ${
                pendingConfirmSide === 'buy'
                  ? 'bg-[#089981] hover:bg-[#078570]'
                  : 'bg-[#F23645] hover:bg-[#DC2636]'
              }`}
            >
              Confirm
            </button>
          </div>
        </div>
      )}
      </div>
    </div>
  );
};
