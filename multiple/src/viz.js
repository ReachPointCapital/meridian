/* Visual building blocks for Home, Dash and the personal tabs: sparklines, index cards, a comparison chart, a market-cap
   treemap, a breadth histogram, a Fear & Greed dial and a donut. Plain SVG and CSS, no library. Every picture has a text
   equivalent (an aria-label, or the table beside it), and colour is never the only signal (arrows and signed numbers stay). */
const SPK = D.spark || {};
const YIELD_SYMS = { '^TNX': 1, '^IRX': 1, '^TYX': 1, '^FVX': 1 };
function lvl(sym, v) {
  if (v == null || !isFinite(v)) return '—';
  if (YIELD_SYMS[sym]) return nf(v, 3) + '%';
  if (/=X$/.test(sym)) return nf(v, 4);
  return nf(v, v < 10 ? 3 : 2);
}

const sparkCell = (sym) => { const a = SPK[sym]; return a && a.length > 1 ? spark(a, last(a) >= a[0] ? 'var(--up)' : 'var(--down)') : '<span class="mut">—</span>'; };

/* ---------- index comparison chart: every index rebased to 0% at the start of the range ---------- */
const CMP = [['^GSPC', 'S&P 500', 'var(--s1)'], ['^NDX', 'NASDAQ 100', 'var(--s2)'], ['^DJI', 'Dow', 'var(--s3)'], ['^RUT', 'Russell 2000', 'var(--s4)']].filter((c) => D.idxSeries[c[0]]);
// The index history can be missing (a feed that is down): the panel then says so instead of drawing nothing.
const cmpReady = (range) => CMP.length > 0 && CMP.every((c) => D.idxSeries[c[0]]?.[range === '1Y' ? '1Y' : '3M']?.length > 1);
function cmpData(range) {
  const key = range === '1Y' ? '1Y' : '3M';
  if (!cmpReady(range)) return { t: [], rows: [] };
  const base = D.idxSeries[CMP[0][0]][key].slice(range === '1M' ? -22 : 0);
  const rows = CMP.map((c) => {
    const pts = D.idxSeries[c[0]][key], vals = []; let j = 0;
    base.forEach((b) => { while (j < pts.length - 1 && Math.abs(pts[j + 1][0] - b[0]) <= Math.abs(pts[j][0] - b[0])) j++; vals.push(pts[j][1]); });
    return { s: c[0], l: c[1], color: c[2], pct: vals.map((v) => (v / vals[0] - 1) * 100) };
  });
  return { t: base.map((b) => b[0]), rows };
}
function cmpPanel(span) {
  const R = S.cmpRange || '3M';
  return panel({ id: 'cmp', fn: 'COMP', title: 'Indices compared', meta: 'rebased to 0% at the start', span, tools: seg('Range', [['1M', '1M'], ['3M', '3M'], ['1Y', '1Y']], R, 'data-cmp'), body: `<div id="cmpbox" class="cbox3"></div><div id="cmpro" class="ro" aria-live="off">Hover or use the arrow keys on the chart to read each index on a date.</div>` });
}
function drawCmp(animate) {
  const box = $('#cmpbox'); if (!box) return;
  const W = box.clientWidth, H = box.clientHeight; if (!W || !H) return;
  const R = S.cmpRange || '3M', { t, rows } = cmpData(R), n = t.length, ro = $('#cmpro');
  if (!rows.length) { box.innerHTML = '<p class="note">The index comparison is unavailable right now.</p>'; if (ro) ro.innerHTML = ''; return; }
  const pad = { l: 42, r: W < 520 ? 112 : 98, t: 10, b: 20 };
  let mn = Math.min(0, ...rows.map((r) => Math.min(...r.pct))), mx = Math.max(0, ...rows.map((r) => Math.max(...r.pct)));
  const sp0 = (mx - mn) || 1; mn -= sp0 * 0.06; mx += sp0 * 0.06;
  const raw = (mx - mn) / 4, step = [0.5, 1, 2, 5, 10, 20, 25, 50].find((s) => s >= raw) || 50;
  const X = (i) => pad.l + (W - pad.l - pad.r) * i / (n - 1), Y = (v) => pad.t + (H - pad.t - pad.b) * (1 - (v - mn) / (mx - mn));
  let g = '';
  for (let v = Math.ceil(mn / step) * step; v <= mx + 1e-9; v += step) g += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" stroke="${Math.abs(v) < 1e-9 ? 'var(--line2)' : 'var(--line)'}"/><text x="${pad.l - 6}" y="${(Y(v) + 3.5).toFixed(1)}" text-anchor="end" fill="var(--ink3)" font-family="var(--mono)" font-size="10">${sg(v, 0, '%')}</text>`;
  const K = W < 520 ? 3 : 5; for (let k = 0; k < K; k++) { const i = Math.round((n - 1) * k / (K - 1)); g += `<text x="${Math.min(W - pad.r - 2, Math.max(pad.l, X(i))).toFixed(1)}" y="${H - 5}" text-anchor="${k === 0 ? 'start' : k === K - 1 ? 'end' : 'middle'}" fill="var(--ink3)" font-family="var(--mono)" font-size="10">${dFmt(t[i], R === '1Y' ? { month: 'short', year: '2-digit' } : { month: 'short', day: 'numeric' })}</text>`; }
  const line = (a) => a.map((v, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1)).join('');
  // end labels, nudged apart so they never overlap
  const ends = rows.map((r) => ({ r, y: Y(last(r.pct)) })).sort((a, b) => a.y - b.y);
  ends.forEach((e, i) => { if (i && e.y < ends[i - 1].y + 13) e.y = ends[i - 1].y + 13; });
  const labels = ends.map((e) => `<circle cx="${W - pad.r + 8}" cy="${(e.y - 3.5).toFixed(1)}" r="3" fill="${e.r.color}"/><text x="${W - pad.r + 15}" y="${e.y.toFixed(1)}" fill="var(--ink)" font-family="var(--mono)" font-size="10.5">${esc(e.r.l.replace('NASDAQ 100', 'Nasdaq').replace('Russell 2000', 'Russell'))} ${sg(last(e.r.pct), 1, '%')}</text>`).join('');
  const aria = `Index performance over ${R}: ${rows.map((r) => r.l + ' ' + sg(last(r.pct), 1, '%')).join(', ')}. Use left and right arrow keys to read values.`;
  box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" tabindex="0" aria-label="${esc(aria)}">${g}${rows.map((r) => `<path pathLength="1" d="${line(r.pct)}" fill="none" stroke="${r.color}" stroke-width="1.7" stroke-linejoin="round"/>`).join('')}${labels}<line id="cmpcur" x1="0" x2="0" y1="${pad.t}" y2="${H - pad.b}" stroke="var(--ink2)" opacity="0"/></svg>`;
  const svg = box.querySelector('svg'), cur = $('#cmpcur', box);
  const show = (i) => {
    i = Math.max(0, Math.min(n - 1, i)); S.cmpIdx = i; const x = X(i);
    cur.setAttribute('x1', x); cur.setAttribute('x2', x); cur.setAttribute('opacity', '1');
    ro.innerHTML = `<b>${dFmt(t[i], { month: 'short', day: 'numeric', year: 'numeric' })}</b> ` + rows.map((r) => `<span><i style="background:${r.color}"></i>${esc(r.l)} <b class="${cl(r.pct[i])}">${sg(r.pct[i], 2, '%')}</b></span>`).join('');
  };
  svg.addEventListener('pointermove', (e) => { const b = svg.getBoundingClientRect(), x = (e.clientX - b.left) * (W / b.width); show(Math.round((x - pad.l) / (W - pad.l - pad.r) * (n - 1))); });
  svg.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); show((S.cmpIdx == null ? n - 1 : S.cmpIdx) + (e.key === 'ArrowLeft' ? -1 : 1)); } });
}

/* ---------- treemap: area is market cap, tint is today's move ---------- */
function squarify(items, W, H) {
  const total = items.reduce((a, i) => a + i.v, 0), k = (W * H) / total, out = [];
  let x = 0, y = 0, w = W, h = H, row = [];
  const nodes = items.map((i) => Object.assign({}, i, { a: i.v * k }));
  const worst = (r, side) => { const s = r.reduce((a, n) => a + n.a, 0), mx = Math.max(...r.map((n) => n.a)), mn = Math.min(...r.map((n) => n.a)); return Math.max(side * side * mx / (s * s), s * s / (side * side * mn)); };
  const lay = (r) => {
    const s = r.reduce((a, n) => a + n.a, 0);
    if (w >= h) { const rw = s / h; let yy = y; r.forEach((n) => { const nh = n.a / rw; out.push(Object.assign({}, n, { x, y: yy, w: rw, h: nh })); yy += nh; }); x += rw; w -= rw; }
    else { const rh = s / w; let xx = x; r.forEach((n) => { const nw = n.a / rh; out.push(Object.assign({}, n, { x: xx, y, w: nw, h: rh })); xx += nw; }); y += rh; h -= rh; }
  };
  nodes.forEach((n) => { const side = Math.min(w, h); if (!row.length || worst(row.concat(n), side) <= worst(row, side)) row.push(n); else { lay(row); row = [n]; } });
  if (row.length) lay(row);
  return out;
}
function treemapHtml(N) {
  const rows = [...D.heat].sort((a, b) => b.marketCap - a.marketCap).slice(0, N), ratio = innerWidth < 700 ? (N <= 30 ? 44 : N <= 60 ? 52 : 64) : (N <= 30 ? 28 : N <= 60 ? 38 : 52);
  const rects = squarify(rows.map((r) => ({ v: r.marketCap, r })), 100, ratio);
  return `<div class="tm" style="aspect-ratio:100/${ratio}">${rects.map((q) => { const c = q.r.changePercent, ti = Math.min(38, 8 + Math.abs(c) * 9).toFixed(0); return `<a class="tmt ${c > 0.005 ? 'up' : c < -0.005 ? 'down' : 'mut'}" style="left:${q.x.toFixed(2)}%;top:${(q.y / ratio * 100).toFixed(2)}%;width:${q.w.toFixed(2)}%;height:${(q.h / ratio * 100).toFixed(2)}%;--ti:${ti}%" href="#analysis-${esc(q.r.symbol.toLowerCase())}" aria-label="${esc(q.r.symbol)} ${esc(q.r.name)}, ${c >= 0 ? 'up' : 'down'} ${Math.abs(c).toFixed(2)} percent, market cap ${big(q.r.marketCap)}" title="${esc(q.r.name)} · ${px(q.r.price)} · ${big(q.r.marketCap)}"><b>${esc(q.r.symbol)}</b><span class="num ${cl(c)}">${sg(c, 2, '%')}</span></a>`; }).join('')}</div>`;
}
function treemapFit() {
  $$('.tmt').forEach((a) => {
    const w = a.offsetWidth, h = a.offsetHeight;
    a.dataset.s = w >= 52 && h >= 32 ? '2' : w >= 30 && h >= 17 ? '1' : '0';
    a.style.fontSize = Math.max(8.5, Math.min(21, w / 5.6, h / 2.5)).toFixed(1) + 'px';
  });
}
function heatPanel(span) {
  const N = S.heatN || 30;
  return panel({ id: 'heat', fn: 'MAP', title: 'Heat map', meta: `${N} largest of ${D.heat.length}, area is market cap`, span, tools: seg('Number of companies', [['30', '30'], ['60', '60'], ['120', '120']], String(N), 'data-heatn'), body: treemapHtml(N) });
}

/* ---------- breadth: how many stocks rose, and how far ---------- */
function breadthPanel() {
  const H = D.heat, up = H.filter((h) => h.changePercent > 0.005).length, dn = H.filter((h) => h.changePercent < -0.005).length, un = H.length - up - dn;
  const bins = Array(18).fill(0);
  H.forEach((h) => { const c = h.changePercent; bins[c <= -4 ? 0 : c >= 4 ? 17 : 1 + Math.floor((c + 4) / 0.5)]++; });
  const mx = Math.max(...bins), tot = H.reduce((a, h) => a + h.marketCap, 0);
  const cw = H.reduce((a, h) => a + h.marketCap * h.changePercent, 0) / tot, ew = H.reduce((a, h) => a + h.changePercent, 0) / H.length;
  const sorted = H.map((h) => h.changePercent).sort((a, b) => a - b), med = sorted[Math.floor(sorted.length / 2)];
  const centre = (i) => (i === 0 ? -4.25 : i === 17 ? 4.25 : -4 + (i - 1) * 0.5 + 0.25);
  return panel({ id: 'brd', fn: 'BRDT', title: 'Market breadth', meta: `${H.length} large caps`, body: `<div class="pad" style="padding-bottom:4px">
    <div class="brd" role="img" aria-label="${up} rising, ${dn} falling, ${un} unchanged"><i class="up" style="flex:${up}"></i><i class="un" style="flex:${un}"></i><i class="down" style="flex:${dn}"></i></div>
    <div class="rl" style="margin-top:3px"><span class="up">▲ ${up} rising</span><span class="down">${dn} falling ▼</span></div>
    <div class="hist" role="img" aria-label="Distribution of one-day moves, from below minus 4 percent to above plus 4 percent. Most stocks moved between minus 1 and plus 1 percent.">${bins.map((b, i) => `<i class="${centre(i) < 0 ? 'down' : 'up'}" style="height:${Math.max(b ? 3 : 0, b / mx * 100).toFixed(0)}%" title="${b} stocks"></i>`).join('')}</div>
    <div class="rl hax"><span>−4%</span><span>0</span><span>+4%</span></div></div>
    ${kvRows([['Cap-weighted move', `<b class="${cl(cw)}">${sg(cw, 2, '%')}</b>`], ['Equal-weighted move', `<b class="${cl(ew)}">${sg(ew, 2, '%')}</b>`], ['Median stock', `<b class="${cl(med)}">${sg(med, 2, '%')}</b>`]])}` });
}

/* ---------- Fear & Greed: a number, a scale and the numbers behind it ---------- */
const FG_ZONES = [[0, 25, 'var(--down)'], [25, 45, 'var(--s2)'], [45, 55, 'var(--ink3)'], [55, 75, 'var(--s4)'], [75, 100, 'var(--up)']];
function histLine(a) {
  const w = 120, h = 40, mn = Math.min(...a), mx = Math.max(...a), sp = (mx - mn) || 1;
  const pts = a.map((v, i) => (w * i / (a.length - 1)).toFixed(1) + ',' + (2 + (h - 4) * (1 - (v - mn) / sp)).toFixed(1)).join(' ');
  return `<svg class="fgl" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true" focusable="false"><polyline points="${pts}" fill="none" stroke="var(--ink2)" stroke-width="1.4" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>`;
}
function fearScale(sc, rating) {
  return `<div class="fscale" role="img" aria-label="Fear and greed score ${Math.round(sc)} of 100, ${esc(rating)}. Zones: extreme fear 0 to 25, fear 25 to 45, neutral 45 to 55, greed 55 to 75, extreme greed 75 to 100."><div class="fz">${FG_ZONES.map((z) => `<i style="flex:${z[1] - z[0]};background:${z[2]}"></i>`).join('')}</div><i style="left:${Math.max(0, Math.min(100, sc))}%"></i></div><div class="rl"><span>Fear</span><span>Greed</span></div>`;
}
const fearBadge = (sc) => (sc < 40 ? 'bear' : sc > 60 ? 'bull' : 'neu');
function fearPanel(withParts, id = 'fear') {
  const F = D.fear, sc = F.score, hv = (F.hist || []).map((h) => h[1]);
  if (sc == null || !isFinite(sc)) return panel({ id, fn: 'FG', title: 'Fear & Greed', meta: 'score out of 100', body: note('The Fear & Greed score is unavailable right now.') });
  const parts = withParts ? `<div class="subh">What it is made of</div>${F.parts.map((p) => `<div class="sec" style="grid-template-columns:minmax(0,118px) minmax(0,1fr) 84px"><span>${esc(p.label)}</span><span class="bar" role="img" aria-label="${esc(p.label)} ${Math.round(p.score)} of 100"><i style="left:0;width:${p.score}%;background:${p.score < 40 ? 'var(--down)' : p.score > 60 ? 'var(--up)' : 'var(--warn)'}"></i></span><span style="text-align:right">${Math.round(p.score)} · ${esc(p.rating.replace('extreme ', 'X-'))}</span></div>`).join('')}<div style="height:6px"></div>` : '';
  return panel({ id, fn: 'FG', title: 'Fear & Greed', meta: 'score out of 100', body: `<div class="fnum"><b class="num">${Math.round(sc)}</b><span class="badge ${fearBadge(sc)}">${esc(F.rating.toUpperCase())}</span></div>${fearScale(sc, F.rating)}
    ${kvRows([['Previous close', Math.round(F.prevClose)], ['1 week ago', Math.round(F.prevWeek)], ['1 month ago', Math.round(F.prevMonth)], ['1 year ago', Math.round(F.prevYear)]])}${withParts && hv.length > 5 ? `<div class="subh">Past year</div>${histLine(hv)}` : ''}${parts}` });
}

/* ---------- donut and shares ---------- */
function donut(items, centreTop, centreBottom, label) {
  const tot = items.reduce((a, i) => a + i.v, 0) || 1, r = 38, C = 2 * Math.PI * r;
  let off = 0;
  const segs = items.map((i) => { const len = i.v / tot * C, s = `<circle cx="50" cy="50" r="${r}" fill="none" stroke="${i.color}" stroke-width="13" stroke-dasharray="${Math.max(0, len - 1).toFixed(2)} ${(C - Math.max(0, len - 1)).toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}" transform="rotate(-90 50 50)"/>`; off += len; return s; }).join('');
  return `<svg class="donut" viewBox="0 0 100 100" role="img" aria-label="${esc(label)}"><circle cx="50" cy="50" r="${r}" fill="none" stroke="var(--line)" stroke-width="13"/>${segs}<text x="50" y="49" text-anchor="middle" fill="var(--ink)" font-family="var(--mono)" font-size="9.5" font-weight="600">${centreTop}</text><text x="50" y="60" text-anchor="middle" fill="var(--ink3)" font-family="var(--mono)" font-size="6.5">${centreBottom}</text></svg>`;
}
const SERIES_COLORS = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--ink3)'];
