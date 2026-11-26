import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ChitvaGraphStore,
  computeEdgeGeometry,
  createArchitectureReviewSeed,
  exportSnapshotToMarkdown,
  findCollisionFreePosition,
  NODE_CARD_HEIGHT,
  NODE_CARD_WIDTH,
  rectsOverlap,
  type GraphDeltaOp,
} from './index';

test('Human authorship invariant: AI MERGE_CONCEPT never overwrites human or pinned nodes', () => {
  const store = new ChitvaGraphStore(createArchitectureReviewSeed());
  const before = store
    .getSnapshot()
    .nodes.find((n) => n.id === 'node_human_authorship');
  assert.ok(before);
  assert.equal(before.authorship, 'human');

  const deltas: GraphDeltaOp[] = [
    {
      op: 'MERGE_CONCEPT',
      targetNodeId: 'node_human_authorship',
      appendSummary: 'Attempted AI overwrite of human decision.',
      sourceTurnIds: ['turn_test'],
    },
  ];

  const result = store.applyAIDeltas(deltas, 'turn_test');
  const after = store
    .getSnapshot()
    .nodes.find((n) => n.id === 'node_human_authorship');

  assert.equal(result.entries[0]?.status, 'protected');
  assert.equal(after?.summary, before.summary);
  assert.deepEqual(after?.position, before.position);
});

test('Authorship promotion: accepting or dragging an AI draft promotes it to ai_verified and pins it', () => {
  const store = new ChitvaGraphStore(createArchitectureReviewSeed());
  const draft = store.getSnapshot().nodes.find((n) => n.id === 'node_ai_staging');
  assert.ok(draft);
  assert.equal(draft.authorship, 'ai_suggested');
  assert.equal(draft.position.pinned, false);

  const promoted = store.acceptNodeSuggestion('node_ai_staging');
  assert.ok(promoted);
  assert.equal(promoted.authorship, 'ai_verified');
  assert.equal(promoted.position.pinned, true);

  // Also test dragging another AI draft promotes & pins it
  const moved = store.moveNodeByHuman('node_q_dedup', { x: 960, y: 120 });
  assert.ok(moved);
  assert.equal(moved.authorship, 'ai_verified');
  assert.equal(moved.position.pinned, true);
  assert.equal(moved.position.x, 960);
});

test('Dismissed AI suggestion memory prevents duplicate re-proposal', () => {
  const store = new ChitvaGraphStore(createArchitectureReviewSeed());
  const removed = store.dismissNodeSuggestion('node_ai_staging');
  assert.equal(removed, true);

  const snapshotAfterDismiss = store.getSnapshot();
  assert.ok(
    snapshotAfterDismiss.session.dismissedTitles.includes(
      'Visual Staging for AI Draft Nodes'
    )
  );

  const result = store.applyAIDeltas([
    {
      op: 'ADD_NODE',
      kind: 'concept',
      title: 'Visual Staging for AI Draft Nodes',
      summary: 'Re-proposed concept',
      sourceTurnIds: ['turn_99'],
    },
  ]);

  assert.equal(result.entries[0]?.status, 'deduplicated');
  assert.equal(
    store.getSnapshot().nodes.some((n) => n.title === 'Visual Staging for AI Draft Nodes'),
    false
  );
});

test('Deterministic delta pipeline: ADD_NODE + PROPOSE_EDGE + FLAG_OPEN_QUESTION link tempIds cleanly', () => {
  const store = new ChitvaGraphStore(createArchitectureReviewSeed());
  const turn = store.addDialogueTurn({
    speaker: 'Ananya',
    text: 'We need IndexedDB snapshots for offline resilience.',
    source: 'typed',
  });

  const result = store.applyAIDeltas(
    [
      {
        op: 'ADD_NODE',
        tempId: 'tmp_idb',
        kind: 'concept',
        title: 'IndexedDB Offline Snapshot Store',
        summary: 'Persists Yjs binary deltas locally across reloads and outages.',
        anchorNodeId: 'node_crdt_core',
        confidence: 0.92,
        sourceTurnIds: [turn.id],
      },
      {
        op: 'PROPOSE_EDGE',
        sourceRef: 'node_crdt_core',
        targetRef: 'tmp_idb',
        relation: 'depends_on',
        label: 'persists via',
        sourceTurnIds: [turn.id],
      },
      {
        op: 'FLAG_OPEN_QUESTION',
        title: 'How large can IndexedDB Yjs logs grow before compaction?',
        relatedNodeId: 'tmp_idb',
        sourceTurnIds: [turn.id],
      },
    ],
    turn.id
  );

  assert.equal(result.entries.filter((e) => e.status === 'applied').length, 3);
  const snap = store.getSnapshot();
  const idbNode = snap.nodes.find((n) => n.title === 'IndexedDB Offline Snapshot Store');
  const qNode = snap.nodes.find(
    (n) => n.title === 'How large can IndexedDB Yjs logs grow before compaction?'
  );
  assert.ok(idbNode);
  assert.ok(qNode);
  assert.equal(idbNode.authorship, 'ai_suggested');
  assert.equal(qNode.kind, 'question');

  const edge = snap.edges.find(
    (e) => e.sourceId === 'node_crdt_core' && e.targetId === idbNode.id
  );
  assert.ok(edge);
  assert.equal(edge.authorship, 'ai_suggested');
  assert.equal(edge.relation, 'depends_on');

  const updatedTurn = snap.turns.find((t) => t.id === turn.id);
  assert.ok(updatedTurn?.linkedNodeIds.includes(idbNode.id));
});

test('Spatial layout produces collision-free coordinates and valid cubic Bézier curves', () => {
  const seed = createArchitectureReviewSeed();
  const anchor = seed.nodes[0];
  const candidatePos = findCollisionFreePosition(seed.nodes, anchor, 'right');

  const candidateRect = {
    x: candidatePos.x,
    y: candidatePos.y,
    width: NODE_CARD_WIDTH,
    height: NODE_CARD_HEIGHT,
  };

  for (const node of seed.nodes) {
    const existingRect = {
      x: node.position.x,
      y: node.position.y,
      width: NODE_CARD_WIDTH,
      height: NODE_CARD_HEIGHT,
    };
    assert.equal(rectsOverlap(candidateRect, existingRect, 20), false);
  }

  const curve = computeEdgeGeometry(seed.nodes[0], seed.nodes[1]);
  assert.ok(curve.path.startsWith('M '));
  assert.ok(curve.path.includes(' C '));
  assert.equal(Number.isFinite(curve.midX), true);
  assert.equal(Number.isFinite(curve.midY), true);
});

test('Yjs CRDT binary snapshot encodes, restores, and exports to Markdown cleanly', () => {
  const storeA = new ChitvaGraphStore(createArchitectureReviewSeed());
  storeA.addHumanNode({
    kind: 'action',
    title: 'Ship pilot workspace to 3 partner teams',
  });

  const encoded = storeA.encodeStateBase64();
  const storeB = new ChitvaGraphStore();
  assert.equal(storeB.applyStateBase64(encoded), true);

  const snapB = storeB.getSnapshot();
  assert.equal(
    snapB.nodes.some((n) => n.title === 'Ship pilot workspace to 3 partner teams'),
    true
  );

  const md = exportSnapshotToMarkdown(snapB);
  assert.ok(md.includes('# Local-First Spatial Engine Review'));
  assert.ok(md.includes('Ship pilot workspace to 3 partner teams'));
});
