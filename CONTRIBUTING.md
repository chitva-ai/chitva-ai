# Contributing to Chitváài

Thanks for helping. This project is early and experimental, so small, well-scoped contributions are the most useful. Please read the [Code of Conduct](CODE_OF_CONDUCT.md) first. New here? [Build with us](docs/community/BUILD-WITH-US.md) explains why the project exists and where help matters most; the [design system](docs/design/DESIGN.md) and [`packages/ui`](packages/ui/README.md) cover UI rules.

## Setup

Requirements: Node.js 22+ and npm.

```bash
git clone https://github.com/<your-fork>/chitva-ai.git
cd chitva-ai
npm ci
npm run dev   # http://localhost:3000
```

AI synthesis needs a Gemini API key in `GEMINI_API_KEY` (copy `.env.example` to `.env`). Without it the canvas works and `/api/synthesize*` returns 503. Never commit a key.

Use npm; `package-lock.json` is the lockfile. The website in `site/` has its own `package.json`: run its commands from inside `site/`.

## Quality gate

Every PR must pass, and CI runs the same commands:

```bash
npm run lint && npm test && npm run build
```

`lint` is `tsc --noEmit`, `test` runs `node:test` suites in `packages/core`, `packages/ai` and `packages/ui`, `build` produces `dist/` and `build/server.mjs`.

For changes under `site/`, CI also runs `cd site && npm ci && npm run check && npm run build`, and rejects raw colour values in `site/src` (use design tokens).

## Branch and PR flow

1. Find or open an issue. Scoped work packages carry the [`opportunity`](https://github.com/chitva-ai/chitva-ai/issues?q=is%3Aopen+label%3Aopportunity) label, and smaller starting points the [`good first issue`](https://github.com/chitva-ai/chitva-ai/issues?q=is%3Aopen+label%3A%22good+first+issue%22) label; the [roadmap](docs/ROADMAP.md) shows how they fit together. For anything larger than a typo, comment on the issue first so work is not duplicated.
2. Fork, then branch from `main` (for example `feat/keyboard-traversal`, `fix/...`, `docs/...`).
3. Make the smallest change that meets the issue's acceptance criteria. Add or update tests where practical.
4. Run the quality gate.
5. Open a PR using the template. Link the issue, attach screenshots for UI changes, and disclose any AI involvement.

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

## Design-system rule

Colours, spacing and type come from the tokens in `packages/ui/tokens.css`. Do not hardcode hex values in components; use CSS variables such as `var(--ink-muted)`. If a token is missing, propose adding one rather than inlining a colour.

## Tested invariants (keep them green)

- AI never overwrites `human` / `ai_verified` / pinned nodes (`isHumanProtected`).
- Accepting or dragging an AI draft promotes it to `ai_verified` and pins it.
- Dismissed AI titles are never re-proposed.
- `packages/ai` is server-only; never import it into `src/`.

These live in `packages/core/core.test.ts`. A change that weakens one needs an explicit discussion first.

## What contributors get, and what is not offered

Be clear-eyed about this before investing time.

**You get:**
- Learning: real review feedback on a TypeScript, React, CRDT and LLM-pipeline codebase.
- Recognition: your name in commit history, release notes and, where appropriate, the contributors list.
- Reputation: public, verifiable work you can show others.
- Reusable assets: everything is open source; you may reuse your own contributions and the project's code under the licences.

**Not offered:** equity, revenue share, payment, bounties, employment or any promise of future paid work. Contributing creates no employment, partnership or ownership relationship. The Chitváài name and logo remain the project's.

## Questions

Open an issue using one of the templates, or comment on the opportunity you are interested in. Report security issues privately per [SECURITY.md](SECURITY.md).

## Licensing of contributions

Code is licensed under [Apache-2.0](LICENSE) and documentation under [CC-BY-4.0](docs/LICENSE.md). By signing off your commits (DCO) you certify you have the right to submit your contribution under these licences.
