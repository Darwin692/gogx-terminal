import {
  TF_DURATION_MS,
  isIndicatorVisibleOnTimeframe,
  type ChartTimezoneOption,
  type TimeZoneIndicatorConfig,
  type TimeZoneInstanceConfig,
  type TimeZoneSessionConfig,
  type WillTradeCandle,
  type WillTradeTimeframe,
} from './tradeTypes.ts';

export interface IndicatorPoint {
  time: number; // UNIX seconds for lightweight-charts
  value: number;
}

export function normalizeCandlesAsc(
  raw: WillTradeCandle[],
): WillTradeCandle[] {
  const len = raw.length;
  if (len === 0) return [];
  // Zero-allocation fast-path when candles are already valid, second-aligned, and strictly ascending
  let alreadyNormalized = true;
  let prevSec = -Infinity;
  for (let i = 0; i < len; i += 1) {
    const c = raw[i];
    const sec = Math.floor(c.time / 1000);
    if (
      !Number.isFinite(c.time) ||
      !Number.isFinite(c.open) ||
      !Number.isFinite(c.high) ||
      !Number.isFinite(c.low) ||
      !Number.isFinite(c.close) ||
      c.time !== sec * 1000 ||
      sec <= prevSec
    ) {
      alreadyNormalized = false;
      break;
    }
    prevSec = sec;
  }
  if (alreadyNormalized) return raw;

  const bySec = new Map<number, WillTradeCandle>();
  for (const c of raw) {
    if (
      !Number.isFinite(c.time) ||
      !Number.isFinite(c.open) ||
      !Number.isFinite(c.high) ||
      !Number.isFinite(c.low) ||
      !Number.isFinite(c.close)
    ) {
      continue;
    }
    const sec = Math.floor(c.time / 1000);
    bySec.set(sec, {...c, time: sec * 1000});
  }
  return Array.from(bySec.values()).sort((a, b) => a.time - b.time);
}

export function computeEmaSeries(
  candles: WillTradeCandle[],
  period: number,
): IndicatorPoint[] {
  const p = Math.max(2, Math.min(500, Math.round(period)));
  if (candles.length < p) return [];
  const out: IndicatorPoint[] = [];
  let sum = 0;
  for (let i = 0; i < p; i += 1) sum += candles[i].close;
  let ema = sum / p;
  out.push({time: Math.floor(candles[p - 1].time / 1000), value: ema});
  const k = 2 / (p + 1);
  for (let i = p; i < candles.length; i += 1) {
    ema = candles[i].close * k + ema * (1 - k);
    out.push({time: Math.floor(candles[i].time / 1000), value: ema});
  }
  return out;
}

export function computeSmaSeries(
  candles: WillTradeCandle[],
  period: number,
): IndicatorPoint[] {
  const p = Math.max(2, Math.min(500, Math.round(period)));
  if (candles.length < p) return [];
  const out: IndicatorPoint[] = [];
  let sum = 0;
  for (let i = 0; i < candles.length; i += 1) {
    sum += candles[i].close;
    if (i >= p) sum -= candles[i - p].close;
    if (i >= p - 1) {
      out.push({
        time: Math.floor(candles[i].time / 1000),
        value: sum / p,
      });
    }
  }
  return out;
}

export function computeVwapSeries(candles: WillTradeCandle[]): {
  mid: IndicatorPoint[];
  upper1: IndicatorPoint[];
  lower1: IndicatorPoint[];
  upper2: IndicatorPoint[];
  lower2: IndicatorPoint[];
} {
  const mid: IndicatorPoint[] = [];
  const upper1: IndicatorPoint[] = [];
  const lower1: IndicatorPoint[] = [];
  const upper2: IndicatorPoint[] = [];
  const lower2: IndicatorPoint[] = [];
  let cumPV = 0;
  let cumV = 0;
  let cumSq = 0;
  let lastDayKey = '';

  for (let i = 0; i < candles.length; i += 1) {
    const c = candles[i];
    const dayKey = new Date(c.time).toISOString().slice(0, 10);
    if (dayKey !== lastDayKey && candles.length > 40) {
      // Session-anchored daily VWAP reset on intraday charts
      const deltaMs =
        i > 0 ? Math.abs(c.time - candles[i - 1].time) : 60_000;
      if (deltaMs < 12 * 3600 * 1000) {
        cumPV = 0;
        cumV = 0;
        cumSq = 0;
      }
      lastDayKey = dayKey;
    }
    const tp = (c.high + c.low + c.close) / 3;
    const v =
      c.volume > 0 ? c.volume : Math.max(1, Math.abs(c.high - c.low) * 1000);
    cumPV += tp * v;
    cumV += v;
    const vwap = cumPV / cumV;
    cumSq += v * (tp - vwap) * (tp - vwap);
    const std = Math.sqrt(Math.max(0, cumSq / cumV));
    const sec = Math.floor(c.time / 1000);
    mid.push({time: sec, value: vwap});
    upper1.push({time: sec, value: vwap + std});
    lower1.push({time: sec, value: vwap - std});
    upper2.push({time: sec, value: vwap + std * 2});
    lower2.push({time: sec, value: vwap - std * 2});
  }

  return {mid, upper1, lower1, upper2, lower2};
}

export function computeBollingerSeries(
  candles: WillTradeCandle[],
  period = 20,
  stdDevMult = 2,
): {
  upper: IndicatorPoint[];
  mid: IndicatorPoint[];
  lower: IndicatorPoint[];
} {
  const p = Math.max(2, Math.min(200, Math.round(period)));
  const mult = Math.max(0.5, Math.min(5, stdDevMult));
  const upper: IndicatorPoint[] = [];
  const mid: IndicatorPoint[] = [];
  const lower: IndicatorPoint[] = [];
  if (candles.length < p) return {upper, mid, lower};

  for (let i = p - 1; i < candles.length; i += 1) {
    let sum = 0;
    for (let j = i - p + 1; j <= i; j += 1) sum += candles[j].close;
    const mean = sum / p;
    let sq = 0;
    for (let j = i - p + 1; j <= i; j += 1) {
      const diff = candles[j].close - mean;
      sq += diff * diff;
    }
    const sd = Math.sqrt(sq / p);
    const sec = Math.floor(candles[i].time / 1000);
    mid.push({time: sec, value: mean});
    upper.push({time: sec, value: mean + sd * mult});
    lower.push({time: sec, value: mean - sd * mult});
  }
  return {upper, mid, lower};
}

export function computeRsiSeries(
  candles: WillTradeCandle[],
  period = 14,
): IndicatorPoint[] {
  const p = Math.max(2, Math.min(100, Math.round(period)));
  if (candles.length <= p) return [];
  const out: IndicatorPoint[] = [];
  let gains = 0;
  let losses = 0;
  for (let i = 1; i <= p; i += 1) {
    const diff = candles[i].close - candles[i - 1].close;
    if (diff >= 0) gains += diff;
    else losses -= diff;
  }
  let avgGain = gains / p;
  let avgLoss = losses / p;
  const firstRsi = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  out.push({time: Math.floor(candles[p].time / 1000), value: firstRsi});

  for (let i = p + 1; i < candles.length; i += 1) {
    const diff = candles[i].close - candles[i - 1].close;
    const g = diff > 0 ? diff : 0;
    const l = diff < 0 ? -diff : 0;
    avgGain = (avgGain * (p - 1) + g) / p;
    avgLoss = (avgLoss * (p - 1) + l) / p;
    const rsi = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
    out.push({time: Math.floor(candles[i].time / 1000), value: rsi});
  }
  return out;
}

export function computeMacdSeries(
  candles: WillTradeCandle[],
  fastPeriod = 12,
  slowPeriod = 26,
  signalPeriod = 9,
): {
  macd: IndicatorPoint[];
  signal: IndicatorPoint[];
  histogram: Array<{time: number; value: number; color: string}>;
} {
  const f = Math.max(2, Math.round(fastPeriod));
  const s = Math.max(f + 1, Math.round(slowPeriod));
  const sig = Math.max(2, Math.round(signalPeriod));
  const fast = computeEmaSeries(candles, f);
  const slow = computeEmaSeries(candles, s);
  const fastByTime = new Map<number, number>();
  for (const pt of fast) fastByTime.set(pt.time, pt.value);

  const macd: IndicatorPoint[] = [];
  for (const pt of slow) {
    const fv = fastByTime.get(pt.time);
    if (fv !== undefined) {
      macd.push({time: pt.time, value: fv - pt.value});
    }
  }
  if (macd.length < sig) {
    return {macd, signal: [], histogram: []};
  }
  const signal: IndicatorPoint[] = [];
  let sum = 0;
  for (let i = 0; i < sig; i += 1) sum += macd[i].value;
  let ema = sum / sig;
  signal.push({time: macd[sig - 1].time, value: ema});
  const k = 2 / (sig + 1);
  for (let i = sig; i < macd.length; i += 1) {
    ema = macd[i].value * k + ema * (1 - k);
    signal.push({time: macd[i].time, value: ema});
  }

  const sigByTime = new Map<number, number>();
  for (const pt of signal) sigByTime.set(pt.time, pt.value);
  const histogram: Array<{time: number; value: number; color: string}> = [];
  for (const pt of macd) {
    const sv = sigByTime.get(pt.time);
    if (sv !== undefined) {
      const val = pt.value - sv;
      histogram.push({
        time: pt.time,
        value: val,
        color: val >= 0 ? 'rgba(16, 185, 129, 0.72)' : 'rgba(244, 63, 94, 0.72)',
      });
    }
  }
  return {macd, signal, histogram};
}

export interface ComputedTimeZoneBox {
  key: string;
  session: TimeZoneSessionConfig;
  startSec: number;
  endSec: number;
  high: number;
  low: number;
}

function parseHmToMinutes(hm: string): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec((hm || '').trim());
  if (!m) return 0;
  const h = Math.max(0, Math.min(23, Number(m[1])));
  const min = Math.max(0, Math.min(59, Number(m[2])));
  return h * 60 + min;
}

function isMinuteInWindow(minuteOfDay: number, startMin: number, endMin: number): boolean {
  if (startMin === endMin) return false;
  if (startMin < endMin) {
    return minuteOfDay >= startMin && minuteOfDay < endMin;
  }
  // Overnight wrap (e.g. 20:00 -> 00:00 or 20:00 -> 02:00)
  return minuteOfDay >= startMin || minuteOfDay < endMin;
}

export function computeTimeZoneBoxes(
  candles: WillTradeCandle[],
  config?: TimeZoneIndicatorConfig,
): ComputedTimeZoneBox[] {
  if (!config || !config.enabled || config.visible === false) return [];
  if (candles.length < 2) return [];

  const activeSessions = config.sessions.filter((s) => s.enabled);
  if (activeSessions.length === 0) return [];

  // Only show session boxes when bar spacing is intraday (<= 4H)
  const sampleStepSec = Math.max(
    1,
    Math.round((candles[candles.length - 1].time - candles[0].time) / 1000 / Math.max(1, candles.length - 1)),
  );
  if (sampleStepSec > 4 * 3600 + 600) return [];

  let formatter: Intl.DateTimeFormat;
  try {
    formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone: config.timezone || 'America/New_York',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  } catch {
    formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'UTC',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  }

  const candleMinutes = candles.map((c) => {
    const parts = formatter.formatToParts(new Date(c.time));
    const h = Number(parts.find((p) => p.type === 'hour')?.value ?? '0') % 24;
    const min = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
    return h * 60 + min;
  });

  const boxes: ComputedTimeZoneBox[] = [];
  for (const session of activeSessions) {
    const startMin = parseHmToMinutes(session.startTime);
    const endMin = parseHmToMinutes(session.endTime);
    let current: ComputedTimeZoneBox | null = null;
    let lastInIdx = -10;

    for (let i = 0; i < candles.length; i += 1) {
      const c = candles[i];
      const sec = Math.floor(c.time / 1000);
      const inWin = isMinuteInWindow(candleMinutes[i], startMin, endMin);
      if (inWin) {
        const gapSec = current ? sec - current.endSec : 0;
        const contiguous =
          current !== null &&
          i - lastInIdx <= 1 &&
          gapSec <= sampleStepSec * 6;
        if (!contiguous) {
          if (current) boxes.push(current);
          current = {
            key: `${session.id}-${sec}`,
            session,
            startSec: sec,
            endSec: sec,
            high: c.high,
            low: c.low,
          };
        } else if (current) {
          current.endSec = sec;
          if (c.high > current.high) current.high = c.high;
          if (c.low < current.low) current.low = c.low;
        }
        lastInIdx = i;
      } else if (current) {
        boxes.push(current);
        current = null;
      }
    }
    if (current) boxes.push(current);
  }

  return boxes;
}

export interface ComputedTimeZoneBand {
  key: string;
  instanceId: string;
  startSec: number;
  endSec: number;
  color: string;
  opacity: number;
  isThinMarker: boolean;
}

/**
 * Checks whether a bar starting at `barMin` (0..1439) with duration `barDurMin`
 * falls within or overlaps the configured session `[startMin, endMin)` (supporting midnight crossing).
 */
export function isBarInTimeZoneWindow(
  barMin: number,
  barDurMin: number,
  startMin: number,
  endMin: number,
): boolean {
  if (startMin === endMin) return false;
  const dur = Math.max(1, barDurMin);
  const winLen =
    startMin < endMin ? endMin - startMin : 1440 - startMin + endMin;

  // When window is shorter than a single bar (e.g. 00:00-00:01 on a 15m chart),
  // check whether `startMin` falls inside `[barMin, barMin + dur)`
  if (winLen < dur) {
    const barEnd = barMin + dur;
    if (barEnd <= 1440) {
      return startMin >= barMin && startMin < barEnd;
    }
    return startMin >= barMin || startMin < barEnd - 1440;
  }

  return isMinuteInWindow(barMin, startMin, endMin);
}

/**
 * Pine Script `Time zone (by Maga3)` bgcolor band engine:
 * Computes full-height background bands across all active user instances,
 * respecting the chart timezone, per-timeframe visibility, and overnight sessions.
 */
export function computeTimeZoneBands(
  candles: WillTradeCandle[],
  instances: TimeZoneInstanceConfig[] | undefined,
  chartTimezone: ChartTimezoneOption | string = 'UTC',
  timeframe: WillTradeTimeframe = '15m',
): ComputedTimeZoneBand[] {
  if (!instances || instances.length === 0 || candles.length < 2) return [];
  const barDurMin = Math.max(
    1,
    Math.round((TF_DURATION_MS[timeframe] || 60_000) / 60_000),
  );
  // Session bgcolor applies on intraday timeframes (< 1D)
  if (barDurMin >= 1440) return [];

  const active = instances.filter(
    (inst) =>
      inst.enabled &&
      inst.visible !== false &&
      inst.showBackground !== false &&
      isIndicatorVisibleOnTimeframe(inst.visibleTimeframes, timeframe),
  );
  if (active.length === 0) return [];

  let formatter: Intl.DateTimeFormat;
  try {
    formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone: chartTimezone || 'UTC',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  } catch {
    formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'UTC',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  }

  const candleMinutes = candles.map((c) => {
    const parts = formatter.formatToParts(new Date(c.time));
    const h = Number(parts.find((p) => p.type === 'hour')?.value ?? '0') % 24;
    const min = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
    return h * 60 + min;
  });

  const sampleStepSec = Math.max(1, barDurMin * 60);
  const bands: ComputedTimeZoneBand[] = [];

  for (const inst of active) {
    const startMin = parseHmToMinutes(inst.startTime);
    const endMin = parseHmToMinutes(inst.endTime);
    if (startMin === endMin) continue;
    const winLen =
      startMin < endMin ? endMin - startMin : 1440 - startMin + endMin;
    const isThinMarker = winLen <= Math.max(2, Math.floor(barDurMin * 0.25));

    let current: ComputedTimeZoneBand | null = null;
    let lastInIdx = -10;

    for (let i = 0; i < candles.length; i += 1) {
      const sec = Math.floor(candles[i].time / 1000);
      const hit = isBarInTimeZoneWindow(
        candleMinutes[i],
        barDurMin,
        startMin,
        endMin,
      );
      if (hit) {
        const gapSec = current ? sec - current.endSec : 0;
        const contiguous =
          !isThinMarker &&
          current !== null &&
          i - lastInIdx <= 1 &&
          gapSec <= sampleStepSec * 4;
        if (!contiguous) {
          if (current) bands.push(current);
          current = {
            key: `${inst.id}-${sec}`,
            instanceId: inst.id,
            startSec: sec,
            endSec: sec,
            color: inst.color || '#0000FF',
            opacity:
              typeof inst.opacity === 'number' && Number.isFinite(inst.opacity)
                ? Math.max(0, Math.min(1, inst.opacity))
                : 0.15,
            isThinMarker,
          };
        } else if (current) {
          current.endSec = sec;
        }
        lastInIdx = i;
      } else if (current) {
        bands.push(current);
        current = null;
      }
    }
    if (current) bands.push(current);
  }

  return bands;
}

