import assert from 'node:assert/strict';
import test from 'node:test';
import { openStageTab, STAGE_TAB } from './stageTab';

const ORIGIN = 'https://app.example';
const STAGE = `${ORIGIN}/stage`;

function fakeWindow(existing: null | { href: string }) {
  const calls: Array<[string, string]> = [];
  const tab = existing && {
    focused: false,
    replaced: '',
    location: { href: existing.href, replace(url: string) { tab!.replaced = url; } },
    focus() { tab!.focused = true; },
  };
  const win = {
    location: { origin: ORIGIN, href: `${ORIGIN}/` },
    open(url: string, target: string) {
      calls.push([url, target]);
      return url === '' && target === STAGE_TAB ? tab : {};
    },
  };
  return { win, tab, calls };
}

function withWindow(win: unknown, run: () => void) {
  const g = globalThis as { window?: unknown };
  const previous = g.window;
  g.window = win;
  try {
    run();
  } finally {
    g.window = previous;
  }
}

test('the first open loads the stage in a fresh tab', () => {
  const { win, tab, calls } = fakeWindow({ href: 'about:blank' });
  withWindow(win, openStageTab);
  assert.equal(tab!.replaced, STAGE);
  assert.equal(calls.length, 1);
});

test('an open stage tab is focused, not reloaded or duplicated', () => {
  const { win, tab, calls } = fakeWindow({ href: STAGE });
  withWindow(win, openStageTab);
  assert.equal(tab!.focused, true);
  assert.equal(tab!.replaced, '');
  assert.equal(calls.length, 1);
});

test('a stage tab that went back to the map is never navigated away', () => {
  const { win, tab, calls } = fakeWindow({ href: `${ORIGIN}/` });
  withWindow(win, openStageTab);
  assert.equal(tab!.replaced, '');
  assert.deepEqual(calls[1], [STAGE, '_blank']);
});

test('refused pop-ups fall back to a plain new tab, never this one', () => {
  const { win, calls } = fakeWindow(null);
  withWindow(win, openStageTab);
  assert.deepEqual(calls[1], [STAGE, '_blank']);
  assert.equal(win.location.href, `${ORIGIN}/`);
});
