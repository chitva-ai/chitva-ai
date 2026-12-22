/**
 * Dawnline's drawing: a doorstep onto a Canvas 2D context. It reads the rules'
 * state and never changes it.
 *
 * Colours are the design system's, read from the canvas's own computed tokens:
 * the line is ink (rice-flour white at night), light and life are saffron.
 * Terracotta is absent on purpose: it means AI, and nothing here is AI.
 */
import { follow, petalOf, type Head } from './weave.ts';
import type { Doorstep } from './night.ts';

/** Clockwise unit vectors for north, east, south and west. */
const UX = [0, 1, 0, -1];
const UY = [-1, 0, 1, 0];
const TAU = Math.PI * 2;

export interface Palette {
  ink: string;
  quiet: string;
  light: string;
  ground: string;
}

export function readPalette(el: Element): Palette {
  const css = getComputedStyle(el);
  const token = (name: string) => css.getPropertyValue(name).trim();
  return matchMedia('(forced-colors: active)').matches
    ? { ink: 'CanvasText', quiet: 'GrayText', light: 'Highlight', ground: 'Canvas' }
    : { ink: token('--ink-primary'), quiet: token('--ink-muted'), light: token('--accent-secondary'), ground: token('--bg-canvas') };
}

/** Where the field sits on the canvas: `s` pixels between dots, dot (0, 0) at (x, y). */
export interface Frame {
  s: number;
  x: number;
  y: number;
}

export function fit(d: Doorstep, w: number, h: number, most = 168): Frame {
  const { cols, rows } = d.field;
  const s = Math.min(most, w / (cols + 0.35), h / (rows + 0.35));
  return { s, x: (w - (cols - 1) * s) / 2, y: (h - (rows - 1) * s) / 2 };
}

export const gapPoint = (d: Doorstep, g: number) => {
  const { a, side } = d.field.gaps[g];
  const dot = d.field.dots[a];
  return { x: dot.x + UX[side] / 2, y: dot.y + UY[side] / 2 };
};

type Curve = [number, number, number, number, number, number, number, number];

/**
 * A petal as a cubic, clockwise, in field units. `open` says how linked each gap
 * is (0 to 1), so a gap can ease from one state to the other: the ends slide out
 * to the middle of the gap while the tangents turn from "go back" to "cross".
 */
function petalCurve(d: Doorstep, open: Float32Array, petal: number): Curve {
  const dot = d.field.dots[petal >> 2];
  const s = petal & 3;
  const e = (s + 1) & 3;
  const base = petal & ~3;
  const at = (side: number) => {
    const g = d.field.gapAt[base + side];
    return g < 0 ? 0 : open[g];
  };
  const [o0, o1] = [at(s), at(e)];
  const reach = (o: number) => 0.365 + 0.135 * o;
  const pull = (o: number) => 0.2 + 0.03 * o;
  const lean = 0.62;
  const x0 = dot.x + UX[s] * reach(o0);
  const y0 = dot.y + UY[s] * reach(o0);
  const x3 = dot.x + UX[e] * reach(o1);
  const y3 = dot.y + UY[e] * reach(o1);
  return [
    x0, y0,
    x0 + (UX[e] - UX[s] * lean * o0) * pull(o0), y0 + (UY[e] - UY[s] * lean * o0) * pull(o0),
    x3 - (-UX[s] + UX[e] * lean * o1) * pull(o1), y3 - (-UY[s] + UY[e] * lean * o1) * pull(o1),
    x3, y3,
  ];
}

const reversed = (c: Curve): Curve => [c[6], c[7], c[4], c[5], c[2], c[3], c[0], c[1]];

/** The first part of a curve, up to u (de Casteljau). Its last point is the point at u. */
function upTo(c: Curve, u: number): Curve {
  const mix = (a: number, b: number) => a + (b - a) * u;
  const out: number[] = [];
  for (const k of [0, 1]) {
    const [p0, p1, p2, p3] = [c[k], c[2 + k], c[4 + k], c[6 + k]];
    const [a, b, e] = [mix(p0, p1), mix(p1, p2), mix(p2, p3)];
    const [f, g] = [mix(a, b), mix(b, e)];
    out[k] = p0;
    out[2 + k] = a;
    out[4 + k] = f;
    out[6 + k] = mix(f, g);
  }
  return out as Curve;
}

/** Everything about a moment that is not in the rules. */
export interface Scene {
  frame: Frame;
  palette: Palette;
  /** How linked each gap looks, 0 to 1. */
  open: Float32Array;
  /** How far the lights are along their petals, 0 to 1. */
  u: number;
  /** Light left, 0 to 1. */
  glow: number;
  /** How grown each lit petal is, 0 to 1. */
  grown: Float32Array;
  /** The gaps under the pointer or the keyboard cursor. */
  aim: number[];
  ripples: { x: number; y: number; age: number }[];
  /** The whole pattern lights up when a doorstep is done, 0 to 1. */
  joy: number;
  /** The victory lap: where each petal comes on its line (0 to 1), and how far the lap is. */
  lap?: { rank: Float32Array; at: number };
  /** Overall opacity, for arriving and leaving. */
  alpha: number;
  showLights: boolean;
}

export const still = (d: Doorstep, frame: Frame, palette: Palette): Scene => ({
  frame, palette,
  open: Float32Array.from(d.linked), u: 0, glow: 1, grown: Float32Array.from(d.lit),
  aim: [], ripples: [], joy: 1, alpha: 1, showLights: false,
});

export function paint(ctx: CanvasRenderingContext2D, d: Doorstep, scene: Scene): void {
  const { frame, palette, open, grown, joy } = scene;
  const w = Math.max(1.6, Math.min(5, frame.s * 0.045)) / frame.s;
  const curves = Array.from(d.lit, (_, p) => petalCurve(d, open, p));
  const line = (c: Curve) => {
    ctx.moveTo(c[0], c[1]);
    ctx.bezierCurveTo(c[2], c[3], c[4], c[5], c[6], c[7]);
  };
  const stroke = (color: string, width: number, alpha: number, draw: () => void) => {
    ctx.beginPath();
    draw();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.globalAlpha = alpha * scene.alpha;
    ctx.stroke();
  };
  const disc = (color: string, x: number, y: number, r: number, alpha: number) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fillStyle = color;
    ctx.globalAlpha = alpha * scene.alpha;
    ctx.fill();
  };

  ctx.save();
  ctx.translate(frame.x, frame.y);
  ctx.scale(frame.s, frame.s);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Where a touch would land: a speck in every gap that is apart.
  d.field.gaps.forEach((_, g) => {
    if (open[g] > 0.5 || joy) return;
    const p = gapPoint(d, g);
    disc(palette.quiet, p.x, p.y, w * 0.7, 0.75);
  });

  // The flowers: one leaf of light for every lit petal.
  for (let p = 0; p < grown.length; p++) {
    if (!grown[p]) continue;
    const dot = d.field.dots[p >> 2];
    const turn = ((p & 3) * TAU) / 4 - TAU / 8;
    const k = grown[p];
    const r = 0.22 * k;
    ctx.save();
    ctx.translate(dot.x, dot.y);
    ctx.rotate(turn);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(r * 0.35, -r * 0.55, r * 0.95, -r * 0.35, r, 0);
    ctx.bezierCurveTo(r * 0.95, r * 0.35, r * 0.35, r * 0.55, 0, 0);
    ctx.fillStyle = palette.light;
    ctx.globalAlpha = (0.5 + 0.4 * joy) * k * scene.alpha;
    ctx.fill();
    ctx.restore();
  }

  // The line: quiet where no light has been, saffron where it has.
  const blind = d.foresight === 0;
  stroke(blind ? palette.ink : palette.quiet, w * 0.85, blind ? 0.62 : 0.8, () => curves.forEach((c, p) => d.lit[p] || line(c)));
  stroke(palette.light, w * 3.4, 0.12 + 0.16 * joy, () => curves.forEach((c, p) => d.lit[p] && line(c)));
  stroke(palette.light, w * 1.15, 1, () => curves.forEach((c, p) => d.lit[p] && line(c)));

  if (scene.lap && scene.lap.at < 1.2) {
    const { rank, at } = scene.lap;
    curves.forEach((c, p) => {
      const behind = at - rank[p];
      if (behind >= 0 && behind < 0.16) stroke(palette.ink, w * 1.5, 1 - behind / 0.16, () => line(c));
    });
  }

  if (scene.showLights) {
    // The way ahead, as far as this level shows it.
    if (!blind) {
      const seen = new Set<number>();
      for (const head of d.heads) {
        const path = follow(d.field, d.linked, head);
        const far = Math.min(path.length, d.foresight);
        for (let i = 0; i < far; i++) {
          const p = petalOf(path[i]);
          if (seen.has(p)) continue;
          seen.add(p);
          const fade = d.foresight === Infinity ? 1 : 1 - i / far;
          stroke(palette.ink, d.lit[p] ? w * 0.4 : w * 1.05, 0.95 * fade, () => line(curves[p]));
        }
      }
    }
    for (const head of d.heads) paintLight(head);
  }

  // Dots last, so that every line passes around them.
  d.field.dots.forEach((dot, i) => {
    const whole = grown[i * 4] + grown[i * 4 + 1] + grown[i * 4 + 2] + grown[i * 4 + 3] >= 4;
    disc(palette.ink, dot.x, dot.y, whole ? 0.05 : 0.04, 1);
  });

  scene.aim.forEach((g, i) => {
    const p = gapPoint(d, g);
    ctx.setLineDash(i ? [0.05, 0.05] : []);
    stroke(palette.ink, w * 0.6, i ? 0.6 : 0.95, () => {
      ctx.moveTo(p.x + 0.17, p.y);
      ctx.arc(p.x, p.y, 0.17, 0, TAU);
    });
    ctx.setLineDash([]);
  });
  for (const r of scene.ripples) {
    const radius = 0.14 + 0.42 * (1 - (1 - r.age) ** 3);
    stroke(palette.ink, w * 0.7, 0.7 * (1 - r.age), () => {
      ctx.moveTo(r.x + radius, r.y);
      ctx.arc(r.x, r.y, radius, 0, TAU);
    });
  }
  ctx.restore();

  function paintLight(head: Head) {
    const clockwise = curves[petalOf(head)];
    const travelled = upTo(head.spin === 1 ? clockwise : reversed(clockwise), scene.u);
    stroke(palette.light, w * 1.3, 1, () => line(travelled));
    const [x, y] = [travelled[6], travelled[7]];
    const size = 0.12 + 0.26 * scene.glow;
    const halo = ctx.createRadialGradient(x, y, 0, x, y, size);
    halo.addColorStop(0, palette.light);
    halo.addColorStop(1, 'transparent');
    ctx.beginPath();
    ctx.arc(x, y, size, 0, TAU);
    ctx.fillStyle = halo;
    ctx.globalAlpha = 0.75 * scene.alpha;
    ctx.fill();
    disc(palette.light, x, y, 0.075, 1);
    disc(palette.ink, x, y, 0.048, 1);
  }
}
