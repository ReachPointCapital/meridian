// The arithmetic behind the Models page, as plain functions with no React in them, so it can be tested and fuzzed.
//
// Conventions: percentages are passed as percent numbers (8 means 8%), money as raw dollars, shares as raw share counts.
// A function either returns finite numbers or says why it cannot (a `reason` string and nulls) - it never hands back NaN or
// Infinity, and never quietly substitutes a made-up value (the old DCF set the terminal value to 0 when growth was not
// below the discount rate, and still showed an implied price).

// A finite number from whatever was passed (null, '', 'abc', NaN and Infinity become the default).
export function fin(v, d = 0) {
  if (v == null || v === '') return d;
  const n = Number(v);
  return Number.isFinite(n) ? n : d;
}

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const allFinite = (obj, keys) => keys.every((k) => Number.isFinite(obj[k]));

// The company's last effective tax rate in percent (tax paid over pre-tax income) when it is plausible: profitable, a
// non-negative tax charge and no more than 45%. Otherwise `fallback`.
export function effectiveTaxRate(row, fallback = 21) {
  const pretax = row ? Number(row.incomeBeforeTax) : NaN;
  const tax = row ? Number(row.incomeTaxExpense) : NaN;
  if (row && row.incomeBeforeTax != null && row.incomeTaxExpense != null && Number.isFinite(pretax) && Number.isFinite(tax) && pretax > 0 && tax >= 0) {
    const rate = (tax / pretax) * 100;
    if (rate <= 45) return rate;
  }
  return fallback;
}

// ── WACC ──────────────────────────────────────────────────────────────────────────────────────────────────────────────

// Cost of equity (CAPM), after-tax cost of debt and the blend. A debt weight outside 0-100% or a tax rate outside 0-100%
// is held to the range, so equity is never a negative share of the capital and debt never costs a negative rate.
export function computeWacc({ riskFree, beta, erp, preTaxDebt, taxRate, debtPct } = {}) {
  const tax = clamp(fin(taxRate), 0, 100);
  const debtWeight = clamp(fin(debtPct), 0, 100);
  const costEquity = fin(riskFree) + fin(beta) * fin(erp);
  const afterTaxDebt = fin(preTaxDebt) * (1 - tax / 100);
  const equityPct = 100 - debtWeight;
  const wacc = (costEquity * equityPct) / 100 + (afterTaxDebt * debtWeight) / 100;
  return { costEquity, afterTaxDebt, equityPct, debtPct: debtWeight, wacc };
}

// ── Operating projection ─────────────────────────────────────────────────────────────────────────────────────────────

// `years` rows of projected operating figures from a revenue base. EBIT is EBITDA less D&A, so the EBITDA margin really
// drives the valuation; gross profit and net income ride along as memo lines. Revenue cannot go below zero (growth of
// -100% or worse leaves nothing), and a loss pays no negative tax.
export function projectOperating(baseRevenue, a = {}, years = 5) {
  const base = Math.max(0, fin(baseRevenue));
  const growth = Math.max(0, 1 + fin(a.revGrowth) / 100);
  const tax = clamp(fin(a.taxRate), 0, 100) / 100;
  const rows = [];
  for (let y = 1; y <= years; y++) {
    const rev = base * Math.pow(growth, y);
    const gp = (rev * fin(a.grossMargin)) / 100;
    const ebitda = (rev * fin(a.ebitdaMargin)) / 100;
    const daa = (rev * fin(a.daaPct)) / 100;
    const ebit = ebitda - daa;
    const nopat = ebit > 0 ? ebit * (1 - tax) : ebit;
    const capex = (rev * fin(a.capexPct)) / 100;
    const nwc = (rev * fin(a.nwcPct)) / 100;
    const fcff = nopat + daa - capex - nwc;
    const ni = (rev * fin(a.netMargin)) / 100;
    rows.push({ rev, gp, ebitda, daa, ebit, nopat, capex, nwc, fcff, ni });
  }
  return rows;
}

// ── DCF ───────────────────────────────────────────────────────────────────────────────────────────────────────────────

const NO_RESULT = Object.freeze({
  valid: false, reason: null, pvFcf: null, terminalValue: null, pvTerminal: null, ev: null, equityValue: null, price: null, negativeEquity: false,
});

// Discounted cash flow: the present value of the projected free cash flows plus a Gordon-growth terminal value, less net
// debt, per share. Returns { valid, reason, pvFcf, terminalValue, pvTerminal, ev, equityValue, price, negativeEquity }.
// reason (when not valid): 'bad-input' | 'no-cash-flows' | 'bad-discount-rate' | 'bad-terminal-growth' |
// 'growth-exceeds-wacc' (the terminal growth rate is not below the discount rate, so there is no finite terminal value) |
// 'no-shares' (the enterprise and equity values are given, but no per-share price).
export function dcfValuation({ fcffs, wacc, termGrowth, netDebt, shares } = {}) {
  const fail = (reason, extra = {}) => ({ ...NO_RESULT, reason, ...extra });
  const flows = Array.isArray(fcffs) ? fcffs.map((v) => (v == null || v === '' ? NaN : Number(v))) : [];
  if (flows.length === 0) return fail('no-cash-flows');
  const w = Number(wacc);
  const g = Number(termGrowth);
  if (flows.some((v) => !Number.isFinite(v)) || !Number.isFinite(w) || !Number.isFinite(g)) return fail('bad-input');
  if (flows.every((v) => v === 0)) return fail('no-cash-flows');
  if (w <= -100) return fail('bad-discount-rate');

  const disc = 1 + w / 100;
  const pvFcf = flows.reduce((sum, f, i) => sum + f / Math.pow(disc, i + 1), 0);
  if (!Number.isFinite(pvFcf)) return fail('bad-input');
  if (g <= -100) return fail('bad-terminal-growth', { pvFcf });
  if (w <= g) return fail('growth-exceeds-wacc', { pvFcf });

  const terminalFcf = flows[flows.length - 1] * (1 + g / 100);
  const terminalValue = terminalFcf / ((w - g) / 100);
  const pvTerminal = terminalValue / Math.pow(disc, flows.length);
  const ev = pvFcf + pvTerminal;
  const equityValue = ev - fin(netDebt);
  const out = { valid: true, reason: null, pvFcf, terminalValue, pvTerminal, ev, equityValue, price: null, negativeEquity: equityValue < 0 };
  if (!allFinite(out, ['pvFcf', 'terminalValue', 'pvTerminal', 'ev', 'equityValue'])) return fail('bad-input');

  const s = Number(shares);
  if (!(s > 0) || !Number.isFinite(s)) return { ...out, valid: false, reason: 'no-shares' };
  const price = equityValue / s;
  if (!Number.isFinite(price)) return fail('bad-input');
  return { ...out, price };
}

// A grid of implied prices around the base case: waccs x growths. A cell whose growth reaches its discount rate is null.
export function dcfSensitivity({ fcffs, wacc, termGrowth, netDebt, shares, waccSteps = [-1, -0.5, 0, 0.5, 1], growthSteps = [-1, -0.5, 0, 0.5, 1] } = {}) {
  const waccs = waccSteps.map((d) => Number(wacc) + d);
  const growths = growthSteps.map((d) => Number(termGrowth) + d);
  const prices = waccs.map((w) => growths.map((g) => dcfValuation({ fcffs, wacc: w, termGrowth: g, netDebt, shares }).price));
  return { waccs, growths, prices };
}

// ── EPS model ─────────────────────────────────────────────────────────────────────────────────────────────────────────

const orNull = (n) => (Number.isFinite(n) ? n : null);

// Projected earnings per share and the price a target P/E implies. Interest is held flat, a loss gets no tax credit, and the
// share count cannot go below zero. `reason` explains a row with no price: 'no-shares' | 'no-multiple' | 'negative-eps'
// (a P/E on negative earnings means nothing, so there is no implied price rather than a negative one).
export function projectEps({ baseRevenue, baseShares, revGrowth, ebitMargin, taxRate, shareGrowth, targetPE, interestExpense } = {}, years = 5) {
  const base = Math.max(0, fin(baseRevenue));
  const growth = Math.max(0, 1 + fin(revGrowth) / 100);
  const shareFactor = Math.max(0, 1 + fin(shareGrowth) / 100);
  const tax = clamp(fin(taxRate), 0, 100) / 100;
  const interest = Math.abs(fin(interestExpense));
  const shares0 = Math.max(0, fin(baseShares));
  const pe = fin(targetPE);

  const rows = [];
  for (let y = 1; y <= years; y++) {
    const rev = base * Math.pow(growth, y);
    const ebit = (rev * fin(ebitMargin)) / 100;
    const pretax = ebit - interest;
    const ni = pretax > 0 ? pretax * (1 - tax) : pretax;
    const shares = shares0 * Math.pow(shareFactor, y);
    const eps = orNull(shares > 0 ? ni / shares : null);
    let reason = null;
    if (eps == null) reason = 'no-shares';
    else if (!(pe > 0)) reason = 'no-multiple';
    else if (eps <= 0) reason = 'negative-eps';
    rows.push({ rev, ebit, interest, pretax, ni, shares, eps, impliedPrice: reason ? null : orNull(eps * pe), reason });
  }
  return rows;
}

// Percent change from the current price to an implied one; null when either is missing or the current price is not above zero.
const isNum = (v) => v != null && v !== '' && Number.isFinite(Number(v));
export function upsidePct(implied, current) {
  if (!isNum(implied) || !isNum(current) || !(Number(current) > 0)) return null;
  return ((Number(implied) - Number(current)) / Number(current)) * 100;
}

// ── Comparable companies ─────────────────────────────────────────────────────────────────────────────────────────────

// Median of the finite numbers in a list, or null when there are none.
export function median(values) {
  if (!Array.isArray(values)) return null;
  const nums = values.filter(isNum).map(Number).sort((a, b) => a - b);
  if (nums.length === 0) return null;
  const mid = Math.floor(nums.length / 2);
  return nums.length % 2 ? nums[mid] : (nums[mid - 1] + nums[mid]) / 2;
}

// The peer rows without the subject company, without repeats and without rows that have no symbol (any case).
export function cleanPeers(subjectSymbol, rows) {
  if (!Array.isArray(rows)) return [];
  const seen = new Set([String(subjectSymbol || '').toUpperCase()]);
  const out = [];
  for (const row of rows) {
    if (!row || typeof row.symbol !== 'string' || row.symbol.trim() === '') continue;
    const key = row.symbol.trim().toUpperCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(row);
  }
  return out;
}

// Medians across the peers. Only positive figures count: a negative P/E or P/B belongs to a loss-maker or a company with
// negative book value and would drag the median toward a meaningless number.
export function compsMedians(rows) {
  const list = Array.isArray(rows) ? rows : [];
  const positive = (key) => median(list.map((r) => (r && isNum(r[key]) && Number(r[key]) > 0 ? Number(r[key]) : null)));
  return { price: positive('price'), marketCap: positive('marketCap'), pe: positive('pe'), priceToBook: positive('priceToBook') };
}

// What a per-share figure (EPS, book value per share) is worth at a multiple; null unless both are above zero.
export function impliedPriceFromMultiple(perShare, multiple) {
  if (!isNum(perShare) || !isNum(multiple) || !(Number(perShare) > 0) || !(Number(multiple) > 0)) return null;
  return Number(perShare) * Number(multiple);
}
