/** Everything Wheelsong says: hints while playing, and what a flower turned out to be. Pure. */
import type { Level, Sky } from './skies.ts';
import { divisor, petals, type Wheel } from './wheels.ts';

/** The wheels have names, so that they can be told apart without colour. */
export const NAMES = ['Marigold', 'Lotus', 'Peacock', 'Iris'];

/** One line under each sky: an invitation, never an explanation. */
export const HINTS: Record<Level, string[]> = {
  beginner: [
    'Slide the pink bead, Lotus, until the light touches every star.',
    'How many stars this time? That many petals.',
    'Now the bead also moves up and down.',
    'Some stars are far out, some close in. Size reaches them.',
    'Now both wheels can change size.',
  ],
  advanced: [
    'Touch every star, but miss the dark moons.',
    'A third wheel rides on the second.',
    'Turn the sky in your mind. When does it look the same again?',
    'Two beads share a thread.',
    'Three wheels, all yours.',
  ],
  expert: [
    'Set the wheels first. The light draws when you say so.',
    'Every drawing tells you something. What did it get right?',
    'A shared thread, and no second look.',
    'The faint rings measure how far out a star is.',
    'Four wheels. The whole sky.',
  ],
};

/** For someone who has tried for a while: where to look, still not the answer. */
export const CLUES: Record<Exclude<Level, 'beginner'>, string> = {
  advanced: 'How many times does the sky repeat? Try beads that are all that many steps apart.',
  expert: 'The furthest stars are as far out as all the wheels put together. Count the rings.',
};

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export const describe = (w: Wheel) =>
  `${w.turns ? `${plural(Math.abs(w.turns), 'turn')} ${w.turns > 0 ? 'right' : 'left'}` : 'not turning'}, size ${w.size}`;

/** Beginner, while a bead moves: the rule of the whole game, there to be noticed. */
export function counted(wheels: Wheel[]): string {
  const n = petals(wheels);
  const steps = Math.abs(wheels[0].turns - wheels[1].turns);
  return `${steps === n ? `${plural(steps, 'step')} apart: ` : ''}${plural(n, 'petal')}.`;
}

/** Beginner, after a try: what is right already, and the one thing to change next. */
export function coach(s: Sky): string {
  const [got, want] = [petals(s.beads), petals(s.answer)];
  if (got !== want) return `${plural(got, 'petal')}. These stars need ${want}.`;
  const right = `${want} petals is right.`;
  if (s.tries < 3) return `${right} Now try ${s.beads.some((b) => b.grows) ? 'another size, or ' : ''}the other side.`;
  const i = s.beads.findIndex((b, j) => b.turns !== s.answer[j].turns || b.size !== s.answer[j].size);
  if (i < 0) return right;
  const [b, a] = [s.beads[i], s.answer[i]];
  return b.turns !== a.turns
    ? `${right} Slide ${NAMES[i]} to ${plural(Math.abs(a.turns), 'turn')} on the ${a.turns > 0 ? 'right' : 'left'}.`
    : `${right} Make ${NAMES[i]} ${a.size > b.size ? 'bigger' : 'smaller'}.`;
}

/** "See how it works": where the second bead goes, and what is said meanwhile. */
export const LESSON: [turns: number, size: number, text: string][] = [
  [-2, 3, 'One wheel rides on another. Together they draw a flower.'],
  [-2, 3, 'Count the steps between the beads: 3. Now count the petals.'],
  [-3, 3, '4 steps, 4 petals.'],
  [-5, 3, '6 steps, 6 petals.'],
  [-5, 1, 'Lower makes a wheel smaller. Higher makes it bigger.'],
  [-4, 3, 'That is all you need. Now touch some stars.'],
];

export function praise(s: Sky): string {
  const n = petals(s.beads);
  const how = s.tries <= 1 && !s.nudges ? 'First try!' : `${plural(s.tries, 'try', 'tries')}${s.nudges ? ` and ${plural(s.nudges, 'nudge')}` : ''}.`;
  return `${s.level === 'beginner' ? `${counted(s.beads)} ` : n > 1 ? `${n} petals. ` : ''}${how}`;
}

export interface Wonder {
  id: string;
  name: string;
  /** Where to look for it. */
  clue: string;
  fact: string;
  seen(wheels: Wheel[]): boolean;
}

/** Two wheels whose rims move equally fast: the light stops dead at every point. */
const stops = (w: Wheel[]) => w.length === 2 && Math.abs(w[0].turns) * w[0].size === Math.abs(w[1].turns) * w[1].size;
/** Two wheels, the second turning `ratio` times as fast, in either order. */
const pair = (w: Wheel[], ratio: number) =>
  w.length === 2 && w.some((a, i) => a.turns !== 0 && w[1 - i].turns === a.turns * ratio);
const speeds = (w: Wheel[]) => w.map((x) => Math.abs(x.turns)).sort((a, b) => a - b).join();

/** Things worth stumbling on, the rarest first. A flower shows the first that fits. */
export const WONDERS: Wonder[] = [
  {
    id: 'line', name: 'The straight line', clue: 'Two equal wheels, turning against each other.',
    fact: 'Two turning circles, and not a curve in sight. Nasir al-Din al-Tusi, an astronomer in 13th-century Persia, found that circles can make a straight line.',
    seen: (w) => pair(w, -1) && w[0].size === w[1].size,
  },
  {
    id: 'heart', name: 'The heart', clue: 'One wheel twice as fast, and half the size.',
    fact: 'A cardioid. The same heart sits in the middle of the Mandelbrot set, the most famous shape computers ever helped us see.',
    seen: (w) => pair(w, 2) && stops(w),
  },
  {
    id: 'cup', name: 'Light in a cup', clue: 'One wheel three times as fast, and a third of the size.',
    fact: 'A nephroid. Look into a cup of tea in low sunlight: the bright curve inside it is half of this one.',
    seen: (w) => pair(w, 3) && stops(w),
  },
  {
    id: 'ladder', name: 'The sliding ladder', clue: 'Three times as fast the other way, and a third of the size.',
    fact: 'An astroid. Let a ladder slide down a wall, and all its positions together trace one of these four sides.',
    seen: (w) => pair(w, -3) && stops(w),
  },
  {
    id: 'chord', name: 'A major chord', clue: 'Three wheels at 4, 5 and 6 turns, any way round.',
    fact: 'Speeds of 4, 5 and 6 are also a sound: a major chord, the brightest in music. Harmony is small whole numbers, turning together.',
    seen: (w) => speeds(w) === '4,5,6',
  },
  {
    id: 'sunflower', name: 'The sunflower’s numbers', clue: 'Three wheels, where the two slower speeds add up to the fastest: 2 and 3, or 3 and 5.',
    fact: 'Each number is the two before it, added: 2, 3, 5, 8. Count the spirals on a sunflower or a pine cone and you will usually meet them.',
    seen: (w) => /^(2,3,5|3,5,8)$/.test(speeds(w)),
  },
  {
    id: 'same', name: 'Same flower, sooner', clue: 'Two wheels whose turns can both be halved.',
    fact: 'All these turns share a divisor, so the light draws the whole flower more than once. It is a fraction that was not in its lowest terms.',
    seen: (w) => w.length > 1 && w.every((x) => x.turns) && w.reduce((n, x) => divisor(n, x.turns), 0) > 1,
  },
  {
    id: 'stop', name: 'The dead stop', clue: 'Two wheels: turns times size comes out the same for both.',
    fact: 'At every sharp point the light stands still for an instant. The two rims move equally fast, and there they cancel. Calculus is the study of moments like this.',
    seen: (w) => stops(w) && w[0].turns !== w[1].turns,
  },
  {
    id: 'rose', name: 'The rose', clue: 'Two wheels of the same size.',
    fact: 'Equal wheels cancel completely once in every petal, so each petal passes through the very centre. Guido Grandi named these curves roses 300 years ago.',
    seen: (w) => w.length === 2 && w[0].size === w[1].size && petals(w) > 1,
  },
  {
    id: 'venus', name: 'The flower of Venus', clue: 'Two wheels, five petals.',
    fact: 'Venus goes round the Sun 13 times in almost exactly 8 of our years. 13 minus 8 is 5, so, seen from Earth, Venus draws a flower with five petals.',
    seen: (w) => w.length === 2 && petals(w) === 5,
  },
  {
    id: 'snow', name: 'Six, like snow', clue: 'Any wheels, six petals.',
    fact: 'Water molecules in ice join into rings of six. That is why a snowflake looks the same after every sixth of a turn, like this flower.',
    seen: (w) => petals(w) === 6,
  },
  {
    id: 'any', name: 'Every shape there is', clue: 'Four wheels at once.',
    fact: 'Four wheels already draw something hard to imagine. With enough of them you can draw any closed line: a leaf, a face, your signature. Joseph Fourier’s idea, and part of how phones store music and photos.',
    seen: (w) => w.length > 3,
  },
];

export const wonderOf = (wheels: Wheel[]) => WONDERS.find((w) => w.seen(wheels));

const SHARE: Record<number, string> = { 2: 'half', 3: 'a third', 4: 'a quarter', 5: 'a fifth', 6: 'a sixth', 7: 'a seventh', 8: 'an eighth' };

/** What made this flower: the pattern the player has been using, said once. */
export function about(wheels: Wheel[]): string {
  const n = petals(wheels);
  const common = wheels.reduce((d, w) => divisor(d, w.turns), 0);
  if (wheels.length > 2 && common > 1) return `All these turns can be divided by ${common}, so the light draws the flower ${common} times over in one loop.`;
  if (wheels.length === 2) {
    const [a, b] = wheels.map((w) => w.turns);
    const steps = Math.abs(a - b);
    if (steps !== n) return `The beads are ${steps} steps apart, but both turns can be divided by ${steps / n}: ${n > 1 ? `${n} petals` : 'one petal'}.`;
    const [p, q] = [Math.abs(a), Math.abs(b)].sort((x, y) => y - x);
    return a * b < 0
      ? `${p} turns one way and ${q} the other: ${p} + ${q} = ${n}. That is how many steps lie between the beads, and how many petals there are.`
      : `${p} turns and ${q}, both the same way: ${p} − ${q} = ${n}. That is how many steps lie between the beads, and how many petals there are.`;
  }
  return n > 1
    ? `Every bead is ${n} steps from the next, or a multiple of ${n}. So after ${SHARE[n] ?? `1/${n}`} of a turn, everything lines up again.`
    : 'These beads share no common step, so the flower never repeats itself on the way round.';
}

/** The idea behind a level, for the end of a night. */
export const IDEAS: Record<Level, string> = {
  beginner:
    'Subtraction was drawing the petals: 6 steps between the beads, 6 petals. There is one twist to find when you play freely. If both turns can be divided by the same number, the petals are divided too: 2 one way and 4 the other are 6 steps apart, but draw only 3.',
  advanced:
    'You were looking for symmetry. A sky that repeats five times needs beads that are five steps apart, or ten. Mathematicians say the turns are equal modulo 5: the same arithmetic as the hours on a clock.',
  expert:
    'You were working backwards, from a shape to the wheels that made it. Joseph Fourier showed in the 1800s how to do this for almost any curve. Medical scanners, music files and photos on a phone all rely on it.',
};

export interface Night {
  level: Level;
  done: Sky[];
}

export function tally({ done }: Night) {
  return {
    tries: done.reduce((n, s) => n + s.tries, 0),
    first: done.filter((s) => s.tries <= 1 && !s.nudges).length,
    nudges: done.reduce((n, s) => n + s.nudges, 0),
  };
}
