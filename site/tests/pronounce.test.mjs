// The pronunciation button (src/scripts/pronounce.ts) on a small stand-in
// page: what it shows while the recording loads, plays, ends and fails.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { initPronounce } from '../src/scripts/pronounce.ts';

/** `play` stands in for audio.play(). `press()` clicks; `fire(event)` is the audio element reporting;
    `ask()` clicks the "?"; `escape()`, `pressOn(target)` and `scrollTo(y)` are what the rest of the page sees; `move()` drags on the button. */
function setUp(play = async () => {}) {
  const on = {};
  const onPage = {};
  const listen = (name, fn) => (on[name] = fn);
  const listenPage = (name, fn) => (onPage[name] = fn);
  const button = { hidden: true, addEventListener: listen, focus: () => (document.activeElement = button) };
  let onAsk;
  const why = {
    expanded: 'false',
    getAttribute: () => why.expanded,
    setAttribute: (_, value) => (why.expanded = value),
    addEventListener: (_, fn) => (onAsk = fn),
  };
  const story = { nodes: [], append: (...nodes) => story.nodes.push(...nodes) };
  const note = { cloneNode: () => ({ childNodes: ['Our name unites three worlds'] }) };
  const audio = { error: null, paused: true, currentTime: 0.5, loads: 0, load: () => audio.loads++, play, addEventListener: listen };
  const status = { textContent: '' };
  const attrs = new Set();
  const root = {
    hidden: true,
    dataset: {},
    querySelector: (s) => ({ button, audio, '[role="status"]': status, '.why': why, '.story p': story })[s],
    setAttribute: (name) => attrs.add(name),
    removeAttribute: (name) => attrs.delete(name),
    contains: (target) => [button, why, story].includes(target),
  };
  globalThis.document = {
    querySelectorAll: () => [root],
    querySelector: (s) => ({ '.name-note p': note })[s],
    addEventListener: listenPage,
  };
  globalThis.addEventListener = listenPage;
  globalThis.scrollY = 0;
  initPronounce();
  return {
    root,
    button,
    audio,
    status,
    why,
    story,
    ask: () => {
      document.activeElement = why;
      onAsk();
    },
    explained: () => why.expanded === 'true',
    state: () => root.dataset.state,
    open: () => attrs.has('data-open'),
    press: () => on.click(),
    fire: (name) => on[name](),
    tucked: () => attrs.has('data-tucked'),
    escape: () => onPage.keydown({ key: 'Escape' }),
    pressOn: (target) => onPage.pointerdown({ target }),
    scrollTo: (y) => {
      globalThis.scrollY = y;
      onPage.scroll();
    },
    move: (pointerType, ...xs) => {
      on.pointerdown({ clientX: xs[0] });
      for (const clientX of xs) on.pointermove({ pointerType, clientX });
    },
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

test('tucks into the handle on scroll, closing the pill, and shows the tab again at the top', async () => {
  const page = setUp();
  assert.equal(page.tucked(), false, 'at the top the tab is there to press');
  await page.press();
  page.scrollTo(600);
  assert.equal(page.tucked(), true);
  assert.equal(page.open(), false);
  page.scrollTo(10);
  assert.equal(page.tucked(), false);
});

test('a swipe left brings the tab back until the page scrolls on; small moves do neither', () => {
  const page = setUp();
  page.scrollTo(600);
  page.move('touch', 360, 355);
  assert.equal(page.tucked(), true, 'too short to be a swipe');
  page.move('touch', 360, 375);
  assert.equal(page.tucked(), true, 'the wrong way');
  page.move('touch', 360, 340);
  assert.equal(page.tucked(), false);
  assert.equal(page.open(), false, 'a swipe shows the tab, it does not play');
  page.scrollTo(610);
  assert.equal(page.tucked(), false);
  page.scrollTo(700);
  assert.equal(page.tucked(), true);
});

test('no one has to swipe: a press on the handle opens it, and a mouse brings the tab back', async () => {
  const page = setUp();
  page.scrollTo(600);
  await page.press();
  assert.equal(page.open(), true);
  assert.equal(page.tucked(), false);
  page.scrollTo(900);
  page.move('mouse', 1430);
  assert.equal(page.tucked(), false);
});

test('the "?" unfolds the card with the note\'s own text, and folds it again without closing the pill', async () => {
  const page = setUp();
  assert.deepEqual(page.story.nodes, ['Our name unites three worlds']);
  await page.press();
  assert.equal(page.explained(), false, 'hearing the name does not open the card');
  page.ask();
  assert.equal(page.explained(), true);
  page.ask();
  assert.equal(page.explained(), false);
  assert.equal(page.open(), true);
});

test('whatever closes the pill closes the card, and focus inside it goes back to the speaker', async () => {
  const page = setUp();
  for (const close of [() => page.escape(), () => page.pressOn({}), () => page.scrollTo(scrollY + 600)]) {
    await page.press();
    page.ask();
    assert.equal(page.explained(), true);
    close();
    assert.equal(page.explained(), false);
    assert.equal(page.open(), false);
    assert.equal(document.activeElement, page.button, 'from the "?"');
    await page.press();
    page.ask();
    document.activeElement = page.story;
    close();
    assert.equal(document.activeElement, page.button, 'from the card');
  }
  const elsewhere = (document.activeElement = {});
  page.escape();
  assert.equal(document.activeElement, elsewhere, 'focus elsewhere on the page is left alone');
});

test('the home page has the note the card copies', () => {
  const home = readFileSync(new URL('../src/pages/index.astro', import.meta.url), 'utf8');
  assert.match(home, /class="name-note[^"]*"[\s\S]*?<p>\s*Our name/);
});

test('the markup: Sanskrit is marked as such, the audio waits, the button has a name', () => {
  const source = readFileSync(new URL('../src/components/Pronounce.astro', import.meta.url), 'utf8');
  assert.match(source, /lang="sa">चित्वायै</);
  assert.match(source, /<audio preload="none"/);
  assert.match(source, /<button [^>]*aria-label="Listen [^"]*Chitváài[^"]*"[^>]* hidden>/);
  assert.ok(statSync(new URL('../src/assets/chitvaai-pronunciation.mp3', import.meta.url)).size < 20 * 1024);
});
