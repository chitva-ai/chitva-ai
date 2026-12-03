/**
 * Keyboard model for the command palette (pure, DOM-free, unit-tested).
 *
 * Focus positions: -1 is the search input, 0..count-1 are the visible results
 * (nodes first, then quick actions). Arrow keys cycle through all positions.
 */

/** Every whitespace-separated query term must appear somewhere in the text. */
export function matchesQuery(text: string, query: string): boolean {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return true;
  const haystack = text.toLowerCase();
  return terms.every((t) => haystack.includes(t));
}

export interface SearchableAction {
  label: string;
  keywords: string;
}

export function filterActions<T extends SearchableAction>(actions: readonly T[], query: string): T[] {
  return actions.filter((a) => matchesQuery(`${a.label} ${a.keywords}`, query));
}

/** Next focus position, cycling input → results → input. */
export function moveFocus(current: number, delta: number, count: number): number {
  const slots = count + 1;
  return ((((current + 1 + delta) % slots) + slots) % slots) - 1;
}

interface KeyLike {
  key: string;
  metaKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
}

/** 1–9 when a bare digit key was pressed, otherwise null. */
export function shortcutDigit(e: KeyLike): number | null {
  if (e.metaKey || e.ctrlKey || e.altKey) return null;
  return /^[1-9]$/.test(e.key) ? Number(e.key) : null;
}

/** A single printable character typed without command modifiers. */
export function isPrintableKey(e: KeyLike): boolean {
  return e.key.length === 1 && e.key !== ' ' && !e.metaKey && !e.ctrlKey && !e.altKey;
}

/** True when keystrokes belong to a text field, so global shortcuts must not fire. */
export function isTypingTarget(target: unknown): boolean {
  if (!target || typeof target !== 'object') return false;
  const el = target as { tagName?: string; isContentEditable?: boolean };
  return (
    el.isContentEditable === true ||
    el.tagName === 'INPUT' ||
    el.tagName === 'TEXTAREA' ||
    el.tagName === 'SELECT'
  );
}
