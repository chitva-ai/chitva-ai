# Security policy

Chitváài is early and experimental, but we take security reports seriously.

## Reporting a vulnerability

Please **do not open a public issue** for a security problem.

Use GitHub's private vulnerability reporting: go to the repository's **Security** tab and choose **Report a vulnerability**. Include what you found, how to reproduce it, and the impact you expect.

We will acknowledge reports on a best-effort basis; this is a small volunteer-friendly project and we cannot promise response-time SLAs or bug bounties.

## Scope

In scope: this repository's code (`server.ts`, `packages/`, `src/`) and the live app at https://app.chitvaai.com.

Please do not run load tests, social-engineering, or destructive tests against the live app.

## Handling secrets

Never commit API keys. `.env*` files are git-ignored (except `.env.example`, which holds placeholders only). If you find a real credential in the repository or its history, report it privately as above.
