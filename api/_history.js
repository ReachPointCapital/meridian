// Batch price history for the multiple terminal's sparklines and period-return tables (see test/history.test.js).
// One call returns, for each symbol: about three months of daily closes (c), their day numbers (d), and four base
// prices (b) the page turns into 1W, 1M, 3M and 1Y returns: [one week back, one month back, start of the window,
// start of the year]. This replaces about a hundred single chart calls.

const MAX_HISTORY_SYMBOLS = 60;
const DAY = 86400000;
const WINDOW_DAYS = 92;

// Closes under 10 keep 4 places (yields, FX, penny stocks), the rest keep 2: the same rule the saved snapshot used.
const rnd = (c) => Number(c.toFixed(Math.abs(c) < 10 ? 4 : 2));

function summarizeHistory(bars) {
  const pts = (Array.isArray(bars) ? bars : [])
    .filter((b) => b && Number.isFinite(b.t) && Number.isFinite(b.c))
    .sort((a, b) => a.t - b.t);
  if (pts.length < 2) return null;
  const end = pts[pts.length - 1].t;
  const window = pts.filter((p) => p.t >= end - WINDOW_DAYS * DAY);
  // The close on or before a moment, or the first close if the history does not reach that far back.
  const closeAt = (ts) => {
    let found = pts[0];
    for (const p of pts) {
      if (p.t <= ts) found = p;
      else break;
    }
    return found.c;
  };
  return {
    c: window.map((p) => rnd(p.c)),
    d: window.map((p) => Math.floor(p.t / DAY)),
    b: [rnd(closeAt(end - 7 * DAY)), rnd(closeAt(end - 30 * DAY)), rnd(window[0].c), rnd(pts[0].c)],
  };
}

// Runs fetchBars for every symbol, a few at a time. A symbol that fails or has too little history is left out; if
// nothing at all comes back the call fails so the page can say so instead of drawing empty lines.
async function loadHistory(symbols, fetchBars, { concurrency = 8, timeoutMs = 5000 } = {}) {
  const results = new Array(symbols.length).fill(null);
  let next = 0;
  // One symbol that never answers must not hold the whole call past the function's time limit.
  const withTimeout = (promise) => {
    let timer;
    const late = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('timed out')), timeoutMs); });
    return Promise.race([promise, late]).finally(() => clearTimeout(timer));
  };
  async function worker() {
    while (next < symbols.length) {
      const i = next;
      next += 1;
      try {
        results[i] = summarizeHistory(await withTimeout(fetchBars(symbols[i])));
      } catch {
        results[i] = null;
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, symbols.length) }, worker));
  const out = {};
  symbols.forEach((s, i) => { if (results[i]) out[s] = results[i]; });
  if (Object.keys(out).length === 0) throw new Error('no history available');
  return out;
}

module.exports = { MAX_HISTORY_SYMBOLS, summarizeHistory, loadHistory };
