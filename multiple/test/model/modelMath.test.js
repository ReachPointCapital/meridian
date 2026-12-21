import {
  computeWacc, projectOperating, dcfValuation, dcfSensitivity,
  projectEps, upsidePct, median, cleanPeers, compsMedians, impliedPriceFromMultiple,
} from '../../src/vendor/modelMath';

// The Models page re-implemented the DCF four times (DCF tab, Master, football field, scenario table) and each copy
// silently set the terminal value to 0 when the discount rate did not exceed terminal growth, still showing an implied
// price. These pin one shared implementation: it either gives a real answer or says why it cannot.

describe('computeWacc', () => {
  test('cost of equity, after-tax cost of debt and the blend', () => {
    const w = computeWacc({ riskFree: 4, beta: 1, erp: 6, preTaxDebt: 5, taxRate: 20, debtPct: 40 });
    expect(w.costEquity).toBeCloseTo(10);
    expect(w.afterTaxDebt).toBeCloseTo(4);
    expect(w.equityPct).toBeCloseTo(60);
    expect(w.wacc).toBeCloseTo(7.6);
  });

  test('a debt weight past 100% or below 0 is held to 0-100, so equity is never negative', () => {
    const over = computeWacc({ riskFree: 4, beta: 1, erp: 6, preTaxDebt: 5, taxRate: 20, debtPct: 150 });
    expect(over.equityPct).toBe(0);
    expect(over.wacc).toBeCloseTo(4);
    const under = computeWacc({ riskFree: 4, beta: 1, erp: 6, preTaxDebt: 5, taxRate: 20, debtPct: -20 });
    expect(under.equityPct).toBe(100);
    expect(under.wacc).toBeCloseTo(10);
  });

  test('a tax rate past 100% cannot turn the cost of debt negative', () => {
    const w = computeWacc({ riskFree: 4, beta: 1, erp: 6, preTaxDebt: 5, taxRate: 200, debtPct: 40 });
    expect(w.afterTaxDebt).toBe(0);
  });

  test('missing inputs count as zero rather than NaN', () => {
    const w = computeWacc({});
    expect(Number.isFinite(w.wacc)).toBe(true);
    expect(w.wacc).toBe(0);
  });
});

describe('projectOperating', () => {
  const a = { revGrowth: 10, ebitdaMargin: 30, daaPct: 5, capexPct: 4, nwcPct: 1, taxRate: 25, grossMargin: 50, netMargin: 12 };

  test('revenue grows, EBIT is EBITDA less D&A, and free cash flow is NOPAT + D&A - capex - working capital', () => {
    const rows = projectOperating(1000, a, 2);
    expect(rows).toHaveLength(2);
    const [y1, y2] = rows;
    expect(y1.rev).toBeCloseTo(1100);
    expect(y1.ebitda).toBeCloseTo(330);
    expect(y1.daa).toBeCloseTo(55);
    expect(y1.ebit).toBeCloseTo(275);
    expect(y1.nopat).toBeCloseTo(206.25);
    expect(y1.capex).toBeCloseTo(44);
    expect(y1.nwc).toBeCloseTo(11);
    expect(y1.fcff).toBeCloseTo(206.25);
    expect(y2.rev).toBeCloseTo(1210);
    expect(y2.fcff).toBeCloseTo(226.875);
  });

  test('gross profit and net income are carried as memo lines from their margins', () => {
    const [y1] = projectOperating(1000, a, 1);
    expect(y1.gp).toBeCloseTo(550);
    expect(y1.ni).toBeCloseTo(132);
  });

  test('a loss-making company pays no negative tax (NOPAT equals EBIT when EBIT is negative)', () => {
    const [y1] = projectOperating(1000, { ...a, ebitdaMargin: 2 }, 1);
    expect(y1.ebit).toBeLessThan(0);
    expect(y1.nopat).toBeCloseTo(y1.ebit);
  });

  test('no revenue base gives all-zero rows, not NaN', () => {
    for (const base of [0, null, undefined, NaN]) {
      const rows = projectOperating(base, a, 3);
      expect(rows).toHaveLength(3);
      for (const r of rows) for (const v of Object.values(r)) expect(Number.isFinite(v)).toBe(true);
    }
  });

  test('a growth rate of -100% or worse leaves zero revenue, never a negative or oscillating one', () => {
    const rows = projectOperating(1000, { ...a, revGrowth: -250 }, 3);
    for (const r of rows) expect(r.rev).toBe(0);
  });
});

describe('dcfValuation', () => {
  const base = { fcffs: [100, 100], wacc: 10, termGrowth: 2, netDebt: 50, shares: 10 };

  test('discounts the cash flows and a Gordon-growth terminal value to an implied price', () => {
    const r = dcfValuation(base);
    expect(r.valid).toBe(true);
    expect(r.reason).toBeNull();
    expect(r.pvFcf).toBeCloseTo(173.554, 2);
    expect(r.terminalValue).toBeCloseTo(1275, 2);
    expect(r.pvTerminal).toBeCloseTo(1053.719, 2);
    expect(r.ev).toBeCloseTo(1227.273, 2);
    expect(r.equityValue).toBeCloseTo(1177.273, 2);
    expect(r.price).toBeCloseTo(117.7273, 3);
  });

  test('terminal growth at or above the discount rate cannot be valued: no terminal value, no price, and the reason', () => {
    for (const termGrowth of [10, 12, 20]) {
      const r = dcfValuation({ ...base, termGrowth });
      expect(r.valid).toBe(false);
      expect(r.reason).toBe('growth-exceeds-wacc');
      expect(r.terminalValue).toBeNull();
      expect(r.price).toBeNull();
      expect(r.pvFcf).toBeCloseTo(173.554, 2);
    }
  });

  test('a discount rate of -100% or less cannot discount anything', () => {
    for (const wacc of [-100, -150]) {
      const r = dcfValuation({ ...base, wacc, termGrowth: -200 });
      expect(r.valid).toBe(false);
      expect(r.reason).toBe('bad-discount-rate');
      expect(r.price).toBeNull();
    }
  });

  test('no share count gives the enterprise value but no per-share price', () => {
    for (const shares of [0, null, undefined, NaN, -5]) {
      const r = dcfValuation({ ...base, shares });
      expect(r.valid).toBe(false);
      expect(r.reason).toBe('no-shares');
      expect(r.price).toBeNull();
      expect(r.ev).toBeCloseTo(1227.273, 2);
    }
  });

  test('cash flows that are all zero (no revenue base) are "no-cash-flows", not a $0 or -net-debt price', () => {
    const r = dcfValuation({ ...base, fcffs: [0, 0, 0] });
    expect(r.valid).toBe(false);
    expect(r.reason).toBe('no-cash-flows');
    expect(r.price).toBeNull();
    expect(r.ev).toBeNull();
  });

  test('a non-finite cash flow is rejected', () => {
    const r = dcfValuation({ ...base, fcffs: [100, NaN] });
    expect(r.valid).toBe(false);
    expect(r.reason).toBe('bad-input');
  });

  test('negative cash flows give a negative price that keeps its sign and is flagged', () => {
    const r = dcfValuation({ ...base, fcffs: [-100, -100] });
    expect(r.valid).toBe(true);
    expect(r.price).toBeLessThan(0);
    expect(r.negativeEquity).toBe(true);
  });

  test('net debt larger than the enterprise value is a negative equity value, flagged', () => {
    const r = dcfValuation({ ...base, netDebt: 5000 });
    expect(r.valid).toBe(true);
    expect(r.equityValue).toBeLessThan(0);
    expect(r.negativeEquity).toBe(true);
  });

  test('a missing net debt counts as zero', () => {
    const r = dcfValuation({ ...base, netDebt: undefined });
    expect(r.equityValue).toBeCloseTo(r.ev);
  });
});

describe('dcfSensitivity', () => {
  const inputs = { fcffs: [100, 100, 100, 100, 100], wacc: 10, termGrowth: 2, netDebt: 0, shares: 10 };

  test('is a 5 x 5 grid of implied prices whose centre is the base case', () => {
    const s = dcfSensitivity(inputs);
    expect(s.waccs).toHaveLength(5);
    expect(s.growths).toHaveLength(5);
    expect(s.prices).toHaveLength(5);
    for (const row of s.prices) expect(row).toHaveLength(5);
    expect(s.waccs[2]).toBeCloseTo(10);
    expect(s.growths[2]).toBeCloseTo(2);
    expect(s.prices[2][2]).toBeCloseTo(dcfValuation(inputs).price, 6);
  });

  test('a higher discount rate is a lower price and a higher growth rate is a higher price', () => {
    const s = dcfSensitivity(inputs);
    expect(s.prices[0][2]).toBeGreaterThan(s.prices[4][2]);
    expect(s.prices[2][4]).toBeGreaterThan(s.prices[2][0]);
  });

  test('a cell where growth reaches the discount rate is null, not a made-up number', () => {
    const s = dcfSensitivity({ ...inputs, wacc: 2.5, termGrowth: 2 });
    expect(s.prices[0][4]).toBeNull(); // wacc 1.5, growth 3
    expect(s.prices[2][2]).not.toBeNull();
  });

  test('when the base case itself cannot be valued every cell is checked on its own', () => {
    const s = dcfSensitivity({ ...inputs, wacc: 5, termGrowth: 20 });
    for (const row of s.prices) for (const p of row) expect(p).toBeNull();
  });
});

describe('the DCF never prints NaN or Infinity, whatever is typed', () => {
  const pick = (arr, i) => arr[i % arr.length];
  const extremes = [0, 1e-9, 0.5, 1, 7, 100, 1e6, 1e12, -1, -50, -99.999, -100, -1e6];

  test('every combination of extreme assumptions yields finite numbers or an explicit reason', () => {
    let checked = 0;
    for (let i = 0; i < 400; i++) {
      const a = {
        revGrowth: pick(extremes, i * 3 + 1), ebitdaMargin: pick(extremes, i * 5 + 2), daaPct: pick(extremes, i * 7 + 3),
        capexPct: pick(extremes, i * 11 + 4), nwcPct: pick(extremes, i * 13 + 5), taxRate: pick(extremes, i * 17 + 6),
        grossMargin: pick(extremes, i), netMargin: pick(extremes, i + 1),
      };
      const w = computeWacc({
        riskFree: pick(extremes, i * 2), beta: pick(extremes, i * 3), erp: pick(extremes, i * 5), preTaxDebt: pick(extremes, i * 7),
        taxRate: a.taxRate, debtPct: pick(extremes, i * 11),
      });
      const rows = projectOperating(pick([0, 1e3, 1e9, 4.8e11, -5e8], i), a, 5);
      const v = dcfValuation({ fcffs: rows.map((r) => r.fcff), wacc: w.wacc, termGrowth: pick(extremes, i * 13), netDebt: pick([0, 1e9, -1e9, 1e14], i), shares: pick([1, 1e6, 1.5e10, 0], i) });
      expect(typeof v.valid).toBe('boolean');
      if (v.valid) {
        for (const key of ['pvFcf', 'terminalValue', 'pvTerminal', 'ev', 'equityValue', 'price']) expect(Number.isFinite(v[key])).toBe(true);
      } else {
        expect(typeof v.reason).toBe('string');
        expect(v.price).toBeNull();
      }
      checked += 1;
    }
    expect(checked).toBe(400);
  });
});

describe('projectEps', () => {
  const inputs = { baseRevenue: 1000, baseShares: 100, revGrowth: 10, ebitMargin: 20, taxRate: 25, shareGrowth: -2, targetPE: 15, interestExpense: -20 };

  test('EBIT less interest, taxed, divided by a shrinking share count, times the target P/E', () => {
    const [y1, y2] = projectEps(inputs, 2);
    expect(y1.rev).toBeCloseTo(1100);
    expect(y1.ebit).toBeCloseTo(220);
    expect(y1.interest).toBeCloseTo(20);
    expect(y1.pretax).toBeCloseTo(200);
    expect(y1.ni).toBeCloseTo(150);
    expect(y1.shares).toBeCloseTo(98);
    expect(y1.eps).toBeCloseTo(1.5306, 3);
    expect(y1.impliedPrice).toBeCloseTo(22.959, 2);
    expect(y1.reason).toBeNull();
    expect(y2.shares).toBeCloseTo(96.04);
  });

  test('a loss has no price at a P/E multiple, and the reason says so, and the loss keeps its sign', () => {
    const [y1] = projectEps({ ...inputs, ebitMargin: 1 }, 1);
    expect(y1.ni).toBeLessThan(0);
    expect(y1.eps).toBeLessThan(0);
    expect(y1.impliedPrice).toBeNull();
    expect(y1.reason).toBe('negative-eps');
  });

  test('a loss gets no tax credit (net income equals the pre-tax loss)', () => {
    const [y1] = projectEps({ ...inputs, ebitMargin: 1 }, 1);
    expect(y1.ni).toBeCloseTo(y1.pretax);
  });

  test('a target P/E of zero or less gives no price', () => {
    for (const targetPE of [0, -5, null]) {
      const [y1] = projectEps({ ...inputs, targetPE }, 1);
      expect(y1.impliedPrice).toBeNull();
      expect(y1.reason).toBe('no-multiple');
    }
  });

  test('no share count gives no EPS rather than a division by zero', () => {
    for (const baseShares of [0, null, undefined, NaN]) {
      const [y1] = projectEps({ ...inputs, baseShares }, 1);
      expect(y1.eps).toBeNull();
      expect(y1.impliedPrice).toBeNull();
      expect(y1.reason).toBe('no-shares');
    }
  });

  test('shrinking shares by 100% or more leaves no shares, not a negative count', () => {
    const [y1] = projectEps({ ...inputs, shareGrowth: -150 }, 1);
    expect(y1.shares).toBe(0);
    expect(y1.eps).toBeNull();
  });

  test('every row is finite or null for extreme inputs', () => {
    const extremes = [0, 1e-9, 1, 50, 1e6, -1, -50, -100, -1e6];
    for (let i = 0; i < 200; i++) {
      const pick = (k) => extremes[(i * k + k) % extremes.length];
      const rows = projectEps({ baseRevenue: pick(3) * 1e9, baseShares: Math.abs(pick(5)) * 1e6, revGrowth: pick(7), ebitMargin: pick(11), taxRate: pick(13), shareGrowth: pick(17), targetPE: pick(19), interestExpense: pick(23) * 1e8 }, 5);
      for (const r of rows) for (const [k, v] of Object.entries(r)) if (k !== 'reason') expect(v === null || Number.isFinite(v)).toBe(true);
    }
  });
});

describe('upsidePct', () => {
  test('percent from the current price to the implied price', () => {
    expect(upsidePct(120, 100)).toBeCloseTo(20);
    expect(upsidePct(80, 100)).toBeCloseTo(-20);
  });

  test('no current price, or no implied price, is null (not a made-up 0%)', () => {
    for (const [implied, current] of [[120, 0], [120, null], [120, -5], [null, 100], [NaN, 100], [120, NaN]]) expect(upsidePct(implied, current)).toBeNull();
  });

  test('a negative implied price is a loss of more than 100%', () => {
    expect(upsidePct(-50, 100)).toBeCloseTo(-150);
  });
});

describe('median', () => {
  test('middle value, or the mean of the middle two', () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
  });

  test('ignores values that are not finite numbers, and is null when none are left', () => {
    expect(median([1, null, NaN, undefined, Infinity, 3])).toBe(2);
    expect(median([])).toBeNull();
    expect(median([null, NaN])).toBeNull();
    expect(median(null)).toBeNull();
  });
});

describe('cleanPeers', () => {
  test('drops the subject company, repeats and rows with no symbol, whatever the case', () => {
    const rows = [{ symbol: 'amzn' }, { symbol: 'AAPL' }, { symbol: 'AMZN' }, null, { name: 'x' }, { symbol: 'MSFT' }, { symbol: 'msft' }];
    expect(cleanPeers('aapl', rows).map((r) => r.symbol.toUpperCase())).toEqual(['AMZN', 'MSFT']);
  });

  test('a non-array is no peers', () => {
    expect(cleanPeers('AAPL', null)).toEqual([]);
    expect(cleanPeers('AAPL', { error: 'x' })).toEqual([]);
  });
});

describe('compsMedians', () => {
  const peers = [
    { price: 100, marketCap: 1e12, pe: 10, priceToBook: 2 },
    { price: 200, marketCap: 3e12, pe: -5, priceToBook: -1 },
    { price: 300, marketCap: 2e12, pe: 30, priceToBook: 4 },
    { price: 400, marketCap: null, pe: null, priceToBook: null },
  ];

  test('medians of price and market cap use every peer that has a figure', () => {
    const m = compsMedians(peers);
    expect(m.price).toBe(250);
    expect(m.marketCap).toBe(2e12);
  });

  test('P/E and P/B medians leave out negative and missing multiples (a loss-maker has no meaningful P/E)', () => {
    const m = compsMedians(peers);
    expect(m.pe).toBe(20);
    expect(m.priceToBook).toBe(3);
  });

  test('no peers give null medians', () => {
    expect(compsMedians([])).toEqual({ price: null, marketCap: null, pe: null, priceToBook: null });
  });
});

describe('impliedPriceFromMultiple', () => {
  test('a per-share figure times a multiple', () => {
    expect(impliedPriceFromMultiple(5, 20)).toBe(100);
  });

  test('a zero or negative figure or multiple has no meaningful price', () => {
    for (const [metric, mult] of [[0, 20], [-2, 20], [5, 0], [5, -3], [null, 20], [5, null], [NaN, 5]]) expect(impliedPriceFromMultiple(metric, mult)).toBeNull();
  });
});
