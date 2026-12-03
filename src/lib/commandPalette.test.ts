import test from 'node:test';
import assert from 'node:assert/strict';
import {
  filterActions,
  isPrintableKey,
  isTypingTarget,
  matchesQuery,
  moveFocus,
  parsePaletteQuery,
  actionShortcut,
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

test('⌘/Ctrl + digit runs an action from anywhere, even mid-query', () => {
  const typing = { inSearch: true, query: 'roadmap' };
  assert.equal(actionShortcut(key('3', { metaKey: true }), typing), 3);
  assert.equal(actionShortcut(key('3', { ctrlKey: true }), typing), 3);
  assert.equal(actionShortcut(key('0', { metaKey: true }), typing), null);
  assert.equal(actionShortcut(key('3', { metaKey: true, altKey: true }), typing), null);
});

test('bare digits act from a result or an empty search, otherwise they type', () => {
  assert.equal(actionShortcut(key('4'), { inSearch: false, query: 'theme' }), 4);
  assert.equal(actionShortcut(key('4'), { inSearch: true, query: '' }), 4);
  assert.equal(actionShortcut(key('4'), { inSearch: true, query: 'v' }), null, '"v4" stays searchable');
  assert.equal(actionShortcut(key('a'), { inSearch: false, query: '' }), null);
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

test('a leading ">" searches actions only (VS Code), with or without a space', () => {
  assert.deepEqual(parsePaletteQuery('>theme'), { mode: 'actions', text: 'theme' });
  assert.deepEqual(parsePaletteQuery('  > dark  '), { mode: 'actions', text: 'dark' });
  assert.deepEqual(parsePaletteQuery('>'), { mode: 'actions', text: '' });
  assert.deepEqual(parsePaletteQuery('roadmap > beta'), { mode: 'all', text: 'roadmap > beta' }, 'only a prefix counts');
  assert.deepEqual(parsePaletteQuery(''), { mode: 'all', text: '' });
});
