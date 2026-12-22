const { test } = require('node:test');
const assert = require('node:assert/strict');
const { sourceOrder } = require('../api/chart');

test('intraday charts ask the live source first; the paid feed lags a day on its free plan', () => {
  assert.deepEqual(sourceOrder('1D'), ['yahoo', 'polygon']);
  assert.deepEqual(sourceOrder('1W'), ['yahoo', 'polygon']);
  for (const tf of ['1M', '3M', '1Y', '5Y']) assert.deepEqual(sourceOrder(tf), ['polygon', 'yahoo']);
});
