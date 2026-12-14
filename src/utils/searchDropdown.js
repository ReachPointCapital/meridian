// Layout for the ticker search results box, which sits under an input that can be much narrower than a result row
// (the compact header search is about 165px).

// Room for a row: ticker, a readable company name, type tag and exchange.
export const DROPDOWN_MIN_WIDTH = 380;
const EDGE = 16; // keep this far from the edge of the screen

// `rect` is the input's { left, right } in viewport pixels. Returns the minimum width for the box, and which edge of
// the input it is attached to: 'left' grows rightwards, 'right' grows leftwards.
export function dropdownLayout(rect, viewportWidth) {
  const hasViewport = Number.isFinite(viewportWidth) && viewportWidth > 0;
  const minWidth = hasViewport ? Math.min(DROPDOWN_MIN_WIDTH, viewportWidth - 2 * EDGE) : DROPDOWN_MIN_WIDTH;
  if (!rect || !hasViewport) return { minWidth, anchor: 'left' };

  const fitsRightwards = rect.left + minWidth <= viewportWidth - EDGE;
  const fitsLeftwards = rect.right - minWidth >= EDGE;
  return { minWidth, anchor: !fitsRightwards && fitsLeftwards ? 'right' : 'left' };
}
