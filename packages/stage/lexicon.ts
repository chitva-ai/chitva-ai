/**
 * Concept lexicon for the built-in demo interpreter: words people use in
 * talks about ideas, people and technology, grouped by the narrative job they
 * do in a story. Deliberately small and readable; Gemini handles everything
 * else when a key is configured.
 */

import type { SymbolId } from './schema';

export type ConceptFamily =
  | 'source' // where intelligence comes from → roots
  | 'spark' // ideas, questions, curiosity → sparks around the growth
  | 'amplifier' // AI and technology → sun and light
  | 'connection' // links between ideas → vines
  | 'growth' // evolving, branching → trunk and branches
  | 'people' // who is involved → branches with a symbol
  | 'collaboration' // working together → hands, figures, vines
  | 'creation' // what gets made → leaves, blossoms, symbols
  | 'possibility' // what opens up → blossoms and birds
  | 'challenge' // obstacles → clouds and mountains
  | 'emotion' // warmth → hearts
  | 'purpose' // why it matters → emphasis
  | 'learning'; // understanding → books

export interface LexiconEntry {
  pattern: RegExp;
  family: ConceptFamily;
  /** Display label; undefined keeps the speaker's own word. */
  label?: string;
  symbol?: SymbolId;
  /** Higher wins when one concept must lead (e.g. the seed). */
  weight?: number;
}

export const LEXICON: LexiconEntry[] = [
  // source
  { pattern: /\bhuman (intelligence|minds?|potential|spirit)\b/, family: 'source', label: 'human intelligence', weight: 3 },
  { pattern: /\bimagination\b/, family: 'source', label: 'imagination', symbol: 'cloud', weight: 3 },
  { pattern: /\bmemor(y|ies)\b/, family: 'source', label: 'memory', symbol: 'book' },
  { pattern: /\blived experience\b|\bexperience\b(?!s)/, family: 'source', label: 'lived experience' },
  { pattern: /\b(intuition|wisdom|instinct)\b/, family: 'source' },
  { pattern: /\bknowledge\b/, family: 'source', label: 'knowledge', symbol: 'book' },
  { pattern: /\b(values|culture|heritage|traditions?)\b/, family: 'source' },
  { pattern: /\bintelligence\b/, family: 'source', label: 'intelligence' },
  { pattern: /\bminds?\b/, family: 'source', label: 'the mind' },
  // spark
  { pattern: /\bcurio(us|sity)\b/, family: 'spark', label: 'curiosity', symbol: 'question', weight: 4 },
  { pattern: /\bideas?\b/, family: 'spark', label: 'ideas', symbol: 'lightbulb', weight: 2 },
  { pattern: /\bquestions?\b/, family: 'spark', label: 'questions', symbol: 'question' },
  { pattern: /\binsights?\b/, family: 'spark', label: 'insight', symbol: 'lightbulb' },
  { pattern: /\binspir(e|es|ed|ing|ation)\b/, family: 'spark', label: 'inspiration', symbol: 'spark' },
  { pattern: /\bsparks?\b/, family: 'spark', label: 'sparks', symbol: 'spark' },
  { pattern: /\bwonder\b/, family: 'spark', label: 'wonder', symbol: 'eye' },
  // amplifier
  { pattern: /\b(ai|a\.i\.|artificial intelligence|gen ?ai|llms?)\b/, family: 'amplifier', label: 'AI', symbol: 'sun', weight: 3 },
  { pattern: /\bamplif(y|ies|ied|ier|iers|ication)\b/, family: 'amplifier', label: 'amplifier' },
  { pattern: /\b(machines?|models?|algorithms?|computers?|software|automation)\b/, family: 'amplifier', symbol: 'gear' },
  { pattern: /\btechnolog(y|ies)\b/, family: 'amplifier', label: 'technology', symbol: 'gear' },
  // connection
  { pattern: /\bconnect(s|ed|ing|ion|ions)?\b/, family: 'connection', label: 'connections' },
  { pattern: /\b(links?|linked|network(s|ed)?|relationships?|bridges?|weav(e|es|ing)|intertwin\w*|intersect\w*|combin(e|es|ing|ation))\b/, family: 'connection' },
  { pattern: /\bmeet(s|ing)?\b/, family: 'connection', label: 'where they meet' },
  // growth
  { pattern: /\bevolv(e|es|ed|ing)|evolution\b/, family: 'growth', label: 'evolving ideas' },
  { pattern: /\bnew directions?|directions\b/, family: 'growth', label: 'new directions' },
  { pattern: /\bgrow(s|ing|th)?\b/, family: 'growth', label: 'growth' },
  { pattern: /\b(develop\w*|expand\w*|iterat\w*|progress)\b/, family: 'growth' },
  // people
  { pattern: /\bengineers?\b/, family: 'people', label: 'engineers', symbol: 'gear', weight: 2 },
  { pattern: /\bfounders?\b/, family: 'people', label: 'founders', symbol: 'compass', weight: 2 },
  { pattern: /\bartists?\b/, family: 'people', label: 'artists', symbol: 'brush', weight: 2 },
  { pattern: /\bdesigners?\b/, family: 'people', label: 'designers', symbol: 'brush' },
  { pattern: /\b(researchers?|scientists?)\b/, family: 'people', symbol: 'eye' },
  { pattern: /\b(teachers?|educators?|students?|learners?)\b/, family: 'people', symbol: 'book' },
  { pattern: /\b(innovators?|builders?|makers?|entrepreneurs?)\b/, family: 'people', symbol: 'rocket' },
  { pattern: /\b(storytellers?|speakers?|writers?)\b/, family: 'people', symbol: 'speech' },
  { pattern: /\b(communit(y|ies)|teams?)\b/, family: 'collaboration', symbol: 'figures' },
  // collaboration
  { pattern: /\bcollaborat(e|es|ed|ing|ion|ive)\b/, family: 'collaboration', label: 'collaboration', symbol: 'hand', weight: 2 },
  { pattern: /\bcollective(ly)?\b/, family: 'collaboration', label: 'collective', symbol: 'figures' },
  { pattern: /\bcontribut(e|es|ed|ing|ion|ions|ors?)\b/, family: 'collaboration', label: 'contributions', symbol: 'hand' },
  { pattern: /\b(shar(e|es|ed|ing)|co-?creat\w*|partnership)\b/, family: 'collaboration', label: 'sharing', symbol: 'hand' },
  // creation
  { pattern: /\bcreativ(e|ity)\b/, family: 'creation', label: 'creativity', symbol: 'brush' },
  { pattern: /\btools?\b/, family: 'creation', label: 'tools', symbol: 'wrench' },
  { pattern: /\bstor(y|ies)\b/, family: 'creation', label: 'stories', symbol: 'book' },
  { pattern: /\bexperiences\b/, family: 'creation', label: 'experiences', symbol: 'heart' },
  { pattern: /\b(products?|apps?|prototypes?)\b/, family: 'creation', symbol: 'puzzle' },
  { pattern: /\b(build|building|craft|create|making|make)\b/, family: 'creation', label: 'building', symbol: 'wrench' },
  { pattern: /\b(art|music|poetry|design)\b/, family: 'creation', symbol: 'brush' },
  // possibility
  { pattern: /\bpossibilit(y|ies)\b/, family: 'possibility', label: 'new possibilities', symbol: 'bird', weight: 2 },
  { pattern: /\bexplor(e|es|ed|ing|ation)\b/, family: 'possibility', label: 'exploration', symbol: 'compass' },
  { pattern: /\bdiscover(y|ies|ed|ing)?\b/, family: 'possibility', label: 'discovery', symbol: 'key' },
  { pattern: /\bfutures?\b/, family: 'possibility', label: 'the future', symbol: 'rocket' },
  { pattern: /\b(opportunit(y|ies)|horizons?)\b/, family: 'possibility', symbol: 'door' },
  { pattern: /\binnovation\b/, family: 'possibility', label: 'innovation', symbol: 'rocket' },
  { pattern: /\bemerg(e|es|ed|ing|ence)\b/, family: 'possibility', label: 'emergence', symbol: 'butterfly' },
  { pattern: /\bimagined\b|\bnot yet imagined\b/, family: 'possibility', label: 'the unimagined', symbol: 'butterfly' },
  // challenge
  { pattern: /\b(challenges?|problems?|obstacles?|barriers?)\b/, family: 'challenge', symbol: 'mountain' },
  { pattern: /\b(risks?|fears?|uncertain(ty)?|doubts?|complexity)\b/, family: 'challenge', symbol: 'cloud' },
  // emotion
  { pattern: /\b(love|care|hope|joy|trust|optimis(m|tic)|empath(y|etic)|kindness)\b/, family: 'emotion', symbol: 'heart' },
  // purpose
  { pattern: /\b(purpose|mission|vision|meaning)\b/, family: 'purpose', symbol: 'eye' },
  // learning
  { pattern: /\b(learn(s|ing|ed)?|educat(e|ion)|teach(es|ing)?|understand(ing)?)\b/, family: 'learning', label: 'learning', symbol: 'book' },
];

/** Narrative cues that steer placement without being concepts themselves. */
export const CUES = {
  rooted: /\b(root(s|ed)?|soil|ground(ed)?|foundation|source|beneath|deep)\b/i,
  light: /\b(sun|sunlight|light|shine|energy|warmth)\b/i,
  bloom: /\b(blossom(s|ing)?|bloom(s|ing)?|flourish(es|ing)?|flower(s|ing)?)\b/i,
  together: /\b(together|all of us|each of us|alone)\b/i,
  summary: /\b(that'?s (it|why|chitv\S*|what)|this is (it|why|what)|in the end|to sum up|in short|ultimately|finally|altogether)\b/i,
  whole: /\b(tree of (life|possibilities)|bigger picture|whole|everything)\b/i,
} as const;

const STOPWORDS = new Set(
  'about above after again against because been before being below between both could does doing down during each from further have having here hers herself himself into itself just more most must myself only other ours ourselves over same should some such than that their theirs them themselves then there these they this those through under until very what when where which while whom will with would your yours yourself yourselves every something nothing anything really still even also into onto like just dont cant wont isnt arent doesnt didnt were what thats it’s that’s we’re they’re going things thing make makes made want wants'.split(
    ' '
  )
);

/** Salient words, in order, for inputs the lexicon does not recognise. */
/** Words that name the picture itself, or are too common to stand for an idea. */
const STRUCTURAL = new Set(
  "root roots rooted foundation foundations source sources soil ground seed seeds that's it's what's there's tree trees trunk branch branches leaves blossom blossoms bloom blooms canopy river stream stars started starts start begin begins began became become becomes built build builds every week weeks today together everyone everybody people small large great little first other across around always never often thousands hundreds millions whole new".split(
    ' '
  )
);
/** Adjectives, adverbs and participles make weak concepts: use them only when nothing else is there. */
const WEAK = /(ed|ly|ing|ous|ful|ive|able|ible|est)$/;

/**
 * The speaker's own content words, strongest first: long, not structural,
 * not obviously an adjective or adverb.
 */
export function keywords(text: string, max = 2): string[] {
  const words = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s'-]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 5 && !STOPWORDS.has(w) && !STRUCTURAL.has(w));
  const score = (w: string) => w.length - (WEAK.test(w) ? 8 : 0);
  const out: string[] = [];
  for (const w of [...new Set(words)].sort((a, b) => score(b) - score(a))) {
    out.push(w);
    if (out.length >= max) break;
  }
  return out;
}

/** True for a keyword that is probably an adjective, adverb or participle. */
export const isWeakKeyword = (w: string) => WEAK.test(w);
