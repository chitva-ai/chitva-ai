import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { STAGE_LINK_PREVIEW as P, withStageLinkPreview } from './link-preview';

const INDEX = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');

const content = (html: string, attribute: 'name' | 'property', key: string) =>
  html.match(new RegExp(`<meta\\s+${attribute}="${key}"\\s+content="([^"]*)"`))?.[1];

test('/stage gets its own link preview in the real index.html', () => {
  const html = withStageLinkPreview(INDEX);
  const escaped = (v: string) => v.replaceAll('&', '&amp;').replaceAll('"', '&quot;');
  assert.equal(html.match(/<title>([^<]*)<\/title>/)?.[1], P.title);
  assert.equal(content(html, 'name', 'description'), escaped(P.description));
  assert.equal(content(html, 'property', 'og:title'), escaped(P.cardTitle));
  assert.equal(content(html, 'property', 'og:description'), escaped(P.description));
  assert.equal(content(html, 'property', 'og:url'), P.url);
  assert.equal(content(html, 'property', 'og:site_name'), P.siteName);
  assert.equal(content(html, 'property', 'og:image'), P.image);
  assert.equal(content(html, 'property', 'og:image:alt'), escaped(P.imageAlt));
  assert.equal(html.match(/<link\s+rel="canonical"\s+href="([^"]*)"/)?.[1], P.url);
});

test('only the preview tags change', () => {
  const html = withStageLinkPreview(INDEX);
  // The card's size and type, the theme script and the app root are untouched.
  for (const kept of ['og:image:width" content="1200"', 'og:image:height" content="630"', 'twitter:card" content="summary_large_image"', "localStorage.getItem('chitva-ai-map-theme')", 'id="root"']) {
    assert.ok(html.includes(kept), kept);
  }
  assert.equal(html.split('\n').length, INDEX.split('\n').length);
  assert.ok(!html.includes('https://app.chitvaai.com/"'), 'no map address left');
});
