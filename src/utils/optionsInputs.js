// Validation for the Options calculator, shared by the Calculate button and the auto-calculate path, so a strike of
// 0 (or zero days, or zero volatility) is explained instead of producing Infinity/NaN prices.

// The first problem found, in the order the form is laid out; the rate may legitimately be zero or negative.
export function parseOptionInputs(inputs = {}) {
  const S = parseFloat(inputs.stockPrice);
  const K = parseFloat(inputs.strikePrice);
  const dte = parseFloat(inputs.daysToExpiry);
  const iv = parseFloat(inputs.impliedVol);
  const rate = parseFloat(inputs.riskFreeRate);

  const positive = (n) => Number.isFinite(n) && n > 0;
  let error = null;
  if (!positive(S)) error = 'Enter a stock price above zero.';
  else if (!positive(K)) error = 'Enter a strike price above zero.';
  else if (!positive(dte)) error = 'Enter days to expiration above zero.';
  else if (!positive(iv)) error = 'Enter an implied volatility above zero.';
  else if (!Number.isFinite(rate)) error = 'Enter a risk-free rate (it can be zero).';
  if (error) return { values: null, error };

  return { values: { S, K, T: dte / 365, r: rate / 100, sigma: iv / 100, dte }, error: null };
}

// The default risk-free rate: the 3-month Treasury yield from the yields feed, as a percent string with two
// decimals, or null when the feed has no usable 3-month row (the field then keeps whatever it already shows).
export function riskFreeFromYields(yields) {
  const row = Array.isArray(yields) ? yields.find((y) => y && y.maturity === '3M') : null;
  if (!row || row.yield == null || !Number.isFinite(Number(row.yield))) return null;
  return Number(row.yield).toFixed(2);
}
