# Chitváài

**Amplify human intelligence to elevate life experiences.**

[![CI](https://github.com/chitva-ai/chitva-ai/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/chitva-ai/chitva-ai/actions/workflows/ci.yml)
[![Code licence: Apache-2.0](https://img.shields.io/badge/code-Apache--2.0-blue.svg)](LICENSE)
[![Docs licence: CC BY 4.0](https://img.shields.io/badge/docs-CC--BY--4.0-lightgrey.svg)](docs/LICENSE.md)

**Chitváài Map** is an open-source, AI-native canvas that turns a live conversation into a visual map of ideas, decisions, open questions and tensions. As people talk, AI proposes structure; the people in the conversation decide what stays. Nothing the AI suggests overwrites what a person wrote, accepted or pinned, and that rule is enforced in code and covered by tests.

- **Try it:** [app.chitvaai.com](https://app.chitvaai.com)
- **Website:** [chitvaai.com](https://chitvaai.com) (also at [chitva-ai.web.app](https://chitva-ai.web.app))
- **Roadmap:** [project board](https://github.com/orgs/chitva-ai/projects/1) ([how it works](docs/ROADMAP.md)) · **Changelog:** [`CHANGELOG.md`](CHANGELOG.md) · **Strategy:** [`docs/STRATEGY.md`](docs/STRATEGY.md)
- **Foundations:** [The Agentic Agile Product Development Manifesto](docs/MANIFESTO.md) · [RFC-0001: Open Collaboration Community Exchange (OCCE)](docs/rfcs/0001-open-collaboration-community-exchange.md). Both are versioned and open for discussion.

> **Status: early and experimental.** One product (Map) is live for one person in one browser. Expect rough edges and breaking changes. Everything beyond Map is *In progress* on the [roadmap board](https://github.com/orgs/chitva-ai/projects/1) or *Exploring* in the [strategy](docs/STRATEGY.md).

## How it works: who authors what

| | AI | People |
|---|---|---|
| Structure | Proposes nodes (`concept`, `decision`, `question`, `evidence`, `action`, `insight`) and relations (`supports`, `contradicts`, `resolves`, …) as typed changes | Accept, edit, pin, drag or dismiss each proposal |
| Ownership | Its output is a visibly distinct *draft* | Anything written, accepted, dragged or pinned is human-owned and protected from AI changes |
| Memory | Never re-proposes a title that was dismissed | Decide what is true and what stays on the map |
| Restructuring | **Chitanion**, the guided first run, suggests one structural move (*Chitcode*) at a time on a sample map: park a tangent, surface a tension, lock a decision | Preview the move on hover, apply it with a click, undo it in one step |

Maps are Yjs CRDT documents saved in your browser and exportable to Markdown and JSON. Text you submit for mapping is sent to the server and to Google's Gemini models. Without a Gemini API key the canvas still works; only the AI endpoints are disabled (they return 503).

The project is also an experiment in how it is built: **AI-first, human-led, open by design.** AI agents do much of the implementation, testing and documentation; people set direction, review every change and remain accountable for it. AI involvement is disclosed in pull requests and in `Co-Authored-By` commit trailers (see [`CONTRIBUTING.md`](CONTRIBUTING.md#ai-assisted-contributions)).

## Quickstart

Requirements: Node.js 22 or newer (`.nvmrc`), npm and git.

```bash
git clone https://github.com/chitva-ai/chitva-ai.git
cd chitva-ai
npm run setup      # installs dependencies, creates .env from .env.example, checks your environment
npm run dev        # http://localhost:3000  (PORT=... to change)
```

`npm run doctor` re-checks your environment at any time and says what to fix. With the dev server running, `curl http://localhost:3000/api/health` from a second terminal should return `{"ok":true,…}`.

AI is optional. The canvas, the guided first run and export work without it. To enable AI synthesis, put a Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey) in `GEMINI_API_KEY` in `.env` and restart. `.env` is git-ignored; never commit a real key.

Before you open a pull request, run the same gate CI runs:

```bash
npm run check      # lint, tests, build, design-token guard, production smoke test (+ website if touched)
```

It ends with an Evidence block to paste into your PR. `npm run chit -- task` lists open contribution opportunities, and `npm run chit -- task <number>` prints a brief for one, ready to hand to your AI agent. Agents get their context from [`AGENTS.md`](AGENTS.md).

`npm run eval` runs the synthesis quality eval against a running server (`EVAL_BASE_URL=http://localhost:3000`; the server needs a Gemini key and spends tokens).

## Project structure

| Path | What lives there |
|---|---|
| `server.ts` | Express API: `GET /api/health`, `POST /api/synthesize`, `POST /api/synthesize/insights`. Serves Vite middleware in development and `dist/` in production. |
| `packages/ai/` | Server-only Gemini pipeline that turns dialogue into typed graph changes, plus structured logging. Never imported into `src/`. |
| `packages/core/` | Domain schema, Yjs CRDT store, layout, sample data, Chitanion moves (`chitanion.ts`) and the invariant tests. |
| `packages/ui/` | Design system: tokens, components and a Tailwind bridge ([README](packages/ui/README.md), spec in [`docs/design/DESIGN.md`](docs/design/DESIGN.md)). |
| `src/` | React 19 UI. State lives in `src/hooks/`; components in `src/components/`. |
| `evals/` | Black-box quality eval for the synthesis endpoint, with recorded reports. |
| `scripts/` | `chit`, the zero-dependency contributor CLI behind `npm run setup`, `doctor`, `check` and `chit -- task`. |
| `site/` | The chitvaai.com website (static Astro; its own `package.json`, see [`site/README.md`](site/README.md)). |
| `mcp/` | Chitanion MCP: explore Chitváài and find a first contribution with your own AI agent (its own `package.json`, see [`mcp/README.md`](mcp/README.md)). |
| `docs/` | Strategy, roadmap, the manifesto (`docs/MANIFESTO.md`), RFCs (`docs/rfcs/`), decision records (`docs/decisions/`), runbooks, design spec and the contributor guide. |
| `infra/`, `.github/workflows/` | CI, plus tooling for a future owned production environment ([ADR-0002](docs/decisions/0002-own-the-gcp-project.md), not in use yet). |

`packages/*` are plain directories, not separately published packages. For how the parts fit together, and how one dialogue turn becomes nodes on the canvas, see [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Contributing

Contributions are welcome, including AI-assisted ones. The website walks through the whole path, from understanding the principles to sharing what you made: [chitvaai.com/contribute](https://chitvaai.com/contribute).

1. Read [Build with us](docs/community/BUILD-WITH-US.md): why the project exists, where help matters most, and what contributors get (learning, recognition, reputation, reusable assets) and do not get (no equity, revenue share, payment or employment).
2. Read [`CONTRIBUTING.md`](CONTRIBUTING.md): setup, the quality gate, Conventional Commits, DCO sign-off (`git commit -s`) and the AI-assisted contribution policy.
3. Say hello in [Discussions](https://github.com/chitva-ai/chitva-ai/discussions/categories/introductions). [How we collaborate](docs/community/COLLABORATION.md) explains where questions, ideas and decisions go: GitHub is the record, and Slack is for quick chat.
4. Working with an AI agent? Point it at [`AGENTS.md`](AGENTS.md) (Claude Code and Gemini CLI load it automatically through `CLAUDE.md` and `GEMINI.md`). You stay accountable for what it produces.
5. Pick a [good first issue](https://github.com/chitva-ai/chitva-ai/issues?q=is%3Aopen+label%3A%22good+first+issue%22) or another [open work package](https://github.com/chitva-ai/chitva-ai/issues?q=is%3Aopen+label%3Aopportunity) (`npm run chit -- task` lists them), and comment before you start.

Please follow the [Code of Conduct](CODE_OF_CONDUCT.md). Report vulnerabilities privately as described in [`SECURITY.md`](SECURITY.md), not in public issues.

## Licence

- Code: [Apache License 2.0](LICENSE) (see also [`NOTICE`](NOTICE)).
- Documentation: [CC-BY-4.0](docs/LICENSE.md).

The Chitváài name and logo are not licensed for use as your own branding.
