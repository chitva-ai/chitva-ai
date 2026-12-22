import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { LEVELS, MOON, PLANS, SIZES, SKIES, TOUCH, grow, look, nudge, nudgeTo, ring, sky, slide } from '../src/games/wheelsong/skies.ts';
import { lightAt, nearest, petals, span, trace } from '../src/games/wheelsong/wheels.ts';
import { CLUES, HINTS, IDEAS, LESSON, NAMES, WONDERS, about, coach, counted, praise, tally, wonderOf } from '../src/games/wheelsong/words.ts';

const wheels = (...list) => list.map(([turns, size]) => ({ turns, size }));
const NIGHTS = Array.from({ length: 25 }, (_, i) => `night ${i}`);
const everySky = (fn) => {
  for (const level of LEVELS) for (let i = 0; i < SKIES; i++) for (const night of NIGHTS) fn(sky(level, night, i), `${level} ${i + 1}, ${night}`);
};
const near = (a, b, by = 1e-6) => Math.hypot(a.x - b.x, a.y - b.y) < by;

test('the steps between two wheels are the petals, in lowest terms', () => {
  assert.equal(petals(wheels([1, 5], [-4, 3])), 5);
  assert.equal(petals(wheels([1, 5], [6, 3])), 5);
  assert.equal(petals(wheels([2, 4], [-5, 3])), 7);
  assert.equal(petals(wheels([1, 5], [-4, 2], [6, 1])), 5);
  assert.equal(petals(wheels([2, 3], [-4, 2])), 3, 'six steps, but both turns are even');
});

test('a flower with n petals looks the same after one nth of a turn', () => {
  for (const f of [wheels([1, 5], [-4, 3]), wheels([2, 4], [-5, 3], [9, 1]), wheels([2, 3], [-4, 2])]) {
    const turn = (Math.PI * 2) / petals(f);
    const loop = trace(f);
    for (let i = 0; i < 40; i++) {
      const p = lightAt(f, i / 40);
      const turned = { x: p.x * Math.cos(turn) - p.y * Math.sin(turn), y: p.x * Math.sin(turn) + p.y * Math.cos(turn) };
      assert.ok(nearest(loop, turned).far < 0.01);
    }
  }
});

test('the order of the wheels never matters, and every loop closes', () => {
  const f = wheels([1, 4], [-5, 3], [7, 2]);
  for (const u of [0, 0.13, 0.5, 0.77]) assert.ok(near(lightAt(f, u), lightAt([...f].reverse(), u)));
  assert.ok(near(lightAt(f, 0), lightAt(f, 1)));
  assert.equal(Math.round(-lightAt(f, 0).y), span(f), 'every wheel starts by pointing up');
});

test('the same name gives the same sky, and nights differ', () => {
  for (const level of LEVELS) {
    assert.deepEqual(sky(level, '2026-12-22', 3), sky(level, '2026-12-22', 3));
    const answers = new Set(NIGHTS.map((n) => JSON.stringify(sky(level, n, 4).answer)));
    assert.ok(answers.size > 5, `${level} varies`);
  }
});

test('every sky can be done, and none is done when it opens', () => {
  everySky((s, name) => {
    assert.ok(look(s, trace(s.answer)).solved, name);
    const start = look(s, trace(s.beads));
    assert.ok(!start.solved && start.lit <= s.stars.length * 0.4, name);
    assert.ok(s.stars.length >= 3 && s.stars.length <= 24, `${name}: ${s.stars.length} stars`);
    const loop = trace(s.answer);
    for (const m of s.moons) assert.ok(nearest(loop, m).far / s.reach > MOON * 1.5, `${name}: a moon too close to the way`);
    assert.equal(s.moons.length > 0, !!PLANS[s.level][LEVELS.length && Number(name.match(/ (\d),/)[1]) - 1].moons, name);
  });
});

test('hands alone can reach the answer: slots, sizes and threads allow it', () => {
  everySky((s, name) => {
    for (const w of [...s.answer, ...s.beads]) {
      assert.ok(Math.abs(w.turns) <= s.far && w.size >= 1 && w.size <= SIZES, name);
    }
    assert.equal(new Set(s.beads.map((b) => b.turns)).size, s.beads.length, name);
    s.beads.forEach((b, i) => {
      if (!b.slides) assert.equal(b.turns, s.answer[i].turns, name);
      if (!b.grows) assert.equal(b.size, s.answer[i].size, name);
    });
    // Two rounds: a bead may first have to wait for another to leave its slot.
    for (let round = 0; round < 3; round++) {
      s.answer.forEach((w, i) => {
        slide(s, i, w.turns);
        grow(s, i, w.size);
      });
    }
    assert.ok(look(s, trace(s.beads)).solved, `${name}: ${JSON.stringify(s.beads)} for ${JSON.stringify(s.answer)}`);
  });
});

test('beads never share a slot, and arrow keys step over one another', () => {
  const s = { far: 5, beads: wheels([1, 3], [2, 3]).map((w) => ({ ...w, slides: true, grows: true })) };
  assert.ok(nudgeTo(s, 0, 1));
  assert.equal(s.beads[0].turns, 3);
  assert.ok(nudgeTo(s, 0, -1));
  assert.equal(s.beads[0].turns, 1);
  slide(s, 0, 2);
  assert.notEqual(s.beads[0].turns, s.beads[1].turns);
  slide(s, 0, 99);
  assert.equal(s.beads[0].turns, 5);
  assert.equal(nudgeTo(s, 0, 1), false, 'the end of the string');
  assert.equal(s.beads[0].turns, 5);
});

test('beads on a thread move against each other', () => {
  const s = { far: 8, thread: [0, 1], beads: wheels([1, 3], [-3, 3]).map((w) => ({ ...w, slides: true, grows: true })) };
  assert.ok(slide(s, 0, 4));
  assert.deepEqual(s.beads.map((b) => b.turns), [4, -6]);
  slide(s, 0, 8);
  assert.deepEqual(s.beads.map((b) => b.turns), [6, -8], 'the other bead reached the end first');
});

test('a held bead does not move, and nudges always finish a sky', () => {
  const held = sky('beginner', 'x', 0);
  assert.equal(slide(held, 0, 3), false);
  assert.equal(grow(held, 1, 5), false);
  everySky((s, name) => {
    let i = 0;
    while (nudge(s) >= 0) assert.ok(++i <= s.beads.length, name);
    assert.ok(look(s, trace(s.beads)).solved, name);
    assert.equal(new Set(s.beads.map((b) => b.turns)).size, s.beads.length, name);
  });
});

test('stars and moons need a real touch', () => {
  const f = wheels([1, 4], [-4, 2]);
  const s = { reach: 6, stars: ring(f, 0), moons: [{ x: 0, y: -6 }] };
  const seen = look(s, trace(f));
  assert.equal(seen.lit, 5);
  assert.deepEqual(seen.crossed, [true]);
  assert.equal(seen.solved, false, 'every star, but a moon is crossed');
  const off = look({ ...s, stars: [{ x: 0, y: -6 - 6 * TOUCH * 1.1 }] }, trace(f));
  assert.equal(off.lit, 0);
});

test('every wonder can be found, and the words fit the flower', () => {
  const examples = {
    line: wheels([3, 4], [-3, 4]), heart: wheels([1, 4], [2, 2]), cup: wheels([1, 3], [3, 1]), ladder: wheels([-1, 3], [3, 1]),
    chord: wheels([4, 2], [-5, 3], [6, 1]), sunflower: wheels([3, 3], [-5, 2], [8, 1]), same: wheels([2, 4], [-4, 3]),
    stop: wheels([1, 4], [-4, 1]), rose: wheels([1, 4], [-6, 4]), venus: wheels([1, 4], [-4, 3]), snow: wheels([1, 4], [-5, 2], [7, 1]),
    any: wheels([1, 4], [-3, 2], [5, 1], [-7, 1]),
  };
  assert.deepEqual(Object.keys(examples).sort(), WONDERS.map((w) => w.id).sort());
  for (const [id, f] of Object.entries(examples)) assert.equal(wonderOf(f)?.id, id);
  assert.match(about(wheels([1, 4], [-4, 3])), /4 \+ 1 = 5/);
  assert.match(about(wheels([1, 4], [6, 3])), /6 − 1 = 5/);
  assert.match(about(wheels([2, 4], [-4, 3])), /6 steps apart, but both turns can be divided by 2: 3 petals/);
  assert.match(about(wheels([1, 4], [-5, 2], [7, 1])), /a sixth of a turn/);
});

test('there is something to say for every sky and level', () => {
  for (const level of LEVELS) {
    assert.equal(PLANS[level].length, SKIES);
    assert.equal(HINTS[level].length, SKIES);
    assert.ok(IDEAS[level] && (level === 'beginner' || CLUES[level]));
    for (const p of PLANS[level]) assert.ok(p.free.length <= NAMES.length);
  }
  const s = sky('beginner', 'x', 0);
  Object.assign(s.beads[1], s.answer[1]);
  s.tries = 1;
  assert.match(praise(s), /^(\d) steps apart: \1 petals\. First try!$/);
  assert.deepEqual(tally({ level: 'beginner', done: [s, { ...s, tries: 4, nudges: 1 }] }), { tries: 5, first: 1, nudges: 1 });
});

test('the page has every part the game asks for', () => {
  const page = readFileSync(new URL('../src/pages/play/wheelsong.astro', import.meta.url), 'utf8');
  const game = readFileSync(new URL('../src/games/wheelsong/game.ts', import.meta.url), 'utf8');
  const asked = [...game.matchAll(/(?:part(?:<\w+>)?|click)\('([\w-]+)'/g)].map((m) => m[1]);
  assert.ok(asked.length > 20);
  for (const name of asked) assert.ok(page.includes(`data-ws="${name}"`), name);
});

test('Beginner: following the coach always ends in a solved sky', () => {
  for (let night = 0; night < 60; night++) {
    for (let index = 0; index < SKIES; index++) {
      const s = sky('beginner', `coach ${night}`, index);
      const done = () => look(s, trace(s.beads)).solved;
      s.tries = 3;
      for (let go = 0; go < 20 && !done(); go++) {
        const said = coach(s);
        const side = said.match(/Slide (\w+) to (\d+) turns? on the (left|right)/);
        const size = said.match(/Make (\w+) (bigger|smaller)/);
        const need = said.match(/These stars need (\d+)\./);
        if (side) assert.ok(slide(s, NAMES.indexOf(side[1]), side[3] === 'right' ? +side[2] : -side[2]), said);
        else if (size) assert.ok(grow(s, NAMES.indexOf(size[1]), s.beads[NAMES.indexOf(size[1])].size + (size[2] === 'bigger' ? 1 : -1)), said);
        else {
          assert.ok(need, said);
          // What a player would do: put the beads that many steps apart, on whichever side has room.
          const at = [s.beads[0].turns - need[1], s.beads[0].turns + +need[1]].find((t) => Math.abs(t) <= s.far);
          assert.ok(slide(s, 1, at), said);
        }
      }
      assert.ok(done(), `${night}/${index}: ${coach(s)}`);
    }
  }
});

test('the idea behind Beginner is true, twist included', () => {
  assert.match(IDEAS.beginner, /2 one way and 4 the other are 6 steps apart, but draw only 3\./);
  assert.equal(petals([{ turns: 2, size: 4 }, { turns: -4, size: 2 }]), 3);
  assert.equal(petals([{ turns: 1, size: 4 }, { turns: -5, size: 2 }]), 6);
});

test('the lesson says what the wheels then do', () => {
  for (const [turns, size, text] of LESSON) {
    const wheels = [{ turns: 1, size: 4 }, { turns, size }];
    const said = text.match(/^(\d) steps, (\d) petals/);
    if (said) assert.equal(counted(wheels), `${said[1]} steps apart: ${said[2]} petals.`);
  }
  assert.match(counted([{ turns: 1, size: 4 }, { turns: LESSON[1][0], size: 3 }]), /^3 steps/);
});
