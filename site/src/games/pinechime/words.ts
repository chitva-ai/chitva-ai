/** Everything Pinechime says: the first lesson, a line for each verse, and what it was all about afterwards. Pure. */
import { trial, type Level, type Song } from './song.ts';

/** The first lesson, one thing at a time. `right`: the first call goes to the right. */
export const lesson = (right: boolean): [call: string, dark: string, lift: string] => {
  const [side, back, note] = right ? ['right', 'left', 'higher'] : ['left', 'right', 'lower'];
  return [
    `A snowflake calls a bell. The call starts at the top, and goes ${side} to a ${note} note.`,
    `The next goes ${side}, then ${back}, and out of the lantern light. In the dark a bell stays silent.`,
    'Tap the dark bell to lift it one branch.',
  ];
};
export const RANG = 'It rings, and the snowman grows.';
export const WAITING = 'One bell rises, another sinks. Who needs the light now?';
/** After lifts that went back and forth. */
export const MIDDLE = 'What if you lift the one in the middle, all the way up?';
export const EVENLY = 'Every bell hangs in the light! Three more snowballs.';
/** Once the player has the knack of hanging the pine evenly. From then on there is a button for double speed. */
export const TRICK = 'Hung evenly, every bell is near. That is the trick! Tap 2× or press S for double speed.';
export const TOP = 'This one is at the top already.';
export const PAUSED = 'Paused. You can still lift bells while you think.';

/** One line for each verse: an invitation, never an explanation. */
export const HINTS: Record<Level, string[]> = {
  beginner: [
    'Which bell hangs in the dark? Lift it, and it can ring.',
    'Now the snow falls in time. A silent bell melts the snowman a little.',
    'What if you hang them evenly, as many on the left as on the right?',
    'Still too low? Try lifting the bell above it first.',
    'Seven bells, three bright branches. Is there room for all of them?',
  ],
  advanced: [
    'Look up: the snow shows who is needed next.',
    'Two flakes at once need two bells in the light.',
    'More bells than the light has room for. Who can wait?',
    'Lift the bell above first, and a long line folds up.',
    'The lantern burns low. Keep only what you need.',
  ],
  expert: [
    'Low clouds. You see each flake late, but the tune comes round again.',
    'Listen for what comes back, and be ready.',
    'The lantern burns low.',
    'One bar, the same again, something new, and the first once more.',
    'The last verse. Bring them home.',
  ],
};

/** What the snowman has just got. In the order of BUILD in song.ts. */
export const GOT = ['The snowman has a belly now.', 'Arms!', 'A scarf!', 'A hat! What a snowman.'];
export const FREE = 'Nothing melts here, and every flake waits for you.';
export const TENDED = 'Whatever is called comes to the top. That is all this pine knows.';

export const describe = (s: Song, bell: number, nth: number, deep: number) =>
  `Bell ${nth + 1}, branch ${deep}, ${deep > s.light ? 'in the dark' : 'in the light'}${bell === s.tree.root ? ', at the top' : ''}`;

const NUMBERED = {
  melted: 'The snowman melted in verse #. Hang the bells evenly first. Then lift the one that is called.',
  meltedexpert: 'The snowman melted in verse #. The first bar comes back twice more. Get its bells ready while you can.',
  all: 'Every note rang!',
  fresh: 'Can you build one without a fresh start?',
  best: 'Your largest so far! It was #.',
  less: 'Your largest has #.',
  /** The same song, played by two habits. A reason to try the other one. */
  habits:
    '# who lifts only the bell that is called, once a second, rings # of these # notes. ' +
    'Someone who first lifts the bell above it, when both lean the same way, rings #. You rang #.',
};

/**
 * Each line with its name. The page holds them, so that the script need not: `line` in game.ts finds them there, and `fill`
 * puts the numbers in, each in the place of a #.
 */
export const lines = (): [name: string, text: string][] => [
  ...Object.entries({ rang: RANG, waiting: WAITING, middle: MIDDLE, evenly: EVENLY, trick: TRICK, paused: PAUSED, free: FREE, tended: TENDED, top: TOP, ...NUMBERED }),
  ...Object.entries({ right: lesson(true), left: lesson(false), ...HINTS }).flatMap(([name, all]) => all.map((text, i): [string, string] => [name + i, text])),
  ...GOT.map((text, i): [string, string] => [`got${i + 1}`, text]),
];
export type Line = (name: string, ...numbers: unknown[]) => string;
export const fill = (text: string, numbers: unknown[]) => text.replace(/#/g, () => String(numbers.shift()));

export const melted = (s: Song, line: Line) => line(s.level === 'expert' ? 'meltedexpert' : 'melted', s.verse + 1);

/** One line under the figures at the end, when there is something to say. `best` is the player's largest snowman at this level, before this one. */
export const remark = (s: Song, best: number | undefined, whole: boolean, line: Line): string =>
  [s.rang === s.drops.length && line('all'), !whole ? line('fresh') : best !== undefined && line(s.snow > best ? 'best' : 'less', best)].filter(Boolean).join(' ');

export const habits = (s: Song, level: Level, pace: number, line: Line) =>
  line('habits', pace > 1 ? 'At double speed, someone' : 'Someone', trial(level, s.name, 'called', pace), s.drops.length, trial(level, s.name, 'above', pace), s.rang);

/** What the player was really doing, once they have felt it. */
export const IDEAS: Record<Level, string[]> = {
  beginner: [
    'You were shaping a search tree. Every call starts at the top bell and goes left for a lower note, right for a higher one, so each step rules out everything on the other side.',
    'Hang the bells evenly, and three branches hold seven of them. That is a balanced tree. One that is 34 branches deep has room for everyone alive. That is how a computer can find one record among billions in a moment.',
    'Did you notice that no lift could ever break the scale? The bells rose and sank, but from left to right they never changed places. Engineers look for a promise like that, one that survives every change, and build on it.',
  ],
  advanced: [
    'The light had no room for every bell, so there was no best way to hang them, only a best way for now.',
    'Computers live with this all day. A processor has a little fast memory close by, called a cache, and far more to keep than fits in it. What is needed soon should be near, and something else has to wait further away.',
    'Lifting a bell straight up leaves a long line hanging behind it. Lifting the bell above it first folds that line up. In 1985 Daniel Sleator and Robert Tarjan built a tree on this one habit: the splay tree.',
  ],
  expert: [
    'You made ready for notes you could not see yet, because you had noticed a pattern. A processor does the same: it guesses which way a program will turn, and starts on the work before it knows.',
    'And without a pattern? The splay tree has no idea of what comes next. It lifts whatever is asked for to the top, always the one above first when both lean the same way. Its inventors conjectured in 1985 that not even someone who knows the whole tune can beat it by more than some fixed factor. Decades later, that was still unproved.',
    'You can watch their tree at work: choose “Just listen to the snow”, and let it tend itself.',
  ],
};
