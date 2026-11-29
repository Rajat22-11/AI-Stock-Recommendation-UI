## Context

- **Rendering.** Every page is an async server component that calls `await connection()` and reads through one reader in `src/lib/queries.ts`, using the `server-only` anon client. There are no client-side fetches. The only client components are `SiteNav` (it uses `usePathname`), the equity tooltip and the candle crosshair. Tooltips and expanders use the popover API and `<details>`, with no JavaScript.
- **Next 16** (from `node_modules/next/dist/docs`):
  - Layouts do not receive `searchParams`.
  - `useSearchParams` in a prerendered route makes the build fail unless the component sits inside a `<Suspense>` boundary. `_not-found` is prerendered and shares the root layout.
- **Live DB on 2026-10-25.**
  - **Breakout views** keep every column the UI selects (verified against `information_schema`), and none of them returns Orange rows (verified with signals 250–253 and run 16).
  - **Twin views with identical columns:** equity_daily, book_risk, pnl_monthly/yearly, activity, run_log, rule_effectiveness, signal_checklist.
  - **Twin views that differ:**
    - Open/closed positions: Orange has no `retro_seeded`, `trim_price`, `trimmed`, `why_grade` or `setup`. It adds `target_price`, `partial_exit_done`, `dist_to_target_pct`, `ema8/21`, `below_ema8/21`, `zone`, `rs_tag`, `entry_low/high`.
    - Trade stats: Orange has `zone`, `rs_tag`, `market_state` instead of `why_grade`, `setup`.
  - **Orange data so far:**
    - `v_strategy_summary`: 2 rows.
    - `v_orange_market`: 1 row. `confirmed_uptrend`, source marketsmith, `nifty_stack_ok = false`, SMA150/200 null, breadth null, size guidance 10.
    - `v_orange_watchlist`: 3 WATCH rows. Only IPCALAB has pivot, band, stop, target and size. GCSL and PVRINOX have no base (pivot null).
    - `v_orange_signals`: 4 rows (plus COFORGE, SKIP). `v_orange_signal_checklist`: 48 rows.
    - Equity, book risk and trade stats: one seeded row each. Positions, events, trade reviews, rule effectiveness: 0 rows.
  - **Raw tables** (`positions`, `trade_reviews`, `events`, `signals`, `runs`) carry `strategy`. `config.key` is the sole primary key, and Orange keys are prefixed `orange_`.
  - **`v_orange_positions`** has no `window_start/end` or `stop_initial`. Those exist only on the raw `positions` table.
- **No tests, no generated types.** There is no test runner. `types.ts` is hand-written, and every numeric field is `Num = number | string`.

## Goals / Non-Goals

**Goals:**
- One place decides "which view for which strategy". Pages read a `Strategy` and a source map, and never a view name.
- Breakout renders byte-for-byte the same visible text at the same URLs.
- Orange looks like part of the same product. It reuses Section, DataList, Field, StatusChip, Marker, TagChip and the existing tokens.
- Client JavaScript stays as it is today. Navigation is links, expanders are `<details>`, and the drawer is server-rendered.

**Non-Goals:**
- The activity feed (`v_activity` / `v_orange_activity`). It needs its own design, so it moves to a follow-up change.
- A side-by-side comparison view of both books, or any combined total.
- An Orange candlestick or trade page. The drawer covers signal detail until Orange has positions worth charting.
- Repairing DB text quality (see Risks).
- Sorting or filtering controls.

## Decisions

### D1. Strategy lives in the URL and is parsed once per page

`parseStrategy(searchParams.strategy)` returns `'orange'` only for the exact value `orange`. Anything else, including a missing value, returns `'breakout'`.

- Breakout links never carry the parameter, so existing URLs, bookmarks and the regression baseline stay identical.
- *Alternatives:*
  - A cookie or localStorage: hidden state, links can't be shared, and it breaks the "link keeps strategy" requirement.
  - A path segment (`/orange/...`): duplicates every route folder and breaks existing URLs.

### D2. `src/lib/strategy.ts` is the single mapping layer

It exports:
- **`STRATEGIES`:** for each strategy, the subtitle text (Breakout keeps the literal "Breakout-with-volume paper book"; Orange is "Orange swing paper book") and the verdict order and colours.
- **`SOURCES[strategy]`:** view names and select-column strings for equity, open, closed, book risk, P&L monthly/yearly, run log, run signals, trade stats and rule effectiveness. The Orange checklist has no Breakout twin, so the watchlist reader reads it directly.
- **`signalHref(id, strategy)`** and **`routeOf(path)`:** where a signal's detail lives (`/trade/<id>` or the Orange drawer), and which top-level route a path belongs to (used by the switcher).
- **`FEATURES[strategy]`:** `ideas`, `tradePage` and `reviewBuckets` for Breakout; `marketGate` and `watchlist` for Orange.
- **`ROUTES[strategy]`:** which top-level paths exist (`/`, `/review`, `/runs` for both; `/watchlist` for Orange only).
- **`withStrategy(href, strategy)`:** adds `strategy=orange` only for Orange, and keeps any existing query and hash.

Readers in `queries.ts` take `strategy` and look up `SOURCES`. Raw-table reads add `.eq("strategy", strategy)`.

*Alternatives:*
- If/else in each reader: scatters view names, so it is easy to miss one.
- One Postgres view with a strategy column: forbidden, because this change is UI only.

### D3. Column differences are handled where rows enter the app, not in components

- Readers select per-strategy columns and return the shared row types. Orange rows get `retro_seeded: false`, so `Sym` and RetroBadge work unchanged.
- Orange-only fields (target, EMA flags, partial exit, zone) arrive on an optional `orange` sub-object of `OpenPosition`.
- The page builds its column list as shared columns plus the strategy's extra columns, so Breakout's column array is literally unchanged.
- Trade-stat dimensions become a per-strategy `DIMENSIONS` list:
  - Breakout: why_grade, setup, skill_version, verdict.
  - Orange: zone, rs_tag, market_state, verdict, skill_version.

### D4. Pending entries for both strategies come from raw `positions` filtered by strategy

`v_orange_positions` lacks the window and initial stop. The existing raw read already has the right shape. Adding the filter fixes the leak with the smallest possible diff, and one query serves both strategies. The other leaking reads get the same `.eq("strategy", …)`: the review `positions` map and `trade_reviews` notes.

### D5. Switcher placement: in SiteNav, rendered by each page

- **Pages render the nav.** Each page parses the strategy from its `searchParams` and renders `<SiteNav strategy={…} />` above its `main`. The root layout no longer renders the nav.
- **What SiteNav renders.** It is a client component only for `usePathname`, which doesn't suspend. It shows the brand, the nav links filtered by `ROUTES[strategy]` and wrapped with `withStrategy`, and a two-option segmented control on the right.
- **Segments.** The two options are `<Link>`s with `aria-current`. The group is a `role="group"` labelled "Strategy".
- **Switch target:** the current path if it exists for that strategy, otherwise `/`.
  - `/trade/*` and `/watchlist` don't exist in the other strategy, so their switch goes to `/`.
  - Page-local params such as `ideas` and `signal` are dropped on switch.
- **Fixed-strategy pages.** The trade page, its not-found and the root not-found render the Breakout nav. Only `error.tsx`, which gets no searchParams, uses `SiteNavFromUrl`: `useSearchParams` inside Suspense, with a Breakout fallback.
- *Why not `useSearchParams` in the layout* (the first version): even on dynamic routes it suspends during the server render. The HTML then shipped the Breakout fallback nav and swapped in the real one with an inline script. Without JS, Orange pages would keep the Breakout nav, and their links would drop the strategy.
- *Alternative considered:* a server-rendered switcher in each page header that shows each book's equity. Rejected:
  - it repeats the switcher on every page
  - showing both books' numbers side by side invites mental summing
  - fetching summary data in the root layout would make every page, including not-found, depend on the DB outside `error.tsx`

### D6. Page header shows the selected book only

The Home header reads the selected row of `v_strategy_summary` and shows the strategy subtitle, "Data through <processed_through>", and two extra Orange states:
- "Book opens <book_started_on>" while `book_started_on` > `processed_through`.
- "No runs yet" while `last_run_at` is null.

Breakout's subtitle text and date are unchanged. The date now comes from the summary instead of `config`; the value is identical today, and the baseline proves it. One source avoids two "data through" dates disagreeing on screen.

### D7. Market gate: a full-width banner at the top of every Orange page

It is the first thing below the header on `/`, `/watchlist` and `/runs` for Orange, because it decides whether any trade is allowed.

- **Badge:** dot plus label. Colours:
  - `confirmed_uptrend`: gain colour.
  - `uptrend_under_pressure` and `rally_attempt`: warn colours.
  - `downtrend`: loss colour.
  - `unknown`: muted.

  The label text is always present, so colour is never the only cue. If `state_source = 'proxy'`, a `proxy` Marker follows.
- **MarketSmith chip.** `marketsmith_label` (a column added on 26 Oct, nullable) keeps MarketSmith's raw label when the gate rule downgrades it. When it is set and differs from `market_state`, a neutral TagChip "MarketSmith: <label in words>" follows the badge, for example "Uptrend under pressure · proxy · MarketSmith: Confirmed uptrend". The badge stays the gate's verdict, and the chip only explains where it came from. The chip is neutral, never green, so it can't compete with the amber verdict.
- **Facts:** a compact definition list:
  - "Since <state_since>"
  - "Nifty <close> vs 50/150/200 SMA". A null SMA reads "not computed".
  - "MA stack: aligned / not aligned", in warn style when false.
  - "Filter <filter_count> of <universe_count>"
  - "Size guidance <n>%"

  Size guidance comes from the row, never from `config`. The row is the gate's output after its own downgrades (on 26 Oct: 5%, test size, under pressure), while `config.orange_size_by_market` is only the starting table.
- **Notes:** `notes` in a `<details>` "Agent's read".
- **Empty state:** with no rows, the banner shows a muted "No market read yet".

### D8. Watchlist: cards grouped by verdict, plan-first

- **Layout.** Cards like the Ideas cards, two columns on md, ordered by group (BUY_ZONE, BUY_ZONE_REDUCED, WATCH) and then by `priority_rank`. A 50-column row can't be a readable table, and cards keep the plan figures together. Each group is a Section with a count. An empty group is omitted. All groups empty shows "Nothing on the watchlist".
- **Card head:** symbol (opens the drawer), signal date, verdict with the verdict dot, zone chip, RS tag chip.
- **Plan grid** (only when `pivot` is not null), all values as stored:
  - Buy band `band_low – band_high`
  - Stop and `stop_pct`
  - Target and `target_pct`
  - R:R
  - Size % and position value
  - Rupee risk and portfolio risk %
  - Window
- **No-base state** (`pivot` null): replaces the plan grid with "No base yet · <base_points> points, <base_candles> candles", and keeps the RS performance line. The separate "Base … deep" line is hidden, so the base facts don't appear twice. Six rows of "—" would read as missing data, not as "not ready".
- **Missing plan values:** if `pivot` is set but a stop or target is null (COFORGE), the field reads "n/a" and its % qualifier is dropped, never "— · —".
- **Last close line:** "Last close <last_close> · <last_dist_to_pivot_pct> to pivot", plus an "in band" Marker when `last_close_in_band`.
- **Comparative:** "<passes> of <needed> comparative pillars".
- **Risk sources:** a count chip toned by the stored rule (0 good, 1–2 warn, 3+ bad). The tone uses UI constants, as near-stop does. A `<details>` lists the stored strings.
- **Proxies:** a `<details>` summary "<n> proxies". Each opens to small Marker tags showing the stored text with underscores as spaces. Long ones wrap. Proxies are qualifiers, so they stay out of the scan path.
- **Why:** `why_text` and `notes` in a "Why" `<details>`, as on the Ideas cards.
- **Zone and RS chips:**
  - green zone uses the gain colour, blue zone `v-wait`, red zone loss.
  - RS tag is a neutral TagChip.
  - Text is always shown.

### D9. Signal drawer: URL-addressed, server-rendered

- **URL and placement.** `?signal=<id>` on `/watchlist` (strategy orange). The server reads `v_orange_signals` and `v_orange_signal_checklist` for that id, and renders an `<aside role="dialog" aria-labelledby>` panel: right-side on md and up, full-width sheet on phones. It has a close link back to the same URL without `signal`.
- **Any Orange signal, even off the watchlist.** The panel renders even when the signal is not on the watchlist (COFORGE SKIP from Runs), with a "Not on the current watchlist" note.
- **Not found.** An unknown id, or a Breakout id, shows "Signal not found" in the panel. It does not 404 the page.
- **Contents:**
  - head and verdict
  - plan fields
  - base, RS and comparative fields
  - risk sources and proxies, expanded
  - why
  - the 12-row checklist as a stacked list (rule and StatusChip, then measured, then target) at every width. DataList switches to a table by viewport width, and a 30rem panel on desktop can't fit four columns. n/a rows are muted, and their `measured` text is shown as stored.
- **Focus and Escape.** Focus moves into the panel, onto its Close link, through `autoFocus`. That is plain HTML, no JS. Escape-to-close would need JS, so it is out of scope.
- *Alternatives:*
  - A client drawer with fetched data: adds client JS and a client data path.
  - A separate `/signal/[id]` page: loses list context. The URL drawer gives both deep links and context.

### D10. Verdict palette per strategy, mapped onto existing tokens

Orange verdicts map onto existing tokens:

| Verdict | Token |
|---|---|
| BUY_ZONE | `v-entry` |
| BUY_ZONE_REDUCED | `v-reduced` |
| WATCH | `v-wait` |
| HOLD | `v-hold` |
| REDUCE | `v-alert` |
| SKIP, CASH | `v-nogo` |
| EXIT | `loss` |

`VerdictDot` and the ordering on `/runs` take the strategy's maps. Breakout's map and order are untouched, so its runs page doesn't change. No new colour tokens are needed.

### D11. Returns section (both strategies)

A Section "Returns" on Home, between the equity curve and open positions.
- Two DataLists:
  - Monthly: month, P&L, return %, realised, trades closed, winners.
  - Yearly: year, P&L, return %, end equity, trades closed. `v_pnl_yearly` has no realised or winners column.
- All values are read from the strategy's P&L views.
- Empty state: "No completed months yet".

This is an addition to the Breakout Home page, so the regression baseline is captured with this section excluded. Section ids make the exclusion exact.

### D12. Regression proof: DOM text plus screenshots, same data, same URLs

- **Tooling.** Add `@playwright/test` as a dev dependency, with `scripts/snapshot.mjs` (a plain Node script, no test-runner config). It loads `/`, `/review`, `/runs` and `/trade/<an existing breakout id>` at 1280 and 375 widths.
- **What it saves:** `main` innerText with whitespace normalised, `nav` innerText, and full-page screenshots. Baseline text is read with CRLF normalised, because git may check it out with Windows line endings.
- **Stale-build guard.** Any 4xx on `/_next/static` aborts the run. A server still running an older build serves pages whose CSS is gone, and unstyled innerText differs everywhere.
- **When to run.** Capture the baseline from the pre-switcher commit (the isolation fix, `67d2240`, with the script added in `061bba3`) before the first UI task, and compare after each task group.
- **Same data.** Both captures must happen at the same `processed_through`, so the data is the same. If a Breakout run lands in between, recapture the baseline. Until this branch is merged, recapture from `061bba3`, since `main` doesn't have the script yet. After merging, recapture from the last commit before any Breakout-visible change.
- **Expected differences** are limited to:
  - the nav gaining the strategy control
  - Home gaining the Returns section

  Both are masked by selector. Everything else must match.

## Risks / Trade-offs

- **[A Breakout run lands between baseline and compare]** → Snapshot both at the same `processed_through`. The script records it and refuses to compare across different dates.
- **[A future Orange view changes columns]** → Every select names its columns explicitly, so PostgREST errors loudly ("Tracker database is unreachable") instead of rendering wrong data.
- **[Orange checklist `measured` strings contain broken interpolations]** (`"2 points, 4 candles,  zone"`, `"%"`, `"% (grade )"`) → The UI shows them as stored and mutes n/a rows. Report to the DB owner and fix with `concat_ws`/`coalesce` in the view. Out of scope here.
- **[Nifty SMA150/200 null, breadth null]** → The banner shows "not computed" and omits breadth when null. No layout depends on them.
- **[The gate state and MarketSmith's label disagree]** (on 26 Oct: under pressure from the proxy rule vs MarketSmith's confirmed uptrend) → The badge shows the gate's state, which drives sizing. The MarketSmith chip shows the raw label next to it, and the notes expander explains the downgrade.
- **[The `?signal` drawer has no Escape-to-close and no focus trap]** → It is a non-modal panel with a visible close link, and the page behind it stays usable. Acceptable without JS. Revisit if it is promoted to a modal.
- **[A stale `next start` serves an old build during a compare]** → It produces false text diffs on every page. The script fails on static-asset 4xx responses instead of reporting them as differences.
- **[A new page forgets to render SiteNav]** → It would have no nav at all, which is obvious on sight. Every page file renders it explicitly next to its `main`.
- **[The isolation fix is urgent but sits inside a larger change]** → Tasks group 1 is independent and can be committed and deployed alone before the rest.

## Migration Plan

1. Deploy task group 1 (isolation filters) on its own. Behaviour doesn't change today, so it is a no-risk deploy.
2. Capture the Breakout baseline from that commit.
3. Implement the rest. Compare the baselines, then deploy to Render.
4. Rollback: revert the commit. There is no DB state to undo.
