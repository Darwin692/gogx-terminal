import {isExecutableQuote} from './marketIntegrity';
import {getMarketScheduleStatus} from './marketHours';
import {AnimatePresence, motion} from 'motion/react';
import {
  Activity,
  AlertTriangle,
  ArrowDownUp,
  ArrowLeftRight,
  Bell,
  Bookmark,
  Calendar,
  Camera,
  CandlestickChart,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  Clock,
  Crosshair,
  Eye,
  EyeOff,
  FastForward,
  GitBranch,
  Globe,
  Layers,
  List,
  Lock,
  LogOut,
  Magnet,
  Maximize2,
  Minus,
  MoreHorizontal,
  MousePointer2,
  Paintbrush,
  PanelLeft,
  PanelRight,
  Pause,
  Play,
  Plus,
  Redo2,
  RefreshCw,
  RotateCcw,
  Ruler,
  Search,
  Settings,
  Share2,
  ShieldAlert,
  SkipForward,
  Sliders,
  Sparkles,
  Square,
  Star,
  Trash2,
  TrendingDown,
  TrendingUp,
  Type,
  Undo2,
  Unlock,
  User,
  Wallet,
  X,
} from 'lucide-react';
import React, {lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {WillLogo} from '../components/WillLogo';
import {
  buildUsdRiskPlan,
  computeAtr14,
  computeAtrBracket,
  formatLotsLabel,
  percentBracket,
  quantityToLots,
} from './orderRisk';
import {sanitizeDrawing} from './drawingGeometry';
import {
  WILL_FOLLOWTHROUGH_CONTENT,
  useWillUiAnticipation,
  WILL_MODAL_OVERSHOOT_VARIANTS,
  WILL_TOAST_OVERSHOOT_VARIANTS,
} from '../lib/willMotion';
import type {
  ActiveOverlayLine,
  ChartAppearanceSettings,
  ChartDrawing,
  ChartIndicatorsState,
  ChartPriceAlert,
  DrawingToolType,
  WillTradeAccount,
  WillTradeCandle,
  WillTradeMarketItem,
  WillTradePosition,
  WillTradeTimeframe,
  WillTradeTransferRecord,
  WorkspaceThemeMode,
} from './tradeTypes';
import {
  ALL_TIMEFRAMES,
  CHART_BG_PRESETS,
  CHART_TIMEZONE_OPTIONS,
  DEFAULT_CHART_APPEARANCE,
  DEFAULT_CHART_INDICATORS,
  formatTradePrice,
  formatUsdMoney,
  formatUsdSigned,
  resolveEffectiveDecimals,
} from './tradeTypes';
import {
  TvAlertIcon,
  TvBrushPathIcon,
  TvCameraIcon,
  TvCandlesIcon,
  TvCanvasBgIcon,
  TvChannelIcon,
  TvCrosshairIcon,
  TvEyeIcon,
  TvEyeOffIcon,
  TvFibIcon,
  TvFullscreenIcon,
  TvHlineIcon,
  TvIndicatorsIcon,
  TvLockIcon,
  TvLongPosIcon,
  TvMagnetIcon,
  TvPatternFlagIcon,
  TvPointerIcon,
  TvRectIcon,
  TvRedoIcon,
  TvReplayIcon,
  TvRulerIcon,
  TvSearchIcon,
  TvSettingsIcon,
  TvShortPosIcon,
  TvStayDrawingIcon,
  TvTextIcon,
  TvTrashIcon,
  TvTrendlineIcon,
  TvUndoIcon,
  TvUnlockIcon,
  TvZoomInIcon,
} from './TradingViewIcons';
import {WillMarketDepth, WillTimeSales, useWillOrderFlow} from './WillOrderFlow';
import './will-professional.css';
import {WillTradeChart} from './WillTradeChart';
import type {EditableIndicatorKey} from './WillIndicatorEditorModal';
import type {SettingsTabId} from './WillTradeSettingsModal';
import {
  WillOrderTicketAndDepthPanel,
  WillWatchlistPanel,
} from './WillPrivateBankPanels';
import {WillMobilePrivateBankTerminal} from './WillMobilePrivateBankTerminal';
import {TerminalIntroOverlay} from './TerminalIntroOverlay';
import {
  WillAxisDesktopHeader,
  mapTimeframeToStripLabel,
} from './WillAxisLiveHeader';

const WillDesktopMinimalTerminal = lazy(() =>
  import('./WillDesktopMinimalTerminal').then((m) => ({
    default: m.WillDesktopMinimalTerminal,
  })),
);
const WillTradeCalendarView = lazy(() =>
  import('./WillTradeCalendarView').then((m) => ({
    default: m.WillTradeCalendarView,
  })),
);
const WillTradingViewAnalysis = lazy(() =>
  import('./WillTradingViewAnalysis').then((m) => ({
    default: m.WillTradingViewAnalysis,
  })),
);
const WillIndicatorCatalog = lazy(() =>
  import('./WillIndicatorCatalog').then((m) => ({
    default: m.WillIndicatorCatalog,
  })),
);
const WillIndicatorEditorModal = lazy(() =>
  import('./WillIndicatorEditorModal').then((m) => ({
    default: m.WillIndicatorEditorModal,
  })),
);
const WillTradeSettingsModal = lazy(() =>
  import('./WillTradeSettingsModal').then((m) => ({
    default: m.WillTradeSettingsModal,
  })),
);
const WillTradeTransferModal = lazy(() =>
  import('./WillTradeTransferModal').then((m) => ({
    default: m.WillTradeTransferModal,
  })),
);

interface WillTradeTerminalProps {
  user: {id: number; name: string; email: string} | null;
  isDemo: boolean;
  localSimulation?: boolean;
  activeAccount?: WillTradeAccount | null;
  accounts?: WillTradeAccount[];
  onSelectAccount?: (account: WillTradeAccount) => void;
  onRenameAccount?: (accountId: number, nextLabel: string) => Promise<void>;
  workspaceTheme?: WorkspaceThemeMode;
  onChangeWorkspaceTheme?: (next: WorkspaceThemeMode) => void;
  onBackToDashboard?: () => void;
  internalTransfersEnabled?: boolean;
  walletBalanceUsd: number;
  tradingBalanceUsd: number;
  positions: WillTradePosition[];
  history: WillTradePosition[];
  transfers: WillTradeTransferRecord[];
  markets: WillTradeMarketItem[];
  activeMarket: WillTradeMarketItem;
  activeSymbol: string;
  timeframe: WillTradeTimeframe;
  candles: WillTradeCandle[];
  candlesLoading: boolean;
  candleSource?: string;
  loadingMoreHistory?: boolean;
  onLoadMoreHistory?: () => void;
  onSelectSymbol: (symbol: string) => void;
  onRegisterMarket?: (market: WillTradeMarketItem) => void;
  onSelectTimeframe: (tf: WillTradeTimeframe) => void;
  onTransfer: (
    direction: 'to_trading' | 'to_wallet',
    amountUsd: number,
  ) => Promise<void>;
  pendingOrders?: WillTradePosition[];
  onCancelPending?: (id:number) => Promise<void>;
  onPlaceOrder: (payload: {
    symbol: string;
    side: 'buy' | 'sell';
    orderType: 'market' | 'limit' | 'stop';
    marginUsd: number;
    leverage: number;
    riskUsd?: number | null;
    limitPrice?: number;
    timeInForce?: 'DAY'|'GTC';
    quantityAsset?: number;
    stopLoss?: number | null;
    takeProfit?: number | null;
    referencePrice?: number | null;
  }) => Promise<void>;
  onUpdateProtection: (
    positionId: number,
    stopLoss: number | null,
    takeProfit: number | null,
  ) => Promise<void>;
  onBreakEven: (positionId: number) => Promise<void>;
  onClosePosition: (positionId: number) => Promise<void>;
  onFlattenAll: () => Promise<void>;
  onRefreshCandles: () => void;
  onSwitchToRealLogin: () => void;
  onLogout: () => void;
  onBackToWeb?: () => void;
  introReplayKey?: number;
}

type QuantityUnit = 'usd' | 'asset' | 'pct_equity' | 'risk';
type ProtectionUnit = 'price' | 'pct' | 'ticks' | 'atr' | 'usd_risk';
type OrderPresetId = 'none' | 'scalp' | 'intraday' | 'swing';
type MobileNavTab = 'account' | 'trade' | 'chart';
type WorkspaceView = 'chart' | 'calendar';

interface SavedChartTemplate {
  id: string;
  name: string;
  appearance: ChartAppearanceSettings;
  indicators: ChartIndicatorsState;
}

interface PendingConfirmOrder {
  symbol: string;
  pair: string;
  side: 'buy' | 'sell';
  orderType: 'market' | 'limit' | 'stop';
  marginUsd: number;
  leverage: number;
  riskUsd?: number | null;
  limitPrice?: number;
  timeInForce?: 'DAY'|'GTC';
  quantityAsset?: number;
  stopLoss: number | null;
  takeProfit: number | null;
  estQty: number;
  referencePrice?: number | null;
}

const APPEARANCE_KEY = 'will_axis_chart_appearance_v5_clean_black';
function getIndicatorsStorageKey(
  userId: number | null | undefined,
  isDemo: boolean,
): string {
  return `will_axis_indicators_v2_${userId ? `u_${userId}` : isDemo ? 'demo' : 'guest'}`;
}
const FAVORITE_TF_KEY = 'will_axis_fav_tf_v1';
const ALERTS_KEY = 'will_trade_alerts_v1';
const TEMPLATES_KEY = 'will_trade_templates_v1';

const TF_CHRONO_ORDER: Record<WillTradeTimeframe, number> = {
  '1m': 1,
  '2m': 2,
  '3m': 3,
  '5m': 4,
  '15m': 5,
  '30m': 6,
  '1H': 7,
  '2H': 8,
  '4H': 9,
  '6H': 10,
  '12H': 11,
  '1D': 12,
  '1W': 13,
};

const DEFAULT_FAVORITE_TFS: WillTradeTimeframe[] = [
  '1m',
  '3m',
  '5m',
  '15m',
  '1H',
  '4H',
  '1D',
];

function sortTimeframesChrono(list: WillTradeTimeframe[]): WillTradeTimeframe[] {
  const unique = Array.from(new Set(list));
  return unique.sort(
    (a, b) => (TF_CHRONO_ORDER[a] ?? 99) - (TF_CHRONO_ORDER[b] ?? 99),
  );
}

const RANGE_PRESETS: Array<{
  label: string;
  tf: WillTradeTimeframe;
  bars: number;
}> = [
  {label: '1D', tf: '15m', bars: 88},
  {label: '7D', tf: '1H', bars: 120},
  {label: '1M', tf: '4H', bars: 130},
  {label: '3M', tf: '1D', bars: 90},
  {label: '6M', tf: '1D', bars: 150},
  {label: 'YTD', tf: '1D', bars: 180},
  {label: '1Y', tf: '1W', bars: 52},
  {label: '5Y', tf: '1W', bars: 140},
  {label: 'ALL', tf: '1W', bars: 200},
];

const DRAWING_TOOLS: Array<{
  id: DrawingToolType;
  label: string;
  icon: React.FC<{className?: string}>;
}> = [
  {id: 'cursor', label: 'Cursor / Crosshair', icon: TvCrosshairIcon},
  {id: 'trendline', label: 'Trend Line', icon: TvTrendlineIcon},
  {id: 'hline', label: 'Horizontal Line', icon: TvHlineIcon},
  {id: 'channel', label: 'Parallel Channel', icon: TvChannelIcon},
  {id: 'fib', label: 'Fib Retracement', icon: TvFibIcon},
  {id: 'long_pos', label: 'Long Position (R/R)', icon: TvLongPosIcon},
  {id: 'short_pos', label: 'Short Position (R/R)', icon: TvShortPosIcon},
  {id: 'rect', label: 'Zone / Rectangle', icon: TvRectIcon},
  {id: 'ruler', label: 'Measure Ruler', icon: TvRulerIcon},
  {id: 'text', label: 'Chart Text', icon: TvTextIcon},
];

interface LeftRailToolGroup {
  groupId: string;
  label: string;
  defaultTool: DrawingToolType;
  icon: React.FC<{className?: string}>;
  items: Array<{
    id: DrawingToolType;
    label: string;
    icon: React.FC<{className?: string}>;
  }>;
}

const LEFT_RAIL_TOOL_GROUPS: LeftRailToolGroup[] = [
  {
    groupId: 'cursor',
    label: 'Crosshair / Cursor',
    defaultTool: 'cursor',
    icon: TvCrosshairIcon,
    items: [
      {id: 'cursor', label: 'Precision Crosshair', icon: TvCrosshairIcon},
      {id: 'cursor', label: 'Arrow Pointer', icon: TvPointerIcon},
    ],
  },
  {
    groupId: 'lines',
    label: 'Trend Lines',
    defaultTool: 'trendline',
    icon: TvTrendlineIcon,
    items: [
      {id: 'trendline', label: 'Trend Line', icon: TvTrendlineIcon},
      {id: 'hline', label: 'Horizontal Line', icon: TvHlineIcon},
      {id: 'channel', label: 'Parallel Channel', icon: TvChannelIcon},
    ],
  },
  {
    groupId: 'fib',
    label: 'Fibonacci & Gann',
    defaultTool: 'fib',
    icon: TvFibIcon,
    items: [
      {id: 'fib', label: 'Fib Retracement', icon: TvFibIcon},
      {id: 'channel', label: 'Trend Channel', icon: TvChannelIcon},
    ],
  },
  {
    groupId: 'brush',
    label: 'Brush & Zones',
    defaultTool: 'rect',
    icon: TvBrushPathIcon,
    items: [
      {id: 'rect', label: 'Rectangle / Zone', icon: TvRectIcon},
      {id: 'channel', label: 'Range Channel', icon: TvChannelIcon},
    ],
  },
  {
    groupId: 'text',
    label: 'Text & Notes',
    defaultTool: 'text',
    icon: TvTextIcon,
    items: [{id: 'text', label: 'Chart Text', icon: TvTextIcon}],
  },
  {
    groupId: 'patterns',
    label: 'Patterns & Structure',
    defaultTool: 'trendline',
    icon: TvPatternFlagIcon,
    items: [
      {id: 'trendline', label: 'Structure / Flag', icon: TvPatternFlagIcon},
      {id: 'rect', label: 'Liquidity Zone', icon: TvRectIcon},
    ],
  },
  {
    groupId: 'positions',
    label: 'R:R Projection (Long / Short)',
    defaultTool: 'long_pos',
    icon: TvLongPosIcon,
    items: [
      {id: 'long_pos', label: 'Long Position (R:R)', icon: TvLongPosIcon},
      {id: 'short_pos', label: 'Short Position (R:R)', icon: TvShortPosIcon},
    ],
  },
  {
    groupId: 'ruler',
    label: 'Measure Ruler',
    defaultTool: 'ruler',
    icon: TvRulerIcon,
    items: [],
  },
];

const MOBILE_SIZE_CHIPS = [25, 50, 100, 250, 500];

type MarketCategoryFilter =
  | 'all'
  | 'will'
  | 'crypto'
  | 'forex'
  | 'metals'
  | 'indices'
  | 'stocks'
  | 'etf';

const MARKET_CATEGORY_TABS: Array<{
  id: MarketCategoryFilter;
  label: string;
}> = [
  {id: 'all', label: 'All'},
  {id: 'will', label: 'WILL'},
  {id: 'crypto', label: 'Crypto'},
  {id: 'forex', label: 'Forex'},
  {id: 'metals', label: 'Commodities'},
  {id: 'indices', label: 'Indices'},
  {id: 'stocks', label: 'Stocks'},
  {id: 'etf', label: 'ETFs'},
];

const ORDER_PRESETS: Record<
  OrderPresetId,
  {label: string; slPct: number; tpPct: number}
> = {
  none: {label: 'Standard protection', slPct: 1, tpPct: 2},
  scalp: {label: 'Scalp (0.5% / 1%)', slPct: 0.5, tpPct: 1},
  intraday: {label: 'Intraday (1% / 2%)', slPct: 1, tpPct: 2},
  swing: {label: 'Swing (2% / 4%)', slPct: 2, tpPct: 4},
};

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return {...fallback, ...JSON.parse(raw)};
  } catch {
    return fallback;
  }
}

function safeReadArray<T>(key: string, fallback: T[]): T[] {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function playSoftPing() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as {webkitAudioContext: typeof AudioContext})
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    gain.gain.setValueAtTime(0.05, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.19);
  } catch {
    // ignore audio restrictions
  }
}

export const WillTradeTerminal: React.FC<WillTradeTerminalProps> = ({
  user,
  isDemo,
  localSimulation = false,
  activeAccount = null,
  accounts = [],
  onSelectAccount,
  onRenameAccount,
  workspaceTheme = 'dark',
  onChangeWorkspaceTheme,
  onBackToDashboard,
  internalTransfersEnabled = true,
  walletBalanceUsd,
  tradingBalanceUsd,
  positions,
  history,
  transfers,
  markets,
  activeMarket,
  activeSymbol,
  timeframe,
  candles,
  candlesLoading,
  candleSource,
  loadingMoreHistory = false,
  onLoadMoreHistory,
  onSelectSymbol,
  onRegisterMarket,
  onSelectTimeframe,
  onTransfer,
  pendingOrders = [],
  onCancelPending,
  onPlaceOrder,
  onUpdateProtection,
  onBreakEven,
  onClosePosition,
  onFlattenAll,
  onRefreshCandles,
  onSwitchToRealLogin,
  onLogout,
  onBackToWeb,
  introReplayKey,
}) => {
  // Core Chart Settings & Indicators (persisted; chart canvas background is independent from always-dark terminal chrome)
  const [appearance, setAppearance] = useState<ChartAppearanceSettings>(() => {
    const saved = safeReadJson<ChartAppearanceSettings>(APPEARANCE_KEY, {
      ...DEFAULT_CHART_APPEARANCE,
      showWatermark: false,
    });
    const upgradeColor = (c: string | undefined, from: string, to: string) =>
      c && c.toLowerCase() === from.toLowerCase() ? to : c || to;
    return {
      ...saved,
      bullColor: upgradeColor(saved.bullColor, '#16A37A', '#089981'),
      bearColor: upgradeColor(saved.bearColor, '#E03E4E', '#F23645'),
      bullBorderColor: upgradeColor(saved.bullBorderColor, '#16A37A', '#089981'),
      bearBorderColor: upgradeColor(saved.bearBorderColor, '#E03E4E', '#F23645'),
      bullWickColor: upgradeColor(saved.bullWickColor, '#16A37A', '#089981'),
      bearWickColor: upgradeColor(saved.bearWickColor, '#E03E4E', '#F23645'),
    };
  });
  const [bgMenuOpen, setBgMenuOpen] = useState(false);
  const [stayInDrawingMode, setStayInDrawingMode] = useState(false);
  const [openToolSubmenu, setOpenToolSubmenu] = useState<string | null>(null);
  const [editingIndicatorKey, setEditingIndicatorKey] =
    useState<EditableIndicatorKey | null>(null);

  const applyChartBgPreset = useCallback((hex: string) => {
    const isLightBg =
      hex.toLowerCase() === '#ffffff' || hex.toLowerCase() === '#f8fafc';
    setAppearance((prev) => ({
      ...prev,
      background: hex,
      gridColor: isLightBg ? '#E5E7EB' : '#1B2230',
      gridOpacity: isLightBg ? 1 : 0.45,
    }));
  }, []);

  const indicatorsStorageKey = useMemo(
    () => getIndicatorsStorageKey(user?.id, isDemo),
    [user?.id, isDemo],
  );
  const activeIndicatorsKeyRef = useRef<string>(indicatorsStorageKey);
  const [indicators, setIndicators] = useState<ChartIndicatorsState>(() =>
    safeReadJson<ChartIndicatorsState>(
      getIndicatorsStorageKey(user?.id, isDemo),
      DEFAULT_CHART_INDICATORS,
    ),
  );
  useEffect(() => {
    if (activeIndicatorsKeyRef.current === indicatorsStorageKey) return;
    activeIndicatorsKeyRef.current = indicatorsStorageKey;
    setIndicators(
      safeReadJson<ChartIndicatorsState>(
        indicatorsStorageKey,
        DEFAULT_CHART_INDICATORS,
      ),
    );
  }, [indicatorsStorageKey]);
  const [favoriteTfs, setFavoriteTfs] = useState<WillTradeTimeframe[]>(() =>
    sortTimeframesChrono(
      safeReadArray<WillTradeTimeframe>(FAVORITE_TF_KEY, [...DEFAULT_FAVORITE_TFS,'30m','1W']),
    ),
  );
  const [alerts, setAlerts] = useState<ChartPriceAlert[]>(() =>
    safeReadArray<ChartPriceAlert>(ALERTS_KEY, []),
  );
  const [templates, setTemplates] = useState<SavedChartTemplate[]>(() =>
    safeReadArray<SavedChartTemplate>(TEMPLATES_KEY, []),
  );

  // Responsive single-mount layout detection (prevents hidden 0x0 duplicate canvas on Desktop)
  const anticipateUi = useWillUiAnticipation();
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(min-width: 1024px)').matches
      : true,
  );
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(min-width: 1024px)');
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    setIsDesktop(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Layout & View State
  const [workspaceView, setWorkspaceView] = useState<WorkspaceView>('chart');
  const [leftRailOpen, setLeftRailOpen] = useState(true);
  const [orderPanelOpen, setOrderPanelOpen] = useState(false);
  const [watchlistOpen, setWatchlistOpen] = useState(false);
  const [bottomDrawerOpen, setBottomDrawerOpen] = useState(true);
  const [depthOpen, setDepthOpen] = useState(false);
  const chartCanvasWrapRef = useRef<HTMLDivElement | null>(null);
  const [deskLayout, setDeskLayout] = useState<'compact' | 'wide'>(() =>
    safeReadJson('will_desk_layout_v2', {mode: 'wide'}).mode === 'compact' ? 'compact' : 'wide');
  useEffect(() => {
    try { window.localStorage.setItem('will_desk_layout_v2', JSON.stringify({mode: deskLayout})); } catch {}
  }, [deskLayout]);
  const [axisTabs,setAxisTabs]=useState([{id:'initial',symbol:activeSymbol,tf:timeframe}]);
  const [axisTabId,setAxisTabId]=useState('initial');
  const [axisAddingTab,setAxisAddingTab]=useState(false);
  const [axisMenu,setAxisMenu]=useState(false);
  const [axisCompare,setAxisCompare]=useState(false);
  const [axisCompareSymbol,setAxisCompareSymbol]=useState('');
  const [axisQuickQty,setAxisQuickQty]=useState('25');
  const [axisAtm,setAxisAtm]=useState<OrderPresetId>('intraday');
  const [axisTif,setAxisTif]=useState<'DAY'|'GTC'>('DAY');
  const [axisExit,setAxisExit]=useState<'close'|'breakeven'|'protect'|null>(null);
  const [axisExitBusy,setAxisExitBusy]=useState(false);
  const [axisClock,setAxisClock]=useState('');
  const [nyClock,setNyClock]=useState('');
  useEffect(()=>{const close=(e:KeyboardEvent)=>{if(e.key==='Escape'){setAxisMenu(false);setAxisCompare(false);setAxisExit(null);setAxisAddingTab(false);}};window.addEventListener('keydown',close);return()=>window.removeEventListener('keydown',close);},[]);
  useEffect(()=>{
    const tick=()=>{
      const now=new Date();
      setAxisClock(new Intl.DateTimeFormat('en-US',{timeZone:'America/Chicago',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).format(now)+' CST');
      setNyClock(new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).format(now)+' NY');
    };
    tick();const id=window.setInterval(tick,1000);return()=>window.clearInterval(id);
  },[]);
  useEffect(()=>setAxisTabs(prev=>prev.map(t=>t.id===axisTabId?{...t,symbol:activeSymbol,tf:timeframe}:t)),[activeSymbol,timeframe,axisTabId]);
  const [tapeOpen, setTapeOpen] = useState(true);
  const [analysisOpen, setAnalysisOpen] = useState(false);
  const [bottomDrawerTab, setBottomDrawerTab] = useState<
    'positions' | 'orders' | 'history'
  >('positions');

  // Mobile-specific state
  const [mobileNavTab, setMobileNavTab] = useState<MobileNavTab>('chart');
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [mobileDrawingBarOpen, setMobileDrawingBarOpen] = useState(false);
  const [mobileBracketMode, setMobileBracketMode] =
    useState<OrderPresetId>('intraday');
  const [mobileSizeUsd, setMobileSizeUsd] = useState<number>(100);

  // Dropdowns & Modals
  const [symbolPickerOpen, setSymbolPickerOpen] = useState(false);
  const [symbolSearch, setSymbolSearch] = useState('');
  const [marketCategory, setMarketCategory] =
    useState<MarketCategoryFilter>('all');
  const [remoteSearchMarkets, setRemoteSearchMarkets] = useState<
    WillTradeMarketItem[]
  >([]);
  const [searchingRemote, setSearchingRemote] = useState(false);
  const [tfMenuOpen, setTfMenuOpen] = useState(false);
  const [activeTfLabel, setActiveTfLabel] = useState<string>(() =>
    mapTimeframeToStripLabel(timeframe),
  );
  useEffect(() => {
    setActiveTfLabel(mapTimeframeToStripLabel(timeframe));
  }, [timeframe]);
  const [candleStyleMenuOpen, setCandleStyleMenuOpen] = useState(false);
  const [indicatorsMenuOpen, setIndicatorsMenuOpen] = useState(false);
  const [templatesMenuOpen, setTemplatesMenuOpen] = useState(false);
  const [newTemplateName, setNewTemplateName] = useState('');
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [confirmBeforePlacing,setConfirmBeforePlacing]=useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTabId>('symbol');
  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [transferInitDir, setTransferInitDir] = useState<
    'to_trading' | 'to_wallet'
  >('to_trading');

  // Drawing Tools & Undo/Redo Stack
  const [activeTool, setActiveTool] = useState<DrawingToolType>('cursor');
  const [magnetEnabled, setMagnetEnabled] = useState(false);
  const [drawingsLocked, setDrawingsLocked] = useState(false);
  const [drawingsHidden, setDrawingsHidden] = useState(false);
  const [drawingsBySymbol, setDrawingsBySymbol] = useState<
    Record<string, ChartDrawing[]>
  >(() => {
    if (typeof window === 'undefined') return {};
    try {
      // Purge any legacy unversioned / v1 drawing keys that could hold corrupted coordinates
      for (const legacyKey of [
        'will_drawings',
        'wvt_drawings',
        'wvt_drawings_v1',
        'will_trade_drawings',
      ]) {
        window.localStorage.removeItem(legacyKey);
      }
      const raw = window.localStorage.getItem('wvt_drawings_v2');
      if (!raw) return {};
      const parsed = JSON.parse(raw) as Record<string, unknown[]>;
      if (!parsed || typeof parsed !== 'object') return {};
      const cleanMap: Record<string, ChartDrawing[]> = {};
      for (const [sym, list] of Object.entries(parsed)) {
        if (!Array.isArray(list)) continue;
        const cleanList = list
          .map((item) => sanitizeDrawing(item))
          .filter((item): item is ChartDrawing => item !== null);
        if (cleanList.length > 0) cleanMap[sym] = cleanList;
      }
      return cleanMap;
    } catch {
      try {
        window.localStorage.removeItem('wvt_drawings_v2');
      } catch {
        // ignore
      }
      return {};
    }
  });
  const [redoStackBySymbol, setRedoStackBySymbol] = useState<
    Record<string, ChartDrawing[]>
  >({});

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(
        'wvt_drawings_v2',
        JSON.stringify(drawingsBySymbol),
      );
    } catch {
      // ignore storage quota errors
    }
  }, [drawingsBySymbol]);

  // Bar Replay Engine (100% functional)
  const [replayActive, setReplayActive] = useState(false);
  const [replayPlaying, setReplayPlaying] = useState(false);
  const [replaySpeed, setReplaySpeed] = useState<1 | 2 | 5>(1);
  const [replayIndex, setReplayIndex] = useState<number>(0);
  const [referenceBase,setReferenceBase] = useState("BTC");
  const orderFlow = useWillOrderFlow(activeMarket, isDesktop && !replayActive && workspaceView === 'chart' && (depthOpen || (orderPanelOpen && tapeOpen)), referenceBase);

  // Range / Zoom / Reset
  const [activeRangeLabel, setActiveRangeLabel] = useState<string>('1D');
  const [zoomBarsOverride, setZoomBarsOverride] = useState<number | null>(null);
  const [resetViewToken, setResetViewToken] = useState<number>(0);

  // Order Panel State (defaults to 1% SL / 2% TP = 1:2 R:R so PC trades immediately render draggable SL/TP lines)
  const [orderSide, setOrderSide] = useState<'buy' | 'sell'>('buy');
  const [orderType, setOrderType] = useState<'market' | 'limit' | 'stop'>(
    'market',
  );
  const [qtyUnit, setQtyUnit] = useState<QuantityUnit>('risk');
  const [qtyInput, setQtyInput] = useState<string>('25');
  const [limitPriceInput, setLimitPriceInput] = useState<string>('');
  const [leverage, setLeverage] = useState<number>(5);
  const [protUnit, setProtUnit] = useState<ProtectionUnit>('pct');
  const [tpEnabled, setTpEnabled] = useState<boolean>(true);
  const [slEnabled, setSlEnabled] = useState<boolean>(true);
  const [slInput, setSlInput] = useState<string>('1');
  const [tpInput, setTpInput] = useState<string>('2');
  const [focusedProtField, setFocusedProtField] = useState<
    'tp_price' | 'tp_usd' | 'sl_price' | 'sl_usd' | null
  >(null);
  const [protDraft, setProtDraft] = useState<string>('');
  const [killSwitchActive, setKillSwitchActive] = useState<boolean>(false);
  const [killSwitchModalOpen, setKillSwitchModalOpen] =
    useState<boolean>(false);
  const [submittingOrder, setSubmittingOrder] = useState<boolean>(false);

  // Toast Feedback & Live Clock
  const [toast, setToast] = useState<{
    tone: 'ok' | 'err' | 'info';
    text: string;
  } | null>(null);
  const [clockText, setClockText] = useState<string>('');

  const desktopCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const mobileCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const showToast = useCallback(
    (text: string, tone: 'ok' | 'err' | 'info' = 'info') => {
      setToast({text, tone});
    },
    [],
  );

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3400);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Persist user preferences cleanly
  useEffect(() => {
    try {
      window.localStorage.setItem(APPEARANCE_KEY, JSON.stringify(appearance));
    } catch {
      // ignore
    }
  }, [appearance]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        indicatorsStorageKey,
        JSON.stringify(indicators),
      );
    } catch {
      // ignore
    }
  }, [indicators, indicatorsStorageKey]);

  useEffect(() => {
    try {
      window.localStorage.setItem(FAVORITE_TF_KEY, JSON.stringify(favoriteTfs));
    } catch {
      // ignore
    }
  }, [favoriteTfs]);

  useEffect(() => {
    try {
      window.localStorage.setItem(ALERTS_KEY, JSON.stringify(alerts));
    } catch {
      // ignore
    }
  }, [alerts]);

  useEffect(() => {
    try {
      window.localStorage.setItem(TEMPLATES_KEY, JSON.stringify(templates));
    } catch {
      // ignore
    }
  }, [templates]);

  // Reset limit price input when symbol changes (preserve % / ATR / ticks / $ risk SL & TP so bracket stays ready!)
  useEffect(() => {
    setLimitPriceInput('');
    setProtUnit((prevUnit) => {
      if (prevUnit === 'price') {
        setSlInput('1');
        setTpInput('2');
        return 'pct';
      }
      return prevUnit;
    });
    setReplayActive(false);
    setReplayPlaying(false);
  }, [activeSymbol]);

  // Live timezone clock (bottom-right of Image 1)
  useEffect(() => {
    const updateClock = () => {
      const tz = appearance.timezone || 'UTC';
      const tzShort =
        CHART_TIMEZONE_OPTIONS.find((t) => t.id === tz)?.shortLabel || 'UTC';
      try {
        const formatted = new Intl.DateTimeFormat('en-GB', {
          timeZone: tz,
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
        }).format(new Date());
        setClockText(`${formatted} ${tzShort}`);
      } catch {
        setClockText(`${new Date().toISOString().slice(11, 19)} UTC`);
      }
    };
    updateClock();
    const id = window.setInterval(updateClock, 1000);
    return () => window.clearInterval(id);
  }, [appearance.timezone]);

  // Replay timer loop
  useEffect(() => {
    if (!replayActive || !replayPlaying) return;
    const ms = replaySpeed === 5 ? 180 : replaySpeed === 2 ? 420 : 850;
    const id = window.setInterval(() => {
      setReplayIndex((prev) => {
        if (prev >= candles.length - 1) {
          setReplayPlaying(false);
          return candles.length - 1;
        }
        return prev + 1;
      });
    }, ms);
    return () => window.clearInterval(id);
  }, [replayActive, replayPlaying, replaySpeed, candles.length]);

  // Evaluate price alerts against live prices
  useEffect(() => {
    if (alerts.length === 0 || markets.length === 0) return;
    const bySym = new Map(markets.map((m) => [m.symbol, m.price]));
    let anyTriggered = false;
    const next = alerts.map((a) => {
      if (a.triggered) return a;
      const p = bySym.get(a.symbol);
      if (!p || !(p > 0)) return a;
      const hit =
        (a.condition === 'above' && p >= a.price) ||
        (a.condition === 'below' && p <= a.price);
      if (!hit) return a;
      anyTriggered = true;
      showToast(
        `Alert ${a.pair} ${a.condition === 'above' ? '≥' : '≤'} $${formatTradePrice(a.price, 2)}${a.note ? ` · ${a.note}` : ''}`,
        'ok',
      );
      if (appearance.alertSoundEnabled) playSoftPing();
      return {...a, triggered: true};
    });
    if (anyTriggered) setAlerts(next);
  }, [alerts, markets, showToast, appearance.alertSoundEnabled]);

  // Derived prices, candles (replay-aware), P&L & equity metrics
  const effectiveCandles = useMemo(() => {
    if (!replayActive || candles.length === 0) return candles;
    const clamped = Math.max(20, Math.min(candles.length, replayIndex + 1));
    return candles.slice(0, clamped);
  }, [candles, replayActive, replayIndex]);

  const effectiveLivePrice = useMemo(() => {
    if (replayActive && effectiveCandles.length > 0) {
      return effectiveCandles[effectiveCandles.length - 1].close;
    }
    return activeMarket.price;
  }, [replayActive, effectiveCandles, activeMarket.price]);

  const effectiveDecimals = useMemo(
    () => resolveEffectiveDecimals(activeMarket.decimals, appearance.precision),
    [activeMarket.decimals, appearance.precision],
  );

  const marketPriceBySymbol = useMemo(
    () => new Map(markets.map((m) => [m.symbol, m.price])),
    [markets],
  );

  const openPositionsStats = useMemo(() => {
    let totalUnrealized = 0;
    let totalMargin = 0;
    const enriched = positions.map((pos) => {
      const mark = marketPriceBySymbol.get(pos.symbol) ?? pos.entryPrice;
      const diff =
        pos.side === 'buy' ? mark - pos.entryPrice : pos.entryPrice - mark;
      const pnlUsd = Math.max(-pos.marginUsd, diff * pos.quantity);
      const pnlPct = pos.marginUsd > 0 ? (pnlUsd / pos.marginUsd) * 100 : 0;
      totalUnrealized += pnlUsd;
      totalMargin += pos.marginUsd;
      return {...pos, mark, pnlUsd, pnlPct};
    });
    return {enriched, totalUnrealized, totalMargin};
  }, [positions, marketPriceBySymbol]);

  const todayRealizedPnl = useMemo(() => {
    const startOfDay = new Date();
    startOfDay.setUTCHours(0, 0, 0, 0);
    const cutoff = startOfDay.getTime();
    return history.reduce((acc, h) => {
      const ts = h.closedAt ?? h.createdAt;
      if (ts >= cutoff) return acc + (Number(h.realizedPnlUsd) || 0);
      return acc;
    }, 0);
  }, [history]);

  const equityUsd =
    tradingBalanceUsd +
    openPositionsStats.totalMargin + pendingOrders.reduce((n,p)=>n+p.marginUsd,0) +
    openPositionsStats.totalUnrealized;

  // Spread / Bid / Ask calculation
  const spreadHalf = useMemo(() => {
    const bps = activeMarket.spreadBps || 6;
    return effectiveLivePrice * (bps / 20_000);
  }, [effectiveLivePrice, activeMarket.spreadBps]);

  const bidPrice = Math.max(0.0001, effectiveLivePrice - spreadHalf);
  const askPrice = effectiveLivePrice + spreadHalf;
  const spreadAbs = Math.max(0, askPrice - bidPrice);

  // Estimate ATR(14) for ATR SL/TP mode
  const currentAtr = useMemo(() => {
    if (effectiveCandles.length < 4) return effectiveLivePrice * 0.005;
    const slice = effectiveCandles.slice(-14);
    const sum = slice.reduce((acc, c) => acc + Math.max(0, c.high - c.low), 0);
    return Math.max(effectiveLivePrice * 0.001, sum / slice.length);
  }, [effectiveCandles, effectiveLivePrice]);

  // Compute resolved notional USD, margin USD, asset qty, SL & TP prices from Order Panel state
  const refEntryPrice = useMemo(() => {
    const parsedLimit = Number(limitPriceInput);
    if (
      (orderType === 'limit' || orderType === 'stop') &&
      Number.isFinite(parsedLimit) &&
      parsedLimit > 0
    ) {
      return parsedLimit;
    }
    return orderSide === 'buy' ? askPrice : bidPrice;
  }, [orderType, limitPriceInput, orderSide, askPrice, bidPrice]);

  const parsedQtyVal = Math.max(0, Number(qtyInput) || 0);

  const computedOrder = useMemo(() => {
    const entry = Math.max(0.00001, refEntryPrice);

    // Helper for non-USD-risk protection distances (price / % / ticks / ATR)
    const resolveDistPrice = (raw: string, isTp: boolean): number | null => {
      const v = Number(raw);
      if (!raw.trim() || !Number.isFinite(v) || v <= 0) return null;
      const dir = orderSide === 'buy' ? (isTp ? 1 : -1) : isTp ? -1 : 1;
      if (protUnit === 'price') return v;
      if (protUnit === 'pct') return Math.max(0.0001, entry * (1 + (dir * v) / 100));
      if (protUnit === 'ticks') {
        const tick = Math.pow(10, -Math.min(4, effectiveDecimals));
        return Math.max(0.0001, entry + dir * v * tick * 10);
      }
      if (protUnit === 'atr') {
        return Math.max(0.0001, entry + dir * v * currentAtr);
      }
      return null;
    };

    let slPrice =
      !slEnabled || protUnit === 'usd_risk'
        ? null
        : resolveDistPrice(slInput, false);
    let tpPrice =
      !tpEnabled || protUnit === 'usd_risk'
        ? null
        : resolveDistPrice(tpInput, true);

    // Exact Risk/Reward & Margin × Leverage Position Sizing Math:
    // - 'risk' with SL active: assetQty = riskUsd / slDist -> exact -$riskUsd at SL and +($riskUsd * R:R) at TP
    // - 'risk' without SL or 'usd' (margin USD): notionalUsd = marginUsd * leverage -> exact leverage scaling
    // - 'asset': notionalUsd = assetQty * entry, marginUsd = notionalUsd / leverage
    const safeLev = Math.max(1, leverage);
    let notionalUsd = 0;
    let assetQty = 0;
    if (qtyUnit === 'usd') {
      notionalUsd = parsedQtyVal * safeLev;
      assetQty = entry > 0 ? notionalUsd / entry : 0;
    } else if (qtyUnit === 'asset') {
      assetQty = parsedQtyVal;
      notionalUsd = assetQty * entry;
    } else if (qtyUnit === 'pct_equity') {
      notionalUsd = Math.max(0, equityUsd) * (parsedQtyVal / 100) * safeLev;
      assetQty = entry > 0 ? notionalUsd / entry : 0;
    } else if (slPrice != null && Math.abs(entry - slPrice) > entry * 0.00005) {
      // 'risk' with protective SL: exact real USD risk sizing
      const slDist = Math.abs(entry - slPrice);
      assetQty = slDist > 0 ? parsedQtyVal / slDist : 0;
      notionalUsd = assetQty * entry;
    } else {
      // 'risk' without SL: treat input as margin scaled by selected leverage
      notionalUsd = parsedQtyVal * safeLev;
      assetQty = entry > 0 ? notionalUsd / entry : 0;
    }

    // Resolve $ USD risk/reward protection levels using exact assetQty
    if (protUnit === 'usd_risk' && assetQty > 0) {
      const slUsdVal = Number(slInput);
      const tpUsdVal = Number(tpInput);
      if (slEnabled && slInput.trim() && Number.isFinite(slUsdVal) && slUsdVal > 0) {
        const dir = orderSide === 'buy' ? -1 : 1;
        slPrice = Math.max(0.0001, entry + dir * (slUsdVal / assetQty));
      }
      if (tpEnabled && tpInput.trim() && Number.isFinite(tpUsdVal) && tpUsdVal > 0) {
        const dir = orderSide === 'buy' ? 1 : -1;
        tpPrice = Math.max(0.0001, entry + dir * (tpUsdVal / assetQty));
      }
    }

    const plan = slPrice != null && tpPrice != null
      ? buildUsdRiskPlan(orderSide, entry, parsedQtyVal, slPrice, tpPrice, activeMarket.maxLeverage, activeMarket.symbol)
      : null;
    assetQty = plan?.quantity ?? 0;
    notionalUsd = plan?.notionalUsd ?? 0;
    const effectiveLeverage = plan?.leverage ?? 1;
    const marginUsd = plan?.marginUsd ?? 0;
    const eqPct = equityUsd > 0 ? (marginUsd / equityUsd) * 100 : 0;

    // Exact USD Risk & Reward & R:R ratio
    const estRiskUsd =
      slPrice != null && assetQty > 0
        ? Math.abs(
            (orderSide === 'buy' ? entry - slPrice : slPrice - entry) * assetQty,
          )
        : null;
    const estRewardUsd =
      tpPrice != null && assetQty > 0
        ? Math.abs(
            (orderSide === 'buy' ? tpPrice - entry : entry - tpPrice) * assetQty,
          )
        : null;
    const rrRatio =
      estRiskUsd && estRiskUsd > 0 && estRewardUsd && estRewardUsd > 0
        ? estRewardUsd / estRiskUsd
        : null;

    return {
      notionalUsd,
      marginUsd,
      effectiveLeverage,
      riskUsd: plan?.riskUsd ?? null,
      valid: plan !== null,
      assetQty,
      eqPct,
      slPrice,
      tpPrice,
      estRiskUsd,
      estRewardUsd,
      rrRatio,
    };
  }, [
    refEntryPrice,
    qtyUnit,
    parsedQtyVal,
    equityUsd,
    leverage,
    orderSide,
    protUnit,
    tpEnabled,
    slEnabled,
    slInput,
    tpInput,
    effectiveDecimals,
    currentAtr,
    activeMarket.maxLeverage,
  ]);

  // Strict real-time balance & GOGX 10% Stop-Out risk budget validation
  const riskBudgetStats = useMemo(() => {
    const availBal = Math.max(0, tradingBalanceUsd);
    const isWill10x = activeAccount?.accountType === 'will10x';
    const initialBal =
      activeAccount && activeAccount.initialBalanceUsd > 0
        ? activeAccount.initialBalanceUsd
        : availBal;
    const stopOutFloor =
      isWill10x && activeAccount
        ? activeAccount.stopOutFloorUsd != null && activeAccount.stopOutFloorUsd > 0
          ? activeAccount.stopOutFloorUsd
          : initialBal * 0.9
        : 0;
    const remainingStopOutUsd = isWill10x
      ? Math.max(0, equityUsd - stopOutFloor)
      : availBal;
    const maxSafeRiskUsd = isWill10x
      ? Math.max(0, Math.min(availBal, remainingStopOutUsd))
      : availBal;

    let errorReason: string | null = null;
    if (!computedOrder.valid) {
      errorReason = 'Enter valid USD risk and SL/TP levels.';
    } else if (availBal <= 0.01) {
      errorReason = 'Exceeds available balance';
    } else if (computedOrder.marginUsd > availBal + 0.01) {
      errorReason = 'Exceeds available balance';
    } else if (qtyUnit === 'risk' && parsedQtyVal > maxSafeRiskUsd + 0.01) {
      errorReason =
        isWill10x && remainingStopOutUsd < availBal
          ? `Exceeds remaining Stop-Out (${formatUsdMoney(remainingStopOutUsd)})`
          : 'Exceeds available balance';
    } else if (
      computedOrder.estRiskUsd != null &&
      computedOrder.estRiskUsd > maxSafeRiskUsd + 0.01
    ) {
      errorReason =
        isWill10x && remainingStopOutUsd < availBal
          ? `Exceeds remaining Stop-Out (${formatUsdMoney(remainingStopOutUsd)})`
          : 'Exceeds available balance';
    }

    return {
      isWill10x,
      availBal,
      remainingStopOutUsd,
      maxSafeRiskUsd,
      maxAllowedNotionalUsd: availBal * Math.max(1, leverage),
      errorReason,
    };
  }, [
    tradingBalanceUsd,
    activeAccount,
    equityUsd,
    computedOrder.marginUsd,
    computedOrder.valid,
    computedOrder.estRiskUsd,
    qtyUnit,
    parsedQtyVal,
    leverage,
  ]);

  // Quick R:R synchronizer (1:1, 1:2, 1:3) — ensures TP is mathematically exact multiple of SL
  const applyRrRatio = (mult: number) => {
    const slNum = Number(slInput);
    if (protUnit === 'pct' || protUnit === 'ticks' || protUnit === 'atr' || protUnit === 'usd_risk') {
      const baseSl = Number.isFinite(slNum) && slNum > 0 ? slNum : protUnit === 'usd_risk' ? 100 : 1;
      if (!Number.isFinite(slNum) || slNum <= 0) setSlInput(String(baseSl));
      setTpInput(String(Math.round(baseSl * mult * 100) / 100));
      return;
    }
    // price mode
    const entry = Math.max(0.0001, refEntryPrice);
    const slPrice =
      Number.isFinite(slNum) && slNum > 0
        ? slNum
        : orderSide === 'buy'
          ? entry * 0.99
          : entry * 1.01;
    if (!Number.isFinite(slNum) || slNum <= 0) {
      setSlInput(slPrice.toFixed(effectiveDecimals));
    }
    const slDist = Math.abs(entry - slPrice);
    const tpPrice =
      orderSide === 'buy'
        ? entry + slDist * mult
        : Math.max(0.0001, entry - slDist * mult);
    setTpInput(tpPrice.toFixed(effectiveDecimals));
  };

  // Synchronized TP / SL Price <-> USD Handlers (TradingView Pro Order Panel)
  const handleSyncTpPriceChange = (raw: string) => {
    setProtDraft(raw);
    const p = Number(raw);
    if (!Number.isFinite(p) || p <= 0) return;
    if (protUnit !== 'price') {
      const curSl = computedOrder.slPrice;
      setProtUnit('price');
      if (curSl != null && curSl > 0) setSlInput(curSl.toFixed(effectiveDecimals));
    }
    setTpInput(raw);
  };

  const handleSyncTpUsdChange = (raw: string) => {
    setProtDraft(raw);
    const clean = raw.replace(/[+$,\s]/g, '');
    const usd = Number(clean);
    if (!Number.isFinite(usd) || usd <= 0) return;
    const entry = Math.max(0.00001, refEntryPrice);
    const qty = computedOrder.assetQty;
    if (!(qty > 0)) return;
    const dir = orderSide === 'buy' ? 1 : -1;
    const nextPrice = Math.max(0.00001, entry + dir * (usd / qty));
    if (protUnit !== 'price') {
      const curSl = computedOrder.slPrice;
      setProtUnit('price');
      if (curSl != null && curSl > 0) setSlInput(curSl.toFixed(effectiveDecimals));
    }
    setTpInput(nextPrice.toFixed(effectiveDecimals));
  };

  const handleSyncSlPriceChange = (raw: string) => {
    setProtDraft(raw);
    const p = Number(raw);
    if (!Number.isFinite(p) || p <= 0) return;
    if (protUnit !== 'price') {
      const curTp = computedOrder.tpPrice;
      setProtUnit('price');
      if (curTp != null && curTp > 0) setTpInput(curTp.toFixed(effectiveDecimals));
    }
    setSlInput(raw);
  };

  const handleSyncSlUsdChange = (raw: string) => {
    setProtDraft(raw);
    const clean = raw.replace(/[-$,\s]/g, '');
    const usd = Number(clean);
    if (!Number.isFinite(usd) || usd <= 0) return;
    if (qtyUnit === 'risk') {
      setQtyInput(String(Math.round(usd * 100) / 100));
      return;
    }
    const entry = Math.max(0.00001, refEntryPrice);
    const qty = computedOrder.assetQty;
    if (!(qty > 0)) return;
    const dir = orderSide === 'buy' ? -1 : 1;
    const nextPrice = Math.max(0.00001, entry + dir * (usd / qty));
    if (protUnit !== 'price') {
      const curTp = computedOrder.tpPrice;
      setProtUnit('price');
      if (curTp != null && curTp > 0) setTpInput(curTp.toFixed(effectiveDecimals));
    }
    setSlInput(nextPrice.toFixed(effectiveDecimals));
  };

  const stepOrderQty = (deltaSign: -1 | 1) => {
    const cur = Math.max(0, Number(qtyInput) || 0);
    const step =
      qtyUnit === 'asset'
        ? cur >= 10
          ? 1
          : cur >= 1
            ? 0.25
            : 0.05
        : cur >= 100
          ? 25
          : cur >= 25
            ? 5
            : 1;
    const next = Math.max(0, Math.round((cur + deltaSign * step) * 10000) / 10000);
    setQtyInput(String(next));
  };

  const applyQuickOrderChip = (mode: 'usd_fixed' | 'half' | 'max', fixedVal = 0) => {
    const entry = Math.max(0.00001, refEntryPrice);
    if (mode === 'usd_fixed') {
      if (qtyUnit === 'asset') {
        const qty = Math.round((fixedVal / entry) * 10000) / 10000;
        setQtyInput(String(qty));
      } else {
        setQtyInput(String(fixedVal));
      }
      return;
    }
    const ratio = mode === 'half' ? 0.5 : 0.99;
    if (qtyUnit === 'risk') {
      const target = Math.max(0, Math.floor(riskBudgetStats.maxSafeRiskUsd * ratio * 100) / 100);
      setQtyInput(String(target));
    } else if (qtyUnit === 'usd') {
      const target = Math.max(0, Math.floor(riskBudgetStats.availBal * ratio * 100) / 100);
      setQtyInput(String(target));
    } else {
      const targetNotional = Math.max(0, riskBudgetStats.maxAllowedNotionalUsd * ratio);
      const qty = Math.max(0, Math.floor((targetNotional / entry) * 10000) / 10000);
      setQtyInput(String(qty));
    }
  };

  const applyQuickSlPct = (pct: number) => {
    if (protUnit === 'pct') {
      setSlInput(String(pct));
    } else if (refEntryPrice > 0) {
      const p =
        orderSide === 'buy'
          ? refEntryPrice * (1 - pct / 100)
          : refEntryPrice * (1 + pct / 100);
      setProtUnit('price');
      setSlInput(p.toFixed(effectiveDecimals));
    }
  };

  const applyQuickTpPct = (pct: number) => {
    if (protUnit === 'pct') {
      setTpInput(String(pct));
    } else if (refEntryPrice > 0) {
      const p =
        orderSide === 'buy'
          ? refEntryPrice * (1 + pct / 100)
          : refEntryPrice * (1 - pct / 100);
      setProtUnit('price');
      setTpInput(p.toFixed(effectiveDecimals));
    }
  };

  // Overlay lines for active symbol positions
  const chartOverlayLines = useMemo<ActiveOverlayLine[]>(() => {
    const out: ActiveOverlayLine[] = [];
    const symbolPositions = openPositionsStats.enriched.filter(
      (p) => p.symbol === activeSymbol,
    );
    for (const pos of symbolPositions) {
      const lotsVal = quantityToLots(pos.symbol, pos.quantity, pos.entryPrice);
      const qtyFmt = formatLotsLabel(lotsVal);
      out.push({
        id: `entry-${pos.id}`,
        positionId: pos.id,
        kind: 'entry',
        side: pos.side,
        price: pos.entryPrice,
        label: pos.side === 'buy' ? 'Long' : 'Short',
        qtyLabel: qtyFmt,
        pnlUsd: pos.pnlUsd,
        pnlPct: pos.pnlPct,
        draggable: false,
        dismissible: true,
      });
      const slDistPos =
        pos.stopLoss != null && pos.stopLoss > 0
          ? Math.abs(pos.entryPrice - pos.stopLoss)
          : 0;
      const tpDistPos =
        pos.takeProfit != null && pos.takeProfit > 0
          ? Math.abs(pos.takeProfit - pos.entryPrice)
          : 0;
      const rrLabel =
        slDistPos > 0 && tpDistPos > 0
          ? `1:${(tpDistPos / slDistPos).toFixed(1)}`
          : undefined;
      if (pos.takeProfit != null && pos.takeProfit > 0) {
        const tpDiff =
          pos.side === 'buy'
            ? pos.takeProfit - pos.entryPrice
            : pos.entryPrice - pos.takeProfit;
        out.push({
          id: `tp-${pos.id}`,
          positionId: pos.id,
          kind: 'tp',
          side: pos.side,
          price: pos.takeProfit,
          entryPrice: pos.entryPrice,
          quantity: pos.quantity,
          label: 'TP',
          qtyLabel: qtyFmt,
          pnlUsd: tpDiff * pos.quantity,
          rrLabel,
          draggable: true,
          dismissible: true,
        });
      }
      if (pos.stopLoss != null && pos.stopLoss > 0) {
        const slDiff =
          pos.side === 'buy'
            ? pos.stopLoss - pos.entryPrice
            : pos.entryPrice - pos.stopLoss;
        out.push({
          id: `sl-${pos.id}`,
          positionId: pos.id,
          kind: 'sl',
          side: pos.side,
          price: pos.stopLoss,
          entryPrice: pos.entryPrice,
          quantity: pos.quantity,
          label: 'SL',
          qtyLabel: qtyFmt,
          pnlUsd: slDiff * pos.quantity,
          rrLabel,
          draggable: true,
          dismissible: true,
        });
      }
    }
    return out;
  }, [openPositionsStats.enriched, activeSymbol]);

  const activeSymbolFirstPos = useMemo(
    () =>
      openPositionsStats.enriched.find((p) => p.symbol === activeSymbol) ??
      null,
    [openPositionsStats.enriched, activeSymbol],
  );

  // Execute order (direct or after confirmation modal)
  const executeOrderFinal = useCallback(
    async (payload: PendingConfirmOrder) => {
      if (killSwitchActive) {
        showToast(
          'Kill Switch active: disable it in the panel to place new orders.',
          'err',
        );
        return;
      }
      if (replayActive) {
        showToast('Cannot execute orders during Bar Replay mode.', 'err');
        return;
      }
      if (activeMarket.marketOpen === false) {
        const sched = getMarketScheduleStatus(activeMarket.symbol, activeMarket.category);
        showToast(
          sched.closedOrderMessage ||
            `Market Closed — Trading resumes at ${activeMarket.nextSessionText || 'next session'}`,
          'err',
        );
        return;
      }
      if (!localSimulation && payload.orderType !== 'market') {showToast('Deferred execution is currently available in Demo mode.','err');return;}
      if (!payload.riskUsd || payload.riskUsd < 1 || !payload.stopLoss || !payload.takeProfit) {
        showToast('USD risk, Stop Loss, and Take Profit are required.', 'err'); return;
      }
      if (payload.marginUsd <= 0) {
        showToast('Enter a valid USD amount.', 'err');
        return;
      }
      if (payload.marginUsd > tradingBalanceUsd + 0.01) {
        showToast(
          `Insufficient balance (${formatUsdMoney(tradingBalanceUsd)}). Transfer from GOGX Wallet with 0% fee.`,
          'err',
        );
        return;
      }
      if (
        payload.riskUsd != null &&
        payload.riskUsd > riskBudgetStats.maxSafeRiskUsd + 0.01
      ) {
        showToast(
          riskBudgetStats.isWill10x
            ? `Risk (${formatUsdMoney(payload.riskUsd)}) exceeds your available Stop-Out limit (${formatUsdMoney(riskBudgetStats.maxSafeRiskUsd)}).`
            : `Risk (${formatUsdMoney(payload.riskUsd)}) exceeds your available balance (${formatUsdMoney(tradingBalanceUsd)}).`,
          'err',
        );
        return;
      }
      setSubmittingOrder(true);
      try {
        await onPlaceOrder({
          symbol: payload.symbol,
          side: payload.side,
          orderType: payload.orderType,
          marginUsd: payload.marginUsd,
          leverage: payload.leverage,
          riskUsd: payload.riskUsd ?? null,
          limitPrice: payload.limitPrice,
          timeInForce: payload.timeInForce,
          quantityAsset: payload.quantityAsset,
          stopLoss: payload.stopLoss,
          takeProfit: payload.takeProfit,
          referencePrice: payload.referencePrice ?? null,
        });
        setAppearance(prev=>prev.showOrderLines?prev:{...prev,showOrderLines:true});
        if (appearance.alertSoundEnabled) playSoftPing();
        if(localSimulation && payload.orderType!=='market'){showToast('Pending order placed: will execute when price reaches target.','ok');return;}
        showToast(
          payload.riskUsd && payload.riskUsd > 0
            ? `${payload.side === 'buy' ? 'Buy' : 'Sell'} filled on ${payload.pair} · Risk set to ${formatUsdMoney(payload.riskUsd)}`
            : `${payload.side === 'buy' ? 'Buy' : 'Sell'} filled on ${payload.pair} (${formatUsdMoney(payload.marginUsd * payload.leverage)})`,
          'ok',
        );
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Failed to execute order.',
          'err',
        );
      } finally {
        setSubmittingOrder(false);
      }
    },
    [
      killSwitchActive,
      tradingBalanceUsd,
      riskBudgetStats.maxSafeRiskUsd,
      riskBudgetStats.isWill10x,
      onPlaceOrder,
      showToast,
      appearance.alertSoundEnabled,
      localSimulation,
      replayActive,
      activeMarket.marketOpen,
    ],
  );

  const requestPlaceOrder = (
    override?: Partial<{
      side: 'buy' | 'sell';
      orderType: 'market' | 'limit' | 'stop';
      marginUsd: number;
      leverage: number;
      limitPrice: number;
      timeInForce: 'DAY'|'GTC';
      quantityAsset: number;
      forceReview: boolean;
      riskUsd: number | null;
      stopLoss: number | null;
      takeProfit: number | null;
    }>,
  ) => {
    if (replayActive || submittingOrder || killSwitchActive) return;
    if (activeMarket.marketOpen === false) {
      const sched = getMarketScheduleStatus(activeMarket.symbol, activeMarket.category);
      showToast(
        sched.closedOrderMessage ||
          `Market Closed — Trading resumes at ${activeMarket.nextSessionText || 'next session'}`,
        'err',
      );
      return;
    }
    const side = override?.side ?? orderSide;
    const oType = override?.orderType ?? orderType;
    if (!localSimulation && oType !== 'market') {showToast('Pending orders are available in Demo; live engine executes market orders only.','err');return;}
    const limit = override?.limitPrice ?? Number(limitPriceInput);
    if (oType !== 'market' && !(Number.isFinite(limit) && limit > 0)) {
      showToast('Specify the entry price for this order.', 'err'); return;
    }
    const lastCandleClose =
      candles.length > 0 ? candles[candles.length - 1].close : 0;
    const visibleExecPrice =
      side === 'buy'
        ? askPrice > 0
          ? askPrice
          : effectiveLivePrice > 0
            ? effectiveLivePrice
            : lastCandleClose
        : bidPrice > 0
          ? bidPrice
          : effectiveLivePrice > 0
            ? effectiveLivePrice
            : lastCandleClose;
    const entry = oType !== 'market' ? limit : visibleExecPrice;
    const risk = override?.riskUsd ?? parsedQtyVal;
    const sl = override?.stopLoss ?? computedOrder.slPrice;
    const tp = override?.takeProfit ?? computedOrder.tpPrice;
    const plan = sl != null && tp != null
      ? buildUsdRiskPlan(side,entry,risk,sl,tp,activeMarket.maxLeverage,activeMarket.symbol)
      : null;
    if (!plan) {
      showToast('Enter at least $1 risk and a valid SL/TP for this order side.', 'err'); return;
    }
    if (plan.marginUsd > riskBudgetStats.availBal + 0.001) {
      showToast(`Required margin (${formatUsdMoney(plan.marginUsd)}) exceeds your available balance.`, 'err'); return;
    }
    if (plan.riskUsd > riskBudgetStats.maxSafeRiskUsd + 0.001) {
      showToast(`Risk (${formatUsdMoney(plan.riskUsd)}) exceeds your risk budget.`, 'err'); return;
    }
    const req: PendingConfirmOrder = {
      symbol: activeSymbol, pair: activeMarket.pair, side, orderType: oType,
      marginUsd: plan.marginUsd, leverage: plan.leverage, riskUsd: plan.riskUsd,
      limitPrice: oType !== 'market' ? limit : undefined,
      timeInForce: override?.timeInForce, stopLoss: plan.stopLoss,
      takeProfit: plan.takeProfit, estQty: plan.quantity,
      referencePrice: effectiveLivePrice > 0 ? effectiveLivePrice : lastCandleClose > 0 ? lastCandleClose : entry,
    };
    void executeOrderFinal(req);
  };

  const handleMobileQuickOrder = (side: 'buy' | 'sell') => {
    const cfg = ORDER_PRESETS[mobileBracketMode];
    const lastCandleClose =
      candles.length > 0 ? candles[candles.length - 1].close : 0;
    const entry =
      side === 'buy'
        ? askPrice > 0
          ? askPrice
          : effectiveLivePrice > 0
            ? effectiveLivePrice
            : lastCandleClose
        : bidPrice > 0
          ? bidPrice
          : effectiveLivePrice > 0
            ? effectiveLivePrice
            : lastCandleClose;
    requestPlaceOrder({side,orderType:'market',riskUsd:mobileSizeUsd,...percentBracket(side,entry,cfg.slPct,cfg.tpPct)});
  };

  // Drag / Dismiss / Break-Even on Chart Overlay Lines
  const handleDragOverlayLine = useCallback(
    (line: ActiveOverlayLine, newPrice: number, commit: boolean) => {
      if (!commit || !line.positionId) return;
      const pos = positions.find((p) => p.id === line.positionId);
      if (!pos) return;
      const nextSl = line.kind === 'sl' ? newPrice : pos.stopLoss;
      const nextTp = line.kind === 'tp' ? newPrice : pos.takeProfit;
      void onUpdateProtection(pos.id, nextSl, nextTp)
        .then(() => {
          showToast(
            `${line.kind === 'tp' ? 'Take Profit' : 'Stop Loss'} updated to $${formatTradePrice(newPrice, effectiveDecimals)}`,
            'ok',
          );
        })
        .catch(() => showToast('Unable to update SL/TP.', 'err'));
    },
    [positions, onUpdateProtection, showToast, effectiveDecimals],
  );

  const handleDismissOverlayLine = useCallback(
    (line: ActiveOverlayLine) => {
      if (!line.positionId) return;
      const pos = positions.find((p) => p.id === line.positionId);
      if (!pos) return;
      if (line.kind === 'entry') {
        void onClosePosition(pos.id)
          .then(() => showToast(`Position ${pos.pair} closed at market.`, 'ok'))
          .catch(() => showToast('Unable to close position.', 'err'));
      } else if (line.kind === 'tp') {
        void onUpdateProtection(pos.id, pos.stopLoss, null)
          .then(() => showToast('Take Profit removed.', 'info'))
          .catch(() => showToast('Error removing TP.', 'err'));
      } else if (line.kind === 'sl') {
        void onUpdateProtection(pos.id, null, pos.takeProfit)
          .then(() => showToast('Stop Loss removed.', 'info'))
          .catch(() => showToast('Error removing SL.', 'err'));
      }
    },
    [positions, onClosePosition, onUpdateProtection, showToast],
  );

  const handleBreakEvenOverlayLine = useCallback(
    (line: ActiveOverlayLine) => {
      if (!line.positionId) return;
      void onBreakEven(line.positionId)
        .then(() => showToast('Stop Loss moved to Break-Even (entry price).', 'ok'))
        .catch(() => showToast('Unable to apply Break-Even.', 'err'));
    },
    [onBreakEven, showToast],
  );

  // Drawings CRUD + Undo/Redo
  const currentDrawings = drawingsBySymbol[activeSymbol] ?? [];
  const currentRedo = redoStackBySymbol[activeSymbol] ?? [];

  const handleAddDrawing = useCallback(
    (d: ChartDrawing) => {
      const clean = sanitizeDrawing(d);
      if (!clean) return;
      setDrawingsBySymbol((prev) => ({
        ...prev,
        [activeSymbol]: [...(prev[activeSymbol] ?? []), clean],
      }));
      setRedoStackBySymbol((prev) => ({...prev, [activeSymbol]: []}));
    },
    [activeSymbol],
  );

  const handleUpdateDrawing = useCallback(
    (id: string, updater: (prev: ChartDrawing) => ChartDrawing) => {
      setDrawingsBySymbol((prev) => ({
        ...prev,
        [activeSymbol]: (prev[activeSymbol] ?? []).map((item) => {
          if (item.id !== id) return item;
          const next = sanitizeDrawing(updater(item));
          return next ?? item;
        }),
      }));
    },
    [activeSymbol],
  );

  const handleDeleteDrawing = useCallback(
    (id: string) => {
      setDrawingsBySymbol((prev) => ({
        ...prev,
        [activeSymbol]: (prev[activeSymbol] ?? []).filter(
          (item) => item.id !== id,
        ),
      }));
    },
    [activeSymbol],
  );

  const [chartUndoStack, setChartUndoStack] = useState<
    Array<{
      type: 'range' | 'timeframe' | 'style';
      rangeLabel?: string;
      zoomBars?: number | null;
      tf?: WillTradeTimeframe;
      tfLabel?: string;
      style?: ChartAppearanceSettings['candleStyle'];
    }>
  >([]);

  const handleUndoDrawing = useCallback(() => {
    if (currentDrawings.length > 0) {
      const last = currentDrawings[currentDrawings.length - 1];
      setDrawingsBySymbol((prev) => ({
        ...prev,
        [activeSymbol]: (prev[activeSymbol] ?? []).slice(0, -1),
      }));
      setRedoStackBySymbol((prev) => ({
        ...prev,
        [activeSymbol]: [...(prev[activeSymbol] ?? []), last],
      }));
      showToast('Last drawing undone.', 'info');
      return;
    }

    if (chartUndoStack.length > 0) {
      const lastAction = chartUndoStack[chartUndoStack.length - 1];
      setChartUndoStack((prev) => prev.slice(0, -1));
      if (lastAction.type === 'range') {
        if (lastAction.rangeLabel) setActiveRangeLabel(lastAction.rangeLabel);
        setZoomBarsOverride(lastAction.zoomBars ?? null);
        showToast('Previous chart range restored.', 'info');
      } else if (lastAction.type === 'timeframe' && lastAction.tf) {
        setActiveTfLabel(lastAction.tfLabel ?? lastAction.tf);
        onSelectTimeframe(lastAction.tf);
        showToast(`Restored timeframe ${lastAction.tfLabel ?? lastAction.tf}.`, 'info');
      } else if (lastAction.type === 'style' && lastAction.style) {
        setAppearance((prev) => ({...prev, candleStyle: lastAction.style!}));
        showToast('Previous chart style restored.', 'info');
      }
      return;
    }

    // Fallback: cleanly reset chart pan/zoom view so Undo is always responsive
    setZoomBarsOverride(null);
    setResetViewToken((n) => n + 1);
    showToast('Chart view reset.', 'info');
  }, [activeSymbol, currentDrawings, chartUndoStack, onSelectTimeframe, showToast]);

  const handleRedoDrawing = useCallback(() => {
    if (currentRedo.length === 0) return;
    const restored = currentRedo[currentRedo.length - 1];
    setRedoStackBySymbol((prev) => ({
      ...prev,
      [activeSymbol]: (prev[activeSymbol] ?? []).slice(0, -1),
    }));
    setDrawingsBySymbol((prev) => ({
      ...prev,
      [activeSymbol]: [...(prev[activeSymbol] ?? []), restored],
    }));
  }, [activeSymbol, currentRedo]);

  // Desktop Ctrl+Z / Ctrl+Y (Cmd+Z / Cmd+Shift+Z) drawing undo/redo shortcuts
  useEffect(() => {
    if (!isDesktop) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedoDrawing();
        else handleUndoDrawing();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedoDrawing();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isDesktop, handleUndoDrawing, handleRedoDrawing]);

  const handleClearDrawings = () => {
    setDrawingsBySymbol((prev) => ({...prev, [activeSymbol]: []}));
    setRedoStackBySymbol((prev) => ({...prev, [activeSymbol]: []}));
    showToast('Chart drawings cleared.', 'info');
  };

  const handleZoomIn = () => {
    setZoomBarsOverride((prev) => {
      const current = prev ?? 112;
      return Math.max(24, Math.round(current * 0.72));
    });
  };

  const handleCloseAllPositions = async () => {
    if (openPositionsStats.enriched.length === 0) return;
    try {
      for (const pos of openPositionsStats.enriched) {
        await onClosePosition(pos.id);
      }
      showToast('All open positions closed.', 'ok');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Unable to close all positions.',
        'err',
      );
    }
  };

  // PNG Snapshot export
  const handleSnapshot = () => {
    const canvas = desktopCanvasRef.current || mobileCanvasRef.current;
    if (!canvas) return;
    try {
      const url = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = `GOGX-${activeSymbol}-${timeframe}.png`;
      a.click();
      showToast('PNG snapshot exported.', 'ok');
    } catch {
      showToast('Unable to export chart snapshot.', 'err');
    }
  };

  // Toggle Replay mode
  const handleToggleReplay = () => {
    if (replayActive) {
      setReplayActive(false);
      setReplayPlaying(false);
      showToast('Bar Replay exited — back to live data.', 'info');
    } else {
      const start = Math.max(25, Math.floor(candles.length * 0.6));
      setReplayIndex(start);
      setReplayActive(true);
      setReplayPlaying(false);
      showToast('Bar Replay active — use Play or Step to advance.', 'info');
    }
  };

  // Toggle Fullscreen mode cleanly
  const handleToggleFullscreen = () => {
    try {
      if (!document.fullscreenElement) {
        void document.documentElement.requestFullscreen?.();
      } else {
        void document.exitFullscreen?.();
      }
    } catch {
      showToast('Fullscreen is unavailable in this window.', 'info');
    }
  };

  // Debounced server-side search across ALL 1,300+ global world instruments
  useEffect(() => {
    const q = symbolSearch.trim();
    if ((!symbolPickerOpen && !watchlistOpen) || q.length < 2) {
      setRemoteSearchMarkets([]);
      setSearchingRemote(false);
      return;
    }
    const ctrl = new AbortController();
    setSearchingRemote(true);
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/will-trade/markets?q=${encodeURIComponent(q)}`,
          {cache: 'no-store', signal: ctrl.signal},
        );
        if (!res.ok) return;
        const data = (await res.json()) as {
          ok?: boolean;
          markets?: WillTradeMarketItem[];
        };
        if (Array.isArray(data.markets)) {
          setRemoteSearchMarkets(data.markets);
        }
      } catch {
        // ignore abort/transient errors
      } finally {
        if (!ctrl.signal.aborted) {
          setSearchingRemote(false);
        }
      }
    }, 220);
    return () => {
      window.clearTimeout(timer);
      ctrl.abort();
    };
  }, [symbolSearch, symbolPickerOpen, watchlistOpen]);

  // Filtered Markets for Search / Watchlist (merges live core markets + global remote matches)
  const filteredMarkets = useMemo(() => {
    const q = symbolSearch.trim().toLowerCase();
    const combinedMap = new Map<string, WillTradeMarketItem>();
    for (const m of markets) combinedMap.set(m.symbol, m);
    if (q.length >= 2) {
      for (const m of remoteSearchMarkets) {
        if (!combinedMap.has(m.symbol)) combinedMap.set(m.symbol, m);
      }
    }
    const allList = Array.from(combinedMap.values());
    return allList.filter((m) => {
      if (marketCategory !== 'all' && m.category !== marketCategory) {
        return false;
      }
      if (!q) return true;
      return (
        m.symbol.toLowerCase().includes(q) ||
        m.pair.toLowerCase().includes(q) ||
        m.name.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q)
      );
    });
  }, [markets, remoteSearchMarkets, symbolSearch, marketCategory]);

  const userInitial = (user?.name || 'W').trim().charAt(0).toUpperCase();
  const userInitials = (() => {
    const parts = (user?.name || 'W').trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return (parts[0] || 'W').slice(0, 2).toUpperCase();
  })();

  const openSettingsAt = (tab: SettingsTabId = 'symbol') => {
    setSettingsTab(tab);
    setSettingsOpen(true);
  };

  const axisActivePositions=openPositionsStats.enriched.filter(p=>p.symbol===activeSymbol);
  const axisNetQty=axisActivePositions.reduce((sum,p)=>sum+(p.side==='buy'?p.quantity:-p.quantity),0);
  const axisMarginPct=equityUsd>0?Math.max(0,Math.min(100,(openPositionsStats.totalMargin+pendingOrders.reduce((n,p)=>n+p.marginUsd,0))/equityUsd*100)):0;
  const axisAvailablePct=equityUsd>0?Math.max(0,Math.min(100,tradingBalanceUsd/equityUsd*100)):0;
  const axisPreset=ORDER_PRESETS[axisAtm];
  const axisRisk=Number(axisQuickQty);
  const axisBracket=percentBracket('buy',askPrice,axisPreset.slPct,axisPreset.tpPct);
  const axisEstimate=buildUsdRiskPlan('buy',askPrice,axisRisk,axisBracket.stopLoss,axisBracket.takeProfit,activeMarket.maxLeverage);
  const axisQuickOrder=(side:'buy'|'sell',type:'market'|'limit')=>{
    if(replayActive||submittingOrder||activeMarket.marketOpen===false||killSwitchActive)return;
    const risk=Number(axisQuickQty);
    const entry=type==='limit'?(side==='buy'?bidPrice:askPrice):(side==='buy'?askPrice:bidPrice);
    const cfg=ORDER_PRESETS[axisAtm];
    const bracket=percentBracket(side,entry,cfg.slPct,cfg.tpPct);
    if(!buildUsdRiskPlan(side,entry,risk,bracket.stopLoss,bracket.takeProfit,activeMarket.maxLeverage)){
      showToast('Enter a valid USD risk (minimum $1).','err');return;
    }
    if (!localSimulation && type !== 'market') {
      showToast('Pending orders are available in Demo until live deferred execution is enabled.','info');return;
    }
    requestPlaceOrder({side,orderType:type,riskUsd:risk,...bracket,timeInForce:axisTif,...(type==='limit'?{limitPrice:entry}:{})});
    setBottomDrawerTab(type==='limit'?'orders':'positions');setBottomDrawerOpen(true);
  };

  const axisTabSelect=(t:typeof axisTabs[number])=>{setAxisTabId(t.id);onSelectSymbol(t.symbol);onSelectTimeframe(t.tf);};
  const axisTabClose=(id:string)=>{
    if(axisTabs.length===1){onBackToDashboard?.();return;}
    const remaining=axisTabs.filter(t=>t.id!==id);
    if(id===axisTabId)axisTabSelect(remaining[Math.max(0,axisTabs.findIndex(t=>t.id===id)-1)]);
    setAxisTabs(remaining);
  };
  const axisConfirmExit=async()=>{
    if(axisExitBusy||!axisExit)return;
    if(axisExit==='protect'){setBottomDrawerTab('positions');setBottomDrawerOpen(true);setAxisExit(null);return;}
    setAxisExitBusy(true);
    try{for(const p of axisActivePositions){if(axisExit==='close')await onClosePosition(p.id);else await onBreakEven(p.id);}setAxisExit(null);showToast(axisExit==='close'?'Symbol positions closed.':'Protections moved to breakeven.','ok');}
    catch(err){showToast(err instanceof Error?err.message:'Unable to complete action.','err');}
    finally{setAxisExitBusy(false);}
  };
  const axisCurrentCompare=markets.find(m=>m.symbol===axisCompareSymbol);
  return (
    <div className="will-professional-terminal h-full w-full max-w-[100vw] flex flex-col overflow-hidden select-none bg-[#0D0E12] text-[#F1F5F9]">
      <TerminalIntroOverlay replayKey={introReplayKey} />
      {/* ================================================================= */}
      {/* DESKTOP TERMINAL (Obsidian Dark Institutional Mode)               */}
      {/* ================================================================= */}
      {isDesktop ? (
      <Suspense fallback={<div className="h-full w-full bg-[#000000]" />}>
      <WillDesktopMinimalTerminal
        isDemo={isDemo}
        activeAccount={activeAccount ?? null}
        accounts={accounts}
        tradingBalanceUsd={tradingBalanceUsd}
        todayRealizedPnl={todayRealizedPnl}
        totalUnrealizedPnl={openPositionsStats.totalUnrealized}
        markets={markets}
        activeMarket={activeMarket}
        activeSymbol={activeSymbol}
        timeframe={timeframe}
        activeTfLabel={activeTfLabel}
        candleStyle={appearance.candleStyle}
        onChangeCandleStyle={(style) => {
          setAppearance((prev) => ({...prev, candleStyle: style}));
          showToast(
            `Chart style: ${style === 'heikin_ashi' ? 'Heikin Ashi' : style}`,
            'info',
          );
        }}
        scaleMode={appearance.scaleMode ?? 'normal'}
        onChangeScaleMode={(mode) => {
          setAppearance((prev) => ({...prev, scaleMode: mode}));
          showToast(`Price scale: ${mode.toUpperCase()}`, 'info');
        }}
        alertSoundEnabled={appearance.alertSoundEnabled !== false}
        onToggleAlertSound={() =>
          setAppearance((prev) => ({
            ...prev,
            alertSoundEnabled: prev.alertSoundEnabled === false,
          }))
        }
        askPrice={askPrice}
        bidPrice={bidPrice}
        decimals={effectiveDecimals}
        atr14={computeAtr14(effectiveCandles)}
        riskUsd={axisQuickQty}
        onChangeRiskUsd={setAxisQuickQty}
        submittingOrder={submittingOrder}
        activeTool={activeTool}
        onSelectTool={setActiveTool}
        onClearDrawings={handleClearDrawings}
        magnetEnabled={magnetEnabled}
        onToggleMagnet={() => setMagnetEnabled((v) => !v)}
        stayInDrawingMode={stayInDrawingMode}
        onToggleStayInDrawingMode={() => setStayInDrawingMode((v) => !v)}
        drawingsLocked={drawingsLocked}
        onToggleDrawingsLocked={() => setDrawingsLocked((v) => !v)}
        canUndo={currentDrawings.length > 0}
        canRedo={currentRedo.length > 0}
        onUndo={handleUndoDrawing}
        onRedo={handleRedoDrawing}
        replayActive={replayActive}
        replayPlaying={replayPlaying}
        replaySpeed={replaySpeed}
        replayBarInfo={{
          current: Math.min(candles.length, replayIndex + 1),
          total: candles.length,
        }}
        onToggleReplay={handleToggleReplay}
        onReplayTogglePlay={() => setReplayPlaying((v) => !v)}
        onReplayStep={() =>
          setReplayIndex((prev) => Math.min(candles.length - 1, prev + 1))
        }
        onReplayChangeSpeed={setReplaySpeed}
        onZoomIn={handleZoomIn}
        activeDateRange={activeRangeLabel}
        onSelectDateRange={(label, bars) => {
          setActiveRangeLabel(label);
          setZoomBarsOverride(bars);
        }}
        onSnapshot={handleSnapshot}
        onToggleFullscreen={handleToggleFullscreen}
        activeAlertsCount={alerts.filter((a) => !a.triggered).length}
        positions={openPositionsStats.enriched}
        pendingOrders={pendingOrders}
        history={history}
        workspaceView={workspaceView === "calendar" ? "calendar" : "chart"}
        onToggleWorkspaceView={() =>
          setWorkspaceView((v) => (v === "calendar" ? "chart" : "calendar"))
        }
        calendarNode={
          <Suspense fallback={<div className="h-full w-full bg-[#0B0D12]" />}>
            <WillTradeCalendarView
              history={history}
              openPositions={positions}
              onJumpToSymbol={(sym) => {
                onSelectSymbol(sym);
                setWorkspaceView("chart");
              }}
            />
          </Suspense>
        }
        onBackToDashboard={onBackToDashboard}
        onSelectAccount={onSelectAccount}
        onSelectSymbol={onSelectSymbol}
        onSelectTimeframe={(tf, label) => {
          setActiveTfLabel(label);
          onSelectTimeframe(tf);
          setZoomBarsOverride(null);
        }}
        onOpenSymbolPicker={() => {
          setSymbolSearch("");
          setSymbolPickerOpen(true);
        }}
        onOpenIndicators={() => setIndicatorsMenuOpen(true)}
        onOpenAlerts={() => openSettingsAt("alerts")}
        onOpenSettings={() => openSettingsAt("symbol")}
        onOpenTransfer={() => {
          setTransferInitDir("to_trading");
          setTransferModalOpen(true);
        }}
        onBreakEven={onBreakEven}
        onClosePosition={onClosePosition}
        onCloseAllPositions={handleCloseAllPositions}
        onCancelPending={onCancelPending}
        onPlaceTicketOrder={({
          side,
          orderType: tType,
          riskUsd: rUsd,
          stopLoss,
          takeProfit,
          limitPrice,
        }) => {
          const entry =
            tType !== "market" && limitPrice
              ? limitPrice
              : side === "buy"
                ? askPrice
                : bidPrice;
          const fallbackBracket = computeAtrBracket(
            side,
            entry,
            effectiveCandles,
            effectiveDecimals,
            1.5,
            3.0,
          );
          requestPlaceOrder({
            side,
            orderType: tType,
            riskUsd: rUsd,
            stopLoss: stopLoss ?? fallbackBracket.stopLoss,
            takeProfit: takeProfit ?? fallbackBracket.takeProfit,
            limitPrice,
            timeInForce: axisTif,
          });
        }}
        onNotify={showToast}
        chartBackground={appearance.background || "#000000"}
        indicators={indicators}
        onChangeIndicators={setIndicators}
        onEditIndicator={setEditingIndicatorKey}
        chartNode={
          <>
            <WillTradeChart
              symbol={activeSymbol}
              pair={
                activeMarket.symbol === "SVRA"
                  ? "Sovara / USD"
                  : activeMarket.pair
              }
              timeframe={timeframe}
              timeframeLabel={activeTfLabel}
              decimals={activeMarket.decimals}
              candles={effectiveCandles}
              livePrice={effectiveLivePrice}
              settings={{
                ...appearance,
                background: appearance.background || "#000000",
                showGrid: appearance.showGrid,
                showVerticalGrid: appearance.showVerticalGrid !== false,
                showHorizontalGrid: appearance.showHorizontalGrid !== false,
                gridColor: appearance.gridColor || "#16161A",
                gridOpacity:
                  typeof appearance.gridOpacity === "number"
                    ? appearance.gridOpacity
                    : 0.28,
                bullColor: appearance.bullColor || "#089981",
                bearColor: appearance.bearColor || "#F23645",
                bullBorderColor: appearance.bullBorderColor || "#089981",
                bearBorderColor: appearance.bearBorderColor || "#F23645",
                bullWickColor: appearance.bullWickColor || "#089981",
                bearWickColor: appearance.bearWickColor || "#F23645",
                showCountdown: appearance.showCountdown !== false,
                showVolumeReadout: false,
              }}
              indicators={{...indicators, volume: true}}
              onChangeIndicators={setIndicators}
              onOpenIndicatorEditor={setEditingIndicatorKey}
              quoteActions={undefined}
              activeTool={activeTool}
              magnetEnabled={magnetEnabled}
              drawingsLocked={drawingsLocked}
              drawingsHidden={drawingsHidden}
              drawings={currentDrawings}
              onAddDrawing={handleAddDrawing}
              onUpdateDrawing={handleUpdateDrawing}
              onDeleteDrawing={handleDeleteDrawing}
              onToolUsed={() => {
                if (!stayInDrawingMode) setActiveTool("cursor");
              }}
              overlayLines={chartOverlayLines}
              onDragOverlayLine={handleDragOverlayLine}
              onDismissOverlayLine={handleDismissOverlayLine}
              onBreakEvenOverlayLine={handleBreakEvenOverlayLine}
              alerts={alerts}
              closedTrades={replayActive ? [] : history}
              zoomBarsOverride={zoomBarsOverride}
              resetViewToken={resetViewToken}
              orderNotionalUsd={computedOrder.notionalUsd || 1000}
              canvasRefExternal={desktopCanvasRef}
              onLoadMoreHistory={replayActive ? undefined : onLoadMoreHistory}
              loadingHistory={loadingMoreHistory}
              marketOpen={activeMarket.marketOpen !== false}
              dataStatus={
                replayActive
                  ? "replay"
                  : activeMarket.source?.includes("simulat") ||
                      candleSource?.includes("simulat") ||
                      activeMarket.symbol === "SVRA"
                    ? "simulated"
                    : isExecutableQuote(
                          activeMarket.source,
                          activeMarket.updatedAt,
                          Date.now(),
                          activeMarket.marketOpen !== false,
                        )
                      ? "live"
                      : "indicative"
              }
              sessionLabel={activeMarket.sessionLabel}
              nextSessionText={activeMarket.nextSessionText}
              minimalOverlay
              workspaceTheme="dark"
            />
            {candlesLoading && effectiveCandles.length === 0 && (
              <div className="absolute inset-0 flex items-center justify-center z-20 bg-black/75 backdrop-blur-[1px]">
                <div className="w-6 h-6 rounded-full border-2 border-[#089981] border-t-transparent animate-spin" />
              </div>
            )}
          </>
        }
      />
      </Suspense>
      ) : (
      /* ================================================================= */
      /* NATIVE MINIMALIST DARK MOBILE TERMINAL (< 1024px)                 */
      /* ================================================================= */
      <WillMobilePrivateBankTerminal
        isDemo={isDemo}
        activeAccount={activeAccount ?? null}
        accounts={accounts}
        tradingBalanceUsd={tradingBalanceUsd}
        todayRealizedPnl={todayRealizedPnl}
        totalUnrealizedPnl={openPositionsStats.totalUnrealized}
        markets={markets}
        activeMarket={activeMarket}
        activeSymbol={activeSymbol}
        timeframe={timeframe}
        activeTfLabel={activeTfLabel}
        candleStyle={appearance.candleStyle}
        onChangeCandleStyle={(style) => {
          setChartUndoStack((prev) => [
            ...prev.slice(-19),
            {type: 'style', style: appearance.candleStyle},
          ]);
          setAppearance((prev) => ({...prev, candleStyle: style}));
          showToast(
            `Chart style: ${style === 'heikin_ashi' ? 'Heikin Ashi' : style}`,
            'info',
          );
        }}
        scaleMode={appearance.scaleMode ?? 'normal'}
        onChangeScaleMode={(mode) => {
          setAppearance((prev) => ({...prev, scaleMode: mode}));
          showToast(`Price scale: ${mode.toUpperCase()}`, 'info');
        }}
        alertSoundEnabled={appearance.alertSoundEnabled !== false}
        onToggleAlertSound={() =>
          setAppearance((prev) => ({
            ...prev,
            alertSoundEnabled: prev.alertSoundEnabled === false,
          }))
        }
        latestCandle={effectiveCandles[effectiveCandles.length - 1] ?? null}
        askPrice={askPrice}
        bidPrice={bidPrice}
        decimals={effectiveDecimals}
        atr14={computeAtr14(effectiveCandles)}
        riskUsd={axisQuickQty}
        onChangeRiskUsd={setAxisQuickQty}
        submittingOrder={submittingOrder}
        activeTool={activeTool}
        onSelectTool={setActiveTool}
        onClearDrawings={handleClearDrawings}
        canUndo={currentDrawings.length > 0 || chartUndoStack.length > 0}
        onUndo={handleUndoDrawing}
        activeDateRange={activeRangeLabel}
        onSelectDateRange={(label, bars) => {
          setChartUndoStack((prev) => [
            ...prev.slice(-19),
            {
              type: 'range',
              rangeLabel: activeRangeLabel,
              zoomBars: zoomBarsOverride,
            },
          ]);
          setActiveRangeLabel(label);
          setZoomBarsOverride(bars);
        }}
        onToggleFullscreen={handleToggleFullscreen}
        activeAlertsCount={alerts.filter((a) => !a.triggered).length}
        positions={openPositionsStats.enriched}
        pendingOrders={pendingOrders}
        history={history}
        onBackToDashboard={onBackToDashboard}
        onSelectAccount={onSelectAccount}
        onSelectSymbol={onSelectSymbol}
        onSelectTimeframe={(tf, label) => {
          setChartUndoStack((prev) => [
            ...prev.slice(-19),
            {type: 'timeframe', tf: timeframe, tfLabel: activeTfLabel},
          ]);
          setActiveTfLabel(label);
          onSelectTimeframe(tf);
          setZoomBarsOverride(null);
        }}
        onResetChartView={() => setResetViewToken((n) => n + 1)}
        onCycleCandleStyle={() => {
          const styles: Array<ChartAppearanceSettings["candleStyle"]> = [
            "candles",
            "hollow",
            "bars",
            "line",
            "area",
            "heikin_ashi",
          ];
          const next =
            styles[(styles.indexOf(appearance.candleStyle) + 1) % styles.length];
          setAppearance((p) => ({...p, candleStyle: next}));
          showToast(`Chart style: ${next}`, "info");
        }}
        onOpenSymbolPicker={() => {
          setSymbolSearch("");
          setSymbolPickerOpen(true);
        }}
        onOpenIndicators={() => setIndicatorsMenuOpen(true)}
        onOpenAlerts={() => openSettingsAt("alerts")}
        onOpenSettings={() => openSettingsAt("symbol")}
        onOpenTransfer={() => {
          setTransferInitDir("to_trading");
          setTransferModalOpen(true);
        }}
        onBreakEven={onBreakEven}
        onClosePosition={onClosePosition}
        onCloseAllPositions={handleCloseAllPositions}
        onCancelPending={onCancelPending}
        onPlaceTicketOrder={({
          side,
          orderType: tType,
          riskUsd: rUsd,
          stopLoss,
          takeProfit,
          limitPrice,
        }) => {
          const entry =
            tType !== "market" && limitPrice
              ? limitPrice
              : side === "buy"
                ? askPrice
                : bidPrice;
          const fallbackBracket = computeAtrBracket(
            side,
            entry,
            effectiveCandles,
            effectiveDecimals,
            1.5,
            3.0,
          );
          requestPlaceOrder({
            side,
            orderType: tType,
            riskUsd: rUsd,
            stopLoss: stopLoss ?? fallbackBracket.stopLoss,
            takeProfit: takeProfit ?? fallbackBracket.takeProfit,
            limitPrice,
            timeInForce: axisTif,
          });
        }}
        chartBackground={appearance.background || "#000000"}
        indicators={indicators}
        onChangeIndicators={setIndicators}
        onEditIndicator={setEditingIndicatorKey}
        chartNode={
          <>
            <WillTradeChart
              symbol={activeSymbol}
              pair={
                activeMarket.symbol === "SVRA"
                  ? "Sovara / USD"
                  : activeMarket.pair
              }
              timeframe={timeframe}
              timeframeLabel={activeTfLabel}
              decimals={activeMarket.decimals}
              candles={effectiveCandles}
              livePrice={effectiveLivePrice}
              settings={{
                ...appearance,
                background: appearance.background || "#000000",
                showGrid: appearance.showGrid,
                showVerticalGrid: appearance.showVerticalGrid !== false,
                showHorizontalGrid: appearance.showHorizontalGrid !== false,
                gridColor: appearance.gridColor || "#16161A",
                gridOpacity:
                  typeof appearance.gridOpacity === "number"
                    ? appearance.gridOpacity
                    : 0.28,
                bullColor: appearance.bullColor || "#089981",
                bearColor: appearance.bearColor || "#F23645",
                bullBorderColor: appearance.bullBorderColor || "#089981",
                bearBorderColor: appearance.bearBorderColor || "#F23645",
                bullWickColor: appearance.bullWickColor || "#089981",
                bearWickColor: appearance.bearWickColor || "#F23645",
                showCountdown: appearance.showCountdown !== false,
                showVolumeReadout: false,
              }}
              indicators={{...indicators, volume: true}}
              onChangeIndicators={setIndicators}
              onOpenIndicatorEditor={setEditingIndicatorKey}
              quoteActions={undefined}
              activeTool={activeTool}
              magnetEnabled={magnetEnabled}
              drawingsLocked={drawingsLocked}
              drawingsHidden={drawingsHidden}
              drawings={currentDrawings}
              onAddDrawing={handleAddDrawing}
              onUpdateDrawing={handleUpdateDrawing}
              onDeleteDrawing={handleDeleteDrawing}
              onToolUsed={() => {
                if (!stayInDrawingMode) setActiveTool("cursor");
              }}
              overlayLines={chartOverlayLines}
              onDragOverlayLine={handleDragOverlayLine}
              onDismissOverlayLine={handleDismissOverlayLine}
              onBreakEvenOverlayLine={handleBreakEvenOverlayLine}
              alerts={alerts}
              closedTrades={replayActive ? [] : history}
              zoomBarsOverride={zoomBarsOverride}
              resetViewToken={resetViewToken}
              orderNotionalUsd={computedOrder.notionalUsd || 1000}
              canvasRefExternal={mobileCanvasRef}
              onLoadMoreHistory={replayActive ? undefined : onLoadMoreHistory}
              loadingHistory={loadingMoreHistory}
              marketOpen={activeMarket.marketOpen !== false}
              dataStatus={
                replayActive
                  ? "replay"
                  : activeMarket.source?.includes("simulat") ||
                      candleSource?.includes("simulat") ||
                      activeMarket.symbol === "SVRA"
                    ? "simulated"
                    : isExecutableQuote(
                          activeMarket.source,
                          activeMarket.updatedAt,
                          Date.now(),
                          activeMarket.marketOpen !== false,
                        )
                      ? "live"
                      : "indicative"
              }
              sessionLabel={activeMarket.sessionLabel}
              nextSessionText={activeMarket.nextSessionText}
              compact
              minimalOverlay
              workspaceTheme="dark"
            />
            {candlesLoading && effectiveCandles.length === 0 && (
              <div className="absolute inset-0 flex items-center justify-center z-20 bg-black/75 backdrop-blur-[1px]">
                <div className="w-6 h-6 rounded-full border-2 border-[#089981] border-t-transparent animate-spin" />
              </div>
            )}
          </>
        }
      />
      )}
      {/* ================================================================= */}
      {/* SHARED MODALS & OVERLAYS                                          */}
      {/* ================================================================= */}

      {axisCompare&&<div className="will-indicator-overlay" role="dialog" aria-modal="true" aria-label="Compare markets"><div className="will-order-review"><h2>Compare Quotes</h2><p>Available markets on GOGX · live price &amp; change comparison.</p><select className="will-axis-modal-select" aria-label="Second asset" value={axisCompareSymbol} onChange={e=>setAxisCompareSymbol(e.target.value)}>{markets.filter(m=>m.symbol!==activeSymbol).map(m=><option key={m.symbol} value={m.symbol}>{m.pair}</option>)}</select><dl><dt>{activeMarket.pair}</dt><dd>{formatTradePrice(effectiveLivePrice,effectiveDecimals)} · {Number(activeMarket.changePct||0).toFixed(2)}%</dd>{axisCurrentCompare&&<><dt>{axisCurrentCompare.pair}</dt><dd>{formatTradePrice(axisCurrentCompare.price,axisCurrentCompare.decimals)} · {Number(axisCurrentCompare.changePct||0).toFixed(2)}%</dd></>}</dl><div className="will-review-actions"><button type="button" onClick={()=>setAxisCompare(false)}>Close</button>{axisCurrentCompare&&<button type="button" onClick={()=>{onSelectSymbol(axisCurrentCompare.symbol);setAxisCompare(false);}}>Open on chart</button>}</div></div></div>}
      {axisExit&&<div className="will-indicator-overlay" role="dialog" aria-modal="true" aria-label="Manage position"><div className="will-order-review"><h2>{axisExit==='close'?'Close Positions':axisExit==='breakeven'?'Move Protection to Breakeven':'Manage Protection'}</h2><p>{axisActivePositions.length} position(s) on {activeMarket.pair} · {isDemo?'Demo':'Real'}</p><div className="will-review-actions"><button disabled={axisExitBusy} onClick={()=>setAxisExit(null)}>Cancel</button><button disabled={axisExitBusy} onClick={()=>void axisConfirmExit()}>Confirm</button></div></div></div>}
      {indicatorsMenuOpen && (
        <Suspense fallback={null}>
          <WillIndicatorCatalog open={indicatorsMenuOpen} indicators={indicators} onChange={setIndicators} onEdit={setEditingIndicatorKey} onClose={()=>setIndicatorsMenuOpen(false)}/>
        </Suspense>
      )}
      {analysisOpen && (
        <Suspense fallback={null}>
          <WillTradingViewAnalysis market={activeMarket} timeframe={timeframe} onClose={() => setAnalysisOpen(false)}/>
        </Suspense>
      )}
      {/* 1. 7-Tab Settings Modal (with Synchronized Dark/Light Workspace Theme) */}
      {settingsOpen && (
        <Suspense fallback={null}>
          <WillTradeSettingsModal
            open={settingsOpen}
            initialTab={settingsTab}
            settings={appearance}
            confirmBeforePlacing={confirmBeforePlacing}
            workspaceTheme={workspaceTheme}
            onChangeWorkspaceTheme={onChangeWorkspaceTheme}
            activeSymbol={activeSymbol}
            activePair={activeMarket.pair}
            livePrice={effectiveLivePrice}
            decimals={activeMarket.decimals}
            alerts={alerts}
            onClose={() => setSettingsOpen(false)}
            onApply={(nextSettings,nextConfirm) => {
              setAppearance(nextSettings);
              setConfirmBeforePlacing(nextConfirm);
              showToast('Chart settings applied.', 'ok');
            }}
            onAddAlert={(al) => {
              setAlerts((prev) => [
                {
                  id: `al-${Date.now()}`,
                  symbol: al.symbol,
                  pair: al.pair,
                  price: al.price,
                  condition: al.condition,
                  note: al.note,
                  createdAt: Date.now(),
                  triggered: false,
                },
                ...prev,
              ]);
              showToast('Price alert created.', 'ok');
            }}
            onRemoveAlert={(id) => {
              setAlerts((prev) => prev.filter((a) => a.id !== id));
              showToast('Alert removed.', 'info');
            }}
          />
        </Suspense>
      )}

      {/* Live Mathematical & Maga3 Time Zone Indicator Editor Modal */}
      {editingIndicatorKey !== null && (
        <Suspense fallback={null}>
          <WillIndicatorEditorModal
            open={editingIndicatorKey !== null}
            indicatorKey={editingIndicatorKey}
            indicators={indicators}
            onChange={setIndicators}
            onSelectIndicatorKey={setEditingIndicatorKey}
            onClose={() => setEditingIndicatorKey(null)}
          />
        </Suspense>
      )}

      {/* 2. Global World Markets Search Modal (+1,300 Global Assets — Translucent Matte Glass) */}
      {symbolPickerOpen && (
        <div
          className="fixed inset-0 z-[115] bg-black/42 flex items-start justify-center pt-5 sm:pt-12 px-2.5 sm:px-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              setSymbolPickerOpen(false);
              setAxisAddingTab(false);
            }
          }}
        >
          <div
            style={{
              backgroundColor: 'rgba(12, 12, 14, 0.82)',
              backdropFilter: 'blur(16px)',
              WebkitBackdropFilter: 'blur(16px)',
            }}
            className="will-motion-modal w-full max-w-[440px] sm:max-w-[500px] rounded-[20px] border border-white/[0.10] shadow-[0_24px_64px_rgba(0,0,0,0.75)] overflow-hidden flex flex-col max-h-[86dvh]"
          >
            {/* Subtle drag handle bar */}
            <div className="pt-2.5 pb-2 flex justify-center shrink-0">
              <span className="w-10 h-[3.5px] rounded-full bg-white/[0.22]" />
            </div>

            {/* Translucent Search Input */}
            <div className="px-3.5 pb-3 shrink-0">
              <div className="h-11 px-3.5 rounded-[11px] bg-white/[0.05] border border-white/[0.10] flex items-center gap-2.5 focus-within:border-white/[0.22] transition-colors">
                <Search className="w-4 h-4 text-[#8E8E93] shrink-0" />
                <input
                  type="text"
                  autoFocus
                  value={symbolSearch}
                  onChange={(e) => setSymbolSearch(e.target.value)}
                  placeholder="Search any global asset (SVRA, BTC, EURUSD, XAU...)"
                  className="flex-1 bg-transparent text-[13.5px] text-white placeholder:text-[#71717A] focus:outline-none min-w-0"
                />
                <span className="text-[11.5px] font-mono text-[#71717A] tabular-nums shrink-0">
                  {searchingRemote ? '...' : `${filteredMarkets.length}`}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSymbolPickerOpen(false);
                    setAxisAddingTab(false);
                  }}
                  aria-label="Close selector"
                  className="text-[#A1A1AA] hover:text-white cursor-pointer shrink-0 p-0.5 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Category Filter Pills */}
            <div className="px-3.5 pb-3 border-b border-white/[0.07] flex items-center gap-2 overflow-x-auto no-scrollbar shrink-0">
              {MARKET_CATEGORY_TABS.map((tab) => {
                const active = marketCategory === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setMarketCategory(tab.id)}
                    className={`px-3.5 py-1.5 rounded-[9px] text-[12.5px] shrink-0 cursor-pointer transition-colors ${
                      active
                        ? 'bg-white text-black font-semibold shadow-xs'
                        : 'bg-white/[0.05] border border-white/[0.10] text-[#D4D4D8] hover:text-white hover:bg-white/[0.09] font-medium'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Translucent Market Rows */}
            <div className="flex-1 overflow-y-auto divide-y divide-white/[0.06]">
              {filteredMarkets.map((m) => {
                const chg = Number(m.changePct) || 0;
                const isSelected = m.symbol === activeSymbol;
                return (
                  <button
                    key={m.symbol}
                    type="button"
                    onClick={() => {
                      onRegisterMarket?.(m);
                      if (axisAddingTab) {
                        const found = axisTabs.find((t) => t.symbol === m.symbol);
                        if (found) {
                          axisTabSelect(found);
                        } else {
                          const id = 'tab-' + Date.now();
                          setAxisTabs((prev) => [
                            ...prev,
                            {id, symbol: m.symbol, tf: timeframe},
                          ]);
                          setAxisTabId(id);
                          onSelectSymbol(m.symbol);
                        }
                        setAxisAddingTab(false);
                      } else onSelectSymbol(m.symbol);
                      setSymbolPickerOpen(false);
                    }}
                    className={`w-full px-4 py-3 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-white/[0.07]'
                        : 'hover:bg-white/[0.04]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            m.marketOpen === false
                              ? 'bg-[#6B7280]'
                              : 'bg-[#00E676]'
                          }`}
                        />
                        <span className="text-[14.5px] font-bold tracking-tight text-white">
                          {m.pair}
                        </span>
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-[5px] bg-white/[0.08] border border-white/[0.08] text-[#A1A1AA] uppercase tracking-wide">
                          {m.category}
                        </span>
                        <span
                          className={`text-[10.5px] font-medium px-2 py-0.5 rounded-[6px] border ${
                            m.marketOpen === false
                              ? 'bg-[#6B7280]/15 border-[#6B7280]/30 text-[#9CA3AF]'
                              : 'bg-[#00E676]/12 border-[#00E676]/28 text-[#4ADE80]'
                          }`}
                        >
                          {m.marketOpen === false
                            ? 'Market Closed'
                            : m.sessionLabel || 'Market Open'}
                        </span>
                      </div>
                      <div className="text-[12.5px] text-[#8E8E93] truncate mt-1">
                        {m.name}
                        {m.marketOpen === false && m.nextSessionText
                          ? ` · ${m.nextSessionText}`
                          : ''}
                      </div>
                    </div>
                    <div className="text-right font-mono shrink-0 tabular-nums">
                      <div className="text-[15px] font-bold text-white leading-tight">
                        ${formatTradePrice(m.price, m.decimals)}
                      </div>
                      <div
                        className={`text-[12.5px] font-medium mt-0.5 ${
                          chg >= 0 ? 'text-[#22C55E]' : 'text-[#F43F5E]'
                        }`}
                      >
                        {chg >= 0 ? '+' : ''}
                        {chg.toFixed(2)}%
                      </div>
                    </div>
                  </button>
                );
              })}
              {filteredMarkets.length === 0 && (
                <div className="px-4 py-10 text-center text-xs text-[#8E8E93]">
                  {searchingRemote
                    ? 'Searching global markets...'
                    : 'No instruments found. Try a ticker (e.g. NVDA, XAUUSD, EURUSD, NAS100, BTC).'}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 3. Mobile "More (•••)" Action Sheet */}
      {mobileMoreOpen && (
        <div
          className="fixed inset-0 z-[115] bg-black/75 flex items-end justify-center lg:hidden"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileMoreOpen(false);
          }}
        >
          <div className="will-motion-mobile-sheet w-full rounded-t-2xl bg-[#161922] border-t border-white/15 p-4 space-y-2 pb-6">
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <span className="text-sm font-bold text-white">
                GOGX Options
              </span>
              <button
                type="button"
                onClick={() => setMobileMoreOpen(false)}
                className="text-[#8E95A2]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <button type="button" onClick={() => {setMobileMoreOpen(false); setAnalysisOpen(true);}} className="w-full flex items-center gap-3 px-3 py-3 rounded-xl bg-white/[0.05] text-sm text-white">
              <CandlestickChart className="w-4 h-4 text-[#60A5FA]" /><span>TradingView · External Analysis</span>
            </button>
            {onBackToDashboard && (
              <button
                type="button"
                onClick={() => {
                  setMobileMoreOpen(false);
                  onBackToDashboard();
                }}
                className="w-full flex items-center gap-3 px-3 py-3 rounded-xl bg-white/[0.05] text-sm text-white font-semibold"
              >
                <ChevronLeft className="w-4 h-4 text-[#10B981]" />
                <span>Back to GOGX Dashboard</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setMobileMoreOpen(false);
                setTransferModalOpen(true);
              }}
              className="w-full flex items-center gap-3 px-3 py-3 rounded-xl bg-white/[0.05] text-sm text-white"
            >
              <ArrowLeftRight className="w-4 h-4 text-[#089981]" />
              <span>Transfer Wallet ↔ Account (0%)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMoreOpen(false);
                openSettingsAt('symbol');
              }}
              className="w-full flex items-center gap-3 px-3 py-3 rounded-xl bg-white/[0.05] text-sm text-white"
            >
              <Settings className="w-4 h-4 text-[#CBD5E1]" />
              <span>Chart Settings</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMoreOpen(false);
                openSettingsAt('alerts');
              }}
              className="w-full flex items-center gap-3 px-3 py-3 rounded-xl bg-white/[0.05] text-sm text-white"
            >
              <Bell className="w-4 h-4 text-[#F59E0B]" />
              <span>Price Alerts</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMoreOpen(false);
                handleSnapshot();
              }}
              className="w-full flex items-center gap-3 px-3 py-3 rounded-xl bg-white/[0.05] text-sm text-white"
            >
              <Camera className="w-4 h-4 text-[#60A5FA]" />
              <span>Save PNG Snapshot</span>
            </button>
            {isDemo && (
              <button
                type="button"
                onClick={() => {
                  setMobileMoreOpen(false);
                  onSwitchToRealLogin();
                }}
                className="w-full flex items-center gap-3 px-3 py-3 rounded-xl bg-[#089981]/20 text-sm text-[#34D399] font-semibold"
              >
                <User className="w-4 h-4" />
                <span>Sign in to Live Account</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setMobileMoreOpen(false);
                onLogout();
              }}
              className="w-full flex items-center gap-3 px-3 py-3 rounded-xl bg-[#F23645]/15 text-sm text-[#FB7185] font-semibold"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      )}


      {/* 5. Kill Switch / Flatten All Modal (Overshoot 1.04 -> 1) */}
      <AnimatePresence>
        {killSwitchModalOpen && (
          <motion.div
            key="kill-switch-backdrop"
            initial={{opacity: 0}}
            animate={{opacity: 1}}
            exit={{opacity: 0}}
            transition={{duration: 0.2}}
            className="fixed inset-0 z-[125] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              variants={WILL_MODAL_OVERSHOOT_VARIANTS}
              initial="hidden"
              animate="visible"
              exit="exit"
              className="w-full max-w-sm rounded-xl bg-[#13161B] border border-[#F23645]/45 p-5 space-y-4 shadow-2xl"
            >
              <div className="flex items-center gap-2.5 text-[#FB7185]">
                <ShieldAlert className="w-5 h-5" />
                <h3 className="text-base font-bold text-white">
                  GOGX Kill Switch
                </h3>
              </div>
              <p className="text-xs text-[#CBD5E1] leading-relaxed">
                Lock new order entries or immediately flatten all open positions (
                {positions.length}) at current market price.
              </p>
              <div className="space-y-2">
                {positions.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setKillSwitchModalOpen(false);
                      setKillSwitchActive(true);
                      void onFlattenAll()
                        .then(() =>
                          showToast(
                            'All positions closed and Kill Switch activated.',
                            'ok',
                          ),
                        )
                        .catch(() =>
                          showToast('Error closing positions.', 'err'),
                        );
                    }}
                    className="w-full py-2.5 rounded-lg bg-[#F23645] text-white text-xs font-bold cursor-pointer"
                  >
                    Close All Positions &amp; Lock ({positions.length})
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setKillSwitchActive(true);
                    setKillSwitchModalOpen(false);
                    showToast('Kill Switch enabled: new orders locked.', 'info');
                  }}
                  className="w-full py-2 rounded-lg bg-white/10 hover:bg-white/15 text-white text-xs font-semibold cursor-pointer"
                >
                  Lock New Orders Only
                </button>
                <button
                  type="button"
                  onClick={() => setKillSwitchModalOpen(false)}
                  className="w-full py-2 rounded-lg border border-[#1E222B] text-xs text-[#9AA3B2] hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 6. Transfer 0% Modal */}
      {transferModalOpen && (
        <Suspense fallback={null}>
          <WillTradeTransferModal
            open={transferModalOpen}
            isDemo={isDemo}
            internalTransfersEnabled={internalTransfersEnabled}
            initialDirection={transferInitDir}
            walletBalanceUsd={walletBalanceUsd}
            tradingBalanceUsd={tradingBalanceUsd}
            onClose={() => setTransferModalOpen(false)}
            onExecuteTransfer={async (dir, amt) => {
              await onTransfer(dir, amt);
              showToast(
                `Transfer of ${formatUsdMoney(amt)} completed (0% fee).`,
                'ok',
              );
            }}
          />
        </Suspense>
      )}

      {/* 7. Non-intrusive Toast (Overshoot 1.04 -> 1) */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key={`toast-${toast.text}`}
            variants={WILL_TOAST_OVERSHOOT_VARIANTS}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="fixed top-12 left-1/2 -translate-x-1/2 z-[140] pointer-events-none px-4"
          >
            <div
              className={`px-4 py-2 rounded-lg text-xs font-semibold shadow-2xl border backdrop-blur-md flex items-center gap-2 ${
                toast.tone === 'ok'
                  ? 'bg-[#0D2620]/95 border-[#089981]/60 text-[#6EE7B7]'
                  : toast.tone === 'err'
                    ? 'bg-[#2B1218]/95 border-[#F23645]/60 text-[#FDA4AF]'
                    : 'bg-[#13161B]/95 border-[#1E222B] text-white'
              }`}
            >
              {toast.tone === 'err' ? (
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              ) : toast.tone === 'ok' ? (
                <Check className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Clock className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{toast.text}</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
};

