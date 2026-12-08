// Unit tests for the HTML transforms applied to the rendered docs/ Markdown.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wrapTables, splitIntro } from '../src/lib/markdown.ts';

test('tables are wrapped in a focusable region named after the heading above them', () => {
  const html = '<h2 id="a">6. The <em>hybrid</em> model</h2><p>x</p><table><tr><td>1</td></tr></table><h3>Next</h3><table class="t"><tr><td>2</td></tr></table>';
  const out = wrapTables(html);
  assert.match(out, /<div class="table-region" role="region" tabindex="0" aria-label="Table: 6. The hybrid model"><table><tr>/);
  assert.match(out, /aria-label="Table: Next"><table class="t">/);
  assert.equal((out.match(/class="table-region"/g) ?? []).length, 2);
});

test('labels stay valid attributes', () => {
  const out = wrapTables('<h2>Say "hi" &amp; R&D</h2><table></table>');
  assert.match(out, /aria-label="Table: Say &quot;hi&quot; &amp; R&amp;D"/);
});

test('a table before any heading still gets a name', () => {
  assert.match(wrapTables('<table></table>'), /aria-label="Table"/);
});

test('the introduction ends at the first section or rule', () => {
  assert.deepEqual(splitIntro('<h1 id="t">Title</h1><p>Tagline</p><h2>One</h2><p>x</p>'), {
    intro: '<h1 id="t">Title</h1><p>Tagline</p>',
    body: '<h2>One</h2><p>x</p>',
  });
  assert.deepEqual(splitIntro('<h1>RFC</h1><p>Status</p><hr><h2>1. Abstract</h2>'), {
    intro: '<h1>RFC</h1><p>Status</p>',
    body: '<hr><h2>1. Abstract</h2>',
  });
  assert.deepEqual(splitIntro('<p>No title</p>'), { intro: '', body: '<p>No title</p>' });
  assert.deepEqual(splitIntro('<h1>Only</h1><p>x</p>'), { intro: '<h1>Only</h1><p>x</p>', body: '' });
});
