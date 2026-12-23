import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ACCOUNTS_URL, signInUrl, signInFailure, getMe, signOutRequest, deleteAccount, exportUrl, getWatchlist, putWatchlist, importLegacy, chooseWatchlist } from '../../src/lib/accounts.mjs';

const reply = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body });
const recorder = (res) => { const calls = []; const fn = async (url, init) => { calls.push({ url, init }); return typeof res === 'function' ? res(url, init) : res; }; fn.calls = calls; return fn; };

test('sign-in goes to the company sign-in page and comes back to the page the person was on', () => {
  assert.equal(ACCOUNTS_URL, 'https://reachpointcapital.com/tranche');
  assert.equal(signInUrl('https://meridian.reachpointcapital.com/analysis/aapl'), 'https://reachpointcapital.com/access/?return=https%3A%2F%2Fmeridian.reachpointcapital.com%2Fanalysis%2Faapl');
  assert.equal(exportUrl(), 'https://reachpointcapital.com/tranche/api/me/export');
});

test('a Google sign-in that could not finish says why', () => {
  assert.equal(signInFailure('cancelled'), 'Sign-in was cancelled.');
  assert.match(signInFailure('link_needed'), /already exists.*password.*Google/);
  assert.match(signInFailure('something_new'), /temporarily unavailable/);
  assert.match(signInFailure('toString'), /temporarily unavailable/);
});

test('getMe returns the signed-in person, null when nobody is, and throws when the service is down', async () => {
  const ok = recorder(reply(200, { id: 'u1', name: 'Ada', email: 'ada@example.test', csrf: 'tok' }));
  assert.deepEqual(await getMe(ok), { id: 'u1', name: 'Ada', email: 'ada@example.test', csrf: 'tok' });
  assert.equal(ok.calls[0].url, 'https://reachpointcapital.com/tranche/api/me');
  assert.equal(ok.calls[0].init.credentials, 'include'); // the cookie travels, the page never sees it
  assert.equal(await getMe(recorder(reply(401, {}))), null);
  assert.equal(await getMe(recorder(reply(404, {}))), null);
  await assert.rejects(getMe(recorder(reply(503, {}))), /503/);
  assert.equal(await getMe(recorder(reply(200, { nope: true }))), null);
});

test('the saved watchlist is an array, or null when nothing was saved; a failed read throws so it is never overwritten', async () => {
  assert.deepEqual(await getWatchlist(recorder(reply(200, { data: ['AAPL', 'TM'] }))), ['AAPL', 'TM']);
  assert.equal(await getWatchlist(recorder(reply(200, { data: null }))), null);
  await assert.rejects(getWatchlist(recorder(reply(500, {}))));
});

test('saving the watchlist sends the CSRF token and the tickers, and reports a failure', async () => {
  const f = recorder(reply(200, {}));
  await putWatchlist(['AAPL'], 'tok', f);
  assert.equal(f.calls[0].url, 'https://reachpointcapital.com/tranche/api/me/apps/meridian/watchlist');
  assert.equal(f.calls[0].init.method, 'PUT');
  assert.equal(f.calls[0].init.headers['X-Tranche-CSRF'], 'tok');
  assert.deepEqual(JSON.parse(f.calls[0].init.body), { tickers: ['AAPL'] });
  await assert.rejects(putWatchlist(['AAPL'], 'tok', recorder(reply(403, {}))));
});

test('sign-out and account deletion report whether the service accepted them', async () => {
  const out = recorder(reply(200, {}));
  assert.equal(await signOutRequest('tok', out), true);
  assert.equal(out.calls[0].init.method, 'POST');
  assert.equal(await signOutRequest('tok', recorder(reply(500, {}))), false);
  const del = recorder(reply(200, {}));
  assert.equal(await deleteAccount('tok', del), true);
  assert.equal(del.calls[0].init.method, 'DELETE');
  assert.equal(del.calls[0].init.headers['X-Tranche-CSRF'], 'tok');
});

test('a saved list wins over this browser, but an empty one never wipes the list in this browser', () => {
  assert.deepEqual(chooseWatchlist(['A', 'B'], ['C']), ['C']);
  assert.deepEqual(chooseWatchlist(['A', 'B'], []), ['A', 'B']);
  assert.deepEqual(chooseWatchlist(['A', 'B'], null), ['A', 'B']);
});

const store = (o) => (k) => (k in o ? o[k] : null);

test('importing a returning visitor’s old Meridian watchlist keeps valid tickers, upper-cased, once each', () => {
  const r = importLegacy(store({ 'meridian-watchlist': JSON.stringify(['aapl', 'TSLA', 'bad ticker!', 'TSLA', 42, '', 'BRK.B']) }));
  assert.deepEqual(r.watch, ['AAPL', 'TSLA', 'BRK.B']);
});

test('old buy and sell transactions become one holding per ticker at average cost', () => {
  const txns = [
    { id: 1, symbol: 'AAPL', shares: 10, price: 100, type: 'buy' },
    { id: 2, symbol: 'aapl', shares: '10', price: '200', type: 'buy' },
    { id: 3, symbol: 'AAPL', shares: 5, price: 300, type: 'sell' },
    { id: 4, symbol: 'MSFT', shares: 2, price: 50, type: 'buy' },
    { id: 5, symbol: 'GME', shares: 4, price: 20, type: 'buy' },
    { id: 6, symbol: 'GME', shares: 4, price: 30, type: 'sell' }, // fully sold: no holding
    { id: 7, symbol: 'XYZ', shares: -1, price: 5, type: 'buy' }, // nonsense row is skipped
    { id: 8, symbol: 'NOPE', shares: 1, price: 'abc', type: 'buy' },
    null,
  ];
  const r = importLegacy(store({ 'meridian-portfolio': JSON.stringify(txns) }));
  assert.deepEqual(r.port, [{ s: 'AAPL', q: 15, c: 150 }, { s: 'MSFT', q: 2, c: 50 }]);
});

test('a sell larger than what is held is ignored instead of making a negative position', () => {
  const r = importLegacy(store({ 'meridian-portfolio': JSON.stringify([{ symbol: 'A', shares: 1, price: 10, type: 'buy' }, { symbol: 'A', shares: 5, price: 10, type: 'sell' }]) }));
  assert.deepEqual(r.port, [{ s: 'A', q: 1, c: 10 }]);
});

test('nothing old, or something unreadable, imports nothing and does not throw', () => {
  assert.deepEqual(importLegacy(store({})), { watch: null, port: null, ack: false });
  const r = importLegacy(store({ 'meridian-watchlist': '{oops', 'meridian-portfolio': 'null', 'meridian-disclaimer-accepted': 'true' }));
  assert.deepEqual(r, { watch: null, port: null, ack: true });
});
