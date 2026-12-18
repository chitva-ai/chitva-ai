// The home page marks the section being read in both primary navs
// (src/scripts/nav-section.ts). The DOM and the observer are small stand-ins:
// these tests say which sections are in the band and read the links back.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { NAV_LINKS } from '../src/lib/nav.ts';
import { initNavSection } from '../src/scripts/nav-section.ts';

const read = (path) => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');
const HOME_SECTIONS = ['origins', 'map', 'approach', 'direction', 'build'];

/** Runs the script on a stand-in page. `move({ id: inBand })` reports band changes; `marked()` reads both navs. */
function setUp() {
  const navs = ['header', 'tab bar'].map(() =>
    NAV_LINKS.map(({ href, label }) => {
      const attrs = new Map();
      return {
        href,
        label,
        hash: href.slice(href.indexOf('#')),
        attrs,
        setAttribute: (name, value) => attrs.set(name, value),
        removeAttribute: (name) => attrs.delete(name),
      };
    }),
  );
  const sections = HOME_SECTIONS.map((id) => ({ id }));
  const observed = new Set();
  let report;
  globalThis.document = {
    querySelectorAll: (selector) =>
      selector.startsWith('nav') ? navs.flat().filter((l) => !selector.includes('^="/#"') || l.href.startsWith('/#')) : sections,
  };
  globalThis.IntersectionObserver = class {
    constructor(callback) {
      report = callback;
    }
    observe(section) {
      observed.add(section.id);
    }
  };
  initNavSection();
  return {
    observed,
    navs,
    move: (changes) =>
      report(Object.entries(changes).map(([id, isIntersecting]) => ({ target: sections.find((s) => s.id === id), isIntersecting }))),
    marked: () => navs.map((links) => links.filter((l) => l.attrs.get('aria-current') === 'location').map((l) => l.label).join('+')),
  };
}

test('marks the section being read in the header and the tab bar, and moves with it', () => {
  const page = setUp();
  assert.deepEqual([...page.observed], HOME_SECTIONS);
  page.move({ origins: false, map: false, approach: false, direction: false, build: false });
  assert.deepEqual(page.marked(), ['', ''], 'nothing over the hero');
  page.move({ origins: true });
  assert.deepEqual(page.marked(), ['', ''], 'Origins has no link of its own');
  page.move({ origins: false, map: true });
  assert.deepEqual(page.marked(), ['Product', 'Product']);
});

test('clears the mark in a section with no link of its own', () => {
  for (const id of ['origins', 'approach', 'direction', 'build']) {
    const page = setUp();
    page.move({ map: true });
    page.move({ map: false, [id]: true });
    assert.deepEqual(page.marked(), ['', ''], id);
  }
});

test('where two sections meet in the band, the later one decides, in either scroll direction', () => {
  const page = setUp();
  page.move({ origins: true });
  page.move({ map: true });
  assert.deepEqual(page.marked(), ['Product', 'Product'], 'scrolling down');
  page.move({ origins: false });
  page.move({ origins: true });
  assert.deepEqual(page.marked(), ['Product', 'Product'], 'scrolling up');
  page.move({ map: false });
  assert.deepEqual(page.marked(), ['', ''], 'back in Origins, which has no link');
});

test('leaves links to other pages alone', () => {
  const page = setUp();
  const contribute = page.navs[0].find((l) => l.href === '/contribute');
  contribute.setAttribute('aria-current', 'page');
  page.move({ origins: true });
  assert.equal(contribute.attrs.get('aria-current'), 'page');
});

test('the page has what the script looks for: both navs, and a section for every home link', () => {
  for (const nav of ['SiteHeader', 'SiteTabBar']) assert.match(read(`components/${nav}.astro`), /<nav [^>]*aria-label="Primary"/, nav);
  const home = read('pages/index.astro') + read('components/Origins.astro');
  for (const { href } of NAV_LINKS.filter((l) => l.href.startsWith('/#'))) {
    assert.match(home, new RegExp(`<section id="${href.slice(2)}"`), `${href}: no such section`);
  }
});
