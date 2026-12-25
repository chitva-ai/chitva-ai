# Runbook: website continuous deployment (Firebase Hosting)

The website (`site/`, https://chitvaai.com · https://chitva-ai.web.app) deploys automatically from GitHub Actions: `.github/workflows/deploy-site.yml`.

| Event | What happens |
|---|---|
| Push to `main` touching `site/`, `packages/ui/`, `packages/analytics/`, `docs/MANIFESTO.md`, `docs/rfcs/`, `firebase.json`, `.firebaserc` or the workflow | Install, `astro check`, tests, build, performance budget, deploy to the **live** channel, smoke-test `/`, `/manifesto`, `/occe`, `/contribute`, `/robots.txt` and the 404 page, and check that `/manifesto` is served `no-cache` (a sample of the extension-less header rule) |
| Pull request from this repository (same paths) | Same build, then a **preview channel** `pr-<number>` that expires after 7 days; the URL is posted as a PR comment and updated on each push, then `/manifesto` on the preview is checked for `no-cache` |
| Pull request from a fork | Build and check only (forks get no deploy credentials) |
| Manual | Actions → *Deploy website* → Run workflow |

## Authentication (keyless)

GitHub's OIDC token is exchanged through Workload Identity Federation for short-lived credentials of a deploy-only service account. **No service-account key exists or is stored in GitHub.**

- Workload identity pool `github`, provider `github-oidc`, restricted to the repository `chitva-ai/chitva-ai`.
- Service account `github-hosting-deployer@chitva-ai.iam.gserviceaccount.com` with only `roles/firebasehosting.admin` and `roles/serviceusage.serviceUsageConsumer`.
- Repository variables (not secrets): `FIREBASE_PROJECT_ID`, `FIREBASE_WIF_PROVIDER`, `FIREBASE_DEPLOY_SA`. Unless **all three** are set, the workflow builds but skips deploying.

## Job isolation (supply chain)

The workflow has two jobs, so third-party code never runs where the OIDC token can be requested:

| Job | `id-token` | Runs |
|---|---|---|
| `build` | no | `npm ci`, `astro check`, tests, build, performance budget (`npm run budget`); uploads `site/dist` as an artifact (kept 1 day) |
| `preview` / `live` | yes | Downloads `site/dist`, checks out only `firebase.json` and `.firebaserc`, installs the **pinned** Firebase CLI (`FIREBASE_TOOLS_VERSION`) with `--ignore-scripts`, then authenticates and deploys |

**Accepted residual risk:** the Firebase CLI and its dependencies still run next to the token. It is pinned to an exact version and installed without lifecycle scripts. Upgrade it deliberately, in its own pull request.

## Concurrency

All live deploys (pushes to `main` and manual runs on any ref) share one concurrency group, `deploy-site-live`, so two live deploys never run at the same time. GitHub keeps **at most one pending run** per group: if a run is waiting and a newer one arrives, the waiting run is **cancelled** (for example, a manual redeploy queued behind a running deploy is replaced by a later push). **After any manual redeploy, confirm that the run completed** (`gh run watch <id>` shows success) rather than assuming it ran. Previews use one group per pull request (`deploy-site-pr-<n>`), and a new push cancels the PR's older preview run.

## Roll back

1. **Pause the workflow** so no new deploy can start during the rollback (running runs are not affected):

   ```sh
   R=chitva-ai/chitva-ai   # every gh command below names the repository explicitly
   gh workflow disable deploy-site.yml -R $R
   ```

2. **Stop live deploys already started.** A deploy that is still uploading publishes after a console rollback and replaces it. Cancel every running or queued live run, and wait until none remain:

   ```sh
   for s in in_progress queued; do
     gh run list -R $R --workflow deploy-site.yml --event push --status $s --json databaseId --jq '.[].databaseId'
     gh run list -R $R --workflow deploy-site.yml --event workflow_dispatch --status $s --json databaseId --jq '.[].databaseId'
   done | xargs -r -n1 gh run cancel -R $R
   gh run list -R $R --workflow deploy-site.yml --limit 5   # confirm nothing is in progress or queued
   ```

3. Firebase console → Hosting → Release history → pick the previous release → **Rollback**.
4. **Fix `main`:** merge a revert of the bad commit. While the workflow is paused, this does not deploy.
5. **Resume and redeploy the corrected `main`,** then confirm that the run completed:

   ```sh
   gh workflow enable deploy-site.yml -R $R
   sha=$(gh api repos/$R/commits/main --jq .sha)   # the corrected main, from the same repository
   gh workflow run deploy-site.yml -R $R --ref main
   sleep 5   # let the run register; re-run the next line if it prints nothing
   id=$(gh run list -R $R --workflow deploy-site.yml --event workflow_dispatch --branch main --commit "$sha" \
          --limit 1 --json databaseId --jq '.[0].databaseId')
   gh run watch "$id" -R $R --exit-status   # must end in success for this exact commit
   gh run view "$id" -R $R --json jobs --jq '.jobs[] | select(.name == "live") | .conclusion'
   # must print "success": a skipped live job (missing repository variable) also lets the run succeed
   ```

## Revoke access

1. **Pause deploys, always** (even if nothing needs rolling back): do Roll back steps 1–2, which pause the workflow and stop running live deploys. The workflow stays paused until step 5.
2. **Contain immediately:** disable the deploy service account. It can no longer authenticate, and Google rejects the access tokens already issued to it:

   ```sh
   gcloud iam service-accounts disable github-hosting-deployer@chitva-ai.iam.gserviceaccount.com --project chitva-ai
   ```

3. Check Hosting → Release history for releases you don't recognise, and roll them back **in the console** (Roll back step 3).
4. **Stop future token exchanges:** remove the `roles/iam.workloadIdentityUser` binding on the service account, or disable the `github-oidc` provider.
5. **Wait before re-enabling.** Re-enabling the account makes any unexpired tokens valid again. Wait at least **one hour** after disabling (the maximum lifetime of the tokens this workflow obtains). Fix the cause and make sure `main` holds only trusted commits (revert if needed, Roll back step 4). Then run `gcloud iam service-accounts enable …`, restore step 4, and only then resume and redeploy (Roll back step 5). There is no key to rotate.
