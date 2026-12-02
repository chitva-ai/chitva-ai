# Chitváài Map

An open-source, AI-native canvas that turns a live conversation into a visual map of ideas, decisions, open questions and tensions, while keeping the human in charge of what stays on the map.

**Live app:** https://app.chitvaai.com

> **Status: early and experimental.** This is a single-app prototype (exported from Google AI Studio) that is being turned into a proper open-source project. Expect rough edges, missing features and breaking changes. See [`docs/STATUS.md`](docs/STATUS.md) for what is verified and what is planned.

## What it does today

- A spatial canvas of typed nodes (`concept`, `decision`, `question`, `evidence`, `action`, `insight`) joined by typed edges (`supports`, `contradicts`, `branches_from`, `resolves`, `depends_on`, `relates_to`).
- You type (or dictate) dialogue turns; a server-side Gemini pipeline proposes graph changes as typed deltas (`ADD_NODE`, `PROPOSE_EDGE`, `MERGE_CONCEPT`, `FLAG_OPEN_QUESTION`).
- AI output is always a *draft*. The core rules, enforced by tests:
  - AI never overwrites `human`, `ai_verified` or pinned nodes.
  - Accepting or dragging an AI draft promotes it to `ai_verified` and pins it.
  - Dismissed AI titles are never re-proposed.
- The map is a Yjs CRDT document persisted in your browser's localStorage, with export to Markdown and JSON.

Without a Gemini API key the canvas still works; only the AI endpoints are disabled (they return 503).

## Quickstart (about 5 minutes)

Requirements: Node.js 22 or newer and npm.

```bash
git clone https://github.com/chitva-ai/chitva-ai.git
cd chitva-ai
npm ci
npm run dev        # http://localhost:3000  (PORT=... to change)
```

To enable AI synthesis, get a Gemini API key from Google AI Studio, copy `.env.example` to `.env` and set `GEMINI_API_KEY` there. `.env` is git-ignored; never commit a real key.

Liveness check: `curl http://localhost:3000/api/health`.

Before opening a PR, run the quality gate:

```bash
npm run lint && npm test && npm run build
```

Other scripts: `npm run eval` runs the synthesis quality eval against a running server (`EVAL_BASE_URL=http://localhost:3000`, needs a Gemini key on that server).

## Architecture map

| Path | What lives there |
|---|---|
| `server.ts` | Express API: `GET /api/health`, `POST /api/synthesize`, `POST /api/synthesize/insights`. Serves Vite middleware in dev and `dist/` in production. |
| `packages/ai/` | Server-only Gemini pipeline that turns dialogue into typed `GraphDeltaOp[]`, plus structured logging. Never import it into `src/`. |
| `packages/core/` | Domain schema, Yjs CRDT store (`crdt.ts`), layout, seed data and the invariant tests. |
| `packages/ui/tokens.css` | Design tokens (colours, spacing, type). |
| `src/` | React 19 UI. State lives in `src/hooks/useChitvaStore.ts`; components are in `src/components/`. |
| `evals/` | Black-box quality eval for the synthesis endpoint, with recorded reports. |
| `infra/`, `.github/workflows/` | Cloud Run bootstrap script, CI (lint, test, build) and a manual deploy workflow. |
| `docs/` | Status, decision records (`docs/decisions/`), runbooks, learning log. |

Not yet a monorepo: `packages/*` are plain directories, not separately published packages. `public/assets/aistudio/*` are stale copies of earlier brand/design documents and may disagree with current code.

## Contributing

Contributions are welcome, including AI-assisted ones. Read [`CONTRIBUTING.md`](CONTRIBUTING.md) first; it covers setup, the quality gate, DCO sign-off, and what contributors do and do not get. Scoped tasks are tracked as issues using the "Contribution opportunity" template. Please follow the [Code of Conduct](CODE_OF_CONDUCT.md). Report vulnerabilities privately as described in [`SECURITY.md`](SECURITY.md).

## Licence

- Code: [Apache License 2.0](LICENSE) (see also [`NOTICE`](NOTICE)).
- Documentation: [CC-BY-4.0](docs/LICENSE.md).
