# Runbook: website continuous deployment (Firebase Hosting)

The website (`site/`, https://chitvaai.com · https://chitva-ai.web.app) deploys automatically from GitHub Actions: `.github/workflows/deploy-site.yml`.

| Event | What happens |
|---|---|
| Push to `main` touching `site/`, `packages/ui/`, `firebase.json`, `.firebaserc` or the workflow | Install, `astro check`, build (zero-JS guard), deploy to the **live** channel, smoke-test `/`, `/robots.txt` and the 404 page |
| Pull request from this repository (same paths) | Same build, then a **preview channel** `pr-<number>` that expires after 7 days; the URL is posted as a PR comment and updated on each push |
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
| `build` | no | `npm ci`, `astro check`, build, zero-JS guard; uploads `site/dist` as an artifact (kept 1 day) |
| `preview` / `live` | yes | Downloads `site/dist`, checks out only `firebase.json` and `.firebaserc`, installs the **pinned** Firebase CLI (`FIREBASE_TOOLS_VERSION`) with `--ignore-scripts`, then authenticates and deploys |

**Accepted residual risk:** the Firebase CLI and its dependencies still run next to the token. It is pinned to an exact version and installed without lifecycle scripts. Upgrade it deliberately, in its own pull request.

## Concurrency

All live deploys (pushes to `main` and manual runs on any ref) share one concurrency group, `deploy-site-live`. They queue instead of racing, so an older release cannot overwrite a newer one or a manual redeploy. Previews use one group per pull request (`deploy-site-pr-<n>`), and a new push cancels the PR's older preview run.

## Roll back

1. **Stop live deploys first.** A deploy that is still uploading publishes after a console rollback and replaces it. Cancel every running or queued live run, and wait until none remain:

   ```sh
   for s in in_progress queued; do
     gh run list --workflow deploy-site.yml --event push --status $s --json databaseId --jq '.[].databaseId'
     gh run list --workflow deploy-site.yml --event workflow_dispatch --status $s --json databaseId --jq '.[].databaseId'
   done | xargs -r -n1 gh run cancel
   gh run list --workflow deploy-site.yml --limit 5   # confirm nothing is in progress or queued
   ```

2. Firebase console → Hosting → Release history → pick the previous release → **Rollback**. Alternatively, run *Deploy website* manually (*Run workflow*) on a known-good ref.
3. **Make it stick:** revert the bad commit on `main`. Otherwise the next merge that touches the site redeploys it.

## Revoke access

1. **Contain immediately:** disable the deploy service account. It can no longer authenticate or obtain new tokens:

   ```sh
   gcloud iam service-accounts disable github-hosting-deployer@chitva-ai.iam.gserviceaccount.com --project chitva-ai
   ```

   Access tokens issued before that expire within one hour (the default lifetime). Check Hosting → Release history for releases you don't recognise during that window, and roll them back.
2. **Stop future token exchanges:** remove the `roles/iam.workloadIdentityUser` binding on the service account, or disable the `github-oidc` provider.
3. Investigate, then re-enable the service account (`gcloud iam service-accounts enable …`) only once the cause is fixed. There is no key to rotate.
