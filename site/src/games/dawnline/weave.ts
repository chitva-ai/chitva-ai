/**
 * Dawnline's weave: the mathematics of the line. Pure functions, no DOM, no clock.
 *
 * Dots sit on a grid. Around every dot run four short arcs, its petals. Between
 * two neighbouring dots is a gap, and a gap is in one of two states:
 *
 *   apart   the line turns back, and each dot keeps its own line
 *   linked  the lines cross, so whatever travels around one dot carries on
 *           around the other, turning the other way (a figure of eight)
 *
 * That is all there is. Every petal belongs to exactly one closed line, and one
 * change to one gap can join two lines, split one, or only reroute it.
 * Two facts worth knowing, both checked in tests/dawnline.test.mjs:
 *
 *   - linking or parting a gap where two different lines meet always joins them;
 *   - a connected weave is one unbroken line exactly when its links, read as a
 *     graph, have an odd number of spanning trees.
 */

/** North, east, south, west: clockwise, so side + 1 is the next side clockwise. */
export type Side = 0 | 1 | 2 | 3;
export const DX = [0, 1, 0, -1] as const;
export const DY = [-1, 0, 1, 0] as const;

export interface Dot {
  x: number;
  y: number;
}

export interface Gap {
  /** The dot to the west or north, and its neighbour to the east or south. */
  a: number;
  b: number;
  /** The side of `a` that faces `b`: 1 (east) or 2 (south). */
  side: 1 | 2;
}

export interface Field {
  cols: number;
  rows: number;
  dots: Dot[];
  gaps: Gap[];
  /** gapAt[dot * 4 + side]: the gap on that side, or -1 at the edge of the field. */
  gapAt: Int16Array;
}

/** Where a light is: at the middle of `side` of `dot`, about to turn around it. */
export interface Head {
  dot: number;
  side: Side;
  /** 1 clockwise, -1 anticlockwise. */
  spin: 1 | -1;
}

/** A petal is a quarter turn around a dot: petal dot * 4 + c joins side c to side c + 1. */
export const petalOf = (h: Head): number => h.dot * 4 + (h.spin === 1 ? h.side : (h.side + 3) % 4);

/** Builds a field from rows of text: any character but a space or a full stop is a dot. */
export function fieldFrom(rows: string[]): Field {
  const cols = Math.max(...rows.map((r) => r.length));
  const dots: Dot[] = [];
  const at = new Map<string, number>();
  rows.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (ch === ' ' || ch === '.') return;
      at.set(`${x},${y}`, dots.length);
      dots.push({ x, y });
    }),
  );
  const gaps: Gap[] = [];
  const gapAt = new Int16Array(dots.length * 4).fill(-1);
  dots.forEach((d, a) => {
    for (const side of [1, 2] as const) {
      const b = at.get(`${d.x + DX[side]},${d.y + DY[side]}`);
      if (b === undefined) continue;
      gapAt[a * 4 + side] = gaps.length;
      gapAt[b * 4 + side + 2 - (side === 2 ? 4 : 0)] = gaps.length;
      gaps.push({ a, b, side });
    }
  });
  return { cols, rows: rows.length, dots, gaps, gapAt };
}

/** The head after it has travelled its current petal and met the next gap. */
export function advance(field: Field, linked: ArrayLike<boolean | number>, h: Head): Head {
  const side = ((h.side + h.spin + 4) % 4) as Side;
  const g = field.gapAt[h.dot * 4 + side];
  if (g < 0 || !linked[g]) return { dot: h.dot, side, spin: h.spin };
  const gap = field.gaps[g];
  return {
    dot: gap.a === h.dot ? gap.b : gap.a,
    side: ((side + 2) % 4) as Side,
    spin: h.spin === 1 ? -1 : 1,
  };
}

/** The heads a light passes through until its line closes, starting with `from`. */
export function follow(field: Field, linked: ArrayLike<boolean | number>, from: Head): Head[] {
  const path: Head[] = [];
  let h = from;
  do {
    path.push(h);
    h = advance(field, linked, h);
  } while (h.dot !== from.dot || h.side !== from.side || h.spin !== from.spin);
  return path;
}

export interface Lines {
  /** lineOf[petal]: which closed line the petal belongs to. */
  lineOf: Int16Array;
  count: number;
}

export function traceLines(field: Field, linked: ArrayLike<boolean | number>): Lines {
  const lineOf = new Int16Array(field.dots.length * 4).fill(-1);
  let count = 0;
  for (let p = 0; p < lineOf.length; p++) {
    if (lineOf[p] >= 0) continue;
    const start: Head = { dot: p >> 2, side: (p & 3) as Side, spin: 1 };
    for (const h of follow(field, linked, start)) lineOf[petalOf(h)] = count;
    count++;
  }
  return { lineOf, count };
}

/** The gaps that change together. `turn` 0 is no echo, 'mirror' left-right, 2 and 4 are turns. */
export type Echo = 'none' | 'mirror' | 'half' | 'quarter';

/** For each gap, every gap that changes with it (itself included, first). */
export function echoes(field: Field, echo: Echo): number[][] {
  const { cols, rows, dots, gaps } = field;
  const at = new Map(dots.map((d, i) => [`${d.x},${d.y}`, i]));
  const find = (p: Dot, q: Dot): number => {
    const a = at.get(`${p.x},${p.y}`);
    const b = at.get(`${q.x},${q.y}`);
    if (a === undefined || b === undefined) return -1;
    return gaps.findIndex((g) => (g.a === a && g.b === b) || (g.a === b && g.b === a));
  };
  const maps: ((d: Dot) => Dot)[] = {
    none: [],
    mirror: [(d: Dot) => ({ x: cols - 1 - d.x, y: d.y })],
    half: [(d: Dot) => ({ x: cols - 1 - d.x, y: rows - 1 - d.y })],
    quarter: [
      (d: Dot) => ({ x: cols - 1 - d.y, y: d.x }),
      (d: Dot) => ({ x: cols - 1 - d.x, y: rows - 1 - d.y }),
      (d: Dot) => ({ x: d.y, y: rows - 1 - d.x }),
    ],
  }[echo];
  return gaps.map((g, i) => {
    const group = [i];
    for (const map of maps) {
      const j = find(map(dots[g.a]), map(dots[g.b]));
      if (j >= 0 && !group.includes(j)) group.push(j);
    }
    return group;
  });
}
