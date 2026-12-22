import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EARNINGS_WINDOW, pickEarnings, epsSurprise, firstSpanWithReports } from '../../src/lib/earnings.mjs';

const today = '2026-12-21';
const row = (symbol, date, extra = {}) => ({ symbol, name: `${symbol} Corp`, date, epsEstimate: 1, epsActual: null, marketCap: 5e10, ...extra });
const rows = [
  row('OLD', '2026-12-03', { epsActual: 1.2 }),
  row('NKE', '2026-12-17', { epsActual: 0.8, marketCap: 2e11 }),
  row('SOON', '2026-12-23'),
  row('WEEK2', '2027-01-02'),
  row('JPM', '2027-01-14', { name: 'JPMorgan Chase & Co.', marketCap: 8e11 }),
  row('BRK-B', '2027-02-20', { marketCap: 1e12 }),
];
const symbols = (list) => list.map((r) => r.symbol);

test('the window reaches back to recent results and ahead across a whole earnings season', () => {
  assert.ok(EARNINGS_WINDOW.back >= 14);
  assert.ok(EARNINGS_WINDOW.ahead >= 63);
});

test('each date range shows its own reports', () => {
  assert.deepEqual(symbols(pickEarnings(rows, { span: 'wk', today })), ['SOON']);
  assert.deepEqual(symbols(pickEarnings(rows, { span: '2wk', today })), ['SOON', 'WEEK2']);
  assert.deepEqual(symbols(pickEarnings(rows, { span: 'all', today })), ['SOON', 'WEEK2', 'JPM', 'BRK-B']);
  assert.deepEqual(symbols(pickEarnings(rows, { span: 'past', today })), ['NKE', 'OLD']); // newest first, only with a result
});

test('the company filters and the search box narrow the list', () => {
  assert.deepEqual(symbols(pickEarnings(rows, { span: 'all', who: 'mega', today })), ['JPM', 'BRK-B']);
  assert.deepEqual(symbols(pickEarnings(rows, { span: 'all', who: 'watch', watch: ['JPM'], today })), ['JPM']);
  assert.deepEqual(symbols(pickEarnings(rows, { span: 'all', q: 'jpmorgan chase', today })), ['JPM']);
  assert.deepEqual(symbols(pickEarnings(rows, { span: 'all', q: 'brk-b', today })), ['BRK-B']);
  assert.deepEqual(pickEarnings(undefined, { today }), []);
});

test('the calendar opens on the nearest range that has reports', () => {
  assert.equal(firstSpanWithReports(rows, today), 'wk');
  assert.equal(firstSpanWithReports([row('WEEK2', '2027-01-02')], today), '2wk');
  assert.equal(firstSpanWithReports([row('JPM', '2027-01-14')], today), 'all');
  assert.equal(firstSpanWithReports([], today), 'all');
});

test('a surprise is measured against the size of the estimate, so beating a loss is positive', () => {
  assert.equal(epsSurprise(1.1, 1).toFixed(0), '10');
  assert.equal(epsSurprise(-0.5, -1).toFixed(0), '50');
  assert.equal(epsSurprise(1, 0), null);
  assert.equal(epsSurprise(null, 1), null);
});
