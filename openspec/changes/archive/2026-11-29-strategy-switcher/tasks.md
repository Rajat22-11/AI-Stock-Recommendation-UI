## 1. Strategy isolation fix (ship and deploy alone, before Orange's first pending position)

- [x] 1.1 Add `.eq("strategy", "breakout")` to the pending `positions` read in `getDashboard`, and to the `positions` and `trade_reviews` reads in `getReview` (design D4). Verify that `npm run lint` and `npm run build` pass, and that `/` and `/review` show the same pending entries and review buckets as before (2 pending entries today)
- [ ] 1.2 Commit and deploy group 1 on its own. Verify on Render that `/` and `/review` render unchanged

## 2. Regression baseline (before any other code change)

- [x] 2.1 Add `@playwright/test` as a dev dependency and a `snapshot` npm script. It loads `/`, `/review`, `/runs` and `/trade/<an existing breakout signal id>` at 1280px and 375px against a running `next start`, and saves the normalised `main` and `nav` innerText plus full-page screenshots under `tests/baseline/`, recording `processed_through` (design D12). Verify that the script runs and writes 8 text files and 8 screenshots
- [x] 2.2 Add a `snapshot:compare` mode that diffs the current capture against the baseline. It masks the strategy control (`[data-strategy-switch]`) and the Returns section (`#returns`), and refuses to compare when `processed_through` differs. Verify that comparing the baseline with itself reports zero differences
- [x] 2.3 Capture the baseline from the group-1 commit and commit it. Document how to run and refresh it in `README.md`, and verify that the documented commands work as written

## 3. Strategy mapping and data layer

- [x] 3.1 Create `src/lib/strategy.ts` with:
  - `Strategy`, `parseStrategy`, `withStrategy`
  - `STRATEGIES` (subtitle, verdict order and colour maps)
  - `SOURCES` (view names and column lists per reader)
  - `FEATURES`
  - `ROUTES`

  (design D1, D2, D10). Verify by lint and build, plus a short table-driven check that `parseStrategy` returns orange only for `"orange"` and that `withStrategy` keeps existing query and hash and adds nothing for breakout
- [x] 3.2 Add the Orange row types to `types.ts`:
  - `OrangeMarket` and `WatchItem`
  - `OrangeSignal`
  - `StrategySummary`
  - the optional `orange` extras on `OpenPosition`
  - `PnlMonth` and `PnlYear`, and the `Watchlist` reader result

  Use `Num` for numeric fields and `string[]` for the jsonb arrays. Verify that the build passes
- [x] 3.3 Make `getDashboard`, `getReview` and `getRuns` take a `strategy` and read through `SOURCES`, giving Orange rows `retro_seeded: false` and mapping the Orange extras (design D3). Add `v_strategy_summary` (the selected row) and the P&L monthly/yearly reads to `getDashboard`. Verify that the Breakout baseline compare is still clean, apart from the masked areas
- [x] 3.4 Add readers `getOrangeMarket()` (the latest `v_orange_market` row) and `getWatchlist(signalId?)`: `v_orange_watchlist`, plus the `v_orange_signals` row and `v_orange_signal_checklist` rows when a signal is given, all in one `Promise.all`. Verify against the live DB that run 16 data returns 1 market row, 3 watchlist rows, and 12 checklist rows for signal 250

## 4. Header, switcher and links

- [x] 4.1 Extend `SiteNav`:
  - take the strategy as a prop from the page
  - filter links by `ROUTES[strategy]` and wrap them with `withStrategy`
  - add the Breakout | Orange segmented links with `aria-current`, in a `role="group"` labelled "Strategy", with `data-strategy-switch`
  - switch target = the same path if available, otherwise `/`, dropping page-local params

  Render it from each page with the parsed strategy, not from the layout (design D5). Verify that `npm run build` succeeds, which proves `_not-found` prerenders. Then check the spec scenarios by hand: `/trade/28` → Orange goes to `/?strategy=orange`, and keyboard Tab+Enter works
- [x] 4.2 Make every internal link strategy-aware by passing `strategy` into `SymbolLink`, the Ideas tab links, run anchors and the drawer links. Breakout output must stay unchanged. Verify with a grep of the rendered Orange HTML that every internal `href` carries `strategy=orange`, and that the Breakout baseline compare is clean
- [x] 4.3 Make the Home header subtitle read the summary row: the strategy subtitle, data through, and "Book opens …" / "No runs yet" (design D6). Verify that Orange shows "Orange swing paper book · Data through 23 Oct 2026 · Book opens 26 Oct 2026" with today's data, and that Breakout matches the baseline

## 5. Shared pages for both strategies

- [x] 5.1 Home:
  - pass `strategy` to `getDashboard`
  - hide Ideas unless `FEATURES.ideas`
  - render the BookRisk, equity curve, open, closed and pending sections from the strategy's data

  Verify that Orange renders the seeded ₹10,00,000 tiles, "0 / 8" book risk, the single-row equity note and the three empty-list messages, and that the Breakout compare is clean
- [x] 5.2 Orange extra columns on open positions: target, to-target, "below 8 EMA" (warn) and "below 21 EMA" (loss) flags, and a "partial exit" Marker. Rows link to the drawer (spec: pnl-dashboard). Breakout's column array is unchanged. Verify with a temporary fixture row, or a live position once one exists, that the flags render with text labels
- [x] 5.3 Build the `Returns` section (`id="returns"`) with monthly and yearly DataLists and the "No completed months yet" empty state (design D11). Verify that Breakout shows the stored October row with `signedInr`/`pct` formatting, and that Orange shows its seeded "Oct 2026 · ₹0" row (the empty state applies only when the views return no rows)
- [x] 5.4 Runs page:
  - pass `strategy`
  - use the strategy's verdict order and colours for the mix and the chips
  - link Orange chips to `/watchlist?strategy=orange&signal=<id>`

  Verify that Orange shows run 16 with "WATCH 3", "SKIP 1" and the COFORGE chip linking to signal 253, and that the Breakout compare is clean
- [x] 5.5 Review page:
  - pass `strategy`
  - per-strategy `DIMENSIONS`, omitting dimensions with no rows
  - show the outcome lists only when `FEATURES.reviewBuckets`

  Verify that Orange shows the banner "0 closed trades", the overall line and "No closed trades to score rules yet", and no outcome lists, and that the Breakout compare is clean

## 6. Orange-only UI

- [x] 6.1 Build `MarketGate`:
  - state badge with its colour mapping and a word label
  - `proxy` Marker
  - facts list: since, Nifty vs SMAs with "not computed", MA stack aligned/not aligned, filter of universe, size guidance from the row
  - "Agent's read" `<details>`
  - "No market read yet" state

  Render it below the header on Orange Home, Watchlist and Runs (spec: orange-market-gate, design D7). Verify with today's row that it shows "Confirmed uptrend", "MA stack not aligned" in warn style, "67 of 1,412", "Size guidance 10%" and "not computed" for the 150/200-day SMA
- [x] 6.2 Build `src/app/watchlist/page.tsx`:
  - redirect to `?strategy=orange` when the param is missing
  - read `getOrangeMarket` and `getWatchlist` with `connection()`
  - group sections BUY_ZONE / BUY_ZONE_REDUCED / WATCH ordered by `priority_rank`
  - "Nothing on the watchlist" empty state

  Set metadata title "Watchlist · Paper P&L". Verify that `/watchlist` redirects, and that today's data shows one "Watch" group with IPCALAB, GCSL, PVRINOX in order
- [x] 6.3 Build `WatchCard` (design D8):
  - head: symbol linking to the drawer, date, verdict dot, zone chip, RS tag
  - plan grid when `pivot` is set, or the "No base yet · N points, M candles" state
  - last close line with the "in band" Marker
  - comparative pillars
  - risk-source count chip (0 good / 1–2 warn / 3+ bad) with a `<details>` list
  - "N proxies" `<details>` with proxy Markers
  - Why `<details>`

  Verify that IPCALAB shows the plan values from the spec scenario, that GCSL and PVRINOX show the no-base state, and that the layout holds at 375px with no horizontal scroll
- [x] 6.4 Build `SignalDrawer` (design D9):
  - server-rendered `<aside role="dialog" aria-labelledby>`, right panel at md and up, full width below
  - close link without `signal` (autoFocus)
  - contents: head, plan, base/RS/comparative, full risk and proxy lists, why/notes
  - 12-row checklist as a stacked list with StatusChip at every width, with n/a rows muted
  - "Not on the current watchlist" and "Signal not found" states

  Verify against `signal=250` (12 rows, two fails), `signal=253` (off-list note) and `signal=999999` (not found), and that the watchlist still renders behind each
- [x] 6.5 Add the Orange verdict palette and order to `STRATEGIES` using existing tokens (design D10). Make `VerdictDot` and `verdictRank` take the strategy's maps. Verify that the Breakout runs page matches the baseline, and that the Orange WATCH dot uses `v-wait`

- [x] 6.6 Add the MarketSmith label to the market gate (spec: orange-market-gate "MarketSmith label", design D7):
  - add `marketsmith_label` to `OrangeMarket` and to the `getOrangeMarket` select
  - render a neutral "MarketSmith: <label in words>" TagChip after the badge and proxy tag, only when the label is set and differs from `market_state`

  Verify with the 26 Oct row that Orange Home, Watchlist and Runs show "Uptrend under pressure" (amber), "proxy" and "MarketSmith: Confirmed uptrend", and that the Breakout compare is still clean

## 7. Integration checks

- [x] 7.1 Run `npm run lint`, `npm run build` and `snapshot:compare` across all four Breakout routes at both widths. Verify zero differences outside the masked strategy control and Returns section
- [x] 7.2 Walk through Orange at 375px and 1280px in light and dark mode: Home, Watchlist (with and without the drawer), Review, Runs. Verify that no screen shows a Breakout figure or a combined total, that every empty state reads as designed, and that keyboard Tab order reaches the switcher, the cards' expanders and the drawer close link
- [ ] 7.3 Deploy to Render. Verify that `/` (unchanged), `/?strategy=orange`, `/watchlist?strategy=orange&signal=250` and `/runs?strategy=orange` load with HTTP 200

## Workflow follow-up

- Archived on 29 Nov 2026 with 1.2 and 7.3 unchecked, by the owner's decision. On that date commit `6e5924e` was live on Render and `/`, `/review`, `/?strategy=orange` and `/runs?strategy=orange` returned HTTP 200; page contents were not compared. No separate group 1 deploy was seen. `/watchlist?strategy=orange`, with and without `signal=250`, returned HTTP 500 (`TypeError: d.map is not a function`), likely from object-shaped `proxies`; task 2.1 of `orange-page-redesign` covers it.

- Report the DB text issues to the tracker owner (outside this repo): `v_orange_signal_checklist.measured` concatenates nulls ("2 points, 4 candles,  zone", "%", "% (grade )"), and `v_orange_market` has no Nifty 150/200 SMA.
- Follow-up change for the activity feed (`v_activity` / `v_orange_activity`).
- The README says to recapture the baseline from `main`. That only works after this branch is merged; until then, recapture from `061bba3` (design D12).
- Archive this change after review, then verify that the specs merged into `openspec/specs/`.
