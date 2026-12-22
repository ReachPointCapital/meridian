/* Market tabs: Home, Dashboard, Analysis, Macro, News. */
const m_ = (v, f) => (v == null || !isFinite(v) ? '—' : f(v));
const pcs = (v, d = 2) => m_(v, (x) => nf(x, d) + '%');

/* ---------- shared market panels ---------- */
function calPanel(n, span) {
  const ev = D.calendar.slice(0, n);
  return panel({ id: 'cal', fn: 'ECO', title: 'Economic calendar', meta: 'next ' + ev.length, span, body: table(['Date', 'Event', 'Impact'], ev.map((e) => tr([dDay(e.date, { month: 'short', day: 'numeric' }), { h: esc(e.event) + (e.country && e.country !== 'US' ? ` <span class="mut">${esc(e.country)}</span>` : ''), s: 'white-space:normal;text-align:left;min-width:96px' }, `<span class="badge ${e.impact === 'High' ? 'chk' : 'neu'}">${esc(String(e.impact).toUpperCase())}</span>`])), 'Economic calendar') });
}
function earnPanel(n, span) {
  const e = D.earnings.filter((x) => x.date >= TODAY).slice(0, n);
  return panel({ id: 'earnsoon', fn: 'EVTS', title: 'Earnings soon', meta: 'EPS estimate', span, body: table(['Date', 'Ticker', 'Est EPS', 'Cap'], e.map((x) => tr([dDay(x.date, { month: 'short', day: 'numeric' }), tk(x.symbol), nf(x.epsEstimate, 2), big(x.marketCap)])), 'Upcoming earnings') });
}
function moversPanel(id, fn, title, list, n) {
  const rows = list.slice(0, n);
  return panel({ id, fn, title, meta: 'today', body: table(['Ticker', 'Price', 'Chg', '3M', 'Vol'], rows.map((a) => tr([tk(a.symbol), nf(a.price), chgCell(a.changesPercentage), sparkCell(a.symbol), vol(a.volume)])), title) });
}
function watchMini(n) {
  const list = store.get('watch', WATCH_DEFAULT).filter(symOk).slice(0, n);
  return panel({ id: 'wmini', fn: 'WL', title: 'Watchlist', meta: list.length + ' symbols', tools: '<a class="btn sm" href="#watch">Edit</a>', body: table(['Ticker', 'Price', 'Chg', '3M'], list.map((s) => tr([tk(s), nf(QUOTE[s].price), chgCell(QUOTE[s].changesPercentage), sparkCell(s)])), 'Watchlist') });
}
function swapPanel(id, html, focusSel) {
  const el = $('[data-p="' + id + '"]'); if (!el) return;
  const t = document.createElement('template'); t.innerHTML = html.trim();
  el.replaceWith(t.content.firstElementChild);
  if (focusSel) { const f = $(focusSel); if (f) f.focus(); }
}

/* ---------- DASH: a few plain blocks on top (tranche_), then widget cards with tabs and period returns (Koyfin) ---------- */
const MAIN_TILES = [['^GSPC', 'S&P 500'], ['^NDX', 'Nasdaq 100'], ['^DJI', 'Dow'], ['^RUT', 'Russell 2000'], ['^VIX', 'VIX'], ['^TNX', '10-year yield']];
function mainTile(sym, name) {
  const m = D.macro.find((x) => x.symbol === sym); if (!m) return '';
  const c = m.changePercent, a = SPK[sym], p3 = a && a.length > 1 ? (last(a) / a[0] - 1) * 100 : null;
  return `<div class="htile" role="group" aria-label="${esc(name)} ${lvl(sym, m.price)}, ${c >= 0 ? 'up' : 'down'} ${Math.abs(c).toFixed(2)} percent today"><span class="ht-top"><b>${esc(name)}</b><span class="num ${cl(c)}">${arrow(c)} ${sg(c, 2, '%')}</span></span><span class="num ht-v">${lvl(sym, m.price)}</span><span class="ht-f">${sparkCell(sym)}${p3 == null ? '' : `<span class="num mut">3M ${sg(p3, 1, '%')}</span>`}</span></div>`;
}
const hblock = (title, sub, body, note) => `<section class="hb" aria-label="${esc(title)}"><h3 class="hb-h">${esc(title)}${sub ? ` <span class="hb-sub">${esc(sub)}</span>` : ''}</h3>${body}${note ? `<p class="hb-note">${note}</p>` : ''}</section>`;
const wpad = (h) => `<div class="wpad">${h}</div>`;
function curveMini() {
  const ys = sortedYields(); if (ys.length < 2) return '';
  const W = 360, H = 92, pad = 8, v = ys.map((y) => y.yield), mn = Math.min(...v), mx = Math.max(...v), sp = (mx - mn) || 1;
  const X = (i) => pad + (W - 2 * pad) * i / (ys.length - 1), Y = (val) => pad + (H - 2 * pad - 14) * (1 - (val - mn) / sp);
  const d = ys.map((y, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(y.yield).toFixed(1)).join('');
  const f = ys[0], l = ys[ys.length - 1];
  return `<svg class="hcurve" viewBox="0 0 ${W} ${H}" role="img" aria-label="Treasury yields from ${f.maturity} at ${f.yield.toFixed(2)} percent to ${l.maturity} at ${l.yield.toFixed(2)} percent"><path d="${d}" fill="none" stroke="var(--acc)" stroke-width="1.8" stroke-linejoin="round"/>${ys.map((y, i) => `<circle cx="${X(i).toFixed(1)}" cy="${Y(y.yield).toFixed(1)}" r="2.4" fill="var(--acc)"/>`).join('')}<text x="${pad}" y="${H - 2}" fill="var(--ink3)" font-family="var(--mono)" font-size="10">${esc(f.maturity)}</text><text x="${W - pad}" y="${H - 2}" text-anchor="end" fill="var(--ink3)" font-family="var(--mono)" font-size="10">${esc(l.maturity)}</text></svg>`;
}

/* The Markets card: one table with tabs. Each row is a market symbol; the chart beside it draws the symbols listed in `chart`. */
const PERF_TABS = [
  { k: 'idx', label: 'Indices', syms: ['^GSPC', '^NDX', '^DJI', '^RUT', '^VIX', '^FTSE', '^GDAXI', '^FCHI', '^N225', '^HSI', '000001.SS', '^KS11', '^BSESN', '^AXJO'], chart: ['^GSPC', '^FTSE', '^GDAXI', '^N225', '^HSI'] },
  { k: 'rate', label: 'Rates', syms: ['^IRX', '^TNX', '^TYX'], chart: ['^IRX', '^TNX', '^TYX'], bp: true },
  { k: 'com', label: 'Commodities', syms: ['GC=F', 'SI=F', 'HG=F', 'PL=F', 'CL=F', 'BZ=F', 'NG=F', 'ZC=F', 'ZW=F', 'ZS=F', 'KC=F'], chart: ['GC=F', 'SI=F', 'CL=F', 'NG=F', 'HG=F'] },
  { k: 'fx', label: 'Currencies', syms: ['EURUSD=X', 'GBPUSD=X', 'USDJPY=X', 'USDCAD=X', 'AUDUSD=X', 'USDCHF=X', 'CNY=X', 'KRW=X', 'INR=X'], chart: ['EURUSD=X', 'GBPUSD=X', 'USDJPY=X', 'USDCAD=X', 'AUDUSD=X'] },
  { k: 'stocks', label: 'Stocks', syms: ['SPY',...FULLS], chart: ['SPY','MSFT','NVDA','AMZN','GOOG'] },
  { k: 'cry', label: 'Crypto', syms: ['BTC-USD', 'ETH-USD', 'SOL-USD', 'XRP-USD', 'ADA-USD', 'DOGE-USD', 'BNB-USD', 'LINK-USD'], chart: ['BTC-USD', 'ETH-USD', 'SOL-USD', 'XRP-USD', 'ADA-USD'] },
];
const perfTab = () => PERF_TABS.find((t) => t.k === S.mtab) || PERF_TABS[0];
// today's quote for a symbol, from whichever list carries it
function mq(sym) {
  let x;
  if ((x = D.globalIndices.find((r) => r.symbol === sym))) return { name: x.name, price: x.price, chg: x.changePercent };
  if ((x = D.commodities.find((r) => r.symbol === sym))) return { name: x.name, price: x.price, chg: x.changePercent };
  if ((x = D.forex.find((r) => r.symbol === sym))) return { name: x.pair, price: x.rate, chg: x.changePercent };
  if ((x = D.crypto.find((r) => r.symbol === sym))) return { name: x.name, price: x.price, chg: x.changePercent };
  if ((x = D.macro.find((r) => r.symbol === sym))) return { name: x.label, price: x.price, chg: x.changePercent };
  if(QUOTE[sym])return {name:sym,price:QUOTE[sym].price,chg:QUOTE[sym].changesPercentage};
  return null;
}
const hasPerf = (sym) => mq(sym) && SPK[sym] && SPK[sym].length > 1 && D.sparkDays[sym];
const isYld = (sym) => !!YIELD_SYMS[sym];
// move over the last week, month, three months or year; a yield moves in basis points, everything else in percent
function perfRet(sym, k, price) {
  const b = D.base[sym] && D.base[sym][k]; if (!b || price == null || !isFinite(price)) return null;
  return isYld(sym) ? (price - b) * 100 : (price / b - 1) * 100;
}
function perfDay(sym, q) { if (!q) return null; return isYld(sym) ? (q.price - q.price / (1 + q.chg / 100)) * 100 : q.chg; }
const perfCell = (v, yld, withArrow) => (v == null || !isFinite(v) ? { h: '<span class="mut">—</span>', c: 'mut' } : { h: `${withArrow ? arrow(v) + ' ' : ''}${sg(v, yld ? (withArrow ? 1 : 0) : (withArrow ? 2 : 1), yld ? ' bp' : '%')}`, c: cl(v) });
const perfLast = (sym, p) => (/-USD$/.test(sym) ? px(p) : /=X$/.test(sym) ? nf(p, p >= 50 ? 2 : 4) : lvl(sym, p));
function mktPanel() {
  const tab = perfTab(), rows = tab.syms.filter(hasPerf).map((sym) => {
    const q = mq(sym), y = isYld(sym);
    return tr([esc(q.name), perfLast(sym, q.price), perfCell(perfDay(sym, q), y, true), perfCell(perfRet(sym, 0, q.price), y), perfCell(perfRet(sym, 1, q.price), y), perfCell(perfRet(sym, 2, q.price), y), perfCell(perfRet(sym, 3, q.price), y), sparkCell(sym)]);
  });
  return panel({ id: 'mk', fn: 'MKT', title: 'Markets', meta: `${rows.length} ${tab.label.toLowerCase()}`, tools: seg('Market group', PERF_TABS.map((t) => [t.k, t.label]), tab.k, 'data-mtab'), body: rows.length ? table(['Name', 'Last', '1D', '1W', '1M', '3M', '1Y', 'Trend'], rows, tab.label + ', price and return over several periods') : note('Prices and history for this group are unavailable right now. Try again in a minute.') });
}

/* The Performance card: the tab's chart symbols, each rebased to zero at the start of the range. */
function perfPanel() {
  const tab = perfTab(), R = S.perfRange || '3M';
  return panel({ id: 'perf', fn: 'PERF', title: 'Performance', meta: tab.bp ? 'Yield change · bp' : 'Price return · %', tools: (tab.k==="stocks"?'<button class="btn sm" data-stockpick>Choose</button>':"")+seg('Range', priceRanges.map(r=>[r,r]), R, 'data-prng'), body: `<div id="perfro"></div><div class="historyline" ${['1M','3M'].includes(R)?'hidden':''}><span id="coverage"></span></div><div id="perfbox" class="cbox3 perfbox"></div>` });
}
const perfShort = (n) => n.replace('Crude Oil WTI', 'WTI oil').replace('3M T-Bill Yield', '3M bill').replace('Natural Gas', 'Nat gas').replace('Shanghai Composite', 'Shanghai');
function drawPerf() {
  const box = $('#perfbox'); if (!box) return;
  const tab = perfTab(), R = S.perfRange || '3M', rows = perfRows(tab, R), ro = $('#perfro');
  if (!rows.length) { box.innerHTML = '<p class="note">The performance chart is unavailable right now.</p>'; if (ro) ro.innerHTML = ''; const cov = $('#coverage'); if (cov) cov.textContent = ''; return; }
  const from=Math.min(...rows.map(r=>r.t[0]))*dayMs, until=Math.max(...rows.map(r=>last(r.t)))*dayMs;
  $('#coverage').textContent=rangeNote(from+dayMs/2,until+dayMs/2,R)+(tab.k==='idx'&&rows.every(r=>D.idxSeries[r.sym])?' · US indices':rows.length<tab.chart.length?' · '+rows.length+' with longest history':'');
  ro.style.setProperty('--series',rows.length);
  ro.innerHTML=rows.map(r=>`<button type="button" style="--series-color:${r.color}" title="Highlight ${esc(r.l)}"><span>${esc(r.l)}</span><b></b></button>`).join('');
  const W = box.clientWidth, H = box.clientHeight; if (!W || !H) return;
  const suf = tab.bp ? ' bp' : '%', pad = { l: 10, r: tab.bp ? 65 : 54, t: 12, b: 38 };
  const tmin = Math.min(...rows.map((r) => r.t[0])), tmax = Math.max(...rows.map((r) => last(r.t)));
  const days = [...new Set(rows.flatMap((r) => r.t))].sort((a, b) => a - b), n = days.length;
  const all = rows.flatMap((r) => r.y); let mn = Math.min(0, ...all), mx = Math.max(0, ...all);
  const sp0 = (mx - mn) || 1; mn -= sp0 * 0.06; mx += sp0 * 0.06;
  const raw = (mx - mn) / 6, step = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000].find((s) => s >= raw) || 1000, dec = step < 1 ? 1 : 0;
  const X = (d) => pad.l + (W - pad.l - pad.r) * (d - tmin) / ((tmax - tmin) || 1), Y = (v) => pad.t + (H - pad.t - pad.b) * (1 - (v - mn) / (mx - mn));
  const ms = (d) => (d + 0.5) * 86400000;
  const fmt = v => v == null ? '—' : sg(v, tab.bp ? 1 : 2, suf);
  const date = d => dFmt(ms(d), tmax-tmin>360?{month:'short',year:'2-digit'}:{ month:'short', day:'numeric' });
  const bottom = H-pad.b, right = W-pad.r;
  let grid = '';
  for(let k=Math.ceil(mn/step);k<=Math.floor(mx/step);k++){
    const v=k*step, y=Y(v);
    grid += `<line x1="${pad.l}" x2="${right}" y1="${y}" y2="${y}" stroke="var(--${k?'plotline':'ink3'})" opacity="${k?1:.6}" stroke-dasharray="${k?'3 5':'none'}"/><text x="${right+9}" y="${y+4}">${sg(v,dec,suf)}</text>`;
  }
  const count = Math.max(3,Math.min(8,Math.floor((right-pad.l)/92)+1));
  for(let i=0;i<count;i++){
    const d=Math.round(tmin+(tmax-tmin)*i/(count-1));
    grid+=`<text x="${X(d)}" y="${H-12}" text-anchor="${!i?'start':i===count-1?'end':'middle'}">${date(d)}</text>`;
  }
  const line = r => r.t.map((d,i)=>(i?'L':'M')+X(d).toFixed(2)+' '+Y(r.y[i]).toFixed(2)).join('');
  const aria = tab.label+' '+R+'. Use arrow keys to explore dates. '+rows.map(r=>r.l+' '+fmt(last(r.y))).join(', ');
  box.innerHTML=`<svg viewBox="0 0 ${W} ${H}" tabindex="0" role="img" aria-label="${esc(aria)}">
    <defs><linearGradient id="perfshade" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".17"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>
    <g fill="var(--ink3)">${grid}</g><path id="perfarea" fill="url(#perfshade)"/>
    <g id="perflines">${rows.map(r=>`<path d="${line(r)}" fill="none" stroke="${r.color}" stroke-linecap="round" stroke-linejoin="round"/>`).join('')}</g>
    <line id="perfcur" y1="${pad.t}" y2="${bottom}" stroke="var(--ink2)" stroke-dasharray="3 3" opacity="0"/>
    ${rows.map(r=>`<circle fill="${r.color}" stroke="var(--panel)" stroke-width="1.5" r="3.6"/>`).join('')}
    <g id="perfdate" visibility="hidden"><rect width="62" height="22" rx="4" fill="var(--ink)"/><text x="31" y="15" text-anchor="middle" fill="var(--panel)"></text></g></svg>`;
  const svg=box.querySelector('svg'),cur=$('#perfcur',box),tag=$('#perfdate',box);
  const paths=[...svg.querySelectorAll('#perflines path')], dots=svg.querySelectorAll('circle'), buttons=[...ro.children];
  const focus = i => {
    const pick=i<0?0:i;
    paths.forEach((p,j)=>{
      p.setAttribute('stroke-width',pick===j?2.35:1.55);
      p.setAttribute('opacity',i<0?(j ? .8 : 1):i===j?1:.16);
      dots[j].setAttribute('opacity',i<0||i===j?1:.25);
    });
    paths[pick].parentNode.append(paths[pick]);
    $('#perfshade',box).style.color=rows[pick].color;
    $('#perfarea',box).setAttribute('d',line(rows[pick])+' L'+right+' '+bottom+' L'+X(rows[pick].t[0])+' '+bottom+' Z');
  };
  let selected=rows.findIndex(r=>r.sym===S.perfFocus);
  const select=i=>{
    selected=i; S.perfFocus=rows[i]?.sym;
    buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)));
    focus(i);
  };
  buttons.forEach((b,j)=>{
    b.onclick=()=>select(selected===j?-1:j);
    b.onpointerenter=e=>{if(e.pointerType==='mouse')focus(j)};
    b.onpointerleave=()=>focus(selected);
  });
  select(selected);
  function show(index){
    const active=index!=null, i=active?Math.max(0,Math.min(n-1,index)):n-1;
    S.perfIdx=active?i:null;
    const day=days[i], x=X(day);
    cur.setAttribute('x1',x);cur.setAttribute('x2',x);cur.setAttribute('opacity',active?'1':'0');
    tag.setAttribute('visibility',active?'visible':'hidden');
    tag.setAttribute('transform',`translate(${Math.max(0,Math.min(right-62,x-31))},${H-27})`);
    tag.lastElementChild.textContent=date(day);
    rows.forEach((r,j)=>{
      const k=r.t.findLastIndex(d=>d<=day),v=r.y[k];
      buttons[j].lastElementChild.textContent=fmt(v);
      dots[j].setAttribute('visibility',k<0?'hidden':'visible');
      dots[j].setAttribute('cx',x);dots[j].setAttribute('cy',Y(v??0));
    });
  }
  show(null);
  svg.addEventListener('pointerleave',()=>show(null));
  svg.addEventListener('blur',()=>show(null));
  svg.addEventListener('pointermove', (e) => { const b = svg.getBoundingClientRect(), x = (e.clientX - b.left) * (W / b.width), d = tmin + (x - pad.l) / (W - pad.l - pad.r) * (tmax - tmin); let bi = 0; days.forEach((dd, i) => { if (Math.abs(dd - d) < Math.abs(days[bi] - d)) bi = i; }); show(bi); });
  svg.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); show((S.perfIdx == null ? n - 1 : Math.min(S.perfIdx, n - 1)) + (e.key === 'ArrowLeft' ? -1 : 1)); } });
}

const shortsPanel = () => panel({ id: 'sh', fn: 'SI', title: 'Most shorted', body: D.shorts.length ? table(['Ticker', 'Name', 'Price', 'Chg'], D.shorts.slice(0, 10).map((x) => tr([tk(x.ticker), `<span class="mut" style="font-family:var(--sans)">${esc(String(x.name).slice(0, 22))}</span>`, nf(x.price), chgCell(x.changePercent)])), 'Most shorted stocks') : note('Short interest is not available yet.') });

// The one-year and longer ranges draw from price history that is only fetched when a chart asks for it.
function loadPerf() {
  const tab = perfTab(), range = S.perfRange || '3M';
  if (range !== '1Y' && !longRanges.includes(range)) return;
  const wanted = tab.chart.filter((s) => !haveBars(s, range));
  if (!wanted.length) return;
  withBars(wanted, range, () => { if (S.view === 'dash' && perfTab() === tab && (S.perfRange || '3M') === range) { swapPanel('perf', perfPanel()); drawPerf(); } });
}

VIEWS.dash = {
  label: 'Dashboard',
  render() {
    const ys = sortedYields(), y2 = ys.find((y) => y.maturity === '2Y'), y10 = ys.find((y) => y.maturity === '10Y');
    const spread = y2 && y10 ? (y10.yield - y2.yield) * 100 : null;
    // With the yield feed down there is no curve to describe.
    const curveNote = ys.length < 2 ? '' : `${ys[0].maturity} ${ys[0].yield.toFixed(2)}% → ${last(ys).maturity} ${last(ys).yield.toFixed(2)}%.${spread == null ? '' : ` The 10-year yield is ${Math.abs(spread).toFixed(0)} bp ${spread >= 0 ? 'above' : 'below'} the 2-year, so the curve ${spread >= 0 ? 'slopes upward' : 'is inverted'}.`}`;
    const curve = panel({ id: 'yc', fn: 'YC', title: 'Treasury yield curve', meta: 'par yields', body: curveNote ? wpad(curveMini() + `<p class="hb-note">${curveNote}</p>`) : note('Treasury yields are unavailable right now.') });
    const more = `<details class="more"><summary><span class="hb-h">More detail</span><span class="hb-sub">the most shorted stocks, and what goes into Fear &amp; Greed</span></summary>
      <div class="two" style="margin-top:12px"><div class="col">${shortsPanel()}</div><div class="col">${fearPanel(true, 'fearx')}</div></div></details>`;
    return `<div class="dh">
      
      ${hblock('At a glance', 'daily change', `<div class="htiles">${MAIN_TILES.map((t) => mainTile(t[0], t[1])).join('')}</div>`)}
      <div class="kgrid">${mktPanel()}${perfPanel()}</div>
      <div class="kgrid3">${curve}${fearPanel(false)}${calPanel(6)}</div>
      ${more}</div>`;
  },
  mount() {
    drawPerf(); loadPerf();
    // Short interest is only asked for by this page and the screener.
    if (!D.shorts.length) loadSections(dataGet, ['shorts'], LIVE.ctx, D).then(() => { refreshDerived(); if (S.view === 'dash' && D.shorts.length) swapPanel('sh', shortsPanel()); });
  },
  resize() { drawPerf(); },
  click(t) {
    if(t.hasAttribute('data-stockpick'))return chooseStocks();
    if (t.dataset.mtab) { S.mtab = t.dataset.mtab; S.perfIdx = null; swapPanel('mk', mktPanel(), '[data-mtab="' + t.dataset.mtab + '"]'); swapPanel('perf', perfPanel()); drawPerf(); loadPerf(); }
    else if (t.dataset.prng) { S.perfRange = t.dataset.prng; S.perfIdx = null; swapPanel('perf', perfPanel(), '[data-prng="' + t.dataset.prng + '"]'); drawPerf(); loadPerf(); }
  },
};

/* ---------- ANALYSIS ---------- */
function actx(sym) {
  const Q = QUOTE[sym]; if (!Q) return null;
  const f = D.full[sym], fn = D.fin[sym];
  return {
    sym, Q, full: !!f, ch: f ? f.ch : (D.bars[sym] && Object.keys(D.bars[sym]).length) ? D.bars[sym] : hasPerf(sym) ? {} : null, AN: f && f.analyst && (f.analyst.numberOfAnalysts > 0 || (f.analyst.strongBuy + f.analyst.buy + f.analyst.hold + f.analyst.sell + f.analyst.strongSell) > 0) ? f.analyst : null, KS: fn ? fn.keyStats : null,
    PR: Object.assign({ symbol: sym, companyName: Q.name || sym, description: '', sector: '', industry: '' }, f && f.profile),
    INC: fn ? hasData(fn.incomeStatement) : [], CF: fn ? hasData(fn.cashFlow) : [], BS: fn ? hasData(fn.balanceSheet) : [],
    EARN: (f && f.earnings) || [], PEERS: (f && f.peers) || [],
  };
}
const epsLegend = (list, actual) => `<div class="leg"><span><i style="border-color:var(--s1)"></i>${actual}</span><span><i style="border-color:var(--line2)"></i>Estimate</span>${list.some((x) => x.epsActual < 0 || x.epsEstimate < 0) ? '<span><i style="border-color:var(--down)"></i>Red: a loss</span>' : ''}</div>`;
// One row per reported quarter. A loss shows as a red bar the same size as a profit of that amount.
function epsRows(list) {
  const bars = epsBars(list), eps = (v) => (v == null ? 'not reported' : v);
  return list.map((x, i) => `<div class="eq"><span class="mut">${dDay(x.date.slice(0, 10), { month: 'short', year: '2-digit' })}</span><span class="eb" role="img" aria-label="Actual ${eps(x.epsActual)}, estimate ${eps(x.epsEstimate)}"><i class="a${bars[i].aNeg ? ' neg' : ''}" style="width:${bars[i].a}%"></i><i class="e${bars[i].eNeg ? ' neg' : ''}" style="width:${bars[i].e}%"></i></span><span class="${cl(x.surprisePercent)}">${x.surprisePercent == null ? '—' : arrow(x.surprisePercent) + ' ' + sg(x.surprisePercent * 100, 1, '%')}</span></div>`).join('');
}
let AC = null;
const APANELS = {
  hdr(C) {
    const { Q, PR } = C, c = Q.change, cp = Q.changesPercentage;
    const pos52 = Q.yearHigh > Q.yearLow ? (Q.price - Q.yearLow) / (Q.yearHigh - Q.yearLow) : 0.5, posDay = Q.high > Q.low ? (Q.price - Q.low) / (Q.high - Q.low) : 0.5;
    const rng = (a, b, p, lab) => `<span class="rng span" role="img" aria-label="${lab} ${nf(a)} to ${nf(b)}, price at ${Math.round(p * 100)} percent"><i style="left:${(Math.max(0, Math.min(1, p)) * 100).toFixed(1)}%"></i></span><div class="rl"><span>${nf(a)}</span><span>${nf(b)}</span></div>`;
    return panel({ id: 'hdr', fn: 'DES', title: `${esc(PR.symbol)} · ${esc(PR.companyName)}`, tools: (Q.marketState ? chip(esc(String(Q.marketState).replace('REGULAR', 'REGULAR SESSION')), 'ok') : '') + chip('Quote as of ' + dFmt(NOW, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' ET', 't1'),
      body: `<div class="hdr"><div><div class="sym">${esc(PR.symbol)}</div><div class="nm">${esc(PR.companyName)}</div><div class="chips">${Q.exchange ? chip(esc(Q.exchange)) : ''}${PR.sector ? chip(esc(PR.sector)) : ''}${PR.industry ? chip(esc(PR.industry)) : ''}</div></div>
      <div><div class="bigpx">${nf(Q.price)}</div><div class="chg ${cl(c)}">${arrow(c)} ${sg(c)} (${sg(cp, 2, '%')})</div><div class="mut num" style="font-size:10.5px;margin-top:3px">Prev close ${nf(Q.previousClose)} · Open ${nf(Q.open)}</div></div>
      <div class="mgrid"><div class="m"><small>Day range</small>${rng(Q.low, Q.high, posDay, 'Day range')}</div><div class="m"><small>52-week range</small>${rng(Q.yearLow, Q.yearHigh, pos52, '52 week range')}</div>
      <div class="m"><small>Market cap</small><span>${big(Q.marketCap)}</span></div><div class="m"><small>P/E · Fwd</small><span>${nf(Q.pe, 1)} · ${nf(Q.forwardPE, 1)}</span></div><div class="m"><small>EPS (ttm)</small><span>${nf(Q.eps)}</span></div>
      <div class="m"><small>Div yield</small><span>${pcs(Q.dividendYield)}</span></div><div class="m"><small>Beta</small><span>${nf(C.KS && C.KS.beta)}</span></div><div class="m"><small>Volume</small><span>${vol(Q.volume)}${Q.avgVolume ? ` <span class="mut">/ ${vol(Q.avgVolume)} avg</span>` : ''}</span></div></div></div>` });
  },
  chart(C) {
    const bars = { '1D': '5-minute', '1W': 'hourly', '1M': 'daily', '3M': 'daily' }[S.range] || 'weekly', series=companyBars(C,S.range), drawable=series.length>1, vsOk=drawable&&!intraday(S.range)&&!!benchmark(series,C.sym);
    const waiting = S.loadingRange === S.range ? 'Loading prices…' : intraday(S.range) ? 'Intraday prices are unavailable for this symbol right now.' : 'Price history for this range is unavailable right now.';
    return panel({ id: 'chart', fn: 'GP', title: 'Price', meta: C.full?`${S.range} · ${bars} bars`:'Price history', tools: `<span class="seg many" role="group" aria-label="Chart range">${companyRanges.map((r) => `<button type="button" data-range="${r}" aria-pressed="${S.range === r}">${r}</button>`).join('')}</span><span class="seg"><button type="button" data-vs aria-pressed="${S.vs && vsOk}" ${vsOk ? '' : 'disabled'} aria-label="Compare against SPY over this range">vs SPY</button></span>`,
      body: !drawable ? note(waiting, 'info') : (longRanges.includes(S.range)||(!C.full&&!intraday(S.range))?`<div class="historyline">${rangeNote(series[0].t,last(series).t,S.range)}</div>`:'')+'<div id="cbox"></div><div class="leg" id="leg"></div><div id="readout" aria-live="off">Hover, or use the left and right arrow keys on the chart, to read a value.</div>' });
  },
  stats(C) {
    const { Q, AN, KS } = C;
    return panel({ id: 'stats', fn: 'KEY', title: 'Key statistics', body: kvRows([
      ['Open', nf(Q.open)], ['Prev close', nf(Q.previousClose)], ['Day high', nf(Q.high)], ['Day low', nf(Q.low)], ['Volume', vol(Q.volume)], ['Avg volume', vol(Q.avgVolume)],
      ['Market cap', big(Q.marketCap)], ['Enterprise value', big((AN && AN.enterpriseValue) || (KS && KS.enterpriseValue))], ['P/E (ttm)', nf(Q.pe, 1)], ['Forward P/E', nf(Q.forwardPE, 1)],
      ['PEG', nf(AN && AN.pegRatio)], ['Price/book', nf(Q.priceToBook != null ? Q.priceToBook : KS && KS.priceToBook, 1)], ['EV/Revenue', nf(KS && KS.evToRevenue)], ['EV/EBITDA', nf(KS && KS.evToEbitda, 1)],
      ['Beta', nf(KS && KS.beta)], ['Dividend yield', pcs(Q.dividendYield)], ['Short ratio', nf((AN && AN.shortRatio) || (KS && KS.shortRatio))], ['Shares out', m_(KS && KS.sharesOutstanding, (x) => (x / 1e9).toFixed(2) + 'B')],
      ['Gross margin', m_(KS && KS.grossMargins, (x) => nf(x * 100, 1) + '%')], ['Operating margin', m_(KS && KS.operatingMargins, (x) => nf(x * 100, 1) + '%')], ['Net margin', m_(KS && KS.profitMargins, (x) => nf(x * 100, 1) + '%')], ['Revenue growth', m_(AN && AN.revenueGrowth, (x) => sg(x * 100, 1, '%'))]]) });
  },
  analyst(C) {
    const { AN, Q } = C, tot = AN.strongBuy + AN.buy + AN.hold + AN.sell + AN.strongSell;
    const cols = [['Strong buy', AN.strongBuy, 'var(--up)'], ['Buy', AN.buy, 'color-mix(in srgb,var(--up) 60%,var(--ink3))'], ['Hold', AN.hold, 'var(--ink3)'], ['Sell', AN.sell, 'color-mix(in srgb,var(--down) 65%,var(--ink3))'], ['Strong sell', AN.strongSell, 'var(--down)']];
    const lo = AN.targetLowPrice, hi = AN.targetHighPrice, rg = (hi - lo) || 1, pxp = Math.max(0, Math.min(100, ((Q.price - lo) / rg) * 100)), mp = ((AN.targetMeanPrice - lo) / rg) * 100, up = (AN.targetMeanPrice / Q.price - 1) * 100;
    return panel({ id: 'analyst', fn: 'ANR', title: 'Analysts', meta: `${tot} ratings · ${AN.numberOfAnalysts} price targets`, body: `<div class="pad"><div class="rstack" role="img" aria-label="Ratings: ${cols.map((c) => c[0] + ' ' + c[1]).join(', ')}">${cols.map((c) => `<i style="flex:${c[1]};background:${c[2]}"></i>`).join('')}</div>
      <div class="ratings">${cols.map((c) => `<span><b>${c[1]}</b>${c[0]}</span>`).join('')}</div><div style="margin-top:10px;display:flex;justify-content:space-between;font:500 11px var(--mono)"><span class="mut">Consensus</span><span>${esc(String(AN.recommendation || '—').replace(/_/g, ' ').toUpperCase())}</span></div>
      <div class="pt-track" role="img" aria-label="Price target low ${lo}, mean ${nf(AN.targetMeanPrice)}, high ${hi}; price ${nf(Q.price)}"><i class="px" style="left:${pxp.toFixed(1)}%"></i><em style="left:${pxp.toFixed(1)}%;color:var(--acc)">PX</em><i style="left:${mp.toFixed(1)}%;height:8px;top:-2px;background:var(--ink2)"></i><em style="left:${mp.toFixed(1)}%;top:10px">MEAN</em></div>
      <div class="rl" style="margin-top:12px"><span>Low ${px(lo)}</span><span>Mean ${px(AN.targetMeanPrice)}</span><span>High ${px(hi)}</span></div><div style="margin-top:6px;font:500 11px var(--mono)" class="${cl(up)}">${arrow(up)} ${sg(up, 1, '%')} to the mean target</div></div>` });
  },
  signals(C) {
    const { Q, AN, EARN } = C;
    const say = (r) => (r.word ? esc(r.word) : r.of ? `${r.beats} of ${r.of} beat` : r.level ? `${sg(r.pct, 1, '%')} (${nf(r.level)})` : Math.round(r.pct) + '% of range');
    const rows = signalRows(Q, AN, EARN).map((r) => [r.label, r.tone, say(r)]);
    if (!rows.length) return '';
    const cnt = { bull: 0, bear: 0, neu: 0 }; rows.forEach((r) => { cnt[r[1]]++; });
    const L = { bull: 'BULLISH', bear: 'BEARISH', neu: 'NEUTRAL' };
    return panel({ id: 'signals', fn: 'SIG', title: 'Signals', meta: 'illustrative', body: `<div class="sum">${cnt.bull} bullish · ${cnt.bear} bearish · ${cnt.neu} neutral</div>${rows.map((r) => `<div class="sig"><span class="badge ${r[1]}">${L[r[1]]}</span><span>${r[0]}</span><span class="num mut">${r[2]}</span></div>`).join('')}` });
  },
  fin(C) {
    const { INC, CF } = C, yrs = INC.map(fy);
    // 'n/m' (not meaningful) where the year before was a loss or nothing.
    const g = (a, k, i) => (i ? growth(a[i][k], a[i - 1][k]) ?? 'n/m' : null);
    const heat = (v) => (v == null ? '' : ` hc ${cl(v)}" style="--h:${Math.min(32, Math.abs(v) * 1.6).toFixed(0)}%`);
    const grow = (label, arr) => `<tr class="sub"><td>${label}</td>${arr.map((v) => (typeof v !== 'number' ? `<td class="mut">${v || '—'}</td>` : `<td class="${cl(v)}${heat(v)}">${arrow(v) + ' ' + sg(v, 1, '%')}</td>`)).join('')}<td></td></tr>`;
    const pctRow = (label, arr) => `<tr class="sub"><td>${label}</td>${arr.map((v) => `<td>${nf(v, 1)}%</td>`).join('')}<td></td></tr>`;
    const row = (label, vals, sp, col) => `<tr><td>${label}</td>${vals.map((v) => `<td>${v}</td>`).join('')}<td>${sp ? spark(sp, col || 'var(--s1)') : ''}</td></tr>`;
    const rev = INC.map((x) => x.revenue), ni = INC.map((x) => x.netIncome), fc = CF.map((x) => x.freeCashFlow);
    return panel({ id: 'fin', fn: 'FA', title: 'Financials', meta: 'annual · $ billions', span: C.span, tools: '<button type="button" class="btn sm" data-csv="fin">Download CSV</button>', body: `<div class="scroll"><table class="tbl"><thead><tr><th scope="col">Fiscal year</th>${yrs.map((y) => `<th scope="col">${y}</th>`).join('')}<th scope="col">Trend</th></tr></thead><tbody>
      ${row('Revenue', rev.map(bn), rev)}${grow('growth', INC.map((x, i) => g(INC, 'revenue', i)))}${row('Gross profit', INC.map((x) => bn(x.grossProfit)))}${pctRow('margin', INC.map((x) => x.grossProfit / x.revenue * 100))}
      ${row('Operating income', INC.map((x) => bn(x.operatingIncome)))}${pctRow('margin', INC.map((x) => x.operatingIncome / x.revenue * 100))}${row('Net income', ni.map(bn), ni, 'var(--s4)')}${grow('growth', INC.map((x, i) => g(INC, 'netIncome', i)))}
      ${row('EBITDA', INC.map((x) => bn(x.ebitda)))}${row('Free cash flow', fc.map(bn), fc, 'var(--s3)')}${row('Operating cash flow', CF.map((x) => bn(x.operatingCashFlow)))}${row('Capex', CF.map((x) => bn(x.capitalExpenditure)))}</tbody></table></div>` });
  },
  bal(C) {
    const b = last(C.BS), cr = b.totalCurrentAssets / b.totalCurrentLiabilities, de = b.totalDebt / b.totalStockholdersEquity;
    return panel({ id: 'bal', fn: 'BAL', title: 'Balance sheet', meta: fy(b) + ' · $B', body: kvRows([['Cash', bn(b.cashAndCashEquivalents)], ['Total debt', bn(b.totalDebt)], ['Net debt', bn(b.netDebt)], ['Equity', bn(b.totalStockholdersEquity)], ['Assets', bn(b.totalAssets)], ['Liabilities', bn(b.totalLiabilities)], ['Current ratio', nf(cr) + 'x'], ['Debt / equity', nf(de) + 'x']]) });
  },
  earn(C) {
    return panel({ id: 'earn', fn: 'EE', title: 'Earnings', meta: 'EPS vs estimate', span: C.span, body: epsRows(C.EARN) + epsLegend(C.EARN, 'Actual') });
  },
  peers(C) {
    const rows = C.PEERS.filter(symOk);
    return panel({ id: 'peers', fn: 'COMP', title: 'Peers', meta: 'same sector', body: table(['Ticker', 'Price', 'Chg', 'P/E', 'Cap'], [tr([`<b class="tk">${esc(C.sym)}</b>`, nf(C.Q.price), chgCell(C.Q.changesPercentage), nf(C.Q.pe, 1), big(C.Q.marketCap)], 'hl')].concat(rows.map((s) => tr([tk(s), nf(QUOTE[s].price), chgCell(QUOTE[s].changesPercentage), nf(QUOTE[s].pe, 1), big(QUOTE[s].marketCap)]))), 'Peers') });
  },
  tech(C) {
    const closes = ((D.bars[C.sym] && D.bars[C.sym]['3M']) || []).map((b) => b.c);
    const rows = technicalRows(C.Q, closes);
    if (!rows.length) return '';
    return panel({ id: 'tech', fn: 'TA', title: 'Technicals', meta: 'from daily prices', body: rows.map((r) => `<div class="sig two"><span>${esc(r.label)}<small>${esc(r.note)}</small></span><span class="num">${esc(r.value)}</span></div>`).join('') });
  },
  flags(C) {
    if (!C.INC.length) return '';
    const x = D.extras && D.extras[C.sym];
    const figures = { inc: C.INC, cf: C.CF, bs: C.BS, sector: C.PR.sector, shortFloat: x && x.short ? x.short.percentFloat : null };
    const flags = riskFlags(figures);
    return panel({ id: 'flags', fn: 'RISK', title: 'Risk flags', meta: flags.length ? `${flags.length} to look at` : 'none raised', body: flags.length ? flags.map((f) => `<div class="sig two"><span>${esc(f.label)}<small>${esc(f.detail)}</small></span></div>`).join('') : `<p class="note">${esc(noFlagNote(figures))}</p>` });
  },
  dividend(C) {
    const x = D.extras && D.extras[C.sym]; if (!x || (!x.dividends && !C.INC.length)) return '';
    const d = x.dividends, share = (v) => (v == null ? '—' : nf(v * 100, 2) + '%');
    return panel({ id: 'div', fn: 'DVD', title: 'Dividend', body: d ? kvRows([['Yield', share(d.yield)], ['Paid a year, per share', px(d.rate)], ['Share of earnings paid out', share(d.payout)], ['Latest ex-dividend date', d.exDate ? dDay(d.exDate, { month: 'short', day: 'numeric', year: 'numeric' }) : '—'], ['Five-year average yield', d.fiveYearYield == null ? '—' : nf(d.fiveYearYield, 2) + '%']]) : '<p class="note">No dividend is being paid.</p>' });
  },
  holders(C) {
    const x = D.extras && D.extras[C.sym]; if (!x || (!x.holders && !x.short)) return '';
    const h = x.holders, s = x.short, share = (v) => (v == null ? '—' : nf(v * 100, 1) + '%'), count = (v) => (v == null ? '—' : vol(v));
    const rows = [];
    if (h) rows.push(['Held by institutions', share(h.institutions)], ['Institutions holding', h.institutionCount == null ? '—' : nf(h.institutionCount, 0)], ['Held by insiders', share(h.insiders)]);
    if (s) rows.push(['Shares sold short', count(s.shares)], ['Share of the float', share(s.percentFloat)], ['Days to cover', nf(s.ratio, 1)], ['Short a month earlier', count(s.prior)]);
    return panel({ id: 'own', fn: 'HDS', title: 'Ownership and short interest', meta: s && s.date ? 'short interest at ' + dDay(s.date, { month: 'short', day: 'numeric' }) : '', body: kvRows(rows) });
  },
  insiders(C) {
    const x = D.extras && D.extras[C.sym]; if (!x || !x.insiders.length) return '';
    const left = (h, extra = '') => ({ h, s: 'text-align:left;' + extra });
    return panel({ id: 'ins', fn: 'INS', title: 'Insider transactions', meta: 'latest filings', body: table(['Date', 'Insider', 'Role', 'Transaction', 'Shares', 'Value'], x.insiders.map((t) => tr([dDay(t.date, { month: 'short', day: 'numeric', year: '2-digit' }), left(esc(t.name)), left(esc(t.relation)), left(esc(t.text || '—'), 'white-space:normal;min-width:170px'), t.shares == null ? '—' : vol(t.shares), t.value ? big(t.value) : '—'])), 'Insider transactions') });
  },
  about(C) {
    const PR = C.PR; const d = PR.description.length > 330 ? PR.description.slice(0, PR.description.lastIndexOf(' ', 330)) + '…' : PR.description;
    const facts = [PR.sector, PR.industry, Number(PR.fullTimeEmployees) > 0 ? Number(PR.fullTimeEmployees).toLocaleString('en-US') + ' employees' : '', [PR.city, PR.state].filter(Boolean).join(', '), PR.ceo ? 'CEO ' + String(PR.ceo).replace(/^Mr\.\s*/, '') : ''].filter(Boolean);
    return panel({ id: 'about', fn: 'CF', title: 'About', body: `<div class="pad about"><p>${esc(d)}</p>${facts.length ? `<p class="num mut" style="font-size:11px">${facts.map(esc).join(' · ')}</p>` : ''}</div>` });
  },
};
const companyExtras = (C) => APANELS.flags(C) + APANELS.dividend(C) + APANELS.holders(C);
CSV.fin = () => {
  const C = AC, lines = (rows, list) => list.map(([label, key]) => [label, ...rows.map((r) => r[key])]);
  return [C.sym.toLowerCase() + '-financials', [['Fiscal year', ...C.INC.map(fy)],
    ...lines(C.INC, [['Revenue', 'revenue'], ['Gross profit', 'grossProfit'], ['Operating income', 'operatingIncome'], ['Net income', 'netIncome'], ['EBITDA', 'ebitda']]),
    ...lines(C.CF, [['Free cash flow', 'freeCashFlow'], ['Operating cash flow', 'operatingCashFlow'], ['Capital expenditure', 'capitalExpenditure']])]];
};
VIEWS.analysis = {
  label: 'Analysis',
  render(arg) {
    const sym = canonicalSymbol(arg || S.sym);
    const C = actx(sym);
    if (!C) {
      const lite = quickQuote(sym); if (lite) { AC = null; return lite; }
      AC = null;
      return `<div class="b3"><div class="col">${panel({ id: 'nf', title: esc(sym), body: empty(`We could not find ${esc(sym)}`, 'Check the spelling, or search by company name above. multiple covers listed stocks, ETFs, major currencies and crypto. If this looks right, the data feed may be down: try again in a minute.') })}</div><aside class="col rr">${SHARED.mov()}</aside></div>`;
    }
    S.sym = sym; AC = C; if (C.full) S.msym = S.osym = sym;
    const centre = [];
    if (C.ch) centre.push(APANELS.chart(C));
    else centre.push(panel({id:'lite',title:'Price history',body:note('Price history is unavailable for this symbol right now. You can still watch it, track a position or price an option.','info')}));
    if (C.INC.length) centre.push(`<div class="g12">${APANELS.fin(Object.assign({}, C, { span: C.EARN.length ? 8 : 12 }))}${C.EARN.length ? APANELS.earn(Object.assign({}, C, { span: 4 })) : ''}</div>`);
    centre.push(`<div id="slot-ins" style="display:contents">${APANELS.insiders(C)}</div>`);
    centre.push(SHARED.news(D.news[sym] || D.news.ALL, D.news[sym] ? esc(sym) + ' · latest' : 'market headlines'));
    const right = [APANELS.stats(C)];
    if (C.AN) right.push(APANELS.analyst(C), APANELS.signals(C));
    right.push(APANELS.tech(C), `<div id="slot-ext" style="display:contents">${companyExtras(C)}</div>`);
    if (C.PEERS.filter(symOk).length) right.push(APANELS.peers(C));
    if (C.BS.length) right.push(APANELS.bal(C));
    if (C.PR.description) centre.push(APANELS.about(C));
    return `<div class="stack">${companyHeader(C)}<div class="b3"><div class="col">${centre.join('')}</div><aside class="col rr" aria-label="Company detail">${right.join('')}</aside></div></div>`;
  },
  mount() {
    if (AC && AC.ch) drawChart(AC);
    // Dividends, ownership and insider trades arrive after the page is up.
    const C = AC;
    if (C && C.full && !(D.extras && D.extras[C.sym])) loadExtras(dataGet, C.sym, D).then(() => {
      if (S.view !== 'analysis' || AC !== C) return;
      $('#slot-ext').innerHTML = companyExtras(C); $('#slot-ins').innerHTML = APANELS.insiders(C);
    });
  },
  resize() { if (AC && AC.ch) drawChart(AC); },
  redo() { if (!AC?.ch) return; swapPanel('chart', APANELS.chart(AC), '[data-range="' + S.range + '"]'); S.idx = null; drawChart(AC); },
};

/* ---------- MACRO ---------- */
const sortedYields = () => {
  const ord = (y) => { const mm = /^(\d+)(M|Y)$/.exec(y.maturity); return mm ? (+mm[1]) * (mm[2] === 'Y' ? 12 : 1) : 999; };
  return [...D.yields].sort((a, b) => ord(a) - ord(b));
};
function yieldCurve(compact) {
  const ys = sortedYields();
  const W = compact ? 320 : 700, H = compact ? 172 : 206, pad = { l: 44, r: 14, t: 16, b: 26 };
  const vals = ys.map((y) => y.yield), mn = Math.floor(Math.min(...vals) * 4) / 4 - 0.25, mx = Math.ceil(Math.max(...vals) * 4) / 4 + 0.25;
  const X = (i) => pad.l + (W - pad.l - pad.r) * (ys.length > 1 ? i / (ys.length - 1) : 0.5), Y = (v) => pad.t + (H - pad.t - pad.b) * (1 - (v - mn) / (mx - mn));
  let g = '';
  for (let k = 0; k <= 4; k++) { const v = mn + (mx - mn) * k / 4; g += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${pad.l - 6}" y="${Y(v) + 3.5}" text-anchor="end" fill="var(--ink3)" font-family="var(--mono)" font-size="10">${v.toFixed(2)}%</text>`; }
  const path = ys.map((y, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(y.yield).toFixed(1)).join('');
  const dots = ys.map((y, i) => `<circle cx="${X(i)}" cy="${Y(y.yield)}" r="3.5" fill="var(--s1)" stroke="var(--panel)" stroke-width="1.5"/><text x="${X(i)}" y="${H - 8}" text-anchor="middle" fill="var(--ink2)" font-family="var(--mono)" font-size="10.5">${esc(y.maturity)}</text><text x="${X(i)}" y="${Y(y.yield) - 8}" text-anchor="middle" fill="var(--ink)" font-family="var(--mono)" font-size="10.5">${y.yield.toFixed(2)}</text>`).join('');
  const y2 = D.yields.find((y) => y.maturity === '2Y'), y10 = D.yields.find((y) => y.maturity === '10Y');
  const spread = y2 && y10 ? (y10.yield - y2.yield) * 100 : null;
  return { svg: `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block" role="img" aria-label="Treasury yield curve: ${ys.map((y) => y.maturity + ' ' + y.yield.toFixed(2) + ' percent').join(', ')}">${g}<path d="${path}" fill="none" stroke="var(--s1)" stroke-width="2"/>${dots}</svg>`, spread };
}
const impactBadge = (i) => `<span class="badge ${i === 'High' ? 'chk' : 'neu'}">${esc(String(i).toUpperCase())}</span>`;
VIEWS.macro = {
  label: 'Macro',
  render() {
    const haveCurve = sortedYields().length > 1, yc = haveCurve ? yieldCurve() : { svg: '', spread: null };
    // A table whose feed has not answered says so rather than showing headings over nothing.
    const listed = (cols, rows, label) => (rows.length ? table(cols, rows, label) : note(`${label} unavailable right now.`));
    const banks = D.centralBanks.map((b) => tr([esc(b.name), `<span class="mut">${esc(b.country)}</span>`, nf(b.rate, 2) + '%', dDay(b.asOf, { month: 'short', day: 'numeric', year: 'numeric' })]));
    const rels = D.releases.map((r) => tr([esc(r.event), esc(r.actual == null ? '—' : r.actual), esc(r.previous == null ? '—' : r.previous), { h: r.change == null ? '—' : String(r.actual).endsWith('K') ? sg(r.change, 0, 'K') : sg(r.change, 2), c: cl(r.change) }, dDay(r.date, { month: 'short', day: 'numeric' }), impactBadge(r.impact)]));
    const cal = D.calendar.map((e) => tr([dDay(e.date, { weekday: 'short', month: 'short', day: 'numeric' }), esc(e.event), `<span class="mut">${esc(e.country)}</span>`, impactBadge(e.impact)]));
    const ipo = D.ipos.map((i) => tr([esc(i.company), i.symbol ? `<b class="tk">${esc(i.symbol)}</b>` : '<span class="mut">—</span>', esc(i.exchange || '—'), dDay(i.date, { month: 'short', day: 'numeric' }), esc(i.priceRange || '—')]));
    return `<div class="b3">
    <div class="col">${panel({ id: 'yc', fn: 'YCRV', title: 'Treasury yield curve', meta: yc.spread == null ? '' : `10Y − 2Y spread ${sg(yc.spread, 0)} bp`, body: !haveCurve ? note('Treasury yields are unavailable right now.') : `<div class="pad">${yc.svg}</div>${yc.spread == null ? '' : `<div class="legalnote">${yc.spread < 0 ? 'The curve is inverted: short rates are above long rates.' : 'Longer maturities yield more than shorter ones.'} The spread is the 10-year yield less the 2-year yield, in basis points.</div>`}` })}
      ${panel({ id: 'rel', fn: 'ECO', title: 'Latest economic releases', meta: 'from FRED', body: listed(['Release', 'Actual', 'Previous', 'Chg', 'Date', 'Impact'], rels, 'Economic releases') })}
      ${panel({ id: 'cal2', fn: 'CAL', title: 'Economic calendar', meta: 'estimated dates', body: table(['Date', 'Event', 'Region', 'Impact'], cal, 'Economic calendar') })}</div>
    <aside class="col rr" aria-label="Rates and issuance">${panel({ id: 'cb', fn: 'CB', title: 'Central bank rates', meta: 'policy rate', body: table(['Bank', 'Region', 'Rate', 'As of'], banks, 'Central bank rates') })}${fearPanel(false)}${panel({ id: 'ipo', fn: 'IPO', title: 'IPO calendar', meta: D.ipos.length + ' filings', body: table(['Company', 'Ticker', 'Exch', 'Date', 'Range'], ipo, 'IPO calendar') })}</aside></div>`;
  },
};

/* ---------- NEWS ---------- */
const ALIAS = { AAPL: /\bApple\b|\bAAPL\b/, MSFT: /\bMicrosoft\b|\bMSFT\b/, NVDA: /\bNvidia\b|\bNVDA\b/i, GOOG: /\bGoogle\b|\bAlphabet\b|\bGOOGL?\b/, AMZN: /\bAmazon\b|\bAMZN\b/, META: /\bMeta Platforms\b|\bFacebook\b|\bMETA\b/, TSLA: /\bTesla\b|\bTSLA\b/, JPM: /\bJPMorgan\b|\bJPM\b/, V: /\bVisa\b/, NFLX: /\bNetflix\b|\bNFLX\b/, AMD: /\bAMD\b|\bAdvanced Micro\b/, XOM: /\bExxon\b|\bXOM\b/, WMT: /\bWalmart\b|\bWMT\b/, DIS: /\bDisney\b/ };
const mentions = (title) => Object.keys(ALIAS).filter((s) => ALIAS[s].test(title)).slice(0, 4);
const NS = { sym: 'ALL', src: 'ALL', q: '' };
function newsList() {
  const base = NS.sym==='Saved'?readingList():NS.sym==='ALL'?D.news.ALL:D.news[NS.sym] || [];
  const q = NS.q.trim().toLowerCase();
  const items = base.filter((n) => (NS.src === 'ALL' || n.site === NS.src) && (!q || n.title.toLowerCase().indexOf(q) >= 0));
  if(!base.length&&NS.sym==='Saved')return empty('No saved headlines','Select a headline and choose Save headline.');
  if (!base.length && NS.sym !== 'ALL') return empty(`No recent headlines for ${esc(NS.sym)}`, 'Try another company, or All for market headlines.');
  if (!items.length) return empty('No headlines match', 'Clear the search or choose another source.');
  return items.map((n) => `<div class="nws">${storyButton(n)}<span class="src">${mentions(n.title).map((s) => `<a class="badge neu" style="text-decoration:none" href="#analysis-${s.toLowerCase()}">${s}</a> `).join('')}${esc(n.site)} · ${rel(n.publishedDate)}</span></div>`).join('');
}
VIEWS.news = {
  label: 'News',
  render(arg) {
    const a = canonicalSymbol(arg), next = a === 'SAVED' ? 'Saved' : a && tickerLike(a) ? a : 'ALL';
    if (next !== NS.sym) { NS.sym = next; NS.src = 'ALL'; NS.q = ''; }
    const sources = [...new Set((NS.sym === 'Saved' ? readingList() : NS.sym === 'ALL' ? D.news.ALL : D.news[NS.sym] || []).map((n) => n.site))].sort();
    if (NS.src !== 'ALL' && !sources.includes(NS.src)) NS.src = 'ALL';
    const tabs = [...new Set(['ALL', ...FULLS, ...Object.keys(D.news), ...(NS.sym === 'Saved' ? [] : [NS.sym]), 'Saved'])];
    return `<div class="b3">
    <div class="col">${panel({ id: 'nws', fn: 'N', title: 'Headlines', meta: '<span id="ncount"></span>', tools: seg('Company', tabs.map((k) => [k, k]), NS.sym, 'data-nsym'), body: `<div class="form"><label class="sr" for="nq">Search headlines</label><input class="inp" id="nq" type="search" placeholder="Search headlines" value="${esc(NS.q)}" style="flex:1 1 200px" autocomplete="off"><label class="sr" for="nsrc">Source</label><select class="sel" id="nsrc" style="max-width:200px"><option value="ALL">All sources</option>${sources.map((s) => `<option${s === NS.src ? ' selected' : ''}>${esc(s)}</option>`).join('')}</select></div><div id="nlist" aria-live="polite">${newsList()}</div><div class="legalnote">Select a headline to save it or explore related coverage.</div>` })}</div>
    <aside class="col rr" aria-label="Today">${fearPanel(false)}${watchMini(8)}${calPanel(6)}</aside></div>`;
  },
  mount() {
    const refresh = () => { $('#nlist').innerHTML = newsList(); $('#ncount').textContent = $$('#nlist .nws').length + ' shown'; };
    $('#nq').addEventListener('input', (e) => { NS.q = e.target.value; refresh(); });
    $('#nsrc').addEventListener('change', (e) => { NS.src = e.target.value; refresh(); });
    refresh();
  },
  click(t) { if (t.dataset.nsym) go('news', t.dataset.nsym === 'ALL' ? '' : t.dataset.nsym); },
};
