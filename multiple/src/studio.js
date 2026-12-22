
/* Shared navigation, local preferences and the multiple mark. */
const glyphs = {
  home:'M3 4h7v7H3zM14 4h7v4h-7zM3 15h7v5H3zM14 12h7v8h-7z',
  dash:'M3 19V5m0 14h18M6 14l4-5 4 3 6-7m-5 0h5v5',
  analysis:'M4 21V5l10-3v19M14 9h6v12M2 21h20M8 8h2M8 12h2M8 16h2M17 13h.2M17 17h.2',
  screen:'M3 6h8m4 0h6M3 12h2m4 0h12M3 18h12m4 0h2M15 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0M9 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0M19 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  earn:'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2M3 10h18M8 3v4m8-4v4M7 14h2m3 0h2m3 0h.1M7 17h2m3 0h2',
  options:'M4 4v16h16M5 16h6l8-11M6 7l4 5m4 3 4 2',
  macro:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2c-6 5-6 15 0 20 6-5 6-15 0-20Z',
  news:'M5 19V3h16v15a3 3 0 0 1-3 3H4a2 2 0 0 1-2-2V8h3m4 0h8M9 12h2m3 0h3M9 16h2m3 0h3',
  models:'M3 6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 9h18M3 14.5h18M9 9v11m6-11v11',
  portfolio:'M20 13a9 9 0 1 1-9-10v10zM15 2v7h7a9 9 0 0 0-7-7Z',
  watch:'M5 5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16l-7-5-7 5Z',
  plus:'M12 5v14M5 12h14', minus:'M5 12h14',close:'M6 6l12 12M6 18 18 6',
  up:'M5 18 18 5M6 5h12v12',down:'M5 6l13 13M6 19h12V7',
  right:'M4 12h16m-6-6 6 6-6 6',chev:'m9 6 6 6-6 6',back:'M20 12H4m6-6-6 6 6 6',
  expand:'M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5',shrink:'M9 4v5H4m11-5v5h5M4 15h5v5m6 0v-5h5',
  search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5',
  split:'M3 5.5a1.5 1.5 0 0 1 1.5-1.5h15A1.5 1.5 0 0 1 21 5.5v13a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5zM9 4v16',
  sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5',
  moon:'M21 13.5A9.2 9.2 0 0 1 10.5 3 9.1 9.1 0 1 0 21 13.5Z',
  help:'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0M9 9a3 3 0 1 1 4.5 2.6C12.4 12.2 12 13 12 14m0 3h.01',
  keypad:'M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2M6 9h.1m3.9 0h.1m3.9 0h.1m3.9 0h.1M6 12h.1m3.9 0h.1m3.9 0h.1m3.9 0h.1M8 15h8',
  info:'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0M12 11v5m0-9v.6',
  check:'m4 12 5 5L20 6', time:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
  menu:'M3 6h18M3 12h18M3 18h18',
  tune:'M4 7h9m4 0h3M4 17h3m4 0h9M17 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M11 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  compare:'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0M12 7.5v9M7.5 12h9',
  saved:'M4 4h16v17l-8-5-8 5zM9 10l2 2 4-4',
  dot:'M6 12h.1M12 12h.1M18 12h.1'
};
function icon(id,size=18){
  return `<svg class="ico" aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${glyphs[id] || ''}"/></svg>`;
}
const mark = `/*MARK*/`, lightMark = `/*MARKLIGHT*/`;
const menuGroups = [
  ['Explore',[['home','Overview'],['dash','Global markets'],['macro','Macro'],['news','News'],['earn','Earnings']]],
  ['Research',[['analysis','Company'],['compare','Compare'],['screen','Screener'],['models','Models'],['options','Options']]],
  ['Personal',[['watch','Watchlist'],['portfolio','Portfolio']]]
];
const titles = {notfound:'Page not found',disclaimer:'Disclaimer',home:'Market overview',dash:'Global markets',macro:'Macro indicators',news:'Market news',earn:'Earnings calendar',analysis:'Company research',compare:'Compare companies',screen:'Stock screener',models:'Valuation models',options:'Options pricer',watch:'Watchlist',portfolio:'Portfolio'};
// The date and time the numbers on screen were fetched; updateClock() runs after every load or refresh.
let snapDate, snapTime;
function updateClock() {
  snapDate = dFmt(NOW,{month:'short',day:'numeric',year:'numeric'});
  snapTime = dFmt(NOW,{hour:'numeric',minute:'2-digit'})+' ET';
  const chip = document.querySelector('.asof'); if (chip) chip.innerHTML = `<i></i>As of ${snapTime}`;
  const foot = document.querySelector('.notice > span'); if (foot) foot.innerHTML = `Reach Point Research &nbsp;·&nbsp; For information only. Data from ${snapDate}.`;
}
updateClock();
const miniBtn = (name,ico,attrs='') => `<button type="button" class="ib" aria-label="${esc(name)}" title="${esc(name)}" ${attrs}>${icon(ico,17)}</button>`;
function wave() {
  // Repeat the contours of the letterform at the base of the rail.
  return `<svg class="contours" role="presentation" aria-hidden="true" viewBox="0 0 220 160" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="sweep" x1="0" y1="0" x2="1" y2=".3"><stop stop-color="#3364db"/><stop offset=".55" stop-color="#789aff"/><stop offset="1" stop-color="#416fff"/></linearGradient></defs><g fill="none" stroke="url(#sweep)" stroke-width=".8">${Array.from({length:34},(_,i)=>{
    const f=i/33;
    return `<path d="M-12 ${65+f*85} C38 ${106+f*75} 68 ${-19+f*196} 124 ${48+f*62} S201 ${67-f*112} 245 ${12+f*75}" opacity="${.8-.52*f}"/>`;
  }).join('')}</g></svg>`;
}
function shellHtml(){
 return `<aside class="rail" id="rail" aria-label="Workspace">
  <a class="logotype" href="#home" aria-label="multiple home">${mark}<span>multiple</span></a>
  <nav id="nav" aria-label="Workspaces"></nav>
  <div class="brandart">${wave()}</div>
  <div class="railend"><button id="helpbtn" title="Keyboard shortcuts">${icon('keypad')}<span>Shortcuts</span><kbd>?</kbd></button>
  <button data-foot="about" title="About multiple">${icon('info')}<span>About multiple</span></button></div>
  </aside><button class="shade" tabindex="-1" aria-label="Close menu"></button>
  <div class="workspace"><header class="topbar">
    <button class="ib" id="sidebarbtn" aria-label="Toggle sidebar" aria-controls="rail">${icon('split',19)}</button>
    <a class="mobilebrand" href="#home" aria-label="multiple home">${mark}${lightMark}<span>multiple</span></a>
    <i class="vline"></i>
    <button class="ib" id="mobilesearch" aria-label="Search companies or tools">${icon('search',19)}</button>
    <div class="cmdw"><form class="cmd" id="cmdform" role="search" autocomplete="off">${icon('search',18)}<label for="cmd" class="sr">Find a ticker, company, or tool</label><input id="cmd" role="combobox" aria-expanded="false" aria-controls="sugg" aria-autocomplete="list" aria-describedby="cmdmsg" placeholder="Search ticker, company, or tool…" spellcheck="false" autocomplete="off" enterkeyhint="go"><kbd>⌘ K</kbd><button type="button" id="cancelsearch" aria-label="Close search">${icon('close',17)}</button></form><ul class="sugg" id="sugg" role="listbox" aria-label="Suggestions"></ul></div>
    <div class="barend"><div class="layoutpick" role="group" aria-label="Workspace density"><button data-density="classic">Classic</button><button data-density="pro">Pro</button></div><i class="vline"></i><button class="asof" data-foot="data" title="Data sources and timing"><i></i>As of ${snapTime}</button><i class="vline"></i>
    <button class="acct" id="acctbtn" type="button" aria-label="Sign in">Sign in</button><button class="ib" id="themebtn" title="Switch theme"></button></div>
  </header>
  <div id="tickerbar"></div>
  <div class="cmdmsg" id="cmdmsg" role="status" aria-live="polite"></div>
  <div id="content" tabindex="-1"><main id="screen" tabindex="-1"></main></div>
  <footer class="notice"><span>Reach Point Research &nbsp;·&nbsp; For information only. Data from ${snapDate}.</span><span class="fl"><button data-foot="method">Methodology</button><button data-foot="data">Data sources</button><button data-foot="legal">Disclaimer</button></span></footer></div>`;
}
function renderNav(){
  $('#nav').innerHTML=menuGroups.map(([g,links])=>`<section><h2>${g}</h2>${links.map(([k,name])=>`<a href="${navHref(k)}" title="${name}" aria-label="${name}" ${S.view===k?'aria-current="page"':''}>${icon(k,18)}<span>${name}</span>${NAV.find(n=>n[0]===k)?.[2]?`<small>${NAV.find(n=>n[0]===k)[2]}</small>`:''}</a>`).join('')}</section>`).join('');
}
function pageHeader(id){
 const dates = `<div class="date">${icon('earn',15)}<span>${snapDate}</span><i></i><span>${snapTime}</span></div>`;
 const action = id==='home' ? `<button class="action" id="customize" aria-label="Customize overview">${icon('tune',16)}<span>Customize</span></button>` : id==='analysis' ? `<div class="tickerjump">${FULLS.map(s=>`<a href="#analysis-${s}" ${s===AC?.sym?'aria-current="page"':''}>${s}</a>`).join('')}</div>` : '';
 return `<header class="pagehead"><div><h1>${titles[id]}</h1>${id!=='analysis'?dates:''}</div>${action}</header>`;
}
const smallScreen=()=>matchMedia('(max-width: 1030px)').matches;
function closeRail(){
 document.body.classList.remove('drawer');
 const btn=$('#sidebarbtn');
 if(btn)btn.setAttribute('aria-expanded',String(!smallScreen()&&!document.body.classList.contains('narrow')));
}
function bindStudio(){
 document.body.insertAdjacentHTML('beforeend','<datalist id="stocklist">'+KNOWN.map(s=>`<option value="${esc(s)}">${esc(NAMES[s])}</option>`).join('')+'</datalist>');
 bindPro();
 const changeRail=()=>{
   document.body.classList.toggle('drawer',false);
   document.body.classList.toggle('narrow',!smallScreen() && store.get('rail',false));
   closeRail();
 };
 changeRail();
 matchMedia('(max-width: 1030px)').addEventListener('change',changeRail);
 $('#mobilesearch').onclick=()=>{$('#cmd').focus()};
 $('#cancelsearch').onclick=()=>{$('#cmd').value='';$('#cmd').blur();$('#cmdmsg').classList.remove('on');$('#mobilesearch').focus()};
 $('#sidebarbtn').onclick=()=>{
  if(smallScreen()){
   document.body.classList.toggle('drawer');
   $('#sidebarbtn').setAttribute('aria-expanded',String(document.body.classList.contains('drawer')));
   if(document.body.classList.contains('drawer'))$('#nav a[aria-current]').focus();
  } else {
   store.set('rail',!document.body.classList.contains('narrow')); changeRail();
  }
 };
 $('.shade').onclick=closeRail;
 $('#rail').addEventListener('click',e=>{if(e.target.closest('a,button'))closeRail()});
 addEventListener('keydown',e=>{
   if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'&&!$('#dlg')){e.preventDefault();closeRail();$('#cmd').focus();$('#cmd').select()}
   if(e.key==='Escape'){
     if(document.body.classList.contains('drawer')){closeRail();$('#sidebarbtn').focus()}
     if(S.expanded&&S.view==='home') toggleExpand();
   }
   if(e.key==='Tab'&&$('#dlg')){
     const items=$$('#dlg button:not(:disabled),#dlg input:not(:disabled),#dlg select');
     if(e.shiftKey&&document.activeElement===items[0]){e.preventDefault();last(items).focus()}
     if(!e.shiftKey&&document.activeElement===last(items)){e.preventDefault();items[0].focus()}
   }
 });
 document.addEventListener('click',e=>{
   if(e.target.id==='dlg'&&!e.target.dataset.modal)closeDialog();
   const t=e.target.closest('[data-bookmark]');
   if(t){
     const sym=t.dataset.bookmark, old=store.get('watch',WATCH_DEFAULT);
     const add=!old.includes(sym);
     store.set('watch',add?[sym,...old]:old.filter(s=>s!==sym));
     t.innerHTML=bookmarkLabel(add);t.setAttribute('aria-pressed',String(add));
   }
 });
 new ResizeObserver(()=>VIEWS[S.view]?.resize?.()).observe($('#screen'));
 document.fonts.ready.then(()=>VIEWS[S.view]?.resize?.());
}


/* Tiny vector identifiers keep the quote lists easy to scan. */
const badges = {
  AAPL:`<path fill="currentColor" d="M16 1.3c.3 1.6-.4 3.1-1.3 4.1-1 1-2.3 1.7-3.7 1.5 0-1.3.4-2.7 1.4-3.7.9-1 2.3-1.8 3.6-1.9Zm4 7.5c-1.6 1-2.4 2.4-2.4 4.1 0 2.1 1.2 3.6 3.1 4.5-.6 1.6-1.4 3.1-2.4 4.4-.9 1.1-1.8 1.6-2.9 1.4-1.1-.2-2.2-1-3.5-1-1.5 0-2.5 1-3.9 1-1.3 0-2.5-1.1-3.5-2.6C2.8 18 1.7 14.3 2.3 11.4c.5-2.8 2.6-4.6 5-4.6 1.7 0 3.2 1 4.4 1s2.8-1.2 4.7-1.1c1.5 0 2.9.7 3.6 2.1Z"/>`,
  MSFT:`<path fill="#f35325" d="M1 1h10.3v10.3H1z"/><path fill="#81bc06" d="M12.7 1H23v10.3H12.7z"/><path fill="#05a6f0" d="M1 12.7h10.3V23H1z"/><path fill="#ffba08" d="M12.7 12.7H23V23H12.7z"/>`,
  NVDA:`<path fill="#76b900" d="M9.3 3H24v18H9.3v-2c-5-1.1-7.4-4.6-9.3-8 2.1-2.7 5.4-4.6 9.3-5v1.8C6.1 8.2 4 9.3 2.5 11c1.2 2.4 3.4 4.9 6.8 5.9v-2c-1.9-.8-3.3-2.3-4.1-3.8 1.1-1 2.4-1.7 4.1-1.8v2c-.8.1-1.3.4-1.6.6.4.7 1 1.3 1.6 1.6v-2.2l3.2 3.5 3.9-3.1c-1.8-1.8-4-2.6-7.1-2.4V7.8c3.7-.4 6.3.7 9.6 3.4l-6.6 5.3-3-1.6v2c4.1 1.2 7.8-.6 10.4-2.7l2.3 1.7c-4.2 3.2-8.4 4.2-12.7 3.1v2H24V3H9.3v3c5.3-.5 8.5 1 11.5 3.4l1.4-1.2C18.5 5 14 4.2 9.3 4.6z" fill-rule="evenodd"/>`,
  TSLA:`<path fill="#df1833" d="M1 4Q12-.4 23 4l-.6 1.6Q12 1.8 1.6 5.6ZM2 6.5q4-1.6 8-1.6L12 7l2-2.1q4 0 8 1.6l-1.6 3-2.9-1.4-3.1-.3L12 23 9.6 7.8l-3.1.3-2.9 1.4Z"/>`,
  AMZN:`<text x="5" y="16" font-family="Arial" font-size="21" font-weight="bold" fill="currentColor">a</text><path d="M2 17Q11 23 21 17m-3.2-.2 3.7-.5-.9 3.5" stroke="#f2970a" stroke-width="1.7" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
  GOOG:`<path fill="#4285f4" d="M22.6 12.25q0-1-.2-2.1H12v4.1h6q-.4 2.1-2.2 3.3v2.8h3.6q3.2-3 3.2-8.1"/> <path fill="#34a853" d="M12 23q4.5 0 7.4-2.65l-3.6-2.8Q14.3 18.6 12 18.6q-4.5 0-6.2-4.6H2.2v2.8A11 11 0 0 0 12 23"/> <path fill="#fbbc05" d="M5.8 14a6.5 6.5 0 0 1 0-4V7.2H2.2a11 11 0 0 0 0 9.6Z"/><path fill="#ea4335" d="M12 5.4q2.5 0 4.4 1.7l3.2-3.2a11.1 11.1 0 0 0-17.4 3.3L5.8 10Q7.5 5.4 12 5.4"/>`,
  META:`<path d="M12 12C8.1 4 5 4.6 3 9.9c-3.5 10 2.3 11 5 6.5L14 7.7C19 1 25.8 18.4 20 18.4c-3.4 0-5.5-5.3-8-8.3" fill="none" stroke="#146ef5" stroke-width="2.7" stroke-linecap="round"/>`,
  AMD:`<path fill="currentColor" d="M2 2h20v20l-6-6V8H8zm0 20V11l6-1v6h6v6z"/>`,
  ORCL:`<rect x="1.5" y="6" width="21" height="12" rx="6" stroke="#e42c21" stroke-width="3.3" fill="none"/>`,
  ANT:`<path d="m1 19 6-15h4l6 15h-4l-1-3H6l-1 3ZM7 13h4L9 8Zm7-9h4l6 15h-4Z" fill="currentColor" fill-rule="evenodd"/>`
};
function badge(sym){
  const glyph=badges[sym==='GOOGL'?'GOOG':sym];
  return `<span class="badgebox" aria-hidden="true">${glyph?`<svg viewBox="0 0 24 24">${glyph}</svg>`:esc(sym.slice(0,2))}</span>`;
}
function bookmarkLabel(on){return `${icon(on?'saved':'watch',16)}${on?'Watching':'Watch'}`}
// A file made here in the browser and saved by it; nothing is sent anywhere.
function downloadCsv(name,rows){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([toCsv(rows)],{type:'text/csv;charset=utf-8'}));a.download=name+'.csv';
 document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
// When the company next reports, where the quote says. An unconfirmed date is marked as an estimate.
function nextReportMetric(Q){
 const next=Q.nextEarnings;if(!next)return [];
 const when=next.estimated?' (est.)':next.time==='bmo'?' · before open':next.time==='amc'?' · after close':'';
 return [['Next report',dDay(next.date,{month:'short',day:'numeric'})+when]];
}
function companyHeader(C){
 const {sym,Q,PR}=C, saved=store.get('watch',WATCH_DEFAULT).includes(sym);
 return `<section class="sheet firm">
   <div class="firmhead">${badge(sym)}<div><h2>${esc(PR.companyName||Q.name)} <em>${esc(sym)}</em></h2><span>${[Q.exchange,PR.sector,PR.industry].filter(Boolean).map(esc).join(' · ')}</span></div>
   <div class="firmactions"><a class="action" href="#portfolio-${sym.toLowerCase()}">Add position</a><a class="action" href="#options-${sym.toLowerCase()}">Options</a><a class="action" href="#compare-${sym.toLowerCase()}">Compare</a><button class="action" data-bookmark="${esc(sym)}" aria-pressed="${saved}">${bookmarkLabel(saved)}</button>${C.full&&C.INC.length?`<a class="action primary" href="#models-dcf-${sym}">Open DCF ${icon('right',15)}</a>`:''}</div></div>
   <div class="metrics"><div><b>${px(Q.price)}</b><span class="${cl(Q.change)}">${sg(Q.change)} (${sg(Q.changesPercentage,2,'%')})</span></div>
   ${[['Market cap',big(Q.marketCap)],['P/E ratio',nf(Q.pe)],['Forward P/E',nf(Q.forwardPE)],['Volume',vol(Q.volume)],['52-week range',nf(Q.yearLow)+' – '+nf(Q.yearHigh)],...nextReportMetric(Q)].map(([k,v])=>`<div><span>${k}</span><b>${v}</b></div>`).join('')}</div>
 </section>`;
}
function quickQuote(sym){
 const row=extraQuotes.get(sym);
 if(!row) return '';
 if(row.price==null)return `<section class="sheet firm"><div class="firmhead">${badge(sym)}<div><h2>${esc(row.name)} <em>${esc(sym)}</em></h2><span>Earnings date · ${esc(row.date)}</span></div></div><div class="lightnote">This symbol appears in the earnings calendar only. <a class="tk" href="#earn">Open calendar</a></div></section>`;
 const c=row.changePercent??row.changesPercentage;
 return `<section class="sheet firm"><div class="firmhead">${badge(sym)}<div><h2>${esc(row.name)} <em>${esc(sym)}</em></h2><span>Quote · ${snapDate}</span></div></div>
 <div class="metrics"><div><b>${px(row.price)}</b><span class="${cl(c)}">${sg(c,2,'%')}</span></div><div><span>Market cap</span><b>${big(row.marketCap)}</b></div><div><span>Volume</span><b>${vol(row.volume)}</b></div></div>
 <div class="lightnote">This is a quote only. Open a company for its chart, financials and models.</div></section>`;
}

