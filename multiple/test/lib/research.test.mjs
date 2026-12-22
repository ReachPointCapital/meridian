import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rsi, macd, technicalRows, riskFlags, noFlagNote } from '../../src/lib/research.mjs';
import { toCsv } from '../../src/lib/csv.mjs';
import { compareList } from '../../src/lib/compare.mjs';

const up = Array.from({ length: 40 }, (_, i) => 100 + i);
const flatThenDown = [...Array(30).fill(100), 99, 98, 97, 96, 95, 94, 93, 92, 91, 90];

test('RSI reads 100 in a straight rise, low in a fall, and nothing without enough days', () => {
  assert.equal(Math.round(rsi(up)), 100);
  assert.ok(rsi(flatThenDown) < 10);
  assert.equal(rsi([1, 2, 3]), null);
});

test('MACD is positive above the longer average and needs 35 days', () => {
  const m = macd(up);
  assert.ok(m.line > 0 && m.signal > 0);
  assert.equal(macd(up.slice(0, 30)), null);
});

test('technical rows state what the figures show, and only those that exist', () => {
  const rows = technicalRows({ price: 139, priceAvg50: 120, priceAvg200: 110, volume: 30, avgVolume: 10 }, up);
  const by = Object.fromEntries(rows.map((r) => [r.label, r]));
  assert.match(by['RSI (14 days)'].note, /above 70/);
  assert.match(by.MACD.note, /signal line/);
  assert.equal(by['Volume vs average'].value, '3.0×');
  assert.match(by['50-day vs 200-day'].note, /above/);
  assert.deepEqual(technicalRows({ price: 1 }, []), []);
});

test('risk flags are plain facts from the statements, and financial firms skip balance-sheet ratios', () => {
  const inc = [{ revenue: 100, netIncome: 5, operatingIncome: 10 }, { revenue: 80, netIncome: -2, operatingIncome: 1 }];
  const flags = riskFlags({ inc, cf: [{ freeCashFlow: -1 }], bs: [{ totalDebt: 50, totalStockholdersEquity: 10, totalCurrentAssets: 5, totalCurrentLiabilities: 10 }], shortFloat: 0.2, sector: 'Technology' });
  assert.deepEqual(flags.map((f) => f.label), ['Loss in the latest year', 'Revenue fell', 'Thin operating margin', 'Negative free cash flow', 'Debt above twice equity', 'Current ratio below 1', 'High short interest']);
  const bank = riskFlags({ inc: [{ revenue: 1, netIncome: 1, operatingIncome: 1 }], cf: [{ freeCashFlow: -5 }], bs: [{ totalDebt: 50, totalStockholdersEquity: 10, totalCurrentAssets: 5, totalCurrentLiabilities: 10 }], sector: 'Financial Services' });
  assert.deepEqual(bank, []);
  assert.deepEqual(riskFlags({}), []);
});

test('CSV quotes what needs quoting, keeps numbers, and defuses spreadsheet formulas', () => {
  assert.equal(toCsv([['Ticker', 'Name'], ['A', 'Alpha, "Inc"'], ['B', '=HYPERLINK(1)'], ['C', -4.5], ['D', null]]),
    'Ticker,Name\r\nA,"Alpha, ""Inc"""\r\nB,\'=HYPERLINK(1)\r\nC,-4.5\r\nD,\r\n');
});

test('a compare address lists up to four distinct tickers, hyphenated ones intact', () => {
  assert.deepEqual(compareList('aapl,msft,brk-b,btc-usd,nvda'), ['AAPL', 'MSFT', 'BRK-B', 'BTC-USD']);
  assert.deepEqual(compareList('aapl,aapl, bad ticker!,'), ['AAPL']);
  assert.deepEqual(compareList(''), []);
});

const YEARS = [{ revenue: 10, netIncome: 1, operatingIncome: 3 }, { revenue: 12, netIncome: 2, operatingIncome: 4 }];
const SHEET = [{ totalDebt: 1, totalStockholdersEquity: 10, totalCurrentAssets: 5, totalCurrentLiabilities: 2 }];

test("the no-flag note names only the checks that had figures to run", () => {
  assert.equal(noFlagNote({ inc: YEARS, cf: [{ freeCashFlow: 1 }], bs: SHEET, shortFloat: 0.01, sector: "Technology" }),
    "No flag from these checks: profit, revenue, operating margin, free cash flow, debt, current ratio, short interest.");
  assert.equal(noFlagNote({ inc: YEARS.slice(1), sector: "Technology" }), "No flag from these checks: profit, operating margin.");
});

test("the no-flag note says which checks a lender skips", () => {
  assert.equal(noFlagNote({ inc: YEARS, cf: [{ freeCashFlow: -5 }], bs: SHEET, shortFloat: 0.01, sector: "Financial Services" }),
    "No flag from these checks: profit, revenue, operating margin, short interest. Debt and cash-flow checks are not applied to financial companies.");
});
