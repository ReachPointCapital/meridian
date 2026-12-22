# Multiple: full feature QA, 2026-12-21

Tested on branch `fix/multiple-qa-2026-12-21` (from live `156d5a1`), against live market data on a local server,
with a stand-in account service for sign-in. **The fixes are not committed or deployed: production still has
every fault marked Fixed below.**

Results: ✅ worked as it was · 🔧 was broken, now fixed and re-checked · ➕ added afterwards · ⚠️ not fully verified

**135 features: 91 ✅ · 37 🔧 · 4 ➕ · 3 ⚠️**

## 1. App shell
| # | Feature | Result |
|---|---|---|
| 1.1 | Sidebar navigation (11 pages), current page highlighted | ✅ |
| 1.2 | Collapse sidebar on desktop; menu drawer on phone and tablet | ✅ |
| 1.3 | Logo returns home | ✅ |
| 1.4 | Classic / Pro layout switch | ✅ |
| 1.5 | Dark and light themes, `?theme=` links | ✅ |
| 1.6 | Ticker tape, quote pop-up, jump to Global markets | ✅ |
| 1.7 | "As of" time | 🔧 it moved forward even when a refresh failed or something else loaded |
| 1.8 | Data sources dialog and Refresh now | ✅ |
| 1.9 | Methodology, Disclaimer and About dialogs | ✅ |
| 1.10 | Shortcuts dialog | ✅ |
| 1.11 | First-visit notice | ✅ |
| 1.12 | Automatic 5-minute refresh | 🔧 it wiped the News search and closed a full-screen chart |
| 1.13 | Keys: ⌘K / Ctrl K, `/`, `?`, F1–F4, Esc, Tab inside dialogs | ✅ |

## 2. Search and commands
| # | Feature | Result |
|---|---|---|
| 2.1 | Suggestions by ticker and one-word name | ✅ |
| 2.2 | Names of several words ("coca cola", "home depot") | 🔧 no suggestions, "Unknown command" |
| 2.3 | Best match first | 🔧 "google" and "facebook" put leveraged funds first |
| 2.4 | Enter on a company name | 🔧 opened "could not find GOOGLE" |
| 2.5 | Company commands (GP, FA, ANR, COMP, EE, KEY, SIG, BAL, DES, NEWS, OPT) | ✅ |
| 2.6 | Model commands (MASTER, DCF, EPS, LBO, COMPS, 3S, MA) | ✅ |
| 2.7 | Workspace commands and HELP | ✅ |
| 2.8 | Messages for unknown input | ✅ |
| 2.9 | Class shares typed as `BRK.B` | 🔧 accepted with no price |
| 2.10 | Suggestions reappearing after you click away | ⚠️ fixed in code; the test browser cannot reproduce it |

## 3. Overview (home)
| # | Feature | Result |
|---|---|---|
| 3.1 | Four index tiles | ✅ |
| 3.2 | Index chart, 1W to 5Y | ✅ |
| 3.3 | Compare indices | ✅ |
| 3.4 | Full-screen chart | ✅ |
| 3.5 | Hover and arrow-key read-out | ✅ |
| 3.6 | Return, high, low and drawdown for the range | ✅ |
| 3.7 | Watchlist: quotes and returns views, column sorting | ✅ |
| 3.8 | Edit watchlist picker | 🔧 added companies showed "—" for range, volume and trend |
| 3.9 | Market map (30 / 60 / 120), tiles open the company | ✅ |
| 3.10 | Market breadth dialog | ✅ |
| 3.11 | Market movers tabs and Show all | ✅ |
| 3.12 | Sector performance | ✅ |
| 3.13 | Global markets table (World, FX, Commodities, Crypto) | ✅ |
| 3.14 | Treasury yields panel | ✅ |
| 3.15 | Calendar: economy | ✅ |
| 3.16 | Calendar: earnings tab | 🔧 always empty |
| 3.17 | Market headlines | ✅ |
| 3.18 | Company headline filters | 🔧 showed general market news |
| 3.19 | Customize panels | ✅ |
| 3.20 | Classic layout (watchlist, movers, sectors, heatmap) | ✅ |

## 4. Global markets
| # | Feature | Result |
|---|---|---|
| 4.1 | At-a-glance tiles | ✅ |
| 4.2 | Markets table, six groups | ✅ |
| 4.3 | Performance chart, 1M and 3M | ✅ |
| 4.4 | Performance chart, 1Y, 3Y and 5Y | 🔧 showed only three months (indices: one year) |
| 4.5 | Highlight a line, hover and arrow keys | ✅ |
| 4.6 | Choose stocks to compare | 🔧 a chosen stock could silently drop out |
| 4.7 | Treasury yield curve | ✅ |
| 4.8 | Fear & Greed | ✅ |
| 4.9 | Economic calendar | ✅ |
| 4.10 | Most shorted | 🔧 empty unless you had opened the Screener |

## 5. Macro
| # | Feature | Result |
|---|---|---|
| 5.1 | Yield curve and 10Y − 2Y spread | ✅ |
| 5.2 | Latest releases | 🔧 payroll change read "−150.00" beside "-6K" |
| 5.3 | Economic calendar | ✅ |
| 5.4 | Central bank rates | ✅ |
| 5.5 | IPO calendar | 🔧 always empty |

## 6. News
| # | Feature | Result |
|---|---|---|
| 6.1 | Market headlines | ✅ |
| 6.2 | Company tabs | 🔧 only "All" and "Saved" existed |
| 6.3 | Search and source filter | ✅ |
| 6.4 | Open a headline | 🔧 **company headlines did nothing and threw an error** |
| 6.5 | Link to the publisher | ✅ link present, opens a new tab (not followed) |
| 6.6 | Save, remove, Saved tab | 🔧 saved items vanished after a reload |

## 7. Earnings
| # | Feature | Result |
|---|---|---|
| 7.1 | Calendar with company and date filters | 🔧 **showed one company**: it only looked three weeks ahead. Now ten weeks (258 reports), with report dates from the quote feed, confirmed before-open / after-close, and estimates for the 60 soonest |
| 7.2 | Past results per company | 🔧 loss-making quarters drew bars off the track |
| 7.3 | Watchlist side panel | ✅ |
| 7.4 | Reported tab: actual against estimate, with surprise, for the last three weeks | ➕ checked with real results copied from the live feed (this machine has no paid-calendar key) |
| 7.5 | Find a company in the calendar | ➕ |

## 8. Screener
| # | Feature | Result |
|---|---|---|
| 8.1 | Text search | ✅ |
| 8.2 | Lists: All, Gainers, Losers, Active, Shorted | ✅ |
| 8.3 | Market cap, change and price filters | ✅ |
| 8.4 | Column sorting | 🔧 lower-case names sorted after Z |
| 8.5 | Show more, Clear, remembered filters | ✅ |
| 8.6 | Side panels | ✅ |

## 9. Company research
| # | Feature | Result |
|---|---|---|
| 9.1 | Header and jump bar | ✅ |
| 9.2 | Add position, Options, Watch, Open DCF | 🔧 Open DCF was offered for ETFs and crypto |
| 9.3 | Price chart, 1M to 1Y | ✅ |
| 9.4 | Price chart, 3Y and 5Y | 🔧 showed one year |
| 9.5 | Compare with SPY | ✅ |
| 9.6 | Key statistics | ✅ |
| 9.7 | Financial statements | 🔧 a shrinking loss showed as a red fall; now "n/m" |
| 9.8 | Earnings bars | 🔧 broken for loss-makers |
| 9.9 | Analyst ratings and targets | ✅ |
| 9.10 | Signals | 🔧 missing data could read as bullish or bearish |
| 9.11 | Peers | ✅ |
| 9.12 | Balance sheet | ✅ |
| 9.13 | About | ✅ |
| 9.14 | Company headlines | 🔧 would not open |
| 9.15 | ETF, crypto, foreign and unknown symbols | ✅ |
| 9.16 | 1D and 1W price charts (5-minute and hourly) | ➕ |
| 9.17 | Next report date on the company page, marked "(est.)" until confirmed | ➕ |

## 10. Models
| # | Feature | Result |
|---|---|---|
| 10.1 | Company picker and "Another ticker" | ✅ |
| 10.2 | Summary with six scenarios | 🔧 a negative share price had no explanation |
| 10.3 | DCF | ✅ |
| 10.4 | EPS | ✅ |
| 10.5 | LBO | ✅ |
| 10.6 | Comparable companies | 🔧 peers' EV/EBITDA and margins always blank |
| 10.7 | Three-statement | 🔧 banks projected an 85% margin with no warning |
| 10.8 | M&A | 🔧 **no target to choose, so the tool was unusable** |
| 10.9 | Every input field with zero, negative, huge, blank and text values | ✅ |
| 10.10 | Reset and saved inputs | 🔧 **saved M&A inputs were deleted with a false warning** |
| 10.11 | Phone "Edit inputs" toggle | ✅ |
| 10.12 | Messages for ETFs, crypto, unknown tickers and feed outages | 🔧 an outage said Apple had no statements |

## 11. Options
| # | Feature | Result |
|---|---|---|
| 11.1 | Choose the underlying | ✅ |
| 11.2 | Call / Put, Buy / Sell | ✅ |
| 11.3 | Input validation | ✅ |
| 11.4 | Price, Greeks, payoff chart, model chain (put–call parity matches) | ✅ |
| 11.5 | Saved inputs and Reset | 🔧 the underlying price stayed at its old value for good |

## 12. Watchlist
| # | Feature | Result |
|---|---|---|
| 12.1 | Add with validation | 🔧 `BRK.B`, the form's own example, gave a blank row |
| 12.2 | Remove, Reset, Sort | ✅ |
| 12.3 | Summary | ✅ |
| 12.4 | Remembered between visits | ✅ |

## 13. Portfolio
| # | Feature | Result |
|---|---|---|
| 13.1 | Add with validation | ✅ |
| 13.2 | Average cost on repeat buys | ✅ |
| 13.3 | Edit, Remove, Clear all, Load sample | ✅ |
| 13.4 | Totals, allocation and profit/loss bars | ✅ |
| 13.5 | "Where this is saved" label | 🔧 said "Session only" when holdings were saved |

## 14. Account
| # | Feature | Result |
|---|---|---|
| 14.1 | Sign in | ⚠️ passes with the stand-in service; **real Google sign-in not tested** |
| 14.2 | Watchlist sync (with security token) | ✅ stand-in |
| 14.3 | Download my data | ✅ stand-in |
| 14.4 | Sign out | ✅ stand-in |
| 14.5 | Delete account: cancel and confirm | ✅ stand-in |
| 14.6 | Cancelled, failed and unavailable messages | ✅ |

## 15. Site behaviour
| # | Feature | Result |
|---|---|---|
| 15.1 | Real addresses, deep links, back and forward | ✅ |
| 15.2 | Old `#` links and `/login`, `/account` redirects | ✅ |
| 15.3 | Opening a link in a new tab | 🔧 lists redrawn on the page opened the wrong page |
| 15.4 | 404 page and disclaimer page | ✅ |
| 15.5 | Page titles and search-engine copy | 🔧 titles were overwritten; `/dashboard` promised things it does not show |
| 15.6 | Import of watchlist and holdings from old Meridian | ✅ |
| 15.7 | Browser storage blocked or full | ✅ |
| 15.8 | Data feeds fully or partly down | ✅ |
| 15.9 | Phone width (375 px), every page | ✅ |
| 15.10 | Keyboard access: skip link, focus outline, labels | ✅ |
| 15.11 | Lighthouse audit | ⚠️ not run: the DevTools browser was held by another session |

## Automated tests
99 library tests, 191 model-maths tests and 199 API tests pass (489). New ones cover search ranking, symbol spelling,
growth, earnings bars, signals, saved model state, headlines, the new loaders, the earnings calendar and chart sources.

## Limits of the earnings calendar
- Dates from the quote feed cover about 290 large companies. Smaller ones appear only if the paid calendar lists them.
- An unconfirmed date reads "Date est." and can move.
- The Reported tab depends on the paid calendar's actuals, which cover only part of the market.

## Changed without a browser check
- Model pages rebuild when a price moves, so "current price" is not stuck at the first load.

## Not changed (your call)
- Model outputs differ from the old Meridian (for example AAPL), because Multiple uses its own formulas.
- Some old analysis panels (valuation scorecard, short interest, dividends, ownership) and price alerts still do
  not exist in Multiple. Price alerts need a server that runs when the page is closed.

---

# Second sweep, 2026-12-21

After the first sweep shipped (PR #15). Released on the owner's go.

## Checked
| Check | Result |
|---|---|
| HTML planted in every text field from every feed | one unescaped field (calendar impact), fixed; no script could run |
| Each of 19 data feeds failed on its own, 13 pages each | one break: the yield feed (fixed) |
| One slow feed | held the whole app on the loading screen; fixed |
| Numbers on screen against the live feeds (price, ratios, statements, targets, index levels, yields, sectors) | all match |
| Cost of the earnings calendar per request | varying the date range bypassed its cache; fixed |
| Accessibility of the new pieces: names, duplicate ids, contrast, phone width | clean |

## Fixed
- 🔧 With the Treasury-yield feed down, Global markets did not draw and Macro printed NaN.
- 🔧 The app now opens once prices arrive (about 1.3 s with a slow feed) and fills in the rest.
- 🔧 Calendar impact label is escaped; feed rows whose symbol is not a ticker are dropped.
- 🔧 For lenders, the risk panel claimed debt, current ratio and cash flow raised no flag, though they are not checked. It now names only the checks that ran.
- 🔧 Earnings look-ups are cached per company, and the date range is held to what the calendar can answer.

## Added
| Feature | Notes |
|---|---|
| ➕ Compare page (`/compare/aapl,msft`) | up to four companies, one-year price chart, 13 measures; command "AAPL VS MSFT" |
| ➕ Technicals | RSI, MACD, 50/200-day averages, volume against average |
| ➕ Risk flags | plain facts from the statements; lenders skip debt and cash-flow checks |
| ➕ Dividend | yield, amount, payout, ex-date |
| ➕ Ownership and short interest | institutions, insiders, shares short |
| ➕ Insider transactions | latest eight filings |
| ➕ CSV download | screener, watchlist, portfolio, financials, comparison |

## Left out on purpose
- Price alerts: they need a server running while the page is closed.
- An "Undervalued / Overvalued" score: it reads as investment advice.

Tests: 111 library, 191 model maths, 202 API (504), all passing.
