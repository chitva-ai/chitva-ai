/**
 * @chitva-ai/core — Local-First Yjs CRDT Graph Store
 *
 * Implements the non-negotiable Human Authorship First invariants:
 * 1. All local edits apply synchronously at 60fps to a Y.Doc before async sync.
 * 2. AI synthesis deltas NEVER overwrite, delete, or move human-owned or pinned nodes.
 * 3. Dragging, editing, or accepting an AI draft immediately promotes it to `ai_verified`
 *    and sets `position.pinned = true`.
 * 4. Dismissed AI suggestions are recorded so future synthesis adapts cleanly.
 */

import * as Y from 'yjs';
import {
  buildChitcodeTransform,
  type ChitcodeCommand,
} from './chitanion';
import {
  arrangeUnpinnedNodes,
  findCollisionFreePosition,
  type Point,
} from './layout';
import {
  createEntityId,
  isHumanProtected,
  type CanvasSession,
  type CanvasSnapshot,
  type DeltaLogEntry,
  type DialogueTurn,
  type EdgeRelation,
  type GraphDeltaOp,
  type NodeKind,
  type SemanticEdge,
  type ThoughtNode,
} from './schema';

const ORIGIN_HUMAN = 'human-local';
const ORIGIN_AI = 'ai-synthesis';
const ORIGIN_SEED = 'seed-init';

function normalizeTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function titleSimilarity(a: string, b: string): number {
  const na = normalizeTitle(a);
  const nb = normalizeTitle(b);
  if (!na || !nb) return 0;
  if (na === nb) return 1;
  const tokensA = new Set(na.split(' '));
  const tokensB = new Set(nb.split(' '));
  let intersection = 0;
  for (const t of tokensA) {
    if (tokensB.has(t)) intersection++;
  }
  const union = new Set([...tokensA, ...tokensB]).size;
  return union === 0 ? 0 : intersection / union;
}

export class ChitvaGraphStore {
  public readonly doc: Y.Doc;
  private readonly sessionMap: Y.Map<unknown>;
  private readonly nodesMap: Y.Map<ThoughtNode>;
  private readonly edgesMap: Y.Map<SemanticEdge>;
  private readonly turnsArray: Y.Array<DialogueTurn>;
  private readonly deltaLogArray: Y.Array<DeltaLogEntry>;
  private readonly undoManager: Y.UndoManager;
  private listeners = new Set<() => void>();

  constructor(initialSnapshot?: CanvasSnapshot) {
    this.doc = new Y.Doc();
    this.sessionMap = this.doc.getMap<unknown>('session');
    this.nodesMap = this.doc.getMap<ThoughtNode>('nodes');
    this.edgesMap = this.doc.getMap<SemanticEdge>('edges');
    this.turnsArray = this.doc.getArray<DialogueTurn>('turns');
    this.deltaLogArray = this.doc.getArray<DeltaLogEntry>('deltaLog');

    this.undoManager = new Y.UndoManager([this.nodesMap, this.edgesMap], {
      trackedOrigins: new Set([ORIGIN_HUMAN]),
      captureTimeout: 400,
    });

    this.doc.on('update', () => {
      for (const listener of this.listeners) {
        listener();
      }
    });

    if (initialSnapshot) {
      this.loadSnapshot(initialSnapshot);
    }
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public loadSnapshot(snapshot: CanvasSnapshot): void {
    this.doc.transact(() => {
      this.sessionMap.clear();
      this.sessionMap.set('id', snapshot.session.id);
      this.sessionMap.set('title', snapshot.session.title);
      this.sessionMap.set('description', snapshot.session.description);
      this.sessionMap.set('createdAt', snapshot.session.createdAt);
      this.sessionMap.set('updatedAt', snapshot.session.updatedAt);
      this.sessionMap.set('dismissedTitles', [...snapshot.session.dismissedTitles]);

      this.nodesMap.clear();
      for (const node of snapshot.nodes) {
        this.nodesMap.set(node.id, structuredClone(node));
      }

      this.edgesMap.clear();
      for (const edge of snapshot.edges) {
        this.edgesMap.set(edge.id, structuredClone(edge));
      }

      if (this.turnsArray.length > 0) {
        this.turnsArray.delete(0, this.turnsArray.length);
      }
      if (snapshot.turns.length > 0) {
        this.turnsArray.push(snapshot.turns.map((t) => structuredClone(t)));
      }

      if (this.deltaLogArray.length > 0) {
        this.deltaLogArray.delete(0, this.deltaLogArray.length);
      }
      if (snapshot.deltaLog.length > 0) {
        this.deltaLogArray.push(snapshot.deltaLog.map((d) => structuredClone(d)));
      }
    }, ORIGIN_SEED);
    this.undoManager.clear();
  }

  public getSnapshot(): CanvasSnapshot {
    const session: CanvasSession = {
      id: (this.sessionMap.get('id') as string) || 'map_default',
      title: (this.sessionMap.get('title') as string) || 'Untitled Spatial Map',
      description: (this.sessionMap.get('description') as string) || '',
      createdAt:
        (this.sessionMap.get('createdAt') as string) || new Date().toISOString(),
      updatedAt:
        (this.sessionMap.get('updatedAt') as string) || new Date().toISOString(),
      dismissedTitles: [
        ...((this.sessionMap.get('dismissedTitles') as string[]) || []),
      ],
    };

    const nodes = Array.from(this.nodesMap.values()).sort((a, b) =>
      a.createdAt.localeCompare(b.createdAt)
    );
    const edges = Array.from(this.edgesMap.values()).sort((a, b) =>
      a.createdAt.localeCompare(b.createdAt)
    );
    const turns = this.turnsArray.toArray();
    const deltaLog = this.deltaLogArray.toArray();

    return { session, nodes, edges, turns, deltaLog };
  }

  public encodeStateBase64(): string {
    const update = Y.encodeStateAsUpdate(this.doc);
    let binary = '';
    for (let i = 0; i < update.length; i++) {
      binary += String.fromCharCode(update[i]);
    }
    return btoa(binary);
  }

  public applyStateBase64(encoded: string): boolean {
    try {
      const binary = atob(encoded);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      Y.applyUpdate(this.doc, bytes, ORIGIN_SEED);
      this.undoManager.clear();
      return this.sessionMap.has('id');
    } catch {
      return false;
    }
  }

  public canUndo(): boolean {
    return this.undoManager.canUndo();
  }

  public canRedo(): boolean {
    return this.undoManager.canRedo();
  }

  public undo(): void {
    this.undoManager.undo();
  }

  public redo(): void {
    this.undoManager.redo();
  }

  public updateSessionMeta(patch: { title?: string; description?: string }): void {
    this.doc.transact(() => {
      if (patch.title !== undefined) {
        this.sessionMap.set('title', patch.title.trim() || 'Untitled Spatial Map');
      }
      if (patch.description !== undefined) {
        this.sessionMap.set('description', patch.description);
      }
      this.sessionMap.set('updatedAt', new Date().toISOString());
    }, ORIGIN_HUMAN);
  }

  /**
   * Human node creation: always `authorship: 'human'` and `pinned: true`.
   */
  public addHumanNode(params: {
    kind: NodeKind;
    title: string;
    summary?: string;
    position?: Point;
    anchorNodeId?: string;
    edgeRelation?: EdgeRelation;
  }): ThoughtNode {
    const now = new Date().toISOString();
    const mapId = (this.sessionMap.get('id') as string) || 'map_default';
    const existing = Array.from(this.nodesMap.values());
    const anchor = params.anchorNodeId
      ? this.nodesMap.get(params.anchorNodeId)
      : undefined;

    const pos =
      params.position ??
      findCollisionFreePosition(
        existing,
        anchor,
        params.kind === 'question' ? 'below' : 'right'
      );

    const node: ThoughtNode = {
      id: createEntityId('node'),
      mapId,
      kind: params.kind,
      title: params.title.trim().slice(0, 120) || 'New Thought',
      summary: params.summary?.trim() || undefined,
      authorship: 'human',
      position: {
        x: Math.round(pos.x),
        y: Math.round(pos.y),
        pinned: true,
      },
      provenance: {
        createdBy: 'human-author',
        sourceTurnIds: [],
      },
      createdAt: now,
      updatedAt: now,
    };

    this.doc.transact(() => {
      this.nodesMap.set(node.id, node);
      if (anchor) {
        const edge: SemanticEdge = {
          id: createEntityId('edge'),
          mapId,
          sourceId: anchor.id,
          targetId: node.id,
          relation: params.edgeRelation ?? 'branches_from',
          authorship: 'human',
          createdAt: now,
        };
        this.edgesMap.set(edge.id, edge);
      }
      this.sessionMap.set('updatedAt', now);
    }, ORIGIN_HUMAN);

    return node;
  }

  /**
   * Human edit to any node promotes `ai_suggested` -> `ai_verified` and pins it.
   */
  public updateNodeByHuman(
    nodeId: string,
    patch: {
      title?: string;
      summary?: string;
      kind?: NodeKind;
      pinned?: boolean;
    }
  ): ThoughtNode | null {
    const current = this.nodesMap.get(nodeId);
    if (!current) return null;

    const now = new Date().toISOString();
    const nextAuthorship =
      current.authorship === 'ai_suggested' ? 'ai_verified' : current.authorship;

    const updated: ThoughtNode = {
      ...current,
      title:
        patch.title !== undefined
          ? patch.title.trim().slice(0, 120) || current.title
          : current.title,
      summary:
        patch.summary !== undefined
          ? patch.summary.trim() || undefined
          : current.summary,
      kind: patch.kind ?? current.kind,
      authorship: nextAuthorship,
      position: {
        ...current.position,
        pinned: patch.pinned !== undefined ? patch.pinned : true,
      },
      updatedAt: now,
    };

    this.doc.transact(() => {
      this.nodesMap.set(nodeId, updated);
      this.sessionMap.set('updatedAt', now);
    }, ORIGIN_HUMAN);

    return updated;
  }

  /**
   * Dragging a node immediately pins it and promotes any AI draft to human-verified.
   */
  public moveNodeByHuman(nodeId: string, position: Point): ThoughtNode | null {
    const current = this.nodesMap.get(nodeId);
    if (!current) return null;

    const now = new Date().toISOString();
    const nextAuthorship =
      current.authorship === 'ai_suggested' ? 'ai_verified' : current.authorship;

    const updated: ThoughtNode = {
      ...current,
      authorship: nextAuthorship,
      position: {
        x: Math.round(position.x),
        y: Math.round(position.y),
        pinned: true,
      },
      updatedAt: now,
    };

    this.doc.transact(() => {
      this.nodesMap.set(nodeId, updated);
    }, ORIGIN_HUMAN);

    return updated;
  }

  /**
   * Explicitly accepts an AI-suggested node into verified human-owned truth.
   */
  public acceptNodeSuggestion(nodeId: string): ThoughtNode | null {
    const current = this.nodesMap.get(nodeId);
    if (!current) return null;
    if (current.authorship !== 'ai_suggested') return current;

    const now = new Date().toISOString();
    const updated: ThoughtNode = {
      ...current,
      authorship: 'ai_verified',
      position: {
        ...current.position,
        pinned: true,
      },
      updatedAt: now,
    };

    this.doc.transact(() => {
      this.nodesMap.set(nodeId, updated);
      // Also verify edges attached strictly to now-verified nodes if desired?
      // Keep edge verification explicit or automatic when both endpoints are verified.
      for (const edge of this.edgesMap.values()) {
        if (
          edge.authorship === 'ai_suggested' &&
          (edge.sourceId === nodeId || edge.targetId === nodeId)
        ) {
          const otherId = edge.sourceId === nodeId ? edge.targetId : edge.sourceId;
          const otherNode = this.nodesMap.get(otherId);
          if (otherNode && otherNode.authorship !== 'ai_suggested') {
            this.edgesMap.set(edge.id, { ...edge, authorship: 'ai_verified' });
          }
        }
      }
      this.sessionMap.set('updatedAt', now);
    }, ORIGIN_HUMAN);

    return updated;
  }

  /**
   * Dismissing an AI suggestion removes it and records its title as a negative signal
   * so future AI synthesis respects the group's focus.
   */
  public dismissNodeSuggestion(nodeId: string): boolean {
    const current = this.nodesMap.get(nodeId);
    if (!current) return false;

    const now = new Date().toISOString();
    this.doc.transact(() => {
      if (current.authorship === 'ai_suggested') {
        const dismissed = [
          ...((this.sessionMap.get('dismissedTitles') as string[]) || []),
        ];
        if (!dismissed.includes(current.title)) {
          dismissed.push(current.title);
          this.sessionMap.set('dismissedTitles', dismissed);
        }
      }
      this.nodesMap.delete(nodeId);
      for (const edge of Array.from(this.edgesMap.values())) {
        if (edge.sourceId === nodeId || edge.targetId === nodeId) {
          this.edgesMap.delete(edge.id);
        }
      }
      this.sessionMap.set('updatedAt', now);
    }, ORIGIN_HUMAN);

    return true;
  }

  public deleteNodeByHuman(nodeId: string): boolean {
    return this.dismissNodeSuggestion(nodeId);
  }

  public addHumanEdge(params: {
    sourceId: string;
    targetId: string;
    relation: EdgeRelation;
    label?: string;
  }): SemanticEdge | null {
    if (params.sourceId === params.targetId) return null;
    if (!this.nodesMap.has(params.sourceId) || !this.nodesMap.has(params.targetId)) {
      return null;
    }

    const duplicate = Array.from(this.edgesMap.values()).find(
      (e) =>
        e.sourceId === params.sourceId &&
        e.targetId === params.targetId &&
        e.relation === params.relation
    );
    if (duplicate) return duplicate;

    const now = new Date().toISOString();
    const mapId = (this.sessionMap.get('id') as string) || 'map_default';
    const edge: SemanticEdge = {
      id: createEntityId('edge'),
      mapId,
      sourceId: params.sourceId,
      targetId: params.targetId,
      relation: params.relation,
      authorship: 'human',
      label: params.label?.trim() || undefined,
      createdAt: now,
    };

    this.doc.transact(() => {
      this.edgesMap.set(edge.id, edge);
      this.sessionMap.set('updatedAt', now);
    }, ORIGIN_HUMAN);

    return edge;
  }

  public acceptEdgeSuggestion(edgeId: string): SemanticEdge | null {
    const current = this.edgesMap.get(edgeId);
    if (!current) return null;
    const updated: SemanticEdge = { ...current, authorship: 'ai_verified' };
    this.doc.transact(() => {
      this.edgesMap.set(edgeId, updated);
    }, ORIGIN_HUMAN);
    return updated;
  }

  public deleteEdgeByHuman(edgeId: string): boolean {
    if (!this.edgesMap.has(edgeId)) return false;
    this.doc.transact(() => {
      this.edgesMap.delete(edgeId);
    }, ORIGIN_HUMAN);
    return true;
  }

  public autoArrangeUnpinned(): number {
    const nodes = Array.from(this.nodesMap.values());
    const edges = Array.from(this.edgesMap.values());
    const updates = arrangeUnpinnedNodes(nodes, edges);
    if (updates.size === 0) return 0;

    this.doc.transact(() => {
      for (const [nodeId, point] of updates.entries()) {
        const current = this.nodesMap.get(nodeId);
        if (current && !current.position.pinned) {
          this.nodesMap.set(nodeId, {
            ...current,
            position: { ...current.position, x: point.x, y: point.y },
          });
        }
      }
    }, ORIGIN_HUMAN);

    return updates.size;
  }

  /**
   * Executes a user-consented Chitanion Chitcode structural shortcut inside a
   * single atomic ORIGIN_HUMAN transaction so Cmd/Ctrl+Z reverses the entire move.
   */
  public applyChitcode(command: ChitcodeCommand): {
    applied: boolean;
    resultingNodeIds: string[];
  } {
    const mapId = (this.sessionMap.get('id') as string) || 'map_default';
    const nodes = Array.from(this.nodesMap.values());
    const edges = Array.from(this.edgesMap.values());
    const transform = buildChitcodeTransform(command, nodes, edges, mapId);
    if (!transform) {
      return { applied: false, resultingNodeIds: [] };
    }

    const now = new Date().toISOString();
    // Flush any pending undo group so each Chitcode gets its own clean undo step
    this.undoManager.stopCapturing();
    this.doc.transact(() => {
      for (const edgeId of transform.removeEdgeIds) {
        this.edgesMap.delete(edgeId);
      }
      for (const nodeId of transform.removeNodeIds) {
        this.nodesMap.delete(nodeId);
      }
      for (const node of transform.upsertNodes) {
        this.nodesMap.set(node.id, structuredClone(node));
      }
      for (const edge of transform.upsertEdges) {
        this.edgesMap.set(edge.id, structuredClone(edge));
      }
      this.sessionMap.set('updatedAt', now);
    }, ORIGIN_HUMAN);
    this.undoManager.stopCapturing();

    return { applied: true, resultingNodeIds: transform.resultingNodeIds };
  }

  /**
   * Toggles expand/collapse on a collapsible Parking Lot node created by /park-tangent.
   */
  public toggleParkingLot(nodeId: string): boolean {
    const current = this.nodesMap.get(nodeId);
    if (!current || current.metadata?.variant !== 'parking_lot') return false;

    const now = new Date().toISOString();
    const updated: ThoughtNode = {
      ...current,
      metadata: {
        ...current.metadata,
        collapsed: !current.metadata.collapsed,
      },
      updatedAt: now,
    };

    this.doc.transact(() => {
      this.nodesMap.set(nodeId, updated);
      this.sessionMap.set('updatedAt', now);
    }, ORIGIN_HUMAN);

    return true;
  }

  public addDialogueTurn(params: {
    speaker: string;
    text: string;
    source: 'voice' | 'typed' | 'sample';
  }): DialogueTurn {
    const turn: DialogueTurn = {
      id: createEntityId('turn'),
      speaker: params.speaker.trim() || 'Participant',
      text: params.text.trim(),
      timestamp: new Date().toISOString(),
      source: params.source,
      linkedNodeIds: [],
    };

    this.doc.transact(() => {
      this.turnsArray.push([turn]);
    }, ORIGIN_HUMAN);

    return turn;
  }

  /**
   * Applies strictly typed deterministic AI synthesis deltas to the CRDT graph.
   * Enforces all non-negotiable Chitváài invariants:
   * - Never overwrites, deletes, or forcibly moves human-owned or pinned nodes.
   * - Deduplicates against dismissed suggestions and highly similar existing nodes.
   * - Stages all new nodes & edges with `authorship: 'ai_suggested'`.
   */
  public applyAIDeltas(
    deltas: GraphDeltaOp[],
    turnId?: string
  ): { appliedNodeIds: string[]; entries: DeltaLogEntry[] } {
    const now = new Date().toISOString();
    const mapId = (this.sessionMap.get('id') as string) || 'map_default';
    const dismissedTitles =
      (this.sessionMap.get('dismissedTitles') as string[]) || [];

    const tempIdToRealId = new Map<string, string>();
    const appliedNodeIds: string[] = [];
    const entries: DeltaLogEntry[] = [];

    this.doc.transact(() => {
      const resolveRef = (ref: string): string | undefined => {
        if (tempIdToRealId.has(ref)) return tempIdToRealId.get(ref);
        if (this.nodesMap.has(ref)) return ref;
        // Fallback: match by normalized title if Gemini referenced a title string
        const norm = normalizeTitle(ref);
        for (const n of this.nodesMap.values()) {
          if (normalizeTitle(n.title) === norm) return n.id;
        }
        return undefined;
      };

      const isDismissed = (title: string): boolean =>
        dismissedTitles.some((d) => titleSimilarity(d, title) >= 0.78);

      const findNearDuplicate = (title: string): ThoughtNode | undefined => {
        for (const n of this.nodesMap.values()) {
          if (titleSimilarity(n.title, title) >= 0.82) return n;
        }
        return undefined;
      };

      for (const delta of deltas) {
        if (delta.op === 'ADD_NODE' || delta.op === 'FLAG_OPEN_QUESTION') {
          const kind: NodeKind =
            delta.op === 'FLAG_OPEN_QUESTION' ? 'question' : delta.kind;
          const anchorRef =
            delta.op === 'FLAG_OPEN_QUESTION'
              ? delta.relatedNodeId
              : delta.anchorNodeId;
          const title = delta.title.trim().slice(0, 100);

          if (!title) {
            entries.push({
              id: createEntityId('dlog'),
              timestamp: now,
              turnId,
              delta,
              status: 'skipped',
              note: 'Empty title ignored.',
            });
            continue;
          }

          if (isDismissed(title)) {
            entries.push({
              id: createEntityId('dlog'),
              timestamp: now,
              turnId,
              delta,
              status: 'deduplicated',
              note: 'Respecting previously dismissed suggestion.',
            });
            continue;
          }

          const duplicate = findNearDuplicate(title);
          if (duplicate) {
            if (delta.tempId) tempIdToRealId.set(delta.tempId, duplicate.id);
            entries.push({
              id: createEntityId('dlog'),
              timestamp: now,
              turnId,
              delta,
              status: 'deduplicated',
              note: `Linked to existing node "${duplicate.title}".`,
              resultNodeId: duplicate.id,
            });
            appliedNodeIds.push(duplicate.id);
            continue;
          }

          const resolvedAnchorId = anchorRef ? resolveRef(anchorRef) : undefined;
          const anchorNode = resolvedAnchorId
            ? this.nodesMap.get(resolvedAnchorId)
            : undefined;
          const existing = Array.from(this.nodesMap.values());
          const pos = findCollisionFreePosition(
            existing,
            anchorNode,
            kind === 'question' ? 'below' : 'right'
          );

          const node: ThoughtNode = {
            id: createEntityId('node'),
            mapId,
            kind,
            title,
            summary: delta.summary?.trim() || undefined,
            authorship: 'ai_suggested',
            position: { x: pos.x, y: pos.y, pinned: false },
            provenance: {
              createdBy: 'gemini-synthesis-v1',
              sourceTurnIds:
                delta.sourceTurnIds.length > 0
                  ? delta.sourceTurnIds
                  : turnId
                    ? [turnId]
                    : [],
              confidence: delta.confidence ?? 0.84,
            },
            createdAt: now,
            updatedAt: now,
          };

          this.nodesMap.set(node.id, node);
          if (delta.tempId) tempIdToRealId.set(delta.tempId, node.id);
          appliedNodeIds.push(node.id);

          // Automatically attach an AI-proposed edge when flagging an open question linked to a node
          if (delta.op === 'FLAG_OPEN_QUESTION' && anchorNode) {
            const edge: SemanticEdge = {
              id: createEntityId('edge'),
              mapId,
              sourceId: anchorNode.id,
              targetId: node.id,
              relation: 'branches_from',
              authorship: 'ai_suggested',
              label: 'raises question',
              createdAt: now,
            };
            this.edgesMap.set(edge.id, edge);
          }

          entries.push({
            id: createEntityId('dlog'),
            timestamp: now,
            turnId,
            delta,
            status: 'applied',
            resultNodeId: node.id,
          });
        } else if (delta.op === 'MERGE_CONCEPT') {
          const targetId = resolveRef(delta.targetNodeId);
          const target = targetId ? this.nodesMap.get(targetId) : undefined;

          if (!target) {
            entries.push({
              id: createEntityId('dlog'),
              timestamp: now,
              turnId,
              delta,
              status: 'skipped',
              note: `Target node "${delta.targetNodeId}" not found.`,
            });
            continue;
          }

          // NON-NEGOTIABLE PRINCIPLE: Never overwrite human-authored or pinned nodes!
          if (isHumanProtected(target)) {
            entries.push({
              id: createEntityId('dlog'),
              timestamp: now,
              turnId,
              delta,
              status: 'protected',
              note: `Protected human-owned node "${target.title}" from AI overwrite.`,
              resultNodeId: target.id,
            });
            appliedNodeIds.push(target.id);
            continue;
          }

          const mergedSummary = target.summary
            ? `${target.summary} ${delta.appendSummary.trim()}`
            : delta.appendSummary.trim();

          const mergedTurns = Array.from(
            new Set([
              ...target.provenance.sourceTurnIds,
              ...(delta.sourceTurnIds.length > 0
                ? delta.sourceTurnIds
                : turnId
                  ? [turnId]
                  : []),
            ])
          );

          this.nodesMap.set(target.id, {
            ...target,
            summary: mergedSummary.slice(0, 320),
            provenance: {
              ...target.provenance,
              sourceTurnIds: mergedTurns,
            },
            updatedAt: now,
          });
          appliedNodeIds.push(target.id);

          entries.push({
            id: createEntityId('dlog'),
            timestamp: now,
            turnId,
            delta,
            status: 'applied',
            note: `Enriched AI draft "${target.title}".`,
            resultNodeId: target.id,
          });
        } else if (delta.op === 'PROPOSE_EDGE') {
          const sourceId = resolveRef(delta.sourceRef);
          const targetId = resolveRef(delta.targetRef);

          if (!sourceId || !targetId || sourceId === targetId) {
            entries.push({
              id: createEntityId('dlog'),
              timestamp: now,
              turnId,
              delta,
              status: 'skipped',
              note: 'Could not resolve both endpoints for edge.',
            });
            continue;
          }

          const exists = Array.from(this.edgesMap.values()).some(
            (e) =>
              e.sourceId === sourceId &&
              e.targetId === targetId &&
              e.relation === delta.relation
          );

          if (exists) {
            entries.push({
              id: createEntityId('dlog'),
              timestamp: now,
              turnId,
              delta,
              status: 'deduplicated',
              note: 'Connection already exists on canvas.',
            });
            continue;
          }

          const edge: SemanticEdge = {
            id: createEntityId('edge'),
            mapId,
            sourceId,
            targetId,
            relation: delta.relation,
            authorship: 'ai_suggested',
            label: delta.label?.trim() || undefined,
            createdAt: now,
          };

          this.edgesMap.set(edge.id, edge);
          entries.push({
            id: createEntityId('dlog'),
            timestamp: now,
            turnId,
            delta,
            status: 'applied',
            resultEdgeId: edge.id,
          });
        }
      }

      // Attach linkedNodeIds back to the source dialogue turn for bidirectional provenance
      if (turnId && appliedNodeIds.length > 0) {
        const turns = this.turnsArray.toArray();
        const idx = turns.findIndex((t) => t.id === turnId);
        if (idx >= 0) {
          const existingTurn = turns[idx];
          const updatedTurn: DialogueTurn = {
            ...existingTurn,
            linkedNodeIds: Array.from(
              new Set([...existingTurn.linkedNodeIds, ...appliedNodeIds])
            ),
          };
          this.turnsArray.delete(idx, 1);
          this.turnsArray.insert(idx, [updatedTurn]);
        }
      }

      if (entries.length > 0) {
        this.deltaLogArray.push(entries);
      }

      this.sessionMap.set('updatedAt', now);
    }, ORIGIN_AI);

    return { appliedNodeIds: Array.from(new Set(appliedNodeIds)), entries };
  }
}
