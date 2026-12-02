# Proposal

## Why

Since the 2 Dec 2026 12:20 UTC run, every Orange page that shows the market gate returns HTTP 500 and the "Tracker database is unreachable" error. The database is healthy. The newest `orange_gate_log` row stores `index_trend.nifty500` as an object (`{close, ema21, ema50, ema200}`) instead of the text the UI expects, and `MarketGate` renders it as a React child, which throws. Breakout is unaffected.

`index_trend` is free-form JSON written by the agent, and its shape has already drifted twice (27 Nov: text; 30 Nov: the Nifty 500 data moved under `nifty500_27nov`; 2 Dec: an object). The UI trusts a type that nothing checks at runtime, so the next shape change would break all three Orange pages again.

## What Changes

- The gate's Nifty 500 trend fact accepts both stored shapes: the text as before, or the object of closing level and 21/50/200 EMA levels, shown as a one-line text such as "Close 24,054.30 · 21 EMA 23,627.90 · 50 EMA 23,165.69 · 200 EMA 22,946.85". The levels are shown as stored, with no above/below verdict computed in the UI.
- Any other shape (missing, null, number, array, unrecognised object) reads "not recorded". The gate never throws while rendering, so a malformed `index_trend` cannot take down Home, Watchlist or Runs.
- `index_trend` is typed as `unknown` and narrowed at the point of use, replacing the unchecked `{ nifty500?: string | null }` type.
- The "Gate facts" requirement is relaxed from "the `index_trend.nifty500` text, unaltered" to "the stored Nifty 500 trend, as text or as EMA levels".

Not changing: the "Tracker database is unreachable" error page and its wording (several specs mandate it), the 30 Nov `nifty500_27nov` key (an agent-side naming slip, not read), and the producer of `orange_gate_log`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `orange-market-gate`: "Gate facts" now accepts the Nifty 500 trend as text or as stored EMA levels; a new requirement says an unreadable `index_trend` shows "not recorded" and never fails the page.

## Impact

- `src/components/MarketGate.tsx`: reads the trend through a tolerant formatter.
- `src/lib/format.ts`: new `trendText(v: unknown)`, next to `proxyList`, which handles the same kind of drift for `proxies`.
- `src/lib/types.ts`: `index_trend` becomes `unknown`.
- No database, API or dependency changes. The same gate row feeds Orange Home, Watchlist and Runs, so all three are fixed by the one change.
- Follow-up outside this repo: the agent run that writes `orange_gate_log` should keep `index_trend.nifty500` to one stable shape.
