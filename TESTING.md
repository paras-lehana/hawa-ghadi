# Testing

1052 automated tests at version 0.2.0. Expected values come from the sourced tables the engines read (CPCB
breakpoints, emission factors), from hand-checked points, or from properties that must hold (ranges stay ordered,
weekly totals add up); route tests compare the server's answer with core's own output on the same inputs.

## Layers

| Layer                                        | Tool                                                                        | Where                                                  | Tests                                       | What it proves                                                                                                                                                                           |
| -------------------------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------ | ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Core engines, domain tables, schemas, guards | Vitest                                                                      | `packages/core/src/__tests__`                          | 700                                         | Pure rules: calibration, CPCB index, dose, routine planning, indoor, ledgers, GRAP, community, prompts, guards, refusals, redaction; every table key present and every source registered |
| API                                          | Vitest + supertest on `buildApp` with fake fetch, fake model and fake clock | `apps/server/src/__tests__`                            | 152                                         | Routes, validation, India bounds, caching and midnight rollover, the AI jobs with guards and offline twins, headers, rate limits, client-IP trust                                        |
| Components                                   | Vitest + Testing Library                                                    | `apps/web/src/__tests__`                               | 200                                         | Form validation and focus, dial model, every plan tab, live regions, contrast table                                                                                                      |
| Journeys                                     | Playwright                                                                  | `e2e/journey.spec.ts`, `e2e/personas.spec.ts`          | 12 tests, each at desktop and 390×844 phone | Live typing into the empty form, plan, every tab, "Why this?", Explain with provenance, Ask refusal and proposal, four sample households                                                 |
| Accessibility                                | Playwright + axe                                                            | `e2e/a11y.spec.ts`                                     | 10 scans, each at desktop and 390×844 phone | WCAG 2.2 AA on every route and tab, both themes, desktop and a 390×844 phone                                                                                                             |
| Docs                                         | Vitest                                                                      | `packages/core/src/__tests__/docs-consistency.test.ts` | counted in core                             | Every link and file path in the root documents exists; the counts in this file and CHANGELOG.md agree and add up                                                                         |

## Coverage

Thresholds are enforced in each Vitest config (core 95/95/95/90 lines, statements, functions, branches; server 85/85/85/75;
web per its config). Measured at 0.2.0: core 98.8% statements, 91.6% branches, server 99.3% statements, 94.1% branches, web 96.1% statements, 84.0% branches.

## Running

```bash
npm run verify            # type-check, lint (zero warnings), format, duplicates, tests with coverage, build
npm run dup-check         # jscpd: no copied blocks
npm run e2e               # Playwright; E2E_BASE_URL=https://hawaghadi.lehana.in runs the same suite against the live site
bash scripts/preflight.sh # secrets, private files, banned patterns, casts, absolute paths, duplicates, size, trailers
```

## AI evaluation battery

Offline in CI, live on demand: every number in an explanation exists in the engine output; medicine, diagnosis and emergency
questions are refused in English, Hindi and Hinglish; the profile reader drops a field whose quote is not in the text; a
proposal naming a missing outing is rejected.
