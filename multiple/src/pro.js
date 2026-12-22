
/* The Pro view reads the same live data as Classic. */
const proPrefs=[['watch','Watchlist'],['map','Market map and breadth'],['moves','Market movers'],['sector','Sector performance'],['book','Global markets'],['rates','Treasury yields'],['events','Calendar and earnings'],['wire','News headlines']];
const terminal={
 density:store.get('layout','pro'),watch:'quotes',key:'',dir:1,book:'idx',events:'macro',map:30,
 movers:'actives',count:9,filter:'ALL'
};
const isPro=()=>terminal.density==='pro';
const tapeItems=[['^VIX','VIX'],['^TNX','US 10Y'],['EURUSD=X','EUR/USD'],['CL=F','WTI'],['GC=F','Gold'],['BTC-USD','BTC']];
const tdMove=(v,unit='%',dec=2)=>`<span class="${cl(v)}">${v==null?'—':sg(v,dec,unit)}</span>`;
const cashLabel=(sym,q)=>isYld(sym)?nf(q.price,3)+'%':nf(q.price,sym.endsWith('=X')?4:2);
function tapeHtml(){
 return `<div class="marketstrip" role="group" aria-label="Cross-asset snapshot">${tapeItems.filter(([sym])=>mq(sym)).map(([sym,label])=>{
   const q=mq(sym),v=perfDay(sym,q);
   return `<button data-tape="${sym}" title="Inspect ${esc(q.name)}"><strong>${label}</strong><b>${cashLabel(sym,q)}</b>${tdMove(v,isYld(sym)?' bp':'%',isYld(sym)?1:2)}</button>`;
 }).join('')}</div>`;
}
function applyLayout(){
 document.documentElement.dataset.layout=terminal.density;
 $$('[data-density]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.density===terminal.density)));
 $('#tickerbar').innerHTML=isPro()?tapeHtml():'';
}
function bindPro(){
 document.addEventListener('click',event=>{
   const b=event.target.closest('button');if(!b)return;
   if(b.dataset.density && b.dataset.density!==terminal.density){
     terminal.density=b.dataset.density;store.set('layout',terminal.density);
     applyLayout();
     if(S.view==='home')renderRoute();
     else VIEWS[S.view].resize?.();
   }
   if(b.dataset.tape)inspectMarket(b.dataset.tape);
 });
}
function inspectMarket(sym){
 const q=mq(sym);
 if(!q)return;
 const yld=isYld(sym),delta=perfDay(sym,q),data=[...(SPK[sym]||[])],days=D.sparkDays[sym];
 if(!data.length)return;
 data[data.length-1]=q.price;
 const lo=Math.min(...data),hi=Math.max(...data);
 const x=i=>3+410*i/(data.length-1),y=v=>101-(v-lo)/(hi-lo||1)*90;
 const path=data.map((v,i)=>(i?'L':'M')+x(i).toFixed(1)+' '+y(v).toFixed(1)).join(' ');
 const dayLabel=i=>dFmt(days[i]*86400000+43200000,{month:'short',day:'numeric',year:'numeric'});
 const plot=`<svg viewBox="0 0 416 113" role="img" aria-label="Three months of saved observations"><path d="M3 25H413M3 56H413M3 87H413" stroke="var(--line2)" stroke-dasharray="3 4"/><path d="${path}L413 112H3Z" fill="var(--acc)" opacity=".09"/><path d="${path}" stroke="var(--acc)" fill="none" stroke-width="2.1" stroke-linejoin="round"/><circle cx="413" cy="${y(q.price)}" r="3" fill="var(--acc)"/></svg>`;
 const changes=['1D','1W','1M','3M','1Y'].map((label,i)=>`<div><small>${label}</small>${tdMove(i?perfRet(sym,i-1,q.price):delta,yld?' bp':'%',yld?1:2)}</div>`).join('');
 openDialog(esc(q.name),`<div class="assetinfo"><div><strong>${cashLabel(sym,q)}</strong>${tdMove(delta,yld?' bp':'%',yld?1:2)} <small>1D</small></div>${plot}<div class="rangedates"><span>${dayLabel(0)}</span><span>${dayLabel(data.length-1)}</span></div><div class="assetperf">${changes}</div></div>`,[{label:'Close',fn:closeDialog},{label:'Global markets',pri:true,fn:()=>{S.mtab=PERF_TABS.find(t=>t.syms.includes(sym))?.k||'idx';closeDialog();go('dash')}}]);
}
function indexStats(){
 const data=pointsFor(markets[desk.market],false).map(d=>d.v);
 let high=data[0],low=high,dd=0;
 for(const v of data){high=Math.max(high,v);low=Math.min(low,v);dd=Math.min(dd,100*(v/high-1))}
 const ret=100*(last(data)/data[0]-1);
 return `<div class="statbar" title="Based on displayed observations for ${markets[desk.market].name}"><div>${longRanges.includes(desk.period)?"Period":desk.period} return ${tdMove(ret)}</div><div>Low <b>${nf(low)}</b></div><div>High <b>${nf(high)}</b></div><div title="Largest peak-to-trough decline in the displayed sample">Max drawdown ${tdMove(dd)}</div></div>`;
}
const headPro=(title,tools='',after='')=>`<header class="blockhead"><h2>${title}</h2>${after}<div class="rightact">${tools}</div></header>`;
const jumpPro=(view,label)=>`<a class="ib" href="#${view}" title="${label}" aria-label="${label}">${icon('up',15)}</a>`;
function quoteField(s,q,key){
 if(key==='symbol')return s;
 if(key==='change')return q.changesPercentage;
 if(key==='day')return q.high>q.low?(q.price-q.low)/(q.high-q.low):.5;
 if(key==='year')return q.yearHigh>q.yearLow?(q.price-q.yearLow)/(q.yearHigh-q.yearLow):.5;
 if(key.startsWith('ret'))return perfRet(s,Number(key.slice(3)),q.price);
 return q[key];
}
function rangeCell(q,v,year){
 const l=year?q.yearLow:q.low,h=year?q.yearHigh:q.high;
 if(!(h>l))return '—';
 return `<span class="ruler"  title="${year?'52-week':'Day'} low ${nf(l)} · High ${nf(h)}"><i style="left:${Math.min(1,Math.max(v,0))*100}%"></i></span>`;
}
function proWatch(){
 const mode=terminal.watch,returns=mode==='returns';
 const cols=returns?[['symbol','Ticker'],['price','Last'],['change','1D'],['ret0','1W'],['ret1','1M'],['ret2','3M'],['ret3','1Y'],['year','52W range']]:[['symbol','Ticker'],['price','Last'],['change','Chg %'],['changeAbs','Chg'],['day','Day range'],['volume','Vol'],['trend','Trend']];
 const order=terminal.key;
 const values=store.get('watch',WATCH_DEFAULT).filter(symOk).map(s=>({s,q:QUOTE[s]}));
 const get=(r,k)=>k==='changeAbs'?r.q.change:quoteField(r.s,r.q,k);
 if(order)values.sort((a,b)=>{
   const v=get(a,order),w=get(b,order);
   if(v==null||w==null)return v==null?1:-1;
   return terminal.dir*(typeof v==='string'?v.localeCompare(w):v-w)
 });
 const tools=segments([['quotes','Quotes'],['returns','Returns']],mode,'wmode','Watchlist data')+miniBtn('Edit watchlist','plus','id="editwatch"')+jumpPro('watch','Open watchlist');
 const headers=cols.map(([key,label])=>key==='trend'?`<span class="wc-${key}">${label}</span>`:`<button class="wc-${key}" data-wkey="${key}" aria-label="Sort by ${label}" title="Sort by ${label}">${label}${order===key?(terminal.dir===1?' ↑':' ↓'):''}</button>`).join('');
 const rows=values.map(r=>{
   const {s,q}=r;
   return `<a href="#analysis-${s.toLowerCase()}" class="quote" title="${esc(q.name)}">${cols.map(([k])=>{
     const v=get(r,k);
     let text='';
     if(k==='symbol')text=badge(s)+`<b class="stk">${s}</b>`;
     else if(k==='price')text=`<span class="qlast"><b>${nf(q.price)}</b></span>`;
     else if(k==='day'||k==='year')text=rangeCell(q,v,k==='year');
     else if(k==='volume')text=vol(v);
     else if(k==='trend')text=trend(s,q.changesPercentage)||'—';
     else text=tdMove(v,k==='changeAbs'?'':'%');
     return `<span class="wc-${k}">${text}</span>`;
   }).join('')}</a>`;
 }).join('');
 return `<section class="sheet prowatch ${returns?'showreturns':'showquotes'}">${headPro('<a href="#watch">Watchlist</a>',tools,`<small class="numtag">${values.length}</small>`)}<div class="watchhead">${headers}</div><div class="proquotes">${rows||'<button class="action" id="startwatch">Choose symbols</button>'}</div></section>`;
}
function proMap(){
 const n=terminal.map,heat=D.heat;
 const adv=heat.filter(r=>r.changePercent>=.005).length,dec=heat.filter(r=>r.changePercent<=-.005).length,flat=heat.length-adv-dec;
 const controls=segments([['30','30'],['60','60'],['120','120']],String(n),'heatn','Largest companies by market cap');
 const breadth=`<button class="breadth" id="openbreadth" title="View the distribution of daily returns for all ${heat.length} stocks"><span class="breadthbar">${[[adv,'pos'],[flat,'neutral'],[dec,'neg']].map(([count,side])=>`<i data-n="${count}" class="${side}" style="flex:${count}"></i>`).join('')}</span><span class="breadthdata"><span>Breadth · ${heat.length} stocks</span><b class="up">${adv} up</b><b>${flat} flat</b><b class="down">${dec} down</b></span></button>`;
 return `<section class="sheet promap" id="map">${headPro('Market map',controls,'<small class="asidecopy">Market cap · 1D</small>')}<div class="mapgrid" aria-label="Stock heatmap by market cap"></div>${breadth}</section>`;
}
function fitProMap(){
 const box=$('.mapgrid');if(!box)return;
 const w=box.clientWidth,h=box.clientHeight;if(w<1||h<1)return;
 const token=[w,h,terminal.map].join(':');if(box.dataset.rendered===token)return;
 box.dataset.rendered=token;
 const list=[...D.heat].sort((a,b)=>b.marketCap-a.marketCap).slice(0,terminal.map);
 const rects=squarify(list.map(r=>({v:r.marketCap,r})),w,h);
 box.innerHTML=rects.map(({r,x,y,w,h})=>{
  const c=r.changePercent,z=Math.min(w,h),sym=r.symbol;
  const intensity=Math.min(95,Math.round(8+Math.abs(c)*39));
  const size=Math.min(16,w/(sym.length*.7+1),h*.39);
  const details=h>=31&&w>=50;
  const label=esc(`${sym} · ${r.name} · ${px(r.price)} · ${sg(c,2,'%')} · ${big(r.marketCap)}`);
  return `<a class="tmt ${cl(c)}" href="#analysis-${esc(sym.toLowerCase())}" title="${label}" aria-label="${label}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;--tint:${intensity}%;font-size:${Math.max(8.5,size)}px">${z>=13&&size>=8.2?`<b>${esc(sym)}</b>`:''}${details?`<span>${sg(c,2,'%')}</span>`:''}</a>`;
 }).join('');
}
function showBreadth(){
 const vals=D.heat.map(r=>r.changePercent).sort((a,b)=>a-b),n=vals.length;
 const ew=vals.reduce((s,v)=>s+v,0)/n,median=(vals[Math.floor((n-1)/2)]+vals[Math.floor(n/2)])/2;
 const cw=D.heat.reduce((s,r)=>s+r.changePercent*r.marketCap,0)/D.heat.reduce((s,r)=>s+r.marketCap,0);
 const cuts=[-Infinity,-3,-2,-1,0,1,2,3,Infinity];
 const buckets=cuts.slice(1).map((cut,i)=>vals.filter(v=>v>=cuts[i]&&v<cut).length);
 const hist=buckets.map((count,i)=>`<div><span>${['< −3%','−3 to −2%','−2 to −1%','−1 to 0%','0 to +1%','+1 to +2%','+2 to +3%','≥ +3%'][i]}</span><span><i style="width:${count/Math.max(...buckets)*100}%;background:var(--${i<4?'down':'up'})"></i></span><b>${count}</b></div>`).join('');
 openDialog('Market breadth',`<p>One-day moves across the ${n} stocks in this view. The map shows the largest ${terminal.map} by capitalization.</p><div class="assetperf">${[['Equal weight',ew],['Cap weight',cw],['Median',median]].map(([label,v])=>`<div><small>${label}</small>${tdMove(v)}</div>`).join('')}</div><div class="histdata">${hist}</div>`,[{label:'Close',pri:true,fn:closeDialog}]);
}
function proMovers(){
 const rows=D[terminal.movers].slice(0,terminal.count);
 return `<section id="movers" class="sheet mover pmoves">${headPro('Market movers',segments([['actives','Active'],['gainers','Gainers'],['losers','Losers']],terminal.movers,'movers','Mover category'))}
 <div class="scroll"><table class="movetbl"><thead><tr><th>Ticker</th><th>Last</th><th>Chg %</th><th>Volume</th><th>Trend</th></tr></thead><tbody>${rows.map(r=>`<tr>
 <td><a href="#analysis-${esc(r.symbol.toLowerCase())}" title="${esc(r.name)}"><b>${esc(r.symbol)}</b></a></td><td>${nf(r.price)}</td><td>${tdMove(r.changesPercentage)}</td><td>${vol(r.volume)}</td><td>${trend(r.symbol,r.changesPercentage)||'—'}</td>
 </tr>`).join('')}</tbody></table></div>
 <button class="moremoves" id="moveall">${terminal.count===9?'Show all '+D[terminal.movers].length:'Show fewer'}${icon(terminal.count===9?'plus':'minus',13)}</button></section>`;
}
function crossBook(){
 const book=terminal.book,tab=PERF_TABS.find(r=>book===r.k);
 const symbols=(book==='idx'?tab.syms.filter(s=>!markets.some(m=>m.sym===s)&&s!=='^VIX'):tab.syms).filter(hasPerf).slice(0,8);
 const controls=segments([['idx','World'],['fx','FX'],['com','Comdty'],['cry','Crypto']],book,'book','Asset class');
 return `<section class="sheet" id="crossbook">${headPro('Global markets',controls)}<table class="dtable"><thead><tr><th>Instrument</th><th>Last</th><th>1D</th><th>1W</th><th>1M</th></tr></thead><tbody>${symbols.map(s=>{
   const q=mq(s);
   return `<tr><td><button data-tape="${s}" title="Inspect ${esc(q.name)}">${esc(perfShort(q.name))}</button></td><td>${cashLabel(s,q)}</td><td>${tdMove(q.chg)}</td><td>${tdMove(perfRet(s,0,q.price))}</td><td>${tdMove(perfRet(s,1,q.price))}</td></tr>`;
 }).join('')}</tbody></table></section>`;
}
function treasuryPane(){
 const yields=sortedYields().map(r=>{
   const q=mq(({'3M':'^IRX','10Y':'^TNX','30Y':'^TYX'})[r.maturity]);
   return {name:r.maturity,v:q?.price??r.yield,asOf:r.asOf};
 });
 if(yields.length<2)return `<section class="sheet treasury">${headPro('US Treasury yields',jumpPro('macro','Open macro indicators'))}<p class="note">Treasury yields are unavailable right now.</p></section>`;
 // The curve draws whichever maturities the feed returned, evenly spaced; the spread is shortest to longest.
 const lo=Math.min(...yields.map(q=>q.v)),hi=Math.max(...yields.map(q=>q.v)),spread=(last(yields).v-yields[0].v)*100;
 const x=i=>23+i*(304/(yields.length-1)),y=v=>122-90*(v-lo)/(hi-lo||1);
 const path=yields.map((q,i)=>`${i?'L':'M'}${x(i)} ${y(q.v)}`).join('');
 return `<section class="sheet treasury">${headPro('US Treasury yields',jumpPro('macro','Open macro indicators'))}<div class="curvespread"><span>${yields[0].name} / ${last(yields).name} spread</span><b>${sg(spread,1,' bp')}</b></div>
 <svg viewBox="0 0 350 160" role="img" aria-label="Treasury yields by maturity"><path d="M22 32H328M22 77H328M22 122H328" stroke="var(--line2)" stroke-dasharray="3 4"/>
 <path d="${path}V134H23Z" fill="var(--acc)" opacity=".09"/><path d="${path}" stroke="var(--acc)" stroke-width="2" fill="none"/>${yields.map((q,i)=>`<circle cx="${x(i)}" cy="${y(q.v)}" r="4" fill="var(--acc)" stroke="var(--panel)" stroke-width="1.5"/><text x="${x(i)}" y="${y(q.v)-11}">${nf(q.v,3)}</text><text class="curvelabel" y="154" x="${x(i)}">${q.name}${q.asOf?'*':''}</text>`).join('')}</svg>
 <small>Yields in %${yields.some(q=>q.asOf)?` · *${yields.filter(q=>q.asOf).map(q=>q.name).join(', ')} as of ${dDay(yields.find(q=>q.asOf).asOf,{month:'short',day:'numeric'})}`:''}</small></section>`;
}
function eventPane(){
 const earnings=terminal.events==='earnings';
 const ev=earnings?D.earnings.filter(q=>q.date>=TODAY).slice(0,8):D.calendar.slice(0,8);
 const none=`<tr><td colspan="3" class="mut">${earnings?(terminal.loadingEarnings?'Loading…':'No upcoming reports are listed yet.'):LIVE.status.calendar?'No events are listed.':'Loading…'}</td></tr>`;
 const tools=segments([['macro','Economy'],['earnings','Earnings']],terminal.events,'events','Calendar type');
 return `<section class="sheet events">${headPro('Calendar',tools)}<table class="dtable"><thead><tr><th>${earnings?'Report':'Est. date'}</th><th>${earnings?'Ticker':'US event'}</th><th>${earnings?'Est. EPS':'Impact'}</th></tr></thead><tbody>${ev.map(r=>`<tr><td>${dDay(r.date,{month:'short',day:'numeric'})}${earnings&&r.estimated?' <span class="mut" title="Date not confirmed">est.</span>':''}</td><td>${earnings?tk(r.symbol):esc(r.event.replace(' (est.)',''))}</td><td>${earnings?(r.epsEstimate==null?'—':px(r.epsEstimate)):`<span class="impact ${esc(r.impact)}">${esc(r.impact)}</span>`}</td></tr>`).join('')||none}</tbody></table></section>`;
}
function wirePane(){
 const cur=terminal.filter,items=(cur==='ALL'?D.news.ALL:D.news[cur]||[]).slice(0,9);
 const none=`<p class="note">${terminal.loadingNews===cur?'Loading…':'No recent headlines for '+esc(cur)+'.'}</p>`;
 return `<section class="sheet wirepane">${headPro('Headlines',segments(['ALL',...FULLS].map(s=>[s,s==='ALL'?'Market':s]),cur,'wire','Headline feed')+jumpPro(cur==='ALL'?'news':'news-'+cur,'Search news'))}
 <div class="stream">${items.map(n=>`<div><time>${dFmt(n.publishedDate,{hour:'2-digit',minute:'2-digit',hourCycle:'h23'})}</time><strong>${esc(n.site)}</strong><span>${storyButton(n)}</span></div>`).join('')||none}</div></section>`;
}
function proOverview(){
 const hidden=store.get('hide',[]);
 const group=(k,blocks)=>{
   const shown=blocks.filter(([id])=>!hidden.includes(id));
   return shown.length?`<div class="proGrid ${k} count${shown.length}">${shown.map(([,fn])=>fn()).join('')}</div>`:'';
 };
 return `<div class="overview prodesk">${group('pricerow',[['index',indexPanel],['watch',proWatch]])}${group('middlerow',[['map',proMap],['moves',proMovers],['sector',sectorsCard]])}${group('bottomrow',[['book',crossBook],['rates',treasuryPane],['events',eventPane]])}${hidden.includes('wire')?'':wirePane()}</div>`;
}
function proAction(t){
 const d=t.dataset;
 function replace(selector,content,focus){
   const block=$(selector);if(!block)return;
   block.outerHTML=content;
   if(focus)$(focus)?.focus({preventScroll:true});
 }
 if(d.wmode||d.wkey){
  if(d.wmode){terminal.watch=d.wmode;terminal.key='';terminal.dir=1}
  else {terminal.dir=terminal.key===d.wkey?-terminal.dir:d.wkey==='symbol'?1:-1;terminal.key=d.wkey}
  replace('.prowatch',proWatch(),d.wmode?`[data-wmode="${d.wmode}"]`:`[data-wkey="${d.wkey}"]`);
 }else if(d.heatn){terminal.map=+d.heatn;replace('#map',proMap(),`[data-heatn="${d.heatn}"]`);fitProMap()}
 else if(t.id==='openbreadth')showBreadth();
 else if(d.movers||t.id==='moveall'){
   if(d.movers){terminal.movers=d.movers;terminal.count=9}else terminal.count=terminal.count===9?D[terminal.movers].length:9;
   replace('#movers',proMovers(),d.movers?`[data-movers="${d.movers}"]`:'#moveall');
 }else if(d.book){terminal.book=d.book;replace('#crossbook',crossBook(),`[data-book="${d.book}"]`)}
 else if(d.events){
   terminal.events=d.events;
   const draw=()=>replace('.events',eventPane(),`[data-events="${d.events}"]`);
   if(d.events==='earnings'&&!D.earnings.length){
     terminal.loadingEarnings=true;
     loadSections(dataGet,['earnings'],LIVE.ctx,D).then(()=>{terminal.loadingEarnings=false;refreshDerived();if(S.view==='home'&&terminal.events==='earnings')draw()});
   }
   draw();
 }
 else if(d.wire){
   terminal.filter=d.wire;
   const draw=()=>replace('.wirepane',wirePane(),`[data-wire="${d.wire}"]`);
   if(d.wire!=='ALL'&&!D.news[d.wire]){
     terminal.loadingNews=d.wire;
     loadNews(dataGet,d.wire,D).then(()=>{if(terminal.loadingNews===d.wire)terminal.loadingNews='';if(S.view==='home'&&terminal.filter===d.wire)draw()});
   }
   draw();
 }
 else return false;
 return true;
}

