/**
 * Centralized institutional Market Hours (DST-aware America/New_York / ET)
 * and strictly internal White-Label Feed Routing for GOGX Terminal.
 *
 * WHITE-LABEL POLICY:
 * Provider identifiers (FOREXCOM, FXCM, PEPPERSTONE, BINANCE, NASDAQ, NYSE)
 * are strictly internal for routing and chart/feed resolution.
 * They MUST NEVER be rendered in any user-facing UI string, tooltip, or label.
 */

export type MarketAssetClass =
  | 'crypto'
  | 'forex'
  | 'metals_indices'
  | 'equities';

export type InternalFeedProvider =
  | 'FOREXCOM'
  | 'FXCM'
  | 'PEPPERSTONE'
  | 'BINANCE'
  | 'NASDAQ'
  | 'NYSE';

export interface InternalFeedRoute {
  assetClass: MarketAssetClass;
  primaryProvider: InternalFeedProvider;
  fallbackProvider?: InternalFeedProvider;
  internalFeedSymbol: string;
  wsEndpoint?: string;
}

export interface MarketScheduleStatus {
  isOpen: boolean;
  marketOpen: boolean;
  assetClass: MarketAssetClass;
  statusLabel: string;
  sessionLabel: string;
  nextOpenText: string;
  nextSessionText: string;
  nextOpenMs: number | null;
  tooltipText: string;
  closedOrderMessage: string;
}

const CRYPTO_SYMBOLS = new Set([
  'BTC', 'BTCUSD', 'BTCUSDT',
  'ETH', 'ETHUSD', 'ETHUSDT',
  'SOL', 'SOLUSD', 'SOLUSDT',
  'BNB', 'BNBUSD', 'BNBUSDT',
  'XRP', 'XRPUSD', 'XRPUSDT',
  'DOGE', 'DOGEUSD', 'DOGEUSDT',
  'ADA', 'ADAUSD', 'ADAUSDT',
  'AVAX', 'AVAXUSD', 'AVAXUSDT',
  'TRX', 'TRXUSD', 'TRXUSDT',
  'LINK', 'LINKUSD', 'LINKUSDT',
  'DOT', 'DOTUSD', 'DOTUSDT',
  'LTC', 'LTCUSD', 'LTCUSDT',
  'BCH', 'BCHUSD', 'BCHUSDT',
  'UNI', 'UNIUSD', 'UNIUSDT',
  'ATOM', 'ATOMUSD', 'ATOMUSDT',
  'NEAR', 'NEARUSD', 'NEARUSDT',
  'APT', 'APTUSD', 'APTUSDT',
  'ARB', 'ARBUSD', 'ARBUSDT',
  'OP', 'OPUSD', 'OPUSDT',
  'SUI', 'SUIUSD', 'SUIUSDT',
  'TON', 'TONUSD', 'TONUSDT',
  'AAVE', 'AAVEUSD', 'AAVEUSDT',
  'XLM', 'XLMUSD', 'XLMUSDT',
  'HBAR', 'HBARUSD', 'HBARUSDT',
  'TAO', 'TAOUSD', 'TAOUSDT',
  'SHIB', 'SHIBUSD', 'SHIBUSDT',
  'PEPE', 'PEPEUSD', 'PEPEUSDT',
  'WIF', 'WIFUSD', 'WIFUSDT',
  'BONK', 'BONKUSD', 'BONKUSDT',
  'FLOKI', 'FLOKIUSD', 'FLOKIUSDT',
  'TRUMP', 'TRUMPUSD', 'TRUMPUSDT',
]);

const METALS_AND_INDICES_SYMBOLS = new Set([
  'XAUUSD', 'GOLD', 'XAGUSD', 'SILVER', 'XPTUSD', 'XPDUSD',
  'NAS100', 'US100', 'USTEC', 'NDX',
  'US30', 'DJ30', 'DJI',
  'US500', 'SPX500', 'SPX',
  'GER40', 'DE40', 'DAX',
  'UK100', 'FTSE100',
  'JP225', 'AUS200', 'FRA40', 'EU50', 'HK50',
  'USOIL', 'UKOIL', 'WTI', 'BRENT', 'NATGAS',
]);

const FOREX_CURRENCIES = new Set([
  'EUR', 'USD', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'NZD',
  'SEK', 'NOK', 'SGD', 'MXN', 'ZAR', 'TRY', 'HKD', 'PLN', 'CNH',
]);

const NYSE_EQUITIES = new Set([
  'JPM', 'BAC', 'WFC', 'GS', 'MS', 'V', 'MA', 'BRK.B', 'UNH', 'JNJ',
  'XOM', 'CVX', 'PG', 'KO', 'PEP', 'WMT', 'DIS', 'BA', 'CAT', 'GE',
  'IBM', 'ORCL', 'CRM', 'UBER', 'NKE', 'MCD', 'HD', 'LOW', 'SPY', 'DIA',
]);

const CRYPTO_BASE_MAP: Record<string, string> = {
  BTC: 'BTCUSDT', BTCUSD: 'BTCUSDT', BTCUSDT: 'BTCUSDT',
  ETH: 'ETHUSDT', ETHUSD: 'ETHUSDT', ETHUSDT: 'ETHUSDT',
  SOL: 'SOLUSDT', SOLUSD: 'SOLUSDT', SOLUSDT: 'SOLUSDT',
  BNB: 'BNBUSDT', BNBUSD: 'BNBUSDT', BNBUSDT: 'BNBUSDT',
  XRP: 'XRPUSDT', XRPUSD: 'XRPUSDT', XRPUSDT: 'XRPUSDT',
  DOGE: 'DOGEUSDT', DOGEUSD: 'DOGEUSDT', DOGEUSDT: 'DOGEUSDT',
  ADA: 'ADAUSDT', ADAUSD: 'ADAUSDT', ADAUSDT: 'ADAUSDT',
  AVAX: 'AVAXUSDT', AVAXUSD: 'AVAXUSDT', AVAXUSDT: 'AVAXUSDT',
  TRX: 'TRXUSDT', TRXUSD: 'TRXUSDT', TRXUSDT: 'TRXUSDT',
  LINK: 'LINKUSDT', LINKUSD: 'LINKUSDT', LINKUSDT: 'LINKUSDT',
  DOT: 'DOTUSDT', DOTUSD: 'DOTUSDT', DOTUSDT: 'DOTUSDT',
  LTC: 'LTCUSDT', LTCUSD: 'LTCUSDT', LTCUSDT: 'LTCUSDT',
  BCH: 'BCHUSDT', BCHUSD: 'BCHUSDT', BCHUSDT: 'BCHUSDT',
  UNI: 'UNIUSDT', UNIUSD: 'UNIUSDT', UNIUSDT: 'UNIUSDT',
  ATOM: 'ATOMUSDT', ATOMUSD: 'ATOMUSDT', ATOMUSDT: 'ATOMUSDT',
  NEAR: 'NEARUSDT', NEARUSD: 'NEARUSDT', NEARUSDT: 'NEARUSDT',
  APT: 'APTUSDT', APTUSD: 'APTUSDT', APTUSDT: 'APTUSDT',
  ARB: 'ARBUSDT', ARBUSD: 'ARBUSDT', ARBUSDT: 'ARBUSDT',
  OP: 'OPUSDT', OPUSD: 'OPUSDT', OPUSDT: 'OPUSDT',
  SUI: 'SUIUSDT', SUIUSD: 'SUIUSDT', SUIUSDT: 'SUIUSDT',
  TON: 'TONUSDT', TONUSD: 'TONUSDT', TONUSDT: 'TONUSDT',
  AAVE: 'AAVEUSDT', AAVEUSD: 'AAVEUSDT', AAVEUSDT: 'AAVEUSDT',
  XLM: 'XLMUSDT', XLMUSD: 'XLMUSDT', XLMUSDT: 'XLMUSDT',
  HBAR: 'HBARUSDT', HBARUSD: 'HBARUSDT', HBARUSDT: 'HBARUSDT',
  TAO: 'TAOUSDT', TAOUSD: 'TAOUSDT', TAOUSDT: 'TAOUSDT',
  SHIB: 'SHIBUSDT', SHIBUSD: 'SHIBUSDT', SHIBUSDT: 'SHIBUSDT',
  PEPE: 'PEPEUSDT', PEPEUSD: 'PEPEUSDT', PEPEUSDT: 'PEPEUSDT',
  WIF: 'WIFUSDT', WIFUSD: 'WIFUSDT', WIFUSDT: 'WIFUSDT',
  BONK: 'BONKUSDT', BONKUSD: 'BONKUSDT', BONKUSDT: 'BONKUSDT',
  FLOKI: 'FLOKIUSDT', FLOKIUSD: 'FLOKIUSDT', FLOKIUSDT: 'FLOKIUSDT',
  TRUMP: 'TRUMPUSDT', TRUMPUSD: 'TRUMPUSDT', TRUMPUSDT: 'TRUMPUSDT',
};

const PEPPERSTONE_SYMBOL_ALIAS: Record<string, string> = {
  GOLD: 'XAUUSD',
  XAUUSD: 'XAUUSD',
  SILVER: 'XAGUSD',
  XAGUSD: 'XAGUSD',
  US100: 'NAS100',
  NAS100: 'NAS100',
  SPX500: 'US500',
  US500: 'US500',
  US30: 'US30',
  GER40: 'GER40',
  UK100: 'UK100',
};

function normalizeSymbolKey(symbol: string): string {
  return String(symbol || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9.]/g, '');
}

export function isForexSymbol(symbol: string): boolean {
  const s = normalizeSymbolKey(symbol);
  if (s.length !== 6) return false;
  if (s.startsWith('XAU') || s.startsWith('XAG') || s.startsWith('XPT') || s.startsWith('XPD')) {
    return false;
  }
  const base = s.slice(0, 3);
  const quote = s.slice(3, 6);
  return FOREX_CURRENCIES.has(base) && FOREX_CURRENCIES.has(quote);
}

/**
 * Classifies any GOGX Terminal symbol into its institutional market-hours class.
 */
export function classifyMarketAssetClass(
  symbol: string,
  category?: string,
): MarketAssetClass {
  const s = normalizeSymbolKey(symbol);
  const cat = String(category || '').toLowerCase();

  if (cat === 'crypto' || cat === 'will' || CRYPTO_SYMBOLS.has(s) || s.endsWith('USDT')) {
    return 'crypto';
  }
  if (
    METALS_AND_INDICES_SYMBOLS.has(s) ||
    cat === 'commodities' ||
    cat === 'metals' ||
    cat === 'indices'
  ) {
    return 'metals_indices';
  }
  if (cat === 'forex' || isForexSymbol(s)) {
    return 'forex';
  }
  return 'equities';
}

/**
 * Resolves the internal institutional feed provider route for a symbol.
 * Strictly internal — never display provider names in UI.
 */
export function resolveInternalFeedRoute(
  symbol: string,
  category?: string,
): InternalFeedRoute {
  const s = normalizeSymbolKey(symbol);
  const assetClass = classifyMarketAssetClass(s, category);

  if (assetClass === 'crypto') {
    const binancePair = CRYPTO_BASE_MAP[s] || (s.endsWith('USDT') ? s : `${s}USDT`);
    return {
      assetClass,
      primaryProvider: 'BINANCE',
      internalFeedSymbol: `BINANCE:${binancePair}`,
      wsEndpoint: 'wss://stream.binance.com:9443/ws',
    };
  }

  if (assetClass === 'forex') {
    return {
      assetClass,
      primaryProvider: 'FOREXCOM',
      fallbackProvider: 'FXCM',
      internalFeedSymbol: `FOREXCOM:${s}`,
    };
  }

  if (assetClass === 'metals_indices') {
    const mapped = PEPPERSTONE_SYMBOL_ALIAS[s] || s;
    return {
      assetClass,
      primaryProvider: 'PEPPERSTONE',
      internalFeedSymbol: `PEPPERSTONE:${mapped}`,
    };
  }

  const exchange: InternalFeedProvider = NYSE_EQUITIES.has(s) ? 'NYSE' : 'NASDAQ';
  return {
    assetClass: 'equities',
    primaryProvider: exchange,
    internalFeedSymbol: `${exchange}:${s}`,
  };
}

/**
 * Returns the Binance spot USDT pair (e.g., "BTCUSDT") if the symbol is a supported
 * Binance 24/7 crypto pair, or null otherwise. Strictly internal.
 */
export function resolveInternalBinancePair(symbol: string): string | null {
  const s = normalizeSymbolKey(symbol);
  return CRYPTO_BASE_MAP[s] ?? null;
}

// =========================================================================
// DST-AWARE AMERICA/NEW_YORK (ET) CLOCK & HOLIDAY ENGINE
// =========================================================================

interface EtCalendarParts {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
  weekdayIdx: number; // 0=Sun..6=Sat
  weekdayShort: string;
  hour: number; // 0..23
  minute: number; // 0..59
  minsOfDay: number; // 0..1439
}

const WEEKDAY_MAP: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

let etFormatter: Intl.DateTimeFormat | null = null;
function getEtFormatter(): Intl.DateTimeFormat {
  if (!etFormatter) {
    etFormatter = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/New_York',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  }
  return etFormatter;
}

export function getEtParts(nowMs: number): EtCalendarParts {
  try {
    const parts = getEtFormatter().formatToParts(new Date(nowMs));
    const year = Number(parts.find((p) => p.type === 'year')?.value ?? 2026);
    const month = Number(parts.find((p) => p.type === 'month')?.value ?? 1);
    const day = Number(parts.find((p) => p.type === 'day')?.value ?? 1);
    const weekdayShort = parts.find((p) => p.type === 'weekday')?.value ?? 'Mon';
    const rawHour = Number(parts.find((p) => p.type === 'hour')?.value ?? 0);
    const hour = rawHour === 24 ? 0 : rawHour % 24;
    const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? 0);
    const weekdayIdx = WEEKDAY_MAP[weekdayShort] ?? 1;
    return {
      year,
      month,
      day,
      weekdayIdx,
      weekdayShort,
      hour,
      minute,
      minsOfDay: hour * 60 + minute,
    };
  } catch {
    // Fallback to UTC-5 if Intl timezone database is unavailable
    const d = new Date(nowMs - 5 * 3600_000);
    const weekdayIdx = d.getUTCDay();
    const hour = d.getUTCHours();
    const minute = d.getUTCMinutes();
    return {
      year: d.getUTCFullYear(),
      month: d.getUTCMonth() + 1,
      day: d.getUTCDate(),
      weekdayIdx,
      weekdayShort: WEEKDAY_NAMES[weekdayIdx],
      hour,
      minute,
      minsOfDay: hour * 60 + minute,
    };
  }
}

/**
 * Anonymous Gregorian algorithm for Easter Sunday (month 1..12, day 1..31).
 */
function getEasterSunday(year: number): {month: number; day: number} {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return {month, day};
}

function dateKey(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function nthWeekdayOfMonth(
  year: number,
  month: number,
  targetDow: number,
  nth: number,
): number {
  const firstDow = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const offset = (targetDow - firstDow + 7) % 7;
  return 1 + offset + (nth - 1) * 7;
}

function lastWeekdayOfMonth(
  year: number,
  month: number,
  targetDow: number,
): number {
  const lastDate = new Date(Date.UTC(year, month, 0));
  const lastDay = lastDate.getUTCDate();
  const lastDow = lastDate.getUTCDay();
  const back = (lastDow - targetDow + 7) % 7;
  return lastDay - back;
}

function observedFixedHoliday(
  year: number,
  month: number,
  day: number,
): {year: number; month: number; day: number} {
  const d = new Date(Date.UTC(year, month - 1, day));
  const dow = d.getUTCDay();
  if (dow === 6) {
    // Saturday -> observed Friday
    d.setUTCDate(d.getUTCDate() - 1);
  } else if (dow === 0) {
    // Sunday -> observed Monday
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
  };
}

const usEquityHolidayCache = new Map<number, Set<string>>();

/**
 * Official NYSE / NASDAQ full-day holiday calendar for a given year.
 */
function getUsEquityHolidays(year: number): Set<string> {
  const cached = usEquityHolidayCache.get(year);
  if (cached) return cached;

  const set = new Set<string>();
  const addObserved = (m: number, d: number) => {
    const obs = observedFixedHoliday(year, m, d);
    set.add(dateKey(obs.year, obs.month, obs.day));
  };

  // New Year's Day (Jan 1) + check if next year's Jan 1 is observed on Dec 31 of this year
  addObserved(1, 1);
  const nextNyObs = observedFixedHoliday(year + 1, 1, 1);
  if (nextNyObs.year === year) {
    set.add(dateKey(nextNyObs.year, nextNyObs.month, nextNyObs.day));
  }

  // MLK Jr. Day (3rd Mon Jan)
  set.add(dateKey(year, 1, nthWeekdayOfMonth(year, 1, 1, 3)));
  // Presidents' Day (3rd Mon Feb)
  set.add(dateKey(year, 2, nthWeekdayOfMonth(year, 2, 1, 3)));
  // Good Friday (2 days before Easter Sunday)
  const easter = getEasterSunday(year);
  const gf = new Date(Date.UTC(year, easter.month - 1, easter.day - 2));
  set.add(dateKey(gf.getUTCFullYear(), gf.getUTCMonth() + 1, gf.getUTCDate()));
  // Memorial Day (Last Mon May)
  set.add(dateKey(year, 5, lastWeekdayOfMonth(year, 5, 1)));
  // Juneteenth (Jun 19)
  addObserved(6, 19);
  // Independence Day (Jul 4)
  addObserved(7, 4);
  // Labor Day (1st Mon Sep)
  set.add(dateKey(year, 9, nthWeekdayOfMonth(year, 9, 1, 1)));
  // Thanksgiving Day (4th Thu Nov)
  set.add(dateKey(year, 11, nthWeekdayOfMonth(year, 11, 4, 4)));
  // Christmas Day (Dec 25)
  addObserved(12, 25);

  usEquityHolidayCache.set(year, set);
  return set;
}

/**
 * Major global FX / Spot Metals / CFD Indices full-day closures:
 * Christmas Day (Dec 25) and New Year's Day (Jan 1).
 */
export function isGlobalMajorHoliday(et: EtCalendarParts): boolean {
  return (
    (et.month === 12 && et.day === 25) ||
    (et.month === 1 && et.day === 1)
  );
}

export function isUsEquityHoliday(et: EtCalendarParts): boolean {
  return getUsEquityHolidays(et.year).has(dateKey(et.year, et.month, et.day));
}

function isOpenAtEt(assetClass: MarketAssetClass, et: EtCalendarParts): boolean {
  if (assetClass === 'crypto') return true;

  if (assetClass === 'equities') {
    if (et.weekdayIdx === 0 || et.weekdayIdx === 6) return false;
    if (isUsEquityHoliday(et)) return false;
    // Mon-Fri 09:30 - 16:00 ET
    return et.minsOfDay >= 9 * 60 + 30 && et.minsOfDay < 16 * 60;
  }

  if (assetClass === 'forex') {
    if (isGlobalMajorHoliday(et)) return false;
    // Closed Saturday all day
    if (et.weekdayIdx === 6) return false;
    // Closed Friday >= 17:00 ET
    if (et.weekdayIdx === 5 && et.minsOfDay >= 17 * 60) return false;
    // Closed Sunday < 17:00 ET
    if (et.weekdayIdx === 0 && et.minsOfDay < 17 * 60) return false;
    return true;
  }

  // Metals (XAUUSD, XAGUSD) & CFD Indices (NAS100, US30, US500, GER40, UK100):
  // Open Sun 18:00 ET -> Fri 17:00 ET, with daily maintenance break 17:00 - 18:00 ET
  if (isGlobalMajorHoliday(et)) return false;
  if (et.weekdayIdx === 6) return false;
  if (et.weekdayIdx === 5 && et.minsOfDay >= 17 * 60) return false;
  if (et.weekdayIdx === 0 && et.minsOfDay < 18 * 60) return false;
  // Daily maintenance break 17:00 - 18:00 ET (Mon-Thu)
  if (et.minsOfDay >= 17 * 60 && et.minsOfDay < 18 * 60) return false;
  return true;
}

/**
 * Scans forward from nowMs in 30-minute increments (up to 7 days) to find
 * the exact next open timestamp in America/New_York time.
 */
function findNextOpenMs(
  assetClass: MarketAssetClass,
  nowMs: number,
): number | null {
  if (assetClass === 'crypto') return null;
  const stepMs = 30 * 60_000;
  const startMs = Math.ceil((nowMs + 60_000) / stepMs) * stepMs;
  const maxSteps = (7 * 24 * 60) / 30;
  for (let i = 0; i <= maxSteps; i++) {
    const candidateMs = startMs + i * stepMs;
    const et = getEtParts(candidateMs);
    if (isOpenAtEt(assetClass, et)) {
      return candidateMs;
    }
  }
  return null;
}

function formatEtOpenLabel(nextOpenMs: number, nowEt: EtCalendarParts): string {
  const nextEt = getEtParts(nextOpenMs);
  const hh = String(nextEt.hour).padStart(2, '0');
  const mm = String(nextEt.minute).padStart(2, '0');
  const sameDay =
    nextEt.year === nowEt.year &&
    nextEt.month === nowEt.month &&
    nextEt.day === nowEt.day;
  return sameDay ? `Today ${hh}:${mm} ET` : `${nextEt.weekdayShort} ${hh}:${mm} ET`;
}

/**
 * Computes real-time institutional market status for any instrument in GOGX Terminal.
 * 100% English, 100% White-Label (zero external broker/exchange names).
 */
export function getMarketScheduleStatus(
  symbol: string,
  category?: string,
  nowMs = Date.now(),
): MarketScheduleStatus {
  const assetClass = classifyMarketAssetClass(symbol, category);

  if (assetClass === 'crypto') {
    return {
      isOpen: true,
      marketOpen: true,
      assetClass,
      statusLabel: 'Market Open',
      sessionLabel: 'Open 24/7',
      nextOpenText: '24/7',
      nextSessionText: '24/7',
      nextOpenMs: null,
      tooltipText: 'Market Open · Real-Time Feed',
      closedOrderMessage: '',
    };
  }

  const et = getEtParts(nowMs);
  const isOpen = isOpenAtEt(assetClass, et);

  if (isOpen) {
    const closeText =
      assetClass === 'equities'
        ? 'Closes 16:00 ET'
        : assetClass === 'metals_indices'
          ? 'Daily break 17:00 ET'
          : 'Closes Fri 17:00 ET';
    return {
      isOpen: true,
      marketOpen: true,
      assetClass,
      statusLabel: 'Market Open',
      sessionLabel: 'Market Open',
      nextOpenText: closeText,
      nextSessionText: closeText,
      nextOpenMs: null,
      tooltipText: 'Market Open · Real-Time Feed',
      closedOrderMessage: '',
    };
  }

  const nextOpenMs = findNextOpenMs(assetClass, nowMs);
  const nextOpenLabel = nextOpenMs
    ? formatEtOpenLabel(nextOpenMs, et)
    : assetClass === 'equities'
      ? 'Mon 09:30 ET'
      : assetClass === 'metals_indices'
        ? 'Sun 18:00 ET'
        : 'Sun 17:00 ET';

  return {
    isOpen: false,
    marketOpen: false,
    assetClass,
    statusLabel: 'Market Closed',
    sessionLabel: 'Market Closed',
    nextOpenText: nextOpenLabel,
    nextSessionText: `Opens ${nextOpenLabel}`,
    nextOpenMs,
    tooltipText: `Market Closed · Opens ${nextOpenLabel}`,
    closedOrderMessage: `Market Closed — Trading resumes at ${nextOpenLabel}`,
  };
}
