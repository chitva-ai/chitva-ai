// The Manifesto and RFC pages render docs/ directly; their metadata in
// src/lib/site.ts must agree with the documents themselves.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { MANIFESTO, OCCE_RFC } from '../src/lib/site.ts';

const repo = new URL('../../', import.meta.url);
const read = (path) => readFileSync(new URL(path, repo), 'utf8');
const esc = (version) => version.replaceAll('.', '\\.');
// Every version a document states ("**Version:** 0.1" in the RFC header,
// "*Version 0.1 · …*" in the footers), in full: 0.1.1 is never read as 0.1.
const statedVersions = (text) => [...text.matchAll(/Version:?\**\s*(\d+(?:\.\d+)*)/g)].map((m) => m[1]);

test('stated versions are read whole, from the header and the footer', () => {
  assert.deepEqual(statedVersions('**Version:** 0.1.1  \n…\n*RFC-0001 · Version 0.1 · Proposed*'), ['0.1.1', '0.1']);
  assert.deepEqual(statedVersions('*Version 0.10 · Open*'), ['0.10']);
});

for (const doc of [MANIFESTO, OCCE_RFC]) {
  test(`${doc.label}: source exists and every version it states is ${doc.version}`, () => {
    assert.ok(existsSync(new URL(doc.source, repo)), `${doc.source} is missing`);
    const stated = statedVersions(read(doc.source));
    assert.ok(stated.length > 0, `${doc.source} states no version`);
    assert.deepEqual([...new Set(stated)], [doc.version]);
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
