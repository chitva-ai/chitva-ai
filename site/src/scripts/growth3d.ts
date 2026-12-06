/**
 * The optional 3D view of the Origins explorer.
 *
 * Draws the same deterministic scene as the 2D SVG (src/lib/growth.ts), with
 * its depth, using a perspective projection onto a Canvas 2D context. No
 * dependencies: a Canvas 2D projection keeps the design language intact (solid
 * ink for people, dashed terracotta for AI drafts, variable stroke widths)
 * at a fraction of a WebGL library's weight. See
 * docs/design/WEBSITE-EXPERIENCE.md for the trade-off.
 *
 * It renders on demand: frames run only while something is changing (growth,
 * camera, a short pulse along new connections), never as an idle loop.
 */
import {
  grow,
  visibility,
  RULES,
  type CapabilityId,
  type Dot,
  type Stroke,
  type Vec3,
} from '../lib/growth';
import type { Renderer } from './experience';

const FOCAL = 1100; // scene units; larger = flatter perspective
const FRONT = { yaw: 0, pitch: 0, zoom: 1, persp: 0 }; // exactly the 2D drawing
const HOME = { yaw: -0.62, pitch: -0.34, zoom: 0.9, persp: 1 }; // reveals the depth
const INTRO_MS = 1400;
const PULSE_MS = 4500; // under 5 s, so no pause control is needed (WCAG 2.2.2)

type Camera = typeof FRONT;
type Tone = 'ink' | 'ink2' | 'muted' | 'ai' | 'light' | 'surface' | 'canvas';
const TOKENS: Record<Tone, string> = {
  ink: '--ink-primary',
  ink2: '--ink-secondary',
  muted: '--ink-muted',
  ai: '--accent-primary',
  light: '--accent-secondary',
  surface: '--bg-surface',
  canvas: '--bg-canvas',
};
/** Forced colours: the same roles as system colours, matching the 2D drawing (AI drafts stay LinkText). */
const SYSTEM: Record<Tone, string> = {
  ink: 'CanvasText',
  ink2: 'CanvasText',
  muted: 'CanvasText',
  ai: 'LinkText',
  light: 'CanvasText',
  surface: 'Canvas',
  canvas: 'Canvas',
};

const STROKE: Record<Stroke['kind'], { tone: Tone; width: number; dash?: number[]; alpha?: number }> = {
  branch: { tone: 'ink2', width: 1.8 },
  link: { tone: 'ink', width: 0.8, alpha: 0.5 },
  possibility: { tone: 'ink2', width: 1.6, dash: [0.1, 5] },
  scaffold: { tone: 'ink', width: 1.15 },
  proposal: { tone: 'ai', width: 1.4, dash: [4, 3.5] },
  bridge: { tone: 'ink2', width: 1.7 },
  sprout: { tone: 'ink', width: 1.3 },
  invite: { tone: 'muted', width: 1.4, dash: [3, 4] },
};
const BRANCH_WIDTH = [0, 2.6, 1.8, 1.25];

interface Item {
  el: Stroke | Dot;
  stroke?: Stroke;
  dot?: Dot;
  samples: Vec3[];
  /** Grown amount 0..1 (drawn length for strokes, size for dots). */
  shown: number;
  /** 1 = full, GHOST = its capability is off. */
  dim: number;
  target: number;
}

interface Projected {
  x: number;
  y: number;
  z: number;
  s: number;
}

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const towards = (v: number, target: number, step: number) =>
  v < target ? Math.min(target, v + step) : Math.max(target, v - step);

/** Curves become short polylines once, so growth and projection are simple. */
function sample(s: Stroke): Vec3[] {
  const p = s.points;
  if (s.shape === 'polyline' || p.length === 2) return p;
  const n = p.length === 3 ? 10 : 18;
  const out: Vec3[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    const w =
      p.length === 3 ? [u * u, 2 * u * t, t * t] : [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
    out.push({
      x: w.reduce((acc, wi, k) => acc + wi * p[k].x, 0),
      y: w.reduce((acc, wi, k) => acc + wi * p[k].y, 0),
      z: w.reduce((acc, wi, k) => acc + wi * p[k].z, 0),
    });
  }
  return out;
}

const labelOf: Record<string, string> = Object.fromEntries(RULES.capabilities.map((c) => [c.id, c.label]));
const names = (ids: CapabilityId[]) =>
  ids.length >= RULES.capabilities.length
    ? 'all four capabilities'
    : ids.map((id) => labelOf[id]).join(' and ');

export function mount(gx: HTMLElement): Renderer {
  const canvas = gx.querySelector<HTMLCanvasElement>('.gx-canvas');
  const view = canvas?.parentElement;
  const tip = gx.querySelector<HTMLElement>('.gx-tip');
  const ctx = canvas?.getContext('2d');
  if (!canvas || !view || !ctx) throw new Error('Canvas 2D is not available');

  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const scene = grow();
  const items: Item[] = [
    ...scene.strokes.map((s) => ({ el: s, stroke: s, samples: sample(s), shown: 0, dim: 1, target: 0 })),
    ...scene.dots.map((d) => ({ el: d, dot: d, samples: [d.at], shown: 0, dim: 1, target: 0 })),
  ];
  const bridges = items.filter((i) => i.el.kind === 'bridge');
  const seeds = new Map(items.filter((i) => i.el.kind === 'seed').map((i) => [i.el.by[0], i]));

  let running = false;
  let onScreen = true;
  let firstFrame = false;
  let raf = 0;
  let last = 0;
  let w = 0;
  let h = 0;
  let dpr = 1;
  let cam: Camera = { ...FRONT };
  let tween: { from: Camera; to: Camera; t0: number; dur: number } | null = null;
  let drag: { x: number; y: number; id: number; moved: boolean } | null = null;
  let focus: Set<CapabilityId> | null = null;
  let hovered: Item | null = null;
  let pulseUntil = 0;
  let font = 'system-ui, sans-serif';
  const colours = {} as Record<Tone, string>;

  /* ── Colours come from the design tokens (and forced colours), never literals ── */
  const probes = document.createElement('div');
  probes.setAttribute('aria-hidden', 'true');
  probes.style.display = 'none';
  const probeFor = {} as Record<Tone, HTMLSpanElement>;
  for (const tone of Object.keys(TOKENS) as Tone[]) {
    const span = document.createElement('span');
    /* Forced colours would turn every probe's `color` into CanvasText; opt out and choose explicitly. */
    span.style.setProperty('forced-color-adjust', 'none');
    probes.append(span);
    probeFor[tone] = span;
  }
  gx.append(probes);
  const forced = matchMedia('(forced-colors: active)');
  function readColours() {
    for (const tone of Object.keys(TOKENS) as Tone[]) {
      probeFor[tone].style.color = forced.matches ? SYSTEM[tone] : `var(${TOKENS[tone]})`;
      colours[tone] = getComputedStyle(probeFor[tone]).color;
    }
    font = getComputedStyle(document.body).fontFamily || font;
    request();
  }

  /* ── State from the shared controls (the same radios and checkboxes as 2D) ── */
  function readState(instant = false) {
    const stage = Number(gx.querySelector<HTMLInputElement>('input[name="gx-stage"]:checked')?.value ?? 6);
    const active = new Set(
      Array.from(gx.querySelectorAll<HTMLInputElement>('input[name="gx-capability"]:checked')).map(
        (i) => i.value as CapabilityId,
      ),
    );
    let newConnection = false;
    for (const it of items) {
      const t = visibility(it.el, stage, active);
      if (it.el.kind === 'bridge' && t === 1 && it.target !== 1) newConnection = true;
      it.target = t;
      if (instant || reduce.matches) {
        it.shown = t > 0 ? 1 : 0;
        it.dim = t > 0 ? t : it.dim;
      }
    }
    if (newConnection && !instant && !reduce.matches) pulseUntil = performance.now() + PULSE_MS;
    request();
  }

  /* ── Camera ── */
  function project(p: Vec3): Projected {
    const cy = Math.cos(cam.yaw);
    const sy = Math.sin(cam.yaw);
    const cp = Math.cos(cam.pitch);
    const sp = Math.sin(cam.pitch);
    const x1 = p.x * cy + p.z * sy;
    const z1 = -p.x * sy + p.z * cy;
    const y2 = p.y * cp - z1 * sp;
    const z2 = p.y * sp + z1 * cp;
    const k = (w / RULES.frame.width) * cam.zoom;
    const s = k / (1 - (cam.persp * z2) / FOCAL);
    return { x: w / 2 + x1 * s, y: h / 2 + y2 * s, z: z2, s };
  }

  function moveCamera(to: Camera, dur = INTRO_MS) {
    if (reduce.matches || dur === 0) {
      cam = { ...to };
      tween = null;
    } else {
      tween = { from: { ...cam }, to, t0: performance.now(), dur };
    }
    request();
  }

  /* ── Drawing ── */
  function related(it: Item) {
    return !focus || it.el.by.length === 0 || it.el.by.some((c) => focus!.has(c));
  }

  function draw(now: number) {
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx!.clearRect(0, 0, w, h);
    ctx!.lineCap = 'round';
    ctx!.lineJoin = 'round';

    const list: { z: number; it: Item; pts: Projected[] }[] = [];
    for (const it of items) {
      if (it.shown <= 0.002) continue;
      const pts = it.samples.map(project);
      const z = pts.reduce((acc, p) => acc + p.z, 0) / pts.length;
      list.push({ z, it, pts });
    }
    list.sort((a, b) => a.z - b.z);

    for (const { z, it, pts } of list) {
      const fog = 1 - 0.5 * cam.persp * (1 - clamp((z + 160) / 320));
      const focusAlpha = related(it) ? 1 : 0.25;
      const highlight = focus && it.el.by.some((c) => focus!.has(c)) ? 1 : 0;
      const alpha = fog * focusAlpha * it.dim;
      if (it.stroke) drawStroke(it, pts, alpha, highlight);
      else drawDot(it, pts[0], alpha, highlight);
    }

    if (now < pulseUntil) {
      const fade = clamp((pulseUntil - now) / 600);
      bridges.forEach((it, i) => {
        if (it.target !== 1 || it.shown < 1) return;
        const pts = it.samples.map(project);
        const f = (((now % 1500) / 1500 + i * 0.17) % 1) * (pts.length - 1);
        const a = pts[Math.floor(f)];
        const b = pts[Math.min(pts.length - 1, Math.floor(f) + 1)];
        const t = f - Math.floor(f);
        ctx!.globalAlpha = 0.9 * fade;
        ctx!.fillStyle = colours.light;
        ctx!.beginPath();
        ctx!.arc(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, 2.4 * a.s * 1.2, 0, Math.PI * 2);
        ctx!.fill();
      });
    }

    drawLabels();
    ctx!.globalAlpha = 1;
  }

  function drawStroke(it: Item, pts: Projected[], alpha: number, highlight: number) {
    const s = it.stroke!;
    const style = STROKE[s.kind];
    const scale = pts.reduce((acc, p) => acc + p.s, 0) / pts.length;
    const width = (s.kind === 'branch' ? BRANCH_WIDTH[s.depth ?? 2] : style.width) * scale;
    let grown = it.shown;
    if (s.kind === 'branch') grown = clamp(it.shown * 1.5 - ((s.depth ?? 1) - 1) * 0.25);
    if (grown <= 0) return;

    ctx!.globalAlpha = alpha * (style.alpha ?? 1);
    ctx!.strokeStyle = colours[style.tone];
    ctx!.lineWidth = Math.max(0.6, width + highlight * 0.8 * scale);
    ctx!.setLineDash(style.dash ? style.dash.map((d) => d * scale) : []);
    ctx!.beginPath();
    ctx!.moveTo(pts[0].x, pts[0].y);
    const segments = (pts.length - 1) * grown;
    const whole = Math.floor(segments);
    for (let i = 1; i <= whole; i++) ctx!.lineTo(pts[i].x, pts[i].y);
    if (whole < pts.length - 1) {
      const a = pts[whole];
      const b = pts[whole + 1];
      const t = segments - whole;
      ctx!.lineTo(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
    }
    ctx!.stroke();
  }

  function drawDot(it: Item, p: Projected, alpha: number, highlight: number) {
    const d = it.dot!;
    const r = d.r * p.s * clamp(it.shown * 1.2) * (1 + highlight * 0.25) * (hovered === it ? 1.25 : 1);
    if (r <= 0.2) return;
    ctx!.globalAlpha = alpha;
    ctx!.setLineDash([]);
    const circle = () => {
      ctx!.beginPath();
      ctx!.arc(p.x, p.y, r, 0, Math.PI * 2);
    };
    switch (d.kind) {
      case 'seed':
        circle();
        ctx!.fillStyle = colours.light;
        ctx!.fill();
        break;
      case 'tip':
      case 'bud':
        circle();
        ctx!.fillStyle = colours.ink;
        ctx!.fill();
        break;
      case 'possibility-end':
        circle();
        ctx!.fillStyle = colours.canvas;
        ctx!.fill();
        ctx!.globalAlpha = alpha * 0.45;
        ctx!.fillStyle = colours.light;
        ctx!.fill();
        ctx!.globalAlpha = alpha;
        ctx!.lineWidth = 1.2 * p.s;
        ctx!.strokeStyle = colours.ink2;
        ctx!.stroke();
        break;
      case 'proposal-end':
        circle();
        ctx!.fillStyle = colours.canvas;
        ctx!.fill();
        ctx!.setLineDash([2.5 * p.s, 2 * p.s]);
        ctx!.lineWidth = 1.4 * p.s;
        ctx!.strokeStyle = colours.ai;
        ctx!.stroke();
        break;
      case 'emergent':
        circle();
        ctx!.fillStyle = colours.surface;
        ctx!.fill();
        ctx!.lineWidth = 2 * p.s;
        ctx!.strokeStyle = colours.ink;
        ctx!.stroke();
        ctx!.beginPath();
        ctx!.arc(p.x, p.y, r * 0.42, 0, Math.PI * 2);
        ctx!.fillStyle = colours.light;
        ctx!.fill();
        break;
      case 'invite':
        circle();
        ctx!.fillStyle = colours.canvas;
        ctx!.fill();
        ctx!.setLineDash([3 * p.s, 4 * p.s]);
        ctx!.lineWidth = 1.4 * p.s;
        ctx!.strokeStyle = hovered === it ? colours.ink : colours.muted;
        ctx!.stroke();
        ctx!.setLineDash([]);
        ctx!.beginPath();
        ctx!.moveTo(p.x - 4.5 * p.s, p.y);
        ctx!.lineTo(p.x + 4.5 * p.s, p.y);
        ctx!.moveTo(p.x, p.y - 4.5 * p.s);
        ctx!.lineTo(p.x, p.y + 4.5 * p.s);
        ctx!.strokeStyle = colours.ink2;
        ctx!.stroke();
        break;
    }
  }

  /* Labels: frame corners in the flat view (as in 2D), then beside each structure in depth. */
  function drawLabels() {
    if (w < 480) return;
    const k = w / RULES.frame.width;
    const corner = clamp(1 - cam.persp * 2);
    const attached = clamp(cam.persp * 2 - 1);
    ctx!.setLineDash([]);
    for (const l of scene.labels) {
      const seed = seeds.get(l.id);
      const dim = seed ? seed.dim * (focus && !focus.has(l.id) ? 0.3 : 1) : 1;
      if (corner > 0) {
        ctx!.globalAlpha = corner * dim;
        ctx!.font = `600 ${15 * k}px ${font}`;
        ctx!.textAlign = l.anchor === 'end' ? 'right' : 'left';
        ctx!.fillStyle = colours.ink2;
        ctx!.fillText(l.text, w / 2 + l.at.x * k, h / 2 + l.at.y * k);
      }
      if (attached > 0) {
        const p = project(l.root);
        ctx!.globalAlpha = attached * dim;
        ctx!.font = `600 13px ${font}`;
        ctx!.textAlign = 'center';
        ctx!.lineWidth = 4;
        ctx!.strokeStyle = colours.canvas;
        ctx!.strokeText(l.text, p.x, p.y + 22);
        ctx!.fillStyle = colours.ink2;
        ctx!.fillText(l.text, p.x, p.y + 22);
      }
    }
  }

  /* ── Frame loop: only while something changes ── */
  function request() {
    if (!raf && running && onScreen) raf = requestAnimationFrame(frame);
  }

  function frame(now: number) {
    raf = 0;
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    let busy = false;

    if (tween) {
      const t = clamp((now - tween.t0) / tween.dur);
      const e = ease(t);
      const { from, to } = tween;
      cam = {
        yaw: from.yaw + (to.yaw - from.yaw) * e,
        pitch: from.pitch + (to.pitch - from.pitch) * e,
        zoom: from.zoom + (to.zoom - from.zoom) * e,
        persp: from.persp + (to.persp - from.persp) * e,
      };
      if (t < 1) busy = true;
      else tween = null;
    }

    for (const it of items) {
      const shownTarget = it.target > 0 ? 1 : 0;
      const dimTarget = it.target > 0 ? it.target : it.dim;
      if (it.shown !== shownTarget || it.dim !== dimTarget) {
        it.shown = towards(it.shown, shownTarget, dt / (shownTarget ? 0.9 : 0.35));
        it.dim = towards(it.dim, dimTarget, dt / 0.35);
        busy = true;
      }
    }
    if (now < pulseUntil) busy = true;

    draw(now);
    if (!firstFrame) {
      firstFrame = true;
      gx.dataset.render = '3d';
    }
    if (busy || drag) request();
    else last = 0;
  }

  /* ── Size, theme and visibility ── */
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = view!.clientWidth;
    h = view!.clientHeight;
    const cw = Math.round(w * dpr);
    const ch = Math.round(h * dpr);
    /* Assigning width or height (even the same value) clears the bitmap, so only
       do it on a real change, and repaint at once: ResizeObserver runs after the
       frame's rAF callbacks, so waiting for the next frame would show it blank. */
    if (canvas!.width !== cw || canvas!.height !== ch) {
      canvas!.width = cw;
      canvas!.height = ch;
      if (running && firstFrame) draw(performance.now());
    }
    request();
  }
  new ResizeObserver(resize).observe(view);
  new IntersectionObserver((entries) => {
    onScreen = entries.some((e) => e.isIntersecting);
    request();
  }).observe(view);
  new MutationObserver(readColours).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', readColours);
  forced.addEventListener('change', readColours);
  /* Labels are canvas text: redraw once web fonts are ready so they never stay in a fallback face. */
  void document.fonts?.ready.then(() => request());

  gx.addEventListener('change', () => {
    if (running) readState();
  });
  gx.addEventListener('gx:regrow', () => {
    if (reduce.matches) return;
    for (const it of items) if (it.el.kind === 'branch') it.shown = 0;
    request();
  });

  /* Hovering or focusing a capability shows what it is part of (as in 2D). */
  for (const label of gx.querySelectorAll<HTMLElement>('[data-cap]')) {
    const cap = label.dataset.cap as CapabilityId;
    const on = () => {
      focus = new Set([cap]);
      request();
    };
    const off = () => {
      focus = null;
      request();
    };
    label.addEventListener('pointerenter', on);
    label.addEventListener('pointerleave', off);
    label.addEventListener('focusin', on);
    label.addEventListener('focusout', off);
  }

  /* ── Pointer: drag to turn; hover a node to see what it needed ── */
  function hitTest(x: number, y: number): Item | null {
    let best: Item | null = null;
    let bestD = 16;
    for (const it of items) {
      if (!it.dot || it.target !== 1) continue;
      if (!['emergent', 'invite', 'seed'].includes(it.dot.kind)) continue;
      const p = project(it.dot.at);
      const d = Math.hypot(p.x - x, p.y - y) - it.dot.r * p.s;
      if (d < bestD) {
        bestD = d;
        best = it;
      }
    }
    return best;
  }

  function showTip(it: Item | null, x = 0, y = 0) {
    hovered = it;
    if (!tip) return;
    if (!it) {
      tip.hidden = true;
      focus = null;
      canvas!.style.cursor = '';
      return;
    }
    const kind = it.el.kind;
    tip.textContent =
      kind === 'emergent'
        ? `Needed ${names(it.el.by)}`
        : kind === 'invite'
          ? 'Your branch: build with us'
          : (labelOf[it.el.by[0]] ?? '');
    tip.style.left = `${x}px`;
    tip.style.top = `${y}px`;
    tip.hidden = false;
    focus = it.el.by.length ? new Set(it.el.by) : null;
    canvas!.style.cursor = kind === 'invite' ? 'pointer' : '';
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: false };
    tween = null;
  });
  canvas.addEventListener('pointermove', (e) => {
    const box = canvas.getBoundingClientRect();
    if (drag && drag.id === e.pointerId) {
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true;
      drag.x = e.clientX;
      drag.y = e.clientY;
      cam.yaw += dx * 0.0075;
      if (e.pointerType !== 'touch') cam.pitch = clamp(cam.pitch + dy * 0.0075, -1.2, 1.2);
      cam.persp = 1;
      showTip(null);
      request();
      return;
    }
    const x = e.clientX - box.left;
    const y = e.clientY - box.top;
    const hit = hitTest(x, y);
    if (hit !== hovered) {
      const p = hit ? project(hit.dot!.at) : null;
      showTip(hit, p?.x, p ? p.y - hit!.dot!.r * p.s : 0);
      request();
    }
  });
  const endDrag = (e: PointerEvent) => {
    if (!drag || drag.id !== e.pointerId) return;
    const click = !drag.moved && e.type === 'pointerup';
    drag = null;
    if (click) {
      /* Hit-test where the pointer was released: a touch tap has no pointermove,
         so `hovered` may be unset. A tap also shows the tooltip touch can't hover for. */
      const box = canvas.getBoundingClientRect();
      const hit = hitTest(e.clientX - box.left, e.clientY - box.top);
      if (hit?.el.kind === 'invite') {
        document.getElementById('build')?.scrollIntoView({ behavior: reduce.matches ? 'auto' : 'smooth' });
      } else if (hit !== hovered) {
        const p = hit ? project(hit.dot!.at) : null;
        showTip(hit, p?.x, p ? p.y - hit!.dot!.r * p.s : 0);
      }
    }
    request();
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('pointerleave', (e) => {
    /* Touch pointers "leave" as soon as they lift; keep a tapped tooltip until the next tap. */
    if (!drag && e.pointerType !== 'touch') {
      showTip(null);
      request();
    }
  });

  /* ── Keyboard: arrows turn, + and − zoom, 0 resets ── */
  canvas.addEventListener('keydown', (e) => {
    const step = 0.12;
    const next = { ...cam, persp: 1 };
    switch (e.key) {
      case 'ArrowLeft':
        next.yaw -= step;
        break;
      case 'ArrowRight':
        next.yaw += step;
        break;
      case 'ArrowUp':
        next.pitch = clamp(next.pitch - step, -1.2, 1.2);
        break;
      case 'ArrowDown':
        next.pitch = clamp(next.pitch + step, -1.2, 1.2);
        break;
      case '+':
      case '=':
        next.zoom = clamp(next.zoom * 1.12, 0.6, 1.8);
        break;
      case '-':
      case '_':
        next.zoom = clamp(next.zoom / 1.12, 0.6, 1.8);
        break;
      case '0':
      case 'Home':
        moveCamera(HOME, 500);
        e.preventDefault();
        return;
      default:
        return;
    }
    e.preventDefault();
    moveCamera(next, 160);
  });

  return {
    start() {
      if (running) return;
      running = true;
      firstFrame = false;
      canvas.hidden = false;
      resize();
      readColours();
      readState(true);
      cam = { ...FRONT };
      moveCamera(HOME);
    },
    stop() {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      last = 0;
      tween = null;
      drag = null;
      showTip(null);
      canvas.hidden = true;
      delete gx.dataset.render;
    },
    reset() {
      moveCamera(HOME, 700);
    },
  };
}

