# multiple on live data: design

Status: approved in chat on 2026-12-20. Branch `feat/multiple-live`, off `origin/main` (`6dda1ed`). Nothing here is merged or deployed. Merging to main deploys production, so it waits for the owner's explicit go.

## Goal

Replace the Meridian React front end with the "multiple" terminal (the ChatGPT-made `multiple Pro` design, continued from the archived Multiple_ mockup), fed by Meridian's own live API, with nothing the old app did lost unless the owner accepts the loss.

## Decisions (owner, 2026-12-20)

- Launch shape: replace Meridian directly at the front door (not alongside).
- Name: "multiple" (wordmark lowercase, prose "multiple"). Pages say "formerly Meridian" for search continuity.
- Address stays `meridian.reachpointcapital.com`. Moving it needs a change to tranche_'s allowed-origin list (separate repo), so it is a later, optional step.
- Storage id stays `meridian` for everything held at tranche_ (`/api/me/apps/meridian/...`), so renaming does not orphan data.
- Heatmap: title and counts come from the data ("Largest US companies", with the real count). It never claims to be the S&P 500. A true S&P 500 view needs a maintained constituents list and is deferred.

## Definition of ready to ship

1. Every old feature is either present or explicitly accepted as dropped (parity checklist).
2. Every screen works on live data and shows a plain state when data is loading, late, stale or missing.
3. Sign-in, synced watchlist and notes work against tranche_.
4. The 8 indexed addresses keep answering (200 or 301), with their own titles, canonicals and sitemap entries.
5. Tested: unit, API contract, browser sweep (both themes, five widths, failure injection), contrast and keyboard, speed.
6. Rollback is one step (old app tagged, Vercel Instant Rollback).
7. Owner has tested a preview on a phone and signed in once for real, then says go.

## Architecture

- Source lives in `multiple/` inside this repo (vanilla JS, HTML strings, hash router today). Build output goes into the CRA `build/` folder from `postbuild`, next to `scripts/prerender.mjs`. The Python `build.py` is replaced by a Node build script because Vercel builds with Node.
- Same origin as the API, so every fetch is `/api/...`. No CORS work. Existing visitors' browser storage is readable on first load.
- Data layer (`multiple/src/data/`): `get(key, params)` returns `{state, value, asOf}`. State is one of `loading | fresh | stale | error | empty`. Request de-duplication, per-type TTL, 8 s timeout, one retry, stale-while-revalidate. Panels never read a global; they read the store and render the state they are given. A pure function maps each state to the one-sentence note shown in the panel.
- Compatibility: during migration a `D` proxy reads from the store so unmigrated views keep working; it is deleted when the last view moves.
- Model maths stays the vendored copy of the repo's tested helpers (7 modules). Their 7 test files move to `multiple/test/model/` so the maths is version controlled (they only existed as untracked files).

## API additions (no new serverless function files)

The API has 10 functions on main. The Vercel plan limit is unknown, so new work goes in as new `type=` values on existing functions.

- `market-data?type=history&symbols=A,B&range=3M`: batch closes plus the 1W, 1M, 3M and 1Y base prices the Dash table needs. Server-side concurrency limit, CDN cache (about 10 minutes), at most 60 symbols per call. Replaces ~105 single chart calls.
- Everything else multiple reads already exists: `market` (quote, movers, sectors, heatmap), `dashboard` (macro, calendar, yields, feargreed, ipos, centralbanks, releases), `market-data` (crypto, forex, commodities, globalindices), `company` (analysis, earnings, shorts), `financials`, `model-data`, `content` (news, article), `chart`, `search`.

## Accounts and saved data

- Sign-in through tranche_ (`src/lib/identity.js` semantics: `getMe`, `signInUrl`, `signOutRequest`, cookie never seen). Port, do not reinvent.
- Watchlist and per-ticker notes: signed in, tranche_ is the source of truth with localStorage fallback; signed out, localStorage only.
- First-load import of the old keys: `meridian-watchlist`, `meridian-portfolio`, `meridian_alerts`, `thesis_<SYM>`, `meridian-custom-tickers`, `meridian-theme`, `meridian-disclaimer-accepted`, recent searches. Import once, never overwrite newer multiple data, keep the originals untouched.
- Portfolio adopts the old dated buy/sell transaction model (multiple only kept totals). Alerts are ported.
- Account page (sign out, export, delete account) is ported; the privacy notice promises it.
- Real Google sign-in is done by the owner on the preview. Credentials are never typed by the assistant.

## Routing and SEO

- Hash routes become real paths. The 8 indexed addresses map as: `/` home, `/dashboard` markets, `/analysis` company, `/models`, `/screener`, `/earnings`, `/options`, `/disclaimer`. Client-only pages: `/login`, `/signup`, `/account`, `/watchlist`, `/portfolio`.
- Each indexable page gets prerendered HTML (title, description, canonical, h1, text) like `scripts/prerender.mjs` does today, plus sitemap and the existing 404 behaviour. Dynamic pages (`/analysis/AAPL`) rewrite to a shell.
- Copy and structured data say "multiple, formerly Meridian".

## Parity gaps known up front

1D and 1W chart ranges, per-ticker notes, alerts, Account page, news article reader, portfolio transactions. The PRO badge (a local toggle with no payment behind it) is dropped. The "I Understand" gate is kept by default (owner's legal call). The data-source line must be true; multiple currently hides it. Step 2 turns this into a full checklist.

## Steps

1. Branch and baseline (done: imported source rebuilds byte-identical, sha256 `9234ee69fa3bb57441a5feb7da42587eeff2510dfee7150a1e5f653db3289f28`).
2. Parity checklist from the old app.
3. Live data layer and history API (tests first), Node build.
4. Market screens live: home, markets, macro, news. Honest heatmap label.
5. Company, search, models, options on any ticker.
6. Accounts and saved data: sign-in, sync, portfolio transactions, alerts, notes, Account page, import.
7. Real URLs, redirects, prerender, sitemap, copy.
8. Full QA sweep.
9. Preview, owner testing, owner's go, live verification, rollback ready.

## Owner's calls still open

- The default DCF headline (placeholder assumptions give MSFT -73.7%).
- Data-source wording in the footer.
- The yield-curve "normal" label (2Y versus 10Y).
- Whether to merge PR #13 now (fixes live bugs in the old app that this replaces).
- Trademark and domain for "multiple" are unchecked.
- Disclaimer gate kept or replaced.
