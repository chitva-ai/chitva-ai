#!/usr/bin/env node
// chit: the Chitváài contributor CLI. See AGENTS.md and docs/decisions/0004-*.md.
//
// Zero dependencies (Node built-ins only), so it runs before `npm ci` on
// macOS, Linux and Windows. It is thin orchestration over npm, git and gh:
// keep product logic out of here, and add a command only for friction that
// real contributions have hit more than once.
//
// Run it through npm (`npm run setup | doctor | check`, `npm run chit -- <cmd>`)
// or `node scripts/chit.mjs <cmd>`. Do not use `npx chit`: an unrelated
// package with that name exists on the npm registry.

import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { nodeIsSupported as nodeRunsMcp } from '../mcp/bin/preflight.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = path.join(ROOT, 'site');
const MCP = path.join(ROOT, 'mcp');
const REPO = 'chitva-ai/chitva-ai';
const IS_WIN = process.platform === 'win32';
const PLACEHOLDER_KEY = 'MY_GEMINI_API_KEY';
const DEFAULT_PORT = 3000;

// ---------------------------------------------------------------------------
// Pure helpers (exported for scripts/chit.test.ts)
// ---------------------------------------------------------------------------

/** Major version from "v22.3.0", "22", ">=22" or "^22.1". NaN if none. */
export function majorOf(version) {
  const m = String(version ?? '').match(/(\d+)/);
  return m ? Number(m[1]) : Number.NaN;
}

/** True when `nodeVersion` satisfies an engines range of the form ">=N". */
export function meetsEngine(nodeVersion, range) {
  const need = majorOf(range);
  return Number.isNaN(need) || majorOf(nodeVersion) >= need;
}

/** Minimal .env parser: KEY=VALUE lines, optional quotes and `export`. */
export function parseDotenv(text) {
  const out = {};
  for (const raw of String(text ?? '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const m = line.match(/^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (!m) continue;
    let value = m[2].trim();
    // A quoted value may be followed by a comment; `#` inside quotes is kept.
    const quoted = value.match(/^(['"])(.*?)\1\s*(?:#.*)?$/);
    value = quoted ? quoted[2] : value.replace(/\s+#.*$/, '');
    out[m[1]] = value;
  }
  return out;
}

/**
 * Where the server would get GEMINI_API_KEY from, mirroring dotenv: a variable
 * already in the environment wins over .env, even when it is empty. Never
 * returns the value itself.
 */
export function keyStatus(envValue, dotenvValues) {
  const pick = (v) => (!v ? 'missing' : v === PLACEHOLDER_KEY ? 'placeholder' : 'set');
  if (envValue !== undefined) return { state: pick(envValue), source: 'environment' };
  if (dotenvValues && 'GEMINI_API_KEY' in dotenvValues) {
    return { state: pick(dotenvValues.GEMINI_API_KEY), source: '.env' };
  }
  return { state: 'missing', source: 'none' };
}

/** Which optional check groups a set of changed paths affects. */
export function classifyChanges(files) {
  const norm = files.map((f) => f.replaceAll('\\', '/'));
  // The site imports packages/ui/tokens.css and components.css and packages/analytics/
  // (ADR-0012), and renders docs/MANIFESTO.md and docs/rfcs/ at build time (ADR-0005).
  const SITE_INPUTS = ['site/', 'packages/ui/', 'packages/analytics/', 'docs/rfcs/'];
  // Chitanion MCP answers from these documents, and its tests check the parts
  // it relies on, so editing one can break it (ADR-0006).
  const MCP_INPUTS = ['mcp/', 'docs/rfcs/', 'docs/community/'];
  const MCP_DOCS = ['docs/MANIFESTO.md', 'docs/STRATEGY.md', 'docs/ROADMAP.md', 'CONTRIBUTING.md'];
  return {
    site: norm.some((f) => SITE_INPUTS.some((p) => f.startsWith(p)) || f === 'docs/MANIFESTO.md'),
    mcp: norm.some((f) => MCP_INPUTS.some((p) => f.startsWith(p)) || MCP_DOCS.includes(f)),
  };
}

const HEX = /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b/;
// Functional CSS colour notations (CSS Color 4). Named colours are not
// matched: words like "red" or "white" appear in prose and identifiers.
const ANY_COLOUR = /#[0-9a-fA-F]{3,8}\b|(?<![\w-])(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/;

/**
 * Raw colour values outside the design tokens. App code (`src/`, ui
 * components) may not use hex (CONTRIBUTING "Design-system rule"); the
 * website, and the note shared by both, may not use any raw colour (site/README). `packages/ui/tokens.css`
 * is where values live and is never scanned.
 */
export function colourRuleFor(relPath) {
  const p = relPath.replaceAll('\\', '/');
  if (p.startsWith('site/src/') || p.startsWith('packages/analytics/')) return ANY_COLOUR;
  if (/^src\/.*\.(tsx?|css)$/.test(p)) return HEX;
  if (/^packages\/ui\/(components\.(tsx|css)|tailwind\.css)$/.test(p)) return HEX;
  return null;
}

export function findColourViolations(relPath, text) {
  const rule = colourRuleFor(relPath);
  if (!rule) return [];
  const hits = [];
  String(text).split(/\r?\n/).forEach((line, i) => {
    const t = line.trim();
    // Comment lines only: a CSS universal selector (`* { … }`) is still checked.
    if (t.startsWith('//') || t.startsWith('/*') || (t.startsWith('*') && !t.includes('{'))) return;
    if (rule.test(line)) hits.push({ file: relPath, line: i + 1, text: t.slice(0, 120) });
  });
  return hits;
}

/** Commits (from `git log --format=%h%x1f%s%x1f%B%x1e`) without a DCO sign-off. */
export function unsignedCommits(gitLogOutput) {
  return String(gitLogOutput)
    .split('\x1e')
    .map((r) => r.trim())
    .filter(Boolean)
    .map((r) => {
      const [sha, subject, body = ''] = r.split('\x1f');
      return { sha, subject, signed: /^Signed-off-by: .+/m.test(body) };
    });
}

/**
 * Pass/fail counts from node:test output. Node 22 prints TAP ("# pass 3")
 * when stdout is not a terminal; Node 23+ prints the spec reporter ("ℹ pass 3").
 */
export function testCounts(output) {
  const count = (name) => {
    const m = String(output).match(new RegExp(`^\\s*(?:ℹ|#) ${name} (\\d+)\\s*$`, 'm'));
    return m ? Number(m[1]) : undefined;
  };
  return { pass: count('pass'), fail: count('fail') };
}

/** Lines worth showing when a step fails: drop passing-test noise. */
export function failureLines(output, max = 60) {
  return String(output)
    .trim()
    .split('\n')
    .filter((l) => !/^\s*✔/.test(l) && !/^\s*ok \d+ /.test(l))
    .slice(-max);
}

/** A Conventional-Commits-style branch name for an issue. */
export function branchFor(number, title, labels = []) {
  const names = labels.map((l) => (typeof l === 'string' ? l : l.name));
  const byLabel = [
    ['bug', 'fix'],
    ['documentation', 'docs'],
    ['performance', 'perf'],
    ['tech-debt', 'refactor'],
    ['testing', 'test'],
  ];
  const type = byLabel.find(([label]) => names.includes(label))?.[1] ?? 'feat';
  const slug = String(title)
    .toLowerCase()
    .replace(/^first contribution:\s*/, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .split('-')
    .slice(0, 6)
    .join('-');
  return `${type}/${number}-${slug}`;
}

/**
 * Every package (direct and transitive) whose installed version differs from
 * package-lock.json. `hidden` is npm's record of what it installed,
 * node_modules/.package-lock.json. Optional packages for other platforms are
 * never installed, so their absence is not drift. `exists(key)` checks that a
 * recorded package is still on disk: npm's record survives a deleted folder.
 * @param {(key: string) => boolean} [exists]
 */
export function lockDrift(lock, hidden, exists = () => true) {
  if (!hidden?.packages) return [{ name: 'node_modules/.package-lock.json', want: 'present', have: 'missing' }];
  const drift = [];
  for (const [key, entry] of Object.entries(lock?.packages ?? {})) {
    if (!key.startsWith('node_modules/')) continue;
    const name = key.slice('node_modules/'.length);
    const got = hidden.packages[key];
    if (!got) {
      if (!entry.optional) drift.push({ name, want: entry.version, have: 'missing' });
    } else if (entry.version && got.version !== entry.version) {
      drift.push({ name, want: entry.version, have: got.version });
    } else if (!exists(key)) {
      drift.push({ name, want: entry.version ?? 'present', have: 'missing' });
    }
  }
  return drift;
}

// ---------------------------------------------------------------------------
// Output
// ---------------------------------------------------------------------------

const useColour = process.stdout.isTTY && !process.env.NO_COLOR;
const paint = (code) => (s) => (useColour ? `\x1b[${code}m${s}\x1b[0m` : s);
const green = paint(32);
const yellow = paint(33);
const red = paint(31);
const dim = paint(2);
const bold = paint(1);
const MARK = { ok: green('✓'), warn: yellow('!'), fail: red('✗'), info: dim('·'), skip: dim('–') };

function line(level, label, detail = '') {
  console.log(`${MARK[level]} ${label.padEnd(12)} ${detail}`);
}

const secs = (ms) => `${(ms / 1000).toFixed(1)}s`;

// ---------------------------------------------------------------------------
// Process helpers
// ---------------------------------------------------------------------------

/** Quote one argument for cmd.exe (Windows only). */
export function winQuote(arg) {
  return /[\s"&|<>^]/.test(arg) ? `"${arg.replaceAll('"', '""')}"` : arg;
}

function run(cmd, args, { cwd = ROOT, stream = false, env } = {}) {
  const startedAt = Date.now();
  const options = {
    cwd,
    env: env ?? process.env,
    encoding: 'utf8',
    stdio: stream ? 'inherit' : 'pipe',
    maxBuffer: 64 * 1024 * 1024,
  };
  // npm and gh are .cmd shims on Windows and need a shell there. Pass one
  // quoted command line, so arguments such as "good first issue" stay whole.
  const r = IS_WIN
    ? spawnSync([cmd, ...args.map(winQuote)].join(' '), { ...options, shell: true })
    : spawnSync(cmd, args, options);
  return {
    code: r.error ? 127 : (r.status ?? 1),
    out: `${r.stdout ?? ''}${r.stderr ?? ''}`,
    ms: Date.now() - startedAt,
  };
}

const has = (cmd) => run(cmd, ['--version']).code === 0;
const git = (...args) => run('git', args);

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

function depsStatus(dir) {
  const pkg = readJson(path.join(dir, 'package.json'));
  const lock = readJson(path.join(dir, 'package-lock.json'));
  if (!pkg) return { state: 'none' };
  if (!fs.existsSync(path.join(dir, 'node_modules'))) return { state: 'missing', drift: [] };
  const hidden = readJson(path.join(dir, 'node_modules', '.package-lock.json'));
  const drift = lockDrift(lock, hidden, (key) => fs.existsSync(path.join(dir, key)));
  return { state: drift.length ? 'drift' : 'ok', drift };
}

function portFree(port) {
  return new Promise((resolve) => {
    const srv = net.createServer();
    srv.once('error', () => resolve(false));
    srv.listen(port, () => srv.close(() => resolve(true)));
  });
}

function freePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.once('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

// ---------------------------------------------------------------------------
// doctor
// ---------------------------------------------------------------------------

async function doctor() {
  console.log(bold('chit doctor') + dim('  (diagnoses your environment; changes nothing)\n'));
  const pkg = readJson(path.join(ROOT, 'package.json')) ?? {};
  const engines = pkg.engines?.node ?? '>=22';
  const nvmrc = fs.existsSync(path.join(ROOT, '.nvmrc'))
    ? fs.readFileSync(path.join(ROOT, '.nvmrc'), 'utf8').trim()
    : '';
  let failures = 0;
  const fail = (label, detail) => {
    failures += 1;
    line('fail', label, detail);
  };

  if (!meetsEngine(process.version, engines)) {
    fail('node', `${process.version} is too old; this repo needs ${engines} (see .nvmrc)`);
  } else {
    const ci = nvmrc && majorOf(nvmrc) !== majorOf(process.version) ? dim(` (CI uses ${nvmrc})`) : '';
    line('ok', 'node', `${process.version}${ci}`);
  }

  const npm = run('npm', ['--version']);
  if (npm.code === 0) line('ok', 'npm', npm.out.trim());
  else fail('npm', 'not found; install Node.js from https://nodejs.org (npm ships with it)');

  if (!has('git')) {
    fail('git', 'not found; install git to commit and contribute');
  } else {
    const name = git('config', 'user.name').out.trim();
    const email = git('config', 'user.email').out.trim();
    if (name && email) line('ok', 'git', `identity set (${name}); sign off commits with git commit -s`);
    else line('warn', 'git', 'user.name/user.email not set; needed for commits and DCO sign-off');
  }

  const deps = depsStatus(ROOT);
  if (deps.state === 'ok') line('ok', 'deps', 'node_modules matches package-lock.json');
  else if (deps.state === 'missing') fail('deps', 'not installed; run: npm run setup');
  else {
    const list = deps.drift.slice(0, 3).map((d) => `${d.name} ${d.have}≠${d.want}`).join(', ');
    fail('deps', `out of date with the lockfile (${list}); run: npm run setup`);
  }

  const dotenvFile = path.join(ROOT, '.env');
  const dotenv = fs.existsSync(dotenvFile) ? parseDotenv(fs.readFileSync(dotenvFile, 'utf8')) : null;
  const key = keyStatus(process.env.GEMINI_API_KEY, dotenv);
  if (key.state === 'set') line('ok', 'gemini key', `set via ${key.source} (value not shown)`);
  else
    line(
      'info',
      'gemini key',
      `${key.state === 'placeholder' ? 'placeholder only' : 'not set'}: the canvas works; AI synthesis returns 503. ` +
        'Optional: put GEMINI_API_KEY in .env (free key: https://aistudio.google.com/apikey)'
    );

  const port = Number(process.env.PORT || DEFAULT_PORT);
  if (await portFree(port)) line('ok', 'port', `${port} is free for npm run dev`);
  else line('warn', 'port', `${port} is in use (another dev server?). Use PORT=${port + 1} npm run dev`);

  if (!has('gh')) line('info', 'gh', 'not installed (optional; used by `npm run chit -- task`)');
  else if (run('gh', ['auth', 'status']).code !== 0) line('info', 'gh', 'installed but not logged in: gh auth login');
  else line('ok', 'gh', 'installed and logged in');

  const site = depsStatus(SITE);
  if (site.state === 'ok') line('ok', 'site deps', 'installed');
  else line('info', 'site deps', 'not installed; only needed for site/ work: npm run setup -- --site');

  if (IS_WIN) line('info', 'windows', '`npm start` needs a POSIX shell: use npm run dev, or WSL (dev and check work as-is)');

  console.log();
  if (failures) {
    console.log(red(`${failures} problem${failures > 1 ? 's' : ''} to fix.`) + ' Then run: npm run doctor');
    return 1;
  }
  console.log(green('Ready.') + ' Next: npm run dev  ·  npm run chit -- task  ·  npm run check');
  return 0;
}

// ---------------------------------------------------------------------------
// setup
// ---------------------------------------------------------------------------

async function setup(flags) {
  console.log(bold('chit setup\n'));
  const engines = readJson(path.join(ROOT, 'package.json'))?.engines?.node ?? '>=22';
  if (!meetsEngine(process.version, engines)) {
    line('fail', 'node', `${process.version} is too old; install Node ${engines} (see .nvmrc), then rerun`);
    return 1;
  }

  const deps = depsStatus(ROOT);
  if (deps.state === 'ok' && !flags.has('--force')) {
    line('ok', 'deps', 'already match package-lock.json (use --force to reinstall)');
  } else {
    line('info', 'deps', 'npm ci …');
    const r = run('npm', ['ci', '--no-audit', '--no-fund'], { stream: true });
    if (r.code !== 0) {
      line('fail', 'deps', 'npm ci failed (output above). Check your network and Node version, then rerun.');
      return 1;
    }
    line('ok', 'deps', `installed in ${secs(r.ms)}`);
  }

  const dotenv = path.join(ROOT, '.env');
  const example = path.join(ROOT, '.env.example');
  if (!fs.existsSync(dotenv) && fs.existsSync(example)) {
    fs.copyFileSync(example, dotenv);
    line('ok', '.env', 'created from .env.example (git-ignored). AI is optional: add your Gemini key there to enable it');
  } else {
    line('ok', '.env', fs.existsSync(dotenv) ? 'already exists (left unchanged)' : 'no .env.example; skipped');
  }

  if (flags.has('--site')) {
    line('info', 'site deps', 'npm ci in site/ …');
    const r = run('npm', ['ci', '--no-audit', '--no-fund'], { cwd: SITE, stream: true });
    if (r.code !== 0) {
      line('fail', 'site deps', 'npm ci in site/ failed (output above)');
      return 1;
    }
    line('ok', 'site deps', `installed in ${secs(r.ms)}`);
  }

  console.log();
  return doctor();
}

// ---------------------------------------------------------------------------
// smoke: start the production build and probe it (no AI tokens spent)
// ---------------------------------------------------------------------------

async function smoke({ quiet = false } = {}) {
  const server = path.join(ROOT, 'build', 'server.mjs');
  if (!fs.existsSync(server) || !fs.existsSync(path.join(ROOT, 'dist', 'index.html'))) {
    return { ok: false, detail: 'no production build; run npm run build first', log: '' };
  }
  const port = await freePort();
  const base = `http://127.0.0.1:${port}`;
  const child = spawn(process.execPath, [server], {
    cwd: ROOT,
    env: { ...process.env, NODE_ENV: 'production', PORT: String(port) },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let log = '';
  child.stdout.on('data', (d) => (log += d));
  child.stderr.on('data', (d) => (log += d));
  let exited = false;
  child.on('exit', () => (exited = true));

  // Every request (headers and body) has its own deadline, and any network
  // failure becomes a failed probe, so the gate always finishes and reports.
  const get = (urlPath, init = {}) =>
    fetch(`${base}${urlPath}`, { ...init, signal: AbortSignal.timeout(5_000) });
  const probes = [];
  try {
    const deadline = Date.now() + 15_000;
    let health;
    while (!health && !exited && Date.now() < deadline) {
      health = await get('/api/health').catch(() => undefined);
      if (!health) await new Promise((r) => setTimeout(r, 150));
    }
    if (!health) return { ok: false, detail: 'server did not answer /api/health within 15s', log };
    const body = await health.json().catch(() => ({}));
    probes.push(['GET /api/health', health.status === 200 && body.ok === true, health.status]);

    const page = await get('/');
    const html = await page.text();
    probes.push(['GET /', page.status === 200 && html.includes('id="root"'), page.status]);

    const stage = await get('/stage');
    const stageHtml = await stage.text();
    probes.push(['GET /stage (own link preview)', stage.status === 200 && stageHtml.includes('og:url" content="https://app.chitvaai.com/stage"'), stage.status]);

    const invalid = await get('/api/synthesize', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"text":"x"}',
    });
    await invalid.arrayBuffer();
    probes.push(['POST /api/synthesize (invalid → 400)', invalid.status === 400, invalid.status]);
  } catch (err) {
    const why = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
    const done = probes.map(([name, , status]) => `${name} ${status}`).join(' · ');
    return { ok: false, detail: `${done ? `${done} · ` : ''}FAILED next probe (${why})`, log };
  } finally {
    child.kill();
  }
  const ok = probes.every(([, pass]) => pass);
  const detail = probes.map(([name, pass, status]) => `${pass ? '' : 'FAILED '}${name} ${status}`).join(' · ');
  if (!quiet) line(ok ? 'ok' : 'fail', 'smoke', detail);
  return { ok, detail, log };
}

// ---------------------------------------------------------------------------
// check: the same gate CI runs, plus advisories
// ---------------------------------------------------------------------------

function baseRef() {
  for (const ref of ['upstream/main', 'origin/main', 'main']) {
    if (git('rev-parse', '--verify', '--quiet', ref).code === 0) return ref;
  }
  return null;
}

function changedFiles(base) {
  if (!base) return { files: [], mergeBase: null };
  const mergeBase = git('merge-base', base, 'HEAD').out.trim();
  if (!mergeBase) return { files: [], mergeBase: null };
  // -z: NUL-delimited and unquoted, so unusual file names survive intact.
  const diff = git('diff', '--name-only', '-z', mergeBase).out.split('\0');
  const untracked = git('ls-files', '-z', '--others', '--exclude-standard').out.split('\0');
  return { files: [...new Set([...diff, ...untracked].filter(Boolean))], mergeBase };
}

function colourGuard() {
  const roots = ['src', 'site/src', 'packages/ui', 'packages/analytics'];
  const hits = [];
  for (const r of roots) {
    const abs = path.join(ROOT, r);
    if (!fs.existsSync(abs)) continue;
    for (const entry of fs.readdirSync(abs, { recursive: true, withFileTypes: true })) {
      if (!entry.isFile()) continue;
      const full = path.join(entry.parentPath ?? entry.path, entry.name);
      const rel = path.relative(ROOT, full).replaceAll('\\', '/');
      if (rel.includes('node_modules/') || !colourRuleFor(rel)) continue;
      hits.push(...findColourViolations(rel, fs.readFileSync(full, 'utf8')));
    }
  }
  return hits;
}

async function check(flags) {
  const verbose = flags.has('--verbose');
  const startedAt = Date.now();
  const base = baseRef();
  const { files, mergeBase } = changedFiles(base);
  const affected = classifyChanges(files);
  const runSite = !flags.has('--no-site') && (flags.has('--all') || affected.site);
  // No base to compare with (CI's shallow checkout) means the changes are unknown,
  // not absent, so check. mcp/ runs its TypeScript directly, which needs Node 22.18.
  const wantMcp = flags.has('--all') || affected.mcp || !mergeBase;
  const runMcp = wantMcp && nodeRunsMcp(process.version);
  const head = git('rev-parse', '--short', 'HEAD').out.trim() || 'unknown';
  const dirty = git('status', '--porcelain').out.trim().split('\n').filter(Boolean).length;

  console.log(
    bold('chit check') +
      dim(`  ${head}${dirty ? ` + ${dirty} uncommitted` : ''} vs ${base ?? 'no base'} · node ${process.version}\n`)
  );

  if (depsStatus(ROOT).state !== 'ok') {
    line('fail', 'deps', 'not installed or out of date; run: npm run setup');
    return 1;
  }

  const results = [];
  const step = (name, fn) => {
    const r = fn();
    results.push({ name, ...r });
    line(r.ok ? 'ok' : r.skipped ? 'skip' : 'fail', name, r.detail);
    if ((verbose || !r.ok) && r.log && !r.skipped) {
      // On failure, drop passing-test lines so the assertion and its diff stay visible.
      const shown = verbose ? r.log.trim().split('\n') : failureLines(r.log);
      console.log(dim(shown.map((l) => `    ${l}`).join('\n')));
    }
  };
  const npmStep = (name, args, cwd = ROOT, note = () => '') => () => {
    const r = run('npm', args, { cwd });
    const n = note(r.out);
    return { ok: r.code === 0, detail: `${secs(r.ms)}${n ? ` · ${n}` : ''}`, note: n, log: r.out };
  };
  const testNote = (out) => {
    const { pass, fail } = testCounts(out);
    return pass === undefined ? '' : `${pass} passed${fail ? `, ${fail} failed` : ''}`;
  };
  /** site/ and mcp/ have their own package.json: install on first use. */
  const ready = (name, dir) => {
    if (depsStatus(dir).state === 'ok') return true;
    line('info', `${name} deps`, `installing (npm ci in ${name}/) …`);
    const r = run('npm', ['ci', '--no-audit', '--no-fund'], { cwd: dir });
    if (r.code === 0) return true;
    results.push({ name, ok: false, detail: `npm ci in ${name}/ failed`, log: r.out });
    line('fail', name, `npm ci in ${name}/ failed`);
    console.log(dim(r.out.trim().split('\n').slice(-40).map((l) => `    ${l}`).join('\n')));
    return false;
  };

  step('lint', npmStep('lint', ['run', 'lint']));
  step('test', npmStep('test', ['test'], ROOT, testNote));
  step('build', npmStep('build', ['run', 'build']));
  step('tokens', () => {
    const hits = colourGuard();
    return hits.length
      ? {
          ok: false,
          detail: `${hits.length} raw colour value(s); use tokens from packages/ui/tokens.css`,
          log: hits.map((h) => `${h.file}:${h.line}  ${h.text}`).join('\n'),
        }
      : { ok: true, detail: 'no raw colours outside packages/ui/tokens.css' };
  });

  const buildOk = results.find((r) => r.name === 'build')?.ok;
  if (buildOk) {
    const s = await smoke({ quiet: true });
    results.push({ name: 'smoke', ...s });
    line(s.ok ? 'ok' : 'fail', 'smoke', s.detail);
    if ((verbose || !s.ok) && s.log) console.log(dim(s.log.trim().split('\n').map((l) => `    ${l}`).join('\n')));
  } else {
    results.push({ name: 'smoke', ok: false, skipped: true, detail: 'skipped: build failed' });
    line('skip', 'smoke', 'skipped: build failed');
  }

  if (runSite) {
    if (ready('site', SITE)) {
      // Same steps as the site CI job and the deploy workflow.
      step('site check', npmStep('site check', ['run', 'check'], SITE));
      step('site test', npmStep('site test', ['test'], SITE, testNote));
      step('site build', npmStep('site build', ['run', 'build'], SITE));
      if (results.find((r) => r.name === 'site build')?.ok) {
        step('site budget', npmStep('site budget', ['run', 'budget'], SITE));
      } else {
        results.push({ name: 'site budget', ok: false, skipped: true, detail: 'skipped: site build failed' });
        line('skip', 'site budget', 'skipped: site build failed');
      }
    }
  } else {
    const why = flags.has('--no-site') ? '--no-site' : 'no site/, packages/ui/ or foundation doc changes; --all to force';
    results.push({ name: 'site', ok: true, skipped: true, detail: `skipped (${why})` });
    line('skip', 'site', `skipped (${why})`);
  }

  if (runMcp) {
    if (ready('mcp', MCP)) {
      step('mcp lint', npmStep('mcp lint', ['run', 'lint'], MCP));
      step('mcp test', npmStep('mcp test', ['test'], MCP, testNote));
    }
  } else {
    const why = wantMcp
      ? `needs Node 22.18 or newer, this is ${process.version}; CI runs it`
      : 'no mcp/ change, nor to the docs it answers from; --all to force';
    results.push({ name: 'mcp', ok: true, skipped: true, detail: `skipped (${why})` });
    line('skip', 'mcp', `skipped (${why})`);
  }

  // Advisory only: maintainers' release-tool commits cannot always be signed.
  let signoff = 'no commits ahead of base';
  if (mergeBase) {
    const commits = unsignedCommits(
      git('log', '--no-merges', '--format=%h%x1f%s%x1f%B%x1e', `${mergeBase}..HEAD`).out
    );
    const unsigned = commits.filter((c) => !c.signed);
    if (commits.length) {
      signoff = `${commits.length - unsigned.length}/${commits.length} commits signed off`;
      if (unsigned.length) {
        line('warn', 'sign-off', `${signoff}; fix with: git rebase --signoff ${base}`);
        for (const c of unsigned.slice(0, 5)) console.log(dim(`    ${c.sha} ${c.subject}`));
      } else line('ok', 'sign-off', signoff);
    }
  }

  const failed = results.filter((r) => !r.ok && !r.skipped);
  const summary = results
    .map((r) => `${r.skipped ? '–' : r.ok ? '✓' : '✗'} ${r.name}${r.note ? ` (${r.note})` : ''}`)
    .join(' · ');
  console.log(`\n${bold('Evidence')} ${dim('(paste into your pull request)')}`);
  console.log(
    `- \`npm run check\` at ${head}${dirty ? ` + ${dirty} uncommitted file(s)` : ''}, Node ${process.version}, ${process.platform}, ${secs(Date.now() - startedAt)}`
  );
  console.log(`- ${summary}`);
  console.log(`- DCO: ${signoff}`);
  console.log();
  if (failed.length) {
    console.log(red(`${failed.length} check(s) failed: ${failed.map((r) => r.name).join(', ')}.`));
    return 1;
  }
  console.log(green('All checks passed.'));
  return 0;
}

// ---------------------------------------------------------------------------
// task: an agent-ready brief for an issue
// ---------------------------------------------------------------------------

const ISSUES_URL = `https://github.com/${REPO}/issues`;

function task(args) {
  const number = args.find((a) => /^\d+$/.test(a));
  if (!has('gh')) {
    console.log('`gh` (GitHub CLI) is not installed, so here are the links instead:');
    console.log(`  Good first issues: ${ISSUES_URL}?q=is%3Aopen+label%3A%22good+first+issue%22`);
    console.log(`  Work packages:     ${ISSUES_URL}?q=is%3Aopen+label%3Aopportunity`);
    if (number) console.log(`  Issue #${number}:       ${ISSUES_URL}/${number}`);
    console.log('Install gh from https://cli.github.com for briefs in the terminal.');
    return 0;
  }

  if (!number) {
    const seen = new Map();
    for (const label of ['good first issue', 'opportunity']) {
      const r = run('gh', [
        'issue', 'list', '--repo', REPO, '--state', 'open', '--label', label,
        '--json', 'number,title,labels,assignees', '--limit', '50',
      ]);
      if (r.code !== 0) {
        console.error(r.out.trim() || 'gh issue list failed');
        return 1;
      }
      for (const issue of JSON.parse(r.out)) seen.set(issue.number, issue);
    }
    const issues = [...seen.values()].sort((a, b) => a.number - b.number);
    if (!issues.length) {
      console.log(`No open good-first or opportunity issues. Browse ${ISSUES_URL}`);
      return 0;
    }
    console.log(bold('Open contribution opportunities\n'));
    for (const i of issues) {
      const labels = i.labels.map((l) => l.name).join(', ');
      const who = i.assignees.length ? `assigned: ${i.assignees.map((a) => a.login).join(', ')}` : 'unassigned';
      console.log(`#${String(i.number).padEnd(4)} ${i.title}\n      ${dim(`${labels} · ${who}`)}`);
    }
    console.log(`\nBrief for one (paste or pipe it to your agent): ${bold('npm run chit -- task <number>')}`);
    return 0;
  }

  const r = run('gh', [
    'issue', 'view', number, '--repo', REPO, '--json', 'number,title,body,labels,url,state,assignees',
  ]);
  if (r.code !== 0) {
    console.error(r.out.trim() || `Could not read issue #${number}`);
    return 1;
  }
  const i = JSON.parse(r.out);
  const labels = i.labels.map((l) => l.name);
  const branch = branchFor(i.number, i.title, labels);
  console.log(`# Task #${i.number}: ${i.title}

${i.url} · ${i.state.toLowerCase()} · labels: ${labels.join(', ') || 'none'} · assignees: ${
    i.assignees.map((a) => a.login).join(', ') || 'none'
  }

${i.body.trim()}

---

## Working agreement (AGENTS.md)

1. A human claims the issue first (comment on it) and stays accountable for the change.
2. Branch from main: \`git switch -c ${branch}\`
3. Restate the acceptance criteria above as the plan. Change only what they need; ask before widening scope.
4. Validate: \`npm run check\` must pass. Add or update tests for logic changes.
5. Open a PR: Conventional Commits title, \`Closes #${i.number}\`, what changed and why, the Evidence block from \`npm run check\`, and the AI involvement.
6. The human signs off every commit: \`git commit -s\`.

Never: commit secrets or \`.env\`, print API keys, push to main, merge, release or deploy.`);
  return 0;
}

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------

const HELP = `${bold('chit')}: the Chitváài contributor CLI (zero dependencies; composes npm, git and gh)

Usage: npm run <setup|doctor|check>   or   npm run chit -- <command> [options]
       node scripts/chit.mjs <command> [options]

Commands
  setup [--site] [--force]   Install dependencies, create .env from .env.example, then run doctor
  doctor                     Diagnose Node, npm, git, dependencies, Gemini key (never shown), port, gh
  task [number]              List open contribution opportunities, or print an agent-ready brief for one
  check [--all] [--no-site] [--verbose]
                             The CI gate: lint, test, build, token guard, production smoke test,
                             the website (check, test, build, budget) when site/ or packages/ui/
                             changed, and Chitanion MCP (lint, test) when mcp/ or a document it
                             reads changed. Prints an Evidence block.
  smoke                      Start the production build on a free port and probe it (needs npm run build)
  help                       Show this help

Docs: AGENTS.md (working agreement), CONTRIBUTING.md (setup, quality gate, troubleshooting)`;

export async function main(argv) {
  const [command = 'help', ...rest] = argv;
  const flags = new Set(rest.filter((a) => a.startsWith('--')));
  switch (command) {
    case 'setup':
      return setup(flags);
    case 'doctor':
      return doctor();
    case 'check':
      return check(flags);
    case 'smoke': {
      const s = await smoke();
      if (!s.ok && s.log) console.log(dim(s.log));
      if (!s.ok && !s.log) line('fail', 'smoke', s.detail);
      return s.ok ? 0 : 1;
    }
    case 'task':
      return task(rest);
    case 'help':
    case '--help':
    case '-h':
      console.log(HELP);
      return 0;
    default:
      console.error(`Unknown command: ${command}\n`);
      console.log(HELP);
      return 1;
  }
}

const invokedDirectly =
  process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href;
if (invokedDirectly) {
  main(process.argv.slice(2)).then(
    (code) => process.exit(code),
    (err) => {
      console.error(err instanceof Error ? err.stack : err);
      process.exit(1);
    }
  );
}
