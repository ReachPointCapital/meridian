"""Bundle the offline multiple concept. Run python3 -I build.py to regenerate index.html."""
from pathlib import Path
import base64
import json
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, "data")
SRC = os.path.join(HERE, "src")

FULL = ("AAPL", "MSFT", "NVDA", "AMZN", "TSLA", "GOOG", "META", "AMD")  # companies with analysis, charts and model data
FIN_EXTRA = ()  # statements-only companies (none now: every modelled company has full analysis)


def load(name):
    with open(os.path.join(DATA, name), encoding="utf-8") as f:
        return json.load(f)


def bars(name):
    return [{"t": b["t"], "c": b["c"], "v": b.get("v") or 0} for b in load(name)]


def drop(d, *keys):
    return {k: v for k, v in d.items() if k not in keys}


def strip_source(rows):
    return [drop(r, "source", "image") if isinstance(r, dict) else r for r in rows]


# ---- data ------------------------------------------------------------------------------------------------------------
full = {}
for s in FULL:
    an = load("an_%s.json" % s)
    fin = load("fin_%s.json" % s)
    peers = load("peers_%s.json" % s)["peers"][0]["peersList"]
    full[s] = {
        "quote": drop(an["quote"], "source"),
        "profile": drop(an["profile"], "source", "image"),
        "analyst": drop(an["analyst"], "source"),
        "earnings": an["earnings"],
        "peers": peers,
        "ch": {tf: bars("ch_%s_%s.json" % (s, tf)) for tf in ("1M", "3M", "1Y", "5Y")},
    }

fin_all = {s: load("fin_%s.json" % s) for s in FULL + FIN_EXTRA}

fg = load("feargreed.json")
fear = {
    "score": fg["fear_and_greed"]["score"],
    "rating": fg["fear_and_greed"]["rating"],
    "prevClose": fg["fear_and_greed"]["previous_close"],
    "prevWeek": fg["fear_and_greed"]["previous_1_week"],
    "prevMonth": fg["fear_and_greed"]["previous_1_month"],
    "prevYear": fg["fear_and_greed"]["previous_1_year"],
    "parts": [
        {"label": label, "score": fg[key]["score"], "rating": fg[key]["rating"]}
        for key, label in (
            ("market_momentum_sp500", "Market momentum"),
            ("stock_price_strength", "Price strength"),
            ("stock_price_breadth", "Price breadth"),
            ("put_call_options", "Put and call options"),
            ("market_volatility_vix", "Volatility (VIX)"),
            ("junk_bond_demand", "Junk bond demand"),
            ("safe_haven_demand", "Safe haven demand"),
        )
        if key in fg
    ],
}

def rnd(c):
    return round(c, 4 if abs(c) < 10 else 2)


# Sparklines: closes only (a tile needs the shape, not the dates), rounded so the page stays small.
hist3 = load("hist3m.json")
spark = {s: [rnd(p[1]) for p in pts] for s, pts in hist3.items()}
# The four main indices also keep their dates, for the comparison chart (3 months and 1 year).
hist1y = load("hist1y_idx.json")
idx_series = {
    s: {"3M": [[p[0], rnd(p[1])] for p in hist3[s]], "1Y": [[p[0], rnd(p[1])] for p in hist1y[s]]}
    for s in ("^GSPC", "^NDX", "^DJI", "^RUT")
    if s in hist3 and s in hist1y
}
# Period returns for the Dash table: the close one week, one month, three months and one year before the last point.
# Stored as base prices so the page can show a percent move (or, for yields, a move in basis points) from the same numbers.
base1y = load("base1y.json")
DAY = 86400000


def close_at_or_before(pts, ts):
    prior = [p for p in pts if p[0] <= ts]
    return (prior[-1] if prior else pts[0])[1]


base = {}
for s, pts in hist3.items():
    end = pts[-1][0]
    base[s] = [rnd(close_at_or_before(pts, end - 7 * DAY)), rnd(close_at_or_before(pts, end - 30 * DAY)), rnd(pts[0][1]), rnd(base1y[s][1]) if s in base1y else None]
# Day numbers (days since 1970) for each sparkline point, so the Dash chart can line series up by date.
spark_days = {s: [int(p[0] // DAY) for p in pts] for s, pts in hist3.items()}
fg_hist = fg["fear_and_greed_historical"]["data"]
fear["hist"] = [[h["x"], round(h["y"], 1)] for h in fg_hist[::3]] + [[fg_hist[-1]["x"], round(fg_hist[-1]["y"], 1)]]

earn = {}
for name in ("earnings.json", "earnings_wide.json"):
    for e in load(name):
        earn[(e["symbol"], e["date"])] = {
            k: e.get(k) for k in ("symbol", "name", "date", "epsEstimate", "revenueEstimate", "time", "marketCap")
        }
earnings = sorted(earn.values(), key=lambda e: (e["date"], -(e.get("marketCap") or 0)))

news = {"ALL": strip_source(load("news.json")[:40])}
for s in FULL:
    path = os.path.join(DATA, "news_%s.json" % s)
    if os.path.exists(path):
        news[s] = strip_source(load("news_%s.json" % s)[:30])
# Headlines the aggregator republished under its own name are left out: the mockup shows the original publishers only.
news = {
    k: [{"title": n["title"], "site": n["site"], "publishedDate": n["publishedDate"]} for n in v if "yahoo" not in n["site"].lower()]
    for k, v in news.items()
}

heat = [
    {k: h[k] for k in ("symbol", "name", "marketCap", "price", "changePercent")}
    for h in load("heatmap.json")
    if h.get("price") is not None
]

fetched = "2026-12-15T10:17:38.891418-06:00"  # Original saved snapshot, independent of file timestamps

payload = {
    "fetchedAt": fetched,
    "quotes": strip_source(load("watch_q.json")),
    "idx": strip_source(load("idx_q.json")),
    "full": full,
    "fin": fin_all,
    "spy": bars("spy_1Y.json"),
    "heat": heat,
    "macro": load("macro.json"),
    "gainers": load("gainers.json"),
    "losers": load("losers.json"),
    "actives": load("actives.json"),
    "sectors": [{"sector": s["sector"], "changesPercentage": s["changesPercentage"]} for s in load("sectors.json")],
    "yields": load("yields.json"),
    "crypto": strip_source(load("crypto.json")),
    "forex": strip_source(load("forex.json")),
    "commodities": strip_source(load("commodities.json")),
    "globalIndices": strip_source(load("globalindices.json")),
    "centralBanks": [drop(c, "source") for c in load("centralbanks.json")],
    "releases": load("releases.json"),
    "calendar": load("calendar.json"),
    "ipos": load("ipos.json"),
    "shorts": load("shorts.json"),
    "earnings": earnings,
    "fear": fear,
    "news": news,
    "spark": spark,
    "idxSeries": idx_series,
    "spyLong": bars("ch_SPY_5Y.json"),
    "base": base,
    "sparkDays": spark_days,
}
# The saved endpoints were captured a few minutes apart. Use one quote per
# ticker across all panels, preferring the dedicated company snapshot.
unified = {}
for group in ('shorts','heat','losers','gainers','actives','quotes'):
    for row in payload[group]:
        symbol = row.get('symbol') or row.get('ticker')
        unified.setdefault(symbol, {}).update(row)
for symbol, record in full.items():
    unified[symbol].update(record['quote'])
for group in ('shorts','heat','losers','gainers','actives','quotes'):
    for row in payload[group]:
        one = unified[row.get('symbol') or row.get('ticker')]
        for key in ('price','change','volume','marketCap','changesPercentage'):
            if one.get(key) is not None:
                row[key] = one[key]
        if 'changePercent' in row:
            row['changePercent'] = one.get('changesPercentage', one['changePercent'])
indices = {x['symbol']: x for x in payload['macro']}
for row in payload['globalIndices']:
    if row['symbol'] in indices:
        for key in ('price','change','changePercent'):
            row[key] = indices[row['symbol']][key]
blob = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")


# ---- vendored model maths --------------------------------------------------------------------------------------------
EXPORT = re.compile(r"^export\s+(?:async\s+)?(?:function|const|let)\s+(\w+)", re.M)


def vendor(name):
    with open(os.path.join(SRC, "vendor", name), encoding="utf-8") as f:
        code = f.read()
    names = EXPORT.findall(code)
    code = re.sub(r"^import\s.+?from\s+['\"].+?['\"];?\s*$", "", code, flags=re.M)
    code = re.sub(r"^export\s+(async\s+)?(function|const|let)\s", r"\1\2 ", code, flags=re.M)
    return "const { %s } = (() => {\n%s\nreturn { %s };\n})();\n" % (", ".join(names), code, ", ".join(names))


ORDER = ["modelMath.js", "modelFormat.js", "numberInput.js", "watchlistSymbol.js", "modelDeals.js", "modelBaseline.js", "modelThreeStatement.js"]
parts = ["'use strict';\n"] + [vendor(n) for n in ORDER]
for n in ("core.js", "viz.js", "views-market.js", "views-tools.js", "views-personal.js", "studio.js", "overview.js", "pro.js", "history.js"):
    with open(os.path.join(SRC, n), encoding="utf-8") as f:
        parts.append("\n/* ===== %s ===== */\n" % n + f.read())
parts.append("\nboot(); bindStudio();\n")
app = "".join(parts).replace("/*SIGNATURE*/", (Path(HERE)/'identity'/'signature.svg').read_text())

with open(os.path.join(HERE, "template.html"), encoding="utf-8") as f:
    html = f.read()
root = Path(HERE)
fonts = []
for weight in (400, 500, 600, 700):
    data = base64.b64encode((root / 'fonts' / f'DM-Sans-{weight}.ttf').read_bytes()).decode('ascii')
    fonts.append("@font-face{font-family:'DM Sans';font-weight:%s;src:url(data:font/ttf;base64,%s) format('truetype');font-display:swap}" % (weight, data))
mono = base64.b64encode((root/'fonts/IBM-Plex-Mono-Medium.ttf').read_bytes()).decode('ascii')
fonts.append("@font-face{font-family:'Plex Mono';font-weight:500;src:url(data:font/ttf;base64,%s) format('truetype');font-display:swap}" % mono)
html = html.replace('/*ICON*/', base64.b64encode((root/'identity/app-icon.svg').read_bytes()).decode('ascii'))
for tag,file in [('/*MARK*/','mark.svg'),('/*MARKLIGHT*/','mark-on-light.svg')]:
    vector=(root/'identity'/file).read_text().replace('<title>multiple</title>','').replace('<svg ', '<svg class="mlogo" aria-hidden="true" width="32" height="24" ')
    app=app.replace(tag,vector)
css = '\n'.join(fonts) + '\n' + (root / 'src' / 'studio.css').read_text() + '\n' + (root/'src/pro.css').read_text()
html = html.replace('/*STUDIO*/', css).replace('/*OFL*/', (root / 'fonts' / 'OFL.txt').read_text())
for marker in ("/*DATA*/null", "/*APP*/"):
    assert html.count(marker) == 1, "template must contain %s exactly once" % marker
out = html.replace("/*DATA*/null", blob).replace("/*APP*/", app)
assert "yahoo" not in out.lower(), "found the word Yahoo in the built page"
assert "Meridian" not in out, "the old name is still in the page"

with open(os.path.join(HERE, "index.html"), "w", encoding="utf-8") as f:
    f.write(out)
print("wrote index.html: %d bytes (data %d, app %d)" % (len(out.encode("utf-8")), len(blob.encode("utf-8")), len(app.encode("utf-8"))))
