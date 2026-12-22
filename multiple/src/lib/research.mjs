// Company research figures worked out from prices and statements (see test/lib/research.test.mjs). Plain facts, no
// verdicts: nothing here says whether to buy or sell.

export function rsi(closes, n = 14) {
  if (!closes || closes.length <= n) return null;
  let gain = 0; let loss = 0;
  for (let i = 1; i < closes.length; i += 1) {
    const d = closes[i] - closes[i - 1];
    const k = i <= n ? 1 / n : null;
    if (k) { gain += Math.max(d, 0) * k; loss += Math.max(-d, 0) * k; } else { gain = (gain * (n - 1) + Math.max(d, 0)) / n; loss = (loss * (n - 1) + Math.max(-d, 0)) / n; }
  }
  return loss === 0 ? 100 : 100 - 100 / (1 + gain / loss);
}

const emaSeries = (values, n) => { const k = 2 / (n + 1); let e = values[0]; return values.map((v) => { e += k * (v - e); return e; }); };

export function macd(closes) {
  if (!closes || closes.length < 35) return null;
  const slow = emaSeries(closes, 26);
  const line = emaSeries(closes, 12).map((v, i) => v - slow[i]);
  return { line: line[line.length - 1], signal: emaSeries(line, 9).pop() };
}

export function technicalRows(quote, closes) {
  const rows = [];
  const strength = rsi(closes);
  if (strength != null) rows.push({ label: 'RSI (14 days)', value: String(Math.round(strength)), note: strength > 70 ? 'above 70, often read as stretched upward' : strength < 30 ? 'below 30, often read as stretched downward' : 'between 30 and 70' });
  const m = macd(closes);
  if (m) rows.push({ label: 'MACD', value: m.line.toFixed(2), note: m.line >= m.signal ? 'above its signal line' : 'below its signal line' });
  const { priceAvg50: a50, priceAvg200: a200, volume, avgVolume } = quote || {};
  if (a50 > 0 && a200 > 0) rows.push({ label: '50-day vs 200-day', value: `${a50.toFixed(2)} / ${a200.toFixed(2)}`, note: a50 >= a200 ? '50-day average above the 200-day' : '50-day average below the 200-day' });
  if (volume > 0 && avgVolume > 0) rows.push({ label: 'Volume vs average', value: `${(volume / avgVolume).toFixed(1)}×`, note: 'of the three-month daily average' });
  return rows;
}

const pct = (v) => `${(v * 100).toFixed(1)}%`;

const isLender = (sector) => /financ/i.test(sector || '');

// What the panel says when nothing is flagged: only the checks that had the figures to run, so it never vouches for one that did not.
export function noFlagNote({ inc = [], cf = [], bs = [], shortFloat, sector } = {}) {
  const lender = isLender(sector);
  const now = inc[inc.length - 1]; const sheet = bs[bs.length - 1];
  const ran = [
    now && 'profit',
    inc.length > 1 && 'revenue',
    now && now.revenue > 0 && Number.isFinite(now.operatingIncome) && 'operating margin',
    !lender && cf.length && 'free cash flow',
    !lender && sheet && Number.isFinite(sheet.totalStockholdersEquity) && 'debt',
    !lender && sheet && sheet.totalCurrentLiabilities > 0 && 'current ratio',
    Number.isFinite(shortFloat) && 'short interest',
  ].filter(Boolean);
  return `No flag from these checks: ${ran.join(', ')}.` + (lender ? ' Debt and cash-flow checks are not applied to financial companies.' : '');
}

// inc, cf, bs: annual statements, oldest first. Banks and insurers borrow and lend as their business, so balance-sheet
// ratios say nothing about them.
export function riskFlags({ inc = [], cf = [], bs = [], shortFloat, sector } = {}) {
  const flags = [];
  const add = (label, detail) => flags.push({ label, detail });
  const now = inc[inc.length - 1]; const before = inc[inc.length - 2];
  if (now && now.netIncome < 0) add('Loss in the latest year', 'Net income was below zero.');
  if (now && before && before.revenue > 0 && now.revenue < before.revenue) add('Revenue fell', `Down ${pct(1 - now.revenue / before.revenue)} on the year before.`);
  if (now && now.revenue > 0 && Number.isFinite(now.operatingIncome) && now.operatingIncome / now.revenue < 0.05) add('Thin operating margin', `${pct(now.operatingIncome / now.revenue)} of revenue.`);
  const cash = cf[cf.length - 1];
  const lender = isLender(sector);
  if (cash && cash.freeCashFlow < 0 && !lender) add('Negative free cash flow', 'The business used more cash than it made in the latest year.');
  const b = bs[bs.length - 1];
  if (b && !lender) {
    if (b.totalStockholdersEquity < 0) add('Negative shareholder equity', 'Liabilities exceed assets.');
    else if (b.totalStockholdersEquity > 0 && b.totalDebt / b.totalStockholdersEquity > 2) add('Debt above twice equity', `${(b.totalDebt / b.totalStockholdersEquity).toFixed(1)} times.`);
    if (b.totalCurrentLiabilities > 0 && b.totalCurrentAssets / b.totalCurrentLiabilities < 1) add('Current ratio below 1', 'Short-term bills exceed short-term assets.');
  }
  if (shortFloat > 0.1) add('High short interest', `${pct(shortFloat)} of the float is sold short.`);
  return flags;
}
