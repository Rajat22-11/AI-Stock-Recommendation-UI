# orange-watchlist Specification

## Purpose
Shows the Orange strategy's current watchlist, with each name's buy band, risk and qualifiers. A signal drawer gives the full stored detail and the 12-rule checklist for any Orange signal, so each call can be judged on its own terms.
## Requirements
### Requirement: Watchlist source and grouping
`/watchlist?strategy=orange` SHALL list every `v_orange_watchlist` row. Rows SHALL be grouped as BUY_ZONE, then BUY_ZONE_REDUCED, then WATCH, each group under a heading with its count, and ordered within a group by `priority_rank`. An empty group SHALL be omitted. With no rows, the page SHALL show "Nothing on the watchlist".

#### Scenario: Only watch names
- **WHEN** the view returns IPCALAB (rank 1), GCSL (rank 2) and PVRINOX (rank 3), all WATCH
- **THEN** only a "Watch" group with count 3 is shown, in that order

#### Scenario: Buy zone first
- **WHEN** one row is BUY_ZONE and two are WATCH
- **THEN** the BUY_ZONE group appears above the Watch group

#### Scenario: Empty watchlist
- **WHEN** `v_orange_watchlist` returns no rows
- **THEN** the page shows "Nothing on the watchlist"

### Requirement: Watchlist card head
Each card SHALL show the symbol (opening the signal drawer), signal date, verdict, zone chip and RS tag. The zone chip SHALL be coloured green, blue or red to match its value and SHALL always show the zone name as text. A null zone or RS tag SHALL be omitted.

#### Scenario: Green zone
- **WHEN** IPCALAB has zone green and rs_tag rs80_plus
- **THEN** its card shows a "green" zone chip in the gain colour and an "rs80_plus" tag

### Requirement: Trade plan on the card
When `pivot` is not null, the card SHALL show these values as stored:
- buy band `band_low – band_high`
- stop with `stop_pct`
- target with `target_pct`
- reward to risk
- size % with position value
- rupee risk with portfolio risk %
- entry window

The UI SHALL NOT compute any of them.

#### Scenario: IPCALAB plan
- **WHEN** IPCALAB has band 1984.9–2004.75, stop 1855 (6.54%), target 2282.65 (15%), reward_risk 2.29, size 10% / 100000, rupee_risk 6544 / 0.65%, window 2026-10-26 to 2026-10-30
- **THEN** the card shows "1,984.90 – 2,004.75", "1,855.00 · 6.54%", "2,282.65 · 15%", "1 : 2.29", "10% · ₹1,00,000", "₹6,544 · 0.65%" and "26 Oct 2026 – 30 Oct 2026"

### Requirement: No-base state
When `pivot` is null, the card SHALL replace the trade plan with "No base yet", followed by the stored base points and base candles, and SHALL NOT show empty plan fields.

#### Scenario: GCSL
- **WHEN** GCSL has pivot null, base_points 2 and base_candles 4
- **THEN** the card shows "No base yet · 2 points, 4 candles" and no band, stop or target fields

### Requirement: Last close against the band
Each card SHALL show `last_close` and `last_dist_to_pivot_pct` as stored. When `last_close_in_band` is true, it SHALL show an "in band" marker.

#### Scenario: Below pivot
- **WHEN** IPCALAB has last_close 1953.3 and last_dist_to_pivot_pct -1.59
- **THEN** the card shows "Last close 1,953.30 · -1.59% to pivot" with no "in band" marker

### Requirement: Risk sources
Each card SHALL show `risk_source_count` as a chip, toned good at 0, warning at 1–2 and bad at 3 or more. The chip SHALL show the count as text. The stored `risk_sources` strings SHALL be listed behind an expander that works without client-side JavaScript.

#### Scenario: Three risk sources
- **WHEN** IPCALAB has 3 risk sources
- **THEN** a "3 risk sources" chip is shown in the bad tone, and its expander lists the three stored strings

### Requirement: Proxies
When `proxies` is non-empty, the card SHALL show a collapsed "N proxies" expander revealing one small "proxy" tag per entry, with underscores in names shown as spaces. For a list, each entry is the stored text. For an object, each entry is "name: value", with list values joined by commas. Any stored shape SHALL leave the page rendering.

#### Scenario: Six proxies
- **WHEN** IPCALAB has a list of 6 proxies including "rs_proxy"
- **THEN** a "6 proxies" expander reveals six tags, one reading "rs proxy"

#### Scenario: Object proxies
- **WHEN** a signal has proxies {"asm": "none", "chartink": ["orange_1", "orange_2"]}
- **THEN** a "2 proxies" expander reveals "asm: none" and "chartink: orange 1, orange 2", and the watchlist and drawer render

#### Scenario: Empty proxies
- **WHEN** proxies is null, an empty list or an empty object
- **THEN** no expander is shown

### Requirement: Comparative pillars and reasoning
Each card SHALL show "<comparative_passes> of <comparative_needed> comparative pillars". It SHALL also offer `why_text` and `notes` behind a "Why" expander. Null values SHALL be omitted.

#### Scenario: IPCALAB pillars
- **WHEN** IPCALAB has comparative_passes 2 and comparative_needed 4
- **THEN** the card shows "2 of 4 comparative pillars"

### Requirement: Signal drawer
Adding `signal=<id>` to an Orange watchlist URL SHALL show a panel for that signal from `v_orange_signals`, alongside the list. The panel SHALL have a heading, a close link back to the same URL without `signal`, and a URL that survives refresh and can be shared. A signal not on the current watchlist SHALL still be shown, with a "Not on the current watchlist" note.

#### Scenario: Open from card
- **WHEN** the visitor selects IPCALAB on the watchlist
- **THEN** `/watchlist?strategy=orange&signal=250` loads with the IPCALAB panel open

#### Scenario: Skipped signal from runs
- **WHEN** the visitor opens `/watchlist?strategy=orange&signal=253` (COFORGE, SKIP)
- **THEN** the panel shows COFORGE with "Not on the current watchlist"

#### Scenario: Close
- **WHEN** the visitor selects the close link
- **THEN** the panel closes and the URL has no `signal` parameter

#### Scenario: Unknown signal
- **WHEN** `signal` names an id with no `v_orange_signals` row
- **THEN** the panel shows "Signal not found" and the watchlist still renders

### Requirement: Drawer contents
The panel SHALL show these stored values: verdict and date; the plan fields; base, RS and comparative fields; the full risk-source and proxy lists; why text and notes. It SHALL also show the signal's `v_orange_signal_checklist` rows in `ord` order with rule, measured, target and status. Rows with status `n/a` SHALL be muted, with `measured` shown as stored. It SHALL also show a "Base chart" section: the signal's chart from `orange_base_snapshots` when a row exists, with a link to `/bases` for the same symbol when the latest run holds one, and otherwise the "No chart record" empty state. A failure reading chart data SHALL NOT stop the rest of the panel rendering.

#### Scenario: Twelve checklist rows
- **WHEN** signal 250 has 12 checklist rows
- **THEN** the panel shows 12 rows in order, with "Comparative pillars" and "Risk sources" marked fail

#### Scenario: Not-applicable row
- **WHEN** a checklist row has status n/a
- **THEN** the row is muted and its measured text is shown unchanged

#### Scenario: Snapshot exists
- **WHEN** signal 400 has an `orange_base_snapshots` row
- **THEN** the panel shows its base chart

#### Scenario: No snapshot yet
- **WHEN** the signal has no snapshot row
- **THEN** the "Base chart" section says no chart record is saved for this signal, and the other panel contents are unchanged

#### Scenario: Chart data unreadable
- **WHEN** reading `orange_base_snapshots` fails
- **THEN** the chart section says the data cannot be read and the checklist still renders

### Requirement: Drawer on narrow screens
Below 640px the panel SHALL fill the viewport width. All its values SHALL be readable without horizontal scrolling.

#### Scenario: Phone
- **WHEN** the panel is open at 360px width
- **THEN** it spans the full width and the checklist renders as cards
