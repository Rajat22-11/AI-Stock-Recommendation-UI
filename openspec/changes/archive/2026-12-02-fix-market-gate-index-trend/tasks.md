# Tasks

## 1. Tolerant trend formatter

- [x] 1.1 Add `trendText(v: unknown): string` to `src/lib/format.ts` per design.md decisions 1 and 3 (text unchanged; object shown as "Close · 21 EMA · 50 EMA · 200 EMA" using `price()`, numeric levels only; anything else "—"). Verify with a throwaway script run through `node --experimental-strip-types` (or `tsx`) over: the three stored rows, `null`, `42`, `[]`, `{}`, `{nifty500: {}}`, `{nifty500: {close: 1, ema21: 2}}`, none throwing and each returning the spec's expected text.
- [x] 1.2 Change `index_trend` in `src/lib/types.ts` to `unknown`. Verify `npx tsc --noEmit` fails only at the old `MarketGate` use, proving nothing else reads it.

## 2. Banner

- [x] 2.1 In `src/components/MarketGate.tsx`, replace the `index_trend?.nifty500 || "—"` expression with `trendText(row.index_trend)`. Verify `npx tsc --noEmit` and `npm run lint` pass.
- [x] 2.2 Update the README line for `MarketGate.tsx` if it describes the trend as text, and verify by grepping the README for "nifty500" and "index_trend".

## 3. Verify in a real browser

- [x] 3.1 Against a production build on localhost:3100 (and the dev server on 3000 for status), with Playwright, open `/?strategy=orange` and verify: HTTP 200, no "unreachable" heading, the "Nifty 500 vs 21/50/200 EMA" item reads "Close 24,054.30 · 21 EMA 23,627.90 · 50 EMA 23,165.69 · 200 EMA 22,946.85" for the 2 Dec 2026 row, and no console errors.
- [x] 3.2 With Playwright, open `/watchlist?strategy=orange` and `/runs?strategy=orange` and verify each returns 200 and shows the same gate banner.
- [x] 3.3 With Playwright, open `/` (Breakout) and verify it is unchanged: 200, no market-gate banner. Compare against `tests/baseline` with `npm run snapshot:compare` if its output is still meaningful for this data.
- [x] 3.4 Cover the unrecognised-shape scenarios without editing the live table: run `trendText` over null, number, list, `{}`, `{nifty500: {}}`, junk levels and the 30 Nov `nifty500_27nov` row, and verify each returns "—" (which the banner shows as "not recorded"). Done at the formatter level only; no browser run with a mocked gate row (the live table was not edited and no scratch page was added).
- [x] 3.5 Report what was checked in the browser and say plainly what was not.

## Workflow follow-up

- Raise with the agent run that writes `orange_gate_log` that `index_trend.nifty500` should keep one shape (outside this repo).
- Archive the change after review.
