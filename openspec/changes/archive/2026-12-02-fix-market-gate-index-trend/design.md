# Design

## Context

`MarketGate` renders `row.index_trend?.nifty500 || "—"` straight into JSX, relying on the type `{ nifty500?: string | null }` in `src/lib/types.ts`. The column is jsonb written by an agent, so the type is a hope, not a guarantee. A React child that is an object throws during server render, and `error.tsx` turns that into the "unreachable" page. `getOrangeGate()` feeds Home, Watchlist and Runs, so one bad row breaks all three.

Stored shapes seen so far:

| as_of | `index_trend.nifty500` |
|---|---|
| 27 Nov | string: "above 50/200 (21 EMA not separately verified)" |
| 30 Nov | absent (data under `nifty500_27nov`) |
| 2 Dec | object `{close, ema21, ema50, ema200}` |

The repo already handles the same problem for `proxies`: `proxyList(v: unknown)` in `src/lib/format.ts` accepts several stored shapes and returns display lines. The gate should follow that precedent. See proposal.md for motivation.

## Goals / Non-Goals

**Goals:**
- The gate renders for every `index_trend` value, including ones nobody has written yet.
- Today's object shape is shown usefully.

**Non-Goals:**
- Deciding whether the index is above or below an EMA. The DB computes figures; the UI displays them (see the page footer).
- Reading `nifty500_27nov` or other ad-hoc keys.
- Changing the error page, its wording, or the other gate fields (all scalar columns).
- Changing the producer or the database.

## Decisions

**1. A total formatter, `trendText(v: unknown): string`, in `format.ts`.**
It returns a string for a non-empty string; for a plain object it joins the numeric levels it finds, in a fixed order, as "Close x · 21 EMA x · 50 EMA x · 200 EMA x", formatting each with the existing `price()`; for anything else it returns "—", which `recorded()` already shows as "not recorded". Rationale: it is pure, testable without React, and matches `proxyList`. Alternatives: (a) a Zod or similar schema, rejected as a new dependency for one field; (b) `JSON.stringify` the object, rejected because it prints raw JSON on the banner and still leaves the next shape unhandled.

**2. Type `index_trend` as `unknown`.**
The unchecked `{ nifty500?: ... }` type is what let this through. With `unknown`, `MarketGate` can only use the value through `trendText`, so TypeScript rejects a repeat of the mistake. `trendText` takes the whole `index_trend` (not `.nifty500`) and does the lookup of `nifty500` itself, so null, array and number cases fall into the same "—" path.

**3. Fixed level order and only numeric values.**
Close, 21, 50, 200, each shown only if it is a finite number (or a numeric string, as `price()` accepts). A partial object shows what it has. An object with none of the four gives "—". Rationale: avoids printing "undefined" or "NaN", and keeps the display stable if the agent reorders keys.

**4. No separate error boundary for the gate.**
Considered wrapping the banner in its own boundary. Rejected: every other gate field is a scalar column, so `trendText` being total removes the only crash path, and a boundary would add client-component machinery to a server-rendered banner that works without JavaScript. The broader "any failure shows 'unreachable'" behaviour is mandated by several specs and is left alone.

## Risks / Trade-offs

- [The agent changes the shape again, e.g. to `{ trend: {...} }`] → The banner reads "not recorded" instead of crashing; it is wrong-but-honest and visible. Mitigated at the source by the follow-up to stabilise the shape.
- [Showing raw levels is less readable than a verdict] → Accepted; it keeps the "UI only displays" rule. A DB view that returns the verdict would be the right way to add one.
- [Silent "not recorded" can hide a producer bug, as the 30 Nov row did] → Accepted for the display. The follow-up to the producer is the real fix.
- [Spec text "unaltered" is relaxed] → The delta spec records this explicitly.

## Migration Plan

No data migration or deploy ordering. Ship the code; the 2 Dec row then renders as is. Rollback is reverting the commit; the failure returns only while that row is the newest.
