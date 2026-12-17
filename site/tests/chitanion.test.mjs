// /chitanion shows commands and a message that also live in mcp/. If they
// differ, a visitor's setup fails in a way we would not see.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CLAUDE_CODE, CLAUDE_CODE_REMOTE, DESKTOP_CONFIG, FIRST_MESSAGE, INSTALL, REMOTE_URL } from '../src/lib/chitanion.ts';

const repo = new URL('../../', import.meta.url);
const read = (path) => readFileSync(new URL(path, repo), 'utf8');

test('the page and mcp/README.md give the same setup', () => {
  const readme = read('mcp/README.md');
  for (const text of [REMOTE_URL, CLAUDE_CODE_REMOTE, INSTALL, CLAUDE_CODE, DESKTOP_CONFIG, FIRST_MESSAGE]) assert.ok(readme.includes(text), text);
});

test('the hosted address is the one the server advertises in its card', () => {
  assert.ok(read('mcp/src/http.ts').includes(`export const REMOTE_URL = '${REMOTE_URL}';`));
  assert.match(CLAUDE_CODE_REMOTE, /^claude mcp add --transport http /);
});

test('the first message is the one the server offers as its start prompt', () => {
  assert.ok(read('mcp/src/server.ts').includes(`'${FIRST_MESSAGE}'`));
});

test('the commands use scripts and files that exist, and the configuration is valid JSON', () => {
  const { scripts } = JSON.parse(read('mcp/package.json'));
  for (const [, name] of INSTALL.matchAll(/npm run (\S+)/g)) assert.ok(scripts[name], name);
  assert.ok(read('mcp/bin/chitanion-mcp.mjs'));
  assert.match(CLAUDE_CODE, /\/bin\/chitanion-mcp\.mjs"$/);
  assert.match(JSON.parse(DESKTOP_CONFIG).mcpServers.chitanion.args[0], /\/mcp\/bin\/chitanion-mcp\.mjs$/);
});

test('the required Node version is the one mcp/ declares', () => {
  const needs = JSON.parse(read('mcp/package.json')).engines.node.match(/\d+\.\d+/)[0];
  assert.ok(read('site/src/pages/chitanion.astro').includes(`Node.js</a> ${needs} or newer`), needs);
});

test('the page is in the sitemap', () => {
  assert.ok(read('site/public/sitemap.xml').includes('https://chitvaai.com/chitanion<'));
});
