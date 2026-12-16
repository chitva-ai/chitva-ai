// The knowledge is the repository's own documents. These tests fail when a
// document changes in a way the server depends on, instead of at a user's desk.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { CHITVAAI_TOPICS, DOCS, GUIDE_TOPICS, MANIFESTO_TOPICS, OCCE_TOPICS, TERMS, explain, findSection, loadDoc, openQuestions, principles, type DocId } from '../src/knowledge.ts';
import { absoluteLinks, lead, parseSections, shellCommands, slugify } from '../src/markdown.ts';
import { PATHWAYS, freshness, loadSnapshot } from '../src/opportunities.ts';

const repo = new URL('../../', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, repo), 'utf8');

test('sections: anchors match GitHub, fenced comments are not headings, subsections stay inside', () => {
  assert.equal(slugify('6. The hybrid economic model'), '6-the-hybrid-economic-model');
  assert.equal(slugify('Relationship with Chitváài'), 'relationship-with-chitváài');
  assert.equal(slugify("Who we're looking for"), 'who-were-looking-for');
  const s = parseSections('# T\nintro\n## A\na\n```sh\n# not a heading\n```\n### A1\na1\n## B\nb');
  assert.deepEqual(s.map((x) => x.title), ['T', 'A', 'A1', 'B']);
  assert.match(s[1]!.full, /a1/);
  assert.doesNotMatch(s[1]!.own, /a1/);
  assert.doesNotMatch(s[1]!.full, /\bb$/);
  const nested = parseSections('## A\n````md\n```\n## inside\n```\n````\n## B\n~~~\n```\n~~~\n## C');
  assert.deepEqual(nested.map((x) => x.title), ['A', 'B', 'C'], 'a fence closes only on its own marker');
});

test('relative links become absolute, so quoted text never carries a dead link', () => {
  const at = (md: string) => absoluteLinks(md, 'docs/community/X.md', 'https://g/r');
  assert.equal(at('[a](../STRATEGY.md#1-vision)'), '[a](https://g/r/blob/main/docs/STRATEGY.md#1-vision)');
  assert.equal(at('[a](../../evals/reports/)'), '[a](https://g/r/tree/main/evals/reports/)');
  assert.equal(at('[a](#here)'), '[a](https://g/r/blob/main/docs/community/X.md#here)');
  assert.equal(at('[a](https://x.y) [m](mailto:a@b.c)'), '[a](https://x.y) [m](mailto:a@b.c)');
  for (const id of Object.keys(DOCS) as DocId[]) {
    assert.deepEqual([...loadDoc(id).text.matchAll(/\]\((?!https?:|mailto:)[^)]*\)/g)].map((m) => m[0]), [], DOCS[id].path);
  }
});

test('a shortened answer keeps whole paragraphs and never ends on a dangling introduction', () => {
  assert.equal(lead('One.\n\nTwo.', 5), 'One.');
  assert.equal(lead('One.\n\nFor example:\n\n- a long list that is cut', 20), 'One.');
  assert.equal(lead('We value:\n\n- a list longer than the limit\n\nMore.', 12), 'We value:\n\n- a list longer than the limit');
  assert.deepEqual(shellCommands('```bash\nnpm ci   # install\n# note\nnpm test\n```\n```json\n{}\n```'), ['npm ci', 'npm test']);
});

test('every topic resolves to text and a source in the reviewed documents, at every depth', () => {
  for (const [group, topics] of Object.entries({ CHITVAAI_TOPICS, MANIFESTO_TOPICS, OCCE_TOPICS, GUIDE_TOPICS })) {
    for (const [topic, refs] of Object.entries(topics)) {
      const size = { brief: 0, standard: 0, detailed: 0 };
      for (const depth of ['brief', 'standard', 'detailed'] as const) {
        const { passages, sources } = explain(refs, depth);
        assert.ok(passages.length && passages.every((p) => p.text.length > 20), `${group}.${topic} ${depth} is empty`);
        assert.equal(sources.length, passages.length);
        size[depth] = passages.reduce((n, p) => n + p.text.length, 0);
      }
      assert.ok(size.brief <= size.standard && size.standard <= size.detailed, `${group}.${topic}: depth must not shrink the answer`);
      // The guide tool never shortens a how-to: cutting one loses steps.
      if (topics !== GUIDE_TOPICS) assert.ok(size.brief <= 1600, `${group}.${topic}: brief is ${size.brief} characters`);
    }
  }
});

test('a renamed heading is reported clearly', () => {
  assert.throws(() => findSection(loadDoc('manifesto'), 'No such heading'), /docs\/MANIFESTO\.md has no section "No such heading"/);
});

test('the manifesto has ten principles and the RFC eight open questions', () => {
  assert.deepEqual(principles().map((p) => p.number), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.ok(principles().every((p) => p.text.length > 20));
  assert.deepEqual(openQuestions().map((q) => q.id), ['OQ-01', 'OQ-02', 'OQ-03', 'OQ-04', 'OQ-05', 'OQ-06', 'OQ-07', 'OQ-08']);
});

test('curated statements still match the documents they summarise', () => {
  const rfc = read(DOCS.rfc.path);
  assert.match(rfc, /\*\*Status:\*\* Proposed · Open for Community Discussion/, 'OCCE_STANDING.status');
  assert.match(rfc, /## 11\. Initial community and experiment/);
  assert.match(read(DOCS.strategy.path), /the RFC's wider mechanisms are proposals, not yet in operation/, 'OCCE_STANDING.notYet');
  assert.match(read(DOCS.buildWithUs.path), /\*\*What is explicitly not offered:\*\* equity, revenue share, ownership, payment, or promises of future employment/);
  for (const word of ['equity', 'revenue share', 'payment', 'job']) assert.ok(TERMS.includes(word), word);
  assert.match(read(DOCS.collaboration.path), /A maintainer replies within 48 hours and suggests one Ready task/);
});

test('every listed opportunity is in the roadmap, at the same size, and nothing is missing', () => {
  const rows = [...read(DOCS.roadmap.path).matchAll(/^\| \[#(\d+)\][^|]*\|[^|]*\| ([SML])(, good first issue)? \|$/gm)];
  const roadmap = rows.map((m) => [Number(m[1]), m[2], !!m[3]]);
  assert.ok(roadmap.length > 0, 'the roadmap table was not found');
  assert.deepEqual(loadSnapshot().opportunities.map((o) => [o.number, o.size, o.goodFirstIssue]), roadmap);
});

test('opportunities say how old the list is, and warn when it is stale', () => {
  const { checkedOn } = loadSnapshot();
  assert.match(checkedOn, /^\d{4}-\d{2}-\d{2}$/);
  const day = (n: number) => new Date(Date.parse('2026-12-01T00:00:00Z') + n * 86_400_000);
  assert.equal(freshness('2026-12-01', day(3)).stale, false);
  assert.equal(freshness('2026-12-01', day(31)).stale, true);
  assert.match(freshness('2026-12-01', day(31)).confirm, /31 days old/);
});

test('standing ways in point at Discussions categories the collaboration guide names', () => {
  const guide = read(DOCS.collaboration.path);
  const names: Record<string, string> = { governance: 'Governance', ideas: 'Ideas', introductions: 'Introductions', 'q-a': 'Q&A' };
  for (const p of PATHWAYS) {
    const category = p.url.match(/categories\/(.+)$/)?.[1];
    if (category) assert.ok(guide.includes(`**${names[category]}**`), `${p.id}: ${category}`);
  }
});

test('version 0.1 is read-only and offline: the server sources use no network, process or write APIs', () => {
  for (const file of ['server.ts', 'journey.ts', 'knowledge.ts', 'markdown.ts', 'opportunities.ts']) {
    const source = readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8');
    assert.doesNotMatch(source, /\bfetch\(|node:(https?|net|child_process|dgram)|writeFile|appendFile|process\.env/, file);
  }
  assert.ok(existsSync(new URL('docs/MANIFESTO.md', repo)));
});
