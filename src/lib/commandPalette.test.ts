import test from 'node:test';
import assert from 'node:assert/strict';
import {
  filterActions,
  isPrintableKey,
  isTypingTarget,
  matchesQuery,
  moveFocus,
  shortcutDigit,
} from './commandPalette';

const key = (k: string, mods: Partial<{ metaKey: boolean; ctrlKey: boolean; altKey: boolean }> = {}) => ({
  key: k,
  metaKey: false,
  ctrlKey: false,
  altKey: false,
  ...mods,
});

test('query terms all match, in any order, case-insensitively', () => {
  assert.ok(matchesQuery('Use Deep Slate (dark) canvas theme', 'theme DARK'));
  assert.ok(matchesQuery('anything', '   '));
  assert.ok(!matchesQuery('Use Warm Paper (light) canvas', 'dark'));
});

test('quick actions are searchable by label and keywords', () => {
  const actions = [
    { id: 'fit', label: 'Fit entire map into viewport', keywords: 'zoom view' },
    { id: 'export', label: 'Export Markdown brief or JSON graph', keywords: 'download save' },
  ];
  assert.deepEqual(filterActions(actions, 'zoom').map((a) => a.id), ['fit']);
  assert.deepEqual(filterActions(actions, 'json').map((a) => a.id), ['export']);
  assert.equal(filterActions(actions, '').length, 2);
});

test('arrow focus cycles input → results → input in both directions', () => {
  assert.equal(moveFocus(-1, 1, 3), 0);
  assert.equal(moveFocus(2, 1, 3), -1, 'down from last returns to the input');
  assert.equal(moveFocus(-1, -1, 3), 2, 'up from the input jumps to the last result');
  assert.equal(moveFocus(0, -1, 3), -1);
  assert.equal(moveFocus(-1, 1, 0), -1, 'no results keeps focus in the input');
});

test('digits 1–9 are shortcuts only without modifiers', () => {
  assert.equal(shortcutDigit(key('3')), 3);
  assert.equal(shortcutDigit(key('0')), null);
  assert.equal(shortcutDigit(key('1', { metaKey: true })), null, '⌘1 belongs to the browser');
  assert.equal(shortcutDigit(key('a')), null);
});

test('printable keys exclude space and modifier chords', () => {
  assert.ok(isPrintableKey(key('d')));
  assert.ok(!isPrintableKey(key(' ')));
  assert.ok(!isPrintableKey(key('ArrowDown')));
  assert.ok(!isPrintableKey(key('c', { ctrlKey: true })));
});

test('typing targets suppress global shortcuts such as "/"', () => {
  assert.ok(isTypingTarget({ tagName: 'INPUT' }));
  assert.ok(isTypingTarget({ tagName: 'TEXTAREA' }));
  assert.ok(isTypingTarget({ tagName: 'DIV', isContentEditable: true }));
  assert.ok(!isTypingTarget({ tagName: 'BUTTON' }));
  assert.ok(!isTypingTarget(null));
});
