import React, {useEffect, useMemo} from 'react';
import {motion} from 'motion/react';
import {WILL_MODAL_OVERSHOOT_VARIANTS} from '../lib/willMotion';
import type {WillTradeMarketItem, WillTradeTimeframe} from './tradeTypes';
import {resolveInternalFeedRoute} from './marketHours';

const TV_INTERVALS: Record<WillTradeTimeframe,string> = {
  '1m':'1','2m':'2','3m':'3','5m':'5','15m':'15','30m':'30','1H':'60','2H':'120',
  '4H':'240','6H':'360','12H':'720','1D':'D','1W':'W'
};
export const WillTradingViewAnalysis: React.FC<{
  market: WillTradeMarketItem; timeframe: WillTradeTimeframe; onClose: () => void;
}> = ({market,timeframe,onClose}) => {
  const symbol = market.symbol.toUpperCase() === 'SVRA'
    ? ''
    : resolveInternalFeedRoute(market.symbol, market.category).internalFeedSymbol;
  // Use the hosted frame that TradingView's official widget generates, avoiding
  // a nested opaque-origin srcDoc sandbox (which prevents the chart rendering).
  // The remote frame is cross-origin from WILL and receives only public symbols.
  const widgetUrl = useMemo(() => {
    if (!symbol) return '';
    const config = {
      autosize:true, symbol, interval:TV_INTERVALS[timeframe] || '15',
      timezone:'Etc/UTC', theme:'dark', style:'1', locale:'en',
      allow_symbol_change:false, hide_side_toolbar:false,
      support_host:'https://www.tradingview.com', width:'100%', height:'100%',
      utm_source:'gogx.io', utm_medium:'widget_new', utm_campaign:'advanced-chart'
    };
    return 'https://www.tradingview-widget.com/embed-widget/advanced-chart/?locale=en#' +
      encodeURIComponent(JSON.stringify(config));
  },[symbol,timeframe]);
  useEffect(() => {
    const listener = (e: KeyboardEvent) => {if (e.key==='Escape') onClose();};
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown',listener);
  },[onClose]);
  return <div className="will-tv-analysis-overlay" role="dialog" aria-modal="true" aria-label="Official TradingView Analysis">
    <motion.div className="will-tv-analysis-frame" variants={WILL_MODAL_OVERSHOOT_VARIANTS} initial="hidden" animate="visible">
      <div className="will-tv-analysis-head">
        <div><strong>TradingView · Analysis</strong><p>External source, technical analysis only. Return to WILL to trade with your account and protections.</p></div>
        <button type="button" onClick={onClose} autoFocus>Close analysis ×</button>
      </div>
      {symbol ? <>
        <iframe title={'TradingView ' + symbol} src={widgetUrl}
          sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox" referrerPolicy="no-referrer"/>
        <div className="will-tv-analysis-head" style={{padding:'6px 14px',justifyContent:'center'}}>
          <a href={'https://www.tradingview.com/chart/?symbol=' + encodeURIComponent(symbol)}
            target="_blank" rel="noopener noreferrer" style={{fontSize:11,color:'#93c5fd'}}>TradingView Chart · Open external analysis if the viewer does not load</a>
        </div>
      </> :
        <div className="will-flow-empty"><strong>Instrument unavailable in this integration</strong><span>The WILL live trading chart remains available with native market data.</span></div>}
    </motion.div>
  </div>
};
