# Chitváài Map (`chitva-ai`): context for coding agents

This file orients AI coding agents (and humans) working in this repository. The rules in [`CONTRIBUTING.md`](CONTRIBUTING.md) apply to agent-assisted work too: a human submits, reviews and signs off every change.

Single-app Vite + React 19 + Express project, originally created in Google AI Studio. Not a monorepo: `packages/*` are plain directories.
Design system: spec `docs/design/DESIGN.md` (canonical, v1.1), code `packages/ui/` (tokens, components, Tailwind bridge; see its README). Product direction: `docs/STRATEGY.md`, `docs/ROADMAP.md`. Maintainer-only notes go in `CLAUDE.local.md` (git-ignored).

## Commands (npm; Node ≥ 22)
- `npm run dev`: Express + Vite middleware on :3000 (`PORT=` to override). `/api/health` for liveness.
- With Gemini: provide `GEMINI_API_KEY` in your environment (never commit it; `.env*` is git-ignored). Without a key, `/api/synthesize*` returns 503; the canvas still works.
- `npm run lint` (tsc --noEmit) · `npm test` (node:test via tsx: core, ai, ui) · `npm run build` (→ `dist/`, `build/server.mjs`)
- Gate before commit: `npm run lint && npm test && npm run build`
- Website: `cd site && npm run check && npm test && npm run build && npm run budget` (separate `package.json`; never install site deps at the root).

## Layout
- `server.ts`: Express API, `POST /api/synthesize`, `POST /api/synthesize/insights`; serves Vite in dev, `dist/` in prod.
- `packages/ai/synthesis.ts`: server-only Gemini pipeline → typed `GraphDeltaOp[]`. Never import into `src/`.
- `packages/core/`: schema, Yjs CRDT store (`crdt.ts`), layout, seeds, Chitanion guided moves (`chitanion.ts`), tests.
- `packages/ui/`: design system. `tokens.css` (only place values live), `components.css` (`cv-*`), `components.tsx` (Button, IconButton, MenuItem…), `tailwind.css` (`bg-surface`, `text-ink`…).
- `src/`: React UI; state via `src/hooks/useChitvaStore.ts` (localStorage-persisted Yjs) and `src/hooks/useChitanion.ts`.
- `site/`: chitvaai.com (static Astro, tokens only; works without JS; small inline scripts for the theme menu and command palette). Origins explorer + optional lazy 3D view: `site/src/lib/growth.ts`, `docs/design/WEBSITE-EXPERIENCE.md`. Gate: `cd site && npm run check && npm test && npm run build && npm run budget`.

## Invariants (tested; keep green)
- AI never overwrites `human` / `ai_verified` / pinned nodes (`isHumanProtected`).
- Accepting or dragging an AI draft promotes it to `ai_verified` and pins it.
- Dismissed AI titles are never re-proposed.
- Chitcode moves run only on explicit user action, as one Yjs transaction, and are undoable.
- No hardcoded hex in components; consume tokens. Text on terracotta uses `--on-accent` (never white).
- `docs/design/DESIGN.md` colour tables == `packages/ui/tokens.css`; contrast guarantees hold (`packages/ui/ui.test.ts`).

## Known gaps
Tracked as GitHub issues #16–#21 and in `docs/ROADMAP.md` (bundle size, eval coverage, env var prefix, keyboard/ARIA traversal, provenance label naming, architecture doc).
