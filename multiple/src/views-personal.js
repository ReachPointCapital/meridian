/* Personal tabs: Watchlist, Portfolio, Earnings. Edits are kept in this browser only. */
const WATCH_DEFAULT = ['AAPL', 'NVDA', 'MSFT', 'AMZN', 'GOOG', 'TSLA', 'META', 'AMD'];
const PORT_SAMPLE = [{ s: 'AAPL', q: 40, c: 210 }, { s: 'MSFT', q: 25, c: 380 }, { s: 'NVDA', q: 60, c: 95 }, { s: 'JPM', q: 30, c: 240 }, { s: 'XOM', q: 50, c: 105 }];
const notInSample = (sym) => `We could not find ${esc(sym)}. Check the ticker and try again.`;
const posBar = (p, label) => `<span class="rng span" style="display:inline-block;width:84px;vertical-align:middle;margin:0" role="img" aria-label="${label} ${Math.round(p * 100)} percent of range"><i style="left:${(Math.max(0, Math.min(1, p)) * 100).toFixed(1)}%"></i></span>`;

/* ---------- WATCH ---------- */
const WS = { sort: 'added', msg: '', err: false };
function watchRows() {
  const list = store.get('watch', WATCH_DEFAULT).filter(symOk);
  const rows = list.map((s, i) => ({ s, i, q: QUOTE[s] }));
  const by = { added: (a, b) => a.i - b.i, change: (a, b) => b.q.changesPercentage - a.q.changesPercentage, cap: (a, b) => (b.q.marketCap || 0) - (a.q.marketCap || 0), az: (a, b) => (a.s < b.s ? -1 : 1) }[WS.sort];
  return rows.sort(by);
}
function watchTable() {
  const rows = watchRows();
  if (!rows.length) return empty('Your watchlist is empty', 'Add a symbol above to follow it here.');
  return table(['Ticker', 'Name', 'Price', 'Chg', '3M', 'Day range', '52-week', 'P/E', 'Cap', 'Volume', '<span class="sr">Remove</span>'], rows.map((r) => {
    const q = r.q, d = q.high > q.low ? (q.price - q.low) / (q.high - q.low) : 0.5, y = q.yearHigh > q.yearLow ? (q.price - q.yearLow) / (q.yearHigh - q.yearLow) : 0.5;
    return tr([tk(r.s), `<span class="mut" style="font-family:var(--sans)">${esc(String(q.name || '').slice(0, 26))}</span>`, nf(q.price), chgCell(q.changesPercentage), sparkCell(r.s), q.high>q.low?posBar(d, 'Day range'):'—', q.yearHigh ? posBar(y, '52 week range') : '—', nf(q.pe, 1), big(q.marketCap), vol(q.volume), `<button type="button" class="xbtn" data-wrm="${esc(r.s)}" aria-label="Remove ${esc(r.s)} from watchlist">✕</button>`]);
  }), 'Watchlist');
}
function watchSummary() {
  const rows = watchRows(); if (!rows.length) return panel({ id: 'wsum', fn: 'SUM', title: 'Summary', body: empty('Nothing to summarise', 'Add symbols to see how the list moved today.') });
  const ch = rows.map((r) => r.q.changesPercentage), up = ch.filter((c) => c > 0).length, dn = ch.filter((c) => c < 0).length, avg = ch.reduce((a, b) => a + b, 0) / ch.length;
  const best = rows.reduce((a, b) => (b.q.changesPercentage > a.q.changesPercentage ? b : a)), worst = rows.reduce((a, b) => (b.q.changesPercentage < a.q.changesPercentage ? b : a));
  return panel({ id: 'wsum', fn: 'SUM', title: 'Summary', body: kvRows([['Symbols', rows.length], ['Up today', `<span class="up">${up}</span>`], ['Down today', `<span class="down">${dn}</span>`], ['Average move', `<span class="${cl(avg)}">${sg(avg, 2, '%')}</span>`], ['Best', `${tk(best.s)} <span class="up">${sg(best.q.changesPercentage, 2, '%')}</span>`], ['Worst', `${tk(worst.s)} <span class="down">${sg(worst.q.changesPercentage, 2, '%')}</span>`]]) });
}
function watchPanel() {
  return panel({ id: 'watch', fn: 'WL', title: 'Watchlist', meta: store.get('watch', WATCH_DEFAULT).length + ' symbols', tools: seg('Sort', [['added', 'Added'], ['change', 'Change'], ['cap', 'Cap'], ['az', 'A–Z']], WS.sort, 'data-wsort'),
    body: `<form class="form" id="wform" autocomplete="off"><label class="sr" for="wsym">Add a symbol</label><input class="inp" id="wsym" list="stocklist" placeholder="Add a symbol, e.g. NFLX" maxlength="15" style="width:190px" spellcheck="false" aria-describedby="wmsg"><button type="submit" class="btn pri">Add</button><button type="button" class="btn" data-wreset>Reset list</button><button type="button" class="btn" data-csv="watch">Download CSV</button></form><div class="errtxt" id="wmsg" role="status" style="${WS.err ? '' : 'color:var(--ink2)'}">${esc(WS.msg)}</div><div id="wtable">${watchTable()}</div>` });
}
CSV.watch = () => ['watchlist', [['Ticker', 'Name', 'Price', 'Change %', 'P/E', 'Market cap', 'Volume', '52-week low', '52-week high'], ...watchRows().map(({ s, q }) => [s, q.name, q.price, q.changesPercentage, q.pe, q.marketCap, q.volume, q.yearLow, q.yearHigh])]];
VIEWS.watch = {
  label: 'Watchlist',
  render() { WS.msg = ''; WS.err = false; return `<div class="b3"><div class="col">${watchPanel()}</div><aside class="col rr" aria-label="Summary">${watchSummary()}${SHARED.news(D.news.ALL.slice(0, 8), 'market headlines')}</aside></div>`; },
  mount() {
    $('#wform').addEventListener('submit', async (e) => {
      e.preventDefault();
      const inp = $('#wsym'), list = store.get('watch', WATCH_DEFAULT), sym = normalizeSymbol(canonicalSymbol(inp.value)), say = (m, err) => { WS.msg = m; WS.err = err; const el = $('#wmsg'); el.textContent = m; el.style.color = err ? '' : 'var(--ink2)'; };
      if (!inp.value.trim()) { say('Type a ticker symbol to add.', true); return; }
      if (!sym) { say('That is not a ticker symbol. Use letters and digits, such as AAPL or BRK.B.', true); return; }
      if (!symOk(sym)) { say(`Looking up ${sym}…`, false); await ensureSymbols([sym]); refreshDerived(); }
      if (!symOk(sym)) { say(`We could not find ${sym}. Check the ticker and try again.`, true); return; }
      if (list.indexOf(sym) >= 0) { say(`${sym} is already on your list.`, true); return; }
      
      store.set('watch', list.concat(sym)); inp.value = ''; say(`Added ${sym}.`, false); $('#wtable').innerHTML = watchTable(); swapPanel('wsum', watchSummary()); $('.pm', $('[data-p="watch"]')).textContent = list.length + 1 + ' symbols';
    });
  },
  click(t) {
    const refresh = () => { $('#wtable').innerHTML = watchTable(); swapPanel('wsum', watchSummary()); $('.pm', $('[data-p="watch"]')).textContent = store.get('watch', WATCH_DEFAULT).length + ' symbols'; };
    if (t.dataset.wrm) { const s = t.dataset.wrm; store.set('watch', store.get('watch', WATCH_DEFAULT).filter((x) => x !== s)); WS.msg = `Removed ${s}.`; WS.err = false; $('#wmsg').textContent = WS.msg; $('#wmsg').style.color = 'var(--ink2)'; refresh(); const n = $('#wsym'); if (n) n.focus(); }
    else if (t.dataset.wsort) { WS.sort = t.dataset.wsort; $$('[data-wsort]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.wsort === WS.sort)); refresh(); }
    else if (t.hasAttribute('data-wreset')) { confirmReplace('Reset watchlist?', 'Your current list will be replaced with the eight default tickers.',()=>{store.set('watch', WATCH_DEFAULT.slice()); WS.msg = 'Restored the default list.'; WS.err = false; $('#wmsg').textContent = WS.msg; $('#wmsg').style.color = 'var(--ink2)'; refresh(); }); }
  },
};

/* ---------- PORTFOLIO ---------- */
const PS = { msg: '', err: false };
function portfolioLabel(){
 if('port' in MEM)return 'Session only'; // the browser refused to store it
 return JSON.stringify(holdings())===JSON.stringify(PORT_SAMPLE)?'Sample holdings':'Local holdings';
}
function confirmReplace(title,body,action){
 openDialog(title,body,[{label:'Cancel',fn:closeDialog},{label:'Confirm',pri:true,fn:()=>{closeDialog();action()}}]);
}
function holdings() { return store.get('port', []).filter((h) => symOk(h.s)); }
function portCalc() {
  const rows = holdings().map((h) => { const q = QUOTE[h.s], val = h.q * q.price, cost = h.q * h.c, day = h.q * (q.change || 0); return { h, q, val, cost, day, pl: val - cost }; });
  const tv = rows.reduce((a, r) => a + r.val, 0), tc = rows.reduce((a, r) => a + r.cost, 0), td = rows.reduce((a, r) => a + r.day, 0);
  rows.forEach((r) => { r.w = tv > 0 ? r.val / tv * 100 : 0; });
  return { rows, tv, tc, td, tpl: tv - tc };
}
const usd = (v) => (v == null || !isFinite(v) ? '—' : (v < 0 ? MIN : '') + '$' + Math.abs(v).toLocaleString('en-US', { maximumFractionDigits: 0 }));
const susd = (v) => (v == null || !isFinite(v) ? '—' : (v > 0 ? '+' : v < 0 ? MIN : '') + '$' + Math.abs(v).toLocaleString('en-US', { maximumFractionDigits: 0 }));
function portBody() {
  const P = portCalc();
  if (!P.rows.length) return empty('No holdings yet', 'Add a position above to see its value and profit or loss.');
  const top = P.rows.reduce((a, b) => (b.w > a.w ? b : a));
  const k = kpis([['Market value', usd(P.tv), `${P.rows.length} positions`], ['Today', susd(P.td), P.tv ? sg(P.td / (P.tv - P.td) * 100, 2, '%') : '—', cl(P.td)], ['Total profit / loss', susd(P.tpl), P.tc ? sg(P.tpl / P.tc * 100, 1, '%') + ' on cost' : '—', cl(P.tpl)], ['Cost', usd(P.tc), 'what you paid'], ['Largest position', top.h.s, nf(top.w, 1) + '% of value']]);
  const tbl = table(['Ticker', 'Shares', 'Cost/sh', 'Price', 'Value', 'Today', 'Total P/L', 'P/L %', 'Weight', '<span class="sr">Remove</span>'], P.rows.map((r) => tr([tk(r.h.s), nf(r.h.q, r.h.q % 1 ? 2 : 0), nf(r.h.c), nf(r.q.price), usd(r.val), { h: susd(r.day), c: cl(r.day) }, { h: susd(r.pl), c: cl(r.pl) }, { h: r.cost ? sg(r.pl / r.cost * 100, 1, '%') : '—', c: cl(r.pl) }, `<span class="num">${nf(r.w, 1)}%</span>`, `<button type="button" class="btn sm" data-pedit="${esc(r.h.s)}">Edit</button> <button type="button" class="xbtn" data-prm="${esc(r.h.s)}" aria-label="Remove ${esc(r.h.s)} from portfolio">✕</button>`])), 'Holdings');
  return k + tbl;
}
function allocPanel() {
  const P = portCalc();
  if (!P.rows.length) return panel({ id: 'alloc', fn: 'ALLO', title: 'Allocation', meta: 'share of market value', body: empty('No holdings', 'Weights appear once you add a position.') });
  const sorted = [...P.rows].sort((a, b) => b.w - a.w), cut = sorted.length <= 5 ? sorted.length : 4, top = sorted.slice(0, cut), rest = sorted.slice(cut), restW = rest.reduce((a, r) => a + r.w, 0);
  const items = top.map((r, i) => ({ v: r.val, color: SERIES_COLORS[i], l: r.h.s, w: r.w })).concat(rest.length ? [{ v: rest.reduce((a, r) => a + r.val, 0), color: SERIES_COLORS[4], l: rest.length + ' more', w: restW }] : []);
  const mx = Math.max(...P.rows.map((r) => Math.abs(r.pl))) || 1;
  const plBars = [...P.rows].sort((a, b) => b.pl - a.pl).map((r) => { const w = Math.abs(r.pl) / mx * 50; return `<div class="sb" style="grid-template-columns:54px minmax(0,1fr) 64px"><span>${tk(r.h.s)}</span><span class="bar" role="img" aria-label="${esc(r.h.s)} profit or loss ${susd(r.pl)}"><i class="${cl(r.pl)}" style="${r.pl >= 0 ? `left:50%;width:${w}%` : `left:${50 - w}%;width:${w}%`}"></i></span><span class="num ${cl(r.pl)}">${susd(r.pl)}</span></div>`; }).join('');
  return panel({ id: 'alloc', fn: 'ALLO', title: 'Allocation', meta: 'share of market value', body: `<div class="alloc">${donut(items, usd(P.tv), 'value', 'Portfolio value ' + usd(P.tv) + ': ' + items.map((i) => i.l + ' ' + nf(i.w, 0) + ' percent').join(', '))}<div class="shl">${items.map((i) => `<div><i style="background:${i.color}"></i><span>${esc(i.l)}</span><b class="num">${nf(i.w, 1)}%</b></div>`).join('')}</div></div>
    <div class="subh">Profit and loss by position</div><div class="pad" style="padding:2px 8px 8px">${plBars}</div>` });
}
CSV.port = () => ['portfolio', [['Ticker', 'Shares', 'Cost per share', 'Price', 'Value', 'Today', 'Total profit or loss', 'Weight %'], ...portCalc().rows.map((r) => [r.h.s, r.h.q, r.h.c, r.q.price, r.val, r.day, r.pl, r.w])]];
VIEWS.portfolio = {
  label: 'Portfolio',
  render() {
    PS.msg = ''; PS.err = false;
    return `<div class="b3">
    <div class="col">${panel({ id: 'port', fn: 'PORT', title: 'Portfolio', meta: portfolioLabel(), body: `<form class="form" id="pform" autocomplete="off"><label class="sr" for="psym">Symbol</label><input class="inp" id="psym" list="stocklist" placeholder="Symbol" maxlength="15" style="width:96px" spellcheck="false"><label class="sr" for="pq">Shares</label><input class="inp" id="pq" placeholder="Shares" inputmode="decimal" style="width:90px"><label class="sr" for="pc">Cost per share</label><input class="inp" id="pc" placeholder="Cost / share" inputmode="decimal" style="width:110px"><button type="submit" class="btn pri">Add position</button><button type="button" class="btn" data-pclear>Clear all</button><button type="button" class="btn" data-psample>Load sample</button><button type="button" class="btn" data-csv="port">Download CSV</button></form><div class="errtxt" id="pmsg" role="status"></div><div id="pbody">${portBody()}</div><div class="legalnote">Holdings and cost are stored in this browser only. Values use the latest prices. Not tax or investment advice.</div>` })}</div>
    <aside class="col rr" aria-label="Allocation">${allocPanel()}${watchMini(8)}</aside></div>`;
  },
  mount() {
    if(symOk(S.arg.toUpperCase()))$('#psym').value=S.arg.toUpperCase();
    $('#pform').addEventListener('submit', async (e) => {
      e.preventDefault();
      const say = (m, err) => { PS.msg = m; const el = $('#pmsg'); el.textContent = m; el.style.color = err ? '' : 'var(--ink2)'; };
      const sym = normalizeSymbol(canonicalSymbol($('#psym').value)), q = parseFieldText($('#pq').value), c = parseFieldText($('#pc').value);
      if (!$('#psym').value.trim()) { say('Type a ticker symbol.', true); return; }
      if (!sym) { say('That is not a ticker symbol. Use letters and digits, such as AAPL.', true); return; }
      if (!symOk(sym)) { say(`Looking up ${sym}…`, false); await ensureSymbols([sym]); refreshDerived(); }
      if (!symOk(sym)) { say(notInSample(sym), true); return; }
      if (q.state !== 'number' || !(q.value > 0)) { say('Shares must be a number above zero.', true); return; }
      if (q.value > 1e9) { say('Shares must be 1,000,000,000 or fewer.', true); return; }
      if (c.state !== 'number' || c.value < 0) { say('Cost per share must be a number, zero or more.', true); return; }
      if (c.value > 1e7) { say('Cost per share must be $10,000,000 or less.', true); return; }
      const list = holdings(), at = list.findIndex((h) => h.s === sym);
      if(at>=0 && list[at].q+q.value>1e9){say('Total shares must be 1,000,000,000 or fewer.',true);return;}
      if (at >= 0) { const o = list[at], nq = o.q + q.value; list[at] = { s: sym, q: nq, c: (o.q * o.c + q.value * c.value) / nq }; say(`Added to your ${sym} position (cost per share averaged).`, false); }
      else { if (list.length >= 50) { say('A portfolio holds up to 50 positions.', true); return; } list.push({ s: sym, q: q.value, c: c.value }); say(`Added ${sym}.`, false); }
      store.set('port', list); $('[data-p=port] .pm').textContent=portfolioLabel(); $('#psym').value = ''; $('#pq').value = ''; $('#pc').value = ''; $('#pbody').innerHTML = portBody(); swapPanel('alloc', allocPanel());
    });
  },
  click(t) {
    const refresh = (m) => { $('[data-p=port] .pm').textContent=portfolioLabel(); $('#pbody').innerHTML = portBody(); swapPanel('alloc', allocPanel()); const el = $('#pmsg'); el.textContent = m; el.style.color = 'var(--ink2)'; };
    if (t.dataset.pedit) {
      const list=holdings(),h=list.find(r=>r.s===t.dataset.pedit);
      openDialog('Edit '+esc(h.s),`<div class="form"><label>Shares <input class="inp" type="number" id="editqty" step="any" value="${h.q}"></label><label>Cost per share <input class="inp" type="number" id="editcost" step="any" value="${h.c}"></label></div><div role="alert" id="editerr"></div>`,[{label:'Cancel',fn:closeDialog},{label:'Save position',pri:true,fn:()=>{
        const q=$('#editqty').valueAsNumber,c=$('#editcost').valueAsNumber;
        if(!(q>0&&q<=1e9&&c>=0&&c<=1e7)){$('#editerr').textContent='Enter positive shares and a nonnegative cost within the position limits.';return}
        Object.assign(h,{q,c});store.set('port',list);closeDialog();refresh('Updated '+h.s+'.');
      }}]);return;
    }
    if (t.dataset.prm) { store.set('port', holdings().filter((h) => h.s !== t.dataset.prm)); refresh(`Removed ${t.dataset.prm}.`); const n = $('#psym'); if (n) n.focus(); }
    else if (t.hasAttribute('data-pclear')) { confirmReplace('Clear all positions?', 'This removes every holding from this portfolio.',()=>{store.set('port', []); refresh('Cleared all positions.')}); }
    else if (t.hasAttribute('data-psample')) { confirmReplace('Load sample holdings?', 'This replaces your current holdings with five sample positions.',()=>{store.set('port', PORT_SAMPLE.slice()); refresh('Loaded sample holdings.')}); }
  },
};

/* ---------- EARN ---------- */
const ES = { who: 'all', span: 'wk', q: '', show: 60, sym: 'AAPL', picked: false };
const EARN_SPANS = [['past', 'Reported'], ['wk', 'This week'], ['2wk', 'Two weeks'], ['all', 'Next 10 weeks']];
const REPORT_TIME = { bmo: 'Before open', amc: 'After close' };
const earnList = () => pickEarnings(D.earnings, { span: ES.span, who: ES.who, q: ES.q, watch: store.get('watch', WATCH_DEFAULT), today: TODAY });
function earnTable() {
  const rows = earnList();
  if (!rows.length) return empty('No reports match', !D.earnings.length ? 'The calendar is unavailable right now. Try again in a minute.' : ES.q ? 'No company by that name reports in this range.' : ES.who === 'watch' ? 'None of your watchlist companies report in this range.' : 'Try a wider date range or All companies.');
  const past = ES.span === 'past';
  const cols = past ? ['Ticker', 'Company', 'Est EPS', 'Actual', 'Surprise', 'Revenue', 'Cap'] : ['Ticker', 'Company', 'When', 'Est EPS', 'Est revenue', 'Cap'];
  let day = '';
  const out = [];
  rows.slice(0, ES.show).forEach((e) => {
    if (e.date !== day) { day = e.date; out.push(`<tr class="sub"><td colspan="${cols.length}" style="color:var(--acc);font:600 10px var(--mono);letter-spacing:.06em;padding-top:8px">${esc(dDay(e.date, { weekday: 'long', month: 'long', day: 'numeric' }).toUpperCase())}</td></tr>`); }
    const name = `<span class="mut" style="font-family:var(--sans)">${esc(String(e.name || '').slice(0, 30))}</span>`;
    if (past) {
      const beat = epsSurprise(e.epsActual, e.epsEstimate);
      out.push(tr([tk(e.symbol), name, nf(e.epsEstimate, 2), nf(e.epsActual, 2), { h: beat == null ? '—' : `${arrow(beat)} ${sg(beat, 1, '%')}`, c: cl(beat) }, big(e.revenueActual), big(e.marketCap)]));
    } else out.push(tr([tk(e.symbol), name, e.estimated ? '<span class="mut" title="The company has not confirmed this date">Date est.</span>' : REPORT_TIME[e.time] || '—', nf(e.epsEstimate, 2), big(e.revenueEstimate), big(e.marketCap)]));
  });
  const more = rows.length > ES.show ? `<div class="form"><button type="button" class="btn" data-emore>Show ${Math.min(60, rows.length - ES.show)} more</button><span class="mut">${ES.show} of ${rows.length} shown</span></div>` : '';
  const foot = past ? 'Results reported in the last three weeks. The results feed does not list every company.' : '“Date est.” marks a date the company has not confirmed, so it can move. Estimates are the feed’s consensus and are blank where it has none.';
  return table(cols, out, 'Earnings calendar') + more + `<div class="legalnote">${foot}</div>`;
}
const earnCount = () => { const n = earnList().length; return `${n} report${n === 1 ? '' : 's'}`; };
function earnCtlPanel() {
  return panel({ id: 'ecal', fn: 'EVTS', title: 'Earnings calendar', meta: `<span id="ecount">${earnCount()}</span>`, tools: seg('Companies', [['all', 'All'], ['mega', 'Over $100B'], ['watch', 'Watchlist']], ES.who, 'data-ewho') + seg('Dates', EARN_SPANS, ES.span, 'data-espan'), body: `<div class="form"><label class="sr" for="equery">Find a company</label><input class="inp" id="equery" type="search" placeholder="Find a company or ticker" value="${esc(ES.q)}" style="flex:1 1 200px" autocomplete="off"></div><div id="etable">${earnTable()}</div>` });
}
const drawEarnings = () => { $('#etable').innerHTML = earnTable(); $('#ecount').textContent = earnCount(); };
VIEWS.earn = {
  label: 'Earnings',
  render() {
    // A quiet week (holidays) would open on an empty table: start on the nearest range that has reports.
    if (!ES.picked) ES.span = firstSpanWithReports(D.earnings, TODAY);
    const C = actx(ES.sym);
    return `<div class="b3"><div class="col">${earnCtlPanel()}</div>
    <aside class="col rr" aria-label="Past results">${panel({ id: 'esym', fn: 'EE', title: 'Past results', meta: 'last four quarters', tools: seg('Company', FULLS.map((s) => [s, s]), ES.sym, 'data-esym'), body: '<div id="ehist"></div>' })}${watchMini(8)}</aside></div>`;
  },
  mount() {
    $('#equery').addEventListener('input', (e) => { ES.q = e.target.value; ES.show = 60; drawEarnings(); });
    VIEWS.earn.fill();
  },
  fill() {
    const C = actx(ES.sym), e = C ? C.EARN : [];
    if (!e.length) $('#ehist').innerHTML = '<p class="note">No earnings history is available for this company.</p>';
    else $('#ehist').innerHTML = epsRows(e) + epsLegend(e, 'Actual EPS') + kvRows([['Beat the estimate', e.filter((x) => x.epsActual > x.epsEstimate).length + ' of ' + e.length], ['Average surprise', sg(e.reduce((a, x) => a + x.surprisePercent * 100, 0) / e.length, 1, '%')]]);
  },
  click(t) {
    const press = (attr, value) => $$(`[${attr}]`).forEach((b) => b.setAttribute('aria-pressed', b.getAttribute(attr) === value));
    if (t.dataset.ewho) { ES.who = t.dataset.ewho; ES.show = 60; press('data-ewho', ES.who); drawEarnings(); }
    else if (t.dataset.espan) { ES.picked = true; ES.span = t.dataset.espan; ES.show = 60; press('data-espan', ES.span); drawEarnings(); }
    else if (t.hasAttribute('data-emore')) { ES.show += 60; drawEarnings(); }
    else if (t.dataset.esym) { ES.sym = t.dataset.esym; press('data-esym', ES.sym); loadCompany(dataGet, ES.sym, D).then(() => { refreshDerived(); if (S.view === 'earn') VIEWS.earn.fill(); }); }
  },
};
