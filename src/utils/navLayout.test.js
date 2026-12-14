import { navLayout, NAV, requiredWidth, pillWidth } from './navLayout';

// The header is a floating pill capped at 1180px, but the full tab bar (8 tabs + 320px search + status + clock)
// needs ~1.8k px. The old breakpoint (1100px) switched to the full bar anyway, so from 1100px up the right-hand
// controls (PRO, Sign In, Sign Up, market status, clock) ran past the pill and, below ~1840px, off the screen.
// Rule now: use the richest layout whose content actually fits inside the pill at that viewport width.

test('every layout that is chosen fits inside the pill, at every width from a small tablet to an ultrawide', () => {
  for (let vw = NAV.phoneMax; vw <= 3840; vw += 1) {
    const layout = navLayout(vw);
    expect(requiredWidth(layout.mode)).toBeLessThanOrEqual(pillWidth(vw, layout.mode));
  }
});

test('phones get the phone layout', () => {
  expect(navLayout(375).mode).toBe('phone');
  expect(navLayout(NAV.phoneMax - 1).isPhone).toBe(true);
  expect(navLayout(NAV.phoneMax).isPhone).toBe(false);
});

test('a common laptop (1280, 1440) uses the compact bar with a hamburger menu, not the 1.8k-px tab bar', () => {
  for (const vw of [1280, 1366, 1440, 1536, 1680]) {
    const layout = navLayout(vw);
    expect(layout.mode).toBe('compact');
    expect(layout.isNarrow).toBe(true);
    expect(layout.showSearch).toBe(true);
  }
});

test('the full tab bar only appears once the wide pill can really hold it', () => {
  expect(navLayout(1920).mode).toBe('full');
  expect(navLayout(2560).mode).toBe('full');
  expect(navLayout(1920).isNarrow).toBe(false);
  expect(navLayout(1920).wide).toBe(true);
  expect(navLayout(1500).wide).toBe(false);
});

test('a tablet drops the search box into the menu so the sign-in buttons still fit', () => {
  const layout = navLayout(800);
  expect(layout.mode).toBe('minimal');
  expect(layout.showSearch).toBe(false);
  expect(layout.isPhone).toBe(false);
});

test('richer layouts need more room, in order', () => {
  expect(requiredWidth('minimal')).toBeLessThan(requiredWidth('compact'));
  expect(requiredWidth('compact')).toBeLessThan(requiredWidth('full'));
});

test('the compact and minimal pills are the 1180px pill the rest of the look uses', () => {
  expect(pillWidth(2000, 'compact')).toBe(NAV.pillCap);
  expect(pillWidth(1000, 'compact')).toBe(1000 - NAV.sideMargin);
});
