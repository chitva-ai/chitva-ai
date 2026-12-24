/** The playground: every game keeps its registry's promises, and the question finds a fitting one. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { GAMES, LIVE, SHOWN } from '../src/games/registry.ts';
import { suggest, understand } from '../src/games/discover.ts';
import * as dawnline from '../src/games/dawnline/night.ts';
import * as wheelsong from '../src/games/wheelsong/skies.ts';
import { named } from '../src/games/shared.ts';
import { song } from '../src/games/pinechime/song.ts';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const first = (said, tried) => suggest(said, LIVE, tried)[0]?.id;

test('every game has a page, a picture and an address that search engines know', () => {
  const sitemap = read('public/sitemap.xml');
  assert.ok(sitemap.includes('<loc>https://chitvaai.com/play</loc>'));
  assert.equal(new Set(GAMES.map((g) => g.id)).size, GAMES.length);
  for (const { id, status } of GAMES) {
    assert.ok(existsSync(new URL(`../src/pages/play/${id}.astro`, import.meta.url)), `${id} has a page`);
    assert.ok(existsSync(new URL(`../src/games/${id}/Preview.astro`, import.meta.url)), `${id} has a Preview.astro`);
    assert.equal(sitemap.includes(`/play/${id}<`), status === 'live', `${id} is in the sitemap when it is live, and only then`);
  }
});

test('every way into a game is a button on its title screen, and has reasons worth giving', () => {
  for (const { id, ways, explores } of GAMES) {
    const page = read(`src/pages/play/${id}.astro`);
    assert.ok(ways.length > 0 && explores.length > 0 && explores.length <= 3);
    for (const way of ways) {
      assert.ok(page.includes(`id="${way.id}"`) || (page.includes('id={l.id}') && page.includes(`id: '${way.id}'`)), `${id}#${way.id} is on the page`);
      assert.ok(way.good.length > 0);
      for (const [, reason] of way.good) assert.match(reason, /[.?]$/, `a whole sentence: ${reason}`);
    }
  }
});

test('pictures on one page never share an id', () => {
  const ids = GAMES.flatMap(({ id }) => [...read(`src/games/${id}/Preview.astro`).matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
  assert.equal(new Set(ids).size, ids.length);
});

test('the newest game leads on the hub, and answers do not depend on that', () => {
  assert.equal(SHOWN[0], LIVE.at(-1));
  assert.deepEqual(SHOWN.slice(1), LIVE.slice(0, -1));
  const [page, script] = [read('src/pages/play/index.astro'), read('src/scripts/play.ts')];
  assert.match(page, /SHOWN\.map\(\(game\) => \(\{ \.\.\.game, listed: LIVE\.indexOf\(game\)/);
  assert.match(script, /\.sort\(\(a, b\) => a\.listed - b\.listed\)/);
});

test('what people say leads to a way in that fits', () => {
  for (const [said, ways] of [
    ['I want to challenge my thinking', ['dawnline#advanced', 'wheelsong#advanced']],
    ['the hardest thing you have', ['dawnline#expert', 'wheelsong#expert']],
    ['something creative and relaxing', ['wheelsong#free']],
    ['I want to explore mathematics differently', ['wheelsong#beginner']],
    ['experiment with music and art', ['wheelsong#free']],
    ['I have five minutes and want to learn something interesting', ['wheelsong#lesson']],
    ['tired after a long day', ['wheelsong#free']],
    ['something for my kids', ['dawnline#beginner', 'wheelsong#beginner']],
    ['stars and flowers', ['wheelsong#free']],
    ['kolam', ['dawnline#beginner']],
    ['wheelsong', ['wheelsong#lesson']],
    ['something about computers', ['pinechime#beginner']],
    ['algorithms', ['pinechime#beginner']],
    ['a snowman', ['pinechime#beginner', 'pinechime#free']],
    ['bells for christmas', ['pinechime#beginner', 'pinechime#free']],
  ]) assert.ok(ways.includes(first(said)), `"${said}" gave ${first(said)}`);
});

test('a refusal is heard, and stops where the sentence turns', () => {
  assert.deepEqual(understand('no maths, just music').no, ['maths']);
  assert.deepEqual(understand('no maths, just music').yes, ['music']);
  assert.deepEqual(understand('anything but maths').no, ['maths']);
  assert.deepEqual(understand('not too hard').yes, ['easy'], 'not wanting hard is wanting easy');
  assert.deepEqual(understand("I don't know"), { yes: [], no: [], open: true, words: [] });
  for (const s of suggest('no maths please', LIVE)) assert.ok(!s.way.good.some(([mood]) => mood === 'maths'), s.id);
});

test('it says so when nothing here fits, and never fails on odd input', () => {
  for (const said of ['¿?', '<b>', '🙂', '...']) assert.doesNotThrow(() => suggest(said, LIVE));
  for (const said of ['', '   ', 'chess with friends', 'football', 'a car', 'a'.repeat(5000)]) assert.deepEqual(suggest(said, LIVE), [], said.slice(0, 20));
});

test('anything goes: an open wish always finds a game, and starts no one at the deep end', () => {
  for (const said of ['a surprise', 'surprise me with something unexpected', 'I want to play a game', 'bored', 'whatever']) {
    for (let i = 0; i < 50; i++) {
      const [s] = suggest(said, LIVE);
      assert.ok(s, said);
      assert.ok(!['challenge', 'expert'].includes(s.way.good[0][0]), `${said} gave ${s.id}`);
    }
  }
});

test('ways already tried come last, and are still there', () => {
  const all = suggest('something calm', LIVE).map((s) => s.id);
  assert.ok(all.length > 1);
  const next = suggest('something calm', LIVE, [all[0]]).map((s) => s.id);
  assert.equal(next[0], all[1]);
  assert.equal(next.at(-1), all[0]);
});

test('every suggestion the page offers has an answer, and each explains itself', () => {
  const sayings = read('src/pages/play/index.astro').match(/const sayings = \[(.+)\];/)[1].match(/'[^']+'/g).map((s) => s.slice(1, -1));
  assert.ok(sayings.length >= 4 && sayings.length <= 7, 'a few, not a menu');
  for (const said of sayings) {
    const found = suggest(said, LIVE);
    assert.ok(found.length > 1, `"${said}" has a second answer`);
    for (const s of found) assert.ok(s.why.length > 10);
  }
});

test('a new game is found from its entry alone', () => {
  const words = { ...LIVE[0], id: 'words', name: 'Wordtide', keywords: 'game language letters', explores: ['Language'], ways: [{ id: 'start', play: 'Play Wordtide', good: [['calm', 'Letters drift in with the tide.']] }] };
  assert.equal(suggest('words and language', [...LIVE, words])[0].id, 'words#start');
  assert.ok(suggest('something calm', [...LIVE, words]).some((s) => s.id === 'words#start'));
});

test('what someone types on /play cannot leave the device, even if the script never loads', () => {
  const page = read('src/pages/play/index.astro');
  assert.match(page, /<form data-form method="dialog">/);
  assert.doesNotMatch(page.match(/<input id="say"[^>]*>/)[0], / name=/);
});

test('the video for link previews is one that apps can play, and the picture is there for the rest', () => {
  const layout = read('src/layouts/BaseLayout.astro');
  assert.ok(layout.indexOf('"og:video"') > 0 && layout.indexOf('"og:video"') < layout.indexOf('"og:image"'));
  const [, src, width, height] = read('src/pages/play/index.astro').match(/video: \{ src: '([^']+)', width: (\d+), height: (\d+) \}/);
  const video = readFileSync(new URL(`../public${src}`, import.meta.url));
  const picture = readFileSync(new URL('../public/og-play.jpg', import.meta.url));
  // Apple's Messages fetches at most 10 MB for one preview, the icon and picture included (TN3156).
  assert.ok(video.length + picture.length < 8e6, `${video.length} bytes of video`);
  assert.ok(video.indexOf('moov') < video.indexOf('mdat'), 'it can start before it has all arrived');
  const at = video.indexOf('avc1') + 28; // H.264, and its size in the sample entry
  assert.deepEqual([video.readUInt16BE(at), video.readUInt16BE(at + 2)], [Number(width), Number(height)]);
});

test('a round with a name travels in the address, and older addresses still work', () => {
  assert.match(read('src/pages/play/index.astro'), /<input id="round" name="round"/);
  const games = { dawnline: [dawnline.named, dawnline.doorstep], wheelsong: [wheelsong.named, wheelsong.sky], pinechime: [named, song] };
  assert.deepEqual(Object.keys(games).sort(), GAMES.filter((g) => g.rounds).map((g) => g.id).sort());
  for (const [id, [named, first]] of Object.entries(games)) {
    const start = (search) => JSON.stringify(first('advanced', named(search), 0));
    assert.equal(named('?round=orchid'), 'orchid', id);
    assert.equal(named('?night=orchid'), 'orchid', id);
    assert.equal(named('?round=Grandma%E2%80%99s+garden'), 'Grandma’s garden', id);
    assert.equal(named(`?round=${'a'.repeat(50)}`).length, 40, id);
    assert.ok(!named('') && !named('?round='), `${id}: no name, no named round`);
    assert.equal(start('?night=orchid'), start('?round=orchid'), `${id}: an older address opens the same round`);
    assert.notEqual(start('?round=orchid'), start('?round=lotus'), id);
    assert.match(read(`src/games/${id}/game.ts`), /= named\(location\.search\)/, id);
  }
});
