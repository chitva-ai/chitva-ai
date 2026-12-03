# `packages/ui`: the Chitváài design system

> *Calm Spatial Clarity.* An unobtrusive cognitive canvas where **ink is human** and **terracotta is AI**.

The spec is [`docs/design/DESIGN.md`](../../docs/design/DESIGN.md). This package is its implementation. Spec and code are kept in sync by tests, not by memory.

## What's here

| File | Role |
|---|---|
| `tokens.css` | **The only place values live.** Colour (light, dark, OS-preference dark, forced colours), type, space, shape, elevation, motion and layers |
| `components.css` | Framework-agnostic component styles (`cv-*` classes). Used by the React app and the static website alike |
| `components.tsx` | React wrappers that add accessibility guarantees (`Button`, `IconButton`, `MenuItem`, `Kbd`, `KindTag`, `Surface`, `Wordmark`) |
| `tailwind.css` | Tailwind v4 bridge: `bg-surface`, `text-ink`, `border-hairline`, `shadow-floating`, `rounded-node`… |
| `tokens.ts` | Typed `var(--…)` references for JS/SVG renderers |
| `ui.test.ts` | Spec↔code colour parity, WCAG contrast guarantees, component a11y contracts |

## Use it

**React and Tailwind (the app).** `src/index.css`:

```css
@import "tailwindcss";
@import "../packages/ui/tokens.css";
@import "../packages/ui/tailwind.css";
@import "../packages/ui/components.css";
```

```tsx
import { Button, IconButton } from '../../packages/ui';
import { Sparkles, Undo2 } from 'lucide-react';

<IconButton label="Undo" icon={<Undo2 />} onClick={undo} />          // label is required
<Button variant="accent" icon={<Sparkles />}>Surface insights</Button> // accent = AI actions only
<div className="bg-surface text-ink shadow-floating rounded-panel" />
```

**Static HTML (the website).** Import `tokens.css` and `components.css`, then use the same classes:

```html
<button type="button" class="cv-button cv-button--primary">Try Chitváài Map</button>
<span class="cv-wordmark">Chitvá<span class="cv-wordmark__ai">ài</span></span>
```

**Theme.** Light is the default. Dark applies with `<html data-theme="dark">` (or `.dark`), or automatically when the OS prefers dark and the page hasn't set `data-theme="light"`. Add `<meta name="color-scheme" content="light dark">` to the document head.

## Rules

1. **Ink = human, accent = AI.** Never use `accent` for selection, focus or human state.
2. Put text on fills with `--on-accent` / `--on-ink`. Never hard-code white: white on terracotta is 3.4:1, below the 4.5:1 small text needs.
3. No raw hex in components. Use tokens or the Tailwind bridge.
4. A pattern used in two or more places becomes a component here.
5. To change a colour, edit `DESIGN.md` and `tokens.css` in the same PR. `npm test` fails if they disagree, or if a change breaks a contrast guarantee.

## Accessibility built in

- `:focus-visible` ring in `--focus-ring` (ink, ≥ 3:1 everywhere); `Highlight` in forced colours.
- Forced-colours mode: shadows are replaced with real borders, so boundaries never disappear.
- Motion is opt-in: press scaling only runs under `prefers-reduced-motion: no-preference`. Colour transitions are kept.
- `IconButton` cannot be built without an accessible name; decorative icons are `aria-hidden`.
- A 24px minimum hit target, including the small icon button.
