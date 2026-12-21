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

async function refreshData() {
  if (REFRESH.busy) return;
  REFRESH.busy = true;
  try {
    await loadSections(dataGet, REFRESH_SECTIONS, { ...LIVE.ctx, today: etDate(), watch: symbolsInUse(), movers: [], staticHistory: [] }, D);
    REFRESH.last = Date.now();
    refreshDerived(); syncMarkets(); updateClock(); applyLayout();
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
    if (REDRAW_VIEWS.includes(S.view) && !$('#dlg') && !typing) {
      const y = window.scrollY; await renderRoute(); window.scrollTo(0, y);
    }
  } catch (e) { console.error('refresh', e); }
  finally { REFRESH.busy = false; }
}

function startRefresh() {
  setInterval(() => { if (document.visibilityState === 'visible') refreshData(); }, REFRESH_MS);
  // Coming back to a tab that sat in the background: catch up straight away.
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Date.now() - REFRESH.last > REFRESH_MS) refreshData(); });
}
