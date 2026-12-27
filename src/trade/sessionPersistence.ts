/**
 * Centralized Trader Session State Persistence for GOGX Terminal (Mobile & Desktop).
 *
 * Guarantees that closing the app, switching apps on iOS PWA, or refreshing (F5)
 * NEVER resets the trader's active account, quick BUY/SELL button visibility,
 * active symbol/pair, or active timeframe.
 */

import type {WillTradeAccount, WillTradeTimeframe} from './tradeTypes';

export const WVT4_ACTIVE_ACCOUNT_ID_KEY = 'wvt4_active_account_id';
export const WVT4_DEMO_ACCOUNT_ID_KEY = 'wvt4_demo_active_account_id';
export const WVT4_SHOW_QUICK_TRADE_BUTTONS_KEY =
  'wvt4_show_quick_trade_buttons';
export const WVT4_ACTIVE_SYMBOL_KEY = 'wvt4_active_symbol';
export const WVT4_ACTIVE_TIMEFRAME_KEY = 'wvt4_active_timeframe';
export const WVT4_LEGACY_LAST_MARKET_KEY = 'wvt4_last_market_v1';

const VALID_TIMEFRAMES = new Set<WillTradeTimeframe>([
  '1m',
  '2m',
  '3m',
  '5m',
  '15m',
  '30m',
  '1H',
  '2H',
  '4H',
  '6H',
  '12H',
  '1D',
  '1W',
]);

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function getDefaultStorage(): StorageLike | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function getUserScopedAccountKey(userId: number): string {
  return `${WVT4_ACTIVE_ACCOUNT_ID_KEY}_${userId}`;
}

function parsePositiveInt(raw: string | null): number | null {
  if (!raw) return null;
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

/**
 * Reads the persisted active account ID.
 * Checks user-scoped key first (when userId is known), then falls back to the
 * primary `wvt4_active_account_id` key.
 */
export function readPersistedActiveAccountId(
  userId?: number | null,
  storage: StorageLike | null = getDefaultStorage(),
): number | null {
  if (!storage) return null;
  try {
    if (userId && Number.isInteger(userId) && userId > 0) {
      const scoped = parsePositiveInt(
        storage.getItem(getUserScopedAccountKey(userId)),
      );
      if (scoped !== null) return scoped;
    }
    return parsePositiveInt(storage.getItem(WVT4_ACTIVE_ACCOUNT_ID_KEY));
  } catch {
    return null;
  }
}

/**
 * Persists the trader's selected account ID immediately to localStorage.
 * Writes both `wvt4_active_account_id` and (when userId is available) the
 * user-scoped key so multi-user devices never overwrite each other.
 */
export function writePersistedActiveAccountId(
  accountId: number,
  userId?: number | null,
  storage: StorageLike | null = getDefaultStorage(),
): void {
  if (!storage || !Number.isInteger(accountId) || accountId <= 0) return;
  try {
    const str = String(accountId);
    storage.setItem(WVT4_ACTIVE_ACCOUNT_ID_KEY, str);
    if (userId && Number.isInteger(userId) && userId > 0) {
      storage.setItem(getUserScopedAccountKey(userId), str);
    }
  } catch {
    // ignore storage quota errors
  }
}

/**
 * Synchronously resolves which account should be active once the server's
 * account list arrives, preventing any race condition that overwrites the
 * trader's persisted account with `accounts[0]`.
 *
 * Priority:
 * 1. Explicit in-memory user selection (`inMemorySelectedId`) if present in `accounts`
 * 2. Persisted `wvt4_active_account_id` from localStorage if present in `accounts`
 * 3. First active non-demo account, or `accounts[0]` (only if neither 1 nor 2 exists)
 */
export function resolveActiveAccountId(params: {
  accounts: Pick<WillTradeAccount, 'id' | 'status' | 'accountType'>[];
  inMemorySelectedId: number | null;
  userId?: number | null;
  storage?: StorageLike | null;
}): number | null {
  const {accounts, inMemorySelectedId, userId, storage} = params;
  if (!Array.isArray(accounts) || accounts.length === 0) {
    return inMemorySelectedId ?? readPersistedActiveAccountId(userId, storage);
  }

  const persistedId = readPersistedActiveAccountId(userId, storage);

  // 1. Prefer persisted account ID if it matches a valid account for this user
  //    unless the user explicitly selected a different valid account in memory
  if (
    inMemorySelectedId !== null &&
    accounts.some((a) => a.id === inMemorySelectedId)
  ) {
    return inMemorySelectedId;
  }

  if (persistedId !== null && accounts.some((a) => a.id === persistedId)) {
    return persistedId;
  }

  // 2. Fallback to primary active real account (or first account) ONLY when
  //    no valid persisted selection exists
  const fallback =
    accounts.find((a) => a.status === 'active' && a.accountType !== 'demo') ??
    accounts[0];
  return fallback ? fallback.id : null;
}

export function readPersistedDemoAccountId(
  fallbackId = 900101,
  storage: StorageLike | null = getDefaultStorage(),
): number {
  if (!storage) return fallbackId;
  try {
    const parsed = parsePositiveInt(storage.getItem(WVT4_DEMO_ACCOUNT_ID_KEY));
    return parsed ?? fallbackId;
  } catch {
    return fallbackId;
  }
}

export function writePersistedDemoAccountId(
  accountId: number,
  storage: StorageLike | null = getDefaultStorage(),
): void {
  if (!storage || !Number.isInteger(accountId) || accountId <= 0) return;
  try {
    storage.setItem(WVT4_DEMO_ACCOUNT_ID_KEY, String(accountId));
  } catch {
    // ignore
  }
}

/**
 * Reads Quick Trade BUY/SELL panel visibility from localStorage.
 * Defaults to `true` ONLY if the user has never toggled it.
 * If stored as `'false'`, strictly returns `false` on first render (zero flicker).
 */
export function readQuickTradeButtonsVisible(
  storage: StorageLike | null = getDefaultStorage(),
): boolean {
  if (!storage) return true;
  try {
    const raw = storage.getItem(WVT4_SHOW_QUICK_TRADE_BUTTONS_KEY);
    if (raw === 'false' || raw === '0') return false;
    if (raw === 'true' || raw === '1') return true;
    return true;
  } catch {
    return true;
  }
}

export function writeQuickTradeButtonsVisible(
  visible: boolean,
  storage: StorageLike | null = getDefaultStorage(),
): void {
  if (!storage) return;
  try {
    storage.setItem(
      WVT4_SHOW_QUICK_TRADE_BUTTONS_KEY,
      visible ? 'true' : 'false',
    );
  } catch {
    // ignore
  }
}

/**
 * Reads the trader's last active symbol/pair and timeframe from localStorage.
 * Prefers dedicated keys (`wvt4_active_symbol`, `wvt4_active_timeframe`) and
 * falls back seamlessly to legacy `wvt4_last_market_v1`.
 */
export function readPersistedMarketContext(
  fallbackSymbol: string,
  fallbackTimeframe: WillTradeTimeframe = '15m',
  storage: StorageLike | null = getDefaultStorage(),
): {symbol: string; timeframe: WillTradeTimeframe} {
  if (!storage) {
    return {symbol: fallbackSymbol, timeframe: fallbackTimeframe};
  }
  try {
    const directSym = storage.getItem(WVT4_ACTIVE_SYMBOL_KEY)?.trim();
    const directTf = storage.getItem(WVT4_ACTIVE_TIMEFRAME_KEY)?.trim() as
      | WillTradeTimeframe
      | undefined;

    let legacySym: string | undefined;
    let legacyTf: WillTradeTimeframe | undefined;
    const rawLegacy = storage.getItem(WVT4_LEGACY_LAST_MARKET_KEY);
    if (rawLegacy) {
      const parsed = JSON.parse(rawLegacy) as {
        symbol?: string;
        timeframe?: WillTradeTimeframe;
      };
      if (typeof parsed.symbol === 'string' && parsed.symbol.trim()) {
        legacySym = parsed.symbol.trim();
      }
      if (parsed.timeframe && VALID_TIMEFRAMES.has(parsed.timeframe)) {
        legacyTf = parsed.timeframe;
      }
    }

    const resolvedSymbol = directSym || legacySym || fallbackSymbol;
    const resolvedTf =
      directTf && VALID_TIMEFRAMES.has(directTf)
        ? directTf
        : legacyTf || fallbackTimeframe;

    return {symbol: resolvedSymbol, timeframe: resolvedTf};
  } catch {
    return {symbol: fallbackSymbol, timeframe: fallbackTimeframe};
  }
}

export function writePersistedMarketContext(
  symbol: string,
  timeframe: WillTradeTimeframe,
  storage: StorageLike | null = getDefaultStorage(),
): void {
  if (!storage) return;
  try {
    const cleanSym = symbol.trim();
    if (cleanSym) {
      storage.setItem(WVT4_ACTIVE_SYMBOL_KEY, cleanSym);
    }
    if (VALID_TIMEFRAMES.has(timeframe)) {
      storage.setItem(WVT4_ACTIVE_TIMEFRAME_KEY, timeframe);
    }
    storage.setItem(
      WVT4_LEGACY_LAST_MARKET_KEY,
      JSON.stringify({symbol: cleanSym || symbol, timeframe}),
    );
  } catch {
    // ignore
  }
}
