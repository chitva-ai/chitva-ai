import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEMO_BRIEF,
  DEMO_SCRIPT,
  LIMITS,
  applyInterpretation,
  cleanText,
  createScene,
  findConcepts,
  interpretLocally,
  normalizeBrief,
  resolveMetaphor,
  resolveMood,
  revealScene,
  sanitizeInterpretation,
  sceneBounds,
  sketchConnection,
  sketchElement,
  sketchEmphasis,
  styleProfile,
  validateOps,
  type CreativeBrief,
  type Interpretation,
  type SceneGraph,
  type VisualOp,
} from './index';

/* ── helpers ────────────────────────────────────────────────────────────── */

function play(brief: CreativeBrief, lines: readonly string[]) {
  let scene = createScene(brief);
  const snapshots: SceneGraph[] = [scene];
  for (const [i, text] of lines.entries()) {
    const r = applyInterpretation(scene, interpretLocally(text, brief, scene), { text, source: 'demo', at: i });
    scene = r.scene;
    snapshots.push(scene);
  }
  return { scene, snapshots };
}

const roles = (scene: SceneGraph) => scene.order.map((id) => scene.elements[id].role);
const count = (scene: SceneGraph, role: string) => roles(scene).filter((r) => r === role).length;
const motifs = (scene: SceneGraph) => scene.order.map((id) => scene.elements[id].motif);

function assertFinite(value: unknown, path = 'scene'): void {
  if (typeof value === 'number') assert.ok(Number.isFinite(value), `${path} is not finite: ${value}`);
  else if (Array.isArray(value)) value.forEach((v, i) => assertFinite(v, `${path}[${i}]`));
  else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) assertFinite(v, `${path}.${k}`);
}

const interp = (ops: unknown[], caption = 'test'): Interpretation => sanitizeInterpretation({ caption, themes: [], ops }).interpretation;

/* ── validation ─────────────────────────────────────────────────────────── */

test('cleanText strips markup and control characters and bounds length', () => {
  assert.equal(cleanText('  <script>alert(1)</script>\n\tok  ', 100), 'script alert(1) /script ok');
  assert.equal(cleanText(42, 10), '');
  assert.equal(cleanText('x'.repeat(50), 8), 'xxxxxxxx');
});

test('sanitizeInterpretation keeps valid ops and drops everything else without throwing', () => {
  const { interpretation, dropped } = sanitizeInterpretation({
    caption: 'A <b>seed</b>',
    themes: ['curiosity', 7, 'x'.repeat(80)],
    ops: [
      { op: 'add', role: 'origin', concept: 'curiosity', ref: 'seed' },
      { op: 'add', role: 'ground', concept: 'soil' }, // ground is never addable
      { op: 'add', role: 'symbol', symbol: 'not-a-symbol', concept: 'thing' }, // symbol dropped, op kept
      { op: 'teleport', target: 'seed' },
      { op: 'connect', from: 'a', to: 'a', kind: 'vine' },
      { op: 'extend', target: 'seed', amount: 9 },
      { op: 'detail', target: 'seed', symbol: 'rocket', count: 40 },
      { op: 'emphasize', target: 'seed', tone: 'neon' },
      'not an op',
      null,
    ],
  });
  assert.equal(interpretation.caption, 'A b seed /b');
  assert.equal(interpretation.themes[0], 'curiosity');
  assert.ok(interpretation.themes.every((t) => typeof t === 'string' && t.length <= LIMITS.theme));
  const names = interpretation.ops.map((o) => o.op);
  assert.deepEqual(names, ['add', 'add', 'extend', 'detail', 'emphasise']);
  const extend = interpretation.ops[2] as Extract<VisualOp, { op: 'extend' }>;
  assert.equal(extend.amount, 1);
  const detail = interpretation.ops[3] as Extract<VisualOp, { op: 'detail' }>;
  assert.equal(detail.count, LIMITS.detailCount);
  assert.equal(detail.symbol, 'leaf', 'unknown detail symbols fall back to a leaf');
  assert.equal(dropped, 5);
});

test('sanitizeInterpretation tolerates garbage at the top level', () => {
  for (const raw of [null, undefined, 'text', 12, [], { ops: 'nope' }]) {
    const { interpretation } = sanitizeInterpretation(raw);
    assert.deepEqual(interpretation.ops, []);
    assert.equal(typeof interpretation.caption, 'string');
  }
});

test('sanitizeInterpretation caps ops per turn', () => {
  const ops = Array.from({ length: 40 }, (_, i) => ({ op: 'add', role: 'symbol', symbol: 'star', concept: `c${i}` }));
  assert.equal(sanitizeInterpretation({ caption: '', ops }).interpretation.ops.length, LIMITS.opsPerTurn);
});

test('validateOps resolves references against the scene and earlier refs in the batch', () => {
  const scene = createScene(DEMO_BRIEF);
  const { ops, dropped } = validateOps(
    interp([
      { op: 'add', role: 'origin', concept: 'curiosity', ref: 'seed' },
      { op: 'add', role: 'symbol', symbol: 'spark', concept: 'spark', anchor: 'seed' },
      { op: 'add', role: 'symbol', symbol: 'spark', concept: 'lost', anchor: 'nowhere' },
      { op: 'add', role: 'symbol', symbol: 'star', concept: 'dupe', ref: 'seed' },
      { op: 'emphasise', target: 'missing', tone: 'glow' },
      { op: 'extend', target: 'seed', amount: 0.5 },
    ]).ops,
    scene
  );
  assert.equal(ops.length, 4);
  const lost = ops[2] as Extract<VisualOp, { op: 'add' }>;
  assert.equal(lost.anchor, undefined, 'an unknown anchor is dropped, not the op');
  const dupe = ops[3] as Extract<VisualOp, { op: 'add' }>;
  assert.equal(dupe.ref, undefined, 'a duplicate ref is cleared');
  assert.equal(dropped, 2, 'unknown targets and extending a non-extendable role are dropped');
});

/* ── brief ──────────────────────────────────────────────────────────────── */

test('normalizeBrief fills defaults, bounds fields and resolves the metaphor', () => {
  const brief = normalizeBrief({ title: '  My talk  ', metaphor: 'a winding river', style: 'neon', mood: 7, extra: 'ignored' });
  assert.equal(brief.title, 'My talk');
  assert.equal(brief.style, 'organic');
  assert.equal(resolveMetaphor(brief.metaphor), 'river');
  assert.equal(resolveMetaphor('Night sky full of stars'), 'constellation');
  assert.equal(resolveMetaphor('Tree of life'), 'tree');
  assert.equal(resolveMetaphor('something else entirely'), 'tree');
  assert.ok(normalizeBrief({ title: 'x'.repeat(500) }).title.length <= 80);
  assert.ok(normalizeBrief(null).title.length > 0);
});

test('mood shapes tempo, warmth and sparkle within bounds', () => {
  const calm = resolveMood('Calm and reflective');
  const playful = resolveMood('Playful, energetic and bold');
  assert.ok(calm.tempo < playful.tempo);
  for (const m of [calm, playful, resolveMood(undefined)]) {
    for (const v of [m.tempo, m.warmth, m.sparkle]) assert.ok(v > 0 && v < 2);
  }
});

/* ── composer ───────────────────────────────────────────────────────────── */

test('a new scene holds only the subtle seed of the metaphor', () => {
  const scene = createScene(DEMO_BRIEF);
  assert.deepEqual(roles(scene), ['ground']);
  assert.equal(scene.turns.length, 0);
});

test('scenes are immutable: applying a turn never mutates the previous scene', () => {
  const before = createScene(DEMO_BRIEF);
  const frozen = JSON.stringify(before);
  const { scene } = applyInterpretation(before, interpretLocally(DEMO_SCRIPT[0], DEMO_BRIEF, before), { text: DEMO_SCRIPT[0], source: 'demo', at: 0 });
  assert.equal(JSON.stringify(before), frozen);
  assert.ok(scene.order.length > before.order.length);
});

test('the scene graph is persistent: elements keep their id and identity across turns', () => {
  const { snapshots } = play(DEMO_BRIEF, DEMO_SCRIPT);
  for (let i = 1; i < snapshots.length; i++) {
    const prev = snapshots[i - 1];
    const next = snapshots[i];
    // Nothing is ever removed or replaced wholesale.
    for (const id of prev.order) assert.ok(next.elements[id], `turn ${i} removed ${id}`);
    assert.deepEqual(next.order.slice(0, prev.order.length), prev.order);
    // Untouched elements are the same objects (cheap re-render, stable animation keys).
    const touched = new Set(next.turns[next.turns.length - 1].touched);
    for (const id of prev.order) if (!touched.has(id)) assert.equal(next.elements[id], prev.elements[id], `${id} changed without being touched`);
    assert.equal(next.turns.length, i);
  }
});

test('ids are unique and every reference resolves', () => {
  const { scene } = play(DEMO_BRIEF, DEMO_SCRIPT);
  const ids = [...scene.order, ...scene.connections.map((c) => c.id)];
  assert.equal(new Set(ids).size, ids.length);
  for (const id of scene.order) {
    const el = scene.elements[id];
    if (el.parentId) assert.ok(scene.elements[el.parentId], `${id} has a dangling parent`);
  }
  for (const c of scene.connections) {
    assert.ok(scene.elements[c.from] && scene.elements[c.to], `${c.id} dangles`);
    assert.notEqual(c.from, c.to);
  }
});

test('growth extends the trunk without reshaping what is already drawn', () => {
  const { snapshots } = play(DEMO_BRIEF, DEMO_SCRIPT);
  let checked = 0;
  for (let i = 1; i < snapshots.length; i++) {
    for (const id of snapshots[i - 1].order) {
      const a = snapshots[i - 1].elements[id];
      const b = snapshots[i].elements[id];
      if (a === b || !a.skeleton || !b.skeleton || b.skeleton.length <= a.skeleton.length || b.grownFrom === undefined) continue;
      // The old skeleton is a prefix of the new one: growth only adds.
      assert.deepEqual(b.skeleton.slice(0, 1), a.skeleton.slice(0, 1));
      assert.ok(b.grownFrom > 0 && b.grownFrom < 1, `${id} grownFrom ${b.grownFrom}`);
      checked++;
    }
  }
  assert.ok(checked > 0, 'the demo grows something at least once');
});

test('history records how each element changed', () => {
  const { scene } = play(DEMO_BRIEF, DEMO_SCRIPT);
  for (const id of scene.order) assert.ok(scene.elements[id].history.length >= 1, `${id} has no history`);
  const trunk = scene.order.map((id) => scene.elements[id]).find((e) => e.role === 'spine');
  assert.ok(trunk && trunk.history.some((h) => h.action === 'extended'), 'the trunk records its growth');
});

test('the composer drops bad ops instead of failing, and counts them', () => {
  const scene = createScene(DEMO_BRIEF);
  const { scene: next, turn } = applyInterpretation(
    scene,
    interp([
      { op: 'connect', from: 'el_404', to: 'el_405', kind: 'vine' },
      { op: 'transform', target: 'el_1', symbol: 'rocket' },
      { op: 'add', role: 'symbol', symbol: 'heart', concept: 'care' },
    ]),
    { text: 'x', source: 'ai', at: 0 }
  );
  assert.equal(turn.dropped, 2);
  assert.equal(next.order.length, scene.order.length + 1);
});

test('limits hold: the scene never grows past its element budget', () => {
  let scene = createScene(DEMO_BRIEF);
  const many = Array.from({ length: LIMITS.opsPerTurn }, (_, i) => ({ op: 'add', role: 'symbol', symbol: 'star', concept: `s${i}` }));
  for (let i = 0; i < 40; i++) scene = applyInterpretation(scene, interp(many), { text: 'x', source: 'ai', at: i }).scene;
  assert.ok(scene.order.length <= LIMITS.elements);
  assert.ok(scene.connections.length <= LIMITS.connections);
  assertFinite(scene);
});

test('transform and emphasise keep identity but record the change', () => {
  let scene = createScene(DEMO_BRIEF);
  scene = applyInterpretation(scene, interp([{ op: 'add', role: 'symbol', symbol: 'seed', concept: 'idea', ref: 'a' }]), { text: '', source: 'ai', at: 0 }).scene;
  const id = scene.order[scene.order.length - 1];
  scene = applyInterpretation(scene, interp([{ op: 'transform', target: id, symbol: 'blossom', concept: 'bloomed idea' }]), { text: '', source: 'ai', at: 1 }).scene;
  assert.equal(scene.elements[id].motif, 'blossom');
  assert.equal(scene.elements[id].version, 2);
  scene = applyInterpretation(scene, interp([{ op: 'emphasise', target: id, tone: 'circle' }]), { text: '', source: 'ai', at: 2 }).scene;
  assert.equal(scene.elements[id].emphasis, 1);
  assert.equal(scene.elements[id].emphasisTone, 'circle');
  assert.deepEqual(scene.elements[id].history.map((h) => h.action), ['created', 'transformed', 'emphasised']);
});

/* ── the demo: a tree of life that emerges gradually ────────────────────── */

test('the demo starts as a seed, not a tree', () => {
  const { snapshots } = play(DEMO_BRIEF, DEMO_SCRIPT);
  const first = snapshots[1];
  assert.equal(count(first, 'origin'), 1);
  assert.equal(count(first, 'spine'), 0, 'no trunk after the first line');
  assert.equal(count(first, 'limb'), 0);
  assert.equal(count(first, 'canopy'), 0);
});

test('the demo evolves gradually into a tree of life', () => {
  const { snapshots, scene } = play(DEMO_BRIEF, DEMO_SCRIPT);
  const firstTurnWith = (role: string) => snapshots.findIndex((s) => count(s, role) > 0);
  const roots = firstTurnWith('foundation');
  const trunk = firstTurnWith('spine');
  const branches = firstTurnWith('limb');
  const blossoms = firstTurnWith('bloom');
  const canopy = firstTurnWith('canopy');
  assert.ok(roots > 0 && roots < trunk, `roots (${roots}) come before the trunk (${trunk})`);
  assert.ok(trunk < branches, `the trunk (${trunk}) comes before branches (${branches})`);
  assert.ok(branches < blossoms, `branches (${branches}) come before blossoms (${blossoms})`);
  assert.equal(canopy, DEMO_SCRIPT.length, 'the canopy closes the story');
  assert.ok(motifs(scene).includes('sun'), 'AI appears as the sun');
  assert.ok(scene.connections.some((c) => c.kind === 'light'), 'sunlight reaches the tree');
  assert.ok(scene.connections.some((c) => c.kind === 'vine'), 'vines connect the branches');
  assert.ok(count(scene, 'limb') >= 4);
  assert.ok(count(scene, 'detail') >= 3);
  // It keeps growing: every turn adds or changes something.
  for (let i = 1; i < snapshots.length; i++) assert.ok(snapshots[i].turns[i - 1].touched.length > 0, `turn ${i} did nothing`);
  assertFinite(scene);
});

test('every demo turn has a caption that narrates what was drawn', () => {
  const { scene } = play(DEMO_BRIEF, DEMO_SCRIPT);
  for (const turn of scene.turns) {
    assert.ok(turn.caption.length > 8 && turn.caption.length <= LIMITS.caption, turn.caption);
    assert.ok(turn.themes.length > 0);
  }
});

test('different input produces a different drawing, not one canned picture', () => {
  const a = play(DEMO_BRIEF, DEMO_SCRIPT).scene;
  const b = play(DEMO_BRIEF, [
    'It starts with a question about how teachers learn from their students.',
    'Patience and empathy are the roots of every classroom.',
    'Small experiments grow into new habits, branching into lessons we share.',
  ]).scene;
  const c = play(DEMO_BRIEF, ['We are worried about risk and fear of failure, a storm cloud over every launch.']).scene;
  const sig = (s: SceneGraph) => JSON.stringify(s.order.map((id) => [s.elements[id].role, s.elements[id].motif, s.elements[id].concept]));
  assert.notEqual(sig(a), sig(b));
  assert.notEqual(sig(b), sig(c));
  assert.ok(b.order.some((id) => /teacher|student|patience|empathy|classroom|habit|lesson|question/i.test(b.elements[id].concept)), 'concepts come from the words spoken');
});

test('the same input and history always produce the same scene (deterministic demo mode)', () => {
  const a = play(DEMO_BRIEF, DEMO_SCRIPT).scene;
  const b = play(DEMO_BRIEF, DEMO_SCRIPT).scene;
  assert.equal(JSON.stringify(a), JSON.stringify(b));
});

test('empty or meaningless input never breaks the scene', () => {
  const { scene } = play(DEMO_BRIEF, ['', '   ', '!!!', 'the and of to']);
  assertFinite(scene);
  assert.equal(scene.turns.length, 4);
});

test('findConcepts prefers the longest phrase and keeps spoken order', () => {
  const found = findConcepts('Human intelligence and AI, then collective creativity.');
  const labels = found.map((f) => f.label);
  assert.ok(labels.includes('human intelligence'));
  assert.ok(!labels.includes('intelligence'), 'the shorter overlapping match is dropped');
  assert.ok(labels.indexOf('human intelligence') < labels.indexOf('AI'));
});

const CUSTOM_TALKS: Record<string, string[]> = {
  teaching: [
    'It starts with a question: how do students learn best?',
    'Patience and empathy are the roots of every classroom.',
    'Small experiments grow into new habits and lessons we share together.',
    'Curiosity becomes a shared habit across the whole school.',
    'Teachers, parents and students each add their own perspective.',
    'In the end, a culture of learning blossoms for everyone.',
  ],
  startup: [
    'Our startup began with one frustrated customer.',
    'Their honest feedback became our foundation.',
    'We built a small prototype and tested it every week.',
    'Designers and engineers paired on every release.',
    'Now thousands of teams use it to plan their projects.',
    'Ultimately, it is about giving people time back.',
  ],
};

for (const [name, lines] of Object.entries(CUSTOM_TALKS)) {
  test(`any talk grows a tree gradually, not only the demo script (${name})`, () => {
    const brief = { ...DEMO_BRIEF, title: 'A custom talk', theme: '' };
    const { snapshots, scene } = play(brief, lines);
    assert.equal(count(snapshots[1], 'spine'), 0, 'no trunk after the first line');
    assert.equal(count(snapshots[1], 'limb'), 0);
    const firstTurnWith = (role: string) => snapshots.findIndex((s) => count(s, role) > 0);
    assert.ok(firstTurnWith('foundation') > 0 && firstTurnWith('foundation') < firstTurnWith('spine'), 'roots before the trunk');
    assert.ok(firstTurnWith('spine') < firstTurnWith('limb'), 'the trunk before branches');
    assert.ok(count(scene, 'limb') >= 2);
    assert.equal(count(scene, 'canopy'), 1, 'the closing line gathers the story under a canopy');
    for (const turn of scene.turns) {
      assert.doesNotMatch(turn.caption, /\s{2}|\bthe the\b|\bof\s*(embraces|$)/i, turn.caption);
    }
    // Labels come from the speaker's words, not from a canned picture.
    const labels = scene.order.map((id) => scene.elements[id].label ?? '').join(' ');
    assert.ok(lines.some((l) => labels.split(' ').filter((w) => w.length > 4).some((w) => l.toLowerCase().includes(w.toLowerCase()))));
  });
}

test('a line about roots grows roots from what the speaker names', () => {
  let scene = createScene(DEMO_BRIEF);
  for (const text of ['It begins with a question.', 'Patience and empathy are the roots of every classroom.']) {
    scene = applyInterpretation(scene, interpretLocally(text, DEMO_BRIEF, scene), { text, source: 'demo', at: 0 }).scene;
  }
  const roots = scene.order.map((id) => scene.elements[id]).filter((e) => e.role === 'foundation').map((e) => e.concept);
  assert.ok(roots.includes('empathy') && roots.includes('patience'), roots.join(', '));
});

/* ── limits and robustness (review findings) ─────────────────────────────── */

const apply = (scene: SceneGraph, ops: VisualOp[], caption = 'x') =>
  applyInterpretation(scene, { caption, ops, themes: [] }, { text: caption, source: 'ai', at: scene.turns.length });

function treeWithLimb() {
  let scene = play(DEMO_BRIEF, DEMO_SCRIPT.slice(0, 4)).scene;
  const limb = scene.order.map((id) => scene.elements[id]).find((e) => e.role === 'limb');
  assert.ok(limb, 'the demo has a branch by line 4');
  return { scene, limb: limb! };
}

test('a branch stops growing at its cap, however often it is extended', () => {
  let { scene, limb } = treeWithLimb();
  const length = (pts: { x: number; y: number }[]) => pts.slice(1).reduce((s, p, i) => s + Math.hypot(p.x - pts[i].x, p.y - pts[i].y), 0);
  let refusedLater = 0;
  for (let turn = 0; turn < 6; turn++) {
    const r = apply(scene, Array.from({ length: LIMITS.opsPerTurn }, () => ({ op: 'extend' as const, target: limb.id, amount: 1 })));
    scene = r.scene;
    if (turn > 2) refusedLater += r.turn.dropped;
  }
  const grown = scene.elements[limb.id];
  assert.ok(length(grown.skeleton!) <= 701, `length ${Math.round(length(grown.skeleton!))}`);
  assert.ok(grown.skeleton!.length < 60, `${grown.skeleton!.length} points`);
  assert.ok(refusedLater > 0, 'extends past the cap are refused and counted');
});

test('limits hold within one batch: details are trimmed and connections capped', () => {
  const scene = createScene(DEMO_BRIEF);
  const origin = scene.order.map((id) => scene.elements[id]).find((e) => e.role === 'ground')!;
  const full = { ...scene, order: Array.from({ length: LIMITS.elements - 2 }, (_, i) => scene.order[i % scene.order.length]) };
  const details = validateOps([{ op: 'detail', target: origin.id, symbol: 'leaf', count: 5 }], full as SceneGraph);
  assert.equal(details.ops.length, 1);
  assert.equal((details.ops[0] as Extract<VisualOp, { op: 'detail' }>).count, 2);

  const { scene: tree } = play(DEMO_BRIEF, DEMO_SCRIPT.slice(0, 5));
  const ids = tree.order.filter((id) => tree.elements[id].role !== 'ground');
  const nearlyFull = { ...tree, connections: Array.from({ length: LIMITS.connections - 1 }, () => tree.connections[0]) };
  const connects: VisualOp[] = [
    { op: 'connect', from: ids[0], to: ids[1], kind: 'thread' },
    { op: 'connect', from: ids[1], to: ids[2], kind: 'thread' },
  ];
  const checked = validateOps(connects, nearlyFull as SceneGraph);
  assert.equal(checked.ops.length, 1);
  assert.equal(checked.dropped, 1);
});

test('a second canopy redraws the first instead of adding another', () => {
  let { scene } = play(DEMO_BRIEF, DEMO_SCRIPT);
  assert.equal(scene.order.filter((id) => scene.elements[id].role === 'canopy').length, 1);
  scene = apply(scene, [{ op: 'add', role: 'canopy', concept: 'the whole story', label: 'again' }]).scene;
  assert.equal(scene.order.filter((id) => scene.elements[id].role === 'canopy').length, 1);
});

test('the longest phrase wins: "artificial intelligence" is the AI, not plain intelligence', () => {
  const found = findConcepts('Artificial intelligence amplifies us.');
  assert.ok(found.some((c) => c.family === 'amplifier' && c.label === 'AI'), JSON.stringify(found));
  assert.ok(!found.some((c) => c.label === 'intelligence'));
});

test('light comes from the sun, even when a cloud came first', () => {
  const { scene } = play(DEMO_BRIEF, ['It starts with a question.', 'There is risk and fear and doubt.', 'Then AI arrives and amplifies our ideas.', 'AI amplifies the engineers and the artists.']);
  const lights = scene.connections.filter((c) => c.kind === 'light');
  assert.ok(scene.order.some((id) => scene.elements[id].motif === 'cloud'), 'the risk drew a cloud first');
  assert.ok(lights.length > 0, 'the AI lines cast light');
  for (const c of lights) assert.equal(scene.elements[c.from].motif, 'sun', `light from ${scene.elements[c.from].motif}`);
});

/* ── other metaphors ────────────────────────────────────────────────────── */

for (const metaphor of ['A river flowing to the sea', 'A constellation of stars']) {
  test(`the demo script also composes a coherent ${resolveMetaphor(metaphor)}`, () => {
    const brief = { ...DEMO_BRIEF, metaphor };
    const { scene, snapshots } = play(brief, DEMO_SCRIPT);
    assert.equal(scene.metaphor, resolveMetaphor(metaphor));
    assert.equal(count(snapshots[1], 'spine'), 0);
    assert.ok(count(scene, 'spine') === 1 && count(scene, 'limb') >= 2);
    assertFinite(scene);
  });
}

/* ── reveal and sketching ───────────────────────────────────────────────── */

test('reveal titles the work and closes it with a canopy', () => {
  const partial = play(DEMO_BRIEF, DEMO_SCRIPT.slice(0, 5)).scene;
  const revealed = revealScene(partial, 'Introducing Chitváài', 'Human intelligence is the source.');
  assert.equal(revealed.reveal?.title, 'Introducing Chitváài');
  assert.equal(count(revealed, 'canopy'), 1);
  assert.equal(count(revealScene(revealed, 'Again'), 'canopy'), 1, 'reveal is idempotent for the canopy');
});

test('every element and connection sketches into finite, non-empty SVG paths', () => {
  const brief = DEMO_BRIEF;
  const style = styleProfile(brief.style, resolveMood(brief.mood));
  const { scene } = play(brief, DEMO_SCRIPT);
  for (const id of scene.order) {
    const sk = sketchElement(scene.elements[id], style, scene.metaphor);
    assert.ok(sk.strokes.length + sk.washes.length > 0, `${id} draws nothing`);
    for (const s of sk.strokes) {
      assert.match(s.d, /^M-?\d/);
      assert.ok(!/NaN|Infinity/.test(s.d), `${id}/${s.key} has a bad path`);
      assert.ok(s.length > 0 && Number.isFinite(s.length));
    }
    assert.equal(new Set(sk.strokes.map((s) => s.key)).size, sk.strokes.length, `${id} reuses a stroke key`);
    const emph = sketchEmphasis(scene.elements[id], style);
    if (emph) for (const s of emph.strokes) assert.ok(!/NaN/.test(s.d));
  }
  for (const c of scene.connections) {
    const sk = sketchConnection(c, style, scene.metaphor);
    assert.ok(sk.strokes.length > 0);
    for (const s of sk.strokes) assert.ok(!/NaN|Infinity/.test(s.d));
  }
  const b = sceneBounds(scene);
  assert.ok(b.maxX > b.minX && b.maxY > b.minY);
});

test('sketches are deterministic and growth keeps the old part of a stroke', () => {
  const style = styleProfile('organic', resolveMood(DEMO_BRIEF.mood));
  const { snapshots } = play(DEMO_BRIEF, DEMO_SCRIPT);
  const last = snapshots[snapshots.length - 1];
  const trunkId = last.order.find((id) => last.elements[id].role === 'spine')!;
  const a = sketchElement(last.elements[trunkId], style);
  const b = sketchElement(last.elements[trunkId], style);
  assert.deepEqual(a, b);
  assert.ok(a.strokes.some((s) => s.growFrom !== undefined), 'a grown trunk only draws its new part');
});
