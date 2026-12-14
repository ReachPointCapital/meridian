const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');

// chart.js takes yahooChart at load time, so the fake has to be in the module cache before chart.js is required.
let yahooBars = [];
const yahooPath = require.resolve('../api/_yahoo');
require.cache[yahooPath] = { id: yahooPath, filename: yahooPath, loaded: true, exports: { yahooChart: async () => yahooBars } };

const chart = require('../api/chart');
const { clearCache } = require('../api/_cache');

const bar = (iso, c) => ({ t: Date.parse(iso), o: c, h: c, l: c, c, v: 1 });
const THURSDAY = [bar('2026-12-10T15:00:00Z', 1), bar('2026-12-10T20:55:00Z', 2)];
const FRIDAY = [bar('2026-12-11T14:35:00Z', 3), bar('2026-12-11T20:55:00Z', 4)];

function fakeRes() {
  const headers = {};
  return {
    headers, statusCode: 200, body: undefined,
    setHeader(k, v) { headers[k.toLowerCase()] = v; },
    getHeader(k) { return headers[k.toLowerCase()]; },
    status(c) { this.statusCode = c; return this; },
    json(b) { this.body = b; return this; },
    end() { return this; },
  };
}
const req = (query) => ({ method: 'GET', query, headers: {}, socket: { remoteAddress: '9.9.9.9' } });

// Sunday 13 Dec 2026: the market was last open on Friday 11 Dec.
beforeEach((t) => {
  clearCache();
  yahooBars = [];
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-13T15:00:00Z') });
  t.mock.method(console, 'error', () => {});
});

const polygon = (t, results, status = 200) => t.mock.method(globalThis, 'fetch', async () => ({
  ok: status === 200, status, json: async () => ({ results }),
}));

test('on a Sunday the 1D chart is Friday\'s session, not an error', async (t) => {
  polygon(t, [...THURSDAY, ...FRIDAY]);
  const res = fakeRes();
  await chart(req({ symbol: 'AAPL', timeframe: '1D' }), res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.headers['x-source'], 'polygon');
  assert.deepEqual(res.body.map((b) => b.c), [3, 4]);
});

test('the Polygon request reaches back past the weekend, not just to today', async (t) => {
  polygon(t, FRIDAY);
  await chart(req({ symbol: 'AAPL', timeframe: '1D' }), fakeRes());
  const url = globalThis.fetch.mock.calls[0].arguments[0];
  const [, from, to] = url.match(/range\/5\/minute\/(\d{4}-\d{2}-\d{2})\/(\d{4}-\d{2}-\d{2})/);
  assert.equal(to, '2026-12-13');
  assert.ok(from <= '2026-12-11', `from ${from}`);
});

test('when Polygon has nothing, Yahoo\'s last session is served', async (t) => {
  polygon(t, []);
  yahooBars = [...THURSDAY, ...FRIDAY];
  const res = fakeRes();
  await chart(req({ symbol: 'AAPL', timeframe: '1D' }), res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.headers['x-source'], 'yahoo');
  assert.deepEqual(res.body.map((b) => b.c), [3, 4]);
});

test('1YD asks Polygon for daily bars over a year and returns all of them, not one session', async (t) => {
  polygon(t, [...THURSDAY, ...FRIDAY]);
  const res = fakeRes();
  await chart(req({ symbol: 'AAPL', timeframe: '1YD' }), res);
  const url = globalThis.fetch.mock.calls[0].arguments[0];
  assert.match(url, /range\/1\/day\/2025-12-13\/2026-12-13/);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body.map((b) => b.c), [1, 2, 3, 4]);
});

test('when neither source has any bars it is still an error', async (t) => {
  polygon(t, []);
  const res = fakeRes();
  await chart(req({ symbol: 'AAPL', timeframe: '1D' }), res);
  assert.equal(res.statusCode, 500);
});

test('other timeframes are not trimmed to one day', async (t) => {
  polygon(t, [...THURSDAY, ...FRIDAY]);
  const res = fakeRes();
  await chart(req({ symbol: 'AAPL', timeframe: '1W' }), res);
  assert.deepEqual(res.body.map((b) => b.c), [1, 2, 3, 4]);
});
