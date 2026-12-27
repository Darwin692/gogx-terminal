import {
  AreaSeries,
  BarSeries,
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  HistogramSeries,
  LineSeries,
  LineStyle,
  PriceScaleMode,
  createChart,
  type IChartApi,
  type IPriceLine,
  type ISeriesApi,
  type SeriesType,
  type Time,
  TickMarkType,
  type UTCTimestamp,
} from 'lightweight-charts';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Lock,
  Settings,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  computeBollingerSeries,
  computeEmaSeries,
  computeMacdSeries,
  computeRsiSeries,
  computeSmaSeries,
  computeTimeZoneBands,
  computeTimeZoneBoxes,
  computeVwapSeries,
  normalizeCandlesAsc,
} from './chartIndicatorsMath';
import {
  TvNavLeftIcon,
  TvNavMinusIcon,
  TvNavPlusIcon,
  TvNavResetIcon,
  TvNavRightIcon,
} from './TradingViewIcons';
import type {EditableIndicatorKey} from './WillIndicatorEditorModal';
import type {
  ActiveOverlayLine,
  ChartAppearanceSettings,
  ChartDrawing,
  ChartIndicatorsState,
  ChartPriceAlert,
  DrawingLineStyle,
  DrawingToolType,
  WillTradeCandle,
  WillTradeTimeframe,
  WillTradePosition,
  WorkspaceThemeMode,
} from './tradeTypes';
import {
  DEFAULT_TIMEZONE_CONFIG,
  TF_DURATION_MS,
  formatTradePrice,
  formatUsdSigned,
  isIndicatorVisibleOnTimeframe,
  resolveEffectiveDecimals,
} from './tradeTypes';
import {
  resampleAndSanitizeCandles,
  TIMEFRAME_LABEL_MS,
} from './timeframeResampler';
import {
  anchorToScreenX,
  clipLineToViewport,
  clipRayToViewport,
  clipRectToViewport,
  computePositionMetrics,
  computeRulerMetrics,
  isFiniteNumber,
  sanitizeDrawing,
  screenXToAnchor,
  translateDrawing,
  type TimeScaleAdapter,
} from './drawingGeometry';

export interface WillTradeChartProps {
  symbol: string;
  pair: string;
  timeframe: WillTradeTimeframe;
  timeframeLabel?: string;
  decimals: number;
  candles: WillTradeCandle[];
  livePrice: number;
  settings: ChartAppearanceSettings;
  indicators: ChartIndicatorsState;
  onChangeIndicators?: (
    updater: (prev: ChartIndicatorsState) => ChartIndicatorsState,
  ) => void;
  onOpenIndicatorEditor?: (key: EditableIndicatorKey) => void;
  activeTool: DrawingToolType;
  magnetEnabled: boolean;
  drawingsLocked: boolean;
  drawingsHidden: boolean;
  drawings: ChartDrawing[];
  onAddDrawing: (d: ChartDrawing) => void;
  onUpdateDrawing?: (
    id: string,
    updater: (prev: ChartDrawing) => ChartDrawing,
  ) => void;
  onDeleteDrawing?: (id: string) => void;
  onToolUsed?: () => void;
  overlayLines: ActiveOverlayLine[];
  onDragOverlayLine?: (
    line: ActiveOverlayLine,
    newPrice: number,
    commit: boolean,
  ) => void;
  onDismissOverlayLine?: (line: ActiveOverlayLine) => void;
  onBreakEvenOverlayLine?: (line: ActiveOverlayLine) => void;
  alerts?: ChartPriceAlert[];
  closedTrades?: WillTradePosition[];
  quoteActions?: {bid:number;ask:number;onSelect:(side:"buy"|"sell")=>void};
  zoomBarsOverride?: number | null;
  resetViewToken?: number;
  topLeftOverlaySlot?: React.ReactNode;
  topRightOverlaySlot?: React.ReactNode;
  bottomRightSlot?: React.ReactNode;
  orderNotionalUsd?: number;
  canvasRefExternal?: React.MutableRefObject<HTMLCanvasElement | null>;
  compact?: boolean;
  minimalOverlay?: boolean;
  onLoadMoreHistory?: () => void;
  loadingHistory?: boolean;
  marketOpen?: boolean;
  dataStatus?: "live" | "simulated" | "indicative" | "replay" | "preview";
  sessionLabel?: string;
  nextSessionText?: string;
  workspaceTheme?: WorkspaceThemeMode;
}

const DRAWING_COLOR_SWATCHES = [
  '#3B82F6',
  '#10B981',
  '#F43F5E',
  '#A855F7',
  '#22D3EE',
  '#FFFFFF',
];

function isLightHex(hex: string): boolean {
  const clean = (hex || '#121315').replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return 0.299 * r + 0.587 * g + 0.114 * b > 165;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = (hex || '#FFFFFF').replace('#', '');
  if (clean.length !== 6) return `rgba(255,255,255,${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, alpha))})`;
}

function dashArrayForStyle(style?: DrawingLineStyle): string | undefined {
  if (style === 'dashed') return '7 5';
  if (style === 'dotted') return '2 4';
  return undefined;
}

function formatCountdown(timeframe: WillTradeTimeframe): string {
  const dur = TF_DURATION_MS[timeframe] || 60_000;
  const now = Date.now();
  const remMs = dur - (now % dur);
  const totalSec = Math.max(0, Math.floor(remMs / 1000));
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hours > 0) {
    return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const WillTradeChart: React.FC<WillTradeChartProps> = React.memo(({
  symbol,
  pair,
  timeframe,
  timeframeLabel,
  decimals,
  candles: rawCandles,
  livePrice,
  settings,
  indicators,
  onChangeIndicators,
  onOpenIndicatorEditor,
  activeTool,
  magnetEnabled,
  drawingsLocked,
  drawingsHidden,
  drawings,
  onAddDrawing,
  onUpdateDrawing,
  onDeleteDrawing,
  onToolUsed,
  overlayLines,
  onDragOverlayLine,
  onDismissOverlayLine,
  onBreakEvenOverlayLine,
  alerts = [],
  closedTrades = [],
  quoteActions,
  zoomBarsOverride = null,
  resetViewToken = 0,
  topRightOverlaySlot,
  bottomRightSlot,
  orderNotionalUsd = 1000,
  compact = false,
  minimalOverlay = false,
  onLoadMoreHistory,
  loadingHistory = false,
  marketOpen = true,
  dataStatus = "indicative",
  sessionLabel,
}) => {
  const useMinimalStyle = compact || minimalOverlay;
  const effectiveDecimals = useMemo(
    () => resolveEffectiveDecimals(decimals, settings.precision),
    [decimals, settings.precision],
  );
  const activeTfKey = timeframeLabel || timeframe;
  const candles = useMemo(
    () =>
      resampleAndSanitizeCandles(
        normalizeCandlesAsc(rawCandles),
        TIMEFRAME_LABEL_MS[activeTfKey],
      ),
    [rawCandles, activeTfKey],
  );
  const [chartNavVisible, setChartNavVisible] = useState(false);
  const navHideTimerRef = useRef<number | null>(null);
  const revealChartNavTemporarily = useCallback((durationMs = 2800) => {
    setChartNavVisible(true);
    if (navHideTimerRef.current) {
      window.clearTimeout(navHideTimerRef.current);
    }
    navHideTimerRef.current = window.setTimeout(() => {
      setChartNavVisible(false);
      navHideTimerRef.current = null;
    }, durationMs);
  }, []);
  useEffect(() => {
    return () => {
      if (navHideTimerRef.current) window.clearTimeout(navHideTimerRef.current);
    };
  }, []);
  const zone=settings.timezone||'UTC';
  const timeText=useMemo(()=>new Intl.DateTimeFormat('en-US',{timeZone:zone,day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit',hour12:false}),[zone]);
  const tickFormats=useMemo(()=>({
    [TickMarkType.Year]:new Intl.DateTimeFormat('en-US',{timeZone:zone,year:'numeric'}),
    [TickMarkType.Month]:new Intl.DateTimeFormat('en-US',{timeZone:zone,month:'short'}),
    [TickMarkType.DayOfMonth]:new Intl.DateTimeFormat('en-US',{timeZone:zone,day:'numeric'}),
    [TickMarkType.Time]:new Intl.DateTimeFormat('en-US',{timeZone:zone,hour:'2-digit',minute:'2-digit',hour12:false}),
    [TickMarkType.TimeWithSeconds]:new Intl.DateTimeFormat('en-US',{timeZone:zone,hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}),
  }),[zone]);
  const sessionBreaks=useMemo(()=>{
    if(!settings.showSessionBreaks)return [];
    const date=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'});
    return candles.filter((c,i)=>i>0&&date.format(c.time)!==date.format(candles[i-1].time)).map(c=>Math.floor(c.time/1000) as UTCTimestamp);
  },[candles,zone,settings.showSessionBreaks]);
  const closureMarkers=useMemo(()=>{
    if(!settings.showExecutionsOnChart||!candles.length)return [];
    return closedTrades.filter(t=>t.symbol===symbol&&t.status==='closed'&&t.closedAt!=null&&t.closePrice!=null)
      .slice(-150).flatMap(t=>{const at=Number(t.closedAt);if(at<candles[0].time||at>candles[candles.length-1].time+(TF_DURATION_MS[timeframe]||60000))return [];
      let lo=0,hi=candles.length-1;while(lo<hi){const mid=Math.ceil((lo+hi)/2);if(candles[mid].time<=at)lo=mid;else hi=mid-1;}return [{id:t.id,time:Math.floor(candles[lo].time/1000) as UTCTimestamp,price:Number(t.closePrice),pnl:t.realizedPnlUsd??0}];});
  },[closedTrades,symbol,candles,timeframe,settings.showExecutionsOnChart]);
  const isLightBg = useMemo(
    () => isLightHex(settings.background || '#0F1115'),
    [settings.background],
  );

  // Refs for main chart & sub-panes
  const mainContainerRef = useRef<HTMLDivElement | null>(null);
  const lastCandleColorsRef=useRef("");
  const chartRef = useRef<IChartApi | null>(null);
  const mainSeriesRef = useRef<ISeriesApi<SeriesType> | null>(null);
  const mainSeriesStyleRef = useRef<string>('');
  const indicatorSeriesMapRef = useRef<Map<string, ISeriesApi<SeriesType>>>(
    new Map(),
  );
  const bidAskLinesRef = useRef<IPriceLine[]>([]);
  const alertLinesRef = useRef<IPriceLine[]>([]);
  const [legendCollapsed, setLegendCollapsed] = useState(false);
  const lastSymbolTfRef = useRef<string>('');
  const lastFirstTimeRef = useRef<number>(0);
  const lastBarTimeRef = useRef<number>(0);
  const prevResetTokenRef = useRef<number>(resetViewToken);
  const prevZoomBarsRef = useRef<number | null>(zoomBarsOverride);
  const onLoadMoreHistoryRef = useRef(onLoadMoreHistory);
  const loadingHistoryRef = useRef(loadingHistory);
  onLoadMoreHistoryRef.current = onLoadMoreHistory;
  loadingHistoryRef.current = loadingHistory;

  // RSI / MACD sub-pane refs (persistent series — never destroyed on live ticks)
  const rsiContainerRef = useRef<HTMLDivElement | null>(null);
  const rsiChartRef = useRef<IChartApi | null>(null);
  const rsiSeriesRef = useRef<ISeriesApi<SeriesType> | null>(null);
  const rsiLevelsRef = useRef<IPriceLine[]>([]);
  const macdContainerRef = useRef<HTMLDivElement | null>(null);
  const macdChartRef = useRef<IChartApi | null>(null);
  const macdHistSeriesRef = useRef<ISeriesApi<SeriesType> | null>(null);
  const macdLineSeriesRef = useRef<ISeriesApi<SeriesType> | null>(null);
  const macdSigSeriesRef = useRef<ISeriesApi<SeriesType> | null>(null);
  const [rsiPaneHeight, setRsiPaneHeight] = useState(112);
  const [macdPaneHeight, setMacdPaneHeight] = useState(118);

  // Overlay re-sync tick (drives SVG drawing & SL/TP positioning at 60fps)
  const [, setOverlayFrame] = useState(0);
  const rafScheduledRef = useRef(false);
  const scheduleOverlayRedraw = useCallback(() => {
    if (rafScheduledRef.current) return;
    rafScheduledRef.current = true;
    requestAnimationFrame(() => {
      rafScheduledRef.current = false;
      setOverlayFrame((n) => (n + 1) % 1_000_000);
    });
  }, []);

  // Crosshair OHLC state + scroll-to-latest button visibility + countdown
  const [hoverCandle, setHoverCandle] = useState<WillTradeCandle | null>(null);
  const [showScrollLatest, setShowScrollLatest] = useState(false);
  const [countdownText, setCountdownText] = useState(() =>
    formatCountdown(timeframe),
  );
  const [chartSize, setChartSize] = useState({width: 800, height: 420});

  // Drawing interaction state
  const [selectedDrawingId, setSelectedDrawingId] = useState<string | null>(null);
  const [draftDrawing, setDraftDrawing] = useState<ChartDrawing | null>(null);
  const [textModalPoint, setTextModalPoint] = useState<{
    idx: number;
    time: number;
    logical: number;
    price: number;
  } | null>(null);
  const [textInputVal, setTextInputVal] = useState('');

  // Dragging state for overlay SL/TP lines OR drawing handles
  const dragOverlayRef = useRef<{
    line: ActiveOverlayLine;
    currentPrice: number;
  } | null>(null);
  const [draggingLinePrices, setDraggingLinePrices] = useState<
    Record<string, number>
  >({});

  const dragDrawingHandleRef = useRef<{
    id: string;
    handle: 'p1' | 'p2' | 'tp' | 'sl' | 'move';
    startAnchor?: {idx: number; time: number; logical: number; price: number};
    originDrawing?: ChartDrawing;
    startClientX?: number;
    startClientY?: number;
    dragActivated?: boolean;
  } | null>(null);

  const lastBrushPixelRef = useRef<{x: number; y: number} | null>(null);

  const drawInteractionRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    moved: boolean;
    awaitingSecondTap: boolean;
  } | null>(null);

  const setChartNavigationLocked = useCallback((locked: boolean) => {
    const chart = chartRef.current;
    if (!chart) return;
    chart.applyOptions({
      handleScroll: locked
        ? false
        : {
            mouseWheel: true,
            pressedMouseMove: true,
            horzTouchDrag: true,
            vertTouchDrag: true,
          },
      handleScale: locked
        ? false
        : {
            mouseWheel: true,
            pinch: true,
            axisPressedMouseMove: {time: true, price: true},
            axisDoubleClickReset: {time: true, price: true},
          },
    });
  }, []);

  // Lock chart pan/zoom whenever a drawing tool is active so touch/mouse never scrolls chart underneath
  useEffect(() => {
    const shouldLock = activeTool !== 'cursor' && !drawingsLocked;
    setChartNavigationLocked(shouldLock);
    if (!shouldLock) {
      setDraftDrawing(null);
      drawInteractionRef.current = null;
      lastBrushPixelRef.current = null;
    }
    return () => {
      setChartNavigationLocked(false);
    };
  }, [activeTool, drawingsLocked, setChartNavigationLocked]);

  // Cleanly reset in-progress drafts, drags, and selections when switching symbol or timeframe
  useEffect(() => {
    setDraftDrawing(null);
    setSelectedDrawingId(null);
    setTextModalPoint(null);
    drawInteractionRef.current = null;
    dragDrawingHandleRef.current = null;
    lastBrushPixelRef.current = null;
    setChartNavigationLocked(activeTool !== 'cursor' && !drawingsLocked);
    scheduleOverlayRedraw();
  }, [symbol, timeframe, activeTool, drawingsLocked, setChartNavigationLocked, scheduleOverlayRedraw]);

  // Desktop Escape (cancel draft / deselect) & Delete/Backspace (delete selected drawing)
  useEffect(() => {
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
      if (e.key === 'Escape') {
        if (draftDrawing || drawInteractionRef.current) {
          setDraftDrawing(null);
          drawInteractionRef.current = null;
          lastBrushPixelRef.current = null;
          setChartNavigationLocked(false);
        }
        if (textModalPoint) setTextModalPoint(null);
        if (selectedDrawingId) setSelectedDrawingId(null);
      } else if (
        (e.key === 'Delete' || e.key === 'Backspace') &&
        selectedDrawingId &&
        onDeleteDrawing
      ) {
        const targetDrawing = drawings.find((d) => d.id === selectedDrawingId);
        if (targetDrawing && !drawingsLocked && !targetDrawing.locked) {
          e.preventDefault();
          onDeleteDrawing(selectedDrawingId);
          setSelectedDrawingId(null);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    draftDrawing,
    drawings,
    drawingsLocked,
    onDeleteDrawing,
    selectedDrawingId,
    setChartNavigationLocked,
    textModalPoint,
  ]);

  // Countdown tick every second — FROZEN when market is closed
  useEffect(() => {
    if (!settings.showCountdown) return;
    if (!marketOpen) {
      setCountdownText('CLOSED');
      return;
    }
    setCountdownText(formatCountdown(timeframe));
    const timer = window.setInterval(() => {
      setCountdownText(formatCountdown(timeframe));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [timeframe, settings.showCountdown, marketOpen]);

  // Exact bar duration in seconds matching the displayed (resampled) candles
  const activeBarIntervalSec = useMemo(
    () =>
      Math.max(
        1,
        Math.round(
          (TIMEFRAME_LABEL_MS[activeTfKey] ||
            TF_DURATION_MS[timeframe] ||
            60_000) / 1000,
        ),
      ),
    [activeTfKey, timeframe],
  );

  // Build thin TimeScaleAdapter around lightweight-charts timeScale
  const getTimeScaleAdapter = useCallback((): TimeScaleAdapter | null => {
    const chart = chartRef.current;
    if (!chart) return null;
    const ts = chart.timeScale();
    return {
      coordinateToLogical: (x: number) => ts.coordinateToLogical(x),
      coordinateToTime: (x: number) => ts.coordinateToTime(x),
      timeToCoordinate: (sec: number) =>
        ts.timeToCoordinate(sec as UTCTimestamp),
      logicalToCoordinate: (logical: number) =>
        ts.logicalToCoordinate(logical as never),
      getVisibleLogicalRange: () => ts.getVisibleLogicalRange(),
      width: () => ts.width(),
    };
  }, []);

  // Helper: map pixel X/Y to exact { idx, time, logical, price } via centralized screenXToAnchor
  // Works seamlessly across past, present, AND future whitespace (right of last candle)
  const pixelToAnchor = useCallback(
    (x: number, y: number) => {
      const ts = getTimeScaleAdapter();
      const series = mainSeriesRef.current;
      if (
        !ts ||
        !series ||
        candles.length === 0 ||
        !Number.isFinite(x) ||
        !Number.isFinite(y)
      ) {
        return null;
      }
      const rawPrice = series.coordinateToPrice(y);
      if (rawPrice === null || !Number.isFinite(rawPrice) || Number(rawPrice) <= 0) {
        return null;
      }

      const xAnchor = screenXToAnchor(x, ts, candles, activeBarIntervalSec);
      if (!xAnchor) return null;

      let finalPrice = Number(rawPrice);
      let finalTimeMs = xAnchor.time;
      let finalLogical = xAnchor.logical;

      if (magnetEnabled && candles[xAnchor.idx]) {
        const c = candles[xAnchor.idx];
        const ohlc = [c.open, c.high, c.low, c.close].filter(
          (v) => Number.isFinite(v) && v > 0,
        );
        if (ohlc.length > 0) {
          let best = ohlc[0];
          let minDist = Math.abs(finalPrice - best);
          for (const v of ohlc) {
            const dist = Math.abs(finalPrice - v);
            if (dist < minDist) {
              minDist = dist;
              best = v;
            }
          }
          finalPrice = best;
          if (Math.abs(finalTimeMs - c.time) <= activeBarIntervalSec * 2000) {
            finalTimeMs = c.time;
            finalLogical = xAnchor.idx;
          }
        }
      }

      if (
        !Number.isFinite(finalPrice) ||
        finalPrice <= 0 ||
        !Number.isFinite(finalTimeMs) ||
        !Number.isFinite(finalLogical)
      ) {
        return null;
      }

      return {
        idx: xAnchor.idx,
        time: finalTimeMs,
        logical: finalLogical,
        price: finalPrice,
      };
    },
    [activeBarIntervalSec, candles, getTimeScaleAdapter, magnetEnabled],
  );

  // Helper: map anchor { time, logical, idx, price } back to exact pixel { x, y }
  // Uses centralized anchorToScreenX — NEVER falls back to 0 in future whitespace or on live ticks.
  const anchorToPixel = useCallback(
    (pt: {
      idx: number;
      time?: number;
      logical?: number;
      price: number;
    }): {x: number; y: number} | null => {
      const ts = getTimeScaleAdapter();
      const series = mainSeriesRef.current;
      if (!ts || !series || candles.length === 0 || !isFiniteNumber(pt.price) || pt.price <= 0) {
        return null;
      }
      const y = series.priceToCoordinate(pt.price);
      if (y === null || !Number.isFinite(y)) return null;

      const x = anchorToScreenX(pt, ts, candles, activeBarIntervalSec);
      if (x === null || !Number.isFinite(x)) return null;
      return {x, y: Number(y)};
    },
    [activeBarIntervalSec, candles, getTimeScaleAdapter],
  );

  // 1. Mount Official lightweight-charts instance ONCE with native TradingView physics
  useEffect(() => {
    const container = mainContainerRef.current;
    if (!container) return;

    const chart = createChart(container, {
      width: Math.max(200, container.clientWidth),
      height: Math.max(180, container.clientHeight),
      layout: {
        background: {
          type: ColorType.Solid,
          color: settings.background || '#0F1115',
        },
        textColor: isLightBg ? '#334155' : '#8A93A5',
        fontSize: settings.axisFontSize || 11,
        fontFamily: 'JetBrains Mono, ui-monospace, SFMono-Regular, monospace',
        attributionLogo: true,
      },
      grid: {
        vertLines: {
          visible: settings.showGrid && settings.showVerticalGrid !== false,
          color: hexToRgba(
            settings.gridColor || (isLightBg ? '#94A3B8' : '#171B22'),
            settings.gridOpacity ?? 0.75,
          ),
        },
        horzLines: {
          visible: settings.showGrid && settings.showHorizontalGrid !== false,
          color: hexToRgba(
            settings.gridColor || (isLightBg ? '#94A3B8' : '#171B22'),
            settings.gridOpacity ?? 0.75,
          ),
        },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: {
          color: isLightBg
            ? 'rgba(51, 65, 85, 0.35)'
            : 'rgba(148, 163, 184, 0.32)',
          width: 1,
          style: LineStyle.Dashed,
          labelBackgroundColor: '#2563EB',
        },
        horzLine: {
          color: isLightBg
            ? 'rgba(51, 65, 85, 0.35)'
            : 'rgba(148, 163, 184, 0.32)',
          width: 1,
          style: LineStyle.Dashed,
          labelBackgroundColor: '#2563EB',
        },
      },
      rightPriceScale: {
        visible: settings.showPriceScale !== false,
        borderVisible: false,
        borderColor: 'transparent',
        scaleMargins: compact
          ? {top: 0.14, bottom: 0.28}
          : minimalOverlay
            ? {top: 0.12, bottom: 0.24}
            : {top: 0.1, bottom: 0.18},
        alignLabels: true,
        autoScale: true,
      },
      timeScale: {
        borderVisible: false,
        borderColor: 'transparent',
        timeVisible: true,
        secondsVisible: timeframe === '1m',
        rightOffset: 12,
        barSpacing: compact ? 7.5 : 9,
        minBarSpacing: 2,
        maxBarSpacing: 48,
        fixLeftEdge: false,
        fixRightEdge: false,
        shiftVisibleRangeOnNewBar: false,
        allowShiftVisibleRangeOnWhitespaceReplacement: false,
      },
      kineticScroll: {
        touch: true,
        mouse: true,
      },
      handleScroll: {
        mouseWheel: true,
        pressedMouseMove: true,
        horzTouchDrag: true,
        vertTouchDrag: true,
      },
      handleScale: {
        axisPressedMouseMove: {time: true, price: true},
        axisDoubleClickReset: {time: true, price: true},
        mouseWheel: true,
        pinch: true,
      },
    });

    chartRef.current = chart;
    setChartSize({
      width: container.clientWidth,
      height: container.clientHeight,
    });

    const onLogicalRange = () => {
      const pos = chart.timeScale().scrollPosition();
      setShowScrollLatest(pos < -2.5);
      scheduleOverlayRedraw();

      // Sync RSI / MACD sub-panes
      const range = chart.timeScale().getVisibleLogicalRange();
      if (range) {
        if (rsiChartRef.current) {
          try {
            rsiChartRef.current.timeScale().setVisibleLogicalRange(range);
          } catch {
            // ignore out-of-range during initial mount
          }
        }
        if (macdChartRef.current) {
          try {
            macdChartRef.current.timeScale().setVisibleLogicalRange(range);
          } catch {
            // ignore out-of-range during initial mount
          }
        }
        if (
          range.from < 8 &&
          onLoadMoreHistoryRef.current &&
          !loadingHistoryRef.current
        ) {
          onLoadMoreHistoryRef.current();
        }
      }
    };

    chart.timeScale().subscribeVisibleLogicalRangeChange(onLogicalRange);

    const onCrosshair = (param: {time?: Time}) => {
      if (!param.time || typeof param.time !== 'number') {
        setHoverCandle(null);
        return;
      }
      const targetMs = param.time * 1000;
      setHoverCandle((prev) => {
        if (prev && prev.time === targetMs) return prev;
        return candlesByTimeRef.current.get(param.time as number) ?? null;
      });
    };
    chart.subscribeCrosshairMove(onCrosshair);

    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (!rect || rect.width < 40 || rect.height < 40) return;
      const nextW = Math.floor(rect.width);
      const nextH = Math.floor(rect.height);
      chart.resize(nextW, nextH);
      setChartSize((prev) =>
        prev.width === nextW && prev.height === nextH
          ? prev
          : {width: nextW, height: nextH},
      );
      scheduleOverlayRedraw();
    });
    ro.observe(container);

    return () => {
      ro.disconnect();
      chart.timeScale().unsubscribeVisibleLogicalRangeChange(onLogicalRange);
      chart.unsubscribeCrosshairMove(onCrosshair);
      chart.remove();
      chartRef.current = null;
      mainSeriesRef.current = null;
      mainSeriesStyleRef.current = '';
      indicatorSeriesMapRef.current.clear();
      bidAskLinesRef.current = [];
      alertLinesRef.current = [];
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep fast map of candles by unix second for crosshair lookup
  const candlesByTimeRef = useRef<Map<number, WillTradeCandle>>(new Map());
  useEffect(() => {
    const m = new Map<number, WillTradeCandle>();
    for (const c of candles) m.set(Math.floor(c.time / 1000), c);
    candlesByTimeRef.current = m;
  }, [candles]);

  // 2. Apply live Chart Appearance & Scale Mode changes immediately (Phase 3)
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    const mode =
      settings.scaleMode === 'percentage'
        ? PriceScaleMode.Percentage
        : settings.scaleMode === 'logarithmic'
          ? PriceScaleMode.Logarithmic
          : PriceScaleMode.Normal;

    const gridHex =
      settings.gridColor || (isLightBg ? '#94A3B8' : '#171B22');
    const gridAlpha = settings.gridOpacity ?? 0.75;

    chart.applyOptions({
      localization:{timeFormatter:(t:Time)=>typeof t==='number'?timeText.format(t*1000):String(t)},
      crosshair:{vertLine:{color:hexToRgba(settings.cursorColor||'#8A93A5',.55)},horzLine:{color:hexToRgba(settings.cursorColor||'#8A93A5',.55)}},
      layout: {
        background: {
          type: ColorType.Solid,
          color: settings.background || '#0F1115',
        },
        textColor: isLightBg ? '#334155' : '#8A93A5',
        fontSize: settings.axisFontSize || 11,
      },
      grid: {
        vertLines: {
          visible: settings.showGrid && settings.showVerticalGrid !== false,
          color: hexToRgba(gridHex, gridAlpha),
        },
        horzLines: {
          visible: settings.showGrid && settings.showHorizontalGrid !== false,
          color: hexToRgba(gridHex, gridAlpha),
        },
      },
      rightPriceScale: {
        visible: settings.showPriceScale !== false,
        mode,
        borderVisible: false,
        borderColor: 'transparent',
      },
      timeScale: {
        borderVisible: false,
        borderColor: 'transparent',
        secondsVisible: timeframe === '1m',
        tickMarkFormatter:(t:Time,kind:TickMarkType)=>typeof t==='number'?(tickFormats[kind]||timeText).format(t*1000):null,
      },
    });
    scheduleOverlayRedraw();
  }, [
    settings.background,
    settings.axisFontSize,
    settings.showGrid,
    settings.showVerticalGrid,
    settings.showHorizontalGrid,
    settings.gridColor,
    settings.gridOpacity,
    settings.showPriceScale,
    settings.scaleMode,
    settings.cursorColor,
    timeText,tickFormats,
    isLightBg,
    timeframe,
    scheduleOverlayRedraw,
  ]);

  // 3. Create or recreate Main Price Series whenever candleStyle changes, and update styling
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;

    const style = settings.candleStyle || 'candles';
    const priceFormat = {
      type: 'price' as const,
      precision: effectiveDecimals,
      minMove: Math.pow(10, -effectiveDecimals),
    };

    const needsRecreate =
      !mainSeriesRef.current || mainSeriesStyleRef.current !== style;

    if (needsRecreate) {
      if (mainSeriesRef.current) {
        try {
          chart.removeSeries(mainSeriesRef.current);
        } catch {
          // ignore
        }
        mainSeriesRef.current = null;
        bidAskLinesRef.current = [];
        alertLinesRef.current = [];
      }

      if (style === 'bars') {
        mainSeriesRef.current = chart.addSeries(BarSeries, {
          upColor: settings.bullColor,
          downColor: settings.bearColor,
          priceLineVisible: settings.showLastPriceLine,
          lastValueVisible: true,
          priceFormat,
        });
      } else if (style === 'line') {
        mainSeriesRef.current = chart.addSeries(LineSeries, {
          color: '#2563EB',
          lineWidth: 2,
          priceLineVisible: settings.showLastPriceLine,
          lastValueVisible: true,
          priceFormat,
        });
      } else if (style === 'area') {
        mainSeriesRef.current = chart.addSeries(AreaSeries, {
          lineColor: '#2563EB',
          topColor: 'rgba(37, 99, 235, 0.32)',
          bottomColor: 'rgba(37, 99, 235, 0.01)',
          lineWidth: 2,
          priceLineVisible: settings.showLastPriceLine,
          lastValueVisible: true,
          priceFormat,
        });
      } else {
        const isHollow = style === 'hollow';
        mainSeriesRef.current = chart.addSeries(CandlestickSeries, {
          upColor:
            isHollow || !settings.showBody
              ? 'rgba(0,0,0,0)'
              : settings.bullColor,
          downColor: !settings.showBody ? 'rgba(0,0,0,0)' : settings.bearColor,
          borderVisible: settings.showBorders || isHollow,
          borderUpColor: settings.bullBorderColor || settings.bullColor,
          borderDownColor: settings.bearBorderColor || settings.bearColor,
          wickVisible: settings.showWick,
          wickUpColor: settings.bullWickColor || settings.bullColor,
          wickDownColor: settings.bearWickColor || settings.bearColor,
          priceLineVisible: settings.showLastPriceLine,
          lastValueVisible: true,
          priceFormat,
        });
      }
      mainSeriesStyleRef.current = style;
      // Force full setData after series recreation
      lastSymbolTfRef.current = '';
    } else if (mainSeriesRef.current) {
      if (style === 'bars') {
        mainSeriesRef.current.applyOptions({
          upColor: settings.bullColor,
          downColor: settings.bearColor,
          priceLineVisible: settings.showLastPriceLine,
          priceFormat,
        } as never);
      } else if (style === 'line' || style === 'area') {
        mainSeriesRef.current.applyOptions({
          priceLineVisible: settings.showLastPriceLine,
          priceFormat,
        } as never);
      } else {
        const isHollow = style === 'hollow';
        mainSeriesRef.current.applyOptions({
          upColor:
            isHollow || !settings.showBody
              ? 'rgba(0,0,0,0)'
              : settings.bullColor,
          downColor: !settings.showBody ? 'rgba(0,0,0,0)' : settings.bearColor,
          borderVisible: settings.showBorders || isHollow,
          borderUpColor: settings.bullBorderColor || settings.bullColor,
          borderDownColor: settings.bearBorderColor || settings.bearColor,
          wickVisible: settings.showWick,
          wickUpColor: settings.bullWickColor || settings.bullColor,
          wickDownColor: settings.bearWickColor || settings.bearColor,
          priceLineVisible: settings.showLastPriceLine,
          priceFormat,
        } as never);
      }
    }
  }, [
    settings.candleStyle,
    settings.showBody,
    settings.bullColor,
    settings.bearColor,
    settings.showBorders,
    settings.bullBorderColor,
    settings.bearBorderColor,
    settings.showWick,
    settings.bullWickColor,
    settings.bearWickColor,
    settings.showLastPriceLine,
    effectiveDecimals,
  ]);

  // 4. Stream candle data smoothly into Main Series (NEVER resets user camera on live ticks)
  useEffect(() => {
    const series = mainSeriesRef.current;
    const chart = chartRef.current;
    if (!series || !chart) return;
    if (candles.length === 0) {
      series.setData([] as never);
      lastSymbolTfRef.current = '';
      lastFirstTimeRef.current = 0;
      lastBarTimeRef.current = 0;
      chart.priceScale('right').applyOptions({autoScale: true});
      return;
    }

    const style = settings.candleStyle || 'candles';
    const key = `${symbol}:${activeTfKey}:${style}`;
    const firstTime = candles[0].time;
    const last = candles[candles.length - 1];
    const lastSec = Math.floor(last.time / 1000);

    const isSymbolOrStyleSwitch = lastSymbolTfRef.current !== key;
    const colorKey=JSON.stringify([settings.colorBarsOnPrevClose,settings.bullColor,settings.bearColor,settings.bullWickColor,settings.bearWickColor,settings.bullBorderColor,settings.bearBorderColor,settings.showBody,style]);
    const recolor=lastCandleColorsRef.current!==colorKey;
    lastCandleColorsRef.current=colorKey;
    const candleColors=(c:WillTradeCandle,prev:WillTradeCandle|undefined,close=c.close)=>{
      if(!settings.colorBarsOnPrevClose||style==='line'||style==='area')return {};
      const up=close>=(prev?.close??c.open),color=up?settings.bullColor:settings.bearColor;
      if(style==='bars')return {color};
      return {color:settings.showBody&&!(style==='hollow'&&up)?color:'rgba(0,0,0,0)',borderColor:up?settings.bullBorderColor:settings.bearBorderColor,wickColor:up?settings.bullWickColor:settings.bearWickColor};
    };
    const isHistoryPrepended =
      !isSymbolOrStyleSwitch &&
      lastFirstTimeRef.current > 0 &&
      firstTime < lastFirstTimeRef.current;
    const isOutOfOrderJump =
      !isSymbolOrStyleSwitch &&
      lastBarTimeRef.current > 0 &&
      lastSec < lastBarTimeRef.current;

    if (isSymbolOrStyleSwitch || isHistoryPrepended || isOutOfOrderJump || recolor) {
      if (isSymbolOrStyleSwitch) {
        const prec = Math.max(0, Math.min(6, effectiveDecimals));
        series.applyOptions({
          priceFormat: {
            type: 'price',
            precision: prec,
            minMove: Number((1 / Math.pow(10, prec)).toFixed(prec)),
          },
        } as never);
        chart.priceScale('right').applyOptions({autoScale: true});
      }

      // Preserve logical range when prepending older history so user stays at exact scroll position
      const prevRange = isHistoryPrepended||recolor ? chart.timeScale().getVisibleLogicalRange() : null;
      const prevFirstTime = lastFirstTimeRef.current;

      if (style === 'line' || style === 'area') {
        series.setData(
          candles.map((c) => ({
            time: Math.floor(c.time / 1000) as UTCTimestamp,
            value: c.close,
          })) as never,
        );
      } else if (style === 'heikin_ashi') {
        let prevHaOpen = (candles[0].open + candles[0].close) / 2;
        let prevHaClose =
          (candles[0].open + candles[0].high + candles[0].low + candles[0].close) /
          4;
        const haRows = candles.map((c, i) => {
          const haClose = (c.open + c.high + c.low + c.close) / 4;
          const haOpen =
            i === 0 ? (c.open + c.close) / 2 : (prevHaOpen + prevHaClose) / 2;
          const haHigh = Math.max(c.high, haOpen, haClose);
          const haLow = Math.min(c.low, haOpen, haClose);
          prevHaOpen = haOpen;
          prevHaClose = haClose;
          return {
            ...candleColors(c, candles[i - 1], haClose),
            time: Math.floor(c.time / 1000) as UTCTimestamp,
            open: haOpen,
            high: haHigh,
            low: haLow,
            close: haClose,
          };
        });
        series.setData(haRows as never);
      } else {
        series.setData(
          candles.map((c,i) => ({
            ...candleColors(c,candles[i-1]),
            time: Math.floor(c.time / 1000) as UTCTimestamp,
            open: c.open,
            high: c.high,
            low: c.low,
            close: c.close,
          })) as never,
        );
      }

      if (isSymbolOrStyleSwitch) {
        // Re-enable right price autoScale so newly selected symbol/timeframe never squashes/distorts
        chart.priceScale('right').applyOptions({autoScale: true});
        const total = candles.length;
        if (total > 8) {
          const targetBars = zoomBarsOverride || (compact ? 68 : 112);
          const visibleBars = Math.min(total, targetBars);
          const rightPad = Math.max(8, Math.round(visibleBars * 0.22));
          const fitRange = {
            from: Math.max(0, total - visibleBars),
            to: total + rightPad,
          };
          chart.timeScale().setVisibleLogicalRange(fitRange);
          requestAnimationFrame(() => {
            if (chartRef.current === chart) {
              chart.priceScale('right').applyOptions({autoScale: true});
              chart.timeScale().setVisibleLogicalRange(fitRange);
              scheduleOverlayRedraw();
            }
          });
        } else {
          chart.timeScale().fitContent();
        }
      } else if (isHistoryPrepended && prevRange && prevFirstTime > 0) {
        // Count newly prepended bars to shift logical range seamlessly
        let addedCount = 0;
        for (let i = 0; i < candles.length; i += 1) {
          if (candles[i].time < prevFirstTime) addedCount += 1;
          else break;
        }
        if (addedCount > 0) {
          chart.timeScale().setVisibleLogicalRange({
            from: prevRange.from + addedCount,
            to: prevRange.to + addedCount,
          });
        }
      }

      if(recolor&&!isSymbolOrStyleSwitch&&!isHistoryPrepended&&!isOutOfOrderJump&&prevRange)chart.timeScale().setVisibleLogicalRange(prevRange);
      lastSymbolTfRef.current = key;
      lastFirstTimeRef.current = firstTime;
      lastBarTimeRef.current = lastSec;
    } else {
      // Incremental live tick update — strictly series.update(), zero camera resets, with cross-asset outlier guard
      const safeLive =
        livePrice > 0 &&
        last.close > 0 &&
        Math.abs(livePrice - last.close) / last.close <= 0.25
          ? livePrice
          : last.close;
      if (style === 'line' || style === 'area') {
        series.update({time: lastSec as UTCTimestamp, value: safeLive} as never);
      } else if (style === 'heikin_ashi') {
        const prevCandle = candles[candles.length - 2];
        const liveHigh = Math.max(last.high, safeLive);
        const liveLow = Math.min(last.low, safeLive);
        const haClose = (last.open + liveHigh + liveLow + safeLive) / 4;
        const haOpen = prevCandle
          ? (prevCandle.open + prevCandle.close) / 2
          : (last.open + safeLive) / 2;
        const haHigh = Math.max(liveHigh, haOpen, haClose);
        const haLow = Math.min(liveLow, haOpen, haClose);
        series.update({
          ...candleColors(last, prevCandle, haClose),
          time: lastSec as UTCTimestamp,
          open: haOpen,
          high: haHigh,
          low: haLow,
          close: haClose,
        } as never);
      } else {
        series.update({
          ...candleColors(last,candles[candles.length-2],safeLive),
          time: lastSec as UTCTimestamp,
          open: last.open,
          high: Math.max(last.high, safeLive),
          low: Math.min(last.low, safeLive),
          close: safeLive,
        } as never);
      }
      lastBarTimeRef.current = lastSec;
    }
    scheduleOverlayRedraw();
  }, [
    candles,
    livePrice,
    symbol,
    timeframe,
    activeTfKey,
    effectiveDecimals,
    settings.candleStyle,
    settings.colorBarsOnPrevClose,settings.bullColor,settings.bearColor,settings.bullBorderColor,settings.bearBorderColor,settings.bullWickColor,settings.bearWickColor,settings.showBody,
    zoomBarsOverride,
    compact,
    scheduleOverlayRedraw,
  ]);

  // TradingView-style floating bottom-center chart navigation controls (NEVER reloads page)
  const handleNavResetView = useCallback(() => {
    const chart = chartRef.current;
    if (!chart || candles.length === 0) return;
    chart.priceScale('right').applyOptions({autoScale: true});
    const total = candles.length;
    const visibleBars = Math.min(total, compact ? 68 : 112);
    const rightPad = 12;
    chart.timeScale().setVisibleLogicalRange({
      from: Math.max(0, total - visibleBars),
      to: total + rightPad,
    });
    setShowScrollLatest(false);
    scheduleOverlayRedraw();
  }, [candles.length, compact, scheduleOverlayRedraw]);

  const handleNavZoomIn = useCallback(() => {
    const chart = chartRef.current;
    if (!chart || candles.length === 0) return;
    const cur = chart.timeScale().getVisibleLogicalRange();
    const rightEdge = cur ? cur.to : candles.length + 12;
    const curSpan = cur ? Math.max(12, cur.to - cur.from) : compact ? 68 : 112;
    const nextSpan = Math.max(14, curSpan * 0.76);
    chart.timeScale().setVisibleLogicalRange({
      from: rightEdge - nextSpan,
      to: rightEdge,
    });
    scheduleOverlayRedraw();
  }, [candles.length, compact, scheduleOverlayRedraw]);

  const handleNavZoomOut = useCallback(() => {
    const chart = chartRef.current;
    if (!chart || candles.length === 0) return;
    const cur = chart.timeScale().getVisibleLogicalRange();
    const rightEdge = cur ? cur.to : candles.length + 12;
    const curSpan = cur ? Math.max(12, cur.to - cur.from) : compact ? 68 : 112;
    const nextSpan = Math.min(Math.max(320, candles.length + 40), curSpan * 1.3);
    chart.timeScale().setVisibleLogicalRange({
      from: rightEdge - nextSpan,
      to: rightEdge,
    });
    scheduleOverlayRedraw();
  }, [candles.length, compact, scheduleOverlayRedraw]);

  const handleNavScrollLeft = useCallback(() => {
    const chart = chartRef.current;
    if (!chart || candles.length === 0) return;
    const cur = chart.timeScale().getVisibleLogicalRange();
    const span = cur ? Math.max(12, cur.to - cur.from) : compact ? 68 : 112;
    const shift = Math.max(6, Math.round(span * 0.26));
    const from = (cur ? cur.from : candles.length - span) - shift;
    const to = (cur ? cur.to : candles.length) - shift;
    chart.timeScale().setVisibleLogicalRange({from, to});
    scheduleOverlayRedraw();
  }, [candles.length, compact, scheduleOverlayRedraw]);

  const handleNavScrollRight = useCallback(() => {
    const chart = chartRef.current;
    if (!chart || candles.length === 0) return;
    const cur = chart.timeScale().getVisibleLogicalRange();
    const span = cur ? Math.max(12, cur.to - cur.from) : compact ? 68 : 112;
    const shift = Math.max(6, Math.round(span * 0.26));
    const maxTo = candles.length + 24;
    const nextTo = Math.min(maxTo, (cur ? cur.to : candles.length) + shift);
    const nextFrom = nextTo - span;
    chart.timeScale().setVisibleLogicalRange({from: nextFrom, to: nextTo});
    scheduleOverlayRedraw();
  }, [candles.length, compact, scheduleOverlayRedraw]);

  // Explicit Reset View handler (ONLY fires when user clicks Reset — never on live ticks)
  useEffect(() => {
    if (resetViewToken === prevResetTokenRef.current) return;
    prevResetTokenRef.current = resetViewToken;
    handleNavResetView();
  }, [resetViewToken, handleNavResetView]);

  // Explicit Zoom In/Out toolbar button handler (ONLY fires when zoomBarsOverride changes)
  useEffect(() => {
    if (zoomBarsOverride === prevZoomBarsRef.current) return;
    prevZoomBarsRef.current = zoomBarsOverride;
    const chart = chartRef.current;
    if (!chart || !zoomBarsOverride || candles.length === 0) return;
    const curRange = chart.timeScale().getVisibleLogicalRange();
    const rightEdge = curRange ? curRange.to : candles.length + 12;
    chart.timeScale().setVisibleLogicalRange({
      from: rightEdge - zoomBarsOverride,
      to: rightEdge,
    });
    scheduleOverlayRedraw();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoomBarsOverride]);

  // Sync overlay line DOM positions cleanly without forcing Y-axis autoscale distortion
  const protectedScaleKey = overlayLines
    .filter((l) => l.price > 0 && Number.isFinite(l.price))
    .map((l) => `${l.id}:${l.price}`)
    .join('|');
  useEffect(() => {
    scheduleOverlayRedraw();
  }, [protectedScaleKey, settings.showOrderLines, scheduleOverlayRedraw]);

  // 5. Bid / Ask optional price lines + Price Alerts lines
  useEffect(() => {
    const series = mainSeriesRef.current;
    if (!series) return;
    for (const pl of bidAskLinesRef.current) {
      try {
        series.removePriceLine(pl);
      } catch {
        // ignore
      }
    }
    bidAskLinesRef.current = [];

    if (settings.showBidAskLines && quoteActions && quoteActions.bid > 0 && quoteActions.ask > 0) {
      const bid = series.createPriceLine({
        price: quoteActions.bid,
        color: '#F23645',
        lineWidth: 1,
        lineStyle: LineStyle.Dotted,
        axisLabelVisible: true,
        title: 'BID WILL est.',
      });
      const ask = series.createPriceLine({
        price: quoteActions.ask,
        color: '#2563EB',
        lineWidth: 1,
        lineStyle: LineStyle.Dotted,
        axisLabelVisible: true,
        title: 'ASK WILL est.',
      });
      bidAskLinesRef.current = [bid, ask];
    }
  }, [settings.showBidAskLines, quoteActions?.bid,quoteActions?.ask,settings.candleStyle]);

  useEffect(() => {
    const series = mainSeriesRef.current;
    if (!series) return;
    for (const pl of alertLinesRef.current) {
      try {
        series.removePriceLine(pl);
      } catch {
        // ignore
      }
    }
    alertLinesRef.current = [];
    const symbolAlerts = settings.showAlertLines===false?[]:alerts.filter((a) => a.symbol === symbol && !a.triggered);
    for (const a of symbolAlerts) {
      const pl = series.createPriceLine({
        price: a.price,
        color: '#38BDF8',
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: true,
        title: a.note ? `Alert: ${a.note}` : 'Alert',
      });
      alertLinesRef.current.push(pl);
    }
  }, [alerts, symbol,settings.showAlertLines,settings.candleStyle]);

  // 6. Overlay Mathematical Indicator Series (Persistent keyed map — NEVER destroys series on live ticks!)
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    const map = indicatorSeriesMapRef.current;
    const activeKeys = new Set<string>();

    const upsertLine = (
      key: string,
      data: Array<{time: number; value: number}>,
      color: string,
      lineWidth: 1 | 2 | 3 | 4 = 2,
      lineStyle: LineStyle = LineStyle.Solid,
    ) => {
      if (data.length === 0) return;
      activeKeys.add(key);
      let ls = map.get(key);
      if (!ls) {
        ls = chart.addSeries(LineSeries, {
          color,
          lineWidth,
          lineStyle,
          crosshairMarkerVisible: false,
          priceLineVisible: false,
          lastValueVisible: false,
        });
        map.set(key, ls);
      } else {
        ls.applyOptions({color, lineWidth, lineStyle} as never);
      }
      ls.setData(
        data.map((d) => ({time: d.time as UTCTimestamp, value: d.value})) as never,
      );
    };

    const lwFor = (k: string, def = 2): 1 | 2 | 3 | 4 =>
      Math.max(
        1,
        Math.min(4, Math.round(indicators.styleLineWidths?.[k] ?? def)),
      ) as 1 | 2 | 3 | 4;
    const opFor = (k: string, def = 1): number =>
      Math.max(0.05, Math.min(1, indicators.styleOpacities?.[k] ?? def));
    const tfAllowed = (k: string): boolean =>
      isIndicatorVisibleOnTimeframe(indicators.timeframeVisibility?.[k], timeframe);

    if (candles.length >= 3) {
      // Volume Histogram (discreet bottom scale)
      if (indicators.volume && indicators.volumeVisible !== false && tfAllowed('volume')) {
        const volKey = 'volume';
        const volOp = indicators.styleOpacities?.volume ?? 0.25;
        activeKeys.add(volKey);
        let volSeries = map.get(volKey);
        if (!volSeries) {
          volSeries = chart.addSeries(HistogramSeries, {
            priceFormat: {type: 'volume'},
            priceScaleId: 'volume_overlay',
            priceLineVisible: false,
            lastValueVisible: false,
          });
          chart.priceScale('volume_overlay').applyOptions({
            scaleMargins: {top: 0.84, bottom: 0},
            visible: false,
          });
          map.set(volKey, volSeries);
        }
        volSeries.setData(
          candles.map((c) => ({
            time: Math.floor(c.time / 1000) as UTCTimestamp,
            value:
              c.volume > 0 ? c.volume : Math.abs(c.close - c.open) * 100 + 1,
            color:
              c.close >= c.open
                ? hexToRgba(settings.bullColor, volOp)
                : hexToRgba(settings.bearColor, volOp),
          })) as never,
        );
      }

      if (indicators.ema20 && indicators.ema20Visible !== false && tfAllowed('ema20')) {
        upsertLine(
          'ema20',
          computeEmaSeries(candles, indicators.ema20Period || 20),
          hexToRgba(indicators.ema20Color || '#38BDF8', opFor('ema20')),
          lwFor('ema20', 2),
        );
      }

      if (indicators.ema50 && indicators.ema50Visible !== false && tfAllowed('ema50')) {
        upsertLine(
          'ema50',
          computeEmaSeries(candles, indicators.ema50Period || 50),
          hexToRgba(indicators.ema50Color || '#2563EB', opFor('ema50')),
          lwFor('ema50', 2),
        );
      }

      for (const extra of indicators.extraEmas ?? []) {
        const exKey = `extra_ema:${extra.id}`;
        if (extra.enabled && extra.visible !== false && tfAllowed(exKey)) {
          upsertLine(
            exKey,
            computeEmaSeries(candles, extra.period),
            hexToRgba(extra.color, opFor(exKey)),
            Math.max(1, Math.min(4, Math.round(extra.lineWidth || 2))) as
              | 1
              | 2
              | 3
              | 4,
          );
        }
      }

      if (indicators.sma200 && indicators.sma200Visible !== false && tfAllowed('sma200')) {
        upsertLine(
          'sma200',
          computeSmaSeries(candles, indicators.sma200Period || 200),
          hexToRgba(indicators.sma200Color || '#C084FC', opFor('sma200')),
          lwFor('sma200', 2),
        );
      }

      if (indicators.vwap && indicators.vwapVisible !== false && tfAllowed('vwap')) {
        const vw = computeVwapSeries(candles);
        const col = indicators.vwapColor || '#3B82F6';
        const op = opFor('vwap');
        upsertLine('vwap_mid', vw.mid, hexToRgba(col, op), lwFor('vwap', 2));
        if (indicators.vwapShowBands !== false) {
          upsertLine(
            'vwap_u1',
            vw.upper1,
            hexToRgba(col, 0.55 * op),
            1,
            LineStyle.Dashed,
          );
          upsertLine(
            'vwap_l1',
            vw.lower1,
            hexToRgba(col, 0.55 * op),
            1,
            LineStyle.Dashed,
          );
          upsertLine(
            'vwap_u2',
            vw.upper2,
            hexToRgba(col, 0.32 * op),
            1,
            LineStyle.Dotted,
          );
          upsertLine(
            'vwap_l2',
            vw.lower2,
            hexToRgba(col, 0.32 * op),
            1,
            LineStyle.Dotted,
          );
        }
      }

      if (indicators.bollinger && indicators.bollingerVisible !== false && tfAllowed('bollinger')) {
        const bb = computeBollingerSeries(
          candles,
          indicators.bollingerPeriod ?? 20,
          indicators.bollingerStdDev ?? 2,
        );
        const col = indicators.bollingerColor || '#60A5FA';
        const op = opFor('bollinger');
        const lw = lwFor('bollinger', 1);
        upsertLine('bb_upper', bb.upper, hexToRgba(col, 0.85 * op), lw);
        upsertLine(
          'bb_mid',
          bb.mid,
          hexToRgba(col, 0.6 * op),
          lw,
          LineStyle.Dashed,
        );
        upsertLine('bb_lower', bb.lower, hexToRgba(col, 0.85 * op), lw);
      }
    }

    // Remove only series that are no longer enabled/visible
    for (const [k, s] of Array.from(map.entries())) {
      if (!activeKeys.has(k)) {
        try {
          chart.removeSeries(s);
        } catch {
          // ignore
        }
        map.delete(k);
      }
    }
  }, [
    candles,
    timeframe,
    indicators.volume,
    indicators.volumeVisible,
    indicators.ema20,
    indicators.ema20Visible,
    indicators.ema20Period,
    indicators.ema20Color,
    indicators.ema50,
    indicators.ema50Visible,
    indicators.ema50Period,
    indicators.ema50Color,
    indicators.extraEmas,
    indicators.sma200,
    indicators.sma200Visible,
    indicators.sma200Period,
    indicators.sma200Color,
    indicators.vwap,
    indicators.vwapVisible,
    indicators.vwapColor,
    indicators.vwapShowBands,
    indicators.bollinger,
    indicators.bollingerVisible,
    indicators.bollingerPeriod,
    indicators.bollingerStdDev,
    indicators.bollingerColor,
    indicators.styleLineWidths,
    indicators.styleOpacities,
    indicators.timeframeVisibility,
    settings.bullColor,
    settings.bearColor,
  ]);

  // 7A. Mount/unmount Synchronized RSI Sub-Pane ONCE when toggled
  const showRsiPane = Boolean(
    indicators.rsi &&
      indicators.rsiVisible !== false &&
      isIndicatorVisibleOnTimeframe(indicators.timeframeVisibility?.rsi, timeframe),
  );
  useEffect(() => {
    const container = rsiContainerRef.current;
    if (!showRsiPane || !container) {
      if (rsiChartRef.current) {
        rsiChartRef.current.remove();
        rsiChartRef.current = null;
        rsiSeriesRef.current = null;
        rsiLevelsRef.current = [];
      }
      return;
    }

    const subChart = createChart(container, {
      width: Math.max(200, container.clientWidth),
      height: rsiPaneHeight,
      layout: {
        background: {
          type: ColorType.Solid,
          color: settings.background || '#0F1115',
        },
        textColor: isLightBg ? '#334155' : '#8A93A5',
        fontSize: 10,
        fontFamily: 'JetBrains Mono, ui-monospace, monospace',
        attributionLogo: false,
      },
      grid: {
        vertLines: {visible: false},
        horzLines: {
          visible: settings.showGrid && settings.showHorizontalGrid !== false,
          color: hexToRgba(isLightBg ? '#94A3B8' : '#171B22', 0.8),
        },
      },
      rightPriceScale: {
        borderVisible: false,
        borderColor: 'transparent',
      },
      timeScale: {visible: false, borderVisible: false, shiftVisibleRangeOnNewBar: false},
      kineticScroll: {touch: true, mouse: true},
      handleScroll: {mouseWheel: true, pressedMouseMove: true},
      handleScale: {mouseWheel: true, pinch: true},
    });
    rsiChartRef.current = subChart;

    const rsiSeries = subChart.addSeries(LineSeries, {
      color: indicators.rsiColor || '#A78BFA',
      lineWidth: 2,
      priceLineVisible: false,
    });
    rsiSeriesRef.current = rsiSeries;

    const ro = new ResizeObserver((entries) => {
      const r = entries[0]?.contentRect;
      if (r && r.width > 40) {
        subChart.resize(Math.floor(r.width), Math.floor(r.height) || rsiPaneHeight);
      }
    });
    ro.observe(container);

    return () => {
      ro.disconnect();
      subChart.remove();
      rsiChartRef.current = null;
      rsiSeriesRef.current = null;
      rsiLevelsRef.current = [];
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showRsiPane]);

  // 7B. Update RSI styling/height/levels & data in place (never recreates chart!)
  useEffect(() => {
    const subChart = rsiChartRef.current;
    const rsiSeries = rsiSeriesRef.current;
    if (!showRsiPane || !subChart || !rsiSeries) return;

    subChart.applyOptions({
      height: rsiPaneHeight,
      layout: {
        background: {
          type: ColorType.Solid,
          color: settings.background || '#0F1115',
        },
        textColor: isLightBg ? '#334155' : '#8A93A5',
      },
      rightPriceScale: {
        borderVisible: false,
        borderColor: 'transparent',
      },
    });
    rsiSeries.applyOptions({color: indicators.rsiColor || '#A78BFA'} as never);

    for (const lv of rsiLevelsRef.current) {
      try {
        rsiSeries.removePriceLine(lv);
      } catch {
        // ignore
      }
    }
    rsiLevelsRef.current = [
      rsiSeries.createPriceLine({
        price: indicators.rsiOverbought ?? 70,
        color: 'rgba(242,54,69,0.45)',
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: true,
        title: '',
      }),
      rsiSeries.createPriceLine({
        price: indicators.rsiOversold ?? 30,
        color: 'rgba(8,153,129,0.45)',
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: true,
        title: '',
      }),
    ];

    const rsiData = computeRsiSeries(candles, indicators.rsiPeriod || 14);
    rsiSeries.setData(
      rsiData.map((d) => ({time: d.time as UTCTimestamp, value: d.value})) as never,
    );
    const mainRange = chartRef.current?.timeScale().getVisibleLogicalRange();
    if (mainRange) {
      try {
        subChart.timeScale().setVisibleLogicalRange(mainRange);
      } catch {
        // ignore
      }
    }
  }, [
    showRsiPane,
    candles,
    indicators.rsiPeriod,
    indicators.rsiColor,
    indicators.rsiOverbought,
    indicators.rsiOversold,
    settings.background,
    isLightBg,
    rsiPaneHeight,
  ]);

  // 8A. Mount/unmount Synchronized MACD Sub-Pane ONCE when toggled
  const showMacdPane = Boolean(
    indicators.macd &&
      indicators.macdVisible !== false &&
      isIndicatorVisibleOnTimeframe(indicators.timeframeVisibility?.macd, timeframe),
  );
  useEffect(() => {
    const container = macdContainerRef.current;
    if (!showMacdPane || !container) {
      if (macdChartRef.current) {
        macdChartRef.current.remove();
        macdChartRef.current = null;
        macdHistSeriesRef.current = null;
        macdLineSeriesRef.current = null;
        macdSigSeriesRef.current = null;
      }
      return;
    }

    const subChart = createChart(container, {
      width: Math.max(200, container.clientWidth),
      height: macdPaneHeight,
      layout: {
        background: {
          type: ColorType.Solid,
          color: settings.background || '#0F1115',
        },
        textColor: isLightBg ? '#334155' : '#8A93A5',
        fontSize: 10,
        fontFamily: 'JetBrains Mono, ui-monospace, monospace',
        attributionLogo: false,
      },
      grid: {
        vertLines: {visible: false},
        horzLines: {
          visible: settings.showGrid && settings.showHorizontalGrid !== false,
          color: hexToRgba(isLightBg ? '#94A3B8' : '#171B22', 0.8),
        },
      },
      rightPriceScale: {
        borderVisible: false,
        borderColor: 'transparent',
      },
      timeScale: {visible: false, borderVisible: false, shiftVisibleRangeOnNewBar: false},
      kineticScroll: {touch: true, mouse: true},
      handleScroll: {mouseWheel: true, pressedMouseMove: true},
      handleScale: {mouseWheel: true, pinch: true},
    });
    macdChartRef.current = subChart;

    macdHistSeriesRef.current = subChart.addSeries(HistogramSeries, {
      priceLineVisible: false,
      lastValueVisible: false,
    });
    macdLineSeriesRef.current = subChart.addSeries(LineSeries, {
      color: indicators.macdColor || '#2563EB',
      lineWidth: 2,
      priceLineVisible: false,
    });
    macdSigSeriesRef.current = subChart.addSeries(LineSeries, {
      color: indicators.macdSignalColor || '#F23645',
      lineWidth: 2,
      priceLineVisible: false,
    });

    const ro = new ResizeObserver((entries) => {
      const r = entries[0]?.contentRect;
      if (r && r.width > 40) {
        subChart.resize(Math.floor(r.width), Math.floor(r.height) || macdPaneHeight);
      }
    });
    ro.observe(container);

    return () => {
      ro.disconnect();
      subChart.remove();
      macdChartRef.current = null;
      macdHistSeriesRef.current = null;
      macdLineSeriesRef.current = null;
      macdSigSeriesRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showMacdPane]);

  // 8B. Update MACD styling/height & data in place (never recreates chart!)
  useEffect(() => {
    const subChart = macdChartRef.current;
    const histSeries = macdHistSeriesRef.current;
    const macdLine = macdLineSeriesRef.current;
    const sigLine = macdSigSeriesRef.current;
    if (!showMacdPane || !subChart || !histSeries || !macdLine || !sigLine) return;

    subChart.applyOptions({
      height: macdPaneHeight,
      layout: {
        background: {
          type: ColorType.Solid,
          color: settings.background || '#0F1115',
        },
        textColor: isLightBg ? '#334155' : '#8A93A5',
      },
      rightPriceScale: {
        borderVisible: false,
        borderColor: 'transparent',
      },
    });
    macdLine.applyOptions({color: indicators.macdColor || '#2563EB'} as never);
    sigLine.applyOptions({color: indicators.macdSignalColor || '#F23645'} as never);

    const macdComputed = computeMacdSeries(
      candles,
      indicators.macdFast ?? 12,
      indicators.macdSlow ?? 26,
      indicators.macdSignal ?? 9,
    );
    histSeries.setData(
      macdComputed.histogram.map((h) => ({
        time: h.time as UTCTimestamp,
        value: h.value,
        color: h.color,
      })) as never,
    );
    macdLine.setData(
      macdComputed.macd.map((m) => ({
        time: m.time as UTCTimestamp,
        value: m.value,
      })) as never,
    );
    sigLine.setData(
      macdComputed.signal.map((s) => ({
        time: s.time as UTCTimestamp,
        value: s.value,
      })) as never,
    );
    const mainRange = chartRef.current?.timeScale().getVisibleLogicalRange();
    if (mainRange) {
      try {
        subChart.timeScale().setVisibleLogicalRange(mainRange);
      } catch {
        // ignore
      }
    }
  }, [
    showMacdPane,
    candles,
    indicators.macdFast,
    indicators.macdSlow,
    indicators.macdSignal,
    indicators.macdColor,
    indicators.macdSignalColor,
    settings.background,
    isLightBg,
    macdPaneHeight,
  ]);

  // 9. Pine-faithful `Time zone (by Maga3)` full-height bgcolor bands (multi-instance)
  const tzBands = useMemo(
    () => computeTimeZoneBands(candles, indicators.timeZones, zone, timeframe),
    [candles, indicators.timeZones, zone, timeframe],
  );
  const tzBoxes = useMemo(
    () => computeTimeZoneBoxes(candles, indicators.timeZone),
    [candles, indicators.timeZone],
  );

  // Build interactive top-left Indicator Legend list (Eye + Gear + X)
  const legendIndicators = useMemo(() => {
    const list: Array<{
      key: EditableIndicatorKey;
      label: string;
      color: string;
      visible: boolean;
      onToggleVisible: () => void;
      onRemove: () => void;
    }> = [];

    for (const tzInst of indicators.timeZones ?? []) {
      if (!tzInst.enabled) continue;
      list.push({
        key: `tz_inst:${tzInst.id}`,
        label: `time zone (${tzInst.startTime}–${tzInst.endTime})`,
        color: tzInst.color || '#0000FF',
        visible: tzInst.visible !== false,
        onToggleVisible: () =>
          onChangeIndicators?.((p) => ({
            ...p,
            timeZones: (p.timeZones ?? []).map((item) =>
              item.id === tzInst.id
                ? {...item, visible: item.visible === false}
                : item,
            ),
          })),
        onRemove: () =>
          onChangeIndicators?.((p) => ({
            ...p,
            timeZones: (p.timeZones ?? []).filter(
              (item) => item.id !== tzInst.id,
            ),
          })),
      });
    }

    const tz = indicators.timeZone ?? DEFAULT_TIMEZONE_CONFIG;
    if (tz.enabled) {
      list.push({
        key: 'timeZone',
        label: `time zone (${tz.sessions.filter((s) => s.enabled).length} sesiones)`,
        color: '#3B82F6',
        visible: tz.visible !== false,
        onToggleVisible: () =>
          onChangeIndicators?.((p) => ({
            ...p,
            timeZone: {
              ...(p.timeZone ?? DEFAULT_TIMEZONE_CONFIG),
              visible: (p.timeZone?.visible ?? true) ? false : true,
            },
          })),
        onRemove: () =>
          onChangeIndicators?.((p) => ({
            ...p,
            timeZone: {
              ...(p.timeZone ?? DEFAULT_TIMEZONE_CONFIG),
              enabled: false,
            },
          })),
      });
    }
    if (indicators.ema20) {
      list.push({
        key: 'ema20',
        label: `EMA (${indicators.ema20Period})`,
        color: indicators.ema20Color,
        visible: indicators.ema20Visible !== false,
        onToggleVisible: () =>
          onChangeIndicators?.((p) => ({
            ...p,
            ema20Visible: p.ema20Visible === false,
          })),
        onRemove: () => onChangeIndicators?.((p) => ({...p, ema20: false})),
      });
    }
    if (indicators.ema50) {
      list.push({
        key: 'ema50',
        label: `EMA (${indicators.ema50Period})`,
        color: indicators.ema50Color,
        visible: indicators.ema50Visible !== false,
        onToggleVisible: () =>
          onChangeIndicators?.((p) => ({
            ...p,
            ema50Visible: p.ema50Visible === false,
          })),
        onRemove: () => onChangeIndicators?.((p) => ({...p, ema50: false})),
      });
    }
    for (const ex of indicators.extraEmas ?? []) {
      if (!ex.enabled) continue;
      list.push({
        key: `extra_ema:${ex.id}`,
        label: `EMA (${ex.period})`,
        color: ex.color,
        visible: ex.visible !== false,
        onToggleVisible: () =>
          onChangeIndicators?.((p) => ({
            ...p,
            extraEmas: (p.extraEmas ?? []).map((item) =>
              item.id === ex.id
                ? {...item, visible: item.visible === false}
                : item,
            ),
          })),
        onRemove: () =>
          onChangeIndicators?.((p) => ({
            ...p,
            extraEmas: (p.extraEmas ?? []).filter((item) => item.id !== ex.id),
          })),
      });
    }
    if (indicators.sma200) {
      list.push({
        key: 'sma200',
        label: `SMA (${indicators.sma200Period})`,
        color: indicators.sma200Color,
        visible: indicators.sma200Visible !== false,
        onToggleVisible: () =>
          onChangeIndicators?.((p) => ({
            ...p,
            sma200Visible: p.sma200Visible === false,
          })),
        onRemove: () => onChangeIndicators?.((p) => ({...p, sma200: false})),
      });
    }
    if (indicators.vwap) {
      list.push({
        key: 'vwap',
        label: `VWAP${indicators.vwapShowBands !== false ? ' ±σ' : ''}`,
        color: indicators.vwapColor,
        visible: indicators.vwapVisible !== false,
        onToggleVisible: () =>
          onChangeIndicators?.((p) => ({
            ...p,
            vwapVisible: p.vwapVisible === false,
          })),
        onRemove: () => onChangeIndicators?.((p) => ({...p, vwap: false})),
      });
    }
    if (indicators.bollinger) {
      list.push({
        key: 'bollinger',
        label: `BB (${indicators.bollingerPeriod ?? 20}, ${indicators.bollingerStdDev ?? 2})`,
        color: indicators.bollingerColor ?? '#60A5FA',
        visible: indicators.bollingerVisible !== false,
        onToggleVisible: () =>
          onChangeIndicators?.((p) => ({
            ...p,
            bollingerVisible: p.bollingerVisible === false,
          })),
        onRemove: () => onChangeIndicators?.((p) => ({...p, bollinger: false})),
      });
    }
    if (indicators.volume && indicators.volumeInLegend) {
      list.push({
        key: 'volume',
        label: 'Volume',
        color: settings.bullColor,
        visible: indicators.volumeVisible !== false,
        onToggleVisible: () =>
          onChangeIndicators?.((p) => ({
            ...p,
            volumeVisible: p.volumeVisible === false,
          })),
        onRemove: () =>
          onChangeIndicators?.((p) => ({
            ...p,
            volume: false,
            volumeInLegend: false,
          })),
      });
    }
    if (indicators.rsi) {
      list.push({
        key: 'rsi',
        label: `RSI (${indicators.rsiPeriod})`,
        color: indicators.rsiColor,
        visible: indicators.rsiVisible !== false,
        onToggleVisible: () =>
          onChangeIndicators?.((p) => ({
            ...p,
            rsiVisible: p.rsiVisible === false,
          })),
        onRemove: () => onChangeIndicators?.((p) => ({...p, rsi: false})),
      });
    }
    if (indicators.macd) {
      list.push({
        key: 'macd',
        label: `MACD (${indicators.macdFast ?? 12}, ${indicators.macdSlow ?? 26}, ${indicators.macdSignal ?? 9})`,
        color: indicators.macdColor ?? '#3B82F6',
        visible: indicators.macdVisible !== false,
        onToggleVisible: () =>
          onChangeIndicators?.((p) => ({
            ...p,
            macdVisible: p.macdVisible === false,
          })),
        onRemove: () => onChangeIndicators?.((p) => ({...p, macd: false})),
      });
    }
    return list;
  }, [indicators, onChangeIndicators, settings.bullColor]);

  // Drawing Canvas Pointer Handlers (supports both smooth drag AND crisp 2-tap placement on touch & desktop)
  const handleDrawPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activeTool === 'cursor' || drawingsLocked) return;
    e.preventDefault();
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const anchor = pixelToAnchor(x, y);
    if (!anchor) return;

    // Complete 2-tap placement if first anchor was already tapped
    if (drawInteractionRef.current?.awaitingSecondTap && draftDrawing) {
      const completed = sanitizeDrawing({
        ...draftDrawing,
        p2: anchor,
        extendLeft: false,
        extendRight: false,
      });
      if (completed) {
        onAddDrawing(completed);
        setSelectedDrawingId(completed.id);
      }
      setDraftDrawing(null);
      drawInteractionRef.current = null;
      lastBrushPixelRef.current = null;
      setChartNavigationLocked(false);
      onToolUsed?.();
      return;
    }

    if (activeTool === 'text') {
      setTextModalPoint(anchor);
      setTextInputVal('');
      return;
    }

    if (activeTool === 'hline' || activeTool === 'vline') {
      const next = sanitizeDrawing({
        id: `d_${Date.now()}`,
        type: activeTool,
        p1: anchor,
        p2: anchor,
        color: '#3B82F6',
        lineWidth: 2,
        lineStyle: 'solid',
        extendLeft: false,
        extendRight: false,
      });
      if (next) {
        onAddDrawing(next);
        setSelectedDrawingId(next.id);
      }
      onToolUsed?.();
      return;
    }

    if (activeTool === 'long_pos' || activeTool === 'short_pos') {
      const isLong = activeTool === 'long_pos';
      const step = Math.max(
        anchor.price * 0.008,
        Math.pow(10, -effectiveDecimals) * 10,
      );
      const next = sanitizeDrawing({
        id: `d_${Date.now()}`,
        type: activeTool,
        p1: anchor,
        p2: {
          idx: anchor.idx + 12,
          time: anchor.time + activeBarIntervalSec * 12 * 1000,
          logical: anchor.logical + 12,
          price: anchor.price,
        },
        tpPrice: Math.max(
          1e-8,
          isLong ? anchor.price + step * 2 : anchor.price - step * 2,
        ),
        slPrice: Math.max(
          1e-8,
          isLong ? anchor.price - step : anchor.price + step,
        ),
        color: '#3B82F6',
        lineWidth: 2,
        lineStyle: 'solid',
        extendLeft: false,
        extendRight: false,
      });
      if (next) {
        onAddDrawing(next);
        setSelectedDrawingId(next.id);
      }
      onToolUsed?.();
      return;
    }

    if (activeTool === 'marker') {
      const next = sanitizeDrawing({
        id: `d_${Date.now()}`,
        type: 'marker',
        p1: anchor,
        p2: anchor,
        color: '#089981',
        lineWidth: 2,
        lineStyle: 'solid',
      });
      if (next) {
        onAddDrawing(next);
        setSelectedDrawingId(next.id);
      }
      onToolUsed?.();
      return;
    }

    setChartNavigationLocked(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture unavailable
    }
    drawInteractionRef.current = {
      pointerId: e.pointerId,
      startX: x,
      startY: y,
      moved: false,
      awaitingSecondTap: false,
    };
    lastBrushPixelRef.current = {x, y};
    setDraftDrawing({
      id: `d_${Date.now()}`,
      type: activeTool,
      p1: anchor,
      p2: anchor,
      points: activeTool === 'brush' ? [anchor] : undefined,
      color: '#3B82F6',
      lineWidth: 2,
      lineStyle: 'solid',
      extendLeft: false,
      extendRight: false,
    });
  };

  const handleDrawPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draftDrawing) return;
    const st = drawInteractionRef.current;
    if (st && !st.awaitingSecondTap && st.pointerId !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    if (st && !st.moved && Math.hypot(x - st.startX, y - st.startY) > 6) {
      st.moved = true;
    }
    if (draftDrawing.type === 'brush' && lastBrushPixelRef.current) {
      if (
        Math.hypot(
          x - lastBrushPixelRef.current.x,
          y - lastBrushPixelRef.current.y,
        ) < 4
      ) {
        return;
      }
      lastBrushPixelRef.current = {x, y};
    }
    const anchor = pixelToAnchor(x, y);
    if (!anchor) return;
    setDraftDrawing((prev) => {
      if (!prev) return null;
      if (prev.type === 'brush') {
        const pts = prev.points ?? [prev.p1];
        if (pts.length >= 600) return prev;
        return {...prev, p2: anchor, points: [...pts, anchor]};
      }
      return {...prev, p2: anchor};
    });
  };

  const handleDrawPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draftDrawing) return;
    const st = drawInteractionRef.current;
    if (st && st.awaitingSecondTap) return;
    e.stopPropagation();
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }

    // For 2-point tools, if user tapped without dragging, stay in 2-tap mode for exact second anchor
    if (draftDrawing.type !== 'brush' && st && !st.moved) {
      st.awaitingSecondTap = true;
      return;
    }

    const clean = sanitizeDrawing(draftDrawing);
    if (clean) {
      onAddDrawing(clean);
      setSelectedDrawingId(clean.id);
    }
    setDraftDrawing(null);
    drawInteractionRef.current = null;
    lastBrushPixelRef.current = null;
    setChartNavigationLocked(false);
    onToolUsed?.();
  };

  const handleDrawPointerCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
    const st = drawInteractionRef.current;
    if (draftDrawing && st?.moved) {
      const clean = sanitizeDrawing(draftDrawing);
      if (clean) {
        onAddDrawing(clean);
        setSelectedDrawingId(clean.id);
        onToolUsed?.();
      }
    }
    setDraftDrawing(null);
    drawInteractionRef.current = null;
    lastBrushPixelRef.current = null;
    setChartNavigationLocked(false);
  };

  // Overlay SL/TP Dragging (works smoothly on both PC mouse & Mobile touch)
  const handleStartOverlayDrag = (
    e: React.PointerEvent<HTMLDivElement>,
    line: ActiveOverlayLine,
  ) => {
    if (!line.draggable || !onDragOverlayLine) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragOverlayRef.current = {line, currentPrice: line.price};
    setDraggingLinePrices((prev) => ({...prev, [line.id]: line.price}));
  };

  const handleMoveOverlayDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const active = dragOverlayRef.current;
    const container = mainContainerRef.current;
    const series = mainSeriesRef.current;
    if (!active || !container || !series) return;
    e.stopPropagation();
    const rect = container.getBoundingClientRect();
    const y = e.clientY - rect.top;
    const price = series.coordinateToPrice(y);
    if (price === null || !Number.isFinite(price) || price <= 0) return;
    const nextPrice = Number(price);
    active.currentPrice = nextPrice;
    setDraggingLinePrices((prev) => ({...prev, [active.line.id]: nextPrice}));
    onDragOverlayLine?.(active.line, nextPrice, false);
  };

  const handleEndOverlayDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const active = dragOverlayRef.current;
    if (!active) return;
    e.stopPropagation();
    dragOverlayRef.current = null;
    const finalPrice = active.currentPrice;
    setDraggingLinePrices((prev) => {
      const next = {...prev};
      delete next[active.line.id];
      return next;
    });
    onDragOverlayLine?.(active.line, finalPrice, true);
  };

  // Drawing anchor handle OR whole-body dragging (locks chart pan/zoom while dragging)
  const handleStartDrawingHandleDrag = (
    e: React.PointerEvent<SVGElement>,
    id: string,
    handle: 'p1' | 'p2' | 'tp' | 'sl' | 'move',
  ) => {
    const targetDrawing = drawings.find((d) => d.id === id);
    setSelectedDrawingId(id);
    if (!targetDrawing || drawingsLocked || targetDrawing.locked) {
      e.stopPropagation();
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    const container = mainContainerRef.current;
    const startAnchor = container
      ? pixelToAnchor(
          e.clientX - container.getBoundingClientRect().left,
          e.clientY - container.getBoundingClientRect().top,
        )
      : null;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    setChartNavigationLocked(true);
    dragDrawingHandleRef.current = {
      id,
      handle,
      startAnchor: startAnchor ?? undefined,
      originDrawing: targetDrawing,
      startClientX: e.clientX,
      startClientY: e.clientY,
      dragActivated: handle !== 'move',
    };
  };

  const handleMoveDrawingHandleDrag = (e: React.PointerEvent<SVGElement>) => {
    const active = dragDrawingHandleRef.current;
    const container = mainContainerRef.current;
    if (!active || !container || !onUpdateDrawing) return;
    e.preventDefault();
    e.stopPropagation();
    if (!active.dragActivated) {
      const dist = Math.hypot(
        e.clientX - (active.startClientX ?? e.clientX),
        e.clientY - (active.startClientY ?? e.clientY),
      );
      if (dist < 5) return;
      active.dragActivated = true;
    }
    const rect = container.getBoundingClientRect();
    const anchor = pixelToAnchor(e.clientX - rect.left, e.clientY - rect.top);
    if (!anchor) return;
    onUpdateDrawing(active.id, (prev) => {
      if (active.handle === 'move' && active.startAnchor && active.originDrawing) {
        const deltaTimeMs = anchor.time - active.startAnchor.time;
        const deltaIdx = anchor.idx - active.startAnchor.idx;
        const deltaLogical = anchor.logical - active.startAnchor.logical;
        const deltaPrice = anchor.price - active.startAnchor.price;
        return translateDrawing(
          active.originDrawing,
          deltaTimeMs,
          deltaIdx,
          deltaPrice,
          deltaLogical,
        );
      }
      if (active.handle === 'p1') return {...prev, p1: anchor};
      if (active.handle === 'p2') return {...prev, p2: anchor};
      if (active.handle === 'tp') return {...prev, tpPrice: anchor.price};
      return {...prev, slPrice: anchor.price};
    });
  };

  const handleEndDrawingHandleDrag = (e?: React.PointerEvent<SVGElement>) => {
    if (e) {
      e.stopPropagation();
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // ignore
      }
    }
    if (dragDrawingHandleRef.current) {
      dragDrawingHandleRef.current = null;
      setChartNavigationLocked(activeTool !== 'cursor' && !drawingsLocked);
    }
  };

  // Header OHLC readout candle
  const readoutCandle = hoverCandle ?? candles[candles.length - 1] ?? null;
  const readoutUp = readoutCandle
    ? readoutCandle.close >= readoutCandle.open
    : true;
  const readoutDelta = readoutCandle
    ? readoutCandle.close - readoutCandle.open
    : 0;
  const readoutPct =
    readoutCandle && readoutCandle.open > 0
      ? (readoutDelta / readoutCandle.open) * 100
      : 0;

  const selectedDrawing = useMemo(
    () => drawings.find((d) => d.id === selectedDrawingId) ?? null,
    [drawings, selectedDrawingId],
  );

  const visibleDrawings = useMemo(() => {
    if (drawingsHidden) return [];
    const list = draftDrawing ? [...drawings, draftDrawing] : drawings;
    return list
      .map((d) => sanitizeDrawing(d))
      .filter((d): d is ChartDrawing => d !== null);
  }, [drawings, draftDrawing, drawingsHidden]);

  const seriesReady = Boolean(chartRef.current && mainSeriesRef.current);

  return (
    <div
      className="w-full h-full flex flex-col relative select-none overflow-hidden"
      style={{backgroundColor: settings.background || '#121315'}}
    >
      {/* MAIN PRICE CHART STAGE */}
      <div
        className="flex-1 min-h-[180px] relative overflow-hidden"
        onMouseEnter={() => {
          if (navHideTimerRef.current) {
            window.clearTimeout(navHideTimerRef.current);
            navHideTimerRef.current = null;
          }
          setChartNavVisible(true);
        }}
        onMouseLeave={() => {
          if (navHideTimerRef.current) {
            window.clearTimeout(navHideTimerRef.current);
            navHideTimerRef.current = null;
          }
          setChartNavVisible(false);
        }}
        onPointerDown={(e) => {
          // Only desktop pointer reveals the desktop bottom nav; mobile relies on native pinch/pan and clean 1D-YTD strip
          if (e.pointerType !== 'touch') {
            revealChartNavTemporarily(2800);
          }
        }}
      >
        {/* Lightweight Charts Mount Node */}
        <div
          ref={mainContainerRef}
          className="w-full h-full"
          onPointerDown={() => {
            if (activeTool === 'cursor' && selectedDrawingId) {
              setSelectedDrawingId(null);
            }
          }}
        />

        {/* Subtle Centered Symbol Watermark */}
        {settings.showWatermark && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-[1] overflow-hidden">
            <div
              className="text-center select-none"
              style={{
                color: isLightBg
                  ? 'rgba(15, 23, 42, 0.05)'
                  : 'rgba(209, 212, 220, 0.045)',
              }}
            >
              <div className="font-mono text-3xl sm:text-5xl font-semibold tracking-tight">
                {pair}
              </div>
              <div className="font-mono text-[11px] sm:text-xs font-medium tracking-[0.2em] mt-1 opacity-75">
                {activeTfKey}
              </div>
            </div>
          </div>
        )}

        {/* SYNCHRONIZED SVG LAYER: Mega3 Time Zone Sessions + Anchored Drawings */}
        {seriesReady && (
          <svg
            width={chartSize.width}
            height={chartSize.height}
            className="absolute inset-0 z-[5] pointer-events-none overflow-hidden"
          >
            {sessionBreaks.map(t=>{const x=chartRef.current?.timeScale().timeToCoordinate(t);return x==null?null:<line key={t} x1={x} x2={x} y1={0} y2={chartSize.height-25} stroke={isLightBg?'#7C8390':'#687080'} strokeDasharray="4 5" opacity={.65}/>;})}
            {closureMarkers.map(t=>{const x=chartRef.current?.timeScale().timeToCoordinate(t.time),y=mainSeriesRef.current?.priceToCoordinate(t.price);return x==null||y==null?null:<g key={t.id}><circle cx={x} cy={y} r={4} fill={t.pnl>=0?'#089981':'#F23645'} stroke={isLightBg?'#fff':'#111'} strokeWidth={1.5}/><text x={Number(x)+7} y={Number(y)-5} fill={t.pnl>=0?'#089981':'#F23645'} fontSize={9}>Close</text></g>;})}
            {/* Pine-faithful `Time zone (by Maga3)` full-height bgcolor vertical bands */}
            {tzBands.map((band) => {
              const chart = chartRef.current;
              if (!chart) return null;
              const ts = chart.timeScale();
              const x1 = ts.timeToCoordinate(band.startSec as UTCTimestamp);
              const x2 = ts.timeToCoordinate(band.endSec as UTCTimestamp);
              if (x1 === null && x2 === null) return null;
              const curRange = ts.getVisibleLogicalRange();
              const spanBars = curRange
                ? Math.max(8, curRange.to - curRange.from)
                : 90;
              const plotWidth = Math.max(120, chartSize.width - 68);
              const barStepPx = Math.max(3, Math.min(48, plotWidth / spanBars));
              const halfBar = barStepPx / 2;

              let rectX: number;
              let rectW: number;
              if (band.isThinMarker) {
                const cx = x1 !== null ? Number(x1) : Number(x2);
                rectW = Math.max(4, Math.min(9, Math.round(barStepPx * 0.55)));
                rectX = cx - rectW / 2;
              } else {
                const leftCoord = Math.min(
                  x1 !== null ? Number(x1) : -30,
                  x2 !== null ? Number(x2) : plotWidth + 30,
                );
                const rightCoord = Math.max(
                  x1 !== null ? Number(x1) : -30,
                  x2 !== null ? Number(x2) : plotWidth + 30,
                );
                rectX = leftCoord - halfBar;
                rectW = Math.max(barStepPx, rightCoord - leftCoord + barStepPx);
              }
              if (rectX + rectW < -20 || rectX > chartSize.width) return null;
              const bandHeight = Math.max(0, chartSize.height - 26);

              return (
                <rect
                  key={band.key}
                  x={rectX}
                  y={0}
                  width={rectW}
                  height={bandHeight}
                  fill={hexToRgba(band.color, band.opacity)}
                />
              );
            })}
            {/* Legacy Time Zone Session Boxes */}
            {tzBoxes.map((box) => {
              const chart = chartRef.current;
              const series = mainSeriesRef.current;
              if (!chart || !series) return null;
              const x1 = chart
                .timeScale()
                .timeToCoordinate(box.startSec as UTCTimestamp);
              const x2 = chart
                .timeScale()
                .timeToCoordinate(box.endSec as UTCTimestamp);
              const yHigh = series.priceToCoordinate(box.high);
              const yLow = series.priceToCoordinate(box.low);
              if (x1 === null && x2 === null) return null;
              const left = Math.min(
                x1 !== null ? Number(x1) : -20,
                x2 !== null ? Number(x2) : chartSize.width + 20,
              );
              const right = Math.max(
                x1 !== null ? Number(x1) : -20,
                x2 !== null ? Number(x2) : chartSize.width + 20,
              );
              const width = Math.max(8, right - left + 6);
              if (right < -20 || left > chartSize.width + 20) return null;
              const top =
                yHigh !== null && yLow !== null
                  ? Math.min(Number(yHigh), Number(yLow))
                  : 0;
              const boxH =
                yHigh !== null && yLow !== null
                  ? Math.max(18, Math.abs(Number(yLow) - Number(yHigh)))
                  : chartSize.height;

              return (
                <g key={box.key}>
                  <rect
                    x={left - 3}
                    y={top}
                    width={width}
                    height={boxH}
                    fill={hexToRgba(box.session.color, box.session.opacity)}
                    stroke={hexToRgba(box.session.color, 0.55)}
                    strokeWidth={1}
                  />
                  {box.session.showHighLow && yHigh !== null && yLow !== null && (
                    <>
                      <line
                        x1={left - 3}
                        y1={Number(yHigh)}
                        x2={left - 3 + width}
                        y2={Number(yHigh)}
                        stroke={box.session.color}
                        strokeWidth={1}
                        strokeDasharray="4 3"
                      />
                      <line
                        x1={left - 3}
                        y1={Number(yLow)}
                        x2={left - 3 + width}
                        y2={Number(yLow)}
                        stroke={box.session.color}
                        strokeWidth={1}
                        strokeDasharray="4 3"
                      />
                    </>
                  )}
                  {box.session.showLabel && width >= 28 && (
                    <text
                      x={left + 4}
                      y={Math.max(14, top + 13)}
                      fill={box.session.color}
                      fontSize={10}
                      fontWeight={700}
                      fontFamily="JetBrains Mono, ui-monospace, monospace"
                    >
                      {box.session.name}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Price/Time-Anchored User Drawings (Viewport-Clipped, Crash-Proof, Mobile & Desktop) */}
            {visibleDrawings.map((d) => {
              const p1 = anchorToPixel(d.p1);
              const p2 = anchorToPixel(d.p2);
              if (!p1) return null;
              const stroke = d.color || '#3B82F6';
              const strokeWidth = d.lineWidth || 2;
              const dash = dashArrayForStyle(d.lineStyle);
              const isSelected = d.id === selectedDrawingId;
              const canDrag = !drawingsLocked && !d.locked;
              const hitR = compact ? 18 : 14;
              const viewW = chartSize.width;
              const viewH = chartSize.height;

              const bodyDragProps = {
                className: `pointer-events-auto touch-none ${
                  canDrag ? 'cursor-move' : 'cursor-pointer'
                }`,
                onPointerDown: (e: React.PointerEvent<SVGElement>) =>
                  handleStartDrawingHandleDrag(e, d.id, 'move'),
                onPointerMove: handleMoveDrawingHandleDrag,
                onPointerUp: handleEndDrawingHandleDrag,
                onPointerCancel: handleEndDrawingHandleDrag,
              };

              const renderHandle = (
                cx: number,
                cy: number,
                handle: 'p1' | 'p2' | 'tp' | 'sl',
                cursorCls = 'cursor-move',
                fillColor = '#FFFFFF',
                strokeColor = '#2563EB',
              ) => {
                if (
                  !Number.isFinite(cx) ||
                  !Number.isFinite(cy) ||
                  cx < -24 ||
                  cx > viewW + 24 ||
                  cy < -24 ||
                  cy > viewH + 24
                ) {
                  return null;
                }
                return (
                  <g key={`${d.id}-${handle}`}>
                    <circle
                      cx={cx}
                      cy={cy}
                      r={hitR}
                      fill="transparent"
                      className={`pointer-events-auto touch-none ${cursorCls}`}
                      onPointerDown={(e) =>
                        handleStartDrawingHandleDrag(e, d.id, handle)
                      }
                      onPointerMove={handleMoveDrawingHandleDrag}
                      onPointerUp={handleEndDrawingHandleDrag}
                      onPointerCancel={handleEndDrawingHandleDrag}
                    />
                    <circle
                      cx={cx}
                      cy={cy}
                      r={compact ? 6.5 : 5.5}
                      fill={fillColor}
                      stroke={strokeColor}
                      strokeWidth={2}
                      className="pointer-events-none"
                    />
                  </g>
                );
              };

              if (d.type === 'hline') {
                if (p1.y < -24 || p1.y > viewH + 24) return null;
                const hx = Math.max(60, Math.min(viewW - 100, p1.x));
                return (
                  <g key={d.id}>
                    <line
                      x1={0}
                      y1={p1.y}
                      x2={viewW}
                      y2={p1.y}
                      stroke="transparent"
                      strokeWidth={compact ? 24 : 18}
                      {...bodyDragProps}
                    />
                    <line
                      x1={0}
                      y1={p1.y}
                      x2={viewW}
                      y2={p1.y}
                      stroke={stroke}
                      strokeWidth={strokeWidth}
                      strokeDasharray={dash}
                      className="pointer-events-none"
                    />
                    {isSelected &&
                      renderHandle(hx, p1.y, 'p1', 'cursor-ns-resize')}
                  </g>
                );
              }

              if (d.type === 'vline') {
                if (p1.x < -24 || p1.x > viewW + 24) return null;
                const vy = Math.max(60, Math.min(viewH - 60, p1.y));
                return (
                  <g key={d.id}>
                    <line
                      x1={p1.x}
                      y1={0}
                      x2={p1.x}
                      y2={viewH}
                      stroke="transparent"
                      strokeWidth={compact ? 24 : 18}
                      {...bodyDragProps}
                    />
                    <line
                      x1={p1.x}
                      y1={0}
                      x2={p1.x}
                      y2={viewH}
                      stroke={stroke}
                      strokeWidth={strokeWidth}
                      strokeDasharray={dash}
                      className="pointer-events-none"
                    />
                    {isSelected &&
                      renderHandle(p1.x, vy, 'p1', 'cursor-ew-resize')}
                  </g>
                );
              }

              if (d.type === 'text') {
                if (
                  p1.x < -160 ||
                  p1.x > viewW + 160 ||
                  p1.y < -40 ||
                  p1.y > viewH + 40
                ) {
                  return null;
                }
                const label = d.text || 'Note';
                return (
                  <g key={d.id} {...bodyDragProps}>
                    <rect
                      x={p1.x - 4}
                      y={p1.y - 16}
                      width={Math.max(54, label.length * 7.5 + 14)}
                      height={22}
                      rx={5}
                      fill={isSelected ? '#2563EB' : 'rgba(18,19,21,0.88)'}
                      stroke={stroke}
                      strokeWidth={1}
                    />
                    <text
                      x={p1.x + 3}
                      y={p1.y - 1}
                      fill="#FFFFFF"
                      fontSize={11}
                      fontWeight={700}
                      fontFamily="Plus Jakarta Sans, sans-serif"
                      className="pointer-events-none"
                    >
                      {label}
                    </text>
                  </g>
                );
              }

              if (d.type === 'marker') {
                if (
                  p1.x < -30 ||
                  p1.x > viewW + 30 ||
                  p1.y < -30 ||
                  p1.y > viewH + 30
                ) {
                  return null;
                }
                return (
                  <g key={d.id} {...bodyDragProps}>
                    <circle
                      cx={p1.x}
                      cy={p1.y}
                      r={compact ? 16 : 12}
                      fill="transparent"
                    />
                    <circle
                      cx={p1.x}
                      cy={p1.y}
                      r={10}
                      fill={stroke}
                      fillOpacity={0.22}
                      stroke={stroke}
                      strokeWidth={isSelected ? 2 : 1.5}
                      className="pointer-events-none"
                    />
                    <path
                      d={`M ${p1.x} ${p1.y - 4.5} L ${p1.x + 4.2} ${p1.y + 3.5} L ${p1.x - 4.2} ${p1.y + 3.5} Z`}
                      fill={stroke}
                      className="pointer-events-none"
                    />
                  </g>
                );
              }

              if (d.type === 'brush') {
                const rawPts =
                  d.points && d.points.length > 0 ? d.points : [d.p1, d.p2];
                const screenPts = rawPts
                  .map((pt) => anchorToPixel(pt))
                  .filter((pt): pt is {x: number; y: number} => Boolean(pt));
                if (screenPts.length < 2) return null;
                const segments: string[] = [];
                for (let i = 1; i < screenPts.length; i++) {
                  const seg = clipLineToViewport(
                    screenPts[i - 1].x,
                    screenPts[i - 1].y,
                    screenPts[i].x,
                    screenPts[i].y,
                    viewW,
                    viewH,
                  );
                  if (seg) {
                    segments.push(
                      `M ${seg.x1.toFixed(1)} ${seg.y1.toFixed(1)} L ${seg.x2.toFixed(1)} ${seg.y2.toFixed(1)}`,
                    );
                  }
                }
                if (segments.length === 0) return null;
                const dPath = segments.join(' ');
                return (
                  <g key={d.id}>
                    <path
                      d={dPath}
                      fill="none"
                      stroke="transparent"
                      strokeWidth={compact ? 22 : 16}
                      {...bodyDragProps}
                    />
                    <path
                      d={dPath}
                      fill="none"
                      stroke={stroke}
                      strokeWidth={strokeWidth}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeDasharray={dash}
                      className="pointer-events-none"
                    />
                  </g>
                );
              }

              if (!p2) return null;

              if (d.type === 'trendline' || d.type === 'ray') {
                const clipped =
                  d.type === 'ray'
                    ? clipRayToViewport(p1.x, p1.y, p2.x, p2.y, viewW, viewH)
                    : clipLineToViewport(
                        p1.x,
                        p1.y,
                        p2.x,
                        p2.y,
                        viewW,
                        viewH,
                        24,
                        d.extendLeft === true,
                        d.extendRight === true,
                      );
                if (!clipped) return null;
                return (
                  <g key={d.id}>
                    <line
                      x1={clipped.x1}
                      y1={clipped.y1}
                      x2={clipped.x2}
                      y2={clipped.y2}
                      stroke="transparent"
                      strokeWidth={compact ? 22 : 14}
                      {...bodyDragProps}
                    />
                    <line
                      x1={clipped.x1}
                      y1={clipped.y1}
                      x2={clipped.x2}
                      y2={clipped.y2}
                      stroke={stroke}
                      strokeWidth={strokeWidth}
                      strokeDasharray={dash}
                      className="pointer-events-none"
                    />
                    {isSelected && (
                      <>
                        {renderHandle(p1.x, p1.y, 'p1')}
                        {renderHandle(p2.x, p2.y, 'p2')}
                      </>
                    )}
                  </g>
                );
              }

              if (d.type === 'rect' || d.type === 'channel') {
                const box = clipRectToViewport(
                  p1,
                  p2,
                  viewW,
                  viewH,
                  24,
                  d.extendLeft === true,
                  d.extendRight === true,
                );
                if (!box) return null;
                const midY = box.y + box.height / 2;
                return (
                  <g key={d.id}>
                    <rect
                      x={box.x}
                      y={box.y}
                      width={box.width}
                      height={box.height}
                      fill={hexToRgba(stroke, d.type === 'channel' ? 0.11 : 0.14)}
                      stroke={stroke}
                      strokeWidth={strokeWidth}
                      strokeDasharray={dash}
                      {...bodyDragProps}
                    />
                    {d.type === 'channel' && (
                      <line
                        x1={box.x}
                        y1={midY}
                        x2={box.x + box.width}
                        y2={midY}
                        stroke={stroke}
                        strokeWidth={1}
                        strokeDasharray="4 4"
                        opacity={0.75}
                        className="pointer-events-none"
                      />
                    )}
                    {isSelected && (
                      <>
                        {renderHandle(p1.x, p1.y, 'p1')}
                        {renderHandle(p2.x, p2.y, 'p2')}
                      </>
                    )}
                  </g>
                );
              }

              if (d.type === 'fib') {
                const levels = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
                const box = clipRectToViewport(
                  p1,
                  p2,
                  viewW,
                  viewH,
                  24,
                  d.extendLeft === true,
                  d.extendRight === true,
                );
                if (!box) return null;
                const xStart = box.x;
                const xEnd = box.x + box.width;
                const labelX = Math.max(4, Math.min(viewW - 110, xStart + 4));
                return (
                  <g key={d.id}>
                    <rect
                      x={xStart}
                      y={box.y}
                      width={box.width}
                      height={box.height}
                      fill="transparent"
                      {...bodyDragProps}
                    />
                    {levels.map((lvl) => {
                      const y = p1.y + (p2.y - p1.y) * lvl;
                      if (!Number.isFinite(y) || y < -24 || y > viewH + 24) {
                        return null;
                      }
                      const lvlPrice =
                        d.p1.price + (d.p2.price - d.p1.price) * lvl;
                      return (
                        <g key={lvl} className="pointer-events-none">
                          <line
                            x1={xStart}
                            y1={y}
                            x2={xEnd}
                            y2={y}
                            stroke={
                              lvl === 0.618 || lvl === 0.5 ? '#2563EB' : stroke
                            }
                            strokeWidth={lvl === 0.618 ? 1.6 : 1}
                            strokeDasharray={
                              lvl === 0 || lvl === 1 ? undefined : '4 3'
                            }
                          />
                          {box.width >= 24 && (
                            <text
                              x={labelX}
                              y={y - 3}
                              fill={stroke}
                              fontSize={10}
                              fontFamily="JetBrains Mono, ui-monospace, monospace"
                            >
                              {lvl.toFixed(3)} (
                              {formatTradePrice(
                                isFiniteNumber(lvlPrice) ? lvlPrice : d.p1.price,
                                effectiveDecimals,
                              )}
                              )
                            </text>
                          )}
                        </g>
                      );
                    })}
                    {isSelected && (
                      <>
                        {renderHandle(p1.x, p1.y, 'p1')}
                        {renderHandle(p2.x, p2.y, 'p2')}
                      </>
                    )}
                  </g>
                );
              }

              if (d.type === 'ruler') {
                const box = clipRectToViewport(p1, p2, viewW, viewH);
                if (!box) return null;
                const {priceDiff, pctDiff, isUp} = computeRulerMetrics(
                  d.p1.price,
                  d.p2.price,
                );
                const pillX = Math.max(
                  4,
                  Math.min(viewW - 132, box.x + box.width / 2 - 64),
                );
                const pillY = Math.max(
                  4,
                  Math.min(viewH - 28, box.y + box.height + 6),
                );
                return (
                  <g key={d.id}>
                    <rect
                      x={box.x}
                      y={box.y}
                      width={box.width}
                      height={box.height}
                      fill={
                        isUp
                          ? 'rgba(16,185,129,0.16)'
                          : 'rgba(244,63,94,0.16)'
                      }
                      stroke={isUp ? '#10B981' : '#F43F5E'}
                      strokeWidth={1.2}
                      {...bodyDragProps}
                    />
                    <rect
                      x={pillX}
                      y={pillY}
                      width={128}
                      height={22}
                      rx={6}
                      fill={isUp ? '#10B981' : '#F43F5E'}
                      className="pointer-events-none"
                    />
                    <text
                      x={pillX + 64}
                      y={pillY + 14}
                      textAnchor="middle"
                      fill="#FFFFFF"
                      fontSize={10.5}
                      fontWeight={700}
                      fontFamily="JetBrains Mono, ui-monospace, monospace"
                      className="pointer-events-none"
                    >
                      {priceDiff >= 0 ? '+' : ''}
                      {formatTradePrice(priceDiff, effectiveDecimals)} (
                      {pctDiff >= 0 ? '+' : ''}
                      {pctDiff.toFixed(2)}%)
                    </text>
                    {isSelected && (
                      <>
                        {renderHandle(p1.x, p1.y, 'p1')}
                        {renderHandle(p2.x, p2.y, 'p2')}
                      </>
                    )}
                  </g>
                );
              }

              if (d.type === 'long_pos' || d.type === 'short_pos') {
                const series = mainSeriesRef.current;
                if (!series) return null;
                const tpPriceVal =
                  isFiniteNumber(d.tpPrice) && d.tpPrice > 0
                    ? d.tpPrice
                    : d.p1.price;
                const slPriceVal =
                  isFiniteNumber(d.slPrice) && d.slPrice > 0
                    ? d.slPrice
                    : d.p1.price;
                const tpYRaw = series.priceToCoordinate(tpPriceVal);
                const slYRaw = series.priceToCoordinate(slPriceVal);
                if (
                  tpYRaw === null ||
                  slYRaw === null ||
                  !Number.isFinite(tpYRaw) ||
                  !Number.isFinite(slYRaw)
                ) {
                  return null;
                }
                const tpY = Number(tpYRaw);
                const slY = Number(slYRaw);

                const profitBox = clipRectToViewport(
                  {x: p1.x, y: p1.y},
                  {x: p2.x, y: tpY},
                  viewW,
                  viewH,
                  24,
                  d.extendLeft === true,
                  d.extendRight === true,
                );
                const riskBox = clipRectToViewport(
                  {x: p1.x, y: p1.y},
                  {x: p2.x, y: slY},
                  viewW,
                  viewH,
                  24,
                  d.extendLeft === true,
                  d.extendRight === true,
                );
                if (!profitBox && !riskBox) return null;

                const refBox = profitBox ?? riskBox!;
                const {rr, estProfit, estLoss} = computePositionMetrics(
                  d.p1.price,
                  tpPriceVal,
                  slPriceVal,
                  orderNotionalUsd,
                );
                const handleMidX = (p1.x + p2.x) / 2;

                return (
                  <g key={d.id}>
                    {/* Profit zone */}
                    {profitBox && (
                      <rect
                        x={profitBox.x}
                        y={profitBox.y}
                        width={profitBox.width}
                        height={profitBox.height}
                        fill="rgba(16, 185, 129, 0.22)"
                        stroke="#10B981"
                        strokeWidth={1}
                        {...bodyDragProps}
                      />
                    )}
                    {/* Risk zone */}
                    {riskBox && (
                      <rect
                        x={riskBox.x}
                        y={riskBox.y}
                        width={riskBox.width}
                        height={riskBox.height}
                        fill="rgba(244, 63, 94, 0.22)"
                        stroke="#F43F5E"
                        strokeWidth={1}
                        {...bodyDragProps}
                      />
                    )}
                    {/* Entry midline */}
                    {p1.y >= -24 && p1.y <= viewH + 24 && (
                      <line
                        x1={refBox.x}
                        y1={p1.y}
                        x2={refBox.x + refBox.width}
                        y2={p1.y}
                        stroke="#E2E8F0"
                        strokeWidth={1.2}
                        className="pointer-events-none"
                      />
                    )}
                    {profitBox && profitBox.width >= 48 && (
                      <text
                        x={profitBox.x + 6}
                        y={profitBox.y + 14}
                        fill="#34D399"
                        fontSize={10}
                        fontWeight={700}
                        fontFamily="JetBrains Mono, ui-monospace, monospace"
                        className="pointer-events-none"
                      >
                        TP +${estProfit.toFixed(2)} · R:R {rr.toFixed(2)}
                      </text>
                    )}
                    {riskBox && riskBox.width >= 48 && (
                      <text
                        x={riskBox.x + 6}
                        y={riskBox.y + riskBox.height - 5}
                        fill="#FB7185"
                        fontSize={10}
                        fontWeight={700}
                        fontFamily="JetBrains Mono, ui-monospace, monospace"
                        className="pointer-events-none"
                      >
                        SL -${estLoss.toFixed(2)}
                      </text>
                    )}
                    {isSelected && (
                      <>
                        {renderHandle(
                          handleMidX,
                          tpY,
                          'tp',
                          'cursor-ns-resize',
                          '#10B981',
                          '#FFFFFF',
                        )}
                        {renderHandle(
                          handleMidX,
                          slY,
                          'sl',
                          'cursor-ns-resize',
                          '#F43F5E',
                          '#FFFFFF',
                        )}
                        {renderHandle(
                          p1.x,
                          p1.y,
                          'p1',
                          'cursor-move',
                          '#FFFFFF',
                          '#2563EB',
                        )}
                        {renderHandle(
                          p2.x,
                          p1.y,
                          'p2',
                          'cursor-ew-resize',
                          '#2563EB',
                          '#FFFFFF',
                        )}
                      </>
                    )}
                  </g>
                );
              }

              return null;
            })}
          </svg>
        )}

        {/* DRAWING CAPTURE LAYER (Only active when a drawing tool is selected — touch-none blocks browser scroll hijack) */}
        {activeTool !== 'cursor' && !drawingsLocked && (
          <div
            onPointerDown={handleDrawPointerDown}
            onPointerMove={handleDrawPointerMove}
            onPointerUp={handleDrawPointerUp}
            onPointerCancel={handleDrawPointerCancel}
            className="absolute inset-0 z-[15] cursor-crosshair touch-none"
            title="Tap or drag to draw on the chart"
          />
        )}

        {/* INTERACTIVE DRAGGABLE ENTRY / SL / TP POSITION LINES */}
        {seriesReady && settings.showOrderLines && (
          <div className="pointer-events-none absolute inset-0 z-[12] overflow-hidden">
            {overlayLines.map((line) => {
              const series = mainSeriesRef.current;
              if (!series) return null;
              const effectivePrice = draggingLinePrices[line.id] ?? line.price;
              const yRaw = series.priceToCoordinate(effectivePrice);
              if (yRaw === null || !Number.isFinite(yRaw)) return null;
              const y = Number(yRaw);
              if (y < 6 || y > chartSize.height - 26) return null;

              const isEntry = line.kind === 'entry';
              const isTp = line.kind === 'tp' || line.kind === 'draft-tp';
              const isSl = line.kind === 'sl' || line.kind === 'draft-sl';
              const isBuy = line.side === 'buy';

              // Live USD calculation while dragging
              let livePnl = line.pnlUsd;
              if (
                draggingLinePrices[line.id] !== undefined &&
                line.entryPrice &&
                line.quantity
              ) {
                const diff = isBuy
                  ? effectivePrice - line.entryPrice
                  : line.entryPrice - effectivePrice;
                livePnl = diff * line.quantity;
              }

              const lineColor = isTp
                ? '#089981'
                : isSl
                  ? '#F23645'
                  : isBuy
                    ? '#089981'
                    : '#F23645';

              // MINIMALIST DARK STYLE (Desktop & Mobile 1:1): matte charcoal badges + clean dotted TP/SL lines
              if (useMinimalStyle) {
                if (isEntry) {
                  const isNeg = (livePnl ?? 0) < 0;
                  const borderHex = isNeg ? '#F23645' : '#089981';
                  const dividerCls = isNeg
                    ? 'border-[#F23645]/60'
                    : 'border-[#089981]/60';
                  const qtyPrefix = isBuy ? '+' : '-';
                  const cleanQty = line.qtyLabel
                    ? line.qtyLabel.replace(/^[+-]/, '')
                    : line.quantity != null
                      ? Number(line.quantity).toFixed(
                          Number(line.quantity) < 1 ? 2 : 1,
                        )
                      : '1.0';
                  const pnlColorCls = isNeg
                    ? 'text-[#F23645]'
                    : 'text-[#22C55E]';

                  return (
                    <div
                      key={line.id}
                      style={{top: `${Math.round(y)}px`}}
                      className="absolute left-0 right-16 -translate-y-1/2 flex items-center"
                    >
                      <div
                        className={compact ? 'w-2.5 h-0 border-t shrink-0' : 'w-[21%] h-0 border-t shrink-0'}
                        style={{borderColor: borderHex}}
                      />
                      <div
                        onPointerDown={(e) => handleStartOverlayDrag(e, line)}
                        onPointerMove={handleMoveOverlayDrag}
                        onPointerUp={handleEndOverlayDrag}
                        style={{borderColor: borderHex}}
                        className="pointer-events-auto inline-flex items-stretch h-[26px] rounded-[5px] bg-[#121214]/95 border overflow-hidden shadow-[0_6px_18px_rgba(0,0,0,0.75)] select-none touch-none font-mono text-[11px] shrink-0"
                      >
                        <div className="px-2 flex items-center text-white font-semibold tabular-nums whitespace-nowrap">
                          {qtyPrefix}
                          {cleanQty} @{' '}
                          {formatTradePrice(effectivePrice, effectiveDecimals)}
                        </div>
                        {livePnl !== undefined && (
                          <div
                            className={`px-2 flex items-center border-l ${dividerCls} font-bold tabular-nums whitespace-nowrap ${pnlColorCls}`}
                          >
                            UP&amp;L {formatUsdSigned(livePnl)}
                          </div>
                        )}
                        {onBreakEvenOverlayLine && (
                          <button
                            type="button"
                            onPointerDown={(e) => e.stopPropagation()}
                            onClick={(e) => {
                              e.stopPropagation();
                              onBreakEvenOverlayLine(line);
                            }}
                            title="Move SL to Break-Even"
                            className={`px-2 flex items-center border-l ${dividerCls} text-white hover:bg-white/10 font-semibold cursor-pointer`}
                          >
                            B/E
                          </button>
                        )}
                        {line.dismissible && onDismissOverlayLine && (
                          <button
                            type="button"
                            onPointerDown={(e) => e.stopPropagation()}
                            onClick={(e) => {
                              e.stopPropagation();
                              onDismissOverlayLine(line);
                            }}
                            title="Close position"
                            className={`w-[24px] flex items-center justify-center border-l ${dividerCls} text-white/90 hover:bg-white/10 cursor-pointer`}
                          >
                            <X className="w-3 h-3" strokeWidth={2.2} />
                          </button>
                        )}
                      </div>
                      <div
                        className="flex-1 h-0 border-t"
                        style={{borderColor: borderHex}}
                      />
                    </div>
                  );
                }

                // TP & SL floating mobile badges (dotted line + split semantic tag)
                const distVal =
                  line.entryPrice != null
                    ? Math.abs(effectivePrice - line.entryPrice).toFixed(
                        Math.min(2, effectiveDecimals),
                      )
                    : line.qtyLabel || '';
                const borderHex = isTp ? '#58B978' : '#F24B59';

                return (
                  <div
                    key={line.id}
                    style={{top: `${Math.round(y)}px`}}
                    className="absolute left-0 right-16 -translate-y-1/2 flex items-center"
                  >
                    <div
                      className="flex-1 h-0 border-t-[1.5px]"
                      style={{
                        borderColor: borderHex,
                        borderStyle: 'dotted',
                      }}
                    />
                    <div
                      onPointerDown={(e) => handleStartOverlayDrag(e, line)}
                      onPointerMove={handleMoveOverlayDrag}
                      onPointerUp={handleEndOverlayDrag}
                      style={{borderColor: borderHex}}
                      className={`pointer-events-auto inline-flex items-stretch h-[25px] rounded-[5px] border overflow-hidden shadow-[0_6px_18px_rgba(0,0,0,0.75)] select-none touch-none font-mono text-[11px] font-bold shrink-0 ${
                        line.draggable ? 'cursor-ns-resize' : 'cursor-default'
                      }`}
                    >
                      <div
                        className={`inline-flex items-center px-2 tabular-nums ${
                          isTp
                            ? 'bg-[#6BC883] text-[#051B0B]'
                            : 'bg-[#F24B59] text-white'
                        }`}
                      >
                        {settings.showSlTpUsdTags !== false &&
                        livePnl !== undefined
                          ? formatUsdSigned(livePnl)
                          : formatTradePrice(effectivePrice, effectiveDecimals)}
                      </div>
                      {distVal && (
                        <div
                          className={`px-2 flex items-center tabular-nums font-semibold ${
                            isTp
                              ? 'bg-[#0B1611] text-[#6BC883]'
                              : 'bg-[#170B0E] text-[#F24B59]'
                          }`}
                        >
                          {distVal}
                        </div>
                      )}
                      {line.dismissible && onDismissOverlayLine && (
                        <button
                          type="button"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            onDismissOverlayLine(line);
                          }}
                          title="Remove level"
                          className={`w-[24px] flex items-center justify-center border-l cursor-pointer ${
                            isTp
                              ? 'bg-[#0B1611] border-[#58B978]/50 text-[#D1D5DB] hover:text-white'
                              : 'bg-[#170B0E] border-[#F24B59]/50 text-[#F24B59] hover:text-white'
                          }`}
                        >
                          {isTp ? (
                            <X className="w-3 h-3" strokeWidth={2.2} />
                          ) : (
                            <ChevronDown className="w-3 h-3" strokeWidth={2.2} />
                          )}
                        </button>
                      )}
                    </div>
                    <div
                      className={compact ? 'w-3 h-0 border-t-[1.5px] shrink-0' : 'w-[14%] h-0 border-t-[1.5px] shrink-0'}
                      style={{
                        borderColor: borderHex,
                        borderStyle: 'dotted',
                      }}
                    />
                  </div>
                );
              }

              // DESKTOP PRO STYLE: Private Bank Light Mode (pure white + crisp 1px semantic borders) or Dark Mode
              const badgeColor = isLightBg
                ? isTp
                  ? 'bg-[#F0FDFA] text-[#0D9488] border-r border-[#99F6E4]'
                  : isSl
                    ? 'bg-[#FEF2F2] text-[#EF4444] border-r border-[#FECACA]'
                    : isBuy
                      ? 'bg-[#F1F5F9] text-[#0A1628] border-r border-[#CBD5E1]'
                      : 'bg-[#F1F5F9] text-[#0A1628] border-r border-[#CBD5E1]'
                : isTp
                  ? 'bg-[#089981] text-white'
                  : isSl
                    ? 'bg-[#F23645] text-white'
                    : isBuy
                      ? 'bg-[#089981] text-white'
                      : 'bg-[#F23645] text-white';
              const capsuleBorder = isLightBg
                ? isTp
                  ? 'border-[#0D9488]'
                  : isSl
                    ? 'border-[#EF4444]'
                    : 'border-[#334155]'
                : isTp
                  ? 'border-[#089981]/80'
                  : isSl
                    ? 'border-[#F23645]/80'
                    : isBuy
                      ? 'border-[#089981]/80'
                      : 'border-[#F23645]/80';
              const badgeText = isTp
                ? 'TP'
                : isSl
                  ? 'SL'
                  : isBuy
                    ? 'Long'
                    : 'Short';
              const pnlTextClass = isLightBg
                ? (livePnl ?? 0) >= 0
                  ? 'text-[#0D9488]'
                  : 'text-[#EF4444]'
                : (livePnl ?? 0) >= 0
                  ? 'text-[#26A69A]'
                  : 'text-[#F23645]';
              const priceTextClass = isLightBg
                ? isTp
                  ? 'text-[#0D9488]'
                  : isSl
                    ? 'text-[#EF4444]'
                    : 'text-[#0A1628]'
                : isTp
                  ? 'text-[#26A69A]'
                  : isSl
                    ? 'text-[#F23645]'
                    : 'text-[#E2E8F0]';
              const lightLineColor = isTp
                ? '#0D9488'
                : isSl
                  ? '#EF4444'
                  : isBuy
                    ? '#0D9488'
                    : '#EF4444';

              return (
                <div
                  key={line.id}
                  style={{top: `${Math.round(y)}px`}}
                  className="absolute left-0 right-[68px] -translate-y-1/2 flex items-center"
                >
                  {/* Full-width horizontal level line */}
                  <div
                    className="flex-1 h-0 border-t"
                    style={{
                      borderColor: isLightBg ? lightLineColor : lineColor,
                      borderStyle: isEntry ? 'solid' : 'dashed',
                      opacity: isEntry ? 0.92 : 0.78,
                    }}
                  />

                  {/* Segmented Private Bank Light / Dark Capsule */}
                  <div
                    onPointerDown={(e) => handleStartOverlayDrag(e, line)}
                    onPointerMove={handleMoveOverlayDrag}
                    onPointerUp={handleEndOverlayDrag}
                    className={`pointer-events-auto inline-flex items-stretch h-[24px] rounded-[5px] overflow-hidden border ${capsuleBorder} ${
                      isLightBg
                        ? 'bg-white text-[#0A1628] shadow-[0_4px_12px_rgba(10,22,40,0.08)]'
                        : 'bg-[#13161B]/95 shadow-[0_6px_18px_rgba(0,0,0,0.45)]'
                    } font-mono text-[11px] select-none touch-none ${
                      line.draggable ? 'cursor-ns-resize' : 'cursor-default'
                    }`}
                    title={
                      line.draggable
                        ? 'Drag vertically to adjust level live'
                        : line.label
                    }
                  >
                    {/* Label badge (TP / Long / Short / SL) */}
                    <span
                      className={`px-2 flex items-center font-bold tracking-tight ${badgeColor}`}
                    >
                      {badgeText}
                    </span>

                    {/* Quantity + Projected/Live USD P&L */}
                    <span
                      className={`px-2 flex items-center gap-1.5 tabular-nums border-r ${
                        isLightBg
                          ? 'bg-white text-[#0A1628] border-[#E2E8F0]'
                          : 'bg-[#13161B] text-[#E2E8F0] border-[#1E222B]'
                      }`}
                    >
                      {line.qtyLabel && (
                        <span
                          className={`font-semibold ${
                            isLightBg ? 'text-[#0A1628]' : 'text-[#CBD5E1]'
                          }`}
                        >
                          {line.qtyLabel}
                        </span>
                      )}
                      {settings.showSlTpUsdTags !== false &&
                        livePnl !== undefined && (
                          <>
                            {line.qtyLabel && (
                              <span
                                className={
                                  isLightBg ? 'text-[#CBD5E1]' : 'text-[#4B5563]'
                                }
                              >
                                ·
                              </span>
                            )}
                            <span className={`font-bold ${pnlTextClass}`}>
                              {formatUsdSigned(livePnl)}
                            </span>
                          </>
                        )}
                    </span>

                    {/* Exact Price cell (for TP / SL) */}
                    {!isEntry && (
                      <span
                        className={`px-2 flex items-center font-semibold tabular-nums border-r ${
                          isLightBg
                            ? 'bg-[#F8FAFC] border-[#E2E8F0]'
                            : 'bg-[#0F1115] border-[#1E222B]'
                        } ${priceTextClass}`}
                      >
                        {formatTradePrice(effectivePrice, effectiveDecimals)}
                      </span>
                    )}

                    {/* Break-Even quick button on Entry capsule */}
                    {isEntry && onBreakEvenOverlayLine && (
                      <button
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          onBreakEvenOverlayLine(line);
                        }}
                        title="Move Stop Loss to Break-Even (entry price)"
                        className={`px-1.5 flex items-center justify-center border-r text-[10px] font-bold transition-colors cursor-pointer ${
                          isLightBg
                            ? 'bg-[#F8FAFC] hover:bg-[#0070F3] text-[#334155] hover:text-white border-[#E2E8F0]'
                            : 'bg-[#181C23] hover:bg-[#2563EB] text-[#94A3B8] hover:text-white border-[#1E222B]'
                        }`}
                      >
                        B/E
                      </button>
                    )}

                    {/* Quick Close / Remove X */}
                    {line.dismissible && onDismissOverlayLine && (
                      <button
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          onDismissOverlayLine(line);
                        }}
                        title={
                          isEntry
                            ? 'Close position'
                            : 'Remove this level'
                        }
                        className={`w-[24px] flex items-center justify-center transition-colors cursor-pointer ${
                          isLightBg
                            ? 'bg-white hover:bg-[#EF4444] text-[#64748B] hover:text-white'
                            : 'bg-[#13161B] hover:bg-[#F23645] text-[#8A93A5] hover:text-white'
                        }`}
                      >
                        <X className="w-3 h-3" strokeWidth={1.8} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* TOP-LEFT STATUS LINE: Clean TradingView Pro Legend (hidden on minimalist desktop & mobile) */}
        {!useMinimalStyle && (
        <div className="pointer-events-none absolute top-2 left-3 z-[18] flex flex-col gap-1 max-w-[calc(100%-96px)]">
          {(settings.showSymbolTitle || settings.showOhlcValues) && (
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11.5px] leading-tight">
              {settings.showSymbolTitle && (
                <div className="inline-flex items-center gap-1.5">
                  <span
                    className={`font-semibold tracking-tight ${
                      isLightBg ? 'text-slate-900' : 'text-[#D1D4DC]'
                    }`}
                  >
                    {pair} · {activeTfKey}
                  </span>
                  {settings.showMarketStatus !== false && (
                    <>
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          !marketOpen ? 'bg-[#F23645]' : 'bg-[#089981]'
                        }`}
                        title={
                          !marketOpen
                            ? sessionLabel || 'Market closed'
                            : dataStatus === 'replay'
                              ? 'Historical replay'
                              : 'Live status'
                        }
                      />
                      {(!marketOpen || dataStatus === 'replay') && (
                        <span className="text-[10px] font-medium text-[#C39A52]">
                          {!marketOpen ? sessionLabel || 'Market closed' : 'REPLAY'}
                        </span>
                      )}
                    </>
                  )}
                </div>
              )}
              {settings.showOhlcValues && readoutCandle && (
                <div className="inline-flex items-center gap-2 font-mono tabular-nums text-[11px]">
                  <span className="text-[#787B86]">
                    O
                    <span
                      className="ml-0.5 font-medium"
                      style={{
                        color: readoutUp
                          ? settings.bullColor
                          : settings.bearColor,
                      }}
                    >
                      {formatTradePrice(readoutCandle.open, effectiveDecimals)}
                    </span>
                  </span>
                  <span className="text-[#787B86]">
                    H
                    <span
                      className="ml-0.5 font-medium"
                      style={{
                        color: readoutUp
                          ? settings.bullColor
                          : settings.bearColor,
                      }}
                    >
                      {formatTradePrice(readoutCandle.high, effectiveDecimals)}
                    </span>
                  </span>
                  <span className="text-[#787B86]">
                    L
                    <span
                      className="ml-0.5 font-medium"
                      style={{
                        color: readoutUp
                          ? settings.bullColor
                          : settings.bearColor,
                      }}
                    >
                      {formatTradePrice(readoutCandle.low, effectiveDecimals)}
                    </span>
                  </span>
                  <span className="text-[#787B86]">
                    C
                    <span
                      className="ml-0.5 font-medium"
                      style={{
                        color: readoutUp
                          ? settings.bullColor
                          : settings.bearColor,
                      }}
                    >
                      {formatTradePrice(readoutCandle.close, effectiveDecimals)}
                    </span>
                  </span>
                  {settings.showBarChange && (
                    <span
                      className="font-semibold"
                      style={{
                        color: readoutUp
                          ? settings.bullColor
                          : settings.bearColor,
                      }}
                    >
                      {readoutDelta >= 0 ? '+' : ''}
                      {readoutPct.toFixed(2)}%
                    </span>
                  )}
                </div>
              )}
            </div>
          )}

          {settings.showVolumeReadout&&readoutCandle&&<span className="will-chart-volume-readout" style={{color:isLightBg?'#334155':'#a2a9b4'}}>Vol. {readoutCandle.volume.toLocaleString('en-US',{maximumFractionDigits:2})}</span>}
          {settings.showQuickOrderBox&&quoteActions&&<div className="will-chart-quotes pointer-events-auto">
            <button type="button" title="Preparar venta en WILL" onClick={()=>quoteActions.onSelect('sell')}><small>VENDER · EST.</small><b>{formatTradePrice(quoteActions.bid,effectiveDecimals)}</b></button>
            <button type="button" title="Preparar compra en WILL" onClick={()=>quoteActions.onSelect('buy')}><small>COMPRAR · EST.</small><b>{formatTradePrice(quoteActions.ask,effectiveDecimals)}</b></button>
          </div>}
          {/* Interactive Active Indicator Legend — TradingView Pro layout (Eye + Gear + X + Collapse) */}
          {settings.showIndicatorLegend !== false && legendIndicators.length > 0 && (
            <div
              data-testid="will-indicator-legend"
              className={`pointer-events-auto flex flex-col items-start gap-0.5 ${
                compact ? 'mt-1' : 'mt-[58px] ml-[46px]'
              }`}
            >
              {!legendCollapsed &&
                legendIndicators.map((ind) => (
                  <div
                    key={ind.key}
                    className={`group/ind inline-flex items-center gap-2 px-1.5 py-[2px] rounded-[4px] border border-transparent text-[11.5px] transition-colors ${
                      isLightBg
                        ? 'text-slate-700 hover:bg-white/80 hover:border-slate-200/80'
                        : 'text-[#9CA3AF] hover:text-[#E2E8F0] hover:bg-[#131722]/75 hover:border-white/[0.08]'
                    } ${ind.visible ? '' : 'opacity-45'}`}
                  >
                    <span className="font-normal tracking-tight tabular-nums">
                      {ind.label}
                    </span>
                    <div className="inline-flex items-center gap-1 opacity-75 group-hover/ind:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={ind.onToggleVisible}
                        aria-label={
                          ind.visible ? 'Ocultar indicador' : 'Mostrar indicador'
                        }
                        title={
                          ind.visible ? 'Ocultar indicador' : 'Mostrar indicador'
                        }
                        className="p-0.5 text-[#8A93A5] hover:text-white cursor-pointer"
                      >
                        {ind.visible ? (
                          <Eye className="w-3.5 h-3.5" strokeWidth={1.5} />
                        ) : (
                          <EyeOff className="w-3.5 h-3.5" strokeWidth={1.5} />
                        )}
                      </button>
                      {onOpenIndicatorEditor && (
                        <button
                          type="button"
                          onClick={() => onOpenIndicatorEditor(ind.key)}
                          aria-label={`Configure ${ind.label}`}
                          title="Settings (Inputs / Style / Visibility)"
                          className="p-0.5 text-[#8A93A5] hover:text-white cursor-pointer"
                        >
                          <Settings className="w-3.5 h-3.5" strokeWidth={1.5} />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={ind.onRemove}
                        aria-label={`Remove ${ind.label}`}
                        title="Remove indicator"
                        className="p-0.5 text-[#8A93A5] hover:text-[#F23645] cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" strokeWidth={1.5} />
                      </button>
                    </div>
                  </div>
                ))}

              <button
                type="button"
                onClick={() => setLegendCollapsed((v) => !v)}
                aria-label={
                  legendCollapsed
                    ? `Show ${legendIndicators.length} indicators`
                    : 'Collapse indicator legend'
                }
                title={
                  legendCollapsed
                    ? `Show indicators (${legendIndicators.length})`
                    : 'Collapse indicator legend'
                }
                className="mt-0.5 inline-flex items-center gap-1 h-5 px-1.5 rounded-[4px] bg-[#131722]/85 hover:bg-[#1E2433] border border-white/[0.1] text-[#8A93A5] hover:text-white text-[10px] font-mono transition-colors cursor-pointer"
              >
                {legendCollapsed ? (
                  <>
                    <span>{legendIndicators.length}</span>
                    <ChevronDown className="w-3 h-3" strokeWidth={1.6} />
                  </>
                ) : (
                  <ChevronUp className="w-3 h-3" strokeWidth={1.6} />
                )}
              </button>
            </div>
          )}
        </div>
        )}

        {/* RIGHT PRICE AXIS COUNTDOWN BADGE (TradingView Pro style right below live price tag) */}
        {settings.showCountdown &&
          settings.showPriceScale !== false &&
          (() => {
            const p = livePrice > 0 ? livePrice : readoutCandle?.close ?? 0;
            const py =
              p > 0 && mainSeriesRef.current
                ? mainSeriesRef.current.priceToCoordinate(p)
                : null;
            if (py === null || !Number.isFinite(py)) return null;
            const topPx = Math.max(24, Math.min(chartSize.height - 46, py + 10));
            const axisWidth = Math.max(
              62,
              Math.ceil(chartRef.current?.priceScale('right')?.width?.() || 66),
            );
            const isUp =
              readoutCandle ? (livePrice || readoutCandle.close) >= readoutCandle.open : true;
            return (
              <div
                className="pointer-events-none absolute right-0 z-[17] px-1 py-[1px] text-center text-[10px] font-mono font-semibold tabular-nums text-white shadow-sm"
                style={{
                  top: `${topPx}px`,
                  width: `${axisWidth}px`,
                  backgroundColor: !marketOpen
                    ? '#374151'
                    : isUp
                      ? settings.bullColor
                      : settings.bearColor,
                  color: !marketOpen ? '#D1D5DB' : '#FFFFFF',
                }}
              >
                {!marketOpen ? 'CLOSED' : countdownText}
              </div>
            );
          })()}

        {/* TOP-RIGHT OVERLAY SLOT (Favorites Drawing Toolbar) */}
        {topRightOverlaySlot && (
          <div className="absolute top-2 right-16 z-[18]">
            {topRightOverlaySlot}
          </div>
        )}

        {/* SELECTED DRAWING FLOATING STYLE TOOLBAR (TradingView-style, Phase 5) */}
        {selectedDrawing && onUpdateDrawing && (
          <div className="absolute top-12 left-1/2 -translate-x-1/2 z-[25] inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#14171D]/95 border border-[#2563EB]/60 shadow-2xl backdrop-blur-md">
            {/* Colors */}
            <div className="flex items-center gap-1 pr-1.5 border-r border-white/10">
              {DRAWING_COLOR_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() =>
                    onUpdateDrawing(selectedDrawing.id, (prev) => ({
                      ...prev,
                      color: hex,
                    }))
                  }
                  className={`w-4 h-4 rounded-full border cursor-pointer ${
                    (selectedDrawing.color || '#3B82F6') === hex
                      ? 'border-white scale-110'
                      : 'border-white/25'
                  }`}
                  style={{backgroundColor: hex}}
                  title={`Color ${hex}`}
                />
              ))}
            </div>

            {/* Line Width */}
            <div className="flex items-center gap-0.5 pr-1.5 border-r border-white/10">
              {[1, 2, 3, 4].map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() =>
                    onUpdateDrawing(selectedDrawing.id, (prev) => ({
                      ...prev,
                      lineWidth: w,
                    }))
                  }
                  className={`w-6 h-6 rounded text-[10px] font-mono font-bold cursor-pointer ${
                    (selectedDrawing.lineWidth || 2) === w
                      ? 'bg-[#2563EB] text-white'
                      : 'text-[#9CA3AF] hover:bg-white/10'
                  }`}
                  title={`Width ${w}px`}
                >
                  {w}px
                </button>
              ))}
            </div>

            {/* Line Style */}
            <div className="flex items-center gap-0.5 pr-1.5 border-r border-white/10">
              {(
                [
                  {id: 'solid', label: '—'},
                  {id: 'dashed', label: '--'},
                  {id: 'dotted', label: '···'},
                ] as const
              ).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() =>
                    onUpdateDrawing(selectedDrawing.id, (prev) => ({
                      ...prev,
                      lineStyle: st.id,
                    }))
                  }
                  className={`px-1.5 h-6 rounded text-[10px] font-mono font-bold cursor-pointer ${
                    (selectedDrawing.lineStyle || 'solid') === st.id
                      ? 'bg-[#2563EB] text-white'
                      : 'text-[#9CA3AF] hover:bg-white/10'
                  }`}
                  title={`Style: ${st.id}`}
                >
                  {st.label}
                </button>
              ))}
            </div>

            {/* Lock toggle */}
            <button
              type="button"
              onClick={() =>
                onUpdateDrawing(selectedDrawing.id, (prev) => ({
                  ...prev,
                  locked: !prev.locked,
                }))
              }
              className={`w-6 h-6 rounded flex items-center justify-center cursor-pointer ${
                selectedDrawing.locked
                  ? 'bg-[#2563EB] text-white'
                  : 'text-[#9CA3AF] hover:text-white hover:bg-white/10'
              }`}
              title={
                selectedDrawing.locked
                  ? 'Unlock drawing'
                  : 'Lock drawing'
              }
            >
              {selectedDrawing.locked ? (
                <Lock className="w-3.5 h-3.5" />
              ) : (
                <Unlock className="w-3.5 h-3.5" />
              )}
            </button>

            {/* Delete drawing */}
            {onDeleteDrawing && (
              <button
                type="button"
                onClick={() => {
                  onDeleteDrawing(selectedDrawing.id);
                  setSelectedDrawingId(null);
                }}
                className="w-6 h-6 rounded flex items-center justify-center text-[#FCA5A5] hover:bg-[#EF4444]/20 cursor-pointer"
                title="Delete drawing"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        {/* FLOATING BOTTOM-CENTER CHART NAVIGATION BAR (-, +, <, >, ↻) — Desktop only to avoid mobile 1D-YTD overlap */}
        <div
          data-testid="will-chart-bottom-nav"
          data-visible={chartNavVisible ? 'true' : 'false'}
          onPointerDown={(e) => {
            e.stopPropagation();
          }}
          className={`hidden md:inline-flex absolute bottom-[32px] left-1/2 -translate-x-1/2 z-[20] items-center gap-1 transition-opacity duration-200 ease-out ${
            chartNavVisible
              ? 'opacity-100 pointer-events-auto'
              : 'opacity-0 pointer-events-none'
          }`}
        >
          {(
            [
              {
                key: 'zoom-out',
                onClick: handleNavZoomOut,
                label: 'Zoom Out',
                title: 'Zoom out candles',
                icon: <TvNavMinusIcon className="w-3.5 h-3.5" />,
              },
              {
                key: 'zoom-in',
                onClick: handleNavZoomIn,
                label: 'Zoom In',
                title: 'Zoom in candles',
                icon: <TvNavPlusIcon className="w-3.5 h-3.5" />,
              },
              {
                key: 'left',
                onClick: handleNavScrollLeft,
                label: 'Scroll Left',
                title: 'Scroll toward past history',
                icon: <TvNavLeftIcon className="w-3.5 h-3.5" />,
              },
              {
                key: 'right',
                onClick: handleNavScrollRight,
                label: 'Scroll Right',
                title: 'Scroll toward present',
                icon: <TvNavRightIcon className="w-3.5 h-3.5" />,
              },
              {
                key: 'reset',
                testId: 'will-chart-nav-reset',
                onClick: handleNavResetView,
                label: 'Fit & Reset Chart',
                title: 'Reset scale and return to latest live candle',
                icon: <TvNavResetIcon className="w-3.5 h-3.5" />,
              },
            ] as const
          ).map((btn) => (
            <button
              key={btn.key}
              type="button"
              data-testid={'testId' in btn ? btn.testId : undefined}
              onClick={btn.onClick}
              aria-label={btn.label}
              title={btn.title}
              className={`will-chart-nav-btn w-7 h-7 rounded-[6px] border flex items-center justify-center backdrop-blur-sm transition-all cursor-pointer active:scale-95 ${
                isLightBg
                  ? 'bg-white/95 hover:bg-[#F8FAFC] border-[#E2E8F0] hover:border-[#CBD5E1] text-[#334155] hover:text-[#0A1628] shadow-[0_2px_8px_rgba(10,22,40,0.08)]'
                  : 'bg-[#1A1E28]/92 hover:bg-[#252B38] border-white/[0.14] hover:border-white/[0.26] text-[#CBD5E1] hover:text-white shadow-[0_6px_18px_rgba(0,0,0,0.55)]'
              }`}
            >
              {btn.icon}
            </button>
          ))}
        </div>

        {/* FLOATING QUICK RETURN TO LATEST LIVE CANDLE BUTTON */}
        {showScrollLatest && (
          <button
            type="button"
            onClick={() => {
              chartRef.current?.timeScale().scrollToRealTime();
              setShowScrollLatest(false);
            }}
            className={`absolute bottom-9 right-20 z-[20] h-8 px-3 rounded-[6px] border text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              isLightBg
                ? 'bg-white/95 hover:bg-[#0070F3] border-[#E2E8F0] hover:border-[#0070F3] text-[#0A1628] hover:text-white shadow-[0_4px_14px_rgba(10,22,40,0.1)]'
                : 'bg-[#1A1E28]/95 hover:bg-[#2563EB] border-[#2E3545] hover:border-[#2563EB] text-white shadow-xl'
            }`}
            title="Return to latest live candle"
          >
            <span>Latest candle</span>
            <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
          </button>
        )}

        {/* Bottom-Right Custom Slot */}
        {bottomRightSlot && (
          <div className="absolute bottom-1 right-1 z-[19]">
            {bottomRightSlot}
          </div>
        )}

        {/* Inline Text Annotation Prompt Modal */}
        {textModalPoint && (
          <div className="absolute inset-0 z-[30] bg-black/50 flex items-center justify-center p-4">
            <div className="w-full max-w-xs rounded-xl border border-[#2B303A] bg-[#14171D] p-4 space-y-3 shadow-2xl">
              <div className="text-xs font-extrabold text-white">
                Add Text on Chart
              </div>
              <input
                type="text"
                autoFocus
                value={textInputVal}
                maxLength={60}
                onChange={(e) => setTextInputVal(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && textInputVal.trim()) {
                    const next: ChartDrawing = {
                      id: `d_${Date.now()}`,
                      type: 'text',
                      p1: textModalPoint,
                      p2: textModalPoint,
                      text: textInputVal.trim(),
                      color: '#3B82F6',
                    };
                    onAddDrawing(next);
                    setSelectedDrawingId(next.id);
                    setTextModalPoint(null);
                    onToolUsed?.();
                  }
                }}
                placeholder="e.g. Daily Liquidity / BOS"
                className="w-full h-9 px-3 rounded-lg bg-[#0D1015] border border-white/15 text-xs text-white outline-none focus:border-[#2563EB]"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setTextModalPoint(null)}
                  className="h-8 px-3 rounded-lg text-xs text-[#9CA3AF] hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!textInputVal.trim()) return;
                    const next: ChartDrawing = {
                      id: `d_${Date.now()}`,
                      type: 'text',
                      p1: textModalPoint,
                      p2: textModalPoint,
                      text: textInputVal.trim(),
                      color: '#3B82F6',
                    };
                    onAddDrawing(next);
                    setSelectedDrawingId(next.id);
                    setTextModalPoint(null);
                    onToolUsed?.();
                  }}
                  className="h-8 px-3 rounded-lg bg-[#2563EB] text-white text-xs font-bold cursor-pointer"
                >
                  Place
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* RESIZABLE RSI SUB-PANE (Phase 4) */}
      {showRsiPane && (
        <div className="shrink-0 border-t border-white/10 relative">
          <div
            onPointerDown={(e) => {
              const startY = e.clientY;
              const startH = rsiPaneHeight;
              const onMove = (ev: PointerEvent) => {
                setRsiPaneHeight(
                  Math.max(76, Math.min(220, startH - (ev.clientY - startY))),
                );
              };
              const onUp = () => {
                window.removeEventListener('pointermove', onMove);
                window.removeEventListener('pointerup', onUp);
              };
              window.addEventListener('pointermove', onMove);
              window.addEventListener('pointerup', onUp);
            }}
            className="h-1.5 w-full cursor-ns-resize hover:bg-[#2563EB]/40 transition-colors"
            title="Arrastra para ajustar altura del panel RSI"
          />
          <div className="absolute top-2 left-2.5 z-10 inline-flex items-center gap-1.5 text-[10px] font-mono text-[#CBD5E1]">
            <span style={{color: indicators.rsiColor}}>
              RSI ({indicators.rsiPeriod})
            </span>
            {onOpenIndicatorEditor && (
              <button
                type="button"
                onClick={() => onOpenIndicatorEditor('rsi')}
                className="hover:text-[#3B82F6] cursor-pointer"
                title="Editar RSI"
              >
                <Settings className="w-3 h-3" />
              </button>
            )}
          </div>
          <div ref={rsiContainerRef} style={{height: `${rsiPaneHeight}px`}} />
        </div>
      )}

      {/* RESIZABLE MACD SUB-PANE (Phase 4) */}
      {showMacdPane && (
        <div className="shrink-0 border-t border-white/10 relative">
          <div
            onPointerDown={(e) => {
              const startY = e.clientY;
              const startH = macdPaneHeight;
              const onMove = (ev: PointerEvent) => {
                setMacdPaneHeight(
                  Math.max(80, Math.min(220, startH - (ev.clientY - startY))),
                );
              };
              const onUp = () => {
                window.removeEventListener('pointermove', onMove);
                window.removeEventListener('pointerup', onUp);
              };
              window.addEventListener('pointermove', onMove);
              window.addEventListener('pointerup', onUp);
            }}
            className="h-1.5 w-full cursor-ns-resize hover:bg-[#2563EB]/40 transition-colors"
            title="Arrastra para ajustar altura del panel MACD"
          />
          <div className="absolute top-2 left-2.5 z-10 inline-flex items-center gap-1.5 text-[10px] font-mono text-[#CBD5E1]">
            <span style={{color: indicators.macdColor ?? '#3B82F6'}}>
              MACD ({indicators.macdFast ?? 12}, {indicators.macdSlow ?? 26},{' '}
              {indicators.macdSignal ?? 9})
            </span>
            {onOpenIndicatorEditor && (
              <button
                type="button"
                onClick={() => onOpenIndicatorEditor('macd')}
                className="hover:text-[#3B82F6] cursor-pointer"
                title="Editar MACD"
              >
                <Settings className="w-3 h-3" />
              </button>
            )}
          </div>
          <div ref={macdContainerRef} style={{height: `${macdPaneHeight}px`}} />
        </div>
      )}
    </div>
  );
});

