/**
 * Validation for interpreter output. Two passes, because the server and the
 * browser know different things:
 *
 *   1. `sanitizeInterpretation` (shape): runs on the server on raw model JSON,
 *      and again in the browser. Unknown ops, roles and symbols are dropped,
 *      strings are trimmed and bounded, numbers clamped. Never throws.
 *   2. `validateOps` (references): runs against the live scene right before
 *      the composer applies anything. Targets and anchors must exist (or be a
 *      ref created earlier in the same batch); impossible ops are dropped.
 *
 * Model output is data, never code: nothing here evaluates it.
 */

import {
  ADDABLE_ROLES,
  CONNECTION_KINDS,
  DETAIL_SYMBOLS,
  EMPHASIS_TONES,
  EXTENDABLE_ROLES,
  LIMITS,
  SYMBOLS,
  type ConnectionKind,
  type EmphasisTone,
  type Interpretation,
  type Role,
  type SceneGraph,
  type SymbolId,
  type VisualOp,
} from './schema';

const isOneOf = <T extends string>(list: readonly T[], value: unknown): value is T =>
  typeof value === 'string' && (list as readonly string[]).includes(value);

/** Collapses whitespace, strips control characters and angle brackets, bounds length. */
export function cleanText(value: unknown, max: number): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\u0000-\u001f\u007f<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)
    .trim();
}

const REF = /^[A-Za-z][\w-]{0,23}$/;
const cleanRef = (value: unknown): string | undefined =>
  typeof value === 'string' && REF.test(value.trim()) ? value.trim() : undefined;

function sanitizeOp(raw: unknown): VisualOp | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const label = cleanText(o.label, LIMITS.label) || undefined;
  switch (o.op) {
    case 'add': {
      if (!isOneOf(ADDABLE_ROLES, o.role)) return null;
      const concept = cleanText(o.concept, LIMITS.concept) || label;
      if (!concept) return null;
      const symbol = isOneOf(SYMBOLS, o.symbol) ? o.symbol : undefined;
      return {
        op: 'add',
        ref: cleanRef(o.ref),
        role: o.role as Role,
        symbol,
        concept,
        label,
        anchor: cleanRef(o.anchor),
      };
    }
    case 'connect': {
      const from = cleanRef(o.from);
      const to = cleanRef(o.to);
      if (!from || !to || from === to) return null;
      const kind: ConnectionKind = isOneOf(CONNECTION_KINDS, o.kind) ? o.kind : 'vine';
      return { op: 'connect', from, to, kind, label };
    }
    case 'extend': {
      const target = cleanRef(o.target);
      if (!target) return null;
      const amount = typeof o.amount === 'number' && Number.isFinite(o.amount) ? o.amount : 0.5;
      return { op: 'extend', target, amount: Math.min(1, Math.max(0.1, amount)) };
    }
    case 'detail': {
      const target = cleanRef(o.target);
      if (!target) return null;
      const symbol: SymbolId = isOneOf(DETAIL_SYMBOLS, o.symbol) ? o.symbol : 'leaf';
      const count = typeof o.count === 'number' && Number.isFinite(o.count) ? Math.round(o.count) : 2;
      return {
        op: 'detail',
        target,
        symbol,
        count: Math.min(LIMITS.detailCount, Math.max(1, count)),
        concept: cleanText(o.concept, LIMITS.concept) || undefined,
      };
    }
    case 'transform': {
      const target = cleanRef(o.target);
      if (!target || !isOneOf(SYMBOLS, o.symbol)) return null;
      return {
        op: 'transform',
        target,
        symbol: o.symbol,
        concept: cleanText(o.concept, LIMITS.concept) || undefined,
        label,
      };
    }
    case 'emphasise':
    case 'emphasize': {
      const target = cleanRef(o.target);
      if (!target) return null;
      const tone: EmphasisTone = isOneOf(EMPHASIS_TONES, o.tone) ? o.tone : 'glow';
      return { op: 'emphasise', target, tone };
    }
    case 'reveal': {
      const title = cleanText(o.title, LIMITS.revealTitle);
      if (!title) return null;
      return { op: 'reveal', title, message: cleanText(o.message, LIMITS.revealMessage) || undefined };
    }
    default:
      return null;
  }
}

/** Shape pass. Accepts anything; returns a well-formed interpretation and how much was dropped. */
export function sanitizeInterpretation(raw: unknown): { interpretation: Interpretation; dropped: number } {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const rawOps = Array.isArray(obj.ops) ? obj.ops : [];
  const ops: VisualOp[] = [];
  let dropped = 0;
  for (const item of rawOps) {
    if (ops.length >= LIMITS.opsPerTurn) {
      dropped++;
      continue;
    }
    const op = sanitizeOp(item);
    if (op) ops.push(op);
    else dropped++;
  }
  const themes = (Array.isArray(obj.themes) ? obj.themes : [])
    .map((t) => cleanText(t, LIMITS.theme))
    .filter(Boolean)
    .slice(0, LIMITS.themes);
  return {
    interpretation: { caption: cleanText(obj.caption, LIMITS.caption), themes, ops },
    dropped,
  };
}

/**
 * Reference pass against the live scene. Keeps op order; an op that points at
 * something that does not exist is dropped (an `add` merely loses its anchor).
 */
export function validateOps(ops: readonly VisualOp[], scene: SceneGraph): { ops: VisualOp[]; dropped: number } {
  const refs = new Map<string, Role>();
  const roleOf = (id: string | undefined): Role | undefined =>
    id === undefined ? undefined : scene.elements[id]?.role ?? refs.get(id);
  const out: VisualOp[] = [];
  let dropped = 0;
  const elementCount = scene.order.length;
  let added = 0;
  let connected = 0;

  for (const op of ops) {
    switch (op.op) {
      case 'add': {
        if (elementCount + added >= LIMITS.elements) {
          dropped++;
          break;
        }
        const anchor = roleOf(op.anchor) ? op.anchor : undefined;
        // A ref must be new: it may not shadow a scene id or an earlier ref.
        let ref = op.ref;
        if (ref && (scene.elements[ref] || refs.has(ref))) ref = undefined;
        if (ref) refs.set(ref, op.role);
        out.push({ ...op, anchor, ref });
        added++;
        break;
      }
      case 'connect': {
        if (!roleOf(op.from) || !roleOf(op.to) || scene.connections.length + connected >= LIMITS.connections) dropped++;
        else {
          out.push(op);
          connected++;
        }
        break;
      }
      case 'extend': {
        const role = roleOf(op.target);
        if (role && EXTENDABLE_ROLES.includes(role)) out.push(op);
        else dropped++;
        break;
      }
      case 'detail': {
        const room = LIMITS.elements - elementCount - added;
        if (!roleOf(op.target) || room <= 0) dropped++;
        else {
          // Fewer leaves rather than none, but never past the element limit.
          const count = Math.min(op.count, room);
          out.push({ ...op, count });
          added += count;
        }
        break;
      }
      case 'transform': {
        const role = roleOf(op.target);
        // Structural shapes keep their form; they grow (extend) or glow (emphasise) instead.
        if (!role || role === 'ground' || role === 'canopy' || EXTENDABLE_ROLES.includes(role)) dropped++;
        else out.push(op);
        break;
      }
      case 'emphasise': {
        if (roleOf(op.target)) out.push(op);
        else dropped++;
        break;
      }
      case 'reveal':
        out.push(op);
        break;
    }
  }
  return { ops: out, dropped };
}
