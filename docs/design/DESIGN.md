# DESIGN.md — Chitváài Design System (v1.1)

> **Canonical spec.** Code lives in [`packages/ui`](../../packages/ui/). Colour values in the tables below are enforced against `packages/ui/tokens.css` by `npm test` (parity + WCAG contrast), so spec and code cannot silently drift.

> **Design Philosophy:** *Calm Spatial Clarity.* The interface is an unobtrusive cognitive canvas—never a noisy dashboard. Every visual choice exists to reduce friction between human thought and structured understanding.

---

## 1. Design Principles

1. **Canvas First, Chrome Second:** At least 85% of the viewport belongs to the thinking space. Toolbars remain floating, minimal, and contextual.
2. **Human Authorship is Visually Distinct:** Users must instantly distinguish between what they wrote/pinned and what AI synthesized.
3. **Tactile & Warm, Never Clinical:** Never pair pure `#000000` ink with a pure `#FFFFFF` canvas; use warm paper tones and deep slate ink to prevent eye fatigue during long thinking sessions. White is reserved for elevated surfaces (`--bg-surface`) floating on the warm canvas.
4. **Spatial Continuity:** Nodes animate smoothly along predictable paths (`180ms–240ms` ease-out) so users never lose their mental map when layouts update.

---

## 2. Color Tokens

**This file is the single source of truth for color values.** The brand guide defines what the colors *mean* (identity, wordmark, emblem) and references these tokens; it never introduces its own hex values. Change a value here and in `packages/ui/tokens.css` in the same PR — the parity test fails otherwise.

All UI components and canvas renderers must reference semantic tokens rather than raw hex codes.

### Color Semantics (from the Two-Tone Wordmark)
The wordmark **`Chitvá`** (ink) + **`ài`** (terracotta) is the product's color language:
* **`--ink-primary` = human.** Human-authored and pinned content, selection, focus, and structure.
* **`--accent-primary` = AI activity.** On the canvas it is **reserved** for live synthesis, AI-suggested nodes and links, and AI-surfaced insights—never for human state or selection, so users can always tell what the AI proposed from what they own.
* **`--accent-secondary` = warmth, not state.** Decorative fills and badge backgrounds only; light-mode gold is `2.0:1` on canvas, so never use it for text or as the sole indicator of state.

### Light Mode (Default Paper Canvas)

| Token | Hex | Usage |
| :--- | :--- | :--- |
| `--bg-canvas` | `#FAF9F6` | Primary infinite canvas & page background (Warm Off-White) |
| `--bg-surface` | `#FFFFFF` | Elevated surfaces: node cards, floating toolbars, popovers |
| `--bg-subtle` | `#F1EFEA` | Secondary panels, pills, hover states |
| `--ink-primary` | `#1E242B` | **Wordmark `Chitvá`**, left emblem hemisphere, headings, node titles (`15.6:1` on surface) |
| `--ink-secondary` | `#525D6A` | Supporting metadata, timestamps, edge labels, badge labels (`6.4:1` on canvas) |
| `--ink-muted` | `#838D99` | Non-text only: default connectors, grid dots, inactive control glyphs (`3.2:1` on canvas) |
| `--border-hairline` | `#E2DFD7` | `1px` node borders, dividers, toolbar outlines |
| `--accent-primary` | `#D96B43` | **The *Ài* Spark — wordmark `ài`**, right emblem contour, live AI synthesis, AI-suggested nodes & links. `3.25:1` on canvas: large text (≥ 24px / ≥ 19px bold) and non-text only |
| `--accent-secondary` | `#E0A952` | Soft Saffron: botanical emblem fills, decorative highlights, badge backgrounds (non-text) |
| `--semantic-success` | `#2E7D5B` | Confirmed consensus / resolved question |
| `--semantic-warning` | `#C87D28` | Open tension / conflicting assumption (non-text indicators; `3.3:1`) |
| `--on-accent` | `#1E242B` | Text & icons on `--accent-primary` fills (`4.57:1`). White on terracotta is only `3.4:1` — never use it for small text |
| `--on-ink` | `#FFFFFF` | Text & icons on `--ink-primary` fills |

### Dark Mode (Deep Slate Studio)

| Token | Hex | Usage |
| :--- | :--- | :--- |
| `--bg-canvas` | `#121417` | Primary dark spatial canvas |
| `--bg-surface` | `#1A1E24` | Elevated node cards & floating controls |
| `--bg-subtle` | `#232830` | Hover states, pills & subtle containers |
| `--ink-primary` | `#F3F2EE` | **Wordmark `Chitvá`**, left emblem hemisphere, primary text (warm off-white; `14.9:1` on surface) |
| `--ink-secondary` | `#9CA3AF` | Secondary labels & edge annotations |
| `--ink-muted` | `#6B7280` | Non-text connectors, grid dots, inactive glyphs |
| `--border-hairline` | `#2D333D` | `1px` subtle structural borders |
| `--accent-primary` | `#E57A54` | **Wordmark `ài`** & AI activity; brightened terracotta for dark surfaces (`6.4:1` on canvas, `5.8:1` on surface) |
| `--accent-secondary` | `#E8B665` | Soft Saffron for dark surfaces |
| `--semantic-success` | `#3FA076` | Confirmed consensus / resolved question |
| `--semantic-warning` | `#DC923B` | Open tension / conflicting assumption |
| `--on-accent` | `#121417` | Text & icons on `--accent-primary` fills (`6.4:1`) |
| `--on-ink` | `#121417` | Text & icons on `--ink-primary` fills |

---

## 3. Typography

* **Display & Brand Wordmark:** `Plus Jakarta Sans` or `Inter` (SemiBold `600`, tight tracking `-0.02em`)
* **UI & Node Body:** `Inter` (Regular `400` / Medium `500`, clean legibility at small zoom levels)
* **Code, IDs & Shortcuts:** `JetBrains Mono` (Regular `400`)

### Type Scale

| Role | Size / Line Height | Weight | Tracking |
| :--- | :--- | :--- | :--- |
| **Hero / Display** | `40px` / `48px` | `600` | `-0.025em` |
| **Section Heading** | `24px` / `32px` | `600` | `-0.015em` |
| **Node Title** | `15px` / `20px` | `600` | `-0.01em` |
| **Node Body / UI** | `14px` / `20px` | `400` | `0em` |
| **Caption / Edge Label** | `12px` / `16px` | `500` | `+0.01em` |
| **Keyboard Hint** | `11px` / `14px` | `500` | `+0.02em` |

---

## 4. Spatial Grid, Spacing & Elevation

* **Base Unit:** `4px` scale (`4`, `8`, `12`, `16`, `24`, `32`, `48`, `64`).
* **Canvas Background Grid:** Subtle dot matrix (`1.5px` dots spaced at `24px` intervals in `--ink-muted` at `25%` opacity).
* **Border Radii:**
  * **Canvas Nodes:** `12px`
  * **Floating Toolbars / Pills:** `9999px` (full pill) or `14px` (panel)
  * **Buttons & Inputs:** `8px`
* **Elevation (Shadows):** Keep shadows soft and warm (`rgba(30, 36, 43, 0.06)`):
  * `--shadow-node`: `0 2px 8px rgba(30, 36, 43, 0.05), 0 0 0 1px var(--border-hairline)`
  * `--shadow-floating`: `0 8px 24px rgba(30, 36, 43, 0.10), 0 0 0 1px var(--border-hairline)`

---

## 5. Spatial Canvas Component Rules (`Chitváài Map`)

### A. Node States & Authorship Cues
Every node on the 2D canvas communicates its origin and status without clutter:

* **Human-Created / Pinned Node:** Solid `1.5px` border (`--ink-primary`), crisp `--bg-surface` fill. Indicates verified human input.
* **AI-Synthesized Draft Node:** `1px` dashed border (`--accent-primary` at `60%` opacity) with a subtle `--accent-primary` indicator dot until accepted or edited by a human.
* **Active / Live Streaming Node:** Soft outer ring (`0 0 0 3px rgba(217, 107, 67, 0.18)`) showing where new dialogue is currently being mapped.
* **Selected Node:** `2px` solid `--ink-primary` border plus a soft outer ring (`0 0 0 3px` `--ink-primary` at `12%`). Selection is a human action, so it never uses `--accent-primary`.

### B. Semantic Node Types (Minimal Badges)
Keep node structures uniform; differentiate types using a compact top-left eyebrow tag (`11px` uppercase). Small text must meet `4.5:1`, so the label is always `--ink-secondary` and the type color is carried by a `6px` leading dot:
* `CONCEPT` — Core idea or entity (dot: `--ink-secondary`)
* `DECISION` — Agreed conclusion (dot: `--semantic-success`)
* `QUESTION` — Unresolved inquiry (dot: `--semantic-warning`)
* `INSIGHT` — Cross-connection surfaced by AI (dot: `--accent-primary`)

### C. Edges & Connectors
* **Style:** Smooth cubic Bézier curves (`1.5px` stroke width).
* **Default Edge:** `--ink-muted` with optional centered pill label (`--bg-canvas` background so text never clashes with the line).
* **Inferred / AI-Suggested Link:** Dashed stroke (`4px 4px`) in `--accent-primary`.

---

## 6. Interaction, Motion & Accessibility

* **Keyboard-First Navigation:**
  * `Space + Drag`: Pan canvas
  * `Cmd/Ctrl + K`: Quick command & semantic node search
  * `Enter` on selected node: Edit text directly; `Tab`: Branch child node
* **Motion Timing:**
  * Micro-interactions (hover, toggle): `120ms ease-out`
  * Node creation & auto-layout reflow: `220ms cubic-bezier(0.22, 1, 0.36, 1)`
  * Respect `prefers-reduced-motion` by disabling spring transitions.
* **Accessibility (WCAG 2.1 AA):**
  * Maintain `>= 4.5:1` contrast ratio for all body text.
  * Support full keyboard traversal across canvas nodes (`Arrow` keys to traverse graph topology) and screen-reader ARIA tree equivalents for the spatial map.

---

## 7. Tokens in Code

`packages/ui/tokens.css` is the only place values are defined (light, dark, OS-preference dark, forced-colors). Beyond colour it carries typography (`--text-*`, `--leading-*`, `--tracking-*`), space (`--space-1…16`, 4px base), shape (`--radius-control|node|panel|pill`), elevation, motion (`--duration-micro` 120ms, `--duration-spatial` 220ms, `--ease-spatial`) and layers (`--z-*`).

Derived tokens:
* `--focus-ring` = `--ink-primary` (focus is a human action; ≥ 3:1 on every surface). Forced colors → `Highlight`.
* `--accent-wash` = 10% accent mixed into surface, for quiet AI-draft backgrounds.
* `--canvas-dot` = grid dots.

Theming: light by default; dark with `data-theme="dark"`/`.dark`, or automatically when the OS prefers dark and no explicit `data-theme="light"` is set. `color-scheme` follows so native controls match.

---

## 8. Components (`packages/ui`)

Styles are framework-agnostic CSS (`components.css`, `cv-` prefix) so the app and the static website render identically; React wrappers (`components.tsx`) add accessibility guarantees.

| Component | Purpose | Guarantees |
| :--- | :--- | :--- |
| `Button` | `primary` (ink, human weight) · `accent` (**AI actions only**) · `secondary` · `ghost`; `sm`/`md` | `type="button"` default; press scale only when motion allowed |
| `IconButton` | Icon-only actions | `label` is **required** (becomes `aria-label` + tooltip); `pressed` → `aria-pressed`; ≥ 24px target |
| `MenuItem` | Command palette / menu rows | icon, description, shortcut hint, `active` state |
| `Kbd` | Shortcut hints | mono, hint scale |
| `KindTag` | Node-type eyebrow (§5B) | label always `--ink-secondary`; type carried by the dot |
| `Surface` | Floating panels / node cards | forced-colors border replaces shadows |
| `Wordmark` | "Chitvá" ink + "ài" accent | — |

Tailwind apps can use token utilities via `packages/ui/tailwind.css`: `bg-canvas|surface|subtle`, `text-ink|ink-secondary|ink-muted`, `border-hairline`, `bg-accent`, `text-on-accent`, `shadow-node|floating`, `rounded-control|node|panel`, `font-display|mono`.

---

## 9. Governance

1. **Semantics before values.** A new color needs a meaning, not just a hex. Ink = human, accent = AI — never blur them.
2. **Change spec and code together** in one PR; `npm test` enforces color parity and the contrast ratios above.
3. **No raw hex in components** — consume tokens or utilities.
4. **Promote, don't fork.** A pattern used in ≥ 2 places becomes a `packages/ui` component.
5. **Accessibility is a release gate:** 4.5:1 body text, 3:1 non-text and focus, keyboard reachable, reduced-motion respected, forced-colors usable.

## Changelog
* **v1.1 (2026-12-02)** — Spec moved into the repo. Added `--on-accent`/`--on-ink` (fixes white-on-terracotta text at 3.4:1), focus/wash/motion/space/layer tokens, OS-preference dark mode, forced-colors mapping, component library and governance. Aligned code to spec: `--ink-muted` `#838D99`, dark `--ink-primary` `#F3F2EE`, dark `--accent-primary` `#E57A54`, body font Inter.
* **v1.0** — Calm Spatial Clarity foundation (colors, type, grid, canvas rules).
