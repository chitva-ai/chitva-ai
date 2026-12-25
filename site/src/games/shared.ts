/**
 * Small things every game needs, so that a new one does not write them again.
 * (Dawnline and Wheelsong came before this file and have their own copies.)
 */

/** The name a round was given in the page's address. Links once said `night` for `round`; both work. */
export function named(search: string): string | undefined {
  const address = new URLSearchParams(search);
  return (address.get('round') || address.get('night'))?.slice(0, 40);
}

/** Numbers from 0 to 1 that are always the same for the same name (mulberry32 over an FNV-1a hash). */
export function seeded(name: string): () => number {
  let s = 2166136261;
  for (const ch of name) s = Math.imul(s ^ ch.codePointAt(0)!, 16777619);
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Today where the player is, such as 2026-12-24. */
export function today(): string {
  const d = new Date();
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
}
