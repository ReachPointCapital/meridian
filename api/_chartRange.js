// Date windows and "last trading session" logic for the chart endpoint. Pure functions, so they can be tested
// without any network.

const isoDay = (d) => d.toISOString().split('T')[0];

// A UTC date `n` units before `now`, as YYYY-MM-DD.
function daysBack(now, n) { const d = new Date(now); d.setUTCDate(d.getUTCDate() - n); return isoDay(d); }
function monthsBack(now, n) { const d = new Date(now); d.setUTCMonth(d.getUTCMonth() - n); return isoDay(d); }
function yearsBack(now, n) { const d = new Date(now); d.setUTCFullYear(d.getUTCFullYear() - n); return isoDay(d); }

// "1D" means the most recent trading session, not "today": on a weekend, a holiday, before the open, or after
// ~8pm New York time (UTC has already rolled to the next day) there are no bars dated today. So ask for a week of
// five-minute bars and let lastSession() keep the latest session. A week covers the longest closure (four days).
const INTRADAY_LOOKBACK_DAYS = 7;

function getDateRange(timeframe, now = new Date()) {
  const to = isoDay(now);
  switch (timeframe) {
    case '1D': return { from: daysBack(now, INTRADAY_LOOKBACK_DAYS), to, multiplier: 5, timespan: 'minute' };
    case '1W': return { from: daysBack(now, 7), to, multiplier: 1, timespan: 'hour' };
    case '1M': return { from: monthsBack(now, 1), to, multiplier: 1, timespan: 'day' };
    case '3M': return { from: monthsBack(now, 3), to, multiplier: 1, timespan: 'day' };
    case '1Y': return { from: yearsBack(now, 1), to, multiplier: 1, timespan: 'week' };
    // One year of daily bars, for the Analysis page's indicators (the 1Y chart is weekly, too coarse for them).
    case '1YD': return { from: yearsBack(now, 1), to, multiplier: 1, timespan: 'day' };
    case '5Y': return { from: yearsBack(now, 5), to, multiplier: 1, timespan: 'week' };
    default: return { from: to, to, multiplier: 1, timespan: 'day' };
  }
}

function timeframeToYahooParams(timeframe, now = new Date()) {
  switch (timeframe) {
    case '1D': return { period1: daysBack(now, INTRADAY_LOOKBACK_DAYS), interval: '5m' };
    case '1W': return { period1: daysBack(now, 7), interval: '1h' };
    case '1M': return { period1: monthsBack(now, 1), interval: '1d' };
    case '3M': return { period1: monthsBack(now, 3), interval: '1d' };
    case '1Y': return { period1: yearsBack(now, 1), interval: '1wk' };
    case '1YD': return { period1: yearsBack(now, 1), interval: '1d' };
    case '5Y': return { period1: yearsBack(now, 5), interval: '1wk' };
    default: return { period1: isoDay(now), interval: '1d' };
  }
}

const NY = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

// { date: 'YYYY-MM-DD', minutes: minutes since midnight } in New York for an epoch-ms timestamp.
function newYorkClock(ms) {
  const p = {};
  for (const { type, value } of NY.formatToParts(new Date(ms))) p[type] = value;
  return { date: `${p.year}-${p.month}-${p.day}`, minutes: Number(p.hour) * 60 + Number(p.minute) };
}

const OPEN = 9 * 60 + 30;
const CLOSE = 16 * 60;

// Keep only the bars of the most recent New York trading day, oldest first. A day counts once its regular session
// (09:30-16:00 ET) has bars, so a quiet pre-market at 7am does not replace yesterday's full session with a few bars.
function lastSession(bars) {
  if (!Array.isArray(bars) || bars.length === 0) return [];
  const sorted = bars.filter((b) => Number.isFinite(b?.t)).sort((a, b) => a.t - b.t);
  const dated = sorted.map((bar) => ({ bar, ...newYorkClock(bar.t) }));
  const regular = dated.filter((x) => x.minutes >= OPEN && x.minutes < CLOSE);
  const pool = regular.length ? regular : dated;
  if (pool.length === 0) return [];
  const day = pool.reduce((latest, x) => (x.date > latest ? x.date : latest), pool[0].date);
  return dated.filter((x) => x.date === day).map((x) => x.bar);
}

module.exports = { getDateRange, timeframeToYahooParams, lastSession };
