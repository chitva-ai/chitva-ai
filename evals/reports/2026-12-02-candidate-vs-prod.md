# PR #4 candidate vs prod — paired eval, 2026-12-02 (~03:03–03:07Z)

Same 8 cases (`evals/synthesis.eval.ts`), 2 runs each, same time window, same model (`gemini-4-hydrogen`).
- **Prod**: `https://app.chitvaai.com`, revision 2 (PR #1 code, flat schema). JSON reports `2026-12-02T030313-*` and `T030408-*`.
- **Candidate**: AI Studio dev server running the PR #4 files (hash-verified: synthesis.ts `f66b0ab70ef6e00a`, server.ts `354f3ba21df7c51a`). Cases run in-browser against `/api/synthesize` with the same metric code.

| metric | prod r1 / r2 | candidate r1 / r2 |
|---|---|---|
| success rate | 100% / 100% | 100% / 100% |
| invariant violations | 0 / 0 | 0 / 0 |
| tension recall | 50% / 100% | **100% / 100%** |
| question recall | 100% / 100% | 100% / 100% |
| summary coverage | 0% / 0% | **100% / 100%** |
| model-provided confidence* | 0% / 0% | **87% / 75%** |
| node kinds used | concept | decision, insight, concept, evidence, action |
| server-side defaults applied (diagnostics) | n/a | **0 / 0** |
| latency p50 | 4187 / 5016 ms | 3960 / 4123 ms |

\* Counts 0.85/0.82 as "default" even when model-chosen; diagnostics show `confidenceDefaulted = 0`, so this understates.

Sample candidate outputs:
- tension-db → insight "Postgres as safer, cheaper alternative to Firestore" + EDGE → `contradicts` → n_fs + open question
- supporting-evidence → **evidence** "Cloud Run cold starts under 400ms" + EDGE `supports` → n_cr
- action-item → **action** "Write Firestore vs Postgres ADR (Priya, by Friday)"
- dismissed (Kubernetes) → open question about scaling control; no re-proposal

Verdict: ship. Clear quality gain, no invariant violations, no latency regression.
Status at the time of writing: saved in AI Studio, **not yet published** (publishing requires maintainer approval). It was published later the same day; see the `2026-12-02T121343` report.
