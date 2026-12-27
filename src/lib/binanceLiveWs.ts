/**
 * Direct client-side Binance Public WebSocket stream for real-time sub-second crypto ticks.
 * Batches incoming miniTicker frames every 1000ms to keep React state & portfolio updates smooth.
 * Falls back silently to the server's Binance REST + CoinGecko engine if WebSocket is unavailable.
 */

export interface LiveCryptoTick {
  symbol: string;
  price: number;
  prev_close: number;
  change_pct: number;
  source: 'binance';
  as_of: number;
  updated_at: number;
}

const STREAM_PAIR_TO_SYMBOL: Record<string, string> = {
  BTCUSDT: 'BTC',
  ETHUSDT: 'ETH',
  SOLUSDT: 'SOL',
  BNBUSDT: 'BNB',
  XRPUSDT: 'XRP',
  DOGEUSDT: 'DOGE',
  ADAUSDT: 'ADA',
  AVAXUSDT: 'AVAX',
  TRXUSDT: 'TRX',
  LINKUSDT: 'LINK',
  DOTUSDT: 'DOT',
  LTCUSDT: 'LTC',
  BCHUSDT: 'BCH',
  UNIUSDT: 'UNI',
  ATOMUSDT: 'ATOM',
  NEARUSDT: 'NEAR',
  APTUSDT: 'APT',
  ARBUSDT: 'ARB',
  OPUSDT: 'OP',
  SUIUSDT: 'SUI',
  TONUSDT: 'TON',
  AAVEUSDT: 'AAVE',
  XLMUSDT: 'XLM',
  HBARUSDT: 'HBAR',
  TAOUSDT: 'TAO',
  SHIBUSDT: 'SHIB',
  PEPEUSDT: 'PEPE',
  WIFUSDT: 'WIF',
  BONKUSDT: 'BONK',
  FLOKIUSDT: 'FLOKI',
  TRUMPUSDT: 'TRUMP',
};

const BINANCE_WS_STREAMS = Object.keys(STREAM_PAIR_TO_SYMBOL)
  .map((p) => `${p.toLowerCase()}@miniTicker`)
  .join('/');

export interface LiveBinanceKline {
  symbol: string;
  time: number; // ms epoch aligned to bucket
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  isClosed: boolean;
  eventTime: number;
}

/**
 * Direct Binance Exchange WebSocket kline stream for authentic real-time OHLCV
 * candlestick formation (exact open, high, low, close, volume directly from Binance).
 */
export function connectBinanceKlineStream(params: {
  binancePair: string;
  symbol: string;
  binanceInterval: string;
  onKline: (kline: LiveBinanceKline) => void;
}): () => void {
  if (typeof window === 'undefined' || typeof WebSocket === 'undefined') {
    return () => {};
  }

  let closed = false;
  let ws: WebSocket | null = null;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  let backoffMs = 1500;
  let latestPending: LiveBinanceKline | null = null;

  const streamName = `${params.binancePair.toLowerCase()}@kline_${params.binanceInterval}`;

  // Flush at up to ~4fps (250ms) so live candle wicks move smoothly without thrashing React
  const flushTimer = window.setInterval(() => {
    if (closed || !latestPending) return;
    if (typeof document !== 'undefined' && document.hidden) {
      latestPending = null;
      return;
    }
    const next = latestPending;
    latestPending = null;
    params.onKline(next);
  }, 250);

  const openSocket = () => {
    if (closed) return;
    try {
      ws = new WebSocket(`wss://stream.binance.com:9443/ws/${streamName}`);
      ws.onopen = () => {
        if (closed) {
          ws?.close();
          return;
        }
        backoffMs = 1500;
      };
      ws.onmessage = (event) => {
        if (closed || typeof event.data !== 'string') return;
        try {
          const msg = JSON.parse(event.data) as {
            E?: number;
            k?: {
              t?: number;
              o?: string;
              h?: string;
              l?: string;
              c?: string;
              v?: string;
              x?: boolean;
            };
          };
          const k = msg?.k;
          if (!k || typeof k.t !== 'number') return;
          const open = Number(k.o);
          const high = Number(k.h);
          const low = Number(k.l);
          const close = Number(k.c);
          const volume = Number(k.v) || 0;
          if (!(open > 0 && high > 0 && low > 0 && close > 0)) return;
          const frame: LiveBinanceKline = {
            symbol: params.symbol,
            time: k.t,
            open,
            high,
            low,
            close,
            volume,
            isClosed: Boolean(k.x),
            eventTime: typeof msg.E === 'number' && msg.E > 0 ? msg.E : Date.now(),
          };
          if (frame.isClosed) {
            latestPending = null;
            params.onKline(frame);
          } else {
            latestPending = frame;
          }
        } catch {
          // Ignore malformed kline frame
        }
      };
      ws.onerror = () => {
        // Handled by onclose reconnect
      };
      ws.onclose = () => {
        ws = null;
        if (!closed) {
          reconnectTimer = setTimeout(openSocket, backoffMs);
          backoffMs = Math.min(backoffMs * 2, 20_000);
        }
      };
    } catch {
      if (!closed) {
        reconnectTimer = setTimeout(openSocket, backoffMs);
        backoffMs = Math.min(backoffMs * 2, 20_000);
      }
    }
  };

  openSocket();

  return () => {
    closed = true;
    window.clearInterval(flushTimer);
    if (reconnectTimer) clearTimeout(reconnectTimer);
    if (ws) {
      try {
        ws.close();
      } catch {
        // ignore
      }
      ws = null;
    }
  };
}

export function connectBinanceLiveStream(callbacks: {
  onTicks: (ticks: LiveCryptoTick[]) => void;
  onStatusChange?: (connected: boolean) => void;
}): () => void {
  if (typeof window === 'undefined' || typeof WebSocket === 'undefined') {
    return () => {};
  }

  let closed = false;
  let ws: WebSocket | null = null;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  let backoffMs = 2000;

  const pending = new Map<string, LiveCryptoTick>();

  const flushTimer = window.setInterval(() => {
    if (closed || pending.size === 0) return;
    if (typeof document !== 'undefined' && document.hidden) {
      pending.clear();
      return;
    }
    const batch = Array.from(pending.values());
    pending.clear();
    callbacks.onTicks(batch);
  }, 500);

  const openSocket = () => {
    if (closed) return;
    try {
      const url = `wss://stream.binance.com:9443/stream?streams=${BINANCE_WS_STREAMS}`;
      ws = new WebSocket(url);

      ws.onopen = () => {
        if (closed) {
          ws?.close();
          return;
        }
        backoffMs = 2000;
        callbacks.onStatusChange?.(true);
      };

      ws.onmessage = (event) => {
        if (closed || typeof event.data !== 'string') return;
        try {
          const msg = JSON.parse(event.data) as {
            data?: {s?: string; c?: string; o?: string; E?: number};
          };
          const d = msg?.data;
          if (!d || !d.s) return;
          const sym = STREAM_PAIR_TO_SYMBOL[d.s.toUpperCase()];
          if (!sym) return;
          const price = Number(d.c);
          const open24h = Number(d.o);
          if (!Number.isFinite(price) || price <= 0) return;
          const prevClose =
            Number.isFinite(open24h) && open24h > 0 ? open24h : price;
          const changePct =
            prevClose > 0
              ? Number((((price - prevClose) / prevClose) * 100).toFixed(4))
              : 0;
          const now = Date.now();
          pending.set(sym, {
            symbol: sym,
            price,
            prev_close: prevClose,
            change_pct: changePct,
            source: 'binance',
            as_of: typeof d.E === 'number' && d.E > 0 ? d.E : now,
            updated_at: now,
          });
        } catch {
          // Ignore malformed frame
        }
      };

      ws.onerror = () => {
        callbacks.onStatusChange?.(false);
      };

      ws.onclose = () => {
        callbacks.onStatusChange?.(false);
        ws = null;
        if (!closed) {
          reconnectTimer = setTimeout(openSocket, backoffMs);
          backoffMs = Math.min(backoffMs * 2, 30_000);
        }
      };
    } catch {
      callbacks.onStatusChange?.(false);
      if (!closed) {
        reconnectTimer = setTimeout(openSocket, backoffMs);
        backoffMs = Math.min(backoffMs * 2, 30_000);
      }
    }
  };

  openSocket();

  return () => {
    closed = true;
    window.clearInterval(flushTimer);
    if (reconnectTimer) clearTimeout(reconnectTimer);
    if (ws) {
      try {
        ws.close();
      } catch {
        // Ignore close errors
      }
      ws = null;
    }
    callbacks.onStatusChange?.(false);
  };
}
