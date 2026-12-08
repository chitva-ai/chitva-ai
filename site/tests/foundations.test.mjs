// The Manifesto and RFC pages render docs/ directly; their metadata in
// src/lib/site.ts must agree with the documents themselves.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { MANIFESTO, OCCE_RFC } from '../src/lib/site.ts';

const repo = new URL('../../', import.meta.url);
const read = (path) => readFileSync(new URL(path, repo), 'utf8');
const esc = (version) => version.replaceAll('.', '\\.');
// "Version 0.1" or "**Version:** 0.1", and exactly that version: 0.1 must not
// match a document that has moved on to 0.1.1 or 0.10.
const statesVersion = (version) => new RegExp(`Version:?\\**\\s*${esc(version)}(?!\\.?\\d)`);

test('the version check matches exactly, not a prefix', () => {
  assert.match('**Version:** 0.1  ', statesVersion('0.1'));
  assert.match('*Version 0.1 · Open*', statesVersion('0.1'));
  assert.doesNotMatch('**Version:** 0.1.1', statesVersion('0.1'));
  assert.doesNotMatch('*Version 0.10 · Open*', statesVersion('0.1'));
});

for (const doc of [MANIFESTO, OCCE_RFC]) {
  test(`${doc.label}: source exists and states version ${doc.version}`, () => {
    assert.ok(existsSync(new URL(doc.source, repo)), `${doc.source} is missing`);
    const text = read(doc.source);
    assert.match(text, statesVersion(doc.version));
  });

  test(`${doc.label}: the page title is the document's own title`, () => {
    const h1 = read(doc.source).match(/^# (.+)$/m)?.[1];
    assert.equal(h1, doc.title);
  });
}

test('the RFC index lists RFC-0001 at the same version', () => {
  const index = read('docs/rfcs/README.md');
  assert.match(index, new RegExp(`0001-open-collaboration-community-exchange\\.md\\).*\\| ${esc(OCCE_RFC.version)} \\|`));
});

test('every foundation page is in the sitemap', () => {
  const sitemap = readFileSync(new URL('../public/sitemap.xml', import.meta.url), 'utf8');
  for (const doc of [MANIFESTO, OCCE_RFC]) assert.ok(sitemap.includes(`https://chitvaai.com${doc.href}<`), doc.href);
});
