import {
  DEFAULT_TIMEZONE_CONFIG,
  type ChartIndicatorsState,
  type WillTradeMarketItem,
} from './tradeTypes';
import type {EditableIndicatorKey} from './WillIndicatorEditorModal';

export interface ActiveChartIndicatorRow {
  key: EditableIndicatorKey;
  label: string;
  color: string;
  visible: boolean;
}

/**
 * Detects whether a chart canvas hex background is light (e.g. Pure White #FFFFFF)
 * so floating HUD text, indicator legends, and controls automatically flip to high-contrast dark ink.
 */
export function isLightCanvasColor(hex?: string | null): boolean {
  const raw = (hex || '#000000').trim().replace('#', '');
  let normalized = raw;
  if (raw.length === 3) {
    normalized = raw
      .split('')
      .map((ch) => ch + ch)
      .join('');
  }
  if (normalized.length !== 6 || !/^[0-9a-fA-F]{6}$/.test(normalized)) {
    return false;
  }
  const r = parseInt(normalized.slice(0, 2), 16);
  const g = parseInt(normalized.slice(2, 4), 16);
  const b = parseInt(normalized.slice(4, 6), 16);
  return 0.299 * r + 0.587 * g + 0.114 * b > 165;
}

/**
 * Returns the full human-readable institutional pair display title matching the terminal header.
 */
export function getFullInstrumentDisplayName(
  market: Pick<WillTradeMarketItem, 'symbol' | 'pair' | 'name'>,
): string {
  const sym = (market.symbol || '').toUpperCase();
  if (sym === 'XAUUSD' || sym === 'GOLD') return 'Spot Gold / US Dollar';
  if (sym === 'XAGUSD' || sym === 'SILVER') return 'Spot Silver / US Dollar';
  if (sym === 'BTCUSD') return 'Bitcoin / US Dollar';
  if (sym === 'ETHUSD') return 'Ethereum / US Dollar';
  if (sym === 'SOLUSD') return 'Solana / US Dollar';
  if (sym === 'EURUSD') return 'Euro / US Dollar';
  if (sym === 'GBPUSD') return 'British Pound / US Dollar';
  if (sym === 'USDJPY') return 'US Dollar / Japanese Yen';
  if (sym === 'USDCHF') return 'US Dollar / Swiss Franc';
  if (sym === 'AUDUSD') return 'Australian Dollar / US Dollar';
  if (sym === 'USDCAD') return 'US Dollar / Canadian Dollar';
  if (sym === 'US100' || sym === 'NAS100') return 'Nasdaq 100 / US Dollar';
  if (sym === 'SPX500' || sym === 'US500') return 'S&P 500 / US Dollar';
  if (sym === 'US30') return 'Dow Jones 30 / US Dollar';
  if (sym === 'SVRA') return 'Sovara / US Dollar';
  if (market.name && market.name.includes('/')) return market.name;
  return market.pair || market.name || market.symbol;
}

/**
 * Extracts strictly the real active indicators configured by the user on the chart.
 * Never returns placeholder or hardcoded dummy entries.
 */
export function extractActiveChartIndicators(
  indicators: ChartIndicatorsState,
  bullColor = '#089981',
): ActiveChartIndicatorRow[] {
  const list: ActiveChartIndicatorRow[] = [];

  for (const tzInst of indicators.timeZones ?? []) {
    if (!tzInst.enabled) continue;
    list.push({
      key: `tz_inst:${tzInst.id}`,
      label: `Time Zone (${tzInst.startTime}–${tzInst.endTime})`,
      color: tzInst.color || '#2563EB',
      visible: tzInst.visible !== false,
    });
  }

  const tz = indicators.timeZone ?? DEFAULT_TIMEZONE_CONFIG;
  if (tz.enabled) {
    const activeSessions = tz.sessions.filter((s) => s.enabled).length;
    list.push({
      key: 'timeZone',
      label:
        activeSessions > 0
          ? `Session Zones (${activeSessions})`
          : 'Session Zones',
      color: '#3B82F6',
      visible: tz.visible !== false,
    });
  }

  if (indicators.ema20) {
    list.push({
      key: 'ema20',
      label: `EMA (${indicators.ema20Period || 20})`,
      color: indicators.ema20Color || '#38BDF8',
      visible: indicators.ema20Visible !== false,
    });
  }

  if (indicators.ema50) {
    list.push({
      key: 'ema50',
      label: `EMA (${indicators.ema50Period || 50})`,
      color: indicators.ema50Color || '#2563EB',
      visible: indicators.ema50Visible !== false,
    });
  }

  for (const ex of indicators.extraEmas ?? []) {
    if (!ex.enabled) continue;
    list.push({
      key: `extra_ema:${ex.id}`,
      label: `EMA (${ex.period})`,
      color: ex.color || '#22D3EE',
      visible: ex.visible !== false,
    });
  }

  if (indicators.sma200) {
    list.push({
      key: 'sma200',
      label: `SMA (${indicators.sma200Period || 200})`,
      color: indicators.sma200Color || '#C084FC',
      visible: indicators.sma200Visible !== false,
    });
  }

  if (indicators.vwap) {
    list.push({
      key: 'vwap',
      label: `VWAP${indicators.vwapShowBands !== false ? ' ±σ' : ''}`,
      color: indicators.vwapColor || '#3B82F6',
      visible: indicators.vwapVisible !== false,
    });
  }

  if (indicators.bollinger) {
    list.push({
      key: 'bollinger',
      label: `BB (${indicators.bollingerPeriod ?? 20}, ${indicators.bollingerStdDev ?? 2})`,
      color: indicators.bollingerColor || '#60A5FA',
      visible: indicators.bollingerVisible !== false,
    });
  }

  if (indicators.volume && indicators.volumeInLegend) {
    list.push({
      key: 'volume',
      label: 'Volume',
      color: bullColor,
      visible: indicators.volumeVisible !== false,
    });
  }

  if (indicators.rsi) {
    list.push({
      key: 'rsi',
      label: `RSI (${indicators.rsiPeriod || 14})`,
      color: indicators.rsiColor || '#A78BFA',
      visible: indicators.rsiVisible !== false,
    });
  }

  if (indicators.macd) {
    list.push({
      key: 'macd',
      label: `MACD (${indicators.macdFast ?? 12}, ${indicators.macdSlow ?? 26}, ${indicators.macdSignal ?? 9})`,
      color: indicators.macdColor || '#3B82F6',
      visible: indicators.macdVisible !== false,
    });
  }

  return list;
}

/**
 * Toggles the live visibility (eye / eye-off) of a specific active indicator without removing it.
 */
export function toggleChartIndicatorVisibility(
  prev: ChartIndicatorsState,
  key: EditableIndicatorKey,
): ChartIndicatorsState {
  if (key.startsWith('tz_inst:')) {
    const id = key.slice('tz_inst:'.length);
    return {
      ...prev,
      timeZones: (prev.timeZones ?? []).map((item) =>
        item.id === id ? {...item, visible: item.visible === false} : item,
      ),
    };
  }

  if (key === 'timeZone') {
    const base = prev.timeZone ?? DEFAULT_TIMEZONE_CONFIG;
    return {
      ...prev,
      timeZone: {
        ...base,
        visible: base.visible === false,
      },
    };
  }

  if (key.startsWith('extra_ema:')) {
    const id = key.slice('extra_ema:'.length);
    return {
      ...prev,
      extraEmas: (prev.extraEmas ?? []).map((item) =>
        item.id === id ? {...item, visible: item.visible === false} : item,
      ),
    };
  }

  if (key === 'ema20') {
    return {...prev, ema20Visible: prev.ema20Visible === false};
  }
  if (key === 'ema50') {
    return {...prev, ema50Visible: prev.ema50Visible === false};
  }
  if (key === 'sma200') {
    return {...prev, sma200Visible: prev.sma200Visible === false};
  }
  if (key === 'vwap') {
    return {...prev, vwapVisible: prev.vwapVisible === false};
  }
  if (key === 'bollinger') {
    return {...prev, bollingerVisible: prev.bollingerVisible === false};
  }
  if (key === 'volume') {
    return {...prev, volumeVisible: prev.volumeVisible === false};
  }
  if (key === 'rsi') {
    return {...prev, rsiVisible: prev.rsiVisible === false};
  }
  if (key === 'macd') {
    return {...prev, macdVisible: prev.macdVisible === false};
  }

  return prev;
}
