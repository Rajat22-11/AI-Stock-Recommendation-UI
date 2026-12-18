## MODIFIED Requirements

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
