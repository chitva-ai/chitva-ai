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
- Repository variables (not secrets): `FIREBASE_PROJECT_ID`, `FIREBASE_WIF_PROVIDER`, `FIREBASE_DEPLOY_SA`. If they are unset, the workflow builds but skips deploying.

## Roll back

Firebase console → Hosting → Release history → pick the previous release → **Rollback**. Or redeploy an earlier commit with *Run workflow* on that ref.

## Revoke access

Remove the `roles/iam.workloadIdentityUser` binding on the service account, or disable the `github-oidc` provider. Deploys stop immediately; nothing else needs rotating.
