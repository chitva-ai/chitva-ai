/**
 * Hand-drawn motif library, in unit space: the element sits at (0, 0), its
 * radius is 1, y grows downwards, and "up" is -y. `sketch.ts` scales, rotates
 * and wobbles these into real strokes. Doodles, on purpose: a few honest
 * lines each, the way an illustrator sketches live.
 */

import type { Motif, Tone } from './schema';

export type U = [number, number];

export interface MotifStroke {
  pts: U[];
  closed?: boolean;
  tone?: Tone;
  /** Width multiplier. */
  w?: number;
  /** Straight segments instead of a smooth curve. */
  sharp?: boolean;
}

export interface MotifWash {
  pts: U[];
  tone?: Tone;
  /** Opacity multiplier. */
  o?: number;
}

export interface MotifDef {
  strokes: MotifStroke[];
  washes?: MotifWash[];
}

/* ── builders ───────────────────────────────────────────────────────────── */

const rad = (deg: number) => (deg * Math.PI) / 180;

export function arc(cx: number, cy: number, r: number, from: number, to: number, n = 14, ry = r): U[] {
  const out: U[] = [];
  for (let i = 0; i <= n; i++) {
    const a = rad(from + ((to - from) * i) / n);
    out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * ry]);
  }
  return out;
}

export const circle = (cx: number, cy: number, r: number, n = 16): U[] => arc(cx, cy, r, -90, 270, n).slice(0, -1);
export const ellipse = (cx: number, cy: number, rx: number, ry: number, n = 16): U[] => arc(cx, cy, rx, -90, 270, n, ry).slice(0, -1);

function rotate(pts: U[], deg: number, about: U = [0, 0]): U[] {
  const c = Math.cos(rad(deg));
  const s = Math.sin(rad(deg));
  return pts.map(([x, y]) => {
    const dx = x - about[0];
    const dy = y - about[1];
    return [about[0] + dx * c - dy * s, about[1] + dx * s + dy * c];
  });
}

const shift = (pts: U[], dx: number, dy: number): U[] => pts.map(([x, y]) => [x + dx, y + dy]);
const scale = (pts: U[], k: number): U[] => pts.map(([x, y]) => [x * k, y * k]);

/** A pointed leaf shape from base (0, 1) to tip (0, -1). */
function leafOutline(width = 0.48): U[] {
  return [
    [0, 1],
    [-width * 0.7, 0.55],
    [-width, 0],
    [-width * 0.75, -0.5],
    [0, -1],
    [width * 0.75, -0.5],
    [width, 0],
    [width * 0.7, 0.55],
  ];
}

function star(points: number, outer: number, inner: number, start = -90): U[] {
  const out: U[] = [];
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = rad(start + (i * 180) / points);
    out.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return out;
}

function petals(count: number, r: number, len: number, wid: number, start = -90): U[][] {
  const out: U[][] = [];
  for (let i = 0; i < count; i++) {
    const deg = start + (360 / count) * i;
    out.push(rotate(shift(ellipse(0, 0, wid, len, 10), 0, -(r + len * 0.55)), deg + 90));
  }
  return out;
}

/* ── the library ────────────────────────────────────────────────────────── */

const defs: Partial<Record<Motif, MotifDef>> = {
  seed: {
    strokes: [
      { pts: rotate(ellipse(0, 0, 0.55, 0.85, 14), -25), closed: true },
      { pts: rotate([[0, 0.55], [0.05, 0], [0, -0.6]], -25), w: 0.6 },
      { pts: [[0.1, -0.85], [0.35, -1.25], [0.75, -1.35]], tone: 'spark', w: 0.7 },
    ],
    washes: [{ pts: rotate(ellipse(0.06, 0.06, 0.5, 0.8, 12), -25), tone: 'warm' }],
  },
  sprout: {
    strokes: [
      { pts: [[0, 1], [0.05, 0.4], [-0.02, -0.2], [0, -0.45]] },
      { pts: shift(rotate(scale(leafOutline(0.5), 0.45), -55), -0.38, -0.62), closed: true },
      { pts: shift(rotate(scale(leafOutline(0.5), 0.45), 55), 0.38, -0.62), closed: true },
    ],
    washes: [
      { pts: shift(rotate(scale(leafOutline(0.5), 0.42), -55), -0.38, -0.62), tone: 'warm' },
      { pts: shift(rotate(scale(leafOutline(0.5), 0.42), 55), 0.38, -0.62), tone: 'warm' },
    ],
  },
  leaf: {
    strokes: [
      { pts: leafOutline(), closed: true },
      { pts: [[0, 1.15], [0, 0.4], [0.02, -0.4], [0, -0.85]], w: 0.55 },
    ],
    washes: [{ pts: leafOutline(0.44), tone: 'warm' }],
  },
  bud: {
    strokes: [
      { pts: [[0, 0.2], [-0.35, -0.2], [-0.2, -0.75], [0, -1], [0.2, -0.75], [0.35, -0.2]], closed: true },
      { pts: [[-0.4, 0.35], [-0.1, 0.1], [0, 0.25], [0.1, 0.1], [0.4, 0.35]], w: 0.7 },
      { pts: [[0, 0.3], [0, 1]], w: 0.7 },
    ],
    washes: [{ pts: [[0, 0.15], [-0.3, -0.2], [-0.17, -0.7], [0, -0.92], [0.17, -0.7], [0.3, -0.2]], tone: 'spark', o: 0.6 }],
  },
  blossom: {
    strokes: [...petals(5, 0.22, 0.42, 0.24).map((pts) => ({ pts, closed: true })), { pts: circle(0, 0, 0.2, 10), closed: true, tone: 'spark' as Tone }],
    washes: [...petals(5, 0.22, 0.4, 0.21).map((pts) => ({ pts, tone: 'warm' as Tone })), { pts: circle(0, 0, 0.18, 10), tone: 'spark' as Tone }],
  },
  fruit: {
    strokes: [
      { pts: [[0, -0.45], [-0.55, -0.4], [-0.75, 0.15], [-0.4, 0.75], [0, 0.82], [0.4, 0.75], [0.75, 0.15], [0.55, -0.4]], closed: true },
      { pts: [[0, -0.42], [0.05, -0.8], [0.18, -1]], w: 0.8 },
      { pts: shift(rotate(scale(leafOutline(0.45), 0.35), 60), 0.38, -0.82), closed: true, w: 0.7 },
      { pts: [[-0.4, -0.05], [-0.3, -0.25]], w: 0.6 },
    ],
    washes: [{ pts: [[0, -0.42], [-0.5, -0.36], [-0.7, 0.15], [-0.38, 0.7], [0, 0.78], [0.38, 0.7], [0.7, 0.15], [0.5, -0.36]], tone: 'spark', o: 0.55 }],
  },
  sun: {
    strokes: [
      { pts: circle(0, 0, 0.52, 18), closed: true, tone: 'spark' },
      ...Array.from({ length: 12 }, (_, i): MotifStroke => {
        const a = -90 + i * 30;
        const r0 = 0.7;
        const r1 = i % 2 === 0 ? 1.08 : 0.92;
        return { pts: [[Math.cos(rad(a)) * r0, Math.sin(rad(a)) * r0], [Math.cos(rad(a + 4)) * r1, Math.sin(rad(a + 4)) * r1]], tone: 'spark', w: 0.8 };
      }),
      { pts: arc(0, 0, 0.32, 200, 290, 6), tone: 'spark', w: 0.6 },
    ],
    washes: [{ pts: circle(0, 0, 0.5, 16), tone: 'warm', o: 1.2 }],
  },
  moon: {
    strokes: [{ pts: [...arc(0, 0, 0.85, -110, 110, 14), ...arc(0.38, 0, 0.6, 105, -105, 12)], closed: true }],
    washes: [{ pts: [...arc(0, 0, 0.82, -110, 110, 12), ...arc(0.38, 0, 0.62, 105, -105, 10)], tone: 'warm' }],
  },
  cloud: {
    strokes: [
      {
        pts: [
          ...arc(-0.55, 0.1, 0.35, 90, 250, 6),
          ...arc(-0.15, -0.2, 0.42, 200, 330, 6),
          ...arc(0.35, -0.05, 0.38, 240, 380, 6),
          ...arc(0.65, 0.25, 0.25, 290, 450, 5),
        ],
        closed: true,
        tone: 'soft',
      },
    ],
    washes: [{ pts: [...arc(-0.55, 0.1, 0.32, 90, 250, 5), ...arc(-0.15, -0.2, 0.39, 200, 330, 5), ...arc(0.35, -0.05, 0.35, 240, 380, 5), ...arc(0.65, 0.25, 0.22, 290, 450, 4)], tone: 'soft', o: 0.5 }],
  },
  star: {
    strokes: [{ pts: star(5, 1, 0.45), closed: true, sharp: true }],
    washes: [{ pts: star(5, 0.92, 0.42), tone: 'warm', o: 1.1 }],
  },
  spark: {
    strokes: [
      { pts: [[0, -1], [0.14, -0.14], [1, 0], [0.14, 0.14], [0, 1], [-0.14, 0.14], [-1, 0], [-0.14, -0.14]], closed: true, tone: 'spark', sharp: true },
      { pts: circle(0.75, -0.7, 0.08, 6), closed: true, tone: 'spark', w: 0.6 },
      { pts: circle(-0.7, 0.65, 0.06, 6), closed: true, tone: 'spark', w: 0.6 },
    ],
    washes: [{ pts: [[0, -0.85], [0.12, -0.12], [0.85, 0], [0.12, 0.12], [0, 0.85], [-0.12, 0.12], [-0.85, 0], [-0.12, -0.12]], tone: 'warm', o: 1.1 }],
  },
  lightbulb: {
    strokes: [
      { pts: [[-0.24, 0.42], [-0.3, 0.15], ...arc(0, -0.28, 0.55, 145, 395, 14), [0.3, 0.15], [0.24, 0.42]] },
      { pts: [[-0.24, 0.52], [0.24, 0.52]], w: 0.8 },
      { pts: [[-0.2, 0.66], [0.2, 0.66]], w: 0.8 },
      { pts: [[-0.12, 0.8], [0.12, 0.8]], w: 0.8 },
      { pts: [[-0.12, 0.3], [-0.12, -0.15], [-0.04, -0.3], [0.04, -0.15], [0.12, -0.3], [0.12, 0.3]], w: 0.6, tone: 'spark', sharp: true },
      { pts: [[-0.85, -0.85], [-0.68, -0.68]], tone: 'spark', w: 0.7 },
      { pts: [[0, -1.12], [0, -0.95]], tone: 'spark', w: 0.7 },
      { pts: [[0.85, -0.85], [0.68, -0.68]], tone: 'spark', w: 0.7 },
    ],
    washes: [{ pts: circle(0, -0.28, 0.5, 14), tone: 'warm' }],
  },
  question: {
    strokes: [
      { pts: [...arc(0, -0.38, 0.42, 190, 400, 10), [0.18, 0.05], [0, 0.22], [0, 0.42]], w: 1.2 },
      { pts: circle(0, 0.75, 0.08, 6), closed: true, w: 1.2 },
    ],
  },
  gear: {
    strokes: [
      {
        pts: Array.from({ length: 32 }, (_, i): U => {
          const tooth = Math.floor(i / 2) % 2 === 0;
          const r = tooth ? 0.95 : 0.72;
          const a = rad(-90 + i * (360 / 32));
          return [Math.cos(a) * r, Math.sin(a) * r];
        }),
        closed: true,
        sharp: true,
      },
      { pts: circle(0, 0, 0.28, 12), closed: true },
    ],
    washes: [{ pts: circle(0, 0, 0.7, 16), tone: 'warm', o: 0.7 }],
  },
  compass: {
    strokes: [
      { pts: circle(0, 0, 0.9, 18), closed: true },
      { pts: [[0, -0.72], [0.16, 0], [0, 0.72], [-0.16, 0]], closed: true, sharp: true },
      { pts: [[0, -1.05], [0, -0.9]], w: 0.7 },
      { pts: [[0.9, 0], [1.05, 0]], w: 0.7 },
      { pts: [[-1.05, 0], [-0.9, 0]], w: 0.7 },
    ],
    washes: [
      { pts: [[0, -0.68], [0.14, 0], [-0.14, 0]], tone: 'spark', o: 0.9 },
      { pts: circle(0, 0, 0.86, 16), tone: 'warm', o: 0.4 },
    ],
  },
  brush: {
    strokes: [
      { pts: [[0.92, -0.98], [0.2, -0.12]], w: 0.9 },
      { pts: [[0.8, -1.02], [0.1, -0.2]], w: 0.9 },
      { pts: [[0.24, -0.06], [0.06, -0.26], [-0.08, -0.12], [0.1, 0.08]], closed: true, sharp: true, w: 0.8 },
      { pts: [[-0.02, -0.05], [-0.32, 0.25], [-0.62, 0.72], [-0.2, 0.5], [0.1, 0.05]], closed: true },
      { pts: [[-0.95, 0.95], [-0.5, 0.8], [-0.05, 0.92], [0.45, 0.72]], tone: 'spark', w: 1.4 },
    ],
    washes: [
      { pts: [[-0.02, -0.02], [-0.3, 0.26], [-0.56, 0.66], [-0.2, 0.48], [0.07, 0.07]], tone: 'spark', o: 0.8 },
      { pts: [[0.92, -0.98], [0.2, -0.12], [0.1, -0.2], [0.8, -1.02]], tone: 'warm' },
    ],
  },
  book: {
    strokes: [
      { pts: [[0, 0.62], [0, -0.55]], w: 0.8 },
      { pts: [[0, -0.55], [-0.45, -0.68], [-0.95, -0.55], [-0.95, 0.68], [-0.45, 0.55], [0, 0.62]] },
      { pts: [[0, -0.55], [0.45, -0.68], [0.95, -0.55], [0.95, 0.68], [0.45, 0.55], [0, 0.62]] },
      { pts: [[-0.75, -0.25], [-0.2, -0.3]], w: 0.55, tone: 'soft' },
      { pts: [[-0.75, 0.05], [-0.25, 0.0]], w: 0.55, tone: 'soft' },
      { pts: [[0.2, -0.3], [0.75, -0.25]], w: 0.55, tone: 'soft' },
      { pts: [[0.25, 0.0], [0.75, 0.05]], w: 0.55, tone: 'soft' },
    ],
    washes: [{ pts: [[0, -0.5], [-0.9, -0.52], [-0.9, 0.62], [0, 0.58], [0.9, 0.62], [0.9, -0.52]], tone: 'warm', o: 0.6 }],
  },
  figure: {
    strokes: [
      { pts: circle(0, -0.68, 0.22, 12), closed: true },
      { pts: [[0, -0.44], [0.02, 0.25]] },
      { pts: [[-0.5, -0.35], [-0.2, -0.2], [0, -0.25], [0.2, -0.2], [0.5, -0.35]] },
      { pts: [[-0.32, 0.95], [-0.12, 0.55], [0.02, 0.25], [0.14, 0.55], [0.32, 0.95]] },
    ],
    washes: [{ pts: circle(0, -0.68, 0.2, 10), tone: 'warm' }],
  },
  figures: {
    strokes: [-0.68, 0, 0.68].flatMap((dx, i): MotifStroke[] => {
      const dy = i === 1 ? -0.12 : 0.05;
      const k = 0.55;
      return [
        { pts: shift(circle(0, -0.68 * k, 0.2 * k, 10), dx, dy - 0.25), closed: true },
        { pts: shift([[0, -0.45 * k], [0, 0.3 * k]], dx, dy - 0.2) },
        { pts: shift([[-0.2 * k, 0.95 * k], [0, 0.3 * k], [0.2 * k, 0.95 * k]], dx, dy - 0.2) },
      ];
    }).concat([{ pts: [[-0.95, -0.2], [-0.68, -0.32], [-0.35, -0.3], [0, -0.42], [0.35, -0.3], [0.68, -0.32], [0.95, -0.2]], w: 0.8 }]),
    washes: [-0.68, 0, 0.68].map((dx, i) => ({ pts: shift(circle(0, -0.68 * 0.55, 0.11, 8), dx, (i === 1 ? -0.12 : 0.05) - 0.25), tone: 'warm' as Tone })),
  },
  hand: {
    strokes: [
      {
        pts: [
          [-0.38, 1],
          [-0.42, 0.25],
          [-0.82, -0.05],
          [-0.78, -0.22],
          [-0.42, -0.08],
          [-0.42, -0.72],
          [-0.3, -0.82],
          [-0.2, -0.72],
          [-0.18, -0.25],
          [-0.14, -0.9],
          [-0.02, -1],
          [0.08, -0.9],
          [0.1, -0.25],
          [0.14, -0.82],
          [0.26, -0.9],
          [0.36, -0.8],
          [0.36, -0.2],
          [0.44, -0.62],
          [0.55, -0.68],
          [0.63, -0.58],
          [0.58, 0.25],
          [0.4, 1],
        ],
        sharp: false,
      },
    ],
    washes: [{ pts: [[-0.36, 0.95], [-0.4, -0.05], [0.56, -0.05], [0.38, 0.95]], tone: 'warm', o: 0.7 }],
  },
  heart: {
    strokes: [
      {
        pts: Array.from({ length: 24 }, (_, i): U => {
          const t = (i / 24) * Math.PI * 2;
          return [(16 * Math.sin(t) ** 3) / 17, -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17];
        }),
        closed: true,
        tone: 'spark',
      },
    ],
    washes: [
      {
        pts: Array.from({ length: 20 }, (_, i): U => {
          const t = (i / 20) * Math.PI * 2;
          return [(15 * Math.sin(t) ** 3) / 17, -(12 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17];
        }),
        tone: 'spark',
        o: 0.6,
      },
    ],
  },
  eye: {
    strokes: [
      { pts: [...arc(0, 0.55, 1.05, 212, 328, 10), ...arc(0, -0.55, 1.05, 32, 148, 10)], closed: true },
      { pts: circle(0, 0, 0.32, 12), closed: true },
      { pts: [[-0.5, -0.5], [-0.62, -0.75]], w: 0.6 },
      { pts: [[0, -0.55], [0, -0.85]], w: 0.6 },
      { pts: [[0.5, -0.5], [0.62, -0.75]], w: 0.6 },
    ],
    washes: [
      { pts: circle(0, 0, 0.3, 10), tone: 'warm' },
      { pts: circle(0, 0, 0.12, 8), tone: 'ink', o: 2.2 },
    ],
  },
  speech: {
    strokes: [
      { pts: [...arc(0, -0.1, 0.95, 120, 420, 18, 0.65), [-0.6, 0.9]], closed: true },
      { pts: circle(-0.35, -0.1, 0.06, 5), closed: true, w: 1.2 },
      { pts: circle(0, -0.1, 0.06, 5), closed: true, w: 1.2 },
      { pts: circle(0.35, -0.1, 0.06, 5), closed: true, w: 1.2 },
    ],
    washes: [{ pts: arc(0, -0.1, 0.9, 0, 360, 16, 0.6), tone: 'warm', o: 0.6 }],
  },
  key: {
    strokes: [
      { pts: circle(-0.55, 0, 0.36, 14), closed: true },
      { pts: [[-0.2, 0], [0.95, 0]] },
      { pts: [[0.6, 0], [0.6, 0.3], [0.75, 0.3], [0.75, 0]], sharp: true, w: 0.9 },
      { pts: [[0.85, 0], [0.85, 0.22]], w: 0.9 },
    ],
    washes: [{ pts: circle(-0.55, 0, 0.32, 12), tone: 'warm' }],
  },
  door: {
    strokes: [
      { pts: [[-0.55, 1], [-0.55, -0.35], ...arc(0, -0.35, 0.55, 180, 360, 10), [0.55, 1]] },
      { pts: [[-0.55, 1], [0.55, 1]], w: 0.8 },
      { pts: [[0.55, 1], [0.15, 0.82], [0.15, -0.35], [0.55, -0.62]], w: 0.8 },
      { pts: circle(0.25, 0.3, 0.05, 5), closed: true },
      { pts: [[0.65, -0.2], [1.0, -0.4]], tone: 'spark', w: 0.7 },
      { pts: [[0.68, 0.2], [1.05, 0.2]], tone: 'spark', w: 0.7 },
      { pts: [[0.65, 0.6], [1.0, 0.8]], tone: 'spark', w: 0.7 },
    ],
    washes: [{ pts: [[0.55, 0.98], [0.15, 0.8], [0.15, -0.33], [0.55, -0.6]], tone: 'warm', o: 1.2 }],
  },
  mountain: {
    strokes: [
      { pts: [[-1, 0.75], [-0.35, -0.45], [-0.05, 0.05], [0.35, -0.85], [1, 0.75]], sharp: true },
      { pts: [[0.13, -0.35], [0.25, -0.45], [0.35, -0.32], [0.46, -0.45], [0.56, -0.38]], w: 0.6, sharp: true },
      { pts: [[-0.55, 0.3], [-0.42, 0.15]], w: 0.55, tone: 'soft' },
      { pts: [[0.45, 0.2], [0.6, 0.4]], w: 0.55, tone: 'soft' },
    ],
    washes: [{ pts: [[-0.95, 0.72], [-0.35, -0.4], [-0.05, 0.08], [0.35, -0.8], [0.95, 0.72]], tone: 'soft', o: 0.5 }],
  },
  rocket: {
    strokes: [
      { pts: [[0, -1], [0.3, -0.55], [0.32, 0.35], [-0.32, 0.35], [-0.3, -0.55]], closed: true },
      { pts: circle(0, -0.3, 0.13, 10), closed: true },
      { pts: [[-0.32, 0.05], [-0.6, 0.5], [-0.3, 0.4]], w: 0.9 },
      { pts: [[0.32, 0.05], [0.6, 0.5], [0.3, 0.4]], w: 0.9 },
      { pts: [[-0.18, 0.45], [-0.08, 0.95], [0, 0.7], [0.08, 0.98], [0.18, 0.45]], tone: 'spark' },
    ],
    washes: [
      { pts: [[-0.16, 0.42], [-0.07, 0.9], [0, 0.68], [0.07, 0.92], [0.16, 0.42]], tone: 'spark', o: 0.9 },
      { pts: [[0, -0.95], [0.27, -0.55], [0.29, 0.32], [-0.29, 0.32], [-0.27, -0.55]], tone: 'warm', o: 0.5 },
    ],
  },
  globe: {
    strokes: [
      { pts: circle(0, 0, 0.9, 18), closed: true },
      { pts: ellipse(0, 0, 0.9, 0.3, 16), closed: true, w: 0.6, tone: 'soft' },
      { pts: ellipse(0, 0, 0.35, 0.9, 16), closed: true, w: 0.6, tone: 'soft' },
      { pts: [[-0.6, -0.45], [-0.3, -0.55], [-0.15, -0.3], [-0.4, -0.15]], w: 0.8 },
    ],
    washes: [{ pts: circle(0, 0, 0.86, 16), tone: 'warm', o: 0.5 }],
  },
  puzzle: {
    strokes: [
      {
        pts: [[-0.7, -0.7], [-0.15, -0.7], ...arc(0, -0.78, 0.18, 160, 380, 8), [0.15, -0.7], [0.7, -0.7], [0.7, -0.15], ...arc(0.8, 0, 0.18, 250, 470, 8), [0.7, 0.15], [0.7, 0.7], [-0.7, 0.7]],
        closed: true,
      },
    ],
    washes: [{ pts: [[-0.65, -0.65], [0.65, -0.65], [0.65, 0.65], [-0.65, 0.65]], tone: 'warm', o: 0.7 }],
  },
  wrench: {
    strokes: [
      { pts: [...arc(0.55, -0.55, 0.42, 160, 410, 12)], w: 1 },
      { pts: [[0.32, -0.2], [-0.75, 0.85], [-0.9, 0.7], [0.2, -0.32]] },
    ],
    washes: [{ pts: arc(0.55, -0.55, 0.38, 0, 360, 10), tone: 'warm', o: 0.5 }],
  },
  bird: {
    strokes: [
      { pts: [[-1, -0.05], [-0.65, -0.45], [-0.28, -0.35], [0, 0.05], [0.28, -0.35], [0.65, -0.45], [1, -0.05]], w: 1.1 },
      { pts: [[-0.08, 0.02], [0, 0.16], [0.08, 0.02]], w: 0.7 },
    ],
  },
  butterfly: {
    strokes: [
      { pts: [[0, -0.1], [-0.35, -0.75], [-0.85, -0.65], [-0.75, -0.1], [-0.05, 0]], closed: true },
      { pts: [[0, -0.1], [0.35, -0.75], [0.85, -0.65], [0.75, -0.1], [0.05, 0]], closed: true },
      { pts: [[-0.05, 0.05], [-0.6, 0.15], [-0.5, 0.6], [-0.05, 0.25]], closed: true },
      { pts: [[0.05, 0.05], [0.6, 0.15], [0.5, 0.6], [0.05, 0.25]], closed: true },
      { pts: [[0, -0.25], [0, 0.45]], w: 1.2 },
      { pts: [[0, -0.25], [-0.15, -0.6], [-0.28, -0.72]], w: 0.6 },
      { pts: [[0, -0.25], [0.15, -0.6], [0.28, -0.72]], w: 0.6 },
    ],
    washes: [
      { pts: [[0, -0.1], [-0.33, -0.7], [-0.8, -0.62], [-0.7, -0.1]], tone: 'warm' },
      { pts: [[0, -0.1], [0.33, -0.7], [0.8, -0.62], [0.7, -0.1]], tone: 'warm' },
      { pts: [[-0.05, 0.08], [-0.55, 0.17], [-0.47, 0.55]], tone: 'spark', o: 0.6 },
      { pts: [[0.05, 0.08], [0.55, 0.17], [0.47, 0.55]], tone: 'spark', o: 0.6 },
    ],
  },
  boat: {
    strokes: [
      { pts: [[-0.9, 0.2], [-0.6, 0.6], [0.6, 0.6], [0.95, 0.2]], closed: true },
      { pts: [[0, 0.2], [0, -1]], w: 0.9 },
      { pts: [[0.05, -0.9], [0.65, 0.05], [0.05, 0.05]], closed: true, sharp: true },
      { pts: [[-0.05, -0.6], [-0.5, 0.05], [-0.05, 0.05]], closed: true, sharp: true, w: 0.8 },
      { pts: [[-1, 0.85], [-0.6, 0.75], [-0.2, 0.85], [0.2, 0.75], [0.6, 0.85], [1, 0.75]], w: 0.6, tone: 'soft' },
    ],
    washes: [
      { pts: [[0.05, -0.85], [0.6, 0.03], [0.05, 0.03]], tone: 'warm' },
      { pts: [[-0.85, 0.22], [-0.58, 0.57], [0.58, 0.57], [0.9, 0.22]], tone: 'spark', o: 0.5 },
    ],
  },
  reed: {
    strokes: [
      { pts: [[-0.3, 1], [-0.35, 0.3], [-0.55, -0.6]], w: 0.8 },
      { pts: [[0, 1], [0.02, 0.2], [0.05, -0.4]], w: 0.8 },
      { pts: [[0.3, 1], [0.4, 0.4], [0.7, -0.3]], w: 0.8 },
      { pts: ellipse(0.05, -0.62, 0.09, 0.28, 10), closed: true },
    ],
    washes: [{ pts: ellipse(0.05, -0.62, 0.08, 0.26, 8), tone: 'spark', o: 0.8 }],
  },
  spring: {
    strokes: [
      { pts: ellipse(0, 0.2, 1, 0.42, 18), closed: true },
      { pts: ellipse(0, 0.2, 0.62, 0.25, 14), closed: true, w: 0.7, tone: 'soft' },
      { pts: ellipse(0, 0.2, 0.28, 0.11, 10), closed: true, w: 0.6, tone: 'soft' },
      { pts: [[0, -0.1], [-0.05, -0.55], [0, -0.9]], w: 0.7, tone: 'soft' },
      { pts: [[-0.3, -0.25], [-0.35, -0.6]], w: 0.6, tone: 'soft' },
      { pts: [[0.3, -0.25], [0.38, -0.55]], w: 0.6, tone: 'soft' },
    ],
    washes: [{ pts: ellipse(0, 0.2, 0.95, 0.38, 16), tone: 'warm', o: 0.8 }],
  },
  comet: {
    strokes: [
      { pts: circle(0.55, 0, 0.28, 12), closed: true, tone: 'spark' },
      { pts: [[0.3, -0.15], [-0.2, -0.3], [-1, -0.35]], w: 0.8, tone: 'spark' },
      { pts: [[0.27, 0], [-0.3, 0.02], [-0.9, 0.05]], w: 0.7, tone: 'spark' },
      { pts: [[0.3, 0.15], [-0.15, 0.32], [-0.75, 0.42]], w: 0.6, tone: 'spark' },
    ],
    washes: [{ pts: circle(0.55, 0, 0.25, 10), tone: 'warm', o: 1.2 }],
  },
};

/** A motif's drawing; unknown motifs fall back to a spark rather than failing. */
export function motifDef(motif: Motif): MotifDef {
  return defs[motif] ?? defs.spark!;
}

/** True for motifs drawn from the element's skeleton rather than this library. */
export function isSkeletonMotif(motif: Motif): boolean {
  return ['ground', 'root', 'trunk', 'branch', 'canopy', 'river', 'stream', 'sea', 'milkyway', 'chain', 'halo'].includes(motif);
}
