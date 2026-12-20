/**
 * River journey. A spring below the hills starts the story; sources become
 * hills on the horizon, the main idea a river that flows further right as the
 * conversation goes on, directions join as tributaries, outcomes float as
 * lotuses and boats, and the reveal opens into the sea.
 *
 * World units; y grows downwards; the river runs around y = 0.
 */

import { clamp, lerp, pointAlong, polar, polylineLength } from './geometry';
import type { AddRequest, Coercion, ElementDraft, Grammar, GrammarContext, GrowthPatch } from './grammar';
import { childCount, connectionPath, detailOnSkeleton, growFromTip, jitter, labelBelow, pointElement } from './grammar-common';
import { byRole, childrenOf, clearance, labelFontSize, placeLabel, tipOf } from './layout';
import type { Motif, Point, SceneElement } from './schema';

const SOURCE: Point = { x: -760, y: -30 };
const REACH_START = -430;
const REACH_MAX = 820;
const REACH_STEP = 300;
const HORIZON_Y = -330;
const SUN_AT: Point = { x: 640, y: -560 };
const HILL_SLOTS: Point[] = [
  { x: -820, y: HORIZON_Y },
  { x: -620, y: HORIZON_Y },
  { x: -980, y: HORIZON_Y + 10 },
  { x: -440, y: HORIZON_Y },
  { x: -260, y: HORIZON_Y + 6 },
  { x: -1120, y: HORIZON_Y + 16 },
];
const CLOUD_SLOTS: Point[] = [
  { x: -360, y: -560 },
  { x: 160, y: -600 },
  { x: -760, y: -560 },
  { x: 420, y: -680 },
];

const riverY = (x: number) => 46 * Math.sin(x * 0.0045 + 0.4) + 18 * Math.sin(x * 0.013);

function riverSkeleton(reach: number): Point[] {
  const pts: Point[] = [SOURCE];
  const steps = Math.max(4, Math.ceil((reach - SOURCE.x) / 40));
  for (let i = 1; i <= steps; i++) {
    const x = SOURCE.x + ((reach - SOURCE.x) * i) / steps;
    pts.push({ x, y: riverY(x) - riverY(SOURCE.x) + SOURCE.y });
  }
  return pts;
}

const reachOf = (river: SceneElement) => river.skeleton?.[river.skeleton.length - 1]?.x ?? REACH_START;
const riverOf = (ctx: GrammarContext) => byRole(ctx.scene, 'spine')[0];
const springOf = (ctx: GrammarContext) => byRole(ctx.scene, 'origin')[0];

function placeStream(req: AddRequest, river: SceneElement, ctx: GrammarContext): ElementDraft {
  const streams = childrenOf(ctx.scene, river.id, 'limb');
  const side = streams.length % 2 === 0 ? -1 : 1; // above, then below the river
  let current = river;
  let joinX = 0;
  for (let attempt = 0; attempt < 4; attempt++) {
    const reach = reachOf(current);
    const candidates = [0.35, 0.5, 0.65, 0.8, 0.92].map((f) => lerp(SOURCE.x + 120, reach, f));
    const scored = candidates.map((x) => ({
      x,
      score: Math.min(999, ...streams.map((s) => Math.abs(s.position.x - x) * (Math.sign(s.skeleton![1].y - s.position.y) === side ? 1 : 2))),
    }));
    const best = scored.reduce((a, b) => (b.score > a.score ? b : a));
    joinX = best.x;
    if (best.score >= 150 || reach >= REACH_MAX) break;
    current = ctx.grow(river.id, 0.8, 'flowed further to meet a new stream') ?? current;
  }
  const join = pointAlong(current.skeleton!, clamp((joinX - SOURCE.x) / (reachOf(current) - SOURCE.x), 0, 1)).point;
  const angle = side === -1 ? -128 + jitter(ctx.rng, 10) : 128 + jitter(ctx.rng, 10);
  const length = 230 + ctx.rng() * 70;
  const far = polar(join, angle, length);
  // Stream skeleton runs from the river outwards, so `extend` reaches further upstream.
  const skeleton: Point[] = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    const wob = Math.sin(t * Math.PI * 2 + ctx.rng()) * 18 * t;
    skeleton.push({ x: lerp(join.x, far.x, t) + wob, y: lerp(join.y, far.y, t) - wob * 0.4 });
  }
  const tp = tipOf({ skeleton } as SceneElement);
  return {
    role: 'limb',
    motif: 'stream',
    concept: req.concept,
    label: req.label,
    parentId: current.id,
    position: join,
    size: 10,
    rotation: 0,
    skeleton,
    width: 10,
    tone: 'ink',
    labelAt: req.label ? placeLabel(ctx.scene, req.label, polar(tp.point, tp.angle, labelFontSize('limb') * 1.3), 'limb') : undefined,
  };
}

function frontier(ctx: GrammarContext): { base: Point; angle: number; parent?: SceneElement } {
  const streams = byRole(ctx.scene, 'limb');
  if (streams.length) {
    const s = streams[streams.length - 1];
    const t = tipOf(s);
    return { base: t.point, angle: t.angle, parent: s };
  }
  const river = riverOf(ctx);
  if (river) {
    const t = tipOf(river);
    return { base: t.point, angle: -60, parent: river };
  }
  const spring = springOf(ctx);
  return { base: spring?.position ?? SOURCE, angle: -60, parent: spring };
}

function placeOnWater(req: AddRequest, role: 'bloom' | 'companion', motif: Motif, ctx: GrammarContext): ElementDraft {
  const host = req.anchor?.skeleton ? req.anchor : riverOf(ctx);
  const size = motif === 'boat' ? 34 : 22;
  if (host?.skeleton) {
    const k = childCount(ctx, host, role);
    const t = role === 'companion' ? 0.3 + ((k * 0.618) % 0.65) : 0.25 + ((k * 0.382 + 0.1) % 0.7);
    let { point } = pointAlong(host.skeleton, t);
    if (clearance(ctx.scene, point, size * 0.6, host.id) < 0) point = { x: point.x + size * 1.8, y: point.y };
    return {
      role,
      motif,
      concept: req.concept,
      label: req.label,
      parentId: host.id,
      position: { x: point.x, y: point.y - (motif === 'boat' ? size * 0.3 : 0) },
      size,
      rotation: jitter(ctx.rng, 6),
      tone: motif === 'boat' ? 'ink' : 'warm',
      labelAt: labelBelow(ctx, req.label, point, size, role),
    };
  }
  const f = frontier(ctx);
  return pointElement(ctx, { role, motif, concept: req.concept, label: req.label, parentId: f.parent?.id, base: f.base, size, angle: 0, tone: 'warm' });
}

function sea(ctx: GrammarContext): ElementDraft | null {
  const river = riverOf(ctx);
  if (!river || byRole(ctx.scene, 'limb').length < 2) return null;
  const mouth = tipOf(river).point;
  const centre = { x: mouth.x + 210, y: mouth.y + 10 };
  const outline: Point[] = [];
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    const r = 1 + 0.08 * Math.sin(a * 3 + 1);
    outline.push({ x: centre.x + Math.cos(a) * 240 * r, y: centre.y + Math.sin(a) * 300 * r });
  }
  return {
    role: 'canopy',
    motif: 'sea',
    concept: 'sea',
    position: centre,
    size: 60,
    rotation: 0,
    skeleton: outline,
    tone: 'warm',
    labelAt: { x: centre.x, y: centre.y - 330 },
  };
}

export const riverGrammar: Grammar = {
  id: 'river',
  nouns: {
    origin: 'spring',
    foundation: 'hills',
    spine: 'river',
    limb: 'streams',
    detail: 'reeds',
    bloom: 'lotuses',
    sky: 'sun',
    companion: 'boats',
    canopy: 'sea',
  },

  seed() {
    const skeleton: Point[] = [];
    for (let i = 0; i <= 24; i++) {
      const x = -1000 + (2000 * i) / 24;
      skeleton.push({ x, y: HORIZON_Y + 5 * Math.sin(x * 0.008) });
    }
    return [
      { role: 'ground', motif: 'ground', concept: 'horizon', position: { x: 0, y: HORIZON_Y }, size: 10, rotation: 0, skeleton, width: 2, tone: 'soft' },
    ];
  },

  coerce(req, ctx): Coercion {
    const river = riverOf(ctx);
    switch (req.role) {
      case 'origin': {
        const spring = springOf(ctx);
        return spring ? { kind: 'add', req: { ...req, role: 'symbol', symbol: req.symbol ?? 'spark', anchor: spring } } : { kind: 'add', req };
      }
      case 'spine':
        return river ? { kind: 'extend', target: river.id, amount: 0.7, concept: req.concept, label: req.label } : { kind: 'add', req };
      case 'limb':
        return river ? { kind: 'add', req } : { kind: 'add', req: { ...req, role: 'spine' } };
      case 'canopy':
        return byRole(ctx.scene, 'limb').length >= 2 ? { kind: 'add', req } : { kind: 'add', req: { ...req, role: 'bloom' } };
      default:
        return { kind: 'add', req };
    }
  },

  place(req, ctx) {
    switch (req.role) {
      case 'origin':
        return {
          role: 'origin',
          motif: 'spring',
          concept: req.concept,
          label: req.label,
          position: SOURCE,
          size: 26,
          rotation: 0,
          tone: 'warm',
          labelAt: req.label ? placeLabel(ctx.scene, req.label, { x: SOURCE.x - 20, y: SOURCE.y + 74 }, 'origin') : undefined,
        };
      case 'foundation': {
        const size = 70 + ctx.rng() * 30;
        const slot = HILL_SLOTS.find((p) => clearance(ctx.scene, { x: p.x, y: p.y - size * 0.5 }, size * 0.6) > 0) ?? HILL_SLOTS[byRole(ctx.scene, 'foundation').length % HILL_SLOTS.length];
        const position = { x: slot.x + jitter(ctx.rng, 20), y: slot.y };
        return {
          role: 'foundation',
          motif: 'mountain',
          concept: req.concept,
          label: req.label,
          parentId: springOf(ctx)?.id,
          position: { x: position.x, y: position.y - size * 0.55 },
          size,
          rotation: 0,
          tone: 'ink',
          labelAt: req.label ? placeLabel(ctx.scene, req.label, { x: position.x, y: position.y - size * 1.35 }, 'foundation') : undefined,
        };
      }
      case 'spine': {
        const skeleton = riverSkeleton(REACH_START);
        return {
          role: 'spine',
          motif: 'river',
          concept: req.concept,
          label: req.label,
          parentId: springOf(ctx)?.id,
          position: SOURCE,
          size: 20,
          rotation: 0,
          skeleton,
          width: 34,
          tone: 'ink',
          labelAt: req.label ? placeLabel(ctx.scene, req.label, { x: (SOURCE.x + REACH_START) / 2, y: 90 }, 'spine') : undefined,
        };
      }
      case 'limb': {
        const river = riverOf(ctx)!;
        if (req.anchor?.role === 'limb') {
          const parent = req.anchor;
          const t = tipOf(parent);
          const far = polar(t.point, t.angle + 35, 150);
          const skeleton = [t.point, { x: (t.point.x + far.x) / 2 + 10, y: (t.point.y + far.y) / 2 }, far];
          return { role: 'limb', motif: 'stream', concept: req.concept, label: req.label, parentId: parent.id, position: t.point, size: 8, rotation: 0, skeleton, width: 7, tone: 'ink', labelAt: req.label ? placeLabel(ctx.scene, req.label, polar(far, t.angle + 35, 30), 'limb') : undefined };
        }
        return placeStream(req, river, ctx);
      }
      case 'detail': {
        const target = req.anchor?.skeleton ? req.anchor : byRole(ctx.scene, 'limb').slice(-1)[0] ?? riverOf(ctx);
        const motif: Motif = req.symbol && ['star', 'spark', 'blossom', 'bud'].includes(req.symbol) ? req.symbol : 'reed';
        const size = motif === 'reed' ? 20 : 14;
        if (target?.skeleton) {
          const k = childCount(ctx, target, 'detail');
          const { position } = detailOnSkeleton(target, k, size, [0.15, 0.95], ctx);
          return { role: 'detail', motif, concept: req.concept, parentId: target.id, position, size, rotation: jitter(ctx.rng, 8), tone: 'warm', label: req.label, labelAt: labelBelow(ctx, req.label, position, size, 'detail') };
        }
        const base = req.anchor?.position ?? frontier(ctx).base;
        return pointElement(ctx, { role: 'detail', motif, concept: req.concept, label: req.label, parentId: req.anchor?.id, base, size, angle: 90, tone: 'warm' });
      }
      case 'bloom':
        return placeOnWater(req, 'bloom', req.symbol && ['star', 'fruit', 'bud'].includes(req.symbol) ? req.symbol : 'blossom', ctx);
      case 'companion':
        return req.symbol === 'bird' || req.symbol === 'butterfly'
          ? pointElement(ctx, { role: 'companion', motif: req.symbol, concept: req.concept, label: req.label, base: { x: 0, y: -430 }, size: 28, angle: -90 + byRole(ctx.scene, 'companion').length * 70, distances: [80, 200, 320, 440], tone: 'ink' })
          : placeOnWater(req, 'companion', 'boat', ctx);
      case 'sky': {
        const skies = byRole(ctx.scene, 'sky');
        const hasSun = skies.some((s) => s.motif === 'sun');
        const motif: Motif = req.symbol === 'moon' || req.symbol === 'cloud' || req.symbol === 'star' ? req.symbol : hasSun ? 'cloud' : 'sun';
        const size = motif === 'sun' ? 58 : motif === 'cloud' ? 54 : 36;
        const position = motif === 'sun' && !hasSun ? SUN_AT : CLOUD_SLOTS.find((p) => clearance(ctx.scene, p, size) > 16) ?? CLOUD_SLOTS[skies.length % CLOUD_SLOTS.length];
        return { role: 'sky', motif, concept: req.concept, label: req.label, position, size, rotation: 0, tone: motif === 'cloud' ? 'soft' : 'spark', labelAt: labelBelow(ctx, req.label, position, size * 0.8, 'sky') };
      }
      case 'canopy':
        return sea(ctx) ?? placeOnWater({ ...req, role: 'bloom' }, 'bloom', 'blossom', ctx);
      default: {
        const anchor = req.anchor;
        const size = 40;
        const motif: Motif = req.symbol ?? 'spark';
        const tone = motif === 'spark' || motif === 'lightbulb' ? 'spark' : 'ink';
        if (anchor) {
          const t = tipOf(anchor);
          const base = anchor.skeleton ? t.point : anchor.position;
          return pointElement(ctx, { role: 'symbol', motif, concept: req.concept, label: req.label, parentId: anchor.id, base, size, angle: anchor.role === 'spine' ? -90 : anchor.skeleton ? t.angle : -90, distances: [anchor.size + 64, anchor.size + 110, anchor.size + 170], tone });
        }
        const f = frontier(ctx);
        return pointElement(ctx, { role: 'symbol', motif, concept: req.concept, label: req.label, parentId: f.parent?.id, base: f.base, size, angle: f.angle, distances: [90, 140, 200], tone });
      }
    }
  },

  extend(el, amount): GrowthPatch | null {
    if (!el.skeleton) return null;
    if (el.role === 'spine') {
      const reach = reachOf(el);
      if (reach >= REACH_MAX) return null;
      return { skeleton: riverSkeleton(Math.min(REACH_MAX, reach + REACH_STEP * amount)), width: (el.width ?? 34) + 10 * amount };
    }
    const extra = polylineLength(el.skeleton) * 0.35 * amount;
    const skeleton = growFromTip(el.skeleton, extra, 15);
    return skeleton === el.skeleton ? null : { skeleton };
  },

  connection: connectionPath,
  canopy: sea,
};
