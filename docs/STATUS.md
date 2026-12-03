# Chitváài Map — Execution Status

Canonical strategic intent: `../goals/build-foundation-with-high-velocity-execution.md` (outside this repo).
Legend: ✅ verified · 🟡 implemented-unverified · ⏳ partial · ☐ planned · ⛔ blocked

## Baseline — what exists (verified 2026-12-02)

| Area | Fact | Evidence |
|---|---|---|
| Prod app | `https://app.chitvaai.com` → Cloud Run `chitva-ai`, region `asia-east1`, project `confident-outcome-0pd8p` | `gcloud run services list`; DNS `app` CNAME `ghs.googlehosted.com` |
| Deploy path | AI Studio "Deploy" → source deploy by `ais-sa@…` onto Google `nodejs22` base image; single revision `chitva-ai-00001-frf` (2026-11-26) | `gcloud run services describe` |
| Runtime | `npm start` → `tsx server.ts` (TS compiled at runtime); 1 vCPU / 3 GiB; minScale 0; concurrency 1000; default compute SA | same |
| Secrets | `GEMINI_API_KEY` is a **plaintext env var** on the service | env var names only inspected |
| AI path | `/api/synthesize` and `/api/synthesize/insights` return 200 with `model: gemini-4-hydrogen` for new and continued (context-bearing) turns | prod curl probes, 2026-12-02 |
| Logs (7d) | 13× 200, 2× 502 on `/api/synthesize`; latencies up to **242 s**; errors never logged | Cloud Logging |
| Deployed code | prod JS bundle matches local build of `810acfc` on all distinctive strings | string diff of `index-BNfgj8vg.js` vs local build |
| Project ownership | `confident-outcome-0pd8p` is an **AI Studio-managed** project in Google's org; end-user deploys and API enablement denied | ADR-0002 |
| Source | GitHub `chitva-ai/chitva-ai`; deployed source tarball already GC'd from `run-sources-*` bucket, so deployed ≡ `810acfc` is **assumed**, not proven | `gcloud storage ls` |
| Local gate | `npm run lint && npm test && npm run build` green | local run |

## Workstreams

| # | Item | Status |
|---|---|---|
| 1 | Recover codebase, deployment, project context | ✅ |
| 2 | Prod baseline (health + both AI endpoints) | ✅ |
| 3 | AI Studio Build chat `invalid argument` | ✅ chat works again; ✅ **root cause confirmed 2026-12-02**: attaching the brand `favicon.svg` to a chat prompt (see below) |
| 3b | Unbounded Gemini latency + silent 502s in prod | ✅ **deployed 2026-12-02** via AI Studio → revision `chitva-ai-00002-wrh` (100% traffic; `00001-frf` kept for rollback). Verified: health 200, synthesis 200, typed 400, JSON logs in Cloud Logging, eval 8/8 OK, p50 3.6 s |
| 3c | Prod runtime compiled TS on every cold start (`tsx`) | ☐ esbuild build in PR #1 **not** shipped via AI Studio (its deploy path runs `npm start`; package.json left unchanged there) |
| 3e | Favicon | ✅ theme-aware SVG declared + served in prod (2.9 KB); 932 KB `favicon.ico` still present in AI Studio but no longer requested by modern browsers |
| 3d | Deployment ownership | ✅ decided: AI Studio stays the release path; ADR-0002 deferred; checklist in `docs/runbooks/release-ai-studio.md` |
| 3f | Synthesis quality (PR #4) | ✅ **live** in `chitva-ai-00005-6h9` (founder-published 2026-12-02 12:07Z). Prod eval: tension/summary/question 100%, 0 violations, diagnostics all 0, p50 4.6 s |
| 4 | Document current architecture | ⏳ this file + ADR-0001 |
| 5 | Highest-value improvements | ⏳ backlog below |
| 6 | GCP target architecture | ☐ |
| 7–10 | Product improvements, CI/CD, observability, OSS foundation | ☐ |

## AI Studio Build chat failure — findings (2026-12-02)

Scope: the production app's Gemini path was healthy throughout. The failure was confined to the AI Studio *Build editor* chat for app `2e1f6522-…` (personal account).

Timeline, from the chat history:
- Earlier turns with `.md`/`.pdf` attachments ran normally (24–43 min agent runs; one ended "request timed out").
- **First failure:** the prompt "Set the logo for both dark and light mode" **with attachment `favicon.svg`** returned `Invalid argument`, *Ran for 0s*.
- Every later turn failed at 0 s with `Invalid argument` (8+ prompts), including after switching models from Gemini 4 Neon to Gemini 4 Carbon and after manual edits to `favicon.ico` files.
- **2026-12-02:** a diagnostic `ping` in the same (continued) chat succeeded (`pong`, 67 s). A new chat succeeded (`pong`, 10 s). We made no change to the AI Studio project before this.

Conclusion:
- ✅ Restored: both new and continued conversations work.
- ✅ **Root cause confirmed (2026-12-02, founder-approved test).** In a new, otherwise-empty chat, attaching the *original* `favicon.svg` (byte-identical to the stored attachment `public/assets/aistudio/favicon_bc0a0744.svg`, with the broken `xmlns="http://w3.org"`) plus a ping → immediate **"Request contains an invalid argument." (ID 7C498749)**. The same ping without the attachment in a new chat → `pong` in 10 s. The attach picker *accepts* `image/svg+xml`, but the model request is rejected at validation.
- Not isolated: whether a *valid* SVG also fails (MIME type) or only this malformed one does. Prevention covers both: attach PNG/JPEG/WebP only.
- Why the original chat recovered later is unknown. AI Studio probably stopped replaying the failed turn's attachment. [assumption]
- (Superseded) Earlier status: unconfirmed. The 0 s failures that persisted across models and began on the SVG-attachment turn point to request validation rejecting a replayed history item, probably the SVG (`image/svg+xml` is not an accepted Gemini image input type). That it now succeeds without any project change suggests AI Studio has since fixed or sanitised this server-side. [assumption]
- The chat's network traffic does not appear in page-level request capture (streaming channel), so the payload could not be inspected.

Prevention (low cost):
- Attach PNG/JPEG/WebP, never SVG or ICO, in AI Studio chats. Commit logos as files instead.
- Start a **new chat per task**: 10 s vs 67 s for the same trivial prompt, and long-history agent runs have hit timeouts.
- Confirmatory test done (above). The throwaway chat stays broken by design; use another chat.

## Deploy log
- 2026-12-02 ~12:07Z: founder republished from AI Studio → `chitva-ai-00005-6h9` (PR #4 + status banner + `chitva.ai.studio` URL). Banner/URL changes are not yet in git; push via AI Studio → GitHub.
  - Drift audit (hash comparison of every file AI Studio had loaded vs git): **only** `index.html`, `packages/core/schema.ts`, `src/App.tsx`, `.env.example` changed, plus new `src/components/FoundationBanner.tsx`. All other `src/components/*`, `src/lib/api.ts` and `src/hooks/useChitvaStore.ts` are byte-identical to `810acfc`. Agent extraction was blocked by the browser extension's query-string filter, so the founder needs to sync these via AI Studio → GitHub.
- 2026-12-02 02:55Z — AI Studio Republish → `chitva-ai-00002-wrh`. Applied PR #1 code files (server.ts, synthesis.ts, log.ts) + PR #3 (favicon.svg, SVG icon link) via the AI Studio editor; every file was hash-verified against the PR branch before saving. The release also includes the founder's earlier manual `favicon.ico` edits in AI Studio. Spend cap step skipped (founder decision pending).
- Incident during rollout (no prod impact): saving `server.ts` before `log.ts` existed crashed the AI Studio *dev* server (`ERR_MODULE_NOT_FOUND`). AI Studio auto-launched its agent; cancelling it restored a snapshot that dropped the two new files, which were then re-created. Lesson: create imported modules *before* saving their importers; never cancel AI Studio auto-fix without re-checking the file tree.
- Rollback: `gcloud run services update-traffic chitva-ai --region asia-east1 --project confident-outcome-0pd8p --to-revisions chitva-ai-00001-frf=100` (needs AI Studio/managed-project permission — untested for end users).

## Backlog (evidence-ranked)

1. Decide ADR-0002 (own project), then deploy PR #1 as a tagged no-traffic revision there. *(needs founder decision)*
2. Move `GEMINI_API_KEY` to Secret Manager; dedicated least-privilege service account. *(needs approval: prod)*
3. Synthesis quality. Eval baseline against prod, 2026-12-02 (`npm run eval`, 8 cases): 100% success, 0 invariant violations, p50 ≈ 4 s, **tension recall 50%, summary coverage 0%, model-provided confidence 0%, every node kind = `concept`, every edge = `relates_to`**. Cause [likely]: the flat schema required only `op`, so the normalizer silently defaulted the missing fields. Fix 🟡 in PR #4: per-op `anyOf` schema with required fields, kind/relation rules in the prompt, and `diagnostics` counters logged per request. *(Needs a dev Gemini key to run the candidate eval.)*
4. Replace runtime `tsx` with a compiled server bundle; right-size memory (3 GiB → 512 MiB) after measuring.
5. CI: GitHub Actions running the lint/test/build gate on PRs.
6. Replace 932 KB JPEG favicon with a real multi-size ICO/SVG from `foundation/assets`.
