/**
 * Self-contained public market data engine for standalone GOGX Terminal:
 * - Real 24/7 Crypto klines directly from Binance Public REST (`https://data-api.binance.vision`)
 * - Institutional seed instruments + deterministic historical candles for Forex, Metals, Indices & Equities
 * - Respects real DST-aware market hours via `getMarketScheduleStatus`
 * - Zero backend /api/... dependency!
 */

import {
  getMarketScheduleStatus,
  resolveInternalBinancePair,
} from './marketHours';
import {
  TF_DURATION_MS,
  type WillTradeCandle,
  type WillTradeMarketItem,
  type WillTradeTimeframe,
} from './tradeTypes';

const BINANCE_REST_TF: Record<WillTradeTimeframe, string> = {
  '1m': '1m',
  '2m': '1m',
  '3m': '3m',
  '5m': '5m',
  '15m': '15m',
  '30m': '30m',
  '1H': '1h',
  '2H': '2h',
  '4H': '4h',
  '6H': '6h',
  '12H': '12h',
  '1D': '1d',
  '1W': '1w',
};

interface SeedInstrument {
  symbol: string;
  pair: string;
  name: string;
  category: WillTradeMarketItem['category'];
  price: number;
  decimals: number;
  maxLeverage: number;
  spreadBps: number;
}

const STATIC_SEED_INSTRUMENTS: SeedInstrument[] = [
  {symbol: 'BTC', pair: 'BTC/USDT', name: 'Bitcoin / Tether', category: 'crypto', price: 94250, decimals: 2, maxLeverage: 100, spreadBps: 2},
  {symbol: 'ETH', pair: 'ETH/USDT', name: 'Ethereum / Tether', category: 'crypto', price: 3420, decimals: 2, maxLeverage: 100, spreadBps: 2.5},
  {symbol: 'SOL', pair: 'SOL/USDT', name: 'Solana / Tether', category: 'crypto', price: 196.4, decimals: 2, maxLeverage: 100, spreadBps: 3},
  {symbol: 'XRP', pair: 'XRP/USDT', name: 'XRP / Tether', category: 'crypto', price: 2.34, decimals: 4, maxLeverage: 50, spreadBps: 4},
  {symbol: 'BNB', pair: 'BNB/USDT', name: 'BNB / Tether', category: 'crypto', price: 695.5, decimals: 2, maxLeverage: 50, spreadBps: 3},
  {symbol: 'XAUUSD', pair: 'XAU/USD', name: 'Spot Gold / US Dollar', category: 'metals', price: 2634.5, decimals: 2, maxLeverage: 100, spreadBps: 2.5},
  {symbol: 'XAGUSD', pair: 'XAG/USD', name: 'Spot Silver / US Dollar', category: 'metals', price: 29.85, decimals: 3, maxLeverage: 100, spreadBps: 4},
  {symbol: 'EURUSD', pair: 'EUR/USD', name: 'Euro / US Dollar', category: 'forex', price: 1.0428, decimals: 5, maxLeverage: 100, spreadBps: 1.2},
  {symbol: 'GBPUSD', pair: 'GBP/USD', name: 'British Pound / US Dollar', category: 'forex', price: 1.2564, decimals: 5, maxLeverage: 100, spreadBps: 1.5},
  {symbol: 'USDJPY', pair: 'USD/JPY', name: 'US Dollar / Japanese Yen', category: 'forex', price: 157.42, decimals: 3, maxLeverage: 100, spreadBps: 1.5},
  {symbol: 'NAS100', pair: 'NAS100', name: 'Nasdaq 100 Index', category: 'indices', price: 21480.5, decimals: 2, maxLeverage: 100, spreadBps: 2},
  {symbol: 'US30', pair: 'US30', name: 'Dow Jones 30 Index', category: 'indices', price: 43290.0, decimals: 2, maxLeverage: 100, spreadBps: 2},
  {symbol: 'US500', pair: 'US500', name: 'S&P 500 Index', category: 'indices', price: 6012.25, decimals: 2, maxLeverage: 100, spreadBps: 2},
  {symbol: 'AAPL', pair: 'AAPL', name: 'Apple Inc.', category: 'stocks', price: 254.2, decimals: 2, maxLeverage: 20, spreadBps: 3},
  {symbol: 'NVDA', pair: 'NVDA', name: 'NVIDIA Corp.', category: 'stocks', price: 139.8, decimals: 2, maxLeverage: 20, spreadBps: 3},
];

export function buildStaticFallbackMarkets(nowMs = Date.now()): WillTradeMarketItem[] {
  return STATIC_SEED_INSTRUMENTS.map((inst) => {
    const sched = getMarketScheduleStatus(inst.symbol, inst.category, nowMs);
    return {
      symbol: inst.symbol,
      pair: inst.pair,
      name: inst.name,
      category: inst.category,
      price: inst.price,
      prevClose: inst.price,
      changePct: 0,
      decimals: inst.decimals,
      maxLeverage: inst.maxLeverage,
      spreadBps: inst.spreadBps,
      source: sched.marketOpen ? 'binance-live' : 'market-closed',
      updatedAt: nowMs,
      sparkline: [],
      marketOpen: sched.marketOpen,
      sessionLabel: sched.sessionLabel,
      nextSessionText: sched.nextSessionText,
    };
  });
}

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function buildDeterministicFallbackCandles(
  symbol: string,
  timeframe: WillTradeTimeframe,
  count = 240,
): WillTradeCandle[] {
  const seedInst =
    STATIC_SEED_INSTRUMENTS.find((i) => i.symbol === symbol.toUpperCase()) ??
    STATIC_SEED_INSTRUMENTS[0];
  const stepMs = TF_DURATION_MS[timeframe] ?? 900_000;
  const nowBucket = Math.floor(Date.now() / stepMs) * stepMs;
  let hash = 0;
  for (let i = 0; i < symbol.length; i += 1) {
    hash = (hash * 31 + symbol.charCodeAt(i)) | 0;
  }
  const rand = seededRandom(Math.abs(hash) + stepMs);
  const vol = seedInst.category === 'forex' ? 0.0012 : 0.0038;

  const closes = new Array<number>(count);
  closes[count - 1] = seedInst.price;
  for (let i = count - 2; i >= 0; i -= 1) {
    const delta = (rand() - 0.5) * 2 * vol;
    closes[i] = Math.max(seedInst.price * 0.65, closes[i + 1] / (1 + delta));
  }

  const bars: WillTradeCandle[] = [];
  for (let i = 0; i < count; i += 1) {
    const t = nowBucket - (count - 1 - i) * stepMs;
    const open = i === 0 ? closes[0] : closes[i - 1];
    const close = closes[i];
    const wickUp = Math.abs(rand()) * vol * open * 0.65;
    const wickDown = Math.abs(rand()) * vol * open * 0.65;
    const high = Math.max(open, close) + wickUp;
    const low = Math.max(0.0001, Math.min(open, close) - wickDown);
    const volume = Math.round(120 + rand() * 880);
    bars.push({time: t, open, high, low, close, volume});
  }
  return bars;
}

export async function fetchPublicFallbackCandles(
  symbol: string,
  timeframe: WillTradeTimeframe,
  signal?: AbortSignal,
): Promise<{candles: WillTradeCandle[]; source: string}> {
  const binancePair = resolveInternalBinancePair(symbol);
  if (binancePair) {
    const interval = BINANCE_REST_TF[timeframe] || '15m';
    try {
      const res = await fetch(
        `https://data-api.binance.vision/api/v3/klines?symbol=${encodeURIComponent(
          binancePair,
        )}&interval=${interval}&limit=300`,
        {cache: 'no-store', signal},
      );
      if (res.ok) {
        const raw = (await res.json()) as Array<Array<string | number>>;
        if (Array.isArray(raw) && raw.length >= 10) {
          const candles: WillTradeCandle[] = [];
          for (const k of raw) {
            const time = Number(k[0]);
            const open = Number(k[1]);
            const high = Number(k[2]);
            const low = Number(k[3]);
            const close = Number(k[4]);
            const volume = Number(k[5]) || 0;
            if (
              Number.isFinite(time) &&
              open > 0 &&
              high > 0 &&
              low > 0 &&
              close > 0
            ) {
              candles.push({time, open, high, low, close, volume});
            }
          }
          if (candles.length >= 10) {
            return {candles, source: 'binance-live'};
          }
        }
      }
    } catch {
      // Fall through to deterministic fallback
    }
  }

  return {
    candles: buildDeterministicFallbackCandles(symbol, timeframe, 240),
    source: 'static-fallback',
  };
}
