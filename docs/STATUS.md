# Chitváài Map — Execution Status

Canonical strategic intent: `../goals/build-foundation-with-high-velocity-execution.md` (outside this repo).
Legend: ✅ verified · 🟡 implemented-unverified · ⏳ partial · ☐ planned · ⛔ blocked

## Baseline — what exists (verified 2026-12-02)

| Area | Fact | Evidence |
|---|---|---|
| Prod app | `https://app.chitvaai.com` → Cloud Run `chitva-ai`, region `asia-east1`, project `<prod-project>` | `gcloud run services list`; DNS `app` CNAME `ghs.googlehosted.com` |
| Deploy path | AI Studio "Deploy" → source deploy by `<ai-studio-service-account>` onto Google `nodejs22` base image; single revision `chitva-ai-00001-frf` (2026-11-26) | `gcloud run services describe` |
| Runtime | `npm start` → `tsx server.ts` (TS compiled at runtime); 1 vCPU / 3 GiB; minScale 0; concurrency 1000; default compute SA | same |
| Secrets | `GEMINI_API_KEY` is a **plaintext env var** on the service | env var names only inspected |
| AI path | `/api/synthesize` and `/api/synthesize/insights` return 200 with `model: gemini-4-hydrogen` for new and continued (context-bearing) turns | prod curl probes, 2026-12-02 |
| Logs (7d) | 13× 200, 2× 502 on `/api/synthesize`; latencies up to **242 s**; errors never logged | Cloud Logging |
| Deployed code | prod JS bundle matches local build of `810acfc` on all distinctive strings | string diff of `index-BNfgj8vg.js` vs local build |
| Project ownership | `<prod-project>` is an **AI Studio-managed** project in Google's org; end-user deploys and API enablement denied | ADR-0002 |
| Source | GitHub `chitva-ai/chitva-ai`; deployed source tarball already GC'd from `run-sources-*` bucket, so deployed ≡ `810acfc` is **assumed**, not proven | `gcloud storage ls` |
| Local gate | `npm run lint && npm test && npm run build` green | local run |

## Workstreams

| # | Item | Status |
|---|---|---|
| 1 | Recover codebase, deployment, project context | ✅ |
| 2 | Prod baseline (health + both AI endpoints) | ✅ |
| 3 | AI Studio Build chat `invalid argument` | ✅ chat works again (new + continued conversations, 2026-12-02); root cause **not confirmed** (see below) |
| 3b | Unbounded Gemini latency + silent 502s in prod | 🟡 fixed in PR #1 (tests green); ⛔ cannot deploy: managed project forbids end-user deploys (ADR-0002) |
| 3c | Prod runtime compiled TS on every cold start (`tsx`) | 🟡 server compiled with esbuild in PR #1; runtime bundle (express, genai, dotenv only, 37 MB, no native addons) smoke-tested locally |
| 3d | Deployment ownership | ⛔ ADR-0002 proposed: own `chitva-ai-prod` project (founder decision) |
| 4 | Document current architecture | ⏳ this file + ADR-0001 |
| 5 | Highest-value improvements | ⏳ backlog below |
| 6 | GCP target architecture | ☐ |
| 7–10 | Product improvements, CI/CD, observability, OSS foundation | ☐ |

## AI Studio Build chat failure — findings (2026-12-02)

Scope: the production app's Gemini path was healthy throughout. The failure was confined to the AI Studio *Build editor* chat for app `<app-id>-…` (personal account).

Timeline, from the chat history:
- Earlier turns with `.md`/`.pdf` attachments ran normally (24–43 min agent runs; one ended "request timed out").
- **First failure:** the prompt "Set the logo for both dark and light mode" **with attachment `favicon.svg`** returned `Invalid argument`, *Ran for 0s*.
- Every later turn failed at 0 s with `Invalid argument` (8+ prompts), including after switching models from Gemini 4 Neon to Gemini 4 Carbon and after manual edits to `favicon.ico` files.
- **2026-12-02:** a diagnostic `ping` in the same (continued) chat succeeded (`pong`, 67 s). A new chat succeeded (`pong`, 10 s). We made no change to the AI Studio project before this.

Conclusion:
- ✅ Restored: both new and continued conversations work.
- 🟡 Root cause unconfirmed. The 0 s failures that persisted across models and began on the SVG-attachment turn point to request validation rejecting a replayed history item, probably the SVG (`image/svg+xml` is not an accepted Gemini image input type). That it now succeeds without any project change suggests AI Studio has since fixed or sanitised this server-side. [assumption]
- The chat's network traffic does not appear in page-level request capture (streaming channel), so the payload could not be inspected.

Prevention (low cost):
- Attach PNG/JPEG/WebP, never SVG or ICO, in AI Studio chats. Commit logos as files instead.
- Start a **new chat per task**: 10 s vs 67 s for the same trivial prompt, and long-history agent runs have hit timeouts.
- Optional confirmatory test: attach the SVG in a throwaway new chat; a 0 s `Invalid argument` would confirm the hypothesis.

## Backlog (evidence-ranked)

1. Decide ADR-0002 (own project), then deploy PR #1 as a tagged no-traffic revision there. *(needs founder decision)*
2. Move `GEMINI_API_KEY` to Secret Manager; dedicated least-privilege service account. *(needs approval: prod)*
3. Synthesis quality. Eval baseline against prod, 2026-12-02 (`npm run eval`, 8 cases): 100% success, 0 invariant violations, p50 ≈ 4 s, **tension recall 50%, summary coverage 0%, model-provided confidence 0%, every node kind = `concept`, every edge = `relates_to`**. Cause [likely]: the flat schema required only `op`, so the normalizer silently defaulted the missing fields. Fix 🟡 in PR #4: per-op `anyOf` schema with required fields, kind/relation rules in the prompt, and `diagnostics` counters logged per request. *(Needs a dev Gemini key to run the candidate eval.)*
4. Replace runtime `tsx` with a compiled server bundle; right-size memory (3 GiB → 512 MiB) after measuring.
5. CI: GitHub Actions running the lint/test/build gate on PRs.
6. Replace 932 KB JPEG favicon with a real multi-size ICO/SVG from `foundation/assets`.
