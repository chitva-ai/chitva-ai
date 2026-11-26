# DESIGN.md — Chitváài Design System

> **Design Philosophy:** *Calm Spatial Clarity.* The interface is an unobtrusive cognitive canvas—never a noisy dashboard. Every visual choice exists to reduce friction between human thought and structured understanding.

---

## 1. Design Principles

1. **Canvas First, Chrome Second:** At least 85% of the viewport belongs to the thinking space. Toolbars remain floating, minimal, and contextual.
2. **Human Authorship is Visually Distinct:** Users must instantly distinguish between what they wrote/pinned and what AI synthesized.
3. **Tactile & Warm, Never Clinical:** Replace harsh `#FFFFFF` / `#000000` contrast with warm paper tones and deep slate ink to prevent eye fatigue during long thinking sessions.
4. **Spatial Continuity:** Nodes animate smoothly along predictable paths (`180ms–240ms` ease-out) so users never lose their mental map when layouts update.

---

## 2. Color Tokens

All UI components and canvas renderers must reference semantic tokens rather than raw hex codes.

### Light Mode (Default Paper Canvas)

| Token | Hex | Usage |
| :--- | :--- | :--- |
| `--bg-canvas` | `#FAF9F6` | Primary infinite canvas & page background (Warm Off-White) |
| `--bg-surface` | `#FFFFFF` | Node cards, floating toolbars, popovers |
| `--bg-subtle` | `#F1EFEA` | Secondary panels, hover states, canvas grid dots |
| `--ink-primary` | `#1E242B` | Primary headings, node titles, high-emphasis copy |
| `--ink-secondary` | `#525D6A` | Supporting metadata, timestamps, edge labels |
| `--ink-muted` | `#8A94A0` | Placeholders, subtle connectors, inactive controls |
| `--border-hairline` | `#E2DFD7` | `1px` node borders, dividers, toolbar outlines |
| `--accent-primary` | `#D96B43` | **The *Ài* Spark:** Active focus, live AI synthesis pulse, primary CTAs |
| `--accent-secondary` | `#E0A952` | Highlighted insights, pinned decisions, warm badges |
| `--semantic-success` | `#2E7D5B` | Confirmed consensus / resolved question |
| `--semantic-warning` | `#C87D28` | Open tension / conflicting assumption |

### Dark Mode (Deep Slate Studio)

| Token | Hex | Usage |
| :--- | :--- | :--- |
| `--bg-canvas` | `#121417` | Primary dark spatial canvas |
| `--bg-surface` | `#1A1E24` | Elevated node cards & floating controls |
| `--bg-subtle` | `#232830` | Hover states & subtle containers |
| `--ink-primary` | `#F3F4F6` | Primary text & active node headers |
| `--ink-secondary` | `#9CA3AF` | Secondary labels & edge annotations |
| `--border-hairline` | `#2D333D` | `1px` subtle structural borders |
| `--accent-primary` | `#E27D56` | Adjusted terracotta for WCAG AA contrast on dark surfaces |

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
* **Selected Node:** `2px` solid `--accent-primary` border.

### B. Semantic Node Types (Minimal Badges)
Keep node structures uniform; differentiate types using a compact top-left eyebrow tag (`11px` uppercase):
* `CONCEPT` — Core idea or entity (`--ink-secondary`)
* `DECISION` — Agreed conclusion (`--semantic-success`)
* `QUESTION` — Unresolved inquiry (`--semantic-warning`)
* `INSIGHT` — Cross-connection surfaced by AI (`--accent-primary`)

### C. Edges & Connectors
* **Style:** Smooth cubic Bézier curves (`1.5px` stroke width).
* **Default Edge:** `--ink-muted` (`#8A94A0`) with optional centered pill label (`--bg-canvas` background so text never clashes with the line).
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

## 7. Ready-to-Use CSS Variables (`tokens.css`)

```css
:root {
  --bg-canvas: #FAF9F6;
  --bg-surface: #FFFFFF;
  --bg-subtle: #F1EFEA;
  --ink-primary: #1E242B;
  --ink-secondary: #525D6A;
  --ink-muted: #8A94A0;
  --border-hairline: #E2DFD7;
  --accent-primary: #D96B43;
  --accent-secondary: #E0A952;
  --semantic-success: #2E7D5B;
  --semantic-warning: #C87D28;

  --radius-node: 12px;
  --radius-control: 8px;
  --shadow-node: 0 2px 8px rgba(30, 36, 43, 0.05), 0 0 0 1px var(--border-hairline);
  --shadow-floating: 0 8px 24px rgba(30, 36, 43, 0.10), 0 0 0 1px var(--border-hairline);
}

[data-theme="dark"] {
  --bg-canvas: #121417;
  --bg-surface: #1A1E24;
  --bg-subtle: #232830;
  --ink-primary: #F3F4F6;
  --ink-secondary: #9CA3AF;
  --ink-muted: #6B7280;
  --border-hairline: #2D333D;
  --accent-primary: #E27D56;
  --accent-secondary: #E5B567;
  --semantic-success: #3FA076;
  --semantic-warning: #DC923B;
}
```
