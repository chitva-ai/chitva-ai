/**
 * Sketch renderer core: turns scene elements into hand-drawn marks (stroke
 * paths, wash fills, lettering). Pure and DOM-free, so the SVG stage, image
 * export and any future renderer share one drawing hand. It knows nothing
 * about interpretation; it only reads the scene model.
 *
 * Hand-drawn character comes from three seeded effects: a low-frequency
 * wobble along each line, slight overshoot where a shape closes, and washes
 * that sit a little off their outlines, as watercolour does.
 */

import type { MoodProfile } from './brief';
import { clamp, createRng, emptyBounds, includePoint, pointAlong, polylineLength, type Bounds } from './geometry';
import { labelBox, labelFontSize } from './layout';
import { isSkeletonMotif, motifDef, type MotifDef, type U } from './motifs';
import type { ArtStyleId, Point, SceneConnection, SceneElement, SceneGraph, Tone } from './schema';

export interface StyleProfile {
  /** Wobble amplitude multiplier. */
  wobble: number;
  /** Base ink width in world units. */
  ink: number;
  /** Second, lighter pass on bigger strokes (sketchnote look). */
  doublePass: boolean;
  /** Wash opacity multiplier (0 = no fills). */
  wash: number;
  /** Soil and shading hatches. */
  hatch: boolean;
  /** Pen speed multiplier. */
  tempo: number;
}

export function styleProfile(style: ArtStyleId, mood: MoodProfile): StyleProfile {
  const base: Record<ArtStyleId, StyleProfile> = {
    organic: { wobble: 1, ink: 2.4, doublePass: false, wash: 0.9, hatch: true, tempo: 1 },
    sketchnote: { wobble: 0.65, ink: 3, doublePass: true, wash: 0.6, hatch: true, tempo: 1.1 },
    minimal: { wobble: 0.35, ink: 2, doublePass: false, wash: 0, hatch: false, tempo: 1 },
  };
  const s = base[style] ?? base.organic;
  return { ...s, wash: s.wash * mood.warmth, tempo: s.tempo * mood.tempo };
}

export type Layer = 'under' | 'main' | 'over';

export interface SketchStroke {
  key: string;
  d: string;
  width: number;
  tone: Tone;
  opacity: number;
  /** World-unit length, for pen timing. */
  length: number;
  /** Fraction already drawn (growth of an existing shape). 1 = draw instantly. */
  growFrom?: number;
  layer: Layer;
}

export interface SketchWash {
  key: string;
  d: string;
  tone: Tone;
  opacity: number;
  layer: Layer;
}

export interface SketchLabel {
  key: string;
  x: number;
  y: number;
  text: string;
  size: number;
  rotation: number;
  tone: Tone;
  weight: number;
}

export interface Sketch {
  strokes: SketchStroke[];
  washes: SketchWash[];
  labels: SketchLabel[];
  bounds: Bounds;
  /** Where the camera should look when this is drawn. */
  focus: Point;
}

/* ── line work ──────────────────────────────────────────────────────────── */

const r1 = (v: number) => Math.round(v * 10) / 10;

function resample(points: Point[], spacing: number): Point[] {
  if (points.length < 2) return points;
  const total = polylineLength(points);
  const n = clamp(Math.round(total / spacing), 2, 400);
  const out: Point[] = [];
  for (let i = 0; i <= n; i++) out.push(pointAlong(points, i / n).point);
  return out;
}

interface WobbleOpts {
  amp: number;
  wavelength: number;
  seed: string;
  closed?: boolean;
  sharp?: boolean;
}

/** Wobbles a line by arc length (so regrowing a skeleton never reshapes what is already drawn). */
function wobble(points: Point[], o: WobbleOpts): Point[] {
  if (points.length < 2 || o.amp <= 0) return points;
  const rng = createRng(o.seed);
  const p1 = rng() * Math.PI * 2;
  const p2 = rng() * Math.PI * 2;
  const k1 = (Math.PI * 2) / o.wavelength;
  const k2 = (Math.PI * 2) / (o.wavelength * 0.37);
  const drift = { x: (rng() - 0.5) * o.amp * 0.8, y: (rng() - 0.5) * o.amp * 0.8 };
  const src = o.sharp ? points : resample(points, Math.max(3, o.wavelength / 9));
  let s = 0;
  const out = src.map((p, i) => {
    if (i > 0) s += Math.hypot(p.x - src[i - 1].x, p.y - src[i - 1].y);
    const a = src[Math.max(0, i - 1)];
    const b = src[Math.min(src.length - 1, i + 1)];
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const nx = -(b.y - a.y) / len;
    const ny = (b.x - a.x) / len;
    const off = o.amp * (0.65 * Math.sin(s * k1 + p1) + 0.35 * Math.sin(s * k2 + p2));
    return { x: p.x + nx * off + drift.x, y: p.y + ny * off + drift.y };
  });
  if (o.closed && out.length > 3) {
    // A sharp outline (star, spark) has no repeated first vertex: close through
    // it, or the last edge cuts the first corner.
    if (o.sharp) out.push({ ...out[0] });
    // Overshoot: carry on past the start a little, slightly off the line.
    const extra = Math.max(2, Math.round(out.length * 0.12));
    for (let i = 1; i <= extra; i++) {
      const p = out[i % out.length];
      out.push({ x: p.x + o.amp * 0.9, y: p.y - o.amp * 0.6 });
    }
  }
  return out;
}

/** Catmull-Rom spline through the points, as SVG cubic Béziers. */
function smoothD(pts: Point[], closed = false): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M${r1(pts[0].x)} ${r1(pts[0].y)}`;
  const p = closed ? [pts[pts.length - 1], ...pts, pts[0], pts[1]] : [pts[0], ...pts, pts[pts.length - 1]];
  let d = `M${r1(p[1].x)} ${r1(p[1].y)}`;
  for (let i = 1; i < p.length - 2; i++) {
    const [a, b, c, e] = [p[i - 1], p[i], p[i + 1], p[i + 2]];
    d += `C${r1(b.x + (c.x - a.x) / 6)} ${r1(b.y + (c.y - a.y) / 6)} ${r1(c.x - (e.x - b.x) / 6)} ${r1(c.y - (e.y - b.y) / 6)} ${r1(c.x)} ${r1(c.y)}`;
  }
  return closed ? `${d}Z` : d;
}

const sharpD = (pts: Point[]) => pts.map((p, i) => `${i ? 'L' : 'M'}${r1(p.x)} ${r1(p.y)}`).join('');

/** Accumulates marks for one element or connection. */
class Pen {
  readonly strokes: SketchStroke[] = [];
  readonly washes: SketchWash[] = [];
  readonly labels: SketchLabel[] = [];
  readonly bounds = emptyBounds();

  constructor(private readonly id: string, private readonly style: StyleProfile) {}

  stroke(
    key: string,
    points: Point[],
    opts: { tone?: Tone; width?: number; opacity?: number; amp?: number; wavelength?: number; closed?: boolean; sharp?: boolean; growFrom?: number; layer?: Layer; double?: boolean } = {}
  ) {
    if (points.length < 2) return;
    const amp = (opts.amp ?? 1.6) * this.style.wobble;
    const wavelength = opts.wavelength ?? 150;
    const pts = wobble(points, { amp, wavelength, seed: `${this.id}:${key}`, closed: opts.closed, sharp: opts.sharp });
    for (const p of pts) includePoint(this.bounds, p, 4);
    const width = opts.width ?? this.style.ink;
    const base: Omit<SketchStroke, 'key' | 'd' | 'width' | 'opacity'> = {
      tone: opts.tone ?? 'ink',
      length: polylineLength(pts),
      growFrom: opts.growFrom,
      layer: opts.layer ?? 'main',
    };
    this.strokes.push({ key, d: opts.sharp ? sharpD(pts) : smoothD(pts), width, opacity: opts.opacity ?? 1, ...base });
    if ((opts.double ?? true) && this.style.doublePass && base.length > 40) {
      const again = wobble(points, { amp: amp * 1.6, wavelength: wavelength * 0.8, seed: `${this.id}:${key}:b`, closed: opts.closed, sharp: opts.sharp });
      this.strokes.push({ key: `${key}-b`, d: opts.sharp ? sharpD(again) : smoothD(again), width: width * 0.5, opacity: (opts.opacity ?? 1) * 0.5, ...base });
    }
  }

  wash(key: string, points: Point[], tone: Tone, opacity: number, layer: Layer = 'main', amp = 2) {
    if (points.length < 3 || opacity <= 0 || this.style.wash <= 0) return;
    const rng = createRng(`${this.id}:${key}:w`);
    const dx = (rng() - 0.4) * amp * 2;
    const dy = (rng() - 0.4) * amp * 2;
    const pts = wobble(
      points.map((p) => ({ x: p.x + dx, y: p.y + dy })),
      { amp: amp * this.style.wobble, wavelength: 90, seed: `${this.id}:${key}:wb` }
    );
    this.washes.push({ key, d: smoothD(pts, true), tone, opacity: clamp(opacity * this.style.wash, 0, 0.9), layer });
  }

  label(el: Pick<SceneElement, 'label' | 'labelAt' | 'role'>, tone: Tone) {
    if (!el.label || !el.labelAt) return;
    const size = labelFontSize(el.role);
    const rng = createRng(`${this.id}:label`);
    const box = labelBox(el.label, el.labelAt, el.role);
    includePoint(this.bounds, { x: box.x, y: box.y });
    includePoint(this.bounds, { x: box.x + box.w, y: box.y + box.h });
    this.labels.push({
      key: 'label',
      x: r1(el.labelAt.x),
      y: r1(el.labelAt.y),
      text: el.label,
      size,
      rotation: r1((rng() - 0.5) * 4),
      tone,
      weight: el.role === 'spine' || el.role === 'origin' || el.role === 'canopy' ? 600 : 500,
    });
  }

  done(focus: Point): Sketch {
    return { strokes: this.strokes, washes: this.washes, labels: this.labels, bounds: this.bounds, focus };
  }
}

/* ── element shapes ─────────────────────────────────────────────────────── */

function toWorld(el: Pick<SceneElement, 'position' | 'size' | 'rotation'>, pts: U[]): Point[] {
  const c = Math.cos((el.rotation * Math.PI) / 180);
  const s = Math.sin((el.rotation * Math.PI) / 180);
  return pts.map(([x, y]) => {
    const px = x * el.size;
    const py = y * el.size;
    return { x: el.position.x + px * c - py * s, y: el.position.y + px * s + py * c };
  });
}

function strokeTone(el: SceneElement): Tone {
  return el.tone === 'spark' ? 'spark' : el.tone === 'soft' ? 'soft' : 'ink';
}

function drawMotif(pen: Pen, el: Pick<SceneElement, 'position' | 'size' | 'rotation'>, def: MotifDef, baseTone: Tone, style: StyleProfile, prefix = '') {
  const amp = clamp(el.size * 0.035, 0.4, 2.2);
  const widthScale = clamp(el.size / 34, 0.55, 1.2);
  def.washes?.forEach((w, i) => pen.wash(`${prefix}w${i}`, toWorld(el, w.pts), w.tone ?? 'warm', 0.5 * (w.o ?? 1), 'main', amp));
  def.strokes.forEach((s, i) =>
    pen.stroke(`${prefix}s${i}`, toWorld(el, s.pts), {
      tone: s.tone ?? baseTone,
      width: style.ink * widthScale * (s.w ?? 1),
      amp,
      wavelength: Math.max(18, el.size * 2.4),
      closed: s.closed,
      sharp: s.sharp,
      double: el.size >= 30,
    })
  );
}

/** Offsets a skeleton sideways by a half-width that varies along it. */
function offsetLine(skeleton: Point[], halfWidth: (t: number) => number, side: 1 | -1): Point[] {
  const pts = resample(skeleton, 14);
  return pts.map((p, i) => {
    const t = i / (pts.length - 1);
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const hw = halfWidth(t) * side;
    return { x: p.x - ((b.y - a.y) / len) * hw, y: p.y + ((b.x - a.x) / len) * hw };
  });
}

function drawTapered(pen: Pen, el: SceneElement, style: StyleProfile, taper: number, flare: number) {
  const sk = el.skeleton!;
  const w = el.width ?? 10;
  const hw = (t: number) => Math.max(1.2, (w / 2) * (1 - taper * t) + Math.max(0, flare - t) * w * 1.6);
  const left = offsetLine(sk, hw, 1);
  const right = offsetLine(sk, hw, -1);
  pen.wash('body', [...left, ...[...right].reverse()], 'warm', 0.32, 'main', 1.5);
  const growFrom = el.grownFrom;
  const width = style.ink * (el.role === 'spine' ? 1.25 : 1.05);
  pen.stroke('edge-l', left, { width, growFrom, amp: 1.4 });
  pen.stroke('edge-r', right, { width, growFrom, amp: 1.4 });
  return { left, right, hw };
}

function drawTrunk(pen: Pen, el: SceneElement, style: StyleProfile) {
  const sk = el.skeleton!;
  const { hw } = drawTapered(pen, el, style, 0.62, 0.1);
  const total = polylineLength(sk);
  const drawnUpTo = (el.grownFrom ?? 0) * total;
  // Bark marks every ~70 units, keyed by position so growth adds new ones only.
  for (let k = 0, s = 46; s < total - 30; k++, s += 70) {
    const t = s / total;
    const { point, tangent } = pointAlong(sk, t);
    const side = k % 2 === 0 ? 1 : -1;
    const off = hw(t) * 0.35 * side;
    const start = { x: point.x - tangent.y * off, y: point.y + tangent.x * off };
    const len = 16 + (k % 3) * 6;
    const end = { x: start.x + tangent.x * len + side * 3, y: start.y + tangent.y * len };
    pen.stroke(`bark-${k}`, [start, { x: (start.x + end.x) / 2 + side * 2.5, y: (start.y + end.y) / 2 }, end], {
      tone: 'soft',
      width: style.ink * 0.7,
      amp: 0.6,
      growFrom: s < drawnUpTo ? 1 : undefined,
      double: false,
    });
  }
}

function drawBranch(pen: Pen, el: SceneElement, style: StyleProfile) {
  const sk = el.skeleton!;
  drawTapered(pen, el, style, 0.85, 0);
  const { point, tangent } = pointAlong(sk, 1);
  const heading = Math.atan2(tangent.y, tangent.x);
  const twig = (key: string, from: Point, angle: number, len: number) =>
    pen.stroke(key, [from, { x: from.x + Math.cos(angle) * len * 0.5, y: from.y + Math.sin(angle) * len * 0.5 - 2 }, { x: from.x + Math.cos(angle) * len, y: from.y + Math.sin(angle) * len }], {
      width: style.ink * 0.8,
      amp: 0.6,
      double: false,
    });
  const len = clamp(polylineLength(sk) * 0.12, 14, 36);
  twig('twig-a', point, heading - 0.55, len);
  twig('twig-b', point, heading + 0.45, len * 0.8);
  const mid = pointAlong(sk, 0.72).point;
  twig('twig-c', mid, heading + (tangent.x > 0 ? -0.9 : 0.9), len * 0.9);
  // A few small leaves so every branch looks alive (decoration, not meaning).
  [0.5, 0.8, 0.98].forEach((t, i) => {
    const at = pointAlong(sk, t);
    const side = i % 2 === 0 ? 1 : -1;
    const n = { x: -at.tangent.y * side, y: at.tangent.x * side };
    const rot = (Math.atan2(n.y + at.tangent.y * 0.6, n.x + at.tangent.x * 0.6) * 180) / Math.PI + 90;
    const size = 9 + (i % 2) * 2;
    drawMotif(pen, { position: { x: at.point.x + n.x * (size + 3), y: at.point.y + n.y * (size + 3) }, size, rotation: rot }, motifDef('leaf'), 'soft', style, `leaf${i}-`);
  });
}

function drawRoot(pen: Pen, el: SceneElement, style: StyleProfile) {
  const sk = el.skeleton!;
  pen.stroke('root', sk, { width: style.ink * 1.5, growFrom: el.grownFrom, amp: 2.2, wavelength: 90 });
  pen.stroke('root-2', offsetLine(sk, (t) => 3 * (1 - t), 1), { width: style.ink * 0.55, opacity: 0.6, growFrom: el.grownFrom, amp: 1.6, double: false });
  [0.45, 0.72].forEach((t, i) => {
    const { point, tangent } = pointAlong(sk, t);
    const a = Math.atan2(tangent.y, tangent.x) + (i % 2 === 0 ? 0.7 : -0.7);
    const len = 26 + i * 10;
    pen.stroke(`rootlet-${i}`, [point, { x: point.x + Math.cos(a) * len * 0.55, y: point.y + Math.sin(a) * len * 0.55 + 3 }, { x: point.x + Math.cos(a) * len, y: point.y + Math.sin(a) * len + 5 }], {
      width: style.ink * 0.7,
      amp: 0.8,
      double: false,
    });
  });
}

function drawGround(pen: Pen, el: SceneElement, style: StyleProfile, metaphor: SceneGraph['metaphor']) {
  pen.stroke('line', el.skeleton!, { tone: 'soft', width: style.ink * 0.85, amp: 1.2, wavelength: 260 });
  if (!style.hatch || metaphor !== 'tree') return;
  // Grass tufts on the line and a few pebbles in the soil.
  [-560, -400, -250, 230, 380, 545].forEach((x, i) => {
    const h = 12 + (i % 3) * 4;
    [-7, 0, 7].forEach((dx, j) => {
      const lean = dx * 0.6 + (j - 1) * 2;
      pen.stroke(`grass-${i}-${j}`, [{ x: x + dx, y: 2 }, { x: x + dx + lean * 0.4, y: -h * 0.55 }, { x: x + dx + lean, y: -h + Math.abs(dx) * 0.4 }], {
        tone: 'soft',
        width: style.ink * 0.6,
        amp: 0.3,
        double: false,
      });
    });
  });
  [-470, -180, 300, 470].forEach((x, i) => {
    const c = { x, y: 26 + (i % 2) * 12 };
    pen.stroke(`pebble-${i}`, Array.from({ length: 8 }, (_, k) => ({ x: c.x + Math.cos((k / 8) * Math.PI * 2) * 7, y: c.y + Math.sin((k / 8) * Math.PI * 2) * 4.5 })), {
      tone: 'soft',
      width: style.ink * 0.55,
      closed: true,
      amp: 0.4,
      double: false,
    });
  });
}

/** A scalloped, cloud-like outline around a hull (canopy). */
function scallop(outline: Point[]): Point[] {
  const out: Point[] = [];
  const cx = outline.reduce((s, p) => s + p.x, 0) / outline.length;
  const cy = outline.reduce((s, p) => s + p.y, 0) / outline.length;
  for (let i = 0; i < outline.length; i++) {
    const a = outline[i];
    const b = outline[(i + 1) % outline.length];
    const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const dx = m.x - cx;
    const dy = m.y - cy;
    const d = Math.hypot(dx, dy) || 1;
    const bump = Math.hypot(b.x - a.x, b.y - a.y) * 0.3;
    out.push(a, { x: m.x + (dx / d) * bump, y: m.y + (dy / d) * bump });
  }
  return out;
}

function drawSkeletonMotif(pen: Pen, el: SceneElement, style: StyleProfile, metaphor: SceneGraph['metaphor']) {
  const sk = el.skeleton!;
  switch (el.motif) {
    case 'ground':
      return drawGround(pen, el, style, metaphor);
    case 'trunk':
      return drawTrunk(pen, el, style);
    case 'branch':
      return drawBranch(pen, el, style);
    case 'root':
      return drawRoot(pen, el, style);
    case 'canopy': {
      pen.wash('canopy', sk, 'warm', 0.16, 'under', 6);
      pen.stroke('outline', scallop(sk), { tone: 'soft', width: style.ink * 0.9, opacity: 0.85, amp: 2, wavelength: 120, closed: true, layer: 'under' });
      return;
    }
    case 'halo': {
      pen.wash('halo', sk, 'warm', 0.07, 'under', 6);
      pen.stroke('orbit', sk, { tone: 'soft', width: style.ink * 0.7, opacity: 0.75, amp: 1.5, closed: true, layer: 'under' });
      return;
    }
    case 'sea': {
      pen.wash('water', sk, 'soft', 0.09, 'under', 5);
      pen.stroke('shore', sk, { tone: 'soft', width: style.ink * 0.9, closed: true, amp: 2.2 });
      const cx = el.position.x;
      const cy = el.position.y;
      for (let i = 0; i < 9; i++) {
        const x = cx - 130 + (i % 3) * 120 + (Math.floor(i / 3) % 2) * 50;
        const y = cy - 170 + Math.floor(i / 3) * 150;
        pen.stroke(`wave-${i}`, [{ x: x - 22, y }, { x: x - 11, y: y - 8 }, { x, y }, { x: x + 11, y: y - 8 }, { x: x + 22, y }], { tone: 'soft', width: style.ink * 0.7, amp: 0.5, double: false });
      }
      return;
    }
    case 'river': {
      const w = el.width ?? 34;
      const hw = (t: number) => (w / 2) * (0.35 + 0.65 * t);
      const left = offsetLine(sk, hw, 1);
      const right = offsetLine(sk, hw, -1);
      pen.wash('water', [...left, ...[...right].reverse()], 'soft', 0.2, 'under', 2);
      pen.stroke('bank-l', left, { width: style.ink * 1.1, growFrom: el.grownFrom, amp: 1.6 });
      pen.stroke('bank-r', right, { width: style.ink * 1.1, growFrom: el.grownFrom, amp: 1.6 });
      const total = polylineLength(sk);
      const drawnUpTo = (el.grownFrom ?? 0) * total;
      for (let k = 0, s = 60; s < total - 20; k++, s += 95) {
        const { point, tangent } = pointAlong(sk, s / total);
        const side = k % 2 === 0 ? 0.25 : -0.25;
        const p = { x: point.x - tangent.y * hw(s / total) * side, y: point.y + tangent.x * hw(s / total) * side };
        pen.stroke(`ripple-${k}`, [{ x: p.x - tangent.x * 12, y: p.y - tangent.y * 12 }, { x: p.x, y: p.y - 3 }, { x: p.x + tangent.x * 12, y: p.y + tangent.y * 12 }], {
          tone: 'soft',
          width: style.ink * 0.6,
          amp: 0.4,
          growFrom: s < drawnUpTo ? 1 : undefined,
          double: false,
        });
      }
      return;
    }
    case 'stream': {
      pen.stroke('stream', sk, { width: style.ink * 1.25, growFrom: el.grownFrom, amp: 2, wavelength: 80 });
      pen.stroke('stream-2', offsetLine(sk, (t) => 4 * (1 - t * 0.7), 1), { tone: 'soft', width: style.ink * 0.6, growFrom: el.grownFrom, amp: 1.5, double: false });
      return;
    }
    case 'milkyway': {
      const w = el.width ?? 90;
      const left = offsetLine(sk, () => w / 2, 1);
      const right = offsetLine(sk, () => w / 2, -1);
      pen.wash('band', [...left, ...[...right].reverse()], 'soft', 0.1, 'under', 8);
      pen.stroke('edge-l', left, { tone: 'soft', width: style.ink * 0.6, opacity: 0.6, growFrom: el.grownFrom, amp: 3, double: false });
      pen.stroke('edge-r', right, { tone: 'soft', width: style.ink * 0.6, opacity: 0.6, growFrom: el.grownFrom, amp: 3, double: false });
      const rng = createRng(`${el.id}:dust`);
      const total = polylineLength(sk);
      for (let k = 0; k < Math.round(total / 26); k++) {
        const t = rng();
        const { point, tangent } = pointAlong(sk, t);
        const off = (rng() - 0.5) * w;
        const c = { x: point.x - tangent.y * off, y: point.y + tangent.x * off };
        const r = 1.4 + rng() * 2.2;
        pen.wash(`dust-${k}`, Array.from({ length: 6 }, (_, i) => ({ x: c.x + Math.cos(i) * r, y: c.y + Math.sin(i) * r })), k % 3 === 0 ? 'warm' : 'ink', 0.9, 'main', 0.2);
      }
      return;
    }
    case 'chain': {
      const stars = el.role === 'foundation' ? sk.slice(1) : sk;
      pen.stroke('line', sk, { tone: 'soft', width: style.ink * 0.75, opacity: 0.85, sharp: true, amp: 0.8, growFrom: el.grownFrom, double: false });
      stars.forEach((p, i) => {
        const size = i === 0 && el.role !== 'foundation' ? 13 : 9 + (i % 2) * 2;
        drawMotif(pen, { position: p, size, rotation: (i * 17) % 40 }, motifDef('star'), i === 0 ? 'spark' : 'ink', style, `star${i}-`);
      });
      return;
    }
  }
}

function focusOf(el: SceneElement): Point {
  if (el.skeleton && el.skeleton.length > 1) return pointAlong(el.skeleton, el.role === 'spine' ? 0.6 : 0.65).point;
  return el.position;
}

export function sketchElement(el: SceneElement, style: StyleProfile, metaphor: SceneGraph['metaphor'] = 'tree'): Sketch {
  const pen = new Pen(`${el.id}@${el.role}`, style);
  if (isSkeletonMotif(el.motif) && el.skeleton) drawSkeletonMotif(pen, el, style, metaphor);
  else drawMotif(pen, el, motifDef(el.motif), strokeTone(el), style);
  if (el.role !== 'canopy' || el.label) pen.label(el, el.role === 'spine' || el.role === 'origin' || el.role === 'canopy' ? 'ink' : 'soft');
  return pen.done(focusOf(el));
}

export function sketchConnection(c: SceneConnection, style: StyleProfile, metaphor: SceneGraph['metaphor'] = 'tree'): Sketch {
  const pen = new Pen(c.id, style);
  const sk = c.skeleton;
  if (c.kind === 'light') {
    pen.stroke('ray', sk, { tone: 'spark', width: style.ink * 0.7, opacity: 0.8, amp: 0.6, double: false });
    pen.stroke('ray-a', offsetLine(sk, (t) => 7 * (1 - t), 1), { tone: 'spark', width: style.ink * 0.45, opacity: 0.45, amp: 0.6, double: false });
    pen.stroke('ray-b', offsetLine(sk, (t) => 7 * (1 - t), -1), { tone: 'spark', width: style.ink * 0.45, opacity: 0.45, amp: 0.6, double: false });
    [0.35, 0.7].forEach((t, i) => drawMotif(pen, { position: pointAlong(sk, t).point, size: 7, rotation: i * 20 }, motifDef('spark'), 'spark', style, `sp${i}-`));
  } else if (c.kind === 'vine' && metaphor !== 'tree') {
    // Rivers join by currents, constellations by threads of starlight: no leaves.
    pen.stroke('current', sk, { tone: 'soft', width: style.ink * 0.75, opacity: 0.8, amp: metaphor === 'river' ? 2.4 : 0.8, wavelength: 90, double: false });
    if (metaphor === 'constellation') {
      const total = polylineLength(sk);
      for (let i = 1; i < Math.floor(total / 60); i++) {
        const p = pointAlong(sk, (i * 60) / total).point;
        pen.wash(`dot-${i}`, Array.from({ length: 6 }, (_, k) => ({ x: p.x + Math.cos(k) * 2.2, y: p.y + Math.sin(k) * 2.2 })), 'warm', 1, 'main', 0.2);
      }
    }
  } else if (c.kind === 'vine') {
    pen.stroke('vine', sk, { tone: 'soft', width: style.ink * 0.95, amp: 2.4, wavelength: 70 });
    const total = polylineLength(sk);
    const n = clamp(Math.floor(total / 85), 1, 8);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.6) / (n + 0.4);
      const { point, tangent } = pointAlong(sk, t);
      const side = i % 2 === 0 ? 1 : -1;
      const rot = (Math.atan2(tangent.y, tangent.x) * 180) / Math.PI + 90 + side * 60;
      const at = { x: point.x - tangent.y * side * 8, y: point.y + tangent.x * side * 8 };
      drawMotif(pen, { position: at, size: 9, rotation: rot }, motifDef('leaf'), 'soft', style, `lf${i}-`);
    }
  } else {
    pen.stroke('thread', sk, { tone: 'soft', width: style.ink * 0.6, opacity: 0.75, amp: 1, double: false });
  }
  if (c.label) {
    const { point, tangent } = pointAlong(sk, 0.5);
    pen.label({ label: c.label, labelAt: { x: point.x - tangent.y * 20, y: point.y + tangent.x * 20 - 4 }, role: 'detail' }, 'soft');
  }
  return pen.done(pointAlong(sk, 0.5).point);
}

/** The highlight an `emphasise` op adds, keyed by how many times it has been emphasised. */
export function sketchEmphasis(el: SceneElement, style: StyleProfile): Sketch | null {
  if (el.emphasis <= 0) return null;
  const pen = new Pen(`${el.id}:emph:${el.emphasis}`, style);
  const tone = el.emphasisTone ?? 'glow';
  if (el.skeleton && el.skeleton.length > 1 && el.role !== 'ground' && el.role !== 'canopy') {
    pen.stroke('trace', el.skeleton, { tone: 'spark', width: style.ink * (el.role === 'spine' ? 1.6 : 1.2), opacity: 0.85, amp: 1.8, layer: 'over', double: false });
  } else if (tone === 'underline' && el.labelAt && el.label) {
    const box = labelBox(el.label, el.labelAt, el.role);
    const y = box.y + box.h + 3;
    pen.stroke('underline', [{ x: box.x, y }, { x: box.x + box.w * 0.5, y: y + 3 }, { x: box.x + box.w, y: y - 1 }], { tone: 'spark', width: style.ink, amp: 1.2, layer: 'over', double: false });
  } else if (tone === 'circle') {
    const pts: Point[] = [];
    const rx = el.size * 1.5;
    const ry = el.size * 1.3;
    for (let i = 0; i <= 26; i++) {
      const a = -2.2 + (i / 22) * Math.PI * 2;
      const grow = 1 + i * 0.006;
      pts.push({ x: el.position.x + Math.cos(a) * rx * grow, y: el.position.y + Math.sin(a) * ry * grow });
    }
    pen.stroke('loop', pts, { tone: 'spark', width: style.ink * 0.95, amp: 1.5, layer: 'over', double: false });
  } else {
    const r = el.size * 1.35;
    pen.wash('glow', Array.from({ length: 14 }, (_, i) => ({ x: el.position.x + Math.cos((i / 14) * Math.PI * 2) * r, y: el.position.y + Math.sin((i / 14) * Math.PI * 2) * r })), 'warm', 0.3, 'under', 4);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.3;
      pen.stroke(`shine-${i}`, [{ x: el.position.x + Math.cos(a) * r, y: el.position.y + Math.sin(a) * r }, { x: el.position.x + Math.cos(a) * r * 1.28, y: el.position.y + Math.sin(a) * r * 1.28 }], {
        tone: 'spark',
        width: style.ink * 0.8,
        amp: 0.3,
        layer: 'over',
        double: false,
      });
    }
  }
  return pen.done(focusOf(el));
}

/** Approximate extent of the whole scene (for fitting the camera and export). */
export function sceneBounds(scene: SceneGraph, opts: { includeGround?: boolean } = {}): Bounds {
  const b = emptyBounds();
  for (const id of scene.order) {
    const el = scene.elements[id];
    if (!el) continue;
    if (el.role === 'ground' && !opts.includeGround) continue;
    if (el.skeleton) for (const p of el.skeleton) includePoint(b, p, (el.width ?? 8) / 2 + 12);
    else includePoint(b, el.position, el.size * 1.3);
    if (el.label && el.labelAt) {
      const box = labelBox(el.label, el.labelAt, el.role);
      includePoint(b, { x: box.x, y: box.y });
      includePoint(b, { x: box.x + box.w, y: box.y + box.h });
    }
  }
  for (const c of scene.connections) for (const p of c.skeleton) includePoint(b, p, 10);
  return b;
}
