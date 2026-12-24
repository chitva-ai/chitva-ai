/**
 * The games of the playground. One entry here is all the site needs to know about a game:
 * the hub at /play shows it, its discovery suggests it, and the command palette finds it.
 *
 * A game also brings its own folder, src/games/<id>/, with a Preview.astro (the picture in
 * its window), and its own page, src/pages/play/<id>.astro. How to make one: README.md here.
 */

/** What a visitor may be in the mood for. discover.ts knows the words people use for each. */
export type Mood = 'challenge' | 'expert' | 'calm' | 'maths' | 'music' | 'art' | 'learn' | 'quick' | 'easy' | 'nature' | 'culture';

/** One way into a game, such as a level. Moods lead here, not only to a game. */
export interface Way {
  /** The id of its button on the game's title screen, so /play/<game>#<id> points at it. */
  id: string;
  /** What the button that leads here says. */
  play: string;
  /**
   * What it is good for, the best first, each with the reason a visitor is given.
   * A mood without an honest reason does not belong here.
   */
  good: [Mood, string][];
}

export interface Game {
  /** The folder in src/games/ and the page: /play/<id>. */
  id: string;
  name: string;
  /** `draft`: the page works for people who have the address, and nothing links to it yet. */
  status: 'live' | 'draft';
  /** One line that makes someone curious. */
  hook: string;
  /** What makes it interesting to play. */
  about: string;
  /** What it calls on: a few words each, three at most. Never a promise to improve anything. */
  explores: string[];
  /** About how long it asks for. */
  time: string;
  /** The one small rule it grew from, to follow "In <name>, ". */
  rule: string;
  /** Extra words that find it, in the hub and in the command palette. */
  keywords: string;
  /** `?round=any-name` gives everyone the same round, so a name is something to share. */
  rounds: boolean;
  ways: Way[];
}

export const GAMES: Game[] = [
  {
    id: 'dawnline',
    name: 'Dawnline',
    status: 'live',
    hook: 'A light is already on its way. Shape the line before it gets there.',
    about: 'Every touch changes where the line leads next.',
    explores: ['Planning ahead', 'Spatial imagination'],
    time: 'About 3 minutes a round',
    rule: 'two lines meet between the dots, and either cross or turn back',
    keywords: 'game brain kolam puzzle line dots light',
    rounds: true,
    ways: [
      {
        id: 'beginner',
        play: 'Play Dawnline, Beginner',
        good: [
          ['quick', 'Five small patterns in about three minutes.'],
          ['easy', 'One gap at a time, and you see the whole way ahead.'],
          ['calm', 'A quiet line before sunrise. Pause it, and you can weave unhurried.'],
          ['culture', 'Inspired by kolam, the patterns drawn at doorsteps at daybreak across South India.'],
        ],
      },
      {
        id: 'advanced',
        play: 'Play Dawnline, Advanced',
        good: [
          ['challenge', 'Every touch is mirrored, so each move does two things at once.'],
          ['maths', 'Symmetry you can feel: what you do on the left also happens on the right.'],
        ],
      },
      {
        id: 'expert',
        play: 'Play Dawnline, Expert',
        good: [
          ['expert', 'Every touch turns around the centre, and nothing shows the way. Can you hold it all in mind?'],
          ['challenge', 'Every touch turns around the centre, and nothing shows the way.'],
        ],
      },
    ],
  },
  {
    id: 'wheelsong',
    name: 'Wheelsong',
    status: 'live',
    hook: 'One wheel turns once, one four times the other way. Why five petals?',
    about: 'Every flower is a small sum, and also a chord.',
    explores: ['Number sense', 'Symmetry', 'Listening'],
    time: 'A few minutes, or as long as you like',
    rule: 'one wheel rides on the rim of another',
    keywords: 'game mathematics maths flower music puzzle wheels circles fourier',
    rounds: true,
    ways: [
      {
        id: 'lesson',
        play: 'See Wheelsong’s trick',
        good: [
          ['learn', 'In twenty seconds you will see how two whole numbers draw a flower.'],
          ['quick', 'The trick takes twenty seconds. Stay for a few skies if you like it.'],
          ['maths', 'In twenty seconds you will see how two whole numbers draw a flower.'],
        ],
      },
      {
        id: 'beginner',
        play: 'Play Wheelsong, Beginner',
        good: [
          ['maths', 'Count the steps between two beads, then count the petals. No formulas, just a pattern to notice.'],
          ['easy', 'If you can count to ten, you can play. A hint follows every try.'],
          ['learn', 'Subtraction draws the petals here. See if you can catch it happening.'],
        ],
      },
      {
        id: 'free',
        play: 'Play Wheelsong freely',
        good: [
          ['calm', 'No stars to reach and nothing to lose. Just wheels, light and sound.'],
          ['music', 'The faster a wheel turns, the higher it sings. Find a chord, and see its shape.'],
          ['art', 'Change one wheel and the whole flower changes. Draw one you like.'],
          ['nature', 'Twelve wonders are hidden here, from the flower Venus draws to a sunflower’s numbers.'],
        ],
      },
      {
        id: 'advanced',
        play: 'Play Wheelsong, Advanced',
        good: [
          ['challenge', 'More wheels, two beads on one thread, and dark moons to miss.'],
          ['maths', 'When does a sky look the same again? The answer sets every wheel.'],
        ],
      },
      {
        id: 'expert',
        play: 'Play Wheelsong, Expert',
        good: [
          ['expert', 'Picture the flower first. You only see it once you let the light draw.'],
          ['challenge', 'Picture the flower first. You only see it once you let the light draw.'],
        ],
      },
    ],
  },
  {
    id: 'pinechime',
    name: 'Pinechime',
    status: 'live',
    hook: 'Snowflakes call the bells of a pine, but only the upper branches are in the light. Which bells do you need there?',
    about: 'You will feel how computers keep things within reach, long before anyone names it.',
    explores: ['Weighing now against later', 'Noticing patterns'],
    time: 'About a minute and a half a round',
    rule: 'lifting a bell lets it change places with the one it hangs from',
    keywords: 'game brain puzzle bells pine tree snow snowman snowflake winter christmas mountains lantern computers computing science engineering algorithms data search memory',
    rounds: true,
    ways: [
      {
        id: 'beginner',
        play: 'Play Pinechime, Beginner',
        good: [
          ['learn', 'You will use an idea that every computer uses to find things. Its name can wait.'],
          ['easy', 'It starts with three bells, and the first verse waits until you are ready.'],
          ['quick', 'One tune, about a minute and a half, and a snowman at the end.'],
        ],
      },
      {
        id: 'advanced',
        play: 'Play Pinechime, Advanced',
        good: [
          ['challenge', 'More bells than the lantern can light. Look ahead, and decide who can wait.'],
          ['learn', 'What is worth keeping close, and for how long? Computers ask this all day.'],
        ],
      },
      {
        id: 'expert',
        play: 'Play Pinechime, Expert',
        good: [
          ['expert', 'Clouds hide each flake until late. Hear the pattern, and be ready for what you can’t see yet.'],
          ['challenge', 'Clouds hide each flake until late. Hear the pattern, and be ready.'],
        ],
      },
      {
        id: 'free',
        play: 'Listen to the snow in Pinechime',
        good: [
          ['calm', 'Nothing melts and every flake waits for you. Let the bells ring, or let the pine tend itself.'],
          ['music', 'Every bell is a note, and no lift can break the scale. Hang them as you like.'],
        ],
      },
    ],
  },
];

/** The games visitors can find. */
export const LIVE = GAMES.filter((g) => g.status === 'live');

/** How the hub shows them until someone asks for something: the newest first, then the others as listed. */
export const SHOWN = [...LIVE.slice(-1), ...LIVE.slice(0, -1)];
