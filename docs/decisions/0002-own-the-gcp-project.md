# ADR-0002: Move production out of the AI Studio-managed project

Status: **deferred** · 2026-12-02. The maintainers decided to keep Google AI Studio as the release path for now ([release runbook](../runbooks/release-ai-studio.md)). The bootstrap script in `infra/` and the deploy workflow ([#5](https://github.com/chitva-ai/chitva-ai/pull/5)) remain ready for when this is revisited.

## 1. Problem and user impact
`app.chitvaai.com` runs in a project that AI Studio created and manages. It sits under Google's own organisation, not Chitváài's. Verified on 2026-12-02 with the maintainer account that owns the app:

| Capability | Result |
|---|---|
| Read service, revisions, logs | ✅ allowed (`logging.viewer`, `monitoring.viewer`, run read) |
| Enable APIs (Cloud Build, Artifact Registry, Secret Manager) | ⛔ `serviceusage.services.enable` denied |
| `gcloud beta run deploy --source --no-build --no-traffic` | ⛔ "Deployments using end-user credentials are not allowed for this account" |
| Deployer of record | AI Studio's service account (AI Studio only) |

So **AI Studio is the only deploy path to production**. When this ADR was written, the AI Studio editor chat was failing, so production could not ship any fix at all, including the 240 s latency fix in [#1](https://github.com/chitva-ai/chitva-ai/pull/1). That is a single point of failure in the delivery pipeline, not just in the app. (The chat failure was later traced to an SVG attachment and resolved; the single-path risk remains.)

## 2. Constraints and assumptions
- Production currently lives under an individual maintainer's AI Studio account; moving to an organisation account comes later.
- A billing account is available.
- DNS: Cloudflare `app` CNAME → `ghs.googlehosted.com` (DNS only). This works for a Cloud Run domain mapping in any project the domain is verified for.
- [assumption] `managedprojects.upgrader` converts the managed project into a normal, user-controlled project. The exact semantics and any irreversibility need checking before use.

## 3. Alternatives
| Option | Pros | Cons |
|---|---|---|
| **A. New owned project `chitva-ai-prod`** (+ later `chitva-ai-dev`) under a maintainer account, moved into the chitvaai.com organisation later | Full IAM; Cloud Build/AR/Secret Manager; CI/CD from GitHub (Workload Identity Federation, no keys); clean separation from AI Studio; standard Google project-per-environment pattern | Domain mapping cutover; small cost (Cloud Run scale-to-zero ≈ $0 at current traffic, AR storage cents) |
| B. Upgrade the managed project (`managedprojects.upgrader`) | No domain move | Unknown semantics; still the AI Studio-shaped project (default compute SA, key set as an env var); may affect AI Studio's ability to deploy |
| C. Keep AI Studio as the only deployer | Zero infra work | Shipping depends on the AI Studio editor; no CI/CD, no secrets management, no staged rollouts |

## 4. Recommendation: A
Cutover plan (each step reversible until the DNS-mapping step):
1. Create `chitva-ai-prod` and link billing. Enable Run, Build, AR, Secret Manager and Logging.
2. Store the key in Secret Manager. Create a dedicated runtime SA with only `secretmanager.secretAccessor`.
3. Deploy the current `main` build. Smoke-test on the `*.run.app` URL.
4. Verify the domain for the new project, then create the `app.chitvaai.com` domain mapping there. Remove the old mapping only after the new TLS certificate is issued. The DNS target `ghs.googlehosted.com` stays the same.
5. Keep the AI Studio project as a prototype sandbox.

## 5. Notes for readers familiar with AWS
- A GCP **project** ≈ an AWS **account** as the isolation and billing boundary. Project-per-environment ≈ AWS multi-account (Organizations/Control Tower).
- A **folder/org** ≈ an AWS **OU/Organization**. Here the project sits in *Google's* org, much like a workload living in a vendor-owned AWS account.
- Workload Identity Federation for GitHub Actions ≈ GitHub OIDC → IAM role assumption. Neither needs long-lived keys.

## 6. Success measures
- Deploy from a merged PR to a tagged no-traffic revision in < 10 min, with no human console clicks.
- All secrets in Secret Manager; none set directly as env vars.
- Rollback = one traffic-split command, < 1 min.
