/**
 * Pinechime's sound: small bronze bells, and a band that joins as the snowman grows. Every
 * bell has its own note, low on the left and high on the right. The belly brings a bass, the
 * arms a sleigh's jingle, the scarf an echo an octave up. A silent note muffles everything
 * for a moment, as snow does.
 *
 * Synthesised, so there is nothing to download.
 */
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
  close(): void;
}

export function createSound(muted: boolean): Sound {
  let ctx: AudioContext | undefined;
  let air: BiquadFilterNode | undefined;
  let all: GainNode | undefined; // after the echoes, so that mute is silent at once
  let hiss: AudioBuffer | undefined;
  let scale = SCALES.beginner;
  let playing = 0;

  const pitch = (bell: number) => ROOT * 2 ** (Math.floor(bell / 5) + scale[bell % 5] / 12);
  const awake = () => ctx && !muted && ctx.state === 'running';

  function tone(freq: number, loud: number, length: number, delay = 0, rise = 0.004, type: OscillatorType = 'sine', from = 1) {
    if (!ctx || !air || !awake()) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq * from, t);
    osc.frequency.exponentialRampToValueAtTime(freq, t + 0.09);
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(loud, t + rise);
    env.gain.exponentialRampToValueAtTime(0.0001, t + length);
    osc.connect(env).connect(air);
    osc.start(t);
    osc.stop(t + length + 0.02);
  }

  /** A bell's own overtones: the third a little flat of a string's, the high ones gone first. */
  function strike(freq: number, loud: number, length: number, delay = 0) {
    for (const [ratio, share, tail] of [[1, 1, 1], [2.4, 0.3, 0.55], [3.01, 0.16, 0.4], [5.4, 0.08, 0.16]]) tone(freq * ratio, 0.2 * loud * share, length * tail, delay);
  }

  function jingle(loud: number) {
    if (!ctx || !air || !awake()) return;
    if (!hiss) {
      hiss = ctx.createBuffer(1, ctx.sampleRate * 0.07, ctx.sampleRate);
      const data = hiss.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3;
    }
    const noise = ctx.createBufferSource();
    const env = ctx.createGain();
    noise.buffer = hiss;
    env.gain.value = loud * 0.6;
    noise.connect(env).connect(air);
    noise.start();
    tone(3520, loud * 0.12, 0.09);
    tone(4699, loud * 0.1, 0.07);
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
      if (ctx.state === 'suspended') void ctx.resume();
    },
    mute(on) {
      muted = on;
      if (all) all.gain.value = on ? 0 : 1;
    },
    tune(to) {
      scale = SCALES[to];
    },
    bell(bell, delay = 0) {
      strike(pitch(bell), 1, 1.9, delay);
      if (playing > 2) strike(pitch(bell) * 2, 0.2, 0.9, delay + 0.12);
    },
    pass: (bell) => strike(pitch(bell), 0.16, 0.5),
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
    },
    miss() {
      if (!ctx || !air) return;
      const t = ctx.currentTime;
      air.frequency.cancelScheduledValues(t);
      air.frequency.setValueAtTime(420, t);
      air.frequency.exponentialRampToValueAtTime(OPEN, t + 1.3);
      tone(ROOT / 4, 0.3, 0.5, 0, 0.005, 'sine', 1.6);
    },
    close() {
      void ctx?.close();
      ctx = undefined;
    },
  };
}
