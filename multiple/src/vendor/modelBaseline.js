// What the Models page starts from: the company's own last reported figures (not a generic 25% EBITDA margin), the scenario
// presets re-centred on them, and the checks on what was loaded and what was typed into the ticker box.
import { fin, effectiveTaxRate } from './modelMath';
import { normalizeSymbol } from './watchlistSymbol';

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const isNum = (v) => v != null && v !== '' && Number.isFinite(Number(v));
const last = (rows) => (Array.isArray(rows) && rows.length ? rows[rows.length - 1] || {} : {});

// Used only when the company reports nothing to derive a line from; the baseline lists these in `assumed` so the page can say so.
const GENERIC = { grossMargin: 42, ebitdaMargin: 25, netMargin: 15, daaPct: 5, capexPct: 4 };

// Default drivers for the valuation tabs from the last reported year, the quote and the key stats.
export function companyBaseline({ income, cashFlow, balanceSheet, keyStats, quote } = {}) {
  const inc = last(income);
  const cf = last(cashFlow);
  const bs = last(balanceSheet);
  const rev = isNum(inc.revenue) && Number(inc.revenue) > 0 ? Number(inc.revenue) : 0;
  const hasRevenue = rev > 0;
  const assumed = [];
  const pct = (v) => (Number(v) / rev) * 100;

  const take = (key, value, fallback) => {
    if (value != null && Number.isFinite(value)) return value;
    if (hasRevenue) assumed.push(key);
    return fallback;
  };

  const daaReported = isNum(cf.depreciationAndAmortization) && hasRevenue ? pct(Math.abs(Number(cf.depreciationAndAmortization))) : null;
  const capexReported = isNum(cf.capitalExpenditure) && hasRevenue ? pct(Math.abs(Number(cf.capitalExpenditure))) : null;
  const daaPct = take('daaPct', daaReported, GENERIC.daaPct);
  const capexPct = take('capexPct', capexReported, GENERIC.capexPct);

  let grossReported = null;
  if (hasRevenue && isNum(inc.grossProfit)) grossReported = pct(inc.grossProfit);
  else if (hasRevenue && isNum(inc.costOfRevenue)) grossReported = pct(rev - Number(inc.costOfRevenue));
  const grossMargin = take('grossMargin', grossReported, GENERIC.grossMargin);

  const ebitValue = isNum(inc.ebit) ? Number(inc.ebit) : isNum(inc.operatingIncome) ? Number(inc.operatingIncome) : null;
  let ebitdaReported = null;
  if (hasRevenue && isNum(inc.ebitda)) ebitdaReported = pct(inc.ebitda);
  else if (hasRevenue && ebitValue != null && daaReported != null) ebitdaReported = pct(ebitValue) + daaReported;
  const ebitdaMargin = take('ebitdaMargin', ebitdaReported, GENERIC.ebitdaMargin);
  const ebitMargin = hasRevenue && ebitValue != null ? pct(ebitValue) : ebitdaMargin - daaPct;

  const netMargin = take('netMargin', hasRevenue && isNum(inc.netIncome) ? pct(inc.netIncome) : null, GENERIC.netMargin);

  const marketCap = quote && isNum(quote.marketCap) && Number(quote.marketCap) > 0 ? Number(quote.marketCap) : 0;
  const price = quote && isNum(quote.price) && Number(quote.price) > 0 ? Number(quote.price) : 0;
  const sharesOut = marketCap > 0 && price > 0 ? Math.round(marketCap / price) : null;

  const totalDebt = isNum(bs.totalDebt) ? Number(bs.totalDebt) : fin(bs.shortTermDebt) + fin(bs.longTermDebt);
  const netDebt = totalDebt - fin(bs.cashAndCashEquivalents);
  const debtPct = marketCap > 0 ? clamp((totalDebt / (totalDebt + marketCap)) * 100, 0, 80) : 30;

  const betaRaw = keyStats ? Number(keyStats.beta) : NaN;
  const beta = Number.isFinite(betaRaw) && betaRaw > 0 ? clamp(betaRaw, 0.2, 3) : 1;

  const peRaw = quote ? Number(quote.pe) : NaN;
  const targetPE = Number.isFinite(peRaw) && peRaw >= 5 && peRaw <= 80 ? peRaw : 20;

  const ebitdaDollars = isNum(inc.ebitda) ? Number(inc.ebitda) : hasRevenue ? (rev * ebitdaMargin) / 100 : 0;
  const currentEvEbitda = marketCap > 0 && ebitdaDollars > 0 ? (marketCap + netDebt) / ebitdaDollars : null;
  const year = parseInt(inc.year, 10);

  return {
    hasRevenue, lastRevenue: rev, lastYear: Number.isFinite(year) ? year : null, lastEbitda: ebitdaDollars,
    revGrowth: 8, grossMargin, ebitdaMargin, ebitMargin, netMargin, taxRate: effectiveTaxRate(inc), daaPct, capexPct, nwcPct: 1,
    riskFree: 4.3, erp: 5.5, beta, preTaxDebt: 5, debtPct, termGrowth: 2.5,
    netDebt, sharesOut, currentPrice: price, targetPE, currentEvEbitda, assumed,
  };
}

// ── Scenarios re-centred on the company ──────────────────────────────────────────────────────────────────────────────

const ADD = {
  // field: [low, high]; the preset's distance from the generic Base preset is added to the company's own figure
  revGrowth: [-50, 100], taxRate: [0, 60], daaPct: [0, 40], capexPct: [0, 50], nwcPct: [-20, 30], riskFree: [0, 15], erp: [0, 15],
  beta: [0.2, 3], preTaxDebt: [0, 25], debtPct: [0, 90], termGrowth: [-2, 6],
};
const MARGINS = ['grossMargin', 'ebitdaMargin', 'netMargin'];
const FIXED = { lboDebtPct: [0, 90], intRate: [0, 30] };

// Each preset keeps its distance from the generic Base preset, but around the company's own figures: growth, tax, D&A, capex and rates
// shift by the same number of points; margins and the P/E scale by the same ratio (by points when the company's margin is not positive,
// where a ratio would reverse the order); the entry and exit EV/EBITDA scale from the company's current market multiple. So the Base
// scenario is the company's own baseline and matches the DCF tab.
export function anchorScenarios(presets, baseline) {
  const list = Array.isArray(presets) ? presets : [];
  const generic = list.find((p) => p && p.name === 'Base') || list[2] || {};
  const b = baseline || {};
  const market = Number.isFinite(b.currentEvEbitda) && b.currentEvEbitda > 0 ? clamp(b.currentEvEbitda, 4, 40) : null;

  return list.map((p) => {
    const out = { ...p };
    for (const [key, [lo, hi]] of Object.entries(ADD)) {
      if (isNum(p[key]) && isNum(generic[key]) && isNum(b[key])) out[key] = clamp(Number(b[key]) + (Number(p[key]) - Number(generic[key])), lo, hi);
    }
    for (const key of MARGINS) {
      if (!isNum(p[key]) || !isNum(generic[key]) || !isNum(b[key])) continue;
      const company = Number(b[key]);
      const value = company > 0 && Number(generic[key]) > 0 ? company * (Number(p[key]) / Number(generic[key])) : company + (Number(p[key]) - Number(generic[key]));
      out[key] = clamp(value, -100, 100);
    }
    if (isNum(p.targetPE) && isNum(generic.targetPE) && isNum(b.targetPE) && Number(generic.targetPE) > 0) {
      out.targetPE = clamp(Number(b.targetPE) * (Number(p.targetPE) / Number(generic.targetPE)), 2, 80);
    }
    for (const key of ['entryMultiple', 'exitMultiple']) {
      if (market != null && isNum(p[key]) && isNum(generic[key]) && Number(generic[key]) > 0) out[key] = clamp(market * (Number(p[key]) / Number(generic[key])), 1, 60);
    }
    for (const [key, [lo, hi]] of Object.entries(FIXED)) if (isNum(p[key])) out[key] = clamp(Number(p[key]), lo, hi);
    return out;
  });
}

// ── What was loaded ──────────────────────────────────────────────────────────────────────────────────────────────────

// Whether the statements that came back can be modelled. ETFs, indices and unknown symbols return 200 with empty statements.
// status 'empty' (reason 'no-statements' | 'no-revenue') or 'ok'; stale is true when the latest fiscal year is two or more years old.
export function assessFinancials(data, now = new Date()) {
  const incomeRows = data && Array.isArray(data.incomeStatement) ? data.incomeStatement : [];
  if (incomeRows.length === 0) return { status: 'empty', reason: 'no-statements', lastYear: null, ageYears: null, stale: false };
  const latest = incomeRows[incomeRows.length - 1] || {};
  const lastYear = Number.isFinite(parseInt(latest.year, 10)) ? parseInt(latest.year, 10) : null;
  if (!(Number(latest.revenue) > 0)) return { status: 'empty', reason: 'no-revenue', lastYear, ageYears: null, stale: false };
  const ageYears = lastYear != null ? now.getFullYear() - lastYear : null;
  return { status: 'ok', reason: null, lastYear, ageYears, stale: ageYears != null && ageYears >= 2 };
}

// ── What was typed ───────────────────────────────────────────────────────────────────────────────────────────────────

export function resolveTickerInput(text) {
  if (typeof text !== 'string' || text.trim() === '') return { ok: false, reason: 'empty', message: 'Type a ticker symbol to load its models.' };
  const symbol = normalizeSymbol(text);
  if (symbol) return { ok: true, symbol };
  return {
    ok: false,
    reason: 'invalid',
    message: 'That is not a ticker symbol. Start typing a company name or symbol, then pick a match from the suggestions.',
  };
}
