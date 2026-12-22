/**
 * The mathematics of Wheelsong: a light carried by turning wheels.
 *
 * Each wheel sits on the rim of the one before it. A wheel is two numbers: how
 * many times it turns while the light goes round once (negative turns the other
 * way), and its size. The place of the light is the sum of the wheels, so their
 * order never matters. Pure: no time, drawing or sound here.
 */
export interface Wheel {
  /** Whole turns in one loop. Positive is clockwise. */
  turns: number;
  size: number;
}

export interface Spot {
  x: number;
  y: number;
}

export const TAU = Math.PI * 2;
/** Points in a drawn loop. */
export const FINE = 840;

/** Where the light is, u (0 to 1) of the way round. Every wheel starts by pointing up. */
export function lightAt(wheels: Wheel[], u: number): Spot {
  let x = 0;
  let y = 0;
  for (const w of wheels) {
    x += w.size * Math.sin(w.turns * TAU * u);
    y -= w.size * Math.cos(w.turns * TAU * u);
  }
  return { x, y };
}

/** The whole loop as x, y pairs; the last point is where the light ends. */
export function trace(wheels: Wheel[], fine = FINE): Float32Array {
  const out = new Float32Array((fine + 1) * 2);
  for (let i = 0; i <= fine; i++) {
    const p = lightAt(wheels, i / fine);
    out[i * 2] = p.x;
    out[i * 2 + 1] = p.y;
  }
  return out;
}

export const divisor = (a: number, b: number): number => (b ? divisor(b, a % b) : Math.abs(a));
const shared = (list: number[]) => list.reduce(divisor, 0);

/**
 * How many times the flower repeats itself round the middle. This is the secret
 * of the game: it is the number of steps between the wheels' turns, in lowest terms.
 */
export function petals(wheels: Wheel[]): number {
  const turns = wheels.map((w) => w.turns);
  const all = shared(turns);
  return all ? shared(turns.map((t) => t - turns[0])) / all : 0;
}

/** As far as the light can reach from the middle. */
export const span = (wheels: Wheel[]): number => wheels.reduce((n, w) => n + w.size, 0);

/** The nearest the loop comes to a spot: how far away, and how far round (0 to 1). */
export function nearest(loop: Float32Array, spot: Spot): { far: number; u: number } {
  let far = Infinity;
  let u = 0;
  const last = loop.length / 2 - 1;
  for (let i = 0; i < last; i++) {
    const [ax, ay] = [loop[i * 2], loop[i * 2 + 1]];
    const [dx, dy] = [loop[i * 2 + 2] - ax, loop[i * 2 + 3] - ay];
    const long = dx * dx + dy * dy;
    const k = long ? Math.max(0, Math.min(1, ((spot.x - ax) * dx + (spot.y - ay) * dy) / long)) : 0;
    const d = Math.hypot(ax + dx * k - spot.x, ay + dy * k - spot.y);
    if (d < far) {
      far = d;
      u = (i + k) / last;
    }
  }
  return { far, u };
}
