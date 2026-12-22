import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const layout = readFileSync(new URL('../src/layouts/BaseLayout.astro', import.meta.url), 'utf8');

test('the Mathematics Day note is asked for on 22 to 24 December, and on no other day', () => {
  const [, rule] = layout.match(/if \((.+)\) import\('\/mathematics-day\.js'\)/);
  const asks = new Function('d', `return ${rule}`);
  const days = [];
  for (let d = new Date(2026, 0, 1, 12); d.getFullYear() === 2026; d.setDate(d.getDate() + 1)) {
    if (asks(d)) days.push(`${d.getDate()}/${d.getMonth() + 1}`);
  }
  assert.deepEqual(days, ['22/12', '23/12', '24/12']);
  assert.ok(existsSync(new URL('../public/mathematics-day.js', import.meta.url)));
});
