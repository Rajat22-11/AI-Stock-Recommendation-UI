# Proposal

## Why

With no Orange positions, `/?strategy=orange` is mostly zeros and empty lists, although the database holds a watchlist, over 180 signals, agent reviews and an activity log. The market gate also still reads the old MarketSmith/proxy log, and the watchlist page cannot render the current `proxies` data.

## What Changes

- **Orange Home** gains a run freshness badge, a compact watchlist, the latest agent reviews and the last 10 activity rows. Its sections are reordered so the gate and watchlist come first. Existing tiles, book risk, positions, equity curve and returns are kept.
- **BREAKING: market gate source.** The gate on Orange Home, Watchlist and Runs reads the latest `orange_gate_log` row: Market Strength state, % above the 50-day average, Nifty 500 trend, advance/decline and size cap. The MarketSmith chip, the proxy tag and the Nifty SMA facts are removed. A warning shows when the gate is older than the book's data.
- **New Orange-only page `/signals`**: every live SKIP and WATCH signal with its reason and checklist, filtered by date, verdict and near-miss, 25 per page. Added to the Orange nav.
- **Empty states** say why a section is empty.
- **Titles and descriptions** of Orange pages name the Orange book instead of the breakout strategy.
- **Fix:** `proxies` stored as an object (all current watchlist rows) renders instead of failing.
- The site stays read-only. Breakout pages render as before.

Not in this change: Claude's Picks, any strict-versus-picks split of equity, returns, win rate or average R, and overridden-rule effectiveness. The database has no `track`, `rules_failed` or `override_note` fields. Also out: `skip_reason` (no such column), trade cards and requests, and any database change.

## Capabilities

### New Capabilities
- `orange-overview`: what Orange Home shows beyond the shared dashboard: freshness badge, watchlist summary, latest reviews, activity, section order, empty states and page metadata.
- `orange-signals`: the `/signals` page, covering which signals are listed, their checklist marks, filters, near-miss definition and pagination.

### Modified Capabilities
- `orange-market-gate`: new source and facts; MarketSmith label and proxy tag removed; stale warning added.
- `orange-watchlist`: proxies may be a list or an object.
- `strategy-switcher`: Orange pages gain Signals.
- `pnl-dashboard`: a sixth route, `/signals`, in the route list and navigation; Returns placement differs for Orange.

`orange-market-gate`, `orange-watchlist`, `strategy-switcher` and the five-route `pnl-dashboard` exist only in the unarchived `strategy-switcher` change, which must be archived before this one.

## Impact

- **Code:** `src/app/page.tsx`, new `src/app/signals/`, `src/components/MarketGate.tsx`, `src/components/Watchlist.tsx`, new Orange components, `src/lib/queries.ts`, `src/lib/types.ts`, `src/lib/strategy.ts`, metadata on the Orange routes, README.
- **Reads (existing, anon key, SELECT only):** `orange_gate_log`, `v_orange_watchlist`, `v_orange_signals`, `v_orange_signal_checklist`, `orange_signal_detail`, `v_orange_run_log`, `v_orange_activity`. `v_orange_market` is no longer read.
- **Dependencies:** none added. No client JavaScript added.
- **Outside this repo:** the stored Orange run protocol tells runs to write `orange_market_log` and does not mention `orange_gate_log`. Unless the scheduled runs write it, the new gate goes stale.
