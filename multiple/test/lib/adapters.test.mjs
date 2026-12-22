import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  bars, stripSource, adaptFull, adaptFear, adaptEarnings, adaptNews, adaptHeat, adaptSectors, unifyQuotes, adaptHistory,
} from '../../src/lib/adapters.mjs';

// The saved API answers (what the live API returns) and the page data the old build script made from them.
// The adapters are the same transformation done in the browser, so they must reproduce it exactly.
const FIX = new URL('../fixtures/snapshot-2026-12-15/', import.meta.url);
const raw = (name) => JSON.parse(readFileSync(new URL(name, FIX), 'utf8'));
const golden = JSON.parse(readFileSync(new URL('../fixtures/golden-D-2026-12-15.json', import.meta.url), 'utf8'));
const FULL = ['AAPL', 'MSFT', 'NVDA', 'AMZN', 'TSLA', 'GOOG', 'META', 'AMD'];
const TFS = ['1M', '3M', '1Y', '5Y'];

const rawFull = (s) => ({
  an: raw(`an_${s}.json`),
  peers: raw(`peers_${s}.json`),
  charts: Object.fromEntries(TFS.map((tf) => [tf, raw(`ch_${s}_${tf}.json`)])),
});

test('chart bars keep time, close and volume whichever feed shape they came in', () => {
  assert.deepEqual(
    bars([{ v: 5, vw: 1, o: 1, c: 2, h: 3, l: 0, t: 99, n: 1 }, { t: 100, o: 1, h: 2, l: 1, c: 3, v: null }]),
    [{ t: 99, c: 2, v: 5 }, { t: 100, c: 3, v: 0 }],
  );
  assert.deepEqual(bars(null), []);
  assert.deepEqual(bars(raw('spy_1Y.json')), golden.spy);
  assert.deepEqual(bars(raw('ch_SPY_5Y.json')), golden.spyLong);
});

test('a full company page is rebuilt exactly as the old build made it, for all eight companies', () => {
  for (const s of FULL) assert.deepEqual(adaptFull(rawFull(s)), golden.full[s], s);
});

test('a company with no peers or no earnings still builds, with empty lists', () => {
  const a = rawFull('AAPL');
  const out = adaptFull({ ...a, peers: { peers: [] }, an: { ...a.an, earnings: undefined } });
  assert.deepEqual(out.peers, []);
  assert.equal(out.earnings, undefined);
  assert.deepEqual(adaptFull({ ...a, peers: null }).peers, []);
});

test('fear and greed is rebuilt exactly, with its seven parts and a thinned history', () => {
  assert.deepEqual(adaptFear(raw('feargreed.json')), golden.fear);
});

test('earnings from two ranges merge by company and date and sort by date then size', () => {
  assert.deepEqual(adaptEarnings(raw('earnings.json'), raw('earnings_wide.json')), golden.earnings);
  assert.deepEqual(adaptEarnings(raw('earnings.json')).length > 0, true);
});

test('headlines keep title, publisher and date, capped per list, with the publisher filter applied after the cap', () => {
  const dropYahoo = (site) => /yahoo/i.test(site);
  const out = { ALL: adaptNews(raw('news.json'), { limit: 40, dropSite: dropYahoo }) };
  for (const s of FULL) out[s] = adaptNews(raw(`news_${s}.json`), { limit: 30, dropSite: dropYahoo });
  assert.deepEqual(out, golden.news);
});

test('headlines are all kept unless the caller says to drop a publisher, and extra fields are opt-in', () => {
  const rows = [{ title: 'a', site: 'Yahoo Finance', publishedDate: 'd', url: 'u', text: 't' }, { title: 'b', site: 'Reuters', publishedDate: 'd2' }];
  assert.deepEqual(adaptNews(rows, { limit: 10 }).map((r) => r.site), ['Yahoo Finance', 'Reuters']);
  assert.deepEqual(adaptNews(rows, { limit: 10 })[0], { title: 'a', site: 'Yahoo Finance', publishedDate: 'd' });
  assert.deepEqual(adaptNews(rows, { limit: 10, keep: ['title', 'url'] })[0], { title: 'a', url: 'u' });
  assert.deepEqual(adaptNews(null, { limit: 10 }), []);
});

test('the heat map keeps priced companies and the five fields it draws', () => {
  // The saved snapshot's heat map was unified with the other lists afterwards (tested below), so compare what this step owns:
  // the same companies in the same order, each with exactly the five fields.
  const out = adaptHeat(raw('heatmap.json'));
  assert.deepEqual(out.map((h) => h.symbol), golden.heat.map((h) => h.symbol));
  for (const h of out) assert.deepEqual(Object.keys(h), ['symbol', 'name', 'marketCap', 'price', 'changePercent']);
  assert.deepEqual(adaptHeat([{ symbol: 'X', name: 'x', marketCap: 1, price: null, changePercent: 1 }]), []);
  assert.deepEqual(adaptHeat(null), []);
});

test('sectors keep the name and the day move only', () => {
  assert.deepEqual(adaptSectors(raw('sectors.json')), golden.sectors);
});

test('source tags and images are stripped from rows, and non-rows pass through', () => {
  assert.deepEqual(stripSource([{ a: 1, source: 's', image: 'i' }, 5]), [{ a: 1 }, 5]);
  assert.deepEqual(stripSource(null), []);
  assert.deepEqual(stripSource(raw('idx_q.json')), golden.idx);
  assert.deepEqual(stripSource(raw('crypto.json')), golden.crypto);
  assert.deepEqual(stripSource(raw('forex.json')), golden.forex);
  assert.deepEqual(stripSource(raw('commodities.json')), golden.commodities);
  assert.deepEqual(stripSource(raw('centralbanks.json')), golden.centralBanks);
});

test('one quote per ticker is used across every panel, exactly as the old build unified them', () => {
  const full = Object.fromEntries(FULL.map((s) => [s, adaptFull(rawFull(s))]));
  const input = {
    quotes: stripSource(raw('watch_q.json')),
    heat: adaptHeat(raw('heatmap.json')),
    losers: raw('losers.json'),
    gainers: raw('gainers.json'),
    actives: raw('actives.json'),
    shorts: raw('shorts.json'),
    macro: raw('macro.json'),
    globalIndices: stripSource(raw('globalindices.json')),
    full,
  };
  const before = JSON.stringify(input);
  const out = unifyQuotes(input);
  for (const k of ['quotes', 'heat', 'losers', 'gainers', 'actives', 'shorts', 'globalIndices']) assert.deepEqual(out[k], golden[k], k);
  assert.equal(JSON.stringify(input), before, 'the inputs are left untouched');
});

test('unifying quotes tolerates a company that appears in no list, and missing lists', () => {
  const out = unifyQuotes({ full: { ZZZ: { quote: { price: 5 } } } });
  assert.deepEqual(out.full.ZZZ.quote, { price: 5 });
  assert.deepEqual(out.quotes, []);
});

test('batch history becomes sparklines, day numbers and base prices keyed by symbol', () => {
  const out = adaptHistory({ AAPL: { c: [1, 2], d: [100, 101], b: [1, 1, 1, 1] }, '^TNX': undefined, BAD: { c: [1] } });
  assert.deepEqual(out, { spark: { AAPL: [1, 2] }, sparkDays: { AAPL: [100, 101] }, base: { AAPL: [1, 1, 1, 1] } });
  assert.deepEqual(adaptHistory(null), { spark: {}, sparkDays: {}, base: {} });
});

test('a reported result and an unconfirmed date survive the adapter', () => {
  const [a, b] = adaptEarnings([
    { symbol: 'NKE', date: '2026-12-17', epsEstimate: 0.6, epsActual: 0.78, revenueActual: 12, estimated: false },
    { symbol: 'JPM', date: '2027-01-14', epsEstimate: null, epsActual: null, estimated: true },
  ]);
  assert.equal(a.epsActual, 0.78);
  assert.equal(a.revenueActual, 12);
  assert.ok(!('estimated' in a));
  assert.equal(b.estimated, true);
  assert.ok(!('epsActual' in b));
});
