/** Executable quotes must be independently sourced and recent; synthetic or seed prices are display/demo only. */
export const TRUSTED_MARKET_SOURCES = new Set(['binance','binance-live','binance-ws','coingecko','yahoo','alpaca','finnhub']);
export function isExecutableQuote(source: string | undefined, timestamp: number, now = Date.now(), open = true): boolean {
  const age = now - timestamp;
  return open && TRUSTED_MARKET_SOURCES.has(source ?? '') && Number.isFinite(timestamp) && age >= -1000 && age <= 30_000;
}
export function protectionHit(side: 'buy'|'sell', price: number, sl: number|null, tp: number|null): 'Stop Loss'|'Take Profit'|null {
  if (!Number.isFinite(price) || price <= 0) return null;
  if (sl != null && sl > 0 && (side === 'buy' ? price <= sl : price >= sl)) return 'Stop Loss';
  if (tp != null && tp > 0 && (side === 'buy' ? price >= tp : price <= tp)) return 'Take Profit';
  return null;
}

export interface ProtectionEvalQuote {
  price: number;
  high?: number | null;
  low?: number | null;
}

function parsePositiveLevel(raw: number | string | null | undefined): number | null {
  if (raw === null || raw === undefined || raw === '') return null;
  const n = typeof raw === 'number' ? raw : Number(raw);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/**
 * Evaluates Take Profit & Stop Loss against both the active tick price and post-entry candle high/low.
 * Returns the exact reached level as execPrice so P&L, balance, and closeReason match the chart level 100%.
 */
export function evaluateCandleProtectionHit(
  side: 'buy' | 'sell',
  quote: ProtectionEvalQuote,
  rawSl: number | string | null | undefined,
  rawTp: number | string | null | undefined,
): {reason: 'Stop Loss' | 'Take Profit'; execPrice: number} | null {
  const price = Number(quote.price);
  if (!Number.isFinite(price) || price <= 0) return null;

  const sl = parsePositiveLevel(rawSl);
  const tp = parsePositiveLevel(rawTp);
  if (sl === null && tp === null) return null;

  const rawHigh = quote.high != null ? Number(quote.high) : NaN;
  const rawLow = quote.low != null ? Number(quote.low) : NaN;
  const high = Number.isFinite(rawHigh) && rawHigh > 0 ? Math.max(price, rawHigh) : price;
  const low = Number.isFinite(rawLow) && rawLow > 0 ? Math.min(price, rawLow) : price;

  if (side === 'buy') {
    // Direct live price check first so current tick crossing wins unambiguously
    if (sl !== null && price <= sl) return {reason: 'Stop Loss', execPrice: sl};
    if (tp !== null && price >= tp) return {reason: 'Take Profit', execPrice: tp};
    // Intra-candle wick touch check
    if (sl !== null && low <= sl) return {reason: 'Stop Loss', execPrice: sl};
    if (tp !== null && high >= tp) return {reason: 'Take Profit', execPrice: tp};
    return null;
  }

  // SHORT ('sell')
  if (sl !== null && price >= sl) return {reason: 'Stop Loss', execPrice: sl};
  if (tp !== null && price <= tp) return {reason: 'Take Profit', execPrice: tp};
  if (sl !== null && high >= sl) return {reason: 'Stop Loss', execPrice: sl};
  if (tp !== null && low <= tp) return {reason: 'Take Profit', execPrice: tp};
  return null;
}

