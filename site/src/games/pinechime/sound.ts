/**
 * Pinechime's sound: small bronze bells, and a band that joins as the snowman grows. Every
 * bell has its own note, low on the left and high on the right. The belly brings a bass, the
 * arms a sleigh's jingle, the scarf an echo an octave up. A silent note muffles everything
 * for a moment, as snow does.
 *
 * Around them is a winter's day: a breeze that comes and goes, the tick of falling snow, and
 * now and then a bird far off. A small choir hums with it: see chant.ts. They stay well below
 * the bells, and are switched off, not only turned down, whenever nobody listens.
 *
 * Synthesised, so there is nothing to download.
 */
import { choir, some, type Chant } from './chant.ts';
import type { Air } from './song.ts';

/** The title screen is silent, so it has no scale of its own. */
type Tune = Exclude<Air, 'title'>;

/** Five notes to the octave, so that whatever rings together sounds well together. */
const SCALES: Record<Tune, number[]> = {
  beginner: [0, 2, 4, 7, 9],
  advanced: [0, 2, 4, 7, 11],
  expert: [0, 3, 5, 8, 10],
  free: [0, 2, 4, 7, 9],
};
const ROOT = 261.63; // C4
const OPEN = 5200;

/**
 * What the winter is made of: noise, each kind with its own loudness, at its own speed so that the loops never line up, and
 * through a filter at its own pitch and width. Raised to a high power, noise is nearly all silence, and what is left are
 * single flakes of snow.
 */
const WINTER = [
  [1, 1, 1, 260, 0.4], // the breeze
  [1, 1, 0.83, 620, 3], // what it whistles through the branches
  [2401, 0.25, 0.91, 3000, 1.5], // the snow
];
/** Birds: how many notes, how far apart, how long, from where each slides, how softly it begins. */
const BIRDS = [
  [2, 0.42, 0.62, 1.02, 0.16], // two long notes, the second lower, as a chickadee sings in winter
  [4, 0.15, 0.14, 1.25, 0.02], // chirps
  [7, 0.09, 0.11, 0.86, 0.02], // a quick trill
];

export interface Sound {
  /** Browsers allow sound only after a touch or a key: call this from one. */
  wake(): void;
  mute(on: boolean): void;
  tune(to: Tune): void;
  bell(bell: number, delay?: number): void;
  /** A call passes a bell on its way. */
  pass(bell: number): void;
  /** A bell rises a branch. */
  lift(bell: number): void;
  /** Half a beat of the band: `half` counts them, `seconds` is how long one is. */
  band(half: number, seconds: number): void;
  /** How many of the band play: 0 to 3. */
  parts(n: number): void;
  miss(): void;
  /** Is anyone there to listen? The winter waits while the game is paused, or behind another tab. */
  outside(on: boolean): void;
  /** In a round the bells lead, and the choir stays behind them. */
  behind(on: boolean): void;
  close(): void;
}

export function createSound(muted: boolean): Sound {
  let ctx: AudioContext | undefined;
  let air: BiquadFilterNode | undefined;
  let all: GainNode | undefined; // after the echoes, so that mute is silent at once
  let outdoors: GainNode | undefined; // the whole winter, also what still fades, so that mute can end it for good
  let hiss: AudioBuffer | undefined;
  let scale = SCALES.beginner;
  let playing = 0;
  let listening = true;
  let noises: AudioBuffer[] | undefined;
  let chant: Chant | undefined;
  let quiet = false;
  let turn = 0; // the note the choir has come to
  /** Ends the winter. Undefined while there is none. */
  let still: (() => void) | undefined;

  const pitch = (bell: number) => ROOT * 2 ** (Math.floor(bell / 5) + scale[bell % 5] / 12);
  const awake = () => ctx && !muted && ctx.state === 'running';

  function tone(freq: number, loud: number, length: number, delay = 0, rise = 0.004, type: OscillatorType = 'sine', from = 1, to: AudioNode | undefined = air) {
    if (!ctx || !to || !awake()) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq * from, t);
    osc.frequency.exponentialRampToValueAtTime(freq, t + 0.09);
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(loud, t + rise);
    env.gain.exponentialRampToValueAtTime(0.0001, t + length);
    osc.connect(env).connect(to);
    osc.start(t);
    osc.stop(t + length + 0.02);
  }

  /** A place between left, -1, and right, 1. */
  function side(x: number, to: AudioNode | undefined = air) {
    if (!ctx || !to) return;
    const place = ctx.createStereoPanner();
    place.pan.value = x;
    place.connect(to);
    return place;
  }

  /** A bell's own overtones: the third a little flat of a string's, the high ones gone first. It sounds from where it hangs. */
  function strike(bell: number, loud: number, length: number, delay = 0, higher = 1) {
    const place = side((bell - 4) / 14);
    for (const [ratio, share, tail] of [[1, 1, 1], [2.4, 0.3, 0.55], [3.01, 0.16, 0.4], [5.4, 0.08, 0.16]]) tone(pitch(bell) * higher * ratio, 0.28 * loud * share, length * tail, delay, 0.004, 'sine', 1, place);
  }

  /** Two channels of noise. `shape` has the last word on each sample, and knows how far along it is, from 0 to 1. */
  function rustle(here: AudioContext, seconds: number, rate: number, shape: (noise: number, along: number) => number) {
    const buffer = here.createBuffer(2, seconds * rate, rate);
    for (const c of [0, 1]) buffer.getChannelData(c).forEach((_, i, data) => (data[i] = shape(some(-1, 2), i / data.length)));
    return buffer;
  }

  function jingle(loud: number) {
    if (!ctx || !air || !awake()) return;
    const noise = ctx.createBufferSource();
    const env = ctx.createGain();
    noise.buffer = hiss ??= rustle(ctx, 0.07, ctx.sampleRate, (n, along) => n * (1 - along) ** 3);
    env.gain.value = loud * 0.6;
    noise.connect(env).connect(air);
    noise.start();
    tone(3520, loud * 0.12, 0.09);
    tone(4699, loud * 0.1, 0.07);
  }

  /** Somewhere among the trees, near or far, on notes of the same scale as the bells. It sings now: a call kept for later would come after a pause. */
  function bird() {
    const [notes, apart, length, from, rise] = BIRDS[Math.floor(some(0, 3))];
    const [high, near, haste, place] = [Math.floor(some(15, 5)), some(0.007, 0.012), some(0.9, 0.25), side(some(-0.9, 1.8))];
    for (let i = 0; i < notes; i++) tone(pitch(high - (i % 2)), near * (1 - i / notes / 2), length, i * apart * haste, rise, 'sine', from, place);
  }

  /** Begins the winter or ends it, as things are now. */
  function winter() {
    const on = listening && !muted;
    if (!ctx || !all || on === !!still) return;
    if (!on) {
      still?.();
      still = undefined;
      return;
    }
    const here = ctx;
    const bed = here.createGain();
    if (!outdoors) (outdoors = here.createGain()).connect(all);
    bed.connect(outdoors);
    const place = side(0, bed)!;
    const force = here.createGain();
    force.gain.value = 0;
    force.connect(place);
    /** Closed in calm air and open in a gust, so that the wind is never a hiss. */
    const wind = here.createBiquadFilter();
    wind.connect(force);
    noises ??= WINTER.map(([power, loud]) => rustle(here, 8, 8000, (n) => loud * n ** power));
    const sources = WINTER.map(([, , speed, centre, narrow], i) => {
      const [source, band] = [here.createBufferSource(), here.createBiquadFilter()];
      source.buffer = noises![i];
      source.loop = true;
      source.playbackRate.value = speed;
      band.type = 'bandpass';
      band.frequency.value = centre;
      band.Q.value = narrow;
      source.connect(band).connect(i > 1 ? bed : wind);
      source.start();
      return source;
    });
    let later = 0;
    /** The wind is always on its way from one strength to the next, and calm more often than not. */
    const blow = (seconds: number) => {
      const strong = Math.random() ** 2;
      for (const [what, to] of [[force.gain, 0.02 + strong * 0.055], [wind.frequency, 240 + strong * 800], [place.pan, some(-0.7, 1.4)]] as const) what.linearRampToValueAtTime(to, here.currentTime + seconds);
      if (later && Math.random() < 0.6) bird();
      later = window.setTimeout(blow, seconds * 1000, some(4, 5));
    };
    blow(3);
    let voices: Chant | undefined;
    let breath = 0;
    still = () => {
      clearTimeout(later);
      clearTimeout(breath);
      voices?.stop();
      bed.gain.setTargetAtTime(0, here.currentTime, 0.3);
      for (const source of sources) source.stop(here.currentTime + 2);
    };
    try {
      voices = chant = choir(here, outdoors, (step) => pitch(step + 10) / 8, quiet);
    } catch {
      return; // no choir here: the wind goes on without
    }
    voices.grow(playing);
    turn -= turn % 4; // after a pause, the phrase begins again
    let next = here.currentTime + 1;
    // Each note is planned shortly before it sounds. By the first one the game has said what is played.
    const wait = () => (breath = window.setTimeout(sing, (next - here.currentTime - 0.3) * 1000));
    const sing = () => {
      next = Math.max(next, here.currentTime); // a busy page may be late
      next += voices!.note(turn++, next);
      wait();
    };
    wait();
  }

  function cut() {
    outdoors?.disconnect();
    outdoors = undefined;
  }

  return {
    wake() {
      if (muted) return;
      if (!ctx) {
        if (typeof AudioContext === 'undefined') return;
        try {
          ctx = new AudioContext();
        } catch {
          return; // no sound here: the game goes on without
        }
        all = ctx.createGain();
        all.gain.value = muted ? 0 : 1;
        all.connect(ctx.destination);
        const soften = ctx.createDynamicsCompressor();
        soften.connect(all);
        air = ctx.createBiquadFilter();
        air.frequency.value = OPEN;
        air.connect(soften);
        for (const [time, back] of [[0.23, 0.2], [0.37, 0.16]]) {
          const delay = ctx.createDelay(1);
          const again = ctx.createGain();
          delay.delayTime.value = time;
          again.gain.value = back;
          air.connect(delay).connect(again).connect(soften);
          again.connect(delay);
        }
      }
      if (ctx.state === 'running') winter();
      else void ctx.resume().then(winter);
    },
    mute(on) {
      muted = on;
      if (all) all.gain.value = on ? 0 : 1;
      winter();
      if (on) cut();
    },
    tune(to) {
      scale = SCALES[to];
      chant?.retune();
    },
    bell(bell, delay = 0) {
      strike(bell, 1, 1.9, delay);
      if (playing > 2) strike(bell, 0.2, 0.9, delay + 0.12, 2);
    },
    pass: (bell) => strike(bell, 0.16, 0.5),
    lift: (bell) => tone(pitch(bell), 0.05, 0.25, 0, 0.01, 'triangle', 0.7),
    band(half, seconds) {
      const at = half % 16;
      // A drone on the first and fifth notes of the scale, breathing once every four beats.
      if (at % 8 === 0) for (const [f, loud] of [[0.5, 0.05], [scale.includes(7) ? 0.7492 : 0.6674, 0.035]]) tone(ROOT * f, loud, seconds * 9, 0, seconds * 2, 'triangle');
      if (playing > 0 && [0, 3, 6, 8, 11, 14].includes(at)) tone((ROOT / 4) * (at === 6 || at === 14 ? 1.5 : 1), 0.17, seconds * 1.8, 0, 0.012, 'triangle', 1.3);
      if (playing > 1) jingle(at % 2 ? 0.06 : at % 4 ? 0.04 : 0.02);
    },
    parts(n) {
      playing = n;
      chant?.grow(n);
    },
    miss() {
      if (!ctx || !air) return;
      const t = ctx.currentTime;
      air.frequency.cancelScheduledValues(t);
      air.frequency.setValueAtTime(420, t);
      air.frequency.exponentialRampToValueAtTime(OPEN, t + 1.3);
      tone(ROOT / 4, 0.3, 0.5, 0, 0.005, 'sine', 1.6);
    },
    outside(on) {
      listening = on;
      winter();
    },
    behind(on) {
      quiet = on;
      chant?.behind(on);
    },
    close() {
      this.outside(false);
      cut();
      void ctx?.close();
      ctx = undefined;
    },
  };
}
