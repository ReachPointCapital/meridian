// Display formatters shared by the Models page. Every one takes a plain number (or a numeric string, null, NaN ...) and
// returns a string, and none can print "NaN", "Infinity" or a figure too long for its cell:
//   - missing / non-finite -> an em dash
//   - an absurd magnitude  -> "n/m" (not meaningful), so one runaway input cannot blow a table apart
//   - the minus sign is always kept ("-$3.20", never "$3.20" for a loss)

const DASH = '—';
const NM = 'n/m';

// A finite number, or null. Blank strings and non-numeric text are null (Number('') would be 0).
function toNumber(v) {
  if (v == null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

// "-" for a negative figure that does not round to zero, otherwise "".
const signFor = (n, rounded) => (n < 0 && rounded !== 0 ? '-' : '');

// Compact money: $5, $1,234, $2.5M, $3.21B, $4.20T. A quadrillion or more is n/m.
export function fmtB(v) {
  const n = toNumber(v);
  if (n == null) return DASH;
  const abs = Math.abs(n);
  if (abs >= 1e15) return NM;
  if (abs >= 1e12) return `${signFor(n, 1)}$${(abs / 1e12).toFixed(2)}T`;
  if (abs >= 1e9) return `${signFor(n, 1)}$${(abs / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${signFor(n, 1)}$${(abs / 1e6).toFixed(1)}M`;
  const whole = Math.round(abs);
  if (abs >= 1e3) return `${signFor(n, whole)}$${whole.toLocaleString('en-US')}`;
  return `${signFor(n, whole)}$${whole}`;
}

// Per-share money to the cent, with the sign kept. More than a billion dollars a share is n/m. A positive price under a cent
// (a sub-penny stock) keeps four decimals rather than collapsing to $0.00.
export function fmtPS(v) {
  const n = toNumber(v);
  if (n == null) return DASH;
  const abs = Math.abs(n);
  if (abs >= 1e9) return NM;
  if (n > 0 && n < 0.01) return `$${n.toFixed(4)}`;
  const cents = Math.round(abs * 100);
  const text = (cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${signFor(n, cents)}$${text}`;
}

// Percent: 12.3%. Beyond a million percent is n/m.
export function fmtPct(v, d = 1) {
  const n = toNumber(v);
  if (n == null) return DASH;
  if (Math.abs(n) >= 1e6) return NM;
  const text = Math.abs(n).toFixed(d);
  return `${signFor(n, Number(text))}${text}%`;
}

// Multiple: 12.0x.
export function fmtX(v, d = 1) {
  const n = toNumber(v);
  if (n == null) return DASH;
  if (Math.abs(n) >= 1e5) return NM;
  const text = Math.abs(n).toFixed(d);
  return `${signFor(n, Number(text))}${text}x`;
}

// Upside / change, always signed. No figure is a dash rather than a made-up +0.0%.
export function fmtUpside(v) {
  const n = toNumber(v);
  if (n == null) return DASH;
  if (Math.abs(n) >= 1e6) return NM;
  const text = Math.abs(n).toFixed(1);
  return `${n < 0 && Number(text) !== 0 ? '-' : '+'}${text}%`;
}

// A share count (raw shares) shown in millions: 14,532M.
export function fmtShares(v) {
  const n = toNumber(v);
  if (n == null) return DASH;
  return `${Math.round(n / 1e6).toLocaleString('en-US')}M`;
}
