import type {
  ChartDrawing,
  ChartDrawingPoint,
  DrawingToolType,
  WillTradeCandle,
} from './tradeTypes';

export interface ScreenPoint {
  x: number;
  y: number;
}

export interface ClippedLine {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface ClippedRect {
  x: number;
  y: number;
  width: number;
  height: number;
  rawLeft: number;
  rawRight: number;
  rawTop: number;
  rawBottom: number;
}

/** Minimal interface matching lightweight-charts ITimeScaleApi for pure unit-testable conversion */
export interface TimeScaleAdapter {
  coordinateToLogical: (x: number) => number | null;
  coordinateToTime: (x: number) => unknown;
  timeToCoordinate: (time: number) => number | null;
  logicalToCoordinate: (logical: number) => number | null;
  getVisibleLogicalRange: () => {from: number; to: number} | null;
  width: () => number;
}

const VALID_DRAWING_TYPES = new Set<Exclude<DrawingToolType, 'cursor'>>([
  'long_pos',
  'short_pos',
  'trendline',
  'hline',
  'vline',
  'ray',
  'fib',
  'channel',
  'rect',
  'brush',
  'marker',
  'text',
  'ruler',
]);

export function isFiniteNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

export function isValidAnchor(pt: unknown): pt is ChartDrawingPoint {
  if (!pt || typeof pt !== 'object') return false;
  const p = pt as Partial<ChartDrawingPoint>;
  if (!isFiniteNumber(p.price) || p.price <= 0) return false;
  if (p.time !== undefined && !isFiniteNumber(p.time)) return false;
  if (p.logical !== undefined && !isFiniteNumber(p.logical)) return false;
  if (p.idx !== undefined && !isFiniteNumber(p.idx)) return false;
  return (
    p.time !== undefined || p.logical !== undefined || p.idx !== undefined
  );
}

/**
 * Defensively validates and normalizes a ChartDrawing before state commit or SVG render.
 * - Rejects corrupted NaN / Infinity / missing-anchor records so the chart never crashes.
 * - Remaps legacy invalid 'measure' tool IDs to 'ruler'.
 * - Preserves logical + time coordinates for future whitespace stability.
 * - Guarantees extendLeft & extendRight default strictly to false (no unintended infinite stretch).
 */
export function sanitizeDrawing(raw: unknown): ChartDrawing | null {
  if (!raw || typeof raw !== 'object') return null;
  const d = raw as Partial<ChartDrawing> & {type?: string};
  if (typeof d.id !== 'string' || !d.id.trim()) return null;

  const rawType: string = typeof d.type === 'string' ? d.type : '';
  const normalizedType = (
    rawType === 'measure' ? 'ruler' : rawType
  ) as Exclude<DrawingToolType, 'cursor'>;
  if (!VALID_DRAWING_TYPES.has(normalizedType)) return null;

  if (!isValidAnchor(d.p1)) return null;
  const p1: ChartDrawingPoint = {
    idx: isFiniteNumber(d.p1.idx) ? d.p1.idx : 0,
    time: isFiniteNumber(d.p1.time) ? d.p1.time : undefined,
    logical: isFiniteNumber(d.p1.logical) ? d.p1.logical : undefined,
    price: d.p1.price,
  };
  const p2Source = isValidAnchor(d.p2) ? d.p2 : p1;
  const p2: ChartDrawingPoint = {
    idx: isFiniteNumber(p2Source.idx) ? p2Source.idx : p1.idx,
    time: isFiniteNumber(p2Source.time) ? p2Source.time : p1.time,
    logical: isFiniteNumber(p2Source.logical) ? p2Source.logical : p1.logical,
    price: p2Source.price,
  };

  let points: ChartDrawingPoint[] | undefined;
  if (Array.isArray(d.points)) {
    const cleanPts = d.points.filter(isValidAnchor).map((pt) => ({
      idx: isFiniteNumber(pt.idx) ? pt.idx : 0,
      time: isFiniteNumber(pt.time) ? pt.time : undefined,
      logical: isFiniteNumber(pt.logical) ? pt.logical : undefined,
      price: pt.price,
    }));
    if (cleanPts.length > 0) points = cleanPts;
  }

  return {
    id: d.id,
    type: normalizedType,
    p1,
    p2,
    points,
    tpPrice: isFiniteNumber(d.tpPrice) && d.tpPrice > 0 ? d.tpPrice : undefined,
    slPrice: isFiniteNumber(d.slPrice) && d.slPrice > 0 ? d.slPrice : undefined,
    text: typeof d.text === 'string' ? d.text : undefined,
    color: typeof d.color === 'string' && d.color.trim() ? d.color : '#3B82F6',
    lineWidth:
      isFiniteNumber(d.lineWidth) && d.lineWidth >= 1 && d.lineWidth <= 8
        ? d.lineWidth
        : 2,
    lineStyle:
      d.lineStyle === 'dashed' || d.lineStyle === 'dotted'
        ? d.lineStyle
        : 'solid',
    locked: Boolean(d.locked),
    extendLeft: d.extendLeft === true,
    extendRight: d.extendRight === true,
  };
}

/**
 * Exact mathematical projection of a fractional logical bar index into horizontal pixels.
 * Uses lightweight-charts logicalToCoordinate first; when off-screen (returns null),
 * extrapolates linearly from the visible logical range and plot width — NEVER falling back
 * to 0 or arbitrary screen edges.
 */
export function projectLogicalToX(
  logical: number,
  logicalToCoordinate: (l: number) => number | null,
  visibleLogicalRange: {from: number; to: number} | null,
  plotWidth: number,
): number | null {
  if (!Number.isFinite(logical)) return null;
  const direct = logicalToCoordinate(logical);
  if (direct !== null && Number.isFinite(direct)) {
    return Number(direct);
  }
  if (
    !visibleLogicalRange ||
    !Number.isFinite(visibleLogicalRange.from) ||
    !Number.isFinite(visibleLogicalRange.to) ||
    !Number.isFinite(plotWidth) ||
    plotWidth <= 0
  ) {
    return null;
  }
  const span = visibleLogicalRange.to - visibleLogicalRange.from;
  if (!(span > 0)) return null;
  const extrapolated = ((logical - visibleLogicalRange.from) / span) * plotWidth;
  return Number.isFinite(extrapolated) ? extrapolated : null;
}

/**
 * CENTRALIZED SCREEN X -> MARKET ANCHOR CONVERTER (used by 100% of drawing tools).
 * - Always obtains `logical = timeScale.coordinateToLogical(x)` (works in past, present & future whitespace).
 * - If `coordinateToTime(x)` exists on a real candle, stores `{ time, logical, idx }`.
 * - If `coordinateToTime(x)` is `null` (future whitespace to the right of the last bar, or past whitespace),
 *   extrapolates `time` cleanly from the last/first bar using `intervalSeconds` and stores `{ time, logical, idx }`.
 * - NEVER falls back to 0.
 */
export function screenXToAnchor(
  x: number,
  timeScale: TimeScaleAdapter,
  candles: readonly Pick<WillTradeCandle, 'time'>[],
  intervalSeconds: number,
): {idx: number; time: number; logical: number} | null {
  const n = candles.length;
  if (n === 0 || !Number.isFinite(x)) return null;

  const safeIntervalSec = Math.max(
    1,
    Number.isFinite(intervalSeconds) ? Math.round(intervalSeconds) : 60,
  );
  const firstSec = candles[0].time / 1000;
  const lastSec = candles[n - 1].time / 1000;
  if (!Number.isFinite(firstSec) || !Number.isFinite(lastSec)) return null;

  // Resolve exact live logical index of the last candle directly from lightweight-charts
  // so any transient 1-bar difference never shifts future-whitespace anchors on live ticks
  const lastBarCoord = timeScale.timeToCoordinate(Math.floor(lastSec));
  const liveLastLogical =
    lastBarCoord !== null && Number.isFinite(lastBarCoord)
      ? timeScale.coordinateToLogical(lastBarCoord)
      : null;
  const lastBarLogical =
    liveLastLogical !== null && Number.isFinite(liveLastLogical)
      ? Number(liveLastLogical)
      : n - 1;

  let logical = timeScale.coordinateToLogical(x);
  if (logical === null || !Number.isFinite(logical)) {
    const range = timeScale.getVisibleLogicalRange();
    const plotW = timeScale.width();
    if (
      range &&
      Number.isFinite(range.from) &&
      Number.isFinite(range.to) &&
      range.to > range.from &&
      plotW > 0
    ) {
      logical = range.from + (x / plotW) * (range.to - range.from);
    }
  }
  if (logical === null || !Number.isFinite(logical)) return null;

  const lf = Number(logical);
  const rawTime = timeScale.coordinateToTime(x);
  let timeSec: number;

  if (
    typeof rawTime === 'number' &&
    Number.isFinite(rawTime) &&
    lf >= 0 &&
    lf <= lastBarLogical
  ) {
    // Exact bar timestamp in existing history (preserve fractional sub-bar precision if between bars)
    const lo = Math.max(0, Math.min(n - 1, Math.floor(lf)));
    const hi = Math.min(n - 1, lo + 1);
    const frac = lf - lo;
    if (frac > 0.001 && frac < 0.999 && hi > lo) {
      const tLo = candles[lo].time / 1000;
      const tHi = candles[hi].time / 1000;
      timeSec = tLo + (tHi - tLo) * frac;
    } else {
      timeSec = rawTime;
    }
  } else if (lf >= lastBarLogical) {
    // Future whitespace to the right of the last candle: exact linear extrapolation
    timeSec = lastSec + (lf - lastBarLogical) * safeIntervalSec;
  } else if (lf <= 0) {
    // Past whitespace to the left of the first candle
    timeSec = firstSec + lf * safeIntervalSec;
  } else {
    // Interior bar when coordinateToTime returned null
    const lo = Math.max(0, Math.min(n - 1, Math.floor(lf)));
    const hi = Math.min(n - 1, lo + 1);
    const frac = lf - lo;
    const tLo = candles[lo].time / 1000;
    const tHi = candles[hi].time / 1000;
    timeSec = tLo + (tHi - tLo) * frac;
  }

  if (!Number.isFinite(timeSec)) return null;
  const clampedIdx = Math.max(0, Math.min(n - 1, Math.round(lf)));

  return {
    idx: clampedIdx,
    time: Math.round(timeSec * 1000),
    logical: lf,
  };
}

/**
 * CENTRALIZED MARKET ANCHOR -> SCREEN X CONVERTER (used by 100% of drawing tools).
 * - Tries `timeScale.timeToCoordinate(anchorSec)` ONLY when `anchor.time` matches an exact existing bar.
 * - For future whitespace (right of last bar), past whitespace, or non-exact timestamps:
 *   NEVER returns 0 — computes exact fractional `logical` from `(anchor.time - lastBar.time) / intervalSeconds`
 *   (or `anchor.logical` directly) and converts via `logicalToCoordinate` / linear range projection.
 * - Returns `null` if the chart has no visible range yet (omits frame instead of ever drawing at x = 0).
 */
export function anchorToScreenX(
  anchor: {idx?: number; time?: number; logical?: number},
  timeScale: TimeScaleAdapter,
  candles: readonly Pick<WillTradeCandle, 'time'>[],
  intervalSeconds: number,
): number | null {
  const n = candles.length;
  if (n === 0) return null;

  const safeIntervalSec = Math.max(
    1,
    Number.isFinite(intervalSeconds) ? Math.round(intervalSeconds) : 60,
  );
  const firstSec = candles[0].time / 1000;
  const lastSec = candles[n - 1].time / 1000;
  if (!Number.isFinite(firstSec) || !Number.isFinite(lastSec)) return null;

  const lastBarCoord = timeScale.timeToCoordinate(Math.floor(lastSec));
  const liveLastLogical =
    lastBarCoord !== null && Number.isFinite(lastBarCoord)
      ? timeScale.coordinateToLogical(lastBarCoord)
      : null;
  const lastBarLogical =
    liveLastLogical !== null && Number.isFinite(liveLastLogical)
      ? Number(liveLastLogical)
      : n - 1;

  let logical: number | null = null;

  if (isFiniteNumber(anchor.time)) {
    const sec = anchor.time / 1000;
    if (sec >= lastSec) {
      // Future whitespace (or exact last bar): invariant across live ticks & new-bar rollovers
      logical = lastBarLogical + (sec - lastSec) / safeIntervalSec;
    } else if (sec <= firstSec) {
      // Past whitespace (or exact first bar)
      logical = (sec - firstSec) / safeIntervalSec;
    } else {
      // Binary search exact bracketing candles so weekend/holiday gaps never distort positions
      let lo = 0;
      let hi = n - 1;
      while (lo + 1 < hi) {
        const mid = (lo + hi) >> 1;
        if (candles[mid].time / 1000 <= sec) lo = mid;
        else hi = mid;
      }
      const tLo = candles[lo].time / 1000;
      const tHi = candles[hi].time / 1000;
      if (Math.abs(sec - tLo) < 0.5) {
        const direct = timeScale.timeToCoordinate(Math.floor(tLo));
        if (direct !== null && Number.isFinite(direct)) return Number(direct);
        logical = lo;
      } else if (Math.abs(sec - tHi) < 0.5) {
        const direct = timeScale.timeToCoordinate(Math.floor(tHi));
        if (direct !== null && Number.isFinite(direct)) return Number(direct);
        logical = hi;
      } else {
        const span = Math.max(1, tHi - tLo);
        logical = lo + (sec - tLo) / span;
      }
    }
  } else if (isFiniteNumber(anchor.logical)) {
    logical = anchor.logical;
  } else if (isFiniteNumber(anchor.idx)) {
    logical = anchor.idx;
  }

  if (logical === null || !Number.isFinite(logical)) return null;

  return projectLogicalToX(
    logical,
    (l) => timeScale.logicalToCoordinate(l),
    timeScale.getVisibleLogicalRange(),
    timeScale.width(),
  );
}

/**
 * Liang-Barsky parametric line clipping against the padded viewport box.
 * Preserves exact slope and angle when one or both anchors are far off-screen,
 * preventing SVG GPU coordinate overflow and visual stretching.
 */
export function clipLineToViewport(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  viewportWidth: number,
  viewportHeight: number,
  pad = 24,
  extendLeft = false,
  extendRight = false,
): ClippedLine | null {
  if (
    !Number.isFinite(x1) ||
    !Number.isFinite(y1) ||
    !Number.isFinite(x2) ||
    !Number.isFinite(y2) ||
    !Number.isFinite(viewportWidth) ||
    !Number.isFinite(viewportHeight) ||
    viewportWidth <= 0 ||
    viewportHeight <= 0
  ) {
    return null;
  }

  const minX = -pad;
  const maxX = viewportWidth + pad;
  const minY = -pad;
  const maxY = viewportHeight + pad;

  const dx = x2 - x1;
  const dy = y2 - y1;

  // Degenerate zero-length segment: keep if point is inside viewport
  if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6) {
    if (x1 < minX || x1 > maxX || y1 < minY || y1 > maxY) return null;
    return {x1, y1, x2, y2};
  }

  let t0 = extendLeft ? -1e6 : 0;
  let t1 = extendRight ? 1e6 : 1;

  const p = [-dx, dx, -dy, dy];
  const q = [x1 - minX, maxX - x1, y1 - minY, maxY - y1];

  for (let i = 0; i < 4; i++) {
    if (Math.abs(p[i]) < 1e-9) {
      if (q[i] < 0) return null;
    } else {
      const r = q[i] / p[i];
      if (p[i] < 0) {
        if (r > t1) return null;
        if (r > t0) t0 = r;
      } else {
        if (r < t0) return null;
        if (r < t1) t1 = r;
      }
    }
  }

  if (t0 > t1) return null;
  return {
    x1: x1 + t0 * dx,
    y1: y1 + t0 * dy,
    x2: x1 + t1 * dx,
    y2: y1 + t1 * dy,
  };
}

/**
 * Clips a semi-infinite ray starting at (x1, y1) through (x2, y2) to the viewport.
 */
export function clipRayToViewport(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  viewportWidth: number,
  viewportHeight: number,
  pad = 24,
): ClippedLine | null {
  return clipLineToViewport(
    x1,
    y1,
    x2,
    y2,
    viewportWidth,
    viewportHeight,
    pad,
    false,
    true,
  );
}

/**
 * Normalizes any two corner points (dragged in any direction) and clips the resulting
 * rectangle cleanly to the padded viewport box. Returns null if completely off-screen.
 */
export function clipRectToViewport(
  p1: ScreenPoint,
  p2: ScreenPoint,
  viewportWidth: number,
  viewportHeight: number,
  pad = 24,
  extendLeft = false,
  extendRight = false,
): ClippedRect | null {
  if (
    !Number.isFinite(p1.x) ||
    !Number.isFinite(p1.y) ||
    !Number.isFinite(p2.x) ||
    !Number.isFinite(p2.y) ||
    !Number.isFinite(viewportWidth) ||
    !Number.isFinite(viewportHeight) ||
    viewportWidth <= 0 ||
    viewportHeight <= 0
  ) {
    return null;
  }

  const minBoundX = -pad;
  const maxBoundX = viewportWidth + pad;
  const minBoundY = -pad;
  const maxBoundY = viewportHeight + pad;

  const rawLeft = extendLeft ? minBoundX : Math.min(p1.x, p2.x);
  const rawRight = extendRight ? maxBoundX : Math.max(p1.x, p2.x);
  const rawTop = Math.min(p1.y, p2.y);
  const rawBottom = Math.max(p1.y, p2.y);

  // Completely outside viewport -> skip cleanly
  if (
    rawRight < minBoundX ||
    rawLeft > maxBoundX ||
    rawBottom < minBoundY ||
    rawTop > maxBoundY
  ) {
    return null;
  }

  const x = Math.max(minBoundX, rawLeft);
  const right = Math.min(maxBoundX, rawRight);
  const y = Math.max(minBoundY, rawTop);
  const bottom = Math.min(maxBoundY, rawBottom);

  return {
    x,
    y,
    width: Math.max(2, right - x),
    height: Math.max(2, bottom - y),
    rawLeft,
    rawRight,
    rawTop,
    rawBottom,
  };
}

/**
 * Safely computes Risk/Reward metrics for Long/Short Position tools without NaN / div-by-zero.
 */
export function computePositionMetrics(
  entryPrice: number,
  tpPrice: number | undefined,
  slPrice: number | undefined,
  orderNotionalUsd: number,
): {risk: number; reward: number; rr: number; estProfit: number; estLoss: number} {
  const safeEntry = isFiniteNumber(entryPrice) && entryPrice > 0 ? entryPrice : 0;
  const safeTp = isFiniteNumber(tpPrice) && tpPrice > 0 ? tpPrice : safeEntry;
  const safeSl = isFiniteNumber(slPrice) && slPrice > 0 ? slPrice : safeEntry;
  const safeNotional =
    isFiniteNumber(orderNotionalUsd) && orderNotionalUsd > 0
      ? orderNotionalUsd
      : 0;

  const risk = Math.abs(safeEntry - safeSl);
  const reward = Math.abs(safeTp - safeEntry);
  const rr = risk > 1e-12 ? reward / risk : 0;
  const estProfit = safeEntry > 1e-12 ? (reward / safeEntry) * safeNotional : 0;
  const estLoss = safeEntry > 1e-12 ? (risk / safeEntry) * safeNotional : 0;

  return {
    risk: Number.isFinite(risk) ? risk : 0,
    reward: Number.isFinite(reward) ? reward : 0,
    rr: Number.isFinite(rr) ? rr : 0,
    estProfit: Number.isFinite(estProfit) ? estProfit : 0,
    estLoss: Number.isFinite(estLoss) ? estLoss : 0,
  };
}

/**
 * Safely computes Measure / Ruler price & percentage deltas without NaN / div-by-zero.
 */
export function computeRulerMetrics(
  p1Price: number,
  p2Price: number,
): {priceDiff: number; pctDiff: number; isUp: boolean} {
  if (!isFiniteNumber(p1Price) || !isFiniteNumber(p2Price)) {
    return {priceDiff: 0, pctDiff: 0, isUp: true};
  }
  const priceDiff = p2Price - p1Price;
  const pctDiff = Math.abs(p1Price) > 1e-12 ? (priceDiff / p1Price) * 100 : 0;
  return {
    priceDiff: Number.isFinite(priceDiff) ? priceDiff : 0,
    pctDiff: Number.isFinite(pctDiff) ? pctDiff : 0,
    isUp: priceDiff >= 0,
  };
}

/**
 * Translates an entire drawing in real market coordinates (time, logical, idx, price)
 * so moving a drawing body preserves exact dimensions across zoom/pan/timeframes/future whitespace.
 */
export function translateDrawing(
  origin: ChartDrawing,
  deltaTimeMs: number,
  deltaIdx: number,
  deltaPrice: number,
  deltaLogical = deltaIdx,
): ChartDrawing {
  const safeTime = isFiniteNumber(deltaTimeMs) ? deltaTimeMs : 0;
  const safeIdx = isFiniteNumber(deltaIdx) ? deltaIdx : 0;
  const safeLogical = isFiniteNumber(deltaLogical) ? deltaLogical : 0;
  const safePrice = isFiniteNumber(deltaPrice) ? deltaPrice : 0;

  const shiftPoint = (pt: ChartDrawingPoint): ChartDrawingPoint => ({
    idx: Math.round((isFiniteNumber(pt.idx) ? pt.idx : 0) + safeIdx),
    time:
      pt.time !== undefined && isFiniteNumber(pt.time)
        ? Math.round(pt.time + safeTime)
        : undefined,
    logical:
      pt.logical !== undefined && isFiniteNumber(pt.logical)
        ? pt.logical + safeLogical
        : undefined,
    price: Math.max(1e-8, pt.price + safePrice),
  });

  return {
    ...origin,
    p1: shiftPoint(origin.p1),
    p2: shiftPoint(origin.p2),
    points: origin.points ? origin.points.map(shiftPoint) : undefined,
    tpPrice:
      origin.tpPrice !== undefined && isFiniteNumber(origin.tpPrice)
        ? Math.max(1e-8, origin.tpPrice + safePrice)
        : undefined,
    slPrice:
      origin.slPrice !== undefined && isFiniteNumber(origin.slPrice)
        ? Math.max(1e-8, origin.slPrice + safePrice)
        : undefined,
  };
}
