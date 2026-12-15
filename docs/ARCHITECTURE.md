# Architecture

How Chitváài Map works today: what runs where, and how one dialogue turn becomes nodes on the canvas. This describes the code on `main`, not plans. Plans live in the [roadmap](ROADMAP.md), and the reasons behind choices live in [decision records](decisions/).

## The parts

```mermaid
flowchart TB
  subgraph Browser["Browser: React 19 app (src/)"]
    UI["Components<br/>DialoguePanel, SpatialCanvas, NodeCard,<br/>CommandPalette, ExportModal"]
    Hook["useChitvaStore<br/>(src/hooks/useChitvaStore.ts)"]
    Store["ChitvaGraphStore: Yjs document<br/>(packages/core/crdt.ts)"]
    LS[("localStorage<br/>chitva-ai-map-crdt-v1")]
    Api["HTTP client<br/>(src/lib/api.ts)"]
    UI --> Hook --> Store
    Store -- "debounced save, 150 ms" --> LS
    UI --> Api
  end

  subgraph Server["Server: Express (server.ts)"]
    Health["GET /api/health"]
    Guard["aiBudgetGuard<br/>per-client and daily limits"]
    Synth["POST /api/synthesize"]
    Insights["POST /api/synthesize/insights"]
    Guard --> Synth
    Guard --> Insights
  end

  subgraph AI["Gemini pipeline (packages/ai/, server-only)"]
    Pipe["synthesis.ts<br/>prompt, response schema, timeout ladder,<br/>normalizeRawDeltas"]
    Cost["cost.ts + limits.ts + log.ts<br/>error classes, token usage, JSON logs"]
  end

  Gemini(["Gemini API"])

  Api -- "turn + compact graph (JSON)" --> Guard
  Synth --> Pipe
  Insights --> Pipe
  Pipe --> Gemini
  Pipe -. "GraphDeltaOp[]" .-> Api
  Api -. "store.applyAIDeltas()" .-> Store
```

There is no database and there are no user accounts. Each browser owns its map, as a Yjs document, and the server keeps no map state. The server is only a gateway to the model and a host for the built app.

| Part | Responsibility |
|---|---|
| [`src/`](../src) | React UI. [`App.tsx`](../src/App.tsx) wires components to the store and the API client. |
| [`src/hooks/useChitvaStore.ts`](../src/hooks/useChitvaStore.ts) | Creates the store, restores it from localStorage (or the sample map), and saves it 150 ms after each change. |
| [`packages/core/`](../packages/core) | The domain, with no UI or network code. [`schema.ts`](../packages/core/schema.ts) holds the types and `isHumanProtected`; [`crdt.ts`](../packages/core/crdt.ts) holds the Yjs store, where every human action and every AI batch is one undoable transaction; [`layout.ts`](../packages/core/layout.ts) handles collision-free placement and edge geometry. |
| [`src/lib/api.ts`](../src/lib/api.ts) | `requestTurnSynthesis` and `requestGraphInsights`. Sends a compact view of the graph: node ids, kinds, titles, summaries and authorship; edges; and dismissed titles. Positions and the dialogue history stay in the browser. |
| [`server.ts`](../server.ts) | Express. Validates requests, applies `aiBudgetGuard` to `/api/synthesize*`, maps pipeline errors to HTTP status codes, and serves Vite in development or `dist/` in production. |
| [`packages/ai/`](../packages/ai) | The Gemini pipeline. It runs only on the server and is never imported into `src/`, so the API key never reaches the browser. |

## One dialogue turn, step by step

1. **Capture.** In [`DialoguePanel`](../src/components/DialoguePanel.tsx), a person types a turn or speaks it; speech uses the browser's Web Speech API where available. `handleSubmitDialogueTurn` in [`App.tsx`](../src/App.tsx) records it with `store.addDialogueTurn()`.
2. **Request.** `requestTurnSynthesis()` POSTs the turn (id, speaker, text) and the compact graph to `/api/synthesize`.
3. **Guard.** `aiBudgetGuard` in [`server.ts`](../server.ts) enforces per-client and daily call limits and answers `429` with `Retry-After` when a limit is reached ([ADR-0003](decisions/0003-ai-cost-controls.md)). Without `GEMINI_API_KEY`, the endpoint answers `503`.
4. **Synthesise.** `synthesizeDialogueTurn()` in [`synthesis.ts`](../packages/ai/synthesis.ts) asks Gemini for structured output against a response schema. Attempts follow a timeout ladder built by `buildAttempts()`: the primary model within 20 s, a retry only on 429/503 (when enabled), then the fallback model within 12 s ([ADR-0001](decisions/0001-bounded-gemini-latency.md)). `normalizeRawDeltas()` turns the model output into valid `GraphDeltaOp[]`: it drops items with no operation or title, maps unknown node kinds to `concept` and unknown relations to `relates_to`, and trims long titles.
5. **Respond.** The server returns typed deltas and the latency. Failures become a typed `SynthesisError`, mapped to `503` (configuration or spend cap, with `Retry-After`), `504` (timeout) or `502` (upstream or parse error). Provider text never reaches the user. Logs are single-line JSON with metadata only, never dialogue text.
6. **Apply.** The client calls `store.applyAIDeltas(result.deltas, turn.id)` ([`crdt.ts`](../packages/core/crdt.ts)). The AI can only *propose*, through four operations:

   | `GraphDeltaOp` | What it proposes |
   |---|---|
   | `ADD_NODE` | A new node of a given kind, optionally anchored to an existing node |
   | `PROPOSE_EDGE` | A relation between two nodes, referenced by id or title |
   | `MERGE_CONCEPT` | Text to append to an existing node's summary |
   | `FLAG_OPEN_QUESTION` | A new `question` node, optionally linked to a related node |

   Every delta is recorded in the map's delta log with a status: `applied`, `protected`, `deduplicated` or `skipped`. New nodes arrive as `ai_suggested` drafts, drawn with a dashed border and placed beside their anchor without overlapping existing cards.
7. **Curate.** People accept, edit, drag, pin or dismiss drafts. Each action is one Yjs transaction, so it can be undone.

Insights (`POST /api/synthesize/insights`, `synthesizeGraphInsights()`) follow the same path for the whole map, proposing cross-links and tensions as drafts.

## Where the invariants are enforced

These rules are what make the map human-owned. They are enforced in the store, not in the prompt, so a misbehaving model cannot break them. Tests in [`core.test.ts`](../packages/core/core.test.ts) keep them green.

| Invariant | Enforced in |
|---|---|
| AI never overwrites `human`, `ai_verified` or pinned nodes | `isHumanProtected()` in [`schema.ts`](../packages/core/schema.ts), checked by `applyAIDeltas()` before any `MERGE_CONCEPT`; the delta is logged as `protected` and the node is untouched |
| Accepting or dragging a draft makes it `ai_verified` and pinned | `acceptNodeSuggestion()` and `moveNodeByHuman()` in [`crdt.ts`](../packages/core/crdt.ts); accepting a node also verifies its AI edges to nodes that are not drafts |
| Dismissed titles are never proposed again | `dismissNodeSuggestion()` adds the title to the session's `dismissedTitles`; `applyAIDeltas()` skips any proposal whose title is similar to a dismissed one (similarity of 0.78 or more). The list is also sent to the model as context. |
| Duplicate ideas don't clutter the map | `applyAIDeltas()` links a proposal whose title closely matches an existing node (similarity of 0.82 or more) to that node instead of adding it (`deduplicated`) |
| People's own nodes are protected from the start | `addHumanNode()` creates nodes as `human` and pinned |

## Persistence and export

The Yjs document is encoded as base64 into `localStorage` under `chitva-ai-map-crdt-v1`. If storage is unavailable or the saved state can't be read, the app starts from the sample map. Maps export to Markdown and JSON from [`ExportModal`](../src/components/ExportModal.tsx). Text submitted for mapping is sent to the server and to Gemini; the map itself is not.

## Delivery

| What | How |
|---|---|
| Quality gate | [`ci.yml`](../.github/workflows/ci.yml) runs `npm run check` on every pull request and every push to `main` |
| Map app | Released through Google AI Studio ([runbook](runbooks/release-ai-studio.md)). An owned Cloud Run deployment is ready but deferred ([ADR-0002](decisions/0002-own-the-gcp-project.md), [runbook](runbooks/deploy.md)). |
| Website (`site/`) | Deployed to Firebase Hosting on every merge to `main` ([runbook](runbooks/website-deploy.md)) |

## Known limits

These are deliberate for now and tracked in the [roadmap](ROADMAP.md): one person per map (no sync or multiplayer), localStorage rather than IndexedDB, request and response rather than streaming, and title similarity rather than embeddings for deduplication.
