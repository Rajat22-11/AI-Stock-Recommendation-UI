# Spec Delta

## MODIFIED Requirements

### Requirement: Gate facts
The banner SHALL show these stored facts: % of stocks above the 50-day average, the Nifty 500 trend against its 21, 50 and 200 EMA, advance/decline ratio with advances and declines, and the size cap %. The Nifty 500 trend SHALL be shown as stored: text unaltered, or stored levels as "Close … · 21 EMA … · 50 EMA … · 200 EMA …". A missing value SHALL read "not recorded".

#### Scenario: Live row
- **WHEN** the row has pct_above_50dma 46.7, nifty500 "above 21/50/200 EMA", ad_ratio 1.32, advances 395, declines 300 and size_cap_pct 10
- **THEN** the banner shows "46.7%", "above 21/50/200 EMA", "1.32" with "395 up · 300 down", and "Size cap 10%"

#### Scenario: Trend stored as levels
- **WHEN** the row's nifty500 holds close 24054.3, ema21 23627.9, ema50 23165.69 and ema200 22946.85
- **THEN** the Nifty 500 fact reads "Close 24,054.30 · 21 EMA 23,627.90 · 50 EMA 23,165.69 · 200 EMA 22,946.85", with no above or below verdict added

#### Scenario: Some levels missing
- **WHEN** the row's nifty500 holds close and ema21 only
- **THEN** the Nifty 500 fact shows just those two levels, and the absent EMAs are left out

#### Scenario: No trend text
- **WHEN** index_trend has no nifty500 entry
- **THEN** the Nifty 500 fact reads "not recorded"

## ADDED Requirements

### Requirement: Unreadable gate data never fails the page
A gate value in a shape the banner does not recognise SHALL read "not recorded" and SHALL NOT stop the page from rendering. Orange Home, Watchlist and Runs SHALL still show everything else.

#### Scenario: Unrecognised trend shape
- **WHEN** the row's index_trend is null, a number, a list, or its nifty500 is an object with none of close, ema21, ema50 or ema200
- **THEN** the Nifty 500 fact reads "not recorded" and the rest of the banner and page render normally

#### Scenario: Trend nested under another key
- **WHEN** the row stores its Nifty 500 levels under a differently named key such as nifty500_27nov
- **THEN** the Nifty 500 fact reads "not recorded" and the page renders normally
