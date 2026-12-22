// Which API addresses feed which part of the page data (see test/lib/sections.test.mjs).
// A "section" is one screenful of data: it asks for its addresses, adapts the answers (adapters.mjs) and merges them into
// the page's data object D. A section that fails never throws: it reports its state and leaves the empty default in D, so
// the page can say "unavailable" for that panel and keep working everywhere else.
import {
  stripSource, adaptFull, adaptFear, adaptEarnings, adaptNews, adaptHeat, adaptSectors, adaptHistory, unifyQuotes, bars,
} from './adapters.mjs';
import { EARNINGS_WINDOW } from './earnings.mjs';

// The eight companies the page features by name (header jump bar, news tabs, earnings chooser, stock comparison).
export const FEATURED = ['AAPL', 'MSFT', 'NVDA', 'AMZN', 'TSLA', 'GOOG', 'META', 'AMD'];
export const IDX_SYMBOLS = ['^GSPC', '^IXIC', '^DJI', '^RUT', '^VIX', '^TNX'];
export const BASE_QUOTES = ['AAPL', 'MSFT', 'NVDA', 'GOOG', 'AMZN', 'META', 'TSLA', 'JPM', 'V', 'NFLX', 'SPY', 'QQQ', 'AMD', 'XOM', 'WMT', 'DIS'];
const MAX_HISTORY = 60; // the API's cap for one history call

const MERGED_MAPS = ['news', 'spark', 'sparkDays', 'base', 'full', 'fin', 'bars']; // keyed by symbol: new keys join what is there
const DEEP_MAPS = ['idxSeries']; // keyed by symbol, then by range: ranges loaded at different times join each other
const COMPARED = ['^GSPC', '^NDX', '^DJI', '^RUT']; // the indices on the comparison chart
const DAY = 86400000;
const NEWS_FIELDS = ['title', 'site', 'publishedDate', 'url'];
// A publisher that only republishes other outlets' headlines is not shown as a source.
const aggregator = (site) => /yahoo/i.test(site);

// Every key the page reads, empty, so nothing is undefined before data arrives.
export function emptyData() {
  return {
    fetchedAt: null, quotes: [], idx: [], full: {}, fin: {}, spy: [], heat: [], macro: [], gainers: [], losers: [], actives: [],
    sectors: [], yields: [], crypto: [], forex: [], commodities: [], globalIndices: [], centralBanks: [], releases: [], calendar: [],
    ipos: [], shorts: [], earnings: [], m2: [], news: { ALL: [] }, spark: {}, idxSeries: {}, spyLong: [], base: {}, sparkDays: {}, bars: {},
    fear: { score: null, rating: '', prevClose: null, prevWeek: null, prevMonth: null, prevYear: null, parts: [], hist: [] },
  };
}

export function mergeInto(D, partial) {
  // Keyed maps are filled in place: parts of the page keep a reference to them (sparklines, saved bars) and must see new entries.
  for (const [k, v] of Object.entries(partial)) {
    if (MERGED_MAPS.includes(k)) Object.assign(D[k] || (D[k] = {}), v);
    else if (DEEP_MAPS.includes(k)) { for (const [s, ranges] of Object.entries(v)) Object.assign((D[k] || (D[k] = {}))[s] || (D[k][s] = {}), ranges); }
    else D[k] = v;
  }
  return D;
}

// Symbols are put into addresses and markup, so a row whose symbol is not shaped like a ticker is left out.
const TICKER_SHAPE = /^[A-Z0-9^][A-Z0-9.\-=^]{0,14}$/i;
const tickerRows = (rows) => (Array.isArray(rows) ? rows.filter((r) => { const s = r && (r.symbol || r.ticker); return !s || TICKER_SHAPE.test(s); }) : rows);

// Quotes from every list are brought to one price per ticker, so a number never differs between two panels.
export function finalize(D) {
  const out = unifyQuotes(D);
  for (const k of ['quotes', 'heat', 'losers', 'gainers', 'actives', 'shorts', 'globalIndices']) D[k] = tickerRows(out[k]);
  for (const k of ['crypto', 'forex', 'commodities', 'earnings', 'ipos', 'idx', 'macro']) D[k] = tickerRows(D[k]);
  return D;
}

const url = (path, params = {}) => {
  const q = new URLSearchParams(params).toString();
  return q ? `${path}?${q}` : path;
};
const day = (iso, plus) => new Date(Date.parse(iso + 'T12:00:00Z') + plus * 86400000).toISOString().slice(0, 10);
const unique = (list) => [...new Set(list)];
const MIN = 60e3;

// calls(ctx) -> { key: [address, options] }; build(values, ctx) -> partial page data. A value is null when its call failed.
const SECTIONS = {
  quotes: {
    calls: (c) => ({ q: [url('/api/market', { type: 'quote', symbol: unique([...BASE_QUOTES, ...IDX_SYMBOLS, ...(c.watch || [])]).join(',') }), { ttlMs: 30e3 }] }),
    build: ({ q }) => {
      const rows = stripSource(q);
      return { quotes: rows.filter((r) => !IDX_SYMBOLS.includes(r.symbol)), idx: IDX_SYMBOLS.map((s) => rows.find((r) => r.symbol === s)).filter(Boolean) };
    },
  },
  macro: { calls: () => ({ v: [url('/api/dashboard', { type: 'macro' }), { ttlMs: MIN }] }), build: ({ v }) => ({ macro: v }) },
  movers: {
    calls: () => ({
      gainers: [url('/api/market', { type: 'gainers' }), { ttlMs: MIN }],
      losers: [url('/api/market', { type: 'losers' }), { ttlMs: MIN }],
      actives: [url('/api/market', { type: 'actives' }), { ttlMs: MIN }],
    }),
    build: (v) => ({ gainers: v.gainers || [], losers: v.losers || [], actives: v.actives || [] }),
  },
  sectors: { calls: () => ({ v: [url('/api/market', { type: 'sectors' }), { ttlMs: 2 * MIN }] }), build: ({ v }) => ({ sectors: adaptSectors(v) }) },
  heat: { calls: () => ({ v: [url('/api/market', { type: 'heatmap' }), { ttlMs: 5 * MIN }] }), build: ({ v }) => ({ heat: adaptHeat(v) }) },
  yields: { calls: () => ({ v: [url('/api/dashboard', { type: 'yields' }), { ttlMs: 10 * MIN }] }), build: ({ v }) => ({ yields: v }) },
  globals: {
    calls: () => ({
      crypto: [url('/api/market-data', { type: 'crypto' }), { ttlMs: MIN }],
      forex: [url('/api/market-data', { type: 'forex' }), { ttlMs: MIN }],
      commodities: [url('/api/market-data', { type: 'commodities' }), { ttlMs: MIN }],
      globalindices: [url('/api/market-data', { type: 'globalindices' }), { ttlMs: MIN }],
    }),
    build: (v) => ({
      crypto: v.crypto ? stripSource(v.crypto) : [], forex: v.forex ? stripSource(v.forex) : [],
      commodities: v.commodities ? stripSource(v.commodities) : [], globalIndices: v.globalindices ? stripSource(v.globalindices) : [],
    }),
  },
  fear: { calls: () => ({ v: [url('/api/dashboard', { type: 'feargreed' }), { ttlMs: 10 * MIN }] }), build: ({ v }) => ({ fear: adaptFear(v) }) },
  calendar: {
    calls: (c) => ({ v: [url('/api/dashboard', { type: 'calendar', from: c.today, to: day(c.today, 14) }), { ttlMs: 30 * MIN }] }),
    build: ({ v }) => ({ calendar: v }),
  },
  news: {
    calls: () => ({ v: [url('/api/content', { type: 'news' }), { ttlMs: 5 * MIN }] }),
    build: ({ v }) => ({ news: { ALL: adaptNews(v, { limit: 40, dropSite: aggregator, keep: NEWS_FIELDS }) } }),
  },
  history: {
    // Static groups are one address for everyone (cached at the edge); the watchlist and the day's movers are their own calls.
    calls: (c) => {
      const out = {};
      const add = (key, list) => { const s = unique(list || []).slice(0, MAX_HISTORY); if (s.length) out[key] = [url('/api/market-data', { type: 'history', symbols: s.join(',') }), { ttlMs: 10 * MIN }]; };
      add('static', c.staticHistory); add('watch', c.watch); add('movers', c.movers);
      return out;
    },
    build: (v) => {
      const out = { spark: {}, sparkDays: {}, base: {}, idxSeries: {} };
      for (const part of Object.values(v)) {
        if (!part) continue;
        const a = adaptHistory(part);
        Object.assign(out.spark, a.spark); Object.assign(out.sparkDays, a.sparkDays); Object.assign(out.base, a.base);
        // The comparison chart needs dated points for the main indices: noon of each trading day.
        for (const s of COMPARED) if (a.spark[s] && a.sparkDays[s]) out.idxSeries[s] = { '3M': a.spark[s].map((c, i) => [(a.sparkDays[s][i] + 0.5) * DAY, c]) };
      }
      return out;
    },
  },
  // One year of weekly closes for the same four indices (the chart's 1Y range).
  idxYear: {
    calls: () => Object.fromEntries(COMPARED.map((s) => [s, [url('/api/chart', { symbol: s, timeframe: '1Y' }), { ttlMs: 60 * MIN }]])),
    build: (v) => ({ idxSeries: Object.fromEntries(Object.entries(v).filter(([, rows]) => rows && rows.length > 1).map(([s, rows]) => [s, { '1Y': bars(rows).map((b) => [b.t, b.c]) }])) }),
  },
  earnings: {
    calls: (c) => ({ v: [url('/api/company', { type: 'earnings', from: day(c.today, -EARNINGS_WINDOW.back), to: day(c.today, EARNINGS_WINDOW.ahead) }), { ttlMs: 30 * MIN }] }),
    build: ({ v }) => ({ earnings: adaptEarnings(v) }),
  },
  shorts: { calls: () => ({ v: [url('/api/company', { type: 'shorts' }), { ttlMs: 60 * MIN }] }), build: ({ v }) => ({ shorts: v }) },
  ipos: { calls: () => ({ v: [url('/api/dashboard', { type: 'ipos' }), { ttlMs: 60 * MIN }] }), build: ({ v }) => ({ ipos: v }) },
  centralBanks: {
    calls: () => ({ v: [url('/api/dashboard', { type: 'centralbanks' }), { ttlMs: 60 * MIN }] }),
    build: ({ v }) => ({ centralBanks: v.map(({ source, ...rest }) => rest) }),
  },
  releases: { calls: () => ({ v: [url('/api/dashboard', { type: 'releases' }), { ttlMs: 60 * MIN }] }), build: ({ v }) => ({ releases: v }) },
  m2: { calls: () => ({ v: [url('/api/dashboard', { type: 'm2' }), { ttlMs: 60 * MIN }] }), build: ({ v }) => ({ m2: v }) },
};

// Runs one set of calls and folds their states into one: error only when nothing usable came back.
async function runCalls(get, calls, build, ctx) {
  const keys = Object.keys(calls);
  const results = await Promise.all(keys.map((k) => get(calls[k][0], calls[k][1])));
  const states = results.map((r) => r.state);
  const usable = (r) => r.state === 'fresh' || r.state === 'stale';
  if (!results.some(usable)) {
    const failed = results.find((r) => r.state === 'error');
    return failed ? { state: 'error', error: failed.error } : { state: 'empty' };
  }
  const values = Object.fromEntries(keys.map((k, i) => [k, usable(results[i]) ? results[i].value : null]));
  const asOfs = results.filter(usable).map((r) => r.asOf);
  const state = states.includes('error') ? 'partial' : states.includes('stale') ? 'stale' : 'fresh';
  return { state, asOf: Math.min(...asOfs), data: build(values, ctx), error: results.find((r) => r.state === 'error' || r.state === 'stale')?.error };
}

export async function loadSections(get, names, ctx, D) {
  const done = await Promise.all(names.map(async (name) => {
    const def = SECTIONS[name];
    if (!def) return [name, { state: 'error', error: `Unknown section ${name}` }];
    try { return [name, await runCalls(get, def.calls(ctx), def.build, ctx)]; } catch (e) { return [name, { state: 'error', error: e.message }]; }
  }));
  const status = {};
  for (const [name, r] of done) {
    status[name] = { state: r.state, asOf: r.asOf ?? null, error: r.error };
    if (r.data) mergeInto(D, r.data);
    // The page's "as of" time is when its prices were fetched: nothing else loading, or a failed refresh, moves it.
    if (name === 'quotes' && r.data && r.asOf) D.fetchedAt = new Date(r.asOf).toISOString();
  }
  finalize(D);
  return status;
}

// One company, any symbol: the page (quote, profile, analysts, earnings, peers), its statements and its own headlines.
export async function loadCompany(get, sym, D) {
  const s = sym.toUpperCase();
  const calls = {
    an: [url('/api/company', { type: 'analysis', symbol: s }), { ttlMs: 5 * MIN }],
    peers: [url('/api/model-data', { symbol: s }), { ttlMs: 60 * MIN }],
    fin: [url('/api/financials', { symbol: s, type: 'all' }), { ttlMs: 60 * MIN }],
    news: [url('/api/content', { type: 'news', symbol: s }), { ttlMs: 5 * MIN }],
  };
  const r = await runCalls(get, calls, ({ an, peers, fin, news }) => {
    const data = {};
    if (an) {
      const { ch, ...full } = adaptFull({ an, peers });
      // The chart bars are the shared per-symbol bars (filled as ranges load); hidden from enumeration so the page data stays plain.
      Object.defineProperty(full, 'ch', { value: D.bars[s] || (D.bars[s] = {}), enumerable: false });
      data.full = { [s]: full };
    }
    if (fin) data.fin = { [s]: fin };
    if (news && news.length) data.news = { [s]: adaptNews(news, { limit: 30, dropSite: aggregator, keep: NEWS_FIELDS }) };
    return data;
  });
  if (r.data) mergeInto(D, r.data);
  finalize(D);
  // Without the analysis there is no company page (chart header, analysts, peers), whatever else arrived.
  const state = r.state === 'fresh' && !D.full[s] ? 'partial' : r.state;
  return { state, error: r.error, asOf: r.asOf ?? null };
}

// Quotes for symbols the page does not hold yet (a watchlist addition, a portfolio holding, a searched ticker), in one call.
// `missing` lists symbols the feed returned nothing for, so the page can say it could not find them.
export async function loadQuotes(get, symbols, D) {
  const have = new Set([...D.quotes, ...D.idx].map((q) => q.symbol));
  const want = unique(symbols.map((s) => String(s).toUpperCase()).filter((s) => s && !s.startsWith('^') && !have.has(s)));
  if (!want.length) return { state: 'fresh', missing: [] };
  const r = await get(url('/api/market', { type: 'quote', symbol: want.join(',') }), { ttlMs: 30e3 });
  if (r.state !== 'fresh' && r.state !== 'stale') return { state: r.state, error: r.error, missing: want };
  // The feed answers with one object, not a list, when a single symbol is asked for (and an error object for an unknown one).
  // A row without a price (a symbol spelled a way the feed does not price) counts as not found.
  const rows = stripSource(Array.isArray(r.value) ? r.value : r.value && typeof r.value.symbol === 'string' ? [r.value] : [])
    .filter((q) => Number.isFinite(q.price));
  const seen = new Set(rows.map((q) => q.symbol));
  D.quotes.push(...rows.filter((q) => q.symbol && !have.has(q.symbol)));
  finalize(D);
  return { state: r.state, asOf: r.asOf, missing: want.filter((s) => !seen.has(s)) };
}

const BAR_TTL ={ '1D': MIN, '1W': 5 * MIN, '1M': 15 * MIN, '3M': 15 * MIN, '1Y': 60 * MIN, '5Y': 60 * MIN };

// Price bars for one symbol and timeframe, loaded once.
export async function loadBars(get, sym, timeframe, D) {
  const s = sym.toUpperCase();
  if (D.bars[s]?.[timeframe]) return { state: 'fresh' };
  const r = await get(url('/api/chart', { symbol: s, timeframe }), { ttlMs: BAR_TTL[timeframe] || 15 * MIN });
  if (r.state === 'fresh' || r.state === 'stale') (D.bars[s] || (D.bars[s] = {}))[timeframe] = bars(r.value); // in place: the company page holds this object
  return { state: r.state, error: r.error, asOf: r.asOf ?? null };
}

const usable = (r) => r.state === 'fresh' || r.state === 'stale';

// One company's headlines on their own, for the news page and the home headline filters.
export async function loadNews(get, sym, D) {
  const s = sym.toUpperCase();
  if (D.news[s]) return { state: 'fresh' };
  const r = await get(url('/api/content', { type: 'news', symbol: s }), { ttlMs: 5 * MIN });
  if (usable(r) && Array.isArray(r.value) && r.value.length) D.news[s] = adaptNews(r.value, { limit: 30, dropSite: aggregator, keep: NEWS_FIELDS });
  return { state: r.state, error: r.error };
}

// One company's statements on their own: peers in the comparables table and the other side of a merger.
export async function loadFinancials(get, sym, D) {
  const s = sym.toUpperCase();
  if (D.fin[s]) return { state: 'fresh' };
  const r = await get(url('/api/financials', { symbol: s, type: 'all' }), { ttlMs: 60 * MIN });
  if (usable(r) && r.value) D.fin[s] = r.value;
  return { state: r.state, error: r.error };
}

// Dividends, ownership, short interest and insider trades for one company.
export async function loadExtras(get, sym, D) {
  const s = sym.toUpperCase();
  if ((D.extras || (D.extras = {}))[s]) return { state: 'fresh' };
  const r = await get(url('/api/company', { type: 'extras', symbol: s }), { ttlMs: 60 * MIN });
  if (usable(r) && r.value) D.extras[s] = r.value;
  return { state: r.state, error: r.error };
}
