## Purpose

Shows the Orange strategy's market gate, the stored market state that decides whether and how large new swing trades may be. It appears at the top of Orange pages so the gate is read before any idea.

## ADDED Requirements

### Requirement: Banner source and placement
With Orange selected, Home, Watchlist and Runs SHALL show a market-gate banner directly below the page header. Its values SHALL come only from the `v_orange_market` row with `is_latest = true`, as stored. The banner SHALL NOT appear on Breakout pages.

#### Scenario: Orange home
- **WHEN** `/?strategy=orange` renders and the latest market row exists
- **THEN** the banner is the first section below the header

#### Scenario: Breakout home
- **WHEN** `/` renders
- **THEN** no market-gate banner is shown

### Requirement: Market state badge
The banner SHALL show the market state as a labelled badge:
- `confirmed_uptrend`: gain colour
- `uptrend_under_pressure` and `rally_attempt`: warning colour
- `downtrend`: loss colour
- `unknown` or any other value: muted

The state label SHALL always be shown as text, in words (e.g. "Confirmed uptrend").

#### Scenario: Confirmed uptrend
- **WHEN** the latest row has market_state confirmed_uptrend
- **THEN** the badge reads "Confirmed uptrend" in the gain colour

#### Scenario: Rally attempt
- **WHEN** the latest row has market_state rally_attempt
- **THEN** the badge reads "Rally attempt" in the warning colour

### Requirement: Proxy tag
When `state_source` is `proxy`, a "proxy" tag SHALL follow the badge. When it is `marketsmith`, no tag SHALL be shown.

#### Scenario: Proxy state
- **WHEN** the latest row has state_source proxy
- **THEN** a "proxy" tag is shown next to the badge

#### Scenario: MarketSmith state
- **WHEN** the latest row has state_source marketsmith
- **THEN** no proxy tag is shown

### Requirement: MarketSmith label
When `marketsmith_label` is not null and differs from `market_state`, a "MarketSmith: <label>" chip SHALL follow the badge, with the label in words (e.g. "MarketSmith: Confirmed uptrend"). It SHALL be styled as a neutral tag, so the badge stays the gate's verdict. When the label is null or equals the state, no chip SHALL be shown.

#### Scenario: Gate downgraded from MarketSmith
- **WHEN** the latest row has market_state uptrend_under_pressure, state_source proxy and marketsmith_label confirmed_uptrend
- **THEN** the banner shows an amber "Uptrend under pressure" badge, a "proxy" tag and a "MarketSmith: Confirmed uptrend" chip

#### Scenario: Labels agree
- **WHEN** the latest row has market_state confirmed_uptrend and marketsmith_label confirmed_uptrend
- **THEN** no MarketSmith chip is shown

#### Scenario: No MarketSmith read
- **WHEN** the latest row has marketsmith_label null
- **THEN** no MarketSmith chip is shown

### Requirement: Market facts
The banner SHALL show these facts:
- state since date
- Nifty close with its 50, 150 and 200-day SMA
- MA stack as "aligned" or "not aligned"
- filter count of universe count
- size guidance %, taken from the row

A null SMA SHALL read "not computed". "Not aligned" SHALL be shown in the warning style.

#### Scenario: Live row
- **WHEN** the latest row has state_since 2026-10-16, nifty_close 22600, nifty_sma50 23403.72, nifty_sma150 null, nifty_sma200 null, nifty_stack_ok false, filter_count 67, universe_count 1412, size_guidance_pct 10
- **THEN** the banner shows "Since 16 Oct 2026", Nifty "22,600.00" with 50-day "23,403.72", 150-day and 200-day "not computed", "MA stack not aligned" in warning style, "67 of 1,412" and "Size guidance 10%"

#### Scenario: Size from the row, not config
- **WHEN** config sizes confirmed_uptrend at 20 but the latest row's size_guidance_pct is 10
- **THEN** the banner shows 10%

### Requirement: Agent notes on the market
When `notes` is present, the banner SHALL offer it behind a collapsed "Agent's read" expander that works without client-side JavaScript.

#### Scenario: Notes present
- **WHEN** the latest row has notes
- **THEN** an "Agent's read" expander reveals the full text

### Requirement: No market read
When `v_orange_market` has no latest row, the banner SHALL show "No market read yet" in a muted style and no state or figures.

#### Scenario: Empty view
- **WHEN** `v_orange_market` returns no rows
- **THEN** the banner shows "No market read yet"
