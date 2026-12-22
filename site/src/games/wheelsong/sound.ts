/**
 * Wheelsong's sound. A wheel's turns are also a pitch: one that turns three times
 * as fast sounds three times as high, so the string of beads is a string's own
 * harmonics, and wheels that draw well together mostly sound well together. A
 * star rings when the light passes it: further out is higher.
 *
 * Synthesised, so there is nothing to download.
 */
import type { Level } from './skies.ts';

const SCALES: Record<Level | 'free', number[]> = {
  beginner: [0, 2, 4, 7, 9],
  advanced: [0, 2, 5, 7, 9],
  expert: [0, 3, 5, 7, 10],
  free: [0, 2, 4, 7, 9],
};
const ROOT = 110; // A2: one turn

export interface Sound {
  /** Browsers allow sound only after a touch or a key: call this from one. */
  wake(): void;
  mute(on: boolean): void;
  tune(to: Level | 'free'): void;
  /** A wheel's own note. */
  wheel(turns: number, delay?: number, length?: number): void;
  /** A star, `out` from the middle (0 to 1). */
  star(out: number, loud?: number, delay?: number): void;
  close(): void;
}

export function createSound(muted: boolean): Sound {
  let ctx: AudioContext | undefined;
  let out: GainNode | undefined;
  let all: GainNode | undefined; // after the echoes, so that mute is silent at once
  let scale = SCALES.beginner;

  function pluck(freq: number, gain: number, length: number, delay: number, bright: number) {
    if (!ctx || !out || muted || ctx.state !== 'running') return;
    const t = ctx.currentTime + delay;
    for (const [ratio, share, tail] of [[1, 1, 1], [2.003, bright, 0.6], [3.01, bright * 0.4, 0.3]]) {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq * ratio;
      env.gain.setValueAtTime(0, t);
      env.gain.linearRampToValueAtTime(gain * share, t + 0.008);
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
        try {
          ctx = new AudioContext();
        } catch {
          return; // no sound here: the game goes on without
        }
        all = ctx.createGain();
        all.gain.value = muted ? 0 : 1;
        all.connect(ctx.destination);
        out = ctx.createGain();
        out.gain.value = 0.55;
        const soften = ctx.createDynamicsCompressor();
        // Two quiet echoes, so that the sky sounds wide.
        out.connect(soften).connect(all);
        for (const [time, back] of [[0.29, 0.3], [0.43, 0.22]]) {
          const delay = ctx.createDelay(1);
          const again = ctx.createGain();
          delay.delayTime.value = time;
          again.gain.value = back;
          out.connect(delay).connect(again).connect(soften);
          again.connect(delay);
        }
      }
      if (ctx.state === 'suspended') void ctx.resume();
    },
    mute(on) {
      muted = on;
      if (all) all.gain.value = on ? 0 : 1;
    },
    tune(to) {
      scale = SCALES[to];
    },
    wheel(turns, delay = 0, length = 0.9) {
      if (turns) pluck(ROOT * Math.abs(turns), 0.16 / Math.sqrt(Math.abs(turns)), length, delay, 0.5);
    },
    star(far, loud = 1, delay = 0) {
      const degree = Math.round(Math.min(1, far) * 9);
      pluck(ROOT * 2 ** (2 + Math.floor(degree / 5) + scale[degree % 5] / 12), 0.1 * loud, 0.9, delay, 0.22);
    },
    close() {
      void ctx?.close();
      ctx = undefined;
    },
  };
}
