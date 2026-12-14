import { prepareBars, formatChartTick, formatChartTooltipTime, isIntraday } from './chartBars';

// PriceChart used to keep one bar per calendar day for every timeframe. For 1D (five-minute bars) and 1W (hourly
// bars) that collapsed a whole session into a single point.

const bar = (iso, c) => ({ t: Date.parse(iso), o: c - 1, h: c + 1, l: c - 2, c, v: 10 });

test('1D keeps every five-minute bar of the session', () => {
  const raw = [bar('2026-12-11T14:30:00Z', 100), bar('2026-12-11T14:35:00Z', 101), bar('2026-12-11T14:40:00Z', 102)];
  expect(prepareBars(raw, '1D').map((b) => b.c)).toEqual([100, 101, 102]);
});

test('1W keeps every hourly bar', () => {
  const raw = [bar('2026-12-10T15:00:00Z', 1), bar('2026-12-10T16:00:00Z', 2), bar('2026-12-11T15:00:00Z', 3)];
  expect(prepareBars(raw, '1W')).toHaveLength(3);
});

test('daily and longer timeframes still keep the last bar of a calendar day', () => {
  const raw = [bar('2026-12-10T05:00:00Z', 1), bar('2026-12-10T21:00:00Z', 2), bar('2026-12-11T05:00:00Z', 3)];
  expect(prepareBars(raw, '1M').map((b) => b.c)).toEqual([2, 3]);
});

test('bars come back oldest first, with the candle range the chart needs', () => {
  const out = prepareBars([bar('2026-12-11T14:35:00Z', 5), bar('2026-12-11T14:30:00Z', 4)], '1D');
  expect(out.map((b) => b.c)).toEqual([4, 5]);
  expect(out[0].candleRange).toEqual([2, 5]);
});

test('bars with no time or no close are dropped instead of crashing the chart', () => {
  const raw = [bar('2026-12-11T14:30:00Z', 4), { t: null, c: 5 }, { t: Date.parse('2026-12-11T14:35:00Z'), c: null }, null];
  expect(prepareBars(raw, '1D')).toHaveLength(1);
});

test('anything that is not a list gives an empty chart', () => {
  expect(prepareBars(null, '1D')).toEqual([]);
  expect(prepareBars({ error: 'x' }, '1M')).toEqual([]);
});

test('only 1D and 1W are intraday', () => {
  expect(['1D', '1W', '1M', '3M', '1Y', '5Y'].filter(isIntraday)).toEqual(['1D', '1W']);
});

test('intraday axis labels are New York market time, whatever time zone the viewer is in', () => {
  // The suite runs with TZ=America/Los_Angeles, so a local-time label would read 06:30.
  expect(formatChartTick(Date.parse('2026-12-11T14:30:00Z'), '1D')).toBe('09:30');
  expect(formatChartTick(Date.parse('2026-12-11T21:00:00Z'), '1W')).toBe('Fri 16:00');
});

test('a week of hourly bars repeats the same clock times every day, so the 1W axis names the weekday', () => {
  const mon = formatChartTick(Date.parse('2026-12-07T15:30:00Z'), '1W');
  const tue = formatChartTick(Date.parse('2026-12-08T15:30:00Z'), '1W');
  expect(mon).toBe('Mon 10:30');
  expect(tue).toBe('Tue 10:30');
  expect(mon).not.toBe(tue);
});

test('longer timeframes label by date', () => {
  expect(formatChartTick(Date.parse('2026-12-11T17:00:00Z'), '1M')).toBe('Dec 11');
  expect(formatChartTick(Date.parse('2026-12-11T17:00:00Z'), '5Y')).toBe('Dec 26');
  expect(formatChartTick(0, '1M')).toBe('');
});

test('the intraday tooltip carries the date and the New York time', () => {
  expect(formatChartTooltipTime(Date.parse('2026-12-11T14:30:00Z'), '1D')).toMatch(/Dec 11.*09:30/);
  expect(formatChartTooltipTime(Date.parse('2026-12-11T17:00:00Z'), '1M')).toBe('Dec 11, 2026');
});
