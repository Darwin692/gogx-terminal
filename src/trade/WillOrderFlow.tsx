import React, {useEffect, useRef, useState} from 'react';
import type {WillTradeMarketItem} from './tradeTypes';

// Read-only public market data. Never forward WILL account, orders or credentials.
// A reference instrument is independent of the active WILL trading instrument.
const USD_MARKETS = ['BTC','ETH','SOL','XRP','DOGE','ADA','AVAX','LINK','LTC'] as const;
const BINANCE_MARKETS = new Set(['BNB','TRX','SUI','TON','SHIB','PEPE','WIF','BONK','FLOKI','TRUMP']);
type Provider = 'Coinbase Exchange' | 'Binance Spot';
type Level = {price: number; quantity: number};
type Print = Level & {id: number; time: number; side: 'buy' | 'sell'};
type FlowStatus = 'connecting' | 'live' | 'snapshot' | 'offline' | 'paused';
interface FlowState {
  symbol: string;
  provider: Provider;
  reference: boolean;
  status: FlowStatus;
  bids: Level[];
  asks: Level[];
  trades: Print[];
  updatedAt: number;
}
const parseLevels = (rows: unknown, descending: boolean): Level[] => Array.isArray(rows)
  ? rows.filter(Array.isArray).map(r=>({price:Number(r[0]),quantity:Number(r[1])}))
    .filter(r=>Number.isFinite(r.price)&&r.price>0&&Number.isFinite(r.quantity)&&r.quantity>0)
    .sort((a,b)=>descending?b.price-a.price:a.price-b.price).slice(0,20):[];
const blank = (symbol:string,provider:Provider,reference:boolean,status:FlowStatus):FlowState =>
  ({symbol,provider,reference,status,bids:[],asks:[],trades:[],updatedAt:0});
const validPrint = (p:Print) => [p.id,p.price,p.quantity,p.time].every(Number.isFinite)&&p.price>0&&p.quantity>0;
const mergeTrades = (existing:Print[],incoming:Print[]) => {
  const unique = new Map<number,Print>();
  for(const t of [...existing,...incoming]) if(validPrint(t)) unique.set(t.id,t);
  return Array.from(unique.values()).sort((a,b)=>b.time-a.time||b.id-a.id).slice(0,60);
};

export function useWillOrderFlow(market:WillTradeMarketItem,enabled:boolean,referenceBase:string='BTC') {
  const base=market.symbol.toUpperCase();
  const directUsd=market.category==='crypto'&&USD_MARKETS.some(s=>s===base);
  const directUsdt=market.category==='crypto'&&BINANCE_MARKETS.has(base);
  const reference=!directUsd&&!directUsdt;
  const provider:Provider=directUsdt?'Binance Spot':'Coinbase Exchange';
  const symbol=directUsdt?base+'/USDT':(directUsd?base:USD_MARKETS.find(s=>s===referenceBase)||'BTC')+'/USD';
  const [flow,setFlow]=useState<FlowState>(()=>blank(symbol,provider,reference,'connecting'));
  useEffect(()=>{
    const empty=(status:FlowStatus)=>blank(symbol,provider,reference,status);
    if(!enabled){setFlow(empty('paused'));return;}
    let stopped=false, dirty=true, delay=1500;
    let data=empty('connecting'), ws:WebSocket|null=null, timer:ReturnType<typeof setTimeout>|undefined;
    let pollTimer:ReturnType<typeof setTimeout>|undefined, abort:AbortController|undefined;
    let newestBook=0, socketStarted=0, polling=false, hadSnapshot=false;
    const bids = new Map<number,number>(), asks = new Map<number,number>();
    const pair=symbol.replace('/','-'), binancePair=symbol.replace('/','').toLowerCase();
    const clearBook=(status:FlowStatus)=>{data=empty(status);newestBook=0;dirty=true;};
    const publishBook=(b:Level[],a:Level[],status:'live'|'snapshot')=>{
      if(!b.length||!a.length||b[0].price>=a[0].price)return;
      newestBook=Date.now();data={...data,bids:b,asks:a,status,updatedAt:newestBook};dirty=true;
    };
    const updateMap=(map:Map<number,number>,price:unknown,qty:unknown)=>{
      const p=Number(price),q=Number(qty);
      if(!Number.isFinite(p)||p<=0||!Number.isFinite(q)||q<0)return;
      if(q===0)map.delete(p);else map.set(p,q);
    };
    const top=(m:Map<number,number>,desc:boolean)=>Array.from(m,([price,quantity])=>({price,quantity}))
      .sort((a,b)=>desc?b.price-a.price:a.price-b.price).slice(0,20);
    const addPrints=(prints:Print[])=>{data={...data,trades:mergeTrades(data.trades,prints)};dirty=true;};
    // REST snapshots are explicitly distinguished from a streaming connection.
    const poll=async()=>{
      if(stopped||!polling||provider!=='Coinbase Exchange')return;
      abort=new AbortController();
      const controller=abort;
      const timeout=setTimeout(()=>controller.abort(),5000);
      try{
        const root='https://api.exchange.coinbase.com/products/'+pair;
        const res=await Promise.all([fetch(root+'/book?level=2',{signal:controller.signal,credentials:'omit',cache:'no-store'}),
          fetch(root+'/trades?limit=50',{signal:controller.signal,credentials:'omit',cache:'no-store'})]);
        if(!res[0].ok)throw Error('book');
        const book=await res[0].json();
        const trades=res[1].ok?await res[1].json():[];
        if(stopped||!polling||controller.signal.aborted)return;
        publishBook(parseLevels(book.bids,true),parseLevels(book.asks,false),'snapshot');
        // Exchange trade side is maker side, so invert for aggressor display.
        if(Array.isArray(trades))addPrints(trades.filter(t=>t.side==='buy'||t.side==='sell').map(t=>({
          id:Number(t.trade_id),price:Number(t.price),quantity:Number(t.size),time:Date.parse(t.time),side:t.side==='buy'?'sell':'buy'
        })));
      }catch{if(!stopped&&polling&&(!newestBook||Date.now()-newestBook>12000))clearBook('offline');}
      finally{clearTimeout(timeout);if(!stopped&&polling)pollTimer=setTimeout(poll,3500);}
    };
    const startPoll=()=>{
      if(!polling&&provider==='Coinbase Exchange'){polling=true;void poll();}
    };
    const stopPoll=()=>{polling=false;abort?.abort();if(pollTimer)clearTimeout(pollTimer);};
    const retry=()=>{if(stopped)return;startPoll();timer=setTimeout(connect,delay);delay=Math.min(delay*2,30000);};
    function connect(){
      if(stopped)return;
      socketStarted=Date.now();hadSnapshot=false;bids.clear();asks.clear();
      if(!newestBook){data=empty('connecting');dirty=true;}
      try{
        const s=new WebSocket(provider==='Coinbase Exchange'?'wss://ws-feed.exchange.coinbase.com':
          'wss://stream.binance.com:443/stream?streams='+binancePair+'@depth20@100ms/'+binancePair+'@trade');
        ws=s;
        s.onopen=()=>{
          if(stopped||ws!==s)return;
          if(provider==='Coinbase Exchange')s.send(JSON.stringify({type:'subscribe',product_ids:[pair],channels:['level2_batch','matches','heartbeat']}));
        };
        s.onmessage=event=>{
          if(stopped||ws!==s||typeof event.data!=='string')return;
          try{
            const f=JSON.parse(event.data);
            if(provider==='Coinbase Exchange'){
              if(f.type==='error'){s.close();return;}
              if(f.product_id!==pair)return;
              if(f.type==='snapshot'){
                bids.clear();asks.clear();
                if(!Array.isArray(f.bids)||!Array.isArray(f.asks))return;
                for(const row of f.bids)if(Array.isArray(row))updateMap(bids,row[0],row[1]);
                for(const row of f.asks)if(Array.isArray(row))updateMap(asks,row[0],row[1]);
                hadSnapshot=true;
              }else if(f.type==='l2update'&&hadSnapshot&&Array.isArray(f.changes)){
                for(const row of f.changes)if(Array.isArray(row)&&(row[0]==='buy'||row[0]==='sell'))updateMap(row[0]==='buy'?bids:asks,row[1],row[2]);
              }else if((f.type==='match'||f.type==='last_match')&&(f.side==='buy'||f.side==='sell')){
                addPrints([{id:Number(f.trade_id),price:Number(f.price),quantity:Number(f.size),time:Date.parse(f.time),side:f.side==='buy'?'sell':'buy'}]);return;
              }else return;
              if(hadSnapshot){const b=top(bids,true),a=top(asks,false);
                if(!b.length||!a.length||b[0].price>=a[0].price){s.close();return;}
                stopPoll();delay=1500;publishBook(b,a,'live');}
            }else{
              const d=f?.data;
              if(f.stream===binancePair+'@depth20@100ms'){
                const b=parseLevels(d?.bids,true),a=parseLevels(d?.asks,false);
                if(b.length&&a.length&&b[0].price<a[0].price){delay=1500;publishBook(b,a,'live');}
              }else if(f.stream===binancePair+'@trade'&&d?.s===binancePair.toUpperCase()){
                addPrints([{id:Number(d.t),price:Number(d.p),quantity:Number(d.q),time:Number(d.T),side:d.m?'sell':'buy'}]);
              }
            }
          }catch{/* Ignore malformed messages. No generated levels. */}
        };
        s.onerror=()=>{if(ws===s)s.close();};
        s.onclose=()=>{if(stopped||ws!==s)return;ws=null;clearBook('offline');retry();};
      }catch{clearBook('offline');retry();}
    }
    connect();
    const refresh=setInterval(()=>{
      if(stopped)return;
      if(ws&&((!hadSnapshot&&provider==='Coinbase Exchange'&&Date.now()-socketStarted>7000)||
        (data.status==='live'&&Date.now()-newestBook>10000)||
        (provider==='Binance Spot'&&!newestBook&&Date.now()-socketStarted>7000))){
        ws.close();
      }
      if(newestBook&&Date.now()-newestBook>12000)clearBook('offline');
      if(dirty){dirty=false;setFlow(data);}
    },300);
    return()=>{stopped=true;clearInterval(refresh);if(timer)clearTimeout(timer);stopPoll();if(ws){ws.onclose=null;ws.close();}};
  },[symbol,provider,reference,enabled]);
  return enabled&&flow.symbol===symbol&&flow.provider===provider&&flow.reference===reference?flow:blank(symbol,provider,reference,enabled?'connecting':'paused');
}
const amount=(v:number)=>v.toLocaleString('en-US',{maximumFractionDigits:8});
const current=(flow:FlowState)=>flow.status==='live'||flow.status==='snapshot';
const Status:React.FC<{flow:FlowState}>=({flow})=><span className={'will-flow-status '+(current(flow)?'is-live':'')}>
  {flow.status==='live'?'Live':flow.status==='snapshot'?'Snapshot · 3.5s':flow.status==='connecting'?'Connecting':flow.status==='paused'?'Paused':'Offline'}
</span>;
const Empty:React.FC<{flow:FlowState;kind:string}>=({flow,kind})=><div className="will-flow-empty">
  <strong>{flow.status==='connecting'?'Connecting to market':flow.status==='paused'?'Market feed paused':'Waiting for live data'}</strong>
  <span>Only live {kind} from GOGX Market Feed will be displayed.</span>
</div>;
export const WillMarketDepth:React.FC<{flow:FlowState;onClose:()=>void;activePair:string;referenceBase:string;onReferenceChange:(base:string)=>void}>=
({flow,onClose,activePair,referenceBase,onReferenceChange})=>{
  const max=Math.max(1e-12,...flow.bids.map(l=>l.quantity),...flow.asks.map(l=>l.quantity));
  const [levels,setLevels]=useState(12);
  const bookRef=useRef<HTMLDivElement>(null);
  const spreadRef=useRef<HTMLDivElement>(null);
  const centerBook=()=> {
    const book=bookRef.current, spread=spreadRef.current;
    if(book&&spread) book.scrollTop += spread.getBoundingClientRect().top-book.getBoundingClientRect().top-(book.clientHeight-spread.clientHeight)/2;
  };
  const hasBook=current(flow)&&flow.bids.length>0&&flow.asks.length>0;
  useEffect(()=>{if(hasBook) centerBook();},[hasBook,flow.symbol,levels]);
  const ask=flow.asks.slice(0,levels).reverse();
  const render=(l:Level,side:'bid'|'ask')=><div key={side+l.price} className={'will-depth-row '+side}>
    <span style={side==='bid'?{background:'linear-gradient(to left,#14855b65 '+Math.min(100,l.quantity/max*100)+'%,transparent 0%)'}:undefined}>{side==='bid'?amount(l.quantity):'—'}</span>
    <strong>{amount(l.price)}</strong>
    <span style={side==='ask'?{background:'linear-gradient(to right,#c14a5965 '+Math.min(100,l.quantity/max*100)+'%,transparent 0%)'}:undefined}>{side==='ask'?amount(l.quantity):'—'}</span>
  </div>;
  return <aside className="will-depth-panel">
    <div className="will-flow-heading"><span>Order Book</span><button type="button" aria-label="Close depth" onClick={onClose}>×</button></div>
    {flow.reference&&<div className="will-flow-reference"><strong>Market Reference</strong>
      <label>Market<select aria-label="Reference instrument" value={referenceBase} onChange={e=>onReferenceChange(e.target.value)}>{USD_MARKETS.map(s=><option key={s} value={s}>{s}/USD</option>)}</select></label>
      <small>{activePair} does not have a live L2 order book. View-only.</small></div>}
    <div className="will-flow-source"><span>GOGX Liquidity · {flow.symbol}</span><Status flow={flow}/></div>
    <div className="will-depth-labels"><span>Bid</span><span>Price</span><span>Ask</span></div>
    <div className="will-depth-body" ref={bookRef}>
      {!current(flow)||!flow.bids.length||!flow.asks.length?<Empty flow={flow} kind="quotes"/>:<>
        {ask.map(l=>render(l,'ask'))}
        <div className="will-depth-spread" ref={spreadRef}>Spread <b>{amount(flow.asks[0].price-flow.bids[0].price)}</b></div>
        {flow.bids.slice(0,levels).map(l=>render(l,'bid'))}
      </>}
    </div>
    <div className="will-depth-controls">
      <label>Levels <select aria-label="Depth levels per side" value={levels} onChange={e=>setLevels(Number(e.target.value))}><option value={8}>8</option><option value={12}>12</option><option value={20}>20</option></select></label>
      <button type="button" onClick={centerBook} disabled={!current(flow)||!flow.bids.length||!flow.asks.length}>Center spread</button>
    </div>
    <div className="will-flow-note">{flow.updatedAt>0&&<>Updated {new Date(flow.updatedAt).toLocaleTimeString('en-US',{hour12:false})} · </>}Read-only · does not execute WILL orders.</div>
  </aside>;
};
export const WillTimeSales:React.FC<{flow:FlowState}>=({flow})=><section className="will-tape-panel">
  <div className="will-flow-heading"><span>Time &amp; Sales</span><Status flow={flow}/></div>
  <div className="will-flow-source">{flow.reference?'Reference · ':''}GOGX Real-Time Feed · {flow.symbol}</div>
  <div className="will-depth-labels"><span>Time</span><span>Price</span><span>Size</span></div>
  <div className="will-tape-body">{!current(flow)||!flow.trades.length?<Empty flow={flow} kind="executions"/>:flow.trades.map(t=><div key={t.id} className={'will-depth-row '+t.side}>
    <span>{new Date(t.time).toLocaleTimeString('en-US',{hour12:false})}</span><strong className={t.side==='buy'?'will-positive':'will-negative'}>{amount(t.price)}</strong><span>{amount(t.quantity)}</span>
  </div>)}</div>
</section>;
