const { test } = require('node:test');
const assert = require('node:assert/strict');
const { normalizeQuery } = require('../api/_validate');
const { summarizeHistory, loadHistory, MAX_HISTORY_SYMBOLS } = require('../api/_history');

const DAY = 86400000;
const T0 = Date.UTC(2026, 0, 1);
// n consecutive daily bars, closing at start, start+1, ...
const bars = (n, start = 100, step = 1) => Array.from({ length: n }, (_, i) => ({ t: T0 + i * DAY, c: start + i * step }));

test('a symbol list is validated, upper-cased and capped for the history type', () => {
  assert.deepEqual(normalizeQuery({ type: 'history', symbols: 'aapl, msft,^GSPC' }), { ok: true, query: { type: 'history', symbols: 'AAPL,MSFT,^GSPC' } });
  assert.equal(normalizeQuery({ type: 'history', symbols: 'AAPL,bad symbol' }).error, 'Invalid symbols');
  assert.equal(normalizeQuery({ type: 'history', symbols: '' }).error, 'Invalid symbols');
  assert.equal(normalizeQuery({ type: 'history' }).error, 'Invalid symbols');
  const many = Array.from({ length: MAX_HISTORY_SYMBOLS + 1 }, (_, i) => `S${i}`).join(',');
  assert.equal(normalizeQuery({ type: 'history', symbols: many }).error, 'Invalid symbols');
  const ok = Array.from({ length: MAX_HISTORY_SYMBOLS }, (_, i) => `S${i}`).join(',');
  assert.equal(normalizeQuery({ type: 'history', symbols: ok }).ok, true);
});

test('other types are not affected by the history rules', () => {
  assert.equal(normalizeQuery({ type: 'crypto' }).ok, true);
});

test('a year of daily closes becomes a three-month sparkline plus the four base prices', () => {
  const out = summarizeHistory(bars(120));
  // last bar is index 119; the window is the last 92 days, so it starts at index 27
  assert.equal(out.c.length, 93);
  assert.equal(out.c[0], 127);
  assert.equal(out.c[out.c.length - 1], 219);
  assert.equal(out.d.length, out.c.length);
  assert.equal(out.d[0], Math.floor((T0 + 27 * DAY) / DAY));
  // base = [one week back, one month back, first close of the window, first close of the year]
  assert.deepEqual(out.b, [212, 189, 127, 100]);
});

test('closes are rounded to 4 places under 10 and 2 places from 10 up, like the saved snapshot', () => {
  const out = summarizeHistory([
    { t: T0, c: 1.234567 }, { t: T0 + DAY, c: 9.87654 }, { t: T0 + 2 * DAY, c: 10.126 }, { t: T0 + 3 * DAY, c: 1234.5678 },
  ]);
  assert.deepEqual(out.c, [1.2346, 9.8765, 10.13, 1234.57]);
});

test('bars without a usable close are ignored and bars are put in date order', () => {
  const out = summarizeHistory([
    { t: T0 + 2 * DAY, c: 12 }, { t: T0, c: 10 }, { t: T0 + DAY, c: null }, { t: T0 + 3 * DAY, c: NaN }, { t: T0 + 4 * DAY, c: 14 },
  ]);
  assert.deepEqual(out.c, [10, 12, 14]);
});

test('a short history falls back to its first close for any base it does not reach', () => {
  const out = summarizeHistory(bars(10));
  assert.equal(out.c.length, 10);
  assert.deepEqual(out.b, [102, 100, 100, 100]); // 7 days back exists (index 2); 30 days back does not
});

test('fewer than two usable bars cannot draw a line', () => {
  assert.equal(summarizeHistory([]), null);
  assert.equal(summarizeHistory([{ t: T0, c: 5 }]), null);
  assert.equal(summarizeHistory(null), null);
});

test('history is gathered with a limited number of requests at once and keyed by symbol', async () => {
  let running = 0;
  let peak = 0;
  const fetchBars = async () => {
    running += 1;
    peak = Math.max(peak, running);
    await new Promise((r) => setTimeout(r, 5));
    running -= 1;
    return bars(30);
  };
  const symbols = Array.from({ length: 20 }, (_, i) => `S${i}`);
  const out = await loadHistory(symbols, fetchBars, { concurrency: 4 });
  assert.deepEqual(Object.keys(out), symbols);
  assert.ok(peak <= 4, `peak was ${peak}`);
  assert.deepEqual(Object.keys(out.S0), ['c', 'd', 'b']);
});

test('a symbol that fails is left out and the others still arrive', async () => {
  const fetchBars = async (s) => {
    if (s === 'BAD') throw new Error('no data');
    if (s === 'THIN') return bars(1);
    return bars(30);
  };
  const out = await loadHistory(['AAPL', 'BAD', 'THIN', 'MSFT'], fetchBars);
  assert.deepEqual(Object.keys(out), ['AAPL', 'MSFT']);
});

test('a symbol that never answers is dropped after the timeout instead of holding the whole call', async () => {
  const fetchBars = (s) => (s === 'SLOW' ? new Promise(() => {}) : Promise.resolve(bars(30)));
  const started = Date.now();
  const out = await loadHistory(['AAPL', 'SLOW'], fetchBars, { timeoutMs: 30 });
  assert.deepEqual(Object.keys(out), ['AAPL']);
  assert.ok(Date.now() - started < 1000);
});

test('when every symbol fails the call fails, so the page can say so instead of drawing nothing', async () => {
  await assert.rejects(loadHistory(['A', 'B'], async () => { throw new Error('down'); }), /no history/i);
});
