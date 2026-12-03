/**
 * @chitva-ai/core — Chitanion First-User Exploration & Chitcode Domain Model
 *
 * Framework-agnostic types, messy warm-up sample graph, and deterministic
 * structural Chitcode moves (`/park-tangent`, `/surface-tension`, `/lock-decision`).
 *
 * Principles enforced in data & transforms:
 * - Zero auto-edits: every Chitcode runs only on explicit 1-click user consent.
 * - Reversible by design: every move executes as a single atomic Yjs transaction
 *   so Cmd/Ctrl+Z restores the exact prior state.
 * - Hover preview: each step declares `affectedNodeIds` for non-destructive
 *   pre-consent highlighting on the canvas.
 */

import type { CanvasSnapshot, SemanticEdge, ThoughtNode } from './schema';

export type ChitanionMode = 'listening' | 'guiding' | 'handoff' | 'quiet';

export type ChitcodeCommand =
  | '/park-tangent'
  | '/surface-tension'
  | '/lock-decision';

export interface ChitcodeStep {
  id: string;
  index: number;
  command: ChitcodeCommand;
  observation: string;
  actionLabel: string;
  previewHint: string;
  affectedNodeIds: string[];
  resultingNodeIds: string[];
}

export interface ChitanionUndoEntry {
  stepId: string;
  command: ChitcodeCommand;
  appliedAt: string;
}

export interface ChitanionState {
  mode: ChitanionMode;
  stepIndex: number;
  completedStepIds: string[];
  hoveredCommand: ChitcodeCommand | null;
  undoStack: ChitanionUndoEntry[];
  hasCompletedOnboarding: boolean;
}

export const WARMUP_MAP_ID = 'map_chitanion_warmup';

export const WARMUP_NODE_IDS = {
  launchGoal: 'w_launch_goal',
  tangentSwag: 'w_tangent_swag',
  tangentStickers: 'w_tangent_stickers',
  parkingLot: 'w_parking_lot',
  clashSpeed: 'w_clash_speed',
  clashReliability: 'w_clash_reliability',
  coreTradeoff: 'w_core_tradeoff',
  evidencePilot: 'w_evidence_pilot',
  ownerNote: 'w_owner_note',
  decisionCard: 'w_decision_card',
} as const;

export const CHITANION_WARMUP_STEPS: readonly ChitcodeStep[] = [
  {
    id: 'step_park_tangent',
    index: 1,
    command: '/park-tangent',
    observation:
      'A merch & sticker branch drifted off your launch goal. Tuck it into a collapsible Parking Lot?',
    actionLabel: 'Fold into Parking Lot',
    previewHint: '2 tangent cards will fold into a collapsible Parking Lot',
    affectedNodeIds: [
      WARMUP_NODE_IDS.tangentSwag,
      WARMUP_NODE_IDS.tangentStickers,
    ],
    resultingNodeIds: [WARMUP_NODE_IDS.parkingLot],
  },
  {
    id: 'step_surface_tension',
    index: 2,
    command: '/surface-tension',
    observation:
      'Two priorities are pulling apart—shipping in 10 days vs. offline audit first. Place them side-by-side?',
    actionLabel: 'Surface Core Trade-off',
    previewHint: 'Aligns both clashing priorities beside a Core Trade-off? node',
    affectedNodeIds: [
      WARMUP_NODE_IDS.clashSpeed,
      WARMUP_NODE_IDS.clashReliability,
    ],
    resultingNodeIds: [
      WARMUP_NODE_IDS.clashSpeed,
      WARMUP_NODE_IDS.clashReliability,
      WARMUP_NODE_IDS.coreTradeoff,
    ],
  },
  {
    id: 'step_lock_decision',
    index: 3,
    command: '/lock-decision',
    observation:
      'The trade-off, pilot evidence, and owner are in place. Capture a structured Decision Card?',
    actionLabel: 'Create Decision Card',
    previewHint: 'Creates a Decision Card with Decision, Owner & Open Question',
    affectedNodeIds: [
      WARMUP_NODE_IDS.coreTradeoff,
      WARMUP_NODE_IDS.evidencePilot,
      WARMUP_NODE_IDS.ownerNote,
    ],
    resultingNodeIds: [WARMUP_NODE_IDS.decisionCard],
  },
];

export function createInitialChitanionState(
  alreadyCompleted = false
): ChitanionState {
  return {
    mode: alreadyCompleted ? 'quiet' : 'listening',
    stepIndex: 0,
    completedStepIds: [],
    hoveredCommand: null,
    undoStack: [],
    hasCompletedOnboarding: alreadyCompleted,
  };
}

export function getActiveChitcodeStep(
  state: ChitanionState
): ChitcodeStep | null {
  if (state.mode !== 'guiding') return null;
  return CHITANION_WARMUP_STEPS[state.stepIndex] ?? null;
}

/**
 * Pre-loaded, intentionally messy workshop sample map so first-time users
 * never face a blank canvas or setup friction.
 */
export function createWarmupSampleSeed(): CanvasSnapshot {
  const mapId = WARMUP_MAP_ID;
  return {
    session: {
      id: mapId,
      title: 'Q1 Launch Readiness Sync',
      description:
        'Unstructured product sync with a drifted tangent, two clashing priorities, and pilot evidence ready to crystallize.',
      createdAt: '2026-12-01T09:00:00.000Z',
      updatedAt: '2026-12-01T09:14:00.000Z',
      dismissedTitles: [],
    },
    turns: [
      {
        id: 'w_turn_1',
        speaker: 'Priya (Product)',
        text: 'We want to announce the public beta at Design Summit in 10 days—that gives us our biggest momentum window.',
        timestamp: '2026-12-01T09:02:00.000Z',
        source: 'sample',
        linkedNodeIds: [
          WARMUP_NODE_IDS.launchGoal,
          WARMUP_NODE_IDS.clashSpeed,
        ],
      },
      {
        id: 'w_turn_2',
        speaker: 'Devon (Brand)',
        text: 'Speaking of the summit, should we launch a custom merch storefront too? I got two quotes for holographic stickers yesterday.',
        timestamp: '2026-12-01T09:05:00.000Z',
        source: 'sample',
        linkedNodeIds: [
          WARMUP_NODE_IDS.tangentSwag,
          WARMUP_NODE_IDS.tangentStickers,
        ],
      },
      {
        id: 'w_turn_3',
        speaker: 'Arjun (Systems)',
        text: 'Hold on—before an open public launch, we still have not finished our zero-data-loss offline recovery audit.',
        timestamp: '2026-12-01T09:09:00.000Z',
        source: 'sample',
        linkedNodeIds: [WARMUP_NODE_IDS.clashReliability],
      },
      {
        id: 'w_turn_4',
        speaker: 'Maya (Release)',
        text: 'Three pilot teams are already ready for a guided beta. I can own the staged rollout checklist if we gate access.',
        timestamp: '2026-12-01T09:13:00.000Z',
        source: 'sample',
        linkedNodeIds: [
          WARMUP_NODE_IDS.evidencePilot,
          WARMUP_NODE_IDS.ownerNote,
        ],
      },
    ],
    nodes: [
      {
        id: WARMUP_NODE_IDS.launchGoal,
        mapId,
        kind: 'concept',
        title: 'Q1 Launch Readiness',
        summary:
          'Align scope, reliability bar, and rollout owner before Design Summit.',
        authorship: 'human',
        position: { x: 40, y: 184, pinned: true },
        provenance: {
          createdBy: 'priya',
          sourceTurnIds: ['w_turn_1'],
        },
        createdAt: '2026-12-01T09:02:05.000Z',
        updatedAt: '2026-12-01T09:02:05.000Z',
      },
      {
        id: WARMUP_NODE_IDS.tangentSwag,
        mapId,
        kind: 'concept',
        title: 'Custom Merch & Swag Storefront',
        summary:
          'Spin up an apparel storefront for summit attendees before launch week.',
        authorship: 'ai_suggested',
        position: { x: 380, y: 18, pinned: false },
        provenance: {
          createdBy: 'chitanion-warmup',
          sourceTurnIds: ['w_turn_2'],
          confidence: 0.78,
        },
        createdAt: '2026-12-01T09:05:10.000Z',
        updatedAt: '2026-12-01T09:05:10.000Z',
      },
      {
        id: WARMUP_NODE_IDS.tangentStickers,
        mapId,
        kind: 'action',
        title: 'Compare Holographic Sticker Quotes',
        summary:
          'Review two print vendor proofs and rush-shipping fees for swag bags.',
        authorship: 'ai_suggested',
        position: { x: 716, y: 36, pinned: false },
        provenance: {
          createdBy: 'chitanion-warmup',
          sourceTurnIds: ['w_turn_2'],
          confidence: 0.74,
        },
        createdAt: '2026-12-01T09:05:25.000Z',
        updatedAt: '2026-12-01T09:05:25.000Z',
      },
      {
        id: WARMUP_NODE_IDS.clashSpeed,
        mapId,
        kind: 'concept',
        title: 'Ship Beta in 10 Days for Summit',
        summary:
          'Open access during the Design Summit keynote to capture early momentum.',
        authorship: 'human',
        position: { x: 420, y: 204, pinned: true },
        provenance: {
          createdBy: 'priya',
          sourceTurnIds: ['w_turn_1'],
        },
        createdAt: '2026-12-01T09:02:20.000Z',
        updatedAt: '2026-12-01T09:02:20.000Z',
      },
      {
        id: WARMUP_NODE_IDS.clashReliability,
        mapId,
        kind: 'concept',
        title: 'Zero-Data-Loss Offline Audit First',
        summary:
          'Hold general availability until local CRDT crash recovery passes stress tests.',
        authorship: 'human',
        position: { x: 84, y: 406, pinned: true },
        provenance: {
          createdBy: 'arjun',
          sourceTurnIds: ['w_turn_3'],
        },
        createdAt: '2026-12-01T09:09:10.000Z',
        updatedAt: '2026-12-01T09:09:10.000Z',
      },
      {
        id: WARMUP_NODE_IDS.evidencePilot,
        mapId,
        kind: 'evidence',
        title: '3 Pilot Teams Ready for Guided Beta',
        summary:
          'Design partners opted in to daily feedback loops with local backup exports.',
        authorship: 'ai_verified',
        position: { x: 432, y: 416, pinned: true },
        provenance: {
          createdBy: 'maya',
          sourceTurnIds: ['w_turn_4'],
          confidence: 0.91,
        },
        createdAt: '2026-12-01T09:13:10.000Z',
        updatedAt: '2026-12-01T09:13:10.000Z',
      },
      {
        id: WARMUP_NODE_IDS.ownerNote,
        mapId,
        kind: 'action',
        title: 'Maya Owns Staged Rollout Checklist',
        summary:
          'Coordinate invite cohorts, backup verification, and daily reliability check-ins.',
        authorship: 'human',
        position: { x: 774, y: 312, pinned: true },
        provenance: {
          createdBy: 'maya',
          sourceTurnIds: ['w_turn_4'],
        },
        createdAt: '2026-12-01T09:13:30.000Z',
        updatedAt: '2026-12-01T09:13:30.000Z',
      },
    ],
    edges: [
      {
        id: 'w_edge_goal_swag',
        mapId,
        sourceId: WARMUP_NODE_IDS.launchGoal,
        targetId: WARMUP_NODE_IDS.tangentSwag,
        relation: 'branches_from',
        authorship: 'ai_suggested',
        label: 'drifted to',
        createdAt: '2026-12-01T09:05:12.000Z',
      },
      {
        id: 'w_edge_swag_stickers',
        mapId,
        sourceId: WARMUP_NODE_IDS.tangentSwag,
        targetId: WARMUP_NODE_IDS.tangentStickers,
        relation: 'depends_on',
        authorship: 'ai_suggested',
        label: 'needs quotes',
        createdAt: '2026-12-01T09:05:26.000Z',
      },
      {
        id: 'w_edge_goal_speed',
        mapId,
        sourceId: WARMUP_NODE_IDS.launchGoal,
        targetId: WARMUP_NODE_IDS.clashSpeed,
        relation: 'branches_from',
        authorship: 'human',
        label: 'target date',
        createdAt: '2026-12-01T09:02:22.000Z',
      },
      {
        id: 'w_edge_goal_rel',
        mapId,
        sourceId: WARMUP_NODE_IDS.launchGoal,
        targetId: WARMUP_NODE_IDS.clashReliability,
        relation: 'depends_on',
        authorship: 'human',
        label: 'safety bar',
        createdAt: '2026-12-01T09:09:12.000Z',
      },
      {
        id: 'w_edge_pilot_owner',
        mapId,
        sourceId: WARMUP_NODE_IDS.evidencePilot,
        targetId: WARMUP_NODE_IDS.ownerNote,
        relation: 'supports',
        authorship: 'human',
        label: 'enables',
        createdAt: '2026-12-01T09:13:35.000Z',
      },
    ],
    deltaLog: [],
  };
}

export interface ChitcodeGraphTransform {
  upsertNodes: ThoughtNode[];
  removeNodeIds: string[];
  upsertEdges: SemanticEdge[];
  removeEdgeIds: string[];
  resultingNodeIds: string[];
}

/**
 * Computes a deterministic, human-consented structural transform for a Chitcode.
 * Does not mutate inputs; ChitvaGraphStore applies the returned diff inside
 * a single Yjs `ORIGIN_HUMAN` transaction so Cmd/Ctrl+Z reverses it cleanly.
 */
export function buildChitcodeTransform(
  command: ChitcodeCommand,
  nodes: ThoughtNode[],
  edges: SemanticEdge[],
  mapId: string
): ChitcodeGraphTransform | null {
  const now = new Date().toISOString();
  const byId = new Map(nodes.map((n) => [n.id, n]));

  if (command === '/park-tangent') {
    const tangentIds: string[] = [
      WARMUP_NODE_IDS.tangentSwag,
      WARMUP_NODE_IDS.tangentStickers,
    ].filter((id) => byId.has(id));

    if (tangentIds.length === 0) return null;

    const parkedItems = tangentIds.map((id) => {
      const n = byId.get(id)!;
      return {
        id: n.id,
        kind: n.kind,
        title: n.title,
        summary: n.summary,
      };
    });

    const anchor = byId.get(WARMUP_NODE_IDS.launchGoal);
    const parkingLotNode: ThoughtNode = {
      id: WARMUP_NODE_IDS.parkingLot,
      mapId,
      kind: 'concept',
      title: 'Parking Lot',
      summary: 'Off-track summit merch tangent set aside for after launch.',
      authorship: 'ai_verified',
      position: { x: 40, y: 12, pinned: true },
      provenance: {
        createdBy: 'chitanion:/park-tangent',
        sourceTurnIds: ['w_turn_2'],
      },
      metadata: {
        variant: 'parking_lot',
        collapsed: true,
        parkedItems,
      },
      createdAt: now,
      updatedAt: now,
    };

    const removeEdgeIds = edges
      .filter(
        (e) =>
          tangentIds.includes(e.sourceId) || tangentIds.includes(e.targetId)
      )
      .map((e) => e.id);

    const upsertEdges: SemanticEdge[] = anchor
      ? [
          {
            id: 'w_edge_goal_parking_lot',
            mapId,
            sourceId: anchor.id,
            targetId: parkingLotNode.id,
            relation: 'branches_from',
            authorship: 'ai_verified',
            label: 'parked for later',
            createdAt: now,
          },
        ]
      : [];

    return {
      upsertNodes: [parkingLotNode],
      removeNodeIds: tangentIds,
      upsertEdges,
      removeEdgeIds,
      resultingNodeIds: [parkingLotNode.id],
    };
  }

  if (command === '/surface-tension') {
    const speed = byId.get(WARMUP_NODE_IDS.clashSpeed);
    const reliability = byId.get(WARMUP_NODE_IDS.clashReliability);
    if (!speed || !reliability) return null;

    const alignedSpeed: ThoughtNode = {
      ...speed,
      position: { x: 376, y: 60, pinned: true },
      updatedAt: now,
    };
    const alignedReliability: ThoughtNode = {
      ...reliability,
      position: { x: 732, y: 60, pinned: true },
      updatedAt: now,
    };

    const tradeoffNode: ThoughtNode = {
      id: WARMUP_NODE_IDS.coreTradeoff,
      mapId,
      kind: 'question',
      title: 'Core Trade-off?',
      summary:
        'How do we hit the 10-day Design Summit moment without risking data loss before the offline audit finishes?',
      authorship: 'ai_verified',
      position: { x: 554, y: 248, pinned: true },
      provenance: {
        createdBy: 'chitanion:/surface-tension',
        sourceTurnIds: ['w_turn_1', 'w_turn_3'],
      },
      createdAt: now,
      updatedAt: now,
    };

    const upsertEdges: SemanticEdge[] = [
      {
        id: 'w_edge_tension_clash',
        mapId,
        sourceId: alignedSpeed.id,
        targetId: alignedReliability.id,
        relation: 'contradicts',
        authorship: 'ai_verified',
        label: 'pulls against',
        createdAt: now,
      },
      {
        id: 'w_edge_speed_tradeoff',
        mapId,
        sourceId: alignedSpeed.id,
        targetId: tradeoffNode.id,
        relation: 'branches_from',
        authorship: 'ai_verified',
        label: 'raises',
        createdAt: now,
      },
      {
        id: 'w_edge_rel_tradeoff',
        mapId,
        sourceId: alignedReliability.id,
        targetId: tradeoffNode.id,
        relation: 'branches_from',
        authorship: 'ai_verified',
        label: 'constrains',
        createdAt: now,
      },
    ];

    return {
      upsertNodes: [alignedSpeed, alignedReliability, tradeoffNode],
      removeNodeIds: [],
      upsertEdges,
      removeEdgeIds: [],
      resultingNodeIds: [alignedSpeed.id, alignedReliability.id, tradeoffNode.id],
    };
  }

  if (command === '/lock-decision') {
    const tradeoff = byId.get(WARMUP_NODE_IDS.coreTradeoff);
    const pilot = byId.get(WARMUP_NODE_IDS.evidencePilot);
    const owner = byId.get(WARMUP_NODE_IDS.ownerNote);

    const decisionNode: ThoughtNode = {
      id: WARMUP_NODE_IDS.decisionCard,
      mapId,
      kind: 'decision',
      title: 'Decision Card',
      summary:
        'Ship a gated beta to 3 pilot teams in 10 days with local backup exports while the offline audit completes.',
      authorship: 'ai_verified',
      position: { x: 912, y: 248, pinned: true },
      provenance: {
        createdBy: 'chitanion:/lock-decision',
        sourceTurnIds: ['w_turn_1', 'w_turn_3', 'w_turn_4'],
      },
      metadata: {
        variant: 'decision_card',
        decision:
          'Ship gated beta to 3 pilot teams in 10 days with automatic local backup exports.',
        owner: 'Maya (Release Lead)',
        openQuestion:
          'What offline recovery threshold gates general availability?',
      },
      createdAt: now,
      updatedAt: now,
    };

    const upsertEdges: SemanticEdge[] = [];
    if (tradeoff) {
      upsertEdges.push({
        id: 'w_edge_decision_resolves',
        mapId,
        sourceId: decisionNode.id,
        targetId: tradeoff.id,
        relation: 'resolves',
        authorship: 'ai_verified',
        label: 'resolves',
        createdAt: now,
      });
    }
    if (pilot) {
      upsertEdges.push({
        id: 'w_edge_pilot_decision',
        mapId,
        sourceId: pilot.id,
        targetId: decisionNode.id,
        relation: 'supports',
        authorship: 'ai_verified',
        label: 'grounds',
        createdAt: now,
      });
    }
    if (owner) {
      upsertEdges.push({
        id: 'w_edge_owner_decision',
        mapId,
        sourceId: owner.id,
        targetId: decisionNode.id,
        relation: 'supports',
        authorship: 'ai_verified',
        label: 'owns rollout',
        createdAt: now,
      });
    }

    return {
      upsertNodes: [decisionNode],
      removeNodeIds: [],
      upsertEdges,
      removeEdgeIds: [],
      resultingNodeIds: [decisionNode.id],
    };
  }

  return null;
}
