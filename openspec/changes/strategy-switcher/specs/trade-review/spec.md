## MODIFIED Requirements

### Requirement: Rule effectiveness heatmap
The page SHALL show the selected strategy's rule-effectiveness view (`v_rule_effectiveness` or `v_orange_rule_effectiveness`) as a grid:
- rows: rules in `ord` order
- columns: statuses pass, weak, fail, n/a
- each cell: `avg_r` and the trade count, coloured on a diverging scale around 0 R (loss colour below, gain colour above)

A cell with fewer than 3 trades SHALL be shown muted with its count, and SHALL NOT be colour-scaled. Colour SHALL NOT be the only carrier of the value. If the view returns no rows, the section SHALL show "No closed trades to score rules yet".

#### Scenario: Small cell muted
- **WHEN** rule "Breakout volume" / fail has trades 2 and avg_r -1.0
- **THEN** the cell shows "-1.00 R · 2" muted and uncoloured

#### Scenario: Empty view
- **WHEN** the selected strategy's rule-effectiveness view returns no rows
- **THEN** the section shows "No closed trades to score rules yet"

### Requirement: Stats by dimension
The page SHALL show the selected strategy's trade-stats rows (`v_trade_stats` or `v_orange_trade_stats`) as one table per dimension:
- Breakout: `why_grade`, `setup`, `skill_version`, `verdict`
- Orange: `zone`, `rs_tag`, `market_state`, `verdict`, `skill_version`

Each table SHALL show the group value, closed, open, not filled, win rate %, average return %, average R, average days held and realised P&L, all as stored. A null group value SHALL read "unspecified". The `overall` row SHALL be shown as a summary line above the tables. A dimension with no rows SHALL be omitted.

#### Scenario: Why-grade table
- **WHEN** `v_trade_stats` has rows with dimension why_grade
- **THEN** a "By why-grade" table lists one row per grade with its stored figures

#### Scenario: Orange with only the overall row
- **WHEN** Orange is selected and `v_orange_trade_stats` has only the overall row with closed 0
- **THEN** the overall summary line shows 0 closed and no dimension tables are shown

### Requirement: Small-sample banner
While the `closed` count of the selected strategy's `overall` trade-stats row is below 30, the page SHALL show at the top the banner "Fewer than 30 closed trades — not statistically meaningful", with the current count. If no overall row exists, the count SHALL be treated as 0.

#### Scenario: Banner shown
- **WHEN** the overall closed count is 0
- **THEN** the banner shows with "0 closed trades"

#### Scenario: Banner hidden
- **WHEN** the overall closed count is 30
- **THEN** no banner is shown

## ADDED Requirements

### Requirement: Outcome lists are Breakout-only
The "Went right", "Went wrong", "Missed / avoided" and "Other notes" groups SHALL be shown only with Breakout selected. Their review notes SHALL come only from `trade_reviews` rows with strategy breakout, and their position statuses only from `positions` rows with strategy breakout. With Orange selected, the page SHALL show the banner, stats and rule effectiveness only.

#### Scenario: Orange review page
- **WHEN** `/review?strategy=orange` renders
- **THEN** it shows the small-sample banner, the overall stats line and the rule-effectiveness section, and no outcome lists

#### Scenario: Orange note excluded from Breakout
- **WHEN** `trade_reviews` has an Orange row tagged good_call
- **THEN** it does not appear under "Went right" on `/review`
