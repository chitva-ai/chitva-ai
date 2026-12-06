# Runbook: deploy and roll back in an owned project (future, ADR-0002)

> **Not the current release path.** [ADR-0002](../decisions/0002-own-the-gcp-project.md) is deferred; production releases go through AI Studio ([`release-ai-studio.md`](./release-ai-studio.md)). This runbook applies only once an owned project exists.

Prerequisite: ADR-0002 approved and `infra/bootstrap.sh --apply` run once.

## Deploy
1. Merge to `main` (CI gate green).
2. Actions → **Deploy** → Run workflow (`promote: false`). This deploys revision tag `sha-<7>` with **0% traffic** and smoke-tests the tag URL.
3. Optional quality check: `EVAL_BASE_URL=<tag URL> npm run eval`, then compare with the last report in `evals/reports/`.
4. Re-run with `promote: true`. The `production` environment approval then shifts 100% of traffic.

## Roll back (< 1 min)
```sh
gcloud run revisions list --service chitva-ai --region asia-east1 --project chitva-ai-prod
gcloud run services update-traffic chitva-ai --region asia-east1 --project chitva-ai-prod \
  --to-revisions <previous-revision>=100
```

## Domain cutover (one-time, maintainer-approved)
1. Deploy to `chitva-ai-prod` and verify the `*.run.app` URL plus the eval.
2. `gcloud domains verify chitvaai.com` (Search Console) with the account that owns the new project.
3. Create the `app.chitvaai.com` domain mapping in `chitva-ai-prod`. Wait for the managed certificate (`gcloud beta run domain-mappings describe …` → `CertificateProvisioned=True`).
   - A domain can only be mapped once. The mapping in the AI Studio-managed project must be deleted first, and that requires AI Studio/project access. **Expect a short TLS gap.** Schedule it, or front both projects with a global external HTTPS load balancer to avoid the gap.
4. Cloudflare DNS stays `app CNAME ghs.googlehosted.com` (DNS only).
5. Keep the AI Studio project running for ~7 days as fallback, then retire its domain use.

## Watch after deploy
- Cloud Logging: `jsonPayload.message="synthesis_failed"`, grouped by `jsonPayload.kind`
- `jsonPayload.message="synthesis_ok"`: `latencyMs`, `kindDefaulted`, `summaryMissing`
- Cloud Run metrics: request latency p99 < 35 s, 5xx rate
