import './will-professional.css';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import React, {useMemo, useState} from 'react';
import type {WillTradePosition} from './tradeTypes';
import {formatTradePrice, formatUsdSigned} from './tradeTypes';

interface WillTradeCalendarViewProps {
  history: WillTradePosition[];
  openPositions: WillTradePosition[];
  onJumpToSymbol?: (symbol: string) => void;
}

interface DaySummary {
  key: string; // YYYY-MM-DD
  date: Date;
  inCurrentMonth: boolean;
  isToday: boolean;
  pnlUsd: number;
  trades: WillTradePosition[];
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const WEEKDAY_HEADERS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function toDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const WillTradeCalendarView: React.FC<WillTradeCalendarViewProps> = ({
  history,
  openPositions,
  onJumpToSymbol,
}) => {
  const today = useMemo(() => new Date(), []);
  const todayKey = useMemo(() => toDateKey(today), [today]);

  const [cursorYear, setCursorYear] = useState<number>(today.getFullYear());
  const [cursorMonth, setCursorMonth] = useState<number>(today.getMonth());
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null);

  // Map closed trades by local YYYY-MM-DD
  const tradesByDay = useMemo(() => {
    const map = new Map<string, {pnlUsd: number; trades: WillTradePosition[]}>();
    for (const pos of history) {
      const ts = pos.closedAt ?? pos.createdAt;
      if (!ts) continue;
      const key = toDateKey(new Date(ts));
      const prev = map.get(key) ?? {pnlUsd: 0, trades: []};
      prev.pnlUsd += Number(pos.realizedPnlUsd ?? 0);
      prev.trades.push(pos);
      map.set(key, prev);
    }
    return map;
  }, [history]);

  // Build 5 or 6 Monday-starting weeks for cursorMonth
  const weeks = useMemo(() => {
    const firstOfMonth = new Date(cursorYear, cursorMonth, 1);
    const lastOfMonth = new Date(cursorYear, cursorMonth + 1, 0);
    // Monday = 0 ... Sunday = 6
    const startOffset = (firstOfMonth.getDay() + 6) % 7;
    const gridStart = new Date(cursorYear, cursorMonth, 1 - startOffset);

    const totalDays = startOffset + lastOfMonth.getDate();
    const numWeeks = Math.max(5, Math.ceil(totalDays / 7));

    const result: Array<{
      weekIndex: number;
      days: DaySummary[];
      weekPnlUsd: number;
      weekTradeCount: number;
    }> = [];

    for (let w = 0; w < numWeeks; w += 1) {
      const days: DaySummary[] = [];
      let weekPnlUsd = 0;
      let weekTradeCount = 0;
      for (let d = 0; d < 7; d += 1) {
        const dt = new Date(
          gridStart.getFullYear(),
          gridStart.getMonth(),
          gridStart.getDate() + w * 7 + d,
        );
        const key = toDateKey(dt);
        const bucket = tradesByDay.get(key);
        const inCurrentMonth =
          dt.getMonth() === cursorMonth && dt.getFullYear() === cursorYear;
        const pnlUsd = bucket?.pnlUsd ?? 0;
        const trades = bucket?.trades ?? [];

        if (inCurrentMonth) {
          weekPnlUsd += pnlUsd;
          weekTradeCount += trades.length;
        }

        days.push({
          key,
          date: dt,
          inCurrentMonth,
          isToday: key === todayKey,
          pnlUsd,
          trades,
        });
      }
      result.push({
        weekIndex: w + 1,
        days,
        weekPnlUsd,
        weekTradeCount,
      });
    }
    return result;
  }, [cursorYear, cursorMonth, tradesByDay, todayKey]);

  // Monthly aggregate KPIs
  const monthlyStats = useMemo(() => {
    let totalPnl = 0;
    let totalTrades = 0;
    let winningTrades = 0;
    let greenDays = 0;
    let redDays = 0;

    for (const wk of weeks) {
      for (const day of wk.days) {
        if (!day.inCurrentMonth || day.trades.length === 0) continue;
        totalPnl += day.pnlUsd;
        totalTrades += day.trades.length;
        if (day.pnlUsd > 0) greenDays += 1;
        else if (day.pnlUsd < 0) redDays += 1;
        for (const t of day.trades) {
          if (Number(t.realizedPnlUsd ?? 0) > 0) winningTrades += 1;
        }
      }
    }

    const winRate =
      totalTrades > 0 ? Math.round((winningTrades / totalTrades) * 100) : 0;

    return {totalPnl, totalTrades, winRate, greenDays, redDays};
  }, [weeks]);

  const selectedDay = useMemo(() => {
    if (!selectedDayKey) return null;
    for (const wk of weeks) {
      const found = wk.days.find((d) => d.key === selectedDayKey);
      if (found) return found;
    }
    return null;
  }, [selectedDayKey, weeks]);

  const goPrevMonth = () => {
    if (cursorMonth === 0) {
      setCursorYear((y) => y - 1);
      setCursorMonth(11);
    } else {
      setCursorMonth((m) => m - 1);
    }
    setSelectedDayKey(null);
  };

  const goNextMonth = () => {
    if (cursorMonth === 11) {
      setCursorYear((y) => y + 1);
      setCursorMonth(0);
    } else {
      setCursorMonth((m) => m + 1);
    }
    setSelectedDayKey(null);
  };

  const goToday = () => {
    setCursorYear(today.getFullYear());
    setCursorMonth(today.getMonth());
    setSelectedDayKey(todayKey);
  };

  return (
    <div className="will-pnl-calendar flex-1 min-h-0 overflow-y-auto bg-[#000000] px-3 sm:px-6 py-4 sm:py-6">
      <div className="will-calendar-inner mx-auto space-y-4">
        {/* Top Monthly P&L Summary Banner (Pure Black + Imperial Blue Institutional Precision) */}
        <div className="will-calendar-summary px-4 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#1D4ED8]/20 border border-[#3B82F6]/35 flex items-center justify-center text-[#60A5FA] shrink-0">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#A1A1AA]">
                MONTHLY REALIZED P&amp;L
              </p>
              <p
                className={`text-2xl sm:text-3xl font-extrabold font-mono tabular-nums tracking-tight ${
                  monthlyStats.totalPnl > 0
                    ? 'text-[#10B981]'
                    : monthlyStats.totalPnl < 0
                      ? 'text-[#F43F5E]'
                      : 'text-white'
                }`}
              >
                {monthlyStats.totalPnl === 0
                  ? '$0.00'
                  : formatUsdSigned(monthlyStats.totalPnl)}
              </p>
            </div>
          </div>

          {/* Crisp Performance Metrics */}
          <div className="will-calendar-kpis flex flex-wrap items-center gap-2 sm:gap-3 font-mono text-xs tabular-nums">
            <div className="px-3 py-2 rounded-xl bg-[#000000] border border-[#3B82F6]/30">
              <span className="text-[#A1A1AA] block text-[10px]">TRADES</span>
              <span className="text-white font-bold">{monthlyStats.totalTrades}</span>
            </div>
            <div className="px-3 py-2 rounded-xl bg-[#000000] border border-[#3B82F6]/30">
              <span className="text-[#A1A1AA] block text-[10px]">WIN RATE</span>
              <span className="text-[#60A5FA] font-bold">
                {monthlyStats.winRate}%
              </span>
            </div>
            <div className="px-3 py-2 rounded-xl bg-[#000000] border border-[#3B82F6]/30">
              <span className="text-[#A1A1AA] block text-[10px]">DAYS +/-</span>
              <span>
                <span className="text-[#10B981] font-bold">
                  {monthlyStats.greenDays}
                </span>
                <span className="text-white/25 mx-1">/</span>
                <span className="text-[#F43F5E] font-bold">
                  {monthlyStats.redDays}
                </span>
              </span>
            </div>
            <div className="px-3 py-2 rounded-xl bg-[#000000] border border-[#3B82F6]/30">
              <span className="text-[#A1A1AA] block text-[10px]">OPEN</span>
              <span className="text-[#60A5FA] font-bold">
                {openPositions.length}
              </span>
            </div>
          </div>
        </div>

        {/* Month Navigation Bar */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={goPrevMonth}
              aria-label="Previous month"
              className="h-9 w-9 rounded-xl bg-[#060911] hover:bg-[#0D1424] border border-[#3B82F6]/35 hover:border-[#3B82F6] flex items-center justify-center text-[#E4E4E7] hover:text-[#60A5FA] cursor-pointer transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <h2 className="min-w-[168px] text-center font-display text-base sm:text-lg font-extrabold text-white tracking-tight">
              {MONTH_NAMES[cursorMonth]} {cursorYear}
            </h2>
            <button
              type="button"
              onClick={goNextMonth}
              aria-label="Next month"
              className="h-9 w-9 rounded-xl bg-[#060911] hover:bg-[#0D1424] border border-[#3B82F6]/35 hover:border-[#3B82F6] flex items-center justify-center text-[#E4E4E7] hover:text-[#60A5FA] cursor-pointer transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={goToday}
            className="h-9 px-4 rounded-xl bg-gradient-to-r from-[#0047AB] via-[#1D4ED8] to-[#2563EB] hover:brightness-110 text-xs font-extrabold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_8px_24px_-4px_rgba(29,78,216,0.55)] cursor-pointer"
          >
            Today
          </button>
        </div>

        {/* 7-Day Grid + Weekly Summary Column */}
        <div className="will-calendar-grid overflow-hidden">
          {/* Header Row */}
          <div className="will-calendar-grid-row will-motion-stagger grid grid-cols-7 md:grid-cols-8">
            {WEEKDAY_HEADERS.map((wd) => (
              <div
                key={wd}
                className="py-2.5 text-center text-[11px] font-mono font-bold uppercase tracking-[0.12em] text-[#A1A1AA]"
              >
                {wd}
              </div>
            ))}
            <div className="hidden md:block py-2.5 text-center text-[11px] font-mono font-bold uppercase tracking-[0.12em] text-[#60A5FA] border-l border-[#3B82F6]/20">
              Week
            </div>
          </div>

          {/* Calendar Weeks */}
          <div className="divide-y divide-white/[0.06]">
            {weeks.map((wk) => (
              <div
                key={wk.weekIndex}
                className="will-calendar-grid-row will-motion-stagger grid grid-cols-7 md:grid-cols-8"
              >
                {wk.days.map((day) => {
                  const hasTrades = day.trades.length > 0;
                  const isProfit = hasTrades && day.pnlUsd > 0;
                  const isLoss = hasTrades && day.pnlUsd < 0;
                  const isSelected = selectedDayKey === day.key;

                  let bgClass = day.inCurrentMonth ? 'will-calendar-neutral' : 'will-calendar-outside';
                  if (day.inCurrentMonth && isProfit) bgClass = 'will-calendar-profit';
                  else if (day.inCurrentMonth && isLoss) bgClass = 'will-calendar-loss';

                  return (
                    <button
                      key={day.key}
                      type="button"
                      onClick={() => setSelectedDayKey(day.key)}
                      aria-pressed={isSelected}
                      aria-label={day.key + (hasTrades ? ' · ' + formatUsdSigned(day.pnlUsd) + ' · ' + day.trades.length + ' trades' : ' · No trades')}
                      className={`will-calendar-day relative flex flex-col text-center transition-colors cursor-pointer ${bgClass} ${
                        day.isToday
                          ? 'ring-1 ring-inset ring-[#3B82F6]'
                          : isSelected
                            ? 'ring-1 ring-inset ring-[#60A5FA]/70'
                            : ''
                      }`}
                    >
                      <div className="flex items-center justify-center w-full">
                        <span
                          className={`text-[11px] font-mono font-bold inline-flex items-center justify-center ${
                            day.isToday
                              ? 'w-5 h-5 rounded-full bg-gradient-to-r from-[#0047AB] via-[#1D4ED8] to-[#2563EB] text-white'
                              : day.inCurrentMonth
                                ? 'text-[#A1A1AA]'
                                : 'text-[#52525B]'
                          }`}
                        >
                          {day.date.getDate()}
                        </span>
                      </div>

                      {hasTrades && day.inCurrentMonth ? (
                        <div className="will-calendar-day-value mt-1 space-y-0.5 font-mono tabular-nums">
                          <p
                            className={`will-calendar-money font-extrabold leading-tight ${
                              isProfit
                                ? 'text-[#22C55E]'
                                : isLoss
                                  ? 'text-[#FB7185]'
                                  : 'text-white'
                            }`}
                          >
                            {formatUsdSigned(day.pnlUsd)}
                          </p>
                          <p className="text-[9.5px] sm:text-[10.5px] text-white/60">
                            {day.trades.length}{' '}
                            {day.trades.length === 1 ? 'trade' : 'trades'}
                          </p>
                        </div>
                      ) : (
                        <div className="h-4" />
                      )}
                    </button>
                  );
                })}

                {/* Weekly Summary Column (Desktop) */}
                <div className="will-calendar-week hidden md:flex flex-col justify-center items-center p-2.5 font-mono tabular-nums text-center">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#64748B]">
                    Week {wk.weekIndex}
                  </span>
                  <span
                    className={`will-calendar-money mt-1 font-extrabold ${
                      wk.weekPnlUsd > 0
                        ? 'text-[#10B981]'
                        : wk.weekPnlUsd < 0
                          ? 'text-[#FB7185]'
                          : 'text-[#64748B]'
                    }`}
                  >
                    {wk.weekTradeCount === 0
                      ? '$0.00'
                      : formatUsdSigned(wk.weekPnlUsd)}
                  </span>
                  <span className="mt-0.5 text-[10px] text-[#64748B]">
                    {wk.weekTradeCount}{' '}
                    {wk.weekTradeCount === 1 ? 'trade' : 'trades'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Mobile Weekly Breakdown Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 md:hidden">
          {weeks.map((wk) => (
            <div
              key={`mob-wk-${wk.weekIndex}`}
              className="rounded-xl bg-[#070B11] border border-white/[0.08] px-3 py-2.5 font-mono tabular-nums"
            >
              <div className="flex items-center justify-between text-[10px] text-[#64748B]">
                <span>WEEK {wk.weekIndex}</span>
                <span>{wk.weekTradeCount} trades</span>
              </div>
              <p
                className={`mt-1 text-sm font-extrabold ${
                  wk.weekPnlUsd > 0
                    ? 'text-[#10B981]'
                    : wk.weekPnlUsd < 0
                      ? 'text-[#FB7185]'
                      : 'text-white'
                }`}
              >
                {wk.weekTradeCount === 0
                  ? '$0.00'
                  : formatUsdSigned(wk.weekPnlUsd)}
              </p>
            </div>
          ))}
        </div>

        {/* Selected Day Drill-Down Drawer / Card */}
        {selectedDay && (
          <div className="rounded-2xl bg-[#080C13] border border-white/[0.11] p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-mono uppercase tracking-[0.14em] text-[#64748B]">
                  DAY DETAILS · {selectedDay.key}
                </p>
                <p
                  className={`text-lg font-extrabold font-mono tabular-nums ${
                    selectedDay.pnlUsd > 0
                      ? 'text-[#10B981]'
                      : selectedDay.pnlUsd < 0
                        ? 'text-[#FB7185]'
                        : 'text-white'
                  }`}
                >
                  {selectedDay.trades.length === 0
                    ? 'No closed trades'
                    : `${formatUsdSigned(selectedDay.pnlUsd)} · ${selectedDay.trades.length} trades`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDayKey(null)}
                aria-label="Close day details"
                className="w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] flex items-center justify-center text-[#94A3B8] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {selectedDay.trades.length > 0 && (
              <div className="divide-y divide-white/[0.06]">
                {selectedDay.trades.map((tr) => {
                  const pnl = Number(tr.realizedPnlUsd ?? 0);
                  const up = pnl >= 0;
                  return (
                    <div
                      key={tr.id}
                      className="py-2.5 flex items-center justify-between gap-3 text-xs font-mono tabular-nums"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                            tr.side === 'buy'
                              ? 'bg-[#10B981]/15 text-[#10B981]'
                              : 'bg-[#F43F5E]/15 text-[#F43F5E]'
                          }`}
                        >
                          {tr.side === 'buy' ? (
                            <TrendingUp className="w-3.5 h-3.5" />
                          ) : (
                            <TrendingDown className="w-3.5 h-3.5" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => onJumpToSymbol?.(tr.symbol)}
                            className="font-bold text-white hover:text-[#10B981] transition-colors cursor-pointer"
                          >
                            {tr.pair} ·{' '}
                            {tr.side === 'buy' ? 'LONG' : 'SHORT'}{' '}
                            {tr.leverage}x
                          </button>
                          <p className="text-[11px] text-[#64748B]">
                            Entry ${formatTradePrice(tr.entryPrice, 4)} →
                            Close $
                            {formatTradePrice(
                              tr.closePrice ?? tr.entryPrice,
                              4,
                            )}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`font-extrabold ${
                          up ? 'text-[#10B981]' : 'text-[#FB7185]'
                        }`}
                      >
                        {formatUsdSigned(pnl)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
