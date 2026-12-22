// Which reports the earnings calendar shows (see test/lib/earnings.test.mjs).
import { foldName } from './search.mjs';

// Days asked of the calendar: recent results behind, a whole reporting season ahead.
export const EARNINGS_WINDOW = { back: 21, ahead: 70 };

const after = (iso, days) => new Date(Date.parse(iso + 'T12:00:00Z') + days * 864e5).toISOString().slice(0, 10);

// span: 'past' (reported, newest first), 'wk', '2wk' or 'all' (ahead). who: 'all', 'mega' or 'watch'. q: ticker or name.
export function pickEarnings(rows, { span = 'wk', who = 'all', q = '', watch = [], today }) {
  const past = span === 'past';
  const end = span === 'wk' ? after(today, 6) : span === '2wk' ? after(today, 13) : '9999';
  const needle = foldName(q);
  const out = (rows || [])
    .filter((r) => (past ? r.date <= today && r.epsActual != null : r.date >= today && r.date <= end))
    .filter((r) => (who === 'mega' ? (r.marketCap || 0) >= 1e11 : who === 'watch' ? watch.includes(r.symbol) : true))
    .filter((r) => !needle || foldName(r.symbol).includes(needle) || foldName(r.name).includes(needle));
  return past ? out.sort((a, b) => b.date.localeCompare(a.date) || (b.marketCap || 0) - (a.marketCap || 0)) : out;
}

export const firstSpanWithReports = (rows, today) => ['wk', '2wk'].find((span) => pickEarnings(rows, { span, today }).length) || 'all';

export const epsSurprise = (actual, estimate) => (Number.isFinite(actual) && Number.isFinite(estimate) && estimate !== 0 ? ((actual - estimate) / Math.abs(estimate)) * 100 : null);
