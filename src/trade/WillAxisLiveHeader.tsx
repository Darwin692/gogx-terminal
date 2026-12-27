import {
  ArrowLeftRight,
  Bell,
  Calendar,
  ChevronDown,
  ChevronLeft,
  LayoutGrid,
  LogOut,
  Plus,
  Search,
  Settings,
  User,
  Wallet,
  Wifi,
} from 'lucide-react';
import React, {useMemo} from 'react';
import {WillLogo} from '../components/WillLogo';
import {
  TvAlertIcon,
  TvCameraIcon,
  TvCandlesIcon,
  TvFullscreenIcon,
  TvIndicatorsIcon,
  TvRedoIcon,
  TvReplayIcon,
  TvUndoIcon,
} from './TradingViewIcons';
import {
  ALL_TIMEFRAMES,
  formatUsdMoney,
  formatUsdSigned,
  type ChartAppearanceSettings,
  type WillTradeAccount,
  type WillTradeMarketItem,
  type WillTradePosition,
  type WillTradeTimeframe,
} from './tradeTypes';

import {
  computePositionBadgeInfo,
  DESKTOP_TIMEFRAME_STRIP,
  getPnlBadgeColorClass,
  mapTimeframeToStripLabel,
  type LivePositionBadgeInfo,
} from './axisHeaderLogic';

export {
  computePositionBadgeInfo,
  DESKTOP_TIMEFRAME_STRIP,
  getPnlBadgeColorClass,
  mapTimeframeToStripLabel,
  type LivePositionBadgeInfo,
};

interface WillAxisDesktopHeaderProps {
  user: {id: number; name: string; email: string} | null;
  userInitials: string;
  isDemo: boolean;
  activeAccount: WillTradeAccount | null;
  accounts: WillTradeAccount[];
  walletBalanceUsd: number;
  tradingBalanceUsd: number;
  positions: WillTradePosition[];
  todayRealizedPnl: number;
  totalUnrealizedPnl: number;
  activeMarket: WillTradeMarketItem;
  timeframe: WillTradeTimeframe;
  activeTfLabel: string;
  onSelectTfStrip: (tf: WillTradeTimeframe, label: string) => void;
  appearance: ChartAppearanceSettings;
  onCycleCandleStyle: () => void;
  activeAlertsCount: number;
  replayActive: boolean;
  canUndo: boolean;
  canRedo: boolean;
  workspaceView: 'chart' | 'calendar';
  accountMenuOpen: boolean;
  setAccountMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  profileMenuOpen: boolean;
  setProfileMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  tfMenuOpen: boolean;
  setTfMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  onBackToDashboard?: () => void;
  onSelectAccount?: (acct: WillTradeAccount) => void;
  onOpenSymbolPicker: () => void;
  onToggleIndicators: () => void;
  onOpenAlerts: () => void;
  onToggleReplay: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onToggleWorkspaceView: () => void;
  onOpenTemplates: () => void;
  onSnapshot: () => void;
  onToggleFullscreen: () => void;
  onOpenTransfer: () => void;
  onOpenSettings: () => void;
  onFocusPositions: () => void;
  onSwitchToRealLogin: () => void;
  onLogout: () => void;
}

export const WillAxisDesktopHeader: React.FC<WillAxisDesktopHeaderProps> =
  React.memo(
    ({
      user,
      userInitials,
      isDemo,
      activeAccount,
      accounts,
      walletBalanceUsd,
      tradingBalanceUsd,
      positions,
      todayRealizedPnl,
      totalUnrealizedPnl,
      activeMarket,
      timeframe,
      activeTfLabel,
      onSelectTfStrip,
      activeAlertsCount,
      replayActive,
      canUndo,
      canRedo,
      workspaceView,
      accountMenuOpen,
      setAccountMenuOpen,
      profileMenuOpen,
      setProfileMenuOpen,
      tfMenuOpen,
      setTfMenuOpen,
      onBackToDashboard,
      onSelectAccount,
      onOpenSymbolPicker,
      onCycleCandleStyle,
      onToggleIndicators,
      onOpenAlerts,
      onToggleReplay,
      onUndo,
      onRedo,
      onToggleWorkspaceView,
      onOpenTemplates,
      onSnapshot,
      onToggleFullscreen,
      onOpenTransfer,
      onOpenSettings,
      onFocusPositions,
      onSwitchToRealLogin,
      onLogout,
    }) => {
      const posBadge = useMemo(
        () => computePositionBadgeInfo(positions),
        [positions],
      );
      const equityUsd = tradingBalanceUsd + totalUnrealizedPnl;
      const isWill10x = activeAccount?.accountType === 'will10x';
      const accountTierLabel = isWill10x
        ? `GOGX $${Math.round((activeAccount?.initialBalanceUsd || tradingBalanceUsd) / 1000)}K`
        : isDemo
          ? 'DEMO'
          : 'STANDARD';
      const accountCodeShort = activeAccount?.accountCode || (isDemo ? 'DEMO-01' : 'REAL-01');
      const isConnected = activeMarket.marketOpen !== false;
      const rplTileClass = getPnlBadgeColorClass(todayRealizedPnl);
      const uplTileClass = getPnlBadgeColorClass(totalUnrealizedPnl);

      const formatMetricUsd = (val: number, signed = false) => {
        if (!signed || Math.abs(val) < 0.005) return formatUsdMoney(Math.abs(val) < 0.005 ? 0 : val);
        return formatUsdSigned(val);
      };

      return (
        <div
          data-testid="will-axis-desktop-headers"
          className="shrink-0 flex flex-col bg-[#111318] z-30 select-none text-[#F1F5F9]"
        >
          {/* =============================================================== */}
          {/* BARRA 1: OBSIDIAN TOP METRICS STRIP (Account | BAL | EQ | RP&L | UP&L) */}
          {/* =============================================================== */}
          <header
            data-testid="will-axis-topbar"
            className="will-axis-pro-header h-[46px] w-full bg-[#111318] border-b border-[#242832] px-2.5 flex items-center justify-between gap-2"
          >
            {/* LEFT: Back/Brand + Squared-Slightly-Rounded Account Box + BAL / EQ / RP&L / UP&L Tiles */}
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={onBackToDashboard ?? onToggleWorkspaceView}
                title={
                  onBackToDashboard
                    ? 'Back to GOGX Dashboard'
                    : 'GOGX Terminal'
                }
                className="h-[32px] px-2 rounded-[6px] bg-[#181B22] hover:bg-[#20242E] border border-[#2B303C] inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
              >
                <div className="w-[18px] h-[18px] flex items-center justify-center text-white">
                  <WillLogo size="sm" variant="bare" showWordmark={false} />
                </div>
                <span className="hidden 2xl:inline text-[11.5px] font-black tracking-[0.06em] text-white">
                  WILL<span className="text-[#3B82F6]">VESTIA</span>
                </span>
              </button>

              {/* Squared-Slightly-Rounded Account Selector Box */}
              <div className="relative shrink-0">
                <button
                  type="button"
                  data-testid="will-desktop-account-selector"
                  onClick={() => setAccountMenuOpen((v) => !v)}
                  className="h-[34px] max-w-[238px] px-3 rounded-[6px] bg-[#171A21] hover:bg-[#1D212A] border border-[#2E3440] text-[12px] font-bold inline-flex items-center justify-between gap-2 cursor-pointer transition-colors"
                  title="Switch active account"
                >
                  <span className="truncate tracking-tight flex items-center gap-1.5 font-mono">
                    <span
                      className={
                        isWill10x
                          ? 'text-[#F5C451] font-extrabold'
                          : isDemo
                            ? 'text-[#60A5FA] font-extrabold'
                            : 'text-[#38BDF8] font-extrabold'
                      }
                    >
                      {accountTierLabel}
                    </span>
                    <span className="text-white/30">|</span>
                    <span className="text-[#E2E8F0] font-semibold truncate">
                      {accountCodeShort}
                    </span>
                  </span>
                  <ChevronDown
                    className="w-3.5 h-3.5 text-[#94A3B8] shrink-0"
                    strokeWidth={1.8}
                  />
                </button>

                {accountMenuOpen && (
                  <div className="absolute left-0 top-full mt-1.5 w-76 rounded-[6px] bg-[#14171E] border border-[#2E3440] shadow-[0_18px_42px_rgba(0,0,0,0.65)] p-2 z-50 space-y-1.5 text-[#F1F5F9]">
                    <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-[#F5C451]">
                      GOGX Accounts ({accounts.length || 1})
                    </div>
                    {accounts.length > 0 ? (
                      <div className="max-h-60 overflow-y-auto space-y-1 pr-0.5">
                        {accounts.map((acct) => {
                          const isSelected = activeAccount?.id === acct.id;
                          return (
                            <button
                              key={acct.id}
                              type="button"
                              onClick={() => {
                                onSelectAccount?.(acct);
                                setAccountMenuOpen(false);
                              }}
                              className={`w-full text-left px-2.5 py-2 rounded-[6px] border transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                                isSelected
                                  ? 'bg-[#0C213D] border-[#3B82F6]/70 text-white'
                                  : 'bg-[#191D26] border-[#292E3A] text-[#CBD5E1] hover:border-[#475569]'
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span
                                    className={`text-[9.5px] font-bold uppercase px-1.5 py-0.5 rounded-[4px] ${
                                      acct.accountType === 'will10x'
                                        ? 'bg-[#F5C451]/15 text-[#F5C451]'
                                        : acct.accountType === 'demo'
                                          ? 'bg-[#3B82F6]/20 text-[#60A5FA]'
                                          : 'bg-[#16A37A]/20 text-[#34D399]'
                                    }`}
                                  >
                                    {acct.accountType === 'will10x'
                                      ? 'GOGX'
                                      : acct.accountType === 'demo'
                                        ? 'DEMO'
                                        : 'REAL'}
                                  </span>
                                  <span className="text-xs font-mono font-bold text-white truncate">
                                    {acct.accountCode}
                                  </span>
                                </div>
                                <div className="text-[10.5px] text-[#94A3B8] truncate mt-0.5">
                                  {acct.label}
                                </div>
                              </div>
                              <div className="text-right shrink-0">
                                <div className="text-xs font-mono font-bold text-white tabular-nums">
                                  {formatUsdMoney(acct.balanceUsd)}
                                </div>
                                {isSelected && (
                                  <div className="text-[9.5px] font-semibold text-[#60A5FA]">
                                    Active
                                  </div>
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="rounded-[6px] bg-[#191D26] border border-[#292E3A] p-2.5 text-xs space-y-1">
                        <div className="flex justify-between">
                          <span className="text-[#94A3B8]">Balance</span>
                          <span className="font-mono font-bold text-white tabular-nums">
                            {formatUsdMoney(tradingBalanceUsd)}
                          </span>
                        </div>
                      </div>
                    )}
                    <div className="pt-1 border-t border-[#262B36] space-y-1">
                      <button
                        type="button"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          onOpenTransfer();
                        }}
                        className="w-full text-left px-2.5 py-2 rounded-[6px] text-xs font-semibold text-[#60A5FA] hover:bg-white/[0.06] cursor-pointer flex items-center gap-2"
                      >
                        <ArrowLeftRight
                          className="w-3.5 h-3.5 text-[#60A5FA]"
                          strokeWidth={1.6}
                        />
                        <span>Deposit / Transfer Funds</span>
                      </button>
                      {isDemo && (
                        <button
                          type="button"
                          onClick={() => {
                            setAccountMenuOpen(false);
                            onSwitchToRealLogin();
                          }}
                          className="w-full text-left px-2.5 py-2 rounded-[6px] text-xs text-[#34D399] hover:bg-white/[0.06] cursor-pointer"
                        >
                          Switch to Live Account
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Squared-Slightly-Rounded Metric Blocks: BAL | EQ (or MLL) | RP&L | UP&L */}
              <div className="hidden lg:flex items-center gap-1.5 font-mono text-[12px] tabular-nums min-w-0">
                <div
                  data-testid="will-header-buying-power"
                  className="h-[34px] px-3 rounded-[6px] bg-[#1C1F26] border border-[#2D323E] inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <span className="text-[#CBD5E1] font-bold tracking-tight">BAL:</span>
                  <strong className="font-extrabold text-white">
                    {formatUsdMoney(tradingBalanceUsd)}
                  </strong>
                </div>

                <div
                  title={
                    isWill10x && activeAccount?.stopOutFloorUsd
                      ? `Stop-Out Floor GOGX: ${formatUsdMoney(activeAccount.stopOutFloorUsd)}`
                      : 'Equity total de la cuenta'
                  }
                  className="h-[34px] px-3 rounded-[6px] bg-[#1C1F26] border border-[#2D323E] inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <span className="text-[#CBD5E1] font-bold tracking-tight">
                    {isWill10x && activeAccount?.stopOutFloorUsd ? 'MLL:' : 'EQ:'}
                  </span>
                  <strong className="font-extrabold text-white">
                    {isWill10x && activeAccount?.stopOutFloorUsd
                      ? formatUsdMoney(activeAccount.stopOutFloorUsd)
                      : formatUsdMoney(equityUsd)}
                  </strong>
                </div>

                <div
                  data-testid="will-header-rpl"
                  className={`h-[34px] px-3 rounded-[6px] inline-flex items-center gap-1.5 whitespace-nowrap font-extrabold transition-colors ${rplTileClass}`}
                >
                  <span className="opacity-95">RP&amp;L:</span>
                  <span>{formatMetricUsd(todayRealizedPnl, true)}</span>
                </div>

                <button
                  type="button"
                  data-testid="will-header-net-pnl"
                  onClick={onFocusPositions}
                  className={`h-[34px] px-3 rounded-[6px] inline-flex items-center gap-1.5 whitespace-nowrap font-extrabold cursor-pointer transition-colors ${uplTileClass}`}
                  title="Ver posiciones abiertas (P&L no realizado)"
                >
                  <span className="opacity-95">UP&amp;L:</span>
                  <span>{formatMetricUsd(totalUnrealizedPnl, true)}</span>
                </button>
              </div>
            </div>

            {/* RIGHT: Refresh Rate: Fast + Position Badge + Fine Action Icons + Avatar */}
            <div className="flex items-center gap-1.5 shrink-0">
              <div className="hidden xl:inline-flex items-center gap-1.5 px-2 h-[32px] text-[10px] leading-tight text-[#94A3B8]">
                <div className="text-right font-sans">
                  <div className="text-[9.5px] text-[#94A3B8]">Refresh</div>
                  <div className="text-[10px] font-semibold text-[#CBD5E1]">
                    Rate: Fast
                  </div>
                </div>
                <Wifi
                  className={`w-4 h-4 shrink-0 ${
                    isConnected ? 'text-[#22C55E]' : 'text-[#EF4444]'
                  }`}
                  strokeWidth={2}
                />
              </div>

              <button
                type="button"
                data-testid="will-badge-position"
                onClick={onFocusPositions}
                title="Estado de posiciones abiertas"
                className="h-[32px] px-2.5 rounded-[6px] bg-[#1C212C] hover:bg-[#252B39] border border-[#303746] text-[#60A5FA] font-mono text-[11px] font-bold tabular-nums inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
              >
                <ArrowLeftRight className="w-3 h-3" strokeWidth={1.6} />
                <span className="uppercase">{posBadge.label}</span>
              </button>

              <div className="flex items-center gap-0.5 ml-0.5">
                <button
                  type="button"
                  onClick={onOpenSymbolPicker}
                  title="Search instrument"
                  className="w-[30px] h-[30px] rounded-[6px] text-[#94A3B8] hover:text-white hover:bg-white/[0.07] flex items-center justify-center cursor-pointer transition-colors"
                >
                  <Search className="w-[15px] h-[15px]" strokeWidth={1.6} />
                </button>

                <button
                  type="button"
                  onClick={onOpenAlerts}
                  title="Alerts & notifications"
                  className="relative w-[30px] h-[30px] rounded-[6px] text-[#94A3B8] hover:text-white hover:bg-white/[0.07] flex items-center justify-center cursor-pointer transition-colors"
                >
                  <Bell className="w-[15px] h-[15px]" strokeWidth={1.6} />
                  {activeAlertsCount > 0 && (
                    <span className="will-status-dot absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[#3B82F6]" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={onOpenSettings}
                  title="Chart preferences"
                  className="w-[30px] h-[30px] rounded-[6px] text-[#94A3B8] hover:text-white hover:bg-white/[0.07] flex items-center justify-center cursor-pointer transition-colors"
                >
                  <Settings className="w-[15px] h-[15px]" strokeWidth={1.6} />
                </button>

                {/* Squared-Slightly-Rounded Profile Avatar */}
                <div className="relative ml-1">
                  <button
                    type="button"
                    onClick={() => setProfileMenuOpen((v) => !v)}
                    title={user?.email || 'GOGX Profile'}
                    className="w-[30px] h-[30px] rounded-[6px] bg-[#1E2533] hover:bg-[#2563EB] border border-white/[0.14] text-[11px] font-bold text-white flex items-center justify-center cursor-pointer transition-colors"
                  >
                    {userInitials || 'DV'}
                  </button>

                  {profileMenuOpen && (
                    <div className="absolute right-0 top-full mt-1.5 w-60 rounded-[6px] bg-[#14171E] border border-[#2E3440] shadow-[0_18px_42px_rgba(0,0,0,0.65)] p-2 z-50 text-[#F1F5F9]">
                      <div className="px-2.5 py-2 border-b border-[#262B36] mb-1">
                        <div className="text-xs font-semibold text-white truncate">
                          {user?.name ||
                            (isDemo ? 'Demo Trader' : 'GOGX Client')}
                        </div>
                        <div className="text-[11px] text-[#94A3B8] truncate">
                          {user?.email ||
                            'Practice account with live market pricing'}
                        </div>
                      </div>
                      {onBackToDashboard && (
                        <button
                          type="button"
                          onClick={() => {
                            setProfileMenuOpen(false);
                            onBackToDashboard();
                          }}
                          className="w-full flex items-center gap-2 px-2.5 py-2 rounded-[6px] text-xs font-semibold text-[#60A5FA] hover:bg-white/[0.06] cursor-pointer"
                        >
                          <ChevronLeft
                            className="w-3.5 h-3.5"
                            strokeWidth={1.6}
                          />
                          <span>Back to Dashboard</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          onOpenTransfer();
                        }}
                        className="w-full flex items-center gap-2 px-2.5 py-2 rounded-[6px] text-xs text-[#CBD5E1] hover:bg-white/[0.06] cursor-pointer"
                      >
                        <Wallet
                          className="w-3.5 h-3.5 text-[#16A37A]"
                          strokeWidth={1.6}
                        />
                        <span>
                          Investment Wallet: {formatUsdMoney(walletBalanceUsd)}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          onToggleWorkspaceView();
                        }}
                        className="w-full flex items-center gap-2 px-2.5 py-2 rounded-[6px] text-xs text-[#CBD5E1] hover:bg-white/[0.06] cursor-pointer"
                      >
                        <Calendar
                          className="w-3.5 h-3.5 text-[#60A5FA]"
                          strokeWidth={1.6}
                        />
                        <span>
                          {workspaceView === 'calendar'
                            ? 'Back to Chart'
                            : 'P&L Calendar'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          onOpenSettings();
                        }}
                        className="w-full flex items-center gap-2 px-2.5 py-2 rounded-[6px] text-xs text-[#CBD5E1] hover:bg-white/[0.06] cursor-pointer"
                      >
                        <Settings className="w-3.5 h-3.5" strokeWidth={1.6} />
                        <span>Chart Preferences</span>
                      </button>
                      {isDemo && (
                        <button
                          type="button"
                          onClick={() => {
                            setProfileMenuOpen(false);
                            onSwitchToRealLogin();
                          }}
                          className="w-full flex items-center gap-2 px-2.5 py-2 rounded-[6px] text-xs text-[#34D399] hover:bg-white/[0.06] cursor-pointer"
                        >
                          <User className="w-3.5 h-3.5" strokeWidth={1.6} />
                          <span>Sign In to Live Account</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          onLogout();
                        }}
                        className="w-full flex items-center gap-2 px-2.5 py-2 rounded-[6px] text-xs text-[#F87171] hover:bg-[#EF4444]/10 cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" strokeWidth={1.6} />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </header>

          {/* =============================================================== */}
          {/* BARRA 2: WORKSPACE TAB STRIP (Chart active white underline)     */}
          {/* =============================================================== */}
          <div className="h-[30px] w-full bg-[#16181E] border-b border-[#242832] px-3 flex items-center justify-between gap-2 text-[12px]">
            <div className="flex items-center gap-4 h-full">
              <button
                type="button"
                onClick={() => {
                  if (workspaceView !== 'chart') onToggleWorkspaceView();
                }}
                className={`h-full px-1 inline-flex items-center gap-2 border-b-2 font-semibold transition-colors cursor-pointer ${
                  workspaceView === 'chart'
                    ? 'border-white text-white'
                    : 'border-transparent text-[#8B94A6] hover:text-white'
                }`}
              >
                <span>Chart</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (workspaceView !== 'calendar') onToggleWorkspaceView();
                }}
                className={`h-full px-1 inline-flex items-center gap-1.5 border-b-2 font-medium transition-colors cursor-pointer ${
                  workspaceView === 'calendar'
                    ? 'border-white text-white'
                    : 'border-transparent text-[#8B94A6] hover:text-white'
                }`}
              >
                <span>P&amp;L Calendar</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onOpenSymbolPicker}
                title="Switch or search instrument"
                className="w-[20px] h-[20px] rounded-[4px] bg-[#E2E8F0] hover:bg-white text-[#0F1116] flex items-center justify-center cursor-pointer transition-colors"
              >
                <Plus className="w-3.5 h-3.5" strokeWidth={2.4} />
              </button>
              <button
                type="button"
                onClick={onToggleFullscreen}
                title="Fullscreen"
                className="w-[20px] h-[20px] rounded-[4px] border border-[#475569] hover:border-white text-[#94A3B8] hover:text-white flex items-center justify-center cursor-pointer transition-colors"
              >
                <TvFullscreenIcon className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* =============================================================== */}
          {/* BAR 3: OBSIDIAN CHART TOOLBAR                                   */}
          {/* =============================================================== */}
          <div
            data-testid="will-axis-chart-toolbar"
            className="h-[36px] w-full bg-[#111318] border-b border-[#232732] px-3 flex items-center justify-between gap-2 text-[11.5px]"
          >
            {/* Left/Center Tools */}
            <div className="flex items-center gap-1 min-w-0 overflow-x-auto will-axis-square-scroll">
              <button
                type="button"
                onClick={onOpenSymbolPicker}
                title="Switch pair / instrument"
                className="h-[26px] px-2 rounded-[6px] hover:bg-white/[0.06] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
              >
                <Search className="w-3.5 h-3.5 text-[#CBD5E1]" strokeWidth={1.8} />
                <span>{activeMarket.pair}</span>
              </button>

              <button
                type="button"
                onClick={onOpenSymbolPicker}
                title="Add or search instrument"
                className="w-[22px] h-[22px] rounded-[5px] border border-[#3B4252] hover:border-white text-[#94A3B8] hover:text-white flex items-center justify-center cursor-pointer shrink-0 transition-colors"
              >
                <Plus className="w-3 h-3" strokeWidth={1.8} />
              </button>

              <div className="h-4 w-px bg-[#2A2F3B] mx-1.5 shrink-0" />

              {/* Direct Timeframe Strip */}
              <div className="relative flex items-center gap-0.5 shrink-0">
                {DESKTOP_TIMEFRAME_STRIP.map((item) => {
                  const isActive = activeTfLabel === item.label;
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => onSelectTfStrip(item.tf, item.label)}
                      className={`h-[24px] px-1.5 rounded-[5px] font-mono text-[11.5px] tabular-nums cursor-pointer transition-colors shrink-0 ${
                        isActive
                          ? 'bg-[#E5A952]/15 text-[#E5A952] font-bold'
                          : 'text-[#CBD5E1] hover:text-white hover:bg-white/[0.06]'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setTfMenuOpen((v) => !v)}
                  aria-label="More timeframes"
                  className="w-5 h-[24px] rounded-[5px] text-[#94A3B8] hover:text-white hover:bg-white/[0.06] flex items-center justify-center cursor-pointer shrink-0"
                >
                  <ChevronDown className="w-3 h-3" strokeWidth={1.6} />
                </button>

                {tfMenuOpen && (
                  <div className="absolute left-0 top-full mt-1.5 w-48 rounded-[6px] bg-[#161922] border border-[#2E3440] shadow-[0_14px_34px_rgba(0,0,0,0.65)] p-2 z-50">
                    <div className="grid grid-cols-3 gap-1">
                      {ALL_TIMEFRAMES.map((tfItem) => (
                        <button
                          key={tfItem.id}
                          type="button"
                          onClick={() => {
                            onSelectTfStrip(
                              tfItem.id,
                              mapTimeframeToStripLabel(tfItem.id),
                            );
                            setTfMenuOpen(false);
                          }}
                          className={`px-2 py-1 rounded-[5px] text-[11px] font-mono tabular-nums cursor-pointer ${
                            timeframe === tfItem.id
                              ? 'bg-[#E5A952] text-[#0B0D12] font-bold'
                              : 'text-[#CBD5E1] hover:bg-white/[0.08]'
                          }`}
                        >
                          {tfItem.id}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="h-4 w-px bg-[#2A2F3B] mx-1.5 shrink-0" />

              {/* Candle Style */}
              <button
                type="button"
                onClick={onCycleCandleStyle}
                title="Switch chart style"
                className="w-[26px] h-[26px] rounded-[6px] hover:bg-white/[0.07] text-[#E5A952] flex items-center justify-center cursor-pointer shrink-0 transition-colors"
              >
                <TvCandlesIcon className="w-[15px] h-[15px]" />
              </button>

              <div className="h-4 w-px bg-[#2A2F3B] mx-1 shrink-0" />

              {/* fx Indicators */}
              <button
                type="button"
                onClick={onToggleIndicators}
                className="h-[26px] px-2 rounded-[6px] hover:bg-white/[0.07] text-[#E2E8F0] hover:text-white inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
              >
                <TvIndicatorsIcon className="w-[15px] h-[15px] text-[#E2E8F0]" />
                <span className="font-medium">Indicators</span>
              </button>

              {/* Alerts */}
              <button
                type="button"
                onClick={onOpenAlerts}
                className="h-[26px] px-2 rounded-[6px] hover:bg-white/[0.07] text-[#CBD5E1] hover:text-white inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
              >
                <TvAlertIcon className="w-[15px] h-[15px]" />
                <span className="font-medium">Alerts</span>
                {activeAlertsCount > 0 && (
                  <span className="px-1.5 rounded-[4px] bg-[#2563EB] text-white text-[9.5px] font-mono font-bold tabular-nums">
                    {activeAlertsCount}
                  </span>
                )}
              </button>

              {/* Replay */}
              <button
                type="button"
                onClick={onToggleReplay}
                className={`h-[26px] px-2 rounded-[6px] inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors ${
                  replayActive
                    ? 'bg-[#2563EB]/20 text-[#60A5FA] font-semibold'
                    : 'hover:bg-white/[0.07] text-[#CBD5E1] hover:text-white'
                }`}
              >
                <TvReplayIcon className="w-[15px] h-[15px]" />
                <span className="font-medium">Replay</span>
              </button>

              <div className="h-4 w-px bg-[#2A2F3B] mx-1 shrink-0" />

              {/* Preferences */}
              <button
                type="button"
                onClick={onOpenSettings}
                className="h-[26px] px-2 rounded-[6px] hover:bg-white/[0.07] text-[#CBD5E1] hover:text-white inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
              >
                <Settings className="w-3.5 h-3.5" strokeWidth={1.6} />
                <span className="font-medium">Preferences</span>
              </button>

              <div className="h-4 w-px bg-[#2A2F3B] mx-1 shrink-0" />

              {/* Undo / Redo */}
              <button
                type="button"
                disabled={!canUndo}
                onClick={onUndo}
                title="Undo drawing"
                className="w-[26px] h-[26px] rounded-[6px] hover:bg-white/[0.07] text-[#94A3B8] hover:text-white disabled:opacity-30 flex items-center justify-center cursor-pointer shrink-0"
              >
                <TvUndoIcon className="w-[15px] h-[15px]" />
              </button>
              <button
                type="button"
                disabled={!canRedo}
                onClick={onRedo}
                title="Redo drawing"
                className="w-[26px] h-[26px] rounded-[6px] hover:bg-white/[0.07] text-[#94A3B8] hover:text-white disabled:opacity-30 flex items-center justify-center cursor-pointer shrink-0"
              >
                <TvRedoIcon className="w-[15px] h-[15px]" />
              </button>
            </div>

            {/* Right Toolbar Actions: default ⌄ | Camera | Funds | Dashboard */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={onOpenTemplates}
                title="Saved layout templates"
                className="h-[26px] px-2 rounded-[6px] hover:bg-white/[0.07] text-[#CBD5E1] hover:text-white inline-flex items-center gap-1 text-[11px] font-medium cursor-pointer transition-colors"
              >
                <LayoutGrid
                  className="w-3.5 h-3.5 text-[#94A3B8]"
                  strokeWidth={1.6}
                />
                <span>default</span>
                <ChevronDown
                  className="w-3 h-3 text-[#94A3B8]"
                  strokeWidth={1.6}
                />
              </button>

              <button
                type="button"
                onClick={onSnapshot}
                title="Capture chart (PNG)"
                className="w-[26px] h-[26px] rounded-[6px] hover:bg-white/[0.07] text-[#94A3B8] hover:text-white flex items-center justify-center cursor-pointer transition-colors"
              >
                <TvCameraIcon className="w-[15px] h-[15px]" />
              </button>

              <button
                type="button"
                onClick={onOpenTransfer}
                title="Deposit / Transfer funds"
                className="h-[26px] px-2.5 rounded-[6px] bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[11px] font-semibold cursor-pointer transition-colors"
              >
                Funds
              </button>

              {onBackToDashboard && (
                <button
                  type="button"
                  onClick={onBackToDashboard}
                  title="Back to GOGX Dashboard"
                  className="h-[26px] px-2.5 rounded-[6px] bg-[#1C2029] hover:bg-[#262B37] border border-[#2F3543] text-[#E2E8F0] text-[11px] font-semibold cursor-pointer transition-colors"
                >
                  Dashboard
                </button>
              )}
            </div>
          </div>
        </div>
      );
    },
  );

interface WillAxisMobileHeaderProps {
  isDemo: boolean;
  activeAccount: WillTradeAccount | null;
  accounts: WillTradeAccount[];
  tradingBalanceUsd: number;
  positions: WillTradePosition[];
  todayRealizedPnl: number;
  totalUnrealizedPnl: number;
  accountMenuOpen: boolean;
  setAccountMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  onBackToDashboard?: () => void;
  onSelectAccount?: (acct: WillTradeAccount) => void;
  onOpenTransfer: () => void;
  onFocusPositions: () => void;
}

export const WillAxisMobileHeader: React.FC<WillAxisMobileHeaderProps> =
  React.memo(
    ({
      isDemo,
      activeAccount,
      accounts,
      tradingBalanceUsd,
      positions,
      todayRealizedPnl,
      totalUnrealizedPnl,
      accountMenuOpen,
      setAccountMenuOpen,
      onBackToDashboard,
      onSelectAccount,
      onOpenTransfer,
      onFocusPositions,
    }) => {
      const posBadge = useMemo(
        () => computePositionBadgeInfo(positions),
        [positions],
      );
      const rplClass = getPnlBadgeColorClass(todayRealizedPnl);
      const uplClass = getPnlBadgeColorClass(totalUnrealizedPnl);

      const compactUsd = (val: number) => {
        const sign = val > 0.005 ? '+' : val < -0.005 ? '-' : '';
        const abs = Math.abs(val);
        if (abs >= 1000) {
          return `${sign}$${abs.toLocaleString('en-US', {
            minimumFractionDigits: 0,
            maximumFractionDigits: 0,
          })}`;
        }
        return `${sign}$${abs.toFixed(2)}`;
      };

      return (
        <header
          data-testid="will-mobile-topbar"
          className="h-[40px] shrink-0 w-full px-1.5 bg-[#090C11] border-b border-white/[0.1] flex items-center justify-between gap-1 text-[9.5px] font-mono tabular-nums z-30"
        >
          {/* Left: Square < Back Button + Compact Account Selector */}
          <div className="flex items-center gap-1 min-w-0 flex-1">
            {onBackToDashboard && (
              <button
                type="button"
                onClick={onBackToDashboard}
                aria-label="Back to Dashboard"
                className="w-[26px] h-[26px] bg-[#12161F] border border-white/[0.14] flex items-center justify-center text-white cursor-pointer shrink-0"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
            )}

            <div className="relative min-w-0 flex-1 max-w-[166px]">
              <button
                type="button"
                onClick={() =>
                  accounts.length > 0
                    ? setAccountMenuOpen((v) => !v)
                    : onOpenTransfer()
                }
                className="w-full h-[26px] inline-flex items-center justify-between gap-0.5 px-1.5 bg-[#10141D] border border-white/[0.16] text-[9px] font-semibold text-white cursor-pointer"
              >
                <span className="truncate">
                  <span className="text-[#CBD5E1]">
                    {activeAccount
                      ? activeAccount.accountCode
                      : isDemo
                        ? 'DEMO'
                        : 'LIVE'}
                  </span>
                  <span className="text-white/35 mx-0.5">|</span>
                  <span className="text-white font-bold">
                    {formatUsdMoney(tradingBalanceUsd)}
                  </span>
                </span>
                <ChevronDown className="w-2.5 h-2.5 text-[#8A94A6] shrink-0" />
              </button>

              {accountMenuOpen && (
                <div className="will-square-box absolute left-0 top-full mt-1 w-64 bg-[#0B0F17] border border-white/[0.16] shadow-2xl p-2 z-50 space-y-1 font-sans">
                  <div className="px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#60A5FA]">
                    Your Accounts ({accounts.length})
                  </div>
                  <div className="max-h-52 overflow-y-auto space-y-1">
                    {accounts.map((acct) => {
                      const isSelected = activeAccount?.id === acct.id;
                      return (
                        <button
                          key={acct.id}
                          type="button"
                          onClick={() => {
                            onSelectAccount?.(acct);
                            setAccountMenuOpen(false);
                          }}
                          className={`w-full text-left px-2 py-1.5 border flex items-center justify-between gap-2 cursor-pointer ${
                            isSelected
                              ? 'bg-[#1D4ED8]/25 border-[#3B82F6] text-white'
                              : 'bg-[#12161F] border-white/[0.08] text-[#D0D5DD]'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-[11px] font-mono font-bold text-white truncate">
                              {acct.accountCode}
                            </div>
                            <div className="text-[9.5px] text-[#8E95A2] truncate">
                              {acct.label}
                            </div>
                          </div>
                          <div className="text-[11px] font-mono font-bold text-[#93C5FD] shrink-0">
                            {formatUsdMoney(acct.balanceUsd)}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setAccountMenuOpen(false);
                      onOpenTransfer();
                    }}
                    className="w-full py-1.5 bg-[#2563EB] text-white text-[11px] font-bold cursor-pointer mt-1"
                  >
                    Transfer Funds (0%)
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Right: 3 Solid Square Badges (Blue Position | Red/Green RP&L | Green/Red UP&L) */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              data-testid="will-mobile-badge-position"
              onClick={onFocusPositions}
              className="h-[26px] px-1.5 bg-[#2563EB] text-white font-bold text-[9px] inline-flex items-center gap-0.5 whitespace-nowrap cursor-pointer shrink-0"
            >
              <span>{posBadge.label}</span>
            </button>

            <div
              data-testid="will-mobile-badge-rpl"
              className={`will-square-box h-[26px] px-1.5 font-bold text-[9px] inline-flex items-center whitespace-nowrap shrink-0 ${rplClass}`}
            >
              RP&amp;L:{compactUsd(todayRealizedPnl)}
            </div>

            <button
              type="button"
              data-testid="will-mobile-badge-upl"
              onClick={onFocusPositions}
              className={`h-[26px] px-1.5 font-bold text-[9px] inline-flex items-center gap-0.5 whitespace-nowrap cursor-pointer shrink-0 ${uplClass}`}
            >
              <span>UP&amp;L:{compactUsd(totalUnrealizedPnl)}</span>
            </button>
          </div>
        </header>
      );
    },
  );
