/**
 * Pinechime's controller: the clock, the hands and the screens around the rules.
 *
 * `mount(root)` brings the markup of src/pages/play/pinechime.astro to life.
 * Everything runs in the browser: no requests, no account. Only preferences and your
 * own largest snowman per level are kept, in localStorage.
 *
 * The pine is a picture, drawn on a canvas. Each bell also has a real button over it,
 * in the order of the scale, so touch, keyboard and screen reader all get the same bells.
 */
import { named, today } from '../shared.ts';
import { bell as drawBell, bellColour, christmas, clouds, cords, down, flicker, lantern, pine, place, MOOD, puff, readPalette, ring as drawRing, snowfall, snowman, spark, weather, type Hung, type Place } from './paint.ts';
import { festive } from './season.ts';
import { LEVELS, PLANS, VERSES, again, balanced, built, called, coming, elapsed, keep, pass, raise, song, waits, type Level, type Song } from './song.ts';
import { createSound } from './sound.ts';
import { depths, splayStep, way } from './tree.ts';
import { describe, fill, habits, melted, remark, type Line } from './words.ts';

type Mode = 'title' | 'play' | 'melted' | 'end' | 'free';

interface Saved {
  mute: boolean;
  /** The first lesson is given once. */
  taught: boolean;
  /** The player knows how to hang the pine evenly, so double speed is on offer. */
  trick: boolean;
  /** Rounds finished today, per level, so "another round" is a new one after a reload too. */
  day: string;
  rounds: Partial<Record<Level, number>>;
  /** Snowballs in the largest snowman so far, per level. */
  best: Partial<Record<Level, number>>;
}

const KEY = 'chitvaai-pinechime';
const TEND = 0.17; // seconds between two lifts of the pine that tends itself
const SLOW = 0.75; // seconds a call takes from bell to bell in the first lesson
const REACH = 44; // pixels from a bell where a tap still means that bell
const FLY = 0.6; // seconds the snow of a bell is on its way to the snowman

function load(): Saved {
  const fresh: Saved = { mute: false, taught: false, trick: false, day: today(), rounds: {}, best: {} };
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
    return { mute: r.mute === true, taught: r.taught === true, trick: r.trick === true, day: fresh.day, rounds: r.day === fresh.day ? counts(r.rounds) : {}, best: counts(r.best) };
  } catch {
    return fresh;
  }
}

export function mount(root: HTMLElement): { destroy(): void } {
  const part = <T extends HTMLElement>(name: string): T => {
    const el = root.querySelector<T>(`[data-pc="${name}"]`);
    if (!el) throw new Error(`Pinechime: missing part "${name}"`);
    return el;
  };
  const canvas = part<HTMLCanvasElement>('canvas');
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Pinechime: Canvas 2D is not available');
  const ctx = context;
  const stage = part('stage');
  const spot = part('snowman');
  const bells = part('bells');
  const hint = part('hint');
  const status = part('status');
  const pauseButton = part<HTMLButtonElement>('pause');
  const card = part('card');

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
  let round = '';
  let s: Song = song('title', '');
  /** The song as it was when this verse began, to try again from. */
  let mark: Song = s;
  /** No verse was tried again. */
  let whole = true;
  /** The first lesson: 0 the call, 1 a bell in the dark, 2 a lift, 3 all learned. `held`: the time stands still for it. */
  let teach = 3;
  let held = false;
  /** The slow call of the lesson: how many bells it has passed. */
  let shown = 0;
  /** Lifts since the last note rang while the song waits. */
  let tries = 0;
  let tended = false;
  let rest = 0;
  let paused = false;
  /** Twice as fast, for those who know the trick. */
  let pace = 1;
  let half = -1;
  let got = 0;
  let alarm = -1;
  let xmas = false;
  let time = 0;
  /** The bells as they look right now, easing towards how they hang. */
  let hung: (Hung & { depth: number; speed: number; tie: number; tieX: number; up: number })[] = [];
  let here: number[] = [];
  let calls: { path: number[]; age: number; out: boolean }[] = [];
  let rings: { x: number; y: number; age: number; color: string }[] = [];
  let puffs: { x: number; y: number; gone: number }[] = [];
  let [snow, hop, melt, rows, light] = [0, 0, 0, 4, 1];
  /** The snowman's face now, what it looks at, and a feeling with the seconds that it still lasts. */
  const face = { mood: MOOD.well, shut: false, x: 0, y: 0 };
  let gaze = [0, 0];
  let [felt, lasts] = [0, 0];
  let palette = readPalette(canvas);
  /** The pine changes only when its branches or its light do, so it is kept as a picture in between. */
  const kept = document.createElement('canvas');
  let keptAs = '';
  let buttons: HTMLButtonElement[] = [];
  let raf = 0;
  let before = 0;

  const say = (text: string) => (hint.textContent = text);
  /** One of the lines the page keeps: `lines` in words.ts has their names. */
  const line: Line = (name, ...numbers) => fill(root.querySelector(`[data-line="${name}"]`)!.textContent!, numbers);
  const teaching = () => line((s.drops[0].bell > s.tree.root ? 'right' : 'left') + teach);
  const tell = (text: string) => (status.textContent = text);
  const live = () => mode === 'play' || mode === 'free';

  /* ── Screens ──────────────────────────────────────────────────────────── */

  function show(next: Mode) {
    mode = next;
    sound.behind(next === 'play');
    root.dataset.mode = next;
    xmas = festive(new Date());
    root.toggleAttribute('data-festive', xmas);
    part('title-panel').hidden = next !== 'title';
    part('end-panel').hidden = next !== 'end';
    card.hidePopover?.();
    pauseButton.hidden = next === 'melted' || next === 'end' || (next === 'title' && reduce.matches);
    dress();
    resize();
    run();
  }

  /** Buttons, names and numbers say what is true now. */
  function dress() {
    const shows: Record<string, boolean> = { go: held, retry: mode === 'melted', restart: mode === 'melted' && mark.verse > 0, tend: mode === 'free', tune: mode === 'free', pace: saved.trick && live() };
    for (const [name, is] of Object.entries(shows)) part(name).hidden = !is;
    part('retry').textContent = `Try verse ${mark.verse + 1} again`;
    part('tend').setAttribute('aria-pressed', String(tended));
    part('pace').setAttribute('aria-pressed', String(pace > 1));
    part('mute').setAttribute('aria-pressed', String(!saved.mute));
    part('count').textContent = String(s.snow);
    const deep = depths(s.tree);
    here = [...deep.keys()].filter((i) => deep[i]);
    buttons.forEach((b, i) => {
      b.hidden = !deep[i];
      b.setAttribute('aria-label', describe(s, i, here.indexOf(i), deep[i]));
      b.setAttribute('aria-disabled', String(!live() || i === s.tree.root));
    });
    part('pips').querySelectorAll('li').forEach((li, i) => (li.dataset.state = i < s.verse ? 'done' : i === s.verse ? 'here' : ''));
  }

  /** Puts a song on the pine, with a button for each bell it will ever have. */
  function put(next: Song) {
    s = next;
    held = false;
    tended = mode === 'title';
    [calls, rings, puffs] = [[], [], []];
    [half, alarm, tries, shown, rest] = [-1, -1, 0, 0, 0];
    [snow, hop, melt] = [s.snow, 0, 0];
    got = built(s.snow);
    sound.parts(Math.min(3, got));
    const deep = depths(s.tree);
    hung = Array.from(deep, (d, i) => fresh(i, d));
    light = s.light;
    buttons = hung.map(() => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'pc-bell';
      return b;
    });
    bells.replaceChildren(...buttons);
  }
  const fresh = (i: number, d: number) => ({ x: 0, y: 0, hx: 0, hy: 0, lit: 0, swing: 0, light: 0, need: 0, depth: d, speed: 0, tie: d - 1, tieX: i, up: -2 });

  /* ── Playing ──────────────────────────────────────────────────────────── */

  /** Lets the song run for `dt` seconds, unless the lesson holds it. */
  function step(dt: number): void {
    const beat = PLANS[s.level].beat;
    if (teach < 2 && s.fallen === teach && s.beat + dt / beat >= s.drops[teach].beat) {
      if (held) return;
      held = true;
      shown = 0;
      say(teaching());
      tell(hint.textContent!);
      dress();
      part('go').focus({ preventScroll: true });
      return;
    }
    for (const now of pass(s, dt)) {
      if (now.what === 'join') hung[now.bell] = fresh(now.bell, depths(s.tree)[now.bell] - (reduce.matches ? 0 : 0.7));
      else if (now.what === 'verse') verse();
      else if (now.what === 'ring') rang(now.bell, now.path);
      else if (now.what === 'miss') missed(now.bell, now.path);
      else if (now.what === 'melted') return fade();
      else return finish();
    }
    const h = Math.floor(s.beat * 2);
    if (h !== half) {
      half = h;
      if (mode !== 'title') sound.band(h, beat / 2 / pace);
    }
    const next = called(s);
    if (live() && next && next.beat !== alarm) {
      alarm = next.beat;
      tell(`Bell ${here.indexOf(next.bell) + 1} is called, and hangs in the dark.`);
    }
    if (mode === 'play' && waits(s) && next && next.beat <= s.beat && teach > 1) say(teach === 2 ? teaching() : line(tries > 3 ? 'middle' : 'waiting'));
  }

  function verse() {
    mark = keep(s);
    tries = 0;
    dress();
    if (mode !== 'play') return;
    say(teach < 3 ? '' : line(level + s.verse));
    tell(`Verse ${s.verse + 1} of ${VERSES}. ${here.length} bells. The light reaches ${s.light} branches. ${hint.textContent}`);
  }

  function rang(bell: number, path: number[]) {
    calls.push({ path, age: 0, out: false });
    // The title screen plays before anyone has asked for sound. Going back to it should be silent too.
    if (mode !== 'title') sound.bell(bell);
    hung[bell].lit = 1;
    tries = 0;
    if (teach === 2 && s.fallen > 1) {
      teach = 3;
      saved.taught = true;
      save();
      say(line('rang'));
    } else if (mode === 'play' && waits(s) && teach > 2) say('');
    if (!reduce.matches) rings.push({ x: hung[bell].x, y: hung[bell].y, age: 0, color: bellColour(palette, bell, hung.length) });
    reward(1, bell);
    if (live() && !tended && !saved.trick && balanced(s)) {
      saved.trick = true;
      save();
      dress();
      tell(say(line('trick')));
    }
  }

  /** A smile does not cut a laugh short. */
  const feel = (mood: number, seconds: number) => {
    if (mood < 0 || mood >= felt || lasts <= 0) [felt, lasts] = [mood, seconds];
  };

  /** Snow for the snowman, and what it gets for it. */
  function reward(n: number, bell: number) {
    if (!reduce.matches && hung[bell].x) for (let i = 0; i < n; i++) puffs.push({ x: hung[bell].x, y: hung[bell].y, gone: -i * 0.15 });
    const now = built(s.snow);
    if (n > 1 || now > got) feel(MOOD.laughs, 2);
    else feel(MOOD.glad, 1);
    if (now > got) {
      if (mode === 'play') say(line('got' + now));
      got = now;
    }
    sound.parts(Math.min(3, now));
    part('count').textContent = String(s.snow);
  }

  function missed(bell: number, path: number[]) {
    calls.push({ path, age: 0, out: true });
    sound.miss();
    melt = 1;
    feel(MOOD.sad, 1.4);
    sound.parts(Math.min(3, built(s.snow)));
    part('count').textContent = String(s.snow);
    tell(`Bell ${here.indexOf(bell) + 1} stayed silent. ${s.snow} snowballs left.`);
  }

  /** One lift, by whoever makes it. */
  function hoist(bell: number) {
    const now = raise(s, bell);
    if (!now) return false;
    if (mode !== 'title') sound.lift(bell);
    tries++;
    dress();
    if (now === 'all') {
      here.forEach((b, i) => {
        if (mode !== 'title') sound.bell(b, 0.1 + i * 0.07);
        hung[b].lit = 0.8;
      });
      if (mode === 'play' && teach > 2) say(line('evenly'));
      reward(3, bell);
    }
    return true;
  }

  function pull(bell: number) {
    if (!live()) return;
    // In the lesson a tap anywhere goes on, and before it there is nothing to lift yet.
    if (teach < 2) return held ? go() : undefined;
    // A hand on the bells takes over: the pine stops tending itself.
    if (tended) tend();
    if (!hoist(bell)) return void say(line('top'));
    tell(`Lifted. ${buttons[bell].getAttribute('aria-label')}.`);
    run();
  }

  /** On with the lesson. */
  function go() {
    if (!held) return;
    held = false;
    card.hidePopover?.();
    teach++;
    say('');
    dress();
    settle(teach === 2 ? s.drops[1].bell : s.tree.root);
    run();
  }

  /** The pine that tends itself: a splay tree. What is called comes all the way to the top. */
  function tending(dt: number) {
    rest -= dt;
    if (rest > 0 || s.fallen === s.drops.length || s.drops[s.fallen].beat > s.beat + 4) return;
    const up = splayStep(s.tree, s.drops[s.fallen].bell);
    if (up < 0) return;
    hoist(up);
    rest = TEND;
  }

  function finish(): void {
    if (mode !== 'play') {
      // Here a song has no end: the next one begins, and the snowman stays.
      const next = song(s.level, String(Math.random()));
      if (mode === 'free') next.snow = s.snow;
      const own = tended;
      put(next);
      tended = own;
      return step(0);
    }
    const best = saved.best[level];
    for (const [name, n] of Object.entries({ snowballs: s.snow, rang: s.rang, notes: s.drops.length, lifts: s.lifts })) part(name).textContent = String(n);
    part('end-text').textContent = remark(s, best, whole, line);
    if (whole) saved.best[level] = Math.max(best ?? 0, s.snow);
    rounds()[level] = (rounds()[level] ?? 0) + 1;
    save();
    part('habits').textContent = habits(s, level, pace, line);
    root.querySelectorAll<HTMLElement>('[data-ideas]').forEach((e) => (e.hidden = e.dataset.ideas !== level));
    part<HTMLDetailsElement>('reflection').open = false;
    here.forEach((b, i) => sound.bell(b, 0.2 + i * 0.09));
    show('end');
    feel(MOOD.laughs, 3);
    part('end-title').focus({ preventScroll: true });
    root.scrollTop = 0;
  }

  function fade() {
    say(melted(s, line));
    tell(hint.textContent!);
    show('melted');
    part('retry').focus({ preventScroll: true });
  }

  const settle = (bell = s.tree.root) => buttons[bell]?.focus({ preventScroll: true });

  function start(next: Song, to: Mode) {
    if (paused) hold();
    lasts = 0; // what it felt in the last round
    mode = to;
    put(next);
    step(0);
    show(to);
    if (to !== 'title') settle();
  }

  function begin(name: string) {
    round = name;
    whole = true;
    teach = level === 'beginner' && !saved.taught ? 0 : 3;
    sound.tune(level);
    start(song(level, name), 'play');
  }

  function retry() {
    if (mark.verse) whole = false;
    mark = again(mark);
    start(keep(mark), 'play');
    say(line(level + s.verse));
  }

  /** A song with nothing to lose. On the title screen it plays by itself. */
  function drift(next: 'title' | 'free') {
    teach = 3;
    sound.tune('free');
    start(song(next, String(Math.random())), next);
    if (next === 'free') return void say(line('free'));
    // Nobody should open the page on an empty pine, or on one that changes its size: six bells need six branches at most.
    rows = 6;
    for (let i = 0; i < 260; i++) {
      tending(0.1);
      step(0.1);
    }
    [calls, rings, puffs] = [[], [], []];
    lasts = 0;
    snow = s.snow;
    const deep = depths(s.tree);
    hung.forEach((b, i) => Object.assign(b, { depth: deep[i], speed: 0, lit: 0 }));
    dress();
  }

  function tend() {
    tended = !tended;
    say(line(tended ? 'tended' : 'free'));
    dress();
  }

  const given = named(location.search);
  const apart: Saved['rounds'] = {};
  if (given) {
    part('named').hidden = false;
    part('named').querySelector('strong')!.textContent = given;
  }
  /** How many rounds today, by level. The page may stay open past midnight. A named round is the same for everyone, so it is counted apart. */
  const rounds = () => {
    if (given) return apart;
    if (saved.day !== today()) Object.assign(saved, { day: today(), rounds: {} });
    return saved.rounds;
  };
  const roundName = () => {
    const n = rounds()[level] ?? 0;
    const base = given || today();
    return n ? `${base} no. ${n + 1}` : base;
  };

  /* ── The clock ────────────────────────────────────────────────────────── */

  let p: Place = place({ left: 0, top: 0, width: 1, height: 1 }, 1, 1, 1, 1);
  let to = { x: 0, y: 0 };

  /** Moves everything that moves by dt seconds. Returns whether anything still does. */
  function animate(dt: number): boolean {
    const quick = reduce.matches;
    const deep = depths(s.tree);
    let busy = false;
    const ease = (from: number, till: number, rate = 11) => {
      if (quick || Math.abs(till - from) < 0.004) return till;
      busy = true;
      return from + (till - from) * (1 - Math.exp(-dt * rate));
    };
    // Where the pine tends itself its lowest branch comes and goes all the time, so there it does not shrink again.
    const need = Math.max(4, s.light + 1, ...deep);
    rows = ease(rows, tended ? Math.max(rows, need) : need, 7);
    light = ease(light, s.light, 4);
    for (const i of here) {
      const b = hung[i];
      // A bell on a cord: it overshoots a little, and settles.
      const far = deep[i] - b.depth;
      if (quick || (Math.abs(far) < 0.002 && Math.abs(b.speed) < 0.01)) [b.depth, b.speed] = [deep[i], 0];
      else {
        b.speed += (far * 170 - b.speed * 17) * dt;
        b.depth += b.speed * dt;
        busy = true;
      }
      const over = s.tree.up[i];
      const [tie, tieX] = over < 0 ? [0, i] : [hung[over].depth, over];
      if (b.up === -2) [b.tie, b.tieX] = [tie, tieX];
      b.up = over;
      b.tie = ease(b.tie, tie, 13);
      b.tieX = ease(b.tieX, tieX, 13);
      b.light = ease(b.light, deep[i] <= s.light ? 1 : 0);
      b.lit = Math.max(0, b.lit - dt * 1.3);
      busy ||= b.lit > 0;
    }
    calls = calls.filter((c) => (c.age += dt) < 0.9);
    rings = rings.filter((r) => (r.age += dt) < 0.9);
    const flying = puffs.length;
    puffs = puffs.filter((f) => (f.gone += dt / FLY) < 1);
    if (puffs.length < flying) hop = 1;
    snow = ease(snow, Math.max(0, s.snow - puffs.length), 9);
    hop = Math.max(0, hop - dt * 3);
    melt = quick ? 0 : Math.max(0, melt - dt * 1.8);
    lasts -= dt;
    busy ||= lasts > 0; // with reduced motion too, or it would never end
    // It sees a dark bell being called, perhaps before you do, and looks there. While the game is paused it rests.
    face.mood = ease(face.mood, paused ? MOOD.well : lasts > 0 ? felt : mode === 'end' ? MOOD.glad : here.some((i) => hung[i].need > 0.4) ? MOOD.oh : MOOD.well, 9);
    face.x = ease(face.x, gaze[0], 6);
    face.y = ease(face.y, gaze[1], 6);
    face.shut = paused || (!quick && (time % 3.7 < 0.12 || time % 8.3 < 0.12));
    if (held) {
      const was = Math.floor(shown);
      shown += dt / SLOW;
      const path = way(s.tree, s.drops[s.fallen].bell).slice(0, s.light);
      const now = Math.floor(shown);
      if (now > was && now <= path.length) sound.pass(path[now - 1]);
      if (shown > path.length + 2.6) shown = 0;
    }
    return busy || held || !!(calls.length + rings.length + puffs.length + hop + melt);
  }

  const flows = () => !paused && (live() || (mode === 'title' && !reduce.matches));

  function frame(now: number) {
    raf = 0;
    const dt = elapsed(now, before);
    before = now;
    if (!paused && !reduce.matches) time += dt;
    if (flows()) {
      const on = dt * (live() ? pace : 1);
      if (tended) tending(on);
      step(on);
    }
    const busy = animate(dt);
    paint();
    if (busy || flows() || !(paused || reduce.matches)) run();
  }

  /** Frames run only while something moves. */
  function run() {
    if (raf || document.hidden) return;
    if (!before || performance.now() - before > 100) before = performance.now();
    raf = requestAnimationFrame(frame);
  }

  function paint() {
    const [w, h] = [canvas.clientWidth, canvas.clientHeight];
    const box = stage.getBoundingClientRect();
    const man = spot.getBoundingClientRect();
    if (!w || !man.height) return;
    const dpr = Math.min(2, devicePixelRatio || 1);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, w, h);
    weather(ctx, w, h, time, palette, p, 0, 70);
    to = { x: man.left + man.width / 2, y: man.top + man.height * 0.6 };
    let floor = man.bottom - 12;
    gaze = [0, 0];
    if (mode !== 'end' && box.height > 40) {
      forest(w, box);
      floor = p.foot - 6;
    }
    snowman(ctx, man, snow, hop, melt, time, palette, face);
    // Flakes right in front of whoever looks, but never in front of a game.
    if (mode === 'title') weather(ctx, w, h, time, palette, p, 70, 80);
    for (const f of puffs) if (f.gone > 0) puff(ctx, f, to, f.gone, palette);
    ctx.globalAlpha = 1;
    const ground = `${Math.round(h - floor)}px`;
    if (root.style.getPropertyValue('--ground') !== ground) root.style.setProperty('--ground', ground);
  }

  function forest(w: number, box: DOMRect) {
    const n = hung.length;
    const { sees } = PLANS[s.level];
    const glee = Math.min(1, built(snow) / 4);
    // On the title it is a picture beside the words, and may be wider.
    p = mode === 'title' ? place(box, n, rows, light, sees, 104, 1.7) : place(box, n, rows, light, sees);
    const now = [canvas.width, canvas.height, w, box.top, box.left, box.height, rows, light, glee, n].join();
    if (now !== keptAs) {
      keptAs = now;
      kept.width = canvas.width; // and that wipes it
      kept.height = canvas.height;
      const on = kept.getContext('2d')!;
      on.setTransform(ctx.getTransform());
      pine(on, p, rows, n, light, palette, glee);
      lantern(on, p, palette, glee);
    }
    ctx.globalAlpha = 1;
    ctx.drawImage(kept, 0, 0, w, canvas.clientHeight);
    flicker(ctx, p, palette, time);
    if (xmas) christmas(ctx, p, rows, n, palette, time);

    const deep = depths(s.tree);
    const sway = (i: number, depth: number) => (reduce.matches ? 0 : Math.sin(time * 1.1 + i * 1.7) * Math.min(2.5, p.column * 0.03) * Math.sqrt(depth));
    const bright = hung.map(() => 0);
    // One thing at a time: the lesson shows only the flake it is about.
    const notes = coming(s).slice(0, teach < 3 ? 1 : undefined).map((d) => {
      // With reduced motion a flake comes down half a beat at a time, and does not glide.
      const away = d.beat - s.beat;
      return { ...d, away: reduce.matches ? Math.ceil(away * 2) / 2 : away };
    });
    hung.forEach((b) => (b.need = 0));
    for (const d of notes) {
      if (deep[d.bell] <= s.light) continue;
      const b = hung[d.bell];
      b.need = Math.max(b.need, Math.min(1, Math.max(0.12, 1 - d.away / 4)));
    }
    for (const c of calls) c.path.forEach((b, k) => c.age > k * 0.05 && (bright[b] = Math.max(bright[b], 1 - c.age / 0.9)));
    const path = held ? way(s.tree, s.drops[s.fallen].bell) : [];
    path.forEach((b, k) => k < s.light && (shown > k || reduce.matches) && (bright[b] = 1));
    for (const i of here) {
      const b = hung[i];
      b.x = p.x + i * p.column + sway(i, b.depth);
      b.y = down(p, b.depth);
      const over = s.tree.up[i];
      [b.hx, b.hy] = over < 0 ? [p.mid, p.crown] : [p.x + b.tieX * p.column + sway(over, hung[over].depth), down(p, b.tie) + p.r * 0.5];
      b.swing = reduce.matches ? 0 : b.lit * Math.sin(time * 13) * 0.26;
    }
    cords(ctx, s.tree, hung, here, p, palette, bright);
    for (const i of here) drawBell(ctx, hung[i], p, bellColour(palette, i, n), palette);
    // Here is the bell to tap, the very first time.
    if (teach === 2 && s.fallen === 1) {
      const b = hung[s.drops[1].bell];
      if (b.need) drawRing(ctx, b.x, b.y, p.r * (1.9 + (reduce.matches ? 0 : Math.sin(time * 5) * 0.25)), 1, palette.ink, 2.5);
    }
    if (notes.length) {
      const [{ bell, away }] = notes;
      const [dx, dy] = [p.x + bell * p.column - to.x, (deep[bell] > s.light ? hung[bell].y : p.crown - away * p.gap) - to.y];
      gaze = [dx, dy].map((d) => d / Math.hypot(dx, dy));
    }
    snowfall(ctx, notes.map((d) => ({ x: p.x + d.bell * p.column, away: d.away, color: bellColour(palette, d.bell, n), dark: deep[d.bell] > s.light })), p, palette, time);
    if (sees < 4 && mode !== 'title') clouds(ctx, w, p, sees, time, palette);
    for (const r of rings) drawRing(ctx, r.x, r.y, p.r + r.age * 60, 0.8 * (1 - r.age / 0.9), r.color);
    if (held) {
      // From the flake to the top bell, and on from bell to bell. In the dark it goes out.
      const points = [{ x: p.x + s.drops[s.fallen].bell * p.column, y: p.crown }, ...path.map((b) => hung[b])];
      const last = Math.min(path.length, s.light);
      const at = reduce.matches ? last : Math.min(shown, last + (path.length > s.light ? 0.6 : 0));
      const k = Math.min(Math.floor(at), points.length - 2);
      const e = at - k;
      const [a, b] = [points[k], points[k + 1]];
      spark(ctx, a.x + (b.x - a.x) * e, a.y + (b.y - a.y) * e, Math.max(4, p.r * 0.26), at > last ? 1 - (at - last) / 0.6 : 1, palette);
    }
    for (const c of calls) {
      const at = c.age / 0.05;
      if (reduce.matches || at >= c.path.length - 1) continue;
      const [a, b] = [hung[c.path[Math.floor(at)]], hung[c.path[Math.floor(at) + 1]]];
      spark(ctx, a.x + (b.x - a.x) * (at % 1), a.y + (b.y - a.y) * (at % 1), Math.max(3.5, p.r * 0.22), 1, palette);
    }
    ctx.globalAlpha = 1;
    // Puts each button over its bell.
    for (const i of here) {
      const at = `${Math.round(p.x + i * p.column - box.left)}px ${Math.round(down(p, deep[i]) - box.top)}px`;
      if (buttons[i].style.translate !== at) buttons[i].style.translate = at;
    }
    // As wide as two columns less a bell: the bells next to it are never on the same branch.
    const size = [Math.min(76, p.column * 2 - p.r * 1.6), Math.max(24, Math.min(76, p.row))].map(Math.round);
    if (bells.dataset.size !== size.join()) {
      bells.dataset.size = size.join();
      bells.style.setProperty('--w', `${size[0]}px`);
      bells.style.setProperty('--h', `${size[1]}px`);
    }
  }

  function resize() {
    const dpr = Math.min(2, devicePixelRatio || 1);
    const [cw, ch] = [Math.round(canvas.clientWidth * dpr), Math.round(canvas.clientHeight * dpr)];
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
    paint();
  }

  /* ── Hands ────────────────────────────────────────────────────────────── */

  let said = '';
  function hold() {
    paused = !paused;
    pauseButton.setAttribute('aria-label', paused ? 'Play' : 'Pause');
    pauseButton.toggleAttribute('data-stopped', paused);
    root.toggleAttribute('data-stopped', paused);
    sound.outside(!paused);
    if (!paused) card.hidePopover?.();
    if (live() && !held) {
      if (paused) said = hint.textContent!;
      say(paused ? line('paused') : said);
    }
    run();
  }
  function rush() {
    pace = 3 - pace;
    dress();
    tell(pace > 1 ? 'Double speed.' : 'Normal speed.');
  }
  function mute() {
    saved.mute = !saved.mute;
    sound.mute(saved.mute);
    sound.wake();
    dress();
    save();
  }
  function back() {
    drift('title');
    root.querySelector<HTMLButtonElement>(`[data-level="${level}"]`)?.focus({ preventScroll: true });
  }

  // A finger is wider than a bell on a small phone. So a tap goes to the nearest bell, not only to the one it
  // hits. A bell on the move counts both where it is and where it is going: quick hands aim at either.
  on(bells, 'click', (e: MouseEvent) => {
    const deep = depths(s.tree);
    const far = here.map((i) => Math.hypot(hung[i].x - e.clientX, Math.min(Math.abs(hung[i].y - e.clientY), Math.abs(down(p, deep[i]) - e.clientY))));
    const near = Math.min(...far);
    // Keys and screen readers press the button itself, and bring no place with them.
    const i = !e.detail ? buttons.indexOf(e.target as HTMLButtonElement) : near < Math.max(REACH, p.r * 1.5) || held ? here[far.indexOf(near)] : -1;
    if (i >= 0) pull(i);
  });
  const click = (name: string, fn: () => void) => on(part(name), 'click', fn);
  // Browsers allow sound only once someone has touched the page. From then on it is winter.
  on(root, 'click', sound.wake);
  for (const button of root.querySelectorAll<HTMLButtonElement>('[data-level]')) {
    on(button, 'click', () => {
      level = button.dataset.level as Level;
      begin(roundName());
    });
  }
  click('mute', mute);
  click('pause', hold);
  click('pace', rush);
  click('leave', back);
  click('go', go);
  click('retry', retry);
  click('restart', () => begin(round));
  click('free', () => drift('free'));
  click('end-free', () => drift('free'));
  click('tune', () => drift('free'));
  click('tend', tend);
  click('more', () => begin(roundName()));
  click('same', () => begin(round));
  click('levels', back);
  /** Time to read: the round waits as it was left, until the player goes on. */
  const wait = () => live() && !held && !paused && hold();
  on(card, 'toggle', (e: Event) => (e as ToggleEvent).newState === 'open' && wait());
  const tools = pauseButton.parentElement!;
  // The new tab may open behind this one, so don't count on the page being hidden.
  on(tools, 'click', (e: MouseEvent) => (e.target as Element).closest('a') && wait());

  // A click leaves the focus on the bell where it was, so that the keys go on working. (Safari never moves it to a button.)
  on(root, 'mousedown', (e: MouseEvent) => (e.target as Element).closest('a, button:not(.pc-bell)') && e.preventDefault());
  // The tools show their names on hover and on focus, until Escape.
  on(tools, 'mouseover', () => tools.removeAttribute('data-quiet'));
  /** The space bar was ours when it went down, so the button in focus must not be pressed when it comes up. */
  let spaced = false;
  on(document, 'keyup', (e: KeyboardEvent) => {
    if (e.key === ' ' && spaced) e.preventDefault();
  });
  on(document, 'keydown', (e: KeyboardEvent) => {
    tools.toggleAttribute('data-quiet', e.key === 'Escape');
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === ' ') {
      // Space plays and pauses. A button someone went to with the keyboard is still pressed by it. A bell or a link is not: it has Enter.
      spaced = !pauseButton.hidden && !document.activeElement?.matches('button:not(.pc-bell)');
      if (!spaced) return;
      e.preventDefault();
      if (!e.repeat) held ? go() : hold();
      return;
    }
    if (e.repeat) return;
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (key === 'p' && !pauseButton.hidden) return hold();
    if (key === 'm') return mute();
    if (!live()) return;
    if (key === 's' && saved.trick) return rush();
    const i = here.indexOf(buttons.indexOf(document.activeElement as HTMLButtonElement));
    const side = key === 'ArrowLeft' ? -1 : key === 'ArrowRight' ? 1 : 0;
    if (side) {
      e.preventDefault();
      settle(i < 0 ? s.tree.root : here[Math.max(0, Math.min(here.length - 1, i + side))]);
    } else if (key === 'ArrowUp' && i >= 0) {
      e.preventDefault();
      sound.wake();
      pull(here[i]);
    } else if (key >= '1' && Number(key) <= here.length) {
      // The bells by number, from the left: the quickest way there is.
      sound.wake();
      pull(here[Number(key) - 1]);
    }
  });

  on(document, 'visibilitychange', () => {
    sound.outside(!document.hidden && !paused);
    if (document.hidden) {
      cancelAnimationFrame(raf);
      raf = 0;
      // Nobody's snowman should melt behind another tab.
      if (mode === 'play' && !paused) hold();
    } else run();
  });
  on(root, 'scroll', run);
  on(window, 'resize', resize);
  on(matchMedia('(forced-colors: active)'), 'change', () => {
    palette = readPalette(canvas);
    keptAs = '';
    resize();
  });
  // Its own query: Chrome can skip the event on one that is read in every frame, as `reduce` is.
  on(matchMedia(reduce.media), 'change', () => show(mode));
  const watcher = new ResizeObserver(resize);
  watcher.observe(stage);

  drift('title');
  root.dataset.ready = '';

  return {
    destroy() {
      off.abort();
      watcher.disconnect();
      cancelAnimationFrame(raf);
      sound.close();
    },
  };
}
