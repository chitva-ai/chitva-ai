// "On this page" (src/components/SectionNav.astro) and the section being read
// (src/scripts/nav-section.ts). The DOM and the observer are small stand-ins:
// these tests say which sections have passed the reading line and read the marks back.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { NAV_LINKS } from '../src/lib/nav.ts';
import { initNavSection } from '../src/scripts/nav-section.ts';

const read = (path) => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');
const HOME = ['main', 'origins', 'map', 'approach', 'direction', 'build'];

function element(props) {
  const attrs = new Map();
  return {
    ...props,
    attrs,
    setAttribute: (name, value) => attrs.set(name, value),
    removeAttribute: (name) => attrs.delete(name),
    toggleAttribute: (name, on) => (on ? attrs.set(name, '') : attrs.delete(name)),
  };
}

/** Runs the script on a stand-in page. `move({ id: passedTheLine })` reports changes; the rest read the marks. */
function setUp({ ids = HOME, pathname = '/' } = {}) {
  const box = { clientHeight: 100, scrolledTo: null, scrollTo: (_, y) => (box.scrolledTo = y) };
  const items = ids.map((id, i) => element({ hash: `#${id}`, offsetTop: i * 100, offsetParent: null }));
  const nodes = ids.map(() => element({}));
  const primary = ['header', 'tab bar'].flatMap(() =>
    NAV_LINKS.map(({ href, label }) => element({ href, label, hash: href.includes('#') ? href.slice(href.indexOf('#')) : '' })),
  );
  const targets = new Map(ids.map((id) => [id, { id }]));
  const listeners = {};
  const list = { hidden: 0, addEventListener: (type, fn) => (listeners[type] = fn), hidePopover: () => list.hidden++ };
  const nav = {
    querySelectorAll: (selector) => (selector === 'a' ? items : nodes),
    querySelector: () => list,
    addEventListener: (type, fn) => (listeners[type] = fn),
  };
  let report, options;
  const observed = [];
  globalThis.location = { pathname };
  globalThis.document = {
    querySelector: () => nav,
    querySelectorAll: () => primary.filter((l) => l.href.startsWith('/#')),
    getElementById: (id) => targets.get(id) ?? null,
  };
  globalThis.IntersectionObserver = class {
    constructor(callback, init) {
      report = callback;
      options = init;
    }
    observe(target) {
      observed.push(target.id);
    }
  };
  initNavSection();
  const current = (links) => links.filter((l) => l.attrs.get('aria-current') === 'location');
  return {
    observed,
    options,
    primary,
    list,
    box,
    /** The list is shown (as a popover, or in a side column): its links now have a box. */
    show: () => {
      for (const item of items) item.offsetParent = box;
      listeners.toggle();
    },
    click: (closest) => listeners.click({ target: { closest: () => closest } }),
    move: (changes) => report(Object.entries(changes).map(([id, isIntersecting]) => ({ target: targets.get(id), isIntersecting }))),
    section: () => current(items).map((l) => l.hash.slice(1)).join('+'),
    node: () => nodes.flatMap((n, i) => (n.attrs.has('data-on') ? [ids[i]] : [])).join('+'),
    primaryMarks: () => current(primary).map((l) => l.label).join('+'),
  };
}

test('marks the last section to have passed the reading line, in the list and on the path', () => {
  const page = setUp();
  assert.deepEqual(page.observed, HOME);
  for (const [i, id] of HOME.entries()) {
    page.move({ [id]: true });
    assert.equal(page.section(), id);
    assert.equal(page.node(), id);
    if (i === 0) assert.equal(page.primaryMarks(), '', 'no primary link over the hero');
  }
  page.move({ build: false, direction: false });
  assert.equal(page.section(), 'approach', 'and back up again');
});

test('on the home page, the header and the tab bar agree with it', () => {
  const page = setUp();
  page.move({ main: true, origins: true });
  assert.equal(page.primaryMarks(), '', 'Origins has no primary link');
  page.move({ map: true });
  assert.equal(page.primaryMarks(), 'Product+Product');
  page.move({ approach: true });
  assert.equal(page.primaryMarks(), '');
});

test('leaves the primary links alone on other pages', () => {
  const page = setUp({ ids: ['main', 'journey', 'understand', 'expect'], pathname: '/contribute' });
  const contribute = page.primary.find((l) => l.href === '/contribute');
  contribute.setAttribute('aria-current', 'page');
  page.move({ main: true, journey: true, understand: true });
  assert.equal(page.section(), 'understand', 'a step wins over the section it is in');
  assert.equal(contribute.attrs.get('aria-current'), 'page');
});

test('the line is higher where sections can be short, and sections stay passed however far above they are', () => {
  assert.match(setUp().options.rootMargin, /^\d{6}px 0px -60% 0px$/);
  assert.match(setUp({ pathname: '/contribute' }).options.rootMargin, /^\d{6}px 0px -75% 0px$/);
});

test('following a link closes the list; a press between links does not', () => {
  const page = setUp();
  page.click(null);
  assert.equal(page.list.hidden, 0);
  page.click({});
  assert.equal(page.list.hidden, 1);
});

test('a list that scrolls shows the section being read, and is left alone while hidden', () => {
  const page = setUp();
  page.move({ main: true, origins: true, map: true, approach: true });
  assert.equal(page.box.scrolledTo, null, 'hidden: nothing to scroll');
  page.show();
  assert.equal(page.box.scrolledTo, 250, 'on opening');
  page.move({ direction: true });
  assert.equal(page.box.scrolledTo, 350, 'and as the reader moves on');
});

test('every listed section exists on its page, in the order listed', () => {
  const sources = {
    'pages/index.astro': (s) => s.replace('<Origins />', read('components/Origins.astro')),
    'pages/chitanion.astro': (s) => s,
    'pages/manifesto.astro': (s) => s,
    'pages/occe.astro': (s) => s,
    'pages/contribute.astro': (s) => s,
  };
  for (const [page, expand] of Object.entries(sources)) {
    const source = read(page);
    const listed = [...source.matchAll(/\{ id: '([\w-]+)', label: /g)].map((m) => m[1]);
    assert.ok(listed.length > 0, `${page}: lists no sections`);
    const markup = expand(source);
    const at = listed.map((id) => markup.search(new RegExp(`<(section|div)[^>]* id="${id}"|<section id="${id}"`)));
    at.forEach((position, i) => assert.ok(position > 0, `${page}: no element with id "${listed[i]}"`));
    assert.deepEqual(at, [...at].sort((a, b) => a - b), `${page}: listed out of order`);
  }
});

test('the page has what the script looks for: both navs, and a section for every home link', () => {
  for (const nav of ['SiteHeader', 'SiteTabBar']) assert.match(read(`components/${nav}.astro`), /<nav [^>]*aria-label="Primary"/, nav);
  assert.match(read('layouts/BaseLayout.astro'), /<main id="main"/);
  const home = read('pages/index.astro') + read('components/Origins.astro');
  for (const { href } of NAV_LINKS.filter((l) => l.href.startsWith('/#'))) {
    assert.match(home, new RegExp(`<section id="${href.slice(2)}"`), `${href}: no such section`);
  }
});
