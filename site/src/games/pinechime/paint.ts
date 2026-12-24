/**
 * Pinechime's drawing, on a Canvas 2D context. It reads the game and never changes it.
 * The dusk, the mountains and the snow on the ground stand still, so they are not here:
 * Mountains.astro draws them once, behind the canvas.
 *
 * Across is pitch and down is depth, everywhere: a flake falls in the very column of its
 * bell. Colours are read from the page's custom properties, which mix them from the design
 * system's tokens. Terracotta is absent on purpose: it means AI, and nothing here is AI.
 */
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
    ? { ink: 'CanvasText', quiet: 'GrayText', ground: 'Canvas', light: 'Highlight', pine: 'GrayText', shade: 'CanvasText', bells: ['CanvasText'] }
    : {
        ink: read('var(--ink-primary)'), quiet: read('var(--ink-secondary)'), ground: read('var(--bg-canvas)'),
        light: read('var(--light)'), pine: read('var(--pine)'), shade: read('var(--shade)'),
        bells: Array.from({ length: 9 }, (_, i) => read(`color-mix(in oklch, var(--low), var(--high) ${i * 12.5}%)`)),
      };
  const faint = new Map([...colours.bells, colours.light, colours.quiet, colours.pine].map((c) => [c, read(`color-mix(in srgb, ${c} 1%, transparent)`)]));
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

/** `rows`: how many branches the pine has. `light`: how many the lantern reaches. `sees`: how many beats of snow the sky has room for. */
export function place(box: Box, bells: number, rows: number, light: number, sees: number): Place {
  const sky = Math.min(210, Math.max(72, box.height * 0.27));
  // In a window too small to play in, it is still a pine.
  const row = Math.max(8, Math.min(104, (box.height - sky - 26) / (rows + 0.1)));
  // Never much wider than high: where there is little room, as on a phone's title screen, it is a small pine and not a flat one.
  const column = Math.max(8, Math.min(108, (box.width - 8) / bells, row * 1.7));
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

/**
 * The pine, one tier of needles for each branch: green where the lantern reaches, and
 * nearly night below. `glee` (0 to 1) makes the lantern burn brighter.
 */
export function pine(ctx: Ctx, p: Place, rows: number, bells: number, light: number, color: Palette, glee: number) {
  const top = tip(p);
  ctx.globalAlpha = 1;
  ctx.fillStyle = color.ground;
  ctx.fillRect(p.mid - p.r * 0.35, p.foot - p.row * 0.4, p.r * 0.7, p.row * 0.4 + 14);
  // From the ground up, so that each tier lies over the one below it.
  for (let k = Math.ceil(rows); k >= 1; k--) {
    const low = Math.min(p.foot, p.crown + k * p.row);
    const wide = reach(p, k, rows, bells);
    const high = k === 1 ? top : p.crown + (k - 1.3) * p.row;
    const narrow = k === 1 ? 0 : reach(p, k - 1, rows, bells) * 0.42;
    const teeth = Math.max(4, Math.round(wide / 26));
    ctx.beginPath();
    ctx.moveTo(p.mid - narrow, high);
    ctx.quadraticCurveTo(p.mid - wide * 0.55, low - p.row * 0.42, p.mid - wide, low);
    for (let i = 0; i < teeth; i++) {
      const [x, next] = [p.mid - wide + (i * 2 * wide) / teeth, p.mid - wide + ((i + 1) * 2 * wide) / teeth];
      const sag = Math.sin(((i + 0.5) / teeth) * Math.PI) * p.row * 0.1;
      ctx.quadraticCurveTo((x + next) / 2, low - p.row * 0.16 + sag, next, low + (i + 1 < teeth ? Math.sin(((i + 1) / teeth) * Math.PI) * p.row * 0.1 : 0));
    }
    ctx.quadraticCurveTo(p.mid + wide * 0.55, low - p.row * 0.42, p.mid + narrow, high);
    ctx.closePath();
    const bright = Math.max(0, Math.min(1, light - k + 1));
    ctx.globalAlpha = 1;
    ctx.fillStyle = color.ground;
    ctx.fill();
    if (color.plain) {
      ctx.strokeStyle = color.pine;
      ctx.lineWidth = 1;
      if (!bright) ctx.setLineDash([3, 6]);
      ctx.stroke();
      ctx.setLineDash([]);
      continue;
    }
    ctx.fillStyle = color.pine;
    ctx.globalAlpha = 0.16 + bright * 0.5;
    ctx.fill();
    // Snow lies along the edge of each branch.
    ctx.strokeStyle = color.shade;
    ctx.lineWidth = 1.5;
    ctx.globalAlpha = 0.14 + bright * 0.36;
    ctx.stroke();
  }
  // The light itself: a pool as deep as it reaches, and it ends where the dark begins.
  if (!color.plain) {
    const y = lamp(p);
    const deep = p.edge - y;
    const wide = (bells * p.column) / 2 + p.r * 2;
    ctx.save();
    ctx.translate(p.mid, y);
    ctx.scale(wide / deep, 1);
    const pool = ctx.createRadialGradient(0, 0, 0, 0, 0, deep * 1.12);
    pool.addColorStop(0, color.light);
    pool.addColorStop(1, color.faint.get(color.light)!);
    ctx.fillStyle = pool;
    ctx.globalAlpha = 0.3 + glee * 0.16;
    ctx.beginPath();
    ctx.arc(0, 0, deep * 1.12, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  ctx.strokeStyle = color.light;
  ctx.lineWidth = 1.5;
  ctx.globalAlpha = 0.55;
  ctx.setLineDash([2, 8]);
  ctx.beginPath();
  const half = (bells * p.column) / 2 + p.r;
  ctx.moveTo(p.mid - half, p.edge - p.row * 0.12);
  ctx.quadraticCurveTo(p.mid, p.edge + p.row * 0.12, p.mid + half, p.edge - p.row * 0.12);
  ctx.stroke();
  ctx.setLineDash([]);
}

/** The lantern at the top of the pine. */
export function lantern(ctx: Ctx, p: Place, color: Palette, glee: number) {
  const [x, y] = [p.mid, lamp(p) - p.r * 0.35];
  const s = Math.max(6, p.r * 0.42);
  glow(ctx, color, color.light, x, y, s * 6, 0.5 + glee * 0.3);
  ctx.globalAlpha = 1;
  ctx.fillStyle = color.light;
  ctx.fillRect(x - s * 0.6, y - s * 0.75, s * 1.2, s * 1.5);
  ctx.strokeStyle = color.ground;
  ctx.lineWidth = Math.max(1.2, s * 0.18);
  ctx.strokeRect(x - s * 0.6, y - s * 0.75, s * 1.2, s * 1.5);
  ctx.beginPath();
  ctx.moveTo(x - s * 0.85, y - s * 0.75);
  ctx.lineTo(x, y - s * 1.5);
  ctx.lineTo(x + s * 0.85, y - s * 0.75);
  ctx.closePath();
  ctx.fillStyle = color.ground;
  ctx.fill();
  ctx.strokeStyle = color.light;
  ctx.lineWidth = 1;
  ctx.stroke();
}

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
  const [x, y] = [p.mid, tip(p) - 4];
  const s = Math.max(9, p.r * 0.62);
  glow(ctx, color, color.light, x, y, s * 3.4, 0.75);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU - Math.PI / 2;
    const r = i % 2 ? s * 0.44 : s;
    ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.globalAlpha = 1;
  ctx.fillStyle = color.light;
  ctx.fill();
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
    ctx.strokeStyle = bright ? color.light : color.shade;
    ctx.lineWidth = bright ? 1.6 + calls[i] * 1.8 : 1.6;
    ctx.globalAlpha = bright ? 0.45 + calls[i] * 0.55 : 0.3 + b.light * 0.45;
    ctx.beginPath();
    ctx.moveTo(b.hx, b.hy);
    if (tree.up[i] < 0) ctx.quadraticCurveTo(b.x + (b.hx - b.x) * 0.2, b.hy, b.x, b.y - p.r);
    else ctx.bezierCurveTo(b.hx + (b.x - b.hx) * 0.75, b.hy + p.r * 0.2, b.x, b.y - p.row * 0.62, b.x, b.y - p.r);
    ctx.stroke();
  });
}

export function bell(ctx: Ctx, b: Hung, r: number, color: string, palette: Palette) {
  glow(ctx, palette, color, b.x, b.y, r * 2.4, b.light * 0.24 + b.lit * 0.3);
  glow(ctx, palette, palette.light, b.x, b.y, r * 3.2, b.lit * 0.6);
  ctx.save();
  ctx.translate(b.x, b.y - r);
  ctx.rotate(b.swing);
  ctx.translate(0, r);
  // The ground first, so that no cord shows through.
  ctx.globalAlpha = 1;
  ctx.fillStyle = b.light > 0.5 ? palette.light : palette.quiet;
  disc(ctx, 0, r * 0.76, r * 0.17);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-r, r * 0.55);
  ctx.bezierCurveTo(-r * 0.62, r * 0.3, -r * 0.8, -r * 0.92, 0, -r * 0.95);
  ctx.bezierCurveTo(r * 0.8, -r * 0.92, r * 0.62, r * 0.3, r, r * 0.55);
  ctx.quadraticCurveTo(0, r * 0.86, -r, r * 0.55);
  ctx.fillStyle = palette.ground;
  ctx.fill();
  if (!palette.plain) {
    const body = ctx.createLinearGradient(0, -r, 0, r * 0.9);
    body.addColorStop(0, color);
    body.addColorStop(1, palette.faint.get(color)!);
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.04 + b.light * 0.4;
    ctx.fill();
    ctx.fillStyle = body;
    ctx.globalAlpha = 0.08 + b.light * 0.72;
    ctx.fill();
  }
  ctx.fillStyle = palette.ink;
  ctx.globalAlpha = b.lit * 0.6;
  ctx.fill();
  ctx.globalAlpha = 0.5 + b.light * 0.5;
  ctx.strokeStyle = b.lit > 0.4 ? palette.ink : b.light > 0.5 ? color : palette.quiet;
  ctx.lineWidth = 1.6;
  if (palette.plain && b.light < 0.5) ctx.setLineDash([3, 3]);
  ctx.stroke();
  ctx.setLineDash([]);
  // A line around it, as bells have.
  ctx.beginPath();
  ctx.moveTo(-r * 0.68, r * 0.12);
  ctx.quadraticCurveTo(0, r * 0.34, r * 0.68, r * 0.12);
  ctx.lineWidth = 1;
  ctx.stroke();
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
    glow(ctx, color, n.dark ? color.light : n.color, n.x, y, s * 2.2, n.dark ? 0.6 : 0.4);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = n.dark ? color.light : n.color;
    ctx.lineWidth = n.dark ? 2.4 : 1.8;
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

/** Snow that is only weather: small, faint, and behind everything. */
export function weather(ctx: Ctx, w: number, h: number, time: number, color: Palette) {
  if (color.plain) return;
  ctx.fillStyle = color.shade;
  for (let i = 0; i < 26; i++) {
    const x = ((i * 0.618 + Math.sin(time * 0.15 + i) * 0.012) % 1) * w;
    const y = (time * (10 + ((i * 7) % 9)) + i * 131) % h;
    ctx.globalAlpha = 0.16 + (i % 3) * 0.08;
    disc(ctx, x, y, 0.9 + (i % 3) * 0.45);
    ctx.fill();
  }
}

/**
 * The snowman, standing at the bottom of its box. `snow` is how many snowballs it is made of
 * (it may be between two, while it grows), `hop` a small jump (1 to 0), `melt` a shiver.
 */
export function snowman(ctx: Ctx, box: Box, snow: number, hop: number, melt: number, time: number, color: Palette) {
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
  ctx.scale(1 + melt * 0.06, 1 + Math.sin(hop * Math.PI) * 0.07 - melt * 0.08);
  const ball = (y: number, r: number) => {
    ctx.globalAlpha = 1;
    ctx.fillStyle = color.ground;
    disc(ctx, 0, y, r);
    ctx.fill();
    if (!color.plain) {
      const round = ctx.createRadialGradient(-r * 0.35, y - r * 0.4, r * 0.1, 0, y, r * 1.05);
      round.addColorStop(0, color.ink);
      round.addColorStop(1, color.shade);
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
      const [bx, by] = [ax + side * size * 0.2 * arms, ay - size * (0.1 + wave * 0.16) * arms];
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
  ctx.fillStyle = color.plain ? color.ink : color.ground;
  ctx.globalAlpha = 1;
  for (const [dx, dy, r] of [[-0.34, -0.18, 0.12], [0.34, -0.18, 0.12]]) {
    disc(ctx, head * dx, face + head * dy, head * r);
    ctx.fill();
  }
  ctx.strokeStyle = ctx.fillStyle;
  ctx.lineWidth = Math.max(1, head * 0.07);
  ctx.beginPath();
  ctx.arc(0, face + head * 0.12, head * 0.5, 0.35, Math.PI - 0.35);
  ctx.stroke();
  for (let i = 0; i < 3 && belly; i++) {
    ctx.globalAlpha = belly;
    disc(ctx, 0, heart - mid * 0.35 + i * mid * 0.4, size * 0.012);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = color.light;
  ctx.beginPath();
  ctx.moveTo(-head * 0.04, face - head * 0.02);
  ctx.lineTo(head * 0.95, face + head * 0.2);
  ctx.lineTo(-head * 0.04, face + head * 0.28);
  ctx.fill();
  if (scarf) {
    ctx.globalAlpha = scarf;
    ctx.strokeStyle = color.bells[color.bells.length >> 2];
    ctx.lineWidth = head * 0.42;
    ctx.beginPath();
    ctx.ellipse(0, face + head * 0.78, head * 0.72, head * 0.2, 0, 0, Math.PI);
    ctx.moveTo(-head * 0.42, face + head * 0.85);
    ctx.lineTo(-head * 0.6, face + head * 1.9);
    ctx.stroke();
  }
  if (hat) {
    const y = face - head * 0.68 - (1 - hat) * head;
    ctx.globalAlpha = hat;
    ctx.fillStyle = color.ground;
    ctx.strokeStyle = color.plain ? color.ink : color.quiet;
    ctx.lineWidth = 1.2;
    for (const [w, h, up] of [[1.05, 0.2, 0], [0.66, 0.95, 0.95]]) {
      ctx.beginPath();
      ctx.rect(-head * w, y - head * up, head * w * 2, head * h);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = color.light;
    ctx.fillRect(-head * 0.64, y - head * 0.26, head * 1.28, head * 0.2);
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
