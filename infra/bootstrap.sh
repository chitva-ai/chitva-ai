#!/usr/bin/env bash
# Bootstrap an owned GCP project for Chitváài Map (ADR-0002).
#
# DRY RUN by default: prints every gcloud command. Pass --apply to execute.
# Idempotent: re-running skips resources that already exist.
#
#   infra/bootstrap.sh                       # review the plan
#   infra/bootstrap.sh --apply               # create/update resources
#
# Config via env (defaults shown):
#   PROJECT_ID=chitva-ai-prod  REGION=asia-east1  BILLING_ACCOUNT=<required for --apply>
#   GITHUB_REPO=chitva-ai/chitva-ai  SERVICE=chitva-ai
#
# AWS mental model: project ≈ account; runtime SA ≈ ECS task role;
# Workload Identity Federation ≈ GitHub OIDC → IAM role; Secret Manager ≈
# Secrets Manager; Artifact Registry ≈ ECR.
set -euo pipefail

APPLY=false
[[ "${1:-}" == "--apply" ]] && APPLY=true

PROJECT_ID=${PROJECT_ID:-chitva-ai-prod}
REGION=${REGION:-asia-east1}
SERVICE=${SERVICE:-chitva-ai}
GITHUB_REPO=${GITHUB_REPO:-chitva-ai/chitva-ai}
BILLING_ACCOUNT=${BILLING_ACCOUNT:-}
RUNTIME_SA="${SERVICE}-runtime@${PROJECT_ID}.iam.gserviceaccount.com"
DEPLOY_SA="github-deployer@${PROJECT_ID}.iam.gserviceaccount.com"
SECRET=CHITVA_AI_GEMINI_API_KEY
POOL=github
PROVIDER=github-oidc

run() {
  printf '+ %s\n' "$*"
  if $APPLY; then "$@"; fi
}
exists() { $APPLY && "$@" >/dev/null 2>&1; }

if $APPLY && [[ -z "$BILLING_ACCOUNT" ]]; then
  echo "BILLING_ACCOUNT is required with --apply (gcloud billing accounts list)" >&2
  exit 64
fi
$APPLY || echo "# DRY RUN — nothing is executed. Re-run with --apply."

# 1. Project + billing --------------------------------------------------------
exists gcloud projects describe "$PROJECT_ID" || run gcloud projects create "$PROJECT_ID" --name="Chitvaai Prod"
run gcloud billing projects link "$PROJECT_ID" --billing-account="${BILLING_ACCOUNT:-<BILLING_ACCOUNT>}"

# 2. APIs (only what we use) ----------------------------------------------------
run gcloud services enable --project "$PROJECT_ID" \
  run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com \
  secretmanager.googleapis.com iamcredentials.googleapis.com sts.googleapis.com \
  logging.googleapis.com monitoring.googleapis.com

# 3. Runtime identity: least privilege (not the default compute SA) ------------
exists gcloud iam service-accounts describe "$RUNTIME_SA" --project "$PROJECT_ID" ||
  run gcloud iam service-accounts create "${SERVICE}-runtime" --project "$PROJECT_ID" \
    --display-name="Chitvaai Map runtime"

# 4. Secret: value is piped from the Keychain cache, never on argv -------------
if ! exists gcloud secrets describe "$SECRET" --project "$PROJECT_ID"; then
  run gcloud secrets create "$SECRET" --project "$PROJECT_ID" --replication-policy=automatic
  echo "# then add the value without echoing it:"
  echo "#   read -rs KEY; printf %s \"\$KEY\" | gcloud secrets versions add $SECRET --project $PROJECT_ID --data-file=-"
fi
run gcloud secrets add-iam-policy-binding "$SECRET" --project "$PROJECT_ID" \
  --member="serviceAccount:${RUNTIME_SA}" --role=roles/secretmanager.secretAccessor

# 5. CI deployer via Workload Identity Federation (no JSON keys) ----------------
exists gcloud iam service-accounts describe "$DEPLOY_SA" --project "$PROJECT_ID" ||
  run gcloud iam service-accounts create github-deployer --project "$PROJECT_ID" \
    --display-name="GitHub Actions deployer"
for role in roles/run.admin roles/cloudbuild.builds.editor roles/artifactregistry.writer \
  roles/storage.admin roles/serviceusage.serviceUsageConsumer; do
  run gcloud projects add-iam-policy-binding "$PROJECT_ID" \
    --member="serviceAccount:${DEPLOY_SA}" --role="$role" --condition=None
done
run gcloud iam service-accounts add-iam-policy-binding "$RUNTIME_SA" --project "$PROJECT_ID" \
  --member="serviceAccount:${DEPLOY_SA}" --role=roles/iam.serviceAccountUser

exists gcloud iam workload-identity-pools describe "$POOL" --location=global --project "$PROJECT_ID" ||
  run gcloud iam workload-identity-pools create "$POOL" --location=global --project "$PROJECT_ID" \
    --display-name="GitHub Actions"
exists gcloud iam workload-identity-pools providers describe "$PROVIDER" --workload-identity-pool="$POOL" \
  --location=global --project "$PROJECT_ID" ||
  run gcloud iam workload-identity-pools providers create-oidc "$PROVIDER" \
    --workload-identity-pool="$POOL" --location=global --project "$PROJECT_ID" \
    --issuer-uri="https://token.actions.githubusercontent.com" \
    --attribute-mapping="google.subject=assertion.sub,attribute.repository=assertion.repository,attribute.ref=assertion.ref" \
    --attribute-condition="assertion.repository=='${GITHUB_REPO}'"

PROJECT_NUMBER=$($APPLY && gcloud projects describe "$PROJECT_ID" --format='value(projectNumber)' || echo '<PROJECT_NUMBER>')
run gcloud iam service-accounts add-iam-policy-binding "$DEPLOY_SA" --project "$PROJECT_ID" \
  --role=roles/iam.workloadIdentityUser \
  --member="principalSet://iam.googleapis.com/projects/${PROJECT_NUMBER}/locations/global/workloadIdentityPools/${POOL}/attribute.repository/${GITHUB_REPO}"

cat <<EOF

# Set these GitHub repository *variables* (not secrets — they are identifiers):
#   GCP_PROJECT_ID=${PROJECT_ID}
#   GCP_REGION=${REGION}
#   GCP_WIF_PROVIDER=projects/${PROJECT_NUMBER}/locations/global/workloadIdentityPools/${POOL}/providers/${PROVIDER}
#   GCP_DEPLOY_SA=${DEPLOY_SA}
#   GCP_RUNTIME_SA=${RUNTIME_SA}
EOF
