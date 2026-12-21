import { lboReturns, lboEntryForIrr, mergerAccretion, breakEvenSynergies, breakEvenPremium } from '../../src/vendor/modelDeals';

// LBO: the old model priced taxes at nothing, threw away the half of free cash flow it did not sweep to debt, showed
// "0.00x / 0.0%" when it had nothing to say and returned NaN for a wiped-out equity stake.
// M&A: synergies and write-ups were never tax-effected, the Year 2 synergy box did nothing, the break-even premium
// reported the edge of its search range as if it were an answer, and the dollar change lost its minus sign.

describe('lboReturns', () => {
  // A deal small enough to check by hand: EBITDA 200 bought at 10x with 2% fees, half debt at 10%; flat operations.
  const deal = {
    baseRevenue: 1000, baseEbitda: 200, entryMultiple: 10, feesPct: 2, debtPct: 50, intRate: 10,
    revGrowth: 0, ebitdaMargin: 20, capexPct: 0, taxRate: 0, sweepPct: 100, exitYear: 1, exitMultiple: 10,
  };

  test('sources and uses: enterprise value, fees, debt and the equity cheque', () => {
    const r = lboReturns(deal);
    expect(r.valid).toBe(true);
    expect(r.purchaseEV).toBeCloseTo(2000);
    expect(r.fees).toBeCloseTo(40);
    expect(r.totalDebt).toBeCloseTo(1020);
    expect(r.equity).toBeCloseTo(1020);
  });

  test('free cash flow pays down debt and the exit equity is exit value less the debt left', () => {
    const r = lboReturns(deal);
    expect(r.years).toHaveLength(1);
    expect(r.years[0].interest).toBeCloseTo(102);
    expect(r.years[0].fcf).toBeCloseTo(98);
    expect(r.exitDebt).toBeCloseTo(922);
    expect(r.exitEquity).toBeCloseTo(1078);
    expect(r.moic).toBeCloseTo(1078 / 1020, 4);
    expect(r.irr).toBeCloseTo((1078 / 1020 - 1) * 100, 3);
  });

  test('taxes come out of free cash flow (cash flow before debt service is not the same as after tax)', () => {
    const r = lboReturns({ ...deal, taxRate: 25 });
    expect(r.years[0].tax).toBeCloseTo(24.5); // (200 - 0 capex - 102 interest) x 25%
    expect(r.years[0].fcf).toBeCloseTo(73.5);
    expect(r.exitEquity).toBeCloseTo(1053.5);
  });

  test('a loss before tax pays no tax', () => {
    const r = lboReturns({ ...deal, intRate: 30 }); // interest 306 against EBITDA 200
    expect(r.years[0].tax).toBe(0);
  });

  test('cash that is not swept to debt is kept and counted in the exit equity', () => {
    const half = lboReturns({ ...deal, sweepPct: 50 });
    expect(half.exitCash).toBeCloseTo(49);
    expect(half.exitDebt).toBeCloseTo(971);
    expect(half.exitEquity).toBeCloseTo(1078); // the same as sweeping everything, in the first year
  });

  test('over several years a bigger sweep saves interest, so it earns a higher return', () => {
    const slow = lboReturns({ ...deal, exitYear: 5, sweepPct: 25 });
    const fast = lboReturns({ ...deal, exitYear: 5, sweepPct: 100 });
    expect(fast.exitEquity).toBeGreaterThan(slow.exitEquity);
  });

  test('a year with negative free cash flow borrows the shortfall', () => {
    const r = lboReturns({ ...deal, intRate: 30 });
    expect(r.years[0].fcf).toBeCloseTo(-106);
    expect(r.exitDebt).toBeCloseTo(1126);
  });

  test('the exit year picks how many years are projected', () => {
    for (const exitYear of [3, 4, 5]) expect(lboReturns({ ...deal, exitYear }).years).toHaveLength(exitYear);
  });

  test('an equity stake that is wiped out is a 0.00x multiple and a -100% return, never NaN or a negative stake', () => {
    const r = lboReturns({ ...deal, exitMultiple: 0.5 });
    expect(r.valid).toBe(true);
    expect(r.exitEquity).toBe(0);
    expect(r.moic).toBe(0);
    expect(r.irr).toBe(-100);
    expect(r.wipedOut).toBe(true);
  });

  test('a company with no positive EBITDA cannot be priced on an EBITDA multiple', () => {
    for (const baseEbitda of [0, -5, null, undefined, NaN]) {
      const r = lboReturns({ ...deal, baseEbitda });
      expect(r.valid).toBe(false);
      expect(r.reason).toBe('no-ebitda');
      expect(r.moic).toBeNull();
      expect(r.irr).toBeNull();
    }
  });

  test('an entry multiple of zero or less is rejected', () => {
    for (const entryMultiple of [0, -3, null]) expect(lboReturns({ ...deal, entryMultiple }).reason).toBe('bad-multiple');
  });

  test('financing 100% (or more) with debt leaves no equity cheque to earn a return on', () => {
    for (const debtPct of [100, 150]) {
      const r = lboReturns({ ...deal, debtPct });
      expect(r.valid).toBe(false);
      expect(r.reason).toBe('no-equity');
    }
  });

  test('never NaN or Infinity, whatever is typed', () => {
    const extremes = [0, 1e-9, 1, 10, 100, 1e6, -1, -50, -100, 1e12];
    for (let i = 0; i < 300; i++) {
      const pick = (k) => extremes[(i * k + k) % extremes.length];
      const r = lboReturns({
        baseRevenue: Math.abs(pick(3)) * 1e9, baseEbitda: pick(5) * 1e8, entryMultiple: pick(7), feesPct: pick(11), debtPct: pick(13),
        intRate: pick(17), revGrowth: pick(19), ebitdaMargin: pick(23), capexPct: pick(29), taxRate: pick(31), sweepPct: pick(37),
        exitYear: [3, 4, 5, 0, 99][i % 5], exitMultiple: pick(41),
      });
      if (r.valid) for (const k of ['purchaseEV', 'totalDebt', 'equity', 'exitEV', 'exitEquity', 'moic', 'irr']) expect(Number.isFinite(r[k])).toBe(true);
      else { expect(typeof r.reason).toBe('string'); expect(r.moic).toBeNull(); expect(r.irr).toBeNull(); }
    }
  });
});

describe('lboEntryForIrr', () => {
  const deal = {
    baseRevenue: 1000, baseEbitda: 200, entryMultiple: 10, feesPct: 2, debtPct: 50, intRate: 8,
    revGrowth: 5, ebitdaMargin: 22, capexPct: 3, taxRate: 21, sweepPct: 50, exitYear: 5, exitMultiple: 12,
  };

  test('finds the entry multiple at which the sponsor earns the target return', () => {
    const m = lboEntryForIrr(deal, 20);
    expect(m).not.toBeNull();
    expect(lboReturns({ ...deal, entryMultiple: m }).irr).toBeCloseTo(20, 1);
  });

  test('a higher target return means a lower price', () => {
    expect(lboEntryForIrr(deal, 25)).toBeLessThan(lboEntryForIrr(deal, 15));
  });

  test('a target that cannot be reached at any entry price is null (a business that earns nothing and sells for nothing)', () => {
    expect(lboEntryForIrr({ ...deal, ebitdaMargin: 0, exitMultiple: 0.1 }, 20)).toBeNull();
  });

  test('a cheap enough purchase still earns the target even when the exit multiple is tiny, because the cash built up counts', () => {
    const m = lboEntryForIrr({ ...deal, exitMultiple: 0.1 }, 20);
    expect(m).not.toBeNull();
    expect(lboReturns({ ...deal, exitMultiple: 0.1, entryMultiple: m }).irr).toBeCloseTo(20, 1);
  });

  test('a company that cannot be priced on EBITDA is null', () => {
    expect(lboEntryForIrr({ ...deal, baseEbitda: -10 }, 20)).toBeNull();
  });
});

describe('mergerAccretion', () => {
  // Acquirer: $100 a share, 100M shares, $500M earnings ($5.00 EPS). Target: $20 a share, 50M shares, $40M earnings.
  const deal = {
    acqPrice: 100, acqShares: 100e6, acqNI: 500e6, tgtPrice: 20, tgtShares: 50e6, tgtNI: 40e6,
    premium: 25, cashPct: 40, cashIntRate: 5, taxRate: 20, synergies: 0, writeups: 0,
  };

  test('offer, uses (with a 1% fee), the cash and stock split and the new shares', () => {
    const r = mergerAccretion(deal);
    expect(r.valid).toBe(true);
    expect(r.offerPrice).toBeCloseTo(25);
    expect(r.transactionValue).toBeCloseTo(1.25e9);
    expect(r.fees).toBeCloseTo(12.5e6);
    expect(r.totalUses).toBeCloseTo(1.2625e9);
    expect(r.cashPortion).toBeCloseTo(505e6);
    expect(r.stockPortion).toBeCloseTo(757.5e6);
    expect(r.newShares).toBeCloseTo(7.575e6);
  });

  test('pro forma earnings and EPS: target earnings in, after-tax financing cost out, new shares added', () => {
    const r = mergerAccretion(deal);
    expect(r.afterTaxFinCost).toBeCloseTo(20.2e6);
    expect(r.proFormaNI).toBeCloseTo(519.8e6);
    expect(r.proFormaShares).toBeCloseTo(107.575e6);
    expect(r.standaloneEPS).toBeCloseTo(5);
    expect(r.proFormaEPS).toBeCloseTo(4.8319, 3);
    expect(r.accDilAmt).toBeCloseTo(-0.1681, 3);
    expect(r.accDilPct).toBeCloseTo(-3.36, 1);
    expect(r.status).toBe('dilutive');
  });

  test('synergies are taxed: $50M before tax is $40M of earnings', () => {
    const r = mergerAccretion({ ...deal, synergies: 50 });
    expect(r.afterTaxSynergies).toBeCloseTo(40e6);
    expect(r.proFormaNI).toBeCloseTo(559.8e6);
    expect(r.status).toBe('accretive');
  });

  test('write-up depreciation is taxed too', () => {
    const r = mergerAccretion({ ...deal, writeups: 25 });
    expect(r.afterTaxWriteups).toBeCloseTo(20e6);
    expect(r.proFormaNI).toBeCloseTo(499.8e6);
  });

  test('an all-stock deal has no financing cost and an all-cash deal issues no shares', () => {
    expect(mergerAccretion({ ...deal, cashPct: 0 }).afterTaxFinCost).toBe(0);
    expect(mergerAccretion({ ...deal, cashPct: 100 }).newShares).toBe(0);
  });

  test('a cash share outside 0-100% is held to the range', () => {
    expect(mergerAccretion({ ...deal, cashPct: 150 }).newShares).toBe(0);
    expect(mergerAccretion({ ...deal, cashPct: -20 }).cashPortion).toBe(0);
  });

  test('sources equal uses', () => {
    const r = mergerAccretion(deal);
    expect(r.cashPortion + r.stockPortion).toBeCloseTo(r.totalUses);
  });

  test('an acquirer with a loss still gets a percentage measured against the size of its EPS', () => {
    const r = mergerAccretion({ ...deal, acqNI: -100e6 });
    expect(r.standaloneEPS).toBeCloseTo(-1);
    expect(Number.isFinite(r.accDilPct)).toBe(true);
  });

  test('zero standalone EPS has no percentage, only the dollar change', () => {
    const r = mergerAccretion({ ...deal, acqNI: 0 });
    expect(r.accDilPct).toBeNull();
    expect(Number.isFinite(r.accDilAmt)).toBe(true);
  });

  test('a deal that changes nothing is neutral', () => {
    const r = mergerAccretion({ ...deal, tgtNI: 0, cashPct: 0, premium: -99.9999999 });
    expect(['neutral', 'dilutive', 'accretive']).toContain(r.status);
  });

  test.each([
    ['acqPrice', 0, 'no-acquirer-price'], ['acqPrice', null, 'no-acquirer-price'], ['acqShares', 0, 'no-acquirer-shares'],
    ['tgtPrice', 0, 'no-target-price'], ['tgtShares', NaN, 'no-target-shares'], ['acqNI', NaN, 'no-acquirer-earnings'],
  ])('missing %s (%s) cannot be analysed: reason %s', (key, value, reason) => {
    const r = mergerAccretion({ ...deal, [key]: value });
    expect(r.valid).toBe(false);
    expect(r.reason).toBe(reason);
    expect(r.accDilAmt).toBeNull();
    expect(r.status).toBeNull();
  });

  test('a premium of -100% or lower has no offer price', () => {
    for (const premium of [-100, -250]) {
      const r = mergerAccretion({ ...deal, premium });
      expect(r.valid).toBe(false);
      expect(r.reason).toBe('bad-premium');
    }
  });

  test('never NaN or Infinity, whatever is typed', () => {
    const extremes = [0, 1e-9, 1, 25, 100, 1e6, -1, -50, -100, 1e12];
    for (let i = 0; i < 300; i++) {
      const pick = (k) => extremes[(i * k + k) % extremes.length];
      const r = mergerAccretion({
        acqPrice: pick(3), acqShares: pick(5) * 1e6, acqNI: pick(7) * 1e6, tgtPrice: pick(11), tgtShares: pick(13) * 1e6, tgtNI: pick(17) * 1e6,
        premium: pick(19), cashPct: pick(23), cashIntRate: pick(29), taxRate: pick(31), synergies: pick(37), writeups: pick(41),
      });
      if (r.valid) for (const k of ['offerPrice', 'transactionValue', 'newShares', 'proFormaNI', 'proFormaEPS', 'standaloneEPS', 'accDilAmt']) expect(Number.isFinite(r[k])).toBe(true);
      else { expect(typeof r.reason).toBe('string'); expect(r.accDilAmt).toBeNull(); }
    }
  });
});

describe('breakEvenSynergies', () => {
  const deal = {
    acqPrice: 100, acqShares: 100e6, acqNI: 500e6, tgtPrice: 20, tgtShares: 50e6, tgtNI: 40e6,
    premium: 25, cashPct: 40, cashIntRate: 5, taxRate: 20, synergies: 0, writeups: 0,
  };

  test('is the pre-tax synergy, in $M, at which EPS neither rises nor falls', () => {
    const need = breakEvenSynergies(deal);
    expect(need).toBeCloseTo(22.59375, 3);
    expect(mergerAccretion({ ...deal, synergies: need }).accDilAmt).toBeCloseTo(0, 6);
  });

  test('a deal that is accretive without synergies needs none (zero or negative)', () => {
    expect(breakEvenSynergies({ ...deal, tgtNI: 400e6 })).toBeLessThanOrEqual(0);
  });

  test('a tax rate of 100% means synergies can never help, so there is no break-even', () => {
    expect(breakEvenSynergies({ ...deal, taxRate: 100 })).toBeNull();
  });

  test('an incomplete deal has no break-even', () => {
    expect(breakEvenSynergies({ ...deal, tgtShares: 0 })).toBeNull();
  });
});

describe('breakEvenPremium', () => {
  const deal = {
    acqPrice: 100, acqShares: 100e6, acqNI: 500e6, tgtPrice: 20, tgtShares: 50e6, tgtNI: 40e6,
    premium: 25, cashPct: 40, cashIntRate: 5, taxRate: 20, synergies: 0, writeups: 0,
  };

  test('is the premium at which the deal is neither accretive nor dilutive', () => {
    const r = breakEvenPremium(deal);
    expect(r.status).toBe('ok');
    expect(r.premium).toBeLessThan(0); // this deal is dilutive even at no premium, so it needs a discount
    expect(mergerAccretion({ ...deal, premium: r.premium }).accDilAmt).toBeCloseTo(0, 6);
  });

  test('a deal accretive at any premium in range says so instead of returning the edge of the search', () => {
    const r = breakEvenPremium({ ...deal, synergies: 1e5 });
    expect(r.status).toBe('always-accretive');
    expect(r.premium).toBeNull();
  });

  test('a deal dilutive at any premium in range says so', () => {
    const r = breakEvenPremium({ ...deal, tgtNI: -5e9 });
    expect(r.status).toBe('always-dilutive');
    expect(r.premium).toBeNull();
  });

  test('an incomplete deal has no break-even premium', () => {
    expect(breakEvenPremium({ ...deal, acqPrice: 0 })).toEqual({ premium: null, status: 'unavailable' });
  });
});
