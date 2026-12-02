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
| 3 | AI Studio Build chat `invalid argument` | ⛔ needs browser access to AI Studio (see below) |
| 3b | Unbounded Gemini latency + silent 502s in prod | 🟡 fixed in PR #1 (tests green); ⛔ cannot deploy: managed project forbids end-user deploys (ADR-0002) |
| 3c | Prod runtime compiled TS on every cold start (`tsx`) | 🟡 server compiled with esbuild in PR #1; runtime bundle (express, genai, dotenv only, 37 MB, no native addons) smoke-tested locally |
| 3d | Deployment ownership | ⛔ ADR-0002 proposed: own `chitva-ai-prod` project (founder decision) |
| 4 | Document current architecture | ⏳ this file + ADR-0001 |
| 5 | Highest-value improvements | ⏳ backlog below |
| 6 | GCP target architecture | ☐ |
| 7–10 | Product improvements, CI/CD, observability, OSS foundation | ☐ |

## AI Studio Build chat failure — diagnosis so far

Scope: production app's Gemini path is **healthy**; the failure is in the AI Studio *Build editor* chat, whose request is only visible in the browser.

Ranked hypotheses (none confirmed):
1. **Unsupported project file sent as context.** `favicon.ico` (root and `public/`) is a 932 KB 1024×1024 **JPEG with an `.ico` extension**; `public/assets/aistudio/` holds chat-uploaded files incl. a PDF. If the Build agent attaches project files by extension-derived MIME type (`image/x-icon`), the Gemini API rejects the request with `400 INVALID_ARGUMENT` — and it would fail on *every* new prompt because the file is part of the project state. [assumption]
2. Conversation history/context exceeds the model limit or contains a malformed turn (e.g. a failed tool call) replayed on every prompt. [assumption]
3. Model/config mismatch in the editor (selected model vs. features). [assumption]

Discriminating test (≈5 min, needs AI Studio session as `prashant.joshi@chitvaai.com`):
1. Open the app in AI Studio → DevTools → Network → send `ping` in chat.
2. Copy the failing request's **response body** (`error.message`) — it usually names the offending field/part.
3. If it names a file/MIME type → delete `favicon.ico` duplicates (replace with a real ICO/SVG) and the PDF in AI Studio, retry. If history-related → start a new chat in the same app and retry.

## Backlog (evidence-ranked)

1. Decide ADR-0002 (own project), then deploy PR #1 as a tagged no-traffic revision there. *(needs founder decision)*
2. Move `GEMINI_API_KEY` to Secret Manager; dedicated least-privilege service account. *(needs approval: prod)*
3. Synthesis quality: prod responses omit `summary`/`confidence` (defaults 0.85/0.82 always) and label an obvious Firestore-vs-Postgres tension `relates_to`. Tighten schema (`required` per op), add a small eval set. *(needs a dev Gemini key)*
4. Replace runtime `tsx` with a compiled server bundle; right-size memory (3 GiB → 512 MiB) after measuring.
5. CI: GitHub Actions running the lint/test/build gate on PRs.
6. Replace 932 KB JPEG favicon with a real multi-size ICO/SVG from `foundation/assets`.
