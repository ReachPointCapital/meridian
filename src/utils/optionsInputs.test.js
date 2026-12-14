import { parseOptionInputs, riskFreeFromYields } from './optionsInputs';

// The Options calculator's Calculate button only checked "is it a number", so a strike of 0, a stock price of 0 or
// zero days gave Infinity/NaN prices. The auto-calculate path already required positive values; both now share this.

const valid = { stockPrice: '100', strikePrice: '105', daysToExpiry: '30', impliedVol: '25', riskFreeRate: '4.25' };

test('valid inputs become the numbers the pricing model wants (years, decimals)', () => {
  const { values, error } = parseOptionInputs(valid);
  expect(error).toBeNull();
  expect(values.S).toBe(100);
  expect(values.K).toBe(105);
  expect(values.dte).toBe(30);
  expect(values.T).toBeCloseTo(30 / 365);
  expect(values.sigma).toBeCloseTo(0.25);
  expect(values.r).toBeCloseTo(0.0425);
});

test('a zero rate and a negative rate are legitimate', () => {
  expect(parseOptionInputs({ ...valid, riskFreeRate: '0' }).error).toBeNull();
  expect(parseOptionInputs({ ...valid, riskFreeRate: '-0.5' }).error).toBeNull();
});

test('a strike of zero is rejected with a message that names it', () => {
  const { values, error } = parseOptionInputs({ ...valid, strikePrice: '0' });
  expect(values).toBeNull();
  expect(error).toMatch(/strike/i);
});

test('a stock price, days to expiry or volatility that is zero or negative is rejected, each by name', () => {
  expect(parseOptionInputs({ ...valid, stockPrice: '0' }).error).toMatch(/stock price/i);
  expect(parseOptionInputs({ ...valid, stockPrice: '-5' }).error).toMatch(/stock price/i);
  expect(parseOptionInputs({ ...valid, daysToExpiry: '0' }).error).toMatch(/days to expiration/i);
  expect(parseOptionInputs({ ...valid, impliedVol: '0' }).error).toMatch(/volatility/i);
});

test('empty and non-numeric fields are rejected too', () => {
  expect(parseOptionInputs({ ...valid, strikePrice: '' }).error).toMatch(/strike/i);
  expect(parseOptionInputs({ ...valid, impliedVol: 'abc' }).error).toMatch(/volatility/i);
  expect(parseOptionInputs({ ...valid, riskFreeRate: '' }).error).toMatch(/risk-free/i);
  expect(parseOptionInputs({}).error).toBeTruthy();
});

test('the first problem is the one reported, in the order the form is laid out', () => {
  expect(parseOptionInputs({ stockPrice: '0', strikePrice: '0', daysToExpiry: '0', impliedVol: '0', riskFreeRate: '4' }).error).toMatch(/stock price/i);
});

test('the default risk-free rate is the 3-month Treasury yield, to two decimals', () => {
  const yields = [{ maturity: '2Y', yield: 4.78 }, { maturity: '3M', yield: 4.263 }];
  expect(riskFreeFromYields(yields)).toBe('4.26');
});

test('no usable 3-month yield means no default, so the field keeps its own value', () => {
  expect(riskFreeFromYields([{ maturity: '10Y', yield: 4.9 }])).toBeNull();
  expect(riskFreeFromYields([{ maturity: '3M', yield: null }])).toBeNull();
  expect(riskFreeFromYields([{ maturity: '3M', yield: 'n/a' }])).toBeNull();
  expect(riskFreeFromYields(null)).toBeNull();
  expect(riskFreeFromYields({ error: 'x' })).toBeNull();
});
