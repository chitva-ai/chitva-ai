/**
 * A metaphor grammar decides how meaning becomes shape for one visual
 * metaphor: which motif a role is drawn as, where it goes, how it grows and
 * how the whole composition is embraced at the end. Interpreters never pick
 * coordinates; grammars do, so every scene stays coherent whatever the input.
 */

import type {
  ConnectionKind,
  MetaphorId,
  Motif,
  Point,
  Role,
  SceneElement,
  SceneGraph,
  SymbolId,
  Tone,
} from './schema';

export interface ElementDraft {
  role: Role;
  motif: Motif;
  concept: string;
  label?: string;
  parentId?: string;
  position: Point;
  size: number;
  rotation: number;
  skeleton?: Point[];
  width?: number;
  tone: Tone;
  labelAt?: Point;
}

export interface AddRequest {
  role: Role;
  symbol?: SymbolId;
  concept: string;
  label?: string;
  anchor?: SceneElement;
}

/** What an `add` really becomes once the grammar has checked it against the scene. */
export type Coercion =
  | { kind: 'add'; req: AddRequest }
  | { kind: 'extend'; target: string; amount: number; concept?: string; label?: string };

export interface GrammarContext {
  /** Live working scene (read-only for grammars). */
  readonly scene: SceneGraph;
  /** Seeded randomness: deterministic per scene state. */
  rng: () => number;
  /** Grows a skeleton element in place, e.g. a trunk making room for a branch. */
  grow(id: string, amount: number, note: string): SceneElement | undefined;
}

export interface GrowthPatch {
  skeleton: Point[];
  width?: number;
}

/** Plural nouns per role, for narration ("roots", "branches"…). */
export type GrammarNouns = Record<Exclude<Role, 'symbol' | 'ground'>, string>;

export interface Grammar {
  id: MetaphorId;
  nouns: GrammarNouns;
  /** The subtle seed a new session starts with. */
  seed(): ElementDraft[];
  coerce(req: AddRequest, ctx: GrammarContext): Coercion;
  place(req: AddRequest, ctx: GrammarContext): ElementDraft;
  extend(el: SceneElement, amount: number, ctx: GrammarContext): GrowthPatch | null;
  connection(from: SceneElement, to: SceneElement, kind: ConnectionKind, ctx: GrammarContext): Point[];
  /** The embracing whole (canopy, sea, halo), or null while there is too little to embrace. */
  canopy(ctx: GrammarContext): ElementDraft | null;
}
