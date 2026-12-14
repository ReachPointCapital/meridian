// The refined look quiets gold uppercase LABELS with a rule that matches style="... color: var(--gold) ... text-transform:
// uppercase". The substring "color: var(--gold)" is also inside "background-color: var(--gold)", so the rule used to
// hit every uppercase gold-FILLED button too (Options CALL toggle, CALCULATE) and recolour its dark text champagne:
// champagne on champagne, 1.02:1, invisible. Run with: npm run test:utils
import fs from 'fs';
import path from 'path';

const css = fs.readFileSync(path.join(__dirname, '..', 'modern.css'), 'utf8');

// The selector of the rule that mixes gold labels toward the secondary text colour.
const match = css.match(/(html\[data-look="modern"\]\[data-tier="refined"\][^{}]*text-transform: uppercase[^{}]*)\{[^}]*color-mix\(in srgb, var\(--gold\) 80%/);
const selector = match && match[1].trim();

function mount(tag, style) {
  const el = document.createElement(tag);
  el.setAttribute('style', style);
  document.body.appendChild(el);
  return el;
}

beforeEach(() => {
  document.documentElement.setAttribute('data-look', 'modern');
  document.documentElement.setAttribute('data-tier', 'refined');
  document.body.innerHTML = '';
});

test('the gold label rule is in the stylesheet', () => {
  expect(selector).toBeTruthy();
});

test('it still quiets a gold uppercase label', () => {
  const label = mount('h3', 'color: var(--gold); font-size: 11px; letter-spacing: 0.12em; text-transform: uppercase; margin: 0px 0px 16px;');
  expect(label.matches(selector)).toBe(true);
});

test('it leaves dark text on a gold-filled button alone (CALCULATE)', () => {
  const calculate = mount('button', 'width: 100%; background-color: var(--gold); border: none; color: var(--bg-primary); font-size: 13px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase;');
  expect(calculate.matches(selector)).toBe(false);
});

test('it leaves dark text on the selected CALL/PUT toggle alone', () => {
  const call = mount('button', 'flex: 1; padding: 8px; border: none; background-color: var(--gold); color: var(--bg-primary); font-weight: 600; text-transform: uppercase;');
  expect(call.matches(selector)).toBe(false);
});

test('it also leaves a gold-filled button alone when the fill is written as background', () => {
  const cta = mount('a', 'background: var(--gold); color: var(--bg-primary); text-transform: uppercase;');
  expect(cta.matches(selector)).toBe(false);
});
