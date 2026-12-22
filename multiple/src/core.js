/* multiple core: formatting, state, router, shell, command line, dialogs, chart, number fields, shared panels.
   The product name lives in BRAND only, so it is easy to swap. */
const BRAND = 'multiple';
const MIN = '−';
let NOW = Date.now(); // the time of the latest data load; refreshDerived() keeps it current
const TODAY = LIVE.ctx.today; // the market's calendar day (New York), YYYY-MM-DD
const plusDays = (iso, n) => new Date(Date.parse(iso + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const last = (a) => a[a.length - 1];

/* ---------- formatting (none of these can print NaN, undefined or Infinity) ---------- */
const nf = (v, d = 2) => (v == null || !isFinite(v) ? '—' : Number(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }));
const sg = (v, d = 2, suf = '') => (v == null || !isFinite(v) ? '—' : (v > 0 ? '+' : v < 0 && Number(Math.abs(v).toFixed(d)) !== 0 ? MIN : '') + Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }) + suf);
const arrow = (v) => (v > 0 ? '▲' : v < 0 ? '▼' : '▬');
const cl = (v) => (v > 0 ? 'up' : v < 0 ? 'down' : 'mut');
const big = (v) => {
  if (v == null || !isFinite(v)) return '—';
  const a = Math.abs(v), s = v < 0 ? MIN : '';
  if (a >= 1e12) return s + '$' + (a / 1e12).toFixed(2) + 'T';
  if (a >= 1e9) return s + '$' + (a / 1e9).toFixed(1) + 'B';
  if (a >= 1e6) return s + '$' + (a / 1e6).toFixed(1) + 'M';
  return s + '$' + Math.round(a).toLocaleString('en-US');
};
const bn = (v) => (v == null || !isFinite(v) ? '—' : (v < 0 ? MIN : '') + Math.abs(v / 1e9).toFixed(1));
const vol = (v) => (v == null || !isFinite(v) ? '—' : v >= 1e9 ? (v / 1e9).toFixed(2) + 'B' : v >= 1e6 ? (v / 1e6).toFixed(1) + 'M' : v >= 1e3 ? (v / 1e3).toFixed(0) + 'K' : String(Math.round(v)));
const px = (v) => (v == null || !isFinite(v) ? '—' : '$' + nf(v, 2));
const dFmt = (t, o) => new Intl.DateTimeFormat('en-US', Object.assign({ timeZone: 'America/New_York' }, o)).format(new Date(t));
const dDay = (iso, o) => new Intl.DateTimeFormat('en-US', Object.assign({ timeZone: 'UTC' }, o)).format(new Date(iso + 'T12:00:00Z'));
const rel = (t) => { const m = Math.max(1, Math.round((NOW - new Date(t).getTime()) / 60000)); return m < 60 ? m + 'm ago' : m < 1440 ? Math.round(m / 60) + 'h ago' : Math.round(m / 1440) + 'd ago'; };
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const chip = (t, c = '') => `<span class="pill ${c}">${t}</span>`;
const spark = (a, color) => {
  if (!a || a.length < 2) return '';
  const mn = Math.min(...a), mx = Math.max(...a), w = 64, h = 18;
  const pts = a.map((v, i) => ((i / (a.length - 1)) * w).toFixed(1) + ',' + (h - 2 - ((v - mn) / ((mx - mn) || 1)) * (h - 4)).toFixed(1)).join(' ');
  return `<svg class="sp-l" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline points="${pts}" style="stroke:${color}"/></svg>`;
};
const SHORT = { 'NASDAQ Composite': 'NASDAQ', 'Dow Jones Industrial Average': 'DOW', 'Russell 2000': 'RUSSELL 2000', 'CBOE Volatility Index': 'VIX', 'CBOE Interest Rate 10 Year T Note': '10Y NOTE' };
const asc = (a) => [...a].sort((x, y) => (x.date < y.date ? -1 : 1));
// The feed returns the oldest fiscal year as an empty row (every value null); drop rows with no figures so no column is blank.
const hasData = (a) => asc(a || []).filter((x) => x.revenue != null || x.operatingCashFlow != null || x.totalAssets != null);
const fy = (r) => 'FY' + new Date(r.date).getUTCFullYear();

/* ---------- storage that never throws (a sandboxed page may refuse localStorage) ---------- */
const MEM = Object.create(null);
function warnStorage(message='Browser storage is unavailable. Recent changes may be lost when you reload.'){
 if($('#save-warning'))return;
 const el=document.createElement('div');
 el.id='save-warning';el.setAttribute('role','alert');
 el.textContent=message;
 document.body.append(el);
}
function badSave(){
 warnStorage('Some saved data could not be read. Check your entries before making changes.');
}
const store = {
  get(k,d) {
    if(k in MEM)return JSON.parse(MEM[k]);
    try{
      const raw=localStorage.getItem('multiple.pro.v2.'+k);
      if(raw===null)return d;
      const value=JSON.parse(raw);
      if(d!==null && (value==null || typeof value!==typeof d || Array.isArray(value)!==Array.isArray(d)))throw Error('Invalid saved state');
      if(k==='port'){
        if(!Array.isArray(value))throw Error('Invalid portfolio');
        const valid=value.filter(h=>h&&typeof h.s==='string'&&Number.isFinite(h.q)&&h.q>0&&Number.isFinite(h.c)&&h.c>=0);
        if(valid.length!==value.length)badSave();
        return valid;
      }
      // Any well-formed ticker is kept, even one whose quote has not loaded yet (it is looked up when the page opens).
      if(k==='watch')return [...new Set(value.filter(s=>typeof s==='string'&&tickerLike(s)))];
      if(k==='prices')for(const [s,rows] of Object.entries(value)){
        if(!Array.isArray(rows)||rows.length>30000||rows.some((r,i)=>!r||!Number.isFinite(r.c)||!Number.isFinite(r.t)||Math.abs(r.t)>8e15||(i&&r.t<=rows[i-1].t))){delete value[s];badSave()}
      }
      if(k==='screen'&&(!value.v||!['minPx','maxPx','minChg','maxChg'].every(f=>Number.isFinite(value.v[f]))||typeof value.q!=='string')){badSave();return d}
      if(k.startsWith('option.')&&value!==null&&(!value.v||value.sym!==k.slice(7)||!['S0','K','vol','days','rate','div','qty'].every(f=>Number.isFinite(value.v[f])))){badSave();return d}
      return value;
    }catch(e){if(e.name==='SecurityError')warnStorage();else badSave();return d}
  },
  set(k,v) {
    const json=JSON.stringify(v);
    try{localStorage.setItem('multiple.pro.v2.'+k,json);delete MEM[k]}
    catch(e){MEM[k]=json;warnStorage()}
    if(k==='watch')acctSaveWatch(v);
  },
  clear() { Object.keys(MEM).forEach((k) => delete MEM[k]); try { Object.keys(localStorage).filter((k) => k.indexOf('multiple.pro.v2.') === 0).forEach((k) => localStorage.removeItem(k)); } catch (e) { /* nothing */ } },
};

/* ---------- symbols ---------- */
// Everything below is derived from D and rebuilt in place by refreshDerived() whenever more data has loaded,
// so code that holds one of these containers always sees the current contents.
const QUOTE = Object.create(null);
const IDX_SYMS = [];
const KNOWN = [];
const FULLS = FEATURED; // the companies the page features by name; any other symbol loads its own page on demand
const MODELABLE = [];
const NAMES = {};
const extraQuotes = new Map();
const lookupSymbols = [];
function refreshDerived() {
  NOW = new Date(D.fetchedAt || Date.now()).getTime();
  for (const k of Object.keys(QUOTE)) delete QUOTE[k];
  D.quotes.forEach((q) => { QUOTE[q.symbol] = q; });
  D.idx.forEach((q) => { QUOTE[q.symbol] = q; });
  Object.keys(D.full).forEach((s) => { QUOTE[s] = Object.assign({}, QUOTE[s], D.full[s].quote); });
  IDX_SYMS.length = 0; IDX_SYMS.push(...D.idx.map((q) => q.symbol));
  KNOWN.length = 0; KNOWN.push(...Object.keys(QUOTE).filter((s) => s[0] !== '^'));
  // A company can be modelled only when its statements came back with rows (an ETF, a coin or a mistyped ticker answers with none).
  MODELABLE.length = 0; MODELABLE.push(...Object.keys(D.fin).filter((s) => D.fin[s] && D.fin[s].incomeStatement && D.fin[s].incomeStatement.length));
  for (const k of Object.keys(NAMES)) delete NAMES[k];
  Object.keys(QUOTE).forEach((s) => { NAMES[s] = QUOTE[s].name || s; });
  D.heat.forEach((h) => { if (!NAMES[h.symbol]) NAMES[h.symbol] = h.name; });
  // Companies seen only in a list (heatmap, movers, short interest, earnings) are searchable and can be quoted.
  extraQuotes.clear();
  for (const q of [...D.heat, ...D.gainers, ...D.losers, ...D.actives, ...D.shorts.map((r) => ({ ...r, symbol: r.ticker })), ...D.earnings.filter((r) => r.name)]) {
    if (q.symbol && !QUOTE[q.symbol] && !extraQuotes.has(q.symbol)) extraQuotes.set(q.symbol, q);
  }
  for (const q of [...D.heat, ...D.gainers, ...D.losers, ...D.actives]) if (!QUOTE[q.symbol]) extraQuotes.set(q.symbol, q);
  for (const [sym, q] of extraQuotes) NAMES[sym] = q.name || sym;
  lookupSymbols.length = 0; lookupSymbols.push(...KNOWN, ...extraQuotes.keys());
  // Calendar-only symbols are searchable but cannot be used to value holdings.
  for (const [symbol, row] of extraQuotes) {
    const price = row.price, pct = row.changesPercentage ?? row.changePercent;
    if (!(price > 0) || !Number.isFinite(pct) || pct <= -100) continue;
    const previousClose = price / (1 + pct / 100);
    QUOTE[symbol] = { ...row, symbol, changesPercentage: pct, previousClose, change: price - previousClose };
    KNOWN.push(symbol);
  }
}
refreshDerived();
const symOk = (s) => !!QUOTE[s] && !s.startsWith('^');
// Any ticker-shaped text can be opened: the page loads it and says so if the feed does not know it.
const tickerLike = (s) => /^[A-Z0-9][A-Z0-9.\-=]{0,11}$/.test(String(s));
const tk = (s) => `<a class="tk" href="#analysis-${esc(String(s).toLowerCase())}">${esc(s)}</a>`;
const chgCell = (p, d = 2) => ({ h: `${arrow(p)} ${sg(p, d, '%')}`, c: cl(p) });

/* ---------- small html builders ---------- */
function tr(cells, cls = '', attr = '') {
  return `<tr${cls ? ` class="${cls}"` : ''} ${attr}>${cells.map((c) => (typeof c === 'string' ? `<td>${c}</td>` : `<td${c.c ? ` class="${c.c}"` : ''}${c.s ? ` style="${c.s}"` : ''}>${c.h}</td>`)).join('')}</tr>`;
}
function table(cols, rows, label, cls = '') {
  return `<div class="scroll" role="region" tabindex="0" aria-label="${esc(label)}, scrolls sideways if it does not fit"><table class="tbl ${cls}"><thead><tr>${cols.map((c) => `<th scope="col">${c}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
}
function panel(o) {
  const id = o.id;
  const s = o.span ? ` style="grid-column:span ${o.span}"` : '';
  return `<section class="panel" data-p="${id}" aria-labelledby="h-${id}"${s}><div class="ph">${o.fn ? `<span class="fn">${o.fn}</span>` : ''}<h2 class="pt" id="h-${id}">${o.title}</h2><span class="pm">${o.meta || ''}</span><span class="sp"></span>${o.tools || ''}</div><div class="pb">${o.body}</div></section>`;
}
const kvRows = (rows) => `<div class="kv">${rows.map((r) => `<div><span>${r[0]}</span><span>${r[1]}</span></div>`).join('')}</div>`;
const kpis = (items) => `<div class="kpis">${items.map((k) => `<div class="kpi"><small>${k[0]}</small><b class="${k[3] || ''}">${k[1]}</b><span>${k[2] || ''}</span></div>`).join('')}</div>`;
const note = (t, c = '') => `<p class="note ${c}" role="${c === 'bad' ? 'alert' : 'note'}">${t}</p>`;
const seg = (label, items, cur, attr) => `<span class="seg${items.length > 5 ? ' many' : ''}" role="group" aria-label="${esc(label)}">${items.map((i) => `<button type="button" ${attr}="${esc(i[0])}" aria-pressed="${cur === i[0]}">${esc(i[1])}</button>`).join('')}</span>`;
const empty = (t, b) => `<div class="empty"><b>${t}</b>${b}</div>`;

/* ---------- number boxes ---------- */
// A box commits only complete numbers, holds them to a range, and a bad entry falls back to the value it had.
let FIELDS = null;
function fld(k, label, val, o = {}) {
  return `<div class="fld"><label for="f-${k}">${label}</label><span class="fi"><input id="f-${k}" data-k="${k}" inputmode="decimal" autocomplete="off" spellcheck="false" aria-describedby="h-${k}" value="${esc(formatFieldValue(val, o.dec == null ? 4 : o.dec))}"><em>${o.suf == null ? '' : o.suf}</em></span></div><div class="fh" id="h-${k}" role="status"></div>`;
}
function useFields(vals, spec, onChange) { FIELDS = { vals, spec, onChange }; }
function bindFieldEvents() {
  const root = document.getElementById('screen');
  root.addEventListener('input', (e) => {
    const t = e.target;
    if (!FIELDS || !t.matches || !t.matches('input[data-k]')) return;
    const k = t.dataset.k, sp = FIELDS.spec[k] || {}, hint = document.getElementById('h-' + k);
    const parsed = parseFieldText(t.value);
    const say = (m) => { hint.textContent = m; hint.classList.toggle('on', !!m); };
    if (parsed.state === 'number') {
      const r = commitField(t.value, { min: sp.min, max: sp.max, fallback: FIELDS.vals[k] });
      t.setAttribute('aria-invalid', 'false');
      if (r.reason) { say('Not usable, keeping ' + formatFieldValue(FIELDS.vals[k], 4)); return; }
      FIELDS.vals[k] = Number(formatFieldValue(r.value,sp.dec??4));
      say(sp.dec===0 && r.value!==FIELDS.vals[k]?'Rounded to '+FIELDS.vals[k]:r.clamped === 'max' ? 'Held to the maximum, ' + sp.max : r.clamped === 'min' ? 'Held to the minimum, ' + sp.min : '');
      FIELDS.onChange(k);
    } else if (parsed.state === 'invalid') { t.setAttribute('aria-invalid', 'true'); say('Not a number, keeping ' + formatFieldValue(FIELDS.vals[k], 4)); }
    else { t.setAttribute('aria-invalid', 'false'); say(parsed.state === 'empty' ? '' : 'Finish the number to update'); }
  });
  root.addEventListener('focusout', (e) => {
    const t = e.target;
    if (!FIELDS || !t.matches || !t.matches('input[data-k]')) return;
    const k = t.dataset.k, sp = FIELDS.spec[k] || {};
    t.value = formatFieldValue(FIELDS.vals[k], sp.dec == null ? 4 : sp.dec);
    t.setAttribute('aria-invalid', 'false');
    const hint = document.getElementById('h-' + k); if (hint) { hint.textContent = ''; hint.classList.remove('on'); }
  });
}

/* ---------- dialogs ---------- */
let DLG_FROM = null;
function openDialog(title, body, actions, modal) {
  closeDialog();
  const d = document.createElement('div');
  d.className = 'dlg'; d.id = 'dlg'; d.dataset.modal = modal ? '1' : '';
  d.innerHTML = `<div role="dialog" aria-modal="true" aria-labelledby="dlg-t"><h2 id="dlg-t">${title}</h2><div class="bd">${body}</div><div class="ft">${actions.map((a, i) => `<button type="button" class="btn ${a.pri ? 'pri' : ''}" data-dlg="${i}">${a.label}</button>`).join('')}</div></div>`;
  d._actions = actions;
  DLG_FROM = document.activeElement;
  document.body.appendChild(d);
  ['app'].forEach((id) => { const el = document.getElementById(id); if (el) el.inert = true; });
  const b = d.querySelector('button'); if (b) b.focus();
}
function closeDialog() {
  const d = document.getElementById('dlg'); if (!d) return;
  d.remove();
  ['app'].forEach((id) => { const el = document.getElementById(id); if (el) el.inert = false; });
  if (DLG_FROM && DLG_FROM.focus && document.contains(DLG_FROM)) DLG_FROM.focus();
}
function showHelp() {
  openDialog('Commands and keys',
    `<table><tbody>
    <tr><td><kbd>⌘ K</kbd> or <kbd>/</kbd></td><td>Search companies and tools</td></tr>
    <tr><td><kbd>AAPL</kbd></td><td>Open a company</td></tr>
    <tr><td><kbd>AAPL GP</kbd></td><td>Open the company and jump to a panel (GP chart, FA financials, ANR analysts, COMP peers, EE earnings, KEY statistics)</td></tr>
    <tr><td><kbd>AAPL DCF</kbd></td><td>Open a model: MASTER, DCF, EPS, LBO, COMPS, 3S, MA</td></tr>
    <tr><td><kbd>NEWS NVDA</kbd></td><td>Headlines for one company</td></tr>
    <tr><td><kbd>OPT AAPL</kbd></td><td>Price an option on a company</td></tr>
    <tr><td><kbd>AAPL VS MSFT</kbd></td><td>Compare companies side by side</td></tr>
    <tr><td><kbd>SCREEN</kbd> <kbd>EARN</kbd> <kbd>MACRO</kbd></td><td>Open a workspace by name. <kbd>HOME</kbd> <kbd>DASH</kbd> <kbd>WATCH</kbd> <kbd>PORTFOLIO</kbd> work too</td></tr>
    <tr><td><kbd>F1</kbd>–<kbd>F4</kbd></td><td>Overview, Global markets, Company, Models</td></tr>
    <tr><td><kbd>←</kbd> <kbd>→</kbd></td><td>On a chart, move the readout one bar</td></tr></tbody></table>`,
    [{ label: 'Close', pri: true, fn: closeDialog }]);
}
const FOOT = {
  about: ['About multiple', `<div class="signature">/*SIGNATURE*/</div><p>multiple (formerly Meridian) is a free market research workspace by Reach Point Research. Follow the markets, research any listed company, and test assumptions in seven valuation tools.</p><p style="margin-top:12px">Your holdings, saved headlines, model inputs, options, filters and preferences stay in this browser. If you sign in, your watchlist is also saved to your Reach Point account so it follows you between devices.</p>`],
  method: ['Methodology', `<p><b>Models.</b> The DCF projects free cash flow over a stated horizon, discounts it at the rate you set, and adds a terminal value from a perpetual growth rate. The EPS model applies a multiple to forecast earnings. The LBO model solves for the return on a leveraged purchase. Comps use the median multiple of the peer set. The three-statement and M&amp;A tools keep the balance sheet in balance and show accretion or dilution.</p><p style="margin-top:8px"><b>Every output is a function of your inputs.</b> Change an assumption and the result changes. Starting values come from reported history and consensus; they are a starting point, not a forecast.</p><p style="margin-top:8px"><b>Options.</b> Prices use the Black-Scholes model with a continuous dividend yield. It assumes European exercise and constant volatility, so treat American-style results as approximate.</p><p style="margin-top:8px"><b>Fear &amp; Greed.</b> A score from 0 to 100 built from seven market measures (momentum, strength, breadth, options, volatility, junk bonds, safe-haven demand).</p>`],
  data: ['Data sources', `<p>Quotes, charts, financial statements, analyst targets, earnings, news, economic releases and rates come from a market-data feed and from public government releases (Treasury yields, central-bank rates and economic indicators).</p><p style="margin-top:8px">Data loads when you open or reload a page, and the time at the top shows when it was last fetched. Prices can be delayed or wrong, and figures are sometimes revised after publication. Company pages, statements and models load on demand for any listed company the feed covers.</p><p style="margin-top:8px">The index chart uses daily observations for the latest three months and weekly observations before that. Mini charts show the last 32 available sessions. The Pro watchlist shows 1-week and 1-month returns from daily closes. Period highs, lows and drawdowns use plotted observations and can miss moves between samples. The heatmap draws from ${D.heat.length} large companies, not the whole index.</p>`],
  legal: ['Disclaimer', `<p>${BRAND} is for information only. It is not investment, legal or tax advice, and nothing here is an offer or a recommendation to buy or sell any security.</p><p style="margin-top:8px">Models are illustrations. Their results depend entirely on the assumptions you enter, and past results do not predict future ones. Do your own research or speak to a licensed adviser before you invest.</p><p style="margin-top:8px">Your holdings, model inputs and preferences are stored in your browser only: we do not receive them. If you sign in, your watchlist is also saved to your Reach Point account, and you can download or delete it from the account menu.</p>`],
};
function showFoot(k) {
  const f = FOOT[k]; if (!f) return;
  const actions = [{ label: 'Close', pri: true, fn: closeDialog }];
  if (k === 'data') actions.unshift({ label: 'Refresh now', fn: () => { closeDialog(); refreshData(); } });
  openDialog(f[0], f[1], actions);
}
/* ---------- state and routes ---------- */
const VIEWS = {};
const CSV = {}; // what each Download CSV button writes: name -> () => [file name, rows]
const NAV = [['home', 'HOME', 'F1'], ['dash', 'DASH', 'F2'], ['analysis', 'ANALYSIS', 'F3'], ['models', 'MODELS', 'F4'], ['screen', 'SCREEN'], ['earn', 'EARN'], ['options', 'OPTIONS'], ['watch', 'WATCH'], ['macro', 'MACRO'], ['news', 'NEWS'], ['portfolio', 'PORTFOLIO']];
const S = { view: 'home', arg: '', theme: 'dark', themeSet: false, sym: 'AAPL', range: '1Y', vs: false, msym: 'AAPL', mtool: 'master', osym: 'AAPL', idx: null };

/* Real addresses: /dashboard, /analysis/aapl, /models/dcf-aapl ... Inside the app a link may still be written as #view-arg;
   internalRoute() reads both forms, and pathify() rewrites those links to the real address after each draw. */
const VIEW_PATH = { home: '/', dash: '/dashboard', macro: '/macro', news: '/news', earn: '/earnings', screen: '/screener', watch: '/watchlist', portfolio: '/portfolio', analysis: '/analysis', models: '/models', options: '/options', compare: '/compare', disclaimer: '/disclaimer' };
const PATH_VIEW = Object.fromEntries(Object.entries(VIEW_PATH).map(([v, p]) => [p, v]));
function internalRoute(href) {
  if (!href) return null;
  if (href[0] === '#') {
    const p = href.slice(1).toLowerCase().split('-').filter(Boolean); let theme = null;
    if (p.length && (last(p) === 'light' || last(p) === 'dark')) theme = p.pop();
    return VIEWS[p[0]] && VIEW_PATH[p[0]] ? { view: p[0], arg: p.slice(1).join('-'), theme } : null;
  }
  let u; try { u = new URL(href, location.origin); } catch (e) { return null; }
  if (u.origin !== location.origin) return null;
  const seg = u.pathname.replace(/\/+$/, '').split('/').filter(Boolean);
  const view = PATH_VIEW['/' + (seg[0] || '')];
  if (!view) return null;
  const t = u.searchParams.get('theme');
  return { view, arg: seg.slice(1).join('-').toLowerCase(), theme: t === 'light' || t === 'dark' ? t : null };
}
const hrefFor = (view, arg, theme) => VIEW_PATH[view] + (arg ? '/' + String(arg).toLowerCase() : '') + (theme ? '?theme=' + theme : '');
function pathify(root) {
  (root || document).querySelectorAll('a[href^="#"]').forEach((a) => { const r = internalRoute(a.getAttribute('href')); if (r) a.setAttribute('href', hrefFor(r.view, r.arg, r.theme)); });
}
function parseHash() {
  // An old shared link (#analysis-aapl) opens the same page at its real address.
  const legacy = location.pathname === '/' && internalRoute(location.hash);
  if (legacy) history.replaceState(null, '', hrefFor(legacy.view, legacy.arg, legacy.theme));
  const r = legacy || internalRoute(location.pathname + location.search);
  return r || { view: 'notfound', arg: '', theme: null };
}
function go(view, arg) {
  const h = hrefFor(view, arg, S.themeSet ? S.theme : null);
  if (location.pathname + location.search !== h) history.pushState(null, '', h);
  renderRoute();
}
function setTheme(t, fromUser) {
  S.theme = t; if (fromUser) store.set('theme',t);
  document.documentElement.dataset.theme = t;
  const b = document.getElementById('themebtn'); if (b) { b.innerHTML = icon(t === 'dark' ? 'sun' : 'moon', 18); b.setAttribute('aria-label', 'Switch to ' + (t === 'dark' ? 'light' : 'dark') + ' theme'); }
}
function navHref(id) {
  if (id === 'analysis') return '#analysis-' + S.sym.toLowerCase();
  if (id === 'models') return '#models-' + S.mtool + '-' + S.msym.toLowerCase();
  if (id === 'options') return '#options-' + S.osym.toLowerCase();
  return '#' + id;
}
/* What a page needs beyond the first screen, loaded before it draws. Returns a promise, or null when it needs nothing. */
function routeNeeds(view, arg) {
  const sections = (names) => loadSections(dataGet, names, LIVE.ctx, D);
  if (view === 'macro') return sections(['centralBanks', 'releases', 'ipos']);
  if (view === 'earn') return Promise.all([sections(['earnings']), loadCompany(dataGet, ES.sym, D)]);
  if (view === 'screen') return sections(['shorts']);
  if (view === 'analysis') {
    const sym = canonicalSymbol(arg || S.sym);
    return loadCompany(dataGet, sym, D).then(() => Promise.all([loadQuotes(dataGet, D.full[sym]?.peers || [], D), ...[sym, 'SPY'].map((s) => loadBars(dataGet, s, barsFor(S.range), D)), loadBars(dataGet, sym, '3M', D)]));
  }
  if (view === 'models') {
    const p = parseModelArg(arg, Object.keys(T)), sym = canonicalSymbol(p.sym || S.msym);
    return loadCompany(dataGet, sym, D).then(() => modelExtras(p.tool || S.mtool, sym));
  }
  if (view === 'options') { const sym = canonicalSymbol(arg || S.osym); return loadCompany(dataGet, sym, D).then(() => loadBars(dataGet, sym, '1Y', D)); }
  if (view === 'compare') return compareNeeds(compareSyms(arg));
  if (view === 'news' && arg && arg !== 'saved') return loadNews(dataGet, canonicalSymbol(arg), D);
  if (view === 'watch' || view === 'portfolio') return ensureSymbols(savedSymbols(view));
  // The overview lists the watchlist too: fetch full quotes for any ticker that only has a price so far.
  if (view === 'home') { const list = store.get('watch', WATCH_DEFAULT); if (list.some(needsQuote)) return ensureSymbols(list); }
  return null;
}
// Symbols a personal page lists: the watchlist, or portfolio holdings plus the watchlist.
function savedSymbols(view) {
  const watch = store.get('watch', WATCH_DEFAULT);
  return view === 'portfolio' ? [...new Set([...store.get('port', []).map((h) => h.s), ...watch])] : watch;
}
// A symbol seen only in a list (heat map, movers) has a price but no range, volume or history yet.
const needsQuote = (s) => s[0] !== '^' && !D.full[s] && !D.quotes.some((q) => q.symbol === s);
// Quotes and short price history for symbols the page does not hold yet.
async function ensureSymbols(symbols) {
  const fresh = symbols.filter(needsQuote);
  if (!fresh.length) return;
  await loadQuotes(dataGet, fresh, D);
  await loadSections(dataGet, ['history'], { ...LIVE.ctx, watch: fresh, staticHistory: [], movers: [] }, D);
}
// The tab title, canonical address and search-engine rule follow the page that is showing.
function setHead(view, arg) {
  // The bare address keeps the title written for it; a company or a tool adds its name.
  document.title = view === 'analysis' && arg ? titles[view] + ' · ' + arg.toUpperCase() + ' • ' + BRAND : PAGE_TITLES[view] || titles[view] + ' • ' + BRAND;
  const canon = document.querySelector('link[rel="canonical"]'); if (canon) canon.href = location.origin + hrefFor(view === 'notfound' ? 'home' : view, view === 'notfound' ? '' : arg);
  const robots = document.querySelector('meta[name="robots"]'); if (robots) robots.content = ['watch', 'portfolio', 'notfound'].includes(view) ? 'noindex, nofollow' : 'index, follow, max-image-preview:large, max-snippet:-1';
}
VIEWS.notfound = { label: 'Page not found', render() { return `<div class="b3"><div class="col">${panel({ id: 'nf404', title: 'Page not found', body: empty('We could not find that page', 'It may have moved, or the address may be mistyped. Use the search bar, or <a class="tk" href="#home">open the market overview</a>.') })}</div></div>`; } };
VIEWS.disclaimer = { label: 'Disclaimer', render() { return `<div class="b3"><div class="col">${['legal', 'data', 'method'].map((k) => panel({ id: 'disc-' + k, title: FOOT[k][0], body: `<div class="pad about">${FOOT[k][1]}</div>` })).join('')}</div></div>`; } };
// First visit: a slim notice, not a blocking screen. "Got it" remembers the choice in this browser.
function showNotice() {
  if (store.get('ack', false) || document.getElementById('ackbar')) return;
  const bar = document.createElement('div');
  bar.id = 'ackbar'; bar.className = 'ackbar'; bar.setAttribute('role', 'region'); bar.setAttribute('aria-label', 'Notice');
  bar.innerHTML = `<span>${esc(BRAND)} is for information only and is not investment advice. Models are illustrations. <a href="/disclaimer">Read the disclaimer</a>.</span><button type="button" id="ackbtn">Got it</button>`;
  document.body.appendChild(bar);
  document.getElementById('ackbtn').addEventListener('click', () => { store.set('ack', true); bar.remove(); });
}
const loadingScreen = (label) => `<div class="loading" role="status" aria-live="polite">Loading ${esc(label)}…</div>`;
let ROUTE_SEQ = 0;
async function renderRoute() {
  const r = parseHash();
  // BRK.B and the like move to the address the feed (and the canonical link) use.
  if (['analysis', 'options', 'news'].includes(r.view) && r.arg && canonicalSymbol(r.arg).toLowerCase() !== r.arg && canonicalSymbol(r.arg) !== r.arg.toUpperCase()) {
    r.arg = canonicalSymbol(r.arg).toLowerCase();
    history.replaceState(null, '', hrefFor(r.view, r.arg, r.theme));
  }
  const seq = ++ROUTE_SEQ;
  if($('#dlg'))closeDialog();
  S.expanded = false; document.body.classList.remove('fullplot');
  if (r.theme && r.theme !== S.theme) { S.themeSet = true; setTheme(r.theme, true); }
  else if (r.theme) S.themeSet = true;
  S.view = r.view; S.arg = r.arg;
  const v = VIEWS[r.view];
  S.idx = null; FIELDS = null;
  const el = document.getElementById('screen');
  el.setAttribute('aria-label', v.label);
  el.dataset.page = r.view;
  const needs = routeNeeds(r.view, r.arg);
  if (needs) {
    // Show the page frame at once; the body fills in when its data has arrived.
    el.innerHTML = pageHeader(r.view) + loadingScreen(titles[r.view].toLowerCase());
    renderNav();
    try { await needs; } catch (e) { console.error('route data', e); }
    if (seq !== ROUTE_SEQ) return; // the person moved on while this loaded
  }
  refreshDerived(); updateClock();
  let body;
  try { body = v.render(r.arg); }
  catch (e) { console.error('render', r.view, e); body = `<div class="b3"><div class="col">${panel({ id: 'err', title: 'This page could not be drawn', body: empty('Something went wrong showing this page', 'The data may be incomplete for this symbol. Try another page, or reload.') })}</div></div>`; v.broken = true; }
  el.innerHTML = pageHeader(r.view) + body;
  setHead(r.view, r.arg);
  closeRail();
  renderNav();
  pathify(document.getElementById('app'));
  $$('.scroll', el).forEach((s) => { if (!s.hasAttribute('tabindex')) { s.tabIndex = 0; s.setAttribute('role', 'region'); s.setAttribute('aria-label', ((s.closest('.panel') && s.closest('.panel').querySelector('.pt') ? s.closest('.panel').querySelector('.pt').textContent : 'Data') + ' table, scrolls sideways if it does not fit')); } });
  if (v.mount && !v.broken) { try { v.mount(r.arg); } catch (e) { console.error('mount', r.view, e); } }
  v.broken = false;
  window.scrollTo(0, 0);
}
function flashPanel(code) {
  const f = $$('#screen .fn').find((x) => x.textContent.trim().replace(/\s*›$/, '') === code);
  if (!f && code==='DES' && $('.firm')) { $('.firm').scrollIntoView({block:'center'}); return true; }
  if (!f) return false;
  const p = f.closest('.panel'); p.scrollIntoView({ block: 'center' }); p.style.outline = '2px solid var(--acc)'; p.style.outlineOffset = '-2px'; setTimeout(() => { p.style.outline = ''; }, 1600);
  return true;
}

/* ---------- command line ---------- */
const CMD_VIEW = { COMPARE: 'compare', OVERVIEW:'home', MARKETS:'dash', COMPANY:'analysis', HOME: 'home', DASH: 'dash', DASHBOARD: 'dash', ANALYSIS: 'analysis', MODELS: 'models', MODEL: 'models', SCREEN: 'screen', SCREENER: 'screen', EARN: 'earn', EARNINGS: 'earn', OPTIONS: 'options', OPT: 'options', WATCH: 'watch', WATCHLIST: 'watch', MACRO: 'macro', NEWS: 'news', PORTFOLIO: 'portfolio', PORT: 'portfolio' };
const CMD_TOOL = { MASTER: 'master', DCF: 'dcf', EPS: 'eps', LBO: 'lbo', COMPS: 'comps', COMP: 'comps', '3S': 'stmt', '3STMT': 'stmt', STMT: 'stmt', MA: 'ma', 'M&A': 'ma' };
const CMD_PANEL = { GP: 'GP', CHART: 'GP', DES: 'DES', KEY: 'KEY', ANR: 'ANR', SIG: 'SIG', FA: 'FA', BAL: 'BAL', EE: 'EE', COMP: 'COMP' };
const SAMPLE_LIST = FULLS.join(', ');
function runCommand(text) {
  const t = text.trim().toUpperCase().replace(/\s+/g, ' ');
  if (!t) return { ok: false, msg: '' };
  const words = t.split(' ');
  if (words[0] === 'COMPARE' || words.includes('VS')) {
    go('compare', compareList(words.filter((w) => w !== 'COMPARE' && w !== 'VS').map(canonicalSymbol).join(',')).join(','));
    return { ok: true, msg: '' };
  }
  const [first, b] = words;
  const a = canonicalSymbol(first);
  if (a === 'HELP' || a === '?') { showHelp(); return { ok: true, msg: '' }; }
  if (CMD_VIEW[a]) {
    const v = CMD_VIEW[a];
    if (!b) { go(v); return { ok: true, msg: '' }; }
    if (v === 'models') { const tool = CMD_TOOL[b]; if (tool) { go('models', tool + '-' + S.msym); return { ok: true, msg: '' }; } }
    if (!tickerLike(b)) return { ok: false, msg: `"${b}" is not a ticker symbol. Try AAPL, or HELP.` };
    if (v === 'analysis') { S.sym = b; go('analysis', b); return { ok: true, msg: '' }; }
    if (v === 'models') { S.msym = b; go('models', S.mtool + '-' + b); return { ok: true, msg: '' }; }
    if (v === 'options') { S.osym = b; go('options', b); return { ok: true, msg: '' }; }
    if (v === 'news') { go('news', b); return { ok: true, msg: '' }; }
    go(v); return { ok: true, msg: '' };
  }
  if (CMD_TOOL[a] && !b && !symOk(a)) { go('models', CMD_TOOL[a] + '-' + S.msym); return { ok: true, msg: '' }; }
  if(extraQuotes.has(a) && !b){go('analysis',a);return {ok:true,msg:''}}
  if (symOk(a) || (tickerLike(a) && !CMD_TOOL[a])) {
    if (!b) { S.sym = a; go('analysis', a); return { ok: true, msg: '' }; }
    if (CMD_TOOL[b] && b!=='COMP') { S.msym = a; S.mtool = CMD_TOOL[b]; go('models', S.mtool + '-' + a); return { ok: true, msg: '' }; }
    if (CMD_PANEL[b]) {
      S.sym = a; go('analysis', a);
      // a hash change draws the page a moment later, so look for the panel once it is there
      let tries = 0; const code = CMD_PANEL[b];
      const look = () => {
        if (flashPanel(code)) return;
        if (++tries < 8) { setTimeout(look, 70); return; }
        const m = document.getElementById('cmdmsg'); if (m) { m.textContent = `${a} has no ${b} panel.`; m.classList.add('on', 'err'); }
      };
      setTimeout(look, 70);
      return { ok: true, msg: '' };
    }
    if (b === 'NEWS') { go('news', a); return { ok: true, msg: '' }; }
    if (b === 'OPT' || b === 'OPTIONS') { S.osym = a; go('options', a); return { ok: true, msg: '' }; }
    return { ok: false, msg: `Unknown command "${b}" after ${a}. Try ${a} GP, ${a} DCF, ${a} NEWS, ${a} OPT or HELP.` };
  }
  if (a.startsWith('^')) return { ok: false, msg: 'Index pages live on Dash. Try DASH, or a stock such as AAPL.' };
  return { ok: false, msg: `Unknown command "${text.trim()}". Try AAPL, AAPL DCF, SCREEN, NEWS or HELP.` };
}
// Text the command bar runs as it stands: a workspace or tool word, help, or a known ticker followed by something.
function isCommandText(t) {
  const [a, b] = t.split(/\s+/);
  // Only some workspaces take a ticker: "Home Depot" is a company, "NEWS NVDA" is a command.
  const workspace = CMD_VIEW[a] && (!b || ['analysis', 'models', 'options', 'news'].includes(CMD_VIEW[a]));
  return !!(a === 'HELP' || a === '?' || a === 'COMPARE' || / VS /.test(t) || workspace || (!b && CMD_TOOL[a]) || (b && (CMD_TOOL[b] || CMD_PANEL[b] || ['NEWS', 'OPT', 'OPTIONS'].includes(b) || symOk(a))));
}
// Companies the live search found for the text being typed (any listed ticker or company name, not only the ones already loaded).
const SEARCH = { q: '', rows: [] };
async function remoteSearch(q) {
  const r = await dataGet('/api/search?q=' + encodeURIComponent(q), { ttlMs: 5 * 60e3 });
  return (r.state === 'fresh' || r.state === 'stale') && Array.isArray(r.value) ? r.value.filter((x) => x && x.symbol && !x.symbol.startsWith('^')) : [];
}
function suggestions(text) {
  const t = text.trim().toUpperCase();
  if (!t) return [['AAPL','Apple Inc.'],['NVDA','NVIDIA'],['MSFT','Microsoft'],['AAPL DCF','Apple discounted cash flow'],['SCREEN','Stock screener'],['HELP','Keyboard shortcuts']];
  const out = [];
  const first = t.split(' ')[0];
  Object.keys(CMD_VIEW).filter((c) => c.indexOf(t) === 0 && ['DASHBOARD', 'MODEL', 'SCREENER', 'EARNINGS', 'WATCHLIST', 'PORT', 'OPT'].indexOf(c) < 0).forEach((c) => out.push([c, 'Open ' + c.charAt(0) + c.slice(1).toLowerCase()]));
  const folded = foldName(t);
  lookupSymbols.filter((s) => s.indexOf(t) === 0 || (folded && foldName(NAMES[s]).indexOf(folded) >= 0)).sort((a,b)=>(b===t)-(a===t)||Number(b.startsWith(t))-Number(a.startsWith(t))).slice(0, 6).forEach((s) => out.push([s, NAMES[s]]));
  if (symOk(first) && t.indexOf(' ') > 0) {
    const rest = t.split(' ').slice(1).join(' ');
    Object.keys(CMD_TOOL).filter((c) => MODELABLE.includes(first)&&c.indexOf(rest) === 0 && c !== 'COMP' && c !== 'STMT' && c !== '3STMT' && c !== 'M&A').forEach((c) => out.push([first + ' ' + c, c + ' model for ' + first]));
    (FULLS.includes(first)?['GP','FA','ANR','COMP','NEWS']:hasPerf(first)?['GP','OPT']:['OPT']).filter((c) => c.indexOf(rest) === 0).forEach((c) => out.push([first + ' ' + c, 'Jump to ' + c + ' for ' + first]));
  } else if (symOk(t)) {
    ;(FULLS.includes(t)?['GP','DCF','NEWS']:hasPerf(t)?['GP','OPT']:['OPT']).forEach((c) => out.push([t + ' ' + c, c + ' for ' + t]));
  }
  if (SEARCH.q && SEARCH.q === t.toLowerCase()) {
    for (const r of rankSearch(SEARCH.rows, t)) if (!out.some((o) => o[0] === r.symbol)) out.push([r.symbol, [r.name, r.exchange].filter(Boolean).join(' · ')]);
  }
  return out.slice(0, 9);
}
function bindCommand() {
  const input = $('#cmd'), list = $('#sugg'), msg = $('#cmdmsg');
  let items = [], sel = -1;
  const say = (m, err) => { msg.textContent = m; msg.classList.toggle('on', !!m); msg.classList.toggle('err', !!err); };
  const hide = () => { list.classList.remove('on'); input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); sel = -1; };
  let searchTimer = 0;
  const draw = () => {
    items = suggestions(input.value);
    const q = input.value.trim().toLowerCase();
    if (q.length >= 2 && !isCommandText(q.toUpperCase()) && SEARCH.q !== q) {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(async () => {
        const rows = await remoteSearch(q);
        // Results that arrive after the person has moved on must not reopen the list.
        if (q === input.value.trim().toLowerCase() && document.activeElement === input) { SEARCH.q = q; SEARCH.rows = rows; draw(); }
      }, 220);
    }
    if (!items.length) { hide(); return; }
    list.innerHTML = items.map((s, i) => `<li role="option" id="sg-${i}" data-i="${i}" aria-selected="${i === sel}"><b>${esc(s[0])}</b><span>${esc(s[1])}</span></li>`).join('');
    list.classList.add('on'); input.setAttribute('aria-expanded', 'true');
    if (sel >= 0) input.setAttribute('aria-activedescendant', 'sg-' + sel); else input.removeAttribute('aria-activedescendant');
  };
  const exec = (text) => {
    const r = runCommand(text);
    hide();
    if (r.ok) { say(''); input.value = ''; input.blur(); const sc = document.getElementById('screen'); if (sc && !$('#dlg')) sc.focus({ preventScroll: true }); } else say(r.msg, true);
  };
  // Enter on words that are not a ticker or a command: wait for the search, so a name opens the right company.
  let entering = false;
  const enter = async () => {
    const typed = input.value, query = typed.trim().toUpperCase();
    if (!query || isCommandText(query) || symOk(canonicalSymbol(query)) || extraQuotes.has(query)) { exec(typed); return; }
    if (entering) return;
    entering = true; say('Searching…');
    const rows = await Promise.race([remoteSearch(query.toLowerCase()), new Promise((done) => setTimeout(() => done([]), 3000))]);
    entering = false;
    if (input.value !== typed) return; // they kept typing
    say('');
    const local = items.find((i) => foldName(NAMES[i[0]]).includes(foldName(query)));
    const exact = rows.find((r) => r.symbol === query);
    // With no answer from the search, something shaped like a ticker is opened as typed rather than guessed from names.
    const guess = rows.length || query.length > 5 ? local : null;
    exec(exact ? exact.symbol : guess ? guess[0] : pickMatch(rows, query) || typed);
  };
  input.addEventListener('focus', draw);
  input.addEventListener('input', () => { sel = -1; say(''); draw(); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { if (!items.length) return; e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length; draw(); }
    else if (e.key === 'Escape') { hide(); say(''); input.value = ''; input.blur(); }
    else if (e.key === 'Enter') { e.preventDefault(); if (sel >= 0 && items[sel]) exec(items[sel][0]); else enter(); }
  });
  list.addEventListener('mousedown', (e) => { const li = e.target.closest('li'); if (li) { e.preventDefault(); exec(items[+li.dataset.i][0]); } });
  input.addEventListener('blur', () => setTimeout(hide, 120));
  $('#cmdform').addEventListener('submit', (e) => e.preventDefault());
}

/* ---------- chart (analysis) ---------- */
function chartSeries(C) {
  const pts = companyBars(C,S.range);
  const spy=S.vs&&!intraday(S.range)&&benchmark(pts,C.sym);
  if (spy) {
    const b = pts[0].c, sb = spy[0];
    return { pts, main: pts.map((p) => (p.c / b - 1) * 100), cmp: spy.map((c) => (c / sb - 1) * 100), pctMode: true };
  }
  return { pts, main: pts.map((p) => p.c), cmp: null, pctMode: false };
}
function drawChart(C) {
  const box = document.getElementById('cbox'); if (!box || !C.ch) return;
  const W = box.clientWidth, H = box.clientHeight; if (!W || !H) return;
  const { pts, main, cmp, pctMode } = chartSeries(C);
  if (pts.length < 2) return;
  const intra = intraday(S.range);
  const Q = C.Q, n = pts.length, pad = { l: 6, r: 50, t: 10, b: 20 }, volH = Math.round((H - pad.t - pad.b) * 0.16);
  const ph = H - pad.t - pad.b - volH - 4;
  let all = main.concat(cmp || []);
  const ref = [];
  if (!pctMode) [['50D', Q.priceAvg50, 'var(--s3)'], ['200D', Q.priceAvg200, 'var(--s2)']].forEach((r) => { const mn = Math.min(...main), mx = Math.max(...main); if (r[1] != null && r[1] >= mn * 0.97 && r[1] <= mx * 1.03) { ref.push(r); all = all.concat([r[1]]); } });
  let mn = Math.min(...all), mx = Math.max(...all); const sp = (mx - mn) || 1; mn -= sp * 0.05; mx += sp * 0.05;
  // Trading hours sit side by side (no nights or weekends); longer ranges are spaced by date.
  const X = (i) => pad.l + (W - pad.l - pad.r) * (intra ? i / (n - 1) : (pts[i].t-pts[0].t)/(last(pts).t-pts[0].t)), Y = (v) => pad.t + ph * (1 - (v - mn) / (mx - mn));
  const vmax = Math.max(...pts.map((p) => p.v || 0)) || 1;
  let g = '';
  for (let k = 0; k <= 4; k++) { const v = mn + (mx - mn) * k / 4, y = Y(v); g += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y}" y2="${y}" stroke="var(--line)" stroke-width="1"/><text x="${W - pad.r + 5}" y="${y + 3.5}" fill="var(--ink3)" font-family="var(--mono)" font-size="10">${pctMode ? sg(v, 0, '%') : nf(v, v >= 100 ? 0 : 2)}</text>`; }
  const ticks = W<420?3:5;
  const tickStyle = S.range === '1D' ? { hour: 'numeric', minute: '2-digit' } : longRanges.includes(S.range) ? { month: 'short', year: '2-digit' } : { month: 'short', day: 'numeric' };
  for (let k = 0; k < ticks; k++) { const fraction=k/(ticks-1), stamp=intra?pts[Math.round(fraction*(n-1))].t:pts[0].t+fraction*(last(pts).t-pts[0].t); g += `<text x="${pad.l+fraction*(W-pad.l-pad.r)}" y="${H - 5}" text-anchor="${k === 0 ? 'start' : k === ticks - 1 ? 'end' : 'middle'}" fill="var(--ink3)" font-family="var(--mono)" font-size="10">${dFmt(stamp, tickStyle)}</text>`; }
  const bw = Math.max(1, (W - pad.l - pad.r) / n * 0.62);
  const vb = pts.map((p, i) => `<rect x="${(X(i) - bw / 2).toFixed(1)}" y="${(H - pad.b - (p.v || 0) / vmax * volH).toFixed(1)}" width="${bw.toFixed(1)}" height="${((p.v || 0) / vmax * volH).toFixed(1)}" fill="var(--ink3)" opacity=".35"/>`).join('');
  const line = (a) => a.map((v, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1)).join('');
  const area = `${line(main)} L${X(n - 1).toFixed(1)} ${(pad.t + ph).toFixed(1)} L${X(0).toFixed(1)} ${(pad.t + ph).toFixed(1)}Z`;
  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" tabindex="0" aria-label="${C.sym} price chart, ${S.range}, from ${nf(pts[0].c)} to ${nf(last(pts).c)}, ${sg((last(pts).c / pts[0].c - 1) * 100, 1, '%')}. Use left and right arrow keys to read values.">${g}${vb}`;
  ref.forEach((r) => { svg += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${Y(r[1])}" y2="${Y(r[1])}" stroke="${r[2]}" stroke-width="1.2" stroke-dasharray="4 3"/><text x="${pad.l + 3}" y="${Y(r[1]) - 3}" fill="${r[2]}" font-family="var(--mono)" font-size="9.5" font-weight="600">${r[0]}</text>`; });
  svg += `<path d="${area}" fill="var(--s1)" opacity=".10"/>`;
  if (cmp) svg += `<path d="${line(cmp)}" fill="none" stroke="var(--s2)" stroke-width="1.5"/>`;
  svg += `<path d="${line(main)}" fill="none" stroke="var(--s1)" stroke-width="1.8"/><line id="cur" x1="0" x2="0" y1="${pad.t}" y2="${H - pad.b}" stroke="var(--ink2)" stroke-width="1" opacity="0"/><circle id="dot" r="3.5" fill="var(--s1)" stroke="var(--panel)" stroke-width="1.5" opacity="0"/></svg>`;
  box.innerHTML = svg;
  document.getElementById('leg').innerHTML = `<span><i style="border-color:var(--s1)"></i>${C.sym}</span>` + (cmp ? '<span><i style="border-color:var(--s2)"></i>SPY (rebased)</span>' : '') + ref.map((r) => `<span><i class="d" style="border-color:${r[2]}"></i>${r[0]} avg ${nf(r[1])}</span>`).join('') + (pts.some(p=>p.v)?'<span class="mut">volume bars below</span>':'');
  const el = box.querySelector('svg'), cur = box.querySelector('#cur'), dot = box.querySelector('#dot'), ro = document.getElementById('readout');
  const show = (i) => { i = Math.max(0, Math.min(n - 1, i)); S.idx = i; const x = X(i); cur.setAttribute('x1', x); cur.setAttribute('x2', x); cur.setAttribute('opacity', '1'); dot.setAttribute('cx', x); dot.setAttribute('cy', Y(main[i])); dot.setAttribute('opacity', '1'); const p = pts[i]; ro.textContent = `${dFmt(p.t, intra ? { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' } : { month: 'short', day: 'numeric', year: 'numeric' })}  ·  ${pctMode ? C.sym + ' ' + sg(main[i], 1, '%') + '  ·  SPY ' + sg(cmp[i], 1, '%') : (p.quote?'latest ':intra?'price ':'close ') + px(p.c)}  ·  vol ${vol(p.v)}`; };
  el.addEventListener('pointermove', (e) => { const r = el.getBoundingClientRect(), x = (e.clientX - r.left) * (W / r.width); show(pts.reduce((b,p,i)=>Math.abs(X(i)-x)<Math.abs(X(b)-x)?i:b,0)); });
  el.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); show((S.idx == null ? n - 1 : S.idx) + (e.key === 'ArrowLeft' ? -1 : 1)); } });
}

/* ---------- panels shared by several tabs ---------- */
const SHARED = {
  mkt() {
    const sec = D.sectors, mxs = Math.max(...sec.map((s) => Math.abs(s.changesPercentage))) || 1;
    return panel({ id: 'mkt', fn: 'WEI', title: 'Markets', body: `${table(['Index', 'Level', 'Chg'], D.idx.map((i) => tr([esc(SHORT[i.name] || i.name), nf(i.price), chgCell(i.changesPercentage)])), 'Indices')}
     <div class="subh">Treasury yields</div>${table(['Term', 'Yield', 'Chg'], D.yields.map((y) => tr([esc(y.maturity), nf(y.yield, 3) + '%', { h: sg(y.change, 2, '%'), c: cl(y.change) }])), 'Treasury yields')}
     <div class="subh">Sectors today</div>${sec.map((s) => { const w = Math.abs(s.changesPercentage) / mxs * 50, v = s.changesPercentage; return `<div class="sec"><span>${esc(s.sector)}</span><span class="bar" role="img" aria-label="${esc(s.sector)} ${sg(v, 2, '%')}"><i style="${v >= 0 ? `left:50%;width:${w}%;background:var(--up)` : `left:${50 - w}%;width:${w}%;background:var(--down)`}"></i></span><span class="${cl(v)}" style="text-align:right">${sg(v, 2, '%')}</span></div>`; }).join('')}<div style="height:6px"></div>` });
  },
  mov() {
    return panel({ id: 'mov', fn: 'MOST', title: 'Most active', body: table(['Ticker', 'Price', 'Chg'], D.actives.map((a) => tr([tk(a.symbol), nf(a.price), chgCell(a.changesPercentage)])), 'Most active') });
  },
  news(list, meta) {
    return panel({ id: 'news', fn: 'N', title: 'News', meta, body: list.map((n) => `<div class="nws">${storyButton(n)}<span class="src">${esc(n.site)} · ${rel(n.publishedDate)}</span></div>`).join('') });
  },
};

/* ---------- boot ---------- */
function boot() {
  importOldData(); // before anything is drawn, so a returning visitor's own list is what loads
  document.getElementById('app').innerHTML = shellHtml();
  setTheme(store.get('theme','dark'), false);
  applyLayout();
  bindCommand();
  bindFieldEvents();
  document.addEventListener('click', (e) => {
    const t = e.target.closest('button,a'); if (!t) return;
    // A link inside the app changes the page without a reload (a new tab, a modified click or an outside link behaves normally).
    if (t.tagName === 'A' && !e.defaultPrevented && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && !t.target && !t.hasAttribute('download')) {
      const r = internalRoute(t.getAttribute('href'));
      if (r) { e.preventDefault(); if (r.theme) { S.themeSet = true; setTheme(r.theme, true); } go(r.view, r.arg); return; }
    }
    if (t.id === 'themebtn') { setTheme(S.theme === 'dark' ? 'light' : 'dark', true); if (S.themeSet) { const u = new URL(location.href); u.searchParams.set('theme', S.theme); history.replaceState(null, '', u.pathname + u.search); } return; }
    if (t.id === 'helpbtn') { showHelp(); return; }
    if (t.dataset.csv) { const make = CSV[t.dataset.csv]; if (make) downloadCsv(...make()); return; }
    if (t.id === 'acctbtn') { acctClick(); return; }
    if (t.dataset.foot) { showFoot(t.dataset.foot); return; }
    if (t.dataset.dlg != null) { const d = $('#dlg'); const a = d && d._actions[+t.dataset.dlg]; if (a) a.fn(); return; }
    if (t.dataset.range !== undefined) {
      const range = S.range = t.dataset.range, syms = intraday(range) ? [S.sym] : [S.sym, 'SPY'];
      // Draw what is here at once, then again when this range's history has arrived.
      if (syms.some((s) => !haveBars(s, range))) {
        S.loadingRange = range;
        withBars(syms, range, () => { if (S.loadingRange === range) S.loadingRange = ''; if (S.view === 'analysis' && S.range === range) VIEWS.analysis.redo(); });
      }
      VIEWS.analysis.redo();
      return;
    }
    if (t.hasAttribute('data-vs') && !t.disabled) { S.vs = !S.vs; if (VIEWS.analysis.redo) VIEWS.analysis.redo(); return; }
    const v = VIEWS[S.view]; if (v && v.click) v.click(t, e);
  });
  let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (VIEWS[S.view].resize) VIEWS[S.view].resize(); }, 80); });
  addEventListener('popstate', renderRoute);
  // Lists redrawn in place write #view links; give them their real addresses, so opening one in a new tab works.
  new MutationObserver(() => pathify(document.body)).observe(document.body, { childList: true, subtree: true });
  addEventListener('keydown', (e) => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
    if (e.key === 'Escape' && $('#dlg') && !$('#dlg').dataset.modal) { closeDialog(); return; }
    if (typing || e.metaKey || e.ctrlKey || e.altKey || $('#dlg')) return;
    if (e.key === '/') { e.preventDefault(); $('#cmd').focus(); }
    else if (e.key === '?') { e.preventDefault(); showHelp(); }
    else if (/^F[1-4]$/.test(e.key)) { e.preventDefault(); const id = ['home', 'dash', 'analysis', 'models'][+e.key[1] - 1]; const r = internalRoute(navHref(id)); go(r.view, r.arg); }
  });
  renderRoute();
  showNotice();
  initAccount();
  startRefresh();
}
