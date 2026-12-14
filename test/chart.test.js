const { test } = require('node:test');
const assert = require('node:assert/strict');
const { getDateRange, timeframeToYahooParams, lastSession } = require('../api/_chartRange');

// The 1D chart used to ask Polygon for bars between today and today (UTC). On a weekend, a holiday, before the
// open, or after ~8pm New York time (when UTC rolls to the next day) there are no bars for "today", so the chart
// failed. "1D" now means the most recent trading session: fetch a few days back, then keep only the last session.

const bar = (iso, c = 100) => ({ t: Date.parse(iso), o: c, h: c, l: c, c, v: 1 });

test('1D asks for several days back so a weekend or holiday still has a last session', () => {
  const saturday = new Date('2026-12-12T15:00:00Z');
  const { from, to, multiplier, timespan } = getDateRange('1D', saturday);
  assert.equal(to, '2026-12-12');
  assert.ok(from <= '2026-12-11', `from ${from} must reach back to Friday`);
  assert.ok(from >= '2026-12-04', `from ${from} should not reach back more than a week`);
  assert.equal(multiplier, 5);
  assert.equal(timespan, 'minute');
});

test('1D reaches back past the longest market closure (a four-day weekend)', () => {
  // Tuesday after a four-day closure: Thursday is the last open day.
  const tuesday = new Date('2026-12-29T14:00:00Z');
  assert.ok(getDateRange('1D', tuesday).from <= '2026-12-24');
});

test('Yahoo gets the same wide window for 1D', () => {
  const sunday = new Date('2026-12-13T12:00:00Z');
  const { period1, interval } = timeframeToYahooParams('1D', sunday);
  assert.ok(period1 <= '2026-12-11');
  assert.equal(interval, '5m');
});

test('the other timeframes are unchanged', () => {
  const now = new Date('2026-12-14T15:00:00Z');
  assert.deepEqual(getDateRange('1W', now), { from: '2026-12-07', to: '2026-12-14', multiplier: 1, timespan: 'hour' });
  assert.deepEqual(getDateRange('1M', now), { from: '2026-11-14', to: '2026-12-14', multiplier: 1, timespan: 'day' });
  assert.deepEqual(getDateRange('1Y', now), { from: '2025-12-14', to: '2026-12-14', multiplier: 1, timespan: 'week' });
  assert.deepEqual(timeframeToYahooParams('1M', now), { period1: '2026-11-14', interval: '1d' });
});

// The 1Y chart is weekly (52 bars), but the Analysis page's RSI (14), MACD (12, 26, 9), 10-day vs 50-day volume and
// 50/200-day averages are daily measures that need about 200 closes. Fed weekly bars they were computed on the wrong
// scale and the 50/200 average never appeared. "1YD" is one year of daily bars for them.
test('1YD is one year of daily bars, from both sources', () => {
  const now = new Date('2026-12-14T15:00:00Z');
  assert.deepEqual(getDateRange('1YD', now), { from: '2025-12-14', to: '2026-12-14', multiplier: 1, timespan: 'day' });
  assert.deepEqual(timeframeToYahooParams('1YD', now), { period1: '2025-12-14', interval: '1d' });
  // and the weekly 1Y chart is untouched
  assert.deepEqual(getDateRange('1Y', now), { from: '2025-12-14', to: '2026-12-14', multiplier: 1, timespan: 'week' });
  assert.deepEqual(timeframeToYahooParams('1Y', now), { period1: '2025-12-14', interval: '1wk' });
});

test('lastSession keeps only the most recent New York trading day', () => {
  const bars = [
    bar('2026-12-10T15:00:00Z', 1), // Thu 10:00 ET
    bar('2026-12-11T14:35:00Z', 2), // Fri 09:35 ET
    bar('2026-12-11T20:55:00Z', 3), // Fri 15:55 ET
  ];
  assert.deepEqual(lastSession(bars).map((b) => b.c), [2, 3]);
});

test('lastSession uses the New York date, not the UTC date, so a 7pm ET bar stays with its own day', () => {
  const bars = [
    bar('2026-12-14T14:35:00Z', 1), // Mon 09:35 ET
    bar('2026-12-15T00:30:00Z', 2), // Mon 19:30 ET, but already Tue in UTC
  ];
  assert.deepEqual(lastSession(bars).map((b) => b.c), [1, 2]);
});

test('lastSession skips a day that only has pre-market bars and shows the last full session', () => {
  const bars = [
    bar('2026-12-11T14:35:00Z', 1), // Fri 09:35 ET, regular session
    bar('2026-12-11T20:55:00Z', 2), // Fri 15:55 ET
    bar('2026-12-14T12:05:00Z', 3), // Mon 07:05 ET, pre-market only so far
  ];
  assert.deepEqual(lastSession(bars).map((b) => b.c), [1, 2]);
});

test('lastSession shows today as soon as the regular session has begun', () => {
  const bars = [
    bar('2026-12-11T20:55:00Z', 1),
    bar('2026-12-14T12:05:00Z', 2), // Mon 07:05 ET pre-market
    bar('2026-12-14T14:30:00Z', 3), // Mon 09:30 ET opening bar
  ];
  assert.deepEqual(lastSession(bars).map((b) => b.c), [2, 3]);
});

test('lastSession copes with empty and unsorted input', () => {
  assert.deepEqual(lastSession([]), []);
  assert.deepEqual(lastSession(null), []);
  const shuffled = [bar('2026-12-11T20:55:00Z', 3), bar('2026-12-10T15:00:00Z', 1), bar('2026-12-11T14:35:00Z', 2)];
  assert.deepEqual(lastSession(shuffled).map((b) => b.c), [2, 3]);
});
