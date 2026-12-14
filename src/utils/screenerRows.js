// Filtering and sorting for the screener table. A row with no value for a field the user has filtered on is left
// out (it cannot be shown to pass); the old code read a missing value as 0, which made "max P/E 50" match
// everything and "min P/E 10" match nothing.

const TEXT_KEYS = ['symbol', 'name'];

// A filter box's text as a number, or null when it is empty or not a number (such a bound is ignored).
const bound = (text) => {
  if (text == null || String(text).trim() === '') return null;
  const n = parseFloat(text);
  return Number.isFinite(n) ? n : null;
};

// Which row field each filter box applies to, and the unit the box is entered in (market cap in $B, volume in M).
const FIELDS = [
  { field: 'price', min: 'minPrice', max: 'maxPrice', scale: 1 },
  { field: 'changesPercentage', min: 'minChange', max: 'maxChange', scale: 1 },
  { field: 'marketCap', min: 'minMarketCap', max: 'maxMarketCap', scale: 1e9 },
  { field: 'pe', min: 'minPE', max: 'maxPE', scale: 1 },
  { field: 'volume', min: 'minVolume', max: null, scale: 1e6 },
];

export function filterRows(rows, filters = {}) {
  const active = FIELDS
    .map((f) => ({ ...f, lo: bound(filters[f.min]), hi: f.max ? bound(filters[f.max]) : null }))
    .filter((f) => f.lo != null || f.hi != null);
  if (active.length === 0) return rows;

  return rows.filter((row) => active.every(({ field, lo, hi, scale }) => {
    const raw = row[field];
    if (raw == null || !Number.isFinite(Number(raw))) return false;
    const n = Number(raw);
    if (lo != null && n < lo * scale) return false;
    if (hi != null && n > hi * scale) return false;
    return true;
  }));
}

const isMissing = (v) => v == null || (typeof v === 'number' && !Number.isFinite(v));

// A sorted copy. Rows with no value in the column are always last, whichever way it is sorted.
export function sortRows(rows, key, dir = 'desc') {
  if (!key) return rows.slice();
  const sign = dir === 'asc' ? 1 : -1;
  const text = TEXT_KEYS.includes(key);
  return rows
    .map((row, i) => ({ row, i, v: text ? row[key] : (row[key] == null ? null : Number(row[key])) }))
    .sort((a, b) => {
      const am = isMissing(a.v) || a.v === '';
      const bm = isMissing(b.v) || b.v === '';
      if (am || bm) return am === bm ? a.i - b.i : am ? 1 : -1;
      const cmp = text ? String(a.v).localeCompare(String(b.v)) : a.v - b.v;
      return cmp !== 0 ? sign * cmp : a.i - b.i;
    })
    .map((x) => x.row);
}

// What clicking a column header does: a new number column sorts high to low, a new text column A to Z,
// and clicking the active column flips it.
export function nextSort(current, key) {
  if (current && current.key === key) return { key, dir: current.dir === 'desc' ? 'asc' : 'desc' };
  return { key, dir: TEXT_KEYS.includes(key) ? 'asc' : 'desc' };
}
