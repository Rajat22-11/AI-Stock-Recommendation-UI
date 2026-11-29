# Spec Delta

## MODIFIED Requirements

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
