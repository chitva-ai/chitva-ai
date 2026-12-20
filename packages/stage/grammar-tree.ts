/**
 * Tree of life. The story starts as a seed on the ground line; sources of
 * intelligence become roots, the main idea a trunk that grows as the
 * conversation does, directions become branches, and outcomes blossom. The
 * whole tree is only visible once enough has been said: it is earned, never
 * drawn up front.
 *
 * World units; y grows downwards; the ground line is y = 0.
 */

import { bowed, clamp, lerp, pointAlong, polar, polylineLength } from './geometry';
import type { AddRequest, Coercion, ElementDraft, Grammar, GrammarContext, GrowthPatch } from './grammar';
import {
  angleTo,
  childCount,
  connectionPath,
  detailOnSkeleton,
  embracingHull,
  fan,
  growFromTip,
  jitter,
  labelBelow,
  pointElement,
} from './grammar-common';
import { byRole, childrenOf, clearance, labelFontSize, placeLabel, tipOf } from './layout';
import type { Motif, Point, SceneElement, SymbolId } from './schema';

const TRUNK_START = 140;
const TRUNK_MAX = 660;
const TRUNK_STEP = 170;
const SUN_AT: Point = { x: 560, y: -820 };
const CLOUD_SLOTS: Point[] = [
  { x: -560, y: -760 },
  { x: -230, y: -980 },
  { x: 250, y: -1010 },
  { x: -780, y: -520 },
  { x: 800, y: -560 },
];
const SKY_ARC = { centre: { x: 0, y: -600 }, radius: 640 };
const COMPANION_ANGLES = [-28, -152, -50, -130, -8, -172, -74, -106, -18, -162];
const ROOT_ANGLES = [72, 112, 40, 140, 92, 20, 160, 56, 126, 30, 150];

/** Trunk centre line as a function of height: absolute in y, so growth never reshapes what is drawn. */
const wave = (y: number) => 14 * Math.sin(y * 0.0062 + 0.6) + 7 * Math.sin(y * 0.019 + 1.3);
const trunkX = (y: number) => wave(y) - wave(0);
const trunkWidth = (height: number) => 18 + height * 0.1;

function trunkSkeleton(height: number): Point[] {
  const steps = Math.max(4, Math.ceil(height / 40));
  const pts: Point[] = [];
  for (let i = 0; i <= steps; i++) {
    const y = (-height * i) / steps;
    pts.push({ x: trunkX(y), y });
  }
  return pts;
}

const heightOf = (trunk: SceneElement) => -(trunk.skeleton?.[trunk.skeleton.length - 1]?.y ?? -TRUNK_START);

/** A curve from a to b that bows upwards, like a branch reaching for light. */
function reachingCurve(a: Point, b: Point, amount: number): Point[] {
  const up = bowed(a, b, amount, 10);
  const down = bowed(a, b, -amount, 10);
  const lift = (pts: Point[]) => pts[5].y;
  return lift(up) < lift(down) ? up : down;
}

const spineOf = (ctx: GrammarContext) => byRole(ctx.scene, 'spine')[0];
const originOf = (ctx: GrammarContext) => byRole(ctx.scene, 'origin')[0];

function bloomMotif(symbol: SymbolId | undefined): Motif {
  return symbol && ['blossom', 'fruit', 'bud', 'star'].includes(symbol) ? symbol : 'blossom';
}

function detailMotif(symbol: SymbolId | undefined): Motif {
  return symbol && ['leaf', 'bud', 'blossom', 'fruit', 'star', 'spark'].includes(symbol) ? symbol : 'leaf';
}

/* ── Placement per role ─────────────────────────────────────────────────── */

function placeOrigin(req: AddRequest, ctx: GrammarContext): ElementDraft {
  const position = { x: 0, y: -14 };
  return {
    role: 'origin',
    motif: req.symbol === 'sprout' ? 'sprout' : 'seed',
    concept: req.concept,
    label: req.label,
    position,
    size: 18,
    rotation: -8,
    tone: 'warm',
    labelAt: req.label ? placeLabel(ctx.scene, req.label, { x: 118, y: -20 }, 'origin') : undefined,
  };
}

function placeRoot(req: AddRequest, ctx: GrammarContext): ElementDraft {
  const parent = req.anchor?.role === 'foundation' ? req.anchor : undefined;
  let start: Point;
  let angle: number;
  let length: number;
  let width: number;
  if (parent?.skeleton) {
    const k = childCount(ctx, parent, 'foundation');
    const t = 0.45 + 0.15 * (k % 2);
    const at = pointAlong(parent.skeleton, t);
    start = at.point;
    const heading = (Math.atan2(at.tangent.y, at.tangent.x) * 180) / Math.PI;
    angle = heading + (k % 2 === 0 ? 30 : -30);
    length = polylineLength(parent.skeleton) * 0.55;
    width = (parent.width ?? 9) * 0.6;
  } else {
    const roots = byRole(ctx.scene, 'foundation').filter((r) => !r.parentId || ctx.scene.elements[r.parentId]?.role !== 'foundation');
    const used = roots.map((r) => (r.skeleton ? angleTo(r.skeleton[0], r.skeleton[r.skeleton.length - 1]) : 90));
    angle = ROOT_ANGLES.reduce(
      (best, a) => {
        const gap = Math.min(...used.map((u) => Math.abs(u - a)), 999);
        return gap > best.gap + 0.01 ? { a, gap } : best;
      },
      { a: ROOT_ANGLES[0], gap: -1 }
    ).a;
    angle += jitter(ctx.rng, 4);
    start = { x: Math.cos((angle * Math.PI) / 180) * 6, y: 5 };
    length = 190 + ctx.rng() * 70 - Math.abs(angle - 90) * 0.5;
    width = 11;
  }
  const end = polar(start, angle, length);
  const skeleton = bowed(start, end, jitter(ctx.rng, 0.16), 10);
  const t = tipOf({ skeleton } as SceneElement);
  return {
    role: 'foundation',
    motif: 'root',
    concept: req.concept,
    label: req.label,
    parentId: parent?.id ?? originOf(ctx)?.id,
    position: start,
    size: 10,
    rotation: 0,
    skeleton,
    width,
    tone: 'ink',
    labelAt: req.label ? placeLabel(ctx.scene, req.label, polar(t.point, t.angle, labelFontSize('foundation') * 1.4), 'foundation') : undefined,
  };
}

function placeTrunk(req: AddRequest, ctx: GrammarContext): ElementDraft {
  const skeleton = trunkSkeleton(TRUNK_START);
  return {
    role: 'spine',
    motif: 'trunk',
    concept: req.concept,
    label: req.label,
    parentId: originOf(ctx)?.id,
    position: { x: 0, y: 0 },
    size: 20,
    rotation: 0,
    skeleton,
    width: trunkWidth(TRUNK_START),
    tone: 'ink',
    labelAt: req.label ? placeLabel(ctx.scene, req.label, { x: -trunkWidth(TRUNK_START) / 2 - 130, y: -TRUNK_START * 0.7 }, 'spine') : undefined,
  };
}

function branchFromTrunk(req: AddRequest, trunk: SceneElement, ctx: GrammarContext): ElementDraft {
  const limbs = childrenOf(ctx.scene, trunk.id, 'limb');
  const sideOf = (l: SceneElement) => (l.skeleton && l.skeleton[l.skeleton.length - 1].x >= l.position.x ? 1 : -1);
  const right = limbs.filter((l) => sideOf(l) === 1).length;
  const left = limbs.length - right;
  const side = right > left ? -1 : right < left ? 1 : limbs.length % 4 === 0 ? 1 : -1;

  // Find a free height on that side; the trunk grows to make room if it must.
  let current = trunk;
  let attachY = 0;
  let crown = false;
  for (let attempt = 0; attempt < 4; attempt++) {
    const h = heightOf(current);
    let best = { y: -h * 0.6, score: -1 };
    for (const f of [0.5, 0.6, 0.7, 0.8, 0.9, 0.97]) {
      const y = -h * f;
      const same = limbs.filter((l) => sideOf(l) === side).map((l) => Math.abs(l.position.y - y));
      const other = limbs.filter((l) => sideOf(l) !== side).map((l) => Math.abs(l.position.y - y) * 2.2);
      const score = Math.min(999, ...same, ...other);
      if (score > best.score) best = { y, score };
    }
    attachY = best.y;
    if (best.score >= 75) break;
    if (h >= TRUNK_MAX) {
      crown = true;
      attachY = -h;
      break;
    }
    current = ctx.grow(trunk.id, 0.7, 'grew to make room for a new branch') ?? current;
  }

  const h = heightOf(current);
  const u = clamp(-attachY / 600, 0, 1);
  const baseAngle = crown ? -90 + side * (22 + ctx.rng() * 12) : side === 1 ? lerp(-14, -58, u) : -180 - lerp(-14, -58, u);
  const angle = baseAngle + jitter(ctx.rng, 6);
  const length = (crown ? 220 : lerp(340, 230, u)) + ctx.rng() * 40;
  const w = trunkWidth(h);
  const start = { x: trunkX(attachY) + side * w * 0.4, y: attachY };
  const end = polar(start, angle, length);
  const skeleton = reachingCurve(start, end, 0.12 + ctx.rng() * 0.06);
  const t = tipOf({ skeleton } as SceneElement);
  return {
    role: 'limb',
    motif: 'branch',
    concept: req.concept,
    label: req.label,
    parentId: trunk.id,
    position: start,
    size: 12,
    rotation: 0,
    skeleton,
    width: Math.max(8, w * 0.42),
    tone: 'ink',
    labelAt: req.label ? placeLabel(ctx.scene, req.label, polar(t.point, t.angle, labelFontSize('limb') * 1.5), 'limb') : undefined,
  };
}

function branchFromBranch(req: AddRequest, parent: SceneElement, ctx: GrammarContext): ElementDraft {
  const skeleton0 = parent.skeleton ?? [parent.position];
  const k = childCount(ctx, parent, 'limb');
  const t = k % 2 === 0 ? 0.62 : 0.42;
  const at = pointAlong(skeleton0, t);
  const heading = (Math.atan2(at.tangent.y, at.tangent.x) * 180) / Math.PI;
  const towardsUp = heading > -90 ? -1 : 1;
  const angle = heading + towardsUp * (k % 2 === 0 ? 34 : -22) + jitter(ctx.rng, 5);
  const length = polylineLength(skeleton0) * (0.5 + ctx.rng() * 0.12);
  const end = polar(at.point, angle, length);
  const skeleton = reachingCurve(at.point, end, 0.1);
  const tp = tipOf({ skeleton } as SceneElement);
  return {
    role: 'limb',
    motif: 'branch',
    concept: req.concept,
    label: req.label,
    parentId: parent.id,
    position: at.point,
    size: 10,
    rotation: 0,
    skeleton,
    width: Math.max(5, (parent.width ?? 10) * 0.6),
    tone: 'ink',
    labelAt: req.label ? placeLabel(ctx.scene, req.label, polar(tp.point, tp.angle, labelFontSize('limb') * 1.4), 'limb') : undefined,
  };
}

/** Where new growth is happening: the newest branch tip, else the trunk top, else the seed. */
function frontier(ctx: GrammarContext): { base: Point; angle: number; parent?: SceneElement } {
  const limbs = byRole(ctx.scene, 'limb');
  const newest = limbs[limbs.length - 1];
  if (newest) {
    const t = tipOf(newest);
    return { base: t.point, angle: t.angle, parent: newest };
  }
  const spine = spineOf(ctx);
  if (spine) {
    const t = tipOf(spine);
    return { base: t.point, angle: -90, parent: spine };
  }
  const origin = originOf(ctx);
  return { base: origin?.position ?? { x: 0, y: -14 }, angle: -90, parent: origin };
}

function placeSymbol(req: AddRequest, ctx: GrammarContext): ElementDraft {
  const anchor = req.anchor;
  const size = 40;
  const motif: Motif = req.symbol ?? 'spark';
  const tone = motif === 'spark' || motif === 'sun' || motif === 'lightbulb' ? 'spark' : 'ink';
  const above = (p: Point) => p.y < -size * 0.9;
  const base = { role: 'symbol' as const, motif, concept: req.concept, label: req.label, size, tone, within: anchor?.role === 'foundation' ? undefined : above } as const;
  if (!anchor) {
    const f = frontier(ctx);
    return pointElement(ctx, { ...base, parentId: f.parent?.id, base: f.base, angle: f.angle, distances: [80, 120, 170, 230] });
  }
  switch (anchor.role) {
    case 'origin':
      return pointElement(ctx, { ...base, parentId: anchor.id, base: anchor.position, angle: [-166, -14, -150, -30][childCount(ctx, anchor) % 4], distances: [200, 260, 320] });
    case 'foundation':
    case 'limb': {
      const t = tipOf(anchor);
      return pointElement(ctx, { ...base, parentId: anchor.id, base: t.point, angle: t.angle, distances: [62, 96, 140] });
    }
    case 'spine': {
      const h = heightOf(anchor);
      const k = childCount(ctx, anchor, 'symbol');
      const y = -h * (0.3 + ((k * 0.37) % 0.6));
      const side = k % 2 === 0 ? -1 : 1;
      const p = { x: trunkX(y), y };
      return pointElement(ctx, { ...base, parentId: anchor.id, base: p, angle: side === 1 ? 0 : 180, distances: [trunkWidth(h) / 2 + 70, trunkWidth(h) / 2 + 130, trunkWidth(h) / 2 + 200] });
    }
    default:
      return pointElement(ctx, { ...base, parentId: anchor.id, base: anchor.position, angle: anchor.position.y < -400 ? 120 : -90, distances: [anchor.size + 70, anchor.size + 120, anchor.size + 180] });
  }
}

function detailTarget(anchor: SceneElement | undefined, ctx: GrammarContext): SceneElement | undefined {
  if (anchor && (anchor.role === 'limb' || anchor.role === 'spine')) return anchor;
  if (anchor && anchor.role !== 'foundation' && anchor.role !== 'ground' && anchor.role !== 'canopy') return anchor;
  // Leaves grow where there is light: the least-leafy branch, else the trunk.
  const limbs = byRole(ctx.scene, 'limb');
  if (limbs.length) return [...limbs].sort((a, b) => childCount(ctx, a, 'detail') - childCount(ctx, b, 'detail'))[0];
  return spineOf(ctx) ?? originOf(ctx);
}

function placeDetail(req: AddRequest, ctx: GrammarContext): ElementDraft {
  const motif = detailMotif(req.symbol);
  const size = motif === 'leaf' ? 18 + ctx.rng() * 5 : 14 + ctx.rng() * 4;
  const target = detailTarget(req.anchor, ctx);
  const tone = motif === 'spark' || motif === 'star' ? 'spark' : 'warm';
  if (target?.skeleton && (target.role === 'limb' || target.role === 'spine')) {
    const k = childCount(ctx, target, 'detail');
    const range: [number, number] = target.role === 'spine' ? [0.62, 1] : [0.3, 1];
    const { position, rotation } = detailOnSkeleton(target, k, size, range, ctx);
    return {
      role: 'detail',
      motif,
      concept: req.concept,
      label: req.label,
      parentId: target.id,
      position,
      size,
      rotation,
      tone,
      labelAt: labelBelow(ctx, req.label, position, size, 'detail'),
    };
  }
  const base = target?.position ?? { x: 0, y: -40 };
  return pointElement(ctx, {
    role: 'detail',
    motif,
    concept: req.concept,
    label: req.label,
    parentId: target?.id,
    base,
    size,
    angle: -90 + childCount(ctx, target ?? ({ id: '' } as SceneElement)) * 47,
    distances: [(target?.size ?? 20) + size + 6, (target?.size ?? 20) + size * 2.6],
    tone,
  });
}

function placeBloom(req: AddRequest, ctx: GrammarContext): ElementDraft {
  const motif = bloomMotif(req.symbol);
  const size = 26 + ctx.rng() * 6;
  let target = req.anchor?.role === 'limb' ? req.anchor : undefined;
  if (!target) {
    const limbs = byRole(ctx.scene, 'limb');
    target = [...limbs].sort((a, b) => childCount(ctx, a, 'bloom') - childCount(ctx, b, 'bloom') || (b.position.y - a.position.y))[0];
  }
  const host = target ?? spineOf(ctx);
  if (host?.skeleton) {
    const k = childCount(ctx, host, 'bloom');
    // Try spots along the branch (sides alternate) and keep the one with the most room.
    let position = host.skeleton[host.skeleton.length - 1];
    let room = -Infinity;
    for (const [i, t] of [0.8, 0.62, 0.9, 0.7, 0.52, 0.96].entries()) {
      const at = pointAlong(host.skeleton, t);
      const side = (k + i) % 2 === 0 ? 1 : -1;
      const n = { x: -at.tangent.y * side, y: at.tangent.x * side };
      const off = (host.width ?? 10) * (1 - t * 0.7) * 0.5 + size * 0.9;
      const p = { x: at.point.x + n.x * off, y: at.point.y + n.y * off };
      const r = clearance(ctx.scene, p, size * 0.75, host.id);
      if (r > room) {
        room = r;
        position = p;
      }
      if (r > 6) break;
    }
    return {
      role: 'bloom',
      motif,
      concept: req.concept,
      label: req.label,
      parentId: host.id,
      position,
      size,
      rotation: jitter(ctx.rng, 20),
      tone: 'warm',
      labelAt: labelBelow(ctx, req.label, position, size, 'bloom'),
    };
  }
  const f = frontier(ctx);
  return pointElement(ctx, { role: 'bloom', motif, concept: req.concept, label: req.label, parentId: f.parent?.id, base: f.base, size, angle: -90, tone: 'warm' });
}

function placeSky(req: AddRequest, ctx: GrammarContext): ElementDraft {
  const skies = byRole(ctx.scene, 'sky');
  const hasSun = skies.some((s) => s.motif === 'sun');
  const motif: Motif = req.symbol === 'moon' || req.symbol === 'cloud' || req.symbol === 'star' ? req.symbol : !hasSun ? 'sun' : 'cloud';
  if (motif === 'sun' && !hasSun) {
    const size = 64;
    return {
      role: 'sky',
      motif,
      concept: req.concept,
      label: req.label,
      position: SUN_AT,
      size,
      rotation: 0,
      tone: 'spark',
      labelAt: req.label ? placeLabel(ctx.scene, req.label, { x: SUN_AT.x, y: SUN_AT.y + size + 52 }, 'sky') : undefined,
    };
  }
  const size = motif === 'cloud' ? 58 : 40;
  const slot = CLOUD_SLOTS.find((p) => clearance(ctx.scene, p, size) > 20) ?? CLOUD_SLOTS[skies.length % CLOUD_SLOTS.length];
  return {
    role: 'sky',
    motif,
    concept: req.concept,
    label: req.label,
    position: slot,
    size,
    rotation: 0,
    tone: motif === 'cloud' ? 'soft' : 'spark',
    labelAt: labelBelow(ctx, req.label, slot, size * 0.6, 'sky'),
  };
}

function placeCompanion(req: AddRequest, ctx: GrammarContext): ElementDraft {
  const existing = byRole(ctx.scene, 'companion').length;
  const motif: Motif = req.symbol === 'butterfly' || req.symbol === 'bird' ? req.symbol : existing % 2 === 0 ? 'bird' : 'butterfly';
  const size = motif === 'bird' ? 30 : 24;
  const spine = spineOf(ctx);
  const h = spine ? heightOf(spine) : TRUNK_START;
  const centre = { x: SKY_ARC.centre.x, y: Math.min(-200, -h * 0.9) };
  const radius = lerp(320, SKY_ARC.radius, clamp(h / TRUNK_MAX, 0, 1));
  const slots = COMPANION_ANGLES.map((a) => polar(centre, a, radius + jitter(ctx.rng, 30)));
  const position = slots.find((p) => clearance(ctx.scene, p, size) > 40) ?? slots.find((p) => clearance(ctx.scene, p, size) > 0) ?? slots[existing % slots.length];
  return {
    role: 'companion',
    motif,
    concept: req.concept,
    label: req.label,
    position,
    size,
    rotation: jitter(ctx.rng, 14),
    tone: 'ink',
    labelAt: labelBelow(ctx, req.label, position, size, 'companion'),
  };
}

function canopy(ctx: GrammarContext): ElementDraft | null {
  const limbs = byRole(ctx.scene, 'limb');
  const spine = spineOf(ctx);
  if (limbs.length < 2 || !spine) return null;
  const pts: Point[] = [];
  for (const l of limbs) pts.push(...(l.skeleton ?? []));
  for (const role of ['detail', 'bloom'] as const) {
    for (const el of byRole(ctx.scene, role)) {
      const parent = el.parentId ? ctx.scene.elements[el.parentId] : undefined;
      if (parent && (parent.role === 'limb' || parent.role === 'spine')) pts.push(el.position);
    }
  }
  pts.push(tipOf(spine).point);
  const hull = embracingHull(pts.filter((p) => p.y < -60), 70);
  if (!hull) return null;
  const top = hull.outline.reduce((a, b) => (b.y < a.y ? b : a));
  return {
    role: 'canopy',
    motif: 'canopy',
    concept: 'canopy',
    position: hull.centre,
    size: 40,
    rotation: 0,
    skeleton: hull.outline,
    tone: 'warm',
    labelAt: { x: top.x, y: top.y - 36 },
  };
}

/**
 * Branch-to-branch vines run like garlands around the outside of the crown
 * instead of cutting across it; everything else bows away from the trunk.
 */
function treeConnection(from: SceneElement, to: SceneElement, kind: 'vine' | 'light' | 'thread', ctx: GrammarContext): Point[] {
  const centre = { x: 0, y: -380 };
  if (kind === 'vine' && from.role === 'limb' && to.role === 'limb' && from.skeleton && to.skeleton) {
    const a = tipOf(from).point;
    const b = tipOf(to).point;
    const ra = Math.hypot(a.x - centre.x, a.y - centre.y);
    const rb = Math.hypot(b.x - centre.x, b.y - centre.y);
    const aa = Math.atan2(a.y - centre.y, a.x - centre.x);
    let ab = Math.atan2(b.y - centre.y, b.x - centre.x);
    // Go round the top of the crown, the way a garland hangs over a tree.
    if (Math.abs(ab - aa) > Math.PI) ab += ab < aa ? Math.PI * 2 : -Math.PI * 2;
    const pts: Point[] = [];
    const n = 18;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const ang = aa + (ab - aa) * t;
      const r = lerp(ra, rb, t) * (1 + 0.16 * Math.sin(t * Math.PI)) + jitter(ctx.rng, 3);
      pts.push({ x: centre.x + Math.cos(ang) * r, y: centre.y + Math.sin(ang) * r });
    }
    return pts;
  }
  return connectionPath(from, to, kind, ctx, centre);
}

/* ── Grammar ────────────────────────────────────────────────────────────── */

export const treeGrammar: Grammar = {
  id: 'tree',
  nouns: {
    origin: 'seed',
    foundation: 'roots',
    spine: 'trunk',
    limb: 'branches',
    detail: 'leaves',
    bloom: 'blossoms',
    sky: 'sun',
    companion: 'birds',
    canopy: 'canopy',
  },

  seed() {
    const skeleton: Point[] = [];
    for (let i = 0; i <= 24; i++) {
      const x = -660 + (1320 * i) / 24;
      skeleton.push({ x, y: 4 * Math.sin(x * 0.011) + 3 * Math.sin(x * 0.031 + 1) });
    }
    return [
      {
        role: 'ground',
        motif: 'ground',
        concept: 'ground',
        position: { x: 0, y: 0 },
        size: 10,
        rotation: 0,
        skeleton,
        width: 2,
        tone: 'soft',
      },
    ];
  },

  coerce(req, ctx): Coercion {
    const spine = spineOf(ctx);
    switch (req.role) {
      case 'origin':
        // One seed per story; later "origins" become sparks around it.
        return originOf(ctx) ? { kind: 'add', req: { ...req, role: 'symbol', symbol: req.symbol ?? 'spark', anchor: originOf(ctx) } } : { kind: 'add', req };
      case 'spine':
        return spine ? { kind: 'extend', target: spine.id, amount: 0.7, concept: req.concept, label: req.label } : { kind: 'add', req };
      case 'limb':
        // The first direction of the story becomes the trunk itself.
        return spine ? { kind: 'add', req } : { kind: 'add', req: { ...req, role: 'spine' } };
      case 'canopy':
        return byRole(ctx.scene, 'limb').length >= 2 ? { kind: 'add', req } : { kind: 'add', req: { ...req, role: 'bloom' } };
      default:
        return { kind: 'add', req };
    }
  },

  place(req, ctx) {
    switch (req.role) {
      case 'origin':
        return placeOrigin(req, ctx);
      case 'foundation':
        return placeRoot(req, ctx);
      case 'spine':
        return placeTrunk(req, ctx);
      case 'limb': {
        const spine = spineOf(ctx)!;
        return req.anchor?.role === 'limb' ? branchFromBranch(req, req.anchor, ctx) : branchFromTrunk(req, spine, ctx);
      }
      case 'detail':
        return placeDetail(req, ctx);
      case 'bloom':
        return placeBloom(req, ctx);
      case 'sky':
        return placeSky(req, ctx);
      case 'companion':
        return placeCompanion(req, ctx);
      case 'canopy':
        return canopy(ctx) ?? placeBloom({ ...req, role: 'bloom' }, ctx);
      default:
        return placeSymbol(req, ctx);
    }
  },

  extend(el, amount): GrowthPatch | null {
    if (!el.skeleton) return null;
    if (el.role === 'spine') {
      const h = heightOf(el);
      if (h >= TRUNK_MAX) return null;
      const next = Math.min(TRUNK_MAX, h + TRUNK_STEP * amount);
      return { skeleton: trunkSkeleton(next), width: trunkWidth(next) };
    }
    const length = polylineLength(el.skeleton);
    const extra = length * 0.35 * amount;
    const curl = el.role === 'limb' ? (tipOf(el).angle > -90 ? -18 : 18) : 12;
    const skeleton = growFromTip(el.skeleton, extra, curl);
    return skeleton === el.skeleton ? null : { skeleton };
  },

  connection: treeConnection,
  canopy,
};

/** Exposed for tests. */
export const treeInternals = { trunkSkeleton, trunkX, TRUNK_MAX, TRUNK_START, fan };
