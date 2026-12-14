import { dropdownLayout, DROPDOWN_MIN_WIDTH } from './searchDropdown';

// The header search is a compact 165px input, and its results box was exactly as wide, so every company name got 9px
// (it showed as "A") and the exchange tag ran into the edge. The box now has a minimum width wide enough for the row,
// and grows toward whichever side of the input has room.

describe('dropdownLayout', () => {
  test('a narrow input in the middle of a wide screen grows rightwards from its left edge', () => {
    const { minWidth, anchor } = dropdownLayout({ left: 683, right: 848 }, 1440);
    expect(minWidth).toBe(DROPDOWN_MIN_WIDTH);
    expect(anchor).toBe('left');
  });

  test('an input near the right edge grows leftwards so the box stays on screen', () => {
    const { anchor, minWidth } = dropdownLayout({ left: 1200, right: 1365 }, 1440);
    expect(anchor).toBe('right');
    expect(1365 - minWidth).toBeGreaterThanOrEqual(0);
  });

  test('a phone-width screen never asks for more than the screen allows', () => {
    const { minWidth } = dropdownLayout({ left: 16, right: 359 }, 375);
    expect(minWidth).toBeLessThanOrEqual(375 - 2 * 16);
  });

  test('on a wide input (the Analysis landing page) the minimum is no wider than the input needs', () => {
    const { minWidth } = dropdownLayout({ left: 300, right: 1100 }, 1440);
    expect(minWidth).toBe(DROPDOWN_MIN_WIDTH);
  });

  test('the box fits the row: ticker, a readable company name, type tag and exchange', () => {
    // 14 + 52 + 12 + (name) + 12 + ~40 (tag) + 12 + 30 (exchange) + 14 = 186 + name
    expect(DROPDOWN_MIN_WIDTH - 186).toBeGreaterThanOrEqual(150);
  });

  test('missing measurements fall back to growing rightwards', () => {
    expect(dropdownLayout(null, 1440).anchor).toBe('left');
    expect(dropdownLayout({ left: 10, right: 100 }, undefined).anchor).toBe('left');
  });
});
