/* Compare: up to four companies side by side, with a year of price change drawn from the same start. */
const compareSyms = (arg) => { const l = compareList(arg); return l.length ? l : compareList([S.sym, S.sym === 'MSFT' ? 'AAPL' : 'MSFT'].join(',')); };
const compareNeeds = (syms) => loadQuotes(dataGet, syms, D).then(() => Promise.all(syms.flatMap((s) => [loadFinancials(dataGet, s, D), loadBars(dataGet, s, '1Y', D)])));
const statementsOf = (s, key) => hasData(D.fin[s] && D.fin[s][key]);
const marginOf = (s, key) => { const r = last(statementsOf(s, 'incomeStatement')); return r && r.revenue > 0 && Number.isFinite(r[key]) ? (r[key] / r.revenue) * 100 : null; };
const asPct = (v) => (v == null ? '—' : nf(v, 1) + '%');
// [label, value(symbol, quote), shown]
const COMPARE_ROWS = [
  ['Price', (s, q) => q.price, px],
  ['Day change', (s, q) => q.changesPercentage, (v) => (v == null ? '—' : sg(v, 2, '%'))],
  ['Market cap', (s, q) => q.marketCap, big],
  ['P/E', (s, q) => q.pe, (v) => nf(v, 1)],
  ['Forward P/E', (s, q) => q.forwardPE, (v) => nf(v, 1)],
  ['Dividend yield', (s, q) => q.dividendYield, (v) => (v == null ? '—' : nf(v, 2) + '%')],
  ['Revenue, latest year', (s) => (last(statementsOf(s, 'incomeStatement')) || {}).revenue, big],
  ['Revenue growth', (s) => { const i = statementsOf(s, 'incomeStatement'); return i.length > 1 ? growth(last(i).revenue, i[i.length - 2].revenue) : null; }, (v) => (v == null ? '—' : sg(v, 1, '%'))],
  ['Gross margin', (s) => marginOf(s, 'grossProfit'), asPct],
  ['Operating margin', (s) => marginOf(s, 'operatingIncome'), asPct],
  ['Net margin', (s) => marginOf(s, 'netIncome'), asPct],
  ['Debt / equity', (s) => { const b = last(statementsOf(s, 'balanceSheet')); return b && b.totalStockholdersEquity > 0 ? b.totalDebt / b.totalStockholdersEquity : null; }, (v) => (v == null ? '—' : nf(v, 2) + '×')],
  ['Position in 52-week range', (s, q) => (q.yearHigh > q.yearLow ? ((q.price - q.yearLow) / (q.yearHigh - q.yearLow)) * 100 : null), (v) => (v == null ? '—' : Math.round(v) + '%')],
];
let COMPARE = [];
const compareValue = (row, s) => { const v = QUOTE[s] ? row[1](s, QUOTE[s]) : null; return Number.isFinite(v) ? v : null; };
function compareChart(syms) {
  const series = syms.map((s, i) => ({ s, color: SERIES_COLORS[i], bars: (D.bars[s] && D.bars[s]['1Y']) || [] })).filter((x) => x.bars.length > 1);
  if (!series.length) return note('Price history is unavailable for these companies right now.');
  series.forEach((x) => { x.y = x.bars.map((b) => (b.c / x.bars[0].c - 1) * 100); });
  const W = 720, H = 240, pad = { l: 8, r: 52, t: 10, b: 20 };
  const t0 = Math.min(...series.map((x) => x.bars[0].t)), t1 = Math.max(...series.map((x) => last(x.bars).t));
  const all = series.flatMap((x) => x.y), lo = Math.min(0, ...all), hi = Math.max(0, ...all), span = hi - lo || 1;
  const X = (t) => pad.l + (W - pad.l - pad.r) * ((t - t0) / (t1 - t0 || 1)), Y = (v) => pad.t + (H - pad.t - pad.b) * (1 - (v - lo) / span);
  // Round steps, always including zero.
  const step = [1, 2, 5, 10, 20, 25, 50, 100, 200, 500].find((v) => v >= span / 4) || 1000;
  let grid = '';
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) grid += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--${v ? 'line' : 'ink3'})"/><text x="${W - pad.r + 6}" y="${Y(v) + 3.5}" fill="var(--ink3)" font-family="var(--mono)" font-size="10">${sg(v, 0, '%')}</text>`;
  const dates = [t0, (t0 + t1) / 2, t1].map((t, k) => `<text x="${X(t)}" y="${H - 5}" text-anchor="${['start', 'middle', 'end'][k]}" fill="var(--ink3)" font-family="var(--mono)" font-size="10">${dFmt(t, { month: 'short', year: '2-digit' })}</text>`).join('');
  const lines = series.map((x) => `<path d="${x.bars.map((b, i) => (i ? 'L' : 'M') + X(b.t).toFixed(1) + ' ' + Y(x.y[i]).toFixed(1)).join('')}" fill="none" stroke="${x.color}" stroke-width="1.8" stroke-linejoin="round"/>`).join('');
  const label = 'Price change over one year: ' + series.map((x) => x.s + ' ' + sg(last(x.y), 1, '%')).join(', ');
  return `<div class="pad"><svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block" role="img" aria-label="${esc(label)}">${grid}${dates}${lines}</svg></div><div class="leg">${series.map((x) => `<span><i style="border-color:${x.color}"></i>${esc(x.s)} ${sg(last(x.y), 1, '%')}</span>`).join('')}</div>`;
}
VIEWS.compare = {
  label: 'Compare',
  render(arg) {
    const syms = (COMPARE = compareSyms(arg));
    const missing = syms.filter((s) => !QUOTE[s]);
    const rows = COMPARE_ROWS.map((row) => tr([row[0], ...syms.map((s) => row[2](compareValue(row, s)))]));
    const chips = syms.map((s) => `<button type="button" class="btn sm" data-crm="${esc(s)}" aria-label="Remove ${esc(s)}">${esc(s)} ✕</button>`).join('');
    const form = `<form class="form" id="cform" autocomplete="off">${chips}<label class="sr" for="cadd">Add a company</label><input class="inp" id="cadd" list="stocklist" placeholder="Add a ticker" maxlength="12" spellcheck="false" style="width:150px"${syms.length >= COMPARE_MAX ? ' disabled' : ''}><button type="submit" class="btn pri"${syms.length >= COMPARE_MAX ? ' disabled' : ''}>Add</button><button type="button" class="btn" data-csv="compare">Download CSV</button></form><div class="errtxt" id="cmsg" role="status">${missing.length ? 'We could not find ' + esc(missing.join(', ')) + '.' : ''}</div>`;
    return `<div class="stack">${panel({ id: 'cmpsel', title: 'Companies', meta: `up to ${COMPARE_MAX}`, body: form })}
    ${panel({ id: 'cmpchart', title: 'Price change, one year', body: compareChart(syms) })}
    ${panel({ id: 'cmptable', title: 'Side by side', meta: 'latest price and annual statements', body: table(['Measure', ...syms.map((s) => tk(s))], rows, 'Company comparison') })}</div>`;
  },
  mount() {
    $('#cform').addEventListener('submit', (e) => {
      e.preventDefault();
      const s = canonicalSymbol($('#cadd').value);
      if (!s) return;
      if (!tickerLike(s)) { $('#cmsg').textContent = 'That is not a ticker symbol.'; return; }
      go('compare', compareList([...COMPARE, s].join(',')).join(','));
    });
  },
  click(t) {
    if (t.dataset.crm) { const next = COMPARE.filter((s) => s !== t.dataset.crm); go('compare', next.join(',')); }
  },
};
CSV.compare = () => ['compare-' + COMPARE.join('-'), [['Measure', ...COMPARE], ...COMPARE_ROWS.map((row) => [row[0], ...COMPARE.map((s) => compareValue(row, s))])]];
