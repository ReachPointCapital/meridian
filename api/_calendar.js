// Calendar data helpers (see test/calendar.test.js): estimated US economic events, earnings rows from FMP's
// current /stable/earnings-calendar, and IPO rows from SEC EDGAR filings.
// All date arithmetic is UTC, so results do not depend on the server's timezone (the old code mixed local-time
// getDay() with UTC ISO strings and put "Thursday" jobless claims on Fridays on any non-UTC machine).

const { FOMC_2026 } = require('./_macro');

const iso = (d) => d.toISOString().slice(0, 10);
const utc = (y, m, d) => new Date(Date.UTC(y, m, d));

// Rules of thumb, not a schedule: every event produced here is labelled "(est.)" and flagged estimated: true.
const RECURRING = [
  { event: 'Nonfarm Payrolls', impact: 'High', rule: 'first-friday' },
  { event: 'Initial Jobless Claims', impact: 'Medium', rule: 'thursday' },
  { event: 'ISM Manufacturing PMI', impact: 'Medium', day: 1 },
  { event: 'CPI Release', impact: 'High', day: 12 },
  { event: 'PPI Release', impact: 'Medium', day: 14 },
  { event: 'Retail Sales', impact: 'Medium', day: 16 },
  { event: 'Housing Starts', impact: 'Low', day: 18 },
  { event: 'Consumer Confidence', impact: 'Medium', day: 25 },
  { event: 'GDP Estimate', impact: 'High', day: 28 },
  { event: 'PCE Price Index', impact: 'High', day: 30 },
];

function makeEvent(rule, date) {
  return {
    event: `${rule.event} (est.)`, date, country: 'US', impact: rule.impact,
    estimate: null, previous: null, actual: null, estimated: true,
  };
}

function recurringEstimates(from, to) {
  const start = new Date(`${from}T00:00:00Z`);
  const end = new Date(`${to}T00:00:00Z`);
  const events = [];

  for (let d = new Date(start); d <= end; d = new Date(d.getTime() + 86400000)) {
    const dow = d.getUTCDay();
    for (const rule of RECURRING) {
      if (rule.rule === 'thursday' && dow === 4) events.push(makeEvent(rule, iso(d)));
      if (rule.rule === 'first-friday' && dow === 5 && d.getUTCDate() <= 7) events.push(makeEvent(rule, iso(d)));
    }
  }

  // Fixed-day events: look one month back too, because a weekend date moves forward into the next month.
  for (let y = start.getUTCFullYear(), m = start.getUTCMonth() - 1; utc(y, m, 1) <= end; m++) {
    for (const rule of RECURRING.filter((r) => r.day)) {
      const lastDay = utc(y, m + 1, 0).getUTCDate();
      let when = utc(y, m, Math.min(rule.day, lastDay));
      if (when.getUTCDay() === 6) when = new Date(when.getTime() + 2 * 86400000);
      if (when.getUTCDay() === 0) when = new Date(when.getTime() + 86400000);
      if (when >= start && when <= end) events.push(makeEvent(rule, iso(when)));
    }
  }

  return events.sort((a, b) => a.date.localeCompare(b.date) || a.event.localeCompare(b.event));
}

// Official FOMC decision days (the one scheduled event here that is not an estimate).
function fomcEvents(from, to) {
  return FOMC_2026.filter((date) => date >= from && date <= to).map((date) => ({
    event: 'FOMC Rate Decision', date, country: 'US', impact: 'High',
    estimate: null, previous: null, actual: null, estimated: false,
  }));
}

// FMP /stable/earnings-calendar rows -> the shape the Earnings pages read. `names` maps symbol -> { name, marketCap }.
const MAX_EARNINGS_ROWS = 400;
const US_TICKER = /^[A-Z0-9]{1,6}(-[A-Z])?$/;

// The calendar lists thousands of tickers, foreign listings and uncovered micro-caps among them. Names and market caps
// are only worth fetching for US tickers that analysts cover, and the ones expecting the most revenue go first.
function earningsSymbols(rows, max = 500) {
  if (!Array.isArray(rows)) return [];
  const best = new Map();
  for (const r of rows) {
    if (!r || !US_TICKER.test(r.symbol || '')) continue;
    if (r.epsEstimated == null && r.revenueEstimated == null) continue;
    best.set(r.symbol, Math.max(best.get(r.symbol) ?? 0, r.revenueEstimated ?? 0));
  }
  return [...best.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, max)
    .map(([symbol]) => symbol);
}

function mapFmpEarnings(rows, names = new Map()) {
  if (!Array.isArray(rows)) return [];
  const seen = new Set();
  const out = [];
  for (const r of rows) {
    if (!r || !r.symbol || !r.date) continue;
    const key = `${r.symbol}|${r.date}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const info = names.get(r.symbol) || {};
    out.push({
      symbol: r.symbol,
      name: info.name || r.symbol,
      date: r.date,
      epsEstimate: r.epsEstimated ?? null,
      epsActual: r.epsActual ?? null,
      revenueEstimate: r.revenueEstimated ?? null,
      revenueActual: r.revenueActual ?? null,
      fiscalDateEnding: r.fiscalDateEnding ?? null,
      time: 'unknown',
      marketCap: info.marketCap ?? null,
    });
  }
  // Keep the most relevant names across the whole window, then show them in date order.
  const byCap = (a, b) => (b.marketCap || 0) - (a.marketCap || 0) || a.symbol.localeCompare(b.symbol);
  return out.sort(byCap).slice(0, MAX_EARNINGS_ROWS)
    .sort((a, b) => a.date.localeCompare(b.date) || byCap(a, b));
}

// SEC EDGAR display names look like "iPower Inc.  (IPW)  (CIK 0001830072)".
function parseEdgarName(display) {
  if (!display || typeof display !== 'string') return { company: 'Unknown', symbol: '' };
  let text = display.replace(/\(CIK\s*\d+\)/i, '').trim();
  let symbol = '';
  const m = text.match(/\(([A-Z0-9.-]+(?:\s*,\s*[A-Z0-9.-]+)*)\)\s*$/);
  if (m) {
    symbol = m[1].split(',')[0].trim();
    text = text.slice(0, m.index);
  }
  return { company: text.replace(/\s+/g, ' ').trim(), symbol };
}

// Priced offerings (424B4) win over a later look at the same company's S-1; newest first.
function buildIpoRows({ prospectus = [], s1 = [] }) {
  const rows = [];
  const seen = new Set();
  const add = (hits, status) => {
    for (const hit of hits) {
      const src = (hit && hit._source) || {};
      const { company, symbol } = parseEdgarName((src.display_names && src.display_names[0]) || src.entity_name);
      const key = (symbol || company).toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      rows.push({ company, symbol, exchange: '', date: src.file_date || '', priceRange: status });
    }
  };
  add(prospectus.slice(0, 8), 'Priced');
  add(s1.slice(0, 10), 'Filed (S-1)');
  return rows.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 15);
}

// ── next report dates from the quote feed ──
// The paid calendar lists only part of the market. Every quote also says when its company next reports, so one batched
// look-up of the large companies fills the gaps.
const NY = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
function newYork(at) {
  const p = Object.fromEntries(NY.formatToParts(at).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour) + Number(p.minute) / 60 };
}
const newYorkDay = (at = new Date()) => newYork(at).date;

// { date, time: 'bmo' | 'amc' | 'unknown', estimated } for the report ahead, or null. A time of day is stated only
// once the company has confirmed the date.
function nextReport(quote, today) {
  const raw = quote && (quote.earningsTimestampStart ?? quote.earningsTimestamp);
  if (raw == null) return null;
  const at = raw instanceof Date ? raw : new Date(typeof raw === 'number' && raw < 1e12 ? raw * 1000 : raw);
  if (Number.isNaN(at.getTime())) return null;
  const { date, hour } = newYork(at);
  if (today && date < today) return null;
  const estimated = quote.isEarningsDateEstimate !== false;
  return { date, time: estimated ? 'unknown' : hour < 9.5 ? 'bmo' : hour >= 16 ? 'amc' : 'unknown', estimated };
}

function quoteEarningsRows(quotes, { from, to, today }) {
  const rows = [];
  for (const q of quotes || []) {
    if (!q || !q.symbol) continue;
    const next = nextReport(q, today);
    if (!next || next.date < from || next.date > to) continue;
    rows.push({
      symbol: q.symbol, name: q.longName || q.shortName || q.symbol, date: next.date,
      epsEstimate: null, epsActual: null, revenueEstimate: null, revenueActual: null, fiscalDateEnding: null,
      time: next.time, marketCap: q.marketCap ?? null, estimated: next.estimated,
    });
  }
  return rows;
}

// The calendar's own row wins (it carries the estimates). A quote row is added only when the calendar has nothing for
// that company around that date, so last quarter's report never hides the next one.
const NEAR_DAYS = 30;
function mergeEarnings(listed, quoted, max = 600) {
  const out = (listed || []).map((r) => ({ ...r }));
  const apart = (a, b) => Math.abs(Date.parse(a) - Date.parse(b)) / 86400000;
  for (const q of quoted || []) {
    const near = out.filter((r) => r.symbol === q.symbol && apart(r.date, q.date) < NEAR_DAYS);
    if (!near.length) out.push(q);
    else for (const r of near) if (r.date === q.date && (!r.time || r.time === 'unknown')) r.time = q.time;
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || (b.marketCap || 0) - (a.marketCap || 0)).slice(0, max);
}

// A quote row has a date but no forecast. The per-company lookup has one, but costs a request each, so only the soonest
// reports (largest first within a day) are asked for.
function needingEstimates(rows, today, max) {
  return rows.filter((r) => r.date >= today && r.epsEstimate == null)
    .sort((a, b) => a.date.localeCompare(b.date) || (b.marketCap || 0) - (a.marketCap || 0))
    .slice(0, max)
    .map((r) => r.symbol);
}

// `bySymbol` holds each company's calendar entry. It is used only when it describes the same report (within a few days),
// and the calendar's own estimate is kept when there is one.
function fillEstimates(rows, bySymbol) {
  const number = (v) => (Number.isFinite(v) ? v : null);
  return rows.map((r) => {
    const entry = bySymbol.get(r.symbol);
    const when = entry && entry.earningsDate && entry.earningsDate[0];
    if (!when || Math.abs(Date.parse(newYorkDay(new Date(when))) - Date.parse(r.date)) > 3 * 86400000) return r;
    return { ...r, epsEstimate: r.epsEstimate ?? number(entry.earningsAverage), revenueEstimate: r.revenueEstimate ?? number(entry.revenueAverage) };
  });
}

// ── cost limits ──
// The look-ups behind the calendar are the same for every date range, so they are done once per period however the
// range is varied. Callers arriving while one runs share it; a failure is not remembered.
function memo(fn, ttlMs, now = Date.now) {
  let at = -Infinity; let value; let running;
  return () => {
    if (now() - at < ttlMs) return Promise.resolve(value);
    if (!running) running = fn().then((v) => { value = v; at = now(); return v; }).finally(() => { running = undefined; });
    return running;
  };
}

// The range asked for, held to what the calendar can answer: recent results and about a quarter ahead.
const BACK_DAYS = 60;
const AHEAD_DAYS = 130;
function clampRange(from, to, today) {
  const plus = (days) => iso(new Date(Date.parse(`${today}T00:00:00Z`) + days * 86400000));
  const low = plus(-BACK_DAYS); const high = plus(AHEAD_DAYS);
  const held = (d) => (d < low ? low : d > high ? high : d);
  return [held(from || today), held(to || plus(14))];
}

module.exports = { recurringEstimates, fomcEvents, earningsSymbols, mapFmpEarnings, parseEdgarName, buildIpoRows, newYorkDay, nextReport, quoteEarningsRows, mergeEarnings, needingEstimates, fillEstimates, memo, clampRange };
