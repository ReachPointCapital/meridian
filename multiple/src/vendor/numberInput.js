// Text <-> number rules for the assumption boxes on the Models page, kept out of the components so they can be tested.
//
// The old boxes ran `parseFloat(text) || 0` on every keystroke: clearing a box snapped it to "0", a lone "-" snapped to "0"
// (so "-1.5" became "01.5"), "1e999" became Infinity, and nothing limited a tax rate of 200%. Here a box is only committed when
// its text is a complete number; half-typed text is left alone while the user types, and on leaving the box a bad entry falls
// back to the value it had.

// A bare number: digits with an optional fraction (or a fraction alone) and an optional exponent.
const COMPLETE = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i;
// Text that is on its way to a number: "", "-", ".", "1e", "1e-" ...
const PARTIAL = /^(\d*\.?\d*)(e[+-]?)?$/i;

// Classifies what is in a box: { state: 'empty' } | { state: 'partial' } | { state: 'invalid' } | { state: 'number', value }.
// Pasted decoration is forgiven: a leading $, a trailing % or x, thousands separators and surrounding spaces.
export function parseFieldText(text) {
  if (typeof text === 'number') return Number.isNaN(text) ? { state: 'invalid' } : { state: 'number', value: text };
  if (text == null) return { state: 'empty' };
  if (typeof text !== 'string') return { state: 'invalid' };

  let s = text.trim().replace(/,/g, '');
  if (s === '') return { state: 'empty' };

  let sign = '';
  if (s[0] === '+' || s[0] === '-') { sign = s[0]; s = s.slice(1); }
  if (s[0] === '$') s = s.slice(1);
  s = s.replace(/[%xX]$/, '');

  if (COMPLETE.test(s)) return { state: 'number', value: Number(sign + s) };
  // Something is typed but it is not finished: just a sign, just a dot, or an exponent with nothing after it.
  if (PARTIAL.test(s) && (s === '' || /[\d.]/.test(s)) && !/^e/i.test(s)) return { state: 'partial' };
  return { state: 'invalid' };
}

const limit = (n, fallback) => (typeof n === 'number' && !Number.isNaN(n) ? n : fallback);

// What to do with the text when the user is done with the box (or a value is committed live):
// { value, clamped: null | 'min' | 'max', reason: null | 'empty' | 'incomplete' | 'invalid' }.
// A box that holds no usable number keeps `fallback` (the value it had), never zero.
export function commitField(text, { min, max, fallback } = {}) {
  const lo = limit(min, -Infinity);
  const hi = limit(max, Infinity);
  const parsed = parseFieldText(text);
  if (parsed.state !== 'number') {
    return { value: fallback, clamped: null, reason: parsed.state === 'partial' ? 'incomplete' : parsed.state };
  }

  let value = parsed.value;
  let clamped = null;
  if (value > hi) { value = hi; clamped = 'max'; }
  else if (value < lo) { value = lo; clamped = 'min'; }
  if (!Number.isFinite(value)) return { value: fallback, clamped: null, reason: 'invalid' };
  if (value === 0) value = 0; // -0 -> 0
  return { value, clamped, reason: null };
}

// A number as it should appear in a box: no float noise (1.6300838795550963 -> "1.6301"), no exponent, no "-0".
// A value that is not a finite number is an empty box.
export function formatFieldValue(value, decimals = 4) {
  const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  if (typeof n !== 'number' || !Number.isFinite(n)) return '';
  if (Math.abs(n) >= 1e21) return String(n);
  let s = n.toFixed(decimals);
  if (s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, '');
  return s === '-0' ? '0' : s;
}
