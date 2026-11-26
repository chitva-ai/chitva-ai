/**
 * @chitva-ai/core — Deterministic Seed Sessions & Sample Live Dialogue Scripts
 *
 * Provides immediately inspectable, domain-authentic sessions showcasing
 * human-verified nodes, AI-suggested drafts, semantic tensions, and provenance.
 */

import type { CanvasSnapshot } from './schema';

export interface SampleDialogueLine {
  speaker: string;
  text: string;
}

export const SAMPLE_LIVE_DIALOGUE: SampleDialogueLine[] = [
  {
    speaker: 'Ananya (Systems)',
    text: 'If we sync Yjs updates over WebSockets, we still need IndexedDB persistence locally so workshop rooms never lose edits when Wi-Fi drops.',
  },
  {
    speaker: 'Marcus (Product)',
    text: 'Agreed—local-first durability is non-negotiable. Should we also surface a subtle conflict log when two people edit the same decision simultaneously?',
  },
  {
    speaker: 'Lin (AI Eng)',
    text: 'For Gemini synthesis, we should batch transcript chunks on 1.8-second pause boundaries rather than every token so nodes never jitter while people are mid-sentence.',
  },
  {
    speaker: 'Ananya (Systems)',
    text: 'Wait—batching on pauses could conflict with our sub-second live feel if someone speaks for forty seconds without stopping. We probably need a max 12-second sliding window too.',
  },
  {
    speaker: 'Marcus (Product)',
    text: 'Good catch. Let us commit to hybrid pause-plus-window chunking and have Lin prototype the sliding turn buffer before Friday.',
  },
];

export function createArchitectureReviewSeed(): CanvasSnapshot {
  const mapId = 'map_arch_review';
  return {
    session: {
      id: mapId,
      title: 'Local-First Spatial Engine Review',
      description:
        'Live architecture workshop aligning on CRDT state sync, human authorship guarantees, and non-disruptive Gemini synthesis.',
      createdAt: '2026-11-25T09:00:00.000Z',
      updatedAt: '2026-11-25T09:18:00.000Z',
      dismissedTitles: [],
    },
    turns: [
      {
        id: 'turn_seed_1',
        speaker: 'Ananya (Systems)',
        text: 'Canvas pan, zoom, and dragging must stay locked at 60fps locally using Yjs CRDT state before anything touches the network.',
        timestamp: '2026-11-25T09:04:12.000Z',
        source: 'voice',
        linkedNodeIds: ['node_crdt_core', 'node_dec_local_first'],
      },
      {
        id: 'turn_seed_2',
        speaker: 'Marcus (Product)',
        text: 'People will stop trusting the map the moment AI moves a card they just positioned. Human edits and pins must always win.',
        timestamp: '2026-11-25T09:08:40.000Z',
        source: 'voice',
        linkedNodeIds: ['node_human_authorship', 'node_ai_staging'],
      },
      {
        id: 'turn_seed_3',
        speaker: 'Lin (AI Eng)',
        text: 'Gemini Flash can return strict JSON deltas—ADD_NODE, PROPOSE_EDGE, and FLAG_OPEN_QUESTION—linked back to transcript turns, though we still need to decide how aggressively to merge near-duplicate ideas.',
        timestamp: '2026-11-25T09:13:05.000Z',
        source: 'voice',
        linkedNodeIds: ['node_delta_pipeline', 'node_q_dedup', 'node_insight_traceability'],
      },
      {
        id: 'turn_seed_4',
        speaker: 'Ananya (Systems)',
        text: 'Remember our workshop observation: teams spent twice as long cleaning up auto-generated meeting docs when provenance was missing.',
        timestamp: '2026-11-25T09:16:22.000Z',
        source: 'voice',
        linkedNodeIds: ['node_evidence_workshop', 'node_action_benchmark'],
      },
    ],
    nodes: [
      {
        id: 'node_crdt_core',
        mapId,
        kind: 'concept',
        title: 'Local-First Yjs Graph Core',
        summary:
          'Decoupled @chitva-ai/core graph state runs optimistically in-browser at 60fps with async delta sync.',
        authorship: 'human',
        position: { x: 48, y: 168, pinned: true },
        provenance: {
          createdBy: 'ananya',
          sourceTurnIds: ['turn_seed_1'],
        },
        createdAt: '2026-11-25T09:04:15.000Z',
        updatedAt: '2026-11-25T09:05:00.000Z',
      },
      {
        id: 'node_dec_local_first',
        mapId,
        kind: 'decision',
        title: 'Commit to Hybrid Canvas + DOM Rendering',
        summary:
          'Render cubic Bézier connectors on SVG/Canvas while keeping interactive cards as keyboard-accessible DOM nodes.',
        authorship: 'ai_verified',
        position: { x: 408, y: 36, pinned: true },
        provenance: {
          createdBy: 'gemini-synthesis-v1',
          sourceTurnIds: ['turn_seed_1'],
          confidence: 0.93,
        },
        createdAt: '2026-11-25T09:04:40.000Z',
        updatedAt: '2026-11-25T09:06:10.000Z',
      },
      {
        id: 'node_human_authorship',
        mapId,
        kind: 'decision',
        title: 'Human Authorship & Pinning Always Win',
        summary:
          'AI synthesis never overwrites, deletes, or relocates a node once a human edits, accepts, or drags it.',
        authorship: 'human',
        position: { x: 408, y: 276, pinned: true },
        provenance: {
          createdBy: 'marcus',
          sourceTurnIds: ['turn_seed_2'],
        },
        createdAt: '2026-11-25T09:08:50.000Z',
        updatedAt: '2026-11-25T09:09:12.000Z',
      },
      {
        id: 'node_evidence_workshop',
        mapId,
        kind: 'evidence',
        title: 'Missing Provenance Doubles Cleanup Time',
        summary:
          'Observed across 6 design workshops: untraceable AI summaries forced teams to re-read raw transcripts.',
        authorship: 'human',
        position: { x: 48, y: 408, pinned: true },
        provenance: {
          createdBy: 'ananya',
          sourceTurnIds: ['turn_seed_4'],
        },
        createdAt: '2026-11-25T09:16:30.000Z',
        updatedAt: '2026-11-25T09:16:30.000Z',
      },
      {
        id: 'node_delta_pipeline',
        mapId,
        kind: 'concept',
        title: 'Deterministic JSON Delta Pipeline',
        summary:
          'Gemini emits typed ADD_NODE, PROPOSE_EDGE, MERGE_CONCEPT, and FLAG_OPEN_QUESTION operations off the UI thread.',
        authorship: 'ai_verified',
        position: { x: 768, y: 144, pinned: true },
        provenance: {
          createdBy: 'gemini-synthesis-v1',
          sourceTurnIds: ['turn_seed_3'],
          confidence: 0.91,
        },
        createdAt: '2026-11-25T09:13:12.000Z',
        updatedAt: '2026-11-25T09:14:00.000Z',
      },
      {
        id: 'node_ai_staging',
        mapId,
        kind: 'concept',
        title: 'Visual Staging for AI Draft Nodes',
        summary:
          'Stage unverified proposals with dashed Terracotta borders until accepted, edited, or dismissed by the room.',
        authorship: 'ai_suggested',
        position: { x: 768, y: 396, pinned: false },
        provenance: {
          createdBy: 'gemini-synthesis-v1',
          sourceTurnIds: ['turn_seed_2'],
          confidence: 0.89,
        },
        createdAt: '2026-11-25T09:09:02.000Z',
        updatedAt: '2026-11-25T09:09:02.000Z',
      },
      {
        id: 'node_q_dedup',
        mapId,
        kind: 'question',
        title: 'How Aggressively Should Near-Duplicate Concepts Merge?',
        summary:
          'Auto-merging saves canvas space, but overly eager merges can erase subtle nuances between speakers.',
        authorship: 'ai_suggested',
        position: { x: 1128, y: 48, pinned: false },
        provenance: {
          createdBy: 'gemini-synthesis-v1',
          sourceTurnIds: ['turn_seed_3'],
          confidence: 0.86,
        },
        createdAt: '2026-11-25T09:13:20.000Z',
        updatedAt: '2026-11-25T09:13:20.000Z',
      },
      {
        id: 'node_insight_traceability',
        mapId,
        kind: 'insight',
        title: 'Bidirectional Turn-to-Node Provenance Builds Trust',
        summary:
          'Linking every synthesized card back to exact speaker utterances resolves both cleanup friction and ownership concerns.',
        authorship: 'ai_suggested',
        position: { x: 1128, y: 300, pinned: false },
        provenance: {
          createdBy: 'gemini-synthesis-v1',
          sourceTurnIds: ['turn_seed_3', 'turn_seed_4'],
          confidence: 0.88,
        },
        createdAt: '2026-11-25T09:16:45.000Z',
        updatedAt: '2026-11-25T09:16:45.000Z',
      },
      {
        id: 'node_action_benchmark',
        mapId,
        kind: 'action',
        title: 'Benchmark 200-Node Canvas Pan & Reflow Latency',
        summary:
          'Measure frame times on mid-tier laptops before opening multiplayer pilot rooms.',
        authorship: 'human',
        position: { x: 408, y: 528, pinned: true },
        provenance: {
          createdBy: 'ananya',
          sourceTurnIds: ['turn_seed_4'],
        },
        createdAt: '2026-11-25T09:17:10.000Z',
        updatedAt: '2026-11-25T09:17:10.000Z',
      },
    ],
    edges: [
      {
        id: 'edge_1',
        mapId,
        sourceId: 'node_crdt_core',
        targetId: 'node_dec_local_first',
        relation: 'supports',
        authorship: 'human',
        createdAt: '2026-11-25T09:05:10.000Z',
      },
      {
        id: 'edge_2',
        mapId,
        sourceId: 'node_crdt_core',
        targetId: 'node_human_authorship',
        relation: 'supports',
        authorship: 'human',
        createdAt: '2026-11-25T09:09:15.000Z',
      },
      {
        id: 'edge_3',
        mapId,
        sourceId: 'node_evidence_workshop',
        targetId: 'node_human_authorship',
        relation: 'supports',
        authorship: 'human',
        createdAt: '2026-11-25T09:16:35.000Z',
      },
      {
        id: 'edge_4',
        mapId,
        sourceId: 'node_human_authorship',
        targetId: 'node_ai_staging',
        relation: 'branches_from',
        authorship: 'ai_suggested',
        label: 'enforced by',
        createdAt: '2026-11-25T09:09:20.000Z',
      },
      {
        id: 'edge_5',
        mapId,
        sourceId: 'node_dec_local_first',
        targetId: 'node_delta_pipeline',
        relation: 'depends_on',
        authorship: 'ai_verified',
        createdAt: '2026-11-25T09:13:25.000Z',
      },
      {
        id: 'edge_6',
        mapId,
        sourceId: 'node_delta_pipeline',
        targetId: 'node_q_dedup',
        relation: 'contradicts',
        authorship: 'ai_suggested',
        label: 'tension',
        createdAt: '2026-11-25T09:13:30.000Z',
      },
      {
        id: 'edge_7',
        mapId,
        sourceId: 'node_delta_pipeline',
        targetId: 'node_insight_traceability',
        relation: 'supports',
        authorship: 'ai_suggested',
        createdAt: '2026-11-25T09:16:50.000Z',
      },
      {
        id: 'edge_8',
        mapId,
        sourceId: 'node_human_authorship',
        targetId: 'node_action_benchmark',
        relation: 'branches_from',
        authorship: 'human',
        createdAt: '2026-11-25T09:17:15.000Z',
      },
    ],
    deltaLog: [
      {
        id: 'dlog_seed_1',
        timestamp: '2026-11-25T09:09:02.000Z',
        turnId: 'turn_seed_2',
        status: 'applied',
        resultNodeId: 'node_ai_staging',
        delta: {
          op: 'ADD_NODE',
          kind: 'concept',
          title: 'Visual Staging for AI Draft Nodes',
          summary:
            'Stage unverified proposals with dashed Terracotta borders until accepted, edited, or dismissed by the room.',
          anchorNodeId: 'node_human_authorship',
          confidence: 0.89,
          sourceTurnIds: ['turn_seed_2'],
        },
      },
      {
        id: 'dlog_seed_2',
        timestamp: '2026-11-25T09:13:20.000Z',
        turnId: 'turn_seed_3',
        status: 'applied',
        resultNodeId: 'node_q_dedup',
        delta: {
          op: 'FLAG_OPEN_QUESTION',
          title: 'How Aggressively Should Near-Duplicate Concepts Merge?',
          summary:
            'Auto-merging saves canvas space, but overly eager merges can erase subtle nuances between speakers.',
          relatedNodeId: 'node_delta_pipeline',
          confidence: 0.86,
          sourceTurnIds: ['turn_seed_3'],
        },
      },
      {
        id: 'dlog_seed_3',
        timestamp: '2026-11-25T09:16:45.000Z',
        turnId: 'turn_seed_4',
        status: 'applied',
        resultNodeId: 'node_insight_traceability',
        delta: {
          op: 'ADD_NODE',
          kind: 'insight',
          title: 'Bidirectional Turn-to-Node Provenance Builds Trust',
          summary:
            'Linking every synthesized card back to exact speaker utterances resolves both cleanup friction and ownership concerns.',
          anchorNodeId: 'node_delta_pipeline',
          confidence: 0.88,
          sourceTurnIds: ['turn_seed_3', 'turn_seed_4'],
        },
      },
    ],
  };
}

export function createProductStrategySeed(): CanvasSnapshot {
  const mapId = 'map_product_launch';
  return {
    session: {
      id: mapId,
      title: 'Chitváài Ecosystem Roadmap',
      description:
        'Mapping the progression from Chitváài Map to cross-session Chitváài Graph and multi-perspective Chitváài Studio.',
      createdAt: '2026-11-25T10:00:00.000Z',
      updatedAt: '2026-11-25T10:12:00.000Z',
      dismissedTitles: [],
    },
    turns: [
      {
        id: 'turn_eco_1',
        speaker: 'Founder',
        text: 'Chitváài Map must prove calm live dialogue mapping first, while keeping @chitva-ai/core completely agnostic so documents and codebases plug into Chitváài Graph later.',
        timestamp: '2026-11-25T10:02:00.000Z',
        source: 'voice',
        linkedNodeIds: ['eco_map', 'eco_graph'],
      },
    ],
    nodes: [
      {
        id: 'eco_map',
        mapId,
        kind: 'concept',
        title: 'Phase 1: Chitváài Map',
        summary: 'Real-time visual conversation mapping for live rooms and workshops.',
        authorship: 'human',
        position: { x: 108, y: 180, pinned: true },
        provenance: { createdBy: 'founder', sourceTurnIds: ['turn_eco_1'] },
        createdAt: '2026-11-25T10:02:10.000Z',
        updatedAt: '2026-11-25T10:02:10.000Z',
      },
      {
        id: 'eco_graph',
        mapId,
        kind: 'concept',
        title: 'Phase 2: Chitváài Graph',
        summary: 'Cross-session persistent knowledge graph spanning maps, docs, and research.',
        authorship: 'human',
        position: { x: 468, y: 180, pinned: true },
        provenance: { createdBy: 'founder', sourceTurnIds: ['turn_eco_1'] },
        createdAt: '2026-11-25T10:03:00.000Z',
        updatedAt: '2026-11-25T10:03:00.000Z',
      },
      {
        id: 'eco_studio',
        mapId,
        kind: 'concept',
        title: 'Phase 3: Chitváài Studio',
        summary: 'Interactive systems simulation and multi-perspective decision stress testing.',
        authorship: 'ai_suggested',
        position: { x: 828, y: 180, pinned: false },
        provenance: {
          createdBy: 'gemini-synthesis-v1',
          sourceTurnIds: ['turn_eco_1'],
          confidence: 0.87,
        },
        createdAt: '2026-11-25T10:03:40.000Z',
        updatedAt: '2026-11-25T10:03:40.000Z',
      },
      {
        id: 'eco_q_export',
        mapId,
        kind: 'question',
        title: 'What Open Graph Schema Enables Portable Exports?',
        summary: 'Ensure teams own their knowledge in clean Markdown and JSON-LD formats.',
        authorship: 'ai_suggested',
        position: { x: 468, y: 372, pinned: false },
        provenance: {
          createdBy: 'gemini-synthesis-v1',
          sourceTurnIds: ['turn_eco_1'],
          confidence: 0.82,
        },
        createdAt: '2026-11-25T10:05:00.000Z',
        updatedAt: '2026-11-25T10:05:00.000Z',
      },
    ],
    edges: [
      {
        id: 'eco_e1',
        mapId,
        sourceId: 'eco_map',
        targetId: 'eco_graph',
        relation: 'branches_from',
        authorship: 'human',
        label: 'evolves into',
        createdAt: '2026-11-25T10:03:05.000Z',
      },
      {
        id: 'eco_e2',
        mapId,
        sourceId: 'eco_graph',
        targetId: 'eco_studio',
        relation: 'branches_from',
        authorship: 'ai_suggested',
        label: 'powers',
        createdAt: '2026-11-25T10:03:45.000Z',
      },
      {
        id: 'eco_e3',
        mapId,
        sourceId: 'eco_graph',
        targetId: 'eco_q_export',
        relation: 'depends_on',
        authorship: 'ai_suggested',
        createdAt: '2026-11-25T10:05:10.000Z',
      },
    ],
    deltaLog: [],
  };
}

export function createBlankSessionSeed(): CanvasSnapshot {
  const now = new Date().toISOString();
  return {
    session: {
      id: `map_blank_${Date.now().toString(36)}`,
      title: 'Untitled Thinking Session',
      description: 'Speak, type a dialogue turn, or place your first thought directly on the canvas.',
      createdAt: now,
      updatedAt: now,
      dismissedTitles: [],
    },
    nodes: [],
    edges: [],
    turns: [],
    deltaLog: [],
  };
}
