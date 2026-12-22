import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canonicalSymbol } from '../../src/lib/symbols.mjs';

test('class shares written with a dot become the form the feed knows', () => {
  assert.equal(canonicalSymbol('BRK.B'), 'BRK-B');
  assert.equal(canonicalSymbol(' bf.a '), 'BF-A');
});

test('exchange suffixes and ordinary symbols are left alone', () => {
  for (const s of ['SHOP.TO', 'BP.L', '000001.SS', 'BRKB.VI', 'BTC-USD', 'EURUSD=X', 'AAPL', '^GSPC']) assert.equal(canonicalSymbol(s), s);
  assert.equal(canonicalSymbol(null), '');
});
