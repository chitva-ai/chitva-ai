# Chitváài Map (`chitva-ai`) — agent context

Single-app Vite + React 19 + Express prototype (exported from AI Studio). Not yet the pnpm monorepo described in the foundation README.
Design system: spec `docs/design/DESIGN.md` (canonical, v1.1), code `packages/ui/` (tokens, components, Tailwind bridge — see its README). Brand and naming guidelines are maintained privately; the public summaries are `docs/design/DESIGN.md` and `docs/STRATEGY.md`. Maintainer-only notes go in `CLAUDE.local.md` (git-ignored).

## Commands (npm; Node ≥ 22)
- `npm run dev` — Express + Vite middleware on :3000 (`PORT=` to override). `/api/health` for liveness.
- With Gemini: provide `GEMINI_API_KEY` in your environment (never commit it; `.env*` is git-ignored). Without a key, `/api/synthesize*` returns 503; the canvas still works.
- `npm run lint` (tsc --noEmit) · `npm test` (node:test via tsx: core, ai, ui) · `npm run build` (→ `dist/`)
- Gate before commit: `npm run lint && npm test && npm run build`

## Layout
- `server.ts` — Express API: `POST /api/synthesize`, `POST /api/synthesize/insights`; serves Vite in dev, `dist/` in prod.
- `packages/ai/synthesis.ts` — server-only Gemini pipeline → typed `GraphDeltaOp[]`. Never import into `src/`.
- `packages/core/` — schema, Yjs CRDT store (`crdt.ts`), layout, seeds, tests.
- `packages/ui/` — design system: `tokens.css` (only place values live), `components.css` (`cv-*`), `components.tsx` (Button, IconButton, MenuItem…), `tailwind.css` (`bg-surface`, `text-ink`…). `src/` — React UI; state via `src/hooks/useChitvaStore.ts` (localStorage-persisted Yjs).

## Invariants (tested — keep green)
- AI never overwrites `human` / `ai_verified` / pinned nodes (`isHumanProtected`).
- Accepting or dragging an AI draft promotes it to `ai_verified` and pins it.
- Dismissed AI titles are never re-proposed.
- No hardcoded hex in components; consume tokens. Text on terracotta uses `--on-accent` (never white).
- `docs/design/DESIGN.md` colour tables == `packages/ui/tokens.css`; contrast guarantees hold (`packages/ui/ui.test.ts`).

## Known gaps (as of 2026-11-29)
- Env var is `GEMINI_API_KEY`; NAMING.md wants `CHITVA_AI_` prefix.
- Provenance labels `ai_suggested`/`ai_verified` vs `ai-proposed`/`human-verified` in the naming guide (issue #20).
- `bun.lock` is stale; npm (`package-lock.json`) is the working lockfile.
- Main JS chunk about 530 kB (no code-splitting; issue #16).
