
/* Index time series and the local overview. All quotes come from the live feed. */
const markets = [['^GSPC','S&P 500','SPX'],['^NDX','Nasdaq 100','NDX'],['^DJI','Dow Jones','DJI'],['^RUT','Russell 2000','RUT']].map(([sym,name,code])=>({sym,name,code,...D.macro.find(q=>q.symbol===sym)}));
// The four index tiles hold copies of their quotes, so a refresh copies the new ones over them.
const syncMarkets = () => markets.forEach(m => Object.assign(m, D.macro.find(q => q.symbol === m.sym)));
const windows = [['1W','1W'],['1M','1M'],['3M','3M'],['6M','6M'],['YTD','YTD'],['1Y','1Y'],['3Y','3Y'],['5Y','5Y']];
// The index chart needs the dated series for all four indices; without them the panel says so instead of drawing.
const indexChartOk = () => markets.every(m => D.idxSeries[m.sym]?.['3M']?.length > 1);
const moverSets = [['actives','Most active'],['gainers','Gainers'],['losers','Losers']];
const homePrefs = [['watch','Watchlist'],['moves','Market movers'],['sector','Sector performance'],['map','Market heatmap']];
const desk = {market:0, period:'1Y', compare:false, movers:'actives', count:6, sectors:false};
function segments(items,value,prop,label){
 return `<div class="switcher" role="group" aria-label="${label}">${items.map(([key,name])=>`<button data-${prop}="${key}" aria-pressed="${key===value}">${name}</button>`).join('')}</div>`;
}
function indexPanel(){
 return `<section id="indexcard" class="sheet ${S.expanded?'wide':''}" aria-label="US market indices">
  <div class="idxgrid" role="group" aria-label="Choose an index">${markets.map((q,i)=>`<button data-market="${i}" aria-pressed="${i===desk.market}">
    <span class="idxname">${q.name}</span><strong>${nf(q.price)}</strong>
    <span class="idxdelta ${cl(q.change)}" title="Daily change">${icon(cl(q.change),14)}${nf(Math.abs(q.change))} (${sg(q.changePercent,2,'%')})</span>
  </button>`).join('')}</div>
  <div class="charttools">${segments(windows,desk.period,'period','Time range')}
    <div class="rightact"><button class="compare" id="compare" aria-pressed="${desk.compare}" aria-label="Compare index returns">${icon(desk.compare?'check':'compare',16)}<span>Compare</span></button><i class="vline"></i>${miniBtn(S.expanded?'Exit full screen':'Expand chart',S.expanded?'shrink':'expand','id="maximize"')}</div>
  </div>
  ${indexChartOk()&&longRanges.includes(desk.period)?`<div class="historyline">${rangeNote(pointsFor(markets[desk.market])[0].t,NOW,desk.period)}</div>`:''}
  <div id="plot"  class="plot">${indexChartOk()?'':`<p class="note">The index chart is unavailable right now.${markets.some(m=>m.price!=null)?' The levels above are current.':''}</p>`}</div>${isPro()&&indexChartOk()?indexStats():''}
 </section>`;
}
function pointsFor(m, relative=desk.compare, align=true){
 const hist=D.idxSeries[m.sym], time=desk.period, daily=hist['3M'];
 // Earlier weeks: the five-year bars once loaded (3Y, 5Y), else the one-year series.
 const weekly=D.bars[m.sym]?.['5Y']?.map(b=>[b.t,b.c]) || hist['1Y'] || [];
 const raw=['1W','1M','3M'].includes(time)?daily:weekly.filter(p=>p[0]<daily[0][0]-5*86400000).concat(daily);
 const lastTime=last(daily)[0], cut=time==='YTD'?Date.UTC(new Date(lastTime).getUTCFullYear(),0,1):lastTime-({ '1W':7,'1M':31,'3M':93,'6M':183,'1Y':367 }[time])*86400000;
 let points=longRanges.includes(time)?cutBars(raw.map(([t,c])=>({t,c})),time).map(({t,c})=>({t,v:c})):raw.filter(([t])=>t>=cut).map(([t,v])=>({t,v}));
 if(align&&desk.compare&&longRanges.includes(time)){
   const common=Math.max(...markets.map(q=>pointsFor(q,false,false)[0].t));
   points=points.slice(Math.max(0,points.findLastIndex(p=>p.t<=common)));
 }
 // Use the same intraday observation for each headline and its chart endpoint.
 last(points).v=m.price;
 const start=points[0].v;
 return points.map(({t,v})=>({t,v:relative?(v/start-1)*100:v}));
}
function plotIndex(){
 const box=$('#plot'); if(!box||!indexChartOk())return;
 const w=box.clientWidth,h=box.clientHeight; if(w<100||h<80)return;
 const compact=w<488, compare=desk.compare;
 const colors=['var(--acc)','#f19c32','#986be1','#19ae99'];
 const rows=markets.map((m,i)=>({id:i,name:m.name,code:m.code,data:pointsFor(m),color:colors[(i-desk.market+4)%4]})).filter(m=>compare||m.id===desk.market).sort((a,b)=>(b.id===desk.market)-(a.id===desk.market));
 const input=rows[0].data, first=input[0].t, end=last(input).t;
 const all=rows.flatMap(r=>r.data.map(p=>p.v)), min=Math.min(...all),max=Math.max(...all),span=(max-min)||1;
 const l=4,r=w-(compact?56:70),b=h-(isPro()?25:34),t=compare?(isPro()?31:43):(isPro()?7:15);
 const labelNum=v=>compare?sg(v,1,'%'):nf(v,0);
 const unit=Math.pow(10,Math.floor(Math.log10(span/4)));
 const step=[1,1.5,2,2.5,3,4,5,6,8,10].map(v=>v*unit).find(v=>v>=span/4.7)||unit*10;
 const lo=min-span*.085,hi=max+span*.075;
 const X=ts=>l+(ts-first)/(end-first)*(r-l),Y=v=>t+(hi-v)/(hi-lo)*(b-t);
 const line=pts=>pts.map((p,i)=>`${i?'L':'M'}${X(p.t).toFixed(1)},${Y(p.v).toFixed(1)}`).join('');
 let grid='',axis='',paths='',legend='';
 const final=last(input),fy=Y(final.v);
 for(let v=Math.ceil(lo/step)*step;v<hi;v+=step){
  const y=Y(v);
  grid+=`<path d="M${l} ${y}H${r+3}" stroke="var(--plotline)" stroke-dasharray="3 4"/>`;
  if(Math.abs(fy-y)>19)grid+=`<text text-anchor="end" x="${w-3}" y="${y+4}">${labelNum(v)}</text>`;
 }
 const n=Math.min(input.length, compact?4:(w>770?8:7));
 for(let k=0;k<n;k++){
   const ms=first+(end-first)*k/(n-1);
   const label=longRanges.includes(desk.period)?dFmt(ms,{month:'short',year:'2-digit'}):dFmt(ms,['1Y','YTD','6M'].includes(desk.period)?{month:'short'}:{month:'short',day:'numeric'})+(desk.period==='1Y'&&[0,n-1].includes(k)?' ’'+String(new Date(ms).getUTCFullYear()).slice(-2):'');
   axis+=`<text y="${h-6}" x="${X(ms)}" text-anchor="${!k?'start':k===n-1?'end':'middle'}">${label}</text>`;
 }
 rows.forEach((row,i)=>{
   const path=line(row.data);
   if(!compare)paths+=`<path d="${path}L${r},${b}H${l}Z" fill="url(#bluewash)"/>`;
   paths+=`<path d="${path}" fill="none" stroke="${row.color}" stroke-width="${i?1.7:2.25}" stroke-linecap="round" stroke-linejoin="round"/>`;
   if(compare)legend+=`<span><i style="background:${row.color}"></i>${compact?row.code:row.name}</span>`;
 });
 const labelWidth=compact?53:64, lx=w-labelWidth;
 const priceText=compare?sg(final.v,2,'%'):nf(final.v,compact?0:2);
 box.innerHTML=`<svg viewBox="0 0 ${w} ${h}" tabindex="0" role="img" aria-label="${rows[0].name} ${desk.period}, ${compare?'relative performance':'index level'}. Use arrow keys to inspect dates.">
 <defs><linearGradient id="bluewash" x1="0" x2="0" y1="0" y2="1"><stop stop-color="var(--acc)" stop-opacity=".21"/><stop offset=".65" stop-color="var(--acc)" stop-opacity=".067"/><stop offset="1" stop-color="var(--acc)" stop-opacity=".008"/></linearGradient></defs>
 ${grid}${axis}<path stroke="var(--acc)" opacity=".53" stroke-dasharray="3 4" d="M${l},${fy}H${lx+1}"/>${paths}
 <circle cx="${r}" cy="${fy}" r="7" fill="var(--acc)" opacity=".12"/><circle cx="${r}" cy="${fy}" r="4" fill="var(--acc)" stroke="var(--panel)" stroke-width="1.35"/>
 <rect x="${lx}" y="${fy-11}" width="${labelWidth}" height="22" rx="4.5" fill="var(--acc)"/><text x="${lx+labelWidth/2}" y="${fy+3.7}" text-anchor="middle" style="fill:var(--accink);font-size:${compact?10:11}px;font-weight:600">${priceText}</text>
 <g class="pointer" opacity="0"><path stroke="var(--ink3)" stroke-width="1" stroke-dasharray="3 3" d="M0 ${t}V${b}"/><circle r="5" stroke="var(--panel)" stroke-width="2" fill="var(--acc)"/></g></svg><div class="plotlegend">${legend}</div><div class="plotinfo" role="status" hidden></div>`;
 const svg=$('svg',box),cross=$('.pointer',box),tip=$('.plotinfo',box);
 let pos=input.length-1;
 function show(i){
   pos=Math.max(0,Math.min(i,input.length-1));
   const p=input[pos],x=X(p.t),y=Y(p.v);
   cross.setAttribute('transform',`translate(${x} 0)`);cross.setAttribute('opacity','1');$('circle',cross).setAttribute('cy',y);
   tip.innerHTML=`<small>${dFmt(p.t,{month:'short',day:'numeric',year:'numeric'})}</small>`+rows.map(row=>{
    const near=row.data.reduce((best,q)=>Math.abs(q.t-p.t)<Math.abs(best.t-p.t)?q:best);
    return `<div><i style="background:${row.color}"></i>${row.code}<b>${compare?sg(near.v,2,'%'):nf(near.v)}</b></div>`;
   }).join('');
   tip.hidden=false;tip.style.left=Math.max(0,Math.min(w-tip.offsetWidth,x>w*.54?x-tip.offsetWidth-14:x+14))+'px';
   tip.style.top=Math.max(0,Math.min(y-40,h-tip.offsetHeight-18))+'px';
 }
 function hide(){cross.setAttribute('opacity','0');tip.hidden=true}
 svg.onpointermove=e=>{const x=e.clientX-svg.getBoundingClientRect().left;show(input.reduce((best,p,i)=>Math.abs(X(p.t)-x)<Math.abs(X(input[best].t)-x)?i:best,0))};
 svg.onpointerleave=svg.onblur=hide;
 svg.onkeydown=e=>{if(['ArrowRight','ArrowLeft'].includes(e.key)){e.preventDefault();show(pos+(e.key==='ArrowRight'?1:-1))}if(e.key==='Escape')hide()};
}
function drawIndex(focus){
 const old=$('#indexcard');if(!old)return;
 old.outerHTML=indexPanel();plotIndex();
 if(focus)$(focus)?.focus({preventScroll:true});
}
function toggleExpand(){
 S.expanded=!S.expanded;
 document.body.classList.toggle('fullplot',S.expanded);
 drawIndex('#maximize');
}
const shortNames={AAPL:'Apple',MSFT:'Microsoft',NVDA:'NVIDIA',AMZN:'Amazon',GOOG:'Alphabet',TSLA:'Tesla',META:'Meta Platforms',AMD:'AMD',JPM:'JPMorgan Chase',V:'Visa',SPY:'S&P 500 ETF',QQQ:'Invesco QQQ',XOM:'Exxon Mobil',WMT:'Walmart',NFLX:'Netflix',DIS:'Disney'};
function trend(sym,c){
 const a=SPK[sym]?.slice(-32);if(!a?.length)return '';
 const mn=Math.min(...a),rg=Math.max(...a)-mn||1;
 const path=a.map((v,i)=>`${i?'L':'M'}${(i*83/(a.length-1)).toFixed(1)} ${(25-22*(v-mn)/rg).toFixed(1)}`).join(' ');
 return `<svg class="trend ${cl(c)}" viewBox="-1 0 85 28" role="img" aria-label="Trend over the last ${a.length} trading sessions"><path d="${path}" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>`;
}
function watchCard(){
 const rows=store.get('watch',WATCH_DEFAULT).filter(symOk);
 return `<section class="sheet miniwatch"><div class="blockhead"><h2><a href="#watch">Watchlist</a></h2><div class="rightact">${miniBtn('Edit watchlist','plus','id="editwatch"')}<a href="#watch" class="ib" aria-label="Open watchlist">${icon('up',16)}</a></div></div>
 <div class="watchrows">${rows.slice(0,6).map(s=>{
   const q=QUOTE[s],c=q.changesPercentage;
   return `<a href="#analysis-${s.toLowerCase()}" class="quote">${badge(s)}<div class="symname"><b>${s}</b><span>${esc(shortNames[s]||q.name)}</span></div>${trend(s,c)}<div class="qlast"><b>${nf(q.price)}</b><span class="${cl(c)}">${sg(c,2,'%')}</span></div></a>`;
 }).join('')||`<button class="action" id="startwatch">Choose your first symbols</button>`}</div>
 <a class="allwatch" href="#watch">View watchlist${rows.length?` (${rows.length})`:''} ${icon('right',15)}</a></section>`;
}
function moversCard(){
 const list=D[desk.movers].slice(0,desk.count);
 return `<section class="sheet mover" id="movers"><div class="blockhead"><h2>Market movers</h2>${segments(moverSets,desk.movers,'movers','Mover category')}</div>
 <div class="scroll"><table class="movetbl"><thead><tr><th>Company</th><th>Price</th><th>Change</th><th>Volume</th><th>Trend</th></tr></thead><tbody>
 ${list.map(q=>{
   const s=q.symbol;
   return `<tr><td><a href="#analysis-${s.toLowerCase()}">${badge(s)}<b>${s}</b><span>${esc(q.name.replace(/,? (Inc\.?|Corporation|Ltd\.?|plc)$/i,''))}</span></a></td><td>${nf(q.price)}</td><td><span class="${cl(q.changesPercentage)}">${sg(q.changesPercentage,2,'%')}</span></td><td>${vol(q.volume)}</td><td>${trend(s,q.changesPercentage)||'—'}</td></tr>`;
 }).join('')}</tbody></table></div>
 <button class="moremoves" id="moveall">${desk.count===6?'Show more':'Show fewer'} ${icon(desk.count===6?'plus':'minus',13)}</button></section>`;
}
function sectorsCard(){
 const list=[...D.sectors].sort((a,b)=>b.changesPercentage-a.changesPercentage);
 return `<section class="sheet sectorpanel" id="sectors"><div class="blockhead"><h2>Sector performance</h2><span class="daily">1D</span></div><div class="sectorlist">${list.map(({sector,changesPercentage:c})=>{
 const width=100*Math.abs(c)/2.1;
 return `<div class="sectorrow"><span title="${esc(sector)}">${esc(sector.replace('Consumer Discretionary','Cons. discretionary').replace('Consumer Staples','Cons. staples').replace('Communication Services','Communication'))}</span><div class="meter"><i class="${cl(c)}" style="width:${width}%;${c<0?'right:36%':'left:64%'}"></i></div><b class="${cl(c)}">${sg(c,2,'%')}</b></div>`}).join('')}</div></section>`;
}
function mapCard(){
 const n=S.heatN||30;
 return `<section class="sheet homeheat" id="map"><div class="blockhead"><h2>Market heatmap</h2>${segments([['30','Top 30'],['60','60'],['120','120']],String(n),'heatn','Largest companies')}</div>${treemapHtml(n)}<div class="lightnote">Sized by market cap. Color shows the daily change.</div></section>`;
}
function editWatch(){
 const cur=store.get('watch',WATCH_DEFAULT),syms=[...new Set([...cur,...KNOWN])];
 openDialog('Edit watchlist',`<input class="inp" id="watchfilter" type="search" placeholder="Filter by ticker or company" aria-label="Filter by ticker or company"><div class="checks symbolchecks">${syms.map(s=>`<label><input type="checkbox" value="${s}" ${cur.includes(s)?'checked':''}>${badge(s)}<b>${s}</b></label>`).join('')}</div>`,[{label:'Cancel',fn:closeDialog},{label:'Save watchlist',pri:true,fn:()=>{
    const next=$$('.symbolchecks input:checked').map(t=>t.value);
    store.set('watch',[...next.filter(s=>!cur.includes(s)),...next.filter(s=>cur.includes(s))]);closeDialog();renderRoute();
 }}]);
 $('#watchfilter').oninput=e=>{
  const query=e.target.value.trim().toLowerCase();
  for(const input of $$('.symbolchecks input'))input.parentElement.hidden=!(input.value+' '+NAMES[input.value]).toLowerCase().includes(query);
 };
 $('#watchfilter').focus();
}
function tuneHome(){
 const prefs=isPro()?proPrefs:homePrefs;
 const hidden=store.get('hide',[]);
 openDialog('Customize overview',`<p>Choose the panels you want alongside the index chart.</p><div class="checks">${prefs.map(([k,n])=>`<label><input type="checkbox" value="${k}" ${hidden.includes(k)?'':'checked'}>${n}</label>`).join('')}</div>`,[{label:'Cancel',fn:closeDialog},{label:'Apply',pri:true,fn:()=>{
   store.set('hide',[...hidden.filter(k=>!prefs.some(p=>p[0]===k)),...$$('.checks input:not(:checked)').map(t=>t.value)]); closeDialog(); renderRoute();
 }}]);
}
VIEWS.home={
 label:'Market overview',
 render(){
  if(isPro())return proOverview();
  const hidden=store.get('hide',[]),show=k=>!hidden.includes(k);
  return `<div class="overview"><div class="duo ${show('watch')?'':'alone'}">${indexPanel()}${show('watch')?watchCard():''}</div>
  ${show('moves')||show('sector')?`<div class="duo ${show('moves')&&show('sector')?'':'alone'}">${show('moves')?moversCard():''}${show('sector')?sectorsCard():''}</div>`:''}
  ${show('map')?mapCard():''}</div>`;
 },
 mount(){plotIndex();treemapFit();if(isPro())fitProMap()},
 resize(){plotIndex();treemapFit();if(isPro())fitProMap()},
 click(t){
   const d=t.dataset;
   if(isPro()&&proAction(t))return;
   if(d.market!=null){desk.market=+d.market;drawIndex(`[data-market="${d.market}"]`)}
   if(d.period){
    desk.period=d.period;drawIndex(`[data-period="${d.period}"]`);
    // Three and five years need the weekly history, which loads the first time it is asked for.
    if(longRanges.includes(d.period)&&markets.some(m=>!haveBars(m.sym,d.period)))withBars(markets.map(m=>m.sym),d.period,()=>{if(desk.period===d.period&&S.view==='home')drawIndex()});
   }
   if(t.id==='compare'){desk.compare=!desk.compare;drawIndex('#compare')}
   if(t.id==='maximize')toggleExpand();
   if(t.id==='customize')tuneHome();
   if(['editwatch','startwatch'].includes(t.id))editWatch();
   if(d.movers||t.id==='moveall'){
    if(d.movers){desk.movers=d.movers;desk.count=6}else desk.count=desk.count===6?12:6;
    $('#movers').outerHTML=moversCard();
    $(d.movers?`[data-movers="${d.movers}"]`:'#moveall').focus({preventScroll:true});
   }
   if(d.heatn){S.heatN=+d.heatn;$('#map').outerHTML=mapCard();treemapFit();$(`[data-heatn="${d.heatn}"]`).focus({preventScroll:true})}
 }
};

