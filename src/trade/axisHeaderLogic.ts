import type {WillTradePosition, WillTradeTimeframe} from './tradeTypes.ts';

export interface LivePositionBadgeInfo {
  label: string;
  direction: 'long' | 'short' | 'flat';
  count: number;
}

/**
 * Pure helper computing the solid blue position status badge:
 * - Long net open count -> "L +N"
 * - Short net open count -> "S -N"
 * - No open positions -> "0 Pos"
 */
export function computePositionBadgeInfo(
  positions: ReadonlyArray<Pick<WillTradePosition, 'side' | 'status'>>,
): LivePositionBadgeInfo {
  const open = positions.filter((p) => p.status === 'open');
  if (open.length === 0) {
    return {label: '0 Pos', direction: 'flat', count: 0};
  }
  let longs = 0;
  let shorts = 0;
  for (const p of open) {
    if (p.side === 'buy') longs += 1;
    else shorts += 1;
  }
  if (longs >= shorts) {
    return {label: `L +${open.length}`, direction: 'long', count: open.length};
  }
  return {label: `S -${open.length}`, direction: 'short', count: open.length};
}

export function getPnlBadgeColorClass(value: number): string {
  if (value > 0.005) return 'bg-[#16A34A] text-white';
  if (value < -0.005) return 'bg-[#DC2626] text-white';
  return 'bg-[#1F2430] text-[#CBD5E1] border border-white/[0.1]';
}

export const DESKTOP_TIMEFRAME_STRIP: Array<{
  label: string;
  tf: WillTradeTimeframe;
}> = [
  {label: '1m', tf: '1m'},
  {label: '2m', tf: '1m'},
  {label: '3m', tf: '3m'},
  {label: '5m', tf: '5m'},
  {label: '10m', tf: '5m'},
  {label: '15m', tf: '15m'},
  {label: '20m', tf: '15m'},
  {label: '30m', tf: '30m'},
  {label: '45m', tf: '30m'},
  {label: '1h', tf: '1H'},
  {label: '2h', tf: '2H'},
  {label: '4h', tf: '4H'},
  {label: 'D', tf: '1D'},
  {label: 'W', tf: '1W'},
  {label: 'M', tf: '1W'},
];

export function mapTimeframeToStripLabel(tf: WillTradeTimeframe): string {
  switch (tf) {
    case '1H':
      return '1h';
    case '2H':
      return '2h';
    case '4H':
      return '4h';
    case '1D':
      return 'D';
    case '1W':
      return 'W';
    default:
      return tf;
  }
}
