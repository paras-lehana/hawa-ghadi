# Security

Hawa Ghadi handles a family's routines, ages, health conditions and rough place. It is built to see as little as
possible, keep nothing on the server, round the location before it leaves the browser, never let untrusted text steer
the AI, and never show a number the engine did not compute.

## Threat model

| #   | Threat                                                   | Control                                                                                                                                                                                                                                                                                                                             |
| --- | -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Script injection (XSS) via plan text or model output     | React escaping only, no `dangerouslySetInnerHTML`; strict CSP `default-src 'self'; script-src 'self'; style-src 'self'` with **no `unsafe-inline`**, `object-src 'none'`, `frame-ancestors 'none'` ([security-headers.ts](apps/server/src/http/security-headers.ts)); no inline styles (the air clock's geometry is SVG attributes) |
| 2   | Prompt injection in the family description or a question | Per-request nonce fences, look-alike delimiters neutralised ([prompt-boundary.ts](packages/core/src/genai/prompt-boundary.ts)), closed vocabularies, schema-validated output, and code guards on every job: a quote check for the profile reader, a faithfulness check for explanations, an answer guard for Ask                    |
| 3   | Hidden or reordered text ("Trojan Source")               | Control, format and default-ignorable code points, including the bidi isolates U+2066–U+2069, stripped from all user text before parsing, redaction, caching or fencing ([sanitize.ts](packages/core/src/security/sanitize.ts))                                                                                                     |
| 4   | A model-invented number or medical claim shown as fact   | The engines compute every number; the model sees only the plan's own facts and any sentence with a number not in them (other than the emergency number 112 the prompts require) is replaced by the offline text; Ask refuses diagnosis, medicines, dosing and emergencies by rule **before** any forecast read or model call        |
| 5   | Personal data reaching the model provider or logs        | Aadhaar, PAN, phone, email, IFSC, UPI, card and bank-account numbers redacted from typed text before every model call and cache key ([redact.ts](packages/core/src/privacy/redact.ts)); requests, bodies and answers are never logged                                                                                               |
| 6   | A family's location leaking                              | A located position is rounded to one decimal (~11 km) in the browser; the server snaps every coordinate to a 0.1° cell, so Open-Meteo never receives a home; `Permissions-Policy` allows geolocation for this origin only                                                                                                           |
| 7   | Oversized or malformed input                             | `z.strictObject` schemas (unknown keys rejected) with a reasoned bound for every field ([limits.ts](packages/core/src/schemas/limits.ts)); unique ids, no outing across midnight, readings dated today; JSON body 64 kB                                                                                                             |
| 8   | The forecast proxy used as an open relay                 | `/api/air` and `/api/places` refuse positions outside India before any cache or upstream work; one upstream call per cell is shared among concurrent requests; per-client token buckets (120 a minute for the API, 30 for AI routes)                                                                                                |
| 9   | Prompts or keys sent to an unexpected host (SSRF)        | The gateway URL must be exactly `https://llm.lehana.in` or `http://llm-service:8095`, the model upstream the Gemini API endpoint, and the data hosts the two Open-Meteo hosts; anything else is refused by name and, in production, the server refuses to start ([self-test.ts](apps/server/src/self-test.ts))                      |
| 10  | A forged client IP minting fresh rate-limit buckets      | One trusted proxy hop; `CF-Connecting-IP` is used only when the peer is inside Cloudflare's published ranges ([client-key.ts](apps/server/src/http/client-key.ts))                                                                                                                                                                  |
| 11  | Error text leaking input or internals                    | One envelope `{ error: { code, message } }` with fixed copy per code; `internalHint` and stack traces never leave the process; a request id ties logs together                                                                                                                                                                      |
| 12  | Untrusted share links and saved state                    | The share fragment and session storage are size-capped, strictly decoded and validated with the full household schema before use; a bad entry is dropped                                                                                                                                                                            |
| 13  | Secrets in the repo, image or responses                  | Keys only in a server-side environment file (never copied into the image); `/api/health` exposes model names, never keys                                                                                                                                                                                                            |
| 14  | Clickjacking, downgrade, cross-origin leaks              | Two-year HSTS with preload, COOP and CORP `same-origin`, `strict-origin-when-cross-origin`, a Permissions-Policy that turns off camera, microphone, payment and USB; API responses `Cache-Control: no-store`                                                                                                                        |
| 15  | Supply chain                                             | Lockfile and `npm ci`; `npm audit` in CI; Actions pinned to commit SHAs with a read-only token; multi-stage image, production dependencies only, non-root user                                                                                                                                                                      |

## Notes on the hosting layer

The public domain sits behind Cloudflare, which can inject its own web-analytics script into pages. The strict CSP
(`script-src 'self'`) blocks it, so a browser console on that domain may show one blocked-script message from
Cloudflare; the app itself ships no analytics and loads nothing from another origin.

## Data handling

Nothing about a family is stored on the server. The household lives in the browser (session storage and the share link
the family chooses to copy). Air data and place searches are cached by 0.1° cell and by search text, never by person.
Gemini's free tier may use prompts to improve Google products, so text is redacted first and the profile reader is the
only job that sends the family's own words.

## Responsible AI

The model reads, writes and explains; code decides. It never produces a concentration, dose, gram or rupee. Every AI
answer carries a provenance badge (Gemini and model, or "Offline rules" and why). When the model is busy, over its
daily budget or fails a guard, a labelled offline twin answers. The product gives information, not medical advice: it
refuses diagnosis and medicines and points to a doctor, or to 112 in an emergency.

## Reporting a vulnerability

Open a private security advisory on the repository, or email the maintainer listed in the repository profile.
