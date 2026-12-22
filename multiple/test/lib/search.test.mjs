import { test } from 'node:test';
import assert from 'node:assert/strict';
import { foldName, rankSearch, pickMatch } from '../../src/lib/search.mjs';

const row = (symbol, type, exchange, name = symbol) => ({ symbol, type, exchange, name });
const symbols = (rows) => rows.map((r) => r.symbol);

test('a company name matches however it is punctuated or spaced', () => {
  assert.ok(foldName('The Coca-Cola Company').includes(foldName('coca cola')));
  assert.ok(foldName('McDonald’s Corporation').includes(foldName('mcdonald')));
  assert.equal(foldName('  AT&T  Inc. '), 'AT T INC');
});

test('the company outranks leveraged products and funds that only carry its name', () => {
  const google = [row('GOOP', 'ETF', 'BATS Trading'), row('DEPW', 'ETF', 'NYSEArca'), row('AVA-GOOGLE-TRACKER.ST', 'EQUITY', 'Stockholm'), row('GOOG', 'EQUITY', 'NASDAQ')];
  assert.equal(rankSearch(google, 'google')[0].symbol, 'GOOG');
  const facebook = [row('FB3.L', 'ETF', 'London'), row('3FBE.L', 'ETF', 'London'), row('META', 'EQUITY', 'NASDAQ')];
  assert.equal(rankSearch(facebook, 'facebook')[0].symbol, 'META');
});

test('an exact ticker always comes first, then US common stock before preferred shares and foreign listings', () => {
  assert.equal(rankSearch([row('SPY', 'ETF', 'NYSEArca'), row('SPYG', 'ETF', 'NYSEArca'), row('X', 'EQUITY', 'NYSE')], 'x')[0].symbol, 'X');
  assert.deepEqual(symbols(rankSearch([row('BAC-PM', 'EQUITY', 'NYSE'), row('BAC', 'EQUITY', 'NYSE')], 'bank of america')), ['BAC', 'BAC-PM']);
  assert.deepEqual(symbols(rankSearch([row('SHOP.TO', 'EQUITY', 'Toronto'), row('SHOP', 'EQUITY', 'NASDAQ')], 'shopify')), ['SHOP', 'SHOP.TO']);
});

test('rows that rank the same keep the feed order, and bad input gives no rows', () => {
  assert.deepEqual(symbols(rankSearch([row('BRK-B', 'EQUITY', 'NYSE'), row('BRK-A', 'EQUITY', 'NYSE')], 'berkshire')), ['BRK-B', 'BRK-A']);
  assert.deepEqual(rankSearch(null, 'a'), []);
  assert.deepEqual(rankSearch([null, { name: 'no symbol' }], 'a'), []);
});

test('a typed name opens a company only when the feed really matched it', () => {
  const nonsense = [row('BAC', 'EQUITY', 'NYSE', 'Bank of America Corporation'), row('F', 'EQUITY', 'NYSE', 'Ford Motor Company')];
  assert.equal(pickMatch(nonsense, 'foo bar'), null);
  const google = [row('GOOP', 'ETF', 'BATS Trading', 'Kurv Google ETF'), row('GOOG', 'EQUITY', 'NASDAQ', 'Alphabet Inc.')];
  assert.equal(pickMatch(google, 'google'), 'GOOG'); // the company is renamed, the fund says why it matched
  assert.equal(pickMatch([row('KO', 'EQUITY', 'NYSE', 'The Coca-Cola Company')], 'coca cola'), 'KO');
  assert.equal(pickMatch([row('F', 'EQUITY', 'NYSE', 'Ford Motor Company')], 'f'), 'F');
  assert.equal(pickMatch([], 'anything'), null);
});
