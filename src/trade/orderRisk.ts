/**
 * Shared institutional USD risk, contract size, lot sizing, P&L, and ATR(14) bracket engine.
 * Used identically across Mobile, Desktop, Demo, and Real execution paths.
 */

export type RiskOrderSide = 'buy' | 'sell';

export interface ContractSpec {
  contractSize: number;
  lotStep: number;
  minLot: number;
  pipSize: number;
  quoteCurrency: 'USD' | 'JPY' | 'CHF' | 'CAD' | 'GBP' | 'EUR';
}

export const CONTRACT_SPECS: Record<string, ContractSpec> = {
  // Precious Metals
  XAUUSD: {contractSize: 100, lotStep: 0.01, minLot: 0.01, pipSize: 0.1, quoteCurrency: 'USD'},
  XAU: {contractSize: 100, lotStep: 0.01, minLot: 0.01, pipSize: 0.1, quoteCurrency: 'USD'},
  GOLD: {contractSize: 100, lotStep: 0.01, minLot: 0.01, pipSize: 0.1, quoteCurrency: 'USD'},
  XAGUSD: {contractSize: 5000, lotStep: 0.01, minLot: 0.01, pipSize: 0.01, quoteCurrency: 'USD'},
  XAG: {contractSize: 5000, lotStep: 0.01, minLot: 0.01, pipSize: 0.01, quoteCurrency: 'USD'},
  SILVER: {contractSize: 5000, lotStep: 0.01, minLot: 0.01, pipSize: 0.01, quoteCurrency: 'USD'},

  // Forex Majors & Minors (Standard lot = 100,000 units)
  EURUSD: {contractSize: 100_000, lotStep: 0.01, minLot: 0.01, pipSize: 0.0001, quoteCurrency: 'USD'},
  GBPUSD: {contractSize: 100_000, lotStep: 0.01, minLot: 0.01, pipSize: 0.0001, quoteCurrency: 'USD'},
  AUDUSD: {contractSize: 100_000, lotStep: 0.01, minLot: 0.01, pipSize: 0.0001, quoteCurrency: 'USD'},
  NZDUSD: {contractSize: 100_000, lotStep: 0.01, minLot: 0.01, pipSize: 0.0001, quoteCurrency: 'USD'},
  USDJPY: {contractSize: 100_000, lotStep: 0.01, minLot: 0.01, pipSize: 0.01, quoteCurrency: 'JPY'},
  USDCHF: {contractSize: 100_000, lotStep: 0.01, minLot: 0.01, pipSize: 0.0001, quoteCurrency: 'CHF'},
  USDCAD: {contractSize: 100_000, lotStep: 0.01, minLot: 0.01, pipSize: 0.0001, quoteCurrency: 'CAD'},
  EURGBP: {contractSize: 100_000, lotStep: 0.01, minLot: 0.01, pipSize: 0.0001, quoteCurrency: 'GBP'},
  EURJPY: {contractSize: 100_000, lotStep: 0.01, minLot: 0.01, pipSize: 0.01, quoteCurrency: 'JPY'},
  GBPJPY: {contractSize: 100_000, lotStep: 0.01, minLot: 0.01, pipSize: 0.01, quoteCurrency: 'JPY'},

  // Equity Indices CFDs (1 contract = $1/pt)
  NAS100: {contractSize: 1, lotStep: 0.1, minLot: 0.1, pipSize: 1, quoteCurrency: 'USD'},
  US100: {contractSize: 1, lotStep: 0.1, minLot: 0.1, pipSize: 1, quoteCurrency: 'USD'},
  US30: {contractSize: 1, lotStep: 0.1, minLot: 0.1, pipSize: 1, quoteCurrency: 'USD'},
  US500: {contractSize: 1, lotStep: 0.1, minLot: 0.1, pipSize: 1, quoteCurrency: 'USD'},
  SPX500: {contractSize: 1, lotStep: 0.1, minLot: 0.1, pipSize: 1, quoteCurrency: 'USD'},
  GER40: {contractSize: 1, lotStep: 0.1, minLot: 0.1, pipSize: 1, quoteCurrency: 'USD'},
  DE40: {contractSize: 1, lotStep: 0.1, minLot: 0.1, pipSize: 1, quoteCurrency: 'USD'},

  // Crypto CFDs (1 unit = 1 coin)
  BTCUSD: {contractSize: 1, lotStep: 0.001, minLot: 0.001, pipSize: 0.01, quoteCurrency: 'USD'},
  BTCUSDT: {contractSize: 1, lotStep: 0.001, minLot: 0.001, pipSize: 0.01, quoteCurrency: 'USD'},
  ETHUSD: {contractSize: 1, lotStep: 0.01, minLot: 0.01, pipSize: 0.01, quoteCurrency: 'USD'},
  ETHUSDT: {contractSize: 1, lotStep: 0.01, minLot: 0.01, pipSize: 0.01, quoteCurrency: 'USD'},
  SOLUSD: {contractSize: 1, lotStep: 0.1, minLot: 0.1, pipSize: 0.01, quoteCurrency: 'USD'},
  SOLUSDT: {contractSize: 1, lotStep: 0.1, minLot: 0.1, pipSize: 0.01, quoteCurrency: 'USD'},
};

const DEFAULT_CONTRACT_SPEC: ContractSpec = {
  contractSize: 1,
  lotStep: 0.01,
  minLot: 0.01,
  pipSize: 0.01,
  quoteCurrency: 'USD',
};

export function normalizeInstrumentKey(symbol?: string): string {
  return (symbol || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function getContractSpec(symbol?: string): ContractSpec {
  const key = normalizeInstrumentKey(symbol);
  if (!key) return DEFAULT_CONTRACT_SPEC;
  if (CONTRACT_SPECS[key]) return CONTRACT_SPECS[key];
  if (key.startsWith('XAU')) return CONTRACT_SPECS.XAUUSD;
  if (key.startsWith('XAG')) return CONTRACT_SPECS.XAGUSD;
  if (/^(EUR|GBP|AUD|NZD)USD$/.test(key)) return CONTRACT_SPECS.EURUSD;
  if (/^USD(JPY|CHF|CAD)$/.test(key)) {
    return key.endsWith('JPY') ? CONTRACT_SPECS.USDJPY : CONTRACT_SPECS.USDCHF;
  }
  if (/^(EUR|GBP|AUD|NZD|CHF|CAD)JPY$/.test(key)) return CONTRACT_SPECS.EURJPY;
  return DEFAULT_CONTRACT_SPEC;
}

/**
 * Converts 1 unit of quote currency P&L into USD.
 * - For XXXUSD / Gold / Silver / Crypto / US Indices: 1.0
 * - For USDXXX (USDJPY, USDCHF, USDCAD): 1 / referencePrice
 */
export function getQuoteToUsdRate(symbol: string | undefined, referencePrice: number): number {
  const key = normalizeInstrumentKey(symbol);
  const spec = getContractSpec(key);
  if (spec.quoteCurrency === 'USD') return 1;
  if (key.startsWith('USD') && Number.isFinite(referencePrice) && referencePrice > 0) {
    return 1 / referencePrice;
  }
  return 1;
}

/** UP&L = (currentPrice - entryPrice) * direction * lots * contractSize * quoteToUsd */
export function computePositionPnlUsd(
  symbol: string | undefined,
  side: RiskOrderSide,
  entryPrice: number,
  currentPrice: number,
  lots: number,
): number {
  if (![entryPrice, currentPrice, lots].every(Number.isFinite) || lots <= 0) return 0;
  const spec = getContractSpec(symbol);
  const direction = side === 'buy' ? 1 : -1;
  const quoteToUsd = getQuoteToUsdRate(symbol, currentPrice);
  const pnl = (currentPrice - entryPrice) * direction * lots * spec.contractSize * quoteToUsd;
  return Number.isFinite(pnl) ? pnl : 0;
}

/** SL/TP Dollar = |targetPrice - entryPrice| * lots * contractSize * quoteToUsd */
export function computeBracketDollarAmount(
  symbol: string | undefined,
  entryPrice: number,
  targetPrice: number,
  lots: number,
): number {
  if (![entryPrice, targetPrice, lots].every(Number.isFinite) || lots <= 0) return 0;
  const spec = getContractSpec(symbol);
  const quoteToUsd = getQuoteToUsdRate(symbol, entryPrice);
  const usd = Math.abs(targetPrice - entryPrice) * lots * spec.contractSize * quoteToUsd;
  return Number.isFinite(usd) ? usd : 0;
}

/** Required Distance = riskDollars / (lots * contractSize * quoteToUsd) */
export function computeRequiredDistance(
  symbol: string | undefined,
  entryPrice: number,
  riskDollars: number,
  lots: number,
): number {
  if (![entryPrice, riskDollars, lots].every(Number.isFinite) || riskDollars <= 0 || lots <= 0) {
    return 0;
  }
  const spec = getContractSpec(symbol);
  const quoteToUsd = getQuoteToUsdRate(symbol, entryPrice);
  const denom = lots * spec.contractSize * quoteToUsd;
  return denom > 0 ? riskDollars / denom : 0;
}

/** Lot Size = riskDollars / (slDistance * contractSize * quoteToUsd) */
export function computeLotSizeFromRisk(
  symbol: string | undefined,
  entryPrice: number,
  riskDollars: number,
  slDistance: number,
): number {
  if (![entryPrice, riskDollars, slDistance].every(Number.isFinite) || riskDollars <= 0 || slDistance <= 0) {
    return 0;
  }
  const spec = getContractSpec(symbol);
  const quoteToUsd = getQuoteToUsdRate(symbol, entryPrice);
  const denom = slDistance * spec.contractSize * quoteToUsd;
  return denom > 0 ? riskDollars / denom : 0;
}

/** Convert stored USD-per-1-price-unit `quantity` into institutional display lots */
export function quantityToLots(
  symbol: string | undefined,
  quantity: number,
  referencePrice?: number,
): number {
  if (!Number.isFinite(quantity) || quantity <= 0) return 0;
  const spec = getContractSpec(symbol);
  const quoteToUsd =
    referencePrice && referencePrice > 0
      ? getQuoteToUsdRate(symbol, referencePrice)
      : 1;
  const denom = spec.contractSize * quoteToUsd;
  return denom > 0 ? quantity / denom : quantity;
}

export function formatLotsLabel(lots: number): string {
  if (!Number.isFinite(lots) || lots <= 0) return '0.00';
  if (lots >= 100) return lots.toFixed(1);
  if (lots >= 1) return lots.toFixed(2);
  if (lots >= 0.01) return lots.toFixed(2);
  return lots.toFixed(4);
}

/**
 * Computes 14-period Average True Range (ATR) on the active timeframe's candles
 * so default SL/TP distances scale naturally to the visible chart volatility.
 */
export function computeAtr14(
  candles: readonly {high: number; low: number; close: number}[],
  period = 14,
): number | null {
  const n = candles.length;
  if (n < 2) return null;
  const lookback = Math.min(period, n - 1);
  let sum = 0;
  let count = 0;
  for (let i = n - lookback; i < n; i++) {
    const cur = candles[i];
    const prev = candles[i - 1];
    if (
      !cur ||
      !prev ||
      ![cur.high, cur.low, cur.close, prev.close].every(Number.isFinite)
    ) {
      continue;
    }
    const tr = Math.max(
      cur.high - cur.low,
      Math.abs(cur.high - prev.close),
      Math.abs(cur.low - prev.close),
    );
    if (Number.isFinite(tr) && tr > 0) {
      sum += tr;
      count += 1;
    }
  }
  return count > 0 ? sum / count : null;
}

/**
 * Computes realistic, chart-proportioned default SL/TP prices based on ATR(14)
 * (1.5 × ATR for SL and 3.0 × ATR for TP by default, preserving any custom R:R ratio).
 */
export function computeAtrBracket(
  side: RiskOrderSide,
  entry: number,
  candles: readonly {high: number; low: number; close: number}[],
  decimals = 2,
  slAtrMult = 1.5,
  tpAtrMult = 3.0,
): {stopLoss: number; takeProfit: number; slDistance: number; tpDistance: number} {
  const sign = side === 'buy' ? 1 : -1;
  const atr = computeAtr14(candles);
  const minTick = Math.pow(10, -Math.max(0, Math.min(6, decimals)));
  // Realistic fallback if candles are still loading: ~0.15% SL / ~0.30% TP (never giant 1%/2%)
  const baseUnit =
    atr !== null && Number.isFinite(atr) && atr > 0
      ? atr
      : Math.max(entry * 0.001, minTick * 10);

  const slDistance = Math.max(minTick * 5, baseUnit * Math.max(0.25, slAtrMult));
  const tpDistance = Math.max(minTick * 5, baseUnit * Math.max(0.25, tpAtrMult));

  const stopLoss = Number(Math.max(minTick, entry - sign * slDistance).toFixed(decimals));
  const takeProfit = Number(Math.max(minTick, entry + sign * tpDistance).toFixed(decimals));
  return {stopLoss, takeProfit, slDistance, tpDistance};
}

export type RiskPlan = {
  riskUsd: number;
  rewardUsd: number;
  /** USD-per-1-price-unit exposure (= lots * contractSize * quoteToUsd) */
  quantity: number;
  /** Institutional lot size (= riskUsd / (slDistance * contractSize * quoteToUsd)) */
  lots: number;
  contractSize: number;
  notionalUsd: number;
  marginUsd: number;
  leverage: number;
  stopLoss: number;
  takeProfit: number;
};

export function buildUsdRiskPlan(
  side: RiskOrderSide,
  entry: number,
  riskUsd: number,
  stopLoss: number,
  takeProfit: number,
  maxLeverage: number,
  symbol?: string,
): RiskPlan | null {
  if (
    ![entry, riskUsd, stopLoss, takeProfit, maxLeverage].every(Number.isFinite) ||
    entry <= 0 ||
    riskUsd < 1 ||
    stopLoss <= 0 ||
    takeProfit <= 0 ||
    maxLeverage < 1
  ) {
    return null;
  }
  const sign = side === 'buy' ? 1 : -1;
  const distance = (entry - stopLoss) * sign;
  const rewardDistance = (takeProfit - entry) * sign;
  if (distance <= 0 || rewardDistance <= 0) return null;

  const spec = getContractSpec(symbol);
  const quoteToUsd = getQuoteToUsdRate(symbol, entry);
  const risk = Math.round(riskUsd * 100) / 100;

  // Institutional lot size: risk / (slDistance * contractSize * quoteToUsd)
  const rawLots = computeLotSizeFromRisk(symbol, entry, risk, distance);
  const lots = Math.floor(rawLots * 1e6) / 1e6;
  const quantity = Math.floor(lots * spec.contractSize * quoteToUsd * 1e6) / 1e6;
  const notionalUsd = Math.round(quantity * entry * 100) / 100;

  if (
    !Number.isFinite(lots) ||
    lots <= 0 ||
    !Number.isFinite(quantity) ||
    quantity <= 0 ||
    !Number.isFinite(notionalUsd) ||
    notionalUsd < 1 ||
    notionalUsd > 50_000_000
  ) {
    return null;
  }

  const marginUsd =
    Math.ceil(Math.max(risk, notionalUsd / maxLeverage) * 100 - 1e-7) / 100;
  const leverage = Math.max(1, Math.min(maxLeverage, notionalUsd / marginUsd));
  const rewardUsd = quantity * rewardDistance;

  return {
    riskUsd: risk,
    rewardUsd,
    quantity,
    lots,
    contractSize: spec.contractSize,
    notionalUsd,
    marginUsd,
    leverage,
    stopLoss,
    takeProfit,
  };
}

export function percentBracket(
  side: RiskOrderSide,
  entry: number,
  slPct: number,
  tpPct: number,
) {
  const sign = side === 'buy' ? 1 : -1;
  return {
    stopLoss: entry * (1 - (sign * slPct) / 100),
    takeProfit: entry * (1 + (sign * tpPct) / 100),
  };
}
