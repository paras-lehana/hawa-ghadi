# Architecture

Hawa Ghadi is one container: an Express 5 API and the built React app on the same origin. The planning engines are a
pure TypeScript package that runs in the browser (instant, works offline) and on the server (to ground AI answers in
the same numbers). Nothing about a family is stored on the server.

```
browser ── GET /api/places?q=  ───────►  Open-Meteo geocoding (cached 24 h): the basic search
   │    ── GET /api/places/suggest|details ─► Google Places API (New): server key, daily cap, 503 → basic search
   │    ── GET /api/air/grid?lat=&lon= ─►  one Open-Meteo call for 49 points around home (cached 30 min)
   │    ── GET /api/air/heatmap/z/x/y ──►  Google Air Quality heatmap tiles (off until switched on)
   │    ── GET /media/* ─────────────────►  the launch video and the reel, read-only
   │    ── GET /api/air?lat=&lon= ────►  Open-Meteo air quality, CAMS forecast (cached per 0.1° cell, 60 min)
   │                                      └─ on failure: the labelled "typical winter day" from core
   │    core engines run in the browser:  household + air series ─► plan (air clock, indoor, swaps, community)
   └── POST /api/ai/{read-profile,explain,ask}
          server recomputes the plan from the cached cell ─► only plan facts go to the model
          ─► llm-service gateway ─► Gemini API (free tier) ─► zod parse ─► guards ─► provenance
          on any failure, budget exhaustion or guard rejection: the labelled offline twin answers
```

## Layers

| Layer         | Package                     | Responsibility                                                                                                                                    | Boundary                                        |
| ------------- | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| Contracts     | `packages/core/src/schemas` | One zod schema per wire shape and input, each limit with its reason                                                                               | Shapes only                                     |
| Domain tables | `packages/core/src/domain`  | Sourced factors (CPCB breakpoints, GRAP, inhalation, in-vehicle ratios, emissions, purifier, indoor sources), each with a source id and grade A–D | Data only                                       |
| Engines       | `packages/core/src/engine`  | Calibration, AQI, windows, dose, routine planning, indoor, emissions, swaps and ledger, GRAP, community, plan assembly, trace                     | Pure: no I/O, clock or randomness               |
| GenAI         | `packages/core/src/genai`   | Prompts, nonce fences, guards (quotes, faithfulness, ask) and offline twins                                                                       | No network                                      |
| Server        | `apps/server`               | Air and place clients, rate limits, security headers, model gateway client, AI jobs, static web                                                   | No rules; core holds them                       |
| Web           | `apps/web`                  | Form, air clock, tabs, share link                                                                                                                 | Display and state; every number comes from core |

Core is one pure package with subpath exports (`/schemas`, `/domain`, `/engine`, `/genai`, `/integrations`). The web
takes its domain logic from the subpaths and small shared helpers (dates, results, errors) from the root; the package
declares no side effects, so the bundler drops everything the web does not use.

## The plan

`buildPlan({ household, air, today })` returns `Result<HouseholdPlan, AppError>`:

1. **series** takes the 48 hours from today 00:00 and fills small gaps;
2. **calibrate** rescales PM2.5 and PM10 to a reading the family trusts (ratio clamped 0.5–4, full strength for 6 hours,
   then a 12-hour half-life) and keeps the raw model value beside it;
3. **aqi** builds a CPCB-scale estimate per hour from PM2.5 and PM10 and per day over 24 hours (modelled ozone is
   excluded: CAMS over-reads it in winter);
4. **windows** finds the cleanest and worst stretches from each day's own data;
5. **exposure** turns concentration, travel mode, age band and activity into a dose range;
6. **routine** moves flexible outings to the best feasible start and mode and records the alternatives it weighed;
7. **indoor** sizes a purifier, picks the airing slot and prices indoor sources;
8. **emissions, swaps, ledger** price every choice in what the family breathes and what it adds to the street;
9. **grap** names the stage the forecast implies for the NCR (CAQM announces the actual stage);
10. **trace** attaches the rule, inputs, formula, sources and grade to every figure, shown under "Why this?".

## Error contract

Core returns values, not exceptions. `AppError { code, message, internalHint? }` has one HTTP status per code
(`HTTP_STATUS_BY_CODE`) and fixed user-safe copy; the wire shape is `{ error: { code, message } }`, and
`internalHint` never leaves the process.

## Efficiency decisions

| Decision                                                                    | Where                                        | Why                                                                                     |
| --------------------------------------------------------------------------- | -------------------------------------------- | --------------------------------------------------------------------------------------- |
| The plan is computed in the browser                                         | `apps/web` + core                            | No round trip per change; works with the forecast cached                                |
| One upstream air call per 0.1° cell per hour, shared by concurrent requests | `apps/server/src/air/air-service.ts`         | The CAMS grid is ~0.4°; every family in a cell sees one series                          |
| Fallback retried after 5 minutes, not pinned                                | same                                         | An outage never serves the typical day for long                                         |
| Answer cache keyed by the redacted input (SHA-256)                          | `apps/server/src/services`                   | Equal facts and language reuse one answer                                               |
| At most 4 model calls at once; only a model call takes a slot               | `services/gated-genai.ts`                    | Cache hits and refusals never queue; the gateway allows 30 calls a minute per container |
| Daily budget per model at 90% of the free-tier requests                     | `services/daily-budget.ts`                   | Quota exhaustion degrades to the offline twin, not an error                             |
| Model failover and a remembered last-good model                             | `services/genai-client.ts`                   | Free models return 503 "high demand" at times                                           |
| Three free keys × three models, a direct path, a capped last resort         | `services/model-routes.ts`                   | One quota, one gateway or one busy model never leaves a family without an answer        |
| Plan, About and their engines load on demand                                | `apps/web/src/App.tsx`                       | The home page paints without the planning engine                                        |
| Subpath exports from core                                                   | `packages/core/package.json`                 | Server-only code never reaches the browser bundle                                       |
| gzip, immutable hashed assets, `no-store` on `/api`                         | `apps/server/src/server.ts`, `static-web.ts` | Fast repeat visits; a family's data is never cached by a shared cache                   |
| One stateless service, no database                                          | `Dockerfile`                                 | Nothing to run or pay for beside one container                                          |
