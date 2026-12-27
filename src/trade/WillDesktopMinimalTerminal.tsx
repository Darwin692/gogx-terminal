import {
  ArrowLeftRight,
  BookOpen,
  Calendar,
  Camera,
  Check,
  ChevronDown,
  Cloud,
  LayoutDashboard,
  LayoutGrid,
  Maximize2,
  Minimize2,
  MoreHorizontal,
  Pause,
  Play,
  Redo2,
  Search,
  Settings,
  SkipForward,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {TvAlertIcon, TvIndicatorsIcon} from './TradingViewIcons';
import {MarketStatusPill} from './MarketStatusPill';
import {getMarketScheduleStatus} from './marketHours';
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
  type WillTradeCandleStyle,
  type WillTradeMarketItem,
  type WillTradePosition,
  type WillTradeTimeframe,
} from './tradeTypes';
import {WillDesktopLeftDrawingRail} from './WillDesktopLeftDrawingRail';
import {WillDesktopQuickToolsBar} from './WillDesktopQuickToolsBar';
import {
  WillFloatingBuySellWidget,
  type FloatingAtmConfig,
  type FloatingExecutionSettings,
} from './WillFloatingBuySellWidget';
import {WillFloatingIndicatorList} from './WillFloatingIndicatorList';
import type {EditableIndicatorKey} from './WillIndicatorEditorModal';

const DESKTOP_TIMEFRAME_OPTIONS: Array<{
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

const DATE_RANGE_PRESETS: Array<{id: string; label: string; bars: number}> = [
  {id: '1D', label: '1D', bars: 48},
  {id: '5D', label: '5D', bars: 92},
  {id: '1M', label: '1M', bars: 140},
  {id: '3M', label: '3M', bars: 220},
  {id: 'YTD', label: 'YTD', bars: 340},
];

interface SavedTemplateItem {
  id: string;
  name: string;
  candleStyle: WillTradeCandleStyle;
  indicators: Partial<ChartIndicatorsState>;
  builtIn?: boolean;
}

interface SavedLayoutItem {
  id: string;
  name: string;
  updatedAt: string;
  symbol: string;
  timeframe: WillTradeTimeframe;
  tfLabel: string;
  candleStyle: WillTradeCandleStyle;
  indicators: ChartIndicatorsState;
  widgetPos: {x: number; y: number} | null;
}

const BUILTIN_TEMPLATES: SavedTemplateItem[] = [
  {
    id: 'builtin-clean',
    name: 'Clean Price Action',
    candleStyle: 'candles',
    builtIn: true,
    indicators: {
      ema20: false,
      ema50: false,
      sma200: false,
      bollinger: false,
      vwap: false,
      rsi: false,
      macd: false,
      volumeProfile: false,
      heatmap: false,
      volume: true,
    },
  },
  {
    id: 'builtin-ema-trend',
    name: 'EMA 20/50 Trend Flow',
    candleStyle: 'candles',
    builtIn: true,
    indicators: {
      ema20: true,
      ema50: true,
      sma200: false,
      bollinger: false,
      rsi: false,
      macd: false,
      vwap: false,
      volume: true,
    },
  },
  {
    id: 'builtin-rsi-bb',
    name: 'Bollinger + RSI Momentum',
    candleStyle: 'candles',
    builtIn: true,
    indicators: {
      ema20: true,
      ema50: false,
      bollinger: true,
      rsi: true,
      macd: false,
      volume: true,
    },
  },
  {
    id: 'builtin-heikin-smc',
    name: 'Heikin Ashi · Institutional Flow',
    candleStyle: 'heikin_ashi',
    builtIn: true,
    indicators: {
      ema20: true,
      ema50: true,
      vwap: true,
      volumeProfile: true,
      volume: true,
    },
  },
];

const CUSTOM_TEMPLATES_STORAGE_KEY = 'willvestia_desktop_templates_v1';
const SAVED_LAYOUTS_STORAGE_KEY = 'willvestia_desktop_layouts_v1';
const FLOATING_WIDGET_POS_KEY = 'willvestia_desktop_buysell_pos_v1';

interface EnrichedPosition extends WillTradePosition {
  mark: number;
  pnlUsd: number;
  pnlPct: number;
}

/**
 * Dual overlapping currency / asset icon matching the desktop TradingView screenshot
 * (e.g. overlapping EU blue star circle + US flag circle for EURUSD, Gold bullion for XAUUSD).
 */
export function MinimalAssetIcon({
  symbol,
  size = 'md',
}: {
  symbol: string;
  size?: 'xs' | 'sm' | 'md';
}) {
  const sym = symbol.toUpperCase();
  const dim =
    size === 'xs'
      ? 'w-5 h-5'
      : size === 'sm'
        ? 'w-6 h-6'
        : 'w-7 h-7';
  const isGold = sym === 'XAUUSD' || sym === 'GOLD';

  if (isGold) {
    return (
      <span
        className={`${dim} rounded-full bg-[#F5B700] flex items-center justify-center shrink-0 shadow-sm`}
      >
        <svg viewBox="0 0 24 24" className="w-[68%] h-[68%]" fill="none">
          <path d="M9.2 6.5h5.6l1.3 4.2H7.9l1.3-4.2Z" fill="#FFFDF5" />
          <path d="M5.2 12.2h5.5l1.2 4.3H4l1.2-4.3Z" fill="#FFFDF5" />
          <path d="M13.3 12.2h5.5l1.2 4.3h-7.9l1.2-4.3Z" fill="#FFFDF5" />
        </svg>
      </span>
    );
  }

  // Dual overlapping flag circle for major Forex pairs (EURUSD, GBPUSD, USDJPY, etc.)
  const isEurUsd = sym === 'EURUSD';
  const isGbpUsd = sym === 'GBPUSD';
  const isUsdJpy = sym === 'USDJPY';
  const isForex6 =
    isEurUsd ||
    isGbpUsd ||
    isUsdJpy ||
    ['AUDUSD', 'USDCAD', 'USDCHF', 'NZDUSD', 'EURGBP', 'EURJPY', 'GBPJPY'].includes(
      sym,
    );

  if (isForex6) {
    const outerW =
      size === 'xs'
        ? 'w-[24px] h-[20px]'
        : size === 'sm'
          ? 'w-[26px] h-[22px]'
          : 'w-[30px] h-[26px]';
    const circleDim =
      size === 'xs'
        ? 'w-[14px] h-[14px]'
        : size === 'sm'
          ? 'w-[16px] h-[16px]'
          : 'w-[18px] h-[18px]';
    const baseCode = sym.slice(0, 3);
    const quoteCode = sym.slice(3, 6);

    const renderMiniFlag = (ccy: string) => {
      if (ccy === 'USD') {
        return (
          <svg viewBox="0 0 18 18" className="w-full h-full">
            <rect width="18" height="18" fill="#B22234" />
            <rect y="2.6" width="18" height="1.8" fill="#FFFFFF" />
            <rect y="6.2" width="18" height="1.8" fill="#FFFFFF" />
            <rect y="9.8" width="18" height="1.8" fill="#FFFFFF" />
            <rect y="13.4" width="18" height="1.8" fill="#FFFFFF" />
            <rect width="9" height="9.2" fill="#3C3B6E" />
            <circle cx="2.5" cy="2.5" r="0.7" fill="#FFFFFF" />
            <circle cx="5.2" cy="2.5" r="0.7" fill="#FFFFFF" />
            <circle cx="7.4" cy="2.5" r="0.7" fill="#FFFFFF" />
            <circle cx="3.8" cy="4.8" r="0.7" fill="#FFFFFF" />
            <circle cx="6.4" cy="4.8" r="0.7" fill="#FFFFFF" />
            <circle cx="2.5" cy="7" r="0.7" fill="#FFFFFF" />
            <circle cx="5.2" cy="7" r="0.7" fill="#FFFFFF" />
            <circle cx="7.4" cy="7" r="0.7" fill="#FFFFFF" />
          </svg>
        );
      }
      if (ccy === 'EUR') {
        return (
          <svg viewBox="0 0 18 18" className="w-full h-full">
            <rect width="18" height="18" fill="#1D4ED8" />
            <circle
              cx="9"
              cy="9"
              r="5.2"
              fill="none"
              stroke="#FACC15"
              strokeWidth="1.2"
              strokeDasharray="1.3 1.9"
            />
            <text
              x="9"
              y="11.5"
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="7.5"
              fontWeight="800"
              fontFamily="sans-serif"
            >
              €
            </text>
          </svg>
        );
      }
      if (ccy === 'GBP') {
        return (
          <svg viewBox="0 0 18 18" className="w-full h-full">
            <rect width="18" height="18" fill="#1E3A8A" />
            <path d="M0 0L18 18M18 0L0 18" stroke="#FFFFFF" strokeWidth="2.5" />
            <path d="M9 0V18M0 9H18" stroke="#FFFFFF" strokeWidth="4" />
            <path d="M9 0V18M0 9H18" stroke="#DC2626" strokeWidth="2" />
          </svg>
        );
      }
      if (ccy === 'JPY') {
        return (
          <svg viewBox="0 0 18 18" className="w-full h-full">
            <rect width="18" height="18" fill="#FFFFFF" />
            <circle cx="9" cy="9" r="4.5" fill="#DC2626" />
          </svg>
        );
      }
      return (
        <span className="w-full h-full bg-[#27272A] text-white text-[7px] font-bold flex items-center justify-center">
          {ccy.slice(0, 2)}
        </span>
      );
    };

    return (
      <span className={`relative inline-block ${outerW} shrink-0`}>
        {/* Quote currency circle (top-right) */}
        <span
          className={`absolute right-0 top-0 ${circleDim} rounded-full overflow-hidden ring-1 ring-black/60 shadow-sm`}
        >
          {renderMiniFlag(quoteCode)}
        </span>
        {/* Base currency circle (bottom-left overlapping) */}
        <span
          className={`absolute left-0 bottom-0 ${circleDim} rounded-full overflow-hidden ring-[1.5px] ring-[#000000] shadow-sm`}
        >
          {renderMiniFlag(baseCode)}
        </span>
      </span>
    );
  }

  const isBtc = sym.startsWith('BTC');
  const isEth = sym.startsWith('ETH');
  const isSol = sym.startsWith('SOL');
  const badgeBg = isBtc
    ? 'bg-[#F7931A] text-white'
    : isEth
      ? 'bg-[#627EEA] text-white'
      : isSol
        ? 'bg-[#14F195] text-[#050507]'
        : 'bg-[#27272A] text-[#E4E4E7] border border-white/10';

  return (
    <span
      className={`${dim} rounded-full ${badgeBg} flex items-center justify-center shrink-0 text-[9px] font-extrabold font-mono tracking-tight`}
    >
      {sym.slice(0, 2)}
    </span>
  );
}

export interface WillDesktopMinimalTerminalProps {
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
  magnetEnabled: boolean;
  onToggleMagnet: () => void;
  stayInDrawingMode: boolean;
  onToggleStayInDrawingMode: () => void;
  drawingsLocked: boolean;
  onToggleDrawingsLocked: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  replayActive: boolean;
  replayPlaying: boolean;
  replaySpeed: 1 | 2 | 5;
  replayBarInfo: {current: number; total: number};
  onToggleReplay: () => void;
  onReplayTogglePlay: () => void;
  onReplayStep: () => void;
  onReplayChangeSpeed: (speed: 1 | 2 | 5) => void;
  onZoomIn: () => void;
  onSelectDateRange: (label: string, bars: number) => void;
  activeDateRange: string;
  onSnapshot: () => void;
  onToggleFullscreen: () => void;
  activeAlertsCount: number;
  positions: EnrichedPosition[];
  pendingOrders: WillTradePosition[];
  history: WillTradePosition[];
  workspaceView: 'chart' | 'calendar';
  calendarNode?: React.ReactNode;
  onToggleWorkspaceView: () => void;
  onBackToDashboard?: () => void;
  onSelectAccount?: (acct: WillTradeAccount) => void;
  onSelectSymbol: (sym: string) => void;
  onSelectTimeframe: (tf: WillTradeTimeframe, label: string) => void;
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
  onNotify?: (text: string, tone?: 'ok' | 'err' | 'info') => void;
  chartBackground?: string;
  indicators: ChartIndicatorsState;
  onChangeIndicators: React.Dispatch<React.SetStateAction<ChartIndicatorsState>>;
  onEditIndicator?: (key: EditableIndicatorKey) => void;
  chartNode: React.ReactNode;
}

export const WillDesktopMinimalTerminal: React.FC<
  WillDesktopMinimalTerminalProps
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
    magnetEnabled,
    onToggleMagnet,
    stayInDrawingMode,
    onToggleStayInDrawingMode,
    drawingsLocked,
    onToggleDrawingsLocked,
    canUndo,
    canRedo,
    onUndo,
    onRedo,
    replayActive,
    replayPlaying,
    replaySpeed,
    replayBarInfo,
    onToggleReplay,
    onReplayTogglePlay,
    onReplayStep,
    onReplayChangeSpeed,
    onZoomIn,
    onSelectDateRange,
    activeDateRange,
    onSnapshot,
    onToggleFullscreen,
    activeAlertsCount,
    positions,
    pendingOrders,
    history,
    workspaceView,
    calendarNode,
    onToggleWorkspaceView,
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
    onNotify,
    chartBackground = '#000000',
    indicators,
    onChangeIndicators,
    onEditIndicator,
    chartNode,
  }) => {
    const stageRef = useRef<HTMLDivElement | null>(null);

    // Floating Draggable Buy/Sell Widget state (visible by default matching screenshot, remembers position)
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
          const raw = window.localStorage.getItem(FLOATING_WIDGET_POS_KEY);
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
        window.localStorage.setItem(
          FLOATING_WIDGET_POS_KEY,
          JSON.stringify(next),
        );
      } catch {
        // ignore
      }
    }, []);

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

    // Top bar & dock popovers
    const [topMenu, setTopMenu] = useState<
      null | 'tf' | 'style' | 'templates' | 'save'
    >(null);
    const [dockTfOpen, setDockTfOpen] = useState(false);
    const [scaleMenuOpen, setScaleMenuOpen] = useState(false);
    const [moreMenuOpen, setMoreMenuOpen] = useState(false);
    const [drawerTab, setDrawerTab] = useState<
      null | 'positions' | 'orders' | 'history' | 'markets' | 'depth'
    >(null);
    const [marketQuery, setMarketQuery] = useState('');
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [justSaved, setJustSaved] = useState(false);

    // Custom Templates (persisted in localStorage)
    const [customTemplates, setCustomTemplates] = useState<SavedTemplateItem[]>(
      () => {
        try {
          const raw = window.localStorage.getItem(CUSTOM_TEMPLATES_STORAGE_KEY);
          if (!raw) return [];
          const parsed = JSON.parse(raw);
          return Array.isArray(parsed) ? parsed : [];
        } catch {
          return [];
        }
      },
    );
    const [newTemplateName, setNewTemplateName] = useState('');

    // Saved Layouts (persisted in localStorage)
    const [savedLayouts, setSavedLayouts] = useState<SavedLayoutItem[]>(() => {
      try {
        const raw = window.localStorage.getItem(SAVED_LAYOUTS_STORAGE_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    });
    const [activeLayoutName, setActiveLayoutName] = useState<string>('Main');
    const [newLayoutName, setNewLayoutName] = useState('');

    useEffect(() => {
      const onFsChange = () => {
        setIsFullscreen(Boolean(document.fullscreenElement));
      };
      document.addEventListener('fullscreenchange', onFsChange);
      return () => document.removeEventListener('fullscreenchange', onFsChange);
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

    // Instant order handler respecting ATM SL%/TP% settings
    const handleFloatingExecute = useCallback(
      (side: 'buy' | 'sell') => {
        if (submittingOrder) return;
        if (activeMarket.marketOpen === false) {
          const sched = getMarketScheduleStatus(
            activeMarket.symbol,
            activeMarket.category,
          );
          onNotify?.(
            sched.closedOrderMessage ||
              `Market Closed — Trading resumes at ${activeMarket.nextSessionText || 'next session'}`,
            'err',
          );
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
        activeMarket.symbol,
        activeMarket.category,
        activeMarket.nextSessionText,
        onNotify,
        riskUsd,
        askPrice,
        bidPrice,
        atmConfig,
        atr14,
        decimals,
        onPlaceTicketOrder,
      ],
    );

    // Templates helpers
    const handleSaveTemplate = () => {
      const name = newTemplateName.trim();
      if (!name) return;
      const item: SavedTemplateItem = {
        id: `tpl-${Date.now()}`,
        name,
        candleStyle,
        indicators: {...indicators},
      };
      const next = [item, ...customTemplates].slice(0, 12);
      setCustomTemplates(next);
      setNewTemplateName('');
      try {
        window.localStorage.setItem(
          CUSTOM_TEMPLATES_STORAGE_KEY,
          JSON.stringify(next),
        );
      } catch {
        // ignore
      }
      onNotify?.(`Template "${name}" saved.`, 'ok');
    };

    const handleApplyTemplate = (tpl: SavedTemplateItem) => {
      onChangeCandleStyle(tpl.candleStyle);
      onChangeIndicators((prev) => ({
        ...prev,
        ...tpl.indicators,
      }));
      setTopMenu(null);
      onNotify?.(`Applied template: ${tpl.name}`, 'ok');
    };

    const handleDeleteTemplate = (id: string) => {
      const next = customTemplates.filter((t) => t.id !== id);
      setCustomTemplates(next);
      try {
        window.localStorage.setItem(
          CUSTOM_TEMPLATES_STORAGE_KEY,
          JSON.stringify(next),
        );
      } catch {
        // ignore
      }
    };

    // Layout Save/Load helpers
    const persistLayouts = (next: SavedLayoutItem[]) => {
      setSavedLayouts(next);
      try {
        window.localStorage.setItem(
          SAVED_LAYOUTS_STORAGE_KEY,
          JSON.stringify(next),
        );
      } catch {
        // ignore
      }
    };

    const handleQuickSaveLayout = (customName?: string) => {
      const targetName = (customName || activeLayoutName || 'Main').trim();
      const layout: SavedLayoutItem = {
        id: `lay-${targetName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
        name: targetName,
        updatedAt: new Date().toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit',
        }),
        symbol: activeSymbol,
        timeframe,
        tfLabel: activeTfLabel,
        candleStyle,
        indicators: {...indicators},
        widgetPos,
      };
      const filtered = savedLayouts.filter((l) => l.name !== targetName);
      persistLayouts([layout, ...filtered].slice(0, 10));
      setActiveLayoutName(targetName);
      setNewLayoutName('');
      setJustSaved(true);
      window.setTimeout(() => setJustSaved(false), 1800);
      onNotify?.(`Layout "${targetName}" saved.`, 'ok');
    };

    const handleLoadLayout = (layout: SavedLayoutItem) => {
      onSelectSymbol(layout.symbol);
      onSelectTimeframe(layout.timeframe, layout.tfLabel);
      onChangeCandleStyle(layout.candleStyle);
      onChangeIndicators(layout.indicators);
      if (layout.widgetPos) handleChangeWidgetPos(layout.widgetPos);
      setActiveLayoutName(layout.name);
      setTopMenu(null);
      onNotify?.(`Loaded layout "${layout.name}".`, 'ok');
    };

    const handleDeleteLayout = (id: string) => {
      persistLayouts(savedLayouts.filter((l) => l.id !== id));
    };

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

    const depthRows = useMemo(() => {
      const baseBid = bidPrice > 0 ? bidPrice : activeMarket.price * 0.9996;
      const baseAsk = askPrice > 0 ? askPrice : activeMarket.price * 1.0004;
      const step = Math.max(
        baseBid * 0.00018,
        Math.pow(10, -Math.min(4, Math.max(2, decimals))),
      );
      return [0, 1, 2, 3, 4, 5].map((mult) => ({
        id: mult,
        bidPrice: baseBid - mult * step,
        bidSize: 160 + ((mult * 37 + 40) % 190),
        askSize: 150 + ((mult * 53 + 30) % 210),
        askPrice: baseAsk + mult * step,
      }));
    }, [askPrice, bidPrice, activeMarket.price, decimals]);

    // Theme-adaptive classes for top floating TradingView bar
    const topBtnCls = (active = false) =>
      `h-[30px] px-2.5 rounded-[7px] inline-flex items-center gap-1.5 text-[12.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
        isLightCanvas
          ? active
            ? 'bg-[#0F172A]/12 text-[#0F172A] font-semibold'
            : 'text-[#334155] hover:text-[#0F172A] hover:bg-[#0F172A]/[0.07]'
          : active
            ? 'bg-white/[0.12] text-white font-semibold'
            : 'text-[#D4D4D8] hover:text-white hover:bg-white/[0.07]'
      }`;

    const topDividerCls = isLightCanvas
      ? 'h-4 w-px bg-[#0F172A]/[0.14] mx-0.5 shrink-0'
      : 'h-4 w-px bg-white/[0.12] mx-0.5 shrink-0';

    const popoverSurfaceCls = isLightCanvas
      ? 'bg-[rgba(255,255,255,0.97)] border-[#0F172A]/[0.14] text-[#0F172A] shadow-[0_18px_46px_rgba(15,23,42,0.18)]'
      : 'bg-[rgba(16,17,22,0.96)] border-white/[0.11] text-[#E4E4E7] shadow-[0_22px_56px_rgba(0,0,0,0.92)]';

    return (
      <div
        data-testid="will-desktop-minimal-terminal"
        className="flex flex-col h-full w-full bg-[#0B0E11] text-[#E4E4E7] min-h-0 overflow-hidden select-none"
      >
        {/* =============================================================== */}
        {/* LAYER 1: 100% FULL-BLEED CHART WITH CLEAN BOTTOM EDGE           */}
        {/* =============================================================== */}
        <main
          ref={stageRef}
          style={{backgroundColor: chartBackground}}
          className="relative flex-1 min-h-0 w-full overflow-hidden z-10"
        >
          {workspaceView === 'calendar' && calendarNode ? (
            <div className="w-full h-full overflow-y-auto bg-[#000000] pt-16">
              {calendarNode}
            </div>
          ) : (
            <>
              {/* Edge-to-Edge Live Chart */}
              <div
                style={{backgroundColor: chartBackground}}
                className="absolute inset-0 w-full h-full z-0"
              >
                {chartNode}
              </div>

              {/* ========================================================= */}
              {/* LEFT FLOATING VERTICAL DRAWING RAIL (SOLID MATTE BLACK)   */}
              {/* ========================================================= */}
              <WillDesktopLeftDrawingRail
                activeTool={activeTool}
                onSelectTool={onSelectTool}
                magnetEnabled={magnetEnabled}
                onToggleMagnet={onToggleMagnet}
                stayInDrawingMode={stayInDrawingMode}
                onToggleStayInDrawingMode={onToggleStayInDrawingMode}
                drawingsLocked={drawingsLocked}
                onToggleDrawingsLocked={onToggleDrawingsLocked}
                onZoomIn={onZoomIn}
                onClearDrawings={onClearDrawings}
                isLightCanvas={isLightCanvas}
              />

              {/* ========================================================= */}
              {/* DYNAMIC ACTIVE INDICATOR COUNTER (> N) DIRECTLY BELOW     */}
              {/* ASSET HEADER & RIGHT OF LEFT DRAWING RAIL                 */}
              {/* ========================================================= */}
              <div className="pointer-events-none absolute left-[62px] top-[66px] z-[24]">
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

              {/* ========================================================= */}
              {/* DRAGGABLE HORIZONTAL QUICK-TOOLS BAR (SOLID MATTE BLACK)  */}
              {/* ========================================================= */}
              <WillDesktopQuickToolsBar
                containerRef={stageRef}
                activeTool={activeTool}
                onSelectTool={onSelectTool}
              />

              {/* ========================================================= */}
              {/* FLOATING BAR REPLAY PLAYBACK CONTROLS (WHEN ACTIVE)       */}
              {/* ========================================================= */}
              {replayActive && (
                <div
                  data-testid="desktop-replay-bar"
                  className="pointer-events-auto absolute left-1/2 -translate-x-1/2 top-[64px] z-[29] h-[38px] px-3 rounded-[10px] bg-[rgba(16,18,24,0.92)] backdrop-blur-[14px] border border-[#3B82F6]/35 shadow-[0_14px_34px_rgba(0,0,0,0.85)] flex items-center gap-2 text-[11.5px]"
                >
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#60A5FA] pr-1">
                    <span className="w-2 h-2 rounded-full bg-[#3B82F6] animate-pulse" />
                    Replay
                  </span>
                  <span className="h-4 w-px bg-white/10" />
                  <button
                    type="button"
                    onClick={onReplayTogglePlay}
                    className="h-7 px-2.5 rounded-[6px] bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    {replayPlaying ? (
                      <>
                        <Pause className="w-3.5 h-3.5" />
                        <span>Pause</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" />
                        <span>Play</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={onReplayStep}
                    title="Step forward 1 candle"
                    className="h-7 px-2 rounded-[6px] bg-white/[0.08] hover:bg-white/[0.14] text-white inline-flex items-center gap-1 cursor-pointer"
                  >
                    <SkipForward className="w-3.5 h-3.5" />
                    <span>Step</span>
                  </button>
                  <div className="inline-flex items-center gap-0.5 bg-black/40 rounded-[6px] p-0.5 border border-white/[0.08]">
                    {([1, 2, 5] as const).map((spd) => (
                      <button
                        key={spd}
                        type="button"
                        onClick={() => onReplayChangeSpeed(spd)}
                        className={`px-1.5 h-6 rounded-[4px] font-mono text-[10.5px] cursor-pointer ${
                          replaySpeed === spd
                            ? 'bg-white/[0.16] text-white font-bold'
                            : 'text-[#8E8E93] hover:text-white'
                        }`}
                      >
                        {spd}x
                      </button>
                    ))}
                  </div>
                  <span className="font-mono text-[11px] text-[#A1A1AA] tabular-nums px-1">
                    {replayBarInfo.current}/{replayBarInfo.total}
                  </span>
                  <button
                    type="button"
                    onClick={onToggleReplay}
                    className="h-7 px-2 rounded-[6px] text-[#F23645] hover:bg-[#F23645]/15 font-semibold cursor-pointer"
                  >
                    Exit
                  </button>
                </div>
              )}

              {/* ========================================================= */}
              {/* DRAGGABLE FLOATING GOGX BUY / SELL WIDGET             */}
              {/* ========================================================= */}
              <WillFloatingBuySellWidget
                visible={buySellVisible}
                onClose={() => setBuySellVisible(false)}
                containerRef={stageRef}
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

              {/* ========================================================= */}
              {/* BOTTOM-RIGHT CIRCULAR `⇄` TOGGLE BUTTON (ICON ONLY)       */}
              {/* ========================================================= */}
              <button
                type="button"
                data-testid="desktop-buy-sell-toggle"
                onClick={() => setBuySellVisible((v) => !v)}
                aria-label={
                  buySellVisible
                    ? 'Hide Buy / Sell widget'
                    : 'Show Buy / Sell widget'
                }
                title={
                  buySellVisible
                    ? 'Hide Buy / Sell widget'
                    : 'Show Buy / Sell widget'
                }
                className={`absolute right-[84px] bottom-[28px] z-[25] w-[42px] h-[42px] rounded-full bg-[#0B0E11] hover:bg-[#171B22] border text-white flex items-center justify-center transition-all cursor-pointer shadow-[0_10px_28px_rgba(0,0,0,0.45)] ${
                  buySellVisible ? 'border-white/[0.20]' : 'border-white/[0.12]'
                }`}
              >
                <ArrowLeftRight
                  className="w-[18px] h-[18px] text-white"
                  strokeWidth={1.85}
                />
              </button>

              {/* Bottom-Right Subtle Hexagon Scale Popover Trigger */}
              <div className="absolute bottom-[6px] right-[18px] z-[26]">
                <button
                  type="button"
                  onClick={() => setScaleMenuOpen((v) => !v)}
                  aria-label="Scale mode settings"
                  title="Price scale mode (Auto / Log / %)"
                  className={`w-5 h-5 flex items-center justify-center cursor-pointer ${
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
                      className={`absolute right-0 bottom-full mb-2 w-[168px] rounded-[10px] border p-1.5 z-50 text-[11.5px] ${popoverSurfaceCls}`}
                    >
                      <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-[#8E8E93]">
                        Price Scale
                      </div>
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
                          className={`w-full px-2 py-1.5 rounded-[6px] text-left flex items-center justify-between cursor-pointer ${
                            scaleMode === opt.id
                              ? 'bg-[#2563EB]/20 text-[#60A5FA] font-semibold'
                              : isLightCanvas
                                ? 'hover:bg-[#0F172A]/[0.06]'
                                : 'hover:bg-white/[0.06]'
                          }`}
                        >
                          <span>{opt.label}</span>
                          {scaleMode === opt.id && (
                            <Check className="w-3.5 h-3.5" />
                          )}
                        </button>
                      ))}
                      <div className="my-1 h-px bg-white/[0.08]" />
                      <button
                        type="button"
                        onClick={() => {
                          setScaleMenuOpen(false);
                          onOpenSettings();
                        }}
                        className={`w-full px-2 py-1.5 rounded-[6px] text-left flex items-center gap-2 cursor-pointer ${
                          isLightCanvas
                            ? 'hover:bg-[#0F172A]/[0.06]'
                            : 'hover:bg-white/[0.06]'
                        }`}
                      >
                        <Settings className="w-3.5 h-3.5 text-[#8E8E93]" />
                        <span>Chart Settings...</span>
                      </button>
                    </div>
                  </>
                )}
              </div>

              {/* ========================================================= */}
              {/* FLOATING DRAWER: POSITIONS / ORDERS / HISTORY / MARKETS   */}
              {/* ========================================================= */}
              {drawerTab && (
                <div className="pointer-events-auto absolute bottom-[76px] left-1/2 -translate-x-1/2 w-[min(780px,calc(100%-128px))] max-h-[250px] rounded-[12px] bg-[rgba(16,16,20,0.95)] backdrop-blur-[18px] border border-white/[0.10] shadow-[0_20px_54px_rgba(0,0,0,0.9)] flex flex-col overflow-hidden z-[28]">
                  <div className="px-3.5 py-2 border-b border-white/[0.08] flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-[11.5px]">
                      {(
                        [
                          {
                            id: 'positions',
                            label: `Positions (${positions.length})`,
                          },
                          {
                            id: 'orders',
                            label: `Orders (${pendingOrders.length})`,
                          },
                          {
                            id: 'history',
                            label: `History (${history.length})`,
                          },
                          {id: 'markets', label: 'Markets'},
                          {id: 'depth', label: 'Order Book'},
                        ] as const
                      ).map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setDrawerTab(t.id)}
                          className={`px-2.5 h-7 rounded-[6px] font-medium transition-colors cursor-pointer ${
                            drawerTab === t.id
                              ? 'bg-white/[0.11] text-white font-semibold'
                              : 'text-[#8E8E93] hover:text-white'
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-2">
                      {drawerTab === 'positions' &&
                        positions.length > 0 &&
                        onCloseAllPositions && (
                          <button
                            type="button"
                            onClick={() => void onCloseAllPositions()}
                            className="px-2.5 h-6 rounded-[6px] bg-[#F23645]/20 hover:bg-[#F23645]/30 border border-[#F23645]/40 text-[10.5px] font-bold text-[#FF6B78] cursor-pointer"
                          >
                            Close All ({positions.length})
                          </button>
                        )}
                      <button
                        type="button"
                        onClick={() => setDrawerTab(null)}
                        aria-label="Close drawer"
                        className="w-7 h-7 rounded-[6px] text-[#A1A1AA] hover:text-white hover:bg-white/[0.06] flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="flex-1 overflow-y-auto divide-y divide-white/[0.06]">
                    {drawerTab === 'positions' &&
                      (positions.length === 0 ? (
                        <div className="py-7 text-center text-xs text-[#8E8E93]">
                          No open positions. Use BUY or SELL to open a trade.
                        </div>
                      ) : (
                        positions.map((pos) => (
                          <div
                            key={pos.id}
                            className="px-4 py-2 flex items-center justify-between gap-3 text-xs font-mono"
                          >
                            <div className="flex items-center gap-3">
                              <span className="font-sans font-bold text-white">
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
                              <span className="text-[#A1A1AA]">
                                {formatTradePrice(pos.entryPrice, decimals)} →{' '}
                                {formatTradePrice(pos.mark, decimals)}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span
                                className={`font-bold tabular-nums ${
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
                                  className="px-2 h-6 rounded-[5px] bg-[#1E1E22] hover:bg-[#27272D] border border-white/10 text-[10.5px] font-bold text-white cursor-pointer"
                                >
                                  B/E
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => void onClosePosition(pos.id)}
                                className="px-2.5 h-6 rounded-[5px] bg-[#F23645]/20 hover:bg-[#F23645]/30 border border-[#F23645]/45 text-[10.5px] font-bold text-[#FF6B78] cursor-pointer"
                              >
                                Close
                              </button>
                            </div>
                          </div>
                        ))
                      ))}

                    {drawerTab === 'orders' &&
                      (pendingOrders.length === 0 ? (
                        <div className="py-7 text-center text-xs text-[#8E8E93]">
                          No pending orders.
                        </div>
                      ) : (
                        pendingOrders.map((ord) => (
                          <div
                            key={ord.id}
                            className="px-4 py-2 flex items-center justify-between text-xs font-mono"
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
                                className="px-2.5 h-6 rounded-[5px] bg-[#1E1E22] border border-white/10 text-white text-[10.5px] cursor-pointer"
                              >
                                Cancel
                              </button>
                            )}
                          </div>
                        ))
                      ))}

                    {drawerTab === 'history' &&
                      (history.length === 0 ? (
                        <div className="py-7 text-center text-xs text-[#8E8E93]">
                          No closed trades yet.
                        </div>
                      ) : (
                        history.slice(0, 30).map((h) => {
                          const pnl = Number(h.realizedPnlUsd ?? 0);
                          return (
                            <div
                              key={h.id}
                              className="px-4 py-2 flex items-center justify-between text-xs font-mono"
                            >
                              <div className="flex items-center gap-3">
                                <span className="font-sans font-bold text-white">
                                  {h.pair}
                                </span>
                                <span className="text-[#A1A1AA]">
                                  {h.side === 'buy' ? 'Long' : 'Short'} ·{' '}
                                  {formatTradePrice(h.entryPrice, decimals)} →{' '}
                                  {formatTradePrice(
                                    h.closePrice ?? h.entryPrice,
                                    decimals,
                                  )}
                                </span>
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

                    {drawerTab === 'markets' && (
                      <div className="p-3 space-y-2">
                        <div className="relative">
                          <Search className="w-3.5 h-3.5 text-[#8E8E93] absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            value={marketQuery}
                            onChange={(e) => setMarketQuery(e.target.value)}
                            placeholder="Search symbol..."
                            className="w-full h-8 pl-8 pr-3 rounded-[7px] bg-[#0B0B0D] border border-white/[0.09] text-xs text-white outline-none focus:border-white/25"
                          />
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                          {filteredMarkets.slice(0, 18).map((m) => (
                            <button
                              key={m.symbol}
                              type="button"
                              onClick={() => {
                                onSelectSymbol(m.symbol);
                                setDrawerTab(null);
                              }}
                              className={`px-2.5 py-2 rounded-[7px] border flex items-center justify-between text-left text-xs cursor-pointer ${
                                m.symbol === activeSymbol
                                  ? 'bg-white/[0.10] border-white/20 text-white'
                                  : 'bg-[#0C0C0E] border-white/[0.06] text-[#D4D4D8] hover:bg-white/[0.05]'
                              }`}
                            >
                              <span className="font-bold truncate">
                                {m.pair}
                              </span>
                              <span className="font-mono tabular-nums text-[11px] text-[#A1A1AA]">
                                {formatTradePrice(m.price, m.decimals)}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {drawerTab === 'depth' && (
                      <div className="p-3 text-xs font-mono tabular-nums">
                        <div className="grid grid-cols-4 text-[10.5px] text-[#8E8E93] pb-1 border-b border-white/[0.08]">
                          <span>Bid</span>
                          <span className="text-right pr-3">Size</span>
                          <span className="pl-3">Ask Size</span>
                          <span className="text-right">Ask</span>
                        </div>
                        {depthRows.map((row) => (
                          <div
                            key={row.id}
                            className="grid grid-cols-4 py-1 border-b border-white/[0.04]"
                          >
                            <span className="text-white">
                              {formatTradePrice(row.bidPrice, decimals)}
                            </span>
                            <span className="text-right pr-3 text-[#089981]">
                              {row.bidSize}
                            </span>
                            <span className="pl-3 text-[#F23645]">
                              {row.askSize}
                            </span>
                            <span className="text-right text-white">
                              {formatTradePrice(row.askPrice, decimals)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}

          {/* =============================================================== */}
          {/* LAYER 2: TOP FLOATING TRADINGVIEW TOOLBAR (SINGLE CLEAN ROW)    */}
          {/* =============================================================== */}
          <header
            data-testid="desktop-top-toolbar"
            className="pointer-events-none absolute inset-x-0 top-0 z-30 pl-4 pr-[96px] pt-2.5 flex items-center justify-between gap-3"
          >
            {/* Left + Center TradingView Controls */}
            <div className="pointer-events-auto flex items-center gap-1.5 min-w-0 flex-wrap">
              {/* Asset Icon + Full Pair Name + Timeframe Selector + Live Price */}
              <div className="relative flex items-center gap-2.5 pr-1">
                <button
                  type="button"
                  data-testid="desktop-symbol-selector"
                  onClick={onOpenSymbolPicker}
                  title="Switch instrument"
                  className="flex items-center gap-2.5 text-left cursor-pointer group"
                >
                  <MinimalAssetIcon symbol={activeSymbol} size="md" />
                  <div className="leading-tight">
                    <div
                      className={`text-[14px] font-bold tracking-[-0.015em] whitespace-nowrap ${
                        isLightCanvas
                          ? 'text-[#0F172A]'
                          : 'text-white drop-shadow-[0_1px_6px_rgba(0,0,0,0.85)]'
                      }`}
                    >
                      {instrumentDisplayName}
                    </div>
                    <div
                      className={`mt-0.5 flex items-center gap-2 text-[11.5px] font-mono font-medium tabular-nums leading-tight ${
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

                {/* TradingView-style Market Status Pill (● + ≈) */}
                <MarketStatusPill
                  symbol={activeSymbol}
                  category={activeMarket.category}
                  marketOpen={activeMarket.marketOpen}
                  isLightCanvas={isLightCanvas}
                />

                {/* Timeframe Dropdown Trigger (`· 1h ▾`) */}
                <div className="relative flex items-center">
                  <button
                    type="button"
                    data-testid="desktop-tf-trigger"
                    onClick={() =>
                      setTopMenu((m) => (m === 'tf' ? null : 'tf'))
                    }
                    className={`h-[24px] px-1.5 rounded-[6px] inline-flex items-center gap-1 text-[13px] font-medium cursor-pointer transition-colors ${
                      isLightCanvas
                        ? 'text-[#334155] hover:text-[#0F172A] hover:bg-[#0F172A]/[0.07]'
                        : 'text-[#D4D4D8] hover:text-white hover:bg-white/[0.08]'
                    }`}
                  >
                    <span className="text-[#71717A] mr-0.5">·</span>
                    <span>{activeTfLabel}</span>
                    <ChevronDown className="w-3.5 h-3.5 text-[#8E8E93]" />
                  </button>

                  {topMenu === 'tf' && (
                    <>
                      <div
                        className="fixed inset-0 z-40"
                        onClick={() => setTopMenu(null)}
                      />
                      <div
                        className={`absolute left-0 top-full mt-2 w-[176px] rounded-[11px] border p-1.5 z-50 ${popoverSurfaceCls}`}
                      >
                        <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-[#8E8E93]">
                          Timeframe
                        </div>
                        {DESKTOP_TIMEFRAME_OPTIONS.map((item) => {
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
                                setTopMenu(null);
                              }}
                              className={`w-full px-2.5 py-1.5 rounded-[7px] text-left text-[12px] flex items-center justify-between cursor-pointer ${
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

              <span className={topDividerCls} />

              {/* Chart Style Selector (Candles / Hollow / Bars / Line / Area / Heikin Ashi) */}
              <div className="relative">
                <button
                  type="button"
                  data-testid="desktop-chart-style-trigger"
                  onClick={() =>
                    setTopMenu((m) => (m === 'style' ? null : 'style'))
                  }
                  title="Chart style"
                  className={topBtnCls(topMenu === 'style')}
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
                  <ChevronDown className="w-3 h-3 text-[#8E8E93]" />
                </button>

                {topMenu === 'style' && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setTopMenu(null)}
                    />
                    <div
                      className={`absolute left-0 top-full mt-2 w-[178px] rounded-[11px] border p-1.5 z-50 ${popoverSurfaceCls}`}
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
                            setTopMenu(null);
                          }}
                          className={`w-full px-2.5 py-1.5 rounded-[7px] text-left text-[12px] flex items-center justify-between cursor-pointer ${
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
              </div>

              <span className={topDividerCls} />

              {/* fx Indicators */}
              <button
                type="button"
                data-testid="desktop-indicators-btn"
                onClick={onOpenIndicators}
                className={topBtnCls(false)}
              >
                <TvIndicatorsIcon className="w-[17px] h-[17px]" />
                <span>Indicators</span>
              </button>

              {/* Templates Dropdown */}
              <div className="relative">
                <button
                  type="button"
                  data-testid="desktop-templates-btn"
                  onClick={() =>
                    setTopMenu((m) => (m === 'templates' ? null : 'templates'))
                  }
                  className={topBtnCls(topMenu === 'templates')}
                >
                  <LayoutGrid className="w-[15px] h-[15px]" strokeWidth={1.7} />
                  <span>Templates</span>
                </button>

                {topMenu === 'templates' && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setTopMenu(null)}
                    />
                    <div
                      className={`absolute left-0 top-full mt-2 w-[260px] rounded-[12px] border p-2.5 z-50 space-y-2.5 ${popoverSurfaceCls}`}
                    >
                      <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#8E8E93] px-1">
                        Indicator Templates
                      </div>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={newTemplateName}
                          onChange={(e) => setNewTemplateName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleSaveTemplate();
                          }}
                          placeholder="Save current setup as..."
                          className={`flex-1 h-7 px-2 rounded-[6px] border text-[11.5px] outline-none ${
                            isLightCanvas
                              ? 'bg-[#F8FAFC] border-[#CBD5E1] text-[#0F172A]'
                              : 'bg-[#0B0B0E] border-white/[0.11] text-white'
                          }`}
                        />
                        <button
                          type="button"
                          onClick={handleSaveTemplate}
                          className="h-7 px-2.5 rounded-[6px] bg-[#089981] hover:bg-[#078570] text-white text-[11px] font-semibold cursor-pointer"
                        >
                          Save
                        </button>
                      </div>

                      {customTemplates.length > 0 && (
                        <div className="space-y-1">
                          <div className="text-[9.5px] font-bold uppercase tracking-wider text-[#8E8E93] px-1">
                            My Templates
                          </div>
                          {customTemplates.map((tpl) => (
                            <div
                              key={tpl.id}
                              className="flex items-center justify-between gap-1 rounded-[7px] hover:bg-white/[0.06] pr-1"
                            >
                              <button
                                type="button"
                                onClick={() => handleApplyTemplate(tpl)}
                                className="flex-1 px-2 py-1.5 text-left text-[12px] truncate cursor-pointer"
                              >
                                {tpl.name}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteTemplate(tpl.id)}
                                aria-label={`Delete ${tpl.name}`}
                                className="p-1 text-[#8E8E93] hover:text-[#F23645] cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="space-y-1 pt-1 border-t border-white/[0.08]">
                        <div className="text-[9.5px] font-bold uppercase tracking-wider text-[#8E8E93] px-1">
                          Presets
                        </div>
                        {BUILTIN_TEMPLATES.map((tpl) => (
                          <button
                            key={tpl.id}
                            type="button"
                            onClick={() => handleApplyTemplate(tpl)}
                            className={`w-full px-2 py-1.5 rounded-[7px] text-left text-[12px] flex items-center justify-between cursor-pointer ${
                              isLightCanvas
                                ? 'hover:bg-[#0F172A]/[0.06]'
                                : 'hover:bg-white/[0.06]'
                            }`}
                          >
                            <span>{tpl.name}</span>
                            <span className="text-[10px] font-mono text-[#8E8E93]">
                              Apply
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                )}
              </div>

              <span className={topDividerCls} />

              {/* Alert */}
              <button
                type="button"
                data-testid="desktop-alert-btn"
                onClick={onOpenAlerts}
                className={topBtnCls(false)}
              >
                <TvAlertIcon className="w-[16px] h-[16px]" />
                <span>Alert</span>
                {activeAlertsCount > 0 && (
                  <span className="ml-0.5 px-1.5 h-[16px] rounded-full bg-[#2563EB]/25 text-[#60A5FA] text-[10px] font-mono font-bold inline-flex items-center">
                    {activeAlertsCount}
                  </span>
                )}
              </button>

              {/* Replay */}
              <button
                type="button"
                data-testid="desktop-replay-btn"
                onClick={onToggleReplay}
                className={topBtnCls(replayActive)}
              >
                <svg
                  viewBox="0 0 18 18"
                  className="w-[15px] h-[15px]"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M4 3.5v11" />
                  <path d="M8 4.2 14.5 9 8 13.8V4.2Z" />
                </svg>
                <span>Replay</span>
              </button>

              <span className={topDividerCls} />

              {/* Undo / Redo */}
              <div className="inline-flex items-center gap-0.5">
                <button
                  type="button"
                  data-testid="desktop-undo-btn"
                  onClick={onUndo}
                  disabled={!canUndo}
                  title="Undo drawing (Ctrl+Z)"
                  aria-label="Undo drawing"
                  className={`w-[28px] h-[28px] rounded-[7px] flex items-center justify-center transition-colors ${
                    canUndo
                      ? isLightCanvas
                        ? 'text-[#334155] hover:text-[#0F172A] hover:bg-[#0F172A]/[0.07] cursor-pointer'
                        : 'text-[#D4D4D8] hover:text-white hover:bg-white/[0.08] cursor-pointer'
                      : 'text-[#52525B] opacity-55 cursor-not-allowed'
                  }`}
                >
                  <Undo2 className="w-[15px] h-[15px]" strokeWidth={1.7} />
                </button>
                <button
                  type="button"
                  data-testid="desktop-redo-btn"
                  onClick={onRedo}
                  disabled={!canRedo}
                  title="Redo drawing (Ctrl+Y)"
                  aria-label="Redo drawing"
                  className={`w-[28px] h-[28px] rounded-[7px] flex items-center justify-center transition-colors ${
                    canRedo
                      ? isLightCanvas
                        ? 'text-[#334155] hover:text-[#0F172A] hover:bg-[#0F172A]/[0.07] cursor-pointer'
                        : 'text-[#D4D4D8] hover:text-white hover:bg-white/[0.08] cursor-pointer'
                      : 'text-[#52525B] opacity-55 cursor-not-allowed'
                  }`}
                >
                  <Redo2 className="w-[15px] h-[15px]" strokeWidth={1.7} />
                </button>
              </div>
            </div>

            {/* Top-Right Controls: Save ▾ | Settings ⚙ | Fullscreen ⛶ */}
            <div className="pointer-events-auto flex items-center gap-1 shrink-0">
              {/* Save Cloud Dropdown */}
              <div className="relative">
                <button
                  type="button"
                  data-testid="desktop-save-layout-btn"
                  onClick={() =>
                    setTopMenu((m) => (m === 'save' ? null : 'save'))
                  }
                  className={topBtnCls(topMenu === 'save')}
                >
                  {justSaved ? (
                    <Check className="w-[15px] h-[15px] text-[#089981]" />
                  ) : (
                    <Cloud className="w-[16px] h-[16px]" strokeWidth={1.6} />
                  )}
                  <span>{justSaved ? 'Saved' : 'Save'}</span>
                  <ChevronDown className="w-3 h-3 text-[#8E8E93]" />
                </button>

                {topMenu === 'save' && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setTopMenu(null)}
                    />
                    <div
                      className={`absolute right-0 top-full mt-2 w-[268px] rounded-[12px] border p-2.5 z-50 space-y-2.5 ${popoverSurfaceCls}`}
                    >
                      <div className="flex items-center justify-between px-1">
                        <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#8E8E93]">
                          Chart Layouts
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            handleQuickSaveLayout(activeLayoutName);
                            setTopMenu(null);
                          }}
                          className="text-[11px] font-semibold text-[#089981] hover:underline cursor-pointer"
                        >
                          Quick Save
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={newLayoutName}
                          onChange={(e) => setNewLayoutName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && newLayoutName.trim()) {
                              handleQuickSaveLayout(newLayoutName);
                            }
                          }}
                          placeholder="New layout name..."
                          className={`flex-1 h-7 px-2 rounded-[6px] border text-[11.5px] outline-none ${
                            isLightCanvas
                              ? 'bg-[#F8FAFC] border-[#CBD5E1] text-[#0F172A]'
                              : 'bg-[#0B0B0E] border-white/[0.11] text-white'
                          }`}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            handleQuickSaveLayout(
                              newLayoutName.trim() || activeLayoutName,
                            )
                          }
                          className="h-7 px-2.5 rounded-[6px] bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[11px] font-semibold cursor-pointer"
                        >
                          Save
                        </button>
                      </div>

                      {savedLayouts.length > 0 ? (
                        <div className="space-y-1 pt-1 border-t border-white/[0.08] max-h-44 overflow-y-auto">
                          {savedLayouts.map((lay) => (
                            <div
                              key={lay.id}
                              className="flex items-center justify-between gap-1 rounded-[7px] hover:bg-white/[0.06] pr-1"
                            >
                              <button
                                type="button"
                                onClick={() => handleLoadLayout(lay)}
                                className="flex-1 px-2 py-1.5 text-left cursor-pointer"
                              >
                                <div className="text-[12px] font-semibold truncate">
                                  {lay.name}
                                </div>
                                <div className="text-[10px] font-mono text-[#8E8E93]">
                                  {lay.symbol} · {lay.tfLabel} · {lay.updatedAt}
                                </div>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteLayout(lay.id)}
                                aria-label={`Delete ${lay.name}`}
                                className="p-1 text-[#8E8E93] hover:text-[#F23645] cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="text-[11px] text-[#8E8E93] px-1 py-1">
                          Save your current symbol, indicators, style &amp; widget
                          position for 1-click recall.
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>

              <span className={topDividerCls} />

              {/* Layout / Workspace Switch */}
              <button
                type="button"
                onClick={onToggleWorkspaceView}
                title="Switch workspace view"
                aria-label="Switch workspace view"
                className={`w-[30px] h-[30px] rounded-[7px] flex items-center justify-center transition-colors cursor-pointer ${
                  isLightCanvas
                    ? 'text-[#334155] hover:text-[#0F172A] hover:bg-[#0F172A]/[0.07]'
                    : 'text-[#D4D4D8] hover:text-white hover:bg-white/[0.08]'
                }`}
              >
                <LayoutGrid className="w-[16px] h-[16px]" strokeWidth={1.65} />
              </button>

              {/* Settings Gear */}
              <button
                type="button"
                data-testid="desktop-top-settings-btn"
                onClick={onOpenSettings}
                title="Chart settings"
                aria-label="Chart settings"
                className={`w-[30px] h-[30px] rounded-[7px] flex items-center justify-center transition-colors cursor-pointer ${
                  isLightCanvas
                    ? 'text-[#334155] hover:text-[#0F172A] hover:bg-[#0F172A]/[0.07]'
                    : 'text-[#D4D4D8] hover:text-white hover:bg-white/[0.08]'
                }`}
              >
                <Settings className="w-[17px] h-[17px]" strokeWidth={1.65} />
              </button>

              {/* Fullscreen Toggle */}
              <button
                type="button"
                data-testid="desktop-fullscreen-btn"
                onClick={onToggleFullscreen}
                title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen mode'}
                aria-label="Toggle fullscreen"
                className={`w-[30px] h-[30px] rounded-[7px] flex items-center justify-center transition-colors cursor-pointer ${
                  isLightCanvas
                    ? 'text-[#334155] hover:text-[#0F172A] hover:bg-[#0F172A]/[0.07]'
                    : 'text-[#D4D4D8] hover:text-white hover:bg-white/[0.08]'
                }`}
              >
                {isFullscreen ? (
                  <Minimize2 className="w-[16px] h-[16px]" strokeWidth={1.65} />
                ) : (
                  <Maximize2 className="w-[16px] h-[16px]" strokeWidth={1.65} />
                )}
              </button>

              {/* Chart Snapshot Camera */}
              <button
                type="button"
                data-testid="desktop-top-camera-btn"
                onClick={onSnapshot}
                title="Take chart snapshot"
                aria-label="Take chart snapshot"
                className={`w-[30px] h-[30px] rounded-[7px] flex items-center justify-center transition-colors cursor-pointer ${
                  isLightCanvas
                    ? 'text-[#334155] hover:text-[#0F172A] hover:bg-[#0F172A]/[0.07]'
                    : 'text-[#D4D4D8] hover:text-white hover:bg-white/[0.08]'
                }`}
              >
                <Camera className="w-[16px] h-[16px]" strokeWidth={1.65} />
              </button>
            </div>
          </header>
        </main>

        {/* =============================================================== */}
        {/* LAYER 3: BOTTOM DESKTOP DOCK (SOLID MATTE BLACK #0B0E11)        */}
        {/* =============================================================== */}
        <footer
          data-testid="desktop-bottom-dock"
          className="h-[52px] shrink-0 bg-[#0B0E11] border-t border-white/[0.08] px-4 flex items-center justify-between gap-3 relative z-30"
        >
          {/* Left Capsule: Symbol + Timeframe (`XAUUSD 1h`) */}
          <div className="relative h-[38px] pl-1.5 pr-3 rounded-full bg-[#14171D] border border-white/[0.09] inline-flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenSymbolPicker}
              className="inline-flex items-center gap-2 cursor-pointer hover:opacity-90"
            >
              <MinimalAssetIcon symbol={activeSymbol} size="sm" />
              <span className="text-[13px] font-bold text-white tracking-tight">
                {activeSymbol}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setDockTfOpen((v) => !v)}
              className="text-[12.5px] font-medium text-[#8E8E93] hover:text-white transition-colors cursor-pointer"
            >
              {activeTfLabel}
            </button>

            {dockTfOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setDockTfOpen(false)}
                />
                <div className="absolute left-0 bottom-full mb-2.5 p-2 rounded-[12px] bg-[#16161A] border border-white/[0.11] shadow-[0_18px_45px_rgba(0,0,0,0.92)] z-50 flex items-center gap-1">
                  {DESKTOP_TIMEFRAME_OPTIONS.map((item) => {
                    const isActive =
                      timeframe === item.tf ||
                      activeTfLabel.toLowerCase() === item.label.toLowerCase();
                    return (
                      <button
                        key={item.tf}
                        type="button"
                        onClick={() => {
                          onSelectTimeframe(item.tf, item.label);
                          setDockTfOpen(false);
                        }}
                        className={`px-2.5 h-7 rounded-[7px] text-[12px] font-mono cursor-pointer transition-colors ${
                          isActive
                            ? 'bg-white text-black font-bold'
                            : 'text-[#A1A1AA] hover:text-white hover:bg-white/[0.07]'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          {/* Center Capsule: Date Range Zoom (`1D | 5D | 1M | 3M | YTD`) */}
          <div
            data-testid="desktop-range-capsule"
            className="h-[38px] px-1.5 rounded-full bg-[#14171D] border border-white/[0.09] hidden md:flex items-center gap-1"
          >
            {DATE_RANGE_PRESETS.map((r) => {
              const active = activeDateRange === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => onSelectDateRange(r.id, r.bars)}
                  className={`h-[28px] px-3 rounded-full text-[12.5px] font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#22262E] text-white font-semibold'
                      : 'text-[#A1A1AA] hover:text-white hover:bg-white/[0.06]'
                  }`}
                >
                  {r.label}
                </button>
              );
            })}
          </div>

          {/* Right Capsule: History | Positions (N) | Settings ⚙ | More ··· */}
          <div className="h-[38px] px-1.5 rounded-full bg-[#14171D] border border-white/[0.09] inline-flex items-center gap-1 relative shrink-0">
            <button
              type="button"
              onClick={() =>
                setDrawerTab((t) => (t === 'history' ? null : 'history'))
              }
              className={`h-[28px] px-3.5 rounded-full text-[12.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                drawerTab === 'history'
                  ? 'bg-[#262B34] text-white font-semibold'
                  : 'bg-[#1B1F27] text-white/90 hover:bg-[#22262E] hover:text-white'
              }`}
            >
              History
            </button>

            <button
              type="button"
              onClick={() =>
                setDrawerTab((t) => (t === 'positions' ? null : 'positions'))
              }
              className={`h-[28px] px-3.5 rounded-full text-[12.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                drawerTab === 'positions'
                  ? 'bg-[#262B34] text-white font-semibold'
                  : 'bg-[#1B1F27] text-white/90 hover:bg-[#22262E] hover:text-white'
              }`}
            >
              Positions ({positions.length})
            </button>

            <button
              type="button"
              onClick={onOpenSettings}
              title="Terminal settings"
              aria-label="Terminal settings"
              className="w-[30px] h-[30px] rounded-full text-[#D4D4D8] hover:text-white hover:bg-white/[0.07] flex items-center justify-center cursor-pointer"
            >
              <Settings className="w-[16px] h-[16px]" strokeWidth={1.65} />
            </button>

            <button
              type="button"
              onClick={() => setMoreMenuOpen((v) => !v)}
              title="More tools"
              aria-label="More tools"
              className={`w-[30px] h-[30px] rounded-full flex items-center justify-center cursor-pointer ${
                moreMenuOpen
                  ? 'bg-white/[0.12] text-white'
                  : 'text-[#D4D4D8] hover:text-white hover:bg-white/[0.07]'
              }`}
            >
              <MoreHorizontal className="w-[17px] h-[17px]" />
            </button>

            {moreMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setMoreMenuOpen(false)}
                />
                <div className="absolute right-0 bottom-full mb-2.5 w-[224px] rounded-[12px] bg-[#16161A] border border-white/[0.10] shadow-[0_18px_50px_rgba(0,0,0,0.92)] p-1.5 z-50 text-[12px]">
                  <button
                    type="button"
                    onClick={() => {
                      onSnapshot();
                      setMoreMenuOpen(false);
                    }}
                    className="w-full px-2.5 py-2 rounded-[7px] text-left text-[#E4E4E7] hover:bg-white/[0.06] flex items-center gap-2.5 cursor-pointer"
                  >
                    <Camera className="w-4 h-4 text-[#A1A1AA]" />
                    <span>Export PNG Snapshot</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerTab('depth');
                      setMoreMenuOpen(false);
                    }}
                    className="w-full px-2.5 py-2 rounded-[7px] text-left text-[#E4E4E7] hover:bg-white/[0.06] flex items-center gap-2.5 cursor-pointer"
                  >
                    <BookOpen className="w-4 h-4 text-[#A1A1AA]" />
                    <span>Order Book (DOM)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerTab('markets');
                      setMoreMenuOpen(false);
                    }}
                    className="w-full px-2.5 py-2 rounded-[7px] text-left text-[#E4E4E7] hover:bg-white/[0.06] flex items-center gap-2.5 cursor-pointer"
                  >
                    <Search className="w-4 h-4 text-[#A1A1AA]" />
                    <span>Quick Markets</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onToggleWorkspaceView();
                      setMoreMenuOpen(false);
                    }}
                    className="w-full px-2.5 py-2 rounded-[7px] text-left text-[#E4E4E7] hover:bg-white/[0.06] flex items-center gap-2.5 cursor-pointer"
                  >
                    <Calendar className="w-4 h-4 text-[#A1A1AA]" />
                    <span>
                      {workspaceView === 'calendar'
                        ? 'Back to Chart'
                        : 'Trading Calendar'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onOpenTransfer();
                      setMoreMenuOpen(false);
                    }}
                    className="w-full px-2.5 py-2 rounded-[7px] text-left text-[#E4E4E7] hover:bg-white/[0.06] flex items-center gap-2.5 cursor-pointer"
                  >
                    <ArrowLeftRight className="w-4 h-4 text-[#A1A1AA]" />
                    <span>Deposit / Funds</span>
                  </button>
                  {onBackToDashboard && (
                    <>
                      <div className="my-1 h-px bg-white/[0.08]" />
                      <button
                        type="button"
                        onClick={() => {
                          setMoreMenuOpen(false);
                          onBackToDashboard();
                        }}
                        className="w-full px-2.5 py-2 rounded-[7px] text-left text-white font-semibold hover:bg-white/[0.06] flex items-center gap-2.5 cursor-pointer"
                      >
                        <LayoutDashboard className="w-4 h-4 text-[#A1A1AA]" />
                        <span>Back to Dashboard</span>
                      </button>
                    </>
                  )}
                </div>
              </>
            )}
          </div>
        </footer>
      </div>
    );
  },
);

WillDesktopMinimalTerminal.displayName = 'WillDesktopMinimalTerminal';
