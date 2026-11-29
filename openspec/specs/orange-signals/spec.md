# orange-signals Specification

## Purpose
Shows the Orange signals that were not taken, with the stored reason and rule checklist for each, so a visitor can see why names were skipped or only watched.

## Requirements
### Requirement: Signals page and source
`/signals?strategy=orange` SHALL list the `v_orange_signals` rows that are not superseded, not excluded, and have verdict SKIP or WATCH, newest `signal_date` first, then by symbol. Every such signal SHALL be listed, including two for one symbol on one date. `/signals` without the parameter SHALL redirect to the Orange URL.

#### Scenario: Superseded signal
- **WHEN** a WATCH signal is superseded
- **THEN** it is not listed

#### Scenario: Same symbol twice
- **WHEN** a daily and a weekly run both recorded a live signal for one symbol on one date
- **THEN** both are listed, each showing its source

#### Scenario: Missing parameter
- **WHEN** a visitor requests `/signals`
- **THEN** they are redirected to `/signals?strategy=orange`

### Requirement: Signal entry
Each entry SHALL show symbol (opening the signal drawer), date, verdict, source and the stored reason: `why_text`, or `notes` when `why_text` is empty. With neither, it SHALL read "No reason recorded".

#### Scenario: Skipped name
- **WHEN** a SKIP signal has why_text "Broke out on 26 Nov; new high, no base."
- **THEN** its entry shows that text with the SKIP verdict

### Requirement: Checklist source
An entry's checklist SHALL come from the signal's `orange_signal_detail.checklist` when that holds items, and otherwise from its `v_orange_signal_checklist` rows. The full list SHALL be collapsed by default, open without client-side JavaScript, and show each rule with its measured value.

#### Scenario: Newer checklist present
- **WHEN** a signal's detail holds an 18-item checklist
- **THEN** those 18 items are shown, not the 12 view rows

#### Scenario: Older signal
- **WHEN** a signal's detail checklist is null
- **THEN** the 12 view rows are shown in `ord` order

### Requirement: Checklist marks
Each rule SHALL carry one of four marks, each with a text label: green tick for `pass`, amber tilde for `weak`, red cross for `fail`, and grey question mark for `unknown`, `pending`, `n/a` or any other status. Each entry SHALL show the count of each mark without being expanded.

#### Scenario: Unchecked rule
- **WHEN** a rule has status n/a
- **THEN** it shows a grey "?" labelled "unknown"

#### Scenario: Weak rule
- **WHEN** a rule has status weak
- **THEN** it shows an amber "~" labelled "weak", not a cross

### Requirement: Date and verdict filters
The page SHALL filter by signal date and by verdict (all, SKIP, WATCH), with the choices kept in the URL. With no date chosen, it SHALL show the latest date that has signals; "All dates" SHALL be selectable. An unrecognised filter value SHALL be treated as not set. Filters SHALL work without client-side JavaScript.

#### Scenario: Default view
- **WHEN** the page opens with no filters and the latest signal date is 27 Nov 2026
- **THEN** only signals dated 27 Nov 2026 are listed, with both verdicts

#### Scenario: Shared link
- **WHEN** a visitor opens a URL with date `all` and verdict `SKIP`
- **THEN** every live SKIP signal across all dates is listed

### Requirement: Near-miss filter
A near-miss filter SHALL keep only signals whose checklist has at least 8 evaluated rules (pass, weak or fail) and no more than 2 fails. The page SHALL state this definition next to the control.

#### Scenario: Mostly unchecked signal
- **WHEN** a signal has 0 fails but only 2 evaluated rules
- **THEN** the near-miss filter hides it

#### Scenario: Close call
- **WHEN** a signal has 2 fails and 10 evaluated rules
- **THEN** the near-miss filter keeps it

### Requirement: Pagination
The page SHALL show at most 25 signals per page, with previous and next links that keep the filters, and the total number of matching signals. Changing a filter SHALL return to page 1. A page number out of range SHALL show the nearest valid page.

#### Scenario: Latest date
- **WHEN** 51 signals match
- **THEN** page 1 shows 25, page 3 shows 1, and the total reads 51

#### Scenario: Page too high
- **WHEN** the URL asks for page 99 of 3
- **THEN** page 3 is shown

### Requirement: Complete results
Totals, date choices and near-miss results SHALL reflect every matching row, however many rows the database returns per request.

#### Scenario: More checklist rows than one response holds
- **WHEN** the near-miss filter spans all dates and over 1,000 checklist rows
- **THEN** every matching signal is counted

### Requirement: Empty results
When no signal matches, the page SHALL say "No signals match" and offer a link that clears the filters. When there are no live signals at all, it SHALL say "No signals yet".

#### Scenario: Filter with no match
- **WHEN** the chosen date has no near-miss signal
- **THEN** "No signals match" and the clear-filters link are shown
