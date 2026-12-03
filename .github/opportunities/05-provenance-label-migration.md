# Resolve provenance label mismatch (ai_suggested / ai_verified vs ai-proposed / human-verified)

**Suggested labels:** `opportunity`, `tech-debt`, `needs-decision`
**Size:** M  **Good first issue:** no

## Context
Code uses `AuthorshipState = 'human' | 'ai_suggested' | 'ai_verified'` (`packages/core/schema.ts`). `CLAUDE.md` lists the mismatch with the foundation context document, which names the states `ai-proposed` and `human-verified`. The foundation document is not in this repository, so first confirm which names are intended.

The current values are used in many places:
- Core: `schema.ts`, `crdt.ts` (promotion logic), `seed.ts`, `core.test.ts`
- AI: `packages/ai/synthesis.ts` (response schema descriptions and prompt rules mention `ai_suggested` / `ai_verified` literally)
- UI: `NodeCard.tsx`, `InspectorPanel.tsx`, `TopBar.tsx`, `SpatialCanvas.tsx`
- Eval: `evals/synthesis.eval.ts`
- Persisted data: Yjs snapshots in users' localStorage and JSON exports contain the old strings.

## Problem
Two vocabularies for the same concept cause confusion and risk silent bugs. Note that `ai_verified` and `human-verified` are not necessarily identical in meaning (a human accepted an AI draft versus a human authored it), so a rename may need a semantic decision, not a find-and-replace.

## Proposal (to be confirmed in the issue before coding)
1. Decide the canonical vocabulary and the meaning of each state (maintainer decision, recorded as an ADR in `docs/decisions/`).
2. Introduce the canonical names as the type, with a single `normalizeAuthorship()` that maps legacy values on read.
3. Migrate persisted data lazily on load (localStorage Yjs snapshot) and accept legacy values in imports; keep writing only canonical values.
4. Update the prompt/schema strings in `synthesis.ts` in the same change and re-run the eval to confirm no regression.
5. Keep the legacy reader for at least one release, then remove.

## Acceptance criteria
- [ ] ADR merged stating the canonical names and meanings.
- [ ] All source, prompts, tests and eval use canonical names; no stray legacy literals (`grep` evidence in PR).
- [ ] Loading an old localStorage snapshot and an old JSON export works (test with a fixture).
- [ ] Existing invariants tests remain green and are updated to the new names.
- [ ] `npm run lint && npm test && npm run build` pass; eval result before/after is attached if a maintainer can run it.

## Skills
TypeScript, data migration, CRDT basics.
