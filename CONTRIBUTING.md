# Contributing to Chitváài

Thanks for helping. This project is early and experimental, so small, well-scoped contributions are the most useful. Please read the [Code of Conduct](CODE_OF_CONDUCT.md) first. New here? [Build with us](docs/community/BUILD-WITH-US.md) explains why the project exists and where help matters most; the [design system](docs/design/DESIGN.md) and [`packages/ui`](packages/ui/README.md) cover UI rules.

## Setup

Requirements: Node.js 22+ (`.nvmrc` pins the CI version), npm and git. [`gh`](https://cli.github.com) is optional.

```bash
git clone https://github.com/<your-fork>/chitva-ai.git
cd chitva-ai
npm run setup   # npm ci, .env from .env.example (if absent), then npm run doctor
npm run dev     # http://localhost:3000
```

`npm run doctor` diagnoses your environment without changing anything: Node and npm versions, git identity, whether `node_modules` matches the lockfile, whether a Gemini key is configured (the value is never printed), whether port 3000 is free, and whether `gh` is ready. Run it whenever something looks wrong, and paste its output into an issue if you are stuck.

AI synthesis needs a Gemini API key in `GEMINI_API_KEY` in `.env`. Without it the canvas works and `/api/synthesize*` returns 503. Never commit a key.

Use npm; `package-lock.json` is the lockfile. The website in `site/` has its own `package.json`: `npm run setup -- --site` installs it, and its own commands run from inside `site/`.

These npm scripts are wrappers around `scripts/chit.mjs`, a zero-dependency CLI (`node scripts/chit.mjs help`). Don't use `npx chit`: an unrelated package with that name exists on npm.

## Quality gate

Every PR must pass the gate. CI runs the same command:

```bash
npm run check
```

It runs, and reports each step separately:

| Step | What it checks |
|---|---|
| `lint` | `tsc --noEmit` |
| `test` | `node:test` via tsx: every `*.test.ts` under `packages/`, `src/` and `scripts/`. New test files are picked up automatically |
| `build` | `vite build` (→ `dist/`) and esbuild (→ `build/server.mjs`) |
| `tokens` | No raw colours: no hex in `src/` or the `packages/ui` components, and no raw colour values at all in `site/src`. Values live only in `packages/ui/tokens.css` |
| `smoke` | Starts the production build on a free port and checks `/api/health`, `/` and input validation on `/api/synthesize`. No AI tokens are spent |
| `site` | `astro check`, the site tests, build and the performance budget (`npm run budget`), when your branch changes `site/`, `packages/ui/`, `docs/MANIFESTO.md` or `docs/rfcs/` (`--all` forces it). CI always runs it in a separate job |
| `mcp` | Type-check and tests for Chitanion MCP, when your branch changes `mcp/` or a document it answers from (the Manifesto, RFCs, strategy, roadmap, `docs/community/` or this guide), or when there is no base branch to compare with, as in CI. Needs Node 22.18 |

`npm run check` also warns about commits without a DCO sign-off, and it ends with an **Evidence** block to paste into your PR. On failure it prints the failing step's log and exits non-zero. The steps are also available individually (`npm run lint`, `npm test`, `npm run build`).

## Branch and PR flow

1. Find or open an issue (`npm run chit -- task` lists open opportunities). Scoped work packages carry the [`opportunity`](https://github.com/chitva-ai/chitva-ai/issues?q=is%3Aopen+label%3Aopportunity) label, and smaller starting points the [`good first issue`](https://github.com/chitva-ai/chitva-ai/issues?q=is%3Aopen+label%3A%22good+first+issue%22) label; the [roadmap](docs/ROADMAP.md) shows how they fit together. For anything larger than a typo, comment on the issue first so work is not duplicated.
2. Fork, then branch from `main` (for example `feat/keyboard-traversal`, `fix/...`, `docs/...`).
3. Make the smallest change that meets the issue's acceptance criteria. Add or update tests where practical. Aim for one concern per PR that a reviewer can read in about 15 minutes: usually under about 400 changed lines, not counting lockfiles.
4. Run the quality gate: `npm run check`.
5. Open a PR using the template. Link the issue, paste the Evidence block, attach screenshots for UI changes, and disclose any AI involvement.

**Bigger changes: stack small PRs.** When work needs several steps, or builds on a PR that hasn't merged yet, split it into layers. Each layer must make sense on its own and pass `npm run check`, for example a refactor, then the feature, then the docs. If you have push access to this repository, stack the layers with [GitHub stacked PRs](https://docs.github.com/en/pull-requests/how-tos/stacked-pull-requests):

```bash
gh extension install github/gh-stack    # once
gh stack init feat/step-1 feat/step-2   # bottom to top; existing branches are adopted
gh stack submit                         # push all layers and open or link their PRs
gh stack rebase && gh stack submit      # after changing a lower layer
```

Each PR shows only its own layer, so it is reviewed in minutes. A maintainer merges the stack bottom-up with `gh stack merge`. Stacks can't span forks: from a fork, open the next PR when the one below it merges, or say "Depends on #N" in its description.

## Commit messages: Conventional Commits

Format: `type(scope): summary`, for example `fix(ai): bound Gemini synthesis latency`. Common types: `feat`, `fix`, `docs`, `test`, `build`, `ci`, `refactor`, `chore`.

## Developer Certificate of Origin (DCO)

There is no CLA. Instead, every commit must carry a `Signed-off-by` line, added with:

```bash
git commit -s
```

That line certifies the [Developer Certificate of Origin 1.1](https://developercertificate.org/): you wrote the contribution or otherwise have the right to submit it under the project's open-source licence (Apache-2.0 for code, CC-BY-4.0 for docs), and you understand it will be public and kept in the project history. Forgot? Fix with `git commit --amend -s` or `git rebase --signoff main`.

## AI-assisted contributions

AI tools (Claude Code, Copilot, Gemini and others) are allowed and encouraged. Rules:

- **You are accountable.** The human who submits the PR is responsible for its correctness, licence compliance and quality. Read and understand every line you submit; do not paste unreviewed output.
- **Disclose.** State in the PR which tool or agent was involved and roughly how. Keep tool-added trailers such as `Co-Authored-By: ...` in commit messages.
- **Sign off yourself.** The DCO sign-off is made by the human, not the tool.
- Do not feed secrets or private data to tools, and do not submit output you suspect reproduces copyrighted code.
- **Give your agent the repository's context.** [`AGENTS.md`](AGENTS.md) holds the commands, layout, invariants, boundaries (what an agent may do, must ask about, and must never do) and where to record what it learns. Codex, Copilot, Cursor and others read it directly; Claude Code and Gemini CLI load it through `CLAUDE.md` and `GEMINI.md`. `npm run chit -- task <number>` prints an issue together with the working agreement, ready to paste or pipe into any agent.

## Design-system rule

Colours, spacing and type come from the tokens in `packages/ui/tokens.css`. Do not hardcode hex values in components; use CSS variables such as `var(--ink-muted)`. If a token is missing, propose adding one rather than inlining a colour.

## Tested invariants (keep them green)

- AI never overwrites `human` / `ai_verified` / pinned nodes (`isHumanProtected`).
- Accepting or dragging an AI draft promotes it to `ai_verified` and pins it.
- Dismissed AI titles are never re-proposed.
- `packages/ai` is server-only; never import it into `src/`.

These live in `packages/core/core.test.ts`. A change that weakens one needs an explicit discussion first.

## Review: what to expect

1. **Automated first review in minutes.** [CodeRabbit](https://coderabbit.ai) reviews every non-draft PR, and each push after it, using the project rules in [`.coderabbit.yaml`](.coderabbit.yaml). It also checks the title (Conventional Commits), the description and AI disclosure. Its findings are advisory. Fix each one, or reply with your reason and resolve it. Useful commands in a PR comment: `@coderabbitai review` (review new commits), `@coderabbitai full review` (start over), `@coderabbitai pause` / `resume`, and `@coderabbitai` followed by a question.
2. **Human review within 48 hours.** A maintainer reviews, and only a maintainer merges. To ask for a quicker look, post the PR link in Slack `#pr-review` using the pinned format.
3. **Keep PRs small.** One issue per PR makes both reviews faster. Split bigger work into a stack (see [Branch and PR flow](#branch-and-pr-flow)). Open a draft while you're still exploring: drafts aren't auto-reviewed. Titles containing `[WIP]` or `[skip review]` are also skipped, as are PRs that only change excluded paths such as lockfiles, eval-report JSON or build output (see `reviews.auto_review` and `reviews.path_filters` in [`.coderabbit.yaml`](.coderabbit.yaml)). If a title marker skipped your PR, comment `@coderabbitai review` to get one anyway ([review commands](https://docs.coderabbit.ai/reference/review-commands)). A PR that only changes excluded paths gets a human review instead: the command still applies the path filters.

## What contributors get, and what is not offered

Be clear-eyed about this before investing time.

**You get:**
- Learning: real review feedback on a TypeScript, React, CRDT and LLM-pipeline codebase.
- Recognition: your name in commit history, release notes and, where appropriate, the contributors list.
- Reputation: public, verifiable work you can show others.
- Reusable assets: everything is open source; you may reuse your own contributions and the project's code under the licences.

**Not offered:** equity, revenue share, payment, bounties, employment or any promise of future paid work. Contributing creates no employment, partnership or ownership relationship. The Chitváài name and logo remain the project's.

## Troubleshooting

Found a trap that cost you time? Add a row here in your PR.

| Symptom | Cause | Fix |
|---|---|---|
| `/api/synthesize` returns 503 "GEMINI_API_KEY is not configured" | No Gemini key (expected without one) | Optional: put `GEMINI_API_KEY` in `.env` and restart `npm run dev`. The canvas works without it |
| `EADDRINUSE` on start, or `npm run doctor` says the port is in use | Another dev server is on :3000 | `PORT=3001 npm run dev` |
| `npm run doctor`: "deps out of date with the lockfile" | `package-lock.json` changed (for example after a pull) | `npm run setup` |
| `npm run check` fails on `tokens` | A raw colour value outside `packages/ui/tokens.css` | Use a token (`var(--ink-muted)`, `bg-surface`…). If none fits, propose one in `tokens.css` and `docs/design/DESIGN.md` |
| `npm ci` warns about `install-scripts` (for example `protobufjs`) | Recent npm versions skip dependency install scripts until you approve them | Harmless here: setup and the gate pass without them |
| Vite warns about `__dirname` and `configLoader: 'native'` at start-up | Vite deprecation notice for `vite.config.ts` | Harmless. Don't edit the AI Studio sections of that file to silence it |
| `npm start` fails on Windows `cmd` | The `start` script uses POSIX shell syntax (it is also the AI Studio release entry point) | Use `npm run dev`. For `npm start`, use WSL, or point npm at Bash: `npm config set script-shell "C:\\Program Files\\Git\\bin\\bash.exe"` |
| Site commands fail at the repo root | `site/` has its own `package.json` | `npm run setup -- --site`, then run site commands inside `site/` |
| `npm run check` fails on `mcp test` after a docs change | Chitanion MCP finds its answers by heading, and checks its opportunity list against the roadmap | The message names the section or issue. Update `mcp/src/knowledge.ts` or `mcp/knowledge/opportunities.json` in the same PR |

## Questions

Ask in [Discussions › Q&A](https://github.com/chitva-ai/chitva-ai/discussions/categories/q-a), or comment on the opportunity you are interested in. [How we collaborate](docs/community/COLLABORATION.md) explains where ideas, decisions and knowledge go, and how Slack fits in. Report security issues privately per [SECURITY.md](SECURITY.md).

## Licensing of contributions

Code is licensed under [Apache-2.0](LICENSE) and documentation under [CC-BY-4.0](docs/LICENSE.md). By signing off your commits (DCO) you certify you have the right to submit your contribution under these licences.
