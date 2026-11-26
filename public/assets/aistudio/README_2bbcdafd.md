# Chitváài (`chitva-ai`)

> **Conscious Intelligence.** AI-native environments that amplify human intelligence—starting with live visual conversation mapping.

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](#license)
[![Docs](https://img.shields.io/badge/Brand-BRAND.md-d96b43.svg)](./BRAND.md)
[![Naming](https://img.shields.io/badge/Naming-NAMING.md-1e242b.svg)](./NAMING.md)
[![Design](https://img.shields.io/badge/Design-DESIGN.md-e0a952.svg)](./DESIGN.md)

---

## 1. Overview & Vision

**Chitvá ài** (stylized **Chitváài**) bridges **Chitvá** (*चित्वा*, Sanskrit for *gathered awareness / arranged thought*) and **Ài** (*爱*, Mandarin for *care* + *AI*).

* **Long-Term Vision:** Build AI-native cognitive tools that sharpen human reasoning, preserve human agency, and make complex systems thinking visible.
* **Foundation Product (`Chitváài Map`):** Turns live, unstructured human dialogue into interactive, evolving 2D visual maps in real time—without interrupting conversational flow.

---

## 2. Core Principles

1. **Amplification Over Automation:** AI structures and connects ideas; humans retain authorship and final judgment.
2. **Clarity Without Friction:** Spatial, low-latency canvas interactions that keep focus on the room, not the UI.
3. **Living Structure:** Concepts, decisions, and open questions evolve dynamically as dialogue unfolds.
4. **Human-Centric Care (*Ài*):** Calm aesthetics, zero notification noise, and predictable state transitions.

---

## 3. Repository & Monorepo Architecture

Following [`NAMING.md`](./NAMING.md), all directories and packages use lowercase `kebab-case` under the `@chitva-ai` scope:

```text
chitva-ai/
├── apps/
│   ├── web/                  # Marketing & vision site (chitvaai.dev)
│   └── map/                  # Foundation visual conversation canvas (app.chitvaai.dev)
├── packages/
│   ├── core/                 # Graph schema, layout engine & real-time state sync (@chitva-ai/core)
│   ├── ai/                   # Gemini API streaming parsers & intent extractors (@chitva-ai/ai)
│   └── ui/                   # Design tokens, spatial nodes & canvas primitives (@chitva-ai/ui)
├── docs/                     # Architecture Decision Records (ADRs) & guides
├── BRAND.md                  # Brand strategy, etymology & voice guidelines
├── DESIGN.md                 # Visual tokens, spatial rules & component specs
├── NAMING.md                 # Canonical brand, domain & engineering naming rules
└── README.md                 # Project entry point & local setup
```

---

## 4. Quick Start (Local Development)

### Prerequisites
* **Node.js** `>= 20.x` & **pnpm** `>= 9.x`
* **Google Gemini API Key** (from Google AI Studio)

### Installation

```bash
# 1. Clone the repository
git clone https://github.com/chitva-ai/chitva-ai.git
cd chitva-ai

# 2. Install workspace dependencies
pnpm install

# 3. Configure environment variables
cp .env.example .env.local
```

### Environment Variables (`.env.local`)
Per [`NAMING.md`](./NAMING.md), prefix all environment keys with `CHITVA_AI_`:

```env
CHITVA_AI_ENV=development
CHITVA_AI_GEMINI_API_KEY=your_gemini_api_key_here
NEXT_PUBLIC_CHITVA_AI_APP_URL=http://localhost:3000
```

### Run Development Servers

```bash
# Start all workspace apps in parallel
pnpm dev

# Or run only the foundation canvas app
pnpm --filter @chitva-ai/map dev
```

---

## 5. Development Workflow & Conventions

* **Canonical Naming:** Read [`NAMING.md`](./NAMING.md) before creating new repos, cloud projects, or environment variables.
* **UI & Tokens:** Never hardcode hex values or ad-hoc spacing; consume tokens defined in [`DESIGN.md`](./DESIGN.md).
* **Copywriting:** Follow the lucid, non-hype voice rules in [`BRAND.md`](./BRAND.md) for all empty states, tooltips, and error messages.

### Useful Scripts

| Command | Description |
| :--- | :--- |
| `pnpm dev` | Starts local development servers with hot reload |
| `pnpm build` | Builds all apps and shared packages |
| `pnpm lint` | Runs ESLint and strict TypeScript type-checking |
| `pnpm test` | Executes unit and graph-state integration tests |

---

## 6. Roadmap (Foundation -> Ecosystem)

- [x] **Phase 0 — Brand & Architecture:** Establish `BRAND.md`, `NAMING.md`, `DESIGN.md`, and core graph schema.
- [ ] **Phase 1 — Live Conversation Canvas (`Chitváài Map`):** Real-time audio/text stream to 2D node-edge synthesis with manual human overrides.
- [ ] **Phase 2 — Multiplayer & Shared Memory:** Collaborative spatial sessions, decision logs, and exportable knowledge graphs.
- [ ] **Phase 3 — Cognitive Ecosystem:** Expand into `Chitváài Synthesis` and `Chitváài Studio` for deeper systems thinking.

---

## 7. Governance Documents

* [`BRAND.md`](./BRAND.md) — Brand essence, mission, values, and verbal identity.
* [`NAMING.md`](./NAMING.md) — Three-tier naming specification across brand, web, and code.
* [`DESIGN.md`](./DESIGN.md) — Design system tokens, spatial canvas mechanics, and accessibility standards.
