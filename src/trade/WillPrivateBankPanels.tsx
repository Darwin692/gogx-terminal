import {
  ChevronDown,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import React, {useMemo, useState} from 'react';
import {
  formatTradePrice,
  formatUsdMoney,
  type WillTradeMarketItem,
} from './tradeTypes';

/* ============================================================================
 * 1. LIGHT-MODE WATCHLIST PANEL (Left Column — Image 3 1:1)
 * ========================================================================== */

interface WillWatchlistPanelProps {
  markets: WillTradeMarketItem[];
  activeSymbol: string;
  onSelectSymbol: (symbol: string) => void;
}

const DEFAULT_WATCHLIST_ORDER = [
  'SVRA',
  'EURUSD',
  'GBPUSD',
  'USDCHF',
  'XAUUSD',
  'SPX500',
  'BTCUSD',
  'ETHUSD',
  'US100',
];

function MiniSparkline({
  points,
  positive,
}: {
  points: number[];
  positive: boolean;
}) {
  const safePts = useMemo(() => {
    if (points && points.length >= 2) return points;
    return positive
      ? [10, 11, 10.6, 12.2, 11.8, 13.4, 13.9]
      : [14, 13.4, 13.8, 12.1, 12.6, 11.2, 10.7];
  }, [points, positive]);

  const pathD = useMemo(() => {
    const min = Math.min(...safePts);
    const max = Math.max(...safePts);
    const span = max - min || 1;
    const w = 28;
    const h = 14;
    return safePts
      .map((v, i) => {
        const x = (i / Math.max(1, safePts.length - 1)) * w;
        const y = h - 1.5 - ((v - min) / span) * (h - 3);
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [safePts]);

  return (
    <svg
      width="28"
      height="14"
      viewBox="0 0 28 14"
      className="shrink-0 overflow-visible"
      aria-hidden="true"
    >
      <path
        d={pathD}
        fill="none"
        stroke={positive ? '#16A37A' : '#E03E4E'}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export const WillWatchlistPanel: React.FC<WillWatchlistPanelProps> = React.memo(
  ({markets, activeSymbol, onSelectSymbol}) => {
    const [query, setQuery] = useState('');
    const [onlyPositive, setOnlyPositive] = useState(false);

    const visibleMarkets = useMemo(() => {
      const q = query.trim().toLowerCase();
      const sorted = [...markets].sort((a, b) => {
        const ia = DEFAULT_WATCHLIST_ORDER.indexOf(a.symbol);
        const ib = DEFAULT_WATCHLIST_ORDER.indexOf(b.symbol);
        if (ia !== -1 && ib !== -1) return ia - ib;
        if (ia !== -1) return -1;
        if (ib !== -1) return 1;
        return a.pair.localeCompare(b.pair);
      });

      return sorted.filter((m) => {
        if (onlyPositive && m.changePct < 0) return false;
        if (!q) return true;
        return (
          m.symbol.toLowerCase().includes(q) ||
          m.pair.toLowerCase().includes(q) ||
          m.name.toLowerCase().includes(q)
        );
      });
    }, [markets, query, onlyPositive]);

    return (
      <aside
        data-testid="will-watchlist-panel"
        className="w-[228px] shrink-0 bg-[#0E1015] border-r border-[#222630] flex flex-col min-h-0 select-none text-[#E2E8F0]"
      >
        {/* Header */}
        <div className="px-2.5 pt-3 pb-2.5 border-b border-[#1E222C]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold tracking-[0.07em] uppercase text-[#F1F5F9]">
              WATCHLIST
            </span>
            <span className="text-[10px] font-mono font-semibold text-[#8B94A6] tabular-nums">
              {visibleMarkets.length}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <div className="relative flex-1 min-w-0">
              <Search
                className="w-3.5 h-3.5 text-[#64748B] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                strokeWidth={1.6}
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search symbol..."
                className="w-full h-[30px] pl-8 pr-2 rounded-[6px] bg-[#161922] border border-[#282D3A] focus:border-[#3B82F6] text-[11.5px] text-white placeholder:text-[#64748B] outline-none transition-colors"
              />
            </div>
            <button
              type="button"
              onClick={() => setOnlyPositive((v) => !v)}
              title={
                onlyPositive
                  ? 'Showing gainers only — click to show all'
                  : 'Filter positive movers'
              }
              className={`w-[30px] h-[30px] rounded-[6px] border flex items-center justify-center cursor-pointer transition-colors shrink-0 ${
                onlyPositive
                  ? 'bg-[#16A37A]/20 border-[#16A37A]/60 text-[#34D399]'
                  : 'bg-[#161922] border-[#282D3A] text-[#94A3B8] hover:text-white'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" strokeWidth={1.6} />
            </button>
          </div>
        </div>

        {/* Column headers */}
        <div className="px-2.5 py-1.5 border-b border-[#1E222C] flex items-center justify-between text-[10px] font-medium text-[#64748B]">
          <span>Symbol</span>
          <div className="flex items-center gap-2.5">
            <span>Price</span>
            <span className="w-[44px] text-right">Change %</span>
          </div>
        </div>

        {/* Symbol Rows */}
        <div className="flex-1 overflow-y-auto divide-y divide-[#181C24] [scrollbar-width:thin] [scrollbar-color:#2D3342_transparent]">
          {visibleMarkets.map((item) => {
            const isActive = item.symbol === activeSymbol;
            const isPos = item.changePct >= 0;
            return (
              <button
                key={item.symbol}
                type="button"
                data-testid={`watchlist-row-${item.symbol}`}
                onClick={() => onSelectSymbol(item.symbol)}
                className={`w-full px-3 py-2.5 flex items-center justify-between gap-1.5 text-left cursor-pointer transition-colors relative ${
                  isActive
                    ? 'bg-[#171C27]'
                    : 'bg-[#0E1015] hover:bg-[#141720]'
                }`}
              >
                {isActive && (
                  <span className="absolute left-0 top-1 bottom-1 w-[2.5px] rounded-r bg-[#E5A952]" />
                )}

                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-[11.5px] font-bold text-[#F1F5F9] truncate">
                    {item.pair}
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <MiniSparkline points={item.sparkline} positive={isPos} />
                  <div className="text-right font-mono tabular-nums">
                    <div className="text-[11px] font-semibold text-white leading-tight">
                      {formatTradePrice(item.price, item.decimals)}
                    </div>
                  </div>
                  <span
                    className={`w-[44px] text-right font-mono text-[10.5px] font-semibold tabular-nums ${
                      isPos ? 'text-[#16A37A]' : 'text-[#E03E4E]'
                    }`}
                  >
                    {isPos ? '+' : ''}
                    {item.changePct.toFixed(2)}%
                  </span>
                </div>
              </button>
            );
          })}
          {visibleMarkets.length === 0 && (
            <div className="px-3 py-6 text-center text-[11px] text-[#64748B]">
              No results for &ldquo;{query}&rdquo;
            </div>
          )}
        </div>
      </aside>
    );
  },
);

/* ============================================================================
 * 2. RIGHT COLUMN: BOLETA DE ÓRDENES (ORDER TICKET) + MARKET DEPTH / ORDER BOOK
 * ========================================================================== */

interface WillOrderTicketAndDepthPanelProps {
  activeMarket: WillTradeMarketItem;
  askPrice: number;
  bidPrice: number;
  decimals: number;
  maxLeverage: number;
  riskUsd: string;
  onChangeRiskUsd: (val: string) => void;
  disabled: boolean;
  onInstantBuy: () => void;
  onInstantSell: () => void;
  onPlaceTicketOrder: (params: {
    side: 'buy' | 'sell';
    orderType: 'market' | 'limit' | 'stop';
    riskUsd: number;
    stopLoss: number | null;
    takeProfit: number | null;
    limitPrice?: number;
  }) => void;
}

export const WillOrderTicketAndDepthPanel: React.FC<
  WillOrderTicketAndDepthPanelProps
> = React.memo(
  ({
    activeMarket,
    askPrice,
    bidPrice,
    decimals,
    maxLeverage,
    riskUsd,
    onChangeRiskUsd,
    disabled,
    onPlaceTicketOrder,
  }) => {
    const [ticketType, setTicketType] = useState<'market' | 'limit' | 'stop'>(
      'market',
    );
    const [selectedSide, setSelectedSide] = useState<'buy' | 'sell'>('buy');
    const [lotsInput, setLotsInput] = useState('0.50');
    const [slInput, setSlInput] = useState('');
    const [tpInput, setTpInput] = useState('');
    const [entryInput, setEntryInput] = useState('');

    const parsedRisk = Math.max(1, Number(riskUsd) || 25);
    const midPrice =
      askPrice > 0 && bidPrice > 0
        ? (askPrice + bidPrice) / 2
        : activeMarket.price;
    const spread = Math.max(0, askPrice - bidPrice);
    const effectiveLev = Math.max(1, Math.min(maxLeverage || 10, 100));
    const estMargin = useMemo(() => {
      const lots = Math.max(0.01, Number(lotsInput) || 0.5);
      const notional = Math.max(parsedRisk * 2, lots * midPrice * 2);
      return Math.max(parsedRisk, notional / effectiveLev);
    }, [lotsInput, midPrice, parsedRisk, effectiveLev]);

    // Deterministic, live-anchored institutional order book levels
    const depthBook = useMemo(() => {
      const baseBid = bidPrice > 0 ? bidPrice : activeMarket.price * 0.9996;
      const baseAsk = askPrice > 0 ? askPrice : activeMarket.price * 1.0004;
      const step = Math.max(
        baseBid * 0.00018,
        Math.pow(10, -Math.min(4, Math.max(2, decimals))),
      );

      const upper = [
        {bidSize: 200, askSize: 160, mult: 0},
        {bidSize: 210, askSize: 241, mult: 1},
        {bidSize: 200, askSize: 310, mult: 2},
        {bidSize: 250, askSize: 350, mult: 3},
        {bidSize: 250, askSize: 357, mult: 4},
      ].map((row, idx) => ({
        id: `u-${idx}`,
        bidPrice: baseBid - row.mult * step,
        bidSize: row.bidSize,
        askSize: row.askSize,
        askPrice: baseAsk + row.mult * step,
      }));

      const lower = [
        {bidSize: 100, askSize: 151, mult: 5},
        {bidSize: 200, askSize: 200, mult: 6},
        {bidSize: 230, askSize: 200, mult: 7},
        {bidSize: 250, askSize: 275, mult: 8},
        {bidSize: 235, askSize: 267, mult: 9},
      ].map((row, idx) => ({
        id: `l-${idx}`,
        bidPrice: baseBid - row.mult * step,
        bidSize: row.bidSize,
        askSize: row.askSize,
        askPrice: baseAsk + row.mult * step,
      }));

      return {upper, lower, maxSize: 380};
    }, [askPrice, bidPrice, activeMarket.price, decimals]);

    const handlePlaceSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      if (disabled) return;
      const slNum = Number(slInput);
      const tpNum = Number(tpInput);
      const limitNum = Number(entryInput);
      onPlaceTicketOrder({
        side: selectedSide,
        orderType: ticketType,
        riskUsd: parsedRisk,
        stopLoss: Number.isFinite(slNum) && slNum > 0 ? slNum : null,
        takeProfit: Number.isFinite(tpNum) && tpNum > 0 ? tpNum : null,
        limitPrice:
          ticketType !== 'market' && Number.isFinite(limitNum) && limitNum > 0
            ? limitNum
            : undefined,
      });
    };

    return (
      <aside
        data-testid="will-order-ticket-panel"
        className="w-[288px] shrink-0 bg-[#0E1015] border-l border-[#222630] flex flex-col min-h-0 overflow-y-auto select-none text-[#F1F5F9]"
      >
        {/* TOP: BOLETA DE ÓRDENES (ORDER TICKET) */}
        <form
          onSubmit={handlePlaceSubmit}
          className="px-3.5 pt-3 pb-3 border-b border-[#222630] space-y-2.5 shrink-0"
        >
          {/* Header */}
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-[11.5px] font-bold tracking-[0.05em] text-white leading-tight">
                ORDER TICKET
              </h2>
              <p className="text-[9.5px] font-medium uppercase tracking-[0.08em] text-[#64748B] mt-0.5">
                INSTITUTIONAL EXECUTION
              </p>
            </div>
            <span className="text-[11.5px] font-bold text-[#E5A952] font-mono">
              {activeMarket.pair}
            </span>
          </div>

          {/* Market | Limit | Stop Segmented Tabs */}
          <div className="grid grid-cols-3 gap-1 p-0.5 rounded-[6px] bg-[#161922] border border-[#262B36]">
            {(
              [
                {id: 'market', label: 'Market'},
                {id: 'limit', label: 'Limit'},
                {id: 'stop', label: 'Stop'},
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTicketType(t.id)}
                className={`h-[26px] rounded-[5px] text-[11px] font-semibold transition-all cursor-pointer ${
                  ticketType === t.id
                    ? 'bg-[#262C38] text-white'
                    : 'text-[#8B94A6] hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* BUY (Green) & SELL (Crimson) Squared-Slightly-Rounded Buttons */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              data-testid="will-ticket-buy-btn"
              aria-pressed={selectedSide === 'buy'}
              disabled={disabled}
              onClick={() => setSelectedSide('buy')}
              className={`h-[38px] rounded-[6px] bg-[#2F9E4E] hover:bg-[#288B44] active:scale-[0.98] disabled:opacity-50 text-white text-[11.5px] font-bold font-mono tabular-nums flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                selectedSide === 'buy'
                  ? 'ring-2 ring-[#4ADE80]/55 opacity-100'
                  : 'opacity-65 hover:opacity-90'
              }`}
            >
              <span>BUY</span>
              <span>{formatTradePrice(askPrice, decimals)}</span>
            </button>
            <button
              type="button"
              data-testid="will-ticket-sell-btn"
              aria-pressed={selectedSide === 'sell'}
              disabled={disabled}
              onClick={() => setSelectedSide('sell')}
              className={`h-[38px] rounded-[6px] bg-[#C93B44] hover:bg-[#B4323A] active:scale-[0.98] disabled:opacity-50 text-white text-[11.5px] font-bold font-mono tabular-nums flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                selectedSide === 'sell'
                  ? 'ring-2 ring-[#FB7185]/55 opacity-100'
                  : 'opacity-65 hover:opacity-90'
              }`}
            >
              <span>SELL</span>
              <span>{formatTradePrice(bidPrice, decimals)}</span>
            </button>
          </div>

          {/* Optional Entry Price for Limit / Stop */}
          {ticketType !== 'market' && (
            <div>
              <label className="block text-[10.5px] font-medium text-[#8B94A6] mb-1">
                Entry Price ({ticketType === 'limit' ? 'Limit' : 'Stop'})
              </label>
              <input
                type="number"
                step="any"
                value={entryInput}
                onChange={(e) => setEntryInput(e.target.value)}
                placeholder={formatTradePrice(
                  selectedSide === 'buy' ? askPrice : bidPrice,
                  decimals,
                )}
                className="w-full h-[31px] px-2.5 rounded-[6px] bg-[#151821] border border-[#2B313F] focus:border-[#3B82F6] text-[12px] font-mono text-white outline-none"
              />
            </div>
          )}

          {/* Quick Risk Presets (Squared-Slightly-Rounded) */}
          <div className="grid grid-cols-5 gap-1">
            {['10', '25', '50', '100', '250'].map((preset) => {
              const active = Number(riskUsd) === Number(preset);
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onChangeRiskUsd(preset)}
                  className={`h-[24px] rounded-[5px] font-mono text-[10.5px] font-bold cursor-pointer transition-colors border ${
                    active
                      ? 'bg-[#283142] border-[#60A5FA] text-white'
                      : 'bg-[#161922] border-[#262B36] text-[#94A3B8] hover:text-white'
                  }`}
                >
                  ${preset}
                </button>
              );
            })}
          </div>

          {/* Risk & Lots / Size */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[10.5px] font-medium text-[#8B94A6] mb-1">
                Risk:
              </label>
              <div className="relative">
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[11.5px] font-semibold text-[#64748B]">
                  $
                </span>
                <input
                  type="number"
                  min={1}
                  step="any"
                  value={riskUsd}
                  onChange={(e) => onChangeRiskUsd(e.target.value)}
                  className="w-full h-[31px] pl-6 pr-2 rounded-[6px] bg-[#151821] border border-[#2B313F] focus:border-[#3B82F6] text-[12px] font-mono font-semibold text-white outline-none tabular-nums"
                />
              </div>
            </div>
            <div>
              <label className="block text-[10.5px] font-medium text-[#8B94A6] mb-1">
                Lots / Size
              </label>
              <input
                type="number"
                min={0.01}
                step="0.01"
                value={lotsInput}
                onChange={(e) => setLotsInput(e.target.value)}
                className="w-full h-[31px] px-2.5 rounded-[6px] bg-[#151821] border border-[#2B313F] focus:border-[#3B82F6] text-[12px] font-mono font-semibold text-white outline-none tabular-nums"
              />
            </div>
          </div>

          {/* Leverage */}
          <div className="flex items-center justify-between text-[11px] py-0.5">
            <span className="text-[#8B94A6] font-medium">
              Leverage:{' '}
              <strong className="text-white font-bold">
                {effectiveLev}X
              </strong>
            </span>
            <ChevronDown
              className="w-3.5 h-3.5 text-[#64748B]"
              strokeWidth={1.6}
            />
          </div>

          {/* Stop Loss (SL) & Take Profit (TP) */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[10.5px] font-medium text-[#8B94A6] mb-1">
                Stop Loss (SL)
              </label>
              <input
                type="number"
                step="any"
                value={slInput}
                onChange={(e) => setSlInput(e.target.value)}
                placeholder="Auto ATM"
                className="w-full h-[31px] px-2.5 rounded-[6px] bg-[#151821] border border-[#2B313F] focus:border-[#E03E4E] text-[11.5px] font-mono text-white placeholder:text-[#64748B] outline-none tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[10.5px] font-medium text-[#8B94A6] mb-1">
                Take Profit (TP)
              </label>
              <input
                type="number"
                step="any"
                value={tpInput}
                onChange={(e) => setTpInput(e.target.value)}
                placeholder="Auto ATM"
                className="w-full h-[31px] px-2.5 rounded-[6px] bg-[#151821] border border-[#2B313F] focus:border-[#16A37A] text-[11.5px] font-mono text-white placeholder:text-[#64748B] outline-none tabular-nums"
              />
            </div>
          </div>

          {/* Estimated Margin */}
          <div className="flex items-center justify-between text-[11.5px] pt-0.5">
            <span className="text-[#8B94A6] font-medium">Est. Margin:</span>
            <span className="font-mono font-bold text-white tabular-nums">
              {formatUsdMoney(estMargin)} USD
            </span>
          </div>

          {/* Action Submit Button */}
          <button
            type="submit"
            data-testid="will-place-order-btn"
            disabled={disabled}
            className={`w-full h-[36px] rounded-[6px] active:scale-[0.99] disabled:opacity-50 text-white text-[12px] font-bold tracking-tight cursor-pointer transition-all ${
              selectedSide === 'buy'
                ? 'bg-[#2563EB] hover:bg-[#1D4ED8]'
                : 'bg-[#C93B44] hover:bg-[#B4323A]'
            }`}
          >
            {selectedSide === 'buy' ? 'Buy' : 'Sell'} · Place Order
          </button>
        </form>

        {/* BOTTOM: MARKET DEPTH / ORDER BOOK */}
        <div
          data-testid="will-market-depth-panel"
          className="px-3.5 py-2.5 flex-1 flex flex-col min-h-[210px] bg-[#0E1015]"
        >
          <div className="flex items-center justify-between mb-1.5">
            <h3 className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#E2E8F0]">
              MARKET DEPTH / ORDER BOOK
            </h3>
          </div>

          {/* Table Column Labels */}
          <div className="grid grid-cols-[1fr_44px_44px_1fr] items-center text-[10px] font-medium text-[#64748B] pb-1 border-b border-[#1E222C]">
            <span>Bid</span>
            <span className="text-right pr-1.5">Size</span>
            <span className="text-left pl-1.5">Ask</span>
            <span className="text-right">Price</span>
          </div>

          {/* Upper Depth Rows */}
          <div className="divide-y divide-[#151820] text-[10.5px] font-mono tabular-nums">
            {depthBook.upper.map((row) => {
              const bidPct = Math.min(100, (row.bidSize / depthBook.maxSize) * 100);
              const askPct = Math.min(100, (row.askSize / depthBook.maxSize) * 100);
              return (
                <div
                  key={row.id}
                  className="grid grid-cols-[1fr_44px_44px_1fr] items-center h-[21px]"
                >
                  <span className="text-[#CBD5E1] font-medium">
                    {formatTradePrice(row.bidPrice, decimals)}
                  </span>
                  <div className="relative h-[16px] flex items-center justify-end pr-1.5 overflow-hidden">
                    <span
                      className="absolute right-0 top-0 bottom-0 bg-[#16A37A]/25 rounded-l-[2px]"
                      style={{width: `${bidPct}%`}}
                    />
                    <span className="relative z-10 text-[#34D399] text-[10px] font-semibold">
                      {row.bidSize}
                    </span>
                  </div>
                  <div className="relative h-[16px] flex items-center justify-start pl-1.5 overflow-hidden">
                    <span
                      className="absolute left-0 top-0 bottom-0 bg-[#E03E4E]/25 rounded-r-[2px]"
                      style={{width: `${askPct}%`}}
                    />
                    <span className="relative z-10 text-[#FB7185] text-[10px] font-semibold">
                      {row.askSize}
                    </span>
                  </div>
                  <span className="text-right text-[#CBD5E1] font-medium">
                    {formatTradePrice(row.askPrice, decimals)}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Live Center Spread Strip */}
          <div className="my-1 py-1 px-2 rounded-[5px] bg-[#151821] border border-[#252A36] text-center text-[10px] font-mono text-[#94A3B8] tabular-nums">
            Spread: <strong className="text-white">{spread.toFixed(Math.min(4, Math.max(2, decimals)))}</strong>
            {' | '}Bid {formatTradePrice(bidPrice, decimals)} - Ask{' '}
            {formatTradePrice(askPrice, decimals)}
          </div>

          {/* Lower Depth Rows */}
          <div className="divide-y divide-[#151820] text-[10.5px] font-mono tabular-nums">
            {depthBook.lower.map((row) => {
              const bidPct = Math.min(100, (row.bidSize / depthBook.maxSize) * 100);
              const askPct = Math.min(100, (row.askSize / depthBook.maxSize) * 100);
              return (
                <div
                  key={row.id}
                  className="grid grid-cols-[1fr_44px_44px_1fr] items-center h-[21px]"
                >
                  <span className="text-[#CBD5E1] font-medium">
                    {formatTradePrice(row.bidPrice, decimals)}
                  </span>
                  <div className="relative h-[16px] flex items-center justify-end pr-1.5 overflow-hidden">
                    <span
                      className="absolute right-0 top-0 bottom-0 bg-[#16A37A]/25 rounded-l-[2px]"
                      style={{width: `${bidPct}%`}}
                    />
                    <span className="relative z-10 text-[#34D399] text-[10px] font-semibold">
                      {row.bidSize}
                    </span>
                  </div>
                  <div className="relative h-[16px] flex items-center justify-start pl-1.5 overflow-hidden">
                    <span
                      className="absolute left-0 top-0 bottom-0 bg-[#E03E4E]/25 rounded-r-[2px]"
                      style={{width: `${askPct}%`}}
                    />
                    <span className="relative z-10 text-[#FB7185] text-[10px] font-semibold">
                      {row.askSize}
                    </span>
                  </div>
                  <span className="text-right text-[#CBD5E1] font-medium">
                    {formatTradePrice(row.askPrice, decimals)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </aside>
    );
  },
);
