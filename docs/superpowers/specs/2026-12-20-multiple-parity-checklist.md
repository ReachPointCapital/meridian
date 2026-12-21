# multiple: parity checklist against the old Meridian app

Source of truth: the React app on `origin/main` (`6dda1ed`, about 13,400 lines in `src/`). Method: read each page's component list, panel titles and API calls. Statuses:

- HAVE: multiple already shows it (works on the saved snapshot; moves to live data in steps 3 to 5).
- PARTIAL: a version exists, something is missing.
- BUILD: missing, I will build it (step in brackets).
- OWNER: needs the owner's call, not mine.

Anything left at OWNER or dropped is listed again at the bottom.

## Shell and global

| Old feature | Where in old app | Status |
|---|---|---|
| Search any ticker or company with suggestions (`/api/search`) | `SearchBar`, `TickerSearch` | PARTIAL: multiple searches 351 saved symbols. BUILD live search (5) |
| Price alerts (bell, `meridian_alerts`) | `App.js` `useAlerts`, `Navbar` | BUILD (6) |
| Theme toggle, collapsible rail | `ThemeContext`, `Layout` | HAVE |
| Keyboard letters d e o w t a m p s, `/`, `?` | `App.js` | PARTIAL: multiple has F1 to F4, `/`, `?`, command bar. BUILD the letters (4) |
| Macro sidebar: futures, global, commodities, crypto, VIX 9D, VVIX, FX | `MacroSidebar` | PARTIAL: 6-item tape plus Dash tabs. BUILD futures, VIX 9D, VVIX into the tape and Dash (4) |
| First-visit "I Understand" gate and `/disclaimer` page | `DisclaimerModal`, `Disclaimer` | PARTIAL: footer dialogs only. BUILD gate, keep `meridian-disclaimer-accepted` (6) |
| Sign in, sign up, account, sign out, export, delete | `AuthContext`, `Account`, `identity.js` | BUILD (6) |
| PRO badge and toggle (`meridian_pro`, no payment behind it) | `ProContext`, `ProGate` | OWNER: proposed drop |
| Not-found page | `NotFound` | BUILD (7) |
| Recent searches, custom tickers | `TickerSearch` | BUILD with the import (6) |

## Dashboard

| Old feature | Status |
|---|---|
| US indices, commodities, digital assets snapshot | HAVE |
| Index performance chart with ranges | HAVE |
| Treasury yield curve | HAVE. Label: NORMAL uses 10Y vs 2Y; OWNER call on wording |
| Fear and Greed with seven components | HAVE |
| Top movers (gainers, losers, most active) | HAVE |
| Sector performance | HAVE |
| Heatmap card | HAVE. Fix: title says what it holds (BUILD, 4) |
| News with inline article preview (`api.article`) | PARTIAL: headlines only. BUILD article reader (4) |
| Economic calendar, IPO calendar, forex, most shorted | HAVE |
| Earnings soon | HAVE |
| Global exchange status (14 exchanges, open or closed by time zone) | BUILD (4), pure client-side |

## Analysis (company page)

| Old feature | Status |
|---|---|
| Company snapshot, key stats grid | HAVE |
| Price chart: 1D, 1W, 1M, 3M, 1Y, 5Y, candlestick bars | PARTIAL: 1M to Max, line only. BUILD 1W (5). 1D depends on the flaky intraday feed: OWNER, proposed drop for launch. Candlesticks: OWNER |
| Valuation scorecard (P/E, P/B, PEG, yield against sector ETFs) | BUILD (5) |
| Analyst consensus and price target bar | HAVE |
| Earnings history, revenue trend | HAVE |
| Technical indicators (RSI, MACD 12/26/9, moving averages, volume trend) | PARTIAL: multiple computes them on weekly bars, which is wrong for RSI and MACD. BUILD a daily one-year timeframe `1YD` in the API (same change as PR #13) (5) |
| RPR fair value (DCF 40%, forward EPS 35%, comps 25%; five scenarios; confidence) | PARTIAL: Models summary covers scenarios. The "HIGH confidence on placeholder inputs" wording is an OWNER call |
| Overall signal | PARTIAL (5) |
| Auto thesis, key risks (flag list) | BUILD (5) |
| Comparable companies | HAVE |
| Short interest, dividend analysis, ownership | PARTIAL: fields exist in the quote and analyst data. BUILD (5) |
| Insider activity | OWNER: the only feed behind it is an unused panel (`OverviewPanel.InsiderTradingFeed`), no API serves it. Proposed drop |
| Your notes per ticker (synced through tranche_) | BUILD (6) |
| Company news | HAVE headlines, plus article reader (4) |
| Financial statements | HAVE |

## Models, options, earnings, screener

| Old feature | Status |
|---|---|
| Seven model tools | HAVE, and newer: multiple carries the tested rewrite (3-statement balances, taxed LBO, Master equals DCF). Outputs change from live, e.g. AAPL Master DCF 119.02 to 149.88. OWNER should know |
| Options: Black-Scholes, Greeks, payoff, P&L grid, live quote fill | PARTIAL: verify payoff diagram, live quote fill (5) |
| Earnings calendar with surprise badges | HAVE |
| Screener: presets from gainers, losers, most active | PARTIAL: filters and sort exist; BUILD presets (5) |

## Watchlist, portfolio, macro

| Old feature | Status |
|---|---|
| Watchlist add, remove, quotes | HAVE, local. BUILD signed-in sync through tranche_ (6) |
| Portfolio with dated buy and sell transactions | PARTIAL: totals only. BUILD transactions and import (6) |
| Macro: global markets | HAVE |
| Macro: central bank tracker | HAVE |
| Macro: recent economic releases | HAVE |
| Macro: M2 money supply (`api.m2`) | BUILD (4) |
| Macro: global yield curves | BUILD (4) |
| Macro: currency strength index | BUILD (4), derived from forex |
| Macro: hero bar and market state badge | BUILD (4) |

## Not in the old app but needed to ship

| Item | Step |
|---|---|
| Data-source line that is true (multiple hides it; the old footer says Yahoo Finance) | OWNER wording, BUILD (7) |
| Loading, stale, error and empty states on every panel | BUILD (3 to 5) |
| Real page addresses, prerendered titles, sitemap, redirects | BUILD (7) |

## Owner calls collected here

1. Drop the PRO badge (no payment behind it).
2. Drop insider activity (no data behind it).
3. 1D chart at launch: drop, or keep and show a clear message when the feed has no bars.
4. Candlestick bars: keep or drop.
5. DCF "HIGH confidence" wording on placeholder inputs.
6. Yield-curve NORMAL wording.
7. Data-source wording in the footer.
8. Models outputs change from live because the tested rewrite ships.
