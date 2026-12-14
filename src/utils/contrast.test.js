import { contrastRatio, readableTextColor, ensureContrast } from './contrast';

// The Fear & Greed pill drew white text on five zone colours (pink, orange, yellow, mint, green): "FEAR" was white on
// orange at 2.8:1, and yellow and mint are worse. The text colour now follows the fill.

const ZONES = ['#FF6B87', '#f97316', '#eab308', '#2EE6A6', '#16a34a'];

describe('contrastRatio', () => {
  test('black on white is 21:1 and the order does not matter', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrastRatio('#ffffff', '#000000')).toBeCloseTo(21, 5);
  });

  test('the same colour twice is 1:1', () => {
    expect(contrastRatio('#f97316', '#f97316')).toBeCloseTo(1, 5);
  });

  test('accepts three-digit hex', () => {
    expect(contrastRatio('#000', '#fff')).toBeCloseTo(21, 5);
  });
});

// Index series colours (blue, purple, green, amber) are drawn as small text on both the dark card and the light one.
// ensureContrast keeps the hue and nudges the lightness until the text is readable on that surface.
const DARK_CARD = '#111318';
const LIGHT_CARD = '#ffffff';
const SERIES = ['#3b82f6', '#B574FA', '#A855F7', '#22c55e', '#f59e0b', '#E5B94E'];

describe('ensureContrast', () => {
  test('a colour that already passes is returned unchanged', () => {
    expect(ensureContrast('#B574FA', DARK_CARD)).toBe('#B574FA');
  });

  test.each(SERIES)('%s reaches 4.5:1 on the dark card and on the light card', (colour) => {
    expect(contrastRatio(ensureContrast(colour, DARK_CARD), DARK_CARD)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(ensureContrast(colour, LIGHT_CARD), LIGHT_CARD)).toBeGreaterThanOrEqual(4.5);
  });

  test('on a light surface it darkens the colour, on a dark surface it lightens it', () => {
    const onLight = ensureContrast('#B574FA', LIGHT_CARD);
    const navy = '#1d4ed8'; // too dark to read on the dark card
    const onDark = ensureContrast(navy, DARK_CARD);
    expect(contrastRatio(navy, DARK_CARD)).toBeLessThan(4.5);
    expect(contrastRatio(onLight, '#000000')).toBeLessThan(contrastRatio('#B574FA', '#000000'));
    expect(contrastRatio(onDark, '#ffffff')).toBeLessThan(contrastRatio(navy, '#ffffff'));
  });

  test('it keeps the colour recognisable: the hue stays on the same side of the wheel', () => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(ensureContrast('#3b82f6', LIGHT_CARD).slice(i, i + 2), 16));
    expect(b).toBeGreaterThan(r); // still a blue
    expect(b).toBeGreaterThan(g);
  });

  test('a different minimum is honoured, for large text or icons (3:1)', () => {
    expect(contrastRatio(ensureContrast('#3b82f6', LIGHT_CARD, 3), LIGHT_CARD)).toBeGreaterThanOrEqual(3);
    expect(ensureContrast('#3b82f6', LIGHT_CARD, 3)).toBe('#3b82f6');
  });

  test('anything that is not a hex colour is returned untouched', () => {
    expect(ensureContrast('var(--gold)', DARK_CARD)).toBe('var(--gold)');
    expect(ensureContrast(undefined, DARK_CARD)).toBeUndefined();
    expect(ensureContrast('#3b82f6', 'not a colour')).toBe('#3b82f6');
  });
});

describe('readableTextColor', () => {
  test('white text on a dark fill, dark text on a light one', () => {
    expect(readableTextColor('#1d4ed8')).toBe('#ffffff');
    expect(readableTextColor('#eab308')).toBe('#0a0b0e');
  });

  test.each(ZONES)('the text it picks for %s is at least 4.5:1', (fill) => {
    expect(contrastRatio(readableTextColor(fill), fill)).toBeGreaterThanOrEqual(4.5);
  });

  test('white on the old FEAR orange was below 4.5, which is why it changed', () => {
    expect(contrastRatio('#ffffff', '#f97316')).toBeLessThan(4.5);
  });

  test('anything that is not a hex colour falls back to white rather than throwing', () => {
    expect(readableTextColor('not a colour')).toBe('#ffffff');
    expect(readableTextColor(undefined)).toBe('#ffffff');
  });
});
