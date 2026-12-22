// Turns the live Meridian API's answers into the page's data shapes (see test/lib/adapters.test.mjs).
// This is the old offline build script's transformation done in the browser: the tests feed it the saved API answers
// and require exactly the data the script used to bake into the page. Pure functions, no network, nothing global.

const drop = (obj, ...keys) => Object.fromEntries(Object.entries(obj || {}).filter(([k]) => !keys.includes(k)));
const isRow = (r) => r && typeof r === 'object' && !Array.isArray(r);
const list = (v) => (Array.isArray(v) ? v : []);

// Rows without the data provider's tag or picture: the page never shows either.
export const stripSource = (rows) => list(rows).map((r) => (isRow(r) ? drop(r, 'source', 'image') : r));

// Chart bars: time, close, volume (a missing volume is 0).
export const bars = (rows) => list(rows).map((b) => ({ t: b.t, c: b.c, v: b.v || 0 }));

// One company's full page: quote, profile, analyst view, earnings, peers and a chart per timeframe.
export function adaptFull({ an, peers, charts }) {
  return {
    quote: drop(an?.quote, 'source'),
    profile: drop(an?.profile, 'source', 'image'),
    analyst: drop(an?.analyst, 'source'),
    earnings: an?.earnings,
    peers: peers?.peers?.[0]?.peersList ?? [],
    ch: Object.fromEntries(Object.entries(charts || {}).map(([tf, rows]) => [tf, bars(rows)])),
  };
}

const FEAR_PARTS = [
  ['market_momentum_sp500', 'Market momentum'],
  ['stock_price_strength', 'Price strength'],
  ['stock_price_breadth', 'Price breadth'],
  ['put_call_options', 'Put and call options'],
  ['market_volatility_vix', 'Volatility (VIX)'],
  ['junk_bond_demand', 'Junk bond demand'],
  ['safe_haven_demand', 'Safe haven demand'],
];
const oneDecimal = (n) => Number(n.toFixed(1));

// Fear and greed: the score, its comparison points, the seven parts, and a history thinned to every third day plus the last.
export function adaptFear(fg) {
  const now = fg.fear_and_greed;
  const hist = fg.fear_and_greed_historical?.data || [];
  const thinned = hist.filter((_, i) => i % 3 === 0).map((h) => [h.x, oneDecimal(h.y)]);
  const last = hist[hist.length - 1];
  return {
    score: now.score,
    rating: now.rating,
    prevClose: now.previous_close,
    prevWeek: now.previous_1_week,
    prevMonth: now.previous_1_month,
    prevYear: now.previous_1_year,
    parts: FEAR_PARTS.filter(([key]) => key in fg).map(([key, label]) => ({ label, score: fg[key].score, rating: fg[key].rating })),
    hist: last ? [...thinned, [last.x, oneDecimal(last.y)]] : thinned,
  };
}

const EARNING_FIELDS = ['symbol', 'name', 'date', 'epsEstimate', 'revenueEstimate', 'time', 'marketCap'];

// Earnings from several date ranges: one row per company and date (later ranges win), soonest first, biggest first within a day.
export function adaptEarnings(...ranges) {
  const merged = new Map();
  for (const rows of ranges) {
    for (const e of list(rows)) {
      const row = Object.fromEntries(EARNING_FIELDS.map((k) => [k, e[k] ?? null]));
      // A result, once reported, and the mark on a date the company has not confirmed.
      for (const k of ['epsActual', 'revenueActual']) if (e[k] != null) row[k] = e[k];
      if (e.estimated) row.estimated = true;
      merged.set(`${e.symbol}\u0000${e.date}`, row);
    }
  }
  const byDate = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  return [...merged.values()].sort((a, b) => byDate(a.date, b.date) || (b.marketCap || 0) - (a.marketCap || 0));
}

// Headlines: the first `limit` rows, then the publisher filter, keeping only the fields the page shows (or `keep`).
export function adaptNews(rows, { limit = 40, dropSite, keep = ['title', 'site', 'publishedDate'] } = {}) {
  return stripSource(list(rows).slice(0, limit))
    .filter((r) => !(dropSite && dropSite(String(r.site || ''))))
    .map((r) => Object.fromEntries(keep.filter((k) => k in r).map((k) => [k, r[k]])));
}

// Heat map companies: only those with a price, and only the five fields it draws.
export const adaptHeat = (rows) => list(rows)
  .filter((h) => h.price != null)
  .map((h) => Object.fromEntries(['symbol', 'name', 'marketCap', 'price', 'changePercent'].map((k) => [k, h[k]])));

export const adaptSectors = (rows) => list(rows).map((s) => ({ sector: s.sector, changesPercentage: s.changesPercentage }));

const UNIFY_GROUPS = ['shorts', 'heat', 'losers', 'gainers', 'actives', 'quotes'];
const UNIFY_KEYS = ['price', 'change', 'volume', 'marketCap', 'changesPercentage'];
const symbolOf = (row) => row.symbol || row.ticker;

// The saved lists were captured minutes apart. Use one quote per ticker everywhere (the company page's own snapshot
// wins, then later lists over earlier ones) and bring the global index rows in line with the main macro quotes.
// Returns copies; the input is left as it was.
export function unifyQuotes(input) {
  const out = { ...input };
  for (const g of [...UNIFY_GROUPS, 'globalIndices']) out[g] = list(input[g]).map((r) => (isRow(r) ? { ...r } : r));
  const unified = {};
  for (const g of UNIFY_GROUPS) for (const row of out[g]) Object.assign((unified[symbolOf(row)] ||= {}), row);
  for (const [symbol, record] of Object.entries(input.full || {})) Object.assign((unified[symbol] ||= {}), record.quote);
  for (const g of UNIFY_GROUPS) {
    for (const row of out[g]) {
      const one = unified[symbolOf(row)];
      for (const key of UNIFY_KEYS) if (one[key] != null) row[key] = one[key];
      if ('changePercent' in row) row.changePercent = 'changesPercentage' in one ? one.changesPercentage : one.changePercent;
    }
  }
  const indices = Object.fromEntries(list(input.macro).map((x) => [x.symbol, x]));
  for (const row of out.globalIndices) {
    const m = indices[row.symbol];
    if (m) for (const key of ['price', 'change', 'changePercent']) if (m[key] !== undefined) row[key] = m[key];
  }
  return out;
}

// The batch history answer, split into the three tables the page keeps: sparkline closes, their day numbers, and the
// four base prices for the period returns. A symbol with an incomplete entry is left out of all three.
export function adaptHistory(batch) {
  const out = { spark: {}, sparkDays: {}, base: {} };
  for (const [symbol, v] of Object.entries(batch || {})) {
    if (v && Array.isArray(v.c) && Array.isArray(v.d) && Array.isArray(v.b)) {
      out.spark[symbol] = v.c;
      out.sparkDays[symbol] = v.d;
      out.base[symbol] = v.b;
    }
  }
  return out;
}
