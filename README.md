# Hawa Ghadi (हवा घड़ी) — the air clock for your family's day

**Hawa Ghadi shows your family which hours of today and tomorrow have the cleanest air, moves your routines into them,
and shows how much smoke each choice keeps out of your lungs and off your street.**

Version 0.4.6 · live at **https://hawaghadi.lehana.in** · health: https://hawaghadi.lehana.in/api/health

Watch the two-minute demo at https://hawaghadi.lehana.in/demo and the 30-second reel at https://hawaghadi.lehana.in/reel
(on Instagram: https://hawaghadi.lehana.in/demo-reel).

## 30-second check

```bash
curl -s https://hawaghadi.lehana.in/api/health
# {"status":"ok","version":"0.4.6","ai":{"configured":true,"models":["gemini-3.5-flash-lite","gemini-3.1-flash-lite","gemini-flash-lite-latest"]},"air":{"source":"cams-forecast"},"maps":{"places":"google","heatmap":false}}
curl -s "https://hawaghadi.lehana.in/api/air?lat=28.6&lon=77.2" | head -c 300   # 72 hours of modelled air for Delhi
```

Then open the site, press **Dwarka family** (under "Or try a sample family"), press **Make our plan**, and open **Why
this?** on any card.

## Chosen Vertical

Urban air quality: a GenAI assistant that helps families and communities through winter smog.

## The problem

In North India's winter the air changes hour by hour: the forecast's shape is predictable (the afternoon is usually
cleaner than the early morning and the night) but families plan blind, and generic advice ("avoid going out") ignores
that the same walk can carry about half the smoke two hours later. The public forecast model also tends to read below
station values in Delhi in Oct–Nov (about 1.4 to 2.1 times lower in the sources we checked), and nobody can see what a
swap is worth: a metro ride, a closed window, a purifier in the right room.

## The solution

| Feature             | What it does for the family                                                                                                                                  | Google service                            |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------- |
| Place and map       | Google suggests places as you type, India first, and a map preview confirms the area before the plan is made                                                 | Places API (New)                          |
| Air map             | The air around home this hour on a map: 49 cells of the CPCB-scale estimate, with a legend and a list of readings                                            | Air Quality API heatmap, when switched on |
| Local truth         | Enter a reading you trust (a CPCB station, an outdoor monitor); the forecast keeps its hourly shape and takes your level, with the raw model shown beside it | —                                         |
| The air clock       | A 48-hour dial for today and tomorrow, with a table alternative, the cleanest and worst windows and the CPCB-scale estimate                                  | —                                         |
| Per-person routines | Flexible outings move to the best start and mode; each move shows the dose saved for every person on it, as a range, with "Why this?"                        | Calendar event links, Maps station search |
| Indoor plan         | Airing slot, purifier size for the bedroom, run-on-high hours, indoor sources, a carbon-monoxide warning, a DIY box-fan filter                               | YouTube search links                      |
| Swaps and ledgers   | Lower-emission alternatives priced in what you breathe and what you add to the street, weekly, with rupees                                                   | —                                         |
| Community advisory  | Activity windows for a society, school or office, the GRAP stage the forecast implies, group totals, a notice to share                                       | Gmail compose, Calendar template links    |
| Your own words      | Describe the family in English, Hindi or Hinglish; Gemini fills the form and quotes your words for every field                                               | Gemini API                                |
| Explain and Ask     | The plan in plain words; questions answered from the plan; medicine and diagnosis refused                                                                    | Gemini API                                |

## Approach and Logic

The model reads, writes and explains; code decides. Tested engines compute every concentration, dose, gram and rupee
from sourced tables (each row has a source and an A–D grade, rendered on the About page). Impact numbers are ranges,
because the factors behind them are ranges, and each carries its rule, inputs, formula and sources under **Why this?**.
Masks are advised beside the numbers and never counted in the savings. Gemini sees only the plan's own facts, and an
answer containing a number that is not among them (the emergency number 112 is the one safety constant allowed) is
replaced by the offline text. Every AI feature has a labelled offline twin, so the app works with no key and never shows
an error page when the model is busy.

## How the Solution Works

```
form (family, outings, home, optional reading) ─► GET /api/air  (Open-Meteo CAMS, cached per 0.1° cell)
        │                                         └─ fallback: labelled "typical winter day"
        ▼
core engines in the browser: calibrate ─► CPCB-scale estimate ─► windows ─► dose ─► routine planner ─► indoor ─► swaps ─► community
        │
        └─► Explain / Ask / Read-my-family:  the server recomputes the plan, sends only plan facts to Gemini via the gateway,
            validates with zod and the guards, and answers with a provenance badge (Gemini or Offline rules)
```

## Assumptions Made

- Air data are modelled (Copernicus CAMS through Open-Meteo, grid about 45 km), not station readings; the hourly AQI is
  an estimate on the CPCB scale from PM2.5 and PM10 (modelled ozone is left out because CAMS over-reads it in winter).
- Inhalation rates are US EPA values (no Indian table exists); in-vehicle ratios come from Delhi measurements; purifier
  benefit is derated by half against field studies and capped at 80%.
- The GRAP stage shown is the one the forecast implies; CAQM announces the actual stage.
- Cigarette-equivalents are a rough rule (the day's average PM2.5 divided by 22 µg/m³), labelled as such.
- India only: the air and place services refuse positions outside India.

## Problem Statement Alignment

| The brief asks for                                    | Where it lives                                                                                                                                                                                                                              |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A GenAI-powered assistant                             | Three Gemini jobs, each with guards and an offline twin: [`packages/core/src/genai`](packages/core/src/genai), [`apps/server/src/services/ai-services.ts`](apps/server/src/services/ai-services.ts)                                         |
| Families and communities                              | A household of people by age band and condition; a society, school or office advisory: [`schemas/household.ts`](packages/core/src/schemas/household.ts), [`engine/community.ts`](packages/core/src/engine/community.ts)                     |
| Severe winter smog and urban air pollution            | Hourly CAMS forecast, CPCB breakpoints, GRAP, calibration: [`engine/aqi.ts`](packages/core/src/engine/aqi.ts), [`engine/calibrate.ts`](packages/core/src/engine/calibrate.ts)                                                               |
| Low-emission daily routines                           | The routine planner: time shifts and mode swaps, constrained by emissions and extra time: [`engine/routine.ts`](packages/core/src/engine/routine.ts)                                                                                        |
| Indoor air quality hacks                              | Airing slot, purifier sizing, indoor sources, DIY filter: [`engine/indoor.ts`](packages/core/src/engine/indoor.ts), [`engine/room-air.ts`](packages/core/src/engine/room-air.ts)                                                            |
| Sustainable alternatives                              | A swap catalogue with costs and both ledgers: [`domain/home/swaps.ts`](packages/core/src/domain/home/swaps.ts), [`engine/impact/ledger.ts`](packages/core/src/engine/impact/ledger.ts)                                                      |
| Tailored to location and lifestyle                    | Google place suggestions with a map preview, the air map around home, the household, outings, home and budget: [`apps/web/src/components/form`](apps/web/src/components/form), [`apps/web/src/components/map`](apps/web/src/components/map) |
| Clearly explaining the direct impact of their choices | Two ledgers on every choice, with range, formula and source under "Why this?": [`engine/trace.ts`](packages/core/src/engine/trace.ts), [`apps/web/src/components/plan/clock`](apps/web/src/components/plan/clock)                           |

## GenAI Architecture

Read the family, explain the plan and answer questions, through the owner's llm-service gateway to the Gemini API free
tier, with nonce-fenced prompts, PII redaction, schema and guard checks, a daily budget and offline twins. Three
no-billing keys × three models, a direct path to Google when the gateway refuses, and a capped Vertex AI last resort
keep an answer coming. Details and one row per job: [GENAI_ARCHITECTURE.md](GENAI_ARCHITECTURE.md).

## Tech stack

TypeScript 6 (strict), npm workspaces, zod 4; Express 5 and helmet; React 19, Vite and React Router; Vitest, Testing
Library, Playwright and axe; Docker; Traefik. No database, no analytics, no external fonts.

## Quick start (no keys needed)

```bash
npm install && npm run build && npm start      # http://localhost:8080, offline helpers answer
npm run verify                                  # type-check, lint, format, duplicates, tests with coverage, build
```

## For evaluators

Open in this order: [README](README.md) → [ARCHITECTURE.md](ARCHITECTURE.md) →
[GENAI_ARCHITECTURE.md](GENAI_ARCHITECTURE.md) → [SECURITY.md](SECURITY.md) → [TESTING.md](TESTING.md) →
[ACCESSIBILITY.md](ACCESSIBILITY.md) → [EVALUATION_MAPPING.md](EVALUATION_MAPPING.md); the engines are in
[`packages/core/src/engine`](packages/core/src/engine).

## Licence and disclaimer

MIT. Hawa Ghadi gives information, not medical advice: for symptoms see a doctor, and for an emergency call 112. Air
data: Open-Meteo.com (CC BY 4.0) from Copernicus Atmosphere Monitoring Service information.
