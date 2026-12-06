import test from 'node:test';
import assert from 'node:assert/strict';
import { chordLabel, commandKeyLabel, isVoiceToggle } from './keyboard';

const chord = (key: string, mods: Partial<{ metaKey: boolean; ctrlKey: boolean; altKey: boolean; shiftKey: boolean; repeat: boolean }> = {}) => ({
  key,
  metaKey: false,
  ctrlKey: false,
  altKey: false,
  shiftKey: false,
  ...mods,
});

test('command key label follows the platform', () => {
  assert.equal(commandKeyLabel('MacIntel'), '⌘');
  assert.equal(commandKeyLabel('macOS'), '⌘');
  assert.equal(commandKeyLabel('Win32'), 'Ctrl');
  assert.equal(chordLabel('macOS', 'D'), '⌘D');
  assert.equal(chordLabel('Linux x86_64', 'D'), 'Ctrl+D');
});

test('⌘D toggles voice on macOS; Ctrl+D (delete forward) does not', () => {
  assert.ok(isVoiceToggle(chord('d', { metaKey: true }), 'macOS'));
  assert.ok(!isVoiceToggle(chord('d', { ctrlKey: true }), 'macOS'));
  assert.ok(!isVoiceToggle(chord('d', { metaKey: true, shiftKey: true }), 'macOS'), '⌘⇧D bookmarks all tabs');
  assert.ok(!isVoiceToggle(chord('d', { metaKey: true, repeat: true }), 'macOS'), 'held key must not flap');
  assert.ok(!isVoiceToggle(chord('d'), 'macOS'));
});

test('Ctrl+D toggles voice on Windows/Linux', () => {
  assert.ok(isVoiceToggle(chord('d', { ctrlKey: true }), 'Windows'));
  assert.ok(!isVoiceToggle(chord('d', { metaKey: true }), 'Windows'));
  assert.ok(!isVoiceToggle(chord('e', { ctrlKey: true }), 'Windows'));
});
