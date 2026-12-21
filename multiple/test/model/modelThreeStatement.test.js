import { openingBalanceSheet, threeStatementDefaults, projectThreeStatements } from '../../src/vendor/modelThreeStatement';

// Baseline defect (real AAPL data, unmodified build): the 3-Statement balance check failed on every projected year
// (x $49.98B, x $33.17B, x $15.02B) because "other" lines and several level inputs never flowed through the cash flow
// statement, and the default S&M line was invented (5% of revenue) for a company that reports none.
// These tests pin the roll-forward: every balance sheet change is paid for by a cash flow line, so it balances by construction.

// Apple's last reported year (raw dollars, as the API returns them).
const AAPL = {
  income: {
    revenue: 478834e6, costOfRevenue: 245232e6, grossProfit: 233602e6, researchAndDevelopmentExpenses: 45765e6, sellingAndMarketingExpenses: null,
    generalAndAdministrativeExpenses: 29774e6, operatingExpenses: 75539e6, ebit: 158063e6, interestIncome: null, interestExpense: null,
    totalOtherIncomeExpensesNet: 1174e6, incomeBeforeTax: 159237e6, incomeTaxExpense: 27062e6, netIncome: 132175e6, weightedAverageShsOutDil: null,
  },
  cash: {
    depreciationAndAmortization: 13423e6, stockBasedCompensation: 13789e6, capitalExpenditure: -9041e6, acquisitionsNet: null, otherInvestingActivites: -2389e6,
  },
  bs: {
    cashAndCashEquivalents: 36305e6, netReceivables: 83713e6, inventory: 14541e6, otherCurrentAssets: 18881e6, totalCurrentAssets: 173857e6,
    propertyPlantEquipmentNet: 52084e6, goodwillAndIntangibleAssets: 20278e6, goodwill: null, otherNonCurrentAssets: 57737e6, totalAssets: 404548e6,
    accountPayables: 82252e6, shortTermDebt: 11903e6, otherCurrentLiabilities: 53843e6, totalCurrentLiabilities: 169915e6, longTermDebt: 68208e6,
    deferredTaxLiabilitiesNonCurrent: null, otherNonCurrentLiabilities: 54332e6, totalLiabilities: 292455e6, commonStock: 104815e6,
    additionalPaidInCapital: null, retainedEarnings: 13700e6, treasuryStock: null, totalStockholdersEquity: 112093e6,
  },
};

// A company small enough to check by hand.
const TINY_BS = {
  cashAndCashEquivalents: 100, netReceivables: 100, inventory: 0, totalCurrentAssets: 200, propertyPlantEquipmentNet: 200,
  goodwillAndIntangibleAssets: 0, totalAssets: 400, accountPayables: 50, shortTermDebt: 0, totalCurrentLiabilities: 50,
  longTermDebt: 100, totalLiabilities: 150, commonStock: 100, retainedEarnings: 150, totalStockholdersEquity: 250,
};
const TINY = {
  lastRevenue: 1000, opening: openingBalanceSheet(TINY_BS),
  a: {
    revGrowth: 10, cogsPct: 50, rdPct: 10, smPct: 0, gaPct: 10, otherOpexPct: 0, intIncome: 0, intExpense: 10, otherIncome: 0, taxRate: 25,
    sharesOut: 100, dps: 1, arDays: 36.5, invDays: 0, apDays: 36.5, otherCAPct: 0, otherCLPct: 0, otherNonCAGrowth: 0, otherNonCLGrowth: 0,
    daaPct: 5, sbcPct: 0, capexPct: 6, acquisitions: 0, otherInvesting: 0, debtIssuance: 50, shareRepurchases: 0, otherFinancing: 0,
  },
};

const balanceGap = (b) => b.totalAssets - (b.totalLiabilities + b.totalEquity);

describe('openingBalanceSheet', () => {
  test('rebuilds the reported totals from named lines plus "other" residuals, so the opening balance sheet balances', () => {
    const o = openingBalanceSheet(AAPL.bs);
    expect(o.hasData).toBe(true);
    expect(o.cash).toBe(36305e6);
    expect(o.otherCA).toBeCloseTo(39298e6, -3); // total current assets less cash, receivables and inventory (includes short-term investments)
    expect(o.otherNonCA).toBeCloseTo(158329e6, -3);
    expect(o.otherCL).toBeCloseTo(75760e6, -3);
    expect(o.otherNonCL).toBeCloseTo(54332e6, -3);
    expect(o.otherEquity).toBeCloseTo(-6422e6, -3);
    expect(o.totalAssets).toBeCloseTo(404548e6, -3);
    expect(o.totalLiabilities).toBeCloseTo(292455e6, -3);
    expect(o.totalEquity).toBeCloseTo(112093e6, -3);
    expect(Math.abs(balanceGap(o))).toBeLessThan(1);
    expect(o.openingDiff).toBeCloseTo(0, 0);
  });

  test('reported totals that do not add up are absorbed so the opening sheet still balances, and the gap is reported', () => {
    const o = openingBalanceSheet({ ...AAPL.bs, totalLiabilities: 292455e6 - 5e9 });
    expect(Math.abs(balanceGap(o))).toBeLessThan(1);
    expect(o.openingDiff).toBeCloseTo(5e9, -3);
  });

  test('total liabilities missing is derived from total assets less equity', () => {
    const o = openingBalanceSheet({ ...AAPL.bs, totalLiabilities: null });
    expect(o.totalLiabilities).toBeCloseTo(292455e6, -3);
    expect(Math.abs(balanceGap(o))).toBeLessThan(1);
  });

  test('no balance sheet at all is an all-zero opening sheet that says it has no data', () => {
    for (const bs of [null, undefined, {}]) {
      const o = openingBalanceSheet(bs);
      expect(o.hasData).toBe(false);
      expect(o.totalAssets).toBe(0);
      expect(balanceGap(o)).toBe(0);
    }
  });

  test('a negative residual (a reported line larger than its subtotal) is kept, not hidden', () => {
    const o = openingBalanceSheet({ ...TINY_BS, totalCurrentAssets: 150, totalAssets: 350, totalLiabilities: 100 });
    expect(o.otherCA).toBe(-50);
    expect(Math.abs(balanceGap(o))).toBeLessThan(1e-6);
  });
});

describe('threeStatementDefaults', () => {
  test('anchors each driver to the last reported year, and a line the company does not report defaults to 0, not an invented number', () => {
    const d = threeStatementDefaults({ income: [AAPL.income], cashFlow: [AAPL.cash], balanceSheet: [AAPL.bs], quote: { price: 332.67, marketCap: 4.8e12 } });
    expect(d.cogsPct).toBeCloseTo(51.21, 1);
    expect(d.rdPct).toBeCloseTo(9.56, 1);
    expect(d.smPct).toBe(0); // AAPL reports no S&M line; the old default invented 5%
    expect(d.gaPct).toBeCloseTo(6.22, 1);
    expect(d.otherOpexPct).toBeCloseTo(0, 2);
    expect(d.daaPct).toBeCloseTo(2.8, 1);
    expect(d.sbcPct).toBeCloseTo(2.88, 1);
    expect(d.capexPct).toBeCloseTo(1.89, 1);
    expect(d.arDays).toBeCloseTo(63.8, 0);
    expect(d.apDays).toBeCloseTo(122.4, 0);
    expect(d.otherNonCAGrowth).toBe(0);
    expect(d.otherNonCLGrowth).toBe(0);
  });

  test('the tax rate is the last effective rate when it is plausible, otherwise 21%', () => {
    const base = { income: [AAPL.income], cashFlow: [AAPL.cash], balanceSheet: [AAPL.bs] };
    expect(threeStatementDefaults(base).taxRate).toBeCloseTo(16.99, 1);
    expect(threeStatementDefaults({ ...base, income: [{ ...AAPL.income, incomeTaxExpense: -5e9 }] }).taxRate).toBe(21);
    expect(threeStatementDefaults({ ...base, income: [{ ...AAPL.income, incomeBeforeTax: -1e9 }] }).taxRate).toBe(21);
    expect(threeStatementDefaults({ ...base, income: [{ ...AAPL.income, incomeTaxExpense: 150e9 }] }).taxRate).toBe(21);
  });

  test('diluted shares come from the filing, else market cap over price, else unknown (null), never an invented 1 billion', () => {
    const base = { income: [AAPL.income], cashFlow: [AAPL.cash], balanceSheet: [AAPL.bs] };
    expect(threeStatementDefaults({ ...base, income: [{ ...AAPL.income, weightedAverageShsOutDil: 15e9 }] }).sharesOut).toBe(15e9);
    expect(threeStatementDefaults({ ...base, quote: { price: 100, marketCap: 1e12 } }).sharesOut).toBeCloseTo(10e9);
    expect(threeStatementDefaults(base).sharesOut).toBeNull();
    expect(threeStatementDefaults({ ...base, quote: { price: 0, marketCap: 1e12 } }).sharesOut).toBeNull();
  });

  test('no statements at all is a set of zero drivers, not NaN', () => {
    const d = threeStatementDefaults({ income: [], cashFlow: [], balanceSheet: [] });
    for (const [k, v] of Object.entries(d)) if (k !== 'sharesOut') expect(Number.isFinite(v)).toBe(true);
    expect(d.sharesOut).toBeNull();
  });
});

describe('projectThreeStatements - a company small enough to check by hand', () => {
  const out = projectThreeStatements({ ...TINY, years: 1 });
  const [is] = out.is;
  const [cf] = out.cf;
  const [bs] = out.bs;

  test('income statement', () => {
    expect(is.rev).toBeCloseTo(1100);
    expect(is.cogs).toBeCloseTo(550);
    expect(is.ebit).toBeCloseTo(330);
    expect(is.pretax).toBeCloseTo(320);
    expect(is.tax).toBeCloseTo(80);
    expect(is.ni).toBeCloseTo(240);
    expect(is.eps).toBeCloseTo(2.4);
    expect(is.divPaid).toBeCloseTo(100);
  });

  test('cash flow statement', () => {
    expect(cf.chgAR).toBeCloseTo(-10);
    expect(cf.chgAP).toBeCloseTo(5);
    expect(cf.daa).toBeCloseTo(55);
    expect(cf.cfo).toBeCloseTo(290);
    expect(cf.capex).toBeCloseTo(-66);
    expect(cf.cfi).toBeCloseTo(-66);
    expect(cf.divPaid).toBeCloseTo(-100);
    expect(cf.cff).toBeCloseTo(-50);
    expect(cf.netChange).toBeCloseTo(174);
    expect(cf.beginCash).toBeCloseTo(100);
    expect(cf.endCash).toBeCloseTo(274);
  });

  test('balance sheet', () => {
    expect(bs.cash).toBeCloseTo(274);
    expect(bs.ar).toBeCloseTo(110);
    expect(bs.totalCA).toBeCloseTo(384);
    expect(bs.ppeNet).toBeCloseTo(211);
    expect(bs.totalAssets).toBeCloseTo(595);
    expect(bs.ap).toBeCloseTo(55);
    expect(bs.longTermDebt).toBeCloseTo(150);
    expect(bs.totalLiabilities).toBeCloseTo(205);
    expect(bs.re).toBeCloseTo(290);
    expect(bs.totalEquity).toBeCloseTo(390);
    expect(bs.totalLE).toBeCloseTo(595);
    expect(bs.balCheck).toBeCloseTo(0);
    expect(out.flags.balanced).toBe(true);
  });
});

describe('projectThreeStatements - where each flow lands on the balance sheet', () => {
  const run = (patch, years = 1, base = TINY) => projectThreeStatements({ ...base, a: { ...base.a, ...patch }, years });

  test('stock-based comp is added back in operations and credited to paid-in capital', () => {
    const out = run({ sbcPct: 2 });
    expect(out.cf[0].sbc).toBeCloseTo(22);
    expect(out.bs[0].commonStock).toBeCloseTo(100 + 22);
    expect(out.bs[0].balCheck).toBeCloseTo(0);
  });

  test('acquisitions are paid in cash and become intangibles', () => {
    const out = run({ acquisitions: -80 });
    expect(out.cf[0].acquisitions).toBe(-80);
    expect(out.bs[0].intangibles).toBeCloseTo(80);
    expect(out.bs[0].balCheck).toBeCloseTo(0);
  });

  test('a divestiture cannot sell more intangibles than there are', () => {
    const out = run({ acquisitions: 500 });
    expect(out.cf[0].acquisitions).toBe(0);
    expect(out.bs[0].intangibles).toBe(0);
    expect(out.bs[0].balCheck).toBeCloseTo(0);
  });

  test('other investing outflows build other non-current assets', () => {
    const out = run({ otherInvesting: -30 });
    expect(out.cf[0].otherInvesting).toBe(-30);
    expect(out.bs[0].otherNonCA).toBeCloseTo(30);
    expect(out.bs[0].balCheck).toBeCloseTo(0);
  });

  test('net debt issuance goes into long-term debt', () => {
    const out = run({ debtIssuance: 70 });
    expect(out.bs[0].longTermDebt).toBeCloseTo(170);
    expect(out.cf[0].debtIssuance).toBe(70);
  });

  test('repaying more debt than exists is capped at the debt there is, and the cash flow shows what was really repaid', () => {
    const out = run({ debtIssuance: -1000 });
    expect(out.cf[0].debtIssuance).toBeCloseTo(-100);
    expect(out.bs[0].longTermDebt).toBe(0);
    expect(out.bs[0].shortTermDebt).toBe(0);
    expect(out.flags.debtRepaymentCapped).toBe(true);
    expect(out.bs[0].balCheck).toBeCloseTo(0);
  });

  test('a repayment larger than long-term debt spills into short-term debt', () => {
    const base = { ...TINY, opening: openingBalanceSheet({ ...TINY_BS, shortTermDebt: 40, totalCurrentLiabilities: 90, totalLiabilities: 190, totalStockholdersEquity: 210, retainedEarnings: 110 }) };
    const out = projectThreeStatements({ ...base, a: { ...base.a, debtIssuance: -120 }, years: 1 });
    expect(out.bs[0].longTermDebt).toBe(0);
    expect(out.bs[0].shortTermDebt).toBeCloseTo(20);
    expect(out.bs[0].balCheck).toBeCloseTo(0);
  });

  test('share repurchases (entered negative) build treasury stock; an issuance (positive) goes to paid-in capital', () => {
    const buy = run({ shareRepurchases: -60 });
    expect(buy.bs[0].treasuryStock).toBeCloseTo(-60);
    expect(buy.bs[0].commonStock).toBeCloseTo(100);
    const sell = run({ shareRepurchases: 40 });
    expect(sell.bs[0].treasuryStock).toBe(0);
    expect(sell.bs[0].commonStock).toBeCloseTo(140);
    expect(buy.bs[0].balCheck).toBeCloseTo(0);
    expect(sell.bs[0].balCheck).toBeCloseTo(0);
  });

  test('other financing lands in other equity', () => {
    const out = run({ otherFinancing: -25 });
    expect(out.bs[0].otherEquity).toBeCloseTo(-25);
    expect(out.bs[0].balCheck).toBeCloseTo(0);
  });

  test('a change in other current assets and liabilities flows through operating cash flow', () => {
    const out = run({ otherCAPct: 5, otherCLPct: 2 }); // other CA 55, other CL 22 against zero opening
    expect(out.bs[0].otherCA).toBeCloseTo(55);
    expect(out.bs[0].otherCL).toBeCloseTo(22);
    expect(out.cf[0].chgOtherOperating).toBeCloseTo(22 - 55);
    expect(out.bs[0].balCheck).toBeCloseTo(0);
  });

  test('non-current "other" lines grow at their own rate and the change is an operating cash flow', () => {
    const base = { ...TINY, opening: openingBalanceSheet({ ...TINY_BS, totalAssets: 500, totalLiabilities: 150, totalStockholdersEquity: 350, retainedEarnings: 250 }) };
    const out = projectThreeStatements({ ...base, a: { ...base.a, otherNonCAGrowth: 10 }, years: 1 });
    expect(out.bs[0].otherNonCA).toBeCloseTo(100 * 1.1);
    expect(out.bs[0].balCheck).toBeCloseTo(0);
  });

  test('a loss pays no tax', () => {
    const out = run({ cogsPct: 95 });
    expect(out.is[0].pretax).toBeLessThan(0);
    expect(out.is[0].tax).toBe(0);
    expect(out.is[0].ni).toBeCloseTo(out.is[0].pretax);
  });

  test('other operating expenses reduce EBIT', () => {
    expect(run({ otherOpexPct: 3 }).is[0].ebit).toBeCloseTo(330 - 33);
  });

  test('with no share count there is no EPS and no dividend to pay', () => {
    const out = run({ sharesOut: null });
    expect(out.is[0].eps).toBeNull();
    expect(out.is[0].divPaid).toBe(0);
    expect(out.bs[0].balCheck).toBeCloseTo(0);
  });
});

describe('projectThreeStatements - warnings', () => {
  test('running out of cash is flagged, with the first year it happens', () => {
    const out = projectThreeStatements({ ...TINY, a: { ...TINY.a, acquisitions: -2000 }, years: 3 });
    expect(out.flags.negativeCash).toBe(true);
    expect(out.flags.firstNegativeCashYear).toBe(1);
    expect(out.bs[0].balCheck).toBeCloseTo(0); // still balances; the shortfall is the model's message, not a bug
  });

  test('PP&E driven below zero (depreciating more than it is built) is flagged', () => {
    const out = projectThreeStatements({ ...TINY, a: { ...TINY.a, daaPct: 60, capexPct: 1 }, years: 2 });
    expect(out.flags.negativePPE).toBe(true);
  });

  test('a healthy plan raises no flags', () => {
    const out = projectThreeStatements({ ...TINY, years: 3 });
    expect(out.flags).toMatchObject({ negativeCash: false, negativePPE: false, debtRepaymentCapped: false, balanced: true });
  });
});

describe('projectThreeStatements - the balance sheet balances whatever is typed', () => {
  // A small deterministic generator, so a failure can be reproduced.
  function rng(seed) {
    let s = seed;
    return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
  }
  const span = (r, lo, hi) => lo + (hi - lo) * r();

  test('300 random assumption sets on Apple\'s opening balance sheet', () => {
    const opening = openingBalanceSheet(AAPL.bs);
    const r = rng(7);
    for (let i = 0; i < 300; i++) {
      const a = {
        revGrowth: span(r, -60, 80), cogsPct: span(r, 0, 120), rdPct: span(r, 0, 40), smPct: span(r, 0, 30), gaPct: span(r, 0, 30), otherOpexPct: span(r, -5, 10),
        intIncome: span(r, 0, 5e9), intExpense: span(r, 0, 5e9), otherIncome: span(r, -3e9, 3e9), taxRate: span(r, -10, 110),
        sharesOut: r() < 0.2 ? null : span(r, 1e8, 2e10), dps: span(r, -1, 5), arDays: span(r, 0, 200), invDays: span(r, 0, 200), apDays: span(r, 0, 300),
        otherCAPct: span(r, -5, 40), otherCLPct: span(r, -5, 40), otherNonCAGrowth: span(r, -120, 60), otherNonCLGrowth: span(r, -120, 60),
        daaPct: span(r, -5, 40), sbcPct: span(r, -5, 20), capexPct: span(r, -5, 40), acquisitions: span(r, -5e11, 5e11), otherInvesting: span(r, -5e10, 5e10),
        debtIssuance: span(r, -2e11, 2e11), shareRepurchases: span(r, -2e11, 5e10), otherFinancing: span(r, -5e10, 5e10),
      };
      const out = projectThreeStatements({ lastRevenue: AAPL.income.revenue, opening, a, years: 3 });
      for (let y = 0; y < 3; y++) {
        const b = out.bs[y];
        expect(Math.abs(b.totalAssets - b.totalLE)).toBeLessThan(1e-6 * Math.max(1, b.totalAssets) + 1);
        expect(b.balCheck).toBeLessThan(1);
        expect(b.cash).toBeCloseTo(out.cf[y].endCash, 0);
        for (const v of Object.values({ ...out.is[y], ...out.cf[y], ...b })) if (v !== null) expect(Number.isFinite(v)).toBe(true);
      }
      expect(out.flags.balanced).toBe(true);
    }
  });

  test('and on a company with no balance sheet at all', () => {
    const r = rng(11);
    for (let i = 0; i < 100; i++) {
      const a = { ...TINY.a, revGrowth: span(r, -50, 50), cogsPct: span(r, 0, 100), capexPct: span(r, 0, 20), acquisitions: span(r, -1e3, 1e3), debtIssuance: span(r, -1e3, 1e3), shareRepurchases: span(r, -1e3, 1e3) };
      const out = projectThreeStatements({ lastRevenue: 1000, opening: openingBalanceSheet(null), a, years: 3 });
      expect(out.flags.balanced).toBe(true);
    }
  });

  test('revenue never goes negative, even for growth of -100% or worse', () => {
    const out = projectThreeStatements({ ...TINY, a: { ...TINY.a, revGrowth: -250 }, years: 3 });
    for (const row of out.is) expect(row.rev).toBe(0);
  });

  test('a missing last revenue projects zero revenue, not NaN', () => {
    for (const lastRevenue of [null, undefined, NaN, -5]) {
      const out = projectThreeStatements({ ...TINY, lastRevenue, years: 2 });
      expect(out.is[0].rev).toBe(0);
      expect(Number.isFinite(out.is[0].ni)).toBe(true);
    }
  });
});
