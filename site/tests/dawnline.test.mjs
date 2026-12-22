/** Dawnline's rules: the weave's mathematics, the night's promises, and the claims its words make. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { advance, echoes, fieldFrom, follow, gapBeside, middleOf, petalOf, traceLines } from '../src/games/dawnline/weave.ts';
import {
  CALM, DOORSTEPS, LEVELS, PLANS, again, doorstep, outcome, reach, rehearse, seeded, step, suggest, weave,
} from '../src/games/dawnline/night.ts';
import { HINTS, reflect, tally } from '../src/games/dawnline/words.ts';

const SQUARE = fieldFrom(['oo', 'oo']);
const CLOTH = fieldFrom(['oooo', 'oooo', 'oooo', 'oooo']);
const FIELDS = [SQUARE, fieldFrom(['.o.', 'ooo', '.o.']), fieldFrom(['oooo', 'oooo', 'oooo']), fieldFrom(['.ooo.', 'ooooo', 'oo.oo', 'ooooo', '.ooo.'])];
const nights = Array.from({ length: 25 }, (_, i) => `test night ${i}`);

const randomWeave = (field, random, chance = 0.6) => Uint8Array.from(field.gaps, () => (random() < chance ? 1 : 0));

/** Every weave a player can reach under an echo, by trying each group of gaps on and off. */
function* everyWeave(field, echo) {
  const groups = echoes(field, echo).filter((group, g) => g === Math.min(...group));
  for (let bits = 0; bits < 2 ** groups.length; bits++) {
    const linked = new Uint8Array(field.gaps.length);
    groups.forEach((group, i) => { if (bits & (1 << i)) for (const g of group) linked[g] = 1; });
    yield linked;
  }
}

/** Whether a connected graph has an odd number of spanning trees (matrix-tree theorem, modulo 2). */
function oddSpanningTrees(field, linked) {
  const n = field.dots.length;
  const m = Array.from({ length: n }, () => new Uint8Array(n));
  field.gaps.forEach(({ a, b }, g) => {
    if (!linked[g]) return;
    m[a][a] ^= 1; m[b][b] ^= 1; m[a][b] ^= 1; m[b][a] ^= 1;
  });
  const k = n - 1; // drop the last row and column
  for (let c = 0; c < k; c++) {
    const pivot = m.findIndex((row, r) => r >= c && r < k && row[c]);
    if (pivot < 0) return false;
    [m[c], m[pivot]] = [m[pivot], m[c]];
    for (let r = c + 1; r < k; r++) if (m[r][c]) for (let x = c; x < k; x++) m[r][x] ^= m[c][x];
  }
  return true;
}

test('every petal belongs to exactly one closed line, and lines can be followed both ways', () => {
  const random = seeded('petals');
  for (const field of FIELDS) {
    for (let i = 0; i < 40; i++) {
      const linked = randomWeave(field, random);
      const { lineOf, count } = traceLines(field, linked);
      assert.ok(lineOf.every((l) => l >= 0 && l < count));
      const there = follow(field, linked, { dot: 0, side: 0, spin: 1 }).map(petalOf);
      assert.equal(new Set(there).size, there.length, 'a line never repeats a petal');
      const back = follow(field, linked, { dot: 0, side: 1, spin: -1 }).map(petalOf);
      assert.deepEqual([...there].sort(), [...back].sort());
    }
  }
});

test('crossing a link turns the light the other way; an open gap turns it back', () => {
  const pair = fieldFrom(['oo']);
  assert.deepEqual(advance(pair, [1], { dot: 0, side: 0, spin: 1 }), { dot: 1, side: 3, spin: -1 });
  assert.deepEqual(advance(pair, [0], { dot: 0, side: 0, spin: 1 }), { dot: 0, side: 1, spin: 1 });
});

test('a touch where two different lines meet always joins them', () => {
  const random = seeded('joins');
  let seen = 0;
  for (const field of FIELDS) {
    for (let i = 0; i < 40; i++) {
      const linked = randomWeave(field, random);
      const before = traceLines(field, linked);
      field.gaps.forEach(({ a, b, side }, g) => {
        const linesHere = new Set([side, (side + 3) % 4].map((c) => before.lineOf[a * 4 + c])
          .concat([(side + 2) % 4, (side + 1) % 4].map((c) => before.lineOf[b * 4 + c])));
        linked[g] ^= 1;
        const after = traceLines(field, linked).count;
        linked[g] ^= 1;
        assert.ok(Math.abs(after - before.count) <= 1);
        if (linesHere.size === 2) {
          seen++;
          assert.equal(after, before.count - 1);
        }
      });
    }
  }
  assert.ok(seen > 100);
});

test('a connected weave is one line exactly when it has an odd number of spanning trees', () => {
  const random = seeded('trees');
  let one = 0;
  let many = 0;
  for (const field of FIELDS) {
    for (let i = 0; i < 300; i++) {
      const linked = randomWeave(field, random, 0.75);
      const reached = new Set([0]);
      for (let grew = true; grew; ) {
        grew = false;
        field.gaps.forEach(({ a, b }, g) => {
          if (linked[g] && reached.has(a) !== reached.has(b)) { reached.add(a); reached.add(b); grew = true; }
        });
      }
      if (reached.size < field.dots.length) continue;
      const single = traceLines(field, linked).count === 1;
      assert.equal(single, oddSpanningTrees(field, linked));
      if (single) one++;
      else many++;
    }
  }
  assert.ok(one > 20 && many > 20, `${one} single, ${many} not`);
});

test('what the game says about its patterns is true', () => {
  assert.equal(traceLines(SQUARE, [1, 1, 1, 1]).count, 2, 'closing a ring of four makes two lines');
  assert.equal(traceLines(SQUARE, [1, 1, 1, 0]).count, 1);
  const cloth = [...everyWeave(CLOTH, 'quarter')];
  assert.equal(cloth.length, 64);
  assert.ok(cloth.every((linked) => traceLines(CLOTH, linked).count > 1), 'no quarter-turn cloth is one line');
  assert.ok(nights.every((n) => {
    const d = doorstep('expert', n, 1);
    return d.echo === 'quarter' && d.field.cols === 4 && d.field.rows === 4 && d.field.dots.length === 16;
  }), 'the second Expert doorstep is always that cloth');
  // "Gaps on the centre line have no reflection."
  for (const n of nights) {
    for (let i = 0; i < DOORSTEPS; i++) assert.ok(doorstep('advanced', n, i).echoOf.some((group) => group.length === 1));
  }
});

test('echoes are symmetric, and turning by a quarter needs a square field', () => {
  for (const level of LEVELS) {
    for (let i = 0; i < DOORSTEPS; i++) {
      for (const n of nights) {
        const { echoOf, field, echo } = doorstep(level, n, i);
        if (echo === 'quarter') assert.equal(field.cols, field.rows);
        echoOf.forEach((group, g) => {
          assert.equal(group[0], g);
          for (const other of group) assert.deepEqual([...echoOf[other]].sort(), [...group].sort());
        });
      }
    }
  }
});

test('a night is reproducible: same name, same doorsteps, same drawing', () => {
  for (const level of LEVELS) {
    const [a, b] = [0, 0].map(() => rehearse(doorstep(level, '2026-12-22', 3), CALM));
    assert.deepEqual(a, b);
  }
  assert.notDeepEqual(doorstep('expert', '2026-12-22', 2).start, doorstep('expert', '2026-12-23', 2).start);
});

test('every doorstep asks for a touch, and a calm player has light to spare', () => {
  for (const level of LEVELS) {
    for (const n of nights) {
      for (let i = 0; i < DOORSTEPS; i++) {
        const d = doorstep(level, n, i);
        const idle = again(d);
        while (outcome(idle) === 'going') step(idle);
        assert.equal(outcome(idle), 'faded', `${level} ${i} lights itself`);
        const calm = rehearse(d, CALM);
        assert.equal(outcome(calm), 'lit', `${level} ${i} on "${n}" cannot be done calmly`);
        assert.ok(calm.steps <= d.fuel * 0.85);
      }
    }
  }
});

test('thinking beats tapping: random touches rarely light a later doorstep', () => {
  for (const level of LEVELS) {
    let lit = 0;
    for (const n of nights) {
      const d = again(doorstep(level, n, 4));
      const random = seeded(n);
      while (outcome(d) === 'going') {
        if (d.steps % 4 === 3) weave(d, Math.floor(random() * d.echoOf.length));
        step(d);
      }
      if (outcome(d) === 'lit') lit++;
    }
    assert.ok(lit / nights.length < 0.5, `${level}: ${lit} of ${nights.length}`);
  }
});

test('levels differ in kind, not only in speed', () => {
  assert.ok(PLANS.beginner.every((p) => p.echo === 'none' && p.foresight === Infinity && p.lights === 1));
  assert.ok(PLANS.advanced.every((p) => p.echo === 'mirror' && p.foresight > 0 && Number.isFinite(p.foresight)));
  assert.ok(PLANS.expert.every((p) => (p.echo === 'quarter' || p.echo === 'half') && p.foresight === 0));
  for (const level of LEVELS) {
    assert.equal(PLANS[level].length, DOORSTEPS);
    assert.equal(HINTS[level].length, DOORSTEPS);
  }
});

test('relighting keeps the weave; starting fresh does not', () => {
  const d = again(doorstep('beginner', 'relight', 2));
  const g = suggest(d);
  const before = reach(d);
  weave(d, g);
  assert.ok(reach(d) > before);
  step(d);
  assert.equal(again(d, true).linked[g], d.linked[g]);
  assert.equal(again(d).linked[g], d.start.linked[g]);
  assert.equal(again(d, true).litCount, 0);
});

test('the arrow keys reach every gap, and any gap beside this one within two presses', () => {
  // Every field a night can hold, once each.
  const fields = new Map(LEVELS.flatMap((l) => nights.flatMap((n) => PLANS[l].map((_, i) => doorstep(l, n, i).field)))
    .map((f) => [JSON.stringify(f.dots), f]));
  assert.ok(fields.size >= 13);
  const arrows = [[0, -1], [0, 1], [-1, 0], [1, 0]];
  for (const field of fields.values()) {
    const press = ({ gap, column }, [dx, dy]) => {
      const next = gapBeside(field, middleOf(field, gap), column, dx, dy);
      return next < 0 ? { gap, column } : { gap: next, column: dx ? middleOf(field, next).x : column };
    };
    for (let g = 0; g < field.gaps.length; g++) {
      const here = middleOf(field, g);
      for (const column of [here.x - 0.5, here.x, here.x + 0.5, here.x + 3]) {
        const presses = new Map([[g, 0]]);
        const seen = new Set([`${g}/${column}`]);
        for (const queue = [{ gap: g, column, n: 0 }]; queue.length;) {
          const at = queue.shift();
          for (const arrow of arrows) {
            const to = press(at, arrow);
            if (seen.has(`${to.gap}/${to.column}`)) continue;
            seen.add(`${to.gap}/${to.column}`);
            if (!presses.has(to.gap)) presses.set(to.gap, at.n + 1);
            queue.push({ ...to, n: at.n + 1 });
          }
        }
        assert.equal(presses.size, field.gaps.length, 'every gap can be reached');
        for (const [gap, n] of presses) {
          const there = middleOf(field, gap);
          if (Math.hypot(here.x - there.x, here.y - there.y) < 0.8) assert.ok(n <= 2, `${n} presses to a gap beside this one`);
        }
      }
    }
  }
});

test('the arrow keys go where they point', () => {
  const tile = fieldFrom(['ooo', 'ooo', 'ooo']);
  const at = (x, y) => tile.gaps.findIndex((_, g) => middleOf(tile, g).x === x && middleOf(tile, g).y === y);
  const go = (x, y, column, dx, dy) => gapBeside(tile, { x, y }, column, dx, dy);
  // Around the middle dot, from the gap on its right.
  assert.equal(go(1.5, 1, 1.5, 0, -1), at(1, 0.5), 'up: the gap above the middle dot');
  assert.equal(go(1.5, 1, 1.5, 0, 1), at(1, 1.5), 'down: the gap below it');
  assert.equal(go(1.5, 1, 1.5, -1, 0), at(0.5, 1), 'left: the gap on its left');
  // Up and up again stays in the column; the edge stops.
  assert.equal(go(1, 0.5, 1.5, 0, -1), at(1.5, 0));
  assert.equal(go(1.5, 0, 1.5, 0, -1), -1);
  assert.equal(go(1.5, 1, 1.5, 1, 0), -1);
});

test('what is ahead is counted exactly: petals in reach, and steps to a gap', () => {
  // Expert's last field, woven so that all 148 petals are on one line.
  const d = again(doorstep('expert', 'count', 4));
  d.heads = [{ dot: 0, side: 0, spin: 1 }];
  const random = seeded('one line');
  do d.linked = randomWeave(d.field, random); while (traceLines(d.field, d.linked).count !== 1);
  assert.equal(reach(d), 148);

  const met = again(doorstep('beginner', 'steps', 4));
  const { field, linked, heads: [head] } = met;
  const path = follow(field, linked, head);
  for (const [i, h] of path.entries()) {
    const gap = field.gapAt[h.dot * 4 + ((h.side + h.spin + 4) % 4)];
    if (gap < 0) continue;
    weave(met, gap);
    weave(met, gap);
    const first = path.findIndex((q) => field.gapAt[q.dot * 4 + ((q.side + q.spin + 4) % 4)] === gap);
    assert.equal(met.touches.at(-2).ahead, first + 1, `gap at the end of petal ${i + 1}`);
  }
});

test('the reflection describes what the player did, and never scores them', () => {
  const touches = (...ahead) => ahead.map((a, i) => ({ step: i, ahead: a }));
  const night = (t) => ({ level: 'beginner', relit: 0, done: [{ ...doorstep('beginner', 'words', 0), touches: t }] });
  assert.match(reflect(night(touches(0, 1, 9))).noticed, /^You steered close to the light: 2 of your 3 touches/);
  assert.match(reflect(night(touches(7, Infinity, 1))).noticed, /^You shaped the line ahead of the light: 2 of your 3 touches/);
  assert.equal(tally(night(touches(3, 2))).early, 1);
  for (const level of LEVELS) {
    for (const t of [touches(0), touches(9)]) {
      const words = Object.values(reflect({ ...night(t), level })).join(' ');
      assert.doesNotMatch(words, /\b(IQ|score|rank|smart|genius|intelligen)/i);
    }
  }
});
