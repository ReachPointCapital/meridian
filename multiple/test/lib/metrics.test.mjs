import { test } from 'node:test';
import assert from 'node:assert/strict';
import { growth, epsBars, signalRows, badModelState } from '../../src/lib/metrics.mjs';

test('growth is only stated from a positive base', () => {
  assert.equal(growth(110, 100).toFixed(1), '10.0');
  assert.equal(growth(-50, 100).toFixed(1), '-150.0'); // a profit that became a loss really did fall
  assert.equal(growth(-5.4, -6.8), null); // a shrinking loss is not a percentage fall
  assert.equal(growth(2, 0), null);
  assert.equal(growth(2, undefined), null);
});

test('earnings bars are sized by magnitude, so losses draw inside the track', () => {
  const bars = epsBars([{ epsActual: -1, epsEstimate: -2 }, { epsActual: 0.5, epsEstimate: 0.25 }]);
  assert.deepEqual(bars[0], { a: 50, e: 100, aNeg: true, eNeg: true });
  assert.deepEqual(bars[1], { a: 25, e: 13, aNeg: false, eNeg: false });
  assert.deepEqual(epsBars([{ epsActual: null, epsEstimate: 0 }]), [{ a: 0, e: 0, aNeg: false, eNeg: false }]);
});

const full = { price: 110, yearHigh: 120, yearLow: 80, priceAvg50: 100, priceAvg200: 120 };

test('signals are read from the figures that exist', () => {
  const rows = signalRows(full, { recommendation: 'buy' }, [{ epsActual: 2, epsEstimate: 1 }, { epsActual: 2, epsEstimate: 1 }, { epsActual: 2, epsEstimate: 1 }, { epsActual: 0, epsEstimate: 1 }]);
  assert.deepEqual(rows.map((r) => [r.label, r.tone]), [
    ['Price vs 50-day', 'bull'], ['Price vs 200-day', 'bear'], ['52-week position', 'neu'], ['Analyst consensus', 'bull'], ['EPS surprises', 'bull'],
  ]);
});

test('a missing figure drops its signal instead of guessing bullish or bearish', () => {
  assert.deepEqual(signalRows({ price: 10 }, null, []), []);
  const rows = signalRows({ price: 10, yearHigh: 10, yearLow: 10 }, { recommendation: null }, [{ epsActual: null, epsEstimate: 1 }]);
  assert.deepEqual(rows, []);
});

test('a saved model is thrown away only when its numbers are really broken', () => {
  const ctx = { scenarios: 6, self: 'AAPL' };
  assert.equal(badModelState('dcf', { beta: 1 }, { beta: 1.1 }, ctx), false);
  assert.equal(badModelState('dcf', { beta: 'x' }, { beta: 1.1 }, ctx), true);
  assert.equal(badModelState('master', { _sc: 9 }, {}, ctx), true);
  assert.equal(badModelState('ma', { _tgt: 'AMD' }, {}, ctx), false); // a target that has not loaded yet is fine
  assert.equal(badModelState('ma', { _tgt: 'AAPL' }, {}, ctx), true);
  assert.equal(badModelState('ma', { _tgt: '<x>' }, {}, ctx), true);
  assert.equal(badModelState('ma', undefined, {}, ctx), false);
});
