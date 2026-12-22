const { getCached, setCached } = require('./_cache');
const { FMP_KEY, FMP_BASE } = require('./_helpers');
const { yahooFullAnalysis, yahooAnalyst, yahooProfile, yahooEarnings, getQuoteMap, yahooExtras } = require('./_yahoo');
const { yf: yahooFinance } = require('./_yf');
const { earningsSymbols, mapFmpEarnings, newYorkDay, quoteEarningsRows, mergeEarnings, needingEstimates, fillEstimates, memo, clampRange } = require('./_calendar');
const { HEATMAP_SYMBOLS } = require('./_heatmap');
const { withApi, redactUrl } = require('./_api');

const DAY = 86400000;
const isoDate = (d) => d.toISOString().slice(0, 10);
const warn = (label, e) => console.warn(`[company] ${label}: ${redactUrl((e && e.message) || e)}`);

// Seconds, used both in memory and as the CDN s-maxage.
const TTL = { analysis: 3600, analyst: 3600, profile: 86400, earnings: 21600, earningshistory: 3600, shorts: 3600, extras: 21600 };

// ── per-symbol lookups: analysis, analyst, earningshistory, extras ──
// A loader resolves to the data, or null when the symbol does not exist.
const SYMBOL_LOADERS = new Map([
  ['analysis', async (symbol) => {
    const data = await yahooFullAnalysis(symbol); // never throws: missing parts come back null
    return data.quote || data.profile ? data : null;
  }],
  ['analyst', yahooAnalyst],
  ['earningshistory', yahooEarnings],
  ['extras', yahooExtras],
]);

async function forSymbol(type, req, res) {
  const { symbol } = req.query;
  if (!symbol) return res.status(400).json({ error: 'symbol required' });
  const cacheKey = `${type}_${symbol}`;
  const cached = getCached(cacheKey);
  if (cached) {
    res.setHeader('X-Cache', 'HIT');
    return res.json(cached);
  }
  const data = await SYMBOL_LOADERS.get(type)(symbol);
  if (data == null) return res.status(404).json({ error: 'Symbol not found' });
  setCached(cacheKey, data, TTL[type]);
  res.setHeader('X-Cache', 'MISS');
  return res.json(data);
}

// ── profile ──
async function fmpProfile(symbol) {
  const response = await fetch(`${FMP_BASE}/profile?symbol=${encodeURIComponent(symbol)}&apikey=${FMP_KEY}`, { signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw new Error(`FMP profile responded ${response.status}`);
  const data = await response.json();
  if (!Array.isArray(data) || data.length === 0) throw new Error('FMP returned no profile');
  return data;
}

async function profile(req, res) {
  const { symbol } = req.query;
  if (!symbol) return res.status(400).json({ error: 'symbol required' });
  const cacheKey = `profile_${symbol}`;
  const cached = getCached(cacheKey);
  if (cached) {
    res.setHeader('X-Cache', 'HIT');
    return res.json(cached);
  }
  let data;
  let source = 'yahoo';
  try {
    data = await yahooProfile(symbol);
  } catch (yahooError) {
    if (/not found/i.test(yahooError.message)) throw yahooError; // an unknown ticker is unknown to FMP too
    warn('profile (Yahoo)', yahooError);
    try {
      data = await fmpProfile(symbol);
      source = 'fmp';
    } catch (fmpError) {
      warn('profile (FMP)', fmpError);
      throw yahooError;
    }
  }
  setCached(cacheKey, data, TTL.profile);
  res.setHeader('X-Cache', 'MISS');
  res.setHeader('X-Source', source);
  return res.json(data);
}

// ── earnings calendar ──
// FMP's current endpoint is /stable/earnings-calendar (the old code called /stable/earning_calendar, which 404s).
// It lists part of the market; the large companies it misses get their next report date from their quotes.
async function fmpEarnings(from, to) {
  // Four seconds: the quote look-ups after this have to fit inside the function's ten.
  const response = await fetch(`${FMP_BASE}/earnings-calendar?from=${from}&to=${to}&apikey=${FMP_KEY}`, { signal: AbortSignal.timeout(4000) });
  if (!response.ok) throw new Error(`FMP earnings responded ${response.status}`);
  const rows = await response.json();
  if (!Array.isArray(rows)) throw new Error('FMP earnings returned an unexpected payload');
  return rows;
}

// Forecasts for the soonest reports that have none. A slow feed costs the forecasts, never the calendar.
const ESTIMATE_LOOKUPS = 60;
const ESTIMATE_BUDGET_MS = 3000;
async function companyForecast(symbol) {
  const key = `earnings_est_${symbol}`;
  const kept = getCached(key);
  if (kept) return kept;
  const entry = (await yahooFinance.quoteSummary(symbol, { modules: ['calendarEvents'] }))?.calendarEvents?.earnings || {};
  setCached(key, entry, TTL.earnings);
  return entry;
}
async function withEstimates(rows, today) {
  const symbols = needingEstimates(rows, today, ESTIMATE_LOOKUPS);
  let timer;
  const found = await Promise.race([
    Promise.allSettled(symbols.map(companyForecast)),
    new Promise((done) => { timer = setTimeout(() => done([]), ESTIMATE_BUDGET_MS); }),
  ]);
  clearTimeout(timer);
  const bySymbol = new Map();
  found.forEach((r, i) => { if (r.status === 'fulfilled') bySymbol.set(symbols[i], r.value); });
  return fillEstimates(rows, bySymbol);
}

// The large companies' quotes are the same whatever range is asked for.
const largeQuotes = memo(() => getQuoteMap(HEATMAP_SYMBOLS), 30 * 60 * 1000);

async function earnings(req, res) {
  const today = new Date();
  const [from, to] = clampRange(req.query.from, req.query.to, newYorkDay(today));
  const cacheKey = `earnings_${from}_${to}`;
  const cached = getCached(cacheKey);
  if (cached) return res.json(cached);

  let listed = [];
  try {
    listed = await fmpEarnings(from, to);
  } catch (e) {
    warn('earnings (FMP)', e);
  }
  // The large companies' quotes give their next report dates; the listed companies outside them only need names.
  const wanted = new Set(earningsSymbols(listed));
  const others = [...wanted].filter((s) => !HEATMAP_SYMBOLS.includes(s));
  const lookUp = (p) => p.catch((e) => { warn('earnings quotes (Yahoo)', e); return new Map(); });
  const [quotes, extra] = await Promise.all([lookUp(largeQuotes()), others.length ? lookUp(getQuoteMap(others)) : new Map()]);
  const names = new Map([...quotes, ...extra].map(([symbol, q]) => [symbol, { name: q.longName || q.shortName || symbol, marketCap: q.marketCap ?? null }]));
  const calendar = mapFmpEarnings(listed.filter((r) => wanted.has(r.symbol)), names);
  const large = HEATMAP_SYMBOLS.map((s) => quotes.get(s)).filter(Boolean);
  const merged = mergeEarnings(calendar, quoteEarningsRows(large, { from, to, today: newYorkDay(today) }));
  if (merged.length === 0) {
    res.setHeader('Cache-Control', 'no-store'); // do not pin an empty answer
    return res.json([]);
  }
  const rows = await withEstimates(merged, newYorkDay(today));
  // Without the quotes the calendar is thin: serve it, but do not keep it for six hours.
  if (quotes.size) setCached(cacheKey, rows, TTL.earnings);
  else res.setHeader('Cache-Control', 'no-store');
  return res.json(rows);
}

// ── shorts ──
const shortRow = (q, stats = {}) => ({
  ticker: q.symbol,
  name: q.longName || q.shortName || q.symbol,
  price: q.regularMarketPrice,
  changePercent: q.regularMarketChangePercent,
  shortPercentOfFloat: stats.shortPercentOfFloat ?? q.shortPercentOfFloat ?? null,
  shortRatio: stats.shortRatio ?? q.shortRatio ?? null,
});

// Yahoo's predefined short-interest screener, or (if it is empty) the most active stocks enriched one by one.
async function mostShorted() {
  try {
    const { quotes = [] } = await yahooFinance.screener({ scrIds: 'most_shorted_stocks', count: 20 });
    if (quotes.length > 0) return { data: quotes.map((q) => shortRow(q)), source: 'yahoo-most_shorted_stocks' };
  } catch (e) {
    warn('shorts screener', e);
  }
  try {
    const { quotes = [] } = await yahooFinance.screener({ scrIds: 'most_actives', count: 25 });
    const enriched = await Promise.allSettled(quotes.slice(0, 20).map(async (q) => {
      const summary = await yahooFinance.quoteSummary(q.symbol, { modules: ['defaultKeyStatistics'] }).catch(() => ({}));
      const stats = summary.defaultKeyStatistics || {};
      return shortRow(q, { shortPercentOfFloat: stats.shortPercentOfFloat?.raw ?? stats.shortPercentOfFloat, shortRatio: stats.shortRatio?.raw ?? stats.shortRatio });
    }));
    const data = enriched.filter((r) => r.status === 'fulfilled' && r.value.ticker).map((r) => r.value)
      .sort((a, b) => (b.shortPercentOfFloat || 0) - (a.shortPercentOfFloat || 0));
    if (data.length > 0) return { data, source: 'yahoo-actives-enriched' };
  } catch (e) {
    warn('shorts enrichment', e);
  }
  return null;
}

async function shorts(req, res) {
  const cacheKey = 'most_shorted';
  const cached = getCached(cacheKey);
  if (cached) {
    res.setHeader('X-Cache', 'HIT');
    return res.json(cached);
  }
  const found = await mostShorted();
  if (!found) {
    res.setHeader('Cache-Control', 'no-store');
    return res.json({ data: [], message: 'Short interest data temporarily unavailable' });
  }
  setCached(cacheKey, found.data, TTL.shorts);
  res.setHeader('X-Cache', 'MISS');
  res.setHeader('X-Source', found.source);
  return res.json(found.data);
}

async function handler(req, res) {
  const { type } = req.query;
  if (SYMBOL_LOADERS.has(type)) return forSymbol(type, req, res);
  if (type === 'profile') return profile(req, res);
  if (type === 'earnings') return earnings(req, res);
  if (type === 'shorts') return shorts(req, res);
  return res.status(400).json({ error: 'Invalid type. Expected: analysis, analyst, profile, earnings, earningshistory, shorts' });
}

module.exports = withApi(handler, {
  name: 'company',
  cache: (query) => (Object.hasOwn(TTL, query.type) ? { sMaxAge: TTL[query.type], swr: TTL[query.type] } : null),
});
