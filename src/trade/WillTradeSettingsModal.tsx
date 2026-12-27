import {AnimatePresence, motion} from 'motion/react';
import {
  Activity,
  Bell,
  Calendar,
  CandlestickChart,
  Check,
  ChevronDown,
  Paintbrush,
  Plus,
  Ruler,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import React, {useEffect, useState} from 'react';
import {
  WILL_FOLLOWTHROUGH_CONTENT,
  WILL_MODAL_OVERSHOOT_VARIANTS,
} from '../lib/willMotion';
import type {
  ChartAppearanceSettings,
  ChartPrecisionOption,
  ChartPriceAlert,
  ChartTimezoneOption,
  WorkspaceThemeMode,
} from './tradeTypes';
import {
  CHART_BG_PRESETS,
  CHART_TIMEZONE_OPTIONS,
  DEFAULT_CHART_APPEARANCE,
  formatTradePrice,
} from './tradeTypes';

export type SettingsTabId =
  | 'symbol'
  | 'status'
  | 'scales'
  | 'canvas'
  | 'trading'
  | 'alerts'
  | 'events';

interface WillTradeSettingsModalProps {
  open: boolean;
  initialTab?: SettingsTabId;
  settings: ChartAppearanceSettings;
  confirmBeforePlacing: boolean;
  workspaceTheme?: WorkspaceThemeMode;
  onChangeWorkspaceTheme?: (next: WorkspaceThemeMode) => void;
  activeSymbol: string;
  activePair: string;
  livePrice: number;
  decimals: number;
  alerts: ChartPriceAlert[];
  onClose: () => void;
  onLiveChange?: (nextSettings: ChartAppearanceSettings) => void;
  onApply: (
    nextSettings: ChartAppearanceSettings,
    nextConfirmBeforePlacing: boolean,
  ) => void;
  onAddAlert: (alert: {
    symbol: string;
    pair: string;
    price: number;
    condition: 'above' | 'below';
    note?: string;
  }) => void;
  onRemoveAlert: (id: string) => void;
}

const TABS: Array<{
  id: SettingsTabId;
  label: string;
  icon: React.FC<{className?: string}>;
}> = [
  {id: 'symbol', label: 'Symbol', icon: CandlestickChart},
  {id: 'status', label: 'Status Line', icon: SlidersHorizontal},
  {id: 'scales', label: 'Scales & Lines', icon: Ruler},
  {id: 'canvas', label: 'Canvas', icon: Paintbrush},
  {id: 'trading', label: 'Trading', icon: Activity},
  {id: 'alerts', label: 'Alerts', icon: Bell},
  {id: 'events', label: 'Events', icon: Calendar},
];

const PRECISION_OPTIONS: Array<{value: ChartPrecisionOption; label: string}> = [
  {value: 'default', label: 'Default'},
  {value: '0', label: '1 (Integer)'},
  {value: '1', label: '1/10 (0.1)'},
  {value: '2', label: '1/100 (0.01)'},
  {value: '3', label: '1/1000 (0.001)'},
  {value: '4', label: '1/10000 (0.0001)'},
  {value: '5', label: '1/100000 (0.00001)'},
];

const BG_PRESETS: Array<{label: string; hex: string}> = CHART_BG_PRESETS.map(
  (p) => ({label: p.label, hex: p.value}),
);

const CheckboxRow: React.FC<{
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  isLight?: boolean;
  right?: React.ReactNode;
}> = ({checked, onChange, label, isLight = false, right}) => (
  <div className="flex items-center justify-between gap-4 py-1.5">
    <button
      type="button"
      role="checkbox" aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex items-center gap-3 text-left group cursor-pointer"
    >
      <span
        className={`w-[18px] h-[18px] rounded-[4px] flex items-center justify-center transition-colors border ${
          checked
            ? isLight
              ? 'bg-slate-900 border-slate-900 text-white'
              : 'bg-white border-white text-[#1A1B1E]'
            : isLight
              ? 'bg-white border-slate-300 group-hover:border-slate-500 text-transparent'
              : 'bg-transparent border-white/35 group-hover:border-white/60 text-transparent'
        }`}
      >
        <Check className="w-3.5 h-3.5 stroke-[3]" />
      </span>
      <span
        className={`text-[13.5px] transition-colors ${
          isLight
            ? 'text-slate-700 group-hover:text-slate-950'
            : 'text-[#E4E7EC] group-hover:text-white'
        }`}
      >
        {label}
      </span>
    </button>
    {right && <div className="flex items-center gap-2 shrink-0">{right}</div>}
  </div>
);

const ColorSwatch: React.FC<{
  value: string;
  onChange: (hex: string) => void;
  title: string;
  isLight?: boolean;
}> = ({value, onChange, title, isLight = false}) => (
  <label
    title={title}
    className={`relative w-[34px] h-[30px] rounded-[7px] border p-[4px] cursor-pointer transition-colors flex items-center justify-center ${
      isLight
        ? 'border-slate-300 bg-slate-100 hover:border-slate-500'
        : 'border-white/[0.14] bg-white/[0.06] hover:border-white/35'
    }`}
  >
    <span
      className="w-full h-full rounded-[4px] block"
      style={{backgroundColor: value}}
    />
    <input
      type="color"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="sr-only"
    />
  </label>
);

export const WillTradeSettingsModal: React.FC<WillTradeSettingsModalProps> = ({
  open,
  initialTab = 'symbol',
  settings,
  confirmBeforePlacing,
  workspaceTheme = 'dark',
  onChangeWorkspaceTheme,
  activeSymbol,
  activePair,
  livePrice,
  decimals,
  alerts,
  onClose,
  onLiveChange,
  onApply,
  onAddAlert,
  onRemoveAlert,
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTabId>(initialTab);
  const [draft, setDraft] = useState<ChartAppearanceSettings>(settings);
  const [draftConfirm, setDraftConfirm] = useState<boolean>(
    confirmBeforePlacing,
  );
  const [templateMenuOpen, setTemplateMenuOpen] = useState(false);

  // Alert creation form state
  const [alertPriceInput, setAlertPriceInput] = useState('');
  const [alertCondition, setAlertCondition] = useState<'above' | 'below'>(
    'above',
  );
  const [alertNote, setAlertNote] = useState('');

  // Modal chrome stays always crisp dark TradingView style; only chart canvas background changes
  const isLight = false;

  useEffect(() => {
    if (!open) return;
    setDraft({...DEFAULT_CHART_APPEARANCE, ...settings});
    setDraftConfirm(confirmBeforePlacing);
    setActiveTab(initialTab);
    setTemplateMenuOpen(false);
    if (livePrice > 0) {
      setAlertPriceInput(
        (livePrice * 1.01).toFixed(Math.min(4, Math.max(2, decimals))),
      );
    }
  // Initialize once when opening; market ticks must not overwrite user edits.
  }, [open, initialTab, activeSymbol]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const updateDraft = <K extends keyof ChartAppearanceSettings>(
    key: K,
    val: ChartAppearanceSettings[K],
  ) => {
    setDraft((prev) => {
      const next = {...prev, [key]: val};
      return next;
    });
  };

  const applyCanvasBackground = (hex: string) => {
    const isLightBg = hex.toLowerCase() === '#ffffff' || hex.toLowerCase() === '#f8fafc';
    setDraft((prev) => {
      const next = {
        ...prev,
        background: hex,
        gridColor: isLightBg ? '#CBD5E1' : '#FFFFFF',
        gridOpacity: isLightBg ? 0.35 : 0.08,
      };
      return next;
    });
  };

  const handleSaveTemplate = (
    preset: 'graphite' | 'oled' | 'light' | 'classic' | 'reset',
  ) => {
    if (preset === 'graphite') {
      setDraft({
        ...DEFAULT_CHART_APPEARANCE,
        background: '#131722',
        bullColor: '#089981',
        bearColor: '#F23645',
        bullBorderColor: '#089981',
        bearBorderColor: '#F23645',
        bullWickColor: '#089981',
        bearWickColor: '#F23645',
      });
    } else if (preset === 'oled') {
      setDraft({
        ...DEFAULT_CHART_APPEARANCE,
        background: '#000000',
        bullColor: '#00C853',
        bearColor: '#FF1744',
        bullBorderColor: '#00C853',
        bearBorderColor: '#FF1744',
        bullWickColor: '#00C853',
        bearWickColor: '#FF1744',
        gridColor: '#FFFFFF',
        gridOpacity: 0.04,
      });
    } else if (preset === 'light') {
      setDraft({
        ...DEFAULT_CHART_APPEARANCE,
        background: '#FFFFFF',
        gridColor: '#E5E7EB',
        gridOpacity: 1,
        bullColor: '#089981',
        bearColor: '#F23645',
        bullBorderColor: '#089981',
        bearBorderColor: '#F23645',
        bullWickColor: '#089981',
        bearWickColor: '#F23645',
      });
    } else if (preset === 'classic') {
      setDraft({
        ...DEFAULT_CHART_APPEARANCE,
        background: '#0A101F',
        bullColor: '#26A69A',
        bearColor: '#EF5350',
        bullBorderColor: '#26A69A',
        bearBorderColor: '#EF5350',
        bullWickColor: '#26A69A',
        bearWickColor: '#EF5350',
      });
    } else {
      setDraft({...DEFAULT_CHART_APPEARANCE});
    }
    setTemplateMenuOpen(false);
  };

  const handleCreateAlert = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(alertPriceInput);
    if (!Number.isFinite(parsed) || parsed <= 0) return;
    onAddAlert({
      symbol: activeSymbol,
      pair: activePair,
      price: parsed,
      condition: alertCondition,
      note: alertNote.trim() || undefined,
    });
    setAlertNote('');
  };

  const symbolAlerts = alerts.filter((a) => a.symbol === activeSymbol);

  const shellCls =
    'bg-[rgba(12,12,14,0.82)] backdrop-blur-[16px] border-white/[0.08] text-[#E6E6EA] shadow-[0_28px_80px_rgba(0,0,0,0.82)]';
  const borderCls = 'border-white/[0.08]';
  const mutedHeadingCls = 'text-[#8E8E98]';
  const selectCls =
    'bg-white/[0.05] border-white/[0.10] text-white focus:border-white/35';
  const cardBgCls = 'bg-white/[0.04] border-white/[0.08]';

  // Suppress unused prop warning while preserving interface compatibility
  void onLiveChange;
  void workspaceTheme;
  void onChangeWorkspaceTheme;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{opacity: 0}}
          animate={{opacity: 1}}
          exit={{opacity: 0}}
          transition={{duration: 0.2}}
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black/48 backdrop-blur-[2px] p-3 sm:p-5"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            variants={WILL_MODAL_OVERSHOOT_VARIANTS}
            initial="hidden"
            animate="visible"
            exit="exit"
            role="dialog" aria-modal="true" aria-label="WILL Chart Settings"
            className={`w-full max-w-[660px] rounded-[14px] border overflow-hidden flex flex-col max-h-[90dvh] ${shellCls}`}
          >
            {/* Header */}
            <div
              className={`flex items-center justify-between px-6 py-4 border-b ${borderCls}`}
            >
          <h2
            className={`text-[19px] font-semibold tracking-tight ${
              isLight ? 'text-slate-900' : 'text-white'
            }`}
          >
            Chart Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
              isLight
                ? 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
                : 'text-[#A1A1AA] hover:text-white hover:bg-white/[0.08]'
            }`}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body: Left 7-tab rail + Right content */}
        <div className="flex flex-col sm:flex-row flex-1 min-h-0 overflow-hidden">
          {/* Left Navigation Rail */}
          <nav
            className={`sm:w-[200px] shrink-0 px-3 py-3 border-b sm:border-b-0 sm:border-r ${borderCls} flex sm:flex-col gap-1 overflow-x-auto no-scrollbar`}
          >
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-[9px] text-[13.5px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    isActive
                      ? isLight
                        ? 'bg-slate-900 text-white shadow-sm'
                        : 'bg-white/[0.10] text-white border border-white/[0.08]'
                      : isLight
                        ? 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                        : 'text-[#A1A1AA] hover:text-white hover:bg-white/[0.05]'
                  }`}
                >
                  <Icon className="w-[17px] h-[17px] shrink-0 opacity-90" />
                  <span>{tab.label}</span>
                  {tab.id === 'alerts' && symbolAlerts.length > 0 && (
                    <span className="ml-auto px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-[#F59E0B]/20 text-[#F59E0B]">
                      {symbolAlerts.length}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Tab Content */}
          <div className="flex-1 px-5 sm:px-6 pt-5 pb-8 overflow-y-auto space-y-5 min-h-[320px]">
            {activeTab === 'symbol' && (
              <>
                <div className="space-y-3">
                  <div
                    className={`text-[11px] font-semibold tracking-[0.09em] uppercase ${mutedHeadingCls}`}
                  >
                    CANDLES
                  </div>

                  <CheckboxRow
                    isLight={isLight}
                    checked={draft.colorBarsOnPrevClose}
                    onChange={(v) => updateDraft('colorBarsOnPrevClose', v)}
                    label="Color bars based on previous close"
                  />

                  <div className="grid grid-cols-[120px_auto] items-center gap-y-2.5 pt-1">
                    <CheckboxRow
                      isLight={isLight}
                      checked={draft.showBody}
                      onChange={(v) => updateDraft('showBody', v)}
                      label="Body"
                    />
                    <div className="flex items-center gap-2">
                      <ColorSwatch
                        isLight={isLight}
                        value={draft.bullColor}
                        onChange={(hex) => updateDraft('bullColor', hex)}
                        title="Bullish body color"
                      />
                      <ColorSwatch
                        isLight={isLight}
                        value={draft.bearColor}
                        onChange={(hex) => updateDraft('bearColor', hex)}
                        title="Bearish body color"
                      />
                    </div>

                    <CheckboxRow
                      isLight={isLight}
                      checked={draft.showBorders}
                      onChange={(v) => updateDraft('showBorders', v)}
                      label="Borders"
                    />
                    <div className="flex items-center gap-2">
                      <ColorSwatch
                        isLight={isLight}
                        value={draft.bullBorderColor}
                        onChange={(hex) => updateDraft('bullBorderColor', hex)}
                        title="Bullish border color"
                      />
                      <ColorSwatch
                        isLight={isLight}
                        value={draft.bearBorderColor}
                        onChange={(hex) => updateDraft('bearBorderColor', hex)}
                        title="Bearish border color"
                      />
                    </div>

                    <CheckboxRow
                      isLight={isLight}
                      checked={draft.showWick}
                      onChange={(v) => updateDraft('showWick', v)}
                      label="Wick"
                    />
                    <div className="flex items-center gap-2">
                      <ColorSwatch
                        isLight={isLight}
                        value={draft.bullWickColor}
                        onChange={(hex) => updateDraft('bullWickColor', hex)}
                        title="Bullish wick color"
                      />
                      <ColorSwatch
                        isLight={isLight}
                        value={draft.bearWickColor}
                        onChange={(hex) => updateDraft('bearWickColor', hex)}
                        title="Bearish wick color"
                      />
                    </div>
                  </div>

                  <div className="pt-3 space-y-2">
                    <div className={`text-[11px] font-semibold tracking-[0.09em] uppercase ${mutedHeadingCls}`}>
                      CHART TYPE
                    </div>
                    <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                      {(
                        [
                          ['candles', 'Candles'],
                          ['hollow', 'Hollow'],
                          ['bars', 'Bars'],
                          ['line', 'Line'],
                          ['area', 'Area'],
                        ] as const
                      ).map(([id, label]) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => updateDraft('candleStyle', id)}
                          className={`px-2 py-1.5 rounded-[7px] text-xs font-semibold border transition-colors cursor-pointer ${
                            draft.candleStyle === id
                              ? 'bg-[#2563EB] text-white border-[#2563EB]'
                              : 'bg-white/[0.05] text-[#D4D4D8] border-white/[0.10] hover:bg-white/[0.09] hover:border-white/25'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="pt-2 space-y-1">
                    <CheckboxRow
                      isLight={isLight}
                      checked={draft.showLastPriceLine}
                      onChange={(v) => updateDraft('showLastPriceLine', v)}
                      label="Last price line"
                    />
                    <CheckboxRow
                      isLight={isLight}
                      checked={Boolean(draft.showBidAskLines)}
                      onChange={(v) => updateDraft('showBidAskLines', v)}
                      label="Live Bid / Ask lines"
                    />
                    <CheckboxRow
                      isLight={isLight}
                      checked={draft.showCountdown}
                      onChange={(v) => updateDraft('showCountdown', v)}
                      label="Countdown to bar close"
                    />
                  </div>
                </div>

                <div
                  className={`h-px ${isLight ? 'bg-slate-200' : 'bg-white/[0.08]'}`}
                />

                <div className="space-y-3.5">
                  <div
                    className={`text-[11px] font-semibold tracking-[0.09em] uppercase ${mutedHeadingCls}`}
                  >
                    DATA MODIFICATION
                  </div>

                  <div className="grid grid-cols-[120px_1fr] items-center gap-3">
                    <span
                      className={`text-[13.5px] ${
                        isLight ? 'text-slate-700' : 'text-[#D0D5DD]'
                      }`}
                    >
                      Precision
                    </span>
                    <div className="relative max-w-[210px]">
                      <select
                        value={draft.precision}
                        onChange={(e) =>
                          updateDraft(
                            'precision',
                            e.target.value as ChartPrecisionOption,
                          )
                        }
                        className={`w-full appearance-none rounded-[7px] border px-3 py-2 pr-8 text-[13px] focus:outline-none cursor-pointer ${selectCls}`}
                      >
                        {PRECISION_OPTIONS.map((opt) => (
                          <option
                            key={opt.value}
                            value={opt.value}
                            className={
                              isLight
                                ? 'bg-white text-slate-900'
                                : 'bg-[#121214] text-white'
                            }
                          >
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-4 h-4 text-[#9F9FA8] pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
                    </div>

                    <span
                      className={`text-[13.5px] ${
                        isLight ? 'text-slate-700' : 'text-[#D4D4D8]'
                      }`}
                    >
                      Timezone
                    </span>
                    <div className="relative max-w-[210px]">
                      <select
                        value={draft.timezone}
                        onChange={(e) =>
                          updateDraft(
                            'timezone',
                            e.target.value as ChartTimezoneOption,
                          )
                        }
                        className={`w-full appearance-none rounded-[7px] border px-3 py-2 pr-8 text-[13px] focus:outline-none cursor-pointer ${selectCls}`}
                      >
                        {CHART_TIMEZONE_OPTIONS.map((tz) => (
                          <option
                            key={tz.id}
                            value={tz.id}
                            className={
                              isLight
                                ? 'bg-white text-slate-900'
                                : 'bg-[#121214] text-white'
                            }
                          >
                            {tz.label}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-4 h-4 text-[#98A2B3] pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
                    </div>
                  </div>
                </div>
              </>
            )}

            {activeTab === 'status' && (
              <div className="space-y-3">
                <div
                  className={`text-[11px] font-semibold tracking-[0.09em] uppercase ${mutedHeadingCls}`}
                >
                  CHART STATUS LINE
                </div>
                <CheckboxRow
                  isLight={isLight}
                  checked={draft.showSymbolTitle}
                  onChange={(v) => updateDraft('showSymbolTitle', v)}
                  label="Symbol title & market"
                />
                <CheckboxRow
                  isLight={isLight}
                  checked={draft.showOhlcValues}
                  onChange={(v) => updateDraft('showOhlcValues', v)}
                  label="OHLC values (Open, High, Low, Close)"
                />
                <CheckboxRow
                  isLight={isLight}
                  checked={draft.showBarChange}
                  onChange={(v) => updateDraft('showBarChange', v)}
                  label="Bar change ($ and %)"
                />
                <CheckboxRow
                  isLight={isLight}
                  checked={draft.showVolumeReadout}
                  onChange={(v) => updateDraft('showVolumeReadout', v)}
                  label="Active bar volume"
                />
                <CheckboxRow checked={draft.showMarketStatus!==false} onChange={v=>updateDraft('showMarketStatus',v)} label="Market status"/>
                <CheckboxRow checked={draft.showIndicatorLegend!==false} onChange={v=>updateDraft('showIndicatorLegend',v)} label="Active indicators list"/>
              </div>
            )}

            {activeTab === 'scales' && (
              <div className="space-y-3">
                <div
                  className={`text-[11px] font-semibold tracking-[0.09em] uppercase ${mutedHeadingCls}`}
                >
                  PRICE SCALE &amp; LINES
                </div>
                <CheckboxRow
                  isLight={isLight}
                  checked={draft.showPriceScale}
                  onChange={(v) => updateDraft('showPriceScale', v)}
                  label="Show right price scale"
                />
                <CheckboxRow
                  isLight={isLight}
                  checked={draft.showLastPriceLine}
                  onChange={(v) => updateDraft('showLastPriceLine', v)}
                  label="Dashed current price line"
                />
                <CheckboxRow
                  isLight={isLight}
                  checked={draft.showCountdown}
                  onChange={(v) => updateDraft('showCountdown', v)}
                  label="Bar close countdown"
                />
                <CheckboxRow
                  isLight={isLight}
                  checked={Boolean(draft.showBidAskLines)}
                  onChange={(v) => updateDraft('showBidAskLines', v)}
                  label="Bid / Ask lines"
                />

                <div className="pt-2 space-y-2">
                  <div className="text-[12px] text-[#98A2B3]">
                    Price scale mode
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        ['normal', 'Auto'],
                        ['percentage', 'Percentage (%)'],
                        ['logarithmic', 'Logarithmic'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => updateDraft('scaleMode', id)}
                        className={`px-3 py-2 rounded-[7px] text-xs font-semibold border transition-colors cursor-pointer ${
                          (draft.scaleMode || 'normal') === id
                            ? 'bg-[#2563EB] text-white border-[#2563EB]'
                            : 'bg-white/[0.05] text-[#D4D4D8] border-white/[0.10] hover:bg-white/[0.09] hover:border-white/25'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="pt-2">
                  <div
                    className={`text-[12px] mb-2 ${
                      isLight ? 'text-slate-500' : 'text-[#9F9FA8]'
                    }`}
                  >
                    Price series style
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        ['candles', 'Candles'],
                        ['hollow', 'Hollow'],
                        ['bars', 'OHLC Bars'],
                        ['line', 'Line'],
                        ['area', 'Area'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => updateDraft('candleStyle', id)}
                        className={`px-3 py-2 rounded-[7px] text-xs font-medium border transition-colors cursor-pointer ${
                          draft.candleStyle === id
                            ? isLight
                              ? 'bg-slate-900 text-white border-slate-900 font-semibold'
                              : 'bg-white text-black border-white font-semibold'
                            : isLight
                              ? 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-400'
                              : 'bg-white/[0.05] text-[#D4D4D8] border-white/[0.10] hover:bg-white/[0.09] hover:border-white/25'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'canvas' && (
              <motion.div
                key="canvas-tab"
                variants={WILL_FOLLOWTHROUGH_CONTENT}
                initial="hidden"
                animate="visible"
                className="space-y-4"
              >
                <div className="space-y-2.5">
                  <div
                    className={`text-[11px] font-semibold tracking-[0.09em] uppercase ${mutedHeadingCls}`}
                  >
                    CHART CANVAS BACKGROUND
                  </div>
                  <p className="text-[12px] text-[#9F9FA8] leading-relaxed">
                    Changes only the interior chart canvas background. Toolbars,
                    borders, and the order widget stay in dark matte black for
                    maximum visual contrast.
                  </p>
                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    {BG_PRESETS.map((p) => {
                      const active =
                        draft.background.toLowerCase() === p.hex.toLowerCase();
                      return (
                        <button
                          key={p.hex}
                          type="button"
                          onClick={() => applyCanvasBackground(p.hex)}
                          className={`flex items-center gap-3 p-2.5 rounded-[10px] border text-left transition-all cursor-pointer ${
                            active
                              ? 'bg-white/[0.10] border-[#2563EB] text-white ring-1 ring-[#2563EB]/40'
                              : 'bg-white/[0.04] border-white/[0.08] text-[#D4D4D8] hover:bg-white/[0.07] hover:border-white/25'
                          }`}
                        >
                          <span
                            className="w-7 h-7 rounded-[6px] border border-white/20 shrink-0 shadow-inner"
                            style={{backgroundColor: p.hex}}
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold truncate">
                              {p.label}
                            </div>
                            <div className="text-[10px] font-mono text-[#8E8E98]">
                              {p.hex}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4 pt-1">
                  <span className="text-[13.5px] text-[#E4E7EC]">
                    Custom chart background color
                  </span>
                  <ColorSwatch
                    isLight={false}
                    value={draft.background}
                    onChange={(hex) => applyCanvasBackground(hex)}
                    title="Custom color"
                  />
                </div>

                <CheckboxRow
                  isLight={isLight}
                  checked={draft.showGrid}
                  onChange={(v) => updateDraft('showGrid', v)}
                  label="Grid lines"
                  right={
                    <ColorSwatch
                      isLight={isLight}
                      value={draft.gridColor}
                      onChange={(hex) => updateDraft('gridColor', hex)}
                      title="Grid color"
                    />
                  }
                />

                {draft.showGrid && (
                  <div className="space-y-2 pl-7">
                    <div className="flex items-center gap-5">
                      <CheckboxRow
                        isLight={isLight}
                        checked={draft.showVerticalGrid !== false}
                        onChange={(v) => updateDraft('showVerticalGrid', v)}
                        label="Vertical lines"
                      />
                      <CheckboxRow
                        isLight={isLight}
                        checked={draft.showHorizontalGrid !== false}
                        onChange={(v) => updateDraft('showHorizontalGrid', v)}
                        label="Horizontal lines"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <span
                        className={`text-[12.5px] ${
                          isLight ? 'text-slate-500' : 'text-[#98A2B3]'
                        }`}
                      >
                        Grid opacity
                      </span>
                      <div className="flex items-center gap-3">
                        <input
                          type="range"
                          min={0.02}
                          max={0.85}
                          step={0.01}
                          value={draft.gridOpacity}
                          onChange={(e) =>
                            updateDraft('gridOpacity', Number(e.target.value))
                          }
                          className="w-32 cursor-pointer accent-[#2563EB]"
                        />
                        <span className="text-xs font-mono w-9 text-right text-[#D0D5DD]">
                          {Math.round(draft.gridOpacity * 100)}%
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 py-1.5">
                  <span className="text-[13.5px] leading-snug text-[#E6E6EA] min-w-0">
                    Axis font size
                  </span>
                  <div className="inline-flex items-center gap-1.5 shrink-0">
                    {[10, 11, 12, 13].map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => updateDraft('axisFontSize', sz)}
                        className={`px-2.5 py-1.5 rounded-[7px] font-mono text-xs font-bold border transition-colors cursor-pointer ${
                          (draft.axisFontSize || 11) === sz
                            ? 'bg-[#2563EB] text-white border-[#2563EB]'
                            : 'bg-white/[0.05] text-[#D4D4D8] border-white/[0.10] hover:bg-white/[0.09] hover:border-white/25'
                        }`}
                      >
                        {sz}px
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4 py-1.5"><span className="text-[13.5px]">Crosshair color</span><ColorSwatch value={draft.cursorColor||'#8A93A5'} onChange={v=>updateDraft('cursorColor',v)} title="Crosshair color"/></div>
                <CheckboxRow
                  isLight={isLight}
                  checked={draft.showWatermark}
                  onChange={(v) => updateDraft('showWatermark', v)}
                  label="Center symbol watermark"
                />
              </motion.div>
            )}

            {activeTab === 'trading' && (
              <div className="space-y-3">
                <div
                  className={`text-[11px] font-semibold tracking-[0.09em] uppercase ${mutedHeadingCls}`}
                >
                  EXECUTION &amp; POSITIONS ON CHART
                </div>
                <CheckboxRow checked={draft.showQuickOrderBox} onChange={v=>updateDraft('showQuickOrderBox',v)} label="Buy &amp; Sell quotes on chart"/>
                <p className="text-xs text-[#98A2B3]">Quote buttons open the WILL order ticket for review rather than executing immediately.</p>
                <CheckboxRow
                  isLight={isLight}
                  checked={draft.showOrderLines}
                  onChange={(v) => updateDraft('showOrderLines', v)}
                  label="Show active positions, TP &amp; SL on chart"
                />
                <CheckboxRow
                  isLight={isLight}
                  checked={draft.showSlTpUsdTags !== false}
                  onChange={(v) => updateDraft('showSlTpUsdTags', v)}
                  label="Show USD amount tags on SL / TP lines"
                />
                <CheckboxRow
                  isLight={isLight}
                  checked={draftConfirm}
                  onChange={setDraftConfirm}
                  label="Ask confirmation before placing orders"
                />
                <CheckboxRow
                  isLight={isLight}
                  checked={draft.showExecutionsOnChart}
                  onChange={(v) => updateDraft('showExecutionsOnChart', v)}
                  label="Show executed trade close markers"
                />
                <CheckboxRow
                  isLight={isLight}
                  checked={draft.alertSoundEnabled}
                  onChange={(v) => updateDraft('alertSoundEnabled', v)}
                  label="Play sound on order execution or triggered alert"
                />
              </div>
            )}

            {activeTab === 'alerts' && (
              <div className="space-y-4">
                <CheckboxRow checked={draft.showAlertLines!==false} onChange={v=>updateDraft('showAlertLines',v)} label="Show active alert lines"/>
                <div className="flex items-center justify-between">
                  <div
                    className={`text-[11px] font-semibold tracking-[0.09em] uppercase ${mutedHeadingCls}`}
                  >
                    PRICE ALERTS · {activePair}
                  </div>
                  <span
                    className={`text-[11px] font-mono ${
                      isLight ? 'text-slate-500' : 'text-[#98A2B3]'
                    }`}
                  >
                    Current: ${formatTradePrice(livePrice, decimals)}
                  </span>
                </div>

                <form
                  onSubmit={handleCreateAlert}
                  className={`rounded-[10px] border p-3.5 space-y-2.5 ${cardBgCls}`}
                >
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setAlertCondition('above')}
                      className={`py-1.5 rounded-[7px] text-xs font-semibold border cursor-pointer transition-colors ${
                        alertCondition === 'above'
                          ? 'bg-[#089981]/20 border-[#089981] text-[#089981]'
                          : isLight
                            ? 'bg-white border-slate-200 text-slate-600'
                            : 'bg-white/[0.04] border-white/[0.10] text-[#A1A1AA]'
                      }`}
                    >
                      Crossing Up (≥)
                    </button>
                    <button
                      type="button"
                      onClick={() => setAlertCondition('below')}
                      className={`py-1.5 rounded-[7px] text-xs font-semibold border cursor-pointer transition-colors ${
                        alertCondition === 'below'
                          ? 'bg-[#F23645]/20 border-[#F23645] text-[#F23645]'
                          : isLight
                            ? 'bg-white border-slate-200 text-slate-600'
                            : 'bg-white/[0.04] border-white/[0.10] text-[#A1A1AA]'
                      }`}
                    >
                      Crossing Down (≤)
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      step="any"
                      value={alertPriceInput}
                      onChange={(e) => setAlertPriceInput(e.target.value)}
                      placeholder="Target price USD"
                      className={`flex-1 rounded-[7px] border px-3 py-1.5 text-xs font-mono focus:outline-none ${selectCls}`}
                    />
                    <input
                      type="text"
                      value={alertNote}
                      onChange={(e) => setAlertNote(e.target.value.slice(0, 32))}
                      placeholder="Note (optional)"
                      className={`w-36 rounded-[7px] border px-2.5 py-1.5 text-xs focus:outline-none ${selectCls}`}
                    />
                    <button
                      type="submit"
                      className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-[7px] text-xs font-semibold cursor-pointer shrink-0 ${
                        isLight
                          ? 'bg-slate-900 text-white hover:bg-slate-800'
                          : 'bg-white text-black hover:bg-white/90'
                      }`}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Create
                    </button>
                  </div>
                </form>

                <div className="space-y-1.5 max-h-[170px] overflow-y-auto pr-1">
                  {symbolAlerts.length === 0 ? (
                    <p
                      className={`text-xs py-4 text-center ${mutedHeadingCls}`}
                    >
                      No active alerts for {activePair}.
                    </p>
                  ) : (
                    symbolAlerts.map((a) => (
                      <div
                        key={a.id}
                        className={`flex items-center justify-between gap-3 rounded-[8px] border px-3 py-2 text-xs ${cardBgCls}`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-bold ${
                              a.condition === 'above'
                                ? 'bg-[#089981]/20 text-[#089981]'
                                : 'bg-[#F23645]/20 text-[#F23645]'
                            }`}
                          >
                            {a.condition === 'above' ? '≥' : '≤'}
                          </span>
                          <span
                            className={`font-mono font-semibold ${
                              isLight ? 'text-slate-900' : 'text-white'
                            }`}
                          >
                            ${formatTradePrice(a.price, decimals)}
                          </span>
                          {a.note && (
                            <span className="text-[#98A2B3] truncate">
                              · {a.note}
                            </span>
                          )}
                          {a.triggered && (
                            <span className="text-[10px] font-semibold text-[#F59E0B]">
                              Triggered
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemoveAlert(a.id)}
                          className="text-[#8E95A2] hover:text-[#F23645] p-1 cursor-pointer"
                          aria-label="Delete alert"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {activeTab === 'events' && (
              <div className="space-y-3">
                <div
                  className={`text-[11px] font-semibold tracking-[0.09em] uppercase ${mutedHeadingCls}`}
                >
                  EVENTS &amp; SESSIONS ON CHART
                </div>
                <CheckboxRow
                  isLight={isLight}
                  checked={draft.showSessionBreaks}
                  onChange={(v) => updateDraft('showSessionBreaks', v)}
                  label="Vertical session / day break dividers"
                />
                <CheckboxRow
                  isLight={isLight}
                  checked={draft.showExecutionsOnChart}
                  onChange={(v) => updateDraft('showExecutionsOnChart', v)}
                  label="Trade close execution markers"
                />
                <div
                  className={`rounded-[9px] border p-3.5 text-xs leading-relaxed ${
                    isLight
                      ? 'bg-slate-50 border-slate-200 text-slate-600'
                      : 'bg-white/[0.04] border-white/[0.08] text-[#A1A1AA]'
                  }`}
                >
                  Daily session closes and executed trade history synchronize
                  automatically with your{' '}
                  <span
                    className={`font-medium ${
                      isLight ? 'text-slate-900' : 'text-white'
                    }`}
                  >
                    WILL P&amp;L Calendar
                  </span>
                  .
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div
          className={`flex items-center justify-between px-5 sm:px-6 py-4 border-t ${borderCls} ${
            isLight ? 'bg-slate-50' : 'bg-black/30'
          }`}
        >
          <div className="relative">
            <button
              type="button"
              onClick={() => setTemplateMenuOpen((v) => !v)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-[8px] border text-[13px] transition-colors cursor-pointer ${
                isLight
                  ? 'border-slate-300 bg-white hover:bg-slate-100 text-slate-700'
                  : 'border-white/[0.12] bg-white/[0.05] hover:bg-white/[0.10] text-[#E4E4E7] hover:text-white'
              }`}
            >
              <span>Template</span>
              <ChevronDown className="w-3.5 h-3.5 opacity-80" />
            </button>
            {templateMenuOpen && (
              <div
                className={`absolute left-0 bottom-full mb-2 w-56 rounded-[10px] border shadow-2xl py-1.5 z-40 ${
                  isLight
                    ? 'bg-white border-slate-200 text-slate-800'
                    : 'bg-[rgba(14,14,17,0.94)] backdrop-blur-[16px] border-white/[0.12] text-[#E6E6EA]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleSaveTemplate('graphite')}
                  className={`w-full text-left px-3.5 py-2 text-xs cursor-pointer ${
                    isLight ? 'hover:bg-slate-100' : 'hover:bg-white/10'
                  }`}
                >
                  Graphite Pro (WILL Default)
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveTemplate('oled')}
                  className={`w-full text-left px-3.5 py-2 text-xs cursor-pointer ${
                    isLight ? 'hover:bg-slate-100' : 'hover:bg-white/10'
                  }`}
                >
                  Pure OLED Black
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveTemplate('light')}
                  className={`w-full text-left px-3.5 py-2 text-xs cursor-pointer ${
                    isLight ? 'hover:bg-slate-100' : 'hover:bg-white/10'
                  }`}
                >
                  Clean White (Day Workspace)
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveTemplate('classic')}
                  className={`w-full text-left px-3.5 py-2 text-xs cursor-pointer ${
                    isLight ? 'hover:bg-slate-100' : 'hover:bg-white/10'
                  }`}
                >
                  Institutional Classic
                </button>
                <div
                  className={`my-1 h-px ${
                    isLight ? 'bg-slate-200' : 'bg-white/10'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => handleSaveTemplate('reset')}
                  className={`w-full text-left px-3.5 py-2 text-xs text-[#F23645] cursor-pointer ${
                    isLight ? 'hover:bg-slate-100' : 'hover:bg-white/10'
                  }`}
                >
                  Reset to defaults
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <span
              data-testid="wvt4-settings-build-version"
              className={`text-[10.5px] font-mono mr-1 select-all ${
                isLight ? 'text-slate-400' : 'text-[#71717A]'
              }`}
            >
              Build v4.0.5
            </span>
            <button
              type="button"
              onClick={onClose}
              className={`px-5 py-2 rounded-[8px] border text-[13.5px] font-medium transition-colors cursor-pointer ${
                isLight
                  ? 'border-slate-300 text-slate-700 hover:bg-slate-100'
                  : 'border-white/75 text-white hover:bg-white/10'
              }`}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                onApply(draft, draftConfirm);
                onClose();
              }}
              className={`px-6 py-2 rounded-[8px] text-[13.5px] font-semibold transition-colors cursor-pointer ${
                isLight
                  ? 'bg-slate-900 text-white hover:bg-slate-800'
                  : 'bg-white text-[#111318] hover:bg-white/90'
              }`}
            >
              OK
            </button>
          </div>
        </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
