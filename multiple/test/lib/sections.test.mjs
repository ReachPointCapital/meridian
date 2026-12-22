import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createDataStore } from '../../src/lib/datastore.mjs';
import { emptyData, mergeInto, loadSections, loadCompany, loadBars, loadQuotes, loadNews, loadFinancials, finalize, FEATURED, IDX_SYMBOLS } from '../../src/lib/sections.mjs';

const FIX = new URL('../fixtures/snapshot-2026-12-15/', import.meta.url);
const raw = (name) => JSON.parse(readFileSync(new URL(name, FIX), 'utf8'));
const golden = JSON.parse(readFileSync(new URL('../fixtures/golden-D-2026-12-15.json', import.meta.url), 'utf8'));
const json = (body, status = 200) => ({ ok: status >= 200 && status < 300, status, json: async () => body });

// The saved API answers, served by address the way the real API would, with every request recorded.
function fakeApi(overrides = {}) {
  const calls = [];
  const fetchImpl = async (address) => {
    calls.push(address);
    const u = new URL(address, 'http://x');
    const p = Object.fromEntries(u.searchParams);
    const key = u.pathname.replace('/api/', '') + ':' + (p.type || '');
    if (overrides[key] !== undefined) return typeof overrides[key] === 'function' ? overrides[key](p) : overrides[key];
    switch (key) {
      case 'market:quote': return json([...raw('watch_q.json'), ...raw('idx_q.json')]);
      case 'market:gainers': return json(raw('gainers.json'));
      case 'market:losers': return json(raw('losers.json'));
      case 'market:actives': return json(raw('actives.json'));
      case 'market:sectors': return json(raw('sectors.json'));
      case 'market:heatmap': return json(raw('heatmap.json'));
      case 'dashboard:macro': return json(raw('macro.json'));
      case 'dashboard:yields': return json(raw('yields.json'));
      case 'dashboard:feargreed': return json(raw('feargreed.json'));
      case 'dashboard:calendar': return json(raw('calendar.json'));
      case 'dashboard:ipos': return json(raw('ipos.json'));
      case 'dashboard:centralbanks': return json(raw('centralbanks.json'));
      case 'dashboard:releases': return json(raw('releases.json'));
      case 'market-data:crypto': return json(raw('crypto.json'));
      case 'market-data:forex': return json(raw('forex.json'));
      case 'market-data:commodities': return json(raw('commodities.json'));
      case 'market-data:globalindices': return json(raw('globalindices.json'));
      case 'market-data:history': return json(Object.fromEntries(p.symbols.split(',').map((s) => [s, { c: [1, 2, 3], d: [10, 11, 12], b: [1, 1, 1, 1] }])));
      case 'content:news': return json(p.symbol ? raw(`news_${p.symbol}.json`) : raw('news.json'));
      case 'company:earnings': return json(raw('earnings_wide.json'));
      case 'company:shorts': return json(raw('shorts.json'));
      case 'company:analysis': return json(raw(`an_${p.symbol}.json`));
      case 'model-data:': return json(raw(`peers_${p.symbol}.json`));
      case 'financials:all': return json(raw(`fin_${p.symbol}.json`));
      case 'chart:': return json(raw(`ch_${p.symbol}_${p.timeframe}.json`));
      default: return json({ error: 'not saved' }, 404);
    }
  };
  const store = createDataStore({ fetchImpl, retryDelayMs: 0, timeoutMs: 200 });
  return { get: store.get, calls, store };
}
const CTX = { today: '2026-12-15', watch: ['AAPL', 'NVDA'], movers: ['AAA'], staticHistory: ['^GSPC', 'GC=F'] };
const CORE = ['quotes', 'macro', 'movers', 'sectors', 'heat', 'yields', 'globals', 'fear', 'calendar', 'news', 'history'];

test('the empty page data has every key the page reads, so nothing can be undefined before data arrives', () => {
  const D = emptyData();
  for (const k of Object.keys(golden)) assert.ok(k in D, k);
  assert.deepEqual(D.fear.parts, []);
  assert.deepEqual(D.news, { ALL: [] });
});

test('merging keeps what is already loaded: keyed maps are merged, lists are replaced', () => {
  const D = emptyData();
  mergeInto(D, { news: { AAPL: [1] }, spark: { A: [1] }, full: { AAPL: { quote: {} } }, gainers: [1] });
  mergeInto(D, { news: { MSFT: [2] }, spark: { B: [2] }, full: { MSFT: { quote: {} } }, gainers: [3] });
  assert.deepEqual(Object.keys(D.news).sort(), ['AAPL', 'ALL', 'MSFT']);
  assert.deepEqual(Object.keys(D.spark), ['A', 'B']);
  assert.deepEqual(Object.keys(D.full), ['AAPL', 'MSFT']);
  assert.deepEqual(D.gainers, [3]);
});

test('merging changes the keyed maps in place, so code that already holds one (sparklines) sees new entries', () => {
  const D = emptyData();
  const held = { spark: D.spark, full: D.full, bars: D.bars };
  mergeInto(D, { spark: { A: [1] }, full: { A: { quote: {} } }, bars: { A: { '1Y': [] } } });
  mergeInto(D, { spark: { B: [2] }, bars: { B: { '1M': [] } } });
  assert.equal(D.spark, held.spark);
  assert.equal(D.full, held.full);
  assert.equal(D.bars, held.bars);
  assert.deepEqual(Object.keys(held.spark), ['A', 'B']);
});

test('the core sections ask for exactly these addresses', async () => {
  const api = fakeApi();
  await loadSections(api.get, CORE, CTX, emptyData());
  const asked = api.calls.map((a) => decodeURIComponent(a)).sort();
  assert.deepEqual(asked, [
    '/api/dashboard?type=calendar&from=2026-12-15&to=2026-12-29',
    '/api/dashboard?type=feargreed',
    '/api/dashboard?type=macro',
    '/api/dashboard?type=yields',
    '/api/content?type=news',
    '/api/market-data?type=commodities',
    '/api/market-data?type=crypto',
    '/api/market-data?type=forex',
    '/api/market-data?type=globalindices',
    '/api/market-data?type=history&symbols=AAA',
    '/api/market-data?type=history&symbols=AAPL,NVDA',
    '/api/market-data?type=history&symbols=^GSPC,GC=F',
    '/api/market?type=actives',
    '/api/market?type=gainers',
    '/api/market?type=heatmap',
    '/api/market?type=losers',
    '/api/market?type=quote&symbol=AAPL,MSFT,NVDA,GOOG,AMZN,META,TSLA,JPM,V,NFLX,SPY,QQQ,AMD,XOM,WMT,DIS,^GSPC,^IXIC,^DJI,^RUT,^VIX,^TNX',
    '/api/market?type=sectors',
  ].sort());
});

test('loading the core from the saved answers rebuilds the old page data exactly', async () => {
  const api = fakeApi();
  const D = emptyData();
  // short interest is part of the old unification step, so it is loaded here too (it is a slower section in the app)
  const status = await loadSections(api.get, [...CORE, 'shorts'], CTX, D);
  for (const s of FEATURED) await loadCompany(api.get, s, D);
  finalize(D);
  for (const [name, st] of Object.entries(status)) assert.equal(st.state, 'fresh', name);
  for (const k of ['quotes', 'idx', 'macro', 'gainers', 'losers', 'actives', 'sectors', 'heat', 'yields', 'crypto', 'forex', 'commodities', 'globalIndices', 'calendar', 'fear', 'shorts']) {
    assert.deepEqual(D[k], golden[k], k);
  }
  assert.ok(D.news.ALL.length > 0);
});

test('index quotes come back in the fixed order and never mix into the company list', async () => {
  const D = emptyData();
  await loadSections(fakeApi().get, ['quotes'], CTX, D);
  assert.deepEqual(D.idx.map((q) => q.symbol), IDX_SYMBOLS);
  assert.equal(D.quotes.some((q) => q.symbol.startsWith('^')), false);
  assert.equal(D.quotes.some((q) => 'source' in q), false);
});

test('the slower sections load on their own: earnings, short interest, listings, central banks, releases', async () => {
  const D = emptyData();
  const api = fakeApi();
  const st = await loadSections(api.get, ['earnings', 'shorts', 'ipos', 'centralBanks', 'releases'], CTX, D);
  assert.ok(D.earnings.length > 0 && D.earnings[0].date <= D.earnings[D.earnings.length - 1].date);
  assert.deepEqual(D.shorts, raw('shorts.json'));
  assert.deepEqual(D.ipos, golden.ipos);
  assert.deepEqual(D.centralBanks, golden.centralBanks);
  assert.deepEqual(D.releases, golden.releases);
  assert.ok(api.calls.map(decodeURIComponent).includes('/api/company?type=earnings&from=2026-11-24&to=2027-02-23'));
  for (const v of Object.values(st)) assert.equal(v.state, 'fresh');
});

test('a section whose feed is down is reported as an error and leaves the empty default in place', async () => {
  const api = fakeApi({ 'dashboard:yields': json({ error: 'boom' }, 500) });
  const D = emptyData();
  const status = await loadSections(api.get, ['yields', 'macro'], CTX, D);
  assert.equal(status.yields.state, 'error');
  assert.ok(status.yields.error);
  assert.deepEqual(D.yields, []);
  assert.equal(status.macro.state, 'fresh');
  assert.ok(D.macro.length > 0);
});

test('a section that needs several calls keeps what arrived when one fails and says it is partial', async () => {
  const api = fakeApi({ 'market-data:forex': json({ error: 'boom' }, 500) });
  const D = emptyData();
  const status = await loadSections(api.get, ['globals'], CTX, D);
  assert.equal(status.globals.state, 'partial');
  assert.ok(D.crypto.length > 0 && D.commodities.length > 0 && D.globalIndices.length > 0);
  assert.deepEqual(D.forex, []);
});

test('an empty answer is reported as empty, not as an error', async () => {
  const api = fakeApi({ 'market:gainers': json([]), 'market:losers': json([]), 'market:actives': json([]) });
  const status = await loadSections(api.get, ['movers'], CTX, emptyData());
  assert.equal(status.movers.state, 'empty');
});

test('history from the batch call fills sparklines, day numbers and base prices', async () => {
  const D = emptyData();
  await loadSections(fakeApi().get, ['history'], CTX, D);
  assert.deepEqual(D.spark.AAPL, [1, 2, 3]);
  assert.deepEqual(D.sparkDays['^GSPC'], [10, 11, 12]);
  assert.deepEqual(D.base.AAA, [1, 1, 1, 1]);
});

test('the four main indices keep dated three-month and one-year series for the comparison chart', async () => {
  const api = fakeApi({
    'market-data:history': (p) => json(Object.fromEntries(p.symbols.split(',').map((s) => [s, { c: [1, 2, 3], d: [10, 11, 12], b: [1, 1, 1, 1] }]))),
    'chart:': (p) => json(p.timeframe === '1Y' ? [{ t: 1000, c: 10, v: 0 }, { t: 2000, c: 11, v: 0 }] : []),
  });
  const D = emptyData();
  const ctx = { ...CTX, staticHistory: ['^GSPC', '^NDX', '^DJI', '^RUT', 'GC=F'] };
  const status = await loadSections(api.get, ['history', 'idxYear'], ctx, D);
  assert.deepEqual(D.idxSeries['^GSPC']['3M'], [[10.5 * 86400000, 1], [11.5 * 86400000, 2], [12.5 * 86400000, 3]]);
  assert.deepEqual(D.idxSeries['^GSPC']['1Y'], [[1000, 10], [2000, 11]]);
  assert.deepEqual(Object.keys(D.idxSeries).sort(), ['^DJI', '^GSPC', '^NDX', '^RUT']);
  assert.equal(status.idxYear.state, 'fresh');
  assert.deepEqual(api.calls.filter((c) => c.includes('/api/chart')).sort(), ['^DJI', '^GSPC', '^NDX', '^RUT'].map((s) => `/api/chart?symbol=${encodeURIComponent(s)}&timeframe=1Y`).sort());
});

test('a company page is the saved full page for any symbol, with its statements and its own headlines', async () => {
  const api = fakeApi();
  const D = emptyData();
  const r = await loadCompany(api.get, 'MSFT', D);
  assert.equal(r.state, 'fresh');
  const { ch, ...rest } = golden.full.MSFT;
  assert.deepEqual(D.full.MSFT, rest);
  assert.ok(D.bars.MSFT);
  assert.equal(D.full.MSFT.ch, D.bars.MSFT); // the page's chart bars are the shared per-symbol bars, filled as ranges load
  assert.deepEqual(D.fin.MSFT, raw('fin_MSFT.json'));
  assert.ok(D.news.MSFT.length > 0);
  for (const n of D.news.MSFT) assert.deepEqual(Object.keys(n).sort(), ['publishedDate', 'site', 'title', 'url']);
});

test('a company that exists only as a quote (no analysis) still loads what it has', async () => {
  const api = fakeApi({ 'company:analysis': json({ error: 'Symbol not found' }, 404) });
  const D = emptyData();
  const r = await loadCompany(api.get, 'AAPL', D);
  assert.equal(r.state, 'partial');
  assert.equal(D.full.AAPL, undefined);
  assert.ok(D.fin.AAPL);
});

test('headlines an aggregator republished under its own name are left out, so only original publishers show', async () => {
  const rows = [
    { title: 'A', site: 'Reuters', publishedDate: '2026-12-15 09:00:00', url: 'https://a.test', source: 'x' },
    { title: 'B', site: 'Yahoo Finance', publishedDate: '2026-12-15 08:00:00', url: 'https://b.test' },
    { title: 'C', site: 'yahoo.com', publishedDate: '2026-12-15 07:00:00', url: 'https://c.test' },
  ];
  const api = fakeApi({ 'content:news': json(rows) });
  const D = emptyData();
  await loadSections(api.get, ['news'], CTX, D);
  await loadCompany(api.get, 'MSFT', D);
  assert.deepEqual(D.news.ALL.map((n) => n.title), ['A']);
  assert.deepEqual(D.news.MSFT.map((n) => n.title), ['A']);
});

test('a symbol the API does not know is reported as not found', async () => {
  const notFound = json({ error: 'Symbol not found' }, 404);
  const api = fakeApi({ 'company:analysis': notFound, 'financials:all': notFound, 'model-data:': notFound, 'content:news': json([]) });
  const r = await loadCompany(api.get, 'ZZZZ', emptyData());
  assert.equal(r.state, 'empty');
});

test('price history for one symbol and range is loaded once and reused', async () => {
  const api = fakeApi();
  const D = emptyData();
  const a = await loadBars(api.get, 'AAPL', '1Y', D);
  const n = api.calls.length;
  await loadBars(api.get, 'AAPL', '1Y', D);
  assert.equal(api.calls.length, n);
  assert.equal(a.state, 'fresh');
  assert.deepEqual(D.bars.AAPL['1Y'], golden.full.AAPL.ch['1Y']);
});

test('quotes for symbols the page does not have yet are fetched together and joined to the company list', async () => {
  const known = [{ symbol: 'AAPL', price: 1 }];
  const api = fakeApi({ 'market:quote': (p) => json(p.symbol.split(',').filter((s) => s !== 'ZZZZ').map((s) => ({ symbol: s, name: s + ' Inc', price: 10, source: 'x' }))) });
  const D = emptyData();
  D.quotes.push(...known);
  const r = await loadQuotes(api.get, ['AAPL', 'MSFT', 'ZZZZ', '^GSPC', 'msft'], D);
  assert.equal(r.state, 'fresh');
  assert.deepEqual(api.calls, ['/api/market?type=quote&symbol=MSFT%2CZZZZ']); // known ones and indices are not asked for again
  assert.deepEqual(D.quotes.map((q) => q.symbol), ['AAPL', 'MSFT']);
  assert.ok(!('source' in D.quotes[1]));
  assert.deepEqual(r.missing, ['ZZZZ']);
  const n = api.calls.length;
  await loadQuotes(api.get, ['MSFT'], D);
  assert.equal(api.calls.length, n); // nothing new to ask
});

test('a single symbol comes back from the feed as one object, not a list, and is still joined to the company list', async () => {
  const api = fakeApi({ 'market:quote': (p) => json({ symbol: p.symbol, name: p.symbol + ' Inc', price: 10, source: 'x' }) });
  const D = emptyData();
  const r = await loadQuotes(api.get, ['TM'], D);
  assert.equal(r.state, 'fresh');
  assert.deepEqual(D.quotes.map((q) => q.symbol), ['TM']);
  assert.ok(!('source' in D.quotes[0]));
  assert.deepEqual(r.missing, []);
});

test('an unknown single symbol (the feed answers with an error object) is reported missing and adds nothing', async () => {
  const api = fakeApi({ 'market:quote': () => json({ error: 'Symbol not found' }) });
  const D = emptyData();
  const r = await loadQuotes(api.get, ['ZZZZQ'], D);
  assert.deepEqual(D.quotes, []);
  assert.deepEqual(r.missing, ['ZZZZQ']);
});

test('bars loaded after the company page appear on that page without reloading it', async () => {
  const api = fakeApi();
  const D = emptyData();
  await loadCompany(api.get, 'AAPL', D);
  const held = D.full.AAPL.ch;
  await loadBars(api.get, 'AAPL', '1M', D);
  await loadBars(api.get, 'AAPL', '5Y', D);
  assert.equal(D.full.AAPL.ch, held);
  assert.deepEqual(Object.keys(held).sort(), ['1M', '5Y']);
});

test('the "as of" time is the time of the prices, and a load that brought none does not move it', async () => {
  const D = emptyData();
  await loadSections(fakeApi().get, ['quotes'], { watch: [] }, D);
  const stamped = D.fetchedAt;
  assert.ok(stamped);
  await new Promise((r) => setTimeout(r, 5));
  await loadSections(fakeApi().get, ['sectors'], {}, D);
  assert.equal(D.fetchedAt, stamped); // something else loading does not make the prices newer
  const down = createDataStore({ fetchImpl: async () => json({ error: 'down' }, 503), retryDelayMs: 0 });
  await loadSections(down.get, ['quotes'], { watch: [] }, D);
  assert.equal(D.fetchedAt, stamped); // nor does a failed refresh
});

test('a quote with no price is treated as not found', async () => {
  const api = fakeApi({ 'market:quote': (p) => json({ symbol: p.symbol, name: p.symbol, dividendYield: null }) });
  const D = emptyData();
  const r = await loadQuotes(api.get, ['BRK.B'], D);
  assert.deepEqual(D.quotes, []);
  assert.deepEqual(r.missing, ['BRK.B']);
});

test('one company’s headlines can be loaded on their own', async () => {
  const api = fakeApi({ 'content:news': (p) => json([{ title: p.symbol + ' news', site: 'Reuters', publishedDate: '2026-12-15T10:00:00Z', url: 'https://x', image: 'y' }, { title: 'republished', site: 'Yahoo Finance', publishedDate: '2026-12-15T10:00:00Z' }]) });
  const D = emptyData();
  await loadNews(api.get, 'nvda', D);
  assert.deepEqual(D.news.NVDA.map((n) => n.title), ['NVDA news']);
  assert.ok(!('image' in D.news.NVDA[0]));
  assert.deepEqual(api.calls, ['/api/content?type=news&symbol=NVDA']);
  await loadNews(api.get, 'NVDA', D);
  assert.equal(api.calls.length, 1);
});

test('one company’s statements can be loaded on their own, once', async () => {
  const api = fakeApi();
  const D = emptyData();
  await loadFinancials(api.get, 'msft', D);
  assert.ok(D.fin.MSFT);
  assert.equal(api.calls.length, 1);
  assert.match(api.calls[0], /^\/api\/financials\?symbol=MSFT&type=all$/);
  await loadFinancials(api.get, 'MSFT', D);
  assert.equal(api.calls.length, 1);
});

test('the earnings calendar asks for recent results and a season ahead', async () => {
  const api = fakeApi({ 'company:earnings': json([]) });
  await loadSections(api.get, ['earnings'], { today: '2026-12-21' }, emptyData());
  assert.equal(api.calls[0], '/api/company?type=earnings&from=2026-11-30&to=2027-03-01');
});

test('a row whose symbol is not a ticker never reaches the page', async () => {
  const rows = [{ symbol: 'AAPL', price: 1, marketCap: 1, changePercent: 0, name: 'Apple' }, { symbol: '<img src=x>', price: 1, marketCap: 1, changePercent: 0, name: 'bad' }, { symbol: 'BRK-B', price: 1, marketCap: 1, changePercent: 0, name: 'ok' }];
  const D = emptyData();
  await loadSections(fakeApi({ 'market:heatmap': json(rows) }).get, ['heat'], {}, D);
  assert.deepEqual(D.heat.map((r) => r.symbol), ['AAPL', 'BRK-B']);
});
