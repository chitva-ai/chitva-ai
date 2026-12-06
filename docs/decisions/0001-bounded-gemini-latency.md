# ADR-0001: Bound Gemini synthesis latency and make failures observable

Status: accepted · 2026-12-02 · Implemented in [#1](https://github.com/chitva-ai/chitva-ai/pull/1) and in production since 2 December 2026

## 1. Problem and user impact
Production logs from 2026-11-27 show `/api/synthesize` taking 208 s and 242 s. One request ended in a 502 with no error logged. For a *live* conversation-mapping tool this is a hard failure: a node arriving four minutes after the utterance has no value, and the user has no feedback during the wait. Nobody could diagnose the 502 because the server only returned the error to the client.

## 2. Constraints and assumptions
- Gen AI SDK 3.6.1; `generateContent` accepts `config.abortSignal`. The abort is client-side only, so the server-side generation may still be billed.
- Cloud Run request timeout is 300 s, so the platform does not save us.
- The UI already handles non-2xx responses with an error message.
- [assumption] The 200 s waits were model-side queueing or overload rather than network problems.

## 3. Alternatives considered
| Option | Why not |
|---|---|
| Lower the Cloud Run request timeout | Kills the request without retrying the fallback model and gives no typed error. |
| `httpOptions.timeout` on the client | Works, but it applies to every call. A per-attempt `AbortSignal` lets the primary and fallback models have different budgets. |
| Streaming (`generateContentStream`) | Better perceived latency, but bigger UI change. Revisit together with SSE. |
| Hedged requests (fire primary + fallback in parallel) | Lowest tail latency, but roughly 2× cost on every call. Premature at current traffic. |

## 4. Trade-offs
- A 20 s primary budget may cut off legitimately slow but good answers. We accept this because the product is live: late answers are worthless.
- After a timeout we skip the same-model retry. That gives up one chance of success in exchange for a bounded worst case of about 33 s, down from more than 240 s.

## 5. Chosen approach
A per-attempt timeout ladder: primary 20 s → (primary retry only on 429/503) → fallback flash-lite 12 s. A typed `SynthesisError` maps to 503 (config), 504 (timeout) or 502 (upstream/parse). Logs are single-line JSON with a `severity` field, which Cloud Logging indexes natively.

## 6. Failure modes and operations
- Both models down → 504/502 in about 33 s, with a structured `synthesis_failed` log.
- Logs carry metadata only (route, model, latency, kind, error text from Gemini). Dialogue text is never logged, for privacy.
- Next step: a log-based metric on `jsonPayload.message="synthesis_failed"` plus an alert policy.

## 7. Success measures
- p99 `/api/synthesize` latency < 35 s (Cloud Run request latency metric).
- 100% of 5xx responses have a matching `synthesis_failed` log entry with a `kind`.
- Fallback rate (`gemini_attempt_failed` count / requests) visible and < 10%.

## Notes for readers familiar with AWS
- JSON-to-stdout → Cloud Logging `jsonPayload` is the equivalent of Lambda/ECS JSON logs → CloudWatch Logs Insights. Severity mapping is automatic in GCP; in CloudWatch you parse it yourself.
- Log-based metrics in Cloud Monitoring ≈ CloudWatch metric filters.
- Cloud Run's 300 s request timeout ≈ the ALB idle timeout on ECS/Fargate. In both cases the app must enforce its own downstream deadlines.
