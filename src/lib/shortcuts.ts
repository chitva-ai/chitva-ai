/**
 * Single source of truth for keyboard shortcuts shown to people: the ⌘/ help
 * dialog and the command palette both read from here (pure, unit-tested).
 *
 * Chord syntax: "Mod+K" (⌘ on Apple, Ctrl elsewhere), "Shift+Mod+Z", "Enter",
 * "Esc", "/". A space separates keys shown side by side ("↑ ↓").
 */
import { isApplePlatform } from './keyboard';

export type QuickActionId =
  | 'add-concept'
  | 'insights'
  | 'fit'
  | 'theme-light'
  | 'theme-dark'
  | 'theme-system'
  | 'export'
  | 'shortcuts';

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
];

export interface ShortcutItem {
  label: string;
  /** Alternatives, rendered "A or B". Empty when the input is only a gesture. */
  keys: string[];
  /** Pointer gesture that completes the chord, e.g. "drag". */
  gesture?: string;
  /** Where it applies, when not everywhere. */
  note?: string;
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
      { label: 'Search nodes and commands', keys: ['Mod+K', '/'] },
      { label: 'Keyboard shortcuts', keys: ['Mod+/', '?'] },
      { label: 'Undo', keys: ['Mod+Z'] },
      { label: 'Redo', keys: ['Shift+Mod+Z'] },
      { label: 'Close, cancel or clear selection', keys: ['Esc'] },
    ],
  },
  {
    title: 'Live dialogue',
    items: [
      { label: 'Start or stop live voice', keys: ['Mod+D'], note: 'Same as mute in Google Meet' },
      { label: 'Map the typed turn', keys: ['Mod+Enter'], note: 'In the message box' },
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
    ],
  },
  {
    title: 'Canvas and nodes',
    items: [
      { label: 'Pan the canvas', keys: ['Space'], gesture: 'drag' },
      { label: 'Zoom', keys: [], gesture: 'Scroll or pinch' },
      { label: 'Edit the focused node’s title', keys: ['Enter'], note: 'Or double-click' },
      { label: 'Branch a child from the focused node', keys: ['Tab'] },
      { label: 'Save the title', keys: ['Enter'], note: 'While editing' },
      { label: 'New line in the title', keys: ['Shift+Enter'], note: 'While editing' },
    ],
  },
];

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
