// WCAG contrast helpers, for text drawn on a fill whose colour is picked at run time (the Fear & Greed zones).

const DARK_TEXT = '#0a0b0e';
const LIGHT_TEXT = '#ffffff';

// '#rgb' or '#rrggbb' as [r, g, b], or null when it is not a hex colour.
function toRgb(hex) {
  if (typeof hex !== 'string') return null;
  let h = hex.trim().replace(/^#/, '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  if (!/^[0-9a-fA-F]{6}$/.test(h)) return null;
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
}

function luminance([r, g, b]) {
  const f = (c) => { const v = c / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

// WCAG contrast ratio of two hex colours, from 1 to 21.
export function contrastRatio(a, b) {
  const [hi, lo] = [luminance(toRgb(a)), luminance(toRgb(b))].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const toHex = (rgb) => `#${rgb.map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')}`;

// `foreground` as text on `background`, nudged toward black (on a light surface) or white (on a dark one) in 1% steps
// until it reaches `min`:1. The hue is kept, so a series colour stays recognisable. A colour that already passes, or
// anything that is not a hex colour, comes back untouched.
export function ensureContrast(foreground, background, min = 4.5) {
  const fg = toRgb(foreground);
  const bg = toRgb(background);
  if (!fg || !bg || contrastRatio(foreground, background) >= min) return foreground;

  const target = luminance(bg) > 0.35 ? [0, 0, 0] : [255, 255, 255];
  for (let step = 1; step <= 100; step += 1) {
    const mixed = toHex(fg.map((c, i) => c + (target[i] - c) * (step / 100)));
    if (contrastRatio(mixed, background) >= min) return mixed;
  }
  return toHex(target);
}

// Near-black or white, whichever reads better on `background`. White when the background is not a hex colour.
export function readableTextColor(background) {
  if (!toRgb(background)) return LIGHT_TEXT;
  return contrastRatio(DARK_TEXT, background) >= contrastRatio(LIGHT_TEXT, background) ? DARK_TEXT : LIGHT_TEXT;
}
