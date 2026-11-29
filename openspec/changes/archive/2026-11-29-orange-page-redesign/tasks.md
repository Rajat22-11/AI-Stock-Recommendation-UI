# Tasks

All database access is SELECT only.

## 1. Groundwork

- [x] 1.1 Confirm `strategy-switcher` is archived (its tasks 1.2 and 7.3 are open; stop and ask the owner if it is not). Verify `openspec/specs/orange-market-gate/spec.md` exists and `openspec validate orange-page-redesign --strict` passes
- [x] 1.2 Before any code edit, recapture the Breakout baseline with `npm run snapshot` against a build of the current commit. Verify `npm run snapshot:compare` reports no differences

## 2. Proxies fix

- [x] 2.1 Reproduce on `/watchlist?strategy=orange` with live data, then normalise `proxies` for the watchlist and drawer (design D8). Verify the page and `signal=566` render with "N proxies", that an older list-shaped signal such as 250 still shows its tags, and that `npm run lint` and `npm run build` pass

## 3. Market gate

- [x] 3.1 Add the gate row type and `getOrangeGate()`, removing `getOrangeMarket()` and `OrangeMarket` (design D2). Verify by build, and that no source file reads `v_orange_market`
- [x] 3.2 Rebuild `MarketGate` with state badge, facts, stale warning, notes and empty state, on Home, Watchlist and Runs. Verify the 27 Nov row shows "Mixed", "46.7%", "above 21/50/200 EMA", "1.32" and "Size cap 10%" with no proxy or MarketSmith chip; check the empty, unknown-state, missing-value and stale cases with temporary fixture rows in code, then remove them

## 4. Signals page

- [x] 4.1 Add filter parsing, the checklist normaliser and the near-miss rule (design D4, D6). Verify with a throwaway table-driven check: invalid values dropped, `n/a`, `pending` and `unknown` map to unknown, 0 fails with 2 evaluated is not a near-miss, 2 fails with 10 evaluated is
- [x] 4.2 Add `readAll` and the signals reader (design D5). Verify the API's real row cap with one unranged read of the checklist view, and that totals for date `all` equal SQL counts for each verdict and for near-miss
- [x] 4.3 Build `/signals` with filters, entries, marks, pagination, empty states and redirect, and add Signals to the Orange routes. Verify the default view matches the latest date's SQL count, pages 1, last and 99 behave as specified, filters work with JavaScript disabled, and the Breakout nav is unchanged

## 5. Orange Home

- [x] 5.1 Add `getOrangeOverview()` and its types (design D2). Verify by build, and that Breakout requests issue none of its reads
- [x] 5.2 Add the freshness badge and latest run status. Verify the 4, 5, 7 and 8 day boundaries and the no-data and no-run cases with a throwaway check, and that live data shows the stored date and status
- [x] 5.3 Add the compact watchlist section (design D7). Verify the row count matches the view, CPPLUS shows its plan and "below band", a name without a pivot shows "No base yet", and the empty state with a fixture
- [x] 5.4 Add the latest reviews and recent activity sections. Verify three reviews match the newest runs with text, ten activity rows are newest first with working drawer links, and both empty states with fixtures
- [x] 5.5 Reorder the Orange sections and add the explanatory empty-state sentences (design D1). Verify the order matches the spec and that Breakout order and text are unchanged

## 6. Metadata and docs

- [x] 6.1 Add per-strategy titles and descriptions (design D9). Verify the rendered `<title>` and description on all five Orange routes and that Breakout titles are unchanged
- [x] 6.2 Update the README's description and layout list for the Signals page and gate source. Verify every path it names exists

## 7. Integration checks

- [x] 7.1 Run `npm run lint`, `npm run build` and `npm run snapshot:compare`. Verify zero Breakout differences
- [x] 7.2 Walk Orange Home, Watchlist, Signals, Review and Runs at 375px and 1280px in light and dark mode. Verify no sideways scroll, keyboard access to filters, expanders and pagination, every mark has a text label, and the client bundle contains no Supabase key
- [ ] 7.3 Deploy to Render. Verify every route returns HTTP 200 for both strategies
  - Open at archive (2026-11-29): the code was not yet committed or deployed.

## Workflow follow-up

- Ask the tracker owner to confirm the scheduled runs write `orange_gate_log`, and to decide whether it should agree with `orange_market_log`, which the ledger still reads.
- Database requests for later changes: a track on signals and positions with separate paper capital (for picks), `rules_failed` and `override_note`, per-EMA booleans on the gate log, and checklist counts per signal.
- Archive this change after review, then verify the specs merged into `openspec/specs/`.
