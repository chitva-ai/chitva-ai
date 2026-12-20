/**
 * Constellation. A first bright star opens the story; sources become anchor
 * stars joined to it, the main idea a milky way that sweeps further across the
 * sky, directions become constellations, outcomes shine as bright stars,
 * possibilities cross as comets, and the reveal draws an orbit around it all.
 *
 * World units; y grows downwards; a low hill line sits at y = 420.
 */

import { bowed, clamp, lerp, pointAlong, polar, polylineLength } from './geometry';
import type { AddRequest, Coercion, ElementDraft, Grammar, GrammarContext, GrowthPatch } from './grammar';
import { connectionPath, embracingHull, growFromTip, jitter, labelBelow, pointElement } from './grammar-common';
import { byRole, clearance, findFreeSpot, labelFontSize, placeLabel, tipOf } from './layout';
import type { Motif, Point, SceneElement } from './schema';

const FIRST_STAR: Point = { x: 0, y: -80 };
const HILL_Y = 420;
const MOON_AT: Point = { x: -640, y: -520 };
const WAY_FROM: Point = { x: -820, y: 300 };
const WAY_TO: Point = { x: 860, y: -560 };
const CLUSTER_SLOTS: Point[] = [
  { x: 420, y: -260 },
  { x: -440, y: -280 },
  { x: 380, y: 180 },
  { x: -400, y: 170 },
  { x: 40, y: -520 },
  { x: 720, y: -20 },
  { x: -740, y: -60 },
  { x: 60, y: 300 },
];

/** The milky way follows one fixed arc; growth reveals more of it. */
function waySkeleton(fraction: number): Point[] {
  const full = bowed(WAY_FROM, WAY_TO, -0.16, 40);
  const n = Math.max(2, Math.round(full.length * clamp(fraction, 0.05, 1)));
  return full.slice(0, n);
}

const wayFraction = (way: SceneElement) => (way.skeleton ? (way.skeleton.length - 1) / 40 : 0.35);
const firstStar = (ctx: GrammarContext) => byRole(ctx.scene, 'origin')[0];
const wayOf = (ctx: GrammarContext) => byRole(ctx.scene, 'spine')[0];

/** A small constellation: 4–5 stars in a loose zig-zag around a free centre. */
function cluster(centre: Point, rng: () => number, scale = 1): Point[] {
  const n = 4 + Math.floor(rng() * 2);
  const start = rng() * 360;
  const pts: Point[] = [];
  for (let i = 0; i < n; i++) {
    const a = start + i * (360 / n) * 0.75 + jitter(rng, 18);
    const r = (60 + rng() * 55) * scale;
    pts.push(polar(centre, a, r));
  }
  return pts;
}

function frontier(ctx: GrammarContext): { base: Point; parent?: SceneElement } {
  const limbs = byRole(ctx.scene, 'limb');
  if (limbs.length) return { base: tipOf(limbs[limbs.length - 1]).point, parent: limbs[limbs.length - 1] };
  const star = firstStar(ctx);
  return { base: star?.position ?? FIRST_STAR, parent: star };
}

function halo(ctx: GrammarContext): ElementDraft | null {
  if (byRole(ctx.scene, 'limb').length < 2) return null;
  const pts: Point[] = [];
  for (const id of ctx.scene.order) {
    const el = ctx.scene.elements[id];
    if (!el || el.role === 'ground' || el.role === 'canopy' || el.role === 'spine') continue;
    if (el.skeleton) pts.push(...el.skeleton);
    else pts.push(el.position);
  }
  const hull = embracingHull(pts, 90);
  if (!hull) return null;
  const top = hull.outline.reduce((a, b) => (b.y < a.y ? b : a));
  return { role: 'canopy', motif: 'halo', concept: 'orbit', position: hull.centre, size: 40, rotation: 0, skeleton: hull.outline, tone: 'warm', labelAt: { x: top.x, y: top.y - 34 } };
}

export const constellationGrammar: Grammar = {
  id: 'constellation',
  nouns: {
    origin: 'first star',
    foundation: 'anchor stars',
    spine: 'milky way',
    limb: 'constellations',
    detail: 'stars',
    bloom: 'bright stars',
    sky: 'moon',
    companion: 'comets',
    canopy: 'orbit',
  },

  seed() {
    const skeleton: Point[] = [];
    for (let i = 0; i <= 24; i++) {
      const x = -1000 + (2000 * i) / 24;
      skeleton.push({ x, y: HILL_Y - 40 * Math.sin((i / 24) * Math.PI) * (0.6 + 0.4 * Math.sin(i * 0.9)) });
    }
    return [{ role: 'ground', motif: 'ground', concept: 'hills', position: { x: 0, y: HILL_Y }, size: 10, rotation: 0, skeleton, width: 2, tone: 'soft' }];
  },

  coerce(req, ctx): Coercion {
    const way = wayOf(ctx);
    switch (req.role) {
      case 'origin': {
        const star = firstStar(ctx);
        return star ? { kind: 'add', req: { ...req, role: 'foundation', anchor: star } } : { kind: 'add', req };
      }
      case 'spine':
        return way ? { kind: 'extend', target: way.id, amount: 0.6, concept: req.concept, label: req.label } : { kind: 'add', req };
      case 'canopy':
        return byRole(ctx.scene, 'limb').length >= 2 ? { kind: 'add', req } : { kind: 'add', req: { ...req, role: 'bloom' } };
      default:
        return { kind: 'add', req };
    }
  },

  place(req, ctx) {
    switch (req.role) {
      case 'origin':
        return { role: 'origin', motif: 'star', concept: req.concept, label: req.label, position: FIRST_STAR, size: 30, rotation: 0, tone: 'spark', labelAt: labelBelow(ctx, req.label, FIRST_STAR, 30, 'origin') };
      case 'foundation': {
        const from = req.anchor && !req.anchor.skeleton ? req.anchor : firstStar(ctx) ?? { position: FIRST_STAR, size: 20 } as SceneElement;
        const k = byRole(ctx.scene, 'foundation').length;
        const end = findFreeSpot(ctx.scene, from.position, 22, { angles: [150, 30, -150, -30, 100, -100, 180, 0].map((a) => a + k * 13), distances: [190, 250, 320] });
        const skeleton = [from.position, end];
        return { role: 'foundation', motif: 'chain', concept: req.concept, label: req.label, parentId: (from as SceneElement).id, position: from.position, size: 12, rotation: 0, skeleton, width: 2, tone: 'ink', labelAt: req.label ? placeLabel(ctx.scene, req.label, { x: end.x, y: end.y + 40 }, 'foundation') : undefined };
      }
      case 'spine': {
        const skeleton = waySkeleton(0.35);
        return { role: 'spine', motif: 'milkyway', concept: req.concept, label: req.label, position: WAY_FROM, size: 30, rotation: 0, skeleton, width: 90, tone: 'soft', labelAt: req.label ? placeLabel(ctx.scene, req.label, polar(pointAlong(skeleton, 0.6).point, 120, 110), 'spine') : undefined };
      }
      case 'limb': {
        const k = byRole(ctx.scene, 'limb').length;
        const anchor = req.anchor;
        const slot = anchor
          ? findFreeSpot(ctx.scene, anchor.skeleton ? tipOf(anchor).point : anchor.position, 110, { distances: [240, 320, 420] })
          : CLUSTER_SLOTS.find((p) => clearance(ctx.scene, p, 110) > 0) ?? findFreeSpot(ctx.scene, CLUSTER_SLOTS[k % CLUSTER_SLOTS.length], 110);
        const skeleton = cluster(slot, ctx.rng, anchor ? 0.8 : 1);
        const top = skeleton.reduce((a, b) => (b.y < a.y ? b : a));
        return { role: 'limb', motif: 'chain', concept: req.concept, label: req.label, parentId: anchor?.id, position: slot, size: 14, rotation: 0, skeleton, width: 2, tone: 'ink', labelAt: req.label ? placeLabel(ctx.scene, req.label, { x: slot.x, y: Math.max(...skeleton.map((p) => p.y)) + labelFontSize('limb') * 1.6 }, 'limb') ?? top : undefined };
      }
      case 'detail': {
        const base = req.anchor ? (req.anchor.skeleton ? pointAlong(req.anchor.skeleton, ctx.rng()).point : req.anchor.position) : frontier(ctx).base;
        const motif: Motif = req.symbol === 'spark' ? 'spark' : 'star';
        return pointElement(ctx, { role: 'detail', motif, concept: req.concept, label: req.label, parentId: req.anchor?.id, base, size: 9 + ctx.rng() * 4, angle: ctx.rng() * 360, distances: [36, 58, 84], tone: 'soft' });
      }
      case 'bloom': {
        const f = req.anchor ? { base: req.anchor.skeleton ? tipOf(req.anchor).point : req.anchor.position, parent: req.anchor } : frontier(ctx);
        return pointElement(ctx, { role: 'bloom', motif: req.symbol === 'spark' ? 'spark' : 'star', concept: req.concept, label: req.label, parentId: f.parent?.id, base: f.base, size: 26, angle: -60, distances: [70, 110, 160], tone: 'spark' });
      }
      case 'sky': {
        const hasMoon = byRole(ctx.scene, 'sky').some((s) => s.motif === 'moon');
        if (!hasMoon && req.symbol !== 'cloud') {
          return { role: 'sky', motif: 'moon', concept: req.concept, label: req.label, position: MOON_AT, size: 52, rotation: 0, tone: 'warm', labelAt: labelBelow(ctx, req.label, MOON_AT, 52, 'sky') };
        }
        return pointElement(ctx, { role: 'sky', motif: 'cloud', concept: req.concept, label: req.label, base: { x: 0, y: -620 }, size: 50, angle: 0, distances: [200, 420, 600], tone: 'soft' });
      }
      case 'companion': {
        const k = byRole(ctx.scene, 'companion').length;
        const start = { x: lerp(-700, 700, (k * 0.618 + 0.2) % 1), y: lerp(-640, -360, (k * 0.382) % 1) };
        const position = findFreeSpot(ctx.scene, start, 30, { distances: [0.1, 80, 160] });
        return { role: 'companion', motif: req.symbol === 'bird' || req.symbol === 'butterfly' ? req.symbol : 'comet', concept: req.concept, label: req.label, position, size: 30, rotation: -25 + jitter(ctx.rng, 10), tone: 'spark', labelAt: labelBelow(ctx, req.label, position, 30, 'companion') };
      }
      case 'canopy':
        return halo(ctx) ?? pointElement(ctx, { role: 'bloom', motif: 'star', concept: req.concept, label: req.label, base: frontier(ctx).base, size: 26, angle: -60, tone: 'spark' });
      default: {
        const anchor = req.anchor;
        const base = anchor ? (anchor.skeleton ? tipOf(anchor).point : anchor.position) : frontier(ctx).base;
        const motif: Motif = req.symbol ?? 'spark';
        return pointElement(ctx, { role: 'symbol', motif, concept: req.concept, label: req.label, parentId: anchor?.id, base, size: 38, angle: -90, distances: [90, 140, 200], tone: motif === 'spark' ? 'spark' : 'ink' });
      }
    }
  },

  extend(el, amount): GrowthPatch | null {
    if (!el.skeleton) return null;
    if (el.role === 'spine') {
      const f = wayFraction(el);
      if (f >= 1) return null;
      return { skeleton: waySkeleton(Math.min(1, f + 0.3 * amount)) };
    }
    if (el.motif === 'chain' && el.skeleton.length >= 2) {
      return { skeleton: growFromTip(el.skeleton, polylineLength(el.skeleton) / Math.max(1, el.skeleton.length - 1), 30).slice(0, el.skeleton.length + 1) };
    }
    return null;
  },

  connection: connectionPath,
  canopy: halo,
};
