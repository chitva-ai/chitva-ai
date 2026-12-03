# Runbook: release through AI Studio (current, deliberate path)

Decision 2026-12-02: production stays in the AI Studio-managed project and **AI Studio is the release tool**. ADR-0002 (owned project + CI deploys) is deferred, not rejected.

> `<prod-project>` = the AI Studio-managed project ID, kept in the maintainers' private notes.

## Release checklist
1. **Change in git first.** Branch → PR → CI green (`npm run lint && npm test && npm run build`).
2. **Apply to AI Studio** (Code view). For agents: `window.monaco.editor.getModels()`. Patch the model and compare the SHA-256 against the PR branch file before saving.
   - Create new modules **before** saving files that import them. A missing import crashes the dev server, and AI Studio then auto-starts its agent ("The dev server didn't start"). **Cancelling that agent restores an older snapshot and can drop new files.** Re-check the file tree afterwards.
   - `package.json` start/build scripts: AI Studio deploys run `npm start`. Don't switch to the compiled `build/server.mjs` path there without testing a publish.
3. **Test on the dev server.** Open the preview's dev-server URL in its own tab and hit `/api/health`. Run the eval cases from that origin (method: `evals/reports/2026-12-02-candidate-vs-prod.md`). Ship only if there are 0 invariant violations and no metric regresses.
4. **Publish.** Publish → Republish → (spend cap) → Continue with free URL → Publish your app. This shifts **100% of traffic immediately**; there is no staged rollout.
5. **Verify production** within 10 minutes:
   - `gcloud run revisions list --service chitva-ai --region asia-east1 --project <prod-project>`: the new revision is at 100%.
   - `curl https://app.chitvaai.com/api/health` and `https://chitva.ai.studio/api/health` both return 200.
   - `EVAL_BASE_URL=https://app.chitvaai.com npm run eval` shows no regression against the last report.
   - Cloud Logging `jsonPayload.message="synthesis_ok"`: `kindDefaulted`/`summaryMissing` should stay at 0.
6. **Sync back to git.** Changes made directly in AI Studio (e.g. the 2026-12-02 status banner and URL change) are not in the repo until you push them with AI Studio → GitHub. Do that after every release so git stays the source of truth.

## Rollback
AI Studio → Versions → restore the previous version → Republish. Previous Cloud Run revisions are retained (`chitva-ai-0000N-*`). End-user `update-traffic` on the managed project is **untested** and may be denied like deploys.

## Known limits of this path
- No staged rollout, no automated deploy, no CI-triggered release.
- Secrets are configured through AI Studio rather than Secret Manager.
- Default compute service account.

Revisit ADR-0002 when one of these starts to hurt.
