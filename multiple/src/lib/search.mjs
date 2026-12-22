// Finding a company by what people type. Pure functions, no network (see test/lib/search.test.mjs).

// Names compare on letters and digits only, so "coca cola" finds "Coca-Cola".
export const foldName = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim();

const US_EXCHANGE = /^(NASDAQ|NYSE|NYSEArca|NYSE American|NYSEAmerican|AMEX|BATS|CCC)/i;

// The feed puts funds that merely carry a company's name ahead of the company. An exact ticker wins; after that
// stocks and coins before funds, plain US listings before foreign ones, common before preferred; ties keep feed order.
export function rankSearch(rows, query) {
  const q = String(query || '').trim().toUpperCase();
  const score = (r) => (r.symbol === q ? 0 : 16)
    + (r.type === 'ETF' ? 8 : 0)
    + (r.symbol.includes('.') ? 4 : 0)
    + (US_EXCHANGE.test(r.exchange || '') ? 0 : 2)
    + (/-P[A-Z]?$/.test(r.symbol) ? 1 : 0);
  return (Array.isArray(rows) ? rows : [])
    .filter((r) => r && typeof r.symbol === 'string')
    .map((r, i) => ({ r, i, s: score(r) }))
    .sort((a, b) => a.s - b.s || a.i - b.i)
    .map((x) => x.r);
}

// The ticker a typed name stands for, or null. The feed's fuzzy search answers nonsense with unrelated companies, so a
// result counts only when the ticker is exact or some answer actually carries the words typed.
export function pickMatch(rows, query) {
  const ranked = rankSearch(rows, query);
  const wanted = foldName(query);
  if (!ranked.length || !wanted) return null;
  if (ranked[0].symbol === String(query).trim().toUpperCase()) return ranked[0].symbol;
  return ranked.some((r) => foldName(r.name).includes(wanted)) ? ranked[0].symbol : null;
}
