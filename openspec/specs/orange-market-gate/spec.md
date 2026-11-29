# orange-market-gate Specification

## Purpose
Shows the Orange strategy's market gate, the stored market state that decides whether and how large new swing trades may be. It appears at the top of Orange pages so the gate is read before any idea.
## Requirements
### Requirement: Banner source and placement
With Orange selected, Home, Watchlist and Runs SHALL show a market-gate banner directly below the page header. Its values SHALL come only from the newest `orange_gate_log` row by `as_of`, then `created_at`, as stored. The banner SHALL NOT appear on Breakout pages.

#### Scenario: Orange home
- **WHEN** `/?strategy=orange` renders and a gate row exists
- **THEN** the banner is the first section below the header

#### Scenario: Breakout home
- **WHEN** `/` renders
- **THEN** no market-gate banner is shown

### Requirement: Agent notes on the market
When `notes` is present, the banner SHALL offer it behind a collapsed "Agent's read" expander that works without client-side JavaScript.

#### Scenario: Notes present
- **WHEN** the newest row has notes
- **THEN** an "Agent's read" expander reveals the full text

### Requirement: Market Strength state badge
The banner SHALL show the row's Market Strength `state` as a labelled badge:
- `strong`: gain colour
- `mixed`: warning colour
- `weak`: loss colour
- any other value: muted

The state SHALL always be shown as text, in words.

#### Scenario: Mixed market
- **WHEN** the newest row has state mixed
- **THEN** the badge reads "Mixed" in the warning colour

#### Scenario: Unfamiliar state
- **WHEN** the newest row has a state outside the three known values
- **THEN** the stored value is shown in words, muted

### Requirement: Gate facts
The banner SHALL show these stored facts: % of stocks above the 50-day average, the Nifty 500 trend against its 21, 50 and 200 EMA (the `index_trend.nifty500` text, unaltered), advance/decline ratio with advances and declines, and the size cap %. A missing value SHALL read "not recorded".

#### Scenario: Live row
- **WHEN** the row has pct_above_50dma 46.7, nifty500 "above 21/50/200 EMA", ad_ratio 1.32, advances 395, declines 300 and size_cap_pct 10
- **THEN** the banner shows "46.7%", "above 21/50/200 EMA", "1.32" with "395 up · 300 down", and "Size cap 10%"

#### Scenario: No trend text
- **WHEN** index_trend has no nifty500 entry
- **THEN** the Nifty 500 fact reads "not recorded"

### Requirement: No gate read
When `orange_gate_log` has no row, the banner SHALL show "No market read yet" in a muted style and no state or figures.

#### Scenario: Empty log
- **WHEN** `orange_gate_log` returns no rows
- **THEN** the banner shows "No market read yet"

### Requirement: Stale gate warning
The banner SHALL show its `as_of` date. When that date is before the Orange book's `processed_through`, it SHALL warn that the gate is older than the book's data.

#### Scenario: Gate behind the book
- **WHEN** the gate is dated 27 Nov 2026 and the book is processed through 2 Dec 2026
- **THEN** a warning says the gate is older than the data

#### Scenario: Gate current
- **WHEN** both dates are 27 Nov 2026
- **THEN** no warning is shown
