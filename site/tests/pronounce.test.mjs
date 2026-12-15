// The pronunciation button (src/scripts/pronounce.ts) on a small stand-in
// page: what it shows while the recording loads, plays, ends and fails.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { initPronounce } from '../src/scripts/pronounce.ts';

/** `play` stands in for audio.play(). `press()` clicks; `fire(event)` is the audio element reporting;
    `escape()` and `pressOn(target)` are what the rest of the page sees. */
function setUp(play = async () => {}) {
  const on = {};
  const listen = (name, fn) => (on[name] = fn);
  const button = { hidden: true, addEventListener: listen };
  const audio = { error: null, paused: true, currentTime: 0.5, loads: 0, load: () => audio.loads++, play, addEventListener: listen };
  const status = { textContent: '' };
  const attrs = new Set();
  const root = {
    hidden: true,
    dataset: {},
    querySelector: (s) => ({ button, audio, '[role="status"]': status })[s],
    setAttribute: (name) => attrs.add(name),
    removeAttribute: (name) => attrs.delete(name),
    contains: (target) => target === button,
  };
  globalThis.document = { querySelectorAll: () => [root], addEventListener: listen };
  initPronounce();
  return {
    root,
    button,
    audio,
    status,
    state: () => root.dataset.state,
    open: () => attrs.has('data-open'),
    press: () => on.click(),
    fire: (name) => on[name](),
    escape: () => on.keydown({ key: 'Escape' }),
    pressOn: (target) => on.pointerdown({ target }),
  };
}

test('reveals the button and plays nothing until it is pressed', () => {
  let plays = 0;
  const page = setUp(async () => void plays++);
  assert.equal(page.button.hidden, false);
  assert.equal(page.root.hidden, false);
  assert.equal(page.open(), false);
  assert.equal(plays, 0);
});

test('shows playing only once the audio reports sound, then returns to idle', async () => {
  const page = setUp();
  await page.press();
  assert.equal(page.state(), 'loading');
  assert.equal(page.audio.currentTime, 0);
  page.fire('playing');
  assert.equal(page.state(), 'playing');
  page.fire('ended');
  assert.equal(page.state(), 'idle');
});

test('pressed while playing, it restarts and stays in the playing state', async () => {
  const page = setUp();
  await page.press();
  page.fire('playing');
  Object.assign(page.audio, { paused: false, currentTime: 0.4 });
  await page.press();
  assert.equal(page.audio.currentTime, 0);
  assert.equal(page.state(), 'playing');
});

test('a failure points back to the written guide, and pressing again retries', async () => {
  let online = false;
  const page = setUp(async () => {
    if (!online) throw new Error('NotSupportedError');
  });
  await page.press();
  assert.equal(page.state(), 'error');
  assert.notEqual(page.status.textContent, '');
  page.audio.error = {};
  online = true;
  await page.press();
  assert.equal(page.audio.loads, 1, 'the failed element is reloaded');
  assert.equal(page.status.textContent, '');
});

test('a download that dies mid-play does not leave the button stuck on playing', async () => {
  const page = setUp();
  await page.press();
  page.fire('playing');
  page.fire('error');
  assert.equal(page.state(), 'error');
  assert.notEqual(page.status.textContent, '');
});

test('the pill opens on the press even if the audio fails, and closes on Escape or a press elsewhere', async () => {
  const page = setUp(async () => {
    throw new Error('NotSupportedError');
  });
  await page.press();
  assert.equal(page.open(), true);
  page.pressOn(page.button);
  assert.equal(page.open(), true, 'a press on the pill itself keeps it open');
  page.escape();
  assert.equal(page.open(), false);
  await page.press();
  page.pressOn({});
  assert.equal(page.open(), false);
});

test('the markup: Sanskrit is marked as such, the audio waits, the button has a name', () => {
  const source = readFileSync(new URL('../src/components/Pronounce.astro', import.meta.url), 'utf8');
  assert.match(source, /lang="sa">चित्वायै</);
  assert.match(source, /<audio preload="none"/);
  assert.match(source, /<button [^>]*aria-label="Listen [^"]*Chitváài[^"]*"[^>]* hidden>/);
  assert.ok(statSync(new URL('../src/assets/chitvaai-pronunciation.mp3', import.meta.url)).size < 20 * 1024);
});
