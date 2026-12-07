# ADR-0004: Tool-neutral agent context (`AGENTS.md`) and a zero-dependency contributor CLI (`chit`)

Status: proposed · 2026-12-06 · Accepted when the founder merges the pull request that introduces it.

## 1. Problem and contributor impact

We are opening the project to contributors who bring their own AI tools. A 2026-12-06 review of the contributor journey (clone → set up → understand → pick a task → build → validate → submit) found the project strong on vision, licensing, issue quality and a fast deterministic gate (lint, 42 tests and build in about 1.5 s). The gaps were points where a person or an agent had to guess:

- Agent context lived only in `CLAUDE.md`, so Codex, Copilot, Cursor and Gemini CLI users got none, and no file stated what an agent must never do.
- Nothing diagnosed a broken environment (Node version, dependencies out of sync with the lockfile, a busy port, a missing key).
- Local validation was not what CI ran. The website colour guard existed only inside CI YAML, the "no hex in components" rule was not enforced for `src/`, and the compiled production server (`build/server.mjs`) was never started by CI or locally.
- Test files were listed by hand in `package.json`. Two open PRs (#23, #26) edited the same line.
- Moving an issue into an agent's context meant copy-paste, and PRs had no place for evidence.

## 2. Constraints

- Contributors use any OS, editor and AI provider. Nothing may require a particular one.
- The setup command must run **before** `npm ci`, so it cannot use project dependencies or `tsx`.
- Google AI Studio is the release path ([ADR-0002](./0002-own-the-gcp-project.md) deferred). It depends on the `start` script, `metadata.json` and the marked sections of `vite.config.ts`, and none of these may change.
- The gate must stay fast; its speed is what lets agents iterate safely.
- Minimum effective complexity: one maintainer reviews everything.

## 3. Alternatives

| Option | Why not (or why) |
|---|---|
| Keep `CLAUDE.md` only | Works for one tool; excludes the rest of the ecosystem |
| Tool-specific files with copied content (`.cursorrules`, `copilot-instructions.md`, …) | Copies drift apart; several files to maintain |
| **`AGENTS.md` canonical + import-only adapters** | One source. Read natively by Codex, Copilot, Cursor, Jules and others; Claude Code and Gemini CLI both support `@file` imports in `CLAUDE.md` / `GEMINI.md` |
| npm scripts only | Cannot diagnose, detect which areas changed, or summarise evidence without growing unreadable one-liners |
| Makefile / `just` / Taskfile | Not native on Windows, or an extra install |
| Bash scripts | Not portable to Windows |
| CLI framework (oclif, commander) or a published `chit` package | Dependencies, a release process and a second thing to maintain. An unrelated `chit` package already exists on npm, so `npx chit` outside the repo would offer to install a stranger's code |
| **One zero-dependency Node ESM file behind npm scripts** | Runs wherever Node runs, before install; no build; easy to read and delete |

## 4. Decision

1. **`AGENTS.md` is the single source of agent context:** what the project is, commands, layout, invariants, **boundaries** (always / ask first / never) and **where knowledge goes**. `CLAUDE.md` and `GEMINI.md` are adapters that import it. They add nothing a non-Claude or non-Gemini contributor would miss.
2. **`scripts/chit.mjs`**, using Node built-ins only, exposed as `npm run setup | doctor | check` and `npm run chit -- <command>`:
   - `setup`: `npm ci` when `node_modules` doesn't match the lockfile, `.env` from `.env.example` when absent, optionally the website's dependencies, then `doctor`.
   - `doctor`: read-only diagnosis. Never prints secret values.
   - `task [n]`: lists open opportunities, or prints an issue plus the working agreement, ready for any agent (uses `gh`, with links as a fallback).
   - `check`: lint, test, build, the design-token guard, a production smoke test (no tokens spent) and the website when `site/` or `packages/ui/` changed. Advisory DCO sign-off check, and an Evidence block for the PR.
   - `smoke`: the production probe on its own.
3. **CI runs `npm run check`** in the existing `lint · test · build` job, so local and CI validation are the same by construction. The website keeps its own job.
4. `npm test` discovers `**/*.test.ts` under `packages/`, `src/` and `scripts/`, so new tests no longer touch `package.json`.

## 5. Trade-offs and risks

- **CI depends on the script.** A bug breaks CI. Mitigation: no dependencies, unit tests for its logic (`scripts/chit.test.ts`), and every step is a plain npm script underneath, so reverting CI is a one-line change.
- **`check` always builds and smoke-tests** (about 1 s today). If the build grows past about 30 s, add a `--quick` flag rather than dropping the smoke test.
- **The colour guard is hex-only for app code**, as CONTRIBUTING documents, and covers any raw colour in `site/src` (stricter than the previous CI grep, which missed `rgba(`/`hsla(`). The one existing `rgba()` literal in `src/components/TopBar.tsx` is left for a follow-up issue rather than changed silently.
- **DCO sign-off is advisory locally**, because maintainer commits pushed by release tooling (AI Studio) cannot always carry it. Enforcement in CI is a separate decision for after the repository is public.

## 6. Explicitly not doing

No published package, no plugin system or config file, no MCP server, no multi-agent orchestration, no memory or vector store, no telemetry, no emulators for infrastructure the app does not use. Each waits until real contributions show a recurring need.

## 7. Success measures and review

- A new contributor reaches `npm run dev` from a fresh clone with one setup command; `npm run doctor` explains every failure it detects.
- Pull requests carry an Evidence block, and CI failures reproduce locally with `npm run check`.
- No PR conflicts over the list of test files.
- **Review after the first five external contributions:** which commands were used, which were not, and what friction appeared. Remove unused commands; add one only for friction seen at least twice, recorded in the PR that adds it.
