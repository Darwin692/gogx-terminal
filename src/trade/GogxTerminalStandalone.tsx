import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {evaluateCandleProtectionHit} from './marketIntegrity';
import {buildUsdRiskPlan, computePositionPnlUsd} from './orderRisk';
import {
  readPersistedMarketContext,
  writePersistedMarketContext,
} from './sessionPersistence';
import type {
  WillTradeAccount,
  WillTradePosition,
  WillTradeTimeframe,
  WorkspaceThemeMode,
} from './tradeTypes';
import {useWillTradeMarket} from './useWillTradeMarket';
import {WillTradeTerminal} from './WillTradeTerminal';

const GOGX_STATE_STORAGE_KEY = 'gogx_terminal_account_state_v1';

export interface GogxTerminalStandaloneProps {
  initialBalanceUsd?: number;
  initialSymbol?: string;
  initialTimeframe?: WillTradeTimeframe;
  accountCode?: string;
  accountLabel?: string;
  traderName?: string;
  traderEmail?: string;
  onBack?: () => void;
}

interface PersistedAccountState {
  balanceUsd: number;
  positions: WillTradePosition[];
  history: WillTradePosition[];
}

function readPersistedState(defaultBalance: number): PersistedAccountState {
  if (typeof window === 'undefined') {
    return {balanceUsd: defaultBalance, positions: [], history: []};
  }
  try {
    const raw = window.localStorage.getItem(GOGX_STATE_STORAGE_KEY);
    if (!raw) return {balanceUsd: defaultBalance, positions: [], history: []};
    const parsed = JSON.parse(raw) as Partial<PersistedAccountState>;
    return {
      balanceUsd:
        typeof parsed.balanceUsd === 'number' && Number.isFinite(parsed.balanceUsd)
          ? parsed.balanceUsd
          : defaultBalance,
      positions: Array.isArray(parsed.positions) ? parsed.positions : [],
      history: Array.isArray(parsed.history) ? parsed.history : [],
    };
  } catch {
    return {balanceUsd: defaultBalance, positions: [], history: []};
  }
}

/**
 * Drop-in, 100% self-contained GOGX Trading Terminal component.
 * Mount anywhere in your React + TypeScript + Vite + Tailwind app:
 *   <GogxTerminalStandalone initialBalanceUsd={25000} />
 */
export const GogxTerminalStandalone: React.FC<GogxTerminalStandaloneProps> = ({
  initialBalanceUsd = 25_000,
  initialSymbol = 'BTC',
  initialTimeframe = '15m',
  accountCode = 'GOGX#100001',
  accountLabel = 'GOGX Account',
  traderName = 'GOGX Trader',
  traderEmail = 'trader@gogx.io',
  onBack,
}) => {
  useEffect(() => {
    document.documentElement.classList.add('wvt4-terminal-active', 'dark');
    return () => {
      document.documentElement.classList.remove('wvt4-terminal-active');
    };
  }, []);

  const initialPrefs = useMemo(
    () => readPersistedMarketContext(initialSymbol, initialTimeframe),
    [initialSymbol, initialTimeframe],
  );
  const [activeSymbol, setActiveSymbol] = useState<string>(initialPrefs.symbol);
  const [timeframe, setTimeframe] = useState<WillTradeTimeframe>(
    initialPrefs.timeframe,
  );
  const [workspaceTheme, setWorkspaceTheme] =
    useState<WorkspaceThemeMode>('dark');

  const [acctState, setAcctState] = useState<PersistedAccountState>(() =>
    readPersistedState(initialBalanceUsd),
  );

  useEffect(() => {
    writePersistedMarketContext(activeSymbol, timeframe);
  }, [activeSymbol, timeframe]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        GOGX_STATE_STORAGE_KEY,
        JSON.stringify(acctState),
      );
    } catch {
      // ignore storage quota
    }
  }, [acctState]);

  const {
    markets,
    activeMarket,
    candles,
    candlesLoading,
    candleSource,
    loadingMoreHistory,
    loadMoreHistory,
    registerMarket,
    refreshCandles,
  } = useWillTradeMarket(activeSymbol, timeframe);

  const fallbackMarket = useMemo(
    () =>
      activeMarket ??
      markets[0] ?? {
        symbol: activeSymbol,
        pair: `${activeSymbol}/USDT`,
        name: activeSymbol,
        category: 'crypto' as const,
        price: 94250,
        prevClose: 94250,
        changePct: 0,
        decimals: 2,
        maxLeverage: 100,
        spreadBps: 2,
        source: 'binance-live',
        updatedAt: Date.now(),
        sparkline: [],
        marketOpen: true,
        sessionLabel: 'Open 24/7',
        nextSessionText: '24/7',
      },
    [activeMarket, markets, activeSymbol],
  );

  // Automatic real-time SL/TP protection evaluation on live ticks
  useEffect(() => {
    if (acctState.positions.length === 0) return;
    const priceBySymbol = new Map(markets.map((m) => [m.symbol, m]));
    const lastCandle = candles.length > 0 ? candles[candles.length - 1] : null;
    const triggered: Array<{
      id: number;
      reason: 'Stop Loss' | 'Take Profit';
      execPrice: number;
      pnl: number;
    }> = [];

    for (const pos of acctState.positions) {
      if (pos.status !== 'open') continue;
      const m = priceBySymbol.get(pos.symbol);
      if (!m || m.marketOpen === false || !(m.price > 0)) continue;
      const hit = evaluateCandleProtectionHit(
        pos.side,
        {
          price: m.price,
          high: pos.symbol === activeSymbol && lastCandle ? lastCandle.high : m.price,
          low: pos.symbol === activeSymbol && lastCandle ? lastCandle.low : m.price,
        },
        pos.stopLoss,
        pos.takeProfit,
      );
      if (hit) {
        const pnl = computePositionPnlUsd(
          pos.symbol,
          pos.side,
          pos.entryPrice,
          hit.execPrice,
          pos.quantity,
        );
        triggered.push({id: pos.id, reason: hit.reason, execPrice: hit.execPrice, pnl});
      }
    }

    if (triggered.length > 0) {
      const hitMap = new Map(triggered.map((t) => [t.id, t]));
      setAcctState((prev) => {
        let delta = 0;
        const closed: WillTradePosition[] = [];
        const remaining: WillTradePosition[] = [];
        for (const p of prev.positions) {
          const hit = hitMap.get(p.id);
          if (hit) {
            delta += hit.pnl;
            closed.push({
              ...p,
              status: 'closed',
              closePrice: hit.execPrice,
              closeReason: hit.reason,
              realizedPnlUsd: hit.pnl,
              closedAt: Date.now(),
            });
          } else {
            remaining.push(p);
          }
        }
        return {
          balanceUsd: Math.max(0, Math.round((prev.balanceUsd + delta) * 100) / 100),
          positions: remaining,
          history: [...closed, ...prev.history].slice(0, 200),
        };
      });
    }
  }, [markets, candles, activeSymbol, acctState.positions]);

  const activeAccount: WillTradeAccount = useMemo(
    () => ({
      id: 100001,
      userId: 1,
      accountCode,
      accountType: 'standard',
      status: 'active',
      label: accountLabel,
      initialBalanceUsd,
      contributionUsd: initialBalanceUsd,
      balanceUsd: acctState.balanceUsd,
      stopOutFloorUsd: null,
      maxLeverage: 100,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    }),
    [accountCode, accountLabel, initialBalanceUsd, acctState.balanceUsd],
  );

  const handlePlaceOrder = useCallback(
    async (payload: {
      symbol: string;
      side: 'buy' | 'sell';
      orderType: 'market' | 'limit' | 'stop';
      marginUsd: number;
      leverage: number;
      riskUsd?: number | null;
      limitPrice?: number;
      timeInForce?: 'DAY' | 'GTC';
      quantityAsset?: number;
      stopLoss?: number | null;
      takeProfit?: number | null;
      referencePrice?: number | null;
    }) => {
      const mkt = markets.find((m) => m.symbol === payload.symbol) ?? fallbackMarket;
      const entry =
        payload.orderType === 'market'
          ? payload.referencePrice && payload.referencePrice > 0
            ? payload.referencePrice
            : mkt.price
          : payload.limitPrice || mkt.price;
      const sl = payload.stopLoss ?? null;
      const tp = payload.takeProfit ?? null;
      const risk = payload.riskUsd ?? payload.marginUsd;
      const plan =
        sl && tp
          ? buildUsdRiskPlan(
              payload.side,
              entry,
              risk,
              sl,
              tp,
              100,
              payload.symbol,
            )
          : null;
      const margin = plan ? plan.marginUsd : Math.max(1, payload.marginUsd);
      const qty = plan
        ? plan.quantity
        : payload.quantityAsset && payload.quantityAsset > 0
          ? payload.quantityAsset
          : (margin * payload.leverage) / Math.max(0.0001, entry);

      const newPos: WillTradePosition = {
        id: Date.now(),
        userId: 1,
        accountId: activeAccount.id,
        symbol: payload.symbol,
        pair: mkt.pair,
        side: payload.side,
        orderType: payload.orderType,
        marginUsd: margin,
        leverage: plan ? plan.leverage : payload.leverage,
        notionalUsd: plan ? plan.notionalUsd : margin * payload.leverage,
        quantity: qty,
        entryPrice: entry,
        stopLoss: sl,
        takeProfit: tp,
        status: payload.orderType === 'market' ? 'open' : 'pending',
        closePrice: null,
        closeReason: null,
        realizedPnlUsd: 0,
        createdAt: Date.now(),
        closedAt: null,
      };
      setAcctState((prev) => ({
        ...prev,
        positions: [newPos, ...prev.positions],
      }));
    },
    [markets, fallbackMarket, activeAccount.id],
  );

  const handleClosePosition = useCallback(
    async (positionId: number) => {
      setAcctState((prev) => {
        const target = prev.positions.find((p) => p.id === positionId);
        if (!target) return prev;
        const mkt = markets.find((m) => m.symbol === target.symbol) ?? fallbackMarket;
        const exitPrice = mkt.price > 0 ? mkt.price : target.entryPrice;
        const realized = computePositionPnlUsd(
          target.symbol,
          target.side,
          target.entryPrice,
          exitPrice,
          target.quantity,
        );
        const closed: WillTradePosition = {
          ...target,
          status: 'closed',
          closePrice: exitPrice,
          closeReason: 'Manual',
          realizedPnlUsd: realized,
          closedAt: Date.now(),
        };
        return {
          balanceUsd: Math.max(0, Math.round((prev.balanceUsd + realized) * 100) / 100),
          positions: prev.positions.filter((p) => p.id !== positionId),
          history: [closed, ...prev.history].slice(0, 200),
        };
      });
    },
    [markets, fallbackMarket],
  );

  const handleUpdateProtection = useCallback(
    async (positionId: number, stopLoss: number | null, takeProfit: number | null) => {
      setAcctState((prev) => ({
        ...prev,
        positions: prev.positions.map((p) =>
          p.id === positionId ? {...p, stopLoss, takeProfit} : p,
        ),
      }));
    },
    [],
  );

  const handleBreakEven = useCallback(async (positionId: number) => {
    setAcctState((prev) => ({
      ...prev,
      positions: prev.positions.map((p) =>
        p.id === positionId ? {...p, stopLoss: p.entryPrice} : p,
      ),
    }));
  }, []);

  const handleFlattenAll = useCallback(async () => {
    setAcctState((prev) => {
      let total = 0;
      const closed: WillTradePosition[] = [];
      for (const pos of prev.positions) {
        const mkt = markets.find((m) => m.symbol === pos.symbol) ?? fallbackMarket;
        const exitPrice = mkt.price > 0 ? mkt.price : pos.entryPrice;
        const pnl = computePositionPnlUsd(
          pos.symbol,
          pos.side,
          pos.entryPrice,
          exitPrice,
          pos.quantity,
        );
        total += pnl;
        closed.push({
          ...pos,
          status: 'closed',
          closePrice: exitPrice,
          closeReason: 'Manual',
          realizedPnlUsd: pnl,
          closedAt: Date.now(),
        });
      }
      return {
        balanceUsd: Math.max(0, Math.round((prev.balanceUsd + total) * 100) / 100),
        positions: [],
        history: [...closed, ...prev.history].slice(0, 200),
      };
    });
  }, [markets, fallbackMarket]);

  return (
    <div className="fixed inset-0 w-full h-dvh bg-[#0D0E12] overflow-hidden">
      <WillTradeTerminal
        user={{id: 1, name: traderName, email: traderEmail}}
        localSimulation
        isDemo={false}
        activeAccount={activeAccount}
        accounts={[activeAccount]}
        onSelectAccount={() => {}}
        workspaceTheme={workspaceTheme}
        onChangeWorkspaceTheme={setWorkspaceTheme}
        onBackToDashboard={onBack}
        internalTransfersEnabled={false}
        walletBalanceUsd={0}
        tradingBalanceUsd={acctState.balanceUsd}
        positions={acctState.positions.filter((p) => p.status === 'open')}
        pendingOrders={acctState.positions.filter((p) => p.status === 'pending')}
        history={acctState.history}
        transfers={[]}
        markets={markets}
        activeMarket={fallbackMarket}
        activeSymbol={activeSymbol}
        timeframe={timeframe}
        candles={candles}
        candlesLoading={candlesLoading}
        candleSource={candleSource}
        loadingMoreHistory={loadingMoreHistory}
        onSelectSymbol={setActiveSymbol}
        onSelectTimeframe={setTimeframe}
        onLoadMoreHistory={loadMoreHistory}
        onRefreshCandles={refreshCandles}
        onRegisterMarket={registerMarket}
        onPlaceOrder={handlePlaceOrder}
        onClosePosition={handleClosePosition}
        onUpdateProtection={handleUpdateProtection}
        onBreakEven={handleBreakEven}
        onFlattenAll={handleFlattenAll}
        onTransfer={async () => {
          throw new Error('Transfers are disabled in standalone mode.');
        }}
        onSwitchToRealLogin={onBack ?? (() => {})}
        onLogout={onBack ?? (() => {})}
      />
    </div>
  );
};
