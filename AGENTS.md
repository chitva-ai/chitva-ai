# AGENTS.md: working in `chitva-ai`

Context and rules for AI coding agents, and for the people directing them. Any agent that reads `AGENTS.md` (Codex, Copilot, Cursor, Jules and others) gets it directly; `CLAUDE.md` and `GEMINI.md` import this file. Everything here also applies to people working without an agent. [`CONTRIBUTING.md`](CONTRIBUTING.md) is the full contributor guide, and its rules bind agent-assisted work too.

**The human is accountable.** A person claims the task, reviews every line, signs off every commit (`git commit -s`) and opens the pull request. Agents propose; people decide. That is also how the product itself works.

## What this is

**Chitváài Map**: an open-source canvas that turns a live conversation into a map of ideas, decisions, questions and tensions. AI proposes typed nodes and relations, and people accept, edit, pin or dismiss them. Vision and principles: [`docs/STRATEGY.md`](docs/STRATEGY.md). What is in flight and what is next: the [roadmap board](https://github.com/orgs/chitva-ai/projects/1) ([how to read it](docs/ROADMAP.md)).

It is a single-app Vite + React 19 + Express project, originally created in Google AI Studio. It is not a monorepo: `packages/*` are plain directories.

## Commands (Node ≥ 22, npm)

| Command | What it does |
|---|---|
| `npm run setup` | Install deps, create `.env` from `.env.example` if absent, then run `doctor` (`-- --site` also installs the website's deps) |
| `npm run doctor` | Diagnose Node, npm, git, deps vs lockfile, Gemini key (never printed), port, `gh`. Run it first in a new session |
| `npm run dev` | Express + Vite on http://localhost:3000 (`PORT=` to change). `GET /api/health` for liveness |
| `npm run chit -- task [n]` | List open opportunities, or print an agent-ready brief for issue `n` |
| `npm run check` | **The gate CI runs:** lint, test, build, token guard, production smoke test, the website (check, test, build, performance budget) if `site/`, `packages/ui/`, `docs/MANIFESTO.md` or `docs/rfcs/` changed, and Chitanion MCP (lint, test) if `mcp/` or a document it reads changed. Prints an Evidence block for the PR |
| `npm run lint` · `npm test` · `npm run build` | The individual steps: `tsc --noEmit`, `node:test` via tsx (`**/*.test.ts` in `packages/`, `src/`, `scripts/`), `vite build` + esbuild to `build/server.mjs` |
| `npm run eval` | Synthesis quality eval against a running server (needs a Gemini key; spends tokens) |

The CLI is `scripts/chit.mjs` (zero dependencies). `node scripts/chit.mjs help` lists everything. Don't run `npx chit`: an unrelated package with that name exists on npm.

AI is optional. Without `GEMINI_API_KEY` the canvas, the Chitanion guided moves and export all work; `/api/synthesize*` returns 503. With a key, per-client and daily call limits return 429 ([ADR-0003](docs/decisions/0003-ai-cost-controls.md)).

Known gaps and open work are GitHub issues (bundle size, eval coverage, env var prefix, keyboard/ARIA traversal, provenance labels, architecture doc and more): `npm run chit -- task` lists them, and the [roadmap board](https://github.com/orgs/chitva-ai/projects/1) shows their status (`Ready` means open to pick up).

## Layout

- `server.ts`: Express API: `GET /api/health`, `POST /api/synthesize`, `POST /api/synthesize/insights`. Serves Vite in dev and `dist/` in production.
- `packages/ai/`: server-only Gemini pipeline → typed `GraphDeltaOp[]` (`synthesis.ts`), cost controls and error classification (`cost.ts`), per-client and daily call limits (`limits.ts`), structured JSON logging (`log.ts`). **Never import it into `src/`.**
- `packages/core/`: schema (`schema.ts`), Yjs CRDT store (`crdt.ts`), layout, seed data, Chitanion guided moves (`chitanion.ts`), and the invariant tests (`core.test.ts`).
- `packages/ui/`: design system. `tokens.css` is the only place colour values live; `components.css` (`cv-*`), `components.tsx` (Button, IconButton, MenuItem…), `tailwind.css` (`bg-surface`, `text-ink`…). Spec: [`docs/design/DESIGN.md`](docs/design/DESIGN.md) (v1.1).
- `src/`: React UI. State in `src/hooks/useChitvaStore.ts` (localStorage-persisted Yjs) and `src/hooks/useChitanion.ts`; HTTP client in `src/lib/api.ts`; keyboard model (⌘K palette, ⌘/ shortcut help) in `src/lib/commandPalette.ts`, `keyboard.ts` and `shortcuts.ts`.
- `site/`: chitvaai.com (static Astro, tokens only, its own `package.json`; never install site deps at the root). Works without JavaScript; small inline scripts add the theme menu and command palette; the Origins explorer and its opt-in 3D view live in `site/src/lib/growth.ts` ([creative direction](docs/design/WEBSITE-EXPERIENCE.md)). Games are self-contained folders in `site/src/games/` with a page under `/play/` ([ADR-0010](docs/decisions/0010-games-on-the-website.md)); `/play` lists them from `site/src/games/registry.ts` ([how to add one](site/src/games/README.md), [ADR-0011](docs/decisions/0011-play-hub.md)). `/manifesto` and `/occe` render `docs/MANIFESTO.md` and `docs/rfcs/` at build time: edit the Markdown, never a copy in `site/`. Its gate, run by `npm run check` when `site/` changes: `cd site && npm run check && npm test && npm run build && npm run budget`.
- `mcp/`: Chitanion MCP, a read-only MCP server (local over stdio, or hosted over HTTP) that lets people's own agents explain Chitváài and suggest a first contribution (its own `package.json`; never install its deps at the root). It answers from `docs/` and `CONTRIBUTING.md` by heading, so edit those, never a copy; opportunities are read live from GitHub's public API, never listed in the code, and only `mcp/src/github.ts` may make requests. The same server is hosted at `https://mcp.chitvaai.com/mcp` (`mcp/src/http.ts`, deployed by hand: [runbook](docs/runbooks/chitanion-remote.md)), so never log tool arguments: they are people's words ([README](mcp/README.md), [ADR-0006](docs/decisions/0006-chitanion-mcp.md), [ADR-0007](docs/decisions/0007-read-opportunities-from-github.md), [ADR-0008](docs/decisions/0008-hosted-chitanion-mcp.md)).
- `evals/`: black-box synthesis eval and recorded reports. `scripts/`: the `chit` CLI. `docs/`: strategy, roadmap, the manifesto and RFCs, decisions (ADRs), runbooks, design spec.

## Invariants (tested; keep them green)

- AI never overwrites `human` / `ai_verified` / pinned nodes (`isHumanProtected`).
- Accepting or dragging an AI draft promotes it to `ai_verified` and pins it.
- Dismissed AI titles are never re-proposed.
- Chitcode moves run only on explicit user action, as one Yjs transaction, and are undoable.
- No hardcoded hex in components; consume tokens. Text on terracotta uses `--on-accent` (never white). `npm run check` enforces the colour rule.
- `docs/design/DESIGN.md` colour tables == `packages/ui/tokens.css`; contrast guarantees hold (`packages/ui/ui.test.ts`).

A change that weakens an invariant needs an explicit discussion on the issue first.

## Boundaries

**Always**
- Work from an issue with acceptance criteria (`npm run chit -- task <n>`). Restate the criteria as your plan.
- Keep the diff to what the criteria need: one concern per PR. Add or update tests for logic changes.
- For multi-step work, or work that builds on an unmerged PR, propose a stack of small PRs, each passing `npm run check` (`gh stack`, see [CONTRIBUTING](CONTRIBUTING.md#branch-and-pr-flow)). Don't open one large PR or a PR with a "merge after #N" note. The one exception is work from a fork, which can't be stacked: open the next PR once the one below merges, or mark it "Depends on #N".
- Run `npm run check` before saying the work is done, and report its real output, failures included.
- Follow Conventional Commits (`type(scope): summary`) and keep tool trailers such as `Co-Authored-By:`.

**Ask the human first**
- Adding or upgrading a dependency.
- Changing `packages/core/schema.ts`, the synthesis prompt or response schema, or anything an invariant test covers.
- Touching `vite.config.ts` sections marked "do not modify", the `start` script or `metadata.json`: Google AI Studio, the current release path, depends on them.
- Changing CI, deploy workflows, `infra/`, licences or `SECURITY.md`.
- Anything that spends money or tokens (evals against a paid key, cloud resources).

**Never**
- Commit, print or log secrets, `.env` files or real API keys. Logs carry metadata only, never dialogue text.
- Push to `main`, merge pull requests, publish releases, deploy, or change repository settings. Maintainers do that. (Merging to `main` deploys chitvaai.com automatically, and pull requests that touch `site/` get a preview URL: [runbook](docs/runbooks/website-deploy.md).)
- Import `packages/ai` into `src/`, or hardcode colours outside `packages/ui/tokens.css`.
- Rewrite git history that others share.

## Where knowledge goes

Write down what the next person (or agent session) would otherwise have to rediscover, in the place they will look:

| You learned… | Put it in |
|---|---|
| A proposed change to shared principles or the collaboration model | A Governance discussion first, then a pull request to [`docs/MANIFESTO.md`](docs/MANIFESTO.md) or an RFC in [`docs/rfcs/`](docs/rfcs/README.md). These are versioned, community-reviewed documents: don't edit them as a side effect of other work |
| Why a significant technical choice was made | A decision record in [`docs/decisions/`](docs/decisions/) (next free number; problem, alternatives, trade-offs, consequences) |
| A user-visible change | [`CHANGELOG.md`](CHANGELOG.md) under *Unreleased* |
| Work started, moved, stalled or finished | The item's Status on the [roadmap board](https://github.com/orgs/chitva-ai/projects/1), never a copy in a document. [`docs/ROADMAP.md`](docs/ROADMAP.md) only explains how the board works |
| A setup or tooling trap and its fix | The Troubleshooting table in [`CONTRIBUTING.md`](CONTRIBUTING.md#troubleshooting) |
| A non-obvious constraint in the code | A short comment next to that code, saying why |
| Follow-up work you found but did not do | A new issue with context and acceptance criteria. Don't widen your PR |
| The reasoning behind your change | The pull request description, which is permanent history |

Don't duplicate what the code already says, and don't add new top-level docs when one of these fits. Maintainer-private notes live outside the repository (`CLAUDE.local.md` is git-ignored).
