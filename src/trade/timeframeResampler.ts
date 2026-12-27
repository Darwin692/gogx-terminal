import type {WillTradeCandle} from './tradeTypes.ts';

export const TIMEFRAME_LABEL_MS: Record<string, number> = {
  '1m': 60_000,
  '2m': 2 * 60_000,
  '3m': 3 * 60_000,
  '5m': 5 * 60_000,
  '10m': 10 * 60_000,
  '15m': 15 * 60_000,
  '20m': 20 * 60_000,
  '30m': 30 * 60_000,
  '45m': 45 * 60_000,
  '1h': 60 * 60_000,
  '1H': 60 * 60_000,
  '2h': 2 * 60 * 60_000,
  '2H': 2 * 60 * 60_000,
  '4h': 4 * 60 * 60_000,
  '4H': 4 * 60 * 60_000,
  D: 24 * 60 * 60_000,
  '1D': 24 * 60 * 60_000,
  W: 7 * 24 * 60 * 60_000,
  '1W': 7 * 24 * 60 * 60_000,
  M: 30 * 24 * 60 * 60_000,
  '1M': 30 * 24 * 60 * 60_000,
};

/**
 * Pure OHLC candle sanitizer & timeframe resampler.
 * - Filters non-finite or non-positive prices
 * - Sorts strictly ascending by timestamp
 * - Aggregates into exact targetIntervalMs buckets when targetIntervalMs > base step
 * - Deduplicates timestamps and enforces OHLC invariants (high >= max(o,c), low <= min(o,c))
 */
export function resampleAndSanitizeCandles(
  rawCandles: ReadonlyArray<WillTradeCandle>,
  targetIntervalMs?: number,
): WillTradeCandle[] {
  if (!rawCandles || rawCandles.length === 0) return [];

  const valid = rawCandles
    .filter(
      (c) =>
        c &&
        Number.isFinite(c.time) &&
        c.time > 0 &&
        Number.isFinite(c.open) &&
        c.open > 0 &&
        Number.isFinite(c.high) &&
        c.high > 0 &&
        Number.isFinite(c.low) &&
        c.low > 0 &&
        Number.isFinite(c.close) &&
        c.close > 0,
    )
    .sort((a, b) => a.time - b.time);

  if (valid.length === 0) return [];

  const useBucket =
    typeof targetIntervalMs === 'number' &&
    Number.isFinite(targetIntervalMs) &&
    targetIntervalMs >= 60_000;

  const buckets = new Map<number, WillTradeCandle>();

  for (const c of valid) {
    const key = useBucket
      ? Math.floor(c.time / targetIntervalMs!) * targetIntervalMs!
      : Math.floor(c.time / 1000) * 1000;

    const cleanHigh = Math.max(c.open, c.close, c.high);
    const cleanLow = Math.min(c.open, c.close, c.low);
    const vol = Number.isFinite(c.volume) && c.volume >= 0 ? c.volume : 0;

    const existing = buckets.get(key);
    if (!existing) {
      buckets.set(key, {
        time: key,
        open: c.open,
        high: cleanHigh,
        low: cleanLow,
        close: c.close,
        volume: vol,
      });
    } else {
      existing.high = Math.max(existing.high, cleanHigh);
      existing.low = Math.min(existing.low, cleanLow);
      existing.close = c.close;
      existing.volume += vol;
    }
  }

  return Array.from(buckets.values()).sort((a, b) => a.time - b.time);
}
