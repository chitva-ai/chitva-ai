// Unit tests for the Origins growth model (site/src/lib/growth.ts).
// Zero dependencies: Node >= 22.18 runs .ts imports by stripping types.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { grow, RULES, STAGES, CAPABILITY_IDS, SAFE, GHOST, visibility, summarise, svgPath } from '../src/lib/growth.ts';

const all = new Set(CAPABILITY_IDS);
const scene = grow();
const elements = [...scene.strokes, ...scene.dots];

test('the same rules always grow the same structure', () => {
  assert.deepEqual(grow(), scene);
});

test('a different seed grows a different structure', () => {
  const other = grow({ ...RULES, seed: RULES.seed + 1 });
  assert.notDeepEqual(other.strokes.map(svgPath), scene.strokes.map(svgPath));
});

test('ids are unique', () => {
  const ids = elements.map((e) => e.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('everything stays inside the frame (front view)', () => {
  for (const p of [...scene.dots.map((d) => d.at), ...scene.strokes.flatMap((s) => s.points)]) {
    assert.ok(Math.abs(p.x) <= SAFE.x && Math.abs(p.y) <= SAFE.y, `out of frame: ${JSON.stringify(p)}`);
  }
});

test('every stage adds something, and nothing appears before its stage', () => {
  let previous = 0;
  for (const stage of STAGES) {
    const shown = elements.filter((e) => visibility(e, stage, all) === 1).length;
    assert.ok(shown > previous, `stage ${stage} adds nothing`);
    previous = shown;
  }
  assert.equal(elements.filter((e) => visibility(e, 0, all) > 0).length, 0);
});

test('stages carry the story: nature, intelligence, imagination, engineering, collaboration, evolution', () => {
  const kindsAt = (stage) => new Set(elements.filter((e) => e.stage === stage).map((e) => e.kind));
  assert.deepEqual([...kindsAt(1)].sort(), ['branch', 'seed']);
  assert.deepEqual([...kindsAt(2)].sort(), ['link', 'tip']);
  assert.deepEqual([...kindsAt(3)].sort(), ['possibility', 'possibility-end']);
  assert.deepEqual([...kindsAt(4)].sort(), ['proposal', 'proposal-end', 'scaffold']);
  assert.deepEqual([...kindsAt(5)], ['bridge']);
  assert.deepEqual([...kindsAt(6)].sort(), ['bud', 'emergent', 'invite', 'sprout']);
});

test('every capability grows its own structure, and builds one thing towards the others', () => {
  for (const id of CAPABILITY_IDS) {
    const own = scene.strokes.filter((s) => s.by.length === 1 && s.by[0] === id);
    assert.ok(own.filter((s) => s.kind === 'branch').length >= 9, `${id}: too few branches`);
    assert.equal(own.filter((s) => s.kind === 'scaffold').length, 3, `${id}: one truss (two rails + bracing)`);
    assert.equal(own.filter((s) => s.kind === 'proposal').length, RULES.engineering.proposals);
  }
});

test('emergent ideas need at least two capabilities; the centre needs all of them', () => {
  const emergent = scene.dots.filter((d) => d.kind === 'emergent');
  assert.equal(emergent.length, 5);
  for (const e of emergent) assert.ok(e.by.length >= 2);
  assert.equal(emergent.filter((e) => e.by.length === CAPABILITY_IDS.length).length, 1);
});

test('switching a capability off ghosts its own structure and removes what needed it', () => {
  const withoutCare = new Set(CAPABILITY_IDS.filter((c) => c !== 'care'));
  const seed = scene.dots.find((d) => d.id === 'care-seed');
  assert.equal(visibility(seed, 6, withoutCare), GHOST);
  for (const e of scene.dots.filter((d) => d.kind === 'emergent')) {
    assert.equal(visibility(e, 6, withoutCare), e.by.includes('care') ? 0 : 1);
  }
  assert.deepEqual(summarise(scene, 6, all), { capabilities: 4, connections: 6, emergent: 5 });
  assert.deepEqual(summarise(scene, 6, withoutCare), { capabilities: 3, connections: 3, emergent: 2 });
  assert.deepEqual(summarise(scene, 6, new Set(['craft'])), { capabilities: 1, connections: 0, emergent: 0 });
});

test('the invitation is always there at the last stage, whoever is switched off', () => {
  const invite = scene.dots.find((d) => d.kind === 'invite');
  assert.equal(visibility(invite, 6, new Set()), 1);
  assert.equal(visibility(invite, 5, all), 0);
});

test('the 3D view has real depth to reveal, and the scene stays small', () => {
  const zs = scene.strokes.flatMap((s) => s.points).map((p) => p.z);
  assert.ok(Math.max(...zs) - Math.min(...zs) > 120, 'depth range too flat for 3D to add anything');
  assert.ok(elements.length < 300, `scene too heavy: ${elements.length} elements`);
});

test('svgPath emits line, quadratic and cubic commands', () => {
  const kinds = new Set(scene.strokes.map((s) => svgPath(s)[svgPath(s).search(/[LQC]/)]));
  assert.deepEqual([...kinds].sort(), ['C', 'L', 'Q']);
});
