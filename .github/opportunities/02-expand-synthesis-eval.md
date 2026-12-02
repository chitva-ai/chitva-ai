# Expand the synthesis eval: more tension and edge cases, multi-run variance

**Suggested labels:** `opportunity`, `ai`, `testing`
**Size:** M  **Good first issue:** no

## Context
`evals/synthesis.eval.ts` is a black-box check against a running server (`EVAL_BASE_URL=... npm run eval`). It has 8 hand-written cases (cold start, two tension cases, open question, supporting evidence, a dismissed title, human-protection, an action item), runs each case exactly once, sequentially, and writes a JSON report to `evals/reports/`.

## Problem
- Tension recall is judged on only two cases, so a single flaky model response swings the metric by 50 points.
- Each case runs once, so there is no measure of run-to-run variance; comparing a candidate to prod can mistake noise for improvement.
- Edge cases are missing, for example: very short or empty-ish turns, non-English text, multi-claim turns, turns that restate an existing node (duplicate pressure), a contradiction against an `ai_verified` node (must not be merged into), long context, and prompt-injection-like text inside a turn.

## Acceptance criteria
- [ ] At least 8 additional cases covering the edge cases above, each with a clear expectation (`expectTension`, `expectQuestion`, `forbiddenTitleWords`, or a new explicit field).
- [ ] A `EVAL_RUNS=N` option (default 1) repeating every case N times, and a report section with per-case pass rate and per-metric mean and min/max across runs.
- [ ] The JSON report records runs, and remains comparable to existing reports (do not break the existing fields, or document the change).
- [ ] Hard invariants (merging into protected nodes, re-proposing dismissed titles) remain hard failures on every run.
- [ ] Runs stay sequential (it targets a shared key) with a documented note on cost and time.
- [ ] `npm run lint` passes. Running the eval needs a Gemini key; if you do not have one, say so in the PR and a maintainer will run it.

## Pointers
- `evals/synthesis.eval.ts`, `evals/reports/2026-12-02-candidate-vs-prod.md` (example comparison)
- `packages/ai/synthesis.ts` (prompt rules and response schema)

## Skills
TypeScript, LLM evaluation basics.
