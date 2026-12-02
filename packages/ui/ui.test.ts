import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Button, IconButton, KindTag, MenuItem, Wordmark } from './components';

const here = path.dirname(fileURLToPath(import.meta.url));
const css = readFileSync(path.join(here, 'tokens.css'), 'utf8');
const spec = readFileSync(path.join(here, '../../docs/design/DESIGN.md'), 'utf8');

/* ── parsing helpers ─────────────────────────────────────────────────── */

function block(source: string, startMarker: string): string {
  const start = source.indexOf(startMarker);
  assert.ok(start >= 0, `missing block ${startMarker}`);
  const open = source.indexOf('{', start + startMarker.length - 1);
  let depth = 0;
  for (let i = open; i < source.length; i++) {
    if (source[i] === '{') depth++;
    if (source[i] === '}' && --depth === 0) return source.slice(open + 1, i);
  }
  throw new Error(`unterminated block ${startMarker}`);
}

function hexVars(body: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of body.matchAll(/(--[a-z-]+):\s*(#[0-9A-Fa-f]{6})\s*;/g)) out[m[1]] = m[2].toUpperCase();
  return out;
}

function specTable(heading: string): Record<string, string> {
  const start = spec.indexOf(heading);
  assert.ok(start >= 0, `spec heading ${heading}`);
  const section = spec.slice(start, spec.indexOf('\n### ', start + heading.length) >>> 0 || undefined);
  const out: Record<string, string> = {};
  for (const m of section.matchAll(/\|\s*`(--[a-z-]+)`\s*\|\s*`(#[0-9A-Fa-f]{6})`/g)) out[m[1]] = m[2].toUpperCase();
  return out;
}

const light = hexVars(block(css, ':root {'));
const dark = hexVars(block(css, ".dark {"));
const darkMedia = hexVars(block(block(css, '@media (prefers-color-scheme: dark) {').replace(/^\s*/, ''), ":root:not([data-theme='light']):not(.light) {"));

/* ── parity ──────────────────────────────────────────────────────────── */

test('light tokens match DESIGN.md light table exactly', () => {
  const table = specTable('### Light Mode');
  assert.ok(Object.keys(table).length >= 13, 'spec table parsed');
  for (const [name, hex] of Object.entries(table)) assert.equal(light[name], hex, `${name} (light)`);
});

test('dark tokens match DESIGN.md dark table exactly', () => {
  const table = specTable('### Dark Mode');
  assert.ok(Object.keys(table).length >= 13, 'spec table parsed');
  for (const [name, hex] of Object.entries(table)) assert.equal(dark[name], hex, `${name} (dark)`);
});

test('OS-preference dark block is identical to the explicit dark block', () => {
  assert.deepEqual(darkMedia, dark);
});

/* ── contrast (WCAG 2.x) ─────────────────────────────────────────────── */

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const ratio = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const requirements: Array<[fg: string, bg: string, min: number, why: string]> = [
  ['--ink-primary', '--bg-surface', 4.5, 'body text on surfaces'],
  ['--ink-primary', '--bg-canvas', 4.5, 'body text on canvas'],
  ['--ink-secondary', '--bg-canvas', 4.5, 'metadata text on canvas'],
  ['--ink-secondary', '--bg-surface', 4.5, 'metadata text on surfaces'],
  ['--ink-secondary', '--bg-subtle', 4.5, 'metadata on hover/pills'],
  ['--on-accent', '--accent-primary', 4.5, 'labels on AI action fills'],
  ['--on-ink', '--ink-primary', 4.5, 'labels on primary fills'],
  ['--ink-muted', '--bg-canvas', 3, 'non-text glyphs and connectors'],
  ['--accent-primary', '--bg-canvas', 3, 'AI indicators (non-text / large text)'],
  ['--ink-primary', '--bg-subtle', 3, 'focus ring on subtle backgrounds'],
];

for (const [mode, vars] of [['light', light], ['dark', dark]] as const) {
  for (const [fg, bg, min, why] of requirements) {
    test(`contrast ${mode}: ${fg} on ${bg} ≥ ${min}:1 (${why})`, () => {
      assert.ok(vars[fg] && vars[bg], `tokens present: ${fg}, ${bg}`);
      const r = ratio(vars[fg], vars[bg]);
      assert.ok(r >= min, `${r.toFixed(2)}:1 < ${min}:1`);
    });
  }
}

/* ── components ──────────────────────────────────────────────────────── */

const html = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el);

test('IconButton exposes its label as the accessible name and hides the icon', () => {
  const out = html(createElement(IconButton, { label: 'Zoom in', icon: createElement('svg'), pressed: true }));
  assert.match(out, /aria-label="Zoom in"/);
  assert.match(out, /aria-pressed="true"/);
  assert.match(out, /type="button"/);
  assert.match(out, /<span aria-hidden="true"[^>]*><svg/);
});

test('Button defaults to type=button and applies variant classes', () => {
  const out = html(createElement(Button, { variant: 'accent', size: 'sm' }, 'Accept'));
  assert.match(out, /type="button"/);
  assert.match(out, /class="cv-button cv-button--accent cv-button--sm"/);
});

test('MenuItem renders description and shortcut hint', () => {
  const out = html(createElement(MenuItem, { description: 'Jump anywhere', shortcut: '⌘K', active: true }, 'Search'));
  assert.match(out, /data-active="true"/);
  assert.match(out, /cv-menu-item__description">Jump anywhere/);
  assert.match(out, /<kbd class="cv-kbd">⌘K<\/kbd>/);
});

test('KindTag and Wordmark carry semantic classes', () => {
  assert.match(html(createElement(KindTag, { kind: 'insight' })), /cv-kind-tag--insight">insight/);
  assert.match(html(createElement(Wordmark)), /Chitvá<span class="cv-wordmark__ai">ài<\/span>/);
});
