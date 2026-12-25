import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const layout = read('src/layouts/BaseLayout.astro');
const note = read('public/day-note.js');

/** What a page gets on a day in December: the note itself, or the line above a game's title. */
function shows(date, { game = false, closed = {} } = {}) {
  const got = [];
  const title = { insertAdjacentHTML: (_, html) => got.push(html) };
  const aside = { setAttribute() {}, querySelector: () => ({ addEventListener() {} }), set innerHTML(html) { got.push(html); } };
  const document = { head: { insertAdjacentHTML() {} }, body: { append() {} }, querySelector: () => (game ? title : null), createElement: () => aside };
  const day = class extends Date { constructor() { super(2026, 11, date, 12); } };
  new Function('document', 'localStorage', 'Date', note)(document, { getItem: (key) => closed[key] ?? null }, day);
  return got.join('');
}

test('the note is asked for from 22 to 26 December, and on no other day', () => {
  const [, rule] = layout.match(/if \((.+)\) import\('\/day-note\.js'\)/);
  const asks = new Function('d', `return ${rule}`);
  const days = [];
  for (let d = new Date(2026, 0, 1, 12); d.getFullYear() === 2026; d.setDate(d.getDate() + 1)) {
    if (asks(d)) days.push(`${d.getDate()}/${d.getMonth() + 1}`);
  }
  assert.deepEqual(days, ['22/12', '23/12', '24/12', '25/12', '26/12']);
});

test('National Mathematics Day until the 24th, and Christmas on the 25th and 26th', () => {
  for (const date of [22, 23, 24]) assert.match(shows(date), /href="\/play\/wheelsong".*Happy National Mathematics Day/);
  for (const date of [25, 26]) assert.match(shows(date), /href="\/play\/pinechime".*Merry Christmas/);
  assert.match(shows(25, { game: true }), /^<p class="day day-line">.*Merry Christmas<\/p>$/, 'one line in a game');
});

test('closing one note does not close the other', () => {
  const closed = { 'chitvaai-mathematics-day': '2026' };
  assert.equal(shows(24, { closed }), '');
  assert.match(shows(25, { closed }), /Merry Christmas/);
  assert.equal(shows(25, { closed: { 'chitvaai-christmas': '2026' } }), '');
  assert.match(shows(25, { closed: { 'chitvaai-christmas': '2025' } }), /Merry Christmas/, 'and it is back a year later');
});
