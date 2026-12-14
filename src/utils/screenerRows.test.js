import { filterRows, sortRows, nextSort } from './screenerRows';

// The screener treated a missing value as 0, so "Max P/E 50" matched every row (0 <= 50) and "Min P/E 10" matched
// none, and its column headers did nothing. A row with no value for a filtered field is now excluded (it cannot be
// shown to pass), and headers sort with the missing values always last.

const rows = [
  { symbol: 'AAA', name: 'Alpha Corp', price: 10, change: 1, changesPercentage: 10, volume: 5_000_000, marketCap: 2e9, pe: 12 },
  { symbol: 'BBB', name: 'Beta Inc', price: 200, change: -4, changesPercentage: -2, volume: 80_000_000, marketCap: 500e9, pe: 40 },
  { symbol: 'CCC', name: 'Gamma Ltd', price: 55, change: 0.5, changesPercentage: 1, volume: 900_000, marketCap: 30e9, pe: null },
  { symbol: 'DDD', name: 'Delta Co', price: 5, change: 0.1, changesPercentage: 2, volume: 2_000_000, marketCap: null, pe: 8 },
];
const none = { minPrice: '', maxPrice: '', minChange: '', maxChange: '', minMarketCap: '', maxMarketCap: '', minPE: '', maxPE: '', minVolume: '' };
const syms = (list) => list.map((r) => r.symbol);

test('no filters keeps every row', () => {
  expect(syms(filterRows(rows, none))).toEqual(['AAA', 'BBB', 'CCC', 'DDD']);
});

test('price and change bounds are inclusive', () => {
  expect(syms(filterRows(rows, { ...none, minPrice: '10', maxPrice: '55' }))).toEqual(['AAA', 'CCC']);
  expect(syms(filterRows(rows, { ...none, minChange: '1', maxChange: '10' }))).toEqual(['AAA', 'CCC', 'DDD']);
});

test('market cap is entered in billions', () => {
  expect(syms(filterRows(rows, { ...none, minMarketCap: '10' }))).toEqual(['BBB', 'CCC']);
  expect(syms(filterRows(rows, { ...none, maxMarketCap: '10' }))).toEqual(['AAA']);
});

test('volume is entered in millions', () => {
  expect(syms(filterRows(rows, { ...none, minVolume: '2' }))).toEqual(['AAA', 'BBB', 'DDD']);
});

test('a P/E filter keeps only rows that have a P/E in range, so "max 50" no longer matches rows with none', () => {
  expect(syms(filterRows(rows, { ...none, maxPE: '50' }))).toEqual(['AAA', 'BBB', 'DDD']);
  expect(syms(filterRows(rows, { ...none, minPE: '10' }))).toEqual(['AAA', 'BBB']);
  expect(syms(filterRows(rows, { ...none, minPE: '10', maxPE: '20' }))).toEqual(['AAA']);
});

test('a market cap filter excludes rows with no market cap instead of reading it as zero', () => {
  expect(syms(filterRows(rows, { ...none, maxMarketCap: '100' }))).toEqual(['AAA', 'CCC']);
});

test('a filter that is not set does not exclude rows that lack that value', () => {
  expect(syms(filterRows(rows, { ...none, minPrice: '1' }))).toEqual(['AAA', 'BBB', 'CCC', 'DDD']);
});

test('junk in a filter box is ignored, not treated as zero', () => {
  expect(syms(filterRows(rows, { ...none, minPrice: 'abc' }))).toEqual(['AAA', 'BBB', 'CCC', 'DDD']);
});

test('a bound of zero is a real bound', () => {
  expect(syms(filterRows(rows, { ...none, minChange: '0' }))).toEqual(['AAA', 'CCC', 'DDD']);
});

test('sorting by a number goes high to low or low to high', () => {
  expect(syms(sortRows(rows, 'price', 'desc'))).toEqual(['BBB', 'CCC', 'AAA', 'DDD']);
  expect(syms(sortRows(rows, 'price', 'asc'))).toEqual(['DDD', 'AAA', 'CCC', 'BBB']);
});

test('rows with no value are last whichever way the column is sorted', () => {
  expect(syms(sortRows(rows, 'pe', 'asc'))).toEqual(['DDD', 'AAA', 'BBB', 'CCC']);
  expect(syms(sortRows(rows, 'pe', 'desc'))).toEqual(['BBB', 'AAA', 'DDD', 'CCC']);
  expect(syms(sortRows(rows, 'marketCap', 'desc'))).toEqual(['BBB', 'CCC', 'AAA', 'DDD']);
});

test('names and symbols sort alphabetically', () => {
  expect(syms(sortRows(rows, 'name', 'asc'))).toEqual(['AAA', 'BBB', 'DDD', 'CCC']);
  expect(syms(sortRows(rows, 'symbol', 'desc'))).toEqual(['DDD', 'CCC', 'BBB', 'AAA']);
});

test('sorting does not change the list it is given, and no key keeps the feed order', () => {
  const copy = [...rows];
  sortRows(rows, 'price', 'asc');
  expect(rows).toEqual(copy);
  expect(syms(sortRows(rows, null, 'asc'))).toEqual(['AAA', 'BBB', 'CCC', 'DDD']);
});

test('clicking a number column sorts high to low first, then flips; a text column starts A to Z', () => {
  expect(nextSort({ key: null, dir: 'desc' }, 'price')).toEqual({ key: 'price', dir: 'desc' });
  expect(nextSort({ key: 'price', dir: 'desc' }, 'price')).toEqual({ key: 'price', dir: 'asc' });
  expect(nextSort({ key: 'price', dir: 'asc' }, 'price')).toEqual({ key: 'price', dir: 'desc' });
  expect(nextSort({ key: 'price', dir: 'desc' }, 'volume')).toEqual({ key: 'volume', dir: 'desc' });
  expect(nextSort({ key: 'price', dir: 'desc' }, 'name')).toEqual({ key: 'name', dir: 'asc' });
});
