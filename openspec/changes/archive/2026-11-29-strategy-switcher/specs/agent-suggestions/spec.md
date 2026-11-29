## MODIFIED Requirements

### Requirement: Source and placement
With Breakout selected, the dashboard SHALL show a section titled "Current ideas" below the book risk strip and above the equity curve. With Orange selected, the section SHALL NOT be shown; the Orange watchlist page replaces it. Its rows SHALL come only from `v_suggestions`. The subtitle SHALL say the list is the latest idea per symbol over the last 31 days. The section SHALL NOT filter rows by cash, position status or fundability. The rows `v_suggestions` returns are the rows shown.

#### Scenario: Section order
- **WHEN** the Breakout dashboard renders
- **THEN** "Current ideas" appears after the book risk strip and before "Equity curve"

#### Scenario: Unfundable idea still listed
- **WHEN** a `v_suggestions` row has `fundable_now = false`
- **THEN** the idea is still listed

#### Scenario: Hidden for Orange
- **WHEN** `/?strategy=orange` renders
- **THEN** no "Current ideas" section is shown
