// Small derived figures the pages show, kept here so their edge cases are tested (see test/lib/metrics.test.mjs).

// Percent change only means something from a positive base: a loss that shrinks is not a "fall".
export const growth = (curr, prev) => (Number.isFinite(curr) && Number.isFinite(prev) && prev > 0 ? (curr / prev - 1) * 100 : null);

// Actual and estimate bar widths (0 to 100) against the largest magnitude, so loss-making quarters draw properly.
export function epsBars(rows) {
  const max = Math.max(1e-9, ...rows.flatMap((r) => [r.epsActual, r.epsEstimate]).filter(Number.isFinite).map(Math.abs));
  const width = (v) => (Number.isFinite(v) ? Math.round((Math.abs(v) / max) * 100) : 0);
  return rows.map((r) => ({ a: width(r.epsActual), e: width(r.epsEstimate), aNeg: r.epsActual < 0, eNeg: r.epsEstimate < 0 }));
}

// Illustrative signals. A signal is listed only when the figures behind it exist.
export function signalRows(quote, analyst, earnings) {
  const { price, yearHigh, yearLow, priceAvg50, priceAvg200 } = quote || {};
  const rows = [];
  const average = (label, level) => {
    if (!(price > 0) || !(level > 0)) return;
    const pct = (price / level - 1) * 100;
    rows.push({ label, tone: pct < 0 ? 'bear' : 'bull', pct, level });
  };
  average('Price vs 50-day', priceAvg50);
  average('Price vs 200-day', priceAvg200);
  if (price > 0 && yearHigh > yearLow) {
    const pos = (price - yearLow) / (yearHigh - yearLow);
    rows.push({ label: '52-week position', tone: pos > 0.8 ? 'bull' : pos < 0.2 ? 'bear' : 'neu', pct: pos * 100 });
  }
  const word = analyst && analyst.recommendation;
  if (word) rows.push({ label: 'Analyst consensus', tone: ['buy', 'strong_buy'].includes(word) ? 'bull' : ['sell', 'strong_sell', 'underperform'].includes(word) ? 'bear' : 'neu', word: String(word).replace(/_/g, ' ').toUpperCase() });
  const reported = (earnings || []).filter((e) => Number.isFinite(e.epsActual) && Number.isFinite(e.epsEstimate));
  if (reported.length) {
    const beats = reported.filter((e) => e.epsActual > e.epsEstimate).length;
    const share = beats / reported.length;
    rows.push({ label: 'EPS surprises', tone: share >= 0.75 ? 'bull' : share <= 0.25 ? 'bear' : 'neu', beats, of: reported.length });
  }
  return rows;
}

// Saved model inputs are dropped only when their numbers are broken. An M&A target whose statements have not loaded
// yet is not broken: they load when the page opens.
export function badModelState(tool, saved, defaults, { scenarios, self }) {
  if (!saved) return false;
  if (Object.keys(defaults).some((k) => typeof defaults[k] === 'number' && !Number.isFinite(saved[k]))) return true;
  if (tool === 'master' && !(Number.isInteger(saved._sc) && saved._sc >= 0 && saved._sc < scenarios)) return true;
  if (tool === 'ma' && !(typeof saved._tgt === 'string' && /^[A-Z0-9][A-Z0-9.\-=]{0,11}$/.test(saved._tgt) && saved._tgt !== self)) return true;
  return false;
}
