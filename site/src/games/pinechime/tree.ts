/**
 * Pinechime's tree: the mathematics behind the needles. Pure functions, no DOM, no clock.
 *
 * Bells hang in columns, from the lowest note on the left to the highest on the
 * right. Every bell hangs from another, except the top one, and every bell keeps
 * one promise: whatever hangs on its left is lower, whatever hangs on its right is
 * higher. So a call that starts at the top bell never has to look around. At each
 * bell it knows which way to go.
 *
 * There is one move. To lift a bell is to let it change places with the bell it
 * hangs from. Bells only ever go up and down: no lift can change the order from
 * left to right, or break the promise. (Computer science calls this a binary search
 * tree, and the lift a rotation. tests/pinechime.test.mjs checks what is said here.)
 */

export interface Tree {
  /** The bell at the top, or -1 on an empty pine. */
  root: number;
  /** up[bell]: the bell it hangs from, or -1. left and right: the bells that hang from it, or -1. */
  up: Int8Array;
  left: Int8Array;
  right: Int8Array;
}

const NONE = -1;
/** In place of the bell it hangs from: this one is not on the pine yet. */
export const AWAY = -2;

/** Hangs each bell from the one given, -1 for the top bell. */
export function hang(up: ArrayLike<number>): Tree {
  const t: Tree = {
    root: NONE,
    up: Int8Array.from(up),
    left: new Int8Array(up.length).fill(NONE),
    right: new Int8Array(up.length).fill(NONE),
  };
  t.up.forEach((p, bell) => {
    if (p === NONE) t.root = bell;
    else if (p !== AWAY) (bell < p ? t.left : t.right)[p] = bell;
  });
  return t;
}

export const copy = (t: Tree): Tree => ({ root: t.root, up: t.up.slice(), left: t.left.slice(), right: t.right.slice() });

/** Hangs a new bell: from the top one down, lower notes to the left and higher ones to the right, until there is a free place. */
export function insert(t: Tree, bell: number) {
  let [at, p] = [t.root, NONE];
  while (at !== NONE) [p, at] = [at, (bell < at ? t.left : t.right)[at]];
  t.up[bell] = p;
  if (p === NONE) t.root = bell;
  else (bell < p ? t.left : t.right)[p] = bell;
}

/** Lifts a bell one step, in place. The top bell has nowhere to go: false. */
export function lift(t: Tree, bell: number): boolean {
  const p = t.up[bell];
  if (p < 0) return false;
  const over = t.up[p];
  const [mine, other] = bell < p ? [t.left, t.right] : [t.right, t.left];
  // What hung between the two bells stays between them, now on the other one.
  const between = other[bell];
  mine[p] = between;
  if (between !== NONE) t.up[between] = p;
  other[bell] = p;
  t.up[p] = bell;
  t.up[bell] = over;
  if (over === NONE) t.root = bell;
  else (bell < over ? t.left : t.right)[over] = bell;
  return true;
}

/** The bells a call passes on its way down, the one it is for last. */
export function way(t: Tree, bell: number): number[] {
  const path = [t.root];
  for (let at = t.root; at !== bell; path.push(at)) at = bell < at ? t.left[at] : t.right[at];
  return path;
}

/** How deep each bell hangs. The top bell is 1 deep, and a bell that is not on the pine is 0. */
export function depths(t: Tree): Int8Array {
  const deep = new Int8Array(t.up.length);
  const walk = (bell: number, d: number) => {
    if (bell === NONE) return;
    deep[bell] = d;
    walk(t.left[bell], d + 1);
    walk(t.right[bell], d + 1);
  };
  walk(t.root, 1);
  return deep;
}

/**
 * The next lift that brings a bell to the top the way a splay tree does (Sleator
 * and Tarjan, 1985): when a bell and the one it hangs from lean the same way, the
 * upper one goes first. It keeps the whole tree shallow without ever looking ahead.
 */
export function splayStep(t: Tree, bell: number): number {
  const p = t.up[bell];
  if (p < 0) return NONE;
  const over = t.up[p];
  return over !== NONE && bell < p === p < over ? p : bell;
}
