/**
 * Wheelsong's controller: the string of beads, the clock and the screens around the rules.
 *
 * `mount(root)` brings the markup of src/pages/play/wheelsong.astro to life.
 * Everything runs in the browser: no requests, no account. Only preferences, your
 * own last result per level and the wonders you found are kept, in localStorage.
 */
import { track } from '../../../../packages/analytics/events.ts';
import {
  MOON, LEVELS, SIZES, SKIES, grow, look, named, nudge, nudgeTo, seeded, sky, slide,
  type Bead, type Level, type Look, type Sky, type Strung,
} from './skies.ts';
import { bloom, flower, light, line, moon, readPalette, rings, shades, star, works, type Palette, type Place } from './paint.ts';
import { createSound } from './sound.ts';
import { lightAt, petals, span, trace, type Wheel } from './wheels.ts';
import { CLUES, HINTS, IDEAS, LESSON, NAMES, WONDERS, about, coach, counted, describe, plural, praise, tally, wonderOf } from './words.ts';

type Mode = 'title' | 'play' | 'draw' | 'bloom' | 'garden' | 'free';

interface Saved {
  mute: boolean;
  /** Rounds finished today, per level, so "another round" is a new one after a reload too. The code and the saved data still call a round a night. */
  day: string;
  nights: Partial<Record<Level, number>>;
  /** Tries on the last finished night, per level. */
  last: Partial<Record<Level, number>>;
  found: string[];
}

const KEY = 'chitvaai-wheelsong';
const LOOP = 9; // seconds the light takes to go round
const DRAW = 3.4; // seconds one drawing takes on Expert
const OPEN = 2; // seconds a flower takes to open
const SHOW = 5.5; // seconds a flower stays on the title screen
const SETTLE = 650; // milliseconds after the last arrow key
const STUCK = 5; // tries before a clue is offered
const BEAT = 3600; // milliseconds each part of the lesson stays

/** Flowers for the title screen. */
const SHOWN: Wheel[][] = [
  [[1, 5], [-4, 3]], [[1, 5], [-5, 2], [7, 2]], [[2, 4], [-5, 3]], [[1, 4], [6, 2], [-4, 2]], [[3, 4], [-5, 3]], [[1, 4], [-6, 3], [8, 1]],
].map((f) => f.map(([turns, size]) => ({ turns, size })));

const today = () => {
  const d = new Date();
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
};

function load(): Saved {
  const fresh: Saved = { mute: false, day: today(), nights: {}, last: {}, found: [] };
  try {
    const r = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Saved> | null;
    if (!r || typeof r !== 'object') return fresh;
    const counts = (v: unknown) =>
      Object.fromEntries(
        LEVELS.flatMap((l) => {
          const n = (v as Record<string, unknown> | undefined)?.[l];
          return Number.isInteger(n) && (n as number) >= 0 ? [[l, n]] : [];
        }),
      ) as Partial<Record<Level, number>>;
    return {
      mute: r.mute === true,
      day: fresh.day,
      nights: r.day === fresh.day ? counts(r.nights) : {},
      last: counts(r.last),
      found: Array.isArray(r.found) ? WONDERS.filter((w) => r.found?.includes(w.id)).map((w) => w.id) : [],
    };
  } catch {
    return fresh;
  }
}

export function mount(root: HTMLElement): { destroy(): void } {
  const part = <T extends HTMLElement>(name: string): T => {
    const el = root.querySelector<T>(`[data-ws="${name}"]`);
    if (!el) throw new Error(`Wheelsong: missing part "${name}"`);
    return el;
  };
  const canvas = part<HTMLCanvasElement>('canvas');
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Wheelsong: Canvas 2D is not available');
  const ctx = context;
  const stage = part('stage');
  const string = part('string');
  const slots = part('slots');
  const steps = part('steps');
  const threadLine = part('thread');
  const hint = part('hint');
  const status = part('status');
  const muteButton = part<HTMLButtonElement>('mute');
  const pauseButton = part<HTMLButtonElement>('pause');
  const aboutPanel = part('about');
  const aboutButton = part<HTMLButtonElement>('about-toggle');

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

  let mode: Mode = 'title';
  let level: Level = 'beginner';
  let night = '';
  let index = 0;
  let done: Sky[] = [];
  /** The sky being played, or none when the wheels are free. */
  let s: Sky | undefined;
  let strung: Strung = { beads: [], far: 8 };
  /** The wheels as they look right now, easing towards the beads. */
  let shown: Wheel[] = [];
  let loop = trace([]);
  let seen: Look | undefined;
  /** Expert: the last flower drawn, and how much of it has been drawn. */
  let drawn: Wheel[] | undefined;
  let u = 0;
  let open = 0;
  let zoom = 1;
  let picked = 0;
  let held = false;
  let changed = false;
  let settling = 0;
  let paused = false;
  /** "See how it works" is on the screen, and the wait before its next part. */
  let lesson = false;
  let beat = 0;
  let turn = 0; // title: which flower
  let rest = 0; // title: seconds it has been shown
  let flash: number[] = [];
  let warm: number[] = [];
  let glow: number[] = [];
  let palette: Palette = readPalette(canvas);
  let layer: HTMLCanvasElement | undefined;
  let garden: { wheels: Wheel[]; loop: Float32Array; place: Place; n: number }[] = [];
  let raf = 0;
  let before = 0;

  const say = (text: string) => (hint.textContent = text);
  const tell = (text: string) => (status.textContent = text);
  /** Nothing goes round: asked for by the system, or with the pause button. */
  const calm = () => reduce.matches || paused;
  const canMove = () => mode === 'play' || mode === 'free';

  /* ── Screens ──────────────────────────────────────────────────────────── */

  function show(next: Mode) {
    mode = next;
    root.dataset.mode = next;
    root.toggleAttribute('data-blind', !!s?.blind);
    part('title-panel').hidden = next !== 'title';
    part('garden-panel').hidden = next !== 'garden';
    part('desk').hidden = next === 'title' || next === 'garden';
    part('leave').hidden = next === 'title';
    part('video-tool').hidden = part('desk').hidden;
    part('nudge').hidden = next !== 'play';
    part('draw').hidden = !(s?.blind && (next === 'play' || next === 'draw'));
    part('next').hidden = next !== 'bloom' && !lesson;
    part('video').hidden = !lesson;
    for (const name of ['add', 'remove', 'surprise']) part(name).hidden = next !== 'free' || lesson;
    aboutButton.hidden = lesson || !(next === 'bloom' || next === 'free');
    part<HTMLButtonElement>('draw').disabled = next === 'draw';
    explain(false);
    dress();
    resize();
    run();
  }

  function explain(openIt: boolean) {
    aboutButton.setAttribute('aria-expanded', String(openIt));
    aboutPanel.hidden = !openIt;
    string.inert = openIt;
    if (!openIt) return;
    const wonder = wonderOf(strung.beads);
    part('about-name').textContent = wonder?.name ?? plural(petals(strung.beads), 'petal');
    part('about-how').textContent = about(strung.beads);
    part('about-fact').textContent = wonder?.fact ?? '';
  }

  function progress() {
    root.style.setProperty('--night', String(done.length / SKIES));
    part('pips').querySelectorAll('li').forEach((li, i) => {
      li.dataset.state = i < done.length ? (done[i].tries <= 1 && !done[i].nudges ? 'first' : 'done') : i === index ? 'here' : '';
    });
  }

  /* ── The string ───────────────────────────────────────────────────────── */

  let knobs: HTMLElement[] = [];

  function lace(next: Strung) {
    clearTimeout(beat);
    strung = next;
    picked = Math.max(0, strung.beads.findIndex((b) => b.slides || b.grows));
    slots.replaceChildren(
      ...Array.from({ length: strung.far * 2 + 1 }, (_, i) => {
        const slot = document.createElement('i');
        slot.dataset.turns = String(Math.abs(i - strung.far));
        slot.style.setProperty('--x', String(i / (strung.far * 2)));
        return slot;
      }),
    );
    steps.replaceChildren(
      ...Array.from({ length: strung.far * 2 }, (_, i) => {
        const step = document.createElement('i');
        step.style.setProperty('--x', String(i / (strung.far * 2)));
        step.style.setProperty('--w', String(1 / (strung.far * 2)));
        return step;
      }),
    );
    knobs.forEach((k) => k.remove());
    knobs = strung.beads.map((_, i) => {
      const knob = document.createElement('div');
      knob.className = 'ws-bead';
      knob.tabIndex = 0;
      knob.setAttribute('role', 'slider');
      knob.setAttribute('aria-label', `${NAMES[i]} wheel`);
      knob.style.setProperty('--hue', `var(--wheel-${i})`);
      knob.append(document.createElement('b'));
      on(knob, 'focus', () => {
        picked = i;
        dress();
      });
      string.append(knob);
      return knob;
    });
    threadLine.hidden = !strung.thread;
    shown = strung.beads.map(({ turns, size }) => ({ turns, size }));
    loop = trace(shown);
    dress();
    place();
  }

  /** What each bead says about itself. */
  function dress() {
    const turns = strung.beads.map((b) => b.turns);
    const [low, high] = [Math.min(...turns), Math.max(...turns)];
    steps.querySelectorAll('i').forEach((step, i) => step.toggleAttribute('data-between', i - strung.far >= low && i - strung.far < high));
    knobs.forEach((k, i) => {
      const b = strung.beads[i];
      k.toggleAttribute('data-picked', i === picked && canMove());
      k.toggleAttribute('data-slides', b.slides);
      k.toggleAttribute('data-grows', b.grows);
      k.setAttribute('aria-disabled', String(!canMove() || !(b.slides || b.grows)));
      k.setAttribute('aria-valuemin', String(-strung.far));
      k.setAttribute('aria-valuemax', String(strung.far));
      k.setAttribute('aria-valuenow', String(b.turns));
      k.setAttribute('aria-valuetext', describe(b));
    });
  }

  const across = (turns: number) => (turns + strung.far) / (strung.far * 2);
  const up = (size: number) => (size - 1) / (SIZES - 1);

  /** Puts the beads where their wheels are, and turns them as their wheels turn. */
  function place() {
    knobs.forEach((k, i) => {
      const w = shown[i];
      k.style.setProperty('--x', across(w.turns).toFixed(4));
      k.style.setProperty('--y', up(w.size).toFixed(4));
      k.style.setProperty('--spin', `${((w.turns * u) % 1) * 360}deg`);
    });
    if (strung.thread) {
      const [a, b] = strung.thread.map((i) => across(shown[i].turns)).sort((m, n) => m - n);
      threadLine.style.setProperty('--from', a.toFixed(4));
      threadLine.style.setProperty('--to', b.toFixed(4));
    }
  }

  /** A bead has moved: hear it, and unless it is Expert, see what it does. */
  function moved(i: number, spoken: boolean) {
    changed = true;
    sound.wheel(strung.beads[i].turns);
    dress();
    if (s && !s.blind) {
      const had = seen?.lit ?? 0;
      seen = look(s, trace(strung.beads));
      seen.stars.forEach((x, k) => x.lit && !glow[k] && (flash[k] = 1));
      for (let k = 0; k < Math.min(4, seen.lit - had); k++) sound.star(0.55 + k * 0.15, 0.7, 0.08 + k * 0.07);
    }
    if (s && level === 'beginner') say(counted(strung.beads));
    if (spoken) tell(`${describe(strung.beads[i])}.${s && !s.blind ? ` ${count()}` : ''}`);
    run();
  }

  const count = () => {
    const hits = seen?.crossed.filter(Boolean).length ?? 0;
    return `${seen?.lit ?? 0} of ${plural(s?.stars.length ?? 0, 'star')}${hits ? `, ${plural(hits, 'moon')} crossed` : ''}.`;
  };

  /** The hand has let go. */
  function settle() {
    clearTimeout(settling);
    settling = 0;
    if (!changed) return;
    changed = false;
    if (mode === 'free') {
      const wonder = wonderOf(strung.beads);
      if (wonder) find(wonder.id);
      say(wonder ? wonder.name : freeHint());
      return;
    }
    if (mode !== 'play' || !s) return;
    if (s.blind) {
      say(drawn ? 'Ready? Draw again.' : 'Ready? Let the light draw.');
      return;
    }
    s.tries++;
    if (seen?.solved) celebrate();
    else judge();
  }

  function judge() {
    if (!s || !seen) return;
    const every = seen.lit === s.stars.length;
    say(level === 'beginner' ? coach(s) : every ? 'Every star! But the light crosses a dark moon.' : s.tries >= STUCK ? CLUES[level] : s.blind ? `${count()} What would you change?` : count());
    tell(hint.textContent ?? '');
  }

  function find(id: string) {
    if (saved.found.includes(id)) return;
    saved.found.push(id);
    save();
  }

  /* ── Skies ────────────────────────────────────────────────────────────── */

  function arrive() {
    lesson = false;
    s = sky(level, night, index);
    drawn = undefined;
    flash = s.stars.map(() => 0);
    warm = [...flash];
    glow = [...flash];
    open = u = 0;
    changed = false;
    lace(s);
    seen = s.blind ? undefined : look(s, loop);
    zoom = reach();
    progress();
    say(HINTS[level][index]);
    tell(`Sky ${index + 1} of ${SKIES}. ${plural(s.beads.length, 'wheel')}, ${plural(s.stars.length, 'star')}${s.moons.length ? `, ${plural(s.moons.length, 'dark moon')}` : ''}. ${HINTS[level][index]}`);
    show('play');
  }

  function begin(name: string) {
    night = name;
    index = 0;
    done = [];
    sound.tune(level);
    arrive();
    knobs[picked].focus({ preventScroll: true });
    track('game_start', { game: 'wheelsong', way: level });
  }

  const given = named(location.search);
  const apart: Saved['nights'] = {};
  if (given) {
    part('named').hidden = false;
    part('named').querySelector('strong')!.textContent = given;
  }
  /** How many nights today, by level. The page may stay open past midnight. A named night is the same for everyone, so it is counted apart. */
  const nights = () => {
    if (given) return apart;
    if (saved.day !== today()) Object.assign(saved, { day: today(), nights: {} });
    return saved.nights;
  };
  const nightName = () => {
    const n = nights()[level] ?? 0;
    const base = given || today();
    return n ? `${base} no. ${n + 1}` : base;
  };

  /** Expert: the light sets out, and there is no taking it back. */
  function draw() {
    if (mode !== 'play' || !s?.blind) return;
    if (paused) hold();
    changed = false;
    s.tries++;
    drawn = strung.beads.map(({ turns, size }) => ({ turns, size }));
    shown = drawn.map((w) => ({ ...w }));
    loop = trace(drawn);
    seen = look(s, loop);
    glow.fill(0);
    warm.fill(0);
    u = 0;
    say('');
    show('draw');
    drawn.forEach((w, i) => sound.wheel(w.turns, i * 0.05, 2));
    if (reduce.matches) finishDrawing();
  }

  function finishDrawing() {
    if (!seen) return;
    u = 0;
    if (seen.solved) celebrate();
    else {
      show('play');
      judge();
    }
  }

  function celebrate() {
    if (!s || !seen) return;
    done.push(s);
    track('round_step', { game: 'wheelsong', way: level, step: done.length });
    u = 0;
    open = reduce.matches ? 1 : 0;
    loop = trace(s.beads);
    progress();
    const wonder = wonderOf(s.beads);
    if (wonder) find(wonder.id);
    say(praise(s));
    tell(`Every star is lit. ${praise(s)}`);
    aboutButton.textContent = 'What did I draw?';
    s.beads.forEach((b, i) => sound.wheel(b.turns, i * 0.09, 3));
    const far = s.reach;
    const order = seen.stars.map((x, i) => ({ u: x.u, out: Math.hypot(s!.stars[i].x, s!.stars[i].y) / far })).sort((a, b) => a.u - b.u);
    order.forEach((o, i) => sound.star(o.out, 0.9, 0.35 + (i * 1.5) / order.length));
    show('bloom');
    part('next').textContent = index + 1 < SKIES ? 'Next sky' : 'See your garden';
    part('next').focus({ preventScroll: true });
  }

  function onward() {
    index++;
    if (index < SKIES) {
      arrive();
      knobs[picked].focus({ preventScroll: true });
    } else evening();
  }

  function evening() {
    track('round_complete', { game: 'wheelsong', way: level });
    const t = tally({ level, done });
    const last = saved.last[level];
    saved.last[level] = t.tries;
    nights()[level] = (nights()[level] ?? 0) + 1;
    save();
    part('garden-text').textContent =
      `Five flowers in ${plural(t.tries, 'try', 'tries')}` +
      (t.first ? `, ${t.first === SKIES ? 'every one' : t.first} at the first try` : '') +
      (t.nudges ? `, with ${plural(t.nudges, 'nudge')}` : '') + '.' +
      (last !== undefined && last > t.tries ? ` ${plural(last - t.tries, 'try', 'tries')} fewer than your last ${level} round.` : '');
    part('idea').textContent = IDEAS[level];
    wonders();
    part<HTMLDetailsElement>('reflection').open = false;
    s = undefined;
    u = 0;
    show('garden');
    part('garden-title').focus({ preventScroll: true });
    root.scrollTop = 0;
  }

  function wonders() {
    const missing = WONDERS.filter((w) => !saved.found.includes(w.id));
    part('found').textContent = `Wonders found: ${saved.found.length} of ${WONDERS.length}`;
    part('found-list').replaceChildren(
      ...WONDERS.filter((w) => saved.found.includes(w.id)).map((w) => {
        const li = document.createElement('li');
        const name = document.createElement('strong');
        name.textContent = w.name;
        li.append(name, ` ${w.fact}`);
        return li;
      }),
    );
    part('missing').textContent = missing.length ? `Still out there: ${missing[done.reduce((n, d) => n + d.tries, 0) % missing.length].clue}` : 'You have found every one.';
  }

  function title() {
    lesson = false;
    clearTimeout(beat);
    s = undefined;
    done = [];
    index = 0;
    strung = { beads: [], far: 8 };
    knobs.forEach((k) => k.remove());
    knobs = [];
    shown = SHOWN[turn].map((w) => ({ ...w }));
    loop = trace(shown);
    zoom = span(shown);
    rest = 0;
    open = reduce.matches ? 1 : 0;
    root.style.setProperty('--night', '0');
    show('title');
  }

  /* ── Free wheels ──────────────────────────────────────────────────────── */

  const freeHint = () => {
    const n = petals(strung.beads);
    return n > 1 ? `${n} petals.` : 'What happens if you slide one bead past another?';
  };

  const bead = (turns: number, size: number): Bead => ({ turns, size, slides: true, grows: true });

  function wander(beads: Bead[]) {
    s = undefined;
    seen = undefined;
    drawn = undefined;
    done = [];
    open = 0;
    lace({ beads, far: 8 });
    aboutButton.textContent = 'What is this?';
    changed = true;
    show('free');
    settle();
    beads.forEach((b, i) => sound.wheel(b.turns, i * 0.08, 1.6));
    tell(`${plural(beads.length, 'wheel')}. ${beads.map((b, i) => `${NAMES[i]}: ${describe(b)}`).join('. ')}.`);
  }

  /** Shows the one idea by doing it. Touching a bead takes over; pausing waits. */
  function teach(i: number) {
    const [turns, size, text] = LESSON[i];
    const b = strung.beads[1];
    picked = 1;
    dress();
    if (b.turns !== turns || b.size !== size) {
      Object.assign(b, { turns, size });
      moved(1, false);
      changed = false;
    }
    say(text);
    tell(text);
    const wait = () => {
      beat = window.setTimeout(() => (paused || document.hidden ? wait() : i + 1 < LESSON.length && teach(i + 1)), BEAT);
    };
    wait();
  }

  function surprise() {
    const rand = seeded(String(Math.random()));
    const from = LEVELS[Math.floor(rand() * 3)];
    const next = sky(from, String(rand()), Math.floor(rand() * SKIES)).answer;
    wander(next.map((w) => bead(w.turns, w.size)));
  }

  /* ── The clock ────────────────────────────────────────────────────────── */

  const reach = () => Math.max(s?.reach ?? 0, s?.blind ? (drawn ? span(drawn) : 0) : span(shown));

  /** Moves everything that moves by dt seconds. Returns whether anything still does. */
  function animate(dt: number): boolean {
    let busy = false;
    const quick = reduce.matches;
    const toward = (from: number, to: number, rate: number) => {
      if (quick || Math.abs(to - from) < 0.002) return to;
      busy = true;
      return from + (to - from) * (1 - Math.exp(-dt * rate));
    };
    if (mode === 'title') {
      if (!quick && !paused) {
        rest += dt;
        open = rest < SHOW - 0.8 ? Math.min(1, rest / OPEN) : Math.max(0, open - dt / 0.6);
        if (rest > SHOW) {
          turn = (turn + 1) % SHOWN.length;
          rest = 0;
        }
      }
      const next = SHOWN[turn];
      while (shown.length < next.length) shown.push({ turns: next[shown.length].turns, size: 0 });
      shown = shown.map((w, i) => ({ turns: next[i] ? toward(w.turns, next[i].turns, 5) : w.turns, size: toward(w.size, next[i]?.size ?? 0, 5) }));
      loop = trace(shown);
    } else if (strung.beads.length) {
      let eased = false;
      strung.beads.forEach((b, i) => {
        const w = shown[i];
        if (w.turns === b.turns && w.size === b.size) return;
        eased = true;
        w.turns = toward(w.turns, b.turns, 16);
        w.size = toward(w.size, b.size, 16);
      });
      if (eased && !s?.blind) loop = trace(shown);
    }
    zoom = toward(zoom, reach(), 7);
    if (mode === 'bloom' && open < 1) {
      open = Math.min(1, open + dt / OPEN);
      busy = true;
    }
    const drawing = mode === 'draw';
    seen?.stars.forEach((x, i) => {
      const reached = !drawing || x.u <= u;
      const stale = !!s?.blind && mode === 'play' && changedSince();
      glow[i] = toward(glow[i], x.lit && reached ? (stale ? 0.35 : 1) : 0, 12);
      warm[i] = toward(warm[i], reached ? Math.max(0, 1 - x.far / 0.2) ** 2 * (stale ? 0.3 : 1) : 0, 10);
    });
    flash = flash.map((f) => {
      if (f <= 0) return 0;
      busy = true;
      return quick ? 0 : Math.max(0, f - dt / 0.5);
    });
    return busy;
  }

  /** Expert: the beads no longer match the flower on the screen. */
  const changedSince = () => !!drawn && drawn.some((w, i) => w.turns !== strung.beads[i].turns || w.size !== strung.beads[i].size);

  /** Rings every star the light passed between two moments. */
  function ringing(from: number, to: number) {
    if (mode === 'garden') {
      garden.forEach((f, i) => {
        if (Math.floor(from * f.n) !== Math.floor(to * f.n)) sound.star(0.2 + i * 0.2, 0.42);
      });
      return;
    }
    if (!s || !seen || (s.blind && mode === 'play')) return;
    const out = s.reach;
    seen.stars.forEach((x, i) => {
      if (!x.lit || !(x.u > from && x.u <= to)) return;
      flash[i] = 1;
      const spot = s!.stars[i];
      sound.star(Math.hypot(spot.x, spot.y) / out, mode === 'draw' ? 1 : 0.55);
    });
  }

  function frame(now: number) {
    raf = 0;
    const dt = Math.min(0.05, (now - before) / 1000 || 0);
    before = now;
    const going = mode === 'draw' ? !paused : !calm() && !(s?.blind && mode === 'play');
    if (going) {
      const to = u + dt / (mode === 'draw' ? DRAW : LOOP);
      ringing(u, Math.min(1, to));
      if (mode === 'draw' && to >= 1) {
        finishDrawing();
        return;
      }
      if (to >= 1) ringing(-1e-6, to % 1);
      u = to % 1;
    }
    const busy = animate(dt);
    paint();
    if (busy || going || held) run();
  }

  /** Frames run only while something moves. */
  function run() {
    if (raf || document.hidden) return;
    if (!before || performance.now() - before > 100) before = performance.now();
    raf = requestAnimationFrame(frame);
  }

  function paint() {
    const { clientWidth: w, clientHeight: h } = stage;
    if (!w || !h) return;
    const dpr = Math.min(2, devicePixelRatio || 1);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, w, h);
    if (mode === 'garden') {
      if (layer) ctx.drawImage(layer, 0, 0, w, h);
      if (!calm()) garden.forEach((f) => light(ctx, f.loop, f.place, lightAt(f.wheels, u), u, palette, Math.max(2.2, f.place.s * 0.2)));
      ctx.globalAlpha = 1;
      return;
    }
    const radius = Math.max(1, Math.min(w, h) / 2 - 14);
    const p: Place = { x: w / 2, y: h / 2, s: radius / (zoom || 1) };
    const wide = Math.max(1.1, radius * 0.0085);
    const dot = Math.max(3, radius * 0.021);
    const blind = !!s?.blind;
    const far = s?.reach ?? span(shown);
    if (mode !== 'title') rings(ctx, p, s?.reach ?? Math.ceil(zoom), palette, 1 - open * 0.8);
    ctx.globalAlpha = 1;
    if (open >= 1) ctx.drawImage(pressed(p, far, w, h, dpr), 0, 0, w, h);
    else if (open > 0) bloom(ctx, shown, p, far, palette, open);
    ctx.globalAlpha = 1;
    if (s) for (const m of s.moons) moon(ctx, p, m, MOON * s.reach * p.s, !!seen?.crossed[s.moons.indexOf(m)] && mode !== 'draw', palette);
    if (!blind || drawn) {
      const colour = open > 0 || mode === 'title' || mode === 'free' ? shades(ctx, palette.wheels, p, far) : palette.wheels[0];
      const ghost = blind && mode === 'play';
      line(ctx, loop, p, ghost ? palette.quiet : colour, wide, ghost ? 0.7 : 1, mode === 'draw' ? u : 1);
      if (!ghost) {
        const wheels = blind && drawn ? drawn : shown;
        works(ctx, wheels, p, u, palette, 1 - open * 0.75);
        if (!calm() || mode !== 'title') light(ctx, loop, p, lightAt(wheels, u), u, palette, dot);
      }
    }
    s?.stars.forEach((x, i) => star(ctx, p, x, warm[i], glow[i], flash[i], palette, dot));
    ctx.globalAlpha = 1;
    place();
  }

  /** An open flower does not change, so it is drawn once and kept. */
  function pressed(p: Place, far: number, w: number, h: number, dpr: number): HTMLCanvasElement {
    const key = [w, h, dpr, p.s, ...shown.flatMap((x) => [x.turns, x.size])].join();
    if (!layer || layer.dataset.key !== key) {
      layer = document.createElement('canvas');
      layer.dataset.key = key;
      layer.width = canvas.width;
      layer.height = canvas.height;
      const c = layer.getContext('2d');
      c?.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (c) bloom(c, shown, p, far, palette, 1);
    }
    return layer;
  }

  /** Lays the night's five flowers out, and draws them once: only their lights move. */
  function plant(w: number, h: number, dpr: number) {
    const inRow = w > h * 1.9;
    const spots = inRow
      ? [[0.1, 0.5], [0.3, 0.5], [0.5, 0.5], [0.7, 0.5], [0.9, 0.5]]
      : [[0.2, 0.25], [0.8, 0.25], [0.5, 0.5], [0.2, 0.75], [0.8, 0.75]];
    const r = inRow ? Math.min(w / 10, h / 2) - 8 : Math.min(w * 0.2, h * 0.235) - 4;
    garden = done.map((d, i) => {
      const wheels = d.beads.map(({ turns, size }) => ({ turns, size }));
      return { wheels, loop: trace(wheels, 420), n: petals(wheels) || 1, place: { x: spots[i][0] * w, y: spots[i][1] * h, s: Math.max(1, r) / span(wheels) } };
    });
    layer = document.createElement('canvas');
    layer.width = canvas.width;
    layer.height = canvas.height;
    const c = layer.getContext('2d');
    if (!c) return;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (const f of garden) flower(c, f.wheels, f.place, span(f.wheels), palette);
  }

  function resize() {
    const { clientWidth: w, clientHeight: h } = stage;
    if (!w || !h) return;
    const dpr = Math.min(2, devicePixelRatio || 1);
    const [cw, ch] = [Math.round(w * dpr), Math.round(h * dpr)];
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
    if (mode === 'garden') plant(w, h, dpr);
    paint();
  }

  /* ── Hands ────────────────────────────────────────────────────────────── */

  /** Where a pointer is on the string, in turns and size. */
  function where(e: PointerEvent) {
    const box = slots.getBoundingClientRect();
    return {
      turns: ((e.clientX - box.left) / box.width) * strung.far * 2 - strung.far,
      size: 1 + ((box.bottom - e.clientY) / box.height) * (SIZES - 1),
      perTurn: box.width / (strung.far * 2),
      perSize: box.height / (SIZES - 1),
    };
  }

  let grip = { turns: 0, size: 0 };

  function follow(e: PointerEvent) {
    const at = where(e);
    const slid = slide(strung, picked, Math.round(at.turns + grip.turns));
    const grown = grow(strung, picked, at.size + grip.size);
    if (slid || grown) moved(picked, false);
  }

  on(string, 'pointerdown', (e: PointerEvent) => {
    if (e.button !== 0 || !canMove() || held) return;
    e.preventDefault();
    sound.wake();
    clearTimeout(beat);
    settle();
    if (!canMove()) return;
    const at = where(e);
    const all = strung.beads
      .map((b, i) => ({ i, far: Math.hypot((b.turns - at.turns) * at.perTurn, (b.size - at.size) * at.perSize), open: b.slides || b.grows }))
      .sort((a, b) => a.far - b.far);
    if (!all[0].open && all[0].far < 16) {
      say(`${NAMES[all[0].i]} is held in place. Move another bead.`);
      return;
    }
    const free = all.filter((b) => b.open);
    if (!free.length) return;
    // On a bead: pick it up where it was touched. Elsewhere: send the picked bead there.
    const near = free[0].far < 30;
    if (near || !free.some((b) => b.i === picked)) picked = free[0].i;
    const b = strung.beads[picked];
    grip = near ? { turns: b.turns - at.turns, size: b.size - at.size } : { turns: 0, size: 0 };
    knobs[picked].focus({ preventScroll: true });
    held = true;
    string.toggleAttribute('data-held', true);
    string.setPointerCapture(e.pointerId);
    dress();
    if (!near) follow(e);
    run();
  });
  on(string, 'pointermove', (e: PointerEvent) => {
    if (held && string.hasPointerCapture(e.pointerId)) follow(e);
  });
  on(string, 'lostpointercapture', () => {
    held = false;
    string.removeAttribute('data-held');
    settle();
  });

  const hold = () => {
    paused = !paused;
    pauseButton.setAttribute('aria-label', paused ? 'Start the motion' : 'Stop the motion');
    pauseButton.toggleAttribute('data-stopped', paused);
    run();
  };
  function mute() {
    saved.mute = !saved.mute;
    sound.mute(saved.mute);
    muteButton.setAttribute('aria-pressed', String(!saved.mute));
    save();
  }
  function help() {
    if (mode !== 'play' || !s) return;
    const i = nudge(s);
    threadLine.hidden = !s.thread;
    if (i < 0) {
      say(s.blind ? 'Every wheel is set. Let the light draw.' : count());
      return;
    }
    picked = Math.max(0, s.beads.findIndex((b) => b.slides || b.grows));
    moved(i, false);
    say(`${NAMES[i]} is set for you.`);
    tell(`${NAMES[i]} is set for you: ${describe(s.beads[i])}.`);
    if (!s.blind) {
      changed = false;
      s.tries++;
      if (seen?.solved) celebrate();
    }
  }

  const click = (name: string, fn: () => void) =>
    on(part(name), 'click', () => {
      sound.wake();
      fn();
    });
  for (const button of root.querySelectorAll<HTMLButtonElement>('[data-level]')) {
    on(button, 'click', () => {
      level = button.dataset.level as Level;
      sound.wake();
      begin(nightName());
    });
  }
  click('mute', mute);
  click('pause', hold);
  // The video opens in its own tab. The game waits as it was left, until the player starts it again.
  for (const name of ['video', 'video-tool']) on(part(name), 'click', () => !calm() && hold());
  click('nudge', help);
  click('draw', draw);
  const beginner = () => {
    level = 'beginner';
    begin(nightName());
  };
  click('next', () => (lesson ? beginner() : onward()));
  click('watch', () => {
    lesson = true;
    track('game_start', { game: 'wheelsong', way: 'lesson' });
    sound.tune('free');
    wander([bead(1, 4), bead(LESSON[0][0], LESSON[0][1])]);
    part('next').textContent = 'Play Beginner';
    part('next').focus({ preventScroll: true });
    teach(0);
  });
  click('about-toggle', () => explain(aboutPanel.hidden));
  click('add', () => {
    if (strung.beads.length >= NAMES.length) return say('Four wheels is all this string can carry.');
    const taken = strung.beads.map((b) => b.turns);
    const step = petals(strung.beads) || 1;
    // A new wheel arrives in step with the others when there is room, so the flower stays whole.
    const free = Array.from({ length: 17 }, (_, i) => i - 8).filter((t) => t && !taken.includes(t));
    const turns = free.filter((t) => (t - taken[0]) % step === 0).sort((a, b) => Math.abs(a) - Math.abs(b))[0] ?? free[0];
    wander([...strung.beads, bead(turns, 1)]);
  });
  click('remove', () => {
    if (strung.beads.length > 2) wander(strung.beads.slice(0, -1));
    else say('One wheel alone only draws a circle.');
  });
  click('surprise', surprise);
  click('leave', back);
  click('free', () => {
    track('game_start', { game: 'wheelsong', way: 'free' });
    sound.tune('free');
    wander([bead(1, 4), bead(-2, 3)]);
    knobs[1].focus({ preventScroll: true });
  });
  click('garden-free', () => {
    track('game_start', { game: 'wheelsong', way: 'free' });
    const last = done[done.length - 1];
    sound.tune('free');
    wander(last.beads.map((b) => bead(b.turns, b.size)));
    knobs[0].focus({ preventScroll: true });
  });
  click('more', () => begin(nightName()));
  click('same', () => begin(night));
  function back() {
    title();
    root.querySelector<HTMLButtonElement>(`[data-level="${level}"]`)?.focus({ preventScroll: true });
  }
  click('levels', back);

  const ARROWS: Record<string, [number, number]> = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
  on(document, 'keydown', (e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    const i = knobs.indexOf(document.activeElement as HTMLElement);
    if (i >= 0 && ARROWS[key] && canMove() && !held) {
      e.preventDefault();
      sound.wake();
      clearTimeout(beat);
      const [dx, dy] = ARROWS[key];
      const b = strung.beads[i];
      if (dx ? b.slides && nudgeTo(strung, i, dx as 1 | -1) : grow(strung, i, b.size + dy)) moved(i, true);
      else if (dx ? !b.slides : !b.grows) tell(dx ? 'This bead does not slide.' : 'This bead keeps its size.');
      clearTimeout(settling);
      settling = window.setTimeout(settle, SETTLE);
    } else if (e.repeat) return;
    else if (i >= 0 && (key === ' ' || key === 'Enter')) {
      e.preventDefault();
      sound.wake();
      if (s?.blind) draw();
      else settle();
    } else if (key === 'Escape' && !aboutPanel.hidden) {
      explain(false);
      aboutButton.focus();
    } else if (key === 'p') hold();
    else if (key === 'm') mute();
    else if (key === 'n') help();
    else if (/^[1-4]$/.test(key) && canMove()) knobs[Number(key) - 1]?.focus({ preventScroll: true });
  });

  on(document, 'visibilitychange', () => {
    if (document.hidden) {
      cancelAnimationFrame(raf);
      raf = 0;
    } else run();
  });
  const repaint = () => {
    palette = readPalette(canvas);
    layer = undefined;
    resize();
    run();
  };
  on(matchMedia('(forced-colors: active)'), 'change', repaint);
  const still = () => {
    pauseButton.hidden = reduce.matches;
    if (reduce.matches) {
      // Nothing may wait for a button that is not there, or go on being drawn.
      if (paused) hold();
      if (mode === 'draw') finishDrawing();
    }
    run();
  };
  // Its own query: Chrome can skip the event on one that is read in every frame, as `reduce` is.
  on(matchMedia(reduce.media), 'change', still);
  const watch = new ResizeObserver(resize);
  watch.observe(stage);

  muteButton.setAttribute('aria-pressed', String(!saved.mute));
  still();
  title();
  root.dataset.ready = '';

  return {
    destroy() {
      off.abort();
      watch.disconnect();
      cancelAnimationFrame(raf);
      clearTimeout(settling);
      clearTimeout(beat);
      sound.close();
    },
  };
}
