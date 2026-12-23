/**
 * Wheelsong's skies: what is asked of the wheels, and what a hand may do to them.
 *
 * A sky starts from an answer, some wheels that draw a flower, and keeps only
 * stars the light passed. Any wheels that reach every star will do, so the
 * answer is never compared, only proof that one exists. Pure and seeded: the
 * same level, night and number always give the same sky.
 */
import { lightAt, nearest, petals, span, trace, type Spot, type Wheel } from './wheels.ts';

export type Level = 'beginner' | 'advanced' | 'expert';
export const LEVELS: Level[] = ['beginner', 'advanced', 'expert'];
export const SKIES = 5;

export const SIZES = 5;
/** How near the line must pass, and how wide a moon is, as shares of the flower's reach. */
export const TOUCH = 0.032;
export const MOON = 0.06;

/** What a hand may change: nothing, its turns, its size, or both. */
type Free = '-' | 't' | 's' | 'ts';

export interface Bead extends Wheel {
  slides: boolean;
  grows: boolean;
}

interface Plan {
  /** Steps between neighbouring wheels, so petals. One is picked per night. */
  petals: number[];
  /** Turns of the first wheel. The others are found whole steps away from it. */
  first: number[];
  free: Free[];
  /** Where in a petal the stars are taken from, 0 (the tip) to 1. */
  rings: number[];
  /** Two beads on one thread: when one goes right, the other goes left. */
  thread?: [number, number];
  moons?: boolean;
  /** The furthest slot on the string, each way. */
  far: number;
}

/**
 * Three ways to play. Beginner: two wheels, and the flower follows your hand.
 * Advanced: more wheels, a thread, and moons to miss. Expert: you decide first,
 * and see the flower only when you let the light go.
 */
export const PLANS: Record<Level, Plan[]> = {
  beginner: [
    { petals: [3, 4], first: [1], free: ['-', 't'], rings: [0], far: 5 },
    { petals: [5, 6], first: [1], free: ['-', 't'], rings: [0], far: 6 },
    { petals: [5, 6, 7], first: [1], free: ['-', 'ts'], rings: [0, 0.5], far: 6 },
    { petals: [4, 5, 6, 8], first: [1], free: ['-', 'ts'], rings: [0, 0.5], far: 7 },
    { petals: [5, 7], first: [1, 2], free: ['s', 'ts'], rings: [0, 0.25], far: 7 },
  ],
  advanced: [
    { petals: [5, 7], first: [1, 2, 3], free: ['ts', 'ts'], rings: [0, 0.5], moons: true, far: 7 },
    { petals: [3, 4, 5], first: [1, 2], free: ['-', 't', 't'], rings: [0, 0.3], far: 7 },
    { petals: [3, 5], first: [1, 2], free: ['-', 'ts', 'ts'], rings: [0, 0.5, 0.25], far: 7 },
    { petals: [4, 6], first: [1], free: ['s', 'ts', 'ts'], rings: [0, 0.5, 0.25], thread: [1, 2], moons: true, far: 8 },
    { petals: [3, 4, 5], first: [1, 2], free: ['ts', 'ts', 'ts'], rings: [0, 0.3, 0.5], moons: true, far: 8 },
  ],
  expert: [
    { petals: [5, 6, 7, 8], first: [1, 2, 3], free: ['ts', 'ts'], rings: [0, 0.25], far: 7 },
    { petals: [3, 4, 5], first: [1, 2], free: ['-', 't', 't'], rings: [0, 0.3], far: 7 },
    { petals: [4, 5, 6], first: [1], free: ['s', 'ts', 'ts'], rings: [0, 0.5], thread: [1, 2], far: 8 },
    { petals: [3, 4, 5], first: [1, 2], free: ['ts', 'ts', 'ts'], rings: [0, 0.3, 0.5], far: 8 },
    { petals: [3, 4, 5], first: [1, 2], free: ['-', 't', 'ts', 'ts'], rings: [0, 0.3, 0.5], moons: true, far: 8 },
  ],
};

export interface Sky {
  level: Level;
  /** You see the flower only once it is drawn. */
  blind: boolean;
  far: number;
  answer: Wheel[];
  beads: Bead[];
  thread?: [number, number];
  stars: Spot[];
  moons: Spot[];
  /** How far out the furthest star can be. */
  reach: number;
  /** Times the wheels were set, or on Expert, flowers drawn. */
  tries: number;
  /** Wheels the sky set for you. */
  nudges: number;
}

/** The name a round was given in the page's address. `night` came before `round`: links with it are out there, and must keep working. */
export function named(search: string): string | undefined {
  const address = new URLSearchParams(search);
  return (address.get('round') || address.get('night'))?.slice(0, 40);
}

/** A small seeded generator (mulberry32) over a hashed string (FNV-1a), as in Dawnline. */
export function seeded(name: string): () => number {
  let s = 2166136261;
  for (const ch of name) s = Math.imul(s ^ ch.codePointAt(0)!, 16777619);
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The same place in every petal: a ring of stars. */
export function ring(wheels: Wheel[], at: number): Spot[] {
  const n = petals(wheels);
  return Array.from({ length: n }, (_, i) => lightAt(wheels, (i + at) / n));
}

export interface Look {
  /** How near the loop comes to each star, as a share of the reach, and where. */
  stars: { far: number; u: number; lit: boolean }[];
  /** Moons the loop crosses. */
  crossed: boolean[];
  lit: number;
  solved: boolean;
}

/** What a loop does in a sky. */
export function look(sky: Pick<Sky, 'stars' | 'moons' | 'reach'>, loop: Float32Array): Look {
  const stars = sky.stars.map((s) => {
    const { far, u } = nearest(loop, s);
    return { far: far / sky.reach, u, lit: far / sky.reach < TOUCH };
  });
  const crossed = sky.moons.map((m) => nearest(loop, m).far / sky.reach < MOON);
  const lit = stars.filter((s) => s.lit).length;
  return { stars, crossed, lit, solved: lit === stars.length && !crossed.includes(true) };
}

/** Whether every bead has its own slot on the string. */
const apart = (turns: number[], far: number) =>
  turns.every((t, i) => Math.abs(t) <= far && turns.indexOf(t) === i);

function answerFor(plan: Plan, rand: () => number): Wheel[] {
  const pick = <T>(list: readonly T[]): T => list[Math.floor(rand() * list.length)];
  for (;;) {
    const n = pick(plan.petals);
    const first = pick(plan.first);
    // Whole steps of n away, slow wheels first: fast ones only scribble.
    const slots = [-3, -2, -1, 1, 2, 3]
      .map((k) => first + k * n)
      .filter((t) => t !== 0 && Math.abs(t) <= plan.far)
      .sort((a, b) => Math.abs(a) - Math.abs(b))
      .slice(0, plan.free.length + 1);
    const turns = [first];
    while (turns.length < plan.free.length && slots.length) turns.push(...slots.splice(Math.floor(rand() * slots.length), 1));
    // Slow wheels are big and fast ones small, which keeps petals round instead of tangled.
    const wheels = turns.map((t, i) => ({
      turns: t,
      size: i === 0 ? 3 + Math.floor(rand() * 3) : Math.max(turns.length > 2 ? 1 : 2, Math.min(4, Math.round((1.5 + rand() * 6) / Math.sqrt(Math.abs(t))) - (i > 1 ? 1 : 0))),
    }));
    if (wheels.length === plan.free.length && petals(wheels) === n) return wheels;
  }
}

/** Moons sit on a flower with the same tips but other wheels, where the true one never goes. */
function moonsFor(answer: Wheel[], far: number, reach: number): Spot[] {
  const loop = trace(answer);
  let best: Spot[] = [];
  let room = MOON * 1.9;
  for (let shift = -far; shift <= far; shift++) {
    const other = answer.map((w) => ({ ...w, turns: w.turns + shift }));
    if (!shift || petals(other) !== petals(answer) || other.some((w) => !w.turns || Math.abs(w.turns) > far)) continue;
    for (let at = 0.05; at < 1; at += 0.05) {
      const spots = ring(other, at);
      const clear = nearest(loop, spots[0]).far / reach;
      // Not in the very middle, where a ring of moons would be one blot.
      if (clear > room && Math.hypot(spots[0].x, spots[0].y) > reach * 0.25) {
        room = clear;
        best = spots;
      }
    }
  }
  return best;
}

export function sky(level: Level, night: string, index: number): Sky {
  const plan = PLANS[level][index];
  const rand = seeded(`${level}/${night}/${index}`);
  for (;;) {
    const answer = answerFor(plan, rand);
    const reach = span(answer);
    const stars: Spot[] = [];
    for (const at of plan.rings) {
      for (const s of ring(answer, at)) {
        if (stars.every((o) => Math.hypot(o.x - s.x, o.y - s.y) > reach * TOUCH * 2.5)) stars.push(s);
      }
    }
    const moons = plan.moons ? moonsFor(answer, plan.far, reach) : [];
    if (plan.moons && !moons.length) continue;
    const s: Sky = {
      level, answer, stars, moons, reach,
      blind: level === 'expert',
      far: plan.far, thread: plan.thread,
      beads: answer.map((w, i) => ({ ...w, slides: plan.free[i].includes('t'), grows: plan.free[i].includes('s') })),
      tries: 0, nudges: 0,
    };
    // Somewhere else to begin: every free bead away from home, and not close to done.
    for (let go = 0; go < 60; go++) {
      const from = answer.map((w, i) => {
        const b = s.beads[i];
        return {
          turns: b.slides ? Math.floor(rand() * (plan.far * 2 + 1)) - plan.far : w.turns,
          size: b.grows ? 1 + Math.floor(rand() * 4) : w.size,
        };
      });
      if (plan.thread) {
        const [a, b] = plan.thread;
        from[b].turns = answer[a].turns + answer[b].turns - from[a].turns;
      }
      const moved = from.every((w, i) => (!s.beads[i].slides || w.turns !== answer[i].turns) && w.turns !== 0);
      if (!moved || !apart(from.map((w) => w.turns), plan.far)) continue;
      if (look(s, trace(from)).lit > stars.length * 0.4) continue;
      from.forEach((w, i) => Object.assign(s.beads[i], w));
      return s;
    }
  }
}

/** Every string the player can play with: a sky's, or the open one. */
export type Strung = Pick<Sky, 'beads' | 'far' | 'thread'>;

/** Slides a bead as near to a slot as the string allows. Beads never share a slot. Returns whether it moved. */
export function slide(s: Strung, i: number, to: number): boolean {
  const bead = s.beads[i];
  if (!bead.slides) return false;
  const pair = s.thread?.includes(i) ? s.thread[s.thread[0] === i ? 1 : 0] : -1;
  const from = bead.turns;
  let best: number[] | undefined;
  let bestFar = Infinity;
  for (let t = -s.far; t <= s.far; t++) {
    const turns = s.beads.map((b, j) => (j === i ? t : j === pair ? b.turns - (t - from) : b.turns));
    const off = Math.abs(t - to) + Math.abs(t - from) * 1e-3;
    if (off < bestFar && apart(turns, s.far)) [best, bestFar] = [turns, off];
  }
  if (!best || best[i] === from) return false;
  s.beads.forEach((b, j) => (b.turns = best[j]));
  return true;
}

/** One press of an arrow key: the next slot that way, stepping over a bead in between. */
export function nudgeTo(s: Strung, i: number, by: 1 | -1): boolean {
  const from = s.beads[i].turns;
  for (let t = from + by; Math.abs(t) <= s.far; t += by) {
    if (slide(s, i, t)) {
      if ((s.beads[i].turns - from) * by > 0) return true;
      slide(s, i, from);
    }
  }
  return false;
}

export function grow(s: Strung, i: number, to: number): boolean {
  const bead = s.beads[i];
  const size = Math.max(1, Math.min(SIZES, Math.round(to)));
  if (!bead.grows || size === bead.size) return false;
  bead.size = size;
  return true;
}

/** The sky sets one wheel for you, and holds it there. Returns the bead, or -1 if none is left to set. */
export function nudge(s: Sky): number {
  const off = (i: number) => s.beads[i].turns !== s.answer[i].turns || s.beads[i].size !== s.answer[i].size;
  const i = s.beads.findIndex((b, j) => (b.slides || b.grows) && off(j));
  if (i < 0) return -1;
  const set = (j: number) => {
    Object.assign(s.beads[j], s.answer[j], { slides: false, grows: false });
    // Whoever was in the way goes home too.
    s.beads.forEach((b, k) => k !== j && b.turns === s.beads[j].turns && set(k));
  };
  set(i);
  if (s.thread?.includes(i)) {
    set(s.thread[s.thread[0] === i ? 1 : 0]);
    s.thread = undefined;
  }
  s.nudges++;
  return i;
}
