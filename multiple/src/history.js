
/* Price history from the live feed: the last three months daily (sparkDays), earlier weeks from the weekly bars that are
   loaded the first time a range needs them (D.bars[symbol][timeframe]). Five years is the longest range there is. */
const longRanges=['3Y','5Y'], priceRanges=['1M','3M','1Y',...longRanges];
const dayMs=86400000;
const historyDate=t=>dFmt(t,{month:'short',year:'numeric'});
function cutBars(bars,r){
 const cut=new Date(last(bars).t);
 if(r.endsWith('Y'))cut.setUTCFullYear(cut.getUTCFullYear()-parseInt(r));
 else cut.setUTCMonth(cut.getUTCMonth()-parseInt(r));
 return bars.slice(Math.max(0,bars.findLastIndex(p=>p.t<=+cut)));
}
// The price bars a range needs: 3Y and 5Y use the five-year weekly series, 1M, 3M and 1Y their own.
const barsFor=r=>longRanges.includes(r)?'5Y':r;
const haveBars=(sym,r)=>!!(D.bars[sym]?.[barsFor(r)]||(barsFor(r)!=='5Y'&&D.bars[sym]?.['5Y']));
// Loads what is missing for these symbols and range, then runs `then` (even when some loads failed: views fall back to what exists).
async function withBars(syms,r,then){
 await Promise.all([...new Set(syms)].filter(s=>!haveBars(s,r)).map(s=>loadBars(dataGet,s,barsFor(r),D)));
 refreshDerived();then();
}
function savedBars(sym){
 const weekly=D.bars[sym]?.['5Y'] || D.bars[sym]?.['1Y'] || (D.idxSeries[sym]?.['1Y']||[]).map(([t,c])=>({t,c}));
 const days=(D.sparkDays[sym]||[]).map((d,i)=>({t:(d+.5)*dayMs,c:SPK[sym][i]}));
 if(!days.length)return weekly;
 return weekly.filter(p=>p.t<days[0].t-dayMs*4).concat(days);
}
function rawCompanyBars(C,r){
 if(C.ch?.[r]&&!longRanges.includes(r))return C.ch[r];
 return cutBars(C.ch?.['5Y']||savedBars(C.sym),r);
}
function companyBars(C,r){
 const bars=rawCompanyBars(C,r);
 const end=last(bars),quote=C.Q.price;
 if(!Number.isFinite(quote))return bars;
 const latest={t:NOW,c:quote,quote:true};
 return Math.floor(end.t/dayMs)===Math.floor(NOW/dayMs)?bars.slice(0,-1).concat({...end,...latest}):bars.concat(latest);
}
function rangeNote(start,end,r){
 const short=r.endsWith('Y') && end-start<(parseInt(r)*365-10)*dayMs;
 return `${short?'Available · ':''}${historyDate(start)} – ${historyDate(end)}`;
}
function perfRows(tab,r){
 if(tab.k==='idx'&&r.endsWith('Y'))tab={...tab,chart:[...new Set([...tab.chart,...Object.keys(D.idxSeries)])]};
 const end=Math.max(...tab.chart.filter(hasPerf).map(s=>last(D.sparkDays[s])));
 const list=tab.chart.filter(hasPerf).map(sym=>{
   const bars=[...savedBars(sym)];
   const latest={t:(end+.5)*dayMs,c:mq(sym).price};
   if(last(bars).t===latest.t)bars.pop();
   bars.push(latest);
   let series=cutBars(bars,r);
   if(r==='1M'||r==='3M'){
     const days=D.sparkDays[sym],start=r==='1M'?last(days)-30:days[0];
     series=bars.slice(Math.max(0,bars.findLastIndex(p=>p.t<=(start+.5)*dayMs)));
   }
   return {sym,series};
 });
 // Avoid comparing total returns measured over different horizons.
 const earliest=Math.min(...list.map(a=>a.series[0].t));
 return list.filter(a=>a.series[0].t-earliest<10*dayMs).slice(0,5).map(({sym,series},i)=>{
   const base=series[0].c;
   return {sym,l:tab.k==='stocks'?sym:perfShort(mq(sym).name),color:SERIES_COLORS[i],t:series.map(p=>Math.floor(p.t/dayMs)),y:series.map(p=>isYld(sym)?(p.c-base)*100:(p.c/base-1)*100)};
 });
}
function benchmark(pts,sym){
 if(sym==='SPY')return null;
 const spy=savedBars('SPY'),values=[];
 let i=0;
 for(const p of pts){
   if(p.quote){values.push(QUOTE.SPY.price);continue}
   while(i+1<spy.length&&spy[i+1].t<=p.t+dayMs/2)i++;
   if(Math.abs(spy[i].t-p.t)>9*dayMs)return null;
   values.push(spy[i].c);
 }
 return values;
}
function chooseStocks(){
 const tab=perfTab();
 openDialog('Compare stocks',`<p>Choose up to five. Long ranges compare the series with the longest shared coverage.</p><div class="checks symbolchecks">${tab.syms.map(s=>`<label><input type="checkbox" value="${s}" ${tab.chart.includes(s)?'checked':''}>${badge(s)}${s}</label>`).join('')}</div><p role="alert" id="stockerr"></p>`,[{label:'Cancel',fn:closeDialog},{label:'Compare',pri:true,fn:()=>{
 const next=$$('.symbolchecks input:checked').map(i=>i.value);
 if(!next.length||next.length>5){$('#stockerr').textContent='Select one to five symbols.';return}
 tab.chart=next;store.set('comparison',next);closeDialog();swapPanel('perf',perfPanel());drawPerf();
 }}]);
}
const savedStocks=store.get('comparison',[]);
if(savedStocks.length&&savedStocks.length<=5&&savedStocks.every(s=>PERF_TABS.find(t=>t.k==='stocks').syms.includes(s)))PERF_TABS.find(t=>t.k==='stocks').chart=savedStocks;
const archive=[...new Map(Object.values(D.news).flat().map(n=>[n.title,n])).values()];
function storyButton(n){
 return `<button class="hd story" data-story="${archive.findIndex(x=>x.title===n.title)}">${esc(n.title)}</button>`;
}
function readingList(){
 const titles=store.get('reading',[]);
 return archive.filter(n=>titles.includes(n.title));
}
function openStory(n){
 const previous=store.get('reading',[]),saved=previous.includes(n.title);
 const related=FULLS.filter(s=>D.news[s]?.some(x=>x.title===n.title)||mentions(n.title).includes(s));
 const others=archive.filter(x=>x.title!==n.title&&x.site===n.site).slice(0,3);
 openDialog('Headline',`<div class="storydetail"><small>${esc(n.site)} · ${dFmt(n.publishedDate,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})} ET</small><h3>${esc(n.title)}</h3>${related.map(s=>`<a class="action" href="#analysis-${s.toLowerCase()}">${s} research</a>`).join('')}${/^https?:\/\//.test(n.url||'')?`<p><a class="action" href="${esc(n.url)}" target="_blank" rel="noopener noreferrer">Read at ${esc(n.site)} ↗</a></p>`:''}${others.length?`<small>More from ${esc(n.site)}</small>${others.map(storyButton).join('')}`:''}</div>`,[{label:'Close',fn:closeDialog},{label:saved?'Remove from saved':'Save headline',pri:true,fn:()=>{
 store.set('reading',saved?previous.filter(t=>t!==n.title):[n.title,...previous]);closeDialog();if(NS.sym==='Saved'&&S.view==='news')renderRoute();
 }}]);
 for(const a of $$('.storydetail a'))a.onclick=()=>closeDialog();
}
document.addEventListener('click',e=>{
 const button=e.target.closest('[data-story]');
 if(button)openStory(archive[Number(button.dataset.story)]);
});

