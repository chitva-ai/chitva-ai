/**
 * From "something calm, I only have five minutes" to a way into a game.
 *
 * A list of words, not a model: it runs in the visitor's browser, sends nothing, and can
 * always say why. Every suggestion is a line someone wrote for that mood in registry.ts.
 * When no word is known it says so with an empty list, and the hub answers honestly.
 */
import type { Game, Mood, Way } from './registry.ts';

/** What it takes to be found. */
export type Known = Pick<Game, 'id' | 'name' | 'hook' | 'explores' | 'keywords' | 'ways'>;

export interface Suggestion {
  /** <game>#<way>, which is also its address under /play/. */
  id: string;
  game: Known;
  way: Way;
  why: string;
}

/** The beginnings of words that mean each mood. `=` marks a whole word. */
const WORDS: Record<Mood, string> = {
  expert: 'expert hardest toughest impossible master',
  challenge: 'challeng hard= harder difficult tough tricky think thought puzzl brain logic strateg focus concentrat mind= solve test= stretch',
  calm: 'calm relax chill quiet peace gentl sooth unwind tired rest= resting stress anxious worried sad= lonely slow sleep breath meditat mindful zen',
  maths: 'math number geometr symmetr count= counting pattern algebra shape',
  music: 'music sound song sing= singing listen chord harmon melod rhythm tune= tunes note= notes hear=',
  art: 'art= arts artist draw paint beaut colour color creat make= making design pretty visual imagin express',
  learn: 'learn curious curiosity know= teach understand discover interesting explain why= how= idea insight lesson educat',
  quick: 'quick short fast= minute min= mins break= moment coffee seconds',
  easy: 'easy easier simple beginner start= starting first= basic kid= kids child',
  nature: 'natur star= stars space planet venus sky= skies night plant sunflower snow flower',
  culture: 'cultur tradition india history folk craft morning sunrise',
};
const SURPRISE = 'surpris unexpected random any= anything whatever bored boring fun= new= different= dunno';
/** Words that ask for a game without saying which. */
const FILLER = 'want play game some like please with that this feel give show what have find best good nice would really very the= and= for= you= can= got= has= see= try= let= out= all= one= are=';
const NOT = 'no= not= without less= nothing never hate avoid dont= isnt= cant= too=';
/** Where a "not" stops counting. */
const TURN = 'but= just= only= instead= rather=';
/** Said with other words, but meaning one of the above. */
const PHRASES: [RegExp, string][] = [
  [/\b(anything|everything) but\b/g, 'not'],
  [/\b(dont know|not sure|no idea)\b/g, 'dunno'],
];
/** Not wanting one of these is wanting the other. */
const OPPOSITE: Partial<Record<Mood, Mood>> = { challenge: 'easy', expert: 'easy', easy: 'challenge' };

const matcher = (words: string) => new RegExp(`^(?:${words.replaceAll('=', '$').replaceAll(' ', '|')})`);
const MOODS = Object.entries(WORDS).map(([mood, words]) => [mood as Mood, matcher(words)] as const);
const [surprise, filler, not, turn] = [SURPRISE, FILLER, NOT, TURN].map(matcher);

export interface Wish {
  /** Wanted, in the order it was said. */
  yes: Mood[];
  no: Mood[];
  /** Open to anything. */
  open: boolean;
  words: string[];
}

export function understand(said: string): Wish {
  const wish: Wish = { yes: [], no: [], open: false, words: [] };
  const add = (list: Mood[], mood: Mood) => list.includes(mood) || list.push(mood);
  const plain = PHRASES.reduce((s, [from, to]) => s.replace(from, to), said.toLowerCase().replace(/[’']/g, ''));
  let refusing = 0; // how many more words a "not" reaches
  for (const word of plain.match(/[\p{L}\d]+|[,.;:!?]/gu) ?? []) {
    if (turn.test(word) || !/[\p{L}\d]/u.test(word)) refusing = 0;
    else if (not.test(word)) refusing = 4;
    if (refusing) refusing--;
    else if (word.length > 2 && !filler.test(word) && !surprise.test(word)) wish.words.push(word);
    for (const [mood, words] of MOODS) {
      if (!words.test(word)) continue;
      const other = OPPOSITE[mood];
      add(refusing ? wish.no : wish.yes, mood);
      if (refusing && other) add(wish.yes, other);
    }
    if (surprise.test(word)) wish.open = true;
  }
  wish.yes = wish.yes.filter((m) => !wish.no.includes(m));
  wish.open ||= !!said.trim() && !wish.yes.length && !wish.no.length && !wish.words.length;
  return wish;
}

/** A game's own name, and the words that describe it: "wheelsong", "spatial", "dots". */
const calls = (game: Known, words: string[]) => {
  const own = [game.name, game.keywords, ...game.explores].join(' ').toLowerCase().split(' ');
  return words.some((w) => own.some((o) => o.startsWith(w)));
};

/**
 * Ways in, the best first; the ones already tried come last. Empty when nothing here fits
 * what was said. `random` only matters when any game will do.
 */
export function suggest(said: string, games: Known[], tried: string[] = [], random = Math.random): Suggestion[] {
  const { yes, no, open, words } = understand(said);
  const any = !yes.length && (open || no.length > 0);
  return games
    .flatMap((game) => {
      const called = calls(game, words);
      return game.ways.map((way) => {
        const [first] = way.good;
        let [score, best, why] = [called ? 2 : 0, 0, called ? game.hook : first[1]];
        // Any game will do, but nobody asked to be thrown in at the deep end.
        if (any && !called) score = 2 + random() - (first[0] === 'expert' || first[0] === 'challenge' ? 1 : 0);
        way.good.forEach(([mood, reason], place) => {
          if (no.includes(mood)) score -= 9;
          const asked = yes.indexOf(mood);
          if (asked < 0) return;
          // What a way is best at counts most; so, a little, does what was said first.
          const worth = 3 / (place + 1) + 1 - asked * 0.1;
          score += worth;
          if (worth > best) [best, why] = [worth, reason];
        });
        return { id: `${game.id}#${way.id}`, game, way, why, score };
      });
    })
    .filter((s) => s.score > 0)
    .sort((a, b) => Number(tried.includes(a.id)) - Number(tried.includes(b.id)) || b.score - a.score);
}
