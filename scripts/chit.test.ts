import test from 'node:test';
import assert from 'node:assert/strict';
import {
  branchFor,
  classifyChanges,
  colourRuleFor,
  failureLines,
  findColourViolations,
  keyStatus,
  lockDrift,
  majorOf,
  meetsEngine,
  parseDotenv,
  testCounts,
  unsignedCommits,
  winQuote,
} from './chit.mjs';

test('engine check compares majors against ">=N"', () => {
  assert.equal(majorOf('v22.11.0'), 22);
  assert.equal(majorOf('>=22'), 22);
  assert.ok(meetsEngine('v22.0.0', '>=22'));
  assert.ok(meetsEngine('v26.14.0', '>=22'));
  assert.ok(!meetsEngine('v20.18.1', '>=22'));
  assert.ok(meetsEngine('v20.0.0', '*'), 'unknown ranges never block');
});

test('dotenv parser handles quotes, export and comments', () => {
  const env = parseDotenv('# c\nexport A="x y"\nB=\'q\'\nC=plain # note\n\nbad line\n');
  assert.deepEqual(env, { A: 'x y', B: 'q', C: 'plain' });
  assert.deepEqual(parseDotenv('K="" # optional\nP="MY_GEMINI_API_KEY" # placeholder\nH="a#b"'), {
    K: '',
    P: 'MY_GEMINI_API_KEY',
    H: 'a#b',
  });
});

test('key status mirrors dotenv precedence and never exposes the value', () => {
  assert.deepEqual(keyStatus(undefined, null), { state: 'missing', source: 'none' });
  assert.deepEqual(keyStatus(undefined, { GEMINI_API_KEY: 'MY_GEMINI_API_KEY' }), {
    state: 'placeholder',
    source: '.env',
  });
  assert.deepEqual(keyStatus('real-key', { GEMINI_API_KEY: 'MY_GEMINI_API_KEY' }), {
    state: 'set',
    source: 'environment',
  });
  assert.deepEqual(
    keyStatus('', { GEMINI_API_KEY: 'k' }),
    { state: 'missing', source: 'environment' },
    'dotenv never overrides a variable that is already set, even to ""'
  );
  const shown = JSON.stringify(keyStatus('super-secret', null));
  assert.ok(!shown.includes('super-secret'));
});

test('site checks run when site/ or the shared design system changes', () => {
  assert.equal(classifyChanges(['src/App.tsx', 'README.md']).site, false);
  assert.equal(classifyChanges(['site/src/pages/index.astro']).site, true);
  assert.equal(classifyChanges(['packages/ui/tokens.css']).site, true);
  assert.equal(classifyChanges(['packages/analytics/events.ts']).site, true);
  assert.equal(classifyChanges(['site\\README.md']).site, true, 'Windows separators');
  assert.equal(classifyChanges(['docs/MANIFESTO.md']).site, true, 'the site renders the manifesto');
  assert.equal(classifyChanges(['docs/rfcs/0001-open-collaboration-community-exchange.md']).site, true);
  assert.equal(classifyChanges(['docs/STRATEGY.md']).site, false);
});

test('changes to Chitanion MCP, or to a document it answers from, run its checks', () => {
  for (const f of ['mcp/src/server.ts', 'docs/MANIFESTO.md', 'docs/rfcs/0001-open-collaboration-community-exchange.md', 'docs/STRATEGY.md', 'docs/ROADMAP.md', 'docs/community/COLLABORATION.md', 'CONTRIBUTING.md']) {
    assert.equal(classifyChanges([f]).mcp, true, f);
  }
  assert.equal(classifyChanges(['mcp\\README.md']).mcp, true, 'Windows separators');
  assert.equal(classifyChanges(['src/App.tsx', 'site/README.md', 'README.md']).mcp, false);
});

test('colour guard: hex banned in app code, any raw colour banned on the site', () => {
  assert.equal(colourRuleFor('packages/ui/tokens.css'), null, 'tokens are where values live');
  assert.equal(colourRuleFor('docs/design/DESIGN.md'), null);
  assert.equal(findColourViolations('src/components/X.tsx', "color: '#1E242B'").length, 1);
  assert.equal(findColourViolations('src/components/X.tsx', "color: 'var(--ink)'").length, 0);
  assert.equal(findColourViolations('src/components/X.tsx', '// see #123 for why').length, 0);
  assert.equal(
    findColourViolations('src/components/X.tsx', "shadow: 'rgba(0,0,0,0.1)'").length,
    0,
    'app rule is hex-only, as documented'
  );
  assert.equal(findColourViolations('site/src/styles/a.css', 'color: rgba(0,0,0,.1);').length, 1);
  assert.equal(findColourViolations('site/src/styles/a.css', 'color: oklch(70% 0.1 40);').length, 1);
  for (const fn of ['oklab(0.5 0.1 0.1)', 'lab(50% 40 59)', 'lch(52% 72 50)', 'hwb(0 0% 0%)', 'color(srgb 1 0 0)']) {
    assert.equal(findColourViolations('site/src/styles/a.css', `.n { color: ${fn}; }`).length, 1, fn);
  }
  assert.equal(findColourViolations('site/src/styles/a.css', 'color: var(--accent-color);').length, 0);
  assert.equal(findColourViolations('site/src/styles/a.css', '* { color: #fff; }').length, 1, 'universal selector');
  assert.equal(findColourViolations('site/src/styles/a.css', ' * #fff in a block comment').length, 0);
  const [hit] = findColourViolations('packages/ui/components.css', 'a{}\n.b { color: #fff; }');
  assert.deepEqual([hit.file, hit.line], ['packages/ui/components.css', 2]);
});

test('sign-off detection reads git log records', () => {
  const log =
    'abc1234\x1ffeat: a\x1ffeat: a\n\nSigned-off-by: Dev <dev@example.com>\n\x1e' +
    'def5678\x1ffix: b\x1ffix: b\n\nCo-Authored-By: Bot <bot@example.com>\n\x1e';
  const commits = unsignedCommits(log);
  assert.deepEqual(
    commits.map((c) => [c.sha, c.signed]),
    [
      ['abc1234', true],
      ['def5678', false],
    ]
  );
});

test('branch names follow the Conventional Commits types', () => {
  assert.equal(
    branchFor(21, 'First contribution: architecture diagram and data-flow doc', [
      { name: 'documentation' },
    ]),
    'docs/21-architecture-diagram-and-data-flow-doc'
  );
  assert.equal(branchFor(28, 'Show a listening indicator', ['bug']), 'fix/28-show-a-listening-indicator');
  assert.equal(branchFor(16, 'Code-split the main JS bundle (~532 kB)', []), 'feat/16-code-split-the-main-js-bundle');
  assert.equal(branchFor(16, 'Code-split the bundle', ['good first issue', 'performance']), 'perf/16-code-split-the-bundle');
  assert.equal(branchFor(18, 'Rename GEMINI_API_KEY', ['tech-debt']), 'refactor/18-rename-gemini-api-key');
});

test('dependency drift covers transitive packages and ignores other-platform optionals', () => {
  const lock = {
    packages: {
      '': { name: 'root' },
      'node_modules/a': { version: '1.2.0' },
      'node_modules/a/node_modules/t': { version: '0.3.0' },
      'node_modules/@esbuild/linux-x64': { version: '0.28.0', optional: true },
      'node_modules/b': { version: '2.1.0' },
    },
  };
  const hidden = {
    packages: {
      'node_modules/a': { version: '1.2.0' },
      'node_modules/a/node_modules/t': { version: '0.2.9' },
    },
  };
  assert.deepEqual(lockDrift(lock, hidden), [
    { name: 'a/node_modules/t', want: '0.3.0', have: '0.2.9' },
    { name: 'b', want: '2.1.0', have: 'missing' },
  ]);
  assert.equal(lockDrift(lock, null).length, 1, 'no record of the install means reinstall');
  const onDisk = new Set(['node_modules/a/node_modules/t']);
  assert.deepEqual(
    lockDrift(lock, hidden, (key) => onDisk.has(key)),
    [
      { name: 'a', want: '1.2.0', have: 'missing' },
      { name: 'a/node_modules/t', want: '0.3.0', have: '0.2.9' },
      { name: 'b', want: '2.1.0', have: 'missing' },
    ],
    'a package npm recorded but whose folder was deleted is drift',
  );
});

test('test counts parse both node:test reporters (Node 22 TAP when piped, spec otherwise)', () => {
  assert.deepEqual(testCounts('ℹ tests 50\nℹ pass 50\nℹ fail 0\n'), { pass: 50, fail: 0 });
  assert.deepEqual(testCounts('1..51\n# tests 51\n# pass 50\n# fail 1\n'), { pass: 50, fail: 1 });
  assert.deepEqual(testCounts('no summary here'), { pass: undefined, fail: undefined });
});

test('failure output drops passing tests in both reporters', () => {
  const out = '✔ a (1ms)\nok 2 - b\nnot ok 3 - c\n✖ c (1ms)\n  AssertionError: 1 !== 2';
  assert.deepEqual(failureLines(out), ['not ok 3 - c', '✖ c (1ms)', '  AssertionError: 1 !== 2']);
});

test('Windows quoting keeps multi-word arguments whole', () => {
  assert.equal(winQuote('issue'), 'issue');
  assert.equal(winQuote('good first issue'), '"good first issue"');
  assert.equal(winQuote('a"b c'), '"a""b c"');
});
