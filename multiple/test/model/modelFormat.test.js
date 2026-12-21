import { fmtB, fmtPS, fmtPct, fmtX, fmtUpside, fmtShares } from '../../src/vendor/modelFormat';

// The Models page showed a loss-maker's implied price as "$3,751.05" beside "-20486.1%": the per-share formatter threw the
// minus sign away. These pin the formatters the models share: signs survive, nothing prints NaN/Infinity, and an absurd
// magnitude reads "n/m" (not meaningful) instead of a 20-digit number that breaks the layout.

describe('fmtB (money, compact)', () => {
  test('missing or non-finite values are a dash', () => {
    for (const v of [null, undefined, NaN, Infinity, -Infinity, 'abc', '']) expect(fmtB(v)).toBe('—');
  });

  test('zero and small amounts', () => {
    expect(fmtB(0)).toBe('$0');
    expect(fmtB(5)).toBe('$5');
    expect(fmtB(0.4)).toBe('$0');
  });

  test('a negative small amount puts the sign before the dollar sign ("-$5", not "$-5")', () => {
    expect(fmtB(-5)).toBe('-$5');
    expect(fmtB(-1234)).toBe('-$1,234');
  });

  test('a value that rounds to zero is not shown as negative zero', () => {
    expect(fmtB(-0.4)).toBe('$0');
    expect(fmtB(-0)).toBe('$0');
  });

  test('thousands, millions, billions and trillions', () => {
    expect(fmtB(1234)).toBe('$1,234');
    expect(fmtB(2500000)).toBe('$2.5M');
    expect(fmtB(-2500000)).toBe('-$2.5M');
    expect(fmtB(3210000000)).toBe('$3.21B');
    expect(fmtB(4.2e12)).toBe('$4.20T');
    expect(fmtB(-4245740000000)).toBe('-$4.25T');
  });

  test('numeric strings are accepted', () => {
    expect(fmtB('1500')).toBe('$1,500');
  });

  test('a quadrillion or more is "n/m", not a number too long for the cell', () => {
    expect(fmtB(1e15)).toBe('n/m');
    expect(fmtB(-3e18)).toBe('n/m');
  });
});

describe('fmtPS (per share)', () => {
  test('two decimals with thousands separators', () => {
    expect(fmtPS(332.67)).toBe('$332.67');
    expect(fmtPS(1234.5)).toBe('$1,234.50');
    expect(fmtPS(0)).toBe('$0.00');
  });

  test('a negative price or EPS keeps its minus sign', () => {
    expect(fmtPS(-3.2)).toBe('-$3.20');
    expect(fmtPS(-3751.05)).toBe('-$3,751.05');
  });

  test('a value that rounds to zero is not negative zero', () => {
    expect(fmtPS(-0.001)).toBe('$0.00');
  });

  test('a positive sub-cent price keeps its significant digits, so a penny stock is not shown as $0.00', () => {
    expect(fmtPS(0.0042)).toBe('$0.0042');
    expect(fmtPS(0.0005)).toBe('$0.0005');
    expect(fmtPS(0.01)).toBe('$0.01');
  });

  test('missing values are a dash and absurd values are n/m', () => {
    expect(fmtPS(null)).toBe('—');
    expect(fmtPS(NaN)).toBe('—');
    expect(fmtPS(Infinity)).toBe('—');
    expect(fmtPS(5e9)).toBe('n/m');
    expect(fmtPS(-5e9)).toBe('n/m');
  });
});

describe('fmtPct and fmtX', () => {
  test('percent with the requested decimals and sign', () => {
    expect(fmtPct(12.345)).toBe('12.3%');
    expect(fmtPct(12.345, 2)).toBe('12.35%');
    expect(fmtPct(-4)).toBe('-4.0%');
    expect(fmtPct(0)).toBe('0.0%');
  });

  test('percent: missing, non-finite and absurd values', () => {
    expect(fmtPct(null)).toBe('—');
    expect(fmtPct(Infinity)).toBe('—');
    expect(fmtPct(NaN)).toBe('—');
    expect(fmtPct(2e6)).toBe('n/m');
  });

  test('multiples', () => {
    expect(fmtX(12)).toBe('12.0x');
    expect(fmtX(1.2345, 2)).toBe('1.23x');
    expect(fmtX(-3)).toBe('-3.0x');
    expect(fmtX(null)).toBe('—');
    expect(fmtX(NaN)).toBe('—');
    expect(fmtX(5e5)).toBe('n/m');
  });
});

describe('fmtUpside', () => {
  test('always signed so a gain and a loss are both unmistakable', () => {
    expect(fmtUpside(12.34)).toBe('+12.3%');
    expect(fmtUpside(-12.34)).toBe('-12.3%');
    expect(fmtUpside(0)).toBe('+0.0%');
  });

  test('no figure is a dash, not a made-up +0.0%', () => {
    expect(fmtUpside(null)).toBe('—');
    expect(fmtUpside(undefined)).toBe('—');
    expect(fmtUpside(NaN)).toBe('—');
  });

  test('an absurd upside is n/m', () => {
    expect(fmtUpside(9.3e8)).toBe('n/m');
  });
});

describe('fmtShares', () => {
  test('a share count in millions with separators', () => {
    expect(fmtShares(14532182000)).toBe('14,532M');
    expect(fmtShares(950000)).toBe('1M');
    expect(fmtShares(0)).toBe('0M');
  });

  test('missing is a dash', () => {
    expect(fmtShares(null)).toBe('—');
    expect(fmtShares(NaN)).toBe('—');
  });
});
