/**
 * @chitva-ai/core — Canonical Domain Schema
 *
 * Domain-agnostic graph primitives designed to power Chitváài Map today
 * and scale cleanly to Chitváài Graph and Chitváài Studio.
 */

export type AuthorshipState = 'human' | 'ai_suggested' | 'ai_verified';

export type NodeKind =
  | 'concept'
  | 'decision'
  | 'question'
  | 'evidence'
  | 'action'
  | 'insight';

export type EdgeRelation =
  | 'supports'
  | 'contradicts'
  | 'branches_from'
  | 'resolves'
  | 'depends_on'
  | 'relates_to';

export interface NodePosition {
  x: number;
  y: number;
  /** Once true, automated layout and AI synthesis must never move this node. */
  pinned: boolean;
}

export interface NodeProvenance {
  createdBy: string;
  sourceTurnIds: string[];
  confidence?: number;
}

export interface ParkedThoughtItem {
  id: string;
  kind: NodeKind;
  title: string;
  summary?: string;
}

export interface ParkingLotMetadata {
  variant: 'parking_lot';
  collapsed: boolean;
  parkedItems: ParkedThoughtItem[];
}

export interface DecisionCardMetadata {
  variant: 'decision_card';
  decision: string;
  owner: string;
  openQuestion: string;
}

export type ThoughtNodeMetadata = ParkingLotMetadata | DecisionCardMetadata;

export interface ThoughtNode {
  id: string;
  mapId: string;
  kind: NodeKind;
  title: string;
  summary?: string;
  authorship: AuthorshipState;
  position: NodePosition;
  provenance: NodeProvenance;
  metadata?: ThoughtNodeMetadata;
  createdAt: string;
  updatedAt: string;
}

export interface SemanticEdge {
  id: string;
  mapId: string;
  sourceId: string;
  targetId: string;
  relation: EdgeRelation;
  authorship: AuthorshipState;
  label?: string;
  createdAt: string;
}

export interface DialogueTurn {
  id: string;
  speaker: string;
  text: string;
  timestamp: string;
  source: 'voice' | 'typed' | 'sample';
  linkedNodeIds: string[];
}

export interface CanvasSession {
  id: string;
  title: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  dismissedTitles: string[];
}

export type GraphDeltaOp =
  | {
      op: 'ADD_NODE';
      tempId?: string;
      kind: NodeKind;
      title: string;
      summary?: string;
      anchorNodeId?: string;
      confidence?: number;
      sourceTurnIds: string[];
    }
  | {
      op: 'PROPOSE_EDGE';
      sourceRef: string;
      targetRef: string;
      relation: EdgeRelation;
      label?: string;
      confidence?: number;
      sourceTurnIds: string[];
    }
  | {
      op: 'MERGE_CONCEPT';
      targetNodeId: string;
      appendSummary: string;
      sourceTurnIds: string[];
    }
  | {
      op: 'FLAG_OPEN_QUESTION';
      tempId?: string;
      title: string;
      summary?: string;
      relatedNodeId?: string;
      confidence?: number;
      sourceTurnIds: string[];
    };

export interface DeltaLogEntry {
  id: string;
  timestamp: string;
  turnId?: string;
  delta: GraphDeltaOp;
  status: 'applied' | 'protected' | 'deduplicated' | 'skipped';
  note?: string;
  resultNodeId?: string;
  resultEdgeId?: string;
}

export interface CanvasSnapshot {
  session: CanvasSession;
  nodes: ThoughtNode[];
  edges: SemanticEdge[];
  turns: DialogueTurn[];
  deltaLog: DeltaLogEntry[];
}

export interface ViewportTransform {
  x: number;
  y: number;
  zoom: number;
}

export const NODE_KIND_META: Record<
  NodeKind,
  { label: string; shortLabel: string; description: string }
> = {
  concept: {
    label: 'Concept',
    shortLabel: 'Concept',
    description: 'Core idea, architecture block, or shared mental model.',
  },
  decision: {
    label: 'Decision',
    shortLabel: 'Decision',
    description: 'Agreed conclusion or deliberate architectural commitment.',
  },
  question: {
    label: 'Question',
    shortLabel: 'Question',
    description: 'Open inquiry, unresolved tension, or unknown constraint.',
  },
  evidence: {
    label: 'Evidence',
    shortLabel: 'Evidence',
    description: 'Observed data, user feedback, constraint, or concrete proof.',
  },
  action: {
    label: 'Action',
    shortLabel: 'Action',
    description: 'Concrete next step with clear ownership.',
  },
  insight: {
    label: 'Insight',
    shortLabel: 'Insight',
    description: 'Cross-cutting connection surfaced across dialogue turns.',
  },
};

export const EDGE_RELATION_LABELS: Record<EdgeRelation, string> = {
  supports: 'supports',
  contradicts: 'contradicts',
  branches_from: 'branches from',
  resolves: 'resolves',
  depends_on: 'depends on',
  relates_to: 'relates to',
};

export function createEntityId(prefix: string): string {
  const timePart = Date.now().toString(36);
  const randPart = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${timePart}_${randPart}`;
}

export function isHumanProtected(node: ThoughtNode): boolean {
  return (
    node.authorship === 'human' ||
    node.authorship === 'ai_verified' ||
    node.position.pinned
  );
}

/**
 * Generates a structured Markdown brief from the current spatial map.
 */
export function exportSnapshotToMarkdown(snapshot: CanvasSnapshot): string {
  const { session, nodes, edges, turns } = snapshot;
  const lines: string[] = [
    `# ${session.title}`,
    '',
    session.description ? `> ${session.description}` : '',
    '',
    `_Exported from [Chitváài Map](https://app.chitvaai.com) · ${nodes.length} nodes · ${edges.length} connections · ${turns.length} dialogue turns_`,
    '',
  ];

  const order: NodeKind[] = [
    'decision',
    'concept',
    'question',
    'insight',
    'evidence',
    'action',
  ];

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));

  for (const kind of order) {
    const group = nodes.filter((n) => n.kind === kind);
    if (group.length === 0) continue;
    lines.push(`## ${NODE_KIND_META[kind].label}s (${group.length})`);
    lines.push('');
    for (const node of group) {
      const authorshipLabel =
        node.authorship === 'human'
          ? 'Human'
          : node.authorship === 'ai_verified'
            ? 'Verified'
            : 'AI draft';
      lines.push(`- **${node.title}** _(${authorshipLabel})_`);
      if (node.metadata?.variant === 'decision_card') {
        lines.push(`  - **Decision:** ${node.metadata.decision}`);
        lines.push(`  - **Owner:** ${node.metadata.owner}`);
        lines.push(`  - **Open Question:** ${node.metadata.openQuestion}`);
      } else if (node.metadata?.variant === 'parking_lot') {
        if (node.summary) {
          lines.push(`  - ${node.summary}`);
        }
        for (const item of node.metadata.parkedItems) {
          lines.push(`  - Parked: ${item.title}`);
        }
      } else if (node.summary) {
        lines.push(`  - ${node.summary}`);
      }
    }
    lines.push('');
  }

  if (edges.length > 0) {
    lines.push('## Semantic Connections');
    lines.push('');
    for (const edge of edges) {
      const src = nodeMap.get(edge.sourceId);
      const tgt = nodeMap.get(edge.targetId);
      if (!src || !tgt) continue;
      const rel = edge.label || EDGE_RELATION_LABELS[edge.relation];
      lines.push(`- ${src.title} — *${rel}* → ${tgt.title}`);
    }
    lines.push('');
  }

  if (turns.length > 0) {
    lines.push('## Dialogue Provenance');
    lines.push('');
    for (const turn of turns) {
      lines.push(`- **${turn.speaker}**: "${turn.text}"`);
    }
  }

  return lines.join('\n').trim() + '\n';
}
