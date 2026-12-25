/**
 * Dawnline's controller: the clock, the hands and the screens around the rules.
 *
 * `mount(root)` brings the markup of src/pages/play/dawnline.astro to life and
 * returns a way to take it down again, so a page can hold any game the same way.
 * Everything runs in the browser: no requests, no account. Only preferences and
 * your own last result per level are kept, in localStorage.
 */
import { track } from '../../../../packages/analytics/events.ts';
import { CALM, DOORSTEPS, LEVELS, again, doorstep, named, outcome, reach, step, suggest, weave, type Doorstep, type Level } from './night.ts';
import { fit, gapPoint, paint, readPalette, still, type Scene } from './paint.ts';
import { createSound } from './sound.ts';
import { follow, gapBeside, middleOf, petalOf, traceLines, type Dot, type Side } from './weave.ts';
import { HINTS, KEYS_HINT, plural, praise, reflect, tally } from './words.ts';

type Mode = 'title' | 'play' | 'pause' | 'lit' | 'faded' | 'dawn';

interface Saved {
  mute: boolean;
  unhurried: boolean;
  calm: boolean;
  /** Rounds finished today, per level, so "another round" is a new one after a reload too. The code and the saved data still call a round a night. */
  day: string;
  nights: Partial<Record<Level, number>>;
  /** Petals retraced on the last finished night, per level. */
  last: Partial<Record<Level, number>>;
}

const KEY = 'chitvaai-dawnline';
const ARRIVE = 0.9; // seconds before the light sets off
const LINGER = 2.4; // seconds a finished doorstep stays
const LAP = 1.5; // seconds the victory lap takes
const BECKON = 1.2; // seconds between ripples on the very first gap
const LOW = 0.25; // the share of light that counts as low

const today = () => {
  const d = new Date();
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
};

/** Where each petal comes along its own closed line, 0 to 1: every line starts its lap together. */
function ranks(d: Doorstep): Float32Array {
  const rank = new Float32Array(d.lit.length).fill(-1);
  const run = (head: Doorstep['heads'][number]) => {
    const path = follow(d.field, d.linked, head);
    path.forEach((h, i) => (rank[petalOf(h)] = i / path.length));
  };
  if (rank[petalOf(d.heads[0])] < 0) run(d.heads[0]);
  for (let p = 0; p < rank.length; p++) if (rank[p] < 0) run({ dot: p >> 2, side: (p & 3) as Side, spin: 1 });
  return rank;
}

function load(): Saved {
  const fresh: Saved = { mute: false, unhurried: false, calm: false, day: today(), nights: {}, last: {} };
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    if (!raw || typeof raw !== 'object') return fresh;
    const r = raw as Partial<Saved>;
    const counts = (v: unknown) =>
      Object.fromEntries(
        LEVELS.flatMap((l) => {
          const n = (v as Record<string, unknown> | undefined)?.[l];
          return Number.isInteger(n) && (n as number) >= 0 ? [[l, n]] : [];
        }),
      ) as Partial<Record<Level, number>>;
    return {
      mute: r.mute === true,
      unhurried: r.unhurried === true,
      calm: r.calm === true,
      day: fresh.day,
      nights: r.day === fresh.day ? counts(r.nights) : {},
      last: counts(r.last),
    };
  } catch {
    return fresh;
  }
}

export function mount(root: HTMLElement): { destroy(): void } {
  const part = <T extends HTMLElement>(name: string): T => {
    const el = root.querySelector<T>(`[data-dl="${name}"]`);
    if (!el) throw new Error(`Dawnline: missing part "${name}"`);
    return el;
  };
  const canvas = part<HTMLCanvasElement>('canvas');
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Dawnline: Canvas 2D is not available');
  const ctx = context;
  const stage = part('stage');
  const hint = part('hint');
  const status = part('status');
  const muteButton = part<HTMLButtonElement>('mute');
  const pauseButton = part<HTMLButtonElement>('pause');
  const unhurried = part<HTMLInputElement>('unhurried');
  const calm = part<HTMLInputElement>('calm');

  const off = new AbortController();
  const on = <K extends keyof HTMLElementEventMap>(el: EventTarget, type: K | string, fn: (e: HTMLElementEventMap[K]) => void) =>
    el.addEventListener(type, fn as EventListener, { signal: off.signal });
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const saved = load();
  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(saved));
    } catch {
      /* Private browsing: the game plays on, it just won't remember. */
    }
  };
  const sound = createSound(saved.mute);
  const still_ = () => reduce.matches || saved.calm;

  let mode: Mode = 'title';
  let level: Level = 'beginner';
  let night = '';
  let index = 0;
  let done: Doorstep[] = [];
  let relit = 0;
  let d: Doorstep;
  let scene: Scene;
  let wait = 0;
  let cursor = -1;
  /** The column the arrow keys keep to when they go up or down. */
  let column = 0;
  let hover = -1;
  let raf = 0;
  let before = 0;
  let demoPaused = false;
  let demoRest = 0;
  let beckon = 0;
  let byKeyboard = false;

  /* ── Screens ──────────────────────────────────────────────────────────── */

  function show(next: Mode) {
    mode = next;
    root.dataset.mode = next;
    for (const name of ['title', 'pause', 'faded', 'dawn']) part(`${name}-panel`).hidden = name !== next;
    root.toggleAttribute('data-veiled', next === 'pause' && !saved.unhurried);
    const playing = next === 'play' || next === 'lit';
    pauseButton.hidden = !(playing || next === 'title');
    pauseButton.setAttribute('aria-label', next === 'title' ? 'Pause the demonstration' : 'Pause');
    pauseButton.setAttribute('aria-pressed', String(next === 'title' && demoPaused));
    canvas.tabIndex = next === 'dawn' ? -1 : 0;
    resize();
    run();
  }

  const say = (text: string) => {
    hint.textContent = text;
  };
  const tell = (text: string) => {
    status.textContent = text;
  };

  function meter() {
    const left = Math.max(0, 1 - d.steps / d.fuel);
    root.style.setProperty('--light', left.toFixed(4));
    root.toggleAttribute('data-low', left <= LOW && mode === 'play');
    scene.glow = left;
  }

  function progress() {
    root.style.setProperty('--dawn', String(done.length / DOORSTEPS));
    part('pips').querySelectorAll('li').forEach((li, i) => {
      li.dataset.state = i < done.length ? (done[i].retraced ? 'lit' : 'unbroken') : i === index ? 'here' : '';
    });
  }

  /* ── Doorsteps ────────────────────────────────────────────────────────── */

  function place(next: Doorstep) {
    d = next;
    scene = {
      ...still(d, fit(d, 1, 1), readPalette(canvas)),
      joy: 0,
      alpha: still_() ? 1 : 0,
      showLights: true,
    };
    cursor = hover = -1;
    resize();
    meter();
  }

  function arrive(next: Doorstep) {
    place(next);
    wait = ARRIVE;
    progress();
    say(byKeyboard && index === 0 ? KEYS_HINT : HINTS[level][index]);
    tell(`Doorstep ${index + 1} of ${DOORSTEPS}. ${plural(d.field.dots.length, 'dot')}, ${plural(d.heads.length, 'light')}.`);
    show('play');
  }

  function begin(name: string) {
    night = name;
    index = 0;
    done = [];
    relit = 0;
    sound.level(level);
    arrive(doorstep(level, night, index));
    canvas.focus({ preventScroll: true });
    track('game_start', { game: 'dawnline', way: level });
  }

  const given = named(location.search);
  // A night with a name is the same for everyone, whatever they have played today.
  const nights = given ? {} : saved.nights;
  if (given) {
    part('named').hidden = false;
    part('named').querySelector('strong')!.textContent = given;
  }
  const nightName = () => {
    const n = nights[level] ?? 0;
    const base = given || today();
    return n ? `${base} no. ${n + 1}` : base;
  };

  function celebrate() {
    done.push(d);
    track('round_step', { game: 'dawnline', way: level, step: done.length });
    scene.showLights = false;
    wait = LINGER;
    progress();
    say(praise(d));
    tell(`Doorstep ${index + 1} is lit. ${praise(d)}`);
    if (!still_()) scene.lap = { rank: ranks(d), at: 0 };
    const path: Dot[] = [];
    for (const h of follow(d.field, d.linked, d.heads[0])) {
      const dot = d.field.dots[h.dot];
      if (path[path.length - 1] !== dot) path.push(dot);
    }
    sound.reprise(path.slice(0, 26), d.field.rows);
    show('lit');
  }

  function onward() {
    index++;
    if (index < DOORSTEPS) arrive(doorstep(level, night, index));
    else morning();
  }

  function fade() {
    const left = d.lit.length - d.litCount;
    sound.fade();
    say('');
    part('faded-text').textContent = `${plural(left, 'petal')} still dark. Your weave stays as you left it.`;
    show('faded');
    part('relight').focus({ preventScroll: true });
  }

  function morning() {
    track('round_complete', { game: 'dawnline', way: level });
    const t = tally({ level, done, relit });
    const last = saved.last[level];
    saved.last[level] = t.retraced;
    nights[level] = (nights[level] ?? 0) + 1;
    saved.day = today();
    save();

    part('dawn-text').textContent =
      `${plural(t.petals, 'petal')} lit with ${plural(t.touches, 'touch', 'touches')}. ` +
      (t.unbroken === DOORSTEPS ? 'Every doorstep unbroken.' : t.unbroken ? `${plural(t.unbroken, 'doorstep')} unbroken.` : `${plural(t.retraced, 'petal')} retraced.`) +
      (relit ? ` Relit ${plural(relit, 'time')}.` : '');
    const better = part('better');
    better.hidden = last === undefined || last <= t.retraced;
    if (last !== undefined) better.textContent = `${plural(last - t.retraced, 'petal')} fewer retraced than your last ${level} round.`;

    const r = reflect({ level, done, relit });
    part('noticed').textContent = r.noticed;
    part('idea').textContent = r.idea;
    part('next').textContent = r.next;
    part<HTMLDetailsElement>('reflection').open = false;

    show('dawn');
    part('gallery').querySelectorAll('li').forEach((li, i) => {
      const own = li.querySelector('canvas');
      const caption = li.querySelector('span');
      const c = own?.getContext('2d');
      if (!own || !caption || !c) return;
      const size = own.clientWidth || 96;
      const dpr = Math.min(3, devicePixelRatio || 1);
      own.width = own.height = Math.round(size * dpr);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      paint(c, done[i], still(done[i], fit(done[i], size, size), readPalette(own)));
      caption.textContent = done[i].retraced ? `${done[i].retraced} retraced` : 'Unbroken';
    });
    part('dawn-title').focus({ preventScroll: true });
    root.scrollTop = 0;
  }

  function demo() {
    done = [];
    index = 0;
    demoPaused = false;
    place(doorstep('beginner', 'a kolam to begin with', 4));
    demoRest = 0;
    wait = ARRIVE;
    root.style.setProperty('--dawn', '0');
    if (still_()) {
      // No motion asked for: show where a weave can end up.
      while (outcome(d) === 'going') {
        const g = d.steps % CALM === CALM - 1 ? suggest(d) : -1;
        if (g >= 0) weave(d, g);
        step(d);
      }
      scene = { ...still(d, scene.frame, scene.palette) };
    }
    show('title');
  }

  /* ── Touching the weave ───────────────────────────────────────────────── */

  const canWeave = () => mode === 'play' || mode === 'title' || (mode === 'pause' && saved.unhurried);

  function touch(gap: number, spoken: boolean) {
    if (gap < 0 || !canWeave() || outcome(d) !== 'going') return;
    const had = reach(d);
    const changed = weave(d, gap);
    if (still_()) for (const g of changed) scene.open[g] = d.linked[g];
    else scene.ripples.push(...changed.map((g) => ({ ...gapPoint(d, g), age: 0 })));
    if (mode !== 'title') sound.touch(reach(d) - had);
    else demoRest = CALM * 3;
    if (spoken) tell(`${d.linked[gap] ? 'Linked' : 'Parted'}. ${plural(traceLines(d.field, d.linked).count, 'line')} now.`);
    run();
  }

  function gapAt(e: PointerEvent): number {
    const box = canvas.getBoundingClientRect();
    const x = (e.clientX - box.left - scene.frame.x) / scene.frame.s;
    const y = (e.clientY - box.top - scene.frame.y) / scene.frame.s;
    let best = 0.6;
    let gap = -1;
    d.field.gaps.forEach((_, g) => {
      const p = gapPoint(d, g);
      const far = Math.hypot(p.x - x, p.y - y);
      if (far < best) {
        best = far;
        gap = g;
      }
    });
    return gap;
  }

  function moveCursor(dx: number, dy: number) {
    // The first press sets out from the dot the light is on.
    const from = cursor >= 0 ? middleOf(d.field, cursor) : d.field.dots[d.heads[0].dot];
    if (cursor < 0) column = from.x;
    let gap = gapBeside(d.field, from, column, dx, dy);
    if (dx && gap >= 0) column = middleOf(d.field, gap).x;
    if (gap < 0) gap = cursor >= 0 ? cursor : d.field.gapAt.subarray(d.heads[0].dot * 4).find((n) => n >= 0) ?? 0;
    cursor = gap;
    hover = -1;
    const { a, side } = d.field.gaps[gap];
    const dot = d.field.dots[a];
    tell(`Row ${dot.y + 1}, dot ${dot.x + 1}, gap ${side === 1 ? 'to the right' : 'below'}: ${d.linked[gap] ? 'linked' : 'apart'}.`);
    run();
  }

  /* ── The clock ────────────────────────────────────────────────────────── */

  const towards = (v: number, to: number, by: number) => (v < to ? Math.min(to, v + by) : Math.max(to, v - by));

  function tick() {
    const trod = step(d);
    trod.forEach((t, voice) => {
      const dot = d.field.dots[t.petal >> 2];
      if (mode === 'play') {
        sound.petal(dot, d.field.rows, t.fresh, voice);
        if (t.bloomed >= 0) sound.bloom(dot, d.field.rows);
      }
    });
    if (mode === 'title') {
      if (demoRest > 0) demoRest--;
      else if (d.steps % CALM === CALM - 1) {
        const g = suggest(d);
        if (g >= 0) {
          touch(g, false);
          demoRest = 0;
        }
      }
    }
    const lowBefore = root.hasAttribute('data-low');
    meter();
    if (!lowBefore && root.hasAttribute('data-low')) tell('The light is getting low.');
    const now = outcome(d);
    if (now === 'going') return;
    scene.u = 0;
    if (mode === 'title') {
      if (now === 'faded') place(again(d));
      else {
        scene.showLights = false;
        if (!still_()) scene.lap = { rank: ranks(d), at: 0 };
      }
    } else if (now === 'lit') celebrate();
    else fade();
  }

  /** Moves everything that moves by dt seconds. Returns whether anything still does. */
  function animate(dt: number): boolean {
    const quick = still_();
    let busy = false;
    const ease = (list: Float32Array, target: ArrayLike<number>, seconds: number) => {
      for (let i = 0; i < list.length; i++) {
        if (list[i] === target[i]) continue;
        list[i] = quick ? target[i] : towards(list[i], target[i], dt / seconds);
        busy = true;
      }
    };
    ease(scene.open, d.linked, 0.16);
    ease(scene.grown, d.lit, 0.3);
    const joy = outcome(d) === 'lit' ? 1 : 0;
    const alpha = mode === 'faded' ? 0.6 : 1;
    if (scene.joy !== joy || scene.alpha !== alpha) busy = true;
    scene.joy = quick ? joy : towards(scene.joy, joy, dt / 0.5);
    scene.alpha = quick ? alpha : towards(scene.alpha, alpha, dt / 0.35);
    for (const r of scene.ripples) r.age += dt / 0.5;
    scene.ripples = scene.ripples.filter((r) => r.age < 1);
    if (scene.lap) {
      scene.lap.at += dt / LAP;
      busy = true;
      if (scene.lap.at > 1.2) scene.lap = undefined;
    }
    return busy || scene.ripples.length > 0;
  }

  /** Nobody has touched anything yet: the only gap of the first doorstep says "here". */
  const waiting = () => mode === 'play' && level === 'beginner' && index === 0 && d.touches.length === 0;

  function frame(now: number) {
    raf = 0;
    const dt = Math.min(0.05, (now - before) / 1000 || 0);
    before = now;
    const moving = (mode === 'play' || (mode === 'title' && !demoPaused)) && outcome(d) === 'going';
    if (moving || mode === 'lit') {
      if (wait > 0) {
        wait -= dt;
        if (wait <= 0 && mode === 'lit') {
          onward();
          return;
        }
      } else if (moving) {
        scene.u += dt * d.pace;
        // One step at most per frame: dt is capped well below a step.
        if (scene.u >= 1) {
          scene.u -= 1;
          tick();
        }
      }
    }
    if (waiting() && !still_() && (beckon -= dt) <= 0) {
      beckon = BECKON;
      scene.ripples.push({ ...gapPoint(d, 0), age: 0 });
    }
    const busy = animate(dt);
    draw();
    if (busy || moving || mode === 'lit' || mode === 'play') run();
  }

  /** Frames run only while something moves. */
  function run() {
    if (raf || mode === 'dawn' || document.hidden) return;
    if (!before || performance.now() - before > 100) before = performance.now();
    raf = requestAnimationFrame(frame);
  }

  function draw() {
    const dpr = Math.min(2, devicePixelRatio || 1);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const aim = hover >= 0 ? hover : cursor < 0 && waiting() ? 0 : cursor;
    scene.aim = aim >= 0 && canWeave() && outcome(d) === 'going' ? d.echoOf[aim] : [];
    paint(ctx, d, scene);
  }

  function resize() {
    if (!d || mode === 'dawn') return;
    const { clientWidth: w, clientHeight: h } = stage;
    if (!w || !h) return;
    const dpr = Math.min(2, devicePixelRatio || 1);
    const [cw, ch] = [Math.round(w * dpr), Math.round(h * dpr)];
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
    scene.frame = fit(d, w, h);
    draw();
  }

  /* ── Hands ────────────────────────────────────────────────────────────── */

  const pause = () => {
    if (mode === 'title') {
      demoPaused = !demoPaused;
      show('title');
    } else if (mode === 'play') {
      show('pause');
      part('resume').focus({ preventScroll: true });
    } else if (mode === 'lit') wait = 0.01;
  };
  const resume = () => {
    wait = Math.max(wait, 0.5);
    show('play');
    canvas.focus({ preventScroll: true });
  };
  const restart = () => {
    arrive(again(d));
    canvas.focus({ preventScroll: true });
  };
  function mute() {
    saved.mute = !saved.mute;
    sound.mute(saved.mute);
    muteButton.setAttribute('aria-pressed', String(!saved.mute));
    save();
  }

  for (const button of root.querySelectorAll<HTMLButtonElement>('[data-level]')) {
    on(button, 'click', (e: MouseEvent) => {
      byKeyboard = e.detail === 0;
      level = button.dataset.level as Level;
      sound.wake();
      begin(nightName());
    });
  }
  const click = (name: string, fn: () => void) =>
    on(part(name), 'click', () => {
      sound.wake();
      fn();
    });
  click('mute', mute);
  click('pause', pause);
  click('resume', resume);
  click('restart', restart);
  click('leave', demo);
  click('relight', () => {
    relit++;
    arrive(again(d, true));
    say('Your weave is still here. Follow it, or change it.');
    canvas.focus({ preventScroll: true });
  });
  click('fresh', restart);
  click('faded-leave', demo);
  click('more', () => begin(nightName()));
  click('same', () => begin(night));
  click('levels', () => {
    demo();
    root.querySelector<HTMLButtonElement>(`[data-level="${level}"]`)?.focus({ preventScroll: true });
  });

  unhurried.checked = saved.unhurried;
  on(unhurried, 'change', () => {
    saved.unhurried = unhurried.checked;
    save();
    show(mode);
  });
  calm.checked = saved.calm;
  on(calm, 'change', () => {
    saved.calm = calm.checked;
    save();
    root.toggleAttribute('data-calm', saved.calm);
  });

  on(canvas, 'pointerdown', (e: PointerEvent) => {
    if (e.button !== 0) return;
    sound.wake();
    cursor = -1;
    if (mode === 'lit') {
      wait = Math.min(wait, 0.01);
      return;
    }
    touch(gapAt(e), false);
  });
  on(canvas, 'pointermove', (e: PointerEvent) => {
    if (e.pointerType === 'touch') return;
    const g = gapAt(e);
    canvas.style.cursor = g >= 0 && canWeave() ? 'pointer' : '';
    if (g === hover) return;
    hover = g;
    run();
  });
  on(canvas, 'pointerleave', () => {
    hover = -1;
    run();
  });
  on(canvas, 'blur', () => {
    cursor = -1;
    run();
  });

  const ARROWS: Record<string, [number, number]> = {
    ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  };
  on(document, 'keydown', (e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey || mode === 'dawn') return;
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    const onCanvas = document.activeElement === canvas;
    if (onCanvas && ARROWS[key] && canWeave()) {
      e.preventDefault();
      moveCursor(...ARROWS[key]);
    } else if (onCanvas && (key === ' ' || key === 'Enter')) {
      e.preventDefault();
      if (e.repeat) return;
      sound.wake();
      if (mode === 'lit') wait = 0.01;
      else touch(cursor, true);
    } else if (e.repeat) {
      return;
    } else if ((key === 'p' || key === 'Escape') && mode === 'pause') resume();
    else if ((key === 'p' || key === 'Escape') && mode === 'play') pause();
    else if (key === 'm') mute();
    else if (key === 'r' && (mode === 'play' || mode === 'pause')) restart();
  });

  on(document, 'visibilitychange', () => {
    if (document.hidden) {
      cancelAnimationFrame(raf);
      raf = 0;
      if (mode === 'play') show('pause');
    } else run();
  });
  const repaint = () => {
    if (!d || mode === 'dawn') return;
    scene.palette = readPalette(canvas);
    draw();
  };
  on(matchMedia('(forced-colors: active)'), 'change', repaint);
  const watch = new ResizeObserver(resize);
  watch.observe(stage);

  muteButton.setAttribute('aria-pressed', String(!saved.mute));
  root.toggleAttribute('data-calm', saved.calm);
  demo();
  root.dataset.ready = '';

  return {
    destroy() {
      off.abort();
      watch.disconnect();
      cancelAnimationFrame(raf);
      sound.close();
    },
  };
}
