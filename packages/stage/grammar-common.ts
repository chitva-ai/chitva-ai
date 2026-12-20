/**
 * Placement moves that every grammar shares: symbols around an anchor, small
 * details along a skeleton, connections, the embracing hull, and growing a
 * skeleton from its tip.
 */

import { bowed, clamp, convexHull, DEG, lerp, pointAlong, polar, polylineLength } from './geometry';
import type { ElementDraft, GrammarContext } from './grammar';
import { childrenOf, connectionPoint, findFreeSpot, labelFontSize, placeLabel, tipOf } from './layout';
import type { ConnectionKind, Motif, Point, Role, SceneElement, Tone } from './schema';

/** Angles fanning out from a preferred direction (degrees, screen space). */
export function fan(preferred: number): number[] {
  return [0, -30, 30, -60, 60, -100, 100, 150, -150, 180].map((d) => preferred + d);
}

export const jitter = (rng: () => number, amount: number) => (rng() - 0.5) * 2 * amount;

/** Lettering under a point-shaped element, nudged clear of other labels. */
export function labelBelow(ctx: GrammarContext, label: string | undefined, at: Point, size: number, role: Role): Point | undefined {
  if (!label) return undefined;
  return placeLabel(ctx.scene, label, { x: at.x, y: at.y + size + labelFontSize(role) * 0.95 }, role);
}

/** A symbol-like element near an anchor point, in the first free direction. */
export function pointElement(
  ctx: GrammarContext,
  opts: {
    role: Role;
    motif: Motif;
    concept: string;
    label?: string;
    parentId?: string;
    base: Point;
    size: number;
    angle?: number;
    distances?: number[];
    tone?: Tone;
    within?: (p: Point) => boolean;
  }
): ElementDraft {
  const angles = opts.angle === undefined ? undefined : fan(opts.angle);
  const position = findFreeSpot(ctx.scene, opts.base, opts.size, {
    angles,
    distances: opts.distances,
    within: opts.within,
  });
  return {
    role: opts.role,
    motif: opts.motif,
    concept: opts.concept,
    label: opts.label,
    parentId: opts.parentId,
    position,
    size: opts.size,
    rotation: jitter(ctx.rng, 8),
    tone: opts.tone ?? 'ink',
    labelAt: labelBelow(ctx, opts.label, position, opts.size, opts.role),
  };
}

/** Small detail (leaf, bud, star) on the k-th slot along a skeleton, alternating sides. */
export function detailOnSkeleton(
  el: SceneElement,
  k: number,
  size: number,
  range: [number, number],
  ctx: GrammarContext
): { position: Point; rotation: number } {
  const skeleton = el.skeleton ?? [el.position];
  const t = lerp(range[0], range[1], ((k * 0.6180339887 + 0.2) % 1));
  const { point, tangent } = pointAlong(skeleton, t);
  const side = k % 2 === 0 ? 1 : -1;
  const normal = { x: -tangent.y * side, y: tangent.x * side };
  const halfWidth = ((el.width ?? 8) * (1 - t * 0.6)) / 2;
  const offset = halfWidth + size * 0.85;
  const position = { x: point.x + normal.x * offset, y: point.y + normal.y * offset };
  // Point outward and a little forward along the growth direction.
  const dir = { x: normal.x + tangent.x * 0.7, y: normal.y + tangent.y * 0.7 };
  const rotation = (Math.atan2(dir.y, dir.x) * 180) / Math.PI + 90 + jitter(ctx.rng, 10);
  return { position, rotation };
}

/** Number of existing children of a role on an element (for slot counting). */
export const childCount = (ctx: GrammarContext, el: SceneElement, role?: Role) => childrenOf(ctx.scene, el.id, role).length;

/** A connection path: light travels straight, vines and threads bow. */
export function connectionPath(from: SceneElement, to: SceneElement, kind: ConnectionKind, ctx: GrammarContext, centre?: Point): Point[] {
  const a = connectionPoint(from);
  const b = connectionPoint(to);
  let sign = ctx.rng() < 0.5 ? -1 : 1;
  if (centre) {
    // Bow away from the composition's centre, so connections read as garlands, not a web.
    const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const n = { x: -(b.y - a.y), y: b.x - a.x };
    sign = (m.x - centre.x) * n.x + (m.y - centre.y) * n.y >= 0 ? 1 : -1;
  }
  const bend = kind === 'light' ? 0.03 * sign : kind === 'vine' ? (0.18 + ctx.rng() * 0.1) * sign : 0.1 * sign;
  // Start and end just outside each element so lines meet shapes, not cover them.
  const inset = (el: SceneElement, p: Point, q: Point) => {
    if (el.skeleton) return p;
    const d = Math.hypot(q.x - p.x, q.y - p.y) || 1;
    const r = Math.min(el.size * 0.9, d * 0.3);
    return { x: p.x + ((q.x - p.x) / d) * r, y: p.y + ((q.y - p.y) / d) * r };
  };
  return bowed(inset(from, a, b), inset(to, b, a), bend, 16);
}

/** A smooth, padded blob around a set of points (canopy, halo). */
export function embracingHull(points: Point[], pad: number): { centre: Point; outline: Point[] } | null {
  if (points.length < 3) return null;
  const hull = convexHull(points);
  if (hull.length < 3) return null;
  const centre = {
    x: hull.reduce((s, p) => s + p.x, 0) / hull.length,
    y: hull.reduce((s, p) => s + p.y, 0) / hull.length,
  };
  // Resample the hull evenly, then push every point outward by `pad`.
  const closed = [...hull, hull[0]];
  const total = polylineLength(closed);
  const n = clamp(Math.round(total / 60), 18, 48);
  const outline: Point[] = [];
  for (let i = 0; i < n; i++) {
    const { point } = pointAlong(closed, i / n);
    const dx = point.x - centre.x;
    const dy = point.y - centre.y;
    const d = Math.hypot(dx, dy) || 1;
    outline.push({ x: point.x + (dx / d) * pad, y: point.y + (dy / d) * pad });
  }
  return { centre, outline };
}

/**
 * Lengthens a skeleton from its tip, curling gently by `curl` degrees, never
 * past `maxLength`: repeated extends would otherwise grow it (and its point
 * count) without bound. Returns the skeleton unchanged at the cap.
 */
export function growFromTip(skeleton: Point[], extra: number, curl: number, maxLength = MAX_LIMB_LENGTH): Point[] {
  extra = Math.min(extra, maxLength - polylineLength(skeleton));
  if (skeleton.length < 2 || extra <= 1) return skeleton;
  const { point, tangent } = pointAlong(skeleton, 1);
  const start = (Math.atan2(tangent.y, tangent.x) * 180) / Math.PI;
  const steps = Math.max(2, Math.round(extra / 35));
  const out = [...skeleton];
  let p = point;
  for (let i = 1; i <= steps; i++) {
    p = polar(p, start + (curl * i) / steps, extra / steps);
    out.push(p);
  }
  return out;
}

/** The longest a branch or stream may grow: about the trunk's full height. */
export const MAX_LIMB_LENGTH = 700;

/** Direction (degrees) from a to b. */
export const angleTo = (a: Point, b: Point) => Math.atan2(b.y - a.y, b.x - a.x) / DEG;

/** Tip point and heading for growth that continues an element. */
export const tip = tipOf;
