## MODIFIED Requirements

### Requirement: Single public page with no authentication
The dashboard SHALL be a small read-only site of five routes: `/`, `/trade/[signal_id]`, `/review`, `/runs` and `/watchlist`. Every route SHALL be reachable without login, Basic auth or any other credential. No route SHALL contain a form, a control that changes data, or any write to the database.

#### Scenario: Anonymous visit
- **WHEN** anyone requests `/`, `/review`, `/runs`, `/trade/28` or `/watchlist?strategy=orange` with no credentials
- **THEN** the page renders with HTTP 200

#### Scenario: No write paths
- **WHEN** any route is rendered
- **THEN** it issues only read queries and offers no control that submits data

### Requirement: Summary row
The page SHALL show capital, equity, realised P&L, unrealised P&L and total return %, from the latest row of the selected strategy's equity view (`v_equity_daily` or `v_orange_equity_daily`). It SHALL also show the "data through" date from that strategy's `v_strategy_summary.processed_through`. No amount, including capital, SHALL be hardcoded in the UI.

The subtitle SHALL name the selected book:
- Breakout: "Breakout-with-volume paper book", unchanged
- Orange: "Orange swing paper book"

While the strategy's `book_started_on` is after its `processed_through`, the subtitle SHALL add "Book opens <book_started_on>". While its `last_run_at` is null, it SHALL add "No runs yet".

#### Scenario: Latest equity row present
- **WHEN** the latest `v_equity_daily` row has equity 146,500 and return_pct -2.333
- **THEN** the summary shows equity "₹1,46,500" and return "-2.33%"
- **AND** shows the Breakout `processed_through` date as the data-through date

#### Scenario: Orange before its book opens
- **WHEN** Orange is selected, its summary row has processed_through 2026-10-23 and book_started_on 2026-10-26, and its equity row shows capital 1000000 and return 0
- **THEN** the subtitle reads "Orange swing paper book · Data through 23 Oct 2026 · Book opens 26 Oct 2026"
- **AND** the tiles show capital "₹10,00,000" and return "0.00%"

### Requirement: Open positions table
The page SHALL list every row of the selected strategy's open-positions view (`v_open_positions` or `v_orange_open_positions`) with symbol, fill date and fill price, last close, P&L % (`unrealized_pct`), current stop and distance to stop (`dist_to_stop_pct`). A row whose distance to stop is at or below 3% SHALL be highlighted as near-stop. The 3% threshold is a fixed UI constant. Each row SHALL link to its detail: `/trade/[signal_id]` for Breakout, or the Orange signal drawer. The list SHALL follow the responsive layout requirement.

For Orange, each row SHALL also show these stored values:
- target (`target_price`) and distance to target (`dist_to_target_pct`)
- a "below 8 EMA" flag when `below_ema8` is true, in warning style
- a "below 21 EMA" flag when `below_ema21` is true, in loss style
- a "partial exit" marker when `partial_exit_done` is true

#### Scenario: Near-stop highlight
- **WHEN** a position has `dist_to_stop_pct = 2.8`
- **THEN** its row or card is highlighted as near-stop

#### Scenario: Not near stop
- **WHEN** a position has `dist_to_stop_pct = 4.74`
- **THEN** its row or card is not highlighted

#### Scenario: No open positions
- **WHEN** the selected strategy's open-positions view returns no rows
- **THEN** the section shows "No open positions" instead of an empty table

#### Scenario: Orange position below the 8 EMA
- **WHEN** an Orange open position has below_ema8 true, below_ema21 false, target_price 2282.65 and dist_to_target_pct 9.4
- **THEN** its row shows target "2,282.65", "+9.40%" to target and a "below 8 EMA" flag, with no "below 21 EMA" flag

### Requirement: Pending entries
The page SHALL list every position with status `pending` and `strategy` equal to the selected strategy. Each row SHALL show symbol, verdict, entry zone (entry_low to entry_high), entry window (window_start to window_end) and initial stop. Each row SHALL link to its detail: `/trade/[signal_id]` for Breakout, or the Orange signal drawer. The list SHALL follow the responsive layout requirement.

#### Scenario: Pending ENTRY_REDUCED
- **WHEN** a pending Breakout position comes from an ENTRY_REDUCED signal with window 2026-10-05 to 2026-10-09
- **THEN** its row shows verdict ENTRY_REDUCED and the window "5 Oct 2026 – 9 Oct 2026"

#### Scenario: Other strategy's pending position
- **WHEN** an Orange position is pending and Breakout is selected
- **THEN** it is not listed

#### Scenario: No pending entries
- **WHEN** no position of the selected strategy is pending
- **THEN** the section shows "No pending entries"

### Requirement: Site navigation
Every page SHALL show a header nav with the selected strategy's pages, with the current page marked current for assistive technology:
- Breakout: Home (`/`), Review (`/review`), Runs (`/runs`)
- Orange: Home, Watchlist, Review, Runs, each carrying `strategy=orange`

The header SHALL also hold the strategy control (see `strategy-switcher`).

#### Scenario: Navigate to Runs
- **WHEN** the user selects "Runs" in the header on `/`
- **THEN** `/runs` loads and its nav link is marked current

#### Scenario: Orange watchlist link
- **WHEN** the user selects "Watchlist" on `/?strategy=orange`
- **THEN** `/watchlist?strategy=orange` loads and its nav link is marked current

## ADDED Requirements

### Requirement: Returns by month and year
Home SHALL show a "Returns" section between the equity curve and open positions, read from the selected strategy's views (`v_pnl_monthly`/`v_pnl_yearly` or their Orange twins). It SHALL contain a monthly list (month, P&L, return %, realised, trades closed, winners) and a yearly list (year, P&L, return %, end equity, trades closed), newest first, all values as stored. With no rows, it SHALL show "No completed months yet".

#### Scenario: Monthly row
- **WHEN** `v_pnl_monthly` has a row for October 2026 with pnl 589.63 and return_pct 0.059
- **THEN** the monthly list shows "Oct 2026", "+₹590" and "+0.06%"

#### Scenario: Empty Orange returns
- **WHEN** Orange is selected and its monthly and yearly views return no rows
- **THEN** the section shows "No completed months yet"
