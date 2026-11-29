# Spec Delta

## MODIFIED Requirements

### Requirement: Single public page with no authentication
The dashboard SHALL be a small read-only site of six routes: `/`, `/trade/[signal_id]`, `/review`, `/runs`, `/watchlist` and `/signals`. Every route SHALL be reachable without login, Basic auth or any other credential. No route SHALL contain a control that changes data, or any write to the database. A form is allowed only to filter what is shown, by changing the URL.

#### Scenario: Anonymous visit
- **WHEN** anyone requests `/`, `/review`, `/runs`, `/trade/28`, `/watchlist?strategy=orange` or `/signals?strategy=orange` with no credentials
- **THEN** the page renders with HTTP 200

#### Scenario: No write paths
- **WHEN** any route is rendered
- **THEN** it issues only read queries and offers no control that submits data to be stored

### Requirement: Site navigation
Every page SHALL show a header nav with the selected strategy's pages, with the current page marked current for assistive technology:
- Breakout: Home (`/`), Review (`/review`), Runs (`/runs`)
- Orange: Home, Watchlist, Signals, Review, Runs, each carrying `strategy=orange`

The header SHALL also hold the strategy control (see `strategy-switcher`).

#### Scenario: Navigate to Runs
- **WHEN** the user selects "Runs" in the header on `/`
- **THEN** `/runs` loads and its nav link is marked current

#### Scenario: Orange watchlist link
- **WHEN** the user selects "Watchlist" on `/?strategy=orange`
- **THEN** `/watchlist?strategy=orange` loads and its nav link is marked current

### Requirement: Returns by month and year
Home SHALL show a "Returns" section directly after the equity curve for Orange, and between the equity curve and open positions for Breakout, read from the selected strategy's views (`v_pnl_monthly`/`v_pnl_yearly` or their Orange twins). It SHALL contain a monthly list (month, P&L, return %, realised, trades closed, winners) and a yearly list (year, P&L, return %, end equity, trades closed), newest first, all values as stored. With no rows, it SHALL show "No completed months yet".

#### Scenario: Monthly row
- **WHEN** `v_pnl_monthly` has a row for October 2026 with pnl 589.63 and return_pct 0.059
- **THEN** the monthly list shows "Oct 2026", "+₹590" and "+0.06%"

#### Scenario: Empty Orange returns
- **WHEN** Orange is selected and its monthly and yearly views return no rows
- **THEN** the section shows "No completed months yet"
