## Why

On 25 Oct 2026 the tracker database gained a second paper book: the Orange Trading System (daily swing), next to breakout-with-volume (weekly). Its first run (run 16) has already landed: a market read (uptrend under pressure by the gate's proxy rule, while MarketSmith says confirmed uptrend; 5% test size) and four signals (IPCALAB, GCSL and PVRINOX on WATCH, COFORGE on SKIP). The site can't show any of it. Orange's book opens on 26 Oct, and as soon as its first pending position exists, three unfiltered raw-table reads in `src/lib/queries.ts` will mix Orange rows into the Breakout dashboard and review. This change adds a strategy switcher with Orange pages, and closes those leaks first.

## What Changes

- **Strategy isolation fix (ship first).**
  - The raw-table reads of `positions` (dashboard pending entries, review position map) and `trade_reviews` (review notes) gain a `strategy = 'breakout'` filter.
  - Today these return identical results, because Orange has no positions or reviews yet. Once Orange writes data, they would leak.
- **Global strategy switcher.**
  - A Breakout | Orange segmented control in the site header, made of plain links.
  - State lives in the URL as `?strategy=orange`. Breakout is the default and adds no parameter, so every existing Breakout URL is unchanged.
  - Every internal link keeps the current strategy.
  - Switching keeps you on the same page when the other strategy has it, and otherwise lands on that strategy's home.
- **One mapping layer.**
  - A single module maps each strategy to its view names, column lists, verdict palette and the features it has.
  - Readers take a strategy argument. Pages and components never branch on view names.
- **Strategy-aware shared pages.** Each strategy has a separate ₹10 lakh book, and no screen ever sums or mixes the two books' figures.
  - **Home:** summary tiles, book risk, equity curve, open positions, closed trades and pending entries.
  - **Runs:** run list and signal chips.
  - **Review:** stats by dimension, rule effectiveness and the small-sample banner.
  - The header's data-through date comes from `v_strategy_summary` for both strategies.
- **New on Home for both strategies:** a Returns section showing monthly and yearly P&L from `v_pnl_monthly` / `v_pnl_yearly` and their Orange twins.
- **Orange-only UI.**
  - **Market-gate banner** from `v_orange_market` (latest row):
    - state badge
    - `proxy` tag
    - a "MarketSmith: <label>" chip when `marketsmith_label` differs from the state
    - Nifty vs 50/150/200 SMA, with a stack OK / not aligned flag
    - filter count over universe
    - size guidance
    - the agent's notes in an expander
  - **New `/watchlist` page** from `v_orange_watchlist`:
    - BUY_ZONE, BUY_ZONE_REDUCED and WATCH groups
    - plan figures: buy band, stop, target, R:R, size, rupee risk, last close vs band
    - zone chip, base, RS tag
    - risk sources and proxies in expanders
    - a distinct "no base yet" card for names with no pivot
  - **Signal drawer:** a URL-addressed panel (`?signal=<id>`) with the `v_orange_signals` row and its 12 checklist rows. Runs and watchlist cards link to it.
  - **Open positions** gain target, distance to target, an "8 EMA" / "21 EMA" below-average flag and a partial-exit marker.
- **Breakout-only UI stays as it is** and is hidden when Orange is selected: Current ideas, `/trade/[signal_id]`, and Review's went right / went wrong / missed lists. Orange signals never link to `/trade`.
- **Empty states** for every Orange section, plus a "book opens 26 Oct" header state before the first fill.
- **Regression proof.** DOM-text and screenshot baselines of the four Breakout routes, captured before any code change and compared afterwards. The Breakout diff must be empty.
- **No database change.** The site stays read-only on the anon key.

## Capabilities

### New Capabilities
- `strategy-switcher`: strategy selection from the URL, the header control, link propagation, the strategy-to-source mapping, route availability per strategy, and the isolation rule that no screen mixes books.
- `orange-market-gate`: the market-gate banner, covering its states, proxy tag, MarketSmith label, MA stack, size guidance, notes and empty state.
- `orange-watchlist`: the `/watchlist` page and the Orange signal drawer with its checklist.

### Modified Capabilities
- `pnl-dashboard`:
  - the route list gains `/watchlist`
  - the summary reads the selected strategy's data-through date from `v_strategy_summary`
  - open positions show Orange target and EMA fields
  - pending entries are scoped to the strategy
  - the nav shows only the selected strategy's pages
  - a new Returns (monthly/yearly) requirement
- `book-risk`: reads the selected strategy's book-risk view.
- `run-log`: reads the selected strategy's run log. Orange signal chips open the signal drawer instead of `/trade`.
- `trade-review`: stats and rule effectiveness read the selected strategy's views, with Orange dimensions. The outcome lists are Breakout-only, and review notes are filtered to the strategy.
- `agent-suggestions`: Current ideas renders only for Breakout.

## Impact

- **Code:**
  - new `src/lib/strategy.ts`
  - `src/lib/queries.ts` (strategy argument and new readers)
  - `src/lib/types.ts`
  - `src/lib/format.ts` (`month`, `words`)
  - `src/components/SiteNav.tsx` (switcher; rendered by each page instead of the layout)
  - `src/components/ui.tsx` (strategy-aware `SymbolLink`, `VerdictDot` and verdict order)
  - new `MarketGate`, `Watchlist` (cards and the Orange chips), `SignalDrawer` and `Returns` components
  - `src/app/page.tsx`, `review/page.tsx`, `runs/page.tsx`
  - `src/app/layout.tsx` (nav removed), `error.tsx`, `trade/[signal_id]/page.tsx` and `not-found.tsx` (render the nav themselves)
  - new `src/app/watchlist/page.tsx` and `src/app/not-found.tsx`
- **Tests:** add Playwright as a dev dependency for the regression baseline: `scripts/snapshot.mjs` plus the stored baselines in `tests/baseline/`. The project has no test setup today.
- **Supabase:** read-only selects on existing views and tables. No migrations, writes, RLS or grant changes. Types stay hand-written. There is no `supabase gen types` step.
- **Client JavaScript:** none beyond today's. The switcher, expanders and drawer are links and `<details>`. Pages pass the parsed strategy to the nav; only the error boundary reads `useSearchParams`, inside Suspense.
- **Data issues to fix outside this repo:**
  - `v_orange_signal_checklist.measured` concatenates nulls into strings such as `"2 points, 4 candles,  zone"` and `"%"`.
  - `v_orange_market` has no Nifty 150/200 SMA yet.

  The UI shows these values as stored and mutes n/a rows. It does not repair them.
