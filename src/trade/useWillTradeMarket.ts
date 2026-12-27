import {useCallback, useEffect, useRef, useState} from 'react';
import {isExecutableQuote} from './marketIntegrity';
import {
  getMarketScheduleStatus,
  resolveInternalBinancePair,
} from './marketHours';
import {
  connectBinanceKlineStream,
  connectBinanceLiveStream,
} from '../lib/binanceLiveWs';
import {
  buildStaticFallbackMarkets,
  fetchPublicFallbackCandles,
} from './staticMarketFallback';
import {
  TF_DURATION_MS,
  type WillTradeCandle,
  type WillTradeMarketItem,
  type WillTradeTimeframe,
} from './tradeTypes';

const BINANCE_WS_TF_MAP: Record<WillTradeTimeframe, string> = {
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

function applyMarketSchedule(
  item: WillTradeMarketItem,
  nowMs = Date.now(),
): WillTradeMarketItem {
  const sched = getMarketScheduleStatus(item.symbol, item.category, nowMs);
  return {
    ...item,
    marketOpen: sched.marketOpen,
    sessionLabel: sched.sessionLabel,
    nextSessionText: sched.nextSessionText,
    source: sched.marketOpen ? item.source : 'market-closed',
  };
}

const MAX_CANDLES_IN_MEMORY = 2500;
const MARKETS_CACHE_KEY = 'wvt4_markets_cache_v1';
const CANDLE_INDEX_KEY = 'wvt4_candles_lru_v1';
const MAX_CACHED_CANDLE_BUCKETS = 6;
const MAX_CACHED_CANDLES_PER_BUCKET = 180;

function readCachedMarkets(): WillTradeMarketItem[] {
  try {
    const raw = window.localStorage.getItem(MARKETS_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as {ts?: number; items?: WillTradeMarketItem[]};
    if (!Array.isArray(parsed.items)) return [];
    return parsed.items;
  } catch {
    return [];
  }
}

function writeCachedMarkets(items: WillTradeMarketItem[]) {
  try {
    if (!items.length) return;
    window.localStorage.setItem(
      MARKETS_CACHE_KEY,
      JSON.stringify({ts: Date.now(), items: items.slice(0, 60)}),
    );
  } catch {
    // ignore storage quota
  }
}

function candleCacheKey(symbol: string, timeframe: WillTradeTimeframe): string {
  return `wvt4_c1_${symbol.toUpperCase()}_${timeframe}`;
}

function readCachedCandles(
  symbol: string,
  timeframe: WillTradeTimeframe,
): WillTradeCandle[] {
  try {
    const raw = window.localStorage.getItem(candleCacheKey(symbol, timeframe));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as {items?: WillTradeCandle[]};
    if (!Array.isArray(parsed.items) || parsed.items.length === 0) return [];
    return parsed.items;
  } catch {
    return [];
  }
}

function writeCachedCandles(
  symbol: string,
  timeframe: WillTradeTimeframe,
  candles: WillTradeCandle[],
) {
  try {
    if (!candles.length) return;
    const key = candleCacheKey(symbol, timeframe);
    const trimmed = candles.slice(-MAX_CACHED_CANDLES_PER_BUCKET);
    window.localStorage.setItem(key, JSON.stringify({ts: Date.now(), items: trimmed}));
    let lru: string[] = [];
    try {
      const rawLru = window.localStorage.getItem(CANDLE_INDEX_KEY);
      if (rawLru) lru = JSON.parse(rawLru) as string[];
    } catch {
      lru = [];
    }
    const nextLru = [key, ...lru.filter((k) => k !== key)];
    while (nextLru.length > MAX_CACHED_CANDLE_BUCKETS) {
      const evicted = nextLru.pop();
      if (evicted) window.localStorage.removeItem(evicted);
    }
    window.localStorage.setItem(CANDLE_INDEX_KEY, JSON.stringify(nextLru));
  } catch {
    // ignore storage quota
  }
}

function mergeCandlesSorted(
  older: WillTradeCandle[],
  newer: WillTradeCandle[],
): WillTradeCandle[] {
  const byTime = new Map<number, WillTradeCandle>();
  for (const c of older) {
    if (c && Number.isFinite(c.time)) byTime.set(c.time, c);
  }
  for (const c of newer) {
    if (c && Number.isFinite(c.time)) byTime.set(c.time, c);
  }
  const merged = Array.from(byTime.values()).sort((a, b) => a.time - b.time);
  return merged.length > MAX_CANDLES_IN_MEMORY
    ? merged.slice(-MAX_CANDLES_IN_MEMORY)
    : merged;
}

interface CandleBucketState {
  symbol: string;
  timeframe: WillTradeTimeframe;
  items: WillTradeCandle[];
}

export function useWillTradeMarket(
  activeSymbol: string,
  timeframe: WillTradeTimeframe,
) {
  const [markets, setMarkets] = useState<WillTradeMarketItem[]>(() => {
    if (typeof window === 'undefined') return buildStaticFallbackMarkets();
    const cached = readCachedMarkets().map((m) => applyMarketSchedule(m));
    return cached.length > 0 ? cached : buildStaticFallbackMarkets();
  });
  const [candleState, setCandleState] = useState<CandleBucketState>(() => {
    const cached =
      typeof window !== 'undefined'
        ? readCachedCandles(activeSymbol, timeframe)
        : [];
    return {
      symbol: activeSymbol,
      timeframe,
      items: cached,
    };
  });
  const [candlesLoading, setCandlesLoading] = useState<boolean>(
    () =>
      !(
        typeof window !== 'undefined' &&
        readCachedCandles(activeSymbol, timeframe).length > 0
      ),
  );
  const [loadingMoreHistory, setLoadingMoreHistory] = useState<boolean>(false);
  const [candleSource, setCandleSource] = useState<string>('live');
  const [wsConnected, setWsConnected] = useState<boolean>(false);

  const abortRef = useRef<AbortController | null>(null);
  const historyAbortRef = useRef<AbortController | null>(null);
  const requestSeqRef = useRef<number>(0);
  const loadingHistoryRef = useRef<boolean>(false);
  const lastHistoryBeforeRef = useRef<number>(0);
  const candlesRef = useRef<WillTradeCandle[]>([]);
  const activeKeyRef = useRef<string>(`${activeSymbol}:${timeframe}`);
  const extraMarketsRef = useRef<Map<string, WillTradeMarketItem>>(new Map());

  const candles =
    candleState.symbol === activeSymbol && candleState.timeframe === timeframe
      ? candleState.items
      : [];

  const registerMarket = useCallback((item: WillTradeMarketItem) => {
    const key = item.symbol.trim().toUpperCase();
    extraMarketsRef.current.set(key, item);
    setMarkets((prev) => {
      if (prev.some((m) => m.symbol === key)) return prev;
      return [...prev, item];
    });
  }, []);

  useEffect(() => {
    candlesRef.current = candles;
  }, [candles]);

  const loadMarkets = useCallback(async () => {
    const nowMs = Date.now();
    setMarkets((prev) => {
      const base = prev.length > 0 ? prev : buildStaticFallbackMarkets(nowMs);
      const nextList = base.map((m) => applyMarketSchedule(m, nowMs));
      writeCachedMarkets(nextList);
      return nextList;
    });
  }, []);

  const loadCandles = useCallback(
    async (sym: string, tf: WillTradeTimeframe, silent = false) => {
      if (abortRef.current) {
        abortRef.current.abort();
      }
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      const reqSeq = ++requestSeqRef.current;
      const reqKey = `${sym}:${tf}`;
      if (!silent) {
        setCandlesLoading(true);
        lastHistoryBeforeRef.current = 0;
      }
      try {
        const data = await fetchPublicFallbackCandles(sym, tf, ctrl.signal);
        if (activeKeyRef.current !== reqKey || requestSeqRef.current !== reqSeq) {
          return;
        }
        if (Array.isArray(data.candles)) {
          if (data.candles.length === 0) {
            if (!silent) setCandleState({symbol: sym, timeframe: tf, items: []});
            if (data.source) setCandleSource(data.source);
            return;
          }
          const incoming = data.candles.filter(
            (c) =>
              c &&
              Number.isFinite(c.time) &&
              Number.isFinite(c.open) &&
              Number.isFinite(c.high) &&
              Number.isFinite(c.low) &&
              Number.isFinite(c.close) &&
              c.close > 0,
          );
          setCandleState((prev) => {
            const sameBucket = prev.symbol === sym && prev.timeframe === tf;
            if (!silent || !sameBucket || prev.items.length === 0) {
              return {symbol: sym, timeframe: tf, items: incoming};
            }
            const oldestIncomingTime = incoming[0]?.time ?? 0;
            const olderKept = prev.items.filter((c) => c.time < oldestIncomingTime);
            const nextItems =
              olderKept.length > 0
                ? mergeCandlesSorted(olderKept, incoming)
                : incoming;
            writeCachedCandles(sym, tf, nextItems);
            return {
              symbol: sym,
              timeframe: tf,
              items: nextItems,
            };
          });
          if (incoming.length > 0) writeCachedCandles(sym, tf, incoming);
          if (data.source) setCandleSource(data.source);
        }
      } catch (err) {
        if ((err as Error)?.name !== 'AbortError') {
          // ignore transient error
        }
      } finally {
        if (
          !silent &&
          activeKeyRef.current === reqKey &&
          requestSeqRef.current === reqSeq
        ) {
          setCandlesLoading(false);
        }
      }
    },
    [],
  );

  // Seamless infinite scrollback into the past when the user pans near the left edge
  const loadMoreHistory = useCallback(async () => {
    if (loadingHistoryRef.current) return;
    const current = candlesRef.current;
    if (current.length === 0 || current.length >= MAX_CANDLES_IN_MEMORY) return;
    const oldest = current[0];
    if (!oldest || !Number.isFinite(oldest.time)) return;
    if (lastHistoryBeforeRef.current === oldest.time) return;

    const reqKey = activeKeyRef.current;
    loadingHistoryRef.current = true;
    lastHistoryBeforeRef.current = oldest.time;
    setLoadingMoreHistory(true);

    if (historyAbortRef.current) {
      historyAbortRef.current.abort();
    }
    const ctrl = new AbortController();
    historyAbortRef.current = ctrl;

    try {
      const url = `/api/will-trade/candles?symbol=${encodeURIComponent(activeSymbol)}&tf=${encodeURIComponent(timeframe)}&before=${encodeURIComponent(String(oldest.time))}&anchor=${encodeURIComponent(String(oldest.open))}`;
      const res = await fetch(url, {cache: 'no-store', signal: ctrl.signal});
      if (!res.ok) return;
      const data = (await res.json()) as {
        ok?: boolean;
        candles?: WillTradeCandle[];
      };
      if (activeKeyRef.current !== reqKey) return;
      if (Array.isArray(data.candles) && data.candles.length > 0) {
        const olderBatch = data.candles.filter((c) => c.time < oldest.time);
        if (olderBatch.length > 0) {
          setCandleState((prev) => {
            if (prev.symbol !== activeSymbol || prev.timeframe !== timeframe) {
              return prev;
            }
            return {
              ...prev,
              items: mergeCandlesSorted(olderBatch, prev.items),
            };
          });
        }
      }
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        lastHistoryBeforeRef.current = 0;
      }
    } finally {
      loadingHistoryRef.current = false;
      if (activeKeyRef.current === reqKey) {
        setLoadingMoreHistory(false);
      }
    }
  }, [activeSymbol, timeframe]);

  // Fast 1.5s server market polling for live real-time SVRA/USD, Crypto fallback & authentic market-hours status
  useEffect(() => {
    void loadMarkets();
    const t = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadMarkets();
      }
    }, 1_500);
    return () => window.clearInterval(t);
  }, [loadMarkets]);

  // Direct sub-second Binance Public WebSocket stream for 24/7 Crypto (batched at 180ms to avoid mobile re-render storms)
  useEffect(() => {
    const pendingTicks = new Map<
      string,
      {price: number; prev_close: number; change_pct: number; updated_at: number}
    >();
    let flushTimer: number | null = null;

    const flushTicks = () => {
      flushTimer = null;
      if (pendingTicks.size === 0) return;
      const snapshot = new Map(pendingTicks);
      pendingTicks.clear();
      setMarkets((prev) => {
        let changed = false;
        const next = prev.map((m) => {
          if (m.marketOpen === false) return m;
          const tick = snapshot.get(m.symbol);
          if (!tick || !(tick.price > 0) || m.price === tick.price) return m;
          changed = true;
          return {
            ...m,
            price: tick.price,
            prevClose: tick.prev_close || m.prevClose,
            changePct: tick.change_pct,
            updatedAt: tick.updated_at,
            source: 'binance-ws',
          };
        });
        return changed ? next : prev;
      });
    };

    const disconnect = connectBinanceLiveStream({
      onStatusChange: (connected) => setWsConnected(connected),
      onTicks: (ticks) => {
        if (!ticks.length) return;
        for (const t of ticks) {
          if (t.price > 0) pendingTicks.set(t.symbol, t);
        }
        if (flushTimer === null) {
          flushTimer = window.setTimeout(flushTicks, 180);
        }
      },
    });
    return () => {
      if (flushTimer !== null) window.clearTimeout(flushTimer);
      disconnect();
    };
  }, []);

  const activeMarket =
    markets.find((m) => m.symbol === activeSymbol) ?? null;

  const activeMarketOpen = activeMarket
    ? activeMarket.marketOpen !== false
    : getMarketScheduleStatus(activeSymbol).marketOpen;

  // Periodic 15s real-time ET clock watcher: detects market open/close transitions
  // automatically without page reload, freezing or resuming feeds immediately.
  const prevActiveOpenRef = useRef<boolean>(activeMarketOpen);
  useEffect(() => {
    const t = window.setInterval(() => {
      const nowMs = Date.now();
      setMarkets((prev) => {
        let changed = false;
        const next = prev.map((m) => {
          const sched = getMarketScheduleStatus(m.symbol, m.category, nowMs);
          if (
            m.marketOpen !== sched.marketOpen ||
            m.sessionLabel !== sched.sessionLabel ||
            m.nextSessionText !== sched.nextSessionText
          ) {
            changed = true;
            return {
              ...m,
              marketOpen: sched.marketOpen,
              sessionLabel: sched.sessionLabel,
              nextSessionText: sched.nextSessionText,
              source: sched.marketOpen ? m.source : 'market-closed',
            };
          }
          return m;
        });
        return changed ? next : prev;
      });
    }, 15_000);
    return () => window.clearInterval(t);
  }, []);

  // Auto-resume live data immediately when active market transitions from Closed -> Open
  useEffect(() => {
    const wasOpen = prevActiveOpenRef.current;
    prevActiveOpenRef.current = activeMarketOpen;
    if (!wasOpen && activeMarketOpen) {
      void loadMarkets();
      void loadCandles(activeSymbol, timeframe, true);
    }
  }, [activeMarketOpen, activeSymbol, timeframe, loadMarkets, loadCandles]);

  // Load real candles immediately on symbol or timeframe switch (instant cache hydration + silent refresh).
  // When the active market is CLOSED, fetch historical candles once and DO NOT poll for new bars.
  useEffect(() => {
    activeKeyRef.current = `${activeSymbol}:${timeframe}`;
    requestSeqRef.current += 1;
    const cached = readCachedCandles(activeSymbol, timeframe);
    setCandleState({symbol: activeSymbol, timeframe, items: cached});
    setCandlesLoading(cached.length === 0);
    setCandleSource(cached.length > 0 ? 'live' : 'loading');
    loadingHistoryRef.current = false;
    lastHistoryBeforeRef.current = 0;
    setLoadingMoreHistory(false);
    if (abortRef.current) abortRef.current.abort();
    if (historyAbortRef.current) historyAbortRef.current.abort();

    void loadCandles(activeSymbol, timeframe, cached.length > 0);

    if (!activeMarketOpen) {
      return () => {
        if (abortRef.current) abortRef.current.abort();
        if (historyAbortRef.current) historyAbortRef.current.abort();
      };
    }

    const refreshMs =
      timeframe === '1m' || timeframe === '3m' ? 8_000 : 15_000;
    const t = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadCandles(activeSymbol, timeframe, true);
      }
    }, refreshMs);
    return () => {
      window.clearInterval(t);
      if (abortRef.current) abortRef.current.abort();
      if (historyAbortRef.current) historyAbortRef.current.abort();
    };
  }, [activeSymbol, timeframe, activeMarketOpen, loadCandles]);

  // Direct 24/7 real-time Binance kline WebSocket stream for open Crypto pairs
  useEffect(() => {
    if (!activeMarketOpen) return;
    const binancePair = resolveInternalBinancePair(activeSymbol);
    if (!binancePair) return;
    const binanceInterval = BINANCE_WS_TF_MAP[timeframe];
    if (!binanceInterval) return;

    const disconnectKline = connectBinanceKlineStream({
      binancePair,
      symbol: activeSymbol,
      binanceInterval,
      onKline: (kline) => {
        if (activeKeyRef.current !== `${activeSymbol}:${timeframe}`) return;
        setCandleState((prev) => {
          if (
            prev.symbol !== activeSymbol ||
            prev.timeframe !== timeframe ||
            prev.items.length === 0
          ) {
            return prev;
          }
          const last = prev.items[prev.items.length - 1];
          if (!last || kline.time < last.time) return prev;
          const bar: WillTradeCandle = {
            time: kline.time,
            open: kline.open,
            high: kline.high,
            low: kline.low,
            close: kline.close,
            volume: kline.volume,
          };
          if (kline.time > last.time) {
            const merged = [...prev.items, bar];
            return {
              ...prev,
              items:
                merged.length > MAX_CANDLES_IN_MEMORY
                  ? merged.slice(-MAX_CANDLES_IN_MEMORY)
                  : merged,
            };
          }
          const nextItems = prev.items.slice();
          nextItems[nextItems.length - 1] = bar;
          return {...prev, items: nextItems};
        });
      },
    });
    return () => disconnectKline();
  }, [activeSymbol, timeframe, activeMarketOpen]);

  // Live candle-bar rollover & real-time OHLC update ONLY when market is OPEN and strictly bound to activeSymbol
  useEffect(() => {
    if (
      !activeMarket ||
      !activeMarketOpen ||
      activeMarket.symbol !== activeSymbol ||
      activeMarket.marketOpen === false ||
      !isExecutableQuote(activeMarket.source, activeMarket.updatedAt)
    ) {
      return;
    }
    const livePrice = activeMarket.price ?? 0;
    if (!(livePrice > 0) || !Number.isFinite(livePrice)) return;
    const stepMs = TF_DURATION_MS[timeframe] ?? 60_000;
    if (!activeMarket.updatedAt || Date.now() - activeMarket.updatedAt > 30_000) {
      return;
    }
    const nowBucket = Math.floor(activeMarket.updatedAt / stepMs) * stepMs;

    setCandleState((prev) => {
      if (
        prev.symbol !== activeSymbol ||
        prev.timeframe !== timeframe ||
        prev.items.length === 0
      ) {
        return prev;
      }
      const last = prev.items[prev.items.length - 1];
      if (!last || nowBucket < last.time) return prev;
      // Sanity guard: never allow cross-symbol or corrupted >25% single-tick jump to distort Y-scale
      if (last.close > 0 && Math.abs(livePrice - last.close) / last.close > 0.25) {
        return prev;
      }
      if (nowBucket > last.time) {
        const nextOpen = last.close > 0 ? last.close : livePrice;
        const nextBar: WillTradeCandle = {
          time: nowBucket,
          open: nextOpen,
          high: Math.max(nextOpen, livePrice),
          low: Math.min(nextOpen, livePrice),
          close: livePrice,
          volume: 0,
        };
        const merged = [...prev.items, nextBar];
        return {
          ...prev,
          items:
            merged.length > MAX_CANDLES_IN_MEMORY
              ? merged.slice(-MAX_CANDLES_IN_MEMORY)
              : merged,
        };
      }
      if (
        last.close === livePrice &&
        last.high >= livePrice &&
        last.low <= livePrice
      ) {
        return prev;
      }
      const nextItems = prev.items.slice();
      nextItems[nextItems.length - 1] = {
        ...last,
        close: livePrice,
        high: Math.max(last.high, livePrice),
        low: Math.min(last.low, livePrice),
      };
      return {...prev, items: nextItems};
    });
  }, [
    activeSymbol,
    activeMarketOpen,
    activeMarket?.symbol,
    activeMarket?.price,
    activeMarket?.updatedAt,
    activeMarket?.marketOpen,
    activeMarket?.source,
    timeframe,
  ]);

  return {
    markets,
    activeMarket,
    candles,
    candlesLoading,
    loadingMoreHistory,
    candleSource,
    wsConnected,
    loadMoreHistory,
    registerMarket,
    refreshCandles: () => void loadCandles(activeSymbol, timeframe, false),
  };
}

