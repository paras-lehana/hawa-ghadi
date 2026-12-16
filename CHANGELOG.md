# Changelog

All notable changes to Hawa Ghadi. Dates are IST.

## 0.4.6 — 2026-12-16

### Added

- Backup free-tier keys (`LLM_BACKUP_KEYS`): each Gemini model can now be reached through this app's own no-billing
  key and through backup keys from other no-billing projects, so one project's per-minute or daily quota never stops
  an answer. Every key-and-model pair has its own daily budget.
- A direct path to Google (`LLM_DIRECT_FALLBACK`, on by default): when the llm-service gateway itself refuses (its
  key check, its 30-calls-a-minute limit, its own faults) or cannot be reached, the same call goes straight to the
  Gemini API's OpenAI-compatible endpoint with the same key. A model's own failure still moves on to the next route.
- A last resort (`LLM_LAST_RESORT`): after every free route in a round has failed, the gateway's server-key endpoint
  answers with Gemini Flash-Lite on Vertex AI, paid from Google Cloud trial credit and capped at 200 requests per
  model a day. Its key stays inside the gateway. It is never remembered as the preferred route.

### Changed

- A refused key (401/403) moves on to the next route instead of ending the request, since the next route may carry
  another key.
- The startup log names the number of routes, keys, the direct path and the last resort; an answer from a backup
  route is logged with its route.

## 0.4.5 — 2026-12-16

### Changed

- One AI request has one time budget (75 s, inside the 100 s a proxy waits): the second try after a refused reply
  gets whatever time is left instead of a fixed 20 s, so a slow model moment no longer ends it early.
- Ask accepts an answer that says the proposed time the way the family asked for it ("3 pm" for a proposed 15:00):
  code checked the start, so the echoed hour is not an invented number. The retry reminder asks for HH:MM times.

## 0.4.4 — 2026-12-16

### Changed

- A medicine, diagnosis or emergency question in Ask, which the safety rules answer before any model call, carries the
  badge "Safety rule · never sent to the AI" instead of "Offline helper": the rule answered on purpose, nothing was
  offline.

## 0.4.3 — 2026-12-16

### Changed

- AI answers ride out a busy model. When Gemini says it is under high demand or answers too slowly, the server tries
  the next model and, if every model was busy, comes back for another round after a short pause (three rounds at
  most, inside one time budget per request). A third free-tier model (`gemini-flash-lite-latest`) joins the list.
- A burst of AI requests waits briefly for a free model slot (up to 24 waiting, 10 s each) instead of being answered
  by the offline helper at once.
- When the app's checks turn down a model reply (a figure not in the plan, say), the model gets one more try with a
  reminder of what the checks need; only if that also fails does the offline helper answer.
- Ask keeps a suggested change whose travel mode only repeats the outing's own ("move the walk to 15:00, on foot"):
  the repeated mode is dropped instead of the whole reply.
- One model attempt waits 25 s (was 45 s), and the HTTP request limit is derived from the whole AI budget.

## 0.4.2 — 2026-11-30

### Changed

- `/demo` plays the new two-minute launch video, captured from the live 0.4 site: the Hinglish description, Gemini's
  review, Google's place suggestions and the map, the air clock, Gemini's explanation, the air map, a walk moved with
  "Why this?", indoor, swaps, the community notice and Ask; captions match the caption band. The page's list of what
  the video shows follows its nine scenes. Media edition 3, so the CDN serves the new files at once.

## 0.4.1 — 2026-11-30

### Fixed

- Plans use India's date and clock wherever the reader is. A reader abroad, or a device clock set to UTC, planned by
  their own date; during an Open-Meteo outage the typical-day fallback starts at India's today, so they got "Some
  details look incomplete" instead of a plan. The reading's default date and time, and the check that a reading is
  not in the future, are India's too. Found by CI, whose runner is in UTC.
- Ask never shows an outing's internal id: a model that echoes the facts' "outing r1" has it replaced by the outing's
  name in the answer and in the proposal.
- The basic place search lists places that read the same once (it showed "Dwārkāpur, Uttar Pradesh" four times).
- Choosing a place puts its name in the search box instead of the letters typed to find it.
- A walk's Emit ledger says "Nothing, now or as suggested" instead of "0 g now → 0 g"; the DIY filter swap keeps the
  proper noun ("Build a filter: Corsi-Rosenthal box (four filters)").

### Changed

- India's time zone and the zoned date helper live in core, shared by the server and the web.
- CI keeps the Playwright report and traces for 7 days when a browser test fails.

## 0.4.0 — 2026-11-30

### Added

- Place search with Google suggestions as you type (Places API (New), India first, through the server), picked with the
  keyboard or a tap; a map preview confirms the area. The basic search answers when Google is off or busy.
- "Air around you now" on the air clock: a map of the air around home this hour, 49 cells of the CPCB-scale estimate
  from one Open-Meteo call, with a legend in words, the hour, the credit line and a list of readings. Google's Air
  Quality heatmap is a layer the server can switch on.
- A redesigned home page: a hand-built SVG air clock with one opening motion and a still frame under reduced motion, an
  illustration for every section, sourced facts and scroll reveals; header, footer, About and 404 polish; a share card
  for link previews.
- `/demo` and `/reel`: the launch video and the reel, playable and downloadable with captions and a text alternative,
  and a footer link to the demo from every page. Two short links answer a temporary redirect: `/demo-post` to the
  LinkedIn post and `/demo-reel` to the Instagram reel.

### Security

- Google keys stay on the server. Place suggestions and heatmap tiles have daily caps under Google's free allowance,
  after which the basic search and the grid-only map answer; the heatmap is off until switched on.
- The CSP adds one image host, OpenStreetMap's tiles for the maps, and nothing else.
- `/media` serves its read-only folder only: no directory index, no dotfiles, nothing outside the folder.

### Fixed

- Mask advice for sensitive people: an older adult, a child aged 6–15 or anyone with a lung or heart condition on an
  outing whose mean index is CPCB Moderate (101–200) now gets "a well-fitted N95 is recommended" instead of "no mask
  needed"; bands a mask is unsuitable for are unchanged. Source: CPCB's Moderate health statement. Any mask advice
  now has its own "Why this?" entry: the mean index, whether a sensitive person is on the outing, the thresholds and
  both sources (CPCB, NCDC).
- "for an 8 km trip" (not "a 8 km") through one article helper; "CO₂" in every visible string.
- Zero amounts read as words: "no change in dose", "no change in CO₂", "no extra running cost", instead of "₹0" or
  "0 kg".
- The review card's "In your words" list shows readable labels ("Dadi, age 61+", "Dadi walk, 18:00", "Place") instead
  of raw field names such as `person:Dadi: 61-plus`; the quoted words are unchanged.
- The ledgers say "no extra running cost" and "no change" instead of "costs ₹0 more a week" and "saves 0 kg a
  week", and the community totals say "an 8 km trip".
- Demo pages: the reel page says in one sentence what the reel shows; a video that fails to load hides its download
  link too; on a 1440 × 900 desktop the whole reel player and the whole launch video fit without scrolling.
- The page is served `Cache-Control: no-cache, no-transform`, so the CDN no longer injects an analytics script that the
  CSP then blocked (one console error on every page load).

### Changed

- Core gains the `UNAVAILABLE` (503) error code; the 0.1° cell and the particulate estimate are shared by `/api/air`
  and the air grid; the map contracts live in `schemas/maps.ts`.

## 0.3.0 — 2026-11-29

### Security

- The container image is built from a base image pinned by digest, so a rebuild never picks up a different image
  under the same tag.

### Fixed

- Ask proposes a new way to travel only where the planner itself could change it, so a walk or a stay is never offered
  a bus or the metro.
- The offline answer to "move the walk to …" compares the air on the day the question asks about, not always today.
- Text matching reads every Unicode digit set as ASCII (mathematical and other scripts' digits too), as the PII
  redaction already did.

### Changed

- Each shared fact has one home in the core package: the clock (hours, minutes and clock times), the unit factors, the
  zero range, the trip sources, the trace ids, the category label, the window phrase, the India and NCR box test and the
  digit folding. The "Why this?" formulas print the constants they describe instead of copies of their values.
- The planner reads as named steps: `buildPlan` runs the outing, dose, indoor, GRAP, swap and summary steps from one
  context (`engine/plan-steps.ts`); the room air model (`engine/room-air.ts`) and candidate pricing
  (`engine/routine-candidates.ts`) have their own modules; the Ask, quote and home-draft types are declared once.
- Core: plan facts carry their sentences grouped by section, so the offline explainer no longer finds its paragraphs by
  matching English text; one band walk serves the index and its inverse; the copy tables live in `domain/copy.ts`; the
  contract bounds come from `schemas/limits.ts`. A dump of every public output for 360 plan variants is identical
  before and after.
- Server: the model transport returns a result instead of throwing an error with a status attached; services are
  composed apart from the HTTP app (`services/compose.ts`); the startup self-test checks real settings only; each module
  has its own test file.
- Web: one select field and one number field for the whole form, one problems alert on a shared error notice, a place
  search hook, one plan context instead of four levels of props, one latest-request hook for the plan, explain, ask,
  profile and services calls, ledger lines and swap totals built in one place, and shared element ids, `ExternalLink`,
  `IconToggle` and `PanelList`.
- The community notice states the trips a day and days a week as numbers, from the same constants its totals use.
- Root documents are wrapped at 120 columns; ARCHITECTURE.md describes how the web imports the core package, and
  CONTRIBUTING.md and TESTING.md list what preflight checks.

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
