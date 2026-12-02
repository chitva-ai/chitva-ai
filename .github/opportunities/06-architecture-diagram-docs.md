# First contribution: architecture diagram and data-flow doc

**Suggested labels:** `opportunity`, `documentation`, `good first issue`
**Size:** S  **Good first issue:** yes

## Context
New contributors have a short architecture table in `README.md` and a layout list in `CLAUDE.md`, but no diagram. The only longer architecture text is a stale AI Studio copy (`public/assets/aistudio/ARCHITECTURE_*.md`) that describes a planned monorepo (`apps/map`, `apps/web`) that does not exist yet.

## Problem
It takes too long to see how a dialogue turn becomes nodes on the canvas.

## Acceptance criteria
- [ ] Add `docs/ARCHITECTURE.md` with a diagram (Mermaid in a fenced block renders on GitHub; no binary images needed) showing: browser UI (`src/`), the Yjs store (`packages/core/crdt.ts`) and localStorage persistence, the Express API (`server.ts`) with its endpoints, and the Gemini pipeline (`packages/ai/synthesis.ts`).
- [ ] A short step-by-step data flow for one dialogue turn: request, typed `GraphDeltaOp[]` response, how deltas are applied, and where the invariants (`isHumanProtected`, promotion on accept/drag, dismissed titles) are enforced.
- [ ] Every claim is verified against the code; link file paths. Describe what exists today, not the planned monorepo.
- [ ] Link the new doc from `README.md`.
- [ ] Docs are CC-BY-4.0 (already covered by `docs/LICENSE.md`).
- [ ] Sign off your commit (`git commit -s`).

## Pointers
- `server.ts`, `packages/ai/synthesis.ts`, `packages/core/crdt.ts`, `src/hooks/useChitvaStore.ts`, `src/lib/api.ts`

## Skills
Reading TypeScript, technical writing. No prior experience with the project needed.
