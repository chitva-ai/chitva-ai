/**
 * The composer: the only code that changes a scene. It takes an
 * interpretation, validates it against the live scene, asks the metaphor
 * grammar where each idea belongs, and returns a NEW scene plus a turn record.
 *
 * Scenes are immutable values: unchanged elements keep their object identity,
 * so renderers redraw only what a turn touched, and undo is "keep the previous
 * scene".
 */

import { resolveMetaphor } from './brief';
import { createRng, polylineLength } from './geometry';
import type { ElementDraft, Grammar, GrammarContext } from './grammar';
import { constellationGrammar } from './grammar-constellation';
import { riverGrammar } from './grammar-river';
import { treeGrammar } from './grammar-tree';
import { byRole, placeLabel, tipOf } from './layout';
import type {
  CreativeBrief,
  ElementHistoryEntry,
  Interpretation,
  MetaphorId,
  SceneConnection,
  SceneElement,
  SceneGraph,
  StageTurn,
} from './schema';
import { LIMITS } from './schema';
import { validateOps } from './validate';

const GRAMMARS: Record<MetaphorId, Grammar> = {
  tree: treeGrammar,
  river: riverGrammar,
  constellation: constellationGrammar,
};

export function grammarFor(metaphor: MetaphorId): Grammar {
  return GRAMMARS[metaphor] ?? treeGrammar;
}

/** A working copy that tracks what changed during one turn. */
class SceneDraft {
  readonly scene: SceneGraph;
  readonly touched: string[] = [];
  private readonly createdNow = new Set<string>();
  private readonly lengthAtStart = new Map<string, number>();

  constructor(base: SceneGraph, private readonly turn: number) {
    this.scene = {
      ...base,
      elements: { ...base.elements },
      order: [...base.order],
      connections: [...base.connections],
      turns: [...base.turns],
    };
  }

  private touch(id: string) {
    if (!this.touched.includes(id)) this.touched.push(id);
  }

  get(id: string | undefined): SceneElement | undefined {
    return id ? this.scene.elements[id] : undefined;
  }

  create(d: ElementDraft, action: ElementHistoryEntry['action'] = 'created', note?: string): SceneElement {
    const id = `el_${this.scene.nextId++}`;
    const el: SceneElement = {
      ...d,
      id,
      emphasis: 0,
      createdTurn: this.turn,
      version: 1,
      history: [{ turn: this.turn, action, note }],
    };
    this.scene.elements[id] = el;
    this.scene.order.push(id);
    this.createdNow.add(id);
    this.touch(id);
    return el;
  }

  update(id: string, patch: Partial<SceneElement>, entry: Omit<ElementHistoryEntry, 'turn'>, bumpVersion: boolean): SceneElement | undefined {
    const prev = this.scene.elements[id];
    if (!prev) return undefined;
    const next: SceneElement = {
      ...prev,
      ...patch,
      version: bumpVersion && !this.createdNow.has(id) ? prev.version + 1 : prev.version,
      history: [...prev.history, { turn: this.turn, ...entry }],
    };
    this.scene.elements[id] = next;
    this.touch(id);
    return next;
  }

  grow(grammar: Grammar, ctx: GrammarContext, id: string, amount: number, action: 'extended' | 'grew', note?: string) {
    const el = this.get(id);
    if (!el?.skeleton) return el;
    const patch = grammar.extend(el, amount, ctx);
    if (!patch) return el;
    if (!this.lengthAtStart.has(id)) this.lengthAtStart.set(id, polylineLength(el.skeleton));
    const before = this.lengthAtStart.get(id)!;
    const after = polylineLength(patch.skeleton);
    // Renderers draw only the new growth: the part that existed before this turn stays put.
    const grownFrom = this.createdNow.has(id) ? undefined : Math.min(0.999, before / Math.max(after, 1));
    return this.update(id, { ...patch, grownFrom }, { action, note }, true);
  }

  connect(c: Omit<SceneConnection, 'id' | 'createdTurn'>): SceneConnection {
    const conn: SceneConnection = { ...c, id: `cn_${this.scene.nextId++}`, createdTurn: this.turn };
    this.scene.connections.push(conn);
    this.touch(conn.id);
    return conn;
  }
}

function contextFor(draft: SceneDraft, grammar: Grammar, seed: string): GrammarContext {
  const ctx: GrammarContext = {
    get scene() {
      return draft.scene;
    },
    rng: createRng(seed),
    grow: (id, amount, note) => draft.grow(grammar, ctx, id, amount, 'grew', note),
  };
  return ctx;
}

/** A new scene for a brief: the metaphor's subtle seed (a ground line, a horizon), nothing more. */
export function createScene(brief: Pick<CreativeBrief, 'metaphor'>): SceneGraph {
  const metaphor = resolveMetaphor(brief.metaphor);
  const empty: SceneGraph = { version: 1, metaphor, elements: {}, order: [], connections: [], turns: [], nextId: 1 };
  const grammar = grammarFor(metaphor);
  const draft = new SceneDraft(empty, 0);
  for (const d of grammar.seed()) draft.create(d, 'created', 'seeded by the stage');
  return draft.scene;
}

export interface TurnMeta {
  text: string;
  source: 'ai' | 'demo';
  at: number;
}

/**
 * Applies one interpretation. Never throws on bad input: invalid ops are
 * dropped and counted in `turn.dropped`.
 */
export function applyInterpretation(
  scene: SceneGraph,
  interpretation: Interpretation,
  meta: TurnMeta
): { scene: SceneGraph; turn: StageTurn } {
  const index = scene.turns.length + 1;
  const { ops, dropped } = validateOps(interpretation.ops, scene);
  const grammar = grammarFor(scene.metaphor);
  const draft = new SceneDraft(scene, index);
  const ctx = contextFor(draft, grammar, `${scene.metaphor}:${scene.nextId}:${index}`);
  const refs = new Map<string, string>();
  const resolve = (ref: string | undefined) => (ref === undefined ? undefined : scene.elements[ref] ? ref : refs.get(ref));
  let refused = 0;

  for (const op of ops) {
    switch (op.op) {
      case 'add': {
        const anchor = draft.get(resolve(op.anchor));
        const coerced = grammar.coerce({ role: op.role, symbol: op.symbol, concept: op.concept, label: op.label, anchor }, ctx);
        if (coerced.kind === 'extend') {
          const grown = draft.grow(grammar, ctx, coerced.target, coerced.amount, 'extended', coerced.concept);
          if (grown && coerced.label && !grown.label) {
            const at = placeLabel(draft.scene, coerced.label, { x: tipOf(grown).point.x - 110, y: tipOf(grown).point.y + 60 }, grown.role);
            draft.update(grown.id, { label: coerced.label, labelAt: at }, { action: 'transformed', note: 'lettered' }, false);
          }
          if (op.ref) refs.set(op.ref, coerced.target);
          break;
        }
        const canopy = coerced.req.role === 'canopy' ? byRole(draft.scene, 'canopy')[0] : undefined;
        if (canopy) {
          // There is only ever one canopy: redraw it round the new growth.
          ensureCanopy(draft, grammar, ctx);
          if (op.ref) refs.set(op.ref, canopy.id);
          break;
        }
        const el = draft.create(grammar.place(coerced.req, ctx));
        if (op.ref) refs.set(op.ref, el.id);
        break;
      }
      case 'connect': {
        const from = draft.get(resolve(op.from));
        const to = draft.get(resolve(op.to));
        const exists = draft.scene.connections.some(
          (c) => (c.from === from?.id && c.to === to?.id) || (c.from === to?.id && c.to === from?.id)
        );
        if (!from || !to || from.id === to.id || exists) {
          refused++;
          break;
        }
        draft.connect({ from: from.id, to: to.id, kind: op.kind, label: op.label, skeleton: grammar.connection(from, to, op.kind, ctx) });
        break;
      }
      case 'extend': {
        const id = resolve(op.target);
        const before = draft.get(id);
        const after = id ? draft.grow(grammar, ctx, id, op.amount, 'extended') : undefined;
        if (!after || after === before) refused++;
        break;
      }
      case 'detail': {
        const target = draft.get(resolve(op.target));
        if (!target) {
          refused++;
          break;
        }
        for (let i = 0; i < op.count; i++) {
          const fresh = draft.get(target.id) ?? target;
          draft.create(grammar.place({ role: 'detail', symbol: op.symbol, concept: op.concept ?? fresh.concept, anchor: fresh }, ctx), 'created', 'detail');
        }
        draft.update(target.id, {}, { action: 'detailed', note: `${op.count} × ${op.symbol}` }, false);
        break;
      }
      case 'transform': {
        const target = draft.get(resolve(op.target));
        if (!target) {
          refused++;
          break;
        }
        const label = op.label ?? target.label;
        const labelAt =
          op.label && !target.labelAt
            ? placeLabel(draft.scene, op.label, { x: target.position.x, y: target.position.y + target.size + 20 }, target.role)
            : target.labelAt;
        draft.update(
          target.id,
          { motif: op.symbol, concept: op.concept ?? target.concept, label, labelAt },
          { action: 'transformed', note: `${target.motif} → ${op.symbol}` },
          true
        );
        break;
      }
      case 'emphasise': {
        const target = draft.get(resolve(op.target));
        if (!target) {
          refused++;
          break;
        }
        draft.update(target.id, { emphasis: target.emphasis + 1, emphasisTone: op.tone }, { action: 'emphasised', note: op.tone }, false);
        break;
      }
      case 'reveal': {
        draft.scene.reveal = { title: op.title, message: op.message, turn: index };
        ensureCanopy(draft, grammar, ctx);
        break;
      }
    }
  }

  const turn: StageTurn = {
    index,
    text: meta.text,
    caption: interpretation.caption,
    themes: interpretation.themes,
    ops,
    source: meta.source,
    touched: draft.touched,
    dropped: dropped + refused,
    at: meta.at,
  };
  draft.scene.turns.push(turn);
  return { scene: draft.scene, turn };
}

/** The embracing whole: created once, then redrawn to include new growth. */
function ensureCanopy(draft: SceneDraft, grammar: Grammar, ctx: GrammarContext) {
  const shape = grammar.canopy(ctx);
  if (!shape) return;
  const existing = byRole(draft.scene, 'canopy')[0];
  if (existing) {
    draft.update(existing.id, { skeleton: shape.skeleton, position: shape.position, labelAt: shape.labelAt }, { action: 'transformed', note: 'embraced the whole story' }, true);
  } else if (draft.scene.order.length < LIMITS.elements) {
    draft.create(shape, 'created', 'embraced the whole story');
  }
}

/** Revealing is also a stage action (the Reveal button), not only an interpreter op. */
export function revealScene(scene: SceneGraph, title: string, message?: string): SceneGraph {
  const grammar = grammarFor(scene.metaphor);
  const draft = new SceneDraft(scene, scene.turns.length);
  const ctx = contextFor(draft, grammar, `${scene.metaphor}:reveal:${scene.nextId}`);
  draft.scene.reveal = { title, message, turn: scene.turns.length };
  ensureCanopy(draft, grammar, ctx);
  return draft.scene;
}

/** Ids of the elements a turn created or changed (connections excluded). */
export function touchedElements(scene: SceneGraph, turn: StageTurn): SceneElement[] {
  return turn.touched.map((id) => scene.elements[id]).filter((el): el is SceneElement => !!el);
}
