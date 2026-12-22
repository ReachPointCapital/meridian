// Rows to CSV for download (see test/lib/research.test.mjs). Text that a spreadsheet would run as a formula is
// prefixed with a quote; numbers are written as numbers.
const cell = (v) => {
  if (v == null) return '';
  // Four decimals: enough for any price or ratio, without the tail floating-point arithmetic leaves.
  if (typeof v === 'number') return Number.isFinite(v) ? String(Math.round(v * 1e4) / 1e4) : '';
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export const toCsv = (rows) => rows.map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
