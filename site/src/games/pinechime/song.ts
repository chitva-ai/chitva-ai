/**
 * Pinechime's rules: a song that never waits, and the bells that have to be ready for it.
 *
 * Notes fall as snowflakes, on the beat. When one lands, its call starts at the top bell and
 * goes left or right at every bell, until it reaches the bell it is for. The lantern lights
 * only the upper branches: a bell in the light rings, a bell in the dark stays silent. The
 * one thing a player does is lift a bell a branch, and what hung above it sinks.
 *
 * Every note that rings adds a snowball to the snowman, and a silent one melts some of it.
 * The snowman is the score, the lives and the reward: when it is gone, the song is over.
 *
 * Pure and deterministic: a song is a function of its level and its name, and what happens
 * to it is a function of time and lifts. No DOM, no clock of its own.
 */
import { seeded } from '../shared.ts';
import { AWAY, copy, depths, hang, insert, lift, splayStep, way, type Tree } from './tree.ts';

export type Level = 'beginner' | 'advanced' | 'expert';
export const LEVELS: Level[] = ['beginner', 'advanced', 'expert'];
/** Free play is a song without anything to lose: it waits for every bell. */
export type Air = Level | 'free' | 'title';
const BAR = 4;
/** Beats of rest before a verse. New bells are hung in them. */
const BREATH = 4;

interface Plan {
  /** Seconds for a beat. */
  beat: number;
  /** How many beats ahead a flake can be seen. */
  sees: number;
  /** The share of the snowman that a silent note melts, and the fewest snowballs it takes. */
  melts: number;
  least: number;
  /** On which beats of a bar notes fall. Two on the same beat are a chord. */
  rhythms: number[][];
  /** How many bells a tune keeps to. */
  keeps: number;
  /** For each verse: how many bells hang on the pine, and how many branches down the lantern shines. */
  verses: [bells: number, light: number][];
}

/**
 * Beginner: the light has room for every bell, if they hang evenly. The first verse waits for you.
 * Advanced: chords, more bells than the light has room for, and at the end the lantern burns low.
 * Expert: hardly any room, and clouds. You see a flake late, but the tune comes round again.
 * Free: nothing melts. The title screen plays the same with fewer bells, so that its pine is never deeper than six branches.
 */
const free: Plan = { beat: 0.8, sees: 7, melts: 0, least: 0, keeps: 4, rhythms: [[0, 1, 2, 3], [0, 1, 2], [0, 0, 2, 3], [0, 1, 1.5, 2, 3]], verses: [[5, 3], [7, 3], [8, 3], [8, 3], [8, 3]] };
export const PLANS: Record<Air, Plan> = {
  beginner: { beat: 0.8, sees: 7, melts: 0.12, least: 1, keeps: 3, rhythms: [[0, 1, 2], [0, 2, 3], [0, 1, 2, 3]], verses: [[3, 2], [4, 3], [5, 3], [6, 3], [7, 3]] },
  advanced: { beat: 0.68, sees: 7, melts: 0.2, least: 2, keeps: 4, rhythms: [[0, 1, 2, 2], [0, 1, 1.5, 2, 3], [0, 0, 2, 3], [0, 1, 2, 3, 3]], verses: [[5, 3], [7, 3], [8, 3], [9, 3], [9, 2]] },
  expert: { beat: 0.62, sees: 2.25, melts: 0.2, least: 2, keeps: 5, rhythms: [[0, 1, 2, 3], [0, 1, 2, 2.5, 3], [0, 1, 1.5, 2, 3]], verses: [[6, 3], [8, 3], [8, 2], [9, 2], [9, 2]] },
  free,
  title: { ...free, verses: [[5, 3], [6, 3], [6, 3], [6, 3], [6, 3]] },
};
export const VERSES = 5;
/** Snowballs to begin with, and the fewest to try a verse again with. */
export const FIRST_SNOW = 10;
/** How many snowballs it takes for the snowman to get its belly, arms, scarf and hat. A player joins the band with each of the first three. */
export const BUILD = [14, 22, 32, 44];
export const built = (snow: number) => BUILD.filter((n) => snow >= n).length;

export interface Drop {
  bell: number;
  beat: number;
}

export interface Song {
  level: Air;
  name: string;
  tree: Tree;
  /** Every note of the song, first to last, and how many have fallen. */
  drops: Drop[];
  fallen: number;
  /** Where each verse begins, in beats, and the bells that join for it. */
  parts: { from: number; join: number[]; light: number }[];
  verse: number;
  beat: number;
  light: number;
  snow: number;
  rang: number;
  lifts: number;
  /** The verse in which every bell last hung in the light. It is worth some snow, once a verse. */
  even: number;
  /** The verses in which a note rang while the pine hung evenly: one bit for each, so that a verse counts once. */
  tidy: number;
}

export type Happening =
  | { what: 'ring' | 'miss'; bell: number; path: number[] }
  | { what: 'join'; bell: number }
  | { what: 'verse' | 'melted' | 'sung' };

/** One bar of a tune: a walk over a few bells, in one of the level's rhythms. */
function motif(bells: number[], fresh: number[], plan: Plan, random: () => number): Drop[] {
  const pick = <T>(list: T[]) => list[Math.floor(random() * list.length)];
  // New bells are what the verse is about. The rest are any others.
  const kept = [...fresh];
  const others = bells.filter((b) => !kept.includes(b));
  while (kept.length < Math.min(plan.keeps, bells.length)) kept.push(...others.splice(Math.floor(random() * others.length), 1));
  kept.sort((a, b) => a - b);
  let at = Math.floor(random() * kept.length);
  let before = -1;
  return pick(plan.rhythms).map((beat) => {
    // Mostly small steps, as tunes go, and never the same bell twice in a chord.
    const step = beat === before ? pick([-1, 1]) : pick([-1, -1, 1, 1, 2, -2, 0]);
    at = (at + step + kept.length * 2) % kept.length;
    before = beat;
    return { bell: kept[at], beat };
  });
}

export function song(level: Air, name: string): Song {
  const plan = PLANS[level];
  const random = seeded(`${name}/${level}`);
  const all = Math.max(...plan.verses.map(([bells]) => bells));
  const order = Array.from({ length: all }, (_, i) => i);
  for (let i = all - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const drops: Drop[] = [];
  const parts: Song['parts'] = [];
  let here: number[] = [];
  let from = 0;
  for (const [bells, light] of plan.verses) {
    const first = !here.length;
    const join = order.slice(here.length, Math.max(here.length, bells));
    // The first bells hang in a line, one below the other: the worst way there is.
    if (first) join.sort((a, b) => a - b);
    let a: Drop[] | undefined;
    if (first && level === 'beginner') {
      // The first lesson. One bell, the next to one side of it, and the third back between the two: too deep for the light.
      const [low, mid, high] = join;
      const [top, side] = random() < 0.5 ? [low, high] : [high, low];
      join.splice(0, 3, top, side, mid);
      a = [side, mid, top].map((bell, beat) => ({ bell, beat }));
    }
    here = [...here, ...join];
    const fresh = first ? join : join.slice(-1);
    a ??= motif(here, fresh, plan, random);
    const b = motif(here, fresh, plan, random);
    parts.push({ from, join, light });
    [a, a, b, a].forEach((bar, i) => drops.push(...bar.map((d) => ({ bell: d.bell, beat: from + BREATH + i * BAR + d.beat }))));
    from += BREATH + 4 * BAR;
  }
  return { level, name, tree: hang(new Array(all).fill(AWAY)), drops, fallen: 0, parts, verse: -1, beat: 0, light: 1, snow: FIRST_SNOW, rang: 0, lifts: 0, even: -1, tidy: 0 };
}

/** A song as it is now, to come back to. */
export const keep = (s: Song): Song => ({ ...s, tree: copy(s.tree) });

/** A song as it was when a verse began, with enough snow for a fair try. */
export const again = (mark: Song): Song => ({ ...keep(mark), snow: Math.max(FIRST_SNOW, mark.snow) });

/** The time stands still at a note whose bell is in the dark: in free play, and while Beginner is new. */
export const waits = (s: Song) => !PLANS[s.level].melts || (s.level === 'beginner' && !s.verse);

/** The notes that can be seen coming. */
export const coming = (s: Song): Drop[] => {
  const list: Drop[] = [];
  for (let i = s.fallen; i < s.drops.length && s.drops[i].beat <= s.beat + PLANS[s.level].sees; i++) list.push(s.drops[i]);
  return list;
};

export const over = (s: Song) => s.snow <= 0 || (s.fallen === s.drops.length && s.beat >= s.drops[s.drops.length - 1].beat + 2);

/** Lets `seconds` pass, and tells what happened in them, in order. */
export function pass(s: Song, seconds: number): Happening[] {
  const told: Happening[] = [];
  if (over(s)) return told;
  const until = s.beat + seconds / PLANS[s.level].beat;
  while (true) {
    const next = s.parts[s.verse + 1];
    const drop = s.drops[s.fallen];
    // A verse begins after the notes before it and ahead of its own, however much time passes at once.
    if (next && next.from <= until && (!drop || drop.beat >= next.from)) {
      s.verse++;
      s.light = next.light;
      for (const bell of next.join) {
        insert(s.tree, bell);
        told.push({ what: 'join', bell });
      }
      told.push({ what: 'verse' });
      continue;
    }
    if (!drop || drop.beat > until) break;
    const { bell, beat } = drop;
    const path = way(s.tree, bell);
    const rings = path.length <= s.light;
    if (!rings && waits(s)) {
      s.beat = beat;
      return told;
    }
    s.fallen++;
    if (rings) {
      s.rang++;
      s.snow++;
      if (evenly(s, 4)) s.tidy |= 1 << s.verse;
      told.push({ what: 'ring', bell, path });
    } else {
      s.snow -= Math.min(s.snow, Math.max(PLANS[s.level].least, Math.round(s.snow * PLANS[s.level].melts)));
      told.push({ what: 'miss', bell, path: path.slice(0, s.light) });
      if (!s.snow) {
        s.beat = beat;
        return [...told, { what: 'melted' }];
      }
    }
  }
  s.beat = until;
  if (over(s)) told.push({ what: 'sung' });
  return told;
}

const EVEN = 3;

/** Lifts a bell one branch. False if it is at the top, or not here. 'all' if every bell now hangs in the light, for the first time in this verse. */
export function raise(s: Song, bell: number): boolean | 'all' {
  if (over(s) || !lift(s.tree, bell)) return false;
  s.lifts++;
  if (s.even === s.verse || Math.max(...depths(s.tree)) > s.light) return true;
  s.even = s.verse;
  s.snow += EVEN;
  return 'all';
}

/**
 * How many seconds a frame lasts, from two times in milliseconds: never more than a twentieth, and never less than none.
 * On a busy computer a frame can carry a time from before the clock was started.
 */
export const elapsed = (now: number, before: number) => Math.max(0, Math.min(0.05, (now - before) / 1000 || 0));

/** Do at least `least` bells hang on as few branches as can hold them? */
function evenly(s: Song, least: number): boolean {
  const deep = depths(s.tree).filter(Boolean);
  return deep.length >= least && 2 ** (Math.max(...deep) - 1) <= deep.length;
}

/**
 * The trick: an even pine in two verses, or once with six bells or more. In Beginner that is within reach by the third verse.
 * The three bells of the lesson don't count: it says which ones to lift. More than one bit is set if any is left without the lowest.
 */
export const balanced = (s: Song) => evenly(s, s.tidy & (s.tidy - 1) ? 4 : 6);

/** The next note that can be seen and whose bell is in the dark. */
export function called(s: Song): Drop | undefined {
  const deep = depths(s.tree);
  return coming(s).find((d) => deep[d.bell] > s.light);
}

/** Two habits. Lifting the bell that is called, or, when it and the bell above lean the same way, the one above first. */
export type Habit = 'called' | 'above';

/** How many notes ring in this song for someone with nothing but a habit, and one lift a second. `pace` 2 is double speed. */
export function trial(level: Level, name: string, habit: Habit, pace = 1): number {
  const s = song(level, name);
  while (!over(s)) {
    for (let i = 0; i < 10; i++) pass(s, 0.1 * pace);
    // Nobody's snowman ever melts here: the question is how many notes ring, not how long it lasts.
    s.snow += 99;
    const bell = called(s)?.bell ?? -1;
    if (bell >= 0) raise(s, habit === 'called' ? bell : splayStep(s.tree, bell));
  }
  return s.rang;
}
