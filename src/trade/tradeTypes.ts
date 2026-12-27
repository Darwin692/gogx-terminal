export type WillTradeTimeframe =
  | '1m'
  | '2m'
  | '3m'
  | '5m'
  | '15m'
  | '30m'
  | '1H'
  | '2H'
  | '4H'
  | '6H'
  | '12H'
  | '1D'
  | '1W';

export const ALL_TIMEFRAMES: Array<{
  id: WillTradeTimeframe;
  label: string;
  group: 'Minutes' | 'Hours' | 'Days';
}> = [
  {id: '1m', label: '1 min', group: 'Minutes'},
  {id: '2m', label: '2 min', group: 'Minutes'},
  {id: '3m', label: '3 min', group: 'Minutes'},
  {id: '5m', label: '5 min', group: 'Minutes'},
  {id: '15m', label: '15 min', group: 'Minutes'},
  {id: '30m', label: '30 min', group: 'Minutes'},
  {id: '1H', label: '1 hour', group: 'Hours'},
  {id: '2H', label: '2 hours', group: 'Hours'},
  {id: '4H', label: '4 hours', group: 'Hours'},
  {id: '6H', label: '6 hours', group: 'Hours'},
  {id: '12H', label: '12 hours', group: 'Hours'},
  {id: '1D', label: '1 day', group: 'Days'},
  {id: '1W', label: '1 week', group: 'Days'},
];

export const DEFAULT_FAVORITE_TIMEFRAMES: WillTradeTimeframe[] = [
  '1m',
  '2m',
  '5m',
  '15m',
  '1H',
  '4H',
  '1D',
];

export const TF_DURATION_MS: Record<WillTradeTimeframe, number> = {
  '1m': 60_000,
  '2m': 2 * 60_000,
  '3m': 3 * 60_000,
  '5m': 5 * 60_000,
  '15m': 15 * 60_000,
  '30m': 30 * 60_000,
  '1H': 60 * 60_000,
  '2H': 2 * 60 * 60_000,
  '4H': 4 * 60 * 60_000,
  '6H': 6 * 60 * 60_000,
  '12H': 12 * 60 * 60_000,
  '1D': 24 * 60 * 60_000,
  '1W': 7 * 24 * 60 * 60_000,
};

export type WillTradeCandleStyle =
  | 'candles'
  | 'hollow'
  | 'bars'
  | 'line'
  | 'area'
  | 'heikin_ashi';

export type DrawingToolType =
  | 'cursor'
  | 'long_pos'
  | 'short_pos'
  | 'trendline'
  | 'hline'
  | 'vline'
  | 'ray'
  | 'fib'
  | 'channel'
  | 'rect'
  | 'brush'
  | 'marker'
  | 'text'
  | 'ruler';

export type DrawingLineStyle = 'solid' | 'dashed' | 'dotted';

export interface ChartDrawingPoint {
  /** Legacy candle index (maintained for backward compatibility) */
  idx: number;
  /** Real candle UNIX timestamp in milliseconds (exact or future-extrapolated) */
  time?: number;
  /** Exact fractional logical index on the timeScale (past, present & future whitespace) */
  logical?: number;
  price: number;
}

export interface ChartDrawing {
  id: string;
  type: Exclude<DrawingToolType, 'cursor'>;
  p1: ChartDrawingPoint;
  p2: ChartDrawingPoint;
  /** Freehand stroke points for brush tool */
  points?: ChartDrawingPoint[];
  /** Used by interactive Risk/Reward position tools (long_pos / short_pos) */
  tpPrice?: number;
  slPrice?: number;
  text?: string;
  color?: string;
  lineWidth?: number;
  lineStyle?: DrawingLineStyle;
  locked?: boolean;
  /** Default false: never stretch drawings infinitely unless explicitly enabled */
  extendLeft?: boolean;
  extendRight?: boolean;
}

export interface ChartPriceAlert {
  id: string;
  symbol: string;
  pair: string;
  condition: 'above' | 'below';
  price: number;
  note?: string;
  triggered: boolean;
  createdAt: number;
}

export interface CustomEmaConfig {
  id: string;
  enabled: boolean;
  visible: boolean;
  period: number;
  color: string;
  lineWidth: number;
}

export interface TimeZoneInstanceConfig {
  id: string;
  enabled: boolean;
  visible: boolean;
  startTime: string; // HH:MM in chart timezone
  endTime: string;   // HH:MM in chart timezone
  showBackground: boolean;
  color: string;     // Hex color, e.g. '#0000FF'
  opacity: number;   // 0..1 (displayed 0%..100%)
  visibleTimeframes?: WillTradeTimeframe[];
}

export function createDefaultTimeZoneInstance(
  existingCount = 0,
): TimeZoneInstanceConfig {
  const presets: Array<{
    startTime: string;
    endTime: string;
    color: string;
    opacity: number;
  }> = [
    {startTime: '08:00', endTime: '12:00', color: '#0000FF', opacity: 0.15},
    {startTime: '00:00', endTime: '00:01', color: '#9CA3AF', opacity: 0.18},
    {startTime: '13:30', endTime: '16:00', color: '#10B981', opacity: 0.15},
    {startTime: '20:00', endTime: '00:00', color: '#2563EB', opacity: 0.14},
  ];
  const preset = presets[Math.max(0, existingCount) % presets.length];
  return {
    id: `tz_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    enabled: true,
    visible: true,
    startTime: preset.startTime,
    endTime: preset.endTime,
    showBackground: true,
    color: preset.color,
    opacity: preset.opacity,
  };
}

export function isIndicatorVisibleOnTimeframe(
  allowed: WillTradeTimeframe[] | undefined,
  tf: WillTradeTimeframe,
): boolean {
  if (!allowed) return true;
  return allowed.includes(tf);
}

export interface TimeZoneSessionConfig {
  id: 'asia' | 'london' | 'ny_am' | 'ny_pm' | 'killzones';
  name: string;
  enabled: boolean;
  startTime: string;
  endTime: string;
  color: string;
  opacity: number;
  showLabel: boolean;
  showHighLow: boolean;
}

export interface TimeZoneIndicatorConfig {
  enabled: boolean;
  visible: boolean;
  timezone: ChartTimezoneOption | 'Europe/London';
  sessions: TimeZoneSessionConfig[];
}

export const DEFAULT_TIMEZONE_SESSIONS: TimeZoneSessionConfig[] = [
  {
    id: 'asia',
    name: 'Asia',
    enabled: false,
    startTime: '20:00',
    endTime: '00:00',
    color: '#A855F7',
    opacity: 0.14,
    showLabel: true,
    showHighLow: true,
  },
  {
    id: 'london',
    name: 'London',
    enabled: false,
    startTime: '02:00',
    endTime: '05:00',
    color: '#3B82F6',
    opacity: 0.15,
    showLabel: true,
    showHighLow: true,
  },
  {
    id: 'ny_am',
    name: 'New York AM',
    enabled: false,
    startTime: '08:30',
    endTime: '11:30',
    color: '#10B981',
    opacity: 0.16,
    showLabel: true,
    showHighLow: true,
  },
  {
    id: 'ny_pm',
    name: 'New York PM',
    enabled: false,
    startTime: '13:30',
    endTime: '16:00',
    color: '#06B6D4',
    opacity: 0.14,
    showLabel: true,
    showHighLow: false,
  },
  {
    id: 'killzones',
    name: 'Killzones',
    enabled: false,
    startTime: '09:30',
    endTime: '11:00',
    color: '#F43F5E',
    opacity: 0.18,
    showLabel: true,
    showHighLow: true,
  },
];

export const DEFAULT_TIMEZONE_CONFIG: TimeZoneIndicatorConfig = {
  enabled: false,
  visible: true,
  timezone: 'America/New_York',
  sessions: DEFAULT_TIMEZONE_SESSIONS,
};

export interface ChartIndicatorsState {
  ema20: boolean;
  ema20Visible?: boolean;
  ema20Period: number;
  ema20Color: string;
  ema50: boolean;
  ema50Visible?: boolean;
  ema50Period: number;
  ema50Color: string;
  extraEmas?: CustomEmaConfig[];
  sma200: boolean;
  sma200Visible?: boolean;
  sma200Period: number;
  sma200Color: string;
  vwap: boolean;
  vwapVisible?: boolean;
  vwapColor: string;
  vwapShowBands?: boolean;
  bollinger: boolean;
  bollingerVisible?: boolean;
  bollingerPeriod?: number;
  bollingerStdDev?: number;
  bollingerColor?: string;
  volume: boolean;
  volumeVisible?: boolean;
  volumeInLegend?: boolean;
  volumeProfile: boolean;
  heatmap: boolean;
  heatmapOpacity: number;
  rsi: boolean;
  rsiVisible?: boolean;
  rsiPeriod: number;
  rsiColor: string;
  rsiOverbought?: number;
  rsiOversold?: number;
  macd: boolean;
  macdVisible?: boolean;
  macdFast?: number;
  macdSlow?: number;
  macdSignal?: number;
  macdColor?: string;
  macdSignalColor?: string;
  timeZone?: TimeZoneIndicatorConfig;
  timeZones?: TimeZoneInstanceConfig[];
  styleLineWidths?: Record<string, number>;
  styleOpacities?: Record<string, number>;
  timeframeVisibility?: Record<string, WillTradeTimeframe[]>;
}

export const DEFAULT_CHART_INDICATORS: ChartIndicatorsState = {
  ema20: false,
  ema20Visible: true,
  ema20Period: 20,
  ema20Color: '#38BDF8',
  ema50: false,
  ema50Visible: true,
  ema50Period: 50,
  ema50Color: '#2563EB',
  extraEmas: [],
  sma200: false,
  sma200Visible: true,
  sma200Period: 200,
  sma200Color: '#C084FC',
  vwap: false,
  vwapVisible: true,
  vwapColor: '#3B82F6',
  vwapShowBands: true,
  bollinger: false,
  bollingerVisible: true,
  bollingerPeriod: 20,
  bollingerStdDev: 2,
  bollingerColor: '#60A5FA',
  volume: true,
  volumeVisible: true,
  volumeInLegend: false,
  volumeProfile: false,
  heatmap: false,
  heatmapOpacity: 0.42,
  rsi: false,
  rsiVisible: true,
  rsiPeriod: 14,
  rsiColor: '#A78BFA',
  rsiOverbought: 70,
  rsiOversold: 30,
  macd: false,
  macdVisible: true,
  macdFast: 12,
  macdSlow: 26,
  macdSignal: 9,
  macdColor: '#3B82F6',
  macdSignalColor: '#F43F5E',
  timeZone: DEFAULT_TIMEZONE_CONFIG,
  timeZones: [],
  styleLineWidths: {},
  styleOpacities: {},
  timeframeVisibility: {},
};

export type ChartPrecisionOption = 'default' | '0' | '1' | '2' | '3' | '4' | '5';

export type ChartTimezoneOption =
  | 'UTC'
  | 'America/New_York'
  | 'America/Caracas'
  | 'America/Mexico_City'
  | 'America/Argentina/Buenos_Aires'
  | 'Europe/Madrid';

export const CHART_TIMEZONE_OPTIONS: Array<{
  id: ChartTimezoneOption;
  label: string;
  shortLabel: string;
}> = [
  {id: 'UTC', label: '(UTC) Coordinated Universal Time', shortLabel: 'UTC'},
  {
    id: 'America/New_York',
    label: '(UTC-5) New York',
    shortLabel: 'NY',
  },
  {
    id: 'America/Caracas',
    label: '(UTC-4) Caracas / Miami',
    shortLabel: 'VET',
  },
  {
    id: 'America/Mexico_City',
    label: '(UTC-6) Mexico City',
    shortLabel: 'CST',
  },
  {
    id: 'America/Argentina/Buenos_Aires',
    label: '(UTC-3) Buenos Aires',
    shortLabel: 'ART',
  },
  {
    id: 'Europe/Madrid',
    label: '(UTC+1) Madrid',
    shortLabel: 'CET',
  },
];

export type ChartScaleModeOption = 'normal' | 'percentage' | 'logarithmic';

export interface ChartAppearanceSettings {
  // Symbol / Candles
  colorBarsOnPrevClose: boolean;
  showBody: boolean;
  bullColor: string;
  bearColor: string;
  showBorders: boolean;
  bullBorderColor: string;
  bearBorderColor: string;
  showWick: boolean;
  bullWickColor: string;
  bearWickColor: string;
  precision: ChartPrecisionOption;
  timezone: ChartTimezoneOption;

  // Status Line
  showSymbolTitle: boolean;
  showOhlcValues: boolean;
  showBarChange: boolean;
  showVolumeReadout: boolean;
  showQuickOrderBox: boolean;
  showMarketStatus?: boolean;
  showIndicatorLegend?: boolean;
  showAlertLines?: boolean;
  cursorColor?: string;

  // Scales & Lines
  showPriceScale: boolean;
  showCountdown: boolean;
  showLastPriceLine: boolean;
  showBidAskLines?: boolean;
  scaleMode?: ChartScaleModeOption;
  axisFontSize?: number;

  // Canvas
  background: string;
  showGrid: boolean;
  showVerticalGrid?: boolean;
  showHorizontalGrid?: boolean;
  gridOpacity: number;
  gridColor: string;
  showWatermark: boolean;

  // Trading & Events
  showOrderLines: boolean;
  showSlTpUsdTags?: boolean;
  showExecutionsOnChart: boolean;
  showSessionBreaks: boolean;
  alertSoundEnabled: boolean;

  candleStyle: WillTradeCandleStyle;
}

export const DEFAULT_CHART_APPEARANCE: ChartAppearanceSettings = {
  colorBarsOnPrevClose: false,
  showBody: true,
  bullColor: '#089981',
  bearColor: '#F23645',
  showBorders: true,
  bullBorderColor: '#089981',
  bearBorderColor: '#F23645',
  showWick: true,
  bullWickColor: '#089981',
  bearWickColor: '#F23645',
  precision: 'default',
  timezone: 'UTC',

  showSymbolTitle: true,
  showOhlcValues: true,
  showBarChange: true,
  showVolumeReadout: true,
  showQuickOrderBox: false,
  showMarketStatus: true,
  showIndicatorLegend: true,
  showAlertLines: true,
  cursorColor: '#94A3B8',

  showPriceScale: true,
  showCountdown: true,
  showLastPriceLine: true,
  showBidAskLines: false,
  scaleMode: 'normal',
  axisFontSize: 11,

  background: '#000000',
  showGrid: false,
  showVerticalGrid: false,
  showHorizontalGrid: false,
  gridOpacity: 0.28,
  gridColor: '#262B36',
  showWatermark: false,

  showOrderLines: true,
  showSlTpUsdTags: true,
  showExecutionsOnChart: true,
  showSessionBreaks: false,
  alertSoundEnabled: true,

  candleStyle: 'candles',
};

export const CHART_BG_PRESETS: Array<{
  label: string;
  value: string;
  accent: string;
}> = [
  {label: 'WILL Obsidian', value: '#0A0D12', accent: '#2563EB'},
  {label: 'Pro Matte Charcoal', value: '#0F1115', accent: '#2563EB'},
  {label: 'Pure OLED Black', value: '#000000', accent: '#2563EB'},
  {label: 'Carbon Gray', value: '#13161B', accent: '#2563EB'},
  {label: 'Pure White', value: '#FFFFFF', accent: '#089981'},
];

export interface WillTradeCandle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface WillTradeMarketItem {
  symbol: string;
  pair: string;
  name: string;
  category:
    | 'crypto'
    | 'forex'
    | 'metals'
    | 'indices'
    | 'stocks'
    | 'etf'
    | 'will';
  price: number;
  prevClose: number;
  changePct: number;
  decimals: number;
  maxLeverage: number;
  spreadBps: number;
  source: string;
  updatedAt: number;
  sparkline: number[];
  marketOpen?: boolean;
  sessionLabel?: string;
  nextSessionText?: string;
}

export type WorkspaceThemeMode = 'dark' | 'light';

export type WillTradeAccountType = 'standard' | 'will10x' | 'demo';
export type WillTradeAccountStatus = 'active' | 'stopped_out' | 'closed';

export interface WillTradeAccount {
  id: number;
  userId: number;
  accountCode: string;
  accountType: WillTradeAccountType;
  status: WillTradeAccountStatus;
  label: string;
  initialBalanceUsd: number;
  contributionUsd: number;
  balanceUsd: number;
  withdrawableUsd?: number;
  stopOutFloorUsd: number | null;
  maxLeverage: number;
  createdAt: number;
  updatedAt: number;
}

export interface WillTradeWalletRequest {
  id: string;
  rawId: number;
  kind: 'deposit' | 'withdrawal';
  amountUsd: number;
  typeLabel: string;
  paymentMethod: string;
  status: string;
  createdAt: number;
}

export interface WillTradeDashboardMetrics {
  totalRealAccountsUsd: number;
  totalRealizedProfitUsd: number;
  totalRealizedLossUsd: number;
  monthlyNetPnlUsd: number;
  bestTradeUsd: number;
  weeklyTradesCount: number;
  equityCurve: Array<{label: string; value: number; pnl: number}>;
}

export interface WillTradePosition {
  id: number;
  userId: number;
  accountId?: number | null;
  accountCode?: string | null;
  symbol: string;
  pair: string;
  side: 'buy' | 'sell';
  orderType: 'market' | 'limit' | 'stop';
  status: 'open' | 'pending' | 'closed';
  timeInForce?: 'DAY' | 'GTC';
  notionalUsd: number;
  marginUsd: number;
  leverage: number;
  quantity: number;
  entryPrice: number;
  stopLoss: number | null;
  takeProfit: number | null;
  closePrice: number | null;
  realizedPnlUsd: number | null;
  closeReason?: 'Take Profit' | 'Stop Loss' | 'Stop-Out' | 'Manual' | null;
  createdAt: number;
  closedAt: number | null;
}

export interface WillTradeTransferRecord {
  id: number;
  userId: number;
  accountId?: number | null;
  accountCode?: string | null;
  direction:
    | 'wallet_to_cartera'
    | 'cartera_to_wallet'
    | 'to_trading'
    | 'to_wallet'
    | 'account_to_account'
    | 'will10x_activation';
  amountUsd: number;
  feeUsd: number;
  createdAt: number;
}

export interface WillTradeBrokerDepositRecord {
  id: number;
  userId: number;
  accountId: number | null;
  accountCode: string;
  methodId: string;
  methodLabel: string;
  network: string;
  amountUsd: number;
  reference: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: number;
}

export interface WillTradeBrokerWithdrawalRecord {
  id: number;
  userId: number;
  accountId: number | null;
  accountCode: string;
  methodId: string;
  methodLabel: string;
  destination: string;
  amountUsd: number;
  feeUsd: number;
  netAmountUsd: number;
  status: 'pending' | 'completed' | 'rejected';
  createdAt: number;
  certificateId?: string | null;
  certificateIssuedAt?: number | null;
  accountLabel?: string | null;
  recipientName?: string | null;
}

export interface ActiveOverlayLine {
  id: string;
  kind: 'entry' | 'sl' | 'tp' | 'draft-sl' | 'draft-tp';
  positionId?: number;
  side: 'buy' | 'sell';
  price: number;
  entryPrice?: number;
  quantity?: number;
  label: string;
  qtyLabel?: string;
  pnlUsd?: number;
  pnlPct?: number;
  rrLabel?: string;
  draggable: boolean;
  dismissible?: boolean;
}

export function resolveEffectiveDecimals(
  baseDecimals: number,
  precision?: ChartPrecisionOption,
): number {
  if (!precision || precision === 'default') return baseDecimals;
  const n = Number(precision);
  return Number.isInteger(n) && n >= 0 && n <= 6 ? n : baseDecimals;
}

export function formatTradePrice(price: number, decimals = 2): string {
  if (!Number.isFinite(price)) return '0.00';
  const d =
    price >= 1000
      ? Math.min(decimals, 2)
      : price >= 1
        ? Math.max(2, Math.min(decimals, 4))
        : Math.max(4, Math.min(decimals, 5));
  return price.toLocaleString('en-US', {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });
}

export function formatUsdSigned(val: number): string {
  const abs = Math.abs(val).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${val >= 0 ? '+' : '-'}$${abs}`;
}

export function formatUsdMoney(val: number): string {
  return `$${val.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}
