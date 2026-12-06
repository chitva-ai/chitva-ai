# Chitváài

**Amplify human intelligence to elevate life experiences.**

[![CI](https://github.com/chitva-ai/chitva-ai/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/chitva-ai/chitva-ai/actions/workflows/ci.yml)
[![Code licence: Apache-2.0](https://img.shields.io/badge/code-Apache--2.0-blue.svg)](LICENSE)
[![Docs licence: CC BY 4.0](https://img.shields.io/badge/docs-CC--BY--4.0-lightgrey.svg)](docs/LICENSE.md)

**Chitváài Map** is an open-source, AI-native canvas that turns a live conversation into a visual map of ideas, decisions, open questions and tensions. As people talk, AI proposes structure; the people in the conversation decide what stays. Nothing the AI suggests overwrites what a person wrote, accepted or pinned, and that rule is enforced in code and covered by tests.

- **Try it:** [app.chitvaai.com](https://app.chitvaai.com)
- **Website:** [chitvaai.com](https://chitvaai.com) (also at [chitva-ai.web.app](https://chitva-ai.web.app) while the custom domain is being connected)
- **Roadmap:** [`docs/ROADMAP.md`](docs/ROADMAP.md) · **Changelog:** [`CHANGELOG.md`](CHANGELOG.md) · **Strategy:** [`docs/STRATEGY.md`](docs/STRATEGY.md)

> **Status: early and experimental.** One product (Map) is live for one person in one browser. Expect rough edges and breaking changes. Everything beyond Map is labelled *In progress* or *Exploring* in the [roadmap](docs/ROADMAP.md).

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

Requirements: Node.js 22 or newer and npm.

```bash
git clone https://github.com/chitva-ai/chitva-ai.git
cd chitva-ai
npm ci
npm run dev        # http://localhost:3000  (PORT=... to change)
```

<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:669ac4e8fbec2599e4d73bb9bf7970e83d4a22ba052009dfa149e8c4496ed96e -->

While `npm run dev` is running in the foreground, open a second terminal and run the health check:

<!-- /coderabbit-ai-generated:v1 -->

```bash
curl http://localhost:3000/api/health
```

To enable AI synthesis, get a Gemini API key from Google AI Studio, copy `.env.example` to `.env` and set `GEMINI_API_KEY` there. `.env` is git-ignored; never commit a real key.

Quality gate (CI runs the same commands on every pull request):

```bash
npm run lint && npm test && npm run build
```

`npm run eval` runs the synthesis quality eval against a running server (`EVAL_BASE_URL=http://localhost:3000`; the server needs a Gemini key).

## Project structure

| Path | What lives there |
|---|---|
| `server.ts` | Express API: `GET /api/health`, `POST /api/synthesize`, `POST /api/synthesize/insights`. Serves Vite middleware in development and `dist/` in production. |
| `packages/ai/` | Server-only Gemini pipeline that turns dialogue into typed graph changes, plus structured logging. Never imported into `src/`. |
| `packages/core/` | Domain schema, Yjs CRDT store, layout, sample data, Chitanion moves (`chitanion.ts`) and the invariant tests. |
| `packages/ui/` | Design system: tokens, components and a Tailwind bridge ([README](packages/ui/README.md), spec in [`docs/design/DESIGN.md`](docs/design/DESIGN.md)). |
| `src/` | React 19 UI. State lives in `src/hooks/`; components in `src/components/`. |
| `evals/` | Black-box quality eval for the synthesis endpoint, with recorded reports. |
| `site/` | The chitvaai.com website (static Astro; its own `package.json`, see [`site/README.md`](site/README.md)). |
| `docs/` | Strategy, roadmap, decision records (`docs/decisions/`), runbooks, design spec and the contributor guide. |
| `infra/`, `.github/workflows/` | CI, plus tooling for a future owned production environment ([ADR-0002](docs/decisions/0002-own-the-gcp-project.md), not in use yet). |

`packages/*` are plain directories, not separately published packages.

## Contributing

Contributions are welcome, including AI-assisted ones.

1. Read [Build with us](docs/community/BUILD-WITH-US.md): why the project exists, where help matters most, and what contributors get (learning, recognition, reputation, reusable assets) and do not get (no equity, revenue share, payment or employment).
2. Read [`CONTRIBUTING.md`](CONTRIBUTING.md): setup, the quality gate, Conventional Commits, DCO sign-off (`git commit -s`) and the AI-assisted contribution policy.
3. Pick a [good first issue](https://github.com/chitva-ai/chitva-ai/issues?q=is%3Aopen+label%3A%22good+first+issue%22) or another [open work package](https://github.com/chitva-ai/chitva-ai/issues?q=is%3Aopen+label%3Aopportunity), and comment before you start.

Please follow the [Code of Conduct](CODE_OF_CONDUCT.md). Report vulnerabilities privately as described in [`SECURITY.md`](SECURITY.md), not in public issues.

## Licence

- Code: [Apache License 2.0](LICENSE) (see also [`NOTICE`](NOTICE)).
- Documentation: [CC-BY-4.0](docs/LICENSE.md).

The Chitváài name and logo are not licensed for use as your own branding.
