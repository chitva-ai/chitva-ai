/**
 * Single source of truth for keyboard shortcuts shown to people: the ⌘/ help
 * dialog and the command palette both read from here (pure, unit-tested).
 *
 * Chord syntax: "Mod+K" (⌘ on Apple, Ctrl elsewhere), "Shift+Mod+Z", "Enter",
 * "Esc", "/". A space separates keys shown side by side ("↑ ↓").
 */
import { isApplePlatform } from './keyboard';
import { matchesQuery } from './commandPalette';

export type QuickActionId =
  | 'add-concept'
  | 'insights'
  | 'fit'
  | 'theme-light'
  | 'theme-dark'
  | 'theme-system'
  | 'export'
  | 'shortcuts'
  | 'stage';

export interface QuickActionSpec {
  id: QuickActionId;
  /** Stable 1–9 number, so muscle memory survives filtering. */
  shortcut: number;
  label: string;
  keywords: string;
}

export const QUICK_ACTIONS: readonly QuickActionSpec[] = [
  { id: 'add-concept', shortcut: 1, label: 'Add new Concept node', keywords: 'create new concept node idea' },
  { id: 'insights', shortcut: 2, label: 'Surface cross-graph insights with Gemini', keywords: 'ai insights gemini synthesize connections' },
  { id: 'fit', shortcut: 3, label: 'Fit entire map into viewport', keywords: 'fit zoom view viewport center reset' },
  { id: 'theme-light', shortcut: 4, label: 'Use Warm Paper (light) canvas', keywords: 'theme appearance light mode day' },
  { id: 'theme-dark', shortcut: 5, label: 'Use Deep Slate (dark) canvas', keywords: 'theme appearance dark mode night' },
  { id: 'theme-system', shortcut: 6, label: 'Use System theme', keywords: 'theme appearance system auto os mode' },
  { id: 'export', shortcut: 7, label: 'Export Markdown brief or JSON graph', keywords: 'export download save markdown json brief' },
  { id: 'shortcuts', shortcut: 8, label: 'Show keyboard shortcuts', keywords: 'help keyboard shortcuts keys hotkeys cheatsheet' },
  { id: 'stage', shortcut: 9, label: 'Open the Live Art Stage in a new tab', keywords: 'live art stage draw drawing artwork visual story talk presentation tree' },
];

export interface ShortcutItem {
  label: string;
  /** Alternatives, rendered "A or B". Empty when the input is only a gesture. */
  keys: string[];
  /** Pointer gesture that completes the chord, e.g. "drag". */
  gesture?: string;
  /** Where it applies, when not everywhere. */
  note?: string;
  /** Extra search terms (synonyms), never shown. */
  keywords?: string;
}

export interface ShortcutGroup {
  title: string;
  items: ShortcutItem[];
}

const LAST_ACTION = QUICK_ACTIONS.length;

export const SHORTCUT_GROUPS: readonly ShortcutGroup[] = [
  {
    title: 'General',
    items: [
      { label: 'Search nodes and commands', keys: ['Mod+K', '/'], keywords: 'find palette command jump' },
      { label: 'Keyboard shortcuts', keys: ['Mod+/', '?'], keywords: 'help hotkeys keys cheatsheet' },
      { label: 'Undo', keys: ['Mod+Z'], keywords: 'revert back history' },
      { label: 'Redo', keys: ['Shift+Mod+Z'], keywords: 'history forward' },
      { label: 'Close, cancel or clear selection', keys: ['Esc'], keywords: 'escape dismiss deselect exit' },
    ],
  },
  {
    title: 'Live dialogue',
    items: [
      { label: 'Start or stop live voice', keys: ['Mod+D'], note: 'Same as mute in Google Meet', keywords: 'mic microphone mute speak voice meet record listen' },
      { label: 'Map the typed turn', keys: ['Mod+Enter'], note: 'In the message box', keywords: 'send submit synthesize ai gemini' },
    ],
  },
  {
    title: 'Command palette',
    items: [
      { label: 'Move between results', keys: ['↑ ↓'] },
      { label: 'First or last result', keys: ['Home End'] },
      { label: 'Open the top result', keys: ['Enter'], note: 'From search' },
      { label: 'Run a quick action', keys: [`Mod+1–${LAST_ACTION}`], note: 'Anywhere, even mid-search' },
      { label: 'Run a quick action', keys: [`1–${LAST_ACTION}`], note: 'From a result or an empty search' },
      { label: 'Back to search', keys: ['/'] },
      {
        label: 'Search actions only',
        keys: ['>'],
        note: 'Type first in search, as in VS Code',
        keywords: 'commands vscode prefix filter actions mode greater',
      },
    ],
  },
  {
    title: 'Canvas and nodes',
    items: [
      { label: 'Pan the canvas', keys: ['Space'], gesture: 'drag', keywords: 'move scroll hand navigate' },
      { label: 'Zoom', keys: [], gesture: 'Scroll or pinch', keywords: 'magnify scale in out trackpad' },
      { label: 'Edit the focused node’s title', keys: ['Enter'], note: 'Or double-click', keywords: 'rename edit' },
      { label: 'Branch a child from the focused node', keys: ['Tab'], keywords: 'add new child node create' },
      { label: 'Save the title', keys: ['Enter'], note: 'While editing' },
      { label: 'New line in the title', keys: ['Shift+Enter'], note: 'While editing' },
    ],
  },
];

/** The palette's quick actions as a help group (⌘1–9). */
export const QUICK_ACTION_GROUP: ShortcutGroup = {
  title: 'Quick actions (in search)',
  items: QUICK_ACTIONS.map((a) => ({ label: a.label, keys: [`Mod+${a.shortcut}`], keywords: a.keywords })),
};

const MAC_TOKENS: Record<string, string> = { Mod: '⌘', Shift: '⇧', Alt: '⌥', Enter: '↵' };
const PC_TOKENS: Record<string, string> = { Mod: 'Ctrl', Shift: 'Shift', Alt: 'Alt', Enter: '↵' };

/** "Shift+Mod+Z" → "⇧⌘Z" on Apple, "Shift+Ctrl+Z" elsewhere. */
export function formatChord(chord: string, platform: string): string {
  const apple = isApplePlatform(platform);
  const map = apple ? MAC_TOKENS : PC_TOKENS;
  const parts = chord.split('+').map((t) => map[t] ?? t);
  return apple ? parts.join('') : parts.join('+');
}

/** A chord string split into the keys shown side by side. */
export function chordKeys(chord: string, platform: string): string[] {
  return chord.split(' ').map((k) => formatChord(k, platform));
}

/** ⌘/ or Ctrl+/ (any platform), the help dialog toggle. */
export function isShortcutsHelpChord(e: { key: string; metaKey: boolean; ctrlKey: boolean; altKey: boolean }): boolean {
  return (e.metaKey || e.ctrlKey) && !e.altKey && e.key === '/';
}

/**
 * "?" (Shift+/ on US layouts). Some keyboards and synthetic events report
 * key "/" with Shift held instead of "?", so accept both.
 */
export function isQuestionMarkKey(e: { key: string; shiftKey: boolean; metaKey: boolean; ctrlKey: boolean; altKey: boolean }): boolean {
  if (e.metaKey || e.ctrlKey || e.altKey) return false;
  return e.key === '?' || (e.key === '/' && e.shiftKey);
}

const KEY_WORDS: Record<string, string> = {
  Mod: 'cmd command ctrl control mod',
  Shift: 'shift',
  Alt: 'alt option',
  Enter: 'enter return',
  Esc: 'esc escape',
  '/': 'slash',
  '?': 'question',
};

/** Everything a person might type to find this shortcut. */
export function shortcutSearchText(item: ShortcutItem, groupTitle: string, platform: string): string {
  const keys = item.keys.flatMap((chord) => [
    chord,
    ...chordKeys(chord, platform),
    ...chord.split(/[+ ]/).map((t) => KEY_WORDS[t] ?? ''),
  ]);
  return [groupTitle, item.label, item.note, item.gesture, item.keywords, ...keys].filter(Boolean).join(' ');
}

/**
 * Groups narrowed to the items matching every query term. A group whose title
 * matches keeps all its items; empty groups are dropped.
 */
export function filterShortcutGroups(
  groups: readonly ShortcutGroup[],
  query: string,
  platform: string
): ShortcutGroup[] {
  if (!query.trim()) return [...groups];
  return groups
    .map((g) => ({
      ...g,
      items: matchesQuery(g.title, query)
        ? g.items
        : g.items.filter((item) => matchesQuery(shortcutSearchText(item, g.title, platform), query)),
    }))
    .filter((g) => g.items.length > 0);
}
