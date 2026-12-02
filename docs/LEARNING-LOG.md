# Engineering Learning Log

One entry per meaningful change. Each entry covers what was built, why, what was rejected, the principle behind it, and an interview-ready explanation.

## 2026-12-02 — Bounded LLM latency with a timeout ladder (ADR-0001)

- **Implemented:** per-attempt `AbortSignal` timeouts on Gemini calls, fallback-model escalation, typed errors mapped to 503/504/502, and structured JSON logs for Cloud Logging.
- **Why:** prod logs showed requests taking 240 s and a 502 that nobody could diagnose.
- **Rejected:** lowering the platform timeout (no fallback path), hedged requests (2× cost), and switching to streaming now (larger change).
- **Principle:** *Every remote call needs a deadline* (Google SRE: deadline propagation, graceful degradation). Also *you can't fix what you can't see*: structured logs are the cheapest form of observability.
- **GCP learned:** Cloud Run indexes stdout JSON with `severity` natively. AI Studio "Deploy" does a source deploy (buildpacks on the `nodejs22` base image) with a plaintext env-var key, which is fine for a prototype and not for production.
- **Interview framing:** "Our LLM endpoint had a 240-second tail. I treated the model as an unreliable dependency. Each attempt gets its own deadline, and a timeout escalates to a cheaper, faster model instead of retrying the slow one. Failures are classified so the client gets a meaningful status, and every failure emits a structured log line, so p99 and fallback rate are measurable. The trade-off: we sometimes drop a slow-but-good answer, which is right for a real-time product."
