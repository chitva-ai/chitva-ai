/**
 * Drawing animator: plays strokes one after another, like a pen, and fades
 * washes and lettering in as each mark finishes. Framework-free and driven by
 * requestAnimationFrame with its own stage clock, so pausing freezes the pen
 * mid-stroke and resuming carries on from the same point.
 *
 * It only touches the DOM nodes it is given (dash offset, opacity, the pen
 * tip's position); React owns everything else.
 */

export type DrawItem =
  | { type: 'stroke'; key: string; node: SVGPathElement; from: number; length: number }
  | { type: 'fade'; key: string; node: SVGElement; opacity: number };

export interface AnimatorOptions {
  /** World units per second at tempo 1. */
  speed: number;
  /** A turn's drawing is compressed to fit this many ms. */
  maxTurnMs: number;
  onActivity?: (active: boolean) => void;
  onStroke?: (key: string) => void;
}

const FADE_MS = 520;
const MIN_STROKE_MS = 70;
const MAX_STROKE_MS = 1300;

interface ActiveStroke {
  item: Extract<DrawItem, { type: 'stroke' }>;
  elapsed: number;
  duration: number;
  total: number;
}

interface ActiveFade {
  item: Extract<DrawItem, { type: 'fade' }>;
  elapsed: number;
}

export class DrawingAnimator {
  private queue: Array<{ item: DrawItem; duration: number }> = [];
  private stroke: ActiveStroke | null = null;
  private fades: ActiveFade[] = [];
  private raf = 0;
  private last = 0;
  private paused = false;
  private active = false;
  private pen: SVGCircleElement | null = null;
  private tempo = 1;

  constructor(private readonly opts: AnimatorOptions) {}

  setPen(node: SVGCircleElement | null) {
    this.pen = node;
  }

  setTempo(tempo: number) {
    this.tempo = Math.max(0.3, tempo);
  }

  get busy() {
    return this.active;
  }

  /** Hides the items now (before paint) and queues them to be drawn. */
  enqueue(items: DrawItem[], instant = false) {
    if (items.length === 0) return;
    if (instant) {
      for (const item of items) finish(item);
      return;
    }
    const speed = this.opts.speed * this.tempo;
    const durations = items.map((item) =>
      item.type === 'stroke' ? clamp(((1 - item.from) * item.length * 1000) / speed, MIN_STROKE_MS, MAX_STROKE_MS) : 0
    );
    const total = durations.reduce((a, b) => a + b, 0);
    // Adaptive compression: a rich turn draws faster instead of making the room wait.
    const squeeze = total > this.opts.maxTurnMs ? this.opts.maxTurnMs / total : 1;
    items.forEach((item, i) => {
      hide(item);
      this.queue.push({ item, duration: Math.max(MIN_STROKE_MS * 0.5, durations[i] * squeeze) });
    });
    this.wake();
  }

  /** Draws everything pending at once (undo, restore, skip). */
  flush() {
    if (this.stroke) finish(this.stroke.item);
    for (const f of this.fades) finish(f.item);
    for (const q of this.queue) finish(q.item);
    this.stroke = null;
    this.fades = [];
    this.queue = [];
    this.hidePen();
    this.setActive(false);
  }

  /** Forgets queued items whose nodes are gone (an element was undone). */
  prune(isAlive: (key: string) => boolean) {
    this.queue = this.queue.filter((q) => isAlive(q.item.key));
    this.fades = this.fades.filter((f) => isAlive(f.item.key));
    if (this.stroke && !isAlive(this.stroke.item.key)) this.stroke = null;
    if (!this.stroke && this.queue.length === 0 && this.fades.length === 0) {
      this.hidePen();
      this.setActive(false);
    }
  }

  pause() {
    this.paused = true;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  resume() {
    if (!this.paused) return;
    this.paused = false;
    this.wake();
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.queue = [];
    this.fades = [];
    this.stroke = null;
  }

  private wake() {
    if (this.paused || this.raf) return;
    this.setActive(true);
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.tick);
  }

  private tick = (now: number) => {
    this.raf = 0;
    if (this.paused) return;
    // Clamp the frame delta so a background tab does not skip a whole turn.
    let dt = Math.min(64, now - this.last);
    this.last = now;

    for (const f of this.fades) {
      f.elapsed += dt;
      f.item.node.style.opacity = String(f.item.opacity * Math.min(1, f.elapsed / FADE_MS));
    }
    this.fades = this.fades.filter((f) => f.elapsed < FADE_MS);

    while (dt > 0) {
      if (!this.stroke) {
        const next = this.queue.shift();
        if (!next) break;
        if (next.item.type === 'fade') {
          this.fades.push({ item: next.item, elapsed: 0 });
          continue;
        }
        const node = next.item.node;
        node.style.opacity = '';
        this.stroke = { item: next.item, elapsed: 0, duration: next.duration, total: node.isConnected ? node.getTotalLength() : 0 };
        this.opts.onStroke?.(next.item.key);
      }
      const s = this.stroke;
      const use = Math.min(dt, s.duration - s.elapsed);
      s.elapsed += use;
      dt -= use;
      const p = s.item.from + (1 - s.item.from) * easeInOut(s.duration > 0 ? s.elapsed / s.duration : 1);
      s.item.node.style.strokeDashoffset = String(1 - p);
      this.movePen(s, p);
      if (s.elapsed >= s.duration) {
        finish(s.item);
        this.stroke = null;
      }
    }

    if (this.stroke || this.queue.length || this.fades.length) {
      this.raf = requestAnimationFrame(this.tick);
    } else {
      this.hidePen();
      this.setActive(false);
    }
  };

  private movePen(s: ActiveStroke, p: number) {
    if (!this.pen || !s.total || !s.item.node.isConnected) return;
    const pt = s.item.node.getPointAtLength(p * s.total);
    this.pen.setAttribute('cx', String(pt.x));
    this.pen.setAttribute('cy', String(pt.y));
    this.pen.style.opacity = '1';
  }

  private hidePen() {
    if (this.pen) this.pen.style.opacity = '0';
  }

  private setActive(active: boolean) {
    if (this.active === active) return;
    this.active = active;
    this.opts.onActivity?.(active);
  }
}

function hide(item: DrawItem) {
  if (item.type === 'stroke') {
    item.node.style.strokeDasharray = '1 1';
    item.node.style.strokeDashoffset = String(1 - item.from);
    // A stroke that has not started is fully hidden (round caps would show a dot).
    if (item.from <= 0) item.node.style.opacity = '0';
  } else {
    item.node.style.opacity = '0';
  }
}

function finish(item: DrawItem) {
  if (item.type === 'stroke') {
    item.node.style.strokeDasharray = '';
    item.node.style.strokeDashoffset = '';
    item.node.style.opacity = '';
  } else {
    item.node.style.opacity = String(item.opacity);
  }
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
