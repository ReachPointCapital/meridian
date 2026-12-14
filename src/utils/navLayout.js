// Which header layout fits at a given viewport width. The header is a floating pill (src/modern.css); the layout is
// the richest one whose content fits inside the pill at that width, so the controls on the right (PRO, Sign In,
// Sign Up, market status, clock) can never run past the pill or off the screen.
//
// The widths are measured from the rendered header; if a control is added or resized, update them here and the
// test (which checks every width from a small tablet to an ultrawide) says whether the layouts still fit.
export const NAV = {
  phoneMax: 740,      // below this the phone layout (its own, smaller header) is used
  sideMargin: 24,     // the pill is calc(100% - 24px) wide, 12px each side
  pillCap: 1180,      // widest pill for the compact and minimal layouts (modern.css)
  widePillCap: 1880,  // widest pill for the full layout (modern.css, nav.nav-wide)
  padding: 40,        // 20px inside each end of the pill
  gap: 16,            // between the logo, the centre block and the right block
  left: 164,          // logo + wordmark
  tabs: 746,          // the eight tab buttons
  centerGap: 24,      // between the tabs/menu button and the search box
  searchFull: 320,
  searchNarrow: 200,
  menu: 160,          // the hamburger button at its widest (it shows the active tab's name)
  rightBase: 271,     // PRO, theme, alerts and Sign In / Sign Up
  status: 198,        // market status and clock (full layout only)
  slack: 48,          // a signed-in name is wider than the Sign In / Sign Up pair
};

export function requiredWidth(mode) {
  const { padding, gap, left, tabs, centerGap, searchFull, searchNarrow, menu, rightBase, status, slack } = NAV;
  switch (mode) {
    case 'full': return padding + left + gap + tabs + centerGap + searchFull + gap + rightBase + status + slack;
    case 'compact': return padding + left + gap + menu + centerGap + searchNarrow + gap + rightBase + slack;
    case 'minimal': return padding + left + gap + menu + gap + rightBase + slack;
    default: return 0; // phone has its own layout
  }
}

export function pillWidth(vw, mode) {
  return Math.min(mode === 'full' ? NAV.widePillCap : NAV.pillCap, vw - NAV.sideMargin);
}

export function navLayout(vw) {
  let mode;
  if (vw < NAV.phoneMax) mode = 'phone';
  else if (requiredWidth('full') <= pillWidth(vw, 'full')) mode = 'full';
  else if (requiredWidth('compact') <= pillWidth(vw, 'compact')) mode = 'compact';
  else mode = 'minimal';
  return {
    mode,
    isPhone: mode === 'phone',
    isNarrow: mode !== 'full',                           // tabs live in a hamburger menu
    showSearch: mode === 'full' || mode === 'compact',   // otherwise the search box moves into the menu
    wide: mode === 'full',                               // the pill grows past 1180px
  };
}
