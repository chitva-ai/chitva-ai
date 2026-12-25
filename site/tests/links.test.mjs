import assert from 'node:assert/strict';
import test from 'node:test';
import { describeLink } from '../src/lib/links.ts';
import { APP_URL, LINKEDIN_URL, REPO_URL, ROADMAP_URL, repoEdit, repoFile } from '../src/lib/site.ts';

const here = 'https://chitvaai.com/play';
const to = (href) => describeLink(href, here);

test('ways to take part are told apart', () => {
  const cases = {
    [`${REPO_URL}/discussions/categories/introductions`]: 'introduce',
    [`${REPO_URL}/discussions/categories/ideas`]: 'explore_ideas',
    [`${REPO_URL}/discussions/new?category=ideas`]: 'suggest_idea',
    [`${REPO_URL}/discussions`]: 'discuss',
    [`${REPO_URL}/issues/new/choose`]: 'propose_work',
    [`${REPO_URL}/issues?q=is%3Aopen`]: 'browse_work',
    [repoEdit('docs/MANIFESTO.md')]: 'edit_document',
    [repoFile('docs/MANIFESTO.md')]: 'read_document',
    [REPO_URL]: 'view_source',
    [ROADMAP_URL]: 'roadmap',
    [LINKEDIN_URL]: 'follow',
    'mailto:hello@chitvaai.com': 'email',
  };
  for (const [href, action] of Object.entries(cases)) assert.deepEqual(to(href), { action }, href);
});

test('pages, the Map and other sites are destinations, without what else the address says', () => {
  assert.deepEqual(to('/play/dawnline?round=Grandma#expert'), { destination: '/play/dawnline' });
  assert.deepEqual(to('/#product'), { destination: '/#product' });
  assert.deepEqual(to(`${APP_URL}/stage`), { destination: 'map' });
  assert.deepEqual(to('https://www.example.org/a?b=c'), { destination: 'example.org' });
  assert.deepEqual(to('https://github.com/chitva-ai-else/x'), { destination: 'github.com' });
});

test('a jump within the page, or something that is not a page, is not a click to count', () => {
  for (const href of ['#create', '/play?round=x', here, 'javascript:void 0', 'blob:https://chitvaai.com/1', 'http://[']) assert.equal(to(href), undefined, href);
});

test('the words behind "Suggest it" are never part of the answer', () => {
  const said = to(`${REPO_URL}/discussions/new?category=ideas&title=${encodeURIComponent('something about my divorce')}`);
  assert.deepEqual(said, { action: 'suggest_idea' });
});
