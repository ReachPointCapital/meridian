/* ---------- REFRESH: keep the numbers current while the page stays open ---------- */
// Every five minutes while the tab is visible, and on "Refresh now" in the data dialog. Only the quick feeds are asked again
// (the loader still reuses anything younger than its own limit). A page with a form on it (models, options, the portfolio
// entry row) is never redrawn under someone's hands: its numbers update the next time it opens.
const REFRESH_MS = 5 * 60e3;
const REFRESH_SECTIONS = ['quotes', 'macro', 'movers', 'sectors', 'globals', 'fear'];
const REDRAW_VIEWS = ['home', 'dash', 'watch', 'screen', 'earn', 'news', 'macro'];
const REFRESH = { busy: false, last: Date.now() };

// The quotes feed replaces the company list, so everything the person has looked at since the page opened is asked for again.
function symbolsInUse() {
  const own = [...store.get('watch', WATCH_DEFAULT), ...store.get('port', []).map((h) => h.s), ...Object.keys(D.full)];
  return [...new Set(own.filter((s) => s && s[0] !== '^'))].slice(0, 40);
}

// New figures are on hand: put them in the shared places and redraw a list-type page, unless it is being used.
async function showNewData() {
  refreshDerived(); syncMarkets(); updateClock(); applyLayout();
  // The ticker suggestions were listed from what had loaded when the page opened.
  const list = $('#stocklist'); if (list) list.innerHTML = KNOWN.map((s) => `<option value="${esc(s)}">${esc(NAMES[s])}</option>`).join('');
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
  // Not over a dialog, a box being typed in, or a chart someone has opened full screen.
  if (REDRAW_VIEWS.includes(S.view) && !$('#dlg') && !typing && !S.expanded) {
    const y = window.scrollY; await renderRoute(); window.scrollTo(0, y);
  }
}
// Feeds that were still on their way when the page opened.
LIVE.onLate = () => { showNewData().catch((e) => console.error('late data', e)); };

async function refreshData() {
  if (REFRESH.busy) return;
  REFRESH.busy = true;
  try {
    await loadSections(dataGet, REFRESH_SECTIONS, { ...LIVE.ctx, today: etDate(), watch: symbolsInUse(), movers: [], staticHistory: [] }, D);
    REFRESH.last = Date.now();
    // Today's and this week's prices go out of date: drop them, and reload the one on screen.
    for (const ranges of Object.values(D.bars)) { delete ranges['1D']; delete ranges['1W']; }
    if (S.view === 'analysis' && intraday(S.range) && !$('#dlg')) await withBars([S.sym], S.range, () => VIEWS.analysis.redo());
    await showNewData();
  } catch (e) { console.error('refresh', e); }
  finally { REFRESH.busy = false; }
}

function startRefresh() {
  setInterval(() => { if (document.visibilityState === 'visible') refreshData(); }, REFRESH_MS);
  // Coming back to a tab that sat in the background: catch up straight away.
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Date.now() - REFRESH.last > REFRESH_MS) refreshData(); });
}
