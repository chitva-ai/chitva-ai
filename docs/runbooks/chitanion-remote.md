# Runbook: the hosted Chitanion MCP (`mcp.chitvaai.com`)

The hosted server is the same code as `mcp/`, run on Cloud Run in the `chitva-ai` project and reached at `https://mcp.chitvaai.com/mcp` ([ADR-0008](../decisions/0008-hosted-chitanion-mcp.md)). A maintainer deploys it by hand; it does not deploy on merge.

| | |
|---|---|
| Service | `chitanion-mcp`, region `us-central1`, project `chitva-ai` |
| Image | `mcp/Dockerfile`, built by Cloud Build from `mcp/` |
| Runtime identity | `chitanion-mcp-runtime@chitva-ai.iam.gserviceaccount.com`, with no roles |
| Address | `mcp.chitvaai.com` (Cloud Run domain mapping; Cloudflare CNAME, DNS only) |
| Checks | `/health`, `/mcp/server-card`, and `CHITANION_URL=… npm run demo` |

## First deploy (once)

1. **Billing.** Cloud Run needs billing on the project. Link a billing account (Firebase: upgrade to Blaze) and **set a budget alert** at a small amount, such as 5 USD a month. The one-instance limit below keeps the cost of abuse low, but it is a scaling limit, not a hard cap, so the alert is the backstop.

2. **APIs and a runtime identity with no permissions:**

   ```sh
   P=chitva-ai R=us-central1
   gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com --project $P
   gcloud iam service-accounts create chitanion-mcp-runtime --display-name "Chitanion MCP (no roles)" --project $P
   ```

3. **Deploy** (below), then check the `*.run.app` address it prints.

4. **Address.** Map the domain, then add the DNS record in Cloudflare: `CNAME mcp → ghs.googlehosted.com`, **DNS only** (grey cloud), as for `app`.

   ```sh
   gcloud beta run domain-mappings create --service chitanion-mcp --domain mcp.chitvaai.com --region $R --project $P
   gcloud beta run domain-mappings describe --domain mcp.chitvaai.com --region $R --project $P   # wait for CertificateProvisioned: True
   ```

   The account must have verified `chitvaai.com` (Search Console). It already did for `app.chitvaai.com`.

   Google then issues the TLS certificate. That took about 20 minutes on 18 December 2026, and Google allows up to 24 hours. Until then the name resolves but `https://mcp.chitvaai.com` fails to connect. While you wait, don't proxy the record (orange cloud) or recreate the mapping: either sets the certificate back.

5. **Check it end to end**, then merge the pull request that shows the address on chitvaai.com/chitanion.

## Deploy (each release)

From a clean checkout of the commit to release, usually `main`:

```sh
cd mcp
# One chain: if the tests or staging fail, nothing is deployed.
# npm run stage copies the documents the server reads into mcp/.deploy (git-ignored).
npm ci && npm test && npm run stage && \
gcloud run deploy chitanion-mcp --source . --project chitva-ai --region us-central1 \
  --service-account chitanion-mcp-runtime@chitva-ai.iam.gserviceaccount.com \
  --allow-unauthenticated --max-instances 1 --concurrency 80 --cpu 1 --memory 256Mi --timeout 30 \
  --labels app=chitanion-mcp
```

Redeploy after a change to `mcp/` or to a document it reads (`npm run stage` lists them). Until then, the hosted server answers from the last deployed text.

## Check

```sh
U=https://mcp.chitvaai.com
curl -fsS $U/health                                    # ok
curl -fsS $U/mcp/server-card | head -5                 # the card, version matches mcp/package.json
CHITANION_URL=$U/mcp npm run demo                      # the whole journey over HTTP, from mcp/
```

Then add `https://mcp.chitvaai.com/mcp` as a custom connector in Claude and paste the first message from chitvaai.com/chitanion.

## Optional: a GitHub token

Cloud Run's outgoing addresses are shared, so GitHub's limit of 60 unauthenticated requests an hour may already be used up by others. People then get links instead of named issues. A token raises the limit to 5,000.

1. Create a fine-grained personal access token with **public repositories, read-only, and no permissions**. Set an expiry and a reminder.
2. Store it and let only the runtime identity read it:

   ```sh
   gcloud services enable secretmanager.googleapis.com --project chitva-ai
   printf %s "$TOKEN" | gcloud secrets create chitanion-github-token --data-file=- --project chitva-ai
   gcloud secrets add-iam-policy-binding chitanion-github-token --project chitva-ai \
     --member serviceAccount:chitanion-mcp-runtime@chitva-ai.iam.gserviceaccount.com --role roles/secretmanager.secretAccessor
   ```

3. Add `--set-secrets GITHUB_TOKEN=chitanion-github-token:latest` to the deploy command.

## Roll back, pause or remove

```sh
gcloud run revisions list --service chitanion-mcp --region us-central1 --project chitva-ai
gcloud run services update-traffic chitanion-mcp --to-revisions <previous-revision>=100 --region us-central1 --project chitva-ai
gcloud run services delete chitanion-mcp --region us-central1 --project chitva-ai     # take it offline
```

To take it offline, also delete the domain mapping and the Cloudflare record, and remove the address from `site/src/lib/chitanion.ts`, so the website stops offering it.

## Logs

`gcloud run services logs read chitanion-mcp --region us-central1 --project chitva-ai`. They hold errors and Cloud Run's request records (time, path, status, network address, user agent), never request bodies. Don't add logging of tool arguments: they are people's words.
