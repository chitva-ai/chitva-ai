# ARCHITECTURE.md — Chitváài System Architecture

> **System Philosophy:** Build a calm, low-latency, local-first cognitive engine that transforms unstructured live dialogue into structured 2D knowledge graphs—keeping humans in full authorship while AI operates as a quiet, non-disruptive synthesis partner.

---

## 1. Architectural Principles

1. **Human Authorship First (CRDTs & Provenance):** Every node and edge carries explicit provenance (`human`, `ai_suggested`, `ai_verified`). Human edits always win conflict resolution and immediately promote AI suggestions into verified knowledge.
2. **Non-Disruptive Streaming:** Live transcription and AI synthesis run asynchronously off the main UI thread. The 2D spatial canvas maintains a locked 60fps render loop regardless of token generation speed.
3. **Local-First & Offline Resilient:** Canvas state persists locally in IndexedDB with zero-latency optimistic updates, syncing to the cloud via delta-based CRDT operations.
4. **Graph-Native Data Model:** Conversations are not stored as flat chat logs. They are modeled as Directed Acyclic / Cyclic Property Graphs (`Nodes` + `Edges` + `SpatialMetadata`) capable of powering future **Chitváài** ecosystem tools (`Map`, `Graph`, `Studio`).

---

## 2. High-Level System Topology

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                        CLIENT (apps/map & apps/web)                     │
│                                                                         │
│  ┌──────────────────────┐   ┌───────────────────┐   ┌────────────────┐  │
│  │   Audio / Text In    │   │  2D Spatial Canvas│   │  Local Store   │  │
│  │ (WebAudio / WebRTC)  │   │  (React / Canvas) │   │ (IndexedDB /   │  │
│  └──────────┬───────────┘   └─────────▲─────────┘   │  Yjs CRDT)     │  │
│             │                         │             └───────▲────────┘  │
│             ▼                         │                     │           │
│  ┌────────────────────────────────────┴─────────────────────┴────────┐  │
│  │              @chitva-ai/core (Graph Engine & Layout Solver)       │  │
│  └────────────────────────────────────┬──────────────────────────────┘  │
└───────────────────────────────────────┼─────────────────────────────────┘
                                        │ WebSockets / SSE (TLS)
                                        ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                     CLOUD EDGE & API (api.chitvaai.dev)                 │
│                                                                         │
│  ┌──────────────────────┐   ┌───────────────────┐   ┌────────────────┐  │
│  │  Realtime Gateway    │   │  Synthesis Worker │   │  Auth & RBAC   │  │
│  │  (WebSocket / Sync)  │   │  (@chitva-ai/ai)  │   │  (Firebase /   │  │
│  └──────────┬───────────┘   └─────────┬─────────┘   │   JWT)         │  │
│             │                         │             └────────────────┘  │
│             ▼                         ▼                                 │
│  ┌──────────────────────┐   ┌────────────────────────────────────────┐  │
│  │  Graph Persistence   │   │           Gemini API Pipeline          │  │
│  │  (Firestore / PG)    │   │  • Live Turn Segmentation              │  │
│  └──────────────────────┘   │  • Entity & Claim Extraction           │  │
│                             │  • Semantic Edge & Tension Detection   │  │
│                             └────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Core Subsystems & Monorepo Mapping

### 3.1 `@chitva-ai/core` — Graph & Spatial Layout Engine
* **Responsibility:** Pure TypeScript domain logic with zero UI framework dependencies.
* **Graph Primitives:**
  * `ThoughtNode`: Represents an atomic unit of meaning (`concept`, `decision`, `question`, `evidence`, `action`).
  * `SemanticEdge`: Typed relationships (`supports`, `contradicts`, `branches_from`, `resolves`, `depends_on`).
  * `CanvasViewport`: Manages camera pan/zoom, spatial indexing (R-Tree / Quadtree for viewport culling), and collision-free node placement.
* **Incremental Layout Solver:** Uses constrained force-directed / hierarchical DAG positioning so newly synthesized AI nodes appear adjacent to their parent context without violently shifting nodes the user is actively reading or dragging.

### 3.2 `@chitva-ai/ai` — Cognitive Synthesis Pipeline (Gemini API)
* **Responsibility:** Prompt orchestration, structured JSON schema enforcement, and semantic diffing.
* **Three-Stage Cognitive Loop:**
  1. **Turn Buffer & Diarization:** Aggregates streaming transcript chunks or manual notes into coherent semantic windows (debounced by pause detection or token thresholds).
  2. **Structured Extraction (Gemini Flash):** Extracts candidate `ThoughtNodes` and `SemanticEdges` using strict structured outputs (`responseSchema`), linking each node back to exact source transcript timestamps/utterances.
  3. **Graph Reconciliation & Deduplication:** Compares incoming extractions against existing canvas nodes via embedding similarity so recurring ideas enrich existing nodes rather than cluttering the map with duplicates.

### 3.3 `apps/map` — Chitváài Map Client
* **Responsibility:** Interactive spatial workspace (`map.chitvaai.dev`).
* **Rendering Strategy:** Hybrid DOM + HTML5 Canvas / SVG layer. Edges and background grid render on hardware-accelerated Canvas/SVG; active interactive cards render as accessible, keyboard-navigable DOM elements synced to viewport transforms.
* **State Synchronization:** Uses **Yjs** (or Automerge) CRDT documents for real-time multiplayer collaboration and seamless merging of concurrent human edits + AI synthesis streams.

### 3.4 `apps/web` — Brand & Documentation Portal
* **Responsibility:** Public landing page, manifesto, and interactive product demos (`chitvaai.dev`). Built with static-first rendering (Astro / Next.js) for sub-second load times and strong SEO.

---

## 4. Canonical Data Schema

Every entity in the **Chitváài** graph follows a strict TypeScript contract defined in `@chitva-ai/core`:

```typescript
export type AuthorshipState = 'human' | 'ai_suggested' | 'ai_verified';

export type NodeKind =
  | 'concept'
  | 'decision'
  | 'question'
  | 'evidence'
  | 'action';

export interface ThoughtNode {
  id: string;                 // UUIDv7 (time-ordered)
  mapId: string;
  kind: NodeKind;
  title: string;              // Concise, scannable headline (<= 80 chars)
  summary?: string;           // Optional distilled context
  authorship: AuthorshipState;
  position: {
    x: number;
    y: number;
    pinned: boolean;          // True once manually moved by a human
  };
  provenance: {
    createdBy: string;        // User ID or 'gemini-synthesis-v1'
    sourceTurnIds: string[];  // Traceability to raw dialogue
    confidence?: number;      // 0.0 - 1.0 for AI-suggested nodes
  };
  createdAt: string;          // ISO-8601
  updatedAt: string;          // ISO-8601
}

export interface SemanticEdge {
  id: string;
  mapId: string;
  sourceId: string;
  targetId: string;
  relation: 'supports' | 'contradicts' | 'branches_from' | 'resolves' | 'relates_to';
  authorship: AuthorshipState;
  label?: string;
}
```

---

## 5. Realtime Data Flow (Live Conversation Mapping)

1. **Capture:** User speaks into microphone (captured via WebAudio API -> Opus/PCM chunks) or types quick thoughts directly onto the canvas.
2. **Transcribe & Stream:** Audio streams over WebSocket to the Realtime Gateway, producing interim and final speaker-attributed transcript turns.
3. **Synthesize (Async):** The Synthesis Worker passes the rolling context window + compact graph summary to **Gemini**, requesting incremental graph deltas (`ADD_NODE`, `UPDATE_NODE`, `ADD_EDGE`).
4. **Visual Staging:** New AI nodes enter the CRDT state with `authorship: 'ai_suggested'` (rendered with the dashed Terracotta `#D96B43` border defined in `DESIGN.md`).
5. **Human Curation:**
   * Dragging, editing, or clicking **Accept** transitions the node to `ai_verified` (solid neutral border) and sets `position.pinned = true`.
   * Dismissing removes the suggestion and feeds a negative signal into the session's synthesis context so the model adapts to the group's focus.

---

## 6. Security, Privacy & Governance

* **Ephemeral Audio Processing:** Raw audio streams are processed in memory for transcription and discarded immediately unless explicit session recording is enabled by the workspace owner.
* **Tenant & Map Isolation:** All Firestore / database queries enforce strict workspace-level RBAC rules; users only access maps they own or were explicitly invited to.
* **Zero Training on User Maps:** API calls to Gemini use enterprise/paid data-governance endpoints where user conversations and maps are never used to train foundation models.
* **Secret Hygiene:** All provider credentials (`CHITVA_AI_GEMINI_KEY`, Firebase Admin keys) live exclusively on server/edge workers—never exposed in client bundles.

---

## 7. Infrastructure & Deployment Topology

| Component | Target Platform | Identifier (`NAMING.md`) | Notes |
| :--- | :--- | :--- | :--- |
| **Marketing Site** | Vercel | `chitva-ai-web` | Deployed to `chitvaai.dev` |
| **Mapping App** | Vercel | `chitva-ai-map` | Deployed to `map.chitvaai.dev` |
| **Realtime & AI API** | GCP Cloud Run | `chitva-ai-api-prod` | Auto-scaling WebSocket + SSE containers |
| **Database & Auth** | Firebase / GCP | `chitva-ai-prod` | Firestore for CRDT snapshots & metadata |
| **CI/CD Pipeline** | GitHub Actions | `github.com/chitva-ai/chitva-ai` | Runs typecheck, unit tests, and lint on PR |

---

## 8. Scalability Path (Beyond Conversation Mapping)

Because `@chitva-ai/core` decouples **graph state** from **input modality**, expanding into the broader **Chitváài** ecosystem requires adding new ingestion adapters rather than rewriting the engine:

* **Phase 1 — Chitváài Map:** Live audio/text dialogue -> 2D spatial conversation map.
* **Phase 2 — Chitváài Graph:** Cross-session semantic linking -> persistent personal & team knowledge graph across multiple maps and documents.
* **Phase 3 — Chitváài Studio:** Multi-agent reasoning & systems simulation -> interactive scenario modeling where humans and specialized AI perspectives stress-test complex decisions together.
