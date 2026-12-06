import test from 'node:test';
import assert from 'node:assert/strict';
import {
  branchFor,
  classifyChanges,
  colourRuleFor,
  depDrift,
  failureLines,
  findColourViolations,
  keyStatus,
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
  assert.equal(classifyChanges(['site\\README.md']).site, true, 'Windows separators');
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

test('dependency drift compares node_modules with the lockfile', () => {
  const pkg = { dependencies: { a: '^1.0.0' }, devDependencies: { b: '^2.0.0', c: '^3.0.0' } };
  const lock = {
    packages: {
      'node_modules/a': { version: '1.2.0' },
      'node_modules/b': { version: '2.1.0' },
      'node_modules/c': { version: '3.0.0' },
    },
  };
  const installed: Record<string, string> = { a: '1.2.0', b: '2.0.9' };
  assert.deepEqual(depDrift(pkg, lock, (n: string) => installed[n]), [
    { name: 'b', want: '2.1.0', have: '2.0.9' },
    { name: 'c', want: '3.0.0', have: 'missing' },
  ]);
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
