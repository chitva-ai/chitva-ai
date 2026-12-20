/**
 * Creative brief: defaults, the Chitváài demo session, and the resolvers that
 * turn free-text choices (metaphor, mood) into concrete creative direction.
 */

import { ART_STYLES, type ArtStyleId, type CreativeBrief, type MetaphorId } from './schema';

export const NATURE_OPTIONS = [
  'Inspirational talk',
  'Inspirational technical presentation',
  'Technical deep dive',
  'Workshop',
  'Storytelling',
  'Stand-up comedy',
  'Lecture',
] as const;

export const MOOD_OPTIONS = [
  'Curious, imaginative and optimistic',
  'Calm and reflective',
  'Playful and energetic',
  'Bold and visionary',
  'Focused and precise',
] as const;

export const METAPHOR_OPTIONS: ReadonlyArray<{ id: MetaphorId; label: string; hint: string }> = [
  { id: 'tree', label: 'Tree of life', hint: 'Roots, a trunk and branches grow as ideas connect' },
  { id: 'river', label: 'River journey', hint: 'Streams join a river that flows towards the sea' },
  { id: 'constellation', label: 'Constellation', hint: 'Stars light up and join into a night sky' },
];

export const STYLE_OPTIONS: ReadonlyArray<{ id: ArtStyleId; label: string; hint: string }> = [
  { id: 'organic', label: 'Organic doodles', hint: 'Loose hand-drawn lines with warm washes' },
  { id: 'sketchnote', label: 'Ink sketchnote', hint: 'Bold double-stroked ink, lettered labels' },
  { id: 'minimal', label: 'Minimal line', hint: 'A single calm line, no fills' },
];

/** The primary example session (goal brief and knowledge transfer). */
export const DEMO_BRIEF: CreativeBrief = {
  title: 'Introducing Chitváài',
  topic: 'How AI can amplify human intelligence and creativity',
  theme: 'Amplifying Human Intelligence',
  nature: 'Inspirational technical presentation',
  audience: 'Founders, engineers and innovators',
  outcome: 'Inspire exploration of human–AI collaboration',
  message: 'Human intelligence is the source; AI is the amplifier.',
  metaphor: 'Tree of life',
  style: 'organic',
  mood: 'Curious, imaginative and optimistic',
};

/** Sensible starting values for a new session: style and mood set, words left to the user. */
export const DEFAULT_BRIEF: CreativeBrief = {
  title: '',
  topic: '',
  theme: '',
  nature: 'Inspirational talk',
  audience: '',
  outcome: '',
  message: '',
  metaphor: 'Tree of life',
  style: 'organic',
  mood: 'Curious, imaginative and optimistic',
};

const METAPHOR_HINTS: Array<[MetaphorId, RegExp]> = [
  ['river', /\b(river|stream|journey|flow|water|ocean|sea|delta|path|road|voyage|current)\b/i],
  ['constellation', /\b(star|stars|constellation|sky|galaxy|cosmos|space|universe|night|network|orbit)\b/i],
  ['tree', /\b(tree|forest|garden|root|branch|grow|growth|seed|plant|life|organic)\b/i],
];

/** Maps any metaphor text to the closest composition grammar (tree by default). */
export function resolveMetaphor(text: string | undefined): MetaphorId {
  const value = (text ?? '').trim();
  if (!value) return 'tree';
  for (const [id, pattern] of METAPHOR_HINTS) if (pattern.test(value)) return id;
  return 'tree';
}

export function resolveStyle(value: unknown): ArtStyleId {
  return (ART_STYLES as readonly string[]).includes(value as string) ? (value as ArtStyleId) : 'organic';
}

/**
 * How the mood steers the drawing: tempo scales pen speed, warmth scales the
 * saffron washes, sparkle adds small sparks and companions.
 */
export interface MoodProfile {
  tempo: number;
  warmth: number;
  sparkle: number;
}

export function resolveMood(mood: string | undefined): MoodProfile {
  const m = (mood ?? '').toLowerCase();
  const profile: MoodProfile = { tempo: 1, warmth: 0.85, sparkle: 0.5 };
  if (/calm|reflective|gentle|quiet|serene|thoughtful/.test(m)) {
    profile.tempo = 0.8;
    profile.sparkle = 0.25;
  }
  if (/playful|energetic|fun|joy|lively|comed/.test(m)) {
    profile.tempo = 1.2;
    profile.sparkle = 0.9;
  }
  if (/optimis|hope|warm|bright|uplift/.test(m)) profile.warmth = 1;
  if (/curious|imaginative|wonder|discover/.test(m)) profile.sparkle = Math.max(profile.sparkle, 0.7);
  if (/focused|precise|serious|technical|rigorous|sober/.test(m)) {
    profile.warmth = 0.55;
    profile.sparkle = 0.2;
  }
  if (/bold|visionary|ambitious|dramatic/.test(m)) {
    profile.tempo = Math.max(profile.tempo, 1.1);
    profile.warmth = 1;
  }
  return profile;
}

/** Trims and bounds every field so a brief is safe to store, prompt with and render. */
export function normalizeBrief(raw: unknown): CreativeBrief {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const text = (key: keyof CreativeBrief, max: number, fallback = '') => {
    const v = obj[key];
    return typeof v === 'string' && v.trim() ? v.trim().replace(/\s+/g, ' ').slice(0, max) : fallback;
  };
  return {
    title: text('title', 80, 'Untitled session'),
    topic: text('topic', 160),
    theme: text('theme', 120),
    nature: text('nature', 80),
    audience: text('audience', 120),
    outcome: text('outcome', 160),
    message: text('message', 200),
    metaphor: text('metaphor', 60, 'Tree of life'),
    style: resolveStyle(obj.style),
    mood: text('mood', 80, 'Curious, imaginative and optimistic'),
  };
}
