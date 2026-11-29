# Evaluation mapping

Where each evaluation area is delivered, with a path for every claim.

## 1. Code Quality

- A pure, deterministic engine package (no I/O, clock or randomness; today and nonces are parameters) →
  [`packages/core/src`](packages/core/src)
- Errors as values with a closed taxonomy mapped to HTTP statuses in one table →
  [`result.ts`](packages/core/src/result.ts), [`errors.ts`](packages/core/src/errors.ts)
- One zod schema per contract, shared by server validation, the web API client and AI-output validation →
  [`schemas`](packages/core/src/schemas), [`lib/api.ts`](apps/web/src/lib/api.ts)
- Tables keyed by closed unions, so a missing case is a compile error: travel modes, age bands, habits, categories →
  [`domain`](packages/core/src/domain), [`lib/plan/words.ts`](apps/web/src/lib/plan/words.ts)
- Every number carries a trace (rule, inputs, formula, sources, grade); plan items reference trace ids →
  [`engine/trace.ts`](packages/core/src/engine/trace.ts)
- Every domain fact cites a registered source by id and grade →
  [`domain/sources.ts`](packages/core/src/domain/sources.ts)
- Dependency injection: `buildApp(config, deps)`; `config.ts` is the only environment reader →
  [`server.ts`](apps/server/src/server.ts), [`config.ts`](apps/server/src/config.ts)
- Strict TypeScript (`noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `verbatimModuleSyntax`) →
  [`tsconfig.base.json`](tsconfig.base.json)
- Repo-wide ESLint (typescript-eslint strict, jsx-a11y strict, react-hooks) with limits on file size, depth, parameters
  and complexity, zero warnings → [`eslint.config.js`](eslint.config.js)
- No copy-pasted code (jscpd threshold 0), no constant or helper defined twice, no banned patterns or casts, size budget
  → `npm run dup-check`, [`scripts/preflight.sh`](scripts/preflight.sh), [`CONTRIBUTING.md`](CONTRIBUTING.md)
- Every file opens with its responsibility and boundary; files stay under 250 lines and components under 150.

## 2. Problem Statement Alignment

- Each phrase of the brief maps to a feature and a file →
  [README: Problem Statement Alignment](README.md#problem-statement-alignment)
- Decisions from the family's own context, explained: calibration to a trusted reading, a per-person routine planner
  with the dose saved on every move, two ledgers with ranges and "Why this?" →
  [`engine/calibrate.ts`](packages/core/src/engine/calibrate.ts),
  [`engine/routine.ts`](packages/core/src/engine/routine.ts), [`engine/trace.ts`](packages/core/src/engine/trace.ts)
- Communities: a society, school or office advisory with the GRAP stage and group totals →
  [`engine/community.ts`](packages/core/src/engine/community.ts),
  [`components/plan/community`](apps/web/src/components/plan/community)
- Four sample households drive the README, the personas test and the demo →
  [`domain/samples.ts`](packages/core/src/domain/samples.ts), [`e2e/personas.spec.ts`](e2e/personas.spec.ts)
- A stated boundary: information, not medical advice; estimates with ranges; the GRAP stage is implied, not announced →
  [`domain/copy.ts`](packages/core/src/domain/copy.ts), [`genai`](packages/core/src/genai)

## 3. Security

- Strict CSP without `unsafe-inline`, cross-origin isolation, HSTS with preload, a narrow Permissions-Policy →
  [`security-headers.ts`](apps/server/src/http/security-headers.ts)
- Strict input schemas with reasoned limits; unique ids; no outing across midnight →
  [`limits.ts`](packages/core/src/schemas/limits.ts), [`household.ts`](packages/core/src/schemas/household.ts)
- Prompt-injection controls: nonce fences, Unicode sanitising including bidi isolates, schema and guard checks →
  [`prompt-boundary.ts`](packages/core/src/genai/prompt-boundary.ts),
  [`sanitize.ts`](packages/core/src/security/sanitize.ts)
- PII redaction before any model call or cache key → [`redact.ts`](packages/core/src/privacy/redact.ts)
- Location privacy: rounded in the browser, snapped to a 0.1° cell on the server, India-only proxy →
  [`air-service.ts`](apps/server/src/air/air-service.ts)
- Per-client rate limits, Cloudflare-aware client key, allow-listed upstream hosts, fail-closed startup self-test →
  [`rate-limit.ts`](apps/server/src/middleware/rate-limit.ts), [`client-key.ts`](apps/server/src/http/client-key.ts),
  [`self-test.ts`](apps/server/src/self-test.ts)
- Threat table → [SECURITY.md](SECURITY.md)

## 4. Efficiency

- Plan computed in the browser; one upstream air call per cell per hour shared by concurrent requests; answer cache;
  concurrency gate; daily budget; model failover; lazy routes; subpath exports →
  [ARCHITECTURE.md: Efficiency decisions](ARCHITECTURE.md#efficiency-decisions)
- One stateless service with no database: the [`Dockerfile`](Dockerfile) builds a single non-root image that serves
  both the API and the web app.

## 5. Testing

- Layers, counts and coverage → [TESTING.md](TESTING.md)
- Journeys and personas against the live URL → [`e2e`](e2e)
- AI evaluation battery (faithfulness, refusals, quote guard) →
  [`packages/core/src/__tests__`](packages/core/src/__tests__)

## 6. Accessibility

- Decisions, the 45-pair contrast table and tests → [ACCESSIBILITY.md](ACCESSIBILITY.md)
- axe on every route and tab, both themes, desktop and phone → [`e2e/a11y.spec.ts`](e2e/a11y.spec.ts)
- Tokens measured on every test run →
  [`tokens-contrast.test.ts`](apps/web/src/__tests__/styles/tokens-contrast.test.ts)

## Google services

Gemini API (free tier) through the owner's gateway, Places API (New) for place suggestions and the Air Quality API
heatmap (both server-side with daily caps; the heatmap is off until switched on), Calendar template links, Maps URLs,
Gmail compose links, YouTube search links, self-hosted Google Fonts. The catalog is served at `/api/google/services` and rendered on the About page →
[`service-catalog.ts`](packages/core/src/google/service-catalog.ts)
