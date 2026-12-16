// What `npm run connect` prints must survive upgrades and work on each system.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
// @ts-expect-error plain JavaScript: it must load on Node versions that cannot run TypeScript
import { nodeIsSupported } from '../bin/preflight.mjs';
// @ts-expect-error plain JavaScript, as above
import { desktopConfigPath, shellQuote, stableNodePath } from '../scripts/paths.mjs';

test('Node versions that can run the sources directly are accepted, others refused', () => {
  for (const v of ['v22.18.0', 'v22.23.5', 'v23.6.0', 'v24.0.0', 'v26.14.0']) assert.equal(nodeIsSupported(v), true, v);
  for (const v of ['v18.20.0', 'v20.19.0', 'v22.17.1', 'v23.5.0']) assert.equal(nodeIsSupported(v), false, v);
});

test('the printed Node path is one that survives an upgrade, when there is one', { skip: process.platform === 'win32' }, () => {
  const cellar = '/opt/homebrew/Cellar/node/26.1.0/bin/node';
  const links: Record<string, string> = { '/opt/homebrew/bin/node': cellar, '/tmp/fnm_multishells/1/bin/node': cellar, '/usr/bin/node': '/usr/bin/node', [cellar]: cellar };
  const realpath = (p: string) => {
    if (!links[p]) throw new Error('ENOENT');
    return links[p];
  };
  const search = (...dirs: string[]) => dirs.join(path.delimiter);
  assert.equal(stableNodePath(cellar, search('/tmp/fnm_multishells/1/bin', '/usr/bin', '/opt/homebrew/bin'), realpath), '/opt/homebrew/bin/node');
  assert.equal(stableNodePath(cellar, search('/usr/bin', './relative'), realpath), cellar, 'never a different Node');
});

test('the printed command treats a path as text, whatever the folder is called', { skip: process.platform === 'win32' }, () => {
  for (const p of ['/a b/node', "/it's/node", '/$(echo no)/`echo no`/"x"/$HOME']) {
    assert.equal(spawnSync('sh', ['-c', `printf %s ${shellQuote(p)}`], { encoding: 'utf8' }).stdout, p);
  }
});

test('on Windows it follows PowerShell, where single quotes keep $ and ` literal', () => {
  assert.equal(shellQuote('C:\\Program Files\\$env\\node.exe', 'win32'), "'C:\\Program Files\\$env\\node.exe'");
  assert.equal(shellQuote("C:\\it's", 'win32'), "'C:\\it''s'");
  assert.equal(shellQuote('C:\\O\u2019Brien', 'win32'), "'C:\\O\u2019\u2019Brien'", 'PowerShell reads a curly apostrophe as a quote');
});

test('Claude Desktop configuration paths', () => {
  assert.equal(desktopConfigPath('darwin', '/Users/a'), '/Users/a/Library/Application Support/Claude/claude_desktop_config.json');
  assert.equal(desktopConfigPath('win32', 'C:\\Users\\a', 'C:\\Users\\a\\AppData\\Roaming'), 'C:\\Users\\a\\AppData\\Roaming\\Claude\\claude_desktop_config.json');
  assert.equal(desktopConfigPath('linux', '/home/a'), '/home/a/.config/Claude/claude_desktop_config.json');
});
