# Paper P&L

A public, read-only site showing the paper P&L of two trackers in Supabase: the breakout-with-volume book and the Orange swing book (`?strategy=orange`). All figures are computed by the database (the ledger functions and the `v_*` views). This app only reads and formats them.

## Run locally

```bash
cp .env.example .env.local   # fill in SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY
npm install
npm run dev                  # http://localhost:3000
```

Both variables are server-only: don't add a `NEXT_PUBLIC_` prefix. Use the publishable (anon) key only, never a service-role key.

## Breakout regression snapshot

`tests/baseline/` holds the visible text and full-page screenshots of `/`, `/review`, `/runs` and one `/trade/<id>` page, at 1280px and 375px. Compare against it after any change that could affect the Breakout pages:

```bash
npx playwright install chromium   # once
npm run build
npx next start -p 3100            # in another terminal
npm run snapshot:compare          # exits 1 and prints the changed lines on any text difference
```

The text diff is the check. Screenshots land in `tests/current/` for a visual comparison. The strategy control and the Returns section are left out of both. A compare is refused when the data-through date has moved since the baseline. In that case, check out `main` and run `npm run snapshot` to recapture the baseline (set `BASE_URL` to use another server).

## Deploy

`render.yaml` defines a free-tier Render web service (Node 24, `npm ci && npm run build`, `npm start`). Set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` in the Render dashboard. A free service sleeps when idle, so the first request after a pause takes longer.

## Layout

- `src/app/page.tsx`: Home (summary, equity curve, open positions, closed trades, pending entries; Orange adds the market gate, watchlist, reviews and activity)
- `src/app/error.tsx`: shown when the database can't be reached
- `src/components/`: `EquityCurve` (server-rendered SVG) and small table/section helpers
- `src/lib/strategy.ts`: Breakout | Orange. Parses `?strategy=`, maps each strategy to its views, routes and verdict colours (the only place that names a strategy's views)
- `src/app/watchlist/page.tsx`: the Orange watchlist and its `?signal=` drawer
- `src/app/signals/page.tsx`: Orange SKIP and WATCH signals with checklists, filtered and paged through the URL (`src/lib/signals.ts`)
- `src/components/MarketGate.tsx`: the Orange market gate, from the newest `orange_gate_log` row
- `src/components/OrangeOverview.tsx`: the sections only Orange Home has (freshness, watchlist, reviews, activity)
- `src/lib/queries.ts`: one Supabase reader per page, each taking the strategy
- `src/lib/format.ts`: INR (lakh/crore grouping), percent and date formatting
- `openspec/`: the change proposal, specs, design and tasks behind this app
