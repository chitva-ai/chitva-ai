/**
 * Pinechime's drawing, on a Canvas 2D context. It reads the game and never changes it.
 * The dusk, the mountains and the snow on the ground stand still, so they are not here:
 * Mountains.astro draws them once, behind the canvas.
 *
 * Across is pitch and down is depth, everywhere: a flake falls in the very column of its
 * bell. Colours are read from the page's custom properties, which mix them from the design
 * system's tokens. Terracotta is absent on purpose: it means AI, and nothing here is AI.
 */
import { seeded } from '../shared.ts';
import { BUILD } from './song.ts';
import type { Tree } from './tree.ts';

const TAU = Math.PI * 2;
type Ctx = CanvasRenderingContext2D;

export interface Palette {
  ink: string;
  quiet: string;
  ground: string;
  /** Saffron: the lantern, and every call that sets out from it. */
  light: string;
  pine: string;
  shade: string;
  /** Needles far from the light, and close to it. */
  deep: string;
  warm: string;
  /** Snow that the moon does not reach. */
  dim: string;
  /** From the lowest note to the highest. Taken by bellColour. */
  bells: string[];
  /** Each colour above, all but gone. Fading to `transparent` would fade through black, and leave a dark ring around every glow. */
  faint: Map<string, string>;
  /** Forced colours: lines and full colours only. A glow in someone's own contrast theme is a grey smear. */
  plain: boolean;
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
  const colours = plain
    ? { ink: 'CanvasText', quiet: 'GrayText', ground: 'Canvas', light: 'Highlight', pine: 'GrayText', shade: 'CanvasText', deep: 'Canvas', warm: 'GrayText', dim: 'Canvas', bells: ['CanvasText'] }
    : {
        ink: read('var(--ink-primary)'), quiet: read('var(--ink-secondary)'), ground: read('var(--bg-canvas)'),
        light: read('var(--light)'), pine: read('var(--pine)'), shade: read('var(--shade)'),
        deep: read('color-mix(in oklab, var(--pine) 26%, var(--bg-canvas))'), warm: read('color-mix(in oklab, var(--pine) 58%, var(--light))'), dim: read('color-mix(in oklab, var(--shade) 44%, var(--snow))'),
        bells: Array.from({ length: 9 }, (_, i) => read(`color-mix(in oklch, var(--low), var(--high) ${i * 12.5}%)`)),
      };
  const faint = new Map([...colours.bells, colours.light, colours.quiet, colours.ground, colours.ink].map((c) => [c, read(`color-mix(in srgb, ${c} 1%, transparent)`)]));
  probe.remove();
  return { ...colours, faint, plain };
}

export const bellColour = (p: Palette, bell: number, bells: number) => p.bells[Math.round((bell / Math.max(1, bells - 1)) * (p.bells.length - 1))];

/** Where the pine is on the canvas, in pixels. */
export interface Place {
  /** The middle of the first column, the width of each, and the middle of the pine. */
  x: number;
  column: number;
  mid: number;
  /** Where flakes land, how far down one branch is, where the light ends, and the ground. */
  crown: number;
  row: number;
  edge: number;
  foot: number;
  /** A bell's size. */
  r: number;
  /** How far a flake falls in one beat. */
  gap: number;
}

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * `rows`: how many branches the pine has. `light`: how many the lantern reaches. `sees`: how many beats of snow the sky has room for.
 * `high`: how high a branch may be. `flat`: how much wider than that a column may be.
 */
export function place(box: Box, bells: number, rows: number, light: number, sees: number, high = 136, flat = 1.1): Place {
  const sky = Math.min(210, Math.max(72, box.height * 0.27));
  // In a window too small to play in, it is still a pine.
  const row = Math.max(8, Math.min(high, (box.height - sky - 26) / (rows + 0.1)));
  // Never much wider than high: where there is little room, as on a phone's title screen, it is a small pine and not a flat one.
  const column = Math.max(8, Math.min(108, (box.width - 8) / bells, row * flat));
  // It stands on the ground. What is left over is sky.
  const foot = box.top + box.height - 18;
  const crown = foot - (rows + 0.1) * row;
  const mid = box.left + box.width / 2;
  return {
    x: mid - ((bells - 1) / 2) * column,
    column,
    mid,
    crown,
    row,
    edge: crown + (light + 0.12) * row,
    foot,
    r: Math.max(7, Math.min(column * 0.45, row * 0.35, 32)),
    gap: (crown - box.top - 20) / sees,
  };
}

export const down = (p: Place, depth: number) => p.crown + (depth - 0.38) * p.row;
/** How high the lantern hangs over the first branch, and the pine's tip over the lantern. */
const lamp = (p: Place) => p.crown + p.row * 0.02;
const tip = (p: Place) => p.crown - Math.max(20, p.row * 0.5);

function glow(ctx: Ctx, palette: Palette, color: string, x: number, y: number, r: number, alpha: number) {
  if (alpha <= 0.01 || palette.plain) return;
  const halo = ctx.createRadialGradient(x, y, 0, x, y, r);
  halo.addColorStop(0, color);
  halo.addColorStop(1, palette.faint.get(color) ?? 'transparent');
  ctx.globalAlpha = alpha;
  ctx.fillStyle = halo;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

const disc = (ctx: Ctx, x: number, y: number, r: number) => {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
};

/** Half the width of the pine at the lower edge of branch k. */
const reach = (p: Place, k: number, rows: number, bells: number) => ((bells * p.column) / 2 + p.r * 0.3) * (0.5 + 0.55 * Math.min(1, k / rows));

/** Fades from one colour to nothing, or the other way round, along a line or from a middle. */
function fade(ctx: Ctx, color: Palette, tone: string, from: [number, number], to: [number, number], stops: number[]) {
  const g = ctx.createLinearGradient(...from, ...to);
  stops.forEach((full, i) => g.addColorStop(i / (stops.length - 1), full ? tone : color.faint.get(tone)!));
  return g;
}

const BOUGH = [560, 200];
/**
 * One bough, from the trunk at the left to its tip at the right: twigs on both sides of a
 * stem that bows under the snow, and needles on every twig. The whole pine is made of it.
 */
function bough(needles: string[], snow: string, thick: number) {
  const c = document.createElement('canvas');
  [c.width, c.height] = BOUGH;
  const ctx = c.getContext('2d')!;
  const random = seeded('bough');
  ctx.lineCap = 'round';
  const stroke = (x: number, y: number, dx: number, dy: number, tone: string, width: number) => {
    ctx.strokeStyle = tone;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + dx, y + dy);
    ctx.stroke();
  };
  for (let i = 0; i < 76; i++) {
    const t = i / 76;
    const [x, y] = [t * 520, 62 + t * t * 46];
    const side = i % 2 ? 1 : -1;
    // Twigs are longest a third of the way out, and all of them lean towards the tip.
    const long = (30 + 92 * Math.sin(Math.min(1, t * 1.3 + 0.16) * Math.PI)) * (0.75 + random() * 0.4);
    const [dx, dy] = [long * 0.72, long * (side > 0 ? 0.62 : -0.3) + long * 0.12];
    for (let n = 0; n < 15; n++) {
      const u = n / 15;
      const [nx, ny] = [x + dx * u, y + dy * u + u * u * long * 0.12];
      for (const way of [-1, 1]) stroke(nx, ny, 9 + random() * 9, way * (6 + random() * 8) * (1 - u * 0.5) + 5, needles[(random() * needles.length) | 0], 2.4);
    }
    // Snow lies on top, in lumps.
    for (let n = 0; n < 5; n++) {
      const u = random() * 0.8;
      if (random() < 0.62) stroke(x + dx * u, y + dy * u - 5, 5 + random() * 13, 1 + random() * 3, snow, thick * (0.5 + random()));
    }
  }
  return c;
}
let boughs: { by: Palette; dark: HTMLCanvasElement; bright: HTMLCanvasElement } | undefined;

/**
 * The pine, one tier of boughs for each branch: green and warm where the lantern reaches, and
 * nearly night below. `glee` (0 to 1) makes the lantern burn brighter.
 */
export function pine(ctx: Ctx, p: Place, rows: number, bells: number, light: number, color: Palette, glee: number) {
  const top = tip(p);
  const lampY = lamp(p);
  if (boughs?.by !== color) boughs = { by: color, dark: bough([color.deep, color.ground], color.deep, 6), bright: bough([color.pine, color.warm, color.deep], color.shade, 5) };
  const tall = p.row * 1.12;
  /** Hangs a bough with its foot at x, y and its tip at tx, ty. `full`: how thick it may be for its length. */
  const hangs = (x: number, y: number, tx: number, ty: number, bright: number, full: number) => {
    const [dx, dy] = [tx - x, ty - y];
    const long = Math.hypot(dx, dy);
    ctx.save();
    ctx.translate(x, y);
    // Mirrored on the left, so that the snow is always on top.
    ctx.scale(dx < 0 ? -1 : 1, 1);
    ctx.rotate(Math.atan2(dy, Math.abs(dx)) - 0.1);
    const high = Math.min(tall, long * full);
    const at = [0, -high * 0.31, long * 1.05, high] as const;
    ctx.globalAlpha = 1;
    ctx.drawImage(boughs!.dark, ...at);
    // Light grows weaker with every step away from the lantern.
    ctx.globalAlpha = bright / (1 + (Math.hypot(tx - p.mid, (ty - lampY) * 1.2) / (p.row * (3 + glee))) ** 2);
    if (bright) ctx.drawImage(boughs!.bright, ...at);
    ctx.restore();
  };
  ctx.globalAlpha = 1;
  ctx.fillStyle = color.ground;
  ctx.fillRect(p.mid - p.r * 0.35, p.foot - p.row * 0.4, p.r * 0.7, p.row * 0.4 + 14);
  // From the ground up, so that each tier lies over the one below it.
  // The last one is only half a tier, and makes the point.
  for (let k = Math.ceil(rows); k > 0; k = k > 1 ? k - 1 : k - 0.55) {
    const low = Math.min(p.foot, p.crown + k * p.row);
    const wide = reach(p, k, rows, bells) * (k < 1 ? 0.3 : 1);
    const high = k < 1 ? top : p.crown + (k - 1.3) * p.row;
    const bright = Math.max(0, Math.min(1, light - k + 1));
    ctx.beginPath();
    ctx.moveTo(p.mid, high);
    ctx.lineTo(p.mid - wide * 0.7, low - p.row * 0.22);
    ctx.lineTo(p.mid + wide * 0.7, low - p.row * 0.22);
    ctx.closePath();
    ctx.globalAlpha = 1;
    ctx.fillStyle = color.deep;
    ctx.fill();
    if (color.plain) {
      ctx.strokeStyle = color.pine;
      ctx.lineWidth = 1;
      if (!bright) ctx.setLineDash([3, 6]);
      ctx.stroke();
      ctx.setLineDash([]);
      continue;
    }
    // The outer boughs first, then nearer and nearer to whoever looks.
    const n = 8;
    for (let i = n; i >= 0; i--) for (const side of [-1, 1]) {
      const u = (side * i) / n;
      const up = (i % 2) * p.row * 0.24;
      hangs(p.mid + u * wide * 0.1, high + (low - high) * (k < 1 ? 0.42 : 0.34) - up, p.mid + u * wide * (i % 2 ? 0.9 : 1), low + (1 - u * u) * p.row * 0.1 - up, bright, k < 1 ? 0.36 : 0.8);
    }
    // The youngest shoot stands up behind the lantern.
    if (k < 1) hangs(p.mid, low, p.mid, top - p.row * 0.2, 1, 0.24);
    // The tier above will throw its shadow here. It falls on needles only.
    ctx.globalCompositeOperation = 'source-atop';
    ctx.globalAlpha = 0.8;
    ctx.fillStyle = fade(ctx, color, color.ground, [0, high + p.row * 0.3], [0, high + p.row * 0.95], [1, 0]);
    if (k >= 1) ctx.fillRect(p.mid - wide, high, wide * 2, p.row * 1.3);
    ctx.globalCompositeOperation = 'source-over';
  }
  if (!color.plain) {
    // The light itself: strong at the lantern, and gone where the dark begins.
    const wide = (bells * p.column) / 2 + p.r * 2;
    const deep = p.edge - lampY;
    ctx.save();
    ctx.translate(p.mid, lampY);
    ctx.scale(wide / deep, 1);
    for (const [size, alpha] of [[1.1, 0.2], [0.6, 0.22]]) glow(ctx, color, color.light, 0, 0, deep * size, alpha + glee * 0.08);
    ctx.restore();
    // Behind the pine: its shadow on the snow, and a little light around it.
    ctx.globalCompositeOperation = 'destination-over';
    ctx.save();
    ctx.translate(p.mid, p.foot + 6);
    ctx.scale(1, 0.09);
    glow(ctx, color, color.ground, 0, 0, wide * 0.95, 0.9);
    glow(ctx, color, color.light, 0, 0, wide * 1.8, 0.2);
    ctx.restore();
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.strokeStyle = color.light;
  ctx.lineWidth = 1.4;
  ctx.globalAlpha = 0.7;
  ctx.setLineDash([1, 9]);
  ctx.beginPath();
  const half = (bells * p.column) / 2 + p.r;
  ctx.moveTo(p.mid - half, p.edge - p.row * 0.12);
  ctx.quadraticCurveTo(p.mid, p.edge + p.row * 0.12, p.mid + half, p.edge - p.row * 0.12);
  ctx.stroke();
  ctx.setLineDash([]);
}

/** The lantern at the top of the pine: a roof, four panes and a flame. */
export function lantern(ctx: Ctx, p: Place, color: Palette, glee: number) {
  const s = Math.max(7, p.r * 0.52);
  const [x, y] = [p.mid, lamp(p) - s * 0.9];
  glow(ctx, color, color.light, x, y, s * 7, 0.5 + glee * 0.2);
  glow(ctx, color, color.light, x, y, s * 2.6, 0.9);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.globalAlpha = 1;
  ctx.fillStyle = color.light;
  ctx.fillRect(-0.62, -0.8, 1.24, 1.6);
  ctx.fillStyle = color.ink;
  ctx.fill(new Path2D('M0-.3Q.36 .3 0 .64-.36 .3 0-.3Z'));
  ctx.fillStyle = ctx.strokeStyle = color.ground;
  ctx.lineWidth = 0.14;
  ctx.stroke(new Path2D('M-.66-.8H.66V.8H-.66ZM-.28-.8V.8M.28-.8V.8M0-1.58A.2 .2 0 1 1 .01-1.58'));
  ctx.fill(new Path2D('M-1.05-.74Q-.3-1-.16-1.6H.16Q.3-1 1.05-.74ZM-.88 .78H.88v.24H-.88Z'));
  ctx.restore();
}

/** The flame is never quite still. */
export const flicker = (ctx: Ctx, p: Place, color: Palette, time: number) =>
  glow(ctx, color, color.light, p.mid, lamp(p) - p.r * 0.5, p.row * (2.1 + Math.sin(time * 2.3) * 0.12 + Math.sin(time * 5.9) * 0.07), 0.24);

/** The Christmas touch: a star on the tip, and small lights along the branches. */
export function christmas(ctx: Ctx, p: Place, rows: number, bells: number, color: Palette, time: number) {
  for (let k = 1; k <= Math.ceil(rows); k++) {
    const low = Math.min(p.foot, p.crown + k * p.row) - p.row * 0.06;
    const wide = reach(p, k, rows, bells) * 0.94;
    const n = Math.max(4, Math.round(wide / 20));
    for (let i = 0; i <= n; i++) {
      const x = p.mid - wide + (i * 2 * wide) / n;
      const y = low + Math.sin((i / n) * Math.PI) * p.row * 0.1;
      const c = color.bells[(i * 4 + k * 3) % color.bells.length];
      const on = 0.6 + 0.4 * Math.sin(time * 1.6 + i * 2.1 + k);
      glow(ctx, color, c, x, y, 8, 0.5 * on);
      ctx.globalAlpha = 0.35 + 0.55 * on;
      ctx.fillStyle = c;
      disc(ctx, x, y, 1.9);
      ctx.fill();
    }
  }
  const s = Math.max(9, p.r * 0.62);
  // Over the lantern, and clear of it.
  const [x, y] = [p.mid, tip(p) - s * 1.5];
  glow(ctx, color, color.light, x, y, s * 3, 0.6);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.globalAlpha = 1;
  ctx.fillStyle = color.light;
  ctx.fill(new Path2D('M0-1 .2-.2 .8 0 .2 .2 0 1.3-.2 .2-.8 0-.2-.2Z'));
  ctx.restore();
}

/** One bell as it hangs right now. */
export interface Hung {
  x: number;
  y: number;
  /** Where its cord is tied. */
  hx: number;
  hy: number;
  /** How brightly it shines, 0 to 1, and how far it has swung. */
  lit: number;
  swing: number;
  /** How much of the lantern's light reaches it, 0 to 1. */
  light: number;
  /** A flake is on its way to it, and it hangs in the dark: 0 to 1, more as the flake comes near. */
  need: number;
}

/** `calls`: how brightly each cord carries a call, 0 to 1. */
export function cords(ctx: Ctx, tree: Tree, hung: Hung[], here: number[], p: Place, color: Palette, calls: number[]) {
  here.forEach((i) => {
    const b = hung[i];
    const bright = calls[i] > 0.05;
    ctx.beginPath();
    ctx.moveTo(b.hx, b.hy);
    if (tree.up[i] < 0) ctx.quadraticCurveTo(b.x + (b.hx - b.x) * 0.2, b.hy, b.x, b.y - p.r);
    else ctx.bezierCurveTo(b.hx + (b.x - b.hx) * 0.75, b.hy + p.r * 0.2, b.x, b.y - p.row * 0.62, b.x, b.y - p.r);
    // Dark under light, so that every cord can be followed across the needles.
    ctx.strokeStyle = color.ground;
    ctx.lineWidth = 3.6;
    ctx.globalAlpha = 0.4;
    ctx.stroke();
    ctx.strokeStyle = bright ? color.light : color.shade;
    ctx.lineWidth = bright ? 1.6 + calls[i] * 1.8 : 1.5;
    ctx.globalAlpha = bright ? 0.45 + calls[i] * 0.55 : 0.35 + b.light * 0.45;
    ctx.stroke();
  });
}

export function bell(ctx: Ctx, b: Hung, p: Place, color: string, palette: Palette) {
  const r = p.r;
  glow(ctx, palette, color, b.x, b.y, r * 2.6, b.light * 0.3 + b.lit * 0.3);
  glow(ctx, palette, palette.light, b.x, b.y, r * 3.6, b.lit * 0.7);
  ctx.save();
  ctx.translate(b.x, b.y - r);
  ctx.rotate(b.swing);
  ctx.translate(0, r);
  // From here on the bell is 1 wide on each side. Its bright side is the one that faces the lantern.
  ctx.scale(b.x < p.mid ? -r : r, r);
  const metal = b.light > 0.5 ? palette.light : palette.quiet;
  ring(ctx, 0, -1.02, 0.15, 0.5 + b.light * 0.5, metal, 0.09);
  ctx.fillStyle = metal;
  disc(ctx, 0, 0.78, 0.17);
  ctx.fill();
  const body = new Path2D('M-1 .56C-.6 .36-.68 .02-.6-.4-.5-.82-.26-.94 0-.94 .26-.94 .5-.82 .6-.4 .68 .02 .6 .36 1 .56Q0 .92-1 .56Z');
  const coat = (style: string | CanvasGradient, alpha: number) => {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = style;
    ctx.fill(body);
  };
  // The ground first, so that no cord shows through.
  coat(palette.ground, 1);
  if (!palette.plain) {
    // Metal: its colour, dark where it turns away, a sharp shine, and the lantern from above.
    coat(color, 0.1 + b.light * 0.75);
    coat(fade(ctx, palette, palette.ground, [-0.5, 0], [0.9, 0], [0, 0, 1]), 0.4 + b.light * 0.5);
    coat(fade(ctx, palette, palette.ground, [-1, 0], [-0.3, 0], [1, 0]), 0.7);
    coat(fade(ctx, palette, palette.ink, [-0.46, 0], [-0.08, -0.05], [0, 1, 0]), 0.1 + b.light * 0.6);
    coat(fade(ctx, palette, palette.light, [0, -1], [0, 0.1], [1, 0]), b.light * 0.3);
  }
  coat(palette.ink, b.lit * 0.5);
  ctx.globalAlpha = 0.45 + b.light * 0.2;
  ctx.strokeStyle = b.lit > 0.4 ? palette.ink : b.light > 0.5 ? color : palette.quiet;
  ctx.lineWidth = palette.plain ? 0.06 : 0.04;
  if (palette.plain && b.light < 0.5) ctx.setLineDash([0.1, 0.1]);
  ctx.stroke(body);
  ctx.setLineDash([]);
  // Two lines around it and a bright lip, as bells have.
  ctx.strokeStyle = metal;
  ctx.globalAlpha = 0.25 + b.light * 0.5;
  ctx.stroke(new Path2D('M-.6-.34Q0-.12 .6-.34M-.66 .2Q0 .44 .66 .2'));
  ctx.lineWidth = 0.1;
  ctx.stroke(new Path2D('M-.94 .53Q0 .87 .94 .53'));
  ctx.restore();
  // It is called and cannot hear: a ring that closes in as the flake comes down.
  if (b.need) ring(ctx, b.x, b.y, r * (2.4 - b.need * 1), 0.3 + b.need * 0.7, palette.light, 2.2);
}

/** A snowflake: six arms, and a pair of twigs on each. */
function flake(ctx: Ctx, x: number, y: number, s: number, turn: number) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const [c, d] = [Math.cos(turn + (i * TAU) / 6), Math.sin(turn + (i * TAU) / 6)];
    ctx.moveTo(x, y);
    ctx.lineTo(x + c * s, y + d * s);
    for (const side of [-1, 1]) {
      const a = turn + (i * TAU) / 6 + side * 0.7;
      ctx.moveTo(x + c * s * 0.5, y + d * s * 0.5);
      ctx.lineTo(x + c * s * 0.5 + Math.cos(a) * s * 0.36, y + d * s * 0.5 + Math.sin(a) * s * 0.36);
    }
  }
  ctx.stroke();
}

/** The tune on its way down. `away` is how many beats each note is above the crown. */
export function snowfall(ctx: Ctx, notes: { x: number; away: number; color: string; dark: boolean }[], p: Place, color: Palette, time: number) {
  const s = Math.min(13, Math.max(8, p.column * 0.2));
  ctx.lineCap = 'round';
  for (const n of notes) {
    const y = p.crown - 8 - n.away * p.gap;
    glow(ctx, color, n.dark ? color.light : n.color, n.x, y, s * 2.4, n.dark ? 0.55 : 0.35);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = n.dark ? color.light : n.color;
    ctx.lineWidth = n.dark ? 2 : 1.4;
    flake(ctx, n.x, y, s, time * 0.4 + n.x);
  }
  ctx.lineCap = 'butt';
}

/** Expert: what is above this cannot be seen yet. */
export function clouds(ctx: Ctx, w: number, p: Place, sees: number, time: number, color: Palette) {
  const y = p.crown - 14 - sees * p.gap;
  for (let i = 0; i * 74 < w + 120; i++) {
    const x = i * 74 - 30 + Math.sin(time * 0.2 + i) * 9;
    const r = 34 + ((i * 13) % 20);
    if (color.plain) ring(ctx, x, y - r * 0.6, r * 0.6, 0.6, color.quiet);
    else glow(ctx, color, color.quiet, x, y - r * 0.55, r * 1.4, 0.34);
  }
}

/**
 * Snow that is only weather: small and slow far away, larger and faster near by. What passes
 * the lantern catches its light. The flakes from `from` on are so near that they are a blur.
 */
export function weather(ctx: Ctx, w: number, h: number, time: number, color: Palette, p: Place, from: number, to: number) {
  if (color.plain) return;
  for (let i = from; i < to; i++) {
    const near = (i % 10) / 10 + (i > 69 ? 1 : 0);
    const x = ((i * 0.618 + Math.sin(time * 0.15 + i) * 0.012 * (1 + near)) % 1) * w;
    const y = ((time * (9 + near * 22) + i * 131) % (h + 60)) - 30;
    const warm = Math.max(0, 1 - Math.hypot(x - p.mid, y - p.crown) / (p.row * 3.4));
    const tone = warm > 0.2 ? color.light : color.ink;
    if (near >= 1) {
      glow(ctx, color, tone, x, y, near * p.r * 0.45, 0.16 + warm * 0.2);
      continue;
    }
    ctx.globalAlpha = 0.14 + near * 0.3 + warm * 0.4;
    ctx.fillStyle = tone;
    disc(ctx, x, y, 0.6 + near * 1.2);
    ctx.fill();
  }
}

/** How the snowman feels, from -1 to 1. It is one scale, so on the way from one feeling to another it never jumps. */
export const MOOD = { sad: -1, oh: -0.25, well: 0.5, glad: 0.7, laughs: 1 };

/** Its face: how it feels, whether its eyes are shut, and where it looks (-1 to 1, across and down). */
export interface Face {
  mood: number;
  shut: boolean;
  x: number;
  y: number;
}

/**
 * The snowman, standing at the bottom of its box. `snow` is how many snowballs it is made of
 * (it may be between two, while it grows), `hop` a small jump (1 to 0), `melt` a shiver.
 */
export function snowman(ctx: Ctx, box: Box, snow: number, hop: number, melt: number, time: number, color: Palette, { mood, shut, x: turn, y: tilt }: Face) {
  const [x, floor] = [box.left + box.width / 2, box.top + box.height - 4];
  ctx.fillStyle = color.shade;
  ctx.globalAlpha = 0.25;
  const size = Math.min(box.height * 0.8, box.width * 1.35) * (0.4 + 0.6 * (1 - Math.exp(-snow / 24)));
  ctx.beginPath();
  ctx.ellipse(x, floor, size * 0.34, size * 0.05, 0, 0, TAU);
  ctx.fill();
  if (snow < 0.3) {
    // A puddle, and a carrot in it.
    ctx.globalAlpha = 0.7;
    ctx.fillStyle = color.light;
    ctx.beginPath();
    ctx.moveTo(x - 5, floor - 6);
    ctx.lineTo(x + 13, floor - 2);
    ctx.lineTo(x - 5, floor);
    ctx.fill();
    return;
  }
  // Each part comes in over a snowball, so nothing pops.
  const got = BUILD.map((n) => Math.max(0, Math.min(1, snow - n + 1)));
  const [belly, arms, scarf, hat] = got;
  const base = size * 0.27;
  const mid = size * 0.2 * belly;
  const head = size * 0.155;
  ctx.save();
  ctx.translate(x + (melt ? Math.sin(time * 40) * melt * 3 : 0), floor);
  ctx.scale(1 + melt * 0.06, 1 + Math.sin(hop * Math.PI) * 0.07 - melt * 0.08 + Math.sin(time * 1.7) * 0.008);
  const ball = (y: number, r: number) => {
    ctx.globalAlpha = 1;
    ctx.fillStyle = color.ground;
    disc(ctx, 0, y, r);
    ctx.fill();
    if (!color.plain) {
      // Lit by the moon, and dark below.
      const round = ctx.createRadialGradient(-r * 0.45, y - r * 0.5, 0, -r * 0.2, y - r * 0.2, r * 1.25);
      round.addColorStop(0, color.ink);
      round.addColorStop(0.4, color.shade);
      round.addColorStop(1, color.dim);
      ctx.fillStyle = round;
      ctx.fill();
    } else {
      ctx.strokeStyle = color.ink;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  };
  const heart = -base * 1.85 - mid * 0.72;
  const face = heart - mid * 0.75 - head * (belly ? 0.72 : 0.65);
  if (arms) {
    ctx.strokeStyle = color.quiet;
    ctx.lineWidth = Math.max(1.5, size * 0.02);
    ctx.lineCap = 'round';
    ctx.globalAlpha = arms;
    for (const side of [-1, 1]) {
      const [ax, ay] = [side * mid * 0.85, heart - mid * 0.1];
      const wave = side > 0 ? Math.sin(hop * Math.PI) * 0.5 : 0;
      const [bx, by] = [ax + side * size * 0.2 * arms, ay - size * (0.1 + Math.min(0, mood) * 0.13 + wave * 0.16) * arms];
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.moveTo(bx - side * size * 0.05, by + size * 0.025);
      ctx.lineTo(bx - side * size * 0.03, by - size * 0.055);
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
  }
  ball(-base * 0.94, base);
  if (belly) ball(heart, mid);
  ball(face, head);
  const coal = color.plain ? color.ink : color.ground;
  const mark = (path: string, tone: string, width = 0) => {
    ctx.fillStyle = ctx.strokeStyle = tone;
    ctx.lineWidth = width;
    if (width) ctx.stroke(new Path2D(path));
    else ctx.fill(new Path2D(path));
  };
  // From here on the head is 1 wide on each side, and its middle is at 0, 0.
  ctx.translate(0, face);
  ctx.scale(head, head);
  ctx.lineCap = 'round';
  ctx.save();
  ctx.translate(turn * 0.14, tilt * 0.07);
  // Its eyes and its mouth grow from one shape into the next, whatever it felt before. Only a blink is sudden.
  const laugh = Math.max(0, (mood - MOOD.glad) / (MOOD.laughs - MOOD.glad));
  const oh = Math.max(0, 1 - Math.abs(mood - MOOD.oh) * 4);
  const flat = shut ? 1 : laugh;
  const eye = 0.005 + flat * 0.105;
  const lid = `${flat * 0.03 - 0.16}q${eye} ${shut && !laugh ? 0.1 : laugh * -0.2} ${eye * 2} 0`;
  mark(`M${-0.3 - eye} ${lid}M${0.3 - eye} ${lid}`, coal, 0.16 - flat * 0.1);
  // The inner ends of its brows go up when it worries.
  ctx.globalAlpha = Math.max(0, Math.min(1, (0.2 - mood) * 3));
  mark('M-.46-.3-.2-.41M.46-.3 .2-.41', coal, 0.05);
  const [wide, low, bend] = [0.31 - oh * 0.3, 0.46 + oh * 0.04, mood * (1 - oh)];
  const mouth = `M${-wide} ${low - bend * 0.1}Q0 ${low + bend * 0.27} ${wide} ${low - bend * 0.1}`;
  ctx.globalAlpha = laugh;
  mark(mouth, coal);
  ctx.globalAlpha = 1;
  mark(mouth, coal, 0.05 + oh * 0.15);
  mark(`M${turn * 0.06 - 0.04}-.02 ${0.7 + turn * 0.1} ${0.16 + tilt * 0.1} ${turn * 0.06 - 0.04} .18Z`, color.light);
  ctx.restore();
  ctx.globalAlpha = belly;
  mark('M0 1.3h.01M0 1.8h.01M0 2.3h.01', coal, 0.15);
  ctx.lineCap = 'butt';
  if (scarf) {
    ctx.globalAlpha = scarf;
    mark('M.72 .78A.72 .2 0 0 1-.72 .78M-.42 .85-.6 1.9', color.bells[color.bells.length >> 2], 0.42);
  }
  if (hat) {
    ctx.globalAlpha = hat;
    ctx.translate(0, hat - 1.68);
    for (const path of ['M-1.05 0H1.05V.2H-1.05Z', 'M-.66-.95H.66V0H-.66Z']) {
      mark(path, color.ground);
      mark(path, color.plain ? color.ink : color.quiet, 0.04);
    }
    mark('M-.64-.26H.64v.2H-.64Z', color.light);
  }
  ctx.restore();
}

/** Snow shaken from a bell, on its way to the snowman. `gone` runs from 0 to 1. */
export function puff(ctx: Ctx, from: { x: number; y: number }, to: { x: number; y: number }, gone: number, color: Palette) {
  const e = gone * gone * (3 - 2 * gone);
  const lift = Math.sin(gone * Math.PI) * 46;
  ctx.fillStyle = color.ink;
  for (let i = 0; i < 4; i++) {
    const t = Math.max(0, e - i * 0.05);
    ctx.globalAlpha = 0.95 - i * 0.2;
    disc(ctx, from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t - lift, 4.2 - i * 0.8);
    ctx.fill();
  }
}

export function spark(ctx: Ctx, x: number, y: number, r: number, bright: number, color: Palette) {
  glow(ctx, color, color.light, x, y, r * 5, 0.85 * bright);
  ctx.globalAlpha = bright;
  ctx.fillStyle = color.ink;
  disc(ctx, x, y, r);
  ctx.fill();
}

export function ring(ctx: Ctx, x: number, y: number, r: number, alpha: number, color: string, width = 1.5) {
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  disc(ctx, x, y, r);
  ctx.stroke();
}
