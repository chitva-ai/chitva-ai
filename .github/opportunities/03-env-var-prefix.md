# Rename GEMINI_API_KEY to CHITVA_AI_GEMINI_API_KEY with backward-compatible fallback

**Suggested labels:** `opportunity`, `tech-debt`, `good first issue`
**Size:** S  **Good first issue:** yes

## Context
The project naming rules (brand and naming spec, currently only available as stale copies in `public/assets/aistudio/NAMING_*.md`) require environment variables to be `SCREAMING_SNAKE_CASE` with a `CHITVA_AI_` prefix, for example `CHITVA_AI_GEMINI_API_KEY`. The server still reads `GEMINI_API_KEY` (`packages/ai/synthesis.ts`). Cloud Run is already wired through a secret called `CHITVA_AI_GEMINI_API_KEY` mapped onto `GEMINI_API_KEY` in `.github/workflows/deploy.yml`.

## Problem
The runtime variable name violates the naming rules, and docs refer to the old name in several places. A hard rename would break existing deployments, including the AI Studio deploy path where the name `GEMINI_API_KEY` is injected by the platform.

## Acceptance criteria
- [ ] The server prefers `CHITVA_AI_GEMINI_API_KEY` and falls back to `GEMINI_API_KEY`; the placeholder check (`MY_GEMINI_API_KEY`) applies to whichever is used.
- [ ] The "not configured" error message names the preferred variable and mentions the fallback.
- [ ] A unit test in `packages/ai/synthesis.test.ts` covers: new name only, old name only, both set (new wins), neither set (503-style typed error).
- [ ] `.env.example` documents the new name (placeholder values only). `README.md`, `CONTRIBUTING.md`, `CLAUDE.md`, `docs/STATUS.md` and `.github/workflows/deploy.yml` are updated consistently.
- [ ] The fallback is documented as deprecated, with a note on when it can be removed.
- [ ] No real keys appear anywhere in the PR.

## Pointers
- `packages/ai/synthesis.ts` (search for `process.env.GEMINI_API_KEY`), `packages/ai/synthesis.test.ts`
- `.github/workflows/deploy.yml`, `infra/bootstrap.sh`, `docs/STATUS.md`, `CLAUDE.md`

## Skills
TypeScript, Node, testing.
