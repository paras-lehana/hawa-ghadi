# GenAI architecture

The model reads, writes and explains. Code decides. Gemini never produces a concentration, dose, gram or rupee: tested
engines compute them, and the model may only repeat numbers the plan contains.

## The three jobs

| Job              | Endpoint                    | Prompt builder                           | Output schema                                                         | Post-processing                                                                                                                                                                                                                             | Offline twin                                                                                                  |
| ---------------- | --------------------------- | ---------------------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Read the family  | `POST /api/ai/read-profile` | `profilePrompt`                          | `profileDraftSchema` (people, outings, home, a quote for every field) | `guardProfileDraft` keeps a field only when its quote is in the family's own text; times and numbers are re-read by code; the web applies the draft only on **Apply**                                                                       | `readProfileOffline`: numbers, kinship, times, fuels and habits from a Hindi, English and Hinglish word table |
| Explain the plan | `POST /api/ai/explain`      | `explainPrompt` (plan facts for one day) | `paragraphs` (≤ 5 short paragraphs)                                   | `isExplainFaithful`: every number in the text must be in the plan facts, else the offline text is used and the rejection is logged                                                                                                          | `explainOffline`: template sentences from the same facts, in English or Hindi                                 |
| Ask              | `POST /api/ai/ask`          | `askPrompt`                              | `askResponseSchema` (answer, refusal or a one-routine proposal)       | `classifyQuestion` refuses diagnosis, medicines, dosing and emergencies by rule **before** any forecast read or model call; `guardAskAnswer` checks the answer; a proposal changes one outing's start or mode and applies only on **Apply** | `askOffline`: a keyword router over plan facts                                                                |

## Pipeline for every job

```
request ─► zod .strict() ─► Unicode sanitiser ─► PII redaction ─► answer cache (SHA-256 of the redacted input)
        ─► prompt with nonce-fenced untrusted text, closed vocabularies, "facts only if stated"
        ─► llm-service /byok  (provider "custom", Gemini OpenAI-compatible endpoint, schema in the prompt, json_mode)
             · gateway refuses or is down ─► the same call straight to Google's endpoint with the same key
             · every free route failed    ─► llm-service /smk last resort (Gemini Flash-Lite on Vertex AI)
        ─► strip fences ─► zod parse ─► second parse with blank strings dropped ─► job guard
        ─► provenance { mode: gemini | offline, models, seconds, reason? } ─► UI badge
on any failure ─► the offline twin, same output shape, badge "Offline rules" and the reason
```

## Grounding

`explain` and `ask` recompute the plan on the server from the same cached forecast cell the browser used and show the
model only `planFacts(plan, day)`: the numbers and sentences it may use. The browser never sends a plan for the model to
trust. A test compares the server's plan with a direct engine call.

## Transport and resilience

| Concern           | Decision                                                                                                                           |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Model             | `gemini-3.5-flash-lite`, failing over to `gemini-3.1-flash-lite` and `gemini-flash-lite-latest`; the last good model is remembered |
| Gateway           | llm-service `/byok` with `provider: "custom"` and the Gemini API free tier (a key from a project with no billing account)          |
| Keys              | This app's own no-billing key first, then backup keys from other no-billing projects: every model on every key is its own route    |
| Direct path       | When the gateway itself refuses (401/403/404/422/429/5xx except 502) or is unreachable, the same call goes straight to Google      |
| Last resort       | After every free route in a round: the gateway's `/smk` endpoint, Gemini Flash-Lite on Vertex AI (trial credit, 200 a day each)    |
| Cost              | ₹0 on the free routes: daily budget per route at 90% of the free requests; the last resort spends only capped trial credit         |
| Concurrency       | At most 4 model calls at once; up to 24 more wait 10 s for a slot, and only past that does the offline twin answer                 |
| Timeouts          | 25 s per attempt, two attempts' time per request across its rounds; client disconnects cancel the upstream call                    |
| 503 "high demand" | Retried on the next model; when every model was busy, up to two more rounds after 1.5 s and 3 s pauses, then offline               |
| Guard refusal     | One more try (in the time left of the request's 75 s) with a reminder of what the checks need, then the offline twin               |

## Safety

- Untrusted text sits inside per-request nonce delimiters; look-alike delimiters are neutralised.
- PII (Aadhaar, PAN, phone, email, IFSC, UPI, card, bank account) is redacted before any model call and cache key.
- The free tier may use prompts to improve Google products, so only the profile reader sends the family's own words.
- Medical boundary: information, not advice. Diagnosis and medicines are refused; a doctor, or 112, is named instead.

## Evaluation

An offline battery runs in CI: every number in an explanation must exist in the engine output (faithfulness; the
emergency number 112 is the one allowed constant), refusals must fire for diagnosis and medicine questions, and the
profile reader must drop a field whose quote is not in the text.
