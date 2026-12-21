import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDataStore } from '../../src/lib/datastore.mjs';

const json = (body, status = 200) => ({ ok: status >= 200 && status < 300, status, json: async () => body });
const hangs = (init) => new Promise((_, reject) => { init.signal.addEventListener('abort', () => reject(new Error('aborted'))); });

// A store wired to a scripted fetch (each call takes the next step) and a clock the test moves by hand.
function harness(script, opts = {}) {
  let clock = 1_000_000;
  const calls = [];
  const fetchImpl = (url, init) => {
    calls.push(url);
    const step = script.shift();
    if (typeof step === 'function') return step(init);
    if (step instanceof Error) return Promise.reject(step);
    return Promise.resolve(step);
  };
  const store = createDataStore({ fetchImpl, now: () => clock, retryDelayMs: 0, timeoutMs: 40, ...opts });
  return { store, calls, tick: (ms) => { clock += ms; }, clock: () => clock };
}

test('a good answer is fresh, carries its time, and is reused until it expires', async () => {
  const h = harness([json([1, 2, 3])]);
  const a = await h.store.get('/api/x', { ttlMs: 60_000 });
  assert.deepEqual([a.state, a.value, a.asOf], ['fresh', [1, 2, 3], 1_000_000]);
  h.tick(30_000);
  const b = await h.store.get('/api/x', { ttlMs: 60_000 });
  assert.equal(b.state, 'fresh');
  assert.equal(h.calls.length, 1);
});

test('after the time to live it asks again', async () => {
  const h = harness([json({ v: 1 }), json({ v: 2 })]);
  await h.store.get('/api/x', { ttlMs: 60_000 });
  h.tick(60_001);
  const b = await h.store.get('/api/x', { ttlMs: 60_000 });
  assert.deepEqual(b.value, { v: 2 });
  assert.equal(h.calls.length, 2);
});

test('callers asking for the same address at once share one request', async () => {
  const h = harness([json({ ok: 1 })]);
  const [a, b] = await Promise.all([h.store.get('/api/x'), h.store.get('/api/x')]);
  assert.equal(h.calls.length, 1);
  assert.deepEqual(a.value, b.value);
});

test('a server error is retried once and a good second answer wins', async () => {
  const h = harness([json({ error: 'down' }, 503), json({ ok: 1 })]);
  const a = await h.store.get('/api/x');
  assert.deepEqual([a.state, h.calls.length], ['fresh', 2]);
});

test('when the feed keeps failing and an older answer exists, that answer is returned as stale', async () => {
  const h = harness([json({ v: 1 }), json({}, 500), json({}, 500)]);
  await h.store.get('/api/x', { ttlMs: 1000 });
  h.tick(5000);
  const b = await h.store.get('/api/x', { ttlMs: 1000 });
  assert.deepEqual([b.state, b.value, b.asOf], ['stale', { v: 1 }, 1_000_000]);
  assert.ok(b.error);
});

test('with nothing saved, a failing feed is an error with a plain message', async () => {
  const h = harness([new Error('network down'), new Error('network down')]);
  const a = await h.store.get('/api/x');
  assert.equal(a.state, 'error');
  assert.equal(a.value, null);
  assert.ok(a.error);
});

test('an answer older than the stale limit is not shown as if it were current', async () => {
  const h = harness([json({ v: 1 }), json({}, 500), json({}, 500)]);
  await h.store.get('/api/x', { ttlMs: 1000, maxStaleMs: 10_000 });
  h.tick(20_000);
  const b = await h.store.get('/api/x', { ttlMs: 1000, maxStaleMs: 10_000 });
  assert.equal(b.state, 'error');
});

test('not found is empty, not an error, and is not retried', async () => {
  const h = harness([json({ error: 'Symbol not found' }, 404)]);
  const a = await h.store.get('/api/x');
  assert.deepEqual([a.state, a.status, h.calls.length], ['empty', 404, 1]);
});

test('a rejected request keeps the API message and is not retried', async () => {
  const h = harness([json({ error: 'Invalid symbol' }, 400)]);
  const a = await h.store.get('/api/x');
  assert.deepEqual([a.state, a.error, h.calls.length], ['error', 'Invalid symbol', 1]);
});

test('a request that never answers is cut off, retried once, then reported', async () => {
  const h = harness([hangs, hangs]);
  const started = Date.now();
  const a = await h.store.get('/api/x');
  assert.equal(a.state, 'error');
  assert.equal(h.calls.length, 2);
  assert.ok(Date.now() - started < 1000);
});

test('an empty list is reported as empty so the screen can say so', async () => {
  const h = harness([json([])]);
  const a = await h.store.get('/api/x');
  assert.deepEqual([a.state, a.value], ['empty', []]);
});

test('peek shows what is saved without asking the network', async () => {
  const h = harness([json({ v: 1 })]);
  assert.equal(h.store.peek('/api/x'), null);
  await h.store.get('/api/x');
  assert.deepEqual(h.store.peek('/api/x'), { value: { v: 1 }, asOf: 1_000_000 });
  assert.equal(h.calls.length, 1);
});

test('a page that is not JSON counts as a failure, not a crash', async () => {
  const h = harness([{ ok: true, status: 200, json: async () => { throw new SyntaxError('Unexpected token <'); } }, { ok: true, status: 200, json: async () => { throw new SyntaxError('x'); } }]);
  const a = await h.store.get('/api/x');
  assert.equal(a.state, 'error');
});
