// The header and the phone tab bar share one list of links (src/lib/nav.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { NAV_LINKS, pagePath } from '../src/lib/nav.ts';

test('the tab bar fits a 320px screen: at most five links, each with an icon and a short label', () => {
  // Five 64px columns. A sixth would leave 53px, too narrow for "Contribute".
  assert.ok(NAV_LINKS.length <= 5, `${NAV_LINKS.length} links leave too little room per tab`);
  for (const l of NAV_LINKS) {
    assert.ok(l.icon, `${l.label} has no icon`);
    assert.ok(l.label.length <= 10, `"${l.label}" is too long for a tab`);
  }
});

test('every link is unique and leads somewhere that exists', () => {
  assert.equal(new Set(NAV_LINKS.map((l) => l.href)).size, NAV_LINKS.length);
  for (const { href } of NAV_LINKS) {
    const [path] = href.split('#');
    const page = path === '/' ? 'index' : path.slice(1);
    assert.ok(existsSync(new URL(`../src/pages/${page}.astro`, import.meta.url)), `${href}: no page`);
  }
});

test('pagePath matches the paths the links use', () => {
  const at = (p) => pagePath(new URL(p, 'https://chitvaai.com'));
  assert.equal(at('/'), '/');
  assert.equal(at('/manifesto'), '/manifesto');
  assert.equal(at('/manifesto.html'), '/manifesto');
  assert.equal(at('/contribute/'), '/contribute');
});
