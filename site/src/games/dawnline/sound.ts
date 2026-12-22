/**
 * Dawnline's sound: the pattern plays itself. A dot's place decides its note, so
 * the line a player weaves is also the tune they hear. A petal lit for the first
 * time rings; one travelled again is only a tap, so a wasted stretch goes quiet.
 *
 * Synthesised, so there is nothing to download. Every scale has five notes and
 * no semitones, so any path through the dots sounds right.
 */
import type { Dot } from './weave.ts';
import type { Level } from './night.ts';

const SCALES: Record<Level, number[]> = {
  beginner: [0, 2, 4, 7, 9],
  advanced: [0, 2, 5, 7, 9],
  expert: [0, 3, 5, 7, 10],
};
const ROOT = 174.6; // F3

export interface Sound {
  /** Browsers allow sound only after a touch or a key: call this from one. */
  wake(): void;
  mute(on: boolean): void;
  level(level: Level): void;
  petal(dot: Dot, rows: number, fresh: boolean, voice: number): void;
  bloom(dot: Dot, rows: number): void;
  /** A touch rises when it put more dark petals on the way ahead, and falls when it lost some. */
  touch(gained: number): void;
  /** The finished line, played back quickly. */
  reprise(dots: Dot[], rows: number): void;
  fade(): void;
  close(): void;
}

export function createSound(muted: boolean): Sound {
  let ctx: AudioContext | undefined;
  let out: GainNode | undefined;
  let scale = SCALES.beginner;

  const hertz = (dot: Dot, rows: number, octave = 0) => {
    const degree = (rows - 1 - dot.y) * 2 + dot.x;
    return ROOT * 2 ** (octave + Math.floor(degree / 5) + scale[degree % 5] / 12);
  };

  /** A plucked note: a triangle with a bright, shorter overtone. */
  function pluck(freq: number, gain: number, length: number, delay = 0) {
    if (!ctx || !out || muted || ctx.state !== 'running') return;
    const t = ctx.currentTime + delay;
    for (const [ratio, share, type, tail] of [[1, 1, 'triangle', 1], [2.005, 0.35, 'sine', 0.5]] as const) {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq * ratio;
      env.gain.setValueAtTime(0, t);
      env.gain.linearRampToValueAtTime(gain * share, t + 0.006);
      env.gain.exponentialRampToValueAtTime(0.0001, t + length * tail);
      osc.connect(env).connect(out);
      osc.start(t);
      osc.stop(t + length * tail + 0.02);
    }
  }

  return {
    wake() {
      if (!ctx) {
        if (typeof AudioContext === 'undefined') return;
        ctx = new AudioContext();
        out = ctx.createGain();
        out.gain.value = 0.5;
        const soften = ctx.createDynamicsCompressor();
        // One quiet echo gives the courtyard some air.
        const delay = ctx.createDelay(1);
        const back = ctx.createGain();
        delay.delayTime.value = 0.31;
        back.gain.value = 0.24;
        out.connect(soften).connect(ctx.destination);
        out.connect(delay).connect(back).connect(soften);
        back.connect(delay);
      }
      if (ctx.state === 'suspended') void ctx.resume();
    },
    mute(on) {
      muted = on;
    },
    level(level) {
      scale = SCALES[level];
    },
    petal(dot, rows, fresh, voice) {
      if (fresh) pluck(hertz(dot, rows, voice ? 1 : 0), voice ? 0.12 : 0.2, 0.7);
      else pluck(hertz(dot, rows, -1), 0.045, 0.12);
    },
    bloom(dot, rows) {
      pluck(hertz(dot, rows, 1), 0.1, 1.1, 0.03);
      pluck(hertz(dot, rows, 1) * 1.5, 0.05, 1.3, 0.09);
    },
    touch(gained) {
      const notes = gained > 0 ? [3, 4] : gained < 0 ? [2, 0] : [3];
      notes.forEach((n, i) => pluck(ROOT * 2 ** (2 + scale[n] / 12), 0.06, 0.16, i * 0.07));
    },
    reprise(dots, rows) {
      dots.forEach((dot, i) => pluck(hertz(dot, rows, 1), 0.09, 0.6, 0.12 + i * 0.055));
    },
    fade() {
      [4, 2, 1, 0].forEach((n, i) => pluck((ROOT * 2 ** (scale[n] / 12)), 0.12, 1.2, i * 0.22));
    },
    close() {
      void ctx?.close();
      ctx = undefined;
    },
  };
}
