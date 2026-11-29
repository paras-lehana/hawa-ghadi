# Changelog

All notable changes to Hawa Ghadi. Dates are IST.

## 0.2.0 — 2026-11-29

### Security

- The AI routes refuse a request another site started (fetch metadata, or an Origin that is not this host: 403) and a
  body that is not JSON (415), before any parsing or model call. Body-parser's other failures (an unsupported charset or
  encoding) now return their envelope instead of a 500.
- Outbound calls to Open-Meteo and the model gateway never follow a redirect, so the allow-list cannot be bypassed.
- The HTTP server closes slow header senders, caps request time and header count; the rate limiter tracks at most
  10,000 clients at once; strings from the model are cleaned of control, format and bidi characters before the guards.
- Earlier Ask turns are one line each in the prompt, so a typed line break cannot forge an answer turn.
- The CSP adds `frame-src`, `worker-src` and `script-src-attr 'none'`, `manifest-src 'self'`, and
  `upgrade-insecure-requests` in production; the runtime image installs without package scripts.

### Accessibility

- Hindi text the app did not write (the family's words, a model's answer, a place name) carries `lang="hi"`, as one span
  when it is mostly Hindi and per Hindi run otherwise.
- The explanation's arrival is announced; each outing card's number is read aloud ("Outing 1: …"); tab panels are
  focusable; checkboxes are 24 px; high-contrast mode keeps the AQI key's colours and the chosen day; the header stops
  sticking on short screens. The axe gate now includes best practices and moderate findings.

### Added

- Each outing card links to a Google Calendar event at its suggested time and, when the suggestion is the metro or a
  bus, to a Google Maps search for the nearest station or stop. The community notice adds an any-email-app link.

### Fixed

- An age given in months is converted with 12 months a year (18 months is 1–5 years, not under 1).
- A page script or stylesheet that fails to arrive (a network blip) now reloads the page once instead of leaving it
  blank.
- Ask accepts a model reply whose label disagrees with its content (the proposal is still validated and still waits for
  Apply).
- The Google services catalog names what the code does (JSON mode with a schema in the instruction; the self-hosted
  fonts in use) and cites the files that call each link builder.
- A root document linked to a folder outside the repository, which failed CI.

### Changed

- Comments no longer carry axis labels or cite files outside the repository; exports used only in their own file and an
  unused font package are gone; `npm run verify` is the whole gate (type-check, lint, format, duplicates, coverage,
  build).

## 0.1.0 — 2026-11-19

First release, built for PromptWars Virtual Challenge 6 (Urban Air Quality Assistant).

### Added

- **Local truth:** a reading from an outdoor monitor or a CPCB station rescales the forecast's PM2.5 and PM10 level
  while keeping its hourly shape (ratio limited to 0.5–4, full strength for six hours, then a twelve-hour half-life),
  with the raw model value shown beside the adjusted one.
- **The air clock:** a 48-hour dial for today and tomorrow with a table alternative, the cleanest and worst windows from
  each day's own data, and a CPCB-scale estimate that leaves out modelled ozone.
- **Per-person routine planning:** flexible outings move to the best feasible start and mode; each move shows the dose
  saved for every person on it, as a range, with the alternatives weighed and a "Why this?" trace (rule, inputs,
  formula, sources, grade).
- **Indoor plan:** airing slot, purifier sizing with a field-derated benefit, run-on-high hours, indoor sources with a
  carbon-monoxide warning, and a do-it-yourself box-fan filter.
- **Swaps and ledgers:** lower-emission alternatives priced in what the family breathes and what it adds to the street,
  with weekly totals that cannot count one change twice.
- **Community advisory:** activity windows for a society, school or office, the GRAP stage the forecast implies for the
  NCR, group totals if some households switch, and a notice to send by Gmail, WhatsApp or print, with Calendar
  reminders.
- **GenAI:** read the family from their own words (English, Hindi or Hinglish) with a quote for every field, explain the
  plan, and answer questions from it; each has a labelled offline twin and a provenance badge.
- Strict CSP, India-only air proxy, PII redaction, per-client limits, a self-hosted zero-cost deployment.

### Quality

- Unit, API and component suites with coverage gates (counts in TESTING.md); Playwright journeys and axe on every
  screen at 390×844 and 1440×900; a docs-consistency test checks every link and path in the root documents.
