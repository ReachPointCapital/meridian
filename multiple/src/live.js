/* Live start-up. Holds the one page-data object, the loader, and the first screenful of data; the app (core.js onward)
   starts only when that has arrived, so no view ever sees an empty feed it was not written for. Loaded before the app. */
const D = emptyData();
const API = createDataStore({ fetchImpl: (...args) => fetch(...args) });
const dataGet = API.get;
// What the first screen needs. Everything slower (earnings, short interest, listings, per-company pages) loads when a page asks.
const CORE_SECTIONS = ['quotes', 'macro', 'movers', 'sectors', 'heat', 'yields', 'globals', 'fear', 'calendar', 'news', 'history', 'idxYear'];
// Every symbol the Markets table, its charts and the Dash period returns draw (one cacheable history call, at most 60).
const PERF_SYMBOLS = [
  '^GSPC', '^NDX', '^DJI', '^RUT', '^VIX', '^FTSE', '^GDAXI', '^FCHI', '^N225', '^HSI', '000001.SS', '^KS11', '^BSESN', '^AXJO',
  '^IRX', '^TNX', '^TYX',
  'GC=F', 'SI=F', 'HG=F', 'PL=F', 'CL=F', 'BZ=F', 'NG=F', 'ZC=F', 'ZW=F', 'ZS=F', 'KC=F',
  'EURUSD=X', 'GBPUSD=X', 'USDJPY=X', 'USDCAD=X', 'AUDUSD=X', 'USDCHF=X', 'CNY=X', 'KRW=X', 'INR=X',
  'SPY', ...FEATURED,
  'BTC-USD', 'ETH-USD', 'SOL-USD', 'XRP-USD', 'ADA-USD', 'DOGE-USD', 'BNB-USD', 'LINK-USD',
];
const LIVE = { ctx: null, status: {} };

// The market's calendar day (New York), as YYYY-MM-DD.
function etDate(when = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(when);
}

// The saved watchlist is read before the app exists, so its quotes and history load with the first screen.
function savedWatchlist() {
  try {
    const list = JSON.parse(localStorage.getItem('multiple.pro.v2.watch'));
    return Array.isArray(list) ? list.filter((s) => typeof s === 'string' && /^[A-Z0-9.^=-]{1,12}$/.test(s)).slice(0, 40) : [];
  } catch (e) { return []; }
}

function showStartError(message) {
  const splash = document.getElementById('splash');
  if (!splash) return;
  splash.innerHTML = '<b>multiple</b><span></span><button type="button" class="action primary" id="retrystart">Try again</button>';
  splash.querySelector('span').textContent = message;
  document.getElementById('retrystart').addEventListener('click', () => location.reload());
}

async function startLive(run) {
  const ctx = { today: etDate(), watch: savedWatchlist(), movers: [], staticHistory: PERF_SYMBOLS };
  LIVE.ctx = ctx;
  // Each section loads on its own. The page opens once the prices are in, and shortly after for everything else.
  const loads = Object.fromEntries(CORE_SECTIONS.map((name) => [name, loadSections(dataGet, [name], ctx, D).then((status) => Object.assign(LIVE.status, status))]));
  let complete;
  try {
    ({ complete } = await firstPaint(loads, ['quotes', 'macro'], 1200));
  } catch (e) {
    showStartError('Market data could not be loaded. Check your connection and try again.');
    return;
  }
  // Without prices there is nothing to show; a feed that is partly down still opens, with the gaps marked.
  if (!D.quotes.length && !D.idx.length) {
    showStartError('Market data is unavailable right now. Please try again in a minute.');
    return;
  }
  document.getElementById('seo-static')?.remove();
  const early = CORE_SECTIONS.some((name) => !LIVE.status[name]);
  run();
  complete.then(() => {
    if (early) LIVE.onLate?.();
    // The day's biggest movers get their sparklines a moment later; the first screen does not wait for them.
    const movers = [...D.gainers, ...D.losers, ...D.actives].map((r) => r.symbol).filter(Boolean);
    if (movers.length) loadSections(dataGet, ['history'], { ...ctx, watch: [], staticHistory: [], movers }, D);
  });
}
