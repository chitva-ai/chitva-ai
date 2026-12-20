/**
 * @chitva-ai/stage — Live Art Stage scene model.
 *
 * One persistent visual world per session. Interpreters (Gemini or the
 * built-in demo interpreter) never draw: they propose `VisualOp`s in terms of
 * meaning (role, concept, anchor). The composer (`compose.ts`) validates and
 * places them; renderers (`sketch.ts` + the React SVG stage today, something
 * else tomorrow) turn the resulting `SceneElement`s into marks.
 *
 * Isomorphic and DOM-free: imported by the browser, the server and tests.
 */

export interface Point {
  x: number;
  y: number;
}

/* ── Creative brief ─────────────────────────────────────────────────────── */

export const METAPHORS = ['tree', 'river', 'constellation'] as const;
export type MetaphorId = (typeof METAPHORS)[number];

export const ART_STYLES = ['organic', 'sketchnote', 'minimal'] as const;
export type ArtStyleId = (typeof ART_STYLES)[number];

export const INTERPRETER_MODES = ['auto', 'demo'] as const;
export type InterpreterMode = (typeof INTERPRETER_MODES)[number];

/** The creative brief guides every interpretation; it is not optional metadata. */
export interface CreativeBrief {
  title: string;
  topic: string;
  theme: string;
  nature: string;
  audience: string;
  outcome: string;
  message: string;
  /** Free text; resolved to a composition grammar with `resolveMetaphor`. */
  metaphor: string;
  style: ArtStyleId;
  mood: string;
}

/* ── Semantic vocabulary ────────────────────────────────────────────────── */

/**
 * Structural roles are metaphor-neutral. Each grammar maps them to motifs:
 * the tree draws `limb` as a branch, the river as a tributary, the night sky
 * as a constellation line.
 */
export const ROLES = [
  'origin', // where the story starts (seed · spring · first star)
  'foundation', // what everything grows from (root · source hill · anchor star)
  'spine', // the main structure (trunk · river · milky way)
  'limb', // a major direction of the story (branch · tributary · constellation)
  'detail', // small enrichment (leaf · reed · small star)
  'bloom', // an outcome or flourish (blossom · lotus · bright star)
  'symbol', // a concept object (lightbulb, gear, compass…) placed near an anchor
  'sky', // ambient energy above the scene (sun · cloud · moon)
  'companion', // free possibilities in motion (bird · boat · comet)
  'canopy', // the embracing whole, usually added near the end
  'ground', // the horizon the scene stands on (seeded at start)
] as const;
export type Role = (typeof ROLES)[number];

/** Roles an interpreter may add. `ground` is seeded by the stage itself. */
export const ADDABLE_ROLES: readonly Role[] = ROLES.filter((r) => r !== 'ground');

/** Roles drawn along a skeleton path, which `extend` can lengthen. */
export const EXTENDABLE_ROLES: readonly Role[] = ['spine', 'limb', 'foundation'];

/** Symbols an interpreter may request. Each one has a hand-drawn motif. */
export const SYMBOLS = [
  'spark',
  'lightbulb',
  'question',
  'gear',
  'compass',
  'brush',
  'book',
  'figure',
  'figures',
  'hand',
  'heart',
  'eye',
  'speech',
  'key',
  'door',
  'mountain',
  'cloud',
  'rocket',
  'globe',
  'puzzle',
  'wrench',
  'leaf',
  'bud',
  'blossom',
  'fruit',
  'bird',
  'butterfly',
  'star',
  'sun',
  'moon',
  'seed',
  'sprout',
  'boat',
] as const;
export type SymbolId = (typeof SYMBOLS)[number];

/** Symbols that make sense as small repeated details. */
export const DETAIL_SYMBOLS: readonly SymbolId[] = ['leaf', 'bud', 'blossom', 'fruit', 'star', 'spark'];

/**
 * Everything a renderer can draw. Symbols plus structural motifs that only
 * the composer creates (skeleton-based shapes, connections, the title banner).
 */
export const STRUCTURAL_MOTIFS = [
  'ground',
  'root',
  'trunk',
  'branch',
  'canopy',
  'river',
  'stream',
  'spring',
  'reed',
  'sea',
  'milkyway',
  'chain',
  'halo',
  'comet',
] as const;
export type StructuralMotif = (typeof STRUCTURAL_MOTIFS)[number];
export type Motif = SymbolId | StructuralMotif;

export const CONNECTION_KINDS = ['vine', 'light', 'thread'] as const;
export type ConnectionKind = (typeof CONNECTION_KINDS)[number];

export const EMPHASIS_TONES = ['glow', 'circle', 'underline'] as const;
export type EmphasisTone = (typeof EMPHASIS_TONES)[number];

/** Palette slots; renderers map them to design tokens (never raw colours). */
export type Tone = 'ink' | 'soft' | 'warm' | 'spark';

/* ── Visual operations (validated before they touch the scene) ─────────── */

/** An element id from the scene (`el_7`) or a ref created earlier in the same batch. */
export type ElementRef = string;

export type VisualOp =
  | {
      op: 'add';
      /** Batch-local handle so later ops in the same turn can point at it. */
      ref?: string;
      role: Role;
      symbol?: SymbolId;
      concept: string;
      label?: string;
      anchor?: ElementRef;
    }
  | { op: 'connect'; from: ElementRef; to: ElementRef; kind: ConnectionKind; label?: string }
  | { op: 'extend'; target: ElementRef; amount: number }
  | { op: 'detail'; target: ElementRef; symbol: SymbolId; count: number; concept?: string }
  | { op: 'transform'; target: ElementRef; symbol: SymbolId; concept?: string; label?: string }
  | { op: 'emphasise'; target: ElementRef; tone: EmphasisTone }
  | { op: 'reveal'; title: string; message?: string };

export type VisualOpName = VisualOp['op'];
export const OP_NAMES: readonly VisualOpName[] = [
  'add',
  'connect',
  'extend',
  'detail',
  'transform',
  'emphasise',
  'reveal',
];

/** What an interpreter returns for one input. */
export interface Interpretation {
  /** One line, shown as the artist's live narration. */
  caption: string;
  /** The ideas the input carried, in the speaker's words. */
  themes: string[];
  ops: VisualOp[];
}

/* ── Scene graph ────────────────────────────────────────────────────────── */

export interface ElementHistoryEntry {
  turn: number;
  action: 'created' | 'extended' | 'detailed' | 'transformed' | 'emphasised' | 'connected' | 'grew';
  note?: string;
}

export interface SceneElement {
  id: string;
  role: Role;
  motif: Motif;
  /** The idea this element stands for, in the speaker's words. */
  concept: string;
  /** Short visible lettering (optional). */
  label?: string;
  /** Element this one grows from or sits on. */
  parentId?: string;
  /** Anchor point in world units (y grows downwards). */
  position: Point;
  /** Nominal radius in world units. */
  size: number;
  /** Degrees, clockwise. */
  rotation: number;
  /** Centre line for skeleton motifs (roots, trunk, branches, rivers…). */
  skeleton?: Point[];
  /** Base thickness for skeleton motifs. */
  width?: number;
  /**
   * After `extend`: the fraction of the new skeleton that already existed, so
   * renderers draw only the new growth.
   */
  grownFrom?: number;
  tone: Tone;
  /** 0 = none; renderers draw a highlight when > 0. */
  emphasis: number;
  emphasisTone?: EmphasisTone;
  /** Turn index that created it (0 = the stage's own seed). */
  createdTurn: number;
  /** Bumped on every visual change, so renderers redraw only what changed. */
  version: number;
  /** Where the lettering sits, decided once by the composer. */
  labelAt?: Point;
  history: ElementHistoryEntry[];
}

export interface SceneConnection {
  id: string;
  from: string;
  to: string;
  kind: ConnectionKind;
  label?: string;
  skeleton: Point[];
  createdTurn: number;
}

export interface StageTurn {
  index: number;
  text: string;
  caption: string;
  themes: string[];
  ops: VisualOp[];
  source: 'ai' | 'demo';
  /** Element and connection ids this turn created or changed. */
  touched: string[];
  /** Ops the validator or composer refused, for transparency. */
  dropped: number;
  at: number;
}

export interface Reveal {
  title: string;
  message?: string;
  turn: number;
}

export interface SceneGraph {
  version: 1;
  metaphor: MetaphorId;
  elements: Record<string, SceneElement>;
  /** Drawing order. */
  order: string[];
  connections: SceneConnection[];
  turns: StageTurn[];
  reveal?: Reveal;
  nextId: number;
}

/* ── Limits (keep prompts, storage and rendering bounded) ──────────────── */

export const LIMITS = {
  opsPerTurn: 12,
  elements: 260,
  connections: 90,
  detailCount: 5,
  concept: 48,
  label: 28,
  caption: 160,
  theme: 40,
  themes: 5,
  revealTitle: 64,
  revealMessage: 160,
  inputText: 1200,
} as const;
