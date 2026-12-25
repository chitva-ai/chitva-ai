#!/usr/bin/env node
// Performance budget for the built site (run after `npm run build`).
//
// The site stays light by default: no JavaScript is required to read or use
// any page. The only external script on the home page is the small Origins
// controller; the 3D renderer is a separate chunk fetched only when a visitor
// opts in. This check fails the build if that ever drifts.
//
// Zero dependencies. Usage: node scripts/check-budget.mjs [distDir]

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { gzipSync } from 'node:zlib';

const dist = process.argv[2] ?? 'dist';
const KB = 1024;

/** Budgets in gzipped bytes unless noted. */
const BUDGET = {
  // Inline CSS + markup of one page (home: ~33.7 KB with Node 22, as CI measures it; almost full). Raised from 32 KB for the phone tab bar
  // (#40, ~0.8 KB): primary navigation on every page, inlined so it never waits on a request.
  htmlPerPage: 34 * KB,
  inlineScriptsPerPage: 5 * KB, // pre-paint theme/experience (~0.2 KB), theme menu (~1.2 KB), palette (~1.7 KB), minified (astro.config.mjs)
  initialJsPerPage: 4.25 * KB, // <script src> loaded on page load (home: Origins, pronunciation, section marker; ~4.1 KB, almost full). Raised from 4 KB for the line that fetches the visit statistics (ADR-0012)
  lazyChunk: 12 * KB, // any chunk not referenced by HTML (the 3D renderer)
  statistics: 4 * KB, // visit statistics, fetched after everything else (ADR-0012). Google's tag, ~162 KB, comes on top, only for people who said yes
  totalJs: 16.5 * KB, // every other .js file in dist, games apart
  gamePage: 14.25 * KB, // the script of a page under /play/, the whole game (Wheelsong: ~14.1 KB, almost full). Capped one by one, outside the site's total: no other page loads it
};

const gz = (buf) => gzipSync(buf, { level: 9 }).length;
const fmt = (n) => `${(n / KB).toFixed(1)} KB`;

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

const files = walk(dist);
const html = files.filter((f) => f.endsWith('.html'));
const js = files.filter((f) => f.endsWith('.js'));
const failures = [];
const rows = [];
const check = (label, actual, budget) => {
  const ok = actual <= budget;
  rows.push(`${ok ? 'ok  ' : 'FAIL'}  ${label.padEnd(44)} ${fmt(actual).padStart(9)}  / ${fmt(budget)}`);
  if (!ok) failures.push(label);
};

const referenced = new Set();
const games = new Set(); // scripts of pages under /play/
const pages = new Set(); // scripts of every other page
for (const page of html) {
  const source = readFileSync(page, 'utf8');
  const name = relative(dist, page);
  const game = name.startsWith(`play${sep}`);
  check(`${name}: HTML (gzip)`, gz(Buffer.from(source)), BUDGET.htmlPerPage);

  const inline = [...source.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)]
    .filter((m) => !/type="application\/ld\+json"/.test(m[0]))
    .map((m) => m[1])
    .join('');
  check(`${name}: inline scripts (gzip)`, gz(Buffer.from(inline)), BUDGET.inlineScriptsPerPage);

  let initial = 0;
  for (const m of source.matchAll(/<script[^>]*\bsrc="\/([^"]+)"/g)) {
    referenced.add(join(dist, m[1]));
    (game ? games : pages).add(join(dist, m[1]));
    initial += gz(readFileSync(join(dist, m[1])));
  }
  for (const m of source.matchAll(/<link[^>]*rel="modulepreload"[^>]*href="\/([^"]+)"/g)) {
    referenced.add(join(dist, m[1]));
    initial += gz(readFileSync(join(dist, m[1])));
  }
  check(`${name}: JS loaded on page load (gzip)`, initial, game ? BUDGET.gamePage : BUDGET.initialJsPerPage);
}

let total = 0;
for (const file of js) {
  const size = gz(readFileSync(file));
  if (games.has(file) && !pages.has(file)) continue;
  if (/analytics-[\w-]+\.js$/.test(file)) {
    check('visit statistics (gzip)', size, BUDGET.statistics);
    continue;
  }
  total += size;
  if (!referenced.has(file)) check(`lazy chunk ${relative(dist, file)}`, size, BUDGET.lazyChunk);
}
check('all other JavaScript, games apart (gzip)', total, BUDGET.totalJs);

console.log(rows.join('\n'));
if (failures.length) {
  console.error(`\nPerformance budget exceeded: ${failures.join('; ')}`);
  process.exit(1);
}
console.log('\nWithin budget.');
