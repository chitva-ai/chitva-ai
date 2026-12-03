/**
 * Keyboard model for the command palette (pure, DOM-free, unit-tested).
 *
 * Focus positions: -1 is the search input, 0..count-1 are the visible results
 * (nodes first, then quick actions). Arrow keys cycle through all positions.
 */

export type PaletteMode = 'all' | 'actions';

/**
 * A leading ">" switches to actions-only search, as in VS Code's command
 * palette. Returns the mode and the search text without the prefix.
 */
export function parsePaletteQuery(raw: string): { mode: PaletteMode; text: string } {
  const trimmed = raw.trimStart();
  if (trimmed.startsWith('>')) return { mode: 'actions', text: trimmed.slice(1).trim() };
  return { mode: 'all', text: raw.trim() };
}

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

/**
 * Quick-action number for a key press, or null.
 *   ⌘1–9 / Ctrl+1–9  anywhere in the palette, even mid-query (Raycast-style)
 *   bare 1–9          from a focused result, or from an empty search box
 *                     (otherwise digits are typed into the query)
 */
export function actionShortcut(
  e: KeyLike & { shiftKey?: boolean },
  context: { inSearch: boolean; query: string }
): number | null {
  if (e.altKey || e.shiftKey || !/^[1-9]$/.test(e.key)) return null;
  const digit = Number(e.key);
  if (e.metaKey || e.ctrlKey) return digit;
  return !context.inSearch || context.query === '' ? digit : null;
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
