import test from 'node:test';
import assert from 'node:assert/strict';
import {
  chordKeys,
  filterShortcutGroups,
  formatChord,
  isQuestionMarkKey,
  isShortcutsHelpChord,
  QUICK_ACTION_GROUP,
  QUICK_ACTIONS,
  SHORTCUT_GROUPS,
} from './shortcuts';

test('chords render per platform', () => {
  assert.equal(formatChord('Mod+K', 'macOS'), '⌘K');
  assert.equal(formatChord('Shift+Mod+Z', 'MacIntel'), '⇧⌘Z');
  assert.equal(formatChord('Mod+Enter', 'macOS'), '⌘↵');
  assert.equal(formatChord('Mod+K', 'Windows'), 'Ctrl+K');
  assert.equal(formatChord('Shift+Mod+Z', 'Linux x86_64'), 'Shift+Ctrl+Z');
  assert.deepEqual(chordKeys('↑ ↓', 'macOS'), ['↑', '↓']);
  assert.equal(formatChord('/', 'Windows'), '/');
});

test('quick actions have unique, consecutive 1–9 numbers', () => {
  const numbers = QUICK_ACTIONS.map((a) => a.shortcut);
  assert.deepEqual(numbers, numbers.map((_, i) => i + 1));
  assert.ok(numbers.length <= 9, 'only single digits are reachable');
  assert.equal(new Set(QUICK_ACTIONS.map((a) => a.id)).size, QUICK_ACTIONS.length);
});

test('help lists every app-wide shortcut, each group non-empty', () => {
  const all = SHORTCUT_GROUPS.flatMap((g) => g.items.flatMap((i) => i.keys));
  for (const chord of ['Mod+K', '/', 'Mod+/', '?', 'Mod+Z', 'Shift+Mod+Z', 'Esc', 'Mod+D', 'Mod+Enter']) {
    assert.ok(all.includes(chord), `missing ${chord}`);
  }
  assert.ok(all.includes(`Mod+1–${QUICK_ACTIONS.length}`), 'palette range follows the action count');
  for (const g of SHORTCUT_GROUPS) assert.ok(g.items.length > 0, g.title);
});

test('⌘/ and Ctrl+/ open help; plain "/" does not', () => {
  const k = (m: Partial<{ metaKey: boolean; ctrlKey: boolean; altKey: boolean }>) => ({ key: '/', metaKey: false, ctrlKey: false, altKey: false, ...m });
  assert.ok(isShortcutsHelpChord(k({ metaKey: true })));
  assert.ok(isShortcutsHelpChord(k({ ctrlKey: true })));
  assert.ok(!isShortcutsHelpChord(k({})));
  assert.ok(!isShortcutsHelpChord(k({ metaKey: true, altKey: true })));
});

test('"?" is recognised whether reported as "?" or Shift+"/"', () => {
  const k = (key: string, m: Partial<{ shiftKey: boolean; metaKey: boolean }> = {}) => ({ key, shiftKey: false, metaKey: false, ctrlKey: false, altKey: false, ...m });
  assert.ok(isQuestionMarkKey(k('?', { shiftKey: true })));
  assert.ok(isQuestionMarkKey(k('/', { shiftKey: true })));
  assert.ok(!isQuestionMarkKey(k('/')), 'plain "/" is search');
  assert.ok(!isQuestionMarkKey(k('?', { metaKey: true })));
});

const ALL = [...SHORTCUT_GROUPS, QUICK_ACTION_GROUP];
const labels = (query: string, platform = 'macOS') =>
  filterShortcutGroups(ALL, query, platform).flatMap((g) => g.items.map((i) => i.label));

test('help search finds shortcuts by label, synonym, key name or symbol', () => {
  assert.deepEqual(labels('undo'), ['Undo']);
  assert.ok(labels('mute').includes('Start or stop live voice'), 'synonym');
  assert.ok(labels('microphone').includes('Start or stop live voice'));
  assert.ok(labels('⌘K').includes('Search nodes and commands'), 'symbol as shown');
  assert.ok(labels('ctrl k', 'Windows').includes('Search nodes and commands'), 'key names');
  assert.ok(labels('cmd d').includes('Start or stop live voice'));
  assert.ok(labels('escape').includes('Close, cancel or clear selection'));
  assert.ok(labels('dark').includes('Use Deep Slate (dark) canvas'), 'quick actions are searchable');
  assert.ok(labels('vscode').includes('Search actions only'));
});

test('a matching group title keeps the whole group; misses drop groups', () => {
  const canvas = filterShortcutGroups(ALL, 'canvas and nodes', 'macOS');
  assert.ok(canvas.some((g) => g.title === 'Canvas and nodes' && g.items.length === SHORTCUT_GROUPS[3].items.length));
  assert.deepEqual(filterShortcutGroups(ALL, 'zzzz', 'macOS'), []);
  assert.equal(filterShortcutGroups(ALL, '  ', 'macOS').length, ALL.length);
});
