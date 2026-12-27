// Main standalone entry point
export {GogxTerminalStandalone} from './GogxTerminalStandalone';
export type {GogxTerminalStandaloneProps} from './GogxTerminalStandalone';

// Lote 5: Modals, icons & toolbars
export * from './TradingViewIcons';
export {WillIndicatorEditorModal} from './WillIndicatorEditorModal';
export type {EditableIndicatorKey} from './WillIndicatorEditorModal';
export {WillTradeSettingsModal} from './WillTradeSettingsModal';
export type {SettingsTabId} from './WillTradeSettingsModal';
export {WillAxisDesktopHeader, WillAxisMobileHeader} from './WillAxisLiveHeader';
export {WillFloatingBuySellWidget} from './WillFloatingBuySellWidget';
export {WillDraggableDrawingToolbar} from './WillDraggableDrawingToolbar';
export {WillDesktopLeftDrawingRail} from './WillDesktopLeftDrawingRail';
export {WillDesktopQuickToolsBar} from './WillDesktopQuickToolsBar';

// Lote 6: Chart, panels & main terminal
export {
  WillWatchlistPanel,
  WillOrderTicketAndDepthPanel,
} from './WillPrivateBankPanels';
export {
  MinimalAssetIcon,
  WillDesktopMinimalTerminal,
} from './WillDesktopMinimalTerminal';
export type {WillDesktopMinimalTerminalProps} from './WillDesktopMinimalTerminal';
export {WillMobilePrivateBankTerminal} from './WillMobilePrivateBankTerminal';
export type {
  MobilePrivateBankTab,
  WillMobilePrivateBankTerminalProps,
} from './WillMobilePrivateBankTerminal';
export {WillTradeChart} from './WillTradeChart';
export type {WillTradeChartProps} from './WillTradeChart';
export {WillTradeTerminal} from './WillTradeTerminal';

// Shared types
export * from './tradeTypes';
