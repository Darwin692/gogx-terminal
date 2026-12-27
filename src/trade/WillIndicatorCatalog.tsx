import React, {useEffect, useMemo, useState} from 'react';
import {Check, Plus, Search, Settings, Star, Trash2, X} from 'lucide-react';
import {motion} from 'motion/react';
import {WILL_MODAL_OVERSHOOT_VARIANTS} from '../lib/willMotion';
import {
  createDefaultTimeZoneInstance,
  type ChartIndicatorsState,
} from './tradeTypes';
import type {EditableIndicatorKey} from './WillIndicatorEditorModal';

type CatalogBaseKey =
  | 'timeZone'
  | 'ema20'
  | 'ema50'
  | 'sma200'
  | 'vwap'
  | 'bollinger'
  | 'rsi'
  | 'macd'
  | 'volume';

const ITEMS: Array<{
  key: CatalogBaseKey;
  name: string;
  subtitle: string;
  group: string;
  keywords: string;
}> = [
  {
    key: 'timeZone',
    name: 'Time Zone',
    subtitle: 'by Maga3 · Session time band (multiple instances)',
    group: 'Sessions',
    keywords: 'time zone maga3 session bgcolor schedule london ny asia',
  },
  {
    key: 'ema20',
    name: 'EMA · Exponential Moving Average (Fast)',
    subtitle: 'Dynamic exponential trend',
    group: 'Trend',
    keywords: 'exponential moving average ema 20',
  },
  {
    key: 'ema50',
    name: 'EMA · Exponential Moving Average (Slow)',
    subtitle: 'Structural exponential trend',
    group: 'Trend',
    keywords: 'exponential moving average ema 50',
  },
  {
    key: 'sma200',
    name: 'SMA · Simple Moving Average',
    subtitle: 'Institutional simple moving average',
    group: 'Trend',
    keywords: 'simple moving average sma 200',
  },
  {
    key: 'vwap',
    name: 'VWAP',
    subtitle: 'Volume weighted average price ±σ',
    group: 'Volume',
    keywords: 'volume weighted average price vwap',
  },
  {
    key: 'bollinger',
    name: 'Bollinger Bands (BB)',
    subtitle: 'Volatility and standard deviation bands',
    group: 'Volatility',
    keywords: 'bollinger bands bb standard deviation',
  },
  {
    key: 'rsi',
    name: 'RSI · Relative Strength Index',
    subtitle: 'Relative strength momentum oscillator',
    group: 'Momentum',
    keywords: 'relative strength index rsi',
  },
  {
    key: 'macd',
    name: 'MACD',
    subtitle: 'Moving average convergence / divergence',
    group: 'Momentum',
    keywords: 'moving average convergence divergence macd',
  },
  {
    key: 'volume',
    name: 'Volume',
    subtitle: 'Per-bar volume histogram',
    group: 'Volume',
    keywords: 'volume histogram bars',
  },
];

const FAVORITES_KEY = 'will_indicators_favorites_v1';
const normalize = (v: string) =>
  v
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

export const WillIndicatorCatalog: React.FC<{
  open: boolean;
  indicators: ChartIndicatorsState;
  onChange: React.Dispatch<React.SetStateAction<ChartIndicatorsState>>;
  onEdit: (key: EditableIndicatorKey) => void;
  onClose: () => void;
}> = ({open, indicators, onChange, onEdit, onClose}) => {
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState('All');
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const v = JSON.parse(localStorage.getItem(FAVORITES_KEY) || '[]');
      return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    if (open) {
      setQuery('');
      setTab('All');
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const listener = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, [open, onClose]);

  useEffect(() => {
    try {
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
    } catch {
      // ignore
    }
  }, [favorites]);

  const tzCount = (indicators.timeZones ?? []).filter((t) => t.enabled).length;

  const isActive = (key: EditableIndicatorKey): boolean => {
    if (key === 'timeZone') return tzCount > 0;
    if (key.startsWith('tz_inst:')) {
      const id = key.slice('tz_inst:'.length);
      return Boolean(indicators.timeZones?.find((t) => t.id === id)?.enabled);
    }
    if (key.startsWith('extra_ema:')) {
      const id = key.slice('extra_ema:'.length);
      return Boolean(indicators.extraEmas?.find((e) => e.id === id)?.enabled);
    }
    if (key === 'volume') {
      return Boolean(indicators.volume && indicators.volumeVisible !== false);
    }
    return Boolean(indicators[key as Exclude<CatalogBaseKey, 'timeZone' | 'volume'>]);
  };

  const rows = useMemo(() => {
    const instanceRows = [
      ...(indicators.timeZones ?? []).map((tz) => ({
        key: `tz_inst:${tz.id}` as EditableIndicatorKey,
        name: `Time Zone (${tz.startTime}–${tz.endTime})`,
        subtitle: `Active instance · ${Math.round(tz.opacity * 100)}% opacity`,
        group: 'On Chart',
        keywords: 'time zone maga3 active instance',
        isInstance: true,
      })),
      ...(indicators.extraEmas ?? []).map((e) => ({
        key: `extra_ema:${e.id}` as EditableIndicatorKey,
        name: `EMA (${e.period})`,
        subtitle: 'Custom instance',
        group: 'Custom',
        keywords: 'ema moving average custom',
        isInstance: true,
      })),
    ];

    const baseRows = ITEMS.map((item) => ({
      ...item,
      key: item.key as EditableIndicatorKey,
      isInstance: false,
    }));

    return [...baseRows, ...instanceRows];
  }, [indicators.timeZones, indicators.extraEmas]);

  const filtered = rows.filter((row) => {
    const matchesSearch = normalize(
      `${row.name} ${row.subtitle} ${row.group} ${row.key} ${row.keywords}`,
    ).includes(normalize(query.trim()));
    if (!matchesSearch) return false;
    if (tab === 'All') return !row.isInstance;
    if (tab === 'Favorites') return favorites.includes(row.key);
    if (tab === 'On Chart') {
      if (row.key === 'timeZone') return false;
      return isActive(row.key);
    }
    return row.group === tab;
  });

  const addTimeZoneInstance = (openSettingsAfter = false) => {
    const created = createDefaultTimeZoneInstance(
      (indicators.timeZones ?? []).length,
    );
    onChange((prev) => ({
      ...prev,
      timeZones: [...(prev.timeZones ?? []), created],
    }));
    if (openSettingsAfter) {
      onClose();
      onEdit(`tz_inst:${created.id}`);
    }
  };

  const handlePrimaryClick = (key: EditableIndicatorKey) => {
    if (key === 'timeZone') {
      addTimeZoneInstance(false);
      return;
    }
    if (key.startsWith('tz_inst:')) {
      const id = key.slice('tz_inst:'.length);
      onChange((prev) => ({
        ...prev,
        timeZones: (prev.timeZones ?? []).filter((t) => t.id !== id),
      }));
      return;
    }
    if (key.startsWith('extra_ema:')) {
      const id = key.slice('extra_ema:'.length);
      onChange((prev) => ({
        ...prev,
        extraEmas: (prev.extraEmas ?? []).filter((e) => e.id !== id),
      }));
      return;
    }
    if (key === 'volume') {
      onChange((prev) => {
        const nextOn = !(prev.volume && prev.volumeVisible !== false);
        return {
          ...prev,
          volume: nextOn,
          volumeVisible: nextOn,
          volumeInLegend: nextOn,
        };
      });
      return;
    }
    const k = key as Exclude<CatalogBaseKey, 'timeZone' | 'volume'>;
    onChange((prev) => ({
      ...prev,
      [k]: !prev[k],
      [`${k}Visible`]: true,
    }));
  };

  const handleEditClick = (key: EditableIndicatorKey) => {
    if (key === 'timeZone') {
      const existing = indicators.timeZones ?? [];
      if (existing.length > 0) {
        onClose();
        onEdit(`tz_inst:${existing[existing.length - 1].id}`);
      } else {
        addTimeZoneInstance(true);
      }
      return;
    }
    if (!key.startsWith('tz_inst:') && !key.startsWith('extra_ema:')) {
      if (key === 'volume') {
        onChange((prev) => ({
          ...prev,
          volume: true,
          volumeVisible: true,
          volumeInLegend: true,
        }));
      } else {
        const k = key as Exclude<CatalogBaseKey, 'timeZone' | 'volume'>;
        onChange((prev) => ({...prev, [k]: true, [`${k}Visible`]: true}));
      }
    }
    onClose();
    onEdit(key);
  };

  const handleAddCustomEma = () => {
    const id = `ema_${Date.now()}`;
    onChange((prev) => ({
      ...prev,
      extraEmas: [
        ...(prev.extraEmas ?? []),
        {
          id,
          enabled: true,
          visible: true,
          period: 9,
          color: '#22D3EE',
          lineWidth: 2,
        },
      ],
    }));
    onClose();
    onEdit(`extra_ema:${id}`);
  };

  if (!open) return null;

  return (
    <div
      className="will-indicator-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Indicators"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <motion.div
        className="will-indicator-catalog"
        initial="hidden"
        animate="visible"
        variants={WILL_MODAL_OVERSHOOT_VARIANTS}
      >
        <header>
          <div>
            <h2>Indicators, Metrics &amp; Sessions</h2>
            <p>Configure independent custom studies for your chart</p>
          </div>
          <button
            type="button"
            aria-label="Close library"
            onClick={onClose}
          >
            <X size={19} />
          </button>
        </header>

        <label className="will-indicator-search">
          <Search size={16} />
          <input
            autoFocus
            placeholder="Search Time Zone, EMA, RSI, VWAP, MACD…"
            aria-label="Search indicators"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {query && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setQuery('')}
            >
              <X size={15} />
            </button>
          )}
        </label>

        <div className="will-indicator-tabs">
          {[
            'All',
            'Favorites',
            'On Chart',
            'Sessions',
            'Trend',
            'Momentum',
            'Volatility',
            'Volume',
          ].map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={t === tab}
              onClick={() => setTab(t)}
            >
              {t === 'Favorites' && <Star size={12} />} {t}
            </button>
          ))}
        </div>

        <div className="will-indicator-list">
          <div className="will-indicator-colheads">
            <span>Script / Study</span>
            <span>Action</span>
          </div>
          {filtered.length === 0 ? (
            <p className="will-indicator-empty">
              No indicators found matching your search.
            </p>
          ) : (
            filtered.map((row) => {
              const active = isActive(row.key);
              const isMultiTzRow = row.key === 'timeZone';
              return (
                <div className="will-indicator-row" key={row.key}>
                  <button
                    type="button"
                    title={
                      favorites.includes(row.key)
                        ? 'Remove from favorites'
                        : 'Add to favorites'
                    }
                    aria-label={`${row.name} · favorite`}
                    aria-pressed={favorites.includes(row.key)}
                    onClick={() =>
                      setFavorites((p) =>
                        p.includes(row.key)
                          ? p.filter((k) => k !== row.key)
                          : [...p, row.key],
                      )
                    }
                  >
                    <Star
                      size={15}
                      fill={favorites.includes(row.key) ? 'currentColor' : 'none'}
                    />
                  </button>

                  <button
                    type="button"
                    className="will-indicator-name"
                    onClick={() => handlePrimaryClick(row.key)}
                  >
                    <strong>
                      {row.name}
                      {isMultiTzRow && tzCount > 0 && (
                        <span className="ml-2 px-1.5 py-0.5 rounded bg-[#2563EB]/20 text-[#60A5FA] text-[10px] font-mono tabular-nums">
                          {tzCount} {tzCount === 1 ? 'instance' : 'instances'}
                        </span>
                      )}
                    </strong>
                    <small>{row.subtitle}</small>
                  </button>

                  <button
                    type="button"
                    aria-label={`Configure ${row.name}`}
                    title="Configure Inputs / Style / Visibility"
                    onClick={() => handleEditClick(row.key)}
                  >
                    <Settings size={15} />
                  </button>

                  {isMultiTzRow ? (
                    <button
                      type="button"
                      className="will-indicator-toggle"
                      onClick={() => addTimeZoneInstance(false)}
                    >
                      <Plus size={14} />
                      {tzCount > 0 ? 'New instance' : 'Add'}
                    </button>
                  ) : row.isInstance ? (
                    <button
                      type="button"
                      className="will-indicator-toggle is-active"
                      onClick={() => handlePrimaryClick(row.key)}
                    >
                      <Trash2 size={13} />
                      Remove
                    </button>
                  ) : (
                    <button
                      type="button"
                      className={`will-indicator-toggle ${active ? 'is-active' : ''}`}
                      aria-pressed={active}
                      onClick={() => handlePrimaryClick(row.key)}
                    >
                      {active ? (
                        <>
                          <Check size={14} />
                          Active
                        </>
                      ) : (
                        <>
                          <Plus size={14} />
                          Add
                        </>
                      )}
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>

        <footer>
          <button type="button" onClick={handleAddCustomEma}>
            <Plus size={15} /> New EMA
          </button>
          <button type="button" onClick={onClose}>
            Close
          </button>
        </footer>
      </motion.div>
    </div>
  );
};
