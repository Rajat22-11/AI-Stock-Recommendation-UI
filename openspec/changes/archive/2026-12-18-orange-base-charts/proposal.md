# Proposal

## Why

The Orange selection service now saves, for every stock that reached base detection, a compact record with the daily candles, the counted base points, the green/blue/red zones, the pivot and the trade levels. The app shows verdicts and plan numbers for Orange signals but never the base itself, so a visitor cannot check *why* a name was called valid, invalid or skipped. The service has been run in dry-run mode and has pushed one succeeded run to `orange_run_state`, so real records exist now; `orange_base_snapshots` will take over once live writes are on.

## What Changes

- Add server-side, read-only readers for the chart records: the latest `succeeded` row of `orange_run_state` (by `session_date`) now, and `orange_base_snapshots` joined to the signal after go-live. Publishable key only, never in the browser.
- Add a `BaseChart` component in the style of `CandleChart.tsx`: server-rendered SVG with HTML labels and the shared `ChartCursor`, drawing daily candles, labelled green/blue/red zone bands, numbered base points (primary candidate solid, others dashed), the ringed pivot, buy band, stop and target lines with percentages, a last-close marker, and the rejection reasons.
- Add an Orange page, `/bases?strategy=orange`, listing the flagged stocks of the latest run (from `result.review`) and showing the chosen stock's chart (`?symbol=`).
- Show the same chart in the Orange signal drawer when a snapshot exists for that signal, with an empty state otherwise.
- Clear empty states for: table unreadable or missing, no succeeded run, run without charts (pruned after 30 days), a stock with a signal but no record, and a record whose version `v` is not 1.
- Mark data from a dry run (`result.live_writes` false) visibly as dry-run, with the session date.
- Develop and test against a fixture record (the service's `chart-record.sample.json`, plus hand-made edge cases) until real data is plentiful. No database schema change.

## Capabilities

### New Capabilities
- `orange-base-charts`: reading the service's chart records from Supabase (both sources), the base chart's drawing rules, the `/bases` page, dry-run marking and empty states.

### Modified Capabilities
- `orange-watchlist`: the signal drawer gains a base chart section (requirement "Drawer contents").
- `strategy-switcher`: the Orange navigation gains the new page (route table and "keeps the page when it exists").

## Impact

- New: `src/lib/baseChart.ts` (record types, validation, geometry), `src/components/BaseChart.tsx`, `src/app/bases/page.tsx`, a fixture under `tests/fixtures/`.
- Changed: `src/lib/queries.ts`, `src/lib/types.ts`, `src/lib/strategy.ts` (route), `src/components/SiteNav.tsx` (link), `src/components/SignalDrawer.tsx`, `src/app/watchlist/page.tsx`.
- Data: reads `orange_run_state` and `orange_base_snapshots` (both already public-read for the anon key); no migration, no writes. The run `result` is about 1.5 MB, so queries must select JSON sub-paths, never the whole column.
- Breakout pages are untouched; `npm run snapshot:compare` must still pass.
- Assumption: the page and drawer placement above is my choice; the request named neither. Easy to move.
