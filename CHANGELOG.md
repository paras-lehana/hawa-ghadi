# Changelog

All notable changes to Hawa Ghadi. Dates are IST.

## 0.1.0 — 2026-11-19

First release, built for PromptWars Virtual Challenge 6 (Urban Air Quality Assistant).

### Added

- **Local truth:** a reading from an outdoor monitor or a CPCB station rescales the forecast's PM2.5 and PM10 level while
  keeping its hourly shape (ratio limited to 0.5–4, full strength for six hours, then a twelve-hour half-life), with the
  raw model value shown beside the adjusted one.
- **The air clock:** a 48-hour dial for today and tomorrow with a table alternative, the cleanest and worst windows from
  each day's own data, and a CPCB-scale estimate that leaves out modelled ozone.
- **Per-person routine planning:** flexible outings move to the best feasible start and mode; each move shows the dose
  saved for every person on it, as a range, with the alternatives weighed and a "Why this?" trace (rule, inputs, formula,
  sources, grade).
- **Indoor plan:** airing slot, purifier sizing with a field-derated benefit, run-on-high hours, indoor sources with a
  carbon-monoxide warning, and a do-it-yourself box-fan filter.
- **Swaps and ledgers:** lower-emission alternatives priced in what the family breathes and what it adds to the street,
  with weekly totals that cannot count one change twice.
- **Community advisory:** activity windows for a society, school or office, the GRAP stage the forecast implies for the
  NCR, group totals if some households switch, and a notice to send by Gmail, WhatsApp or print, with Calendar reminders.
- **GenAI:** read the family from their own words (English, Hindi or Hinglish) with a quote for every field, explain the
  plan, and answer questions from it; each has a labelled offline twin and a provenance badge.
- Strict CSP, India-only air proxy, PII redaction, per-client limits, a self-hosted zero-cost deployment.

### Quality

- 1016 tests (697 core, 135 server, 184 web) with coverage above the gates; Playwright journeys and axe on
  every screen at 390×844 and 1440×900; a docs-consistency test keeps these figures identical across the documents.
