## MODIFIED Requirements

### Requirement: Pages available per strategy
The nav SHALL list only the pages of the selected strategy:
- Breakout: Home, Review, Runs
- Orange: Home, Watchlist, Signals, Bases, Review, Runs

Unavailable pages SHALL be hidden, not shown disabled. Requesting `/watchlist`, `/signals` or `/bases` without `strategy=orange` SHALL redirect to the same path with `strategy=orange`.

#### Scenario: Orange nav
- **WHEN** an Orange page renders
- **THEN** the nav shows Home, Watchlist, Signals, Bases, Review and Runs

#### Scenario: Breakout nav unchanged
- **WHEN** a Breakout page renders
- **THEN** the nav shows Home, Review and Runs, as before

#### Scenario: Watchlist without parameter
- **WHEN** a visitor requests `/watchlist`
- **THEN** they are redirected to `/watchlist?strategy=orange`

#### Scenario: Bases without parameter
- **WHEN** a visitor requests `/bases`
- **THEN** they are redirected to `/bases?strategy=orange`

#### Scenario: Switching away from Signals
- **WHEN** the visitor is on `/signals?strategy=orange` and chooses Breakout
- **THEN** `/` loads

#### Scenario: Switching away from Bases
- **WHEN** the visitor is on `/bases?strategy=orange&symbol=ACE` and chooses Breakout
- **THEN** `/` loads
