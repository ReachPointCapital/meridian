const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mapScreenerQuote } = require('../api/_yahoo');

// The screener's Mkt Cap and P/E filters never matched anything because the movers feed dropped both numbers,
// even though Yahoo's screener rows carry them.

const raw = {
  symbol: 'AAPL', longName: 'Apple Inc.', shortName: 'Apple',
  regularMarketPrice: 200.5, regularMarketChange: 2.5, regularMarketChangePercent: 1.26, regularMarketVolume: 51_000_000,
  marketCap: 3_000_000_000_000, trailingPE: 31.2,
};

test('a Yahoo screener row keeps its market cap and trailing P/E for the filters', () => {
  assert.deepEqual(mapScreenerQuote(raw), {
    symbol: 'AAPL', name: 'Apple Inc.', price: 200.5, change: 2.5, changesPercentage: 1.26, volume: 51_000_000,
    marketCap: 3_000_000_000_000, pe: 31.2,
  });
});

test('a row with no P/E (a company with no earnings) says so with null, not 0', () => {
  const row = mapScreenerQuote({ ...raw, trailingPE: undefined });
  assert.equal(row.pe, null);
  assert.equal(row.marketCap, 3_000_000_000_000);
});

test('a row with no market cap says so with null', () => {
  assert.equal(mapScreenerQuote({ ...raw, marketCap: undefined }).marketCap, null);
});

test('the name falls back to the short name, then the symbol', () => {
  assert.equal(mapScreenerQuote({ ...raw, longName: undefined }).name, 'Apple');
  assert.equal(mapScreenerQuote({ ...raw, longName: undefined, shortName: undefined }).name, 'AAPL');
});
