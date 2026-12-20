/**
 * Composition helpers shared by every metaphor grammar: free-space search,
 * label placement, and where on an element new growth or a connection attaches.
 */

import { clamp, distance, pointAlong, polar } from './geometry';
import type { Point, Role, SceneElement, SceneGraph } from './schema';

/** Lettering size in world units, by role. Renderers use the same table. */
export function labelFontSize(role: Role): number {
  switch (role) {
    case 'spine':
    case 'canopy':
      return 26;
    case 'origin':
    case 'foundation':
    case 'limb':
    case 'sky':
      return 22;
    case 'detail':
      return 15;
    default:
      return 18;
  }
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Centre-anchored text box estimate (display font, ~0.56em per character). */
export function labelBox(text: string, at: Point, role: Role): Box {
  const size = labelFontSize(role);
  const w = Math.max(size * 1.5, text.length * size * 0.56);
  const h = size * 1.25;
  return { x: at.x - w / 2, y: at.y - h * 0.8, w, h };
}


function existingLabelBoxes(scene: SceneGraph): Box[] {
  const boxes: Box[] = [];
  for (const id of scene.order) {
    const el = scene.elements[id];
    if (el?.label && el.labelAt) boxes.push(labelBox(el.label, el.labelAt, el.role));
  }
  return boxes;
}

/** Tries the preferred spot, then nudges until the lettering clears other labels. */
export function placeLabel(scene: SceneGraph, text: string, preferred: Point, role: Role): Point {
  const boxes = existingLabelBoxes(scene);
  // Point-shaped elements are obstacles too (skeletons are not: labels sit at their tips).
  for (const id of scene.order) {
    const el = scene.elements[id];
    if (!el || el.skeleton || el.role === 'ground' || el.role === 'canopy') continue;
    const r = el.size * 0.85;
    boxes.push({ x: el.position.x - r, y: el.position.y - r, w: r * 2, h: r * 2 });
  }
  const size = labelFontSize(role);
  const nudges: Point[] = [
    { x: 0, y: 0 },
    { x: 0, y: size * 1.3 },
    { x: 0, y: -size * 1.3 },
    { x: size * 2.5, y: 0 },
    { x: -size * 2.5, y: 0 },
    { x: 0, y: size * 2.6 },
    { x: 0, y: -size * 2.6 },
    { x: size * 3, y: size * 1.3 },
    { x: -size * 3, y: size * 1.3 },
    { x: size * 3, y: -size * 1.3 },
    { x: -size * 3, y: -size * 1.3 },
    { x: 0, y: size * 3.9 },
    { x: 0, y: -size * 3.9 },
  ];
  // First clear spot wins; when none is clear, take the one with the least overlap.
  let best = preferred;
  let bestArea = Infinity;
  for (const n of nudges) {
    const at = { x: preferred.x + n.x, y: preferred.y + n.y };
    const box = labelBox(text, at, role);
    const area = boxes.reduce((sum, b) => sum + overlapArea(box, b), 0);
    if (area === 0) return at;
    if (area < bestArea) {
      bestArea = area;
      best = at;
    }
  }
  return best;
}

function overlapArea(a: Box, b: Box, pad = 4): number {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) + pad;
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) + pad;
  return w > 0 && h > 0 ? w * h : 0;
}

/** Footprint used for collision checks: skeleton elements count along their length. */
function footprint(el: SceneElement): Array<{ p: Point; r: number }> {
  if (el.role === 'ground' || el.role === 'canopy') return [];
  if (el.skeleton && el.skeleton.length > 1) {
    const r = Math.max(8, (el.width ?? 10) * 0.6);
    return el.skeleton.map((p) => ({ p, r }));
  }
  return [{ p: el.position, r: el.size }];
}

export function clearance(scene: SceneGraph, at: Point, radius: number, ignore?: string): number {
  let best = Infinity;
  for (const id of scene.order) {
    if (id === ignore) continue;
    const el = scene.elements[id];
    if (!el) continue;
    for (const f of footprint(el)) best = Math.min(best, distance(at, f.p) - f.r - radius);
    if (el.label && el.labelAt) {
      // Lettering is an obstacle: approximate its box by a circle.
      const box = labelBox(el.label, el.labelAt, el.role);
      const centre = { x: box.x + box.w / 2, y: box.y + box.h / 2 };
      best = Math.min(best, distance(at, centre) - Math.max(box.w, box.h) * 0.45 - radius);
    }
  }
  return best;
}

/**
 * First spot around `base` with room for `radius`, trying preferred angles
 * (degrees, screen space: -90 is up) at growing distances. Falls back to the
 * spot with the most room. Spots outside `within` never count: when none of
 * the rings reaches the allowed region, the search widens (twice at most).
 */
export function findFreeSpot(
  scene: SceneGraph,
  base: Point,
  radius: number,
  opts: { angles?: number[]; distances?: number[]; minGap?: number; ignore?: string; within?: (p: Point) => boolean } = {},
  widen = 0
): Point {
  const angles = opts.angles ?? [-90, -60, -120, -30, -150, 0, 180, 30, 150, 60, 120, 90];
  const distances = opts.distances ?? [radius * 2.2, radius * 3.2, radius * 4.4, radius * 6];
  const minGap = opts.minGap ?? 6;
  let fallback: Point | undefined;
  let fallbackRoom = -Infinity;
  for (const d of distances) {
    for (const a of angles) {
      const p = polar(base, a, d);
      if (opts.within && !opts.within(p)) continue;
      const room = clearance(scene, p, radius, opts.ignore);
      if (room >= minGap) return p;
      if (room > fallbackRoom) {
        fallbackRoom = room;
        fallback = p;
      }
    }
  }
  if (fallback) return fallback;
  if (widen < 2) return findFreeSpot(scene, base, radius, { ...opts, distances: distances.map((d) => d * 2) }, widen + 1);
  return polar(base, angles[0], distances[0]);
}

/** Where growth attaches to an element (a skeleton's tip, or the element itself). */
export function tipOf(el: SceneElement): { point: Point; angle: number } {
  if (el.skeleton && el.skeleton.length > 1) {
    const { point, tangent } = pointAlong(el.skeleton, 1);
    return { point, angle: (Math.atan2(tangent.y, tangent.x) * 180) / Math.PI };
  }
  return { point: el.position, angle: el.rotation - 90 };
}

/** The point a connection should reach on an element. */
export function connectionPoint(el: SceneElement): Point {
  if (el.skeleton && el.skeleton.length > 1) {
    const t = el.role === 'spine' ? 0.7 : el.role === 'canopy' ? 0 : el.role === 'limb' ? 0.92 : 0.8;
    return pointAlong(el.skeleton, t).point;
  }
  return el.position;
}

export function childrenOf(scene: SceneGraph, parentId: string, role?: Role): SceneElement[] {
  return scene.order
    .map((id) => scene.elements[id])
    .filter((el): el is SceneElement => !!el && el.parentId === parentId && (!role || el.role === role));
}

export function byRole(scene: SceneGraph, role: Role): SceneElement[] {
  return scene.order.map((id) => scene.elements[id]).filter((el): el is SceneElement => !!el && el.role === role);
}

/** Golden-ratio spread: the k-th of n items along a range, never bunching. */
export function spread(k: number, lo: number, hi: number): number {
  return lo + (hi - lo) * clamp((k * 0.6180339887 + 0.15) % 1, 0, 1);
}
