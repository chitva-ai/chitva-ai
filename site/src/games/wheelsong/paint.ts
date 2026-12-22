/**
 * Wheelsong's drawing, on a Canvas 2D context. It reads the game and never changes it.
 *
 * The line is drawn the way a long exposure would catch it: brighter where the
 * light moves slowly, thinner where it hurries. Colours are read from the page's
 * custom properties, which mix them from the design system's tokens. Terracotta
 * is absent on purpose: it means AI, and nothing here is AI.
 */
import { TAU, lightAt, petals, trace, type Spot, type Wheel } from './wheels.ts';

export interface Palette {
  ink: string;
  quiet: string;
  ground: string;
  /** One for each wheel. The first is saffron, the light's own. */
  wheels: string[];
}

export function readPalette(el: Element): Palette {
  // A custom property comes back as it was written, so let a real one resolve the mix.
  const probe = el.ownerDocument.createElement('i');
  el.after(probe);
  const read = (value: string) => {
    probe.style.color = value;
    return getComputedStyle(probe).color;
  };
  const plain = matchMedia('(forced-colors: active)').matches;
  const palette = plain
    ? { ink: 'CanvasText', quiet: 'GrayText', ground: 'Canvas', wheels: ['Highlight', 'CanvasText', 'CanvasText', 'CanvasText'] }
    : {
        ink: read('var(--ink-primary)'), quiet: read('var(--ink-muted)'), ground: read('var(--bg-canvas)'),
        wheels: [0, 1, 2, 3].map((i) => read(`var(--wheel-${i})`)),
      };
  probe.remove();
  return palette;
}

/** Where a flower sits: its middle, and pixels per unit of size. */
export interface Place {
  x: number;
  y: number;
  s: number;
}

const at = (p: Place, spot: Spot): [number, number] => [p.x + spot.x * p.s, p.y + spot.y * p.s];

function path(ctx: CanvasRenderingContext2D, loop: Float32Array, p: Place, from = 0, to = 1, turn = 0, scale = 1) {
  const last = loop.length / 2 - 1;
  const [c, s] = [Math.cos(turn) * p.s * scale, Math.sin(turn) * p.s * scale];
  ctx.beginPath();
  for (let i = Math.floor(from * last); i <= Math.ceil(to * last); i++) {
    const [x, y] = [loop[i * 2], loop[i * 2 + 1]];
    ctx.lineTo(p.x + x * c - y * s, p.y + x * s + y * c);
  }
}

function glowing(ctx: CanvasRenderingContext2D, color: string, x: number, y: number, r: number, alpha: number) {
  const halo = ctx.createRadialGradient(x, y, 0, x, y, r);
  halo.addColorStop(0, color);
  halo.addColorStop(1, 'transparent');
  ctx.globalAlpha = alpha;
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

/** The flower's colours, from the middle out. */
function shades(ctx: CanvasRenderingContext2D, colors: string[], p: Place, reach: number) {
  const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, Math.max(1, reach * p.s));
  g.addColorStop(0, colors[2]);
  g.addColorStop(0.38, colors[3]);
  g.addColorStop(0.7, colors[1]);
  g.addColorStop(1, colors[0]);
  return g;
}

/** The line itself, exposed for as long as the light stayed. */
export function line(ctx: CanvasRenderingContext2D, loop: Float32Array, p: Place, color: string | CanvasGradient, wide: number, alpha: number, to = 1) {
  const last = Math.floor((loop.length / 2 - 1) * to);
  if (last < 1) return;
  ctx.strokeStyle = color;
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.globalAlpha = alpha * 0.16;
  ctx.lineWidth = wide * 4.5;
  path(ctx, loop, p, 0, to);
  ctx.stroke();
  const long = new Float32Array(last);
  let mean = 0;
  for (let i = 0; i < last; i++) {
    long[i] = Math.hypot(loop[i * 2 + 2] - loop[i * 2], loop[i * 2 + 3] - loop[i * 2 + 1]);
    mean += long[i] / last;
  }
  // Six exposures rather than one per point: each is a single path.
  for (let e = 0; e < 6; e++) {
    ctx.beginPath();
    let open = false;
    for (let i = 0; i < last; i++) {
      const slow = Math.min(5, Math.max(0, Math.floor((mean / (long[i] || 1e-6) - 0.55) * 3.2)));
      if (slow === e) {
        if (!open) ctx.moveTo(p.x + loop[i * 2] * p.s, p.y + loop[i * 2 + 1] * p.s);
        ctx.lineTo(p.x + loop[i * 2 + 2] * p.s, p.y + loop[i * 2 + 3] * p.s);
      }
      open = slow === e;
    }
    ctx.globalAlpha = alpha;
    ctx.lineWidth = wide * (0.7 + e * 0.2);
    ctx.stroke();
  }
}

/** A finished flower, `open` 0 to 1: its own shape, nested and turned until it fills with petals. */
export function bloom(ctx: CanvasRenderingContext2D, wheels: Wheel[], p: Place, reach: number, palette: Palette, open: number) {
  const loop = trace(wheels, 300);
  const n = petals(wheels) || 1;
  const fill = shades(ctx, palette.wheels, p, reach);
  ctx.lineJoin = 'round';
  for (let k = 5; k >= 0; k--) {
    const grown = Math.max(0, Math.min(1, open * 2.2 - k * 0.24));
    if (!grown) continue;
    const ease = 1 - (1 - grown) ** 3;
    path(ctx, loop, p, 0, 1, (k % 2) * (Math.PI / n) * ease, (1 - k * 0.15) * (0.6 + 0.4 * ease));
    ctx.fillStyle = ctx.strokeStyle = fill;
    ctx.globalAlpha = 0.17 * ease;
    ctx.fill('evenodd');
    if (!k) continue;
    ctx.globalAlpha = 0.5 * ease;
    ctx.lineWidth = Math.max(0.6, reach * p.s * 0.004);
    ctx.stroke();
  }
}

/** The wheels at one moment, each on the rim of the one before, and the light on the last. */
export function works(ctx: CanvasRenderingContext2D, wheels: Wheel[], p: Place, u: number, palette: Palette, alpha: number) {
  let hub: Spot = { x: 0, y: 0 };
  wheels.forEach((w, i) => {
    const arm = lightAt([w], u);
    const rim = { x: hub.x + arm.x, y: hub.y + arm.y };
    const [x, y] = at(p, hub);
    ctx.strokeStyle = ctx.fillStyle = palette.wheels[i];
    ctx.lineWidth = 1.25;
    ctx.globalAlpha = 0.42 * alpha;
    ctx.beginPath();
    ctx.arc(x, y, w.size * p.s, 0, TAU);
    ctx.stroke();
    ctx.globalAlpha = 0.9 * alpha;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(...at(p, rim));
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, 2.6, 0, TAU);
    ctx.fill();
    hub = rim;
  });
}

export function light(ctx: CanvasRenderingContext2D, loop: Float32Array, p: Place, spot: Spot, u: number, palette: Palette, size: number) {
  const tail = 0.055;
  ctx.strokeStyle = palette.ink;
  ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    ctx.globalAlpha = 0.24;
    ctx.lineWidth = size * (0.3 + i * 0.16);
    path(ctx, loop, p, Math.max(0, u - tail * (1 - i / 4)), u);
    ctx.stroke();
  }
  const [x, y] = at(p, spot);
  glowing(ctx, palette.wheels[0], x, y, size * 4.4, 0.8);
  ctx.globalAlpha = 1;
  ctx.fillStyle = palette.ink;
  ctx.beginPath();
  ctx.arc(x, y, size * 0.85, 0, TAU);
  ctx.fill();
}

/** Faint rings, one for every unit of size: a ruler that looks like a sky. */
export function rings(ctx: CanvasRenderingContext2D, p: Place, reach: number, palette: Palette, alpha: number) {
  ctx.strokeStyle = palette.quiet;
  ctx.lineWidth = 1;
  for (let r = 1; r <= reach; r++) {
    ctx.globalAlpha = alpha * (r === reach ? 0.5 : 0.24);
    ctx.setLineDash(r === reach ? [] : [1, 5]);
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * p.s, 0, TAU);
    ctx.stroke();
  }
  ctx.setLineDash([]);
}

/** A star: a speck that warms as the line comes near, and opens into four points when it is touched. */
export function star(ctx: CanvasRenderingContext2D, p: Place, spot: Spot, warm: number, lit: number, flash: number, palette: Palette, size: number) {
  const [x, y] = at(p, spot);
  if (warm + lit > 0) glowing(ctx, palette.wheels[0], x, y, size * (2.2 + lit * 1.6 + flash * 3), 0.35 * warm + 0.45 * lit + 0.2 * flash);
  const r = size * (0.95 + 0.75 * lit + 0.7 * flash);
  const pinch = r * (0.62 - 0.36 * lit);
  ctx.globalAlpha = 0.85 + 0.15 * lit;
  ctx.fillStyle = palette.ink;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const far = i % 2 ? pinch : r;
    ctx.lineTo(x + Math.sin((i * TAU) / 8) * far, y - Math.cos((i * TAU) / 8) * far);
  }
  ctx.fill();
}

/** A dark moon with a thin lit edge. When the line crosses it, the whole rim shows. */
export function moon(ctx: CanvasRenderingContext2D, p: Place, spot: Spot, r: number, crossed: boolean, palette: Palette) {
  const [x, y] = at(p, spot);
  ctx.globalAlpha = 1;
  ctx.fillStyle = palette.ground;
  ctx.strokeStyle = crossed ? palette.ink : palette.quiet;
  ctx.lineWidth = crossed ? 2 : 1;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = palette.ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (crossed) {
    const d = r * 0.4;
    ctx.moveTo(x - d, y - d);
    ctx.lineTo(x + d, y + d);
    ctx.moveTo(x + d, y - d);
    ctx.lineTo(x - d, y + d);
  } else ctx.arc(x, y, r, -0.35 * Math.PI, 0.2 * Math.PI);
  ctx.stroke();
}

/** A flower and its colours in one go, for the garden. */
export function flower(ctx: CanvasRenderingContext2D, wheels: Wheel[], p: Place, reach: number, palette: Palette) {
  bloom(ctx, wheels, p, reach, palette, 1);
  line(ctx, trace(wheels), p, shades(ctx, palette.wheels, p, reach), Math.max(0.9, reach * p.s * 0.011), 1);
}

export { shades };
