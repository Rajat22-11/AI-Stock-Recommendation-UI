## Context

The Orange selection service (a separate Python repo) writes one chart record per stock that reached base detection. Its contract is `docs/chart-contract.md` there; the writer is `to_record` in `orange/viz/snapshot.py`, `RECORD_VERSION = 1`. Verified against the live database today: `orange_run_state` has one `succeeded` row (`run_type` adhoc, session 2026-12-17, `result.live_writes` false, `review_omitted` 50); `orange_base_snapshots` is empty; both are readable with the publishable key and the run `result` is about 1.5 MB.

The app is Next.js 16 (see AGENTS.md: APIs differ from older versions, so the implementer reads the relevant guide in `node_modules/next/dist/docs/` first), server-rendered per request via `connection()`, Tailwind with CSS-variable tokens, and one existing chart, `CandleChart.tsx`, which is SVG with `preserveAspectRatio="none"`, HTML labels and markers positioned by percentage, and the shared client `ChartCursor` for the readout. Readers live in `src/lib/queries.ts` and use the server-only `supabase()` client.

## Goals / Non-Goals

**Goals:**
- Draw the service's record faithfully using only what the record stores (no recomputation of zones, points, pivot, levels).
- Work today from the dry-run run, switch to snapshots without a code change in the chart.
- Every missing or odd input ends in a message, never a crash or blank area.
- Testable without a database, and verified in a real browser per the project rules.

**Non-Goals:**
- No schema change, no writes, no service change, no new dependency.
- No chart on Breakout pages, no weekly view, no editing of the record.
- No re-detection of bases in TypeScript.

## Decisions

**1. Two sources behind one reader, snapshot first.** `getBaseChart({symbol, signalId?})` returns a discriminated result: `{kind: "chart", record, source: "snapshot" | "run", dryRun, sessionDate}` or `{kind: "empty", reason}` with reasons `unreadable`, `no_run`, `no_charts`, `no_record`. It never throws; Supabase errors become `unreadable`. The signal drawer passes `signalId` and reads `orange_base_snapshots` by `signal_id` (primary key). `/bases` reads the run, then asks the snapshot table for the symbol on the run's `session_date` and prefers it; otherwise it uses `result.charts`. Alternative considered: one merged view in SQL; rejected because it needs a schema change.

**2. Never pull the whole `result`.** The list query selects `session_date, run_type, live:result->>live_writes, review:result->review`. The chart query selects `chart:result->charts->SYMBOL` for one symbol. The symbol goes into a JSON path, so it is validated against `^[A-Za-z0-9&_-]{1,20}$` and rejected otherwise (a symbol like `M&M` must work and `a,b` must not reach the query). Whether a review entry has a chart is read from its `chart` field being non-null (the service sets it only when the symbol was charted); the path itself is ignored, as the contract says. If the path syntax cannot carry a given symbol, the fallback is to treat it as `no_record`, not to fetch the whole column.

**3. Dry-run is `live_writes !== true`.** Anything from `orange_run_state` with `live_writes` false or absent is marked "Dry run · session <date>". Snapshots are never marked. A run missing the field is treated as dry-run, the safe reading.

**4. Validate before drawing; one pure module.** `src/lib/baseChart.ts` has no `@/` imports and no React, so Node can run it directly (Node 26 strips types) in `node --test`. It exports: `parseRecord(raw)` returning `{ok: true, record}` or `{ok: false, reason}` (wrong `v`, missing or unequal bar arrays, fewer than the minimum candles, bad index, non-numeric prices); `layoutBase(record)` returning the window, price scale, zones, points, pivot, levels and close marker as plain numbers; and `explainReason(code)`. The component only turns that layout into markup. Hand-written checks, no schema library.

**5. Window and scale.** Window start is `max(0, point1.idx - candles_before_point1)`; if more than `max_candles` would show, the latest `max_candles` are used. Price scale covers candle highs and lows in the window plus the zone bands and trade levels, with the same 6% padding and `niceTicks` as `CandleChart`. Points or bands whose index falls before the window are clamped to its left edge rather than dropped. `bars.dates` may be null: the readout then says "Bar n" and the date range is omitted.

**6. Drawing, in `CandleChart`'s manner.** SVG (stretched, non-scaling strokes) holds the zone rects, grid, candles, buy band, stop/target lines, candidate polylines. Anything with text or a shape that must not distort (zone labels, numbered point badges, pivot ring, last-close marker, level labels in the right gutter) is an absolutely positioned HTML element by percentage, as `CandleChart` does for markers and labels, with the same label-spreading helper (extracted into `src/lib/chart.ts` so both charts share it, with `CandleChart` output unchanged). Up days are lighter/hollow and down days solid so direction does not depend on colour. Zone colours are new tokens (`--zone-green`, `--zone-blue`, `--zone-red`, with dark variants) in `globals.css`; green and red are not the gain/loss colours reused, because a zone is not a profit. The service's own palette (`#1b8a4b`, `#2563c9`, `#c43d3d`) is the starting point.

**7. Text is not optional.** Zone labels carry name and range; points carry numbers; a list beneath the figure repeats levels, points and zone ranges as text, which also serves as the accessible description. The result line mirrors the service's own summary wording (VALID / INVALID / NO BASE).

**8. Reason codes.** A small table maps known codes to sentences, with pattern entries for `green_needs_N_points`, `blue_needs_N_points`, `red_needs_N_points`, and exact entries for `red_zone`, `grade_e`, `strong_market_grade`, `mixed_market_green_only`, `mixed_market_grade`, `insufficient_history`, `min_candles`, `min_points`, `flat_base`, plus the candidate flag `no_contraction`. Unknown codes show raw. The sentences describe the rule; they do not restate thresholds the record does not carry.

**9. Placement.** New page `/bases` (Orange only, redirect pattern copied from `/watchlist`) with the review list as links and the chart for `?symbol=`; the page is added to the Orange `ROUTES`. The signal drawer gets a "Base chart" section. This placement was not specified in the request; it is a reversible choice and the chart component is placement-independent.

**10. Fixtures.** The service's `docs/chart-record.sample.json` (ACE, 260 bars, valid, levels present) is copied to `tests/fixtures/` as the base fixture. Edge cases (grade E invalid, no_base, no levels, no primary, pivot disagreement, null dates, `v` 2, malformed arrays) are produced by small mutations in a test helper rather than stored as many files. For browser checks against the built app, a server-only env var (`ORANGE_CHART_FIXTURE_DIR`) makes the reader load records from that directory instead of Supabase. It has no `NEXT_PUBLIC_` prefix, is unset in `render.yaml`, and is documented as test-only. Because real run data exists now, browser checks also run against the live read-only source.

## Risks / Trade-offs

- [Record format changes] -> `v` is checked and anything else is an empty state naming the version; the reader never guesses.
- [JSON-path read fails for an unusual symbol] -> symbol validated and URL-encoded; failure falls to "no record" rather than reading 1.5 MB. Tested with `M&M`.
- [Dry-run data pruned after 30 days] -> `no_charts` state keeps the review list visible and says why.
- [The review list is capped (`review_omitted`)] -> the page shows that count so a missing stock is not mistaken for an unflagged one.
- [Prices not split-adjusted] -> the page states "daily bars, not split-adjusted", per the contract.
- [Fixture env var left set in production] -> unset in `render.yaml`, read only server-side, and the page marks fixture data "Fixture data" so it cannot pass for real.
- [Sub-pixel layout with stretched SVG] -> text and shapes that must stay true are HTML overlays; verified at 375px and 1280px, light and dark.

## Open Questions

- Should `/bases` also be linked from the Orange Home "Latest reviews" block? Left out to keep this change small.
- After go-live, should `/bases` default to the latest `orange_daily` run's snapshots instead of the latest run of any type? The reader is written so only its run filter changes.
