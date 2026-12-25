/**
 * The Snow Chant: a small choir that hums with the winter, behind the bells in a round and at its fullest in free play.
 *
 * It is made of oscillators and filters: no recording, no sample, and no model of anybody's voice. The tune comes from what
 * the game is about. A search closes in on what it seeks, so every phrase goes three steps of the scale, back two, and one
 * on. Three phrases rise that way. The fourth is their mirror and comes to rest on the note the first begins with, so the
 * chant can go round for as long as the snow falls, and nobody hears where.
 */

/** Steps of the scale above the C below the bells' lowest, four notes to a phrase. */
export const TUNE = [
  [0, 3, 1, 2],
  [2, 5, 3, 4],
  [3, 6, 4, 5],
  [2, -1, 1, 0],
];
/** How long each note of a phrase lasts, in seconds. */
export const HOLD = [3.2, 4, 2.4, 6.4];
/** The low voices keep one note to a phrase. */
export const GROUND = [0, -2, -2, 0];
/** How many of the four parts sing in each phrase the first time round. */
const ENTER = [2, 3, 4, 3];
/** How full each phrase is. */
const SWELL = [0.7, 0.85, 1, 0.75];

/**
 * The parts, in the order they join: steps above the tune, how loud, how late, how open the mouth is at the fullest.
 * The first is the ground, and has its own notes.
 */
const PARTS = [
  [0, 0.75, 0, 0.25],
  [0, 1, 0.05, 0.7],
  [2, 0.55, 0.2, 0.6],
  [5, 0.34, 0.4, 1],
];
const SINGERS = 3;
/** On which note of a phrase each part takes its breath: never two at once, so that the sound never stops. */
const BREATH = [1, 3, 2, 0];

/** What makes a tone a voice: three resonances, with closed lips and with the mouth open to an “oh”. How narrow, how loud closed, how loud open. */
const VOWEL = [
  [250, 430, 1.6, 1, 1],
  [850, 800, 6, 0.1, 0.42],
  [2300, 2650, 9, 0.02, 0.09],
];

export const some = (least: number, more: number) => least + Math.random() * more;

export interface Chant {
  /** Has the choir sing note `n` at `time`, and says how long it lasts. */
  note(n: number, time: number): number;
  /** The snowman grows, and more voices join: 0 to 3. */
  grow(parts: number): void;
  /** In a round the bells lead. */
  behind(on: boolean): void;
  /** The scale has changed: what is held slides to its place on the new one, and what is planned goes to its own in time. */
  retune(): void;
  /** Lets it die away. */
  stop(): void;
}

/** The echo of the valley, kept, because the choir begins anew after every pause. */
let valleys: AudioBuffer | undefined;

function valley(ctx: BaseAudioContext): AudioBuffer {
  if (valleys?.sampleRate === ctx.sampleRate) return valleys;
  valleys = ctx.createBuffer(2, ctx.sampleRate * 3.4, ctx.sampleRate);
  for (const c of [0, 1]) {
    const data = valleys.getChannelData(c);
    let last = 0;
    for (let i = Math.floor(ctx.sampleRate * 0.03); i < data.length; i++) {
      const along = i / data.length;
      last += (some(-1, 2) - last) * (0.5 - 0.42 * along); // darker as it fades
      data[i] = last * (1 - along) * Math.exp(-5 * along);
    }
  }
  return valleys;
}

/** How loud the choir is in a round. */
const BEHIND = 0.7;

/** `pitch` gives the frequency of a step, on the scale that is played now. */
export function choir(ctx: BaseAudioContext, out: AudioNode, pitch: (step: number) => number, behind: boolean): Chant {
  const bus = ctx.createGain();
  const level = ctx.createGain();
  bus.connect(level).connect(out);
  bus.gain.value = 0.115;
  level.gain.value = behind ? BEHIND : 1;
  /** The valley around them: echoes too many to tell apart. */
  const around = ctx.createConvolver();
  around.buffer = valley(ctx);
  const wet = ctx.createGain();
  wet.gain.value = 0.8;
  around.connect(wet).connect(bus);

  /**
   * What no throat holds quite still: a slow wander of the pitch, of which each singer has another stretch. And breath, which
   * goes through the mouth with the voice.
   */
  const life = ctx.createBuffer(1, 8000 * 11, 8000);
  const wander = life.getChannelData(0);
  for (let i = 0, from = 0, to = 0; i < wander.length; i++) {
    if (!(i % 1000)) [from, to] = [to, i > wander.length - 1001 ? 0 : some(-1, 2)];
    wander[i] = from + (to - from) * (0.5 - 0.5 * Math.cos((Math.PI * (i % 1000)) / 1000));
  }
  const air = ctx.createBuffer(1, 8000 * 5, 8000);
  air.getChannelData(0).forEach((_, i, data) => (data[i] = some(-1, 2)));
  const running: AudioScheduledSourceNode[] = [];
  const loop = (buffer: AudioBuffer, loud: number, to: AudioNode | AudioParam) => {
    const [source, gain] = [ctx.createBufferSource(), ctx.createGain()];
    source.buffer = buffer;
    source.loop = true;
    source.playbackRate.value = some(0.9, 0.25);
    gain.gain.value = loud;
    source.connect(gain).connect(to as AudioNode);
    source.start(0, some(0, 5));
    running.push(source);
  };
  const parts = PARTS.map((_, k) => {
    const [mouth, breath] = [ctx.createGain(), ctx.createGain()];
    breath.gain.value = 0;
    breath.connect(bus);
    breath.connect(around);
    const vowel = VOWEL.map(([closed, , narrow, quiet]) => {
      const [band, loud] = [ctx.createBiquadFilter(), ctx.createGain()];
      band.type = 'bandpass';
      band.frequency.value = closed;
      band.Q.value = narrow;
      loud.gain.value = quiet;
      mouth.connect(band).connect(loud).connect(breath);
      return { band: band.frequency, loud: loud.gain };
    });
    // Nobody sings alone: each has a place, a vibrato and a pitch that are only nearly those of the others.
    const singers = Array.from({ length: SINGERS }, (_, i) => {
      const [voice, sway, depth, place] = [ctx.createOscillator(), ctx.createOscillator(), ctx.createGain(), ctx.createStereoPanner()];
      voice.type = 'sawtooth';
      voice.frequency.value = pitch(k ? PARTS[k][0] : 0);
      sway.frequency.value = some(4.4, 1.2);
      depth.gain.value = 0;
      place.pan.value = (i - 1) * 0.55 + (k - 1.5) * 0.12;
      sway.connect(depth).connect(voice.detune);
      voice.connect(place).connect(mouth);
      voice.start();
      sway.start();
      running.push(voice, sway);
      loop(life, 9, voice.detune);
      return { frequency: voice.frequency, detune: voice.detune, depth: depth.gain };
    });
    loop(air, 0.05, mouth);
    return { breath: breath.gain, vowel, singers, step: PARTS[k][0], held: PARTS[k][0], from: 0 };
  });

  let more = 0;
  let begun = false;
  return {
    note(n, time) {
      begun = true;
      const [phrase, at] = [Math.floor(n / 4) % 4, n % 4];
      const joined = ENTER[phrase] + (n > 15 ? 1 : 0) + (more > 1 ? 1 : 0);
      const full = SWELL[phrase] * [0.8, 1, 0.85, 0.95][at];
      parts.forEach((part, k) => {
        const { breath, vowel, singers } = part;
        const [above, loud, late, open] = PARTS[k];
        const start = time + late;
        const sings = k < joined;
        [part.held, part.step, part.from] = [part.step, k ? TUNE[phrase][at] + above : GROUND[phrase], start];
        if (k || !at) for (const { frequency, detune, depth } of singers) {
          // They slide from note to note, each a little earlier or later, and never land quite on it.
          frequency.setTargetAtTime(pitch(part.step), start + some(0, 0.12), some(0.07, 0.06));
          detune.setTargetAtTime(some(-7, 14), start, 0.4);
          // A held note begins straight. The vibrato comes once it has settled.
          depth.setTargetAtTime(2, start, 0.1);
          depth.setTargetAtTime(some(8, 8), start + 0.9, 0.5);
        }
        breath.setTargetAtTime(sings ? loud * full : 0, start, at ? 0.7 : 0.9);
        const mouth = open * full;
        VOWEL.forEach(([closed, wide, , quiet, clear], f) => {
          vowel[f].band.setTargetAtTime(closed + (wide - closed) * mouth, start, 0.6);
          vowel[f].loud.setTargetAtTime(quiet + (clear - quiet) * mouth, start, 0.6);
        });
        if (sings && at === BREATH[k]) breath.setTargetAtTime(loud * full * 0.25, time + HOLD[at] - 0.9, 0.3);
      });
      return HOLD[at];
    },
    grow(parts) {
      more = parts;
    },
    behind(on) {
      const to = on ? BEHIND : 1;
      if (begun) level.gain.setTargetAtTime(to, ctx.currentTime, 1.5);
      else level.gain.value = to;
    },
    retune() {
      const now = ctx.currentTime;
      for (const { singers, step, held, from } of parts) for (const { frequency } of singers) {
        frequency.cancelScheduledValues(now);
        if (now < from) frequency.setTargetAtTime(pitch(held), now, 0.12);
        frequency.setTargetAtTime(pitch(step), Math.max(now, from + some(0, 0.12)), 0.1);
      }
    },
    stop() {
      bus.gain.setTargetAtTime(0, ctx.currentTime, 0.3);
      for (const voice of running) voice.stop(ctx.currentTime + 2.5);
    },
  };
}
