# Design

## Context

- Pages are async server components that call `await connection()` and read through `src/lib/queries.ts` with the server-only anon client. `src/lib/strategy.ts` holds routes and per-strategy view names. Read the Next 16 guides in `node_modules/next/dist/docs/` before writing page or metadata code.
- Live database, checked with SELECTs on 2026-11-29:
  - `orange_gate_log` has one row (27 Nov, written by a manual run). `index_trend` is an object whose `nifty500` is free text, e.g. "above 21/50/200 EMA". There are no per-EMA fields.
  - `v_orange_watchlist` has 17 rows; 4 have a pivot and 2 a stop. All 17 have object-shaped `proxies`.
  - `v_orange_signals` has 181 live rows (83 SKIP, 98 WATCH) over 11 dates; 17 symbol-date pairs repeat.
  - `v_orange_signal_checklist` returns 12 rules per signal with status `pass`, `weak`, `fail` or `n/a` (about 59% `n/a`). It already omits superseded signals and carries `signal_date`, `verdict` and `excluded`.
  - `orange_signal_detail.checklist` (items `{k, label, value, status, hard}`) is set on one signal.
  - `v_orange_activity` holds only signal rows so far, many sharing one `ts`.
- The API returns a capped number of rows per request (assumed 1,000, the Supabase default). The checklist view has more than 2,000.

## Goals / Non-Goals

**Goals:**
- Every Orange section renders useful content or says why it cannot.
- No database change, no client JavaScript, no new dependency.

**Non-Goals:**
- Anything needing a strict/picks split (see proposal).
- Changing the signal drawer's 12-row checklist, the Breakout pages, or `StatusChip`.
- Showing the gate's sector lists, or other `index_trend` fields.
- Computing trading figures. Counting stored statuses, comparing a close with a stored band and dating a badge are display classifications.

## Decisions

### D1. Home stays one page, Orange branch composed from separate components
Orange-only sections live in their own components; `page.tsx` orders them by strategy. The position and chart sections are defined once and placed in either order, so Breakout markup is unchanged.
*Alternative:* tabs on Home. It hides content and the aim is a page that is visibly not empty.

### D2. Reads
- `getOrangeGate()` replaces `getOrangeMarket()`: `orange_gate_log` ordered by `as_of` desc, `created_at` desc, limit 1. All three Orange pages use it. The stale warning compares it with `v_strategy_summary.processed_through`, so Watchlist and Runs also read that value.
- `getOrangeOverview()`: the full watchlist, the newest run (status, start), the newest 3 runs with non-null `observations` or `lessons`, and 10 activity rows ordered `ts` desc, `signal_id` desc. One `Promise.all`, throwing on error like other readers. It runs only for Orange.
- The watchlist summary reuses the `getWatchlist` column list.

### D3. Freshness from the data date
Age is `processed_through` against today in Asia/Kolkata, in whole calendar days, with thresholds from the spec held as UI constants. 4 days covers a weekend plus a holiday.
*Alternative:* `v_strategy_summary.last_run_at`. Manual and duplicate runs advance it without new data. Trading-day counting would need a holiday calendar.

### D4. Signals page filtering through the URL
Parameters: `date` (`YYYY-MM-DD` or `all`), `verdict` (`SKIP` or `WATCH`), `near` (`1`), `page`. A plain GET form (with a hidden `strategy`) submits them and omits `page`, which resets paging. Parsing is one function that drops anything invalid.
*Alternative:* client-side filtering. It ships every row and checklist to the browser.

### D5. Signals queries
1. Date choices: `signal_date` of live SKIP/WATCH rows, de-duplicated in the reader.
2. Without near-miss: an exact count, clamp the page, then `.range()` of 25 ordered `signal_date` desc, `symbol`, `signal_id`. Counting first avoids the API's error for an out-of-range offset.
3. With near-miss: read candidate ids, count marks per candidate, keep matches, slice 25 ids in the same order, then fetch those rows.
4. Checklists for the visible ids only: view rows plus `orange_signal_detail.checklist` (at most 300 view rows).

Reads that can exceed one response (dates, candidates, near-miss statuses) go through one `readAll` helper that pages with `.range()` over a total ordering until a short page. Near-miss status reads filter the view by the same date, verdict and `excluded = false`, and skip `n/a`, so no long id list is sent.
*Alternative:* a database view with fail and evaluated counts. Cleaner and the right move if signal volume makes step 3 slow, but it is a database change.

### D6. One checklist normaliser
Both sources map to `{label, measured, mark}` with `mark` in pass, weak, fail, unknown. The detail checklist wins when it is a non-empty array. Near-miss counts use the same normalised list, so the filter and the row never disagree. A new mark component is used; `StatusChip` is shared with Breakout and shows "–" for `n/a`.

### D7. Compact watchlist rows
Home uses a dense card per name with a `<details>` for why text, reusing `Qualifiers`, `NoBase` and `VerdictDot`. The full `WatchCard` stays on `/watchlist`.
*Alternative:* `DataList`. Ten columns plus long text do not fit its table.

### D8. Proxies normalised at render
`proxies` is typed as unknown JSON. A helper turns an array or object into a list of strings; other shapes give an empty list. Names and list values pass through `words()`.

### D9. Metadata
Orange titles and descriptions come from `generateMetadata` reading `searchParams` on `/`, `/review`, `/runs` and `/watchlist`; `/signals` is Orange-only. Breakout returns the current values. The strategy switch uses plain anchors: Next's client router reused a path's cached `<head>` across `strategy` values, leaving the other book's title on screen (found in localhost testing). `prefetch={false}` on the switch was not chosen, because a full load also discards anything cached for the book being left.

## Risks / Trade-offs

- [Scheduled runs may not write `orange_gate_log`] → The banner dates itself and warns when behind. Confirm with the tracker owner before release.
- [Gate log and `orange_market_log` can disagree, and the ledger's EMA exit reads the latter] → The banner shows only the gate log, as asked. Reported as a follow-up.
- [Checklist rules differ between the two sources, so one signal can show different fails in the drawer and on `/signals`] → Accepted; only one signal has both. Revisit when more runs write the new checklist.
- [`near` reads grow with history] → Fine at hundreds of signals; move counts into a view past a few thousand.
- [Row cap lower than 1,000] → `readAll` takes its page size as a constant and a task checks it against the live API.
- [Home gets long on a phone] → Reviews and why text are collapsed, activity is capped at 10.

## Migration Plan

1. Archive `strategy-switcher`.
2. Recapture the Breakout baseline from the current commit.
3. Ship the proxies fix first; it stands alone.
4. Ship the rest, then verify on Render.
5. Rollback: revert the commit. No data changes.
