# ADR-0003: AI cost controls (spend-cap handling, model configuration, request limits)

Status: accepted · 2026-12-03

## 1. Problem and user impact
On 2026-12-03 production AI synthesis started failing with the provider's *"exceeded its monthly spending cap"* error. Three weaknesses made it worse than it had to be:

- **Retry amplification.** The pipeline treated `429 / RESOURCE_EXHAUSTED` as transient, so a capped project triggered three calls per user request (primary, primary retry, fallback), all doomed.
- **Leaked provider text.** Users saw a raw 502 containing billing-console URLs.
- **No cost visibility.** Token usage was not recorded, so we could not tell whether volume, prompt size or model choice drove spend. Logs showed only about 35 production calls in two days, all on the premium model with thinking enabled.

## 2. Constraints
- Production is released through AI Studio (ADR-0002 deferred). Behaviour must be tunable without code changes, through environment variables.
- Free-tier Gemini usage may be used to improve Google products and may be read by human reviewers. That is incompatible with mapping people's private conversations, so the free tier is limited to development and evaluation on synthetic data.
- No new runtime dependencies.

## 3. Decision
1. **Classify errors.** Spend cap, billing and daily-quota errors are `spend_cap`: no retries, a typed `budget` error, **HTTP 503** with `Retry-After: 3600` and a calm user message. Provider text stays in server logs only. Structured details decide before message text: an explicit spend-cap or billing-disabled message, or a `QuotaFailure` whose `quotaId` is per-day, is terminal; a per-minute or per-second `quotaId`, a bare 429 and overload (503) stay transient. Gemini's generic "exceeded your current quota … check your plan and billing details" preamble also appears on per-minute free-tier limits, so on its own it is not treated as a billing block (failed calls are not billed, so a retry costs latency, not money).
2. **Measure.** Every successful call returns and logs `promptTokens`, `outputTokens`, `thinkingTokens` and `totalTokens`. The eval harness reports mean tokens per call next to the quality metrics.
3. **Configure models by environment** (defaults keep current behaviour):

   | Variable | Default | Economy |
   |---|---|---|
   | `CHITVA_AI_SYNTHESIS_MODEL` | `gemini-4-hydrogen` | `gemini-3.1-flash-lite` |
   | `CHITVA_AI_FALLBACK_MODEL` | `gemini-3.1-flash-lite` | (same) |
   | `CHITVA_AI_THINKING` | `low` | `minimal` |
   | `CHITVA_AI_RETRY_PRIMARY` | `true` | `false` |

   Switch to economy only after `npm run eval` against a candidate shows no regression in invariants, tension recall or summary coverage. Record the comparison in `evals/reports/`.
4. **Protect the budget.** An in-memory limiter admits each request against per-client per-minute (12) and per-client per-day (200) limits. The global per-day ceiling (1000 per instance) counts **Gemini calls, not requests**: every provider call (primary, retry, fallback) reserves a slot just before it is sent, so a first-attempt success spends one slot and a request can never exceed the ceiling through retries. Over any limit, it returns **HTTP 429** with `Retry-After`; values below 1 in the environment fall back to the defaults. Clients are keyed by a salted hash of the IP; IPs are never logged. Override with `CHITVA_AI_RATE_PER_MINUTE`, `CHITVA_AI_RATE_PER_DAY` and `CHITVA_AI_DAILY_BUDGET`.
5. **Shrink the request.** The graph context is sent as compact JSON instead of pretty-printed.

## 4. Alternatives considered
| Option | Why not (now) |
|---|---|
| Free tier in production | Data-use terms conflict with user privacy |
| Switch the default to Flash-Lite immediately | No eval evidence yet; quality regressions would be invisible |
| Shared limiter (Firestore/Redis) | Extra infrastructure; per-instance limits already bound spend. Revisit when traffic grows |
| `express-rate-limit` dependency | A ~100-line limiter is enough and stays testable with an injected clock |

## 5. Failure modes
- With several Cloud Run instances, the effective ceilings scale with the instance count. They are approximate by design.
- Users behind one NAT share a per-client limit. The defaults are generous for human typing speed.
- `spend_cap` detection uses structured quota IDs and HTTP status first, then a short list of billing phrases. Unknown billing wording falls back to `transient` (if 429) or `other` (502 without retries); both are bounded by the per-call budget.

## 6. Success measures
- Zero retries on spend-cap errors (`gemini_budget_exhausted` appears once per request).
- Every `synthesis_ok` log line carries token counts, so cost per turn is known within a day of release.
- Economy profile adopted or rejected with an eval report as evidence.
