/**
 * Dawnline's rules: a night of five doorsteps, and what one step of light does.
 *
 * Pure and deterministic. A night is a function of its level and its name (a
 * string such as "2026-12-22"), and a doorstep only changes through `step` and
 * `weave`, so the same touches at the same steps always give the same drawing.
 * Time, drawing and sound live elsewhere and never decide anything.
 */
import { advance, echoes, fieldFrom, follow, petalOf, type Echo, type Field, type Head, type Side } from './weave.ts';

export type Level = 'beginner' | 'advanced' | 'expert';
export const LEVELS: Level[] = ['beginner', 'advanced', 'expert'];
export const DOORSTEPS = 5;

/** The shapes a doorstep can take: every letter is a dot. */
const SHAPES = {
  pair: ['oo'],
  square: ['oo', 'oo'],
  brick: ['ooo', 'ooo'],
  star: ['.o.', 'ooo', '.o.'],
  steps: ['oo.', 'ooo', '.oo'],
  tile: ['ooo', 'ooo', 'ooo'],
  stairs: ['oo..', 'ooo.', '.ooo', '..oo'],
  mat: ['oooo', 'oooo', 'oooo'],
  diamond: ['..o..', '.ooo.', 'ooooo', '.ooo.', '..o..'],
  cloth: ['oooo', 'oooo', 'oooo', 'oooo'],
  hourglass: ['ooooo', '.ooo.', '..o..', '.ooo.', 'ooooo'],
  crown: ['o.o.o', 'ooooo', 'ooooo', '.ooo.'],
  pond: ['.ooo.', 'ooooo', 'oo.oo', 'ooooo', '.ooo.'],
  court: ['ooooo', 'ooooo', 'ooooo', 'ooooo', 'ooooo'],
  bloom: ['..ooo..', '.ooooo.', 'ooooooo', 'ooooooo', 'ooooooo', '.ooooo.', '..ooo..'],
} as const;
type Shape = keyof typeof SHAPES;

interface Plan {
  /** One is picked per night. */
  shapes: Shape[];
  echo: Echo;
  /** Chance that a gap starts linked. */
  tangle: number;
  lights: 1 | 2;
  /** Light to spend, as a multiple of the fewest steps that could light every petal. */
  fuel: number;
  /** Steps a second. */
  pace: number;
  /** How many petals ahead the way is shown. */
  foresight: number;
}

const plan = (shapes: Shape[], echo: Echo, tangle: number, lights: 1 | 2, fuel: number, pace: number, foresight: number): Plan => ({
  shapes, echo, tangle, lights, fuel, pace, foresight,
});
const WHOLE = Infinity;

/**
 * Three ways to play, not three speeds. Beginner: every touch is one gap, and
 * the whole way ahead is shown. Advanced: every touch is mirrored, and only a
 * little of the way is shown. Expert: every touch turns around the centre, and
 * nothing is shown; some doorsteps cannot be one line at all.
 */
export const PLANS: Record<Level, Plan[]> = {
  beginner: [
    plan(['pair'], 'none', 0, 1, 9, 2.4, WHOLE),
    plan(['square'], 'none', 0, 1, 6, 2.6, WHOLE),
    plan(['brick', 'star', 'steps'], 'none', 0, 1, 5.5, 2.8, WHOLE),
    plan(['tile', 'stairs'], 'none', 0.15, 1, 4.8, 3, WHOLE),
    plan(['mat', 'diamond'], 'none', 0.25, 1, 4.4, 3.2, WHOLE),
  ],
  advanced: [
    plan(['tile', 'mat'], 'mirror', 0.35, 1, 3.6, 3, 10),
    plan(['diamond', 'crown'], 'mirror', 0.4, 1, 3.1, 3.2, 10),
    plan(['cloth', 'hourglass'], 'mirror', 0.45, 1, 2.8, 3.4, 9),
    plan(['court', 'pond'], 'mirror', 0.5, 1, 2.6, 3.6, 8),
    plan(['court', 'cloth'], 'mirror', 0.45, 2, 3, 3.4, 8),
  ],
  expert: [
    plan(['diamond', 'tile'], 'quarter', 0.4, 1, 3, 3.4, 0),
    plan(['cloth'], 'quarter', 0.45, 1, 2.9, 3.6, 0),
    plan(['court', 'hourglass'], 'half', 0.45, 1, 2.5, 3.8, 0),
    plan(['pond'], 'quarter', 0.45, 2, 3.1, 3.6, 0),
    plan(['bloom'], 'quarter', 0.5, 2, 2.6, 4, 0),
  ],
};

/** The name a round was given in the page's address. `night` came before `round`: links with it are out there, and must keep working. */
export function named(search: string): string | undefined {
  const address = new URLSearchParams(search);
  return (address.get('round') || address.get('night'))?.slice(0, 40);
}

/** A small seeded generator (mulberry32) over a hashed string (FNV-1a). */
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

/** One touch, for the reflection afterwards. */
export interface Touch {
  step: number;
  /** Steps until a light would have reached the gap; Infinity if it was not on the way. */
  ahead: number;
}

export interface Doorstep {
  field: Field;
  echo: Echo;
  echoOf: number[][];
  linked: Uint8Array;
  heads: Head[];
  /** Petals lit so far. */
  lit: Uint8Array;
  litCount: number;
  steps: number;
  /** Steps of light at the start. */
  fuel: number;
  /** Petals travelled that were lit already. */
  retraced: number;
  touches: Touch[];
  pace: number;
  foresight: number;
  /** How the doorstep began, for starting it again. */
  start: { linked: Uint8Array; heads: Head[] };
}

export type Outcome = 'going' | 'lit' | 'faded';

export const outcome = (d: Doorstep): Outcome =>
  d.litCount === d.lit.length ? 'lit' : d.steps >= d.fuel ? 'faded' : 'going';

/** What one step did, for drawing and sound. One entry per light. */
export interface Trod {
  petal: number;
  fresh: boolean;
  /** The dot whose last petal this lit, or -1. */
  bloomed: number;
  /** The light crossed a link into a neighbouring dot. */
  crossed: boolean;
}

/** Every light travels its petal and meets the next gap. */
export function step(d: Doorstep): Trod[] {
  const trod = d.heads.map((h, i) => {
    const petal = petalOf(h);
    const fresh = !d.lit[petal];
    if (fresh) {
      d.lit[petal] = 1;
      d.litCount++;
    } else {
      d.retraced++;
    }
    const base = h.dot * 4;
    const bloomed = fresh && d.lit[base] && d.lit[base + 1] && d.lit[base + 2] && d.lit[base + 3] ? h.dot : -1;
    const next = advance(d.field, d.linked, h);
    d.heads[i] = next;
    return { petal, fresh, bloomed, crossed: next.dot !== h.dot };
  });
  d.steps++;
  return trod;
}

/** Steps until any light meets one of these gaps, within its own line: 1 if it is at the end of this petal. */
function stepsUntil(d: Doorstep, gaps: number[]): number {
  let best = Infinity;
  for (const head of d.heads) {
    const path = follow(d.field, d.linked, head);
    const i = path.findIndex((h) => gaps.includes(d.field.gapAt[h.dot * 4 + ((h.side + h.spin + 4) % 4)]));
    if (i >= 0) best = Math.min(best, i + 1);
  }
  return best;
}

const flip = (d: Doorstep, gap: number) => {
  for (const g of d.echoOf[gap]) d.linked[g] ^= 1;
};

/** The player's one move: link or part a gap, and every gap that echoes it. Returns the gaps changed. */
export function weave(d: Doorstep, gap: number): number[] {
  d.touches.push({ step: d.steps, ahead: stepsUntil(d, d.echoOf[gap]) });
  flip(d, gap);
  return d.echoOf[gap];
}

/** Petals still to be lit on the way ahead, counting each once and sooner ones slightly more. */
function promise(d: Doorstep): number {
  const seen = new Set<number>();
  let value = 0;
  for (const head of d.heads) {
    follow(d.field, d.linked, head).forEach((h, i) => {
      const p = petalOf(h);
      if (d.lit[p] || seen.has(p)) return;
      seen.add(p);
      value += 1 - i * 1e-4;
    });
  }
  return value;
}

/** How many unlit petals the lights would reach if nothing changed. */
export function reach(d: Doorstep): number {
  const ahead = d.heads.flatMap((head) => follow(d.field, d.linked, head).map(petalOf));
  return new Set(ahead.filter((p) => !d.lit[p])).size;
}

/**
 * The touch that puts the most unlit petals on the way ahead, or -1 if none
 * beats leaving things alone. It looks one touch ahead and no further: enough to
 * play the title screen, and to prove that every doorstep can be done.
 */
export function suggest(d: Doorstep): number {
  let best = promise(d) + 0.5;
  let gap = -1;
  d.echoOf.forEach((group, g) => {
    if (g !== Math.min(...group)) return;
    flip(d, g);
    const value = promise(d);
    flip(d, g);
    if (value > best) {
      best = value;
      gap = g;
    }
  });
  return gap;
}

const copyHeads = (heads: Head[]): Head[] => heads.map((h) => ({ ...h }));

/** The same doorstep from the beginning. `keepWeave` leaves the links as the player made them. */
export function again(d: Doorstep, keepWeave = false): Doorstep {
  return {
    ...d,
    linked: Uint8Array.from(keepWeave ? d.linked : d.start.linked),
    heads: copyHeads(d.start.heads),
    lit: new Uint8Array(d.lit.length),
    litCount: 0,
    steps: 0,
    retraced: 0,
    touches: [],
  };
}

/** Plays a copy with one suggested touch every `rest` steps. */
export function rehearse(d: Doorstep, rest: number): Doorstep {
  const run = again(d);
  while (outcome(run) === 'going') {
    if (run.steps % rest === rest - 1) {
      const g = suggest(run);
      if (g >= 0) weave(run, g);
    }
    step(run);
  }
  return run;
}

/** A calm player's rhythm: one touch every six steps (about two seconds). */
export const CALM = 6;

/** Doorstep `index` (0 to 4) of a night. */
export function doorstep(level: Level, night: string, index: number): Doorstep {
  const p = PLANS[level][index];
  const random = seeded(`${night}/${level}/${index}`);
  const pick = (n: number) => Math.floor(random() * n);
  const field = fieldFrom([...SHAPES[p.shapes[pick(p.shapes.length)]]]);
  const echoOf = echoes(field, p.echo);
  const petals = field.dots.length * 4;

  // Draw weaves until one asks something of the player (the light's own line
  // covers under half the petals) and a calm player can finish it with light to
  // spare. A plan that keeps failing is a mistake in PLANS, so it stops loudly
  // instead of handing out a doorstep nobody has proved.
  for (let tries = 0; tries < 60; tries++) {
    const linked = new Uint8Array(field.gaps.length);
    echoOf.forEach((group, g) => {
      if (g === Math.min(...group) && random() < p.tangle) for (const j of group) linked[j] = 1;
    });
    const heads: Head[] = [{ dot: pick(field.dots.length), side: pick(4) as Side, spin: 1 }];
    if (p.lights === 2) {
      let dot = pick(field.dots.length - 1);
      if (dot >= heads[0].dot) dot++;
      heads.push({ dot, side: pick(4) as Side, spin: -1 });
    }
    const d: Doorstep = {
      field,
      echo: p.echo,
      echoOf,
      linked,
      heads,
      lit: new Uint8Array(petals),
      litCount: 0,
      steps: 0,
      fuel: Math.ceil((petals / p.lights) * p.fuel),
      retraced: 0,
      touches: [],
      pace: p.pace,
      foresight: p.foresight,
      start: { linked: Uint8Array.from(linked), heads: copyHeads(heads) },
    };
    if (promise(d) > petals * 0.5) continue;
    const calm = rehearse(d, CALM);
    if (outcome(calm) === 'lit' && calm.steps <= d.fuel * 0.85) return d;
  }
  throw new Error(`No doorstep could be proved: ${level} ${index}, night "${night}"`);
}
