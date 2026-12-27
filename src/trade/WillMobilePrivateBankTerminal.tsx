import {
  ArrowLeftRight,
  Bell,
  Briefcase,
  Check,
  ChevronDown,
  History,
  LayoutDashboard,
  Maximize2,
  Minimize2,
  MoreHorizontal,
  Pencil,
  Ruler,
  Search,
  Settings,
  SlidersHorizontal,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {TvAlertIcon, TvIndicatorsIcon} from './TradingViewIcons';
import {MarketStatusPill} from './MarketStatusPill';
import {
  readQuickTradeButtonsVisible,
  writeQuickTradeButtonsVisible,
} from './sessionPersistence';
import {
  extractActiveChartIndicators,
  getFullInstrumentDisplayName,
  isLightCanvasColor,
  toggleChartIndicatorVisibility,
} from './terminalIndicatorUtils';
import {
  formatTradePrice,
  formatUsdSigned,
  type ChartIndicatorsState,
  type ChartScaleModeOption,
  type DrawingToolType,
  type WillTradeAccount,
  type WillTradeCandle,
  type WillTradeCandleStyle,
  type WillTradeMarketItem,
  type WillTradePosition,
  type WillTradeTimeframe,
} from './tradeTypes';
import {MinimalAssetIcon} from './WillDesktopMinimalTerminal';
import {
  WillFloatingBuySellWidget,
  type FloatingAtmConfig,
  type FloatingExecutionSettings,
} from './WillFloatingBuySellWidget';
import {WillFloatingIndicatorList} from './WillFloatingIndicatorList';
import type {EditableIndicatorKey} from './WillIndicatorEditorModal';

export type MobilePrivateBankTab = 'chart' | 'markets' | 'depth' | 'positions';

const MOBILE_TIMEFRAMES: Array<{
  tf: WillTradeTimeframe;
  label: string;
  desc: string;
}> = [
  {tf: '1m', label: '1m', desc: '1 minute'},
  {tf: '3m', label: '3m', desc: '3 minutes'},
  {tf: '5m', label: '5m', desc: '5 minutes'},
  {tf: '15m', label: '15m', desc: '15 minutes'},
  {tf: '30m', label: '30m', desc: '30 minutes'},
  {tf: '1H', label: '1h', desc: '1 hour'},
  {tf: '4H', label: '4h', desc: '4 hours'},
  {tf: '1D', label: '1D', desc: '1 day'},
  {tf: '1W', label: '1W', desc: '1 week'},
];

const CHART_STYLE_OPTIONS: Array<{
  id: WillTradeCandleStyle;
  label: string;
}> = [
  {id: 'candles', label: 'Candles'},
  {id: 'hollow', label: 'Hollow Candles'},
  {id: 'bars', label: 'Bars'},
  {id: 'line', label: 'Line'},
  {id: 'area', label: 'Area'},
  {id: 'heikin_ashi', label: 'Heikin Ashi'},
];

const MOBILE_WIDGET_POS_KEY = 'willvestia_mobile_buysell_pos_v3';

interface EnrichedPosition extends WillTradePosition {
  mark: number;
  pnlUsd: number;
  pnlPct: number;
}

export interface WillMobilePrivateBankTerminalProps {
  isDemo: boolean;
  activeAccount: WillTradeAccount | null;
  accounts: WillTradeAccount[];
  tradingBalanceUsd: number;
  todayRealizedPnl: number;
  totalUnrealizedPnl: number;
  markets: WillTradeMarketItem[];
  activeMarket: WillTradeMarketItem;
  activeSymbol: string;
  timeframe: WillTradeTimeframe;
  activeTfLabel: string;
  candleStyle: WillTradeCandleStyle;
  onChangeCandleStyle: (style: WillTradeCandleStyle) => void;
  scaleMode: ChartScaleModeOption;
  onChangeScaleMode: (mode: ChartScaleModeOption) => void;
  alertSoundEnabled: boolean;
  onToggleAlertSound: () => void;
  latestCandle?: WillTradeCandle | null;
  askPrice: number;
  bidPrice: number;
  decimals: number;
  atr14?: number | null;
  riskUsd: string;
  onChangeRiskUsd: (v: string) => void;
  submittingOrder: boolean;
  activeTool: DrawingToolType;
  onSelectTool: (tool: DrawingToolType) => void;
  onClearDrawings: () => void;
  canUndo: boolean;
  onUndo: () => void;
  activeDateRange: string;
  onSelectDateRange: (id: string, bars: number) => void;
  onToggleFullscreen: () => void;
  activeAlertsCount: number;
  positions: EnrichedPosition[];
  pendingOrders: WillTradePosition[];
  history: WillTradePosition[];
  onBackToDashboard?: () => void;
  onSelectAccount?: (acct: WillTradeAccount) => void;
  onSelectSymbol: (sym: string) => void;
  onSelectTimeframe: (tf: WillTradeTimeframe, label: string) => void;
  onResetChartView?: () => void;
  onCycleCandleStyle?: () => void;
  onOpenSymbolPicker: () => void;
  onOpenIndicators: () => void;
  onOpenAlerts: () => void;
  onOpenSettings: () => void;
  onOpenTransfer: () => void;
  onBreakEven?: (posId: number) => Promise<void> | void;
  onClosePosition: (posId: number) => Promise<void> | void;
  onCloseAllPositions?: () => Promise<void> | void;
  onCancelPending?: (posId: number) => Promise<void>;
  onPlaceTicketOrder: (params: {
    side: 'buy' | 'sell';
    orderType: 'market' | 'limit' | 'stop';
    riskUsd: number;
    stopLoss: number | null;
    takeProfit: number | null;
    limitPrice?: number;
  }) => void;
  chartBackground?: string;
  indicators: ChartIndicatorsState;
  onChangeIndicators: React.Dispatch<React.SetStateAction<ChartIndicatorsState>>;
  onEditIndicator?: (key: EditableIndicatorKey) => void;
  chartNode: React.ReactNode;
}

/**
 * 1:1 Mobile TradingView-Grade Terminal matching the user's attached reference screenshot:
 * - Pure-black full-bleed chart with softly curved bottom corners over dark native dock
 * - 100% transparent floating top zone (zero solid bar, zero dividing lines) with horizontal icon scroll
 * - Floating draggable `GOGX` BUY / SELL widget (closes with ×, reopens via left circular `⇄` button above Undo `↶`)
 * - Bottom native 5-tab navigation (`Markets`, `Draw`, glowing mint `Trade`, `Positions` with count badge, `History`)
 * - Floating horizontal drawing pill toggled cleanly by `Draw`
 */
export const WillMobilePrivateBankTerminal: React.FC<
  WillMobilePrivateBankTerminalProps
> = React.memo(
  ({
    isDemo,
    activeAccount,
    accounts,
    tradingBalanceUsd,
    todayRealizedPnl,
    totalUnrealizedPnl,
    markets,
    activeMarket,
    activeSymbol,
    timeframe,
    activeTfLabel,
    candleStyle,
    onChangeCandleStyle,
    scaleMode,
    onChangeScaleMode,
    alertSoundEnabled,
    onToggleAlertSound,
    askPrice,
    bidPrice,
    decimals,
    atr14,
    riskUsd,
    onChangeRiskUsd,
    submittingOrder,
    activeTool,
    onSelectTool,
    onClearDrawings,
    canUndo,
    onUndo,
    activeDateRange: _activeDateRange,
    onSelectDateRange: _onSelectDateRange,
    onToggleFullscreen,
    activeAlertsCount,
    positions,
    pendingOrders,
    history,
    onBackToDashboard,
    onSelectAccount,
    onSelectSymbol,
    onSelectTimeframe,
    onOpenSymbolPicker,
    onOpenIndicators,
    onOpenAlerts,
    onOpenSettings,
    onOpenTransfer,
    onBreakEven,
    onClosePosition,
    onCloseAllPositions,
    onCancelPending,
    onPlaceTicketOrder,
    chartBackground = '#000000',
    indicators,
    onChangeIndicators,
    onEditIndicator,
    chartNode,
  }) => {
    const chartStageRef = useRef<HTMLDivElement | null>(null);

    // Floating Draggable BUY / SELL Widget (persisted in localStorage)
    const [buySellVisible, setBuySellVisibleState] = useState<boolean>(() =>
      readQuickTradeButtonsVisible(),
    );
    const setBuySellVisible = useCallback(
      (next: boolean | ((prev: boolean) => boolean)) => {
        setBuySellVisibleState((prev) => {
          const resolved = typeof next === 'function' ? next(prev) : next;
          writeQuickTradeButtonsVisible(resolved);
          return resolved;
        });
      },
      [],
    );
    const [widgetPos, setWidgetPos] = useState<{x: number; y: number} | null>(
      () => {
        try {
          const raw = window.localStorage.getItem(MOBILE_WIDGET_POS_KEY);
          if (!raw) return null;
          const parsed = JSON.parse(raw) as {x?: number; y?: number};
          if (
            typeof parsed.x === 'number' &&
            typeof parsed.y === 'number' &&
            Number.isFinite(parsed.x) &&
            Number.isFinite(parsed.y)
          ) {
            return {x: parsed.x, y: parsed.y};
          }
        } catch {
          // ignore
        }
        return null;
      },
    );

    const handleChangeWidgetPos = useCallback((next: {x: number; y: number}) => {
      setWidgetPos(next);
      try {
        window.localStorage.setItem(MOBILE_WIDGET_POS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
    }, []);

    // Floating horizontal drawing pill toggled by `Draw` in the bottom nav
    const [drawToolbarVisible, setDrawToolbarVisible] = useState(false);
    const [drawBarOffset, setDrawBarOffset] = useState<{x: number; y: number}>({
      x: 0,
      y: 0,
    });
    const drawDragRef = useRef<{
      pointerId: number;
      startX: number;
      startY: number;
      origX: number;
      origY: number;
    } | null>(null);

    const [topPopover, setTopPopover] = useState<null | 'tf' | 'style'>(null);
    const [scaleMenuOpen, setScaleMenuOpen] = useState(false);
    const [sheetView, setSheetView] = useState<
      null | 'markets' | 'positions' | 'history' | 'orders' | 'more'
    >(null);
    const [marketQuery, setMarketQuery] = useState('');
    const [isFullscreen, setIsFullscreen] = useState(false);

    const [leverage, setLeverage] = useState<number>(
      activeAccount?.accountType === 'will10x'
        ? 10
        : Math.min(10, activeAccount?.maxLeverage ?? 10),
    );
    const [atmConfig, setAtmConfig] = useState<FloatingAtmConfig>({
      enabled: true,
      slPct: 1,
      tpPct: 2,
      autoBreakEven: false,
    });
    const [execSettings, setExecSettings] =
      useState<FloatingExecutionSettings>({
        oneClickTrading: true,
        confirmOrders: false,
        soundEnabled: alertSoundEnabled,
      });

    useEffect(() => {
      setExecSettings((prev) =>
        prev.soundEnabled === alertSoundEnabled
          ? prev
          : {...prev, soundEnabled: alertSoundEnabled},
      );
    }, [alertSoundEnabled]);

    useEffect(() => {
      const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
      document.addEventListener('fullscreenchange', onFs);
      return () => document.removeEventListener('fullscreenchange', onFs);
    }, []);

    const isLightCanvas = useMemo(
      () => isLightCanvasColor(chartBackground),
      [chartBackground],
    );
    const activeIndicators = useMemo(
      () => extractActiveChartIndicators(indicators),
      [indicators],
    );
    const instrumentDisplayName = useMemo(
      () => getFullInstrumentDisplayName(activeMarket),
      [activeMarket],
    );

    const midPrice =
      askPrice > 0 && bidPrice > 0
        ? (askPrice + bidPrice) / 2
        : activeMarket.price;
    const changePct = Number(activeMarket.changePct || 0);
    const changePositive = changePct >= 0;

    const handleFloatingExecute = useCallback(
      (side: 'buy' | 'sell') => {
        if (submittingOrder) return;
        if (activeMarket.marketOpen === false) {
          onPlaceTicketOrder({
            side,
            orderType: 'market',
            riskUsd: Math.max(1, Number(riskUsd) || 100),
            stopLoss: null,
            takeProfit: null,
          });
          return;
        }
        const parsedRisk = Math.max(1, Number(riskUsd) || 100);
        const entry = side === 'buy' ? askPrice : bidPrice;
        let stopLoss: number | null = null;
        let takeProfit: number | null = null;

        if (atmConfig.enabled && entry > 0) {
          const minTick = Math.pow(10, -Math.max(0, Math.min(6, decimals)));
          const baseAtr =
            atr14 != null && Number.isFinite(atr14) && atr14 > 0
              ? atr14
              : Math.max(entry * 0.001, minTick * 10);
          const rrRatio = Math.max(
            0.5,
            Math.min(10, (atmConfig.tpPct || 2) / Math.max(0.05, atmConfig.slPct || 1)),
          );
          const slDist = Math.max(minTick * 5, baseAtr * 1.5);
          const tpDist = Math.max(minTick * 5, slDist * rrRatio);
          stopLoss =
            side === 'buy'
              ? Number(Math.max(minTick, entry - slDist).toFixed(decimals))
              : Number((entry + slDist).toFixed(decimals));
          takeProfit =
            side === 'buy'
              ? Number((entry + tpDist).toFixed(decimals))
              : Number(Math.max(minTick, entry - tpDist).toFixed(decimals));
        }

        onPlaceTicketOrder({
          side,
          orderType: 'market',
          riskUsd: parsedRisk,
          stopLoss,
          takeProfit,
        });
      },
      [
        submittingOrder,
        activeMarket.marketOpen,
        riskUsd,
        askPrice,
        bidPrice,
        atmConfig,
        atr14,
        decimals,
        onPlaceTicketOrder,
      ],
    );

    const filteredMarkets = useMemo(() => {
      const q = marketQuery.trim().toLowerCase();
      return markets.filter((m) => {
        if (!q) return true;
        return (
          m.symbol.toLowerCase().includes(q) ||
          m.pair.toLowerCase().includes(q) ||
          m.name.toLowerCase().includes(q)
        );
      });
    }, [markets, marketQuery]);

    // Drag handlers for the floating horizontal drawing toolbar
    const handleDrawGripDown = (e: React.PointerEvent<HTMLDivElement>) => {
      e.stopPropagation();
      e.preventDefault();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      drawDragRef.current = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        origX: drawBarOffset.x,
        origY: drawBarOffset.y,
      };
    };

    const handleDrawGripMove = (e: React.PointerEvent<HTMLDivElement>) => {
      const st = drawDragRef.current;
      if (!st || st.pointerId !== e.pointerId) return;
      e.stopPropagation();
      const stage = chartStageRef.current;
      const maxUp = stage ? -(stage.clientHeight - 180) : -320;
      const nextX = Math.max(-44, Math.min(80, st.origX + (e.clientX - st.startX)));
      const nextY = Math.max(maxUp, Math.min(20, st.origY + (e.clientY - st.startY)));
      setDrawBarOffset({x: nextX, y: nextY});
    };

    const handleDrawGripUp = (e: React.PointerEvent<HTMLDivElement>) => {
      const st = drawDragRef.current;
      if (!st || st.pointerId !== e.pointerId) return;
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // ignore
      }
      drawDragRef.current = null;
    };

    const circleBtnCls = isLightCanvas
      ? 'bg-[rgba(15,23,42,0.88)] border-[#0F172A]/20 text-white shadow-[0_8px_22px_rgba(15,23,42,0.22)]'
      : 'bg-[rgba(22,23,28,0.82)] border-white/[0.14] text-[#E4E4E7] shadow-[0_8px_24px_rgba(0,0,0,0.78)]';

    const topIconCls = (active = false) =>
      `h-[32px] px-2 rounded-[8px] inline-flex items-center justify-center gap-1 shrink-0 transition-colors cursor-pointer ${
        isLightCanvas
          ? active
            ? 'bg-[#0F172A]/12 text-[#0F172A]'
            : 'text-[#334155] hover:text-[#0F172A] hover:bg-[#0F172A]/[0.07]'
          : active
            ? 'bg-white/[0.12] text-white'
            : 'text-[#D4D4D8] hover:text-white hover:bg-white/[0.08]'
      }`;

    const topDividerCls = isLightCanvas
      ? 'h-4 w-px bg-[#0F172A]/[0.14] shrink-0'
      : 'h-4 w-px bg-white/[0.14] shrink-0';

    const popoverSurfaceCls = isLightCanvas
      ? 'bg-[rgba(255,255,255,0.97)] border-[#0F172A]/[0.14] text-[#0F172A] shadow-[0_18px_46px_rgba(15,23,42,0.18)]'
      : 'bg-[rgba(16,17,22,0.96)] border-white/[0.12] text-[#E4E4E7] shadow-[0_22px_56px_rgba(0,0,0,0.92)]';

    return (
      <div
        data-testid="will-mobile-private-bank-terminal"
        className="fixed top-0 left-0 right-0 h-[100lvh] flex flex-col w-full max-w-[100vw] bg-[#0D0E12] text-[#F4F4F5] overflow-hidden select-none"
      >
        {/* =============================================================== */}
        {/* FULL-BLEED PURE-BLACK CHART WITH SOFTLY ROUNDED BOTTOM CORNERS  */}
        {/* =============================================================== */}
        <main
          ref={chartStageRef}
          style={{
            backgroundColor: chartBackground,
            height: 'calc(100% - 82px)',
          }}
          className="relative shrink-0 w-full rounded-b-[18px] overflow-hidden z-10"
        >
          {/* Live Chart Canvas Edge-to-Edge */}
          <div
            style={{backgroundColor: chartBackground}}
            className="absolute inset-0 w-full h-full z-0 pt-[env(safe-area-inset-top)]"
          >
            {chartNode}
          </div>

          {/* ============================================================= */}
          {/* UNIFIED FLOATING TOP STACK:                                   */}
          {/* Row 1: Pair + Price + Scrollable TradingView Icons            */}
          {/* Row 2: Active Indicators Counter (`> N`) strictly below       */}
          {/* Guarantees ZERO overlap with flags, price, or notch on iOS    */}
          {/* ============================================================= */}
          <div className="pointer-events-none absolute inset-x-0 top-0 z-30 pt-[calc(env(safe-area-inset-top)+4px)] flex flex-col">
            <header
              data-testid="mobile-floating-top-bar"
              className="pl-3 pr-[58px] flex items-start justify-between gap-1.5"
            >
              {/* Left: Dual Flag Icon + Pair · 15m ▾ + Live Price & % */}
              <div className="pointer-events-auto flex items-center gap-2 min-w-0 shrink">
              <button
                type="button"
                data-testid="mobile-symbol-selector"
                onClick={onOpenSymbolPicker}
                className="flex items-center gap-2 text-left min-w-0 cursor-pointer"
              >
                <MinimalAssetIcon symbol={activeSymbol} size="md" />
                <div className="min-w-0 leading-tight">
                  <div className="flex items-center gap-1 min-w-0">
                    <span
                      className={`text-[14px] font-bold tracking-[-0.015em] truncate ${
                        isLightCanvas
                          ? 'text-[#0F172A]'
                          : 'text-white drop-shadow-[0_1px_6px_rgba(0,0,0,0.9)]'
                      }`}
                    >
                      {instrumentDisplayName}
                    </span>
                  </div>
                  <div
                    className={`mt-0.5 flex items-center gap-1.5 text-[12px] font-mono font-medium tabular-nums leading-tight ${
                      isLightCanvas
                        ? changePositive
                          ? 'text-[#057A67]'
                          : 'text-[#DC2626]'
                        : changePositive
                          ? 'text-[#089981] drop-shadow-[0_1px_6px_rgba(0,0,0,0.9)]'
                          : 'text-[#F23645] drop-shadow-[0_1px_6px_rgba(0,0,0,0.9)]'
                    }`}
                  >
                    <span>{formatTradePrice(midPrice, decimals)}</span>
                    <span>
                      {changePositive ? '+' : ''}
                      {changePct.toFixed(2)}%
                    </span>
                  </div>
                </div>
              </button>

              {/* Compact TradingView-style Market Status Pill (● + ≈) */}
              <div className="self-start mt-[2px] shrink-0">
                <MarketStatusPill
                  symbol={activeSymbol}
                  category={activeMarket.category}
                  marketOpen={activeMarket.marketOpen}
                  isLightCanvas={isLightCanvas}
                  compact
                />
              </div>

              {/* Timeframe Dropdown Trigger (`· 15m ▾`) */}
              <div className="relative self-start mt-[1px] shrink-0">
                <button
                  type="button"
                  data-testid="mobile-tf-trigger"
                  onClick={() =>
                    setTopPopover((p) => (p === 'tf' ? null : 'tf'))
                  }
                  className={`h-[24px] px-1 rounded-[6px] inline-flex items-center gap-0.5 text-[13px] font-medium cursor-pointer ${
                    isLightCanvas
                      ? 'text-[#475569] hover:text-[#0F172A]'
                      : 'text-[#A1A1AA] hover:text-white'
                  }`}
                >
                  <span>·</span>
                  <span>{activeTfLabel}</span>
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>

                {topPopover === 'tf' && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setTopPopover(null)}
                    />
                    <div
                      className={`absolute left-0 top-full mt-2 w-[164px] rounded-[12px] border p-1.5 z-50 ${popoverSurfaceCls}`}
                    >
                      {MOBILE_TIMEFRAMES.map((item) => {
                        const isActive =
                          timeframe === item.tf ||
                          activeTfLabel.toLowerCase() ===
                            item.label.toLowerCase();
                        return (
                          <button
                            key={item.tf}
                            type="button"
                            onClick={() => {
                              onSelectTimeframe(item.tf, item.label);
                              setTopPopover(null);
                            }}
                            className={`w-full px-2.5 py-2 rounded-[7px] text-left text-[12px] flex items-center justify-between cursor-pointer ${
                              isActive
                                ? 'bg-[#2563EB]/20 text-[#60A5FA] font-semibold'
                                : isLightCanvas
                                  ? 'hover:bg-[#0F172A]/[0.06]'
                                  : 'hover:bg-white/[0.06]'
                            }`}
                          >
                            <span>{item.desc}</span>
                            <span className="font-mono text-[11px] opacity-80">
                              {item.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Right: Horizontally Scrollable TradingView Icon Strip (Candles | fx | Alerts | Gear | Fullscreen) */}
            <div className="pointer-events-auto flex items-center gap-0.5 overflow-x-auto no-scrollbar max-w-[46%] py-0.5 pr-1">
              <span className={topDividerCls} />

              {/* Chart Style Trigger */}
              <button
                type="button"
                data-testid="mobile-style-trigger"
                onClick={() =>
                  setTopPopover((p) => (p === 'style' ? null : 'style'))
                }
                aria-label="Chart style"
                className={topIconCls(topPopover === 'style')}
              >
                <svg
                  viewBox="0 0 20 20"
                  className="w-[17px] h-[17px]"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                >
                  <path d="M6.5 3.5v2.5M6.5 13v3.5" />
                  <rect x="4.5" y="6" width="4" height="7" rx="0.8" />
                  <path d="M13.5 5v2.5M13.5 14v2.5" />
                  <rect x="11.5" y="7.5" width="4" height="6.5" rx="0.8" />
                </svg>
                <ChevronDown className="w-3 h-3 opacity-70" />
              </button>

              <span className={topDividerCls} />

              {/* fx Indicators */}
              <button
                type="button"
                data-testid="mobile-indicators-btn"
                onClick={onOpenIndicators}
                aria-label="Indicators"
                className={topIconCls(false)}
              >
                <TvIndicatorsIcon className="w-[18px] h-[18px]" />
              </button>

              <span className={topDividerCls} />

              {/* Alerts */}
              <button
                type="button"
                data-testid="mobile-alerts-btn"
                onClick={onOpenAlerts}
                aria-label="Price alerts"
                className={`relative ${topIconCls(false)}`}
              >
                <TvAlertIcon className="w-[17px] h-[17px]" />
                {activeAlertsCount > 0 && (
                  <span className="absolute top-0.5 right-0.5 w-2 h-2 rounded-full bg-[#3B82F6]" />
                )}
              </button>

              <span className={topDividerCls} />

              {/* Settings Gear */}
              <button
                type="button"
                data-testid="mobile-settings-btn"
                onClick={onOpenSettings}
                aria-label="Chart settings"
                className={topIconCls(false)}
              >
                <Settings className="w-[17px] h-[17px]" strokeWidth={1.65} />
              </button>

              {/* Fullscreen */}
              <button
                type="button"
                data-testid="mobile-fullscreen-btn"
                onClick={onToggleFullscreen}
                aria-label="Toggle fullscreen"
                className={topIconCls(isFullscreen)}
              >
                {isFullscreen ? (
                  <Minimize2 className="w-[16px] h-[16px]" strokeWidth={1.65} />
                ) : (
                  <Maximize2 className="w-[16px] h-[16px]" strokeWidth={1.65} />
                )}
              </button>
            </div>
          </header>

          {/* Row 2: Active Indicators Counter (`> N`) stacked cleanly below pair & price */}
          <div className="mt-2.5 pl-3 w-fit whitespace-nowrap">
            <WillFloatingIndicatorList
              items={activeIndicators}
              isLightCanvas={isLightCanvas}
              defaultExpanded={false}
              onToggleVisibility={(key) =>
                onChangeIndicators((prev) =>
                  toggleChartIndicatorVisibility(prev, key),
                )
              }
              onEditIndicator={onEditIndicator}
              onOpenIndicators={onOpenIndicators}
            />
          </div>
          </div>

          {/* Chart Style Popover (rendered outside horizontal overflow so it never clips) */}
          {topPopover === 'style' && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setTopPopover(null)}
              />
              <div
                className={`absolute right-3 top-[52px] w-[178px] rounded-[12px] border p-1.5 z-50 ${popoverSurfaceCls}`}
              >
                <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-[#8E8E93]">
                  Chart Style
                </div>
                {CHART_STYLE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      onChangeCandleStyle(opt.id);
                      setTopPopover(null);
                    }}
                    className={`w-full px-2.5 py-2 rounded-[7px] text-left text-[12px] flex items-center justify-between cursor-pointer ${
                      candleStyle === opt.id
                        ? 'bg-[#2563EB]/20 text-[#60A5FA] font-semibold'
                        : isLightCanvas
                          ? 'hover:bg-[#0F172A]/[0.06]'
                          : 'hover:bg-white/[0.06]'
                    }`}
                  >
                    <span>{opt.label}</span>
                    {candleStyle === opt.id && (
                      <Check className="w-3.5 h-3.5" />
                    )}
                  </button>
                ))}
              </div>
            </>
          )}

          {/* ============================================================= */}
          {/* DRAGGABLE FLOATING `GOGX` BUY / SELL EXECUTION PANEL      */}
          {/* ============================================================= */}
          <WillFloatingBuySellWidget
            mobileCompact
            visible={buySellVisible}
            onClose={() => setBuySellVisible(false)}
            containerRef={chartStageRef}
            pos={widgetPos}
            onChangePos={handleChangeWidgetPos}
            isLightCanvas={isLightCanvas}
            isDemo={isDemo}
            activeAccount={activeAccount}
            accounts={accounts}
            tradingBalanceUsd={tradingBalanceUsd}
            todayRealizedPnl={todayRealizedPnl}
            totalUnrealizedPnl={totalUnrealizedPnl}
            activeMarket={activeMarket}
            askPrice={askPrice}
            bidPrice={bidPrice}
            decimals={decimals}
            riskUsd={riskUsd}
            onChangeRiskUsd={onChangeRiskUsd}
            leverage={leverage}
            onChangeLeverage={setLeverage}
            atmConfig={atmConfig}
            onChangeAtmConfig={setAtmConfig}
            execSettings={execSettings}
            onChangeExecSettings={(next) => {
              if (next.soundEnabled !== execSettings.soundEnabled) {
                onToggleAlertSound();
              }
              setExecSettings(next);
            }}
            submittingOrder={submittingOrder}
            onSelectAccount={onSelectAccount}
            onOpenTransfer={onOpenTransfer}
            onBackToDashboard={onBackToDashboard}
            onExecuteOrder={handleFloatingExecute}
          />

          {/* ============================================================= */}
          {/* LEFT FLOATING CIRCULAR ACTION STACK (BOTH 100% ACTIVE):       */}
          {/* 1) Double Arrow (`⇄`) — toggles floating BUY/SELL panel       */}
          {/* 2) Undo (`↶`) — always active, undoes drawings / chart state  */}
          {/* ============================================================= */}
          <div className="pointer-events-auto absolute left-2.5 bottom-[84px] z-[26] flex flex-col items-center gap-2">
            <button
              type="button"
              data-testid="mobile-buy-sell-circle-toggle"
              onClick={() => setBuySellVisible((v) => !v)}
              aria-label={
                buySellVisible
                  ? 'Hide Buy / Sell widget'
                  : 'Show Buy / Sell widget'
              }
              title="Toggle Buy / Sell panel"
              className={`w-[42px] h-[42px] rounded-full backdrop-blur-[14px] border flex items-center justify-center transition-all active:scale-95 cursor-pointer ${circleBtnCls} ${
                buySellVisible ? 'ring-1 ring-white/25 text-white' : ''
              }`}
            >
              <ArrowLeftRight className="w-[17px] h-[17px]" strokeWidth={1.85} />
            </button>

            <button
              type="button"
              data-testid="mobile-undo-circle-btn"
              onClick={onUndo}
              aria-label="Undo last chart action"
              title={canUndo ? 'Undo last action' : 'Undo / Reset view'}
              className={`w-[42px] h-[42px] rounded-full backdrop-blur-[14px] border flex items-center justify-center transition-all active:scale-95 cursor-pointer hover:text-white ${circleBtnCls} ${
                canUndo ? 'text-white' : 'text-[#D4D4D8]'
              }`}
            >
              <Undo2 className="w-[17px] h-[17px]" strokeWidth={1.85} />
            </button>
          </div>

          {/* ============================================================= */}
          {/* FLOATING HORIZONTAL DRAWING TOOLBAR (TOGGLED BY `Draw` TAB)   */}
          {/* Exact 6-dot grip + 7 crisp line icons matching the screenshot */}
          {/* ============================================================= */}
          {drawToolbarVisible && (
            <div
              data-testid="mobile-floating-draw-toolbar"
              style={{
                transform: `translate3d(${Math.round(drawBarOffset.x)}px, ${Math.round(drawBarOffset.y)}px, 0)`,
              }}
              className={`pointer-events-auto absolute left-[60px] bottom-[84px] z-[27] h-[42px] px-1.5 rounded-[12px] backdrop-blur-[16px] border inline-flex items-center gap-0.5 shadow-[0_14px_34px_rgba(0,0,0,0.82)] max-w-[calc(100%-72px)] overflow-x-auto no-scrollbar ${
                isLightCanvas
                  ? 'bg-[rgba(255,255,255,0.92)] border-[#0F172A]/[0.14] text-[#1E293B]'
                  : 'bg-[rgba(22,23,28,0.86)] border-white/[0.13] text-[#E4E4E7]'
              }`}
            >
              {/* 6-dot vertical drag grip */}
              <div
                onPointerDown={handleDrawGripDown}
                onPointerMove={handleDrawGripMove}
                onPointerUp={handleDrawGripUp}
                onPointerCancel={handleDrawGripUp}
                className="w-5 h-full flex items-center justify-center text-[#71717A] cursor-grab active:cursor-grabbing touch-none shrink-0"
                title="Drag toolbar"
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

              {(
                [
                  {
                    id: 'brush' as DrawingToolType,
                    label: 'Brush',
                    icon: <Pencil className="w-[17px] h-[17px]" strokeWidth={1.65} />,
                  },
                  {
                    id: 'trendline' as DrawingToolType,
                    label: 'Trend Line',
                    icon: (
                      <svg
                        viewBox="0 0 20 20"
                        className="w-[18px] h-[18px]"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                      >
                        <line x1="4.5" y1="15.5" x2="15.5" y2="4.5" />
                        <circle cx="4.5" cy="15.5" r="1.8" fill="currentColor" />
                        <circle cx="15.5" cy="4.5" r="1.8" fill="currentColor" />
                      </svg>
                    ),
                  },
                  {
                    id: 'ray' as DrawingToolType,
                    label: 'Ray / Callout',
                    icon: (
                      <svg
                        viewBox="0 0 20 20"
                        className="w-[18px] h-[18px]"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.55"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M12.5 3.5 16.5 7.5 8 16H4v-4l8.5-8.5Z" />
                        <path d="M4 17.5h12" />
                      </svg>
                    ),
                  },
                  {
                    id: 'fib' as DrawingToolType,
                    label: 'Patterns / Fib',
                    icon: (
                      <svg
                        viewBox="0 0 20 20"
                        className="w-[18px] h-[18px]"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.55"
                        strokeLinejoin="round"
                      >
                        <polygon points="10,3 17,8.2 14.3,16.5 5.7,16.5 3,8.2" />
                      </svg>
                    ),
                  },
                  {
                    id: 'rect' as DrawingToolType,
                    label: 'Rectangle Zone',
                    icon: (
                      <svg
                        viewBox="0 0 20 20"
                        className="w-[18px] h-[18px]"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.55"
                      >
                        <rect x="4.5" y="4.5" width="11" height="11" rx="1" />
                        <circle cx="4.5" cy="4.5" r="1.4" fill="currentColor" />
                        <circle cx="15.5" cy="4.5" r="1.4" fill="currentColor" />
                        <circle cx="4.5" cy="15.5" r="1.4" fill="currentColor" />
                        <circle cx="15.5" cy="15.5" r="1.4" fill="currentColor" />
                      </svg>
                    ),
                  },
                  {
                    id: 'ruler' as DrawingToolType,
                    label: 'Measure',
                    icon: <Ruler className="w-[17px] h-[17px]" strokeWidth={1.65} />,
                  },
                ] as const
              ).map((tool) => {
                const active = activeTool === tool.id;
                return (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() =>
                      onSelectTool(active ? 'cursor' : tool.id)
                    }
                    aria-label={tool.label}
                    title={tool.label}
                    className={`w-[36px] h-[36px] rounded-[9px] flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#2563EB]/25 text-[#60A5FA]'
                        : isLightCanvas
                          ? 'hover:bg-[#0F172A]/[0.07]'
                          : 'hover:bg-white/[0.08]'
                    }`}
                  >
                    {tool.icon}
                  </button>
                );
              })}

              {/* Clear all drawings (Trash) */}
              <button
                type="button"
                onClick={onClearDrawings}
                aria-label="Remove all drawings"
                title="Remove all drawings"
                className={`w-[36px] h-[36px] rounded-[9px] flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                  isLightCanvas
                    ? 'hover:bg-[#F23645]/12 hover:text-[#DC2626]'
                    : 'hover:bg-[#F23645]/18 hover:text-[#F23645]'
                }`}
              >
                <Trash2 className="w-[17px] h-[17px]" strokeWidth={1.65} />
              </button>
            </div>
          )}

          {/* Bottom-Right Subtle Hexagon Scale Trigger */}
          <div className="absolute bottom-[6px] right-[14px] z-[26]">
            <button
              type="button"
              onClick={() => setScaleMenuOpen((v) => !v)}
              aria-label="Scale mode"
              className={`w-6 h-6 flex items-center justify-center cursor-pointer ${
                isLightCanvas
                  ? 'text-[#475569] hover:text-[#0F172A]'
                  : 'text-[#8E8E93] hover:text-white'
              }`}
            >
              <svg
                viewBox="0 0 20 20"
                className="w-4 h-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
              >
                <path d="M10 2.5 16.5 6.25v7.5L10 17.5l-6.5-3.75v-7.5L10 2.5Z" />
                <circle cx="10" cy="10" r="2.2" />
              </svg>
            </button>
            {scaleMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setScaleMenuOpen(false)}
                />
                <div
                  className={`absolute right-0 bottom-full mb-2 w-[166px] rounded-[11px] border p-1.5 z-50 text-[12px] ${popoverSurfaceCls}`}
                >
                  {(
                    [
                      {id: 'normal', label: 'Regular (Auto)'},
                      {id: 'logarithmic', label: 'Logarithmic (Log)'},
                      {id: 'percentage', label: 'Percentage (%)'},
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        onChangeScaleMode(opt.id);
                        setScaleMenuOpen(false);
                      }}
                      className={`w-full px-2.5 py-2 rounded-[7px] text-left flex items-center justify-between cursor-pointer ${
                        scaleMode === opt.id
                          ? 'bg-[#2563EB]/20 text-[#60A5FA] font-semibold'
                          : isLightCanvas
                            ? 'hover:bg-[#0F172A]/[0.06]'
                            : 'hover:bg-white/[0.06]'
                      }`}
                    >
                      <span>{opt.label}</span>
                      {scaleMode === opt.id && <Check className="w-3.5 h-3.5" />}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </main>

        {/* =============================================================== */}
        {/* TWO-CAPSULE NATIVE BOTTOM DOCK (EXACT 1:1 REFERENCE REPLICA)    */}
        {/* Left Pill: Markets + Positions(0) | Right Pill: Draw + History + ... */}
        {/* =============================================================== */}
        <nav
          data-testid="mobile-bottom-nav"
          aria-label="Mobile terminal navigation"
          className="wvt4-mobile-bottom-dock flex items-center justify-center gap-2.5"
          style={{
            position: 'fixed',
            left: '12px',
            right: '12px',
            bottom: '22px',
            padding: 0,
            margin: 0,
            zIndex: 50,
          }}
        >
          {/* LEFT CAPSULE (2 ICONS: Markets & Positions with numeric badge) */}
          <div
            data-testid="mobile-dock-pill-left"
            className="h-[44px] flex-1 max-w-[168px] rounded-full bg-[#1B1D22]/94 backdrop-blur-md border border-white/[0.10] shadow-[0_8px_24px_rgba(0,0,0,0.55)] px-2.5 grid grid-cols-2 items-center"
          >
            {/* 1. Markets */}
            <button
              type="button"
              data-testid="mobile-nav-markets"
              aria-label="Markets"
              title="Markets"
              onClick={() =>
                setSheetView((v) => (v === 'markets' ? null : 'markets'))
              }
              className={`h-[38px] rounded-full flex items-center justify-center cursor-pointer transition-colors active:scale-95 ${
                sheetView === 'markets'
                  ? 'text-white bg-white/[0.09]'
                  : 'text-[#E4E4E7] hover:text-white'
              }`}
            >
              <svg
                viewBox="0 0 22 22"
                className="w-[20px] h-[20px]"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.65"
                strokeLinecap="round"
              >
                <path d="M5 4v3M5 13v5" />
                <rect x="3.2" y="7" width="3.6" height="6" rx="0.7" />
                <path d="M11 3v4M11 14v4" />
                <rect x="9.2" y="7" width="3.6" height="7" rx="0.7" />
                <path d="M17 6v3M17 15v4" />
                <rect x="15.2" y="9" width="3.6" height="6" rx="0.7" />
              </svg>
            </button>

            {/* 2. Positions (Briefcase + Count Badge) */}
            <button
              type="button"
              data-testid="mobile-nav-positions"
              aria-label="Positions"
              title="Positions"
              onClick={() =>
                setSheetView((v) => (v === 'positions' ? null : 'positions'))
              }
              className={`h-[38px] rounded-full flex items-center justify-center cursor-pointer transition-colors active:scale-95 ${
                sheetView === 'positions'
                  ? 'text-white bg-white/[0.09]'
                  : 'text-[#E4E4E7] hover:text-white'
              }`}
            >
              <span className="relative inline-flex items-center justify-center">
                <Briefcase className="w-[19px] h-[19px]" strokeWidth={1.65} />
                <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#E4E4E7] text-[#09090B] text-[9.5px] font-extrabold font-mono leading-none flex items-center justify-center shadow-sm">
                  {positions.length}
                </span>
              </span>
            </button>
          </div>

          {/* RIGHT CAPSULE (3 ICONS: Draw, History & More ...) */}
          <div
            data-testid="mobile-dock-pill-right"
            className="h-[44px] flex-[1.35] max-w-[214px] rounded-full bg-[#1B1D22]/94 backdrop-blur-md border border-white/[0.10] shadow-[0_8px_24px_rgba(0,0,0,0.55)] px-2 grid grid-cols-3 items-center"
          >
            {/* 3. Draw */}
            <button
              type="button"
              data-testid="mobile-nav-draw"
              aria-label="Drawing tools"
              title="Drawing tools"
              onClick={() => {
                setSheetView(null);
                setDrawToolbarVisible((v) => !v);
              }}
              className={`h-[38px] rounded-full flex items-center justify-center cursor-pointer transition-colors active:scale-95 ${
                drawToolbarVisible
                  ? 'text-[#38D4B8] bg-[#38D4B8]/12'
                  : 'text-[#E4E4E7] hover:text-white'
              }`}
            >
              <Pencil className="w-[18px] h-[18px]" strokeWidth={1.7} />
            </button>

            {/* 4. History */}
            <button
              type="button"
              data-testid="mobile-nav-history"
              aria-label="Trade history"
              title="Trade history"
              onClick={() =>
                setSheetView((v) => (v === 'history' ? null : 'history'))
              }
              className={`h-[38px] rounded-full flex items-center justify-center cursor-pointer transition-colors active:scale-95 ${
                sheetView === 'history'
                  ? 'text-white bg-white/[0.09]'
                  : 'text-[#E4E4E7] hover:text-white'
              }`}
            >
              <History className="w-[18px] h-[18px]" strokeWidth={1.7} />
            </button>

            {/* 5. More (...) */}
            <button
              type="button"
              data-testid="mobile-nav-more"
              aria-label="More options"
              title="More options"
              onClick={() =>
                setSheetView((v) => (v === 'more' ? null : 'more'))
              }
              className={`h-[38px] rounded-full flex items-center justify-center cursor-pointer transition-colors active:scale-95 ${
                sheetView === 'more'
                  ? 'text-white bg-white/[0.09]'
                  : 'text-[#E4E4E7] hover:text-white'
              }`}
            >
              <MoreHorizontal className="w-[19px] h-[19px]" strokeWidth={1.9} />
            </button>
          </div>
        </nav>

        {/* =============================================================== */}
        {/* SLIDE-UP NATIVE SHEETS (MARKETS / POSITIONS / ORDERS / HISTORY) */}
        {/* =============================================================== */}
        {sheetView && (
          <div className="fixed inset-0 z-[60] flex flex-col justify-end bg-black/60 backdrop-blur-[2px]">
            <div
              className="flex-1"
              onClick={() => setSheetView(null)}
              aria-hidden="true"
            />
            <div className="max-h-[72dvh] rounded-t-[24px] bg-[#111216] border-t border-white/[0.10] shadow-[0_-20px_50px_rgba(0,0,0,0.88)] flex flex-col overflow-hidden pb-2">
              <div className="w-10 h-1 rounded-full bg-white/20 mx-auto mt-2.5 mb-1.5" />
              <div className="px-4 py-2.5 border-b border-white/[0.08] flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar text-[12px]">
                  {(
                    [
                      {id: 'markets', label: 'Markets'},
                      {id: 'positions', label: `Positions (${positions.length})`},
                      {id: 'orders', label: `Orders (${pendingOrders.length})`},
                      {id: 'history', label: `History (${history.length})`},
                      {id: 'more', label: 'More'},
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSheetView(t.id)}
                      className={`px-3 h-8 rounded-[8px] font-medium whitespace-nowrap cursor-pointer ${
                        sheetView === t.id
                          ? 'bg-white/[0.12] text-white font-semibold'
                          : 'text-[#8E8E93] hover:text-white'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {onBackToDashboard && (
                    <button
                      type="button"
                      onClick={() => {
                        setSheetView(null);
                        onBackToDashboard();
                      }}
                      title="Back to Dashboard"
                      className="h-8 px-2.5 rounded-[8px] bg-white/[0.07] text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <LayoutDashboard className="w-3.5 h-3.5" />
                      <span>Desk</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setSheetView(null)}
                    aria-label="Close sheet"
                    className="w-8 h-8 rounded-[8px] text-[#A1A1AA] hover:text-white hover:bg-white/[0.07] flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto divide-y divide-white/[0.06]">
                {sheetView === 'markets' && (
                  <div className="p-3.5 space-y-3">
                    <div className="relative">
                      <Search className="w-4 h-4 text-[#8E8E93] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={marketQuery}
                        onChange={(e) => setMarketQuery(e.target.value)}
                        placeholder="Search Forex, Gold, Indices, Crypto..."
                        className="w-full h-10 pl-9 pr-3 rounded-[10px] bg-[#0A0B0E] border border-white/[0.10] text-sm text-white outline-none focus:border-[#38D4B8]/50"
                      />
                    </div>
                    <div className="space-y-1.5">
                      {filteredMarkets.slice(0, 24).map((m) => {
                        const up = Number(m.changePct || 0) >= 0;
                        return (
                          <button
                            key={m.symbol}
                            type="button"
                            onClick={() => {
                              onSelectSymbol(m.symbol);
                              setSheetView(null);
                            }}
                            className={`w-full px-3 py-2.5 rounded-[11px] border flex items-center justify-between gap-3 text-left cursor-pointer ${
                              m.symbol === activeSymbol
                                ? 'bg-white/[0.10] border-white/20'
                                : 'bg-[#0C0D11] border-white/[0.06] hover:bg-white/[0.05]'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <MinimalAssetIcon symbol={m.symbol} size="sm" />
                              <div className="min-w-0">
                                <div className="text-[13px] font-bold text-white truncate">
                                  {m.pair}
                                </div>
                                <div className="text-[11px] text-[#8E8E93] truncate">
                                  {m.name}
                                </div>
                              </div>
                            </div>
                            <div className="text-right font-mono tabular-nums shrink-0">
                              <div className="text-[13px] font-bold text-white">
                                {formatTradePrice(m.price, m.decimals)}
                              </div>
                              <div
                                className={`text-[11px] font-semibold ${
                                  up ? 'text-[#089981]' : 'text-[#F23645]'
                                }`}
                              >
                                {up ? '+' : ''}
                                {Number(m.changePct || 0).toFixed(2)}%
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {sheetView === 'positions' && (
                  <>
                    {positions.length > 0 && onCloseAllPositions && (
                      <div className="px-4 py-2 flex items-center justify-between bg-white/[0.02]">
                        <span className="text-[11.5px] text-[#A1A1AA]">
                          Active exposure ({positions.length})
                        </span>
                        <button
                          type="button"
                          onClick={() => void onCloseAllPositions()}
                          className="px-3 h-7 rounded-[7px] bg-[#F23645]/20 border border-[#F23645]/40 text-[#FF6B78] text-[11px] font-bold cursor-pointer"
                        >
                          Close All
                        </button>
                      </div>
                    )}
                    {positions.length === 0 ? (
                      <div className="py-10 text-center text-xs text-[#8E8E93]">
                        No open positions. Use BUY or SELL to trade.
                      </div>
                    ) : (
                      positions.map((pos) => (
                        <div
                          key={pos.id}
                          className="px-4 py-3 flex items-center justify-between gap-2 text-xs font-mono"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-sans font-bold text-white text-[13px]">
                                {pos.pair}
                              </span>
                              <span
                                className={
                                  pos.side === 'buy'
                                    ? 'text-[#089981] font-bold'
                                    : 'text-[#F23645] font-bold'
                                }
                              >
                                {pos.side === 'buy' ? 'Long +' : 'Short -'}
                                {Number(pos.quantity).toFixed(
                                  Number(pos.quantity) < 1 ? 2 : 1,
                                )}
                              </span>
                            </div>
                            <div className="text-[11px] text-[#8E8E93] mt-0.5">
                              {formatTradePrice(pos.entryPrice, decimals)} →{' '}
                              {formatTradePrice(pos.mark, decimals)}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span
                              className={`font-bold tabular-nums mr-1 ${
                                pos.pnlUsd >= 0
                                  ? 'text-[#089981]'
                                  : 'text-[#F23645]'
                              }`}
                            >
                              {formatUsdSigned(pos.pnlUsd)}
                            </span>
                            {onBreakEven && (
                              <button
                                type="button"
                                onClick={() => void onBreakEven(pos.id)}
                                className="px-2 h-7 rounded-[6px] bg-white/[0.08] border border-white/10 text-[10.5px] font-bold text-white cursor-pointer"
                              >
                                B/E
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => void onClosePosition(pos.id)}
                              className="px-2.5 h-7 rounded-[6px] bg-[#F23645]/20 border border-[#F23645]/45 text-[10.5px] font-bold text-[#FF6B78] cursor-pointer"
                            >
                              Close
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </>
                )}

                {sheetView === 'orders' &&
                  (pendingOrders.length === 0 ? (
                    <div className="py-10 text-center text-xs text-[#8E8E93]">
                      No pending orders.
                    </div>
                  ) : (
                    pendingOrders.map((ord) => (
                      <div
                        key={ord.id}
                        className="px-4 py-3 flex items-center justify-between text-xs font-mono"
                      >
                        <div>
                          <span className="font-sans font-bold text-white">
                            {ord.pair}
                          </span>{' '}
                          <span className="text-[#A1A1AA]">
                            {ord.orderType.toUpperCase()} @{' '}
                            {formatTradePrice(ord.entryPrice, decimals)}
                          </span>
                        </div>
                        {onCancelPending && (
                          <button
                            type="button"
                            onClick={() => void onCancelPending(ord.id)}
                            className="px-2.5 h-7 rounded-[6px] bg-white/[0.08] text-white text-[11px] font-semibold cursor-pointer"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    ))
                  ))}

                {sheetView === 'history' &&
                  (history.length === 0 ? (
                    <div className="py-10 text-center text-xs text-[#8E8E93]">
                      No closed trades yet.
                    </div>
                  ) : (
                    history.slice(0, 30).map((h) => {
                      const pnl = Number(h.realizedPnlUsd ?? 0);
                      return (
                        <div
                          key={h.id}
                          className="px-4 py-3 flex items-center justify-between text-xs font-mono"
                        >
                          <div>
                            <div className="font-sans font-bold text-white">
                              {h.pair}{' '}
                              <span className="font-normal text-[#8E8E93]">
                                · {h.side === 'buy' ? 'Long' : 'Short'}
                              </span>
                            </div>
                            <div className="text-[11px] text-[#8E8E93] mt-0.5">
                              {formatTradePrice(h.entryPrice, decimals)} →{' '}
                              {formatTradePrice(
                                h.closePrice ?? h.entryPrice,
                                decimals,
                              )}
                            </div>
                          </div>
                          <span
                            className={`font-bold tabular-nums ${
                              pnl >= 0 ? 'text-[#089981]' : 'text-[#F23645]'
                            }`}
                          >
                            {formatUsdSigned(pnl)}
                          </span>
                        </div>
                      );
                    })
                  ))}

                {sheetView === 'more' && (
                  <div className="p-4 space-y-3">
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          setSheetView(null);
                          setBuySellVisible((v) => !v);
                        }}
                        className="h-12 px-3.5 rounded-[12px] bg-[#181A20] border border-white/[0.08] text-xs font-semibold text-white inline-flex items-center gap-2 cursor-pointer"
                      >
                        <ArrowLeftRight className="w-4 h-4 text-[#38D4B8]" />
                        <span>
                          {buySellVisible ? 'Hide BUY / SELL' : 'Show BUY / SELL'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setSheetView(null);
                          onOpenIndicators();
                        }}
                        className="h-12 px-3.5 rounded-[12px] bg-[#181A20] border border-white/[0.08] text-xs font-semibold text-white inline-flex items-center gap-2 cursor-pointer"
                      >
                        <SlidersHorizontal className="w-4 h-4 text-[#60A5FA]" />
                        <span>Indicators</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setSheetView(null);
                          onOpenAlerts();
                        }}
                        className="h-12 px-3.5 rounded-[12px] bg-[#181A20] border border-white/[0.08] text-xs font-semibold text-white inline-flex items-center gap-2 cursor-pointer"
                      >
                        <Bell className="w-4 h-4 text-[#FBBF24]" />
                        <span>Price Alerts ({activeAlertsCount})</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setSheetView(null);
                          onOpenSettings();
                        }}
                        className="h-12 px-3.5 rounded-[12px] bg-[#181A20] border border-white/[0.08] text-xs font-semibold text-white inline-flex items-center gap-2 cursor-pointer"
                      >
                        <Settings className="w-4 h-4 text-[#A1A1AA]" />
                        <span>Chart Settings</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setSheetView(null);
                          onToggleFullscreen();
                        }}
                        className="h-12 px-3.5 rounded-[12px] bg-[#181A20] border border-white/[0.08] text-xs font-semibold text-white inline-flex items-center gap-2 cursor-pointer"
                      >
                        <Maximize2 className="w-4 h-4 text-[#A1A1AA]" />
                        <span>{isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setSheetView(null);
                          onOpenTransfer();
                        }}
                        className="h-12 px-3.5 rounded-[12px] bg-[#181A20] border border-white/[0.08] text-xs font-semibold text-white inline-flex items-center gap-2 cursor-pointer"
                      >
                        <Briefcase className="w-4 h-4 text-[#34D399]" />
                        <span>Transfer Funds</span>
                      </button>
                    </div>

                    {accounts.length > 1 && onSelectAccount && (
                      <div className="pt-2 border-t border-white/[0.08] space-y-1.5">
                        <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#8E8E93]">
                          Switch Trading Account
                        </div>
                        {accounts.map((acct) => (
                          <button
                            key={acct.id}
                            type="button"
                            onClick={() => {
                              onSelectAccount(acct);
                              setSheetView(null);
                            }}
                            className={`w-full px-3 py-2.5 rounded-[10px] border flex items-center justify-between text-xs cursor-pointer ${
                              activeAccount?.id === acct.id
                                ? 'bg-white/[0.10] border-white/20 text-white font-bold'
                                : 'bg-[#0C0D11] border-white/[0.06] text-[#D4D4D8]'
                            }`}
                          >
                            <span className="font-mono">{acct.accountCode}</span>
                            <span className="font-mono tabular-nums">
                              ${acct.balanceUsd.toLocaleString('en-US', {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between text-[10.5px] font-mono text-[#71717A]">
                      <span>GOGX Terminal</span>
                      <span data-testid="wvt4-build-version">Build v4.0.5</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  },
);

WillMobilePrivateBankTerminal.displayName = 'WillMobilePrivateBankTerminal';
