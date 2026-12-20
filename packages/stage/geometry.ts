/**
 * Small, deterministic geometry and randomness helpers shared by the composer
 * and the sketch renderer. Seeded so a scene lays out and draws identically on
 * every reload and every machine.
 */

import type { Point } from './schema';

/** FNV-1a string hash → 32-bit unsigned int. */
export function hashString(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Mulberry32 PRNG: tiny, fast and good enough for hand-drawn jitter. */
export function createRng(seed: number | string): () => number {
  let a = typeof seed === 'string' ? hashString(seed) : seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const round1 = (v: number) => Math.round(v * 10) / 10;

export const DEG = Math.PI / 180;

export function polar(origin: Point, angleDeg: number, distance: number): Point {
  return {
    x: origin.x + Math.cos(angleDeg * DEG) * distance,
    y: origin.y + Math.sin(angleDeg * DEG) * distance,
  };
}

export function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function polylineLength(points: readonly Point[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) total += distance(points[i - 1], points[i]);
  return total;
}

/** Point and unit tangent at fraction `t` (0..1) of a polyline's length. */
export function pointAlong(points: readonly Point[], t: number): { point: Point; tangent: Point } {
  if (points.length === 0) return { point: { x: 0, y: 0 }, tangent: { x: 1, y: 0 } };
  if (points.length === 1) return { point: points[0], tangent: { x: 1, y: 0 } };
  const total = polylineLength(points);
  let target = clamp(t, 0, 1) * total;
  for (let i = 1; i < points.length; i++) {
    const seg = distance(points[i - 1], points[i]);
    if (target <= seg || i === points.length - 1) {
      const k = seg === 0 ? 0 : clamp(target / seg, 0, 1);
      const dx = points[i].x - points[i - 1].x;
      const dy = points[i].y - points[i - 1].y;
      const len = Math.hypot(dx, dy) || 1;
      return {
        point: { x: lerp(points[i - 1].x, points[i].x, k), y: lerp(points[i - 1].y, points[i].y, k) },
        tangent: { x: dx / len, y: dy / len },
      };
    }
    target -= seg;
  }
  return { point: points[points.length - 1], tangent: { x: 1, y: 0 } };
}

/** Quadratic Bézier sampled into `n + 1` points. */
export function quadratic(a: Point, control: Point, b: Point, n = 8): Point[] {
  const out: Point[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    out.push({
      x: u * u * a.x + 2 * u * t * control.x + t * t * b.x,
      y: u * u * a.y + 2 * u * t * control.y + t * t * b.y,
    });
  }
  return out;
}

/** A gently bowed curve from a to b; `bend` is a fraction of the chord length. */
export function bowed(a: Point, b: Point, bend: number, n = 10): Point[] {
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const control = { x: mx - (dy / len) * len * bend, y: my + (dx / len) * len * bend };
  return quadratic(a, control, b, n);
}

export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export function emptyBounds(): Bounds {
  return { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
}

export function includePoint(b: Bounds, p: Point, pad = 0): Bounds {
  b.minX = Math.min(b.minX, p.x - pad);
  b.minY = Math.min(b.minY, p.y - pad);
  b.maxX = Math.max(b.maxX, p.x + pad);
  b.maxY = Math.max(b.maxY, p.y + pad);
  return b;
}

export function isEmptyBounds(b: Bounds): boolean {
  return !Number.isFinite(b.minX) || b.maxX < b.minX;
}

/** Convex hull (monotone chain), used for the canopy and reveal framing. */
export function convexHull(points: readonly Point[]): Point[] {
  const pts = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  if (pts.length <= 2) return pts;
  const cross = (o: Point, a: Point, b: Point) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lower: Point[] = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper: Point[] = [];
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
    upper.push(p);
  }
  upper.pop();
  lower.pop();
  return lower.concat(upper);
}
