// Turns the bars the chart API returns into what PriceChart draws, and labels its axis. Everything is shown in
// New York time: that is the market's clock, and Polygon's daily bars are stamped at midnight there, so a viewer
// on the west coast would otherwise see each daily bar dated one day early.

const MARKET_TZ = 'America/New_York';
const INTRADAY = ['1D', '1W'];

export const isIntraday = (timeframe) => INTRADAY.includes(timeframe);

// Oldest first, with the candle range the chart needs. Daily and longer charts keep the last bar of each calendar
// day; intraday charts keep every bar (collapsing them would turn a whole session into one point).
export function prepareBars(raw, timeframe) {
  if (!Array.isArray(raw)) return [];
  const bars = raw
    .filter((b) => b && Number.isFinite(b.t) && Number.isFinite(b.c))
    .sort((a, b) => a.t - b.t);

  let kept = bars;
  if (!isIntraday(timeframe)) {
    const byDay = new Map();
    bars.forEach((bar) => byDay.set(new Date(bar.t).toISOString().split('T')[0], bar));
    kept = Array.from(byDay.values());
  }
  return kept.map((bar) => ({
    t: bar.t, o: bar.o, h: bar.h, l: bar.l, c: bar.c, v: bar.v, candleRange: [bar.l, bar.h],
  }));
}

export function formatChartTick(tick, timeframe) {
  if (!tick) return '';
  const d = new Date(tick);
  if (isIntraday(timeframe)) {
    const time = d.toLocaleTimeString('en-US', { timeZone: MARKET_TZ, hour: '2-digit', minute: '2-digit', hour12: false });
    // A week of hourly bars repeats the same clock times every day, so 1W labels also name the weekday.
    if (timeframe === '1W') {
      return `${d.toLocaleDateString('en-US', { timeZone: MARKET_TZ, weekday: 'short' })} ${time}`;
    }
    return time;
  }
  if (['1M', '3M'].includes(timeframe)) {
    return d.toLocaleDateString('en-US', { timeZone: MARKET_TZ, month: 'short', day: 'numeric' });
  }
  return d.toLocaleDateString('en-US', { timeZone: MARKET_TZ, month: 'short', year: '2-digit' });
}

export function formatChartTooltipTime(t, timeframe) {
  const d = new Date(t);
  if (isIntraday(timeframe)) {
    return d.toLocaleString('en-US', {
      timeZone: MARKET_TZ, month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false,
    });
  }
  return d.toLocaleDateString('en-US', { timeZone: MARKET_TZ, month: 'short', day: 'numeric', year: 'numeric' });
}
