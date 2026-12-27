# GOGX Trading Terminal

Standalone, self-contained **GOGX Trading Terminal** extracted for React + TypeScript + Vite + Tailwind CSS, ready to sync directly via GitHub into **GOC Funding** / **Google AI Studio**.

## Quick Start
```bash
npm install
npm run dev
```

## Build & Typecheck
```bash
npx tsc --noEmit && npm run build
```

## Main Entry Component
Import `GogxTerminalStandalone` (or any individual terminal module) from `src/trade`:

```tsx
import {GogxTerminalStandalone} from './trade';
```

## Verified Lote 5–6 Modules (`src/trade/`)
All 13 remaining terminal modules are included, standalone (zero Will Wallet dependencies), and verified with `tsc --noEmit && vite build`:

- **Modales, iconos y barras (8):**
  - `TradingViewIcons.tsx`
  - `WillIndicatorEditorModal.tsx`
  - `WillTradeSettingsModal.tsx`
  - `WillAxisLiveHeader.tsx`
  - `WillFloatingBuySellWidget.tsx`
  - `WillDraggableDrawingToolbar.tsx`
  - `WillDesktopLeftDrawingRail.tsx`
  - `WillDesktopQuickToolsBar.tsx`
- **Gráfico, paneles y terminal principal (5):**
  - `WillPrivateBankPanels.tsx`
  - `WillDesktopMinimalTerminal.tsx`
  - `WillMobilePrivateBankTerminal.tsx`
  - `WillTradeChart.tsx`
  - `WillTradeTerminal.tsx`
