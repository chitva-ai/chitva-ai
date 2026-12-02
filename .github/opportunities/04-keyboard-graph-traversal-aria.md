# Keyboard graph traversal and an ARIA tree for the canvas

**Suggested labels:** `opportunity`, `accessibility`, `frontend`
**Size:** L  **Good first issue:** no

## Context
The design spec (section 6, "Interaction, Motion & Accessibility"; currently available only as a stale copy at `public/assets/aistudio/DESIGN_*.md`) promises: "Support full keyboard traversal across canvas nodes (`Arrow` keys to traverse graph topology) and screen-reader ARIA tree equivalents for the spatial map" (WCAG 2.1 AA).

What exists today (verified in code):
- Each `NodeCard` is focusable (`tabIndex={0}`), has `role="article"` and a descriptive `aria-label` including authorship; `Enter` edits the title and `Tab` branches a child node (`src/components/NodeCard.tsx`).
- The canvas has an `aria-label` and a `Space`-to-pan key handler (`src/components/SpatialCanvas.tsx`); toolbar, modals and menus have labelled controls.

What does not exist: arrow-key traversal between nodes along edges, any `role="tree"` / `treeitem` (or equivalent) structure exposing the graph to screen readers, and any roving-focus management.

## Problem
Keyboard and screen-reader users can tab through nodes in DOM order but cannot follow the graph's topology (parent, child, related nodes) and have no structural description of the map.

## Acceptance criteria
- [ ] With a node focused, arrow keys move focus along edges (a documented, deterministic mapping, for example Right/Left for children/parent, Up/Down for siblings) and the canvas scrolls the focused node into view.
- [ ] A visually hidden or toggleable ARIA tree (or an accessible alternative you justify) mirrors the graph: node kind, title, authorship, and relation to its parent, with correct `aria-expanded`/`aria-level` semantics for a graph that may contain cycles or multiple parents.
- [ ] Existing shortcuts (`Enter`, `Tab`, `Space`, `Cmd/Ctrl+K`) keep working; keys are ignored while editing text.
- [ ] Respects `prefers-reduced-motion`; focus is always visibly indicated using design tokens (no raw hex).
- [ ] Tested manually with a screen reader (state which) and keyboard only; pure traversal logic (next-node selection) has unit tests, ideally in `packages/core`.
- [ ] `npm run lint && npm test && npm run build` pass.

## Pointers
- `src/components/NodeCard.tsx`, `src/components/SpatialCanvas.tsx`, `src/hooks/useChitvaStore.ts`
- `packages/core/schema.ts` (`SemanticEdge`), `packages/core/layout.ts`

## Skills
React, accessibility (WAI-ARIA), keyboard interaction design.
