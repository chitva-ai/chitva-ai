# Runbook: release through Google AI Studio (current path)

Production (`app.chitvaai.com`) runs in a Google AI Studio-managed project, and AI Studio is the release tool. Moving to an owned project with CI-driven releases is designed but deferred ([ADR-0002](../decisions/0002-own-the-gcp-project.md), [future runbook](./deploy.md)). Releases are made by maintainers; contributors only need the first step.

## Release checklist

1. **Change in git first.** Every change lands on `main` through a pull request with a green CI gate (`npm run check`). Git is the source of truth.
2. **Pull `main` into AI Studio.**
   - Before pulling, make sure the AI Studio project has no changes that are missing from `main`. Sync them back to git first (step 6), because a pull could overwrite them or conflict with them.
   - Pull `main` through AI Studio's GitHub connection. A pull brings in every changed file at once, so new modules arrive together with the files that import them.
   - Confirm the project matches `main`. Compare the SHA-256 hashes (`shasum -a 256 <file>`) of a few changed files with the same files on `main`. When its development server stops, AI Studio may start an automatic repair that restores an older snapshot, so re-check the file tree after any automatic repair.
   - If a pull isn't possible, copy the changed files from `main` instead. Save new modules before the files that import them: a missing import stops the development server and can trigger that repair.
   - AI Studio deploys run `npm start`. Do not change the start or build scripts there without testing a publish.
3. **Test before publishing.** Check `/api/health` on the AI Studio development server and run the synthesis eval cases against it. Ship only with 0 invariant violations and no regression against the last report in [`evals/reports/`](../../evals/reports/).
4. **Publish.** Publishing shifts 100% of traffic to the new revision immediately; there is no staged rollout.
5. **Verify production** within 10 minutes:
   - `curl https://app.chitvaai.com/api/health` returns 200.
   - `EVAL_BASE_URL=https://app.chitvaai.com npm run eval` shows no regression against the last report.
   - Structured logs show `synthesis_ok` entries and no new `synthesis_failed` pattern.
6. **Sync back to git.** If anything was changed directly in AI Studio, push it back to the repository through a pull request so `main` and production stay identical.

## Rollback

In AI Studio, restore the previous version and publish again. Previous Cloud Run revisions are retained.

## Known limits of this path

- No staged rollout, no automated deploy, no CI-triggered release.
- Secrets are configured through AI Studio rather than a secret manager.
- The runtime uses the platform's default service account.

Revisit ADR-0002 when one of these starts to hurt.

## Tips

- Attach images to AI Studio chats as PNG, JPEG or WebP. An SVG attachment caused every later request in that chat to fail with "invalid argument"; commit logos as files instead.
- Start a new AI Studio chat for each task. Long histories make even trivial requests slow and have caused time-outs.
