/** Everything Dawnline says while it is played, and the reflection after a night. Pure. */
import type { Doorstep, Level } from './night.ts';

/** One line under each doorstep: an invitation to try something, never a solution. */
export const HINTS: Record<Level, string[]> = {
  beginner: [
    'Tap between the two dots.',
    'Light every petal. Is one more link always better?',
    'The bright line is where the light will go.',
    'Look for places where the bright line meets a quiet one.',
    'Steer the light, or shape the line. Your choice.',
  ],
  advanced: [
    'Your hand has a reflection now.',
    'The way ahead fades sooner. Trust the shape.',
    'What you do on the left also happens on the right.',
    'Gaps on the centre line have no reflection.',
    'Two lights. Does it still need to be one line?',
  ],
  expert: [
    'Every touch turns around the centre.',
    'One line may not be possible here. What else works?',
    'A half turn this time.',
    'Two lights, and a hole in the middle.',
    'The whole courtyard.',
  ],
};

/** The first hint for someone who started from the keyboard. */
export const KEYS_HINT = 'Arrow keys choose a gap. Space weaves it.';

export interface Night {
  level: Level;
  done: Doorstep[];
  /** Times a light was relit. */
  relit: number;
}

export interface Tally {
  petals: number;
  retraced: number;
  touches: number;
  /** Touches made three or more petals before the light got there. */
  early: number;
  unbroken: number;
}

export function tally(night: Night): Tally {
  const touches = night.done.flatMap((d) => d.touches);
  return {
    petals: night.done.reduce((n, d) => n + d.lit.length, 0),
    retraced: night.done.reduce((n, d) => n + d.retraced, 0),
    touches: touches.length,
    early: touches.filter((t) => t.ahead > 2).length,
    unbroken: night.done.filter((d) => d.retraced === 0).length,
  };
}

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export interface Reflection {
  /** What the player did, from their own touches. */
  noticed: string;
  /** The idea behind it. */
  idea: string;
  /** One thing to try differently. */
  next: string;
}

const IDEAS: Record<Level, string> = {
  beginner:
    'Wherever two different lines meet, one touch always joins them. Where a line meets itself, a touch may split it, which is why closing a ring of four dots makes two lines instead of one.',
  advanced:
    'A mirrored touch does two things at once, and they can cancel out: one side joins two lines, the other splits them again. You were weighing a pair of effects, not a single move.',
  expert:
    'Symmetry closes some doors. The second doorstep can be woven in 64 ways, and not one of them is a single line, so it can only be done by changing the weave while the light is moving.',
};

const NEXT: Record<Level, { steer: string; shape: string }> = {
  beginner: {
    steer: 'Next time, leave the light alone for a moment and touch a gap far ahead of it, where the bright line runs beside a quiet one.',
    shape: 'Next time, try for an unbroken doorstep: join everything within the first few petals, then take your hand away and listen.',
  },
  advanced: {
    steer: 'Next time, start from the centre line. Those gaps have no reflection, so each does exactly one thing.',
    shape: 'Next time, on the last doorstep, try giving each light a line of its own instead of making one line for both.',
  },
  expert: {
    steer: 'Next time, follow one line with your eyes all the way round before you touch anything, and count the petals it misses.',
    shape: 'Next time, let a light finish a whole line before you change it. The best moment to reweave is when nothing is left to lose.',
  },
};

export function reflect(night: Night): Reflection {
  const t = tally(night);
  const shaping = t.touches > 0 && t.early / t.touches >= 0.5;
  const noticed = shaping
    ? `You shaped the line ahead of the light: ${t.early} of your ${plural(t.touches, 'touch', 'touches')} came three or more petals early.`
    : `You steered close to the light: ${t.touches - t.early} of your ${plural(t.touches, 'touch', 'touches')} came just before it arrived.`;
  return { noticed, idea: IDEAS[night.level], next: NEXT[night.level][shaping ? 'shape' : 'steer'] };
}

/** What to say when a doorstep is done. */
export const praise = (d: Doorstep): string =>
  d.retraced === 0 ? 'Unbroken. Not one petal retraced.' : `Every petal lit, ${d.retraced} retraced.`;
