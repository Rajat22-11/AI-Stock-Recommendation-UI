# orange-base-charts Specification

## Purpose
Draws the Orange base chart for a stock from the chart record the Orange selection service saves in Supabase, so a visitor can see the candles, the counted base, the zones and the trade plan behind a verdict, and why a base was rejected.

## Requirements
### Requirement: Record sources
The app SHALL read chart records only on the server, with the publishable key, and SHALL never write. The records SHALL come from `orange_base_snapshots` for a signal when a row exists for it, and otherwise from the `result.charts` of the latest `orange_run_state` row with status `succeeded`, ordered by `session_date` descending. Only the parts a page needs SHALL be read, not the whole run result.

#### Scenario: Snapshot preferred
- **WHEN** a snapshot row exists for signal 400 and the latest run also holds a chart for the same symbol
- **THEN** the snapshot record is drawn

#### Scenario: Dry run today
- **WHEN** `orange_base_snapshots` has no rows and the latest succeeded run holds a chart for ACE
- **THEN** the ACE chart is drawn from the run

#### Scenario: Failed run ignored
- **WHEN** a newer `orange_run_state` row has status `failed` or `running`
- **THEN** the newest `succeeded` row is used

### Requirement: Bases page
`/bases?strategy=orange` SHALL list the stocks in the latest run's `result.review`, each with symbol, verdict, score and a mark showing whether a chart record exists. `/bases` without the parameter SHALL redirect to the Orange URL. `?symbol=` SHALL choose the stock whose chart is shown; with none, or an unknown value, the first stock that has a chart SHALL be shown. The page SHALL show the run's session date.

#### Scenario: List and default chart
- **WHEN** a visitor opens `/bases?strategy=orange` and the run flags 12 stocks, 10 with charts
- **THEN** 12 stocks are listed, and the first one with a chart is drawn

#### Scenario: Chosen symbol
- **WHEN** the visitor opens `/bases?strategy=orange&symbol=ACE`
- **THEN** the ACE chart is drawn and ACE is marked current in the list

#### Scenario: Missing parameter
- **WHEN** a visitor requests `/bases`
- **THEN** they are redirected to `/bases?strategy=orange`

#### Scenario: Flagged without chart
- **WHEN** the chosen stock is in the review list but has no record
- **THEN** its verdict and plan numbers are shown with "No chart record for this stock"

### Requirement: Candles and axes
The chart SHALL draw the stored daily candles oldest first, up-days and down-days distinguishable by more than colour. The window SHALL start `candles_before_point1` candles before point 1 and SHALL show no more than `max_candles`. It SHALL show a price axis and the date range, and a cursor readout of date, open, high, low and close that works by pointer, touch and keyboard. Prices SHALL be shown as stored, in rupees.

#### Scenario: Window
- **WHEN** a record has 260 bars, point 1 at bar 100, `candles_before_point1` 20 and `max_candles` 260
- **THEN** the chart starts at bar 80 and shows 180 candles

#### Scenario: Window capped
- **WHEN** the window would hold more than `max_candles` bars
- **THEN** only the latest `max_candles` are drawn

#### Scenario: Readout
- **WHEN** a keyboard user focuses the chart and presses the left arrow
- **THEN** the readout moves to the previous candle and announces its date and OHLC

### Requirement: Zones
The chart SHALL draw each stored band as a horizontal zone from point 1 rightwards, filled green, blue or red. Each zone SHALL carry a text label with its name and price range, so colour is not the only cue. The pivot's zone SHALL be stated.

#### Scenario: Three zones
- **WHEN** a record has green, blue and red bands
- **THEN** three labelled zones are drawn, green at the top and red at the bottom

#### Scenario: Colour-blind reading
- **WHEN** the chart is viewed without colour
- **THEN** each zone is still identified by its written name and range

### Requirement: Base points and pivot
The chart SHALL number the primary candidate's points at their stored bar and price, joined by a solid line, odd points marked as buy points and even points as lows. Other candidates SHALL be drawn dashed and lighter. The pivot SHALL be ringed and labelled with its price. When candidates' pivots differ, the chart SHALL say so with the spread percentage. A tentative swing SHALL be marked as not counted.

#### Scenario: Four points
- **WHEN** the primary candidate has four points and pivot at point 3
- **THEN** points 1 to 4 are numbered, point 3 is ringed as the pivot

#### Scenario: Pivot disagreement
- **WHEN** `pivot_disagreement` is true with a spread of 3.2%
- **THEN** a note reads that candidate pivots differ by 3.2%

#### Scenario: No primary candidate
- **WHEN** `primary_index` is null
- **THEN** no points are numbered and the chart says no base count was found

### Requirement: Trade levels
When `levels` is present the chart SHALL draw the buy band from the pivot candle rightwards, a stop line and a target line, each labelled with its price and percentage, and a last-close marker saying whether the close is below, in or above the band. When `levels` is null it SHALL draw none and SHALL say there is no trade plan.

#### Scenario: Close in band
- **WHEN** the last close lies between `band_low` and `band_high`
- **THEN** the marker reads "Last close in the buy band"

#### Scenario: No plan
- **WHEN** a record has `levels` null
- **THEN** no band, stop or target is drawn and "No trade plan" is shown

### Requirement: Result line and rejection reasons
Above the chart a result line SHALL state: valid or invalid or no base; zone; grade; depth percent; number of points; and the market regime. Every code in `base.reasons` SHALL be shown, each with a plain-language explanation where one is known and the raw code otherwise.

#### Scenario: Invalid base
- **WHEN** a base is invalid with reasons `["grade_e"]`
- **THEN** the line reads INVALID with the grade E explanation and the code

#### Scenario: Unknown code
- **WHEN** a reason code has no explanation
- **THEN** the raw code is shown unchanged

#### Scenario: No base
- **WHEN** `base.status` is `no_base` with reason `min_candles` and 12 candles after point 1
- **THEN** the line reads NO BASE with the reason and "12 candles after point 1"

### Requirement: Dry-run marking
Data read from a run whose `live_writes` is not true SHALL carry a visible "Dry run" mark with the session date, on the list and on the chart, and SHALL say it is not stored in the tracker. Data read from `orange_base_snapshots` SHALL NOT carry the mark.

#### Scenario: Dry-run chart
- **WHEN** a chart comes from a run with `live_writes` false for session 17 Dec 2026
- **THEN** it is marked "Dry run · session 17 Dec 2026"

#### Scenario: Snapshot chart
- **WHEN** a chart comes from `orange_base_snapshots`
- **THEN** no dry-run mark is shown

### Requirement: Empty and error states
Each of these SHALL show its own plain message and SHALL leave the rest of the page working: a table that cannot be read; no succeeded run; a run with no charts; a symbol with no record; a record with `v` other than 1 (naming the version found); a record too malformed to draw (missing or unequal bar arrays, or fewer candles than the minimum). The page SHALL NOT show a blank area or throw.

#### Scenario: Table missing
- **WHEN** reading `orange_run_state` fails
- **THEN** the page says the chart data cannot be read, and the nav and header still render

#### Scenario: No run yet
- **WHEN** no `succeeded` row exists
- **THEN** the page says no Orange run has been saved yet

#### Scenario: Pruned charts
- **WHEN** the latest run has no `charts` key
- **THEN** the page says charts for that run are no longer stored, and the review list is still shown

#### Scenario: Unsupported version
- **WHEN** a record has `v` 2
- **THEN** the chart area says "Chart record version 2 is not supported" and nothing is drawn

#### Scenario: Malformed record
- **WHEN** the `open` and `close` arrays differ in length
- **THEN** the chart area says the record cannot be drawn, with no error page

### Requirement: Accessible and responsive
The chart SHALL have a text alternative stating the symbol, verdict line and date range, and SHALL list its levels and points as text beneath it. It SHALL fit 375px wide without horizontal page scroll and SHALL be readable in light and dark themes.

#### Scenario: Phone
- **WHEN** the page is viewed at 375px
- **THEN** the chart fits the width and the level list wraps

#### Scenario: Dark theme
- **WHEN** the dark theme is active
- **THEN** candles, zones and labels keep their contrast
