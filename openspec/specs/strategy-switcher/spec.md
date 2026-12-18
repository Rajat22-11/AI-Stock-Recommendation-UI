# strategy-switcher Specification

## Purpose
Lets a visitor choose which paper book the site shows, Breakout (weekly) or Orange (daily swing). The choice is kept in the URL, and each book's data stays separate on every screen.
## Requirements
### Requirement: Strategy selected by URL
The selected strategy SHALL come from the `strategy` query parameter. Only the exact value `orange` selects Orange. A missing, empty or unknown value SHALL select Breakout. Breakout SHALL be shown without adding the parameter to the URL.

#### Scenario: Default
- **WHEN** a visitor opens `/` with no query
- **THEN** the Breakout book is shown and the URL stays `/`

#### Scenario: Orange by link
- **WHEN** a visitor opens `/?strategy=orange`
- **THEN** the Orange book is shown

#### Scenario: Unknown value
- **WHEN** a visitor opens `/?strategy=foo`
- **THEN** the Breakout book is shown

#### Scenario: Refresh keeps the choice
- **WHEN** a visitor on `/runs?strategy=orange` reloads the page
- **THEN** the Orange run log is shown again

### Requirement: Strategy control in the header
Every page SHALL show a two-option control labelled "Breakout" and "Orange" in the site header. The selected option SHALL be marked current for assistive technology and SHALL be visually distinct. Each option SHALL be a link that works without client-side JavaScript.

#### Scenario: Current option marked
- **WHEN** `/review?strategy=orange` renders
- **THEN** the "Orange" option is marked current and "Breakout" is not

#### Scenario: Keyboard use
- **WHEN** a keyboard user tabs to "Orange" and presses Enter
- **THEN** the Orange version of the page loads

### Requirement: Switching keeps the page when it exists
Choosing a strategy SHALL keep the current page if that page exists for the chosen strategy, and SHALL otherwise go to that strategy's home page. Page-local query parameters (such as an open drawer or an ideas tab) SHALL be dropped on switch.

#### Scenario: Shared page
- **WHEN** the visitor is on `/review` and chooses Orange
- **THEN** `/review?strategy=orange` loads

#### Scenario: Breakout-only page
- **WHEN** the visitor is on `/trade/28` and chooses Orange
- **THEN** `/?strategy=orange` loads

#### Scenario: Orange-only page
- **WHEN** the visitor is on `/watchlist?strategy=orange&signal=250` and chooses Breakout
- **THEN** `/` loads

### Requirement: Internal links keep the strategy
Every internal link SHALL carry the selected strategy. This covers nav links, symbol links, tab links, run anchors and drawer links. Links in Breakout SHALL carry no `strategy` parameter.

#### Scenario: Nav link in Orange
- **WHEN** the visitor is on `/?strategy=orange` and selects "Runs"
- **THEN** `/runs?strategy=orange` loads

#### Scenario: Breakout links unchanged
- **WHEN** any Breakout page renders
- **THEN** none of its internal links contain `strategy=`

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

### Requirement: Books are never mixed
Each page SHALL read only the selected strategy's views and rows. A Breakout page SHALL NOT show any row whose `strategy` is `orange`, and an Orange page SHALL NOT show any Breakout row. No page SHALL show a total, sum or combined figure across the two books.

#### Scenario: Orange pending entry exists
- **WHEN** the `positions` table has a pending Orange position
- **THEN** the Breakout "Pending entries" section does not list it, and the Orange one does

#### Scenario: Orange trade review exists
- **WHEN** `trade_reviews` has a row with strategy orange
- **THEN** it does not appear on the Breakout review page

#### Scenario: No combined figures
- **WHEN** any page renders
- **THEN** every money and return figure on it belongs to exactly one book

### Requirement: Breakout pages unchanged
With Breakout selected, `/`, `/review`, `/runs` and `/trade/[signal_id]` SHALL render the same visible text as before this change, at the same URLs. The only allowed differences are the strategy control in the header and the new Returns section on Home.

#### Scenario: Before and after comparison
- **WHEN** the four Breakout routes are captured before and after the change at the same `processed_through`
- **THEN** their visible text differs only in the strategy control and the Returns section
