# Engineering Learning Log

One entry per meaningful change. Each entry covers what was built, why, what was rejected, the principle behind it, and an interview-ready explanation.

## 2026-12-02 — Bounded LLM latency with a timeout ladder (ADR-0001)

- **Implemented:** per-attempt `AbortSignal` timeouts on Gemini calls, fallback-model escalation, typed errors mapped to 503/504/502, and structured JSON logs for Cloud Logging.
- **Why:** prod logs showed requests taking 240 s and a 502 that nobody could diagnose.
- **Rejected:** lowering the platform timeout (no fallback path), hedged requests (2× cost), and switching to streaming now (larger change).
- **Principle:** *Every remote call needs a deadline* (Google SRE: deadline propagation, graceful degradation). Also *you can't fix what you can't see*: structured logs are the cheapest form of observability.
- **GCP learned:** Cloud Run indexes stdout JSON with `severity` natively. AI Studio "Deploy" does a source deploy (buildpacks on the `nodejs22` base image) with the API key as an environment variable, which is fine for a prototype and not for production.
- **Interview framing:** "Our LLM endpoint had a 240-second tail. I treated the model as an unreliable dependency. Each attempt gets its own deadline, and a timeout escalates to a cheaper, faster model instead of retrying the slow one. Failures are classified so the client gets a meaningful status, and every failure emits a structured log line, so p99 and fallback rate are measurable. The trade-off: we sometimes drop a slow-but-good answer, which is right for a real-time product."

## 2026-12-02 — Debugging an opaque `Invalid argument` in a managed AI tool

- **Did:** rebuilt the failure timeline from the chat history before touching anything. Separated "product AI path" (healthy, proven with prod curl probes) from "editor chat" (broken). Then reproduced with the smallest possible prompt in a continued chat and in a new chat.
- **Learned:** an error at *0 s* means request validation, not model behaviour. Errors that persist across model switches point at replayed *state* (history or attachments), not the prompt. Fixed-cost context is large: a trivial prompt took 67 s with long history vs 10 s in a new chat.
- **Honesty point:** the issue stopped reproducing without our change, so it stayed a labelled hypothesis until a controlled test (same file, new chat, with vs. without attachment) reproduced it. Confirmed 2026-12-02.
- **Also found:** the prod project is AI Studio-*managed* (Google's org). End-user deploys are forbidden, so the editor chat was the *only* delivery path. A broken chat therefore blocked all shipping (ADR-0002).
- **Interview framing:** "First I scoped the blast radius: was the product down, or only the tool? Then I used the timeline to find the first bad event. The 0-second failure told me it was validation, and persistence across models told me it was replayed state. When it stopped reproducing, I documented it as a hypothesis, added cheap prevention, and fixed the deeper problem: the single deploy path."

## 2026-12-02 — Evals before prompt changes; defaults hide model failures

- **Did:** a black-box eval (8 cases, 6 metrics) runnable against any URL. The baseline against prod showed 0% summaries, 0% model confidence, and all nodes `concept`.
- **Insight:** server-side "graceful" defaults (`kind ?? 'concept'`) made schema non-compliance invisible. A schema with only `op` required gives the model permission to omit everything else.
- **Change:** per-op `anyOf` variants with their own `required` lists (Gemini structured output supports `anyOf` + `propertyOrdering`), plus explicit classification rules. Every defaulted field is counted and logged, so quality regressions appear in Cloud Logging.
- **Principle:** measure before optimizing; make silent fallbacks loud. This is the same reasoning as SLO burn alerts: a fallback that hides errors is itself an error budget being spent.
- **Interview framing:** "Before touching the prompt, I wrote an eval and ran it against production. It showed our structured output was technically valid but semantically empty, because our own defaults were masking it. I fixed the schema at the source and added counters so the regression can't hide again."
