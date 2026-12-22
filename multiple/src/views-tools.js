/* Tools: Models (Master, DCF, EPS, LBO, Comps, 3-Statement, M&A), Options pricer, Screener.
   The maths come from the tested helpers in src/vendor (the same ones the live app uses). */

const SCENARIOS = [
  { name: 'Bear', description: 'Recession scenario with margin compression and multiple contraction', revGrowth: -2, grossMargin: 35, ebitdaMargin: 15, netMargin: 8, taxRate: 25, daaPct: 5, capexPct: 3, nwcPct: 2, riskFree: 5.0, erp: 7.0, beta: 1.4, preTaxDebt: 7.0, debtPct: 40, termGrowth: 1.5, entryMultiple: 8, exitMultiple: 8, lboDebtPct: 50, intRate: 9, targetPE: 12 },
  { name: 'Conservative', description: 'Below-trend growth with cautious assumptions', revGrowth: 3, grossMargin: 38, ebitdaMargin: 20, netMargin: 12, taxRate: 23, daaPct: 5, capexPct: 4, nwcPct: 1.5, riskFree: 4.5, erp: 6.0, beta: 1.2, preTaxDebt: 6.0, debtPct: 35, termGrowth: 2.0, entryMultiple: 10, exitMultiple: 10, lboDebtPct: 55, intRate: 8, targetPE: 16 },
  { name: 'Base', description: 'Consensus estimates reflecting current market conditions', revGrowth: 8, grossMargin: 42, ebitdaMargin: 25, netMargin: 15, taxRate: 21, daaPct: 5, capexPct: 4, nwcPct: 1, riskFree: 4.3, erp: 5.5, beta: 1.0, preTaxDebt: 5.0, debtPct: 30, termGrowth: 2.5, entryMultiple: 12, exitMultiple: 12, lboDebtPct: 60, intRate: 7, targetPE: 20 },
  { name: 'Bull', description: 'Above-trend growth with margin expansion', revGrowth: 15, grossMargin: 48, ebitdaMargin: 30, netMargin: 20, taxRate: 19, daaPct: 4, capexPct: 5, nwcPct: 0.5, riskFree: 3.8, erp: 5.0, beta: 0.9, preTaxDebt: 4.5, debtPct: 25, termGrowth: 3.0, entryMultiple: 14, exitMultiple: 16, lboDebtPct: 65, intRate: 6, targetPE: 25 },
  { name: 'Aggressive', description: 'Hyper-growth with significant multiple expansion', revGrowth: 25, grossMargin: 55, ebitdaMargin: 35, netMargin: 25, taxRate: 18, daaPct: 3, capexPct: 6, nwcPct: 0, riskFree: 3.5, erp: 4.5, beta: 0.8, preTaxDebt: 4.0, debtPct: 20, termGrowth: 3.5, entryMultiple: 16, exitMultiple: 20, lboDebtPct: 70, intRate: 5.5, targetPE: 35 },
  { name: 'Custom', description: 'Your own assumptions: every input is yours to set', revGrowth: 8, grossMargin: 42, ebitdaMargin: 25, netMargin: 15, taxRate: 21, daaPct: 5, capexPct: 4, nwcPct: 1, riskFree: 4.3, erp: 5.5, beta: 1.0, preTaxDebt: 5.0, debtPct: 30, termGrowth: 2.5, entryMultiple: 12, exitMultiple: 12, lboDebtPct: 60, intRate: 7, targetPE: 20 },
];
const TOOLS = [['master', 'MASTER'], ['dcf', 'DCF'], ['eps', 'EPS'], ['lbo', 'LBO'], ['comps', 'COMPS'], ['stmt', '3-STATEMENT'], ['ma', 'M&A']];
const clampN = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const SPEC = {
  revGrowth: { min: -50, max: 100 }, grossMargin: { min: 0, max: 100 }, ebitdaMargin: { min: -100, max: 100 }, ebitMargin: { min: -100, max: 100 }, netMargin: { min: -100, max: 100 }, taxRate: { min: 0, max: 60 },
  daaPct: { min: 0, max: 40 }, capexPct: { min: 0, max: 50 }, nwcPct: { min: -20, max: 30 }, riskFree: { min: 0, max: 15 }, erp: { min: 0, max: 15 }, beta: { min: 0.1, max: 3 }, preTaxDebt: { min: 0, max: 25 },
  debtPct: { min: 0, max: 90 }, termGrowth: { min: -2, max: 6 }, entryMultiple: { min: 1, max: 60 }, exitMultiple: { min: 1, max: 60 }, lboDebtPct: { min: 0, max: 90 }, intRate: { min: 0, max: 30 }, targetPE: { min: 1, max: 100 },
  feesPct: { min: 0, max: 20 }, sweepPct: { min: 0, max: 100 }, exitYear: { min: 1, max: 10, dec: 0 }, shareGrowth: { min: -20, max: 20 }, interest: { min: 0, max: 1e6, dec: 0 },
  premium: { min: -50, max: 300 }, cashPct: { min: 0, max: 100 }, cashIntRate: { min: 0, max: 30 }, synergies: { min: 0, max: 1e6, dec: 0 }, writeups: { min: 0, max: 1e6, dec: 0 }, feePct: { min: 0, max: 20 },
  cogsPct: { min: 0, max: 100 }, rdPct: { min: 0, max: 100 }, smPct: { min: 0, max: 100 }, gaPct: { min: 0, max: 100 }, otherOpexPct: { min: -50, max: 100 }, intIncome: { min: 0, max: 1e6, dec: 0 }, intExpense: { min: 0, max: 1e6, dec: 0 },
  otherIncome: { min: -1e6, max: 1e6, dec: 0 }, dps: { min: 0, max: 1000, dec: 2 }, arDays: { min: 0, max: 365, dec: 1 }, invDays: { min: 0, max: 365, dec: 1 }, apDays: { min: 0, max: 365, dec: 1 }, sbcPct: { min: 0, max: 40 },
  acquisitions: { min: 0, max: 1e6, dec: 0 }, debtIssuance: { min: -1e6, max: 1e6, dec: 0 }, shareRepurchases: { min: -1e6, max: 1e6, dec: 0 },
};
const F = (k, label, v, suf) => fld(k, label, v, { suf: suf == null ? '%' : suf, dec: (SPEC[k] && SPEC[k].dec != null) ? SPEC[k].dec : 4 });
const rnd1 = (v) => Math.round(v * 10) / 10;

/* ---------- company context for the models ---------- */
const MCACHE = {};
function mctx(sym) {
  // Built again when the price has moved (a refresh), so "current" means current.
  if (MCACHE[sym] && MCACHE[sym].Q.price === QUOTE[sym]?.price) return MCACHE[sym];
  const fn = D.fin[sym], Q = QUOTE[sym]; if (!fn || !Q) return null;
  const base = companyBaseline({ income: fn.incomeStatement, cashFlow: fn.cashFlow, balanceSheet: fn.balanceSheet, keyStats: fn.keyStats, quote: Q });
  const M = { sym, Q, fn, base, KS: fn.keyStats, assess: assessFinancials(fn, new Date(NOW)), scen: anchorScenarios(SCENARIOS, base), INC: hasData(fn.incomeStatement) };
  MCACHE[sym] = M; return M;
}
const TS = store.get('models',{});
const tidy = (o) => { Object.keys(o).forEach((k) => { if (typeof o[k] === 'number' && k[0] !== '_' && isFinite(o[k])) o[k] = Math.round(o[k] * 100) / 100; }); return o; };
const tstate = (tool,sym,init)=>{
  const k=tool+':'+sym, defaults=tidy(init()), saved=TS[k];
  if(tool==='ma' && saved && !saved._tgt) saved._tgt=maTarget(sym); // saved before there was a choice to make
  if(badModelState(tool, saved, defaults, { scenarios: SCENARIOS.length, self: sym })){
    badSave();delete TS[k];
  }
  const values=TS[k] ||= defaults;
  for(const key of Object.keys(values))if(SPEC[key]?.dec===0)values[key]=Math.round(values[key]);
  return values;
};
const quant = (arr, p) => { const a = [...arr].sort((x, y) => x - y), i = (a.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i); return a[lo] + (a[hi] - a[lo]) * (i - lo); };
const yrLabels = (M, n) => { const y = M.base.lastYear || new Date(NOW).getFullYear(); return Array.from({ length: n }, (_, i) => `FY${y + i + 1}E`); };
const cell$ = (v) => (v == null || !isFinite(v) ? '—' : (v < 0 ? MIN : '') + Math.abs(v / 1e9).toFixed(1));
const assumedNote = (M) => (M.base.hasRevenue && M.base.assumed.length ? note(`The statements do not report ${M.base.assumed.map((k) => ({ grossMargin: 'gross margin', ebitdaMargin: 'EBITDA margin', netMargin: 'net margin', daaPct: 'D&A', capexPct: 'capex' }[k] || k)).join(', ')}, so those start from generic assumptions. Set them to your own view.`, 'info') : '');
function dcfProblem(reason, g, w) {
  return ({
    'growth-exceeds-wacc': `Terminal growth (${fmtPct(g)}) has to be below the discount rate (${fmtPct(w, 2)}), or the terminal value is not finite. Lower the terminal growth rate or raise the WACC.`,
    'no-cash-flows': 'There are no projected cash flows to discount: the company reports no revenue, or every margin is zero.',
    'bad-discount-rate': 'The discount rate is not usable. Check the WACC inputs.',
    'bad-terminal-growth': 'The terminal growth rate is not usable.',
    'bad-input': 'An input is out of range, so the valuation cannot be computed.',
    'no-shares': 'No share count is available for this ticker (no market cap or price), so the enterprise and equity values are shown without a per-share price.',
  })[reason] || null;
}
const belowZero = (price) => (price != null && price < 0 ? note('On these assumptions the cash flows are worth less than the debt, which puts the shares below zero. A share cannot be worth less than nothing: read it as no value on these inputs.', 'bad') : '');
function dcfCalc(M, v) {
  const proj = projectOperating(M.base.lastRevenue, v, 5), w = computeWacc(v), fcffs = proj.map((p) => p.fcff);
  const common = { fcffs, wacc: w.wacc, termGrowth: v.termGrowth, netDebt: M.base.netDebt, shares: M.base.sharesOut };
  return { proj, w, val: dcfValuation(common), common };
}

/* ---------- the football field ---------- */
function football(rows, price) {
  rows = rows.filter((r) => r.lo != null && r.hi != null && isFinite(r.lo) && isFinite(r.hi));
  if (!rows.length) return empty('Nothing to compare yet', 'Fix the notices above and the valuation ranges appear here.');
  let lo = Math.min(...rows.map((r) => Math.min(r.lo, r.hi)), price || Infinity), hi = Math.max(...rows.map((r) => Math.max(r.lo, r.hi)), price || 0);
  const sp = (hi - lo) || 1; lo = Math.max(0, lo - sp * 0.05); hi += sp * 0.05;
  const P = (v) => ((v - lo) / (hi - lo) * 100).toFixed(2);
  return `<div class="ff">${rows.map((r) => `<div class="ffr"><span>${esc(r.label)}</span><span class="fft" role="img" aria-label="${esc(r.label)} from ${fmtPS(Math.min(r.lo, r.hi))} to ${fmtPS(Math.max(r.lo, r.hi))}${r.base != null ? ', base ' + fmtPS(r.base) : ''}"><i style="left:${P(Math.min(r.lo, r.hi))}%;width:${Math.max(0.6, P(Math.max(r.lo, r.hi)) - P(Math.min(r.lo, r.hi))).toFixed(2)}%"></i>${r.base != null && isFinite(r.base) ? `<b class="bt" style="left:${P(r.base)}%"></b>` : ''}${price ? `<u style="left:${P(price)}%"></u>` : ''}</span><span class="num" style="text-align:right">${fmtPS(Math.min(r.lo, r.hi))} – ${fmtPS(Math.max(r.lo, r.hi))}</span></div>`).join('')}</div><div class="legend"><span style="color:var(--acc)">▌</span> current price ${fmtPS(price)} · <span>▌</span> base case · bar is the range</div>`;
}

/* ---------- comps data ---------- */
function compsData(M) {
  const listed = (D.full[M.sym] ? D.full[M.sym].peers : MODELABLE.filter((s) => s !== M.sym).slice(0, 5));
  const rows = cleanPeers(M.sym, listed.map((s) => ({ symbol: s }))).filter((r) => symOk(r.symbol)).map((r) => {
    const q = QUOTE[r.symbol], ks = D.fin[r.symbol] ? D.fin[r.symbol].keyStats : {};
    return { symbol: r.symbol, price: q.price, marketCap: q.marketCap, pe: q.pe, priceToBook: ks.priceToBook != null ? ks.priceToBook : q.priceToBook, evToEbitda: ks.evToEbitda, margin: ks.profitMargins };
  });
  const med = compsMedians(rows);
  med.evToEbitda = median(rows.map((r) => (r.evToEbitda > 0 ? r.evToEbitda : null)));
  return { rows, med, source: D.full[M.sym] ? 'the sector peer list' : 'the peer list' };
}

/* ---------- other companies a tool needs ---------- */
const peersOf = (sym) => (D.full[sym]?.peers || []).filter((s) => s !== sym);
const maTarget = (sym) => { const t = TS['ma:' + sym]?._tgt; return t && t !== sym ? t : sym !== 'AMD' ? 'AMD' : 'TSLA'; };
const loadOther = (sym) => Promise.all([loadQuotes(dataGet, [sym], D), loadFinancials(dataGet, sym, D)]);
async function modelExtras(tool, sym) {
  if (tool === 'master' || tool === 'comps') {
    const peers = peersOf(sym);
    await loadQuotes(dataGet, peers, D);
    if (tool === 'comps') await Promise.all(peers.map((s) => loadFinancials(dataGet, s, D)));
  }
  if (tool === 'ma') await loadOther(maTarget(sym));
}

/* ---------- tool definitions: init(M) -> values, inputs(M,v) -> html, out(M,v) -> html ---------- */
const T = {};

/* DCF */
T.dcf = {
  init: (M) => { const b = M.base; return { revGrowth: b.revGrowth, grossMargin: b.grossMargin, ebitdaMargin: b.ebitdaMargin, netMargin: b.netMargin, taxRate: b.taxRate, daaPct: b.daaPct, capexPct: b.capexPct, nwcPct: b.nwcPct, riskFree: b.riskFree, erp: b.erp, beta: b.beta, preTaxDebt: b.preTaxDebt, debtPct: b.debtPct, termGrowth: b.termGrowth }; },
  inputs: (M, v) => `<div class="subh">Operating</div>${F('revGrowth', 'Revenue growth', v.revGrowth)}${F('grossMargin', 'Gross margin', v.grossMargin)}${F('ebitdaMargin', 'EBITDA margin', v.ebitdaMargin)}${F('netMargin', 'Net margin', v.netMargin)}${F('taxRate', 'Tax rate', v.taxRate)}${F('daaPct', 'D&A % revenue', v.daaPct)}${F('capexPct', 'Capex % revenue', v.capexPct)}${F('nwcPct', 'Working capital % rev', v.nwcPct)}
    <div class="subh">Cost of capital</div>${F('riskFree', 'Risk-free rate', v.riskFree)}${F('erp', 'Equity risk premium', v.erp)}${F('beta', 'Beta', v.beta, 'β')}${F('preTaxDebt', 'Pre-tax cost of debt', v.preTaxDebt)}${F('debtPct', 'Debt weight', v.debtPct)}${F('termGrowth', 'Terminal growth', v.termGrowth)}`,
  out(M, v) {
    const { proj, w, val, common } = dcfCalc(M, v), price = M.base.currentPrice, up = upsidePct(val.price, price), yl = yrLabels(M, 5), sens = dcfSensitivity(common), probl = dcfProblem(val.reason, v.termGrowth, w.wacc);
    const kp = kpis([['Implied price', val.price != null ? fmtPS(val.price) : '—', `current ${fmtPS(price)}`], ['vs current', fmtUpside(up), up == null ? 'no price' : up >= 0 ? 'upside' : 'downside', cl(up)], ['WACC', fmtPct(w.wacc, 2), `cost of equity ${fmtPct(w.costEquity, 2)}`], ['Enterprise value', fmtB(val.ev), 'PV of cash flows + terminal'], ['Equity value', fmtB(val.equityValue), `net debt ${fmtB(M.base.netDebt)}`], ['Terminal share', val.ev ? fmtPct(val.pvTerminal / val.ev * 100) : '—', 'of enterprise value']]);
    const last0 = last(M.INC) || {};
    const head = `<th scope="col">FY${M.base.lastYear || ''}A</th>${yl.map((y) => `<th scope="col">${y}</th>`).join('')}`;
    const row = (label, a, key, cls) => `<tr class="${cls || ''}"><td>${label}</td><td>${a == null ? '' : cell$(a)}</td>${proj.map((p) => `<td>${cell$(p[key])}</td>`).join('')}</tr>`;
    const grid = `<div class="sens" style="grid-template-columns:repeat(6,minmax(0,1fr))" role="table" aria-label="Implied price by WACC and terminal growth"><div class="h" role="columnheader">WACC ↓ / g →</div>${sens.growths.map((g) => `<div class="h" role="columnheader">${fmtPct(g)}</div>`).join('')}${sens.prices.map((rowp, i) => `<div class="h" role="rowheader">${fmtPct(sens.waccs[i], 2)}</div>${rowp.map((p, j) => `<div role="cell" class="${p == null ? '' : price && p >= price ? 'hit' : 'miss'}${i === 2 && j === 2 ? ' base' : ''}">${p == null ? '—' : fmtPS(p)}</div>`).join('')}`).join('')}</div>`;
    return `${probl ? note(probl, val.reason === 'no-shares' ? 'info' : 'bad') : ''}${belowZero(val.price)}${assumedNote(M)}${kp}
    ${panel({ id: 'dproj', fn: 'DCF', title: 'Free cash flow projection', meta: '$ billions', body: `<div class="scroll"><table class="tbl"><thead><tr><th scope="col">Line</th>${head}</tr></thead><tbody>${row('Revenue', last0.revenue, 'rev')}${row('Gross profit',last0.grossProfit,'gp')}${row('Net income',last0.netIncome,'ni')}${row('EBITDA', last0.ebitda, 'ebitda')}${row('D&A', null, 'daa')}${row('EBIT', last0.ebit != null ? last0.ebit : last0.operatingIncome, 'ebit')}${row('NOPAT', null, 'nopat')}${row('Capex', null, 'capex')}${row('Working capital', null, 'nwc')}${row('Free cash flow (FCFF)', null, 'fcff', 'tot')}</tbody></table></div><div class="legend">Gross and net margins drive the profit rows. Free cash flow starts from EBITDA and reflects taxes, investment and working capital.</div>` })}
    <div class="two"><div class="col">${panel({ id: 'wacc', fn: 'WACC', title: 'Discount rate', body: kvRows([['Cost of equity', fmtPct(w.costEquity, 2)], ['After-tax cost of debt', fmtPct(w.afterTaxDebt, 2)], ['Equity weight', fmtPct(w.equityPct)], ['Debt weight', fmtPct(w.debtPct)], ['WACC', `<b>${fmtPct(w.wacc, 2)}</b>`]]) })}</div>
    <div class="col">${panel({ id: 'sens', fn: 'SENS', title: 'Sensitivity', meta: 'implied price', body: `<div class="pad" style="padding:6px">${grid}</div><div class="legend">Green: above the current price. Red: below. Outlined: your assumptions. Blank: growth reaches the discount rate.</div>` })}</div></div>`;
  },
};

/* EPS */
T.eps = {
  init: (M) => ({ revGrowth: M.base.revGrowth, ebitMargin: rnd1(M.base.ebitMargin), taxRate: M.base.taxRate, shareGrowth: 0, targetPE: M.base.targetPE, interest: 0 }),
  inputs: (M, v) => `<div class="subh">Operating</div>${F('revGrowth', 'Revenue growth', v.revGrowth)}${F('ebitMargin', 'EBIT margin', v.ebitMargin)}${F('taxRate', 'Tax rate', v.taxRate)}${F('shareGrowth', 'Share count growth', v.shareGrowth)}${F('interest', 'Interest expense / yr', v.interest, '$M')}<div class="subh">Valuation</div>${F('targetPE', 'Target P/E', v.targetPE, 'x')}`,
  out(M, v) {
    const rows = projectEps({ baseRevenue: M.base.lastRevenue, baseShares: M.base.sharesOut, revGrowth: v.revGrowth, ebitMargin: v.ebitMargin, taxRate: v.taxRate, shareGrowth: v.shareGrowth, targetPE: v.targetPE, interestExpense: v.interest * 1e6 }, 5);
    const yl = yrLabels(M, 5), price = M.base.currentPrice, trail = M.Q.eps, bad = rows.find((r) => r.reason);
    const cagr = rows[4].eps != null && trail > 0 && rows[4].eps > 0 ? (Math.pow(rows[4].eps / trail, 1 / 5) - 1) * 100 : null;
    const msg = bad ? { 'no-shares': 'There is no share count for this ticker, so EPS cannot be worked out.', 'no-multiple': 'Set a target P/E above zero to get implied prices.', 'negative-eps': `EPS is negative in ${yl[rows.indexOf(bad)]}, and a P/E on negative earnings means nothing, so there is no implied price for those years.` }[bad.reason] : '';
    const kp = kpis([[`${yl[0]} EPS`, rows[0].eps != null ? fmtPS(rows[0].eps) : '—', `trailing ${fmtPS(trail)}`], [`${yl[4]} EPS`, rows[4].eps != null ? fmtPS(rows[4].eps) : '—', cagr == null ? '' : `${fmtPct(cagr)} a year`], ['Implied price (yr 1)', fmtPS(rows[0].impliedPrice), `at ${fmtX(v.targetPE)} earnings`], ['vs current', fmtUpside(upsidePct(rows[0].impliedPrice, price)), `current ${fmtPS(price)}`, cl(upsidePct(rows[0].impliedPrice, price))], ['Implied price (yr 5)', fmtPS(rows[4].impliedPrice), fmtUpside(upsidePct(rows[4].impliedPrice, price)) + ' vs current']]);
    const r = (label, key, f, cls) => `<tr class="${cls || ''}"><td>${label}</td>${rows.map((x) => `<td>${f(x[key])}</td>`).join('')}</tr>`;
    return `${msg ? note(msg, bad.reason === 'no-shares' ? 'bad' : '') : ''}${assumedNote(M)}${kp}${panel({ id: 'eproj', fn: 'EPS', title: 'Earnings per share projection', meta: '$ billions except per share', body: `<div class="scroll"><table class="tbl"><thead><tr><th scope="col">Line</th>${yl.map((y) => `<th scope="col">${y}</th>`).join('')}</tr></thead><tbody>${r('Revenue', 'rev', cell$)}${r('EBIT', 'ebit', cell$)}${r('Interest', 'interest', cell$)}${r('Pre-tax income', 'pretax', cell$)}${r('Net income', 'ni', cell$)}${r('Shares (millions)', 'shares', (x) => (x == null ? '—' : nf(x / 1e6, 0)))}${r('EPS', 'eps', fmtPS, 'tot')}${r('Implied price', 'impliedPrice', fmtPS)}<tr><td>vs current</td>${rows.map((x) => `<td class="${cl(upsidePct(x.impliedPrice, price))}">${fmtUpside(upsidePct(x.impliedPrice, price))}</td>`).join('')}</tr></tbody></table></div>` })}`;
  },
};

/* LBO */
const clampMult = (m) => clampN(Math.round(m || 12), 4, 40);
function lboParams(M, v) { return { baseEbitda: M.base.lastEbitda, baseRevenue: M.base.lastRevenue, entryMultiple: v.entryMultiple, exitMultiple: v.exitMultiple, debtPct: v.lboDebtPct != null ? v.lboDebtPct : v.debtPct, intRate: v.intRate, feesPct: v.feesPct, sweepPct: v.sweepPct, exitYear: v.exitYear, revGrowth: v.revGrowth, ebitdaMargin: v.ebitdaMargin, capexPct: v.capexPct, taxRate: v.taxRate }; }
const LBO_PROBLEMS = { 'no-ebitda': 'This company reports no positive EBITDA, so a buyout cannot be priced on it.', 'bad-multiple': 'Entry multiple must be above zero.', 'no-equity': 'Debt and fees cover the whole price, leaving no sponsor equity. Lower the debt share.', 'bad-input': 'An input is out of range.' };
T.lbo = {
  init: (M) => ({ entryMultiple: clampMult(M.base.currentEvEbitda), exitMultiple: clampMult(M.base.currentEvEbitda), debtPct: 60, intRate: 7, feesPct: 2, sweepPct: 75, exitYear: 5, revGrowth: M.base.revGrowth, ebitdaMargin: rnd1(M.base.ebitdaMargin), capexPct: rnd1(M.base.capexPct), taxRate: M.base.taxRate }),
  inputs: (M, v) => `<div class="subh">Deal</div>${F('entryMultiple', 'Entry EV/EBITDA', v.entryMultiple, 'x')}${F('exitMultiple', 'Exit EV/EBITDA', v.exitMultiple, 'x')}${F('debtPct', 'Debt % of price', v.debtPct)}${F('intRate', 'Interest rate', v.intRate)}${F('feesPct', 'Fees % of price', v.feesPct)}${F('sweepPct', 'Cash sweep', v.sweepPct)}${F('exitYear', 'Exit year', v.exitYear, 'yr')}<div class="subh">Operating</div>${F('revGrowth', 'Revenue growth', v.revGrowth)}${F('ebitdaMargin', 'EBITDA margin', v.ebitdaMargin)}${F('capexPct', 'Capex % revenue', v.capexPct)}${F('taxRate', 'Tax rate', v.taxRate)}`,
  out(M, v) {
    const p = lboParams(M, v), r = lboReturns(p), price = M.base.currentPrice;
    if (!r.valid) return `${note(LBO_PROBLEMS[r.reason] || 'The buyout cannot be computed.', 'bad')}${assumedNote(M)}`;
    const e20 = lboEntryForIrr(p, 20), e25 = lboEntryForIrr(p, 25), sh = M.base.sharesOut, ep = (m) => (m != null && sh > 0 ? (m * M.base.lastEbitda - M.base.netDebt) / sh : null);
    const kp = kpis([['IRR', fmtPct(r.irr), `over ${r.years.length} years`, r.irr >= 20 ? 'up' : r.irr < 0 ? 'down' : ''], ['Multiple of money', fmtX(r.moic, 2), 'exit equity / sponsor equity'], ['Purchase price', fmtB(r.purchaseEV), `${fmtX(v.entryMultiple)} EBITDA`], ['Sponsor equity', fmtB(r.equity), `${fmtB(r.totalDebt)} of debt`], ['Exit equity', fmtB(r.exitEquity), `exit value ${fmtB(r.exitEV)}`], ['Entry for 20% / 25% IRR', `${e20 == null ? '—' : fmtX(e20)} / ${e25 == null ? '—' : fmtX(e25)}`, e20 == null ? '' : `≈ ${fmtPS(ep(e20))} / ${fmtPS(ep(e25))} a share`]]);
    return `${r.wipedOut ? note('The exit value does not cover the debt, so the sponsor equity is worth nothing at exit (the loss is capped at what was put in).', 'bad') : ''}${assumedNote(M)}${kp}
    <div class="two"><div class="col">${panel({ id: 'su', fn: 'S&U', title: 'Sources and uses', body: kvRows([['Purchase price (EV)', fmtB(r.purchaseEV)], ['Fees', fmtB(r.fees)], ['<b>Total uses</b>', `<b>${fmtB(r.purchaseEV + r.fees)}</b>`], ['Debt', fmtB(r.totalDebt)], ['Sponsor equity', fmtB(r.equity)], ['Equity share', fmtPct(r.equity / (r.purchaseEV + r.fees) * 100)]]) })}</div>
    <div class="col">${panel({ id: 'lret', fn: 'RET', title: 'Exit', body: kvRows([['Exit EBITDA', fmtB(last(r.years).ebitda)], ['Exit enterprise value', fmtB(r.exitEV)], ['Debt at exit', fmtB(r.exitDebt)], ['Cash at exit', fmtB(r.exitCash)], ['Equity at exit', fmtB(r.exitEquity)], ['Current price for reference', fmtPS(price)]]) })}</div></div>
    ${panel({ id: 'ldebt', fn: 'DEBT', title: 'Cash flow and debt paydown', meta: '$ billions', body: `<div class="scroll"><table class="tbl"><thead><tr><th scope="col">Line</th>${r.years.map((y) => `<th scope="col">Year ${y.y}</th>`).join('')}</tr></thead><tbody>${[['Revenue', 'rev'], ['EBITDA', 'ebitda'], ['Capex', 'capex'], ['Interest', 'interest'], ['Tax', 'tax'], ['Free cash flow', 'fcf'], ['Debt (end of year)', 'debt'], ['Cash (end of year)', 'cash']].map((x) => `<tr class="${x[1] === 'fcf' ? 'tot' : ''}"><td>${x[0]}</td>${r.years.map((y) => `<td>${cell$(y[x[1]])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` })}`;
  },
};

/* COMPS */
T.comps = {
  init: () => ({}),
  inputs: (M) => `<div class="empty"><b>No assumptions to set</b>This tab compares ${esc(M.sym)} with ${compsData(M).rows.length} peers from ${compsData(M).source}. Medians use positive figures only: a negative P/E belongs to a loss-maker and would distort the middle.</div>`,
  out(M) {
    const C = compsData(M), q = M.Q, ks = M.KS, price = q.price, eps = q.eps, bvps = ks.bookValue, sh = M.base.sharesOut;
    const imPE = impliedPriceFromMultiple(eps, C.med.pe), imPB = impliedPriceFromMultiple(bvps, C.med.priceToBook);
    const imEV = C.med.evToEbitda && M.base.lastEbitda > 0 && sh > 0 ? (C.med.evToEbitda * M.base.lastEbitda - M.base.netDebt) / sh : null;
    const row = (s, p, cap, pe, pb, ev, mg, cls) => tr([s, nf(p), big(cap), nf(pe, 1), nf(pb, 1), nf(ev, 1), m_(mg, (x) => nf(x * 100, 1) + '%')], cls);
    const rows = [row(`<b class="tk">${esc(M.sym)}</b>`, price, q.marketCap, q.pe, ks.priceToBook, ks.evToEbitda, ks.profitMargins, 'hl')].concat(C.rows.map((r) => row(tk(r.symbol), r.price, r.marketCap, r.pe, r.priceToBook, r.evToEbitda, r.margin))).concat([row('Peer median', C.med.price, C.med.marketCap, C.med.pe, C.med.priceToBook, C.med.evToEbitda, null, 'tot')]);
    const imp = (lab, val, how) => [lab, val == null ? '—' : fmtPS(val), val == null ? how : fmtUpside(upsidePct(val, price)) + ' vs current'];
    return `${C.rows.length < 3 ? note('Fewer than three peers have usable figures, so the medians are thin.', 'info') : ''}${kpis([imp('Implied by P/E', imPE, 'needs positive EPS and peer P/E'), imp('Implied by P/B', imPB, 'needs positive book value'), imp('Implied by EV/EBITDA', imEV, 'needs positive EBITDA')].map((k) => [k[0], k[1], k[2], k[2].indexOf('-') === 0 || k[2].indexOf('−') === 0 ? 'down' : ''] ))}
    ${panel({ id: 'ctab', fn: 'COMP', title: 'Comparable companies', meta: C.source, body: table(['Company', 'Price', 'Cap', 'P/E', 'P/B', 'EV/EBITDA', 'Net margin'], rows, 'Comparable companies') })}
    <div class="legend">Implied prices apply the peer median multiple to ${esc(M.sym)}'s own earnings per share (${fmtPS(eps)}), book value per share (${fmtPS(bvps)}) and EBITDA. They show what the peers' pricing would imply, not a forecast.</div>`;
  },
};

/* 3-STATEMENT */
const STM_PCT = ['revGrowth', 'cogsPct', 'rdPct', 'smPct', 'gaPct', 'otherOpexPct', 'taxRate', 'daaPct', 'sbcPct', 'capexPct'];
const STM_M = ['intIncome', 'intExpense', 'otherIncome', 'acquisitions', 'debtIssuance', 'shareRepurchases'];
function stmtDefaults(M) { const d = threeStatementDefaults({ income: M.fn.incomeStatement, cashFlow: M.fn.cashFlow, balanceSheet: M.fn.balanceSheet, quote: M.Q }); const v = { _tab: 'is' }; STM_PCT.concat(['arDays', 'invDays', 'apDays', 'dps']).forEach((k) => { v[k] = rnd1(d[k] != null ? d[k] : 0); }); v.dps = d.dps; STM_M.forEach((k) => { v[k] = Math.round((d[k] || 0) / 1e6); }); v._shares = d.sharesOut; return v; }
function stmtRun(M, v) {
  const a = {}; STM_PCT.concat(['arDays', 'invDays', 'apDays', 'dps']).forEach((k) => { a[k] = v[k]; }); STM_M.forEach((k) => { a[k] = v[k] * 1e6; }); a.sharesOut = v._shares;
  a.otherCAPct = threeStatementDefaults({ income: M.fn.incomeStatement, cashFlow: M.fn.cashFlow, balanceSheet: M.fn.balanceSheet, quote: M.Q }).otherCAPct; const d0 = threeStatementDefaults({ income: M.fn.incomeStatement, cashFlow: M.fn.cashFlow, balanceSheet: M.fn.balanceSheet, quote: M.Q }); a.otherCLPct = d0.otherCLPct; a.otherNonCAGrowth = 0; a.otherNonCLGrowth = 0;
  const opening = openingBalanceSheet(last(M.fn.balanceSheet));
  return { opening, res: projectThreeStatements({ lastRevenue: M.base.lastRevenue, opening, a, years: 3 }) };
}
T.stmt = {
  init: (M) => stmtDefaults(M),
  inputs: (M, v) => `<div class="subh">Income statement</div>${F('revGrowth', 'Revenue growth', v.revGrowth)}${F('cogsPct', 'Cost of revenue', v.cogsPct)}${F('rdPct', 'R&D', v.rdPct)}${F('smPct', 'Sales & marketing', v.smPct)}${F('gaPct', 'G&A', v.gaPct)}${F('otherOpexPct', 'Other opex', v.otherOpexPct)}${F('taxRate', 'Tax rate', v.taxRate)}${F('intIncome', 'Interest income', v.intIncome, '$M')}${F('intExpense', 'Interest expense', v.intExpense, '$M')}${F('otherIncome', 'Other income', v.otherIncome, '$M')}${F('dps', 'Dividend / share', v.dps, '$')}
    <div class="subh">Working capital</div>${F('arDays', 'Receivable days', v.arDays, 'd')}${F('invDays', 'Inventory days', v.invDays, 'd')}${F('apDays', 'Payable days', v.apDays, 'd')}<div class="subh">Cash flow</div>${F('daaPct', 'D&A % revenue', v.daaPct)}${F('sbcPct', 'Stock comp % rev', v.sbcPct)}${F('capexPct', 'Capex % revenue', v.capexPct)}${F('acquisitions', 'Acquisitions', v.acquisitions, '$M')}${F('debtIssuance', 'Debt issued (repaid −)', v.debtIssuance, '$M')}${F('shareRepurchases', 'Buybacks (−)', v.shareRepurchases, '$M')}`,
  out(M, v) {
    const { opening, res } = stmtRun(M, v), yl = yrLabels(M, 3), fl = res.flags, tab = v._tab;
    const col = (rows, key, f) => rows.map((x) => `<td>${(f || cell$)(x[key])}</td>`).join('');
    const mk = (label, rows, key, cls, open, f) => `<tr class="${cls || ''}"><td>${label}</td>${open === undefined ? '' : `<td>${open == null ? '' : (f || cell$)(open)}</td>`}${col(rows, key, f)}</tr>`;
    let body = '', head = '';
    if (tab === 'is') {
      head = `<th scope="col">Line</th>${yl.map((y) => `<th scope="col">${y}</th>`).join('')}`; const I = res.is;
      body = [['Revenue', 'rev'], ['Cost of revenue', 'cogs'], ['Gross profit', 'gp', 'tot'], ['R&D', 'rd'], ['Sales & marketing', 'sm'], ['G&A', 'ga'], ['Other operating', 'otherOpex'], ['EBIT', 'ebit', 'tot'], ['Interest income', 'intIncome'], ['Interest expense', 'intExpense'], ['Other income', 'otherIncome'], ['Pre-tax income', 'pretax', 'tot'], ['Tax', 'tax'], ['Net income', 'ni', 'tot']].map((x) => mk(x[0], I, x[1], x[2])).join('') + mk('EPS', I, 'eps', '', undefined, fmtPS);
    } else if (tab === 'bs') {
      head = `<th scope="col">Line</th><th scope="col">FY${M.base.lastYear || ''}A</th>${yl.map((y) => `<th scope="col">${y}</th>`).join('')}`; const B = res.bs, o = opening;
      body = [['Cash', 'cash', '', o.cash], ['Receivables', 'ar', '', o.ar], ['Inventory', 'inv', '', o.inv], ['Other current assets', 'otherCA', '', o.otherCA], ['Property and equipment', 'ppeNet', '', o.ppe], ['Intangibles', 'intangibles', '', o.intangibles], ['Other non-current assets', 'otherNonCA', '', o.otherNonCA], ['Total assets', 'totalAssets', 'tot', o.totalAssets], ['Payables', 'ap', '', o.ap], ['Short-term debt', 'shortTermDebt', '', o.shortTermDebt], ['Other current liabilities', 'otherCL', '', o.otherCL], ['Long-term debt', 'longTermDebt', '', o.longTermDebt], ['Other non-current liabilities', 'otherNonCL', '', o.otherNonCL], ['Total liabilities', 'totalLiabilities', 'tot', o.totalLiabilities], ['Total equity', 'totalEquity', 'tot', o.totalEquity], ['Liabilities + equity', 'totalLE', 'tot', o.totalLiabilities + o.totalEquity]].map((x) => mk(x[0], B, x[1], x[2], x[3])).join('');
    } else {
      head = `<th scope="col">Line</th>${yl.map((y) => `<th scope="col">${y}</th>`).join('')}`; const C = res.cf;
      body = [['Net income', 'ni'], ['D&A', 'daa'], ['Stock compensation', 'sbc'], ['Receivables', 'chgAR'], ['Inventory', 'chgInv'], ['Payables', 'chgAP'], ['Other operating', 'chgOtherOperating'], ['Cash from operations', 'cfo', 'tot'], ['Capex', 'capex'], ['Acquisitions', 'acquisitions'], ['Other investing', 'otherInvesting'], ['Cash from investing', 'cfi', 'tot'], ['Debt issued / repaid', 'debtIssuance'], ['Dividends', 'divPaid'], ['Buybacks', 'shareRepurchases'], ['Other financing', 'otherFinancing'], ['Cash from financing', 'cff', 'tot'], ['Net change in cash', 'netChange', 'tot'], ['Ending cash', 'endCash', 'tot']].map((x) => mk(x[0], C, x[1], x[2])).join('');
    }
    const chk = res.bs.map((b) => b.balCheck);
    return `${M.base.assumed.includes('grossMargin') ? note('This company does not break out its costs the way this model expects (common for banks and insurers), so these projections are unlikely to mean much.', 'bad') : ''}${!opening.hasData ? note('This company reports no balance sheet, so the three statements cannot be linked.', 'bad') : ''}${fl.negativePPE ? note('Projected net property, plant and equipment falls below zero in '+yl[res.bs.findIndex(b=>b.ppeNet<0)]+'. This model charges all depreciation and amortization against fixed assets. Review capital spending and amortization before relying on the forecast.', 'bad'):''}${fl.negativeCash ? note(`Cash goes negative in ${yl[fl.firstNegativeCashYear - 1]}. Raise debt issuance, cut buybacks or lower capex.`, 'bad') : ''}${fl.debtRepaymentCapped ? note('A debt repayment was larger than the debt outstanding, so it was held to the balance.', 'info') : ''}${Math.abs(opening.openingDiff) > 1 ? note(`The reported balance sheet does not quite add up (a gap of ${fmtB(opening.openingDiff)}); the gap is held in other non-current liabilities so the opening sheet balances.`, 'info') : ''}
    ${kpis([['Revenue ' + yl[2], fmtB(res.is[2].rev), fmtUpside(upsidePct(res.is[2].rev, M.base.lastRevenue)) + ' vs last year A'], ['Net income ' + yl[2], fmtB(res.is[2].ni), `${fmtPct(res.is[2].rev ? res.is[2].ni / res.is[2].rev * 100 : null)} margin`], ['Ending cash ' + yl[2], fmtB(res.cf[2].endCash), 'from the cash flow statement'], ['Balance check', fl.balanced ? 'Balanced' : 'Off', fl.balanced ? `max gap ${fmtB(Math.max(...chk))}` : 'assets ≠ liabilities + equity', fl.balanced ? 'up' : 'down']])}
    ${panel({ id: 'stmt', fn: 'FS', title: 'Projected statements', meta: '$ billions', tools: seg('Statement', [['is', 'Income'], ['bs', 'Balance sheet'], ['cf', 'Cash flow']], tab, 'data-stab'), body: `<div class="scroll"><table class="tbl"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>` })}`;
  },
};

/* M&A */
T.ma = {
  init: (M) => ({ _tgt: maTarget(M.sym), premium: 30, cashPct: 50, cashIntRate: 5, synergies: 0, writeups: 0, feePct: 1.5, taxRate: M.base.taxRate }),
  inputs: (M, v) => `<div class="fld"><label for="tgt">Target</label><select class="sel" id="tgt" data-tgt>${[...new Set([v._tgt, ...peersOf(M.sym), ...FULLS, ...MODELABLE])].filter((s) => s !== M.sym).map((s) => `<option${s === v._tgt ? ' selected' : ''}>${esc(s)}</option>`).join('')}</select></div><div class="subh">Deal</div>${F('premium', 'Offer premium', v.premium)}${F('cashPct', 'Paid in cash', v.cashPct)}${F('cashIntRate', 'Cost of cash', v.cashIntRate)}${F('feePct', 'Fees % of deal', v.feePct)}<div class="subh">Synergies</div>${F('synergies', 'Pre-tax synergies', v.synergies, '$M')}${F('writeups', 'Write-up depreciation', v.writeups, '$M')}${F('taxRate', 'Tax rate', v.taxRate)}`,
  out(M, v) {
    const A = M, Tg = mctx(v._tgt);
    if (!Tg) return note('Financial statements for the target are unavailable.', 'bad');
    const lastNI = (X) => { const r = last(X.INC) || {}; return r.netIncome; };
    const p = { acqPrice: A.Q.price, acqShares: A.base.sharesOut, acqNI: lastNI(A), tgtPrice: Tg.Q.price, tgtShares: Tg.base.sharesOut, tgtNI: lastNI(Tg), premium: v.premium, cashPct: v.cashPct, cashIntRate: v.cashIntRate, synergies: v.synergies, writeups: v.writeups, feePct: v.feePct, taxRate: v.taxRate };
    const r = mergerAccretion(p);
    const PROB = { 'no-acquirer-price': 'The acquirer has no share price.', 'no-acquirer-shares': 'The acquirer has no share count.', 'no-acquirer-earnings': 'The acquirer reports no earnings figure.', 'no-target-price': 'The target has no share price.', 'no-target-shares': 'The target has no share count.', 'bad-premium': 'A premium of −100% or lower leaves no price to pay.', 'bad-input': 'An input is out of range.' };
    if (!r.valid) return note(PROB[r.reason] || 'The deal cannot be analysed.', 'bad');
    const be = breakEvenSynergies(p), bp = breakEvenPremium(p);
    const bpText = bp.status === 'ok' ? fmtPct(bp.premium) : bp.status === 'always-accretive' ? 'accretive at any premium (−50% to +300%)' : bp.status === 'always-dilutive' ? 'dilutive at any premium (−50% to +300%)' : '—';
    return `${r.transactionValue > A.Q.marketCap * 0.5 ? note(`The deal is ${fmtB(r.transactionValue)}, over half of ${esc(A.sym)}'s own market value (${fmtB(A.Q.marketCap)}). Real deals this size would face financing and antitrust limits the model ignores.`, 'info') : ''}
    ${kpis([['EPS effect', fmtPct(r.accDilPct, 1), r.status === 'accretive' ? 'accretive' : r.status === 'dilutive' ? 'dilutive' : 'neutral', r.status === 'accretive' ? 'up' : r.status === 'dilutive' ? 'down' : ''], ['Standalone EPS', fmtPS(r.standaloneEPS), esc(A.sym)], ['Pro forma EPS', fmtPS(r.proFormaEPS), `${r.accDilAmt >= 0 ? '+' : MIN}${fmtPS(Math.abs(r.accDilAmt))} a share`], ['Offer price', fmtPS(r.offerPrice), `${fmtPct(v.premium)} over ${fmtPS(Tg.Q.price)}`], ['Deal value', fmtB(r.transactionValue), `${fmtB(r.fees)} fees`], ['New shares', fmtShares(r.newShares), `${fmtPct(r.newShares / A.base.sharesOut * 100)} dilution to holders`]])}
    <div class="two"><div class="col">${panel({ id: 'mfund', fn: 'FUND', title: 'Funding', body: kvRows([['Total uses', fmtB(r.totalUses)], ['Paid in cash', fmtB(r.cashPortion)], ['Paid in stock', fmtB(r.stockPortion)], ['After-tax cost of cash', fmtB(r.afterTaxFinCost) + ' a year'], ['After-tax synergies', fmtB(r.afterTaxSynergies) + ' a year']]) })}</div>
    <div class="col">${panel({ id: 'mbe', fn: 'BE', title: 'Break-even', body: kvRows([['Pro forma net income', fmtB(r.proFormaNI)], ['Pro forma shares', fmtShares(r.proFormaShares)], ['Synergies to break even', be == null ? '—' : (be <= 0 ? 'none needed' : '$' + nf(be, 0) + 'M a year pre-tax')], ['Break-even premium', bpText]]) })}</div></div>
    <div class="legend">Earnings are each company's last reported fiscal-year net income. Acquirer ${esc(A.sym)}, target ${esc(Tg.sym)}. Illustration only.</div>`;
  },
};

/* MASTER */
const MASTER_KEYS = ['revGrowth', 'ebitdaMargin', 'netMargin', 'taxRate', 'daaPct', 'capexPct', 'nwcPct', 'riskFree', 'erp', 'beta', 'preTaxDebt', 'debtPct', 'termGrowth', 'entryMultiple', 'exitMultiple', 'lboDebtPct', 'intRate', 'targetPE'];
T.master = {
  init: (M) => Object.assign({ _sc: 2, grossMargin: M.scen[2].grossMargin, feesPct: 2, sweepPct: 75, exitYear: 5, shareGrowth: 0 }, M.scen[2]),
  inputs(M, v) {
    return `<div class="pad" style="padding-bottom:2px"><div class="subh" style="padding:0 0 4px">Scenario</div><div style="display:flex;flex-wrap:wrap;gap:4px">${M.scen.map((s, i) => `<button type="button" class="btn sm" data-scen="${i}" aria-pressed="${v._sc === i}" title="${esc(s.description)}">${esc(s.name)}</button>`).join('')}</div><p class="mut" id="scdesc" style="margin:6px 0 0;font-size:10.5px">${esc(M.scen[v._sc].description)}</p></div>
    <div class="subh">Operating</div>${F('revGrowth', 'Revenue growth', v.revGrowth)}${F('ebitdaMargin', 'EBITDA margin', v.ebitdaMargin)}${F('netMargin', 'Net margin', v.netMargin)}${F('taxRate', 'Tax rate', v.taxRate)}${F('daaPct', 'D&A % revenue', v.daaPct)}${F('capexPct', 'Capex % revenue', v.capexPct)}${F('nwcPct', 'Working capital % rev', v.nwcPct)}
    <div class="subh">Cost of capital</div>${F('riskFree', 'Risk-free rate', v.riskFree)}${F('erp', 'Equity risk premium', v.erp)}${F('beta', 'Beta', v.beta, 'β')}${F('preTaxDebt', 'Pre-tax cost of debt', v.preTaxDebt)}${F('debtPct', 'Debt weight', v.debtPct)}${F('termGrowth', 'Terminal growth', v.termGrowth)}
    <div class="subh">Deal and multiples</div>${F('entryMultiple', 'LBO entry EV/EBITDA', v.entryMultiple, 'x')}${F('exitMultiple', 'LBO exit EV/EBITDA', v.exitMultiple, 'x')}${F('lboDebtPct', 'LBO debt % of price', v.lboDebtPct)}${F('intRate', 'LBO interest rate', v.intRate)}${F('targetPE', 'Target P/E', v.targetPE, 'x')}`;
  },
  out(M, v) {
    const price = M.base.currentPrice, sh = M.base.sharesOut, { proj, w, val, common } = dcfCalc(M, v);
    const rows = [], sens = dcfSensitivity(Object.assign({}, common, { waccSteps: [-0.5, 0, 0.5], growthSteps: [-0.5, 0, 0.5] })), flat = [].concat(...sens.prices).filter((x) => x != null);
    if (flat.length) rows.push({ label: 'DCF', lo: Math.min(...flat), hi: Math.max(...flat), base: val.price });
    const lp = lboParams(M, v), lbo = lboReturns(lp), pAt = (m) => (m != null && sh > 0 ? (m * M.base.lastEbitda - M.base.netDebt) / sh : null);
    const e25 = lboEntryForIrr(lp, 25), e20 = lboEntryForIrr(lp, 20);
    if (e25 != null && e20 != null && pAt(e25) != null) rows.push({ label: 'LBO (20–25% IRR)', lo: pAt(e25), hi: pAt(e20), base: lbo.valid ? pAt(v.entryMultiple) : null });
    const C = compsData(M), pes = C.rows.map((r) => r.pe).filter((x) => x > 0);
    if (pes.length && M.Q.eps > 0) rows.push({ label: 'Peer P/E (middle half)', lo: quant(pes, 0.25) * M.Q.eps, hi: quant(pes, 0.75) * M.Q.eps, base: C.med.pe ? C.med.pe * M.Q.eps : null });
    const eps1 = projectEps({ baseRevenue: M.base.lastRevenue, baseShares: sh, revGrowth: v.revGrowth, ebitMargin: v.ebitdaMargin - v.daaPct, taxRate: v.taxRate, shareGrowth: 0, targetPE: v.targetPE, interestExpense: 0 }, 1)[0];
    if (eps1.eps > 0) rows.push({ label: 'EPS × target P/E', lo: eps1.eps * Math.max(1, v.targetPE - 3), hi: eps1.eps * (v.targetPE + 3), base: eps1.impliedPrice });
    if (M.Q.yearLow && M.Q.yearHigh) rows.push({ label: '52-week range', lo: M.Q.yearLow, hi: M.Q.yearHigh, base: null });
    const AN = D.full[M.sym] && D.full[M.sym].analyst; if (AN) rows.push({ label: 'Analyst targets', lo: AN.targetLowPrice, hi: AN.targetHighPrice, base: AN.targetMeanPrice });
    const dcfProb = dcfProblem(val.reason, v.termGrowth, w.wacc);
    const kp = kpis([['DCF value', val.price != null ? fmtPS(val.price) : '—', fmtUpside(upsidePct(val.price, price)) + ' vs current', cl(upsidePct(val.price, price))], ['LBO IRR', lbo.valid ? fmtPct(lbo.irr) : '—', lbo.valid ? `${fmtX(lbo.moic, 2)} money multiple` : 'not available'], ['Peer P/E value', C.med.pe && M.Q.eps > 0 ? fmtPS(C.med.pe * M.Q.eps) : '—', C.med.pe ? `median ${fmtX(C.med.pe)}` : ''], ['WACC', fmtPct(w.wacc, 2), `terminal growth ${fmtPct(v.termGrowth)}`], ['Current price', fmtPS(price), esc(M.sym)],['Year 1 net income',fmtB(proj[0].ni),fmtPct(v.netMargin)+' net margin']]);
    return `${dcfProb && val.reason !== 'no-shares' ? note(dcfProb, 'bad') : ''}${belowZero(val.price)}${assumedNote(M)}${kp}${panel({ id: 'ff', fn: 'FF', title: 'Valuation football field', meta: `scenario: ${esc(M.scen[v._sc].name)}`, body: football(rows, price) })}
    <div class="legend">Each bar is the price a method suggests under the assumptions on the left. The DCF range is ±0.5 point on the discount rate and terminal growth. The peer bar spans the middle half of peer P/E ratios, so one extreme peer does not stretch it. The LBO bar is the price a buyer could pay for a 25% (low) to 20% (high) return.</div>`;
  },
};

/* ---------- MODELS view ---------- */
let CUR = null;
function modelsHead(tool, sym) {
  const q=QUOTE[sym], valid=MODELABLE.includes(sym);
  // A company with no statements (an ETF, a coin) is still shown as the current choice, so the picker matches the page.
  // The list holds every company already loaded plus the usual large names; any other ticker goes in the box beside it.
  const base = [...new Set([...MODELABLE, ...WATCH_DEFAULT])];
  const pickList = valid || !symOk(sym) ? base : [sym, ...base];
  const pick=pickList.map(s=>`<option value="${s}" ${s===sym?'selected':''}>${s}${shortNames[s]||NAMES[s]?' · '+esc(shortNames[s]||NAMES[s]):''}</option>`).join('');
  const label={master:'Summary',comps:'Comps',stmt:'<span class="longname">3-statement</span><span class="shortname" aria-label="Three statements">3S</span>'};
  return `<div class="panel modelhead"><div class="picker">
    ${valid?badge(sym):''}<div class="pickname"><label for="msym" class="sr">Company for valuation</label>
    <select id="msym">${valid?'':'<option selected disabled>Choose a company</option>'}${pick}</select>${icon('chev',15)}</div>
    <form class="mq" id="mqform" autocomplete="off"><label class="sr" for="mq">Model another ticker</label><input class="inp" id="mq" placeholder="Another ticker" maxlength="12" spellcheck="false" autocapitalize="characters"></form>
    ${valid?`<div class="lastpx"><b>${px(q.price)}</b><span class="${cl(q.change)}">${sg(q.changesPercentage,2,'%')}</span></div><a class="action" href="#analysis-${sym.toLowerCase()}" aria-label="Research ${sym}"><span>Company research</span>${icon('up',15)}</a>`:''}
    </div>
    <nav class="tabs2" aria-label="Model type">${TOOLS.map(([k,t])=>`<a href="#models-${k}-${esc(sym.toLowerCase())}"${k===tool?' aria-current="page"':''}>${label[k]||t}</a>`).join('')}</nav></div>`;
}
function paintTool() {
  store.set('models',TS);
  const { M, tool, v } = CUR, X = T[tool];
  $('#mout').innerHTML = X.out(M, v);
}
VIEWS.models = {
  label: 'Models',
  render(arg) {
    const parsed = parseModelArg(arg, Object.keys(T)), tool = parsed.tool || S.mtool, sym = canonicalSymbol(parsed.sym || S.msym);
    S.mtool = tool; CUR = null;
    const M = mctx(sym);
    if (!M) { S.msym = D.fin[S.msym] ? S.msym : 'AAPL'; return `<div class="stack">${modelsHead(tool, sym)}${panel({ id: 'mnf', title: esc(sym), body: symOk(sym) && !D.fin[sym] ? empty(`${esc(sym)}'s financial statements are unavailable right now`, 'The data feed did not answer. Try again in a minute.') : empty(symOk(sym) ? `${esc(sym)} has no financial statements` : `We could not find ${esc(sym)}`, 'Valuation models need reported financials, which ETFs, currencies and crypto do not have. Try a company such as AAPL.') })}</div>`; }
    S.msym = sym;
    if (M.assess.status === 'empty') return `<div class="stack">${modelsHead(tool, sym)}${note('This ticker reports no usable statements, so the models cannot run on it.', 'bad')}</div>`;
    const v = tstate(tool, sym, () => T[tool].init(M)); CUR = { M, tool, v };
    return `<div class="stack">${modelsHead(tool, sym)}<div class="tool"><div class="col" id="min">${panel({ id: 'in', fn: 'IN', title: 'Assumptions', tools: '<button type="button" class="btn sm" data-mreset>Reset</button><button class="btn sm" id="toggleinputs" aria-expanded="false" aria-controls="minb">Edit inputs</button>', body: `<div id="minb">${T[tool].inputs(M, v)}</div>` })}</div><div class="col" id="mout">${T[tool].out(M, v)}</div></div>${M.assess.stale ? note(`The latest statements are for fiscal ${M.assess.lastYear}.`, 'info') : ''}</div>`;
  },
  mount() {
    $('#msym').onchange = e => go('models', S.mtool + '-' + e.currentTarget.value);
    $('#mqform').onsubmit = (e) => { e.preventDefault(); const v = canonicalSymbol($('#mq').value); if (tickerLike(v)) go('models', S.mtool + '-' + v); };
    if (!CUR) return;
    useFields(CUR.v, SPEC, (k) => {
      if (CUR.tool === 'master' && MASTER_KEYS.concat(['grossMargin']).indexOf(k) >= 0 && CUR.v._sc !== 5) { CUR.v._sc = 5; $$('[data-scen]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.scen === '5')); const d = $('#scdesc'); if (d) d.textContent = CUR.M.scen[5].description; }
      paintTool();
    });
    const tgt = $('[data-tgt]'); if (tgt) tgt.addEventListener('change', async (e) => {
      const now = CUR, pick = e.target.value; now.v._tgt = pick;
      $('#mout').innerHTML = loadingScreen(pick);
      await loadOther(pick); refreshDerived();
      if (CUR === now && now.v._tgt === pick && $('#mout')) paintTool();
    });
  },
  click(t) {
    if (!CUR) return;
    if(t.id==='toggleinputs'){
      const visible=$('#min').classList.toggle('editing');
      t.setAttribute('aria-expanded',String(visible));
      t.textContent=visible?'Show results':'Edit inputs';
      if(!visible) $('#min').scrollIntoView({block:'nearest'});
      return;
    }
    if (t.hasAttribute('data-mreset')) { delete TS[CUR.tool + ':' + CUR.M.sym]; store.set('models',TS); renderRoute(); return; }
    if (t.dataset.scen != null) { const i = +t.dataset.scen, sc = CUR.M.scen[i]; MASTER_KEYS.concat(['grossMargin']).forEach((k) => { if (i !== 5) CUR.v[k] = Math.round(sc[k] * 100) / 100; }); CUR.v._sc = i; const keep = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.scen : null; $('#minb').innerHTML = T.master.inputs(CUR.M, CUR.v); useFields(CUR.v, SPEC, FIELDS ? FIELDS.onChange : () => {}); paintTool(); const b = $('[data-scen="' + i + '"]'); if (b) b.focus(); return; }
    if (t.dataset.stab) { CUR.v._tab = t.dataset.stab; paintTool(); const b = $('[data-stab="' + t.dataset.stab + '"]'); if (b) b.focus(); }
  },
};
/* ---------- OPTIONS: Black-Scholes with dividend yield ---------- */
function cnd(x) { // standard normal CDF (Abramowitz and Stegun 7.1.26, error under 1.5e-7)
  const t = 1 / (1 + 0.3275911 * Math.abs(x) / Math.SQRT2), y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x / 2);
  return x >= 0 ? 0.5 * (1 + y) : 0.5 * (1 - y);
}
const pdf = (x) => Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI);
function bs(S0, K, T_, r, sg_, q, call) { // rates and vol in percent, T in years
  const rr = r / 100, vv = sg_ / 100, qq = q / 100;
  if (!(S0 > 0) || !(K > 0)) return null;
  if (T_ <= 0 || vv <= 0) { const iv = call ? Math.max(0, S0 - K) : Math.max(0, K - S0); return { price: iv, delta: call ? (S0 > K ? 1 : 0) : (S0 < K ? -1 : 0), gamma: null, theta: null, vega: null, rho: null, pITM: iv > 0 ? 1 : 0, intrinsic: iv, d1: null, d2: null }; }
  const sq = vv * Math.sqrt(T_), d1 = (Math.log(S0 / K) + (rr - qq + vv * vv / 2) * T_) / sq, d2 = d1 - sq, eq = Math.exp(-qq * T_), er = Math.exp(-rr * T_);
  const price = Math.max(0,call ? S0 * eq * cnd(d1) - K * er * cnd(d2) : K * er * cnd(-d2) - S0 * eq * cnd(-d1));
  const theta = (call ? -S0 * eq * pdf(d1) * vv / (2 * Math.sqrt(T_)) - rr * K * er * cnd(d2) + qq * S0 * eq * cnd(d1) : -S0 * eq * pdf(d1) * vv / (2 * Math.sqrt(T_)) + rr * K * er * cnd(-d2) - qq * S0 * eq * cnd(-d1)) / 365;
  return { price, delta: call ? eq * cnd(d1) : eq * (cnd(d1) - 1), gamma: eq * pdf(d1) / (S0 * sq), theta, vega: S0 * eq * pdf(d1) * Math.sqrt(T_) / 100, rho: (call ? K * T_ * er * cnd(d2) : -K * T_ * er * cnd(-d2)) / 100, pITM: call ? cnd(d2) : cnd(-d2), intrinsic: call ? Math.max(0, S0 - K) : Math.max(0, K - S0), d1, d2 };
}
function histVol(sym) { // annualised volatility from the one-year weekly closes in the sample
  const ch = D.full[sym] && D.full[sym].ch['1Y']; if (!ch || ch.length < 10) return null;
  const r = []; for (let i = 1; i < ch.length; i++) if (ch[i].c > 0 && ch[i - 1].c > 0) r.push(Math.log(ch[i].c / ch[i - 1].c));
  const mu = r.reduce((a, b) => a + b, 0) / r.length, vr = r.reduce((a, b) => a + (b - mu) * (b - mu), 0) / (r.length - 1);
  return Math.sqrt(vr * 52) * 100;
}
const OP = { sym: null, call: true, long: true, v: null };
function updateOption(){
 store.set('option.'+OP.sym,OP);
 $('#oout').innerHTML=optOut();
}
function optDefaults(sym) {
  const q = QUOTE[sym], hv = histVol(sym), r3 = D.yields.find((y) => y.maturity === '3M');
  return { S0: q.price, K: Math.round(q.price / 5) * 5 || q.price, days: 30, vol: hv ? Math.round(hv * 10) / 10 : 30, rate: r3 ? Math.round(r3.yield * 100) / 100 : 4, div: q.dividendYield != null ? q.dividendYield : 0, qty: 1 };
}
SPEC.S0 = { min: 0.01, max: 1e7 }; SPEC.K = { min: 0.01, max: 1e7 }; SPEC.days = { min: 0, max: 3650, dec: 0 }; SPEC.vol = { min: 0.1, max: 500 }; SPEC.rate = { min: -5, max: 30 }; SPEC.div = { min: 0, max: 30 }; SPEC.qty = { min: 1, max: 10000, dec: 0 };
function optOut() {
  const v = OP.v, T_ = v.days / 365, side = OP.long ? 1 : -1, mult = 100 * v.qty;
  const o = bs(v.S0, v.K, T_, v.rate, v.vol, v.div, OP.call); if (!o) return note('Spot and strike must be above zero.', 'bad');
  const prem = o.price, cost = side * prem * mult;
  const pl = (s, t) => { const x = bs(s, v.K, t, v.rate, v.vol, v.div, OP.call); return side * ((x ? x.price : 0) - prem) * mult; };
  const be = OP.call ? v.K + prem : v.K - prem, maxLoss = OP.long ? -prem * mult : (OP.call ? null : -(v.K - prem) * mult), maxGain = OP.long ? (OP.call ? null : (v.K - prem) * mult) : prem * mult;
  const lo = v.S0 * 0.6, hi = v.S0 * 1.4, N = 80, xs = Array.from({ length: N + 1 }, (_, i) => lo + (hi - lo) * i / N), exp = xs.map((s) => pl(s, 0)), now = xs.map((s) => pl(s, T_));
  const W = 520, H = 230, pad = { l: 56, r: 12, t: 12, b: 24 }, all = exp.concat(now), mn0 = Math.min(...all, 0), mx0 = Math.max(...all, 0), sp = (mx0 - mn0) || 1, mn = mn0 - sp * 0.06, mx = mx0 + sp * 0.06;
  const X = (s) => pad.l + (W - pad.l - pad.r) * (s - lo) / (hi - lo), Y = (p) => pad.t + (H - pad.t - pad.b) * (1 - (p - mn) / (mx - mn)), path = (a) => a.map((p, i) => (i ? 'L' : 'M') + X(xs[i]).toFixed(1) + ' ' + Y(p).toFixed(1)).join('');
  let g = ''; for (let k = 0; k <= 4; k++) { const p = mn + (mx - mn) * k / 4; g += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${Y(p)}" y2="${Y(p)}" stroke="var(--line)"/><text x="${pad.l - 6}" y="${Y(p) + 3.5}" text-anchor="end" fill="var(--ink3)" font-family="var(--mono)" font-size="10">${usd(p)}</text>`; }
  for (let k = 0; k <= 4; k++) { const s = lo + (hi - lo) * k / 4; g += `<text x="${X(s)}" y="${H - 6}" text-anchor="middle" fill="var(--ink3)" font-family="var(--mono)" font-size="10">${nf(s, s >= 100 ? 0 : 2)}</text>`; }
  const svg = `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block" role="img" aria-label="Profit and loss of the position by underlying price, at expiry and today. Break-even at ${nf(be)}.">${g}<line x1="${pad.l}" x2="${W - pad.r}" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--ink3)"/><line x1="${X(v.S0)}" x2="${X(v.S0)}" y1="${pad.t}" y2="${H - pad.b}" stroke="var(--acc)" stroke-dasharray="3 3"/><path d="${path(now)}" fill="none" stroke="var(--s3)" stroke-width="1.6" stroke-dasharray="5 3"/><path d="${path(exp)}" fill="none" stroke="var(--s1)" stroke-width="2"/></svg>`;
  const gk = (x, f) => (x == null ? '—' : f(x));
  const chainRows = [-10, -7.5, -5, -2.5, 0, 2.5, 5, 7.5, 10].map((d) => { const K = Math.round(v.S0 * (1 + d / 100) * 100) / 100, c = bs(v.S0, K, T_, v.rate, v.vol, v.div, true), p = bs(v.S0, K, T_, v.rate, v.vol, v.div, false); return tr([nf(K), c ? fmtPS(c.price) : '—', gk(c && c.delta, (x) => nf(x, 2)), { h: sg(d, 1, '%'), c: 'mut' }, p ? fmtPS(p.price) : '—', gk(p && p.delta, (x) => nf(x, 2))], d === 0 ? 'hl' : ''); });
  return `${v.days === 0 ? note('With zero days left the option is worth its intrinsic value, and the greeks that need time are blank.', 'info') : ''}${kpis([[`${OP.call ? 'Call' : 'Put'} price`, fmtPS(prem), `${fmtPS(o.intrinsic)} intrinsic + ${fmtPS(prem - o.intrinsic)} time value`], [OP.long ? 'Cost of position' : 'Credit received', usd(Math.abs(cost)), `${v.qty} contract${v.qty === 1 ? '' : 's'} of 100`], ['Break-even at expiry', fmtPS(be), fmtUpside((be / v.S0 - 1) * 100) + ' from spot'], ['Chance in the money', fmtPct(o.pITM * 100, 0), 'risk-neutral, at expiry'], ['Max loss', maxLoss == null ? 'unlimited' : usd(maxLoss), OP.long ? 'the premium paid' : ''], ['Max gain', maxGain == null ? 'unlimited' : usd(maxGain), '']])}
  <div class="two"><div class="col">${panel({ id: 'greeks', fn: 'GRK', title: 'Greeks', meta: 'per share', body: kvRows([['Delta', gk(o.delta, (x) => nf(x, 3))], ['Gamma', gk(o.gamma, (x) => nf(x, 4))], ['Theta (per day)', gk(o.theta, (x) => (x < 0 ? MIN : '') + '$' + nf(Math.abs(x), 3))], ['Vega (per 1 vol point)', gk(o.vega, (x) => '$' + nf(x, 3))], ['Rho (per 1 rate point)', gk(o.rho, (x) => (x < 0 ? MIN : '') + '$' + nf(Math.abs(x), 3))]]) })}</div>
  <div class="col">${panel({ id: 'payoff', fn: 'PL', title: 'Profit and loss', meta: `${OP.long ? 'long' : 'short'} ${OP.call ? 'call' : 'put'}`, body: `<div class="pad">${svg}</div><div class="leg"><span><i style="border-color:var(--s1)"></i>At expiry</span><span><i class="d" style="border-color:var(--s3)"></i>Today (model)</span><span><i class="d" style="border-color:var(--acc)"></i>Spot ${nf(v.S0)}</span></div>` })}</div></div>
  ${panel({ id: 'chain', fn: 'CHN', title: 'Model chain', meta: 'theoretical prices, not market quotes', body: table(['Strike', 'Call', 'Δ', 'vs spot', 'Put', 'Δ'], chainRows, 'Model option chain') })}`;
}
VIEWS.options = {
  label: 'Options',
  render(arg) {
    const sym = canonicalSymbol(arg || S.osym);
    if (!symOk(sym)) return `<div class="stack">${panel({ id: 'onf', title: esc(sym), body: empty(`We could not find ${esc(sym)}`, 'Choose a listed ticker using the search bar.') })}</div>`;
    if (OP.sym !== sym) { OP.spotEdited = false; Object.assign(OP,store.get('option.'+sym,null)||{sym,v:optDefaults(sym),call:true,long:true}); }
    if (!OP.spotEdited) OP.v.S0 = QUOTE[sym].price;
    S.osym = sym; OP.v.days=Math.round(OP.v.days); OP.v.qty=Math.round(OP.v.qty); const v = OP.v, hv = histVol(sym);
    return `<div class="stack">${panel({ id: 'ohead', fn: 'OPT', title: 'Options pricer', meta: `${esc(sym)} · ${esc(NAMES[sym] || '')}`, tools: `<span class="mut" style="font:400 10.5px var(--mono)">Black-Scholes with dividend yield</span>`, body: `<div class="form"><label class="sr" for="osym">Underlying</label><select class="sel" id="osym" style="max-width:150px">${KNOWN.map((s) => `<option${s === sym ? ' selected' : ''}>${s}</option>`).join('')}</select>${seg('Option type', [['c', 'Call'], ['p', 'Put']], OP.call ? 'c' : 'p', 'data-otype')}${seg('Position', [['l', 'Buy'], ['s', 'Sell']], OP.long ? 'l' : 's', 'data-oside')}<span class="mut" style="font:400 10.5px var(--mono)">Spot ${nf(QUOTE[sym].price)} ${hv ? `· 1-year volatility ${nf(hv, 1)}%` : ''}</span></div>` })}
    <div class="tool"><div class="col">${panel({ id: 'oin', fn: 'IN', title: 'Inputs', tools: '<button type="button" class="btn sm" data-oreset>Reset</button>', body: `${F('S0', 'Underlying price', v.S0, '$')}${F('K', 'Strike', v.K, '$')}${F('days', 'Days to expiry', v.days, 'd')}${F('vol', 'Volatility', v.vol)}${F('rate', 'Risk-free rate', v.rate)}${F('div', 'Dividend yield', v.div)}${F('qty', 'Contracts', v.qty, '×')}` })}</div><div class="col" id="oout">${optOut()}</div></div></div>`;
  },
  mount() {
    if(!$('#osym'))return;
    useFields(OP.v, SPEC, (k) => { if (k === 'S0') OP.spotEdited = true; updateOption(); });
    $('#osym').addEventListener('change', (e) => { S.osym = e.target.value; go('options', e.target.value); });
  },
  click(t) {
    if (t.dataset.otype) { OP.call = t.dataset.otype === 'c'; $$('[data-otype]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.otype === t.dataset.otype)); updateOption(); }
    else if (t.dataset.oside) { OP.long = t.dataset.oside === 'l'; $$('[data-oside]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.oside === t.dataset.oside)); updateOption(); }
    else if (t.hasAttribute('data-oreset')) { store.set('option.'+OP.sym,null); OP.sym = null; renderRoute(); }
  },
};

/* ---------- SCREEN ---------- */
const SC = { list: 'all', q: '', cap: 0, sort: 'cap', dir: -1, show: 40, v: { minChg: -100, maxChg: 100, minPx: 0, maxPx: 100000 } };
SPEC.minChg = { min: -100, max: 1000 }; SPEC.maxChg = { min: -100, max: 1000 }; SPEC.minPx = { min: 0, max: 1e7 }; SPEC.maxPx = { min: 0, max: 1e7 };
function scUniverse() {
  const capOf = {}; D.heat.forEach((h) => { capOf[h.symbol] = h.marketCap; });
  const mk = (s, n, p, c, cap, vo) => { const q = QUOTE[s]; p=q?.price??p; c=q?.changesPercentage??c; vo=q?.volume??vo; cap=q?.marketCap??cap; const hasR = q && q.yearHigh > q.yearLow; return { s, n, p, c, cap: cap == null ? null : cap, vo: vo == null ? null : vo, pe: q && q.pe != null ? q.pe : null, y: hasR ? (p - q.yearLow) / (q.yearHigh - q.yearLow) : null }; };
  if (SC.list === 'gain') return D.gainers.map((g) => mk(g.symbol, g.name, g.price, g.changesPercentage, capOf[g.symbol], g.volume));
  if (SC.list === 'lose') return D.losers.map((g) => mk(g.symbol, g.name, g.price, g.changesPercentage, capOf[g.symbol], g.volume));
  if (SC.list === 'act') return D.actives.map((g) => mk(g.symbol, g.name, g.price, g.changesPercentage, capOf[g.symbol], g.volume));
  if (SC.list === 'short') return D.shorts.map((g) => mk(g.ticker, g.name, g.price, g.changePercent, capOf[g.ticker], null));
  return D.heat.map((h) => mk(h.symbol, h.name, h.price, h.changePercent, h.marketCap, null));
}
function scRows() {
  const v = SC.v, q = SC.q.trim().toLowerCase();
  let rows = scUniverse().filter((r) => r.c >= v.minChg && r.c <= v.maxChg && r.p >= v.minPx && r.p <= v.maxPx && (SC.cap === 0 || (r.cap != null && r.cap >= SC.cap)) && (!q || r.s.toLowerCase().indexOf(q) >= 0 || String(r.n).toLowerCase().indexOf(q) >= 0));
  const k = SC.sort, key = { s: 's', n: 'n', p: 'p', c: 'c', cap: 'cap', pe: 'pe', vo: 'vo' }[k];
  rows.sort((a, b) => { const x = a[key], y = b[key]; if (x == null && y == null) return 0; if (x == null) return 1; if (y == null) return -1; return (typeof x === 'string' ? x.localeCompare(y, 'en', { sensitivity: 'base' }) : x < y ? -1 : x > y ? 1 : 0) * SC.dir; });
  return rows;
}
function scTable() {
  const all = scRows(), rows = all.slice(0, SC.show);
  const th = (k, label, left) => `<th scope="col" ${SC.sort === k ? `aria-sort="${SC.dir > 0 ? 'ascending' : 'descending'}"` : ''}${left ? ' style="text-align:left"' : ''}><button type="button" data-sort="${k}">${label}${SC.sort === k ? (SC.dir > 0 ? ' ▲' : ' ▼') : ''}</button></th>`;
  const head = `<thead><tr>${th('s', 'Ticker', 1)}${th('n', 'Company', 1)}${th('p', 'Price')}${th('c', 'Chg')}${th('cap', 'Cap')}${th('pe', 'P/E')}<th scope="col">52-week</th>${th('vo', 'Volume')}</tr></thead>`;
  const body = rows.map((r) => tr([tk(r.s), `<span class="mut" style="font-family:var(--sans)">${esc(String(r.n || '').slice(0, 28))}</span>`, nf(r.p), chgCell(r.c), big(r.cap), nf(r.pe, 1), r.y == null ? '—' : posBar(r.y, '52 week range'), vol(r.vo)])).join('');
  return { count: all.length, html: all.length ? `<div class="scroll" role="region" tabindex="0" aria-label="Screener results, scrolls sideways if it does not fit"><table class="tbl">${head}<tbody>${body}</tbody></table></div>${all.length > SC.show ? `<div class="form"><button type="button" class="btn" data-more>Show ${Math.min(40, all.length - SC.show)} more</button><span class="mut">${SC.show} of ${all.length} shown</span></div>` : ''}` : empty('Nothing matches these filters', 'Widen the change or price range, lower the minimum market cap, or clear the search.') };
}
Object.assign(SC,store.get('screen',{}));
function scPaint() { store.set('screen',SC); const t = scTable(); $('#scres').innerHTML = t.html; $('#sccount').textContent = `${t.count} match${t.count === 1 ? '' : 'es'}`; }
CSV.screen = () => ['screener', [['Ticker', 'Company', 'Price', 'Change %', 'Market cap', 'P/E', 'Volume'], ...scRows().map((r) => [r.s, r.n, r.p, r.c, r.cap, r.pe, r.vo])]];
VIEWS.screen = {
  label: 'Screener',
  render() {
    const v = SC.v;
    return `<div class="b3"><aside class="col" aria-label="Filters">${panel({ id: 'scf', fn: 'EQS', title: 'Filters', tools: '<button type="button" class="btn sm" data-screset>Clear</button>', body: `<div class="pad" style="padding-bottom:0"><label class="sr" for="scq">Search</label><input class="inp" id="scq" type="search" placeholder="Search ticker or name" value="${esc(SC.q)}" style="width:100%" autocomplete="off"></div>
      <div class="subh">List</div><div class="pad" style="padding-top:0">${seg('List', [['all', 'All'], ['gain', 'Gainers'], ['lose', 'Losers'], ['act', 'Active'], ['short', 'Shorted']], SC.list, 'data-sclist')}</div>
      <div class="fld"><label for="sccap">Min market cap</label><select class="sel" id="sccap">${[[0, 'Any'], [1e9, '$1B'], [1e10, '$10B'], [5e10, '$50B'], [1e11, '$100B'], [5e11, '$500B'], [1e12, '$1T']].map((c) => `<option value="${c[0]}"${SC.cap === c[0] ? ' selected' : ''}>${c[1]}</option>`).join('')}</select></div>
      ${F('minChg', 'Change at least', v.minChg)}${F('maxChg', 'Change at most', v.maxChg)}${F('minPx', 'Price at least', v.minPx, '$')}${F('maxPx', 'Price at most', v.maxPx, '$')}<div class="legalnote">Screen ${D.heat.length} large caps plus the gainer, loser, active and shorted lists. P/E and 52-week ranges appear where available.</div>` })}${SHARED.mkt()}</aside>
    <div class="col">${panel({ id: 'scr', fn: 'EQS', title: 'Screener', meta: '<span id="sccount"></span>', tools: '<button type="button" class="btn sm" data-csv="screen">Download CSV</button>', body: '<div id="scres"></div>' })}</div>
    <aside class="col rr" aria-label="Context">${SHARED.mov()}${watchMini(8)}</aside></div>`;
  },
  mount() {
    SC.show = 40; scPaint();
    useFields(SC.v, SPEC, () => { SC.show = 40; scPaint(); });
    $('#scq').addEventListener('input', (e) => { SC.q = e.target.value; SC.show = 40; scPaint(); });
    $('#sccap').addEventListener('change', (e) => { SC.cap = +e.target.value; SC.show = 40; scPaint(); });
  },
  click(t) {
    if (t.dataset.sclist) { SC.list = t.dataset.sclist; SC.show = 40; $$('[data-sclist]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.sclist === SC.list)); scPaint(); }
    else if (t.dataset.sort) { const k = t.dataset.sort; if (SC.sort === k) SC.dir = -SC.dir; else { SC.sort = k; SC.dir = k === 's' || k === 'n' ? 1 : -1; } scPaint(); const b = $('[data-sort="' + k + '"]'); if (b) b.focus(); }
    else if (t.hasAttribute('data-more')) { SC.show += 40; scPaint(); }
    else if (t.hasAttribute('data-screset')) { SC.list = 'all'; SC.q = ''; SC.cap = 0; SC.sort = 'cap'; SC.dir = -1; SC.v.minChg = -100; SC.v.maxChg = 100; SC.v.minPx = 0; SC.v.maxPx = 100000; renderRoute(); }
  },
};
