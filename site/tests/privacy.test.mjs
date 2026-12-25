import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('/privacy can be found from every page, and is in the sitemap', () => {
  assert.ok(read('src/components/SiteFooter.astro').includes('href="/privacy"'));
  assert.ok(read('public/sitemap.xml').includes('https://chitvaai.com/privacy<'));
});

test('/privacy promises what the code does', () => {
  const [, days] = read('../packages/analytics/analytics.ts').match(/const DAYS = (\d+)/);
  const page = read('src/pages/privacy.astro');
  assert.equal(page.match(/\b(\d+) days/g).length, 2);
  for (const said of page.match(/\b(\d+) days/g)) assert.equal(said, `${days} days`);
});

test('no page loads anything from Google by itself', () => {
  assert.ok(!/googletagmanager|google-analytics/.test(read('src/layouts/BaseLayout.astro')));
});
