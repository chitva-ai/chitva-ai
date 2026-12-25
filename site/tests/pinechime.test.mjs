/** Pinechime: the pine keeps its promise, the first verse teaches one thing at a time, and every level asks its own question. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { festive } from '../src/games/pinechime/season.ts';
import { BUILD, FIRST_SNOW, LEVELS, PLANS, VERSES, again, balanced, built, called, coming, elapsed, keep, over, pass, raise, song, trial, waits } from '../src/games/pinechime/song.ts';
import { copy, depths, hang, insert, lift, splayStep, way } from '../src/games/pinechime/tree.ts';
import { MOOD, place, snowman } from '../src/games/pinechime/paint.ts';
import { GROUND, HOLD, TUNE } from '../src/games/pinechime/chant.ts';
import { createSound } from '../src/games/pinechime/sound.ts';
import { GOT, HINTS, IDEAS, TRICK, describe, fill, habits, lesson, lines, melted, remark } from '../src/games/pinechime/words.ts';
import { seeded } from '../src/games/shared.ts';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const ROUNDS = Array.from({ length: 40 }, (_, i) => `round ${i}`);
/** The bells from left to right, read by walking the tree: lower ones first, then the bell, then higher ones. */
const scale = (t, bell = t.root) => (bell < 0 ? [] : [...scale(t, t.left[bell]), bell, ...scale(t, t.right[bell])]);
const line = (n) => hang(Array.from({ length: n }, (_, i) => i - 1));
/** Plays a song to its end, asking `choose` for a bell to lift every `pause` seconds. Tells what happened. */
const play = (s, choose, pause = 1) => {
  const told = [];
  let rest = 1;
  for (let time = 0; !over(s) && time < 200; time += 0.05) {
    told.push(...pass(s, 0.05));
    if ((rest -= 0.05) > 0) continue;
    const bell = choose(s);
    if (bell >= 0 && raise(s, bell)) rest = pause;
  }
  return told;
};
const above = (s) => (called(s) ? splayStep(s.tree, called(s).bell) : -1);
/** What each lift does to everything that can be seen, the soonest weighing most. */
const thinks = (s) => {
  const list = coming(s);
  const trouble = (t) => {
    const deep = depths(t);
    return list.reduce((n, d) => n + Math.max(0, deep[d.bell] - s.light) / (1 + (d.beat - s.beat) * 0.35) + deep[d.bell] * 0.01, 0);
  };
  let [least, best] = [trouble(s.tree) - 0.05, -1];
  const bells = [...s.tree.up.keys()];
  for (const a of bells) {
    const one = copy(s.tree);
    if (!lift(one, a)) continue;
    if (trouble(one) + 0.05 < least) [least, best] = [trouble(one) + 0.05, a];
    for (const b of bells) {
      const two = copy(one);
      if (lift(two, b) && trouble(two) + 0.12 < least) [least, best] = [trouble(two) + 0.12, a];
    }
  }
  return best;
};
const share = (level, choose, pause, rounds = 15) => {
  const played = ROUNDS.slice(0, rounds).map((name) => {
    const s = song(level, name);
    play(s, choose, pause);
    return s;
  });
  return { whole: played.filter((s) => s.snow > 0 && over(s)).length / rounds, rang: played.reduce((n, s) => n + s.rang / s.drops.length, 0) / rounds };
};

/** As in game.ts, without a page. */
const saying = (name, ...numbers) => fill(Object.fromEntries(lines())[name], numbers);

test('no lift can ever break the scale, and lifting the other bell takes it back', () => {
  const random = seeded('lifts');
  const t = line(9);
  for (let i = 0; i < 2000; i++) {
    const bell = Math.floor(random() * 9);
    const [upper, before] = [t.up[bell], t.up.join()];
    assert.equal(lift(t, bell), upper >= 0, 'only the top bell stays');
    assert.deepEqual(scale(t), [0, 1, 2, 3, 4, 5, 6, 7, 8]);
    assert.deepEqual(hang(t.up), t, 'up, left and right agree');
    if (upper < 0) continue;
    const after = copy(t);
    lift(t, upper);
    assert.equal(t.up.join(), before);
    Object.assign(t, after);
  }
});

test('a call never looks around, and a new bell hangs where its call will look for it', () => {
  const random = seeded('new bells');
  const t = hang(new Array(9).fill(-2));
  const order = [4, 1, 8, 2, 0, 7, 3, 6, 5];
  order.forEach((bell, n) => {
    insert(t, bell);
    lift(t, order[Math.floor(random() * (n + 1))]);
    assert.deepEqual(scale(t), order.slice(0, n + 1).sort());
    const deep = depths(t);
    for (const b of order.slice(0, n + 1)) {
      assert.equal(way(t, b).at(-1), b);
      assert.equal(way(t, b).length, deep[b]);
    }
    for (const b of order.slice(n + 1)) assert.deepEqual([deep[b], lift(t, b)], [0, false], 'not here yet');
  });
});

test('the same name gives the same song, and other names give others', () => {
  for (const level of [...LEVELS, 'free', 'title']) {
    assert.deepEqual(song(level, 'orchid'), song(level, 'orchid'));
    assert.notDeepEqual(song(level, 'orchid').drops, song(level, 'lotus').drops);
    assert.equal(song(level, 'orchid').parts.length, VERSES);
  }
});

test('a verse is one bar, the same again, something new, and the first once more', () => {
  for (const level of LEVELS) for (const name of ROUNDS) {
    const s = song(level, name);
    s.parts.forEach(({ from }) => {
      const bar = (n) => s.drops.filter((d) => d.beat >= from + 4 + n * 4 && d.beat < from + 8 + n * 4).map((d) => `${d.bell}@${d.beat - from - n * 4}`).join();
      assert.ok(bar(0));
      assert.equal(bar(1), bar(0));
      assert.equal(bar(3), bar(0));
    });
    assert.deepEqual([...s.drops].sort((a, b) => a.beat - b.beat), s.drops, 'in time');
    assert.ok(s.drops.every((d, i) => !i || d.beat > s.drops[i - 1].beat || d.bell !== s.drops[i - 1].bell), 'no bell twice in a chord');
    assert.ok(s.drops.every((d) => s.parts.some((p) => p.join.includes(d.bell) && p.from < d.beat)), 'every bell hangs before it is called');
  }
});

test('the first verse waits, and shows one thing at a time: a call, a dark bell, a lift', () => {
  const sides = new Set();
  for (const name of ROUNDS) {
    const s = song('beginner', name);
    pass(s, 0);
    const [side, mid, top] = s.drops.map((d) => d.bell);
    assert.equal(s.tree.root, top);
    // The call goes to one side, and its bell is in the light.
    assert.deepEqual(way(s.tree, side), [top, side]);
    // The next goes there and back again, into the dark.
    assert.deepEqual(way(s.tree, mid), [top, side, mid]);
    assert.equal(s.light, 2);
    const right = side > top;
    sides.add(right);
    const [first, second] = lesson(right);
    assert.match(first, right ? /right to a higher note/ : /left to a lower note/);
    assert.match(second, right ? /right, then left/ : /left, then right/);
    // It waits there as long as it takes, and nothing melts.
    const told = play(s, () => -1);
    assert.deepEqual([s.fallen, s.rang, s.snow, s.beat], [1, 1, FIRST_SNOW + 1, s.drops[1].beat], name);
    assert.ok(!told.some((h) => h.what === 'miss'));
    // One lift, and it rings.
    raise(s, mid);
    assert.deepEqual(pass(s, 0.05).map((h) => [h.what, h.bell]), [['ring', mid]]);
    // The middle bell all the way up brings all three into the light.
    assert.equal(raise(s, mid), 'all');
    assert.equal(Math.max(...depths(s.tree)), 2);
  }
  assert.equal(sides.size, 2, 'some first calls go left and some go right');
});

test('a bell in the light rings and adds a snowball; in the dark it is silent and some snow melts', () => {
  const s = song('advanced', 'rings');
  let [rang, snow] = [0, s.snow];
  while (!over(s)) {
    const deep = depths(s.tree);
    const next = s.drops[s.fallen];
    const [now, ...more] = pass(s, 0.05).filter((h) => h.what === 'ring' || h.what === 'miss');
    if (!now || more.length) { snow = s.snow; rang = s.rang; continue; }
    if (now.what === 'ring') {
      assert.ok(deep[next.bell] <= s.light);
      assert.deepEqual([s.rang, s.snow, now.path.at(-1)], [rang + 1, snow + 1, next.bell]);
    } else {
      assert.ok(deep[next.bell] > s.light);
      assert.ok(s.snow < snow && s.snow >= 0);
      assert.equal(now.path.length, s.light, 'the call stops where the light ends');
    }
    [rang, snow] = [s.rang, s.snow];
  }
  assert.equal(s.snow, 0, 'nobody lifted a bell');
  assert.deepEqual([pass(s, 5), raise(s, s.tree.left[s.tree.root])], [[], false], 'it is over');
});

test('a song goes the same way in one long step as in many short ones', () => {
  for (const level of LEVELS) {
    for (const name of ROUNDS) {
      const [long, short] = [song(level, name), song(level, name)];
      // Enough snow to hear the song to its end.
      long.snow = short.snow = 1e9;
      const told = pass(long, 999);
      const steps = [];
      for (let i = 0; i < 4000 && !over(short); i++) steps.push(...pass(short, 0.05));
      assert.deepEqual(told, steps, `${level}, ${name}`);
      assert.deepEqual([long.verse, long.fallen, long.rang, long.snow], [short.verse, short.fallen, short.rang, short.snow]);
      assert.equal(over(long), level !== 'beginner', 'only the first verse of Beginner waits');
    }
  }
});

test('every bell in the light at once is worth some snow, once a verse', () => {
  const s = song('beginner', 'evenly');
  play(s, thinks, 0.5);
  const gifts = s.snow - FIRST_SNOW - s.drops.length;
  assert.equal(s.rang, s.drops.length);
  assert.ok(gifts > 0 && gifts <= VERSES * 3 && gifts % 3 === 0);
});

test('a verse can be tried again, just as it began', () => {
  const s = song('advanced', 'again');
  pass(s, 0);
  const mark = keep(s);
  play(s, () => -1);
  assert.equal(s.snow, 0);
  assert.deepEqual([mark.snow, mark.fallen, mark.beat], [FIRST_SNOW, 0, 0]);
  const second = again(mark);
  play(second, thinks, 0.7);
  assert.ok(second.snow > 0);
  assert.deepEqual([again({ ...mark, snow: 1 }).snow, again({ ...mark, snow: 40 }).snow], [FIRST_SNOW, 40]);
  assert.equal(depths(mark.tree).filter(Boolean).length, 5, 'the mark is not changed by playing on');
});

test('Beginner: any honest try finishes, and there is always a way to hang every bell in the light', () => {
  for (const [bells, light] of PLANS.beginner.verses) assert.ok(2 ** light - 1 >= bells);
  assert.equal(share('beginner', (s) => called(s)?.bell ?? -1, 1.4).whole, 1, 'even the simplest habit, without haste');
  assert.ok(share('beginner', thinks, 1.4).rang > 0.99);
  assert.ok(waits(song('beginner', 'x')) === false && PLANS.beginner.verses[0][0] === 3);
});

test('Advanced: there is not room for everyone, chords ask for two, and looking ahead pays', () => {
  const [bells, light] = PLANS.advanced.verses.at(-1);
  assert.ok(2 ** light - 1 < bells);
  assert.ok(PLANS.advanced.rhythms.some((r) => new Set(r).size < r.length));
  const [habit, ahead] = [share('advanced', (s) => called(s)?.bell ?? -1, 1), share('advanced', thinks, 1)];
  assert.ok(ahead.whole > 0.9 && habit.whole < 0.6, `${ahead.whole} and ${habit.whole}`);
});

test('Expert: you see less than one bar ahead, so what comes back has to be remembered', () => {
  assert.ok(PLANS.expert.sees < 3 && PLANS.expert.sees < PLANS.advanced.sees);
  const s = song('expert', 'late');
  pass(s, 0);
  while (!over(s)) {
    assert.ok(coming(s).every((d) => d.beat - s.beat <= PLANS.expert.sees));
    s.snow = 50;
    pass(s, 0.3);
  }
  const [habit, ahead] = [share('expert', above, 1), share('expert', thinks, 0.7)];
  assert.ok(habit.rang < 0.7 && ahead.rang > 0.8 && ahead.whole > 0.8, `${habit.rang}, ${ahead.rang} and ${ahead.whole}`);
});

test('free play has nothing to lose: it waits for every bell, and the pine that tends itself never needs you', () => {
  const s = song('free', 'calm');
  const alone = play(s, () => -1);
  assert.ok(waits(s) && !alone.some((h) => h.what === 'miss' || h.what === 'melted'));
  const t = song('free', 'calm');
  // A splay tree: what is called comes all the way to the top.
  const told = play(t, (now) => (now.fallen < now.drops.length ? splayStep(now.tree, now.drops[now.fallen].bell) : -1), 0.17);
  assert.equal(told.filter((h) => h.what === 'ring').length, t.drops.length);
  assert.ok(over(t));
});

test('time never runs backwards, nor in leaps', () => {
  assert.equal(elapsed(1016, 1000), 0.016);
  assert.equal(elapsed(9000, 1000), 0.05, 'after a pause');
  assert.equal(elapsed(1000, 1300), 0, 'a frame from before the clock was started');
  assert.equal(elapsed(undefined, 1000), 0);
});

test('double speed is for those who know the trick: an even pine in two verses, or with six bells or more', () => {
  const bells = (up, verses = 0) => ({ tree: hang(up), tidy: 2 ** verses - 1 });
  assert.ok(balanced(bells([1, 3, 1, -1, 5, 3, 5])), 'seven bells on three branches');
  assert.ok(balanced(bells([1, 3, 1, -1, 5, 3])), 'six bells on three');
  assert.ok(!balanced(bells([1, 2, 3, -1, 5, 3, 5])), 'seven bells on four: one more than it takes');
  assert.ok(!balanced(bells([1, -1, 1], 2)), 'the first lesson is not enough');
  assert.ok(!balanced(bells([1, -1, 1, 2], 1)), 'nor are four bells in one verse');
  assert.ok(balanced(bells([1, -1, 1, 2], 2)), 'but they are in a second');
  assert.ok(!balanced(bells([1, 2, 3, -1], 2)), 'if they hang evenly now');
  /** Cares for an even pine first: the lift that brings the bells highest, taken together. Then for the bell that is called. */
  const evenly = (s) => {
    const sum = (t) => depths(t).reduce((a, b) => a + b, 0);
    const after = (bell) => {
      const t = copy(s.tree);
      return lift(t, bell) ? sum(t) : Infinity;
    };
    const all = scale(s.tree);
    const best = all.reduce((a, b) => (after(b) < after(a) ? b : a));
    return after(best) < sum(s.tree) ? best : (called(s)?.bell ?? -1);
  };
  /** The share of rounds in which someone gets it by a verse. */
  const knows = (choose, by) => {
    let n = 0;
    for (const name of ROUNDS) {
      const s = song('beginner', name);
      let rest = 1;
      let got = Infinity;
      for (let time = 0; !over(s) && time < 200; time += 0.1) {
        if (pass(s, 0.1).some((h) => h.what === 'ring') && balanced(s)) got = Math.min(got, s.verse + 1);
        if ((rest -= 0.1) > 0) continue;
        const bell = choose(s);
        if (bell >= 0 && raise(s, bell)) rest = 1;
      }
      n += got <= by;
    }
    return n / ROUNDS.length;
  };
  const [lucky, able] = [knows((s) => called(s)?.bell ?? -1, VERSES), knows(evenly, 3)];
  assert.ok(lucky < 0.3 && able === 1, `${lucky} and ${able}`);
});

test('a verse counts once towards double speed, however often it is tried', () => {
  const s = song('beginner', 'again');
  const mark = keep(s);
  const ring = (t, verse) => {
    Object.assign(t, { tree: hang([1, -1, 1, 2]), verse, light: 3, fallen: 0, beat: 0, drops: [{ bell: 0, beat: 1 }, { bell: 2, beat: 2 }, { bell: 1, beat: 99 }], parts: [] });
    pass(t, 3 * PLANS.beginner.beat);
    return t.tidy.toString(2).replaceAll('0', '').length;
  };
  assert.equal(ring(s, 1), 1, 'two notes in one verse');
  assert.equal(mark.tidy, 0, 'and the verse to come back to is as it was');
  assert.equal(ring(again(mark), 1), 1);
  assert.equal(ring(s, 2), 2);
});

test('the snowman grows in steps that a round can reach', () => {
  assert.deepEqual(BUILD, [...BUILD].sort((a, b) => a - b));
  assert.equal(GOT.length, BUILD.length);
  assert.equal(built(FIRST_SNOW), 0);
  for (const level of LEVELS) assert.equal(built(FIRST_SNOW + song(level, 'most').drops.length), BUILD.length);
});

test('the Christmas touch is there from 20 December to 1 January, and on no other day', () => {
  const days = Array.from({ length: 366 }, (_, i) => new Date(2028, 0, 1 + i, 12)).filter(festive).map((d) => `${d.getMonth() + 1}-${d.getDate()}`);
  assert.deepEqual(days, ['1-1', ...Array.from({ length: 12 }, (_, i) => `12-${20 + i}`)]);
  // By the clock on the wall: from the first minute to the last.
  for (const [day, is] of [[[2026, 11, 19, 23, 59], false], [[2026, 11, 20, 0, 0], true], [[2027, 0, 1, 23, 59], true], [[2027, 0, 2, 0, 0], false]]) assert.equal(festive(new Date(...day)), is, String(day));
});

test('what the game says about computers is true', () => {
  assert.match(IDEAS.beginner[1], /34 branches deep has room for everyone alive/);
  // A tree of depth d has room for 2^d - 1. The United Nations expects at most about 10.3 billion people this century, so this stays true.
  assert.ok(2 ** 34 - 1 > 10.3e9);
  assert.equal(Math.max(...depths(hang([1, 3, 1, -1, 5, 3, 5]))), 3, 'seven bells, three branches');
});

test('the two habits in the reflection are really played, and the better one is better', () => {
  for (const level of LEVELS) {
    let [one, two] = [0, 0];
    for (const name of ROUNDS) {
      const [a, b] = [trial(level, name, 'called'), trial(level, name, 'above')];
      assert.ok(a <= song(level, name).drops.length && b <= song(level, name).drops.length);
      [one, two] = [one + a, two + b];
    }
    assert.ok(two > one * 1.05, `${level}: ${two} and ${one}`);
    const s = song(level, 'round 1');
    play(s, thinks, 0.7);
    assert.match(habits(s, level, 2, saying), new RegExp(`^At double speed, someone .* rings ${trial(level, 'round 1', 'called', 2)} of `));
    const [called, of, first, you] = habits(s, level, 1, saying).match(/\d+/g).map(Number);
    assert.deepEqual([called, of, first, you], [trial(level, 'round 1', 'called'), s.drops.length, trial(level, 'round 1', 'above'), s.rang]);
  }
});

test('the page keeps every line the game says', () => {
  const [names, game, page] = [lines().map(([name]) => name), read('src/games/pinechime/game.ts'), read('src/pages/play/pinechime.astro')];
  assert.equal(new Set(names).size, names.length);
  assert.ok(page.includes('{lines().map(([name, text]) => <li data-line={name}>{text}</li>)}'));
  const said = [...game.matchAll(/line\(([^()]*)\)/g)].flatMap(([, what]) => [...what.matchAll(/'(\w+)'/g)].map(([, name]) => name)).filter((name) => name !== 'got');
  assert.ok(said.length > 8);
  const made = [...LEVELS.flatMap((l) => HINTS[l].map((_, i) => l + i)), ...GOT.map((_, i) => `got${i + 1}`), ...['left', 'right'].flatMap((side) => [0, 1, 2].map((i) => side + i))];
  for (const name of [...said, ...made]) assert.ok(names.includes(name), name);
});

test('there is something to say for every verse, and it says what happened', () => {
  for (const level of LEVELS) assert.deepEqual([HINTS[level].length, IDEAS[level].length], [VERSES, 3]);
  const s = song('beginner', 'words');
  play(s, thinks, 0.7);
  assert.equal(remark(s, undefined, true, saying), 'Every note rang!');
  assert.equal(remark(s, 9, true, saying), 'Every note rang! Your largest so far! It was 9.');
  const some = { ...s, rang: 3 };
  assert.equal(remark(some, undefined, true, saying), '', 'the figures say it all');
  assert.equal(remark(some, 900, true, saying), 'Your largest has 900.');
  assert.equal(remark(some, 9, false, saying), 'Can you build one without a fresh start?');
  assert.match(describe(s, s.tree.root, 2, 1), /^Bell 3, branch 1, in the light, at the top$/);
  assert.match(describe(s, s.tree.left[s.tree.root], 0, 4), /^Bell 1, branch 4, in the dark$/);
  assert.match(melted({ ...s, verse: 2 }, saying), /^The snowman melted in verse 3\./);
});

test('the idea is felt first: the sub-title names computer science, and nothing else says a technical word before the reflection', () => {
  const page = read('src/pages/play/pinechime.astro');
  const title = page.slice(page.indexOf('<header'), page.indexOf('<details class="pc-more"'));
  const lead = 'Lift bells into the light, and create art and music with computer science.';
  assert.ok(title.includes(`<p class="pc-lead">${lead}</p>`));
  const s = song('expert', 'words');
  pass(s, 0);
  const said = [
    ...lines().map(([, text]) => text), describe(s, s.tree.root, 0, 1), title.replace(lead, lead.replace('computer science', '')).replace(/<[^>]+>/g, ' '),
  ].join(' ');
  assert.doesNotMatch(said, /\b(trees?|nodes?|binary|search|rotat\w+|cach\w+|algorithms?|data|optimal|splay|comput\w+|processor|depth|root)\b/i);
});

test('the pine is never flat, and stands on the ground with its snow above it', () => {
  // The stage on a short laptop window, a large one, a tablet, phones upright and one on its side.
  for (const [width, height] of [[1027, 484], [1200, 673], [1660, 850], [788, 988], [358, 472], [288, 376], [500, 338]])
    for (const rows of [4, 5, 6, 8]) for (const bells of [7, 8, 9]) {
      const p = place({ left: 0, top: 56, width, height }, bells, rows, 2, 4);
      const what = `${width}x${height}, ${rows} branches, ${bells} bells`;
      assert.ok(p.column <= p.row * 1.1 + 0.01 && p.row <= 136, what);
      assert.ok(p.column * bells <= width && p.foot <= 56 + height, `${what} fits`);
      assert.ok(p.crown - 56 >= 72, `${what}: room for the flakes`);
      assert.ok(p.x >= 0 && p.gap > 8, what);
    }
});

test('the snowman shows how it feels, and every feeling has a face of its own', () => {
  const drawn = [];
  globalThis.Path2D = class { constructor(path) { drawn.push(path); } };
  // A canvas that only checks sizes: a circle with a radius below zero is an error in a browser.
  const size = (...n) => assert.ok(n.every((v) => Number.isFinite(v) && v >= 0), `${n}`);
  const ctx = new Proxy({}, { get: (_, name) => (name === 'arc' ? (x, y, r) => size(r) : name === 'ellipse' ? (x, y, a, b) => size(a, b) : name === 'createRadialGradient' ? (a, b, r, c, d, q) => (size(r, q), { addColorStop() {} }) : () => {}), set: () => true });
  const color = { bells: Array(9).fill('b'), faint: new Map() };
  const face = (mood, shut = false, snow = 50, look = [0, 0]) => {
    drawn.length = 0;
    snowman(ctx, { left: 0, top: 0, width: 120, height: 150 }, snow, 0, 0, 1, color, { mood, shut, x: look[0], y: look[1] });
    return drawn.join();
  };
  const faces = [...Object.values(MOOD).map((m) => face(m)), face(MOOD.well, true)];
  assert.equal(new Set(faces).size, faces.length);
  /** How far the middle of the mouth hangs below its ends. */
  const smile = (mood) => (([, ends, middle]) => middle - ends)(face(mood).match(/M-\S+ (\S+)Q0 (\S+) /).map(Number));
  assert.ok(smile(MOOD.laughs) > smile(MOOD.glad) && smile(MOOD.glad) > smile(MOOD.well) && smile(MOOD.well) > 0 && smile(MOOD.sad) < 0);
  for (let mood = -1; mood <= 1; mood += 0.05) for (const snow of [0, 0.4, 7, 13.5, 31.2, 60]) face(mood, false, snow, [1, -1]);
  // From one feeling to any other nothing jumps: the same strokes, each a little further on.
  const strokes = (mood) => face(mood).match(/-?\d*\.?\d+(e-?\d+)?/g).map(Number);
  for (let mood = -1; mood < 1; mood += 0.01) {
    const [now, next] = [strokes(mood), strokes(mood + 0.01)];
    assert.equal(now.length, next.length, `the same strokes at ${mood}`);
    assert.ok(now.every((v, i) => Math.abs(v - next[i]) < 0.03), `no jump at ${mood}`);
  }
  delete globalThis.Path2D;
});

test('nothing on the title screen shakes: its pine keeps its size, and no bell can make the page longer', () => {
  for (const name of ROUNDS) assert.equal(song('title', name).tree.up.length, 6);
  assert.match(read('src/games/pinechime/game.ts'), /\n    rows = 6;\n/, 'a branch for each bell, from the start');
  assert.match(read('src/pages/play/pinechime.astro'), /\.pc-bells \{[^}]*overflow: visible clip;/, 'a bell below the stage would bring a scroll bar');
});

test('the page has every part the game asks for', () => {
  const [page, game] = [read('src/pages/play/pinechime.astro'), read('src/games/pinechime/game.ts')];
  const parts = new Set([...game.matchAll(/(?:part(?:<\w+>)?|click)\('([\w-]+)'/g)].map((m) => m[1]));
  assert.ok(parts.size > 20);
  for (const name of parts) assert.ok(page.includes(`data-pc="${name}"`), name);
  assert.equal(page.match(/<li><\/li>/g).length, VERSES);
  assert.doesNotMatch(page + game + read('src/games/pinechime/paint.ts') + read('src/games/pinechime/Preview.astro'), /accent-primary/, 'terracotta is kept for AI');
  assert.match(page, /data-pc="pause"[^>]*aria-keyshortcuts="Space P"/, 'the button names its keys');
  assert.match(page, /data-pc="pace"[^>]*aria-label="2× speed"[^>]*><span>2×</, 'the name of the button has the words that can be seen on it');
  // The names that show on hover: each with the key that does the same.
  const tools = [...page.matchAll(/<(?:a|button) class="pc-tool[^>]*>/g)].map(([b]) => (b.match(/aria-label="([^"]*)"/)?.[1] ?? '') + b.replace(/.*data-key="([^"]*)".*|.*/, (_, key) => (key ? ` (${key})` : '')));
  assert.deepEqual(tools, ['How balanced trees work', 'The Art of Code on YouTube (new tab)', 'Real bells at bells.org (new tab)', 'Sound (M)', '2× speed (S)', 'Pause (Space)', 'Back to the levels']);
  assert.match(TRICK, /2× or press S /, 'and the message that offers it names its key');
  assert.ok(page.includes('popovertarget="pc-learn"') && page.includes('id="pc-learn" data-pc="card" popover'), 'the light bulb opens its links without a script');
  assert.match(page, /<a class="pc-tool pc-real"[^>]*href="https:\/\/www\.bells\.org\/" target="_blank" rel="noopener"/, 'and the bell is a link, so it works without one too');
  assert.match(page.slice(page.indexOf('data-pc="end-panel"')), /<a class="pc-video" href=\{VIDEO\} target="_blank" rel="noopener">[\s\S]*?, opens in a new tab</, 'the end invites everyone to a video, and says that it opens a new tab');
  assert.match(page, /<a class="pc-tool pc-watch" href=\{VIDEO\} target="_blank" rel="noopener"/, 'and the top bar leads to the same one');
  assert.equal(page.match(/<ul class="pc-links">\{LINKS\.map/g).length, 2, 'the same links during a round and at the end');
  // The seasonal note makes room for a game's title only if it knows its name.
  assert.match(read('public/day-note.js'), /\[data-pc="title-panel"\]/);
});

/** An audio engine that only keeps account of what it is asked for. */
function listen(muted = false) {
  const [made, nodes, timers] = [[], [], new Map()];
  let last = 0;
  /** Runs the timer that has waited longest: the wind's and the choir's take turns. */
  const tick = () => {
    const [[id, next]] = timers;
    timers.delete(id);
    next();
  };
  const param = () => {
    const [asked, times] = [[], []];
    const ask = (value, at) => (asked.push(value), times.push(at));
    return { asked, times, value: 0, setValueAtTime: ask, linearRampToValueAtTime: ask, exponentialRampToValueAtTime: ask, setTargetAtTime: ask, cancelScheduledValues() {} };
  };
  class Engine {
    state = 'running';
    currentTime = 0;
    sampleRate = 48000;
    destination = {};
    constructor() {
      made.push(this);
      for (const kind of ['Gain', 'DynamicsCompressor', 'BiquadFilter', 'Convolver', 'Delay', 'StereoPanner', 'Oscillator', 'BufferSource'])
        this[`create${kind}`] = () => {
          const node = { kind, ways: [], connect: (to) => (node.ways.push(to), (node.to = to)), disconnect: () => (delete node.to, (node.ways = [])), start: (at = 0) => Object.assign(node, { on: true, at }), stop: (at = 0) => Object.assign(node, { on: false, until: at }) };
          for (const name of ['gain', 'frequency', 'detune', 'Q', 'delayTime', 'pan', 'playbackRate']) node[name] = param();
          nodes.push(node);
          return node;
        };
    }
    createBuffer(channels, length) {
      const data = Array.from({ length: channels }, () => new Float32Array(length));
      return { getChannelData: (c) => data[c] };
    }
    async close() {}
  }
  Object.assign(globalThis, { AudioContext: Engine, window: { setTimeout: (fn, _, ...rest) => (timers.set(++last, () => fn(...rest)), last) }, clearTimeout: (id) => timers.delete(id) });
  const sound = createSound(muted);
  return { sound, made, nodes, timers, tick, loops: () => nodes.filter((n) => n.loop && n.on).length, voices: () => nodes.filter((n) => n.kind === 'Oscillator' && n.on).length };
}

test('winter begins with the first touch, and is switched off whenever nobody listens', () => {
  const { sound, made, nodes, timers, loops, voices } = listen();
  assert.equal(made.length, 0, 'nothing before a touch');
  sound.wake();
  sound.wake();
  const all = loops();
  assert.equal(voices(), 24, 'twelve singers, each with a vibrato');
  assert.deepEqual([made.length, all, timers.size], [1, 3 + 12 + 4, 2], 'the breeze, its gusts and the snow; the wander of each singer and the breath of each part; once');
  for (const [off, on] of [[() => sound.outside(false), () => sound.outside(true)], [() => sound.mute(true), () => sound.mute(false)]]) {
    off();
    off();
    assert.deepEqual([loops(), voices(), timers.size], [0, 0, 0], 'silence takes no work');
    assert.ok(Math.max(...nodes.map((n) => n.until ?? 0)) <= 3, 'as soon as it has faded');
    on();
    assert.deepEqual([loops(), voices()], [all, 24]);
  }
  sound.outside(false);
  sound.mute(true);
  sound.mute(false);
  assert.equal(loops(), 0, 'the sound button does not bring it back while the game is paused');
  sound.outside(true);
  sound.close();
  assert.deepEqual([loops(), voices(), timers.size], [0, 0, 0]);
});

test('a bell or a bird that a mute cuts short does not come back with the sound', () => {
  const { sound, made, nodes } = listen();
  const seen = (n, past = new Set()) => n === made[0].destination || (!past.has(n) && !!past.add(n) && !!n.ways?.some((to) => seen(to, past)));
  /** Bells and birds are plain tones, and the choir is not. Both have echoes. */
  const tones = () => nodes.filter((n) => n.kind === 'Oscillator' && n.type === 'sine' && n.until > 0).map((n) => seen(n));
  sound.wake();
  sound.bell(3);
  const rung = tones().length;
  assert.deepEqual(tones(), Array(rung).fill(true), 'a bell is heard');
  assert.ok(rung > 0);
  sound.mute(true);
  sound.mute(false);
  assert.deepEqual(tones(), Array(rung).fill(false), 'and is gone for good');
  sound.bell(3);
  assert.deepEqual(tones().slice(rung), Array(rung).fill(true), 'the next one is heard');
});

test('nothing of the winter comes back with the sound after a mute, not even what a pause was fading out', () => {
  const { sound, made, nodes } = listen();
  const heard = (n) => made.some((engine) => n === engine.destination) || (!!n?.to && heard(n.to));
  /** Of each winter: the echo of the choir, its four breaths, and the three winds. */
  const winters = () => nodes.filter((n) => n.kind === 'Convolver' || (n.loop && n.to.to?.kind)).map(heard);
  sound.wake();
  sound.outside(false);
  assert.deepEqual(winters(), Array(8).fill(true), 'a pause lets it fade');
  sound.outside(true);
  sound.outside(false);
  sound.mute(true);
  sound.mute(false);
  assert.deepEqual(winters(), Array(16).fill(false), 'two were fading, and both are gone');
  sound.outside(true);
  assert.deepEqual(winters().slice(16), Array(8).fill(true), 'the next one is heard');
  sound.close();
  sound.outside(true);
  sound.wake();
  assert.equal(made.length, 2);
  assert.deepEqual(winters().slice(24), Array(8).fill(true), 'and so is one after the page was left and opened again');
  sound.close();
});

test('the wind goes on where no choir can be made, and still ends with a pause', () => {
  const { sound, made, loops, voices, timers } = listen();
  AudioContext.prototype.createBuffer = ((create) => function (channels, length, rate) {
    if (channels === 1) throw new RangeError('no memory left');
    return create.call(this, channels, length, rate);
  })(AudioContext.prototype.createBuffer);
  sound.wake();
  assert.deepEqual([made.length, loops(), voices(), timers.size], [1, 3, 0, 1]);
  sound.outside(false);
  assert.deepEqual([loops(), timers.size], [0, 0]);
  sound.close();
});

test('someone who has switched the sound off never starts it', () => {
  const { sound, made } = listen(true);
  sound.wake();
  sound.outside(false);
  sound.outside(true);
  sound.bell(3);
  assert.equal(made.length, 0);
});

test('birds sing notes of the scale, far below the bells, and the wind stays gentle', () => {
  const { sound, nodes, tick } = listen();
  sound.tune('expert');
  sound.wake();
  for (let i = 0; i < 800; i++) tick();
  const birds = nodes.filter((n) => n.kind === 'Oscillator' && n.type === 'sine');
  assert.ok(birds.length > 400, 'there are birds');
  assert.ok(Math.max(...birds.map((n) => n.at)) < 1, 'and none is kept for later, when the game may be paused');
  for (const { frequency, to } of birds) {
    const steps = 12 * Math.log2(frequency.asked[1] / 261.63);
    assert.ok(Math.abs(steps - Math.round(steps)) < 0.01 && [0, 3, 5, 8, 10].includes(Math.round(steps) % 12), `${steps} is in the scale`);
    assert.ok(Math.max(...to.gain.asked) < 0.02, 'a bell is at 0.28');
    assert.ok(Math.abs(to.to.pan.value) <= 0.9);
  }
  const wind = nodes.find((n) => n.kind === 'Gain' && n.gain.asked.length > 300);
  assert.ok(Math.max(...wind.gain.asked) <= 0.075 && Math.min(...wind.gain.asked) >= 0.02);
  assert.ok(new Set(wind.gain.asked).size > 300, 'and is never the same twice');
  sound.close();
});

test('the chant searches: three steps, back two, on one, and home to where it began', () => {
  const moves = TUNE.map((phrase) => phrase.slice(1).map((step, i) => step - phrase[i]));
  assert.deepEqual(moves, [[3, -2, 1], [3, -2, 1], [3, -2, 1], [-3, 2, -1]]);
  assert.equal(TUNE.at(-1).at(-1), TUNE[0][0], 'so that going round has no seam');
  assert.deepEqual([GROUND.length, HOLD.length, GROUND.at(-1)], [TUNE.length, TUNE[0].length, GROUND[0]]);
});

test('a choir that holds a note when the scale changes slides to the new one', () => {
  const { sound, nodes, tick } = listen();
  sound.tune('beginner');
  sound.wake();
  // On into the second phrase: the low voices hold a G, which Expert does not have.
  for (let i = 0; i < 10; i++) tick();
  const held = () => nodes.filter((n) => n.kind === 'Oscillator' && n.type === 'sawtooth').map((n) => ((Math.round(12 * Math.log2(n.frequency.asked.at(-1) / 261.63)) % 12) + 12) % 12);
  assert.ok(held().includes(7), 'a G is held');
  sound.tune('expert');
  for (const note of held()) assert.ok([0, 3, 5, 8, 10].includes(note), `${note} is in the scale of Expert`);
  sound.close();
});

test('a scale that changes just before a note moves neither note: each slides on its own time', () => {
  const { sound, made, nodes, tick } = listen();
  sound.tune('beginner');
  sound.wake();
  // The first singer of the tune: the ground has the first three.
  const { asked, times } = nodes.filter((n) => n.type === 'sawtooth')[3].frequency;
  while (!asked.length) tick();
  const now = (made[0].currentTime = times[0] + HOLD[0] - 0.4);
  while (asked.length < 2) tick();
  assert.ok(times[1] > now + 0.2, 'the next note is planned, and has not begun');
  sound.tune('expert');
  const scale = [0, 3, 5, 8, 10];
  const [held, next] = asked.slice(-2).map((f) => Math.round(12 * Math.log2(f / 261.63))).map((s) => Math.floor(s / 12) * 5 + scale.indexOf(((s % 12) + 12) % 12));
  assert.equal(next - held, TUNE[0][1] - TUNE[0][0], 'the held note stays on its step, and the next goes to its own');
  assert.equal(times.at(-2), now, 'the held one at once');
  assert.ok(Math.abs(times.at(-1) - times[1]) < 0.13, 'the next one when its time comes');
  sound.close();
});

test('a choir that is back before the round is set up sings its first note as the round wants it', () => {
  // The title is paused beside a whole snowman, and a level is chosen: the sound is back before the game says what is played.
  const { sound, nodes, tick } = listen();
  sound.parts(3);
  sound.wake();
  sound.parts(0);
  sound.behind(true);
  const level = nodes.find((n) => n.kind === 'Convolver').to.to.to.gain;
  assert.deepEqual([level.value, level.asked], [0.7, []], 'behind the bells from the start');
  for (let i = 0; i < 2; i++) tick();
  // A breath goes to the choir's sum, and to the echo.
  const voices = nodes.filter((n) => n.kind === 'Gain' && n.to?.kind === 'Convolver').map((n) => n.gain.asked[0] > 0);
  assert.deepEqual(voices, [true, true, false, false], 'two parts begin a round');
  sound.behind(false);
  assert.deepEqual(level.asked, [1], 'and from then on it glides');
  sound.close();
});

test('the choir sings on the scale of the level, at its fullest in free play and behind the bells in a round', () => {
  const { sound, nodes, tick } = listen();
  // The echo goes to the choir's sum by way of its own loudness, and the sum to the level that is asked for here.
  const level = () => nodes.find((n) => n.kind === 'Convolver').to.to.to.gain;
  sound.tune('expert');
  sound.behind(true);
  sound.wake();
  assert.deepEqual([level().value, level().asked], [0.7, []], 'from the first note, not on its way there');
  for (let i = 0; i < 2; i++) tick();
  sound.tune('free');
  sound.behind(false);
  assert.equal(level().asked.at(-1), 1);
  sound.tune('expert');
  for (let i = 0; i < 80; i++) tick();
  const sung = nodes.filter((n) => n.kind === 'Oscillator' && n.type === 'sawtooth').flatMap((n) => n.frequency.asked.slice(-30));
  assert.ok(sung.length > 200);
  for (const f of sung) {
    const steps = 12 * Math.log2(f / 261.63);
    assert.ok(Math.abs(steps - Math.round(steps)) < 0.01 && [0, 3, 5, 8, 10].includes(((Math.round(steps) % 12) + 12) % 12), `${steps} is in the scale`);
    assert.ok(f < 700, 'and leaves the high notes to the bells');
  }
  sound.close();
  assert.match(read('src/games/pinechime/game.ts'), /sound\.behind\(next === 'play'\)/, 'only a round has it behind');
});
