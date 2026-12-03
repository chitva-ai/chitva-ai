# Code-split the main JS bundle (about 530 kB)

**Suggested labels:** `opportunity`, `performance`, `good first issue`
**Size:** S  **Good first issue:** yes

## Context
`npm run build` currently emits one JS chunk, `dist/assets/index-*.js`, of about 531.7 kB minified (about 160 kB gzip), and Vite warns that "Some chunks are larger than 500 kB". `src/App.tsx` statically imports every component, and nothing uses `React.lazy` or dynamic `import()`.

## Problem
First load downloads and parses the whole app, including modals and panels most users do not open immediately. This is the largest known performance gap in `CLAUDE.md`.

## Acceptance criteria
- [ ] Rarely-used UI (for example `ExportModal`, `CommandPalette`, `InspectorPanel`, `FoundationBanner` note) loads via `React.lazy` + `Suspense` with a non-jarring fallback.
- [ ] Optionally split vendor code (`react`, `motion`, `yjs`, `lucide-react`) with `build.rollupOptions` / manual chunks.
- [ ] No chunk over 500 kB in `npm run build` output, or a short note in the PR explaining what remains and why.
- [ ] Before and after sizes (raw and gzip) are posted in the PR.
- [ ] `npm run lint && npm test && npm run build` pass; the app behaves identically (open each lazy component manually).

## Pointers
- `src/App.tsx` (imports at the top), `vite.config.ts`, `src/components/*`
- Note: the config contains a plugin and dev-server settings marked "do not modify" (AI Studio compatibility); change only the `build` section.

## Skills
React, Vite/Rollup.
