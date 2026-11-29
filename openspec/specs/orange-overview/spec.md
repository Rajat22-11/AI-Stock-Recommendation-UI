# orange-overview Specification

## Purpose
Defines what Orange Home shows around the paper book (data freshness, watchlist, agent reviews and activity), so the page stays informative when the book holds no positions.

## Requirements
### Requirement: Orange Home section order
Orange Home SHALL show, in order: header with freshness badge, market gate, watchlist, summary tiles, book risk, open positions, closed trades, pending entries, equity curve, returns, latest reviews, recent activity. Every section SHALL be present even when it has no data. Breakout Home SHALL show none of the Orange-only sections and keep its own order.

#### Scenario: Empty book
- **WHEN** Orange has no open, closed or pending positions
- **THEN** all listed sections render, and the watchlist appears above the summary tiles

#### Scenario: Breakout untouched
- **WHEN** `/` renders
- **THEN** it shows no freshness badge, watchlist summary, reviews or activity section

### Requirement: Freshness badge
The header SHALL show the book's data date (`processed_through`) with an age label from the calendar days between that date and today in Asia/Kolkata: "fresh" for 4 days or fewer, "ageing" for 5 to 7, "stale" for 8 or more. The label SHALL be text, with colour only reinforcing it. With no data date, the badge SHALL read "No data yet".

#### Scenario: Weekend after a Friday run
- **WHEN** the data date is 27 Nov 2026 and today is 29 Nov 2026
- **THEN** the badge shows "27 Nov 2026" and "fresh"

#### Scenario: Missed runs
- **WHEN** the data date is 9 Nov 2026 and today is 27 Nov 2026
- **THEN** the badge reads "stale" in the loss style

#### Scenario: Boundary
- **WHEN** the data date is 5 days before today
- **THEN** the badge reads "ageing"

### Requirement: Latest run status
Next to the badge the header SHALL show the status and IST start time of the Orange run with the newest `started_at`. A status other than `succeeded` SHALL be shown in the warning style. With no runs, it SHALL show "No runs yet".

#### Scenario: Partial run
- **WHEN** the newest run has status partial
- **THEN** a "partial" marker is shown in the warning style

### Requirement: Watchlist summary
Home SHALL list every `v_orange_watchlist` row in a compact form, BUY_ZONE rows first, then BUY_ZONE_REDUCED, then WATCH, each by `priority_rank`. Each row SHALL show symbol (opening the signal drawer), verdict, pivot, buy band, stop, reward to risk, zone, base grade, RS tag, last close and why text. A missing value SHALL be omitted or read "n/a". The section SHALL link to the full watchlist.

#### Scenario: Name with a full plan
- **WHEN** CPPLUS has pivot 4342.8, band 4342.8–4386.23, stop 4038.8, reward_risk 2.14, zone blue, grade C
- **THEN** its row shows those values and a collapsed "Why" that opens without client-side JavaScript

#### Scenario: Name with no pivot
- **WHEN** a row has a null pivot
- **THEN** it reads "No base yet" and shows no band, stop or reward-to-risk fields

#### Scenario: Empty watchlist
- **WHEN** the view returns no rows
- **THEN** the section shows "Nothing on the watchlist" and the data date

### Requirement: Close against the buy band
Each watchlist summary row SHALL say where `last_close` sits against the stored band: "below band" when under `band_low`, "above band" when over `band_high`, and "in band" when `last_close_in_band` is true. With no band or no close, no position SHALL be stated.

#### Scenario: Below the band
- **WHEN** last_close is 4307.2 and the band is 4342.8–4386.23
- **THEN** the row shows "4,307.20" and "below band"

#### Scenario: No band
- **WHEN** band_low is null
- **THEN** the row shows the last close with no band position

### Requirement: Latest reviews
Home SHALL show the three most recently started Orange runs that have observations or lessons, from `v_orange_run_log`, newest first, with run type, data date, observations and lessons as stored. Only the newest SHALL be expanded. Each SHALL link to its run on the Runs page.

#### Scenario: Newest run has no review
- **WHEN** the newest run has neither observations nor lessons and an older run has both
- **THEN** the older run is the first review shown

#### Scenario: No reviews
- **WHEN** no Orange run has observations or lessons
- **THEN** the section shows "No reviews yet"

### Requirement: Recent activity
Home SHALL show the 10 newest `v_orange_activity` rows by `ts`, with date, kind, symbol, what happened and the stored detail, plus price, quantity and P&L when present. A row with a signal id SHALL link to the signal drawer. The section SHALL link to the Signals page.

#### Scenario: Signal-only feed
- **WHEN** the newest rows are all signals with no quantity or P&L
- **THEN** 10 rows are shown with no empty quantity or P&L fields

#### Scenario: No activity
- **WHEN** the view returns no rows
- **THEN** the section shows "No activity yet"

### Requirement: Position empty states explain themselves
In Orange, the empty open, closed and pending sections SHALL keep their messages and add one sentence saying what makes a row appear there.

#### Scenario: No open positions
- **WHEN** Orange has no open positions
- **THEN** the section shows "No open positions" and states that one appears after a signal meets the paper fill rules

### Requirement: Orange page metadata
Every Orange page's browser title and description SHALL name the Orange book, and SHALL NOT mention the breakout strategy. Breakout titles and descriptions SHALL be unchanged.

#### Scenario: Orange Home
- **WHEN** `/?strategy=orange` renders
- **THEN** its title is "Orange · Paper P&L" and its description names the Orange swing strategy

#### Scenario: Breakout Home
- **WHEN** `/` renders
- **THEN** its title is "Paper P&L", as before
