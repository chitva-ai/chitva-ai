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
1. **Classify errors.** Spend cap, billing and daily-quota errors are `spend_cap`: no retries, a typed `budget` error, **HTTP 503** with `Retry-After: 3600` and a calm user message. Provider text stays in server logs only. Rate limits (429) and overload (503) remain transient.
2. **Measure.** Every successful call returns and logs `promptTokens`, `outputTokens`, `thinkingTokens` and `totalTokens`. The eval harness reports mean tokens per call next to the quality metrics.
3. **Configure models by environment** (defaults keep current behaviour):

   | Variable | Default | Economy |
   |---|---|---|
   | `CHITVA_AI_SYNTHESIS_MODEL` | `gemini-4-hydrogen` | `gemini-3.1-flash-lite` |
   | `CHITVA_AI_FALLBACK_MODEL` | `gemini-3.1-flash-lite` | (same) |
   | `CHITVA_AI_THINKING` | `low` | `minimal` |
   | `CHITVA_AI_RETRY_PRIMARY` | `true` | `false` |

   Switch to economy only after `npm run eval` against a candidate shows no regression in invariants, tension recall or summary coverage. Record the comparison in `evals/reports/`.
4. **Protect the budget.** Before any paid call, an in-memory limiter enforces per-client per-minute (12), per-client per-day (200) and global per-day (1000, per instance) ceilings. Over the limit, it returns **HTTP 429** with `Retry-After`. Clients are keyed by a salted hash of the IP; IPs are never logged. Override with `CHITVA_AI_RATE_PER_MINUTE`, `CHITVA_AI_RATE_PER_DAY` and `CHITVA_AI_DAILY_BUDGET`.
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
- `spend_cap` detection is pattern-based. Unknown billing wording falls back to `other`, which surfaces as a 502 without retries; still bounded.

## 6. Success measures
- Zero retries on spend-cap errors (`gemini_budget_exhausted` appears once per request).
- Every `synthesis_ok` log line carries token counts, so cost per turn is known within a day of release.
- Economy profile adopted or rejected with an eval report as evidence.
