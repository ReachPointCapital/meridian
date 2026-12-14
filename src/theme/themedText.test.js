// Text that is hard-coded white is fine on the dark theme and invisible on the light one (the legal disclaimer's title
// and body were white on near-white, about 1.1:1). Pages that must read in both themes take their text colours from
// the theme tokens in src/modern.css instead. Run with: npm run test:utils
import fs from 'fs';
import path from 'path';

const read = (...parts) => fs.readFileSync(path.join(__dirname, '..', '..', ...parts), 'utf8');

// `color: '#fff'`, `color: 'white'`, `color: 'rgba(255,255,255,.7)'` ... (backgroundColor and borderColor are not text)
const WHITE_TEXT = /(?<![A-Za-z])color:\s*['"](?:#fff(?:fff)?|white|rgba\(\s*255\s*,\s*255\s*,\s*255[^'"]*)['"]/gi;

const PAGES_THAT_MUST_READ_IN_BOTH_THEMES = ['src/pages/Disclaimer.js'];

describe.each(PAGES_THAT_MUST_READ_IN_BOTH_THEMES)('%s', (file) => {
  const source = read(...file.split('/'));

  test('has no hard-coded white text', () => {
    expect(source.match(WHITE_TEXT) || []).toEqual([]);
  });

  test('the text colour pattern does catch white text (so the check above can fail)', () => {
    expect("style={{ color: '#ffffff' }}".match(WHITE_TEXT)).toHaveLength(1);
    expect("style={{ color: 'rgba(255,255,255,0.7)' }}".match(WHITE_TEXT)).toHaveLength(1);
    expect("style={{ backgroundColor: '#ffffff' }}".match(WHITE_TEXT)).toBeNull();
    expect("style={{ color: 'var(--text-strong)' }}".match(WHITE_TEXT)).toBeNull();
  });
});
