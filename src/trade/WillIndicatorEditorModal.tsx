import {Check, ChevronDown, Clock, Pin, Plus, Trash2, X} from 'lucide-react';
import React, {useEffect, useMemo, useState} from 'react';
import {
  ALL_TIMEFRAMES,
  DEFAULT_CHART_INDICATORS,
  createDefaultTimeZoneInstance,
  type ChartIndicatorsState,
  type CustomEmaConfig,
  type TimeZoneInstanceConfig,
  type WillTradeTimeframe,
} from './tradeTypes';

export type EditableIndicatorKey =
  | 'ema20'
  | 'ema50'
  | `extra_ema:${string}`
  | 'sma200'
  | 'vwap'
  | 'bollinger'
  | 'volume'
  | 'rsi'
  | 'macd'
  | 'timeZone'
  | `tz_inst:${string}`;

type ModalTabId = 'inputs' | 'style' | 'visibility';

interface WillIndicatorEditorModalProps {
  open: boolean;
  indicatorKey: EditableIndicatorKey | null;
  indicators: ChartIndicatorsState;
  onChange: (updater: (prev: ChartIndicatorsState) => ChartIndicatorsState) => void;
  onSelectIndicatorKey?: (key: EditableIndicatorKey) => void;
  onClose: () => void;
}

const ALL_TF_IDS: WillTradeTimeframe[] = ALL_TIMEFRAMES.map((t) => t.id);

function normalizeHex(raw: string, fallback = '#2563EB'): string {
  const clean = raw.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(clean)) return clean.toUpperCase();
  if (/^[0-9a-fA-F]{6}$/.test(clean)) return `#${clean.toUpperCase()}`;
  return fallback.toUpperCase();
}

function normalizeTimeStr(raw: string, fallback = '08:00'): string {
  const m = /^(\d{1,2}):(\d{2})$/.exec((raw || '').trim());
  if (!m) return fallback;
  const h = Math.max(0, Math.min(23, Number(m[1])));
  const min = Math.max(0, Math.min(59, Number(m[2])));
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}

const ColorHexField: React.FC<{
  label: string;
  checked?: boolean;
  onToggleChecked?: (next: boolean) => void;
  color: string;
  onChangeColor: (hex: string) => void;
}> = ({label, checked, onToggleChecked, color, onChangeColor}) => {
  const [hexDraft, setHexDraft] = useState(color.toUpperCase());
  useEffect(() => {
    setHexDraft(color.toUpperCase());
  }, [color]);

  return (
    <div className="flex items-center justify-between gap-3 py-1">
      <label className="inline-flex items-center gap-2.5 text-[13px] text-[#D1D4DC] cursor-pointer select-none">
        {onToggleChecked !== undefined && (
          <button
            type="button"
            role="checkbox"
            aria-checked={checked !== false}
            onClick={() => onToggleChecked(!(checked !== false))}
            className={`w-[18px] h-[18px] rounded-[4px] flex items-center justify-center border transition-colors cursor-pointer ${
              checked !== false
                ? 'bg-[#E2E8F0] border-[#E2E8F0] text-[#0A0D12]'
                : 'bg-white/[0.05] border-white/20 text-transparent'
            }`}
          >
            <Check className="w-3 h-3" strokeWidth={2.8} />
          </button>
        )}
        <span>{label}</span>
      </label>

      <div className="inline-flex items-center gap-2 h-9 px-2.5 rounded-[7px] bg-white/[0.05] border border-white/[0.12] focus-within:border-[#2563EB]">
        <label className="relative w-5 h-5 rounded-[4px] overflow-hidden border border-white/20 shrink-0 cursor-pointer">
          <span
            className="block w-full h-full"
            style={{backgroundColor: normalizeHex(color)}}
          />
          <input
            type="color"
            value={normalizeHex(color)}
            onChange={(e) => onChangeColor(e.target.value.toUpperCase())}
            className="absolute inset-0 opacity-0 cursor-pointer"
            aria-label={label}
          />
        </label>
        <input
          type="text"
          value={hexDraft}
          maxLength={7}
          onChange={(e) => {
            const v = e.target.value;
            setHexDraft(v);
            if (/^#?[0-9a-fA-F]{6}$/.test(v.trim())) {
              onChangeColor(normalizeHex(v, color));
            }
          }}
          onBlur={() => setHexDraft(normalizeHex(hexDraft, color))}
          className="w-[68px] bg-transparent font-mono text-[12.5px] text-[#E2E8F0] uppercase outline-none tabular-nums"
        />
      </div>
    </div>
  );
};

const OpacitySliderField: React.FC<{
  opacity: number; // 0..1
  onChange: (next: number) => void;
}> = ({opacity, onChange}) => {
  const pct = Math.round(Math.max(0, Math.min(1, opacity)) * 100);
  return (
    <div className="flex items-center justify-between gap-3 py-1">
      <span className="text-[13px] text-[#D1D4DC]">Opacity</span>
      <div className="flex items-center gap-3">
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={pct}
          onChange={(e) =>
            onChange(Math.max(0, Math.min(100, Number(e.target.value) || 0)) / 100)
          }
          aria-label="Opacity"
          className="w-32 accent-[#2563EB] cursor-pointer"
        />
        <div className="inline-flex items-center justify-end h-9 w-[66px] px-2.5 rounded-[7px] bg-white/[0.05] border border-white/[0.12] font-mono text-[12.5px] text-[#E2E8F0] tabular-nums">
          <input
            type="number"
            min={0}
            max={100}
            value={pct}
            onChange={(e) =>
              onChange(
                Math.max(0, Math.min(100, Number(e.target.value) || 0)) / 100,
              )
            }
            className="w-9 bg-transparent text-right outline-none tabular-nums"
          />
          <span className="text-[#8A93A5] ml-0.5">%</span>
        </div>
      </div>
    </div>
  );
};

const LineWidthField: React.FC<{
  width: number;
  onChange: (w: number) => void;
}> = ({width, onChange}) => (
  <div className="flex items-center justify-between gap-3 py-1">
    <span className="text-[13px] text-[#D1D4DC]">Line Thickness</span>
    <div className="inline-flex items-center gap-1 p-1 rounded-[7px] bg-white/[0.05] border border-white/[0.12]">
      {[1, 2, 3, 4].map((w) => (
        <button
          key={w}
          type="button"
          onClick={() => onChange(w)}
          className={`h-7 px-2.5 rounded-[5px] font-mono text-[11.5px] tabular-nums transition-colors cursor-pointer ${
            width === w
              ? 'bg-[#2563EB] text-white font-semibold'
              : 'text-[#8A93A5] hover:text-white'
          }`}
        >
          {w}px
        </button>
      ))}
    </div>
  </div>
);

export const WillIndicatorEditorModal: React.FC<
  WillIndicatorEditorModalProps
> = ({
  open,
  indicatorKey,
  indicators,
  onChange,
  onSelectIndicatorKey,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<ModalTabId>('inputs');
  const [draft, setDraft] = useState<ChartIndicatorsState>(indicators);
  const [defaultsMenuOpen, setDefaultsMenuOpen] = useState(false);
  const [pinned, setPinned] = useState(false);

  useEffect(() => {
    if (open && indicatorKey) {
      setDraft(indicators);
      setActiveTab('inputs');
      setDefaultsMenuOpen(false);
    }
  }, [open, indicatorKey, indicators]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const resolvedTzId = useMemo(() => {
    if (!indicatorKey) return null;
    if (indicatorKey.startsWith('tz_inst:')) {
      return indicatorKey.slice('tz_inst:'.length);
    }
    if (indicatorKey === 'timeZone') {
      return draft.timeZones?.[0]?.id ?? null;
    }
    return null;
  }, [indicatorKey, draft.timeZones]);

  if (!open || !indicatorKey) return null;

  const isTz =
    indicatorKey === 'timeZone' || indicatorKey.startsWith('tz_inst:');
  const tzInstances = draft.timeZones ?? [];
  const activeTzInst: TimeZoneInstanceConfig | undefined = isTz
    ? tzInstances.find((item) => item.id === resolvedTzId) ?? tzInstances[0]
    : undefined;

  const isExtraEma = indicatorKey.startsWith('extra_ema:');
  const extraEmaId = isExtraEma ? indicatorKey.slice('extra_ema:'.length) : '';
  const extraEmaItem: CustomEmaConfig | undefined = isExtraEma
    ? (draft.extraEmas ?? []).find((e) => e.id === extraEmaId)
    : undefined;

  const updateTzInstance = (patch: Partial<TimeZoneInstanceConfig>) => {
    if (!activeTzInst) return;
    setDraft((prev) => ({
      ...prev,
      timeZones: (prev.timeZones ?? []).map((inst) =>
        inst.id === activeTzInst.id ? {...inst, ...patch} : inst,
      ),
    }));
  };

  const handleAddAnotherTimeZone = () => {
    const nextInst = createDefaultTimeZoneInstance((draft.timeZones ?? []).length);
    const updatedState: ChartIndicatorsState = {
      ...draft,
      timeZones: [...(draft.timeZones ?? []), nextInst],
    };
    setDraft(updatedState);
    onChange(() => updatedState);
    onSelectIndicatorKey?.(`tz_inst:${nextInst.id}`);
  };

  const styleKey = activeTzInst ? `tz_inst:${activeTzInst.id}` : indicatorKey;
  const currentLineWidth = isExtraEma
    ? extraEmaItem?.lineWidth ?? 2
    : draft.styleLineWidths?.[styleKey] ?? 2;
  const currentOpacity = isTz
    ? activeTzInst?.opacity ?? 0.15
    : draft.styleOpacities?.[styleKey] ?? 1;

  const setIndicatorLineWidth = (w: number) => {
    if (isExtraEma && extraEmaItem) {
      setDraft((prev) => ({
        ...prev,
        extraEmas: (prev.extraEmas ?? []).map((item) =>
          item.id === extraEmaItem.id ? {...item, lineWidth: w} : item,
        ),
      }));
      return;
    }
    setDraft((prev) => ({
      ...prev,
      styleLineWidths: {...(prev.styleLineWidths ?? {}), [styleKey]: w},
    }));
  };

  const setIndicatorOpacity = (op: number) => {
    if (isTz) {
      updateTzInstance({opacity: op});
      return;
    }
    setDraft((prev) => ({
      ...prev,
      styleOpacities: {...(prev.styleOpacities ?? {}), [styleKey]: op},
    }));
  };

  const allowedTfs: WillTradeTimeframe[] = isTz
    ? activeTzInst?.visibleTimeframes ?? ALL_TF_IDS
    : draft.timeframeVisibility?.[styleKey] ?? ALL_TF_IDS;

  const toggleTimeframeVisibility = (tf: WillTradeTimeframe) => {
    const exists = allowedTfs.includes(tf);
    const next = exists
      ? allowedTfs.filter((item) => item !== tf)
      : [...allowedTfs, tf];
    if (isTz) {
      updateTzInstance({visibleTimeframes: next});
      return;
    }
    setDraft((prev) => ({
      ...prev,
      timeframeVisibility: {
        ...(prev.timeframeVisibility ?? {}),
        [styleKey]: next,
      },
    }));
  };

  const setAllTimeframes = (list: WillTradeTimeframe[]) => {
    if (isTz) {
      updateTzInstance({visibleTimeframes: list});
      return;
    }
    setDraft((prev) => ({
      ...prev,
      timeframeVisibility: {
        ...(prev.timeframeVisibility ?? {}),
        [styleKey]: list,
      },
    }));
  };

  const resetCurrentToDefaults = () => {
    setDefaultsMenuOpen(false);
    if (isTz && activeTzInst) {
      const idx = Math.max(
        0,
        tzInstances.findIndex((t) => t.id === activeTzInst.id),
      );
      const fresh = createDefaultTimeZoneInstance(idx);
      updateTzInstance({
        startTime: fresh.startTime,
        endTime: fresh.endTime,
        showBackground: true,
        color: fresh.color,
        opacity: fresh.opacity,
        visibleTimeframes: undefined,
      });
      return;
    }
    if (isExtraEma && extraEmaItem) {
      setDraft((prev) => ({
        ...prev,
        extraEmas: (prev.extraEmas ?? []).map((e) =>
          e.id === extraEmaItem.id
            ? {...e, period: 9, color: '#22D3EE', lineWidth: 2}
            : e,
        ),
      }));
      return;
    }
    setDraft((prev) => {
      const next = {...prev};
      if (indicatorKey === 'ema20') {
        next.ema20Period = DEFAULT_CHART_INDICATORS.ema20Period;
        next.ema20Color = DEFAULT_CHART_INDICATORS.ema20Color;
      } else if (indicatorKey === 'ema50') {
        next.ema50Period = DEFAULT_CHART_INDICATORS.ema50Period;
        next.ema50Color = DEFAULT_CHART_INDICATORS.ema50Color;
      } else if (indicatorKey === 'sma200') {
        next.sma200Period = DEFAULT_CHART_INDICATORS.sma200Period;
        next.sma200Color = DEFAULT_CHART_INDICATORS.sma200Color;
      } else if (indicatorKey === 'vwap') {
        next.vwapColor = DEFAULT_CHART_INDICATORS.vwapColor;
        next.vwapShowBands = DEFAULT_CHART_INDICATORS.vwapShowBands;
      } else if (indicatorKey === 'bollinger') {
        next.bollingerPeriod = DEFAULT_CHART_INDICATORS.bollingerPeriod;
        next.bollingerStdDev = DEFAULT_CHART_INDICATORS.bollingerStdDev;
        next.bollingerColor = DEFAULT_CHART_INDICATORS.bollingerColor;
      } else if (indicatorKey === 'rsi') {
        next.rsiPeriod = DEFAULT_CHART_INDICATORS.rsiPeriod;
        next.rsiColor = DEFAULT_CHART_INDICATORS.rsiColor;
        next.rsiOverbought = DEFAULT_CHART_INDICATORS.rsiOverbought;
        next.rsiOversold = DEFAULT_CHART_INDICATORS.rsiOversold;
      } else if (indicatorKey === 'macd') {
        next.macdFast = DEFAULT_CHART_INDICATORS.macdFast;
        next.macdSlow = DEFAULT_CHART_INDICATORS.macdSlow;
        next.macdSignal = DEFAULT_CHART_INDICATORS.macdSignal;
        next.macdColor = DEFAULT_CHART_INDICATORS.macdColor;
        next.macdSignalColor = DEFAULT_CHART_INDICATORS.macdSignalColor;
      }
      const nextWidths = {...(next.styleLineWidths ?? {})};
      const nextOps = {...(next.styleOpacities ?? {})};
      const nextVis = {...(next.timeframeVisibility ?? {})};
      delete nextWidths[styleKey];
      delete nextOps[styleKey];
      delete nextVis[styleKey];
      next.styleLineWidths = nextWidths;
      next.styleOpacities = nextOps;
      next.timeframeVisibility = nextVis;
      return next;
    });
  };

  const titleMap: Record<string, string> = {
    ema20: `EMA (${draft.ema20Period})`,
    ema50: `EMA (${draft.ema50Period})`,
    sma200: `SMA (${draft.sma200Period})`,
    vwap: 'VWAP',
    bollinger: `Bollinger Bands (${draft.bollingerPeriod ?? 20}, ${draft.bollingerStdDev ?? 2})`,
    volume: 'Volume',
    rsi: `RSI (${draft.rsiPeriod})`,
    macd: `MACD (${draft.macdFast ?? 12}, ${draft.macdSlow ?? 26}, ${draft.macdSignal ?? 9})`,
  };

  const modalTitle = isTz
    ? 'Time zone (by Maga3)'
    : isExtraEma
      ? `EMA (${extraEmaItem?.period ?? 9})`
      : titleMap[indicatorKey] || 'Indicator Settings';

  const handleAccept = () => {
    const cleanedDraft: ChartIndicatorsState = isTz && activeTzInst
      ? {
          ...draft,
          timeZones: (draft.timeZones ?? []).map((t) =>
            t.id === activeTzInst.id
              ? {
                  ...t,
                  startTime: normalizeTimeStr(t.startTime, '08:00'),
                  endTime: normalizeTimeStr(t.endTime, '12:00'),
                  color: normalizeHex(t.color, '#0000FF'),
                }
              : t,
          ),
        }
      : draft;
    onChange(() => cleanedDraft);
    onClose();
  };

  return (
    <div
      data-testid="will-indicator-settings-modal"
      className="fixed inset-0 z-[130] bg-black/48 backdrop-blur-[2px] flex items-center justify-center p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[436px] rounded-[14px] border border-white/[0.08] bg-[rgba(12,12,14,0.82)] backdrop-blur-[16px] text-[#E6E6EA] shadow-[0_24px_64px_rgba(0,0,0,0.82)] overflow-hidden flex flex-col max-h-[88vh]">
        {/* Modal Header (TradingView Obsidian Style) */}
        <div className="px-5 pt-4 pb-2.5 flex items-center justify-between gap-3">
          <h3 className="text-[16px] font-semibold text-white tracking-tight truncate">
            {modalTitle}
          </h3>
          <div className="inline-flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setPinned((v) => !v)}
              title="Pin window"
              className={`w-7 h-7 rounded-[6px] flex items-center justify-center transition-colors cursor-pointer ${
                pinned
                  ? 'text-[#60A5FA] bg-[#2563EB]/15'
                  : 'text-[#8A93A5] hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              <Pin className="w-3.5 h-3.5" strokeWidth={1.6} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="w-7 h-7 rounded-[6px] text-[#8A93A5] hover:text-white hover:bg-white/[0.06] flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" strokeWidth={1.6} />
            </button>
          </div>
        </div>

        {/* Multi-instance quick switcher when multiple Time zone instances exist */}
        {isTz && tzInstances.length > 1 && (
          <div className="px-5 pb-2 flex items-center gap-1.5 overflow-x-auto">
            {tzInstances.map((inst, idx) => {
              const isCurrent = activeTzInst?.id === inst.id;
              return (
                <button
                  key={inst.id}
                  type="button"
                  onClick={() => onSelectIndicatorKey?.(`tz_inst:${inst.id}`)}
                  className={`inline-flex items-center gap-1.5 h-6 px-2.5 rounded-full text-[11px] font-mono tabular-nums border transition-colors shrink-0 cursor-pointer ${
                    isCurrent
                      ? 'bg-[#2563EB]/20 border-[#2563EB]/70 text-white font-semibold'
                      : 'bg-white/[0.05] border-white/[0.08] text-[#8A93A5] hover:text-white'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{backgroundColor: inst.color}}
                  />
                  <span>
                    #{idx + 1} {inst.startTime}–{inst.endTime}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Tabs: Inputs | Style | Visibility */}
        <div
          role="tablist"
          className="px-5 flex items-center gap-6 border-b border-white/[0.08]"
        >
          {(
            [
              {id: 'inputs', label: 'Inputs'},
              {id: 'style', label: 'Style'},
              {id: 'visibility', label: 'Visibility'},
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`relative py-2.5 text-[13px] font-medium transition-colors cursor-pointer ${
                  active ? 'text-white' : 'text-[#8A93A5] hover:text-[#D1D4DC]'
                }`}
              >
                {tab.label}
                {active && (
                  <span className="absolute left-0 right-0 bottom-0 h-[2px] rounded-full bg-[#2563EB]" />
                )}
              </button>
            );
          })}
        </div>

        {/* Tab Body */}
        <div className="px-5 py-4 overflow-y-auto space-y-3.5 text-[13px] min-h-[210px]">
          {/* ======================== INPUTS TAB ======================== */}
          {activeTab === 'inputs' && (
            <>
              {isTz && activeTzInst && (
                <div className="space-y-3.5">
                  {/* Session HH:MM - HH:MM */}
                  <div className="flex items-center justify-between gap-3 py-1">
                    <span className="text-[13px] text-[#D1D4DC]">Session</span>
                    <div className="inline-flex items-center gap-2">
                      <div className="relative inline-flex items-center h-9 px-2.5 rounded-[7px] bg-white/[0.05] border border-white/[0.12] focus-within:border-[#2563EB]">
                        <input
                          type="text"
                          aria-label="Session start"
                          value={activeTzInst.startTime}
                          placeholder="08:00"
                          maxLength={5}
                          onChange={(e) =>
                            updateTzInstance({startTime: e.target.value})
                          }
                          onBlur={(e) =>
                            updateTzInstance({
                              startTime: normalizeTimeStr(e.target.value, '08:00'),
                            })
                          }
                          className="w-[48px] bg-transparent font-mono text-[12.5px] text-white tabular-nums outline-none"
                        />
                        <Clock className="w-3.5 h-3.5 text-[#64748B] ml-1 shrink-0" />
                      </div>
                      <span className="text-[#64748B]">—</span>
                      <div className="relative inline-flex items-center h-9 px-2.5 rounded-[7px] bg-white/[0.05] border border-white/[0.12] focus-within:border-[#2563EB]">
                        <input
                          type="text"
                          aria-label="Session end"
                          value={activeTzInst.endTime}
                          placeholder="12:00"
                          maxLength={5}
                          onChange={(e) =>
                            updateTzInstance({endTime: e.target.value})
                          }
                          onBlur={(e) =>
                            updateTzInstance({
                              endTime: normalizeTimeStr(e.target.value, '12:00'),
                            })
                          }
                          className="w-[48px] bg-transparent font-mono text-[12.5px] text-white tabular-nums outline-none"
                        />
                        <Clock className="w-3.5 h-3.5 text-[#64748B] ml-1 shrink-0" />
                      </div>
                    </div>
                  </div>

                  <ColorHexField
                    label="Background Color"
                    checked={activeTzInst.showBackground !== false}
                    onToggleChecked={(next) =>
                      updateTzInstance({showBackground: next})
                    }
                    color={activeTzInst.color}
                    onChangeColor={(hex) => updateTzInstance({color: hex})}
                  />

                  <OpacitySliderField
                    opacity={activeTzInst.opacity}
                    onChange={(op) => updateTzInstance({opacity: op})}
                  />

                  <div className="pt-1 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={handleAddAnotherTimeZone}
                      className="inline-flex items-center gap-1.5 text-[12.5px] text-[#8A93A5] hover:text-white transition-colors py-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add another time zone</span>
                    </button>
                    {tzInstances.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          const remaining = tzInstances.filter(
                            (t) => t.id !== activeTzInst.id,
                          );
                          const nextState = {...draft, timeZones: remaining};
                          setDraft(nextState);
                          onChange(() => nextState);
                          if (remaining[0]) {
                            onSelectIndicatorKey?.(`tz_inst:${remaining[0].id}`);
                          } else {
                            onClose();
                          }
                        }}
                        className="inline-flex items-center gap-1 text-[11.5px] text-[#F87171] hover:text-[#FCA5A5] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove instance</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {indicatorKey === 'ema20' && (
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between gap-3">
                    <span>Length</span>
                    <input
                      type="number"
                      min={2}
                      max={500}
                      value={draft.ema20Period}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          ema20Period: Math.max(
                            2,
                            Math.min(500, Number(e.target.value) || 20),
                          ),
                        }))
                      }
                      className="w-28 h-9 px-3 rounded-[7px] bg-white/[0.05] border border-white/[0.12] font-mono text-white tabular-nums outline-none focus:border-[#2563EB]"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span>Source</span>
                    <span className="h-9 px-3 rounded-[7px] bg-white/[0.05] border border-white/[0.08] text-[#8A93A5] inline-flex items-center text-[12px]">
                      Close
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const id = `ema_${Date.now()}`;
                      const palette = ['#22D3EE', '#34D399', '#F472B6', '#A78BFA'];
                      const nextColor =
                        palette[(draft.extraEmas?.length ?? 0) % palette.length];
                      const nextState: ChartIndicatorsState = {
                        ...draft,
                        extraEmas: [
                          ...(draft.extraEmas ?? []),
                          {
                            id,
                            enabled: true,
                            visible: true,
                            period: 9,
                            color: nextColor,
                            lineWidth: 2,
                          },
                        ],
                      };
                      setDraft(nextState);
                      onChange(() => nextState);
                      onSelectIndicatorKey?.(`extra_ema:${id}`);
                    }}
                    className="inline-flex items-center gap-1.5 text-[12.5px] text-[#60A5FA] hover:text-white pt-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add another EMA instance</span>
                  </button>
                </div>
              )}

              {indicatorKey === 'ema50' && (
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between gap-3">
                    <span>Length</span>
                    <input
                      type="number"
                      min={2}
                      max={500}
                      value={draft.ema50Period}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          ema50Period: Math.max(
                            2,
                            Math.min(500, Number(e.target.value) || 50),
                          ),
                        }))
                      }
                      className="w-28 h-9 px-3 rounded-[7px] bg-white/[0.05] border border-white/[0.12] font-mono text-white tabular-nums outline-none focus:border-[#2563EB]"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span>Source</span>
                    <span className="h-9 px-3 rounded-[7px] bg-white/[0.05] border border-white/[0.08] text-[#8A93A5] inline-flex items-center text-[12px]">
                      Close
                    </span>
                  </div>
                </div>
              )}

              {isExtraEma && extraEmaItem && (
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between gap-3">
                    <span>Length</span>
                    <input
                      type="number"
                      min={2}
                      max={500}
                      value={extraEmaItem.period}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          extraEmas: (p.extraEmas ?? []).map((item) =>
                            item.id === extraEmaItem.id
                              ? {
                                  ...item,
                                  period: Math.max(
                                    2,
                                    Math.min(500, Number(e.target.value) || 9),
                                  ),
                                }
                              : item,
                          ),
                        }))
                      }
                      className="w-28 h-9 px-3 rounded-[7px] bg-white/[0.05] border border-white/[0.12] font-mono text-white tabular-nums outline-none focus:border-[#2563EB]"
                    />
                  </div>
                </div>
              )}

              {indicatorKey === 'sma200' && (
                <div className="flex items-center justify-between gap-3">
                  <span>Length</span>
                  <input
                    type="number"
                    min={2}
                    max={500}
                    value={draft.sma200Period}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        sma200Period: Math.max(
                          2,
                          Math.min(500, Number(e.target.value) || 200),
                        ),
                      }))
                    }
                    className="w-28 h-9 px-3 rounded-[7px] bg-white/[0.05] border border-white/[0.12] font-mono text-white tabular-nums outline-none focus:border-[#2563EB]"
                  />
                </div>
              )}

              {indicatorKey === 'vwap' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <span>Anchor Period</span>
                    <span className="h-9 px-3 rounded-[7px] bg-white/[0.05] border border-white/[0.08] text-[#D1D4DC] inline-flex items-center text-[12px]">
                      Session
                    </span>
                  </div>
                  <label className="flex items-center justify-between gap-3 py-1 cursor-pointer">
                    <span>Standard Deviation Bands (±1σ / ±2σ)</span>
                    <input
                      type="checkbox"
                      checked={draft.vwapShowBands !== false}
                      onChange={(e) =>
                        setDraft((p) => ({...p, vwapShowBands: e.target.checked}))
                      }
                      className="w-4 h-4 accent-[#2563EB]"
                    />
                  </label>
                </div>
              )}

              {indicatorKey === 'bollinger' && (
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between gap-3">
                    <span>Length</span>
                    <input
                      type="number"
                      min={5}
                      max={200}
                      value={draft.bollingerPeriod ?? 20}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          bollingerPeriod: Math.max(
                            5,
                            Math.min(200, Number(e.target.value) || 20),
                          ),
                        }))
                      }
                      className="w-28 h-9 px-3 rounded-[7px] bg-white/[0.05] border border-white/[0.12] font-mono text-white tabular-nums outline-none focus:border-[#2563EB]"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span>StdDev (σ)</span>
                    <input
                      type="number"
                      step={0.1}
                      min={0.5}
                      max={5}
                      value={draft.bollingerStdDev ?? 2}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          bollingerStdDev: Math.max(
                            0.5,
                            Math.min(5, Number(e.target.value) || 2),
                          ),
                        }))
                      }
                      className="w-28 h-9 px-3 rounded-[7px] bg-white/[0.05] border border-white/[0.12] font-mono text-white tabular-nums outline-none focus:border-[#2563EB]"
                    />
                  </div>
                </div>
              )}

              {indicatorKey === 'volume' && (
                <div className="space-y-3">
                  <label className="flex items-center justify-between gap-3 py-1 cursor-pointer">
                    <span>Volume histogram on chart</span>
                    <input
                      type="checkbox"
                      checked={draft.volume && draft.volumeVisible !== false}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          volume: e.target.checked,
                          volumeVisible: e.target.checked,
                        }))
                      }
                      className="w-4 h-4 accent-[#2563EB]"
                    />
                  </label>
                  <p className="text-[12px] text-[#8A93A5] leading-relaxed">
                    Automatically colors each volume bar according to the corresponding candle closing direction.
                  </p>
                </div>
              )}

              {indicatorKey === 'rsi' && (
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between gap-3">
                    <span>RSI Length</span>
                    <input
                      type="number"
                      min={2}
                      max={100}
                      value={draft.rsiPeriod}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          rsiPeriod: Math.max(
                            2,
                            Math.min(100, Number(e.target.value) || 14),
                          ),
                        }))
                      }
                      className="w-28 h-9 px-3 rounded-[7px] bg-white/[0.05] border border-white/[0.12] font-mono text-white tabular-nums outline-none focus:border-[#2563EB]"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span>Overbought</span>
                    <input
                      type="number"
                      min={55}
                      max={95}
                      value={draft.rsiOverbought ?? 70}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          rsiOverbought: Math.max(
                            55,
                            Math.min(95, Number(e.target.value) || 70),
                          ),
                        }))
                      }
                      className="w-28 h-9 px-3 rounded-[7px] bg-white/[0.05] border border-white/[0.12] font-mono text-white tabular-nums outline-none focus:border-[#2563EB]"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span>Oversold</span>
                    <input
                      type="number"
                      min={5}
                      max={45}
                      value={draft.rsiOversold ?? 30}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          rsiOversold: Math.max(
                            5,
                            Math.min(45, Number(e.target.value) || 30),
                          ),
                        }))
                      }
                      className="w-28 h-9 px-3 rounded-[7px] bg-white/[0.05] border border-white/[0.12] font-mono text-white tabular-nums outline-none focus:border-[#2563EB]"
                    />
                  </div>
                </div>
              )}

              {indicatorKey === 'macd' && (
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between gap-3">
                    <span>Fast Length</span>
                    <input
                      type="number"
                      min={2}
                      max={100}
                      value={draft.macdFast ?? 12}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          macdFast: Math.max(
                            2,
                            Math.min(100, Number(e.target.value) || 12),
                          ),
                        }))
                      }
                      className="w-28 h-9 px-3 rounded-[7px] bg-white/[0.05] border border-white/[0.12] font-mono text-white tabular-nums outline-none focus:border-[#2563EB]"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span>Slow Length</span>
                    <input
                      type="number"
                      min={5}
                      max={200}
                      value={draft.macdSlow ?? 26}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          macdSlow: Math.max(
                            5,
                            Math.min(200, Number(e.target.value) || 26),
                          ),
                        }))
                      }
                      className="w-28 h-9 px-3 rounded-[7px] bg-white/[0.05] border border-white/[0.12] font-mono text-white tabular-nums outline-none focus:border-[#2563EB]"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span>Signal Smoothing</span>
                    <input
                      type="number"
                      min={2}
                      max={100}
                      value={draft.macdSignal ?? 9}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          macdSignal: Math.max(
                            2,
                            Math.min(100, Number(e.target.value) || 9),
                          ),
                        }))
                      }
                      className="w-28 h-9 px-3 rounded-[7px] bg-white/[0.05] border border-white/[0.12] font-mono text-white tabular-nums outline-none focus:border-[#2563EB]"
                    />
                  </div>
                </div>
              )}
            </>
          )}

          {/* ======================== STYLE TAB ======================== */}
          {activeTab === 'style' && (
            <div className="space-y-3.5">
              {isTz && activeTzInst && (
                <>
                  <ColorHexField
                    label="Background Color"
                    checked={activeTzInst.showBackground !== false}
                    onToggleChecked={(next) =>
                      updateTzInstance({showBackground: next})
                    }
                    color={activeTzInst.color}
                    onChangeColor={(hex) => updateTzInstance({color: hex})}
                  />
                  <OpacitySliderField
                    opacity={activeTzInst.opacity}
                    onChange={(op) => updateTzInstance({opacity: op})}
                  />
                </>
              )}

              {indicatorKey === 'ema20' && (
                <>
                  <ColorHexField
                    label="EMA Line"
                    color={draft.ema20Color}
                    onChangeColor={(hex) =>
                      setDraft((p) => ({...p, ema20Color: hex}))
                    }
                  />
                  <LineWidthField
                    width={currentLineWidth}
                    onChange={setIndicatorLineWidth}
                  />
                  <OpacitySliderField
                    opacity={currentOpacity}
                    onChange={setIndicatorOpacity}
                  />
                </>
              )}

              {indicatorKey === 'ema50' && (
                <>
                  <ColorHexField
                    label="EMA Line"
                    color={draft.ema50Color}
                    onChangeColor={(hex) =>
                      setDraft((p) => ({...p, ema50Color: hex}))
                    }
                  />
                  <LineWidthField
                    width={currentLineWidth}
                    onChange={setIndicatorLineWidth}
                  />
                  <OpacitySliderField
                    opacity={currentOpacity}
                    onChange={setIndicatorOpacity}
                  />
                </>
              )}

              {isExtraEma && extraEmaItem && (
                <>
                  <ColorHexField
                    label="EMA Line"
                    color={extraEmaItem.color}
                    onChangeColor={(hex) =>
                      setDraft((p) => ({
                        ...p,
                        extraEmas: (p.extraEmas ?? []).map((item) =>
                          item.id === extraEmaItem.id
                            ? {...item, color: hex}
                            : item,
                        ),
                      }))
                    }
                  />
                  <LineWidthField
                    width={currentLineWidth}
                    onChange={setIndicatorLineWidth}
                  />
                  <OpacitySliderField
                    opacity={currentOpacity}
                    onChange={setIndicatorOpacity}
                  />
                </>
              )}

              {indicatorKey === 'sma200' && (
                <>
                  <ColorHexField
                    label="SMA Line"
                    color={draft.sma200Color}
                    onChangeColor={(hex) =>
                      setDraft((p) => ({...p, sma200Color: hex}))
                    }
                  />
                  <LineWidthField
                    width={currentLineWidth}
                    onChange={setIndicatorLineWidth}
                  />
                  <OpacitySliderField
                    opacity={currentOpacity}
                    onChange={setIndicatorOpacity}
                  />
                </>
              )}

              {indicatorKey === 'vwap' && (
                <>
                  <ColorHexField
                    label="VWAP Line"
                    color={draft.vwapColor}
                    onChangeColor={(hex) =>
                      setDraft((p) => ({...p, vwapColor: hex}))
                    }
                  />
                  <LineWidthField
                    width={currentLineWidth}
                    onChange={setIndicatorLineWidth}
                  />
                  <OpacitySliderField
                    opacity={currentOpacity}
                    onChange={setIndicatorOpacity}
                  />
                </>
              )}

              {indicatorKey === 'bollinger' && (
                <>
                  <ColorHexField
                    label="Basis & Bands"
                    color={draft.bollingerColor ?? '#60A5FA'}
                    onChangeColor={(hex) =>
                      setDraft((p) => ({...p, bollingerColor: hex}))
                    }
                  />
                  <LineWidthField
                    width={currentLineWidth}
                    onChange={setIndicatorLineWidth}
                  />
                  <OpacitySliderField
                    opacity={currentOpacity}
                    onChange={setIndicatorOpacity}
                  />
                </>
              )}

              {indicatorKey === 'volume' && (
                <OpacitySliderField
                  opacity={draft.styleOpacities?.volume ?? 0.25}
                  onChange={(op) =>
                    setDraft((p) => ({
                      ...p,
                      styleOpacities: {
                        ...(p.styleOpacities ?? {}),
                        volume: op,
                      },
                    }))
                  }
                />
              )}

              {indicatorKey === 'rsi' && (
                <>
                  <ColorHexField
                    label="RSI Line"
                    color={draft.rsiColor}
                    onChangeColor={(hex) =>
                      setDraft((p) => ({...p, rsiColor: hex}))
                    }
                  />
                  <LineWidthField
                    width={currentLineWidth}
                    onChange={setIndicatorLineWidth}
                  />
                  <OpacitySliderField
                    opacity={currentOpacity}
                    onChange={setIndicatorOpacity}
                  />
                </>
              )}

              {indicatorKey === 'macd' && (
                <>
                  <ColorHexField
                    label="MACD Line"
                    color={draft.macdColor ?? '#3B82F6'}
                    onChangeColor={(hex) =>
                      setDraft((p) => ({...p, macdColor: hex}))
                    }
                  />
                  <ColorHexField
                    label="Signal Line"
                    color={draft.macdSignalColor ?? '#F43F5E'}
                    onChangeColor={(hex) =>
                      setDraft((p) => ({...p, macdSignalColor: hex}))
                    }
                  />
                  <LineWidthField
                    width={currentLineWidth}
                    onChange={setIndicatorLineWidth}
                  />
                </>
              )}
            </div>
          )}

          {/* ====================== VISIBILITY TAB ====================== */}
          {activeTab === 'visibility' && (
            <div className="space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] text-[#8A93A5]">
                  Timeframes where this indicator is visible
                </span>
                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setAllTimeframes(ALL_TF_IDS)}
                    className="px-2 py-0.5 rounded bg-white/[0.05] border border-white/[0.1] text-[11px] text-[#CBD5E1] hover:text-white cursor-pointer"
                  >
                    All
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setAllTimeframes([
                        '1m',
                        '3m',
                        '5m',
                        '15m',
                        '30m',
                        '1H',
                        '2H',
                        '4H',
                      ])
                    }
                    className="px-2 py-0.5 rounded bg-white/[0.05] border border-white/[0.1] text-[11px] text-[#CBD5E1] hover:text-white cursor-pointer"
                  >
                    Intraday
                  </button>
                </div>
              </div>

              {(['Minutes', 'Hours', 'Days'] as const).map((group) => {
                const groupItems = ALL_TIMEFRAMES.filter(
                  (t) => t.group === group,
                );
                return (
                  <div
                    key={group}
                    className="space-y-1.5 pt-2 border-t border-white/[0.06] first:border-t-0 first:pt-0"
                  >
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] block">
                      {group}
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {groupItems.map((tf) => {
                        const checked = allowedTfs.includes(tf.id);
                        return (
                          <button
                            key={tf.id}
                            type="button"
                            onClick={() => toggleTimeframeVisibility(tf.id)}
                            aria-pressed={checked}
                            className={`inline-flex items-center gap-1.5 h-7 px-2.5 rounded-[6px] border text-[12px] font-mono tabular-nums transition-colors cursor-pointer ${
                              checked
                                ? 'bg-[#2563EB]/20 border-[#2563EB]/75 text-white font-semibold'
                                : 'bg-white/[0.05] border-white/[0.08] text-[#64748B] hover:text-[#CBD5E1]'
                            }`}
                          >
                            <span>{tf.id}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer: Defaults ⌄ | Cancel | Apply */}
        <div className="px-5 py-3.5 border-t border-white/[0.08] bg-black/30 flex items-center justify-between gap-3">
          <div className="relative">
            <button
              type="button"
              onClick={() => setDefaultsMenuOpen((v) => !v)}
              className="h-9 px-3 rounded-[7px] bg-white/[0.05] hover:bg-white/[0.10] border border-white/[0.10] text-[12.5px] font-medium text-[#E4E4E7] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>Defaults</span>
              <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA]" />
            </button>
            {defaultsMenuOpen && (
              <div className="absolute left-0 bottom-full mb-1.5 w-48 rounded-[8px] border border-white/[0.12] bg-[rgba(14,14,17,0.94)] backdrop-blur-[16px] shadow-2xl p-1 z-20">
                <button
                  type="button"
                  onClick={resetCurrentToDefaults}
                  className="w-full text-left px-2.5 py-1.5 rounded-[6px] text-[12px] text-[#E6E6EA] hover:bg-white/[0.08] cursor-pointer"
                >
                  Reset to defaults
                </button>
              </div>
            )}
          </div>

          <div className="inline-flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-4 rounded-[7px] bg-transparent hover:bg-white/[0.06] border border-white/[0.14] text-[12.5px] font-medium text-[#D1D4DC] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleAccept}
              className="h-9 px-4 rounded-[7px] bg-[#2563EB] hover:bg-[#1D4ED8] text-[12.5px] font-semibold text-white shadow-[0_4px_14px_rgba(37,99,235,0.35)] transition-colors cursor-pointer"
            >
              Apply
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
