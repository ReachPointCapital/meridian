import { companyBaseline, anchorScenarios, assessFinancials, resolveTickerInput } from '../../src/vendor/modelBaseline';

// Baseline defects (unmodified build): the Master tab's "Base" scenario used a generic 42% gross / 25% EBITDA margin for every
// company (Apple's Y5 revenue came out at $703B with margins that are not Apple's, and its DCF was $119 against $107 on the DCF tab),
// a company name typed into the empty-state box was sent to the API as a ticker, and ETFs/unknown symbols (which return 200 with
// empty statements) rendered an all-zero model instead of saying there is no data.

const AAPL = {
  income: [{
    year: 2026, revenue: 478834e6, costOfRevenue: 245232e6, grossProfit: 233602e6, ebitda: 171486e6, ebit: 158063e6,
    incomeBeforeTax: 159237e6, incomeTaxExpense: 27062e6, netIncome: 132175e6,
  }],
  cashFlow: [{ year: 2026, depreciationAndAmortization: 13423e6, capitalExpenditure: -9041e6 }],
  balanceSheet: [{ year: 2026, cashAndCashEquivalents: 36305e6, totalDebt: 80111e6 }],
  keyStats: { beta: 1.071 },
  quote: { price: 332.67, marketCap: 4.8e12, pe: 37.05 },
};

const PRESETS = [
  { name: 'Bear', description: 'bear', revGrowth: -2, grossMargin: 35, ebitdaMargin: 15, netMargin: 8, taxRate: 25, daaPct: 5, capexPct: 3, nwcPct: 2, riskFree: 5.0, erp: 7.0, beta: 1.4, preTaxDebt: 7.0, debtPct: 40, termGrowth: 1.5, entryMultiple: 8, exitMultiple: 8, lboDebtPct: 50, intRate: 9, targetPE: 12 },
  { name: 'Conservative', description: 'cons', revGrowth: 3, grossMargin: 38, ebitdaMargin: 20, netMargin: 12, taxRate: 23, daaPct: 5, capexPct: 4, nwcPct: 1.5, riskFree: 4.5, erp: 6.0, beta: 1.2, preTaxDebt: 6.0, debtPct: 35, termGrowth: 2.0, entryMultiple: 10, exitMultiple: 10, lboDebtPct: 55, intRate: 8, targetPE: 16 },
  { name: 'Base', description: 'base', revGrowth: 8, grossMargin: 42, ebitdaMargin: 25, netMargin: 15, taxRate: 21, daaPct: 5, capexPct: 4, nwcPct: 1, riskFree: 4.3, erp: 5.5, beta: 1.0, preTaxDebt: 5.0, debtPct: 30, termGrowth: 2.5, entryMultiple: 12, exitMultiple: 12, lboDebtPct: 60, intRate: 7, targetPE: 20 },
  { name: 'Bull', description: 'bull', revGrowth: 15, grossMargin: 48, ebitdaMargin: 30, netMargin: 20, taxRate: 19, daaPct: 4, capexPct: 5, nwcPct: 0.5, riskFree: 3.8, erp: 5.0, beta: 0.9, preTaxDebt: 4.5, debtPct: 25, termGrowth: 3.0, entryMultiple: 14, exitMultiple: 16, lboDebtPct: 65, intRate: 6, targetPE: 25 },
  { name: 'Aggressive', description: 'agg', revGrowth: 25, grossMargin: 55, ebitdaMargin: 35, netMargin: 25, taxRate: 18, daaPct: 3, capexPct: 6, nwcPct: 0, riskFree: 3.5, erp: 4.5, beta: 0.8, preTaxDebt: 4.0, debtPct: 20, termGrowth: 3.5, entryMultiple: 16, exitMultiple: 20, lboDebtPct: 70, intRate: 5.5, targetPE: 35 },
  { name: 'Custom', description: 'custom', revGrowth: 8, grossMargin: 42, ebitdaMargin: 25, netMargin: 15, taxRate: 21, daaPct: 5, capexPct: 4, nwcPct: 1, riskFree: 4.3, erp: 5.5, beta: 1.0, preTaxDebt: 5.0, debtPct: 30, termGrowth: 2.5, entryMultiple: 12, exitMultiple: 12, lboDebtPct: 60, intRate: 7, targetPE: 20 },
];
const byName = (list, name) => list.find((s) => s.name === name);

describe('companyBaseline', () => {
  test('margins, tax, D&A and capex are the company\'s own last reported figures', () => {
    const b = companyBaseline(AAPL);
    expect(b.hasRevenue).toBe(true);
    expect(b.lastRevenue).toBe(478834e6);
    expect(b.lastYear).toBe(2026);
    expect(b.grossMargin).toBeCloseTo(48.79, 1);
    expect(b.ebitdaMargin).toBeCloseTo(35.81, 1);
    expect(b.ebitMargin).toBeCloseTo(33.01, 1);
    expect(b.netMargin).toBeCloseTo(27.6, 1);
    expect(b.taxRate).toBeCloseTo(16.99, 1);
    expect(b.daaPct).toBeCloseTo(2.8, 1);
    expect(b.capexPct).toBeCloseTo(1.89, 1);
    expect(b.assumed).toEqual([]);
  });

  test('net debt, share count, beta and the market multiple come from the balance sheet, quote and key stats', () => {
    const b = companyBaseline(AAPL);
    expect(b.netDebt).toBeCloseTo(43806e6, -3);
    expect(b.sharesOut).toBeCloseTo(4.8e12 / 332.67, -3);
    expect(b.currentPrice).toBe(332.67);
    expect(b.beta).toBeCloseTo(1.071);
    expect(b.debtPct).toBeCloseTo((80111e6 / (80111e6 + 4.8e12)) * 100, 2);
    expect(b.currentEvEbitda).toBeCloseTo((4.8e12 + 43806e6) / 171486e6, 1);
    expect(b.lastEbitda).toBe(171486e6);
  });

  test('a sensible reported P/E is the target P/E; a negative or silly one falls back to 20', () => {
    expect(companyBaseline(AAPL).targetPE).toBeCloseTo(37.05);
    for (const pe of [-5, 0, 400, null, NaN]) expect(companyBaseline({ ...AAPL, quote: { ...AAPL.quote, pe } }).targetPE).toBe(20);
  });

  test('beta is held to a sane range and defaults to 1', () => {
    expect(companyBaseline({ ...AAPL, keyStats: {} }).beta).toBe(1);
    expect(companyBaseline({ ...AAPL, keyStats: { beta: 9 } }).beta).toBe(3);
    expect(companyBaseline({ ...AAPL, keyStats: { beta: -2 } }).beta).toBe(1);
    expect(companyBaseline({ ...AAPL, keyStats: null }).beta).toBe(1);
  });

  test('without a share count there is no price per share (null), not a share count of 1', () => {
    expect(companyBaseline({ ...AAPL, quote: null }).sharesOut).toBeNull();
    expect(companyBaseline({ ...AAPL, quote: { price: 0, marketCap: 1e12 } }).sharesOut).toBeNull();
  });

  test('EBITDA missing but EBIT and D&A reported: EBITDA is their sum, not an invented margin', () => {
    const b = companyBaseline({ ...AAPL, income: [{ ...AAPL.income[0], ebitda: null }] });
    expect(b.ebitdaMargin).toBeCloseTo((158063e6 + 13423e6) / 478834e6 * 100, 1);
    expect(b.assumed).not.toContain('ebitdaMargin');
  });

  test('a margin with nothing to derive it from is assumed, and the baseline says which ones', () => {
    const b = companyBaseline({ income: [{ year: 2026, revenue: 1000 }], cashFlow: [], balanceSheet: [] });
    expect(b.hasRevenue).toBe(true);
    expect(b.assumed).toEqual(expect.arrayContaining(['grossMargin', 'ebitdaMargin', 'netMargin']));
    for (const k of ['grossMargin', 'ebitdaMargin', 'netMargin', 'taxRate', 'daaPct', 'capexPct']) expect(Number.isFinite(b[k])).toBe(true);
  });

  test('a loss-making company keeps its negative margins', () => {
    const b = companyBaseline({ ...AAPL, income: [{ ...AAPL.income[0], ebitda: -50e9, netIncome: -90e9, ebit: -60e9 }] });
    expect(b.ebitdaMargin).toBeLessThan(0);
    expect(b.netMargin).toBeLessThan(0);
  });

  test('nothing reported at all is a zero-revenue baseline with finite numbers', () => {
    for (const input of [undefined, {}, { income: [], cashFlow: [], balanceSheet: [] }, { income: null }]) {
      const b = companyBaseline(input);
      expect(b.hasRevenue).toBe(false);
      expect(b.lastRevenue).toBe(0);
      for (const v of Object.values(b)) if (typeof v === 'number') expect(Number.isFinite(v)).toBe(true);
    }
  });
});

describe('anchorScenarios', () => {
  const baseline = companyBaseline(AAPL);
  const anchored = anchorScenarios(PRESETS, baseline);

  test('keeps the six scenarios, their names and descriptions', () => {
    expect(anchored.map((s) => s.name)).toEqual(['Bear', 'Conservative', 'Base', 'Bull', 'Aggressive', 'Custom']);
    expect(byName(anchored, 'Bear').description).toBe('bear');
  });

  test('Base is the company\'s own baseline, so the Master tab\'s Base case matches the DCF tab', () => {
    const base = byName(anchored, 'Base');
    for (const k of ['grossMargin', 'ebitdaMargin', 'netMargin', 'taxRate', 'daaPct', 'capexPct', 'beta', 'debtPct', 'targetPE']) expect(base[k]).toBeCloseTo(baseline[k], 6);
    expect(base.revGrowth).toBe(8);
    expect(base.entryMultiple).toBeCloseTo(Math.min(40, Math.max(4, baseline.currentEvEbitda)), 6);
    expect(base.exitMultiple).toBeCloseTo(base.entryMultiple, 6);
    expect(byName(anchored, 'Custom')).toMatchObject({ ebitdaMargin: base.ebitdaMargin, revGrowth: base.revGrowth });
  });

  test('the scenarios keep their order around Base (growth, margins and multiples rise from Bear to Aggressive)', () => {
    const order = ['Bear', 'Conservative', 'Base', 'Bull', 'Aggressive'].map((n) => byName(anchored, n));
    for (const k of ['revGrowth', 'ebitdaMargin', 'grossMargin', 'netMargin', 'targetPE', 'termGrowth']) {
      for (let i = 1; i < order.length; i++) expect(order[i][k]).toBeGreaterThan(order[i - 1][k]);
    }
    expect(order[0].beta).toBeGreaterThan(order[4].beta);
  });

  test('a loss-making baseline shifts margins by percentage points, so Bear is still worse than Bull', () => {
    const loss = companyBaseline({ ...AAPL, income: [{ ...AAPL.income[0], ebitda: -50e9, netIncome: -90e9, ebit: -60e9 }] });
    const sc = anchorScenarios(PRESETS, loss);
    expect(byName(sc, 'Bear').ebitdaMargin).toBeLessThan(byName(sc, 'Base').ebitdaMargin);
    expect(byName(sc, 'Bull').ebitdaMargin).toBeGreaterThan(byName(sc, 'Base').ebitdaMargin);
  });

  test('every field stays finite and inside its limits, even for an extreme baseline', () => {
    const extreme = { ...baseline, grossMargin: 500, ebitdaMargin: -900, netMargin: 1e6, taxRate: 400, daaPct: 90, capexPct: 90, beta: 3, debtPct: 80, currentEvEbitda: 1e4, targetPE: 59 };
    for (const sc of anchorScenarios(PRESETS, extreme)) {
      for (const v of Object.values(sc)) if (typeof v === 'number') expect(Number.isFinite(v)).toBe(true);
      expect(sc.taxRate).toBeGreaterThanOrEqual(0);
      expect(sc.taxRate).toBeLessThanOrEqual(60);
      expect(sc.grossMargin).toBeLessThanOrEqual(100);
      expect(sc.ebitdaMargin).toBeGreaterThanOrEqual(-100);
      expect(sc.entryMultiple).toBeLessThanOrEqual(60);
      expect(sc.debtPct).toBeLessThanOrEqual(90);
      expect(sc.beta).toBeLessThanOrEqual(3);
    }
  });

  test('with no market multiple the generic multiples are kept', () => {
    const sc = anchorScenarios(PRESETS, companyBaseline({ income: [{ year: 2026, revenue: 1000 }] }));
    expect(byName(sc, 'Base').entryMultiple).toBe(12);
    expect(byName(sc, 'Bull').exitMultiple).toBe(16);
  });

  test('does not change the presets it is given', () => {
    const copy = JSON.parse(JSON.stringify(PRESETS));
    anchorScenarios(PRESETS, baseline);
    expect(PRESETS).toEqual(copy);
  });
});

describe('assessFinancials', () => {
  const now = new Date('2026-12-14T12:00:00Z');
  const rows = (year, revenue = 1e9) => ({ incomeStatement: [{ year, revenue }], cashFlow: [{ year }], balanceSheet: [{ year }] });

  test('statements with revenue are ok', () => {
    expect(assessFinancials(rows(2026), now)).toMatchObject({ status: 'ok', lastYear: 2026, stale: false });
  });

  test('no statements at all (an ETF, an index or an unknown symbol) is "empty", with a reason', () => {
    for (const data of [{ incomeStatement: [], cashFlow: [], balanceSheet: [] }, { incomeStatement: [], balanceSheet: [{ year: 2026 }] }, {}, null, undefined, { incomeStatement: 'x' }]) {
      const r = assessFinancials(data, now);
      expect(r.status).toBe('empty');
      expect(r.reason).toBe('no-statements');
    }
  });

  test('an income statement whose latest year has no revenue cannot be projected', () => {
    for (const revenue of [null, 0, -5, NaN]) expect(assessFinancials(rows(2026, revenue), now).status).toBe('empty');
  });

  test('statements two or more years old are flagged stale, with their age', () => {
    expect(assessFinancials(rows(2024), now)).toMatchObject({ status: 'ok', stale: true, lastYear: 2024, ageYears: 2 });
    expect(assessFinancials(rows(2025), now).stale).toBe(false);
  });

  test('a year that cannot be read is not called stale', () => {
    const r = assessFinancials({ incomeStatement: [{ revenue: 1e9 }] }, now);
    expect(r.status).toBe('ok');
    expect(r.stale).toBe(false);
    expect(r.lastYear).toBeNull();
  });
});

describe('resolveTickerInput', () => {
  test('a ticker is cleaned up and upper-cased', () => {
    expect(resolveTickerInput('  aapl ')).toEqual({ ok: true, symbol: 'AAPL' });
    expect(resolveTickerInput('brk.b')).toEqual({ ok: true, symbol: 'BRK.B' });
    expect(resolveTickerInput('^gspc')).toEqual({ ok: true, symbol: '^GSPC' });
  });

  test('nothing typed is "empty"', () => {
    for (const text of ['', '   ', null, undefined]) expect(resolveTickerInput(text)).toMatchObject({ ok: false, reason: 'empty' });
  });

  test('a company name or anything that cannot be a symbol is rejected with a message that says what to do', () => {
    for (const text of ['apple inc', 'Apple Inc.', 'A B', '<script>alert(1)</script>', '../etc/passwd', 'x'.repeat(40), 'AAPL; DROP TABLE', '🙂']) {
      const r = resolveTickerInput(text);
      expect(r.ok).toBe(false);
      expect(r.reason).toBe('invalid');
      expect(r.message).toMatch(/ticker/i);
      expect(r.message).toMatch(/suggestion|list|pick|choose/i);
    }
  });

  test('the message does not echo markup back', () => {
    expect(resolveTickerInput('<script>alert(1)</script>').message).not.toMatch(/[<>]/);
  });
});
