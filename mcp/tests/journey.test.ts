import test from 'node:test';
import assert from 'node:assert/strict';
import { goalFrom, personalize, type JourneyInput } from '../src/journey.ts';
import { READ_THE_LIST, labelsFor, opportunityLinks, tagsIn } from '../src/opportunities.ts';

const ready = (input: JourneyInput) => {
  const j = personalize(input);
  assert.equal(j.status, 'ready', JSON.stringify(j.questions));
  assert.ok(j.recommendation && j.nextAction?.do && j.nextAction.where.startsWith('https://') && j.nextAction.doneWhen);
  return j as typeof j & { recommendation: NonNullable<typeof j.recommendation>; nextAction: NonNullable<typeof j.nextAction> };
};
/** The GitHub search a link opens. */
const search = (url: string) => new URL(url).searchParams.get('q');
const asked = (input: JourneyInput) => {
  const j = personalize(input);
  assert.equal(j.status, 'needs_input');
  assert.equal(j.recommendation, undefined, 'never recommends while asking');
  assert.equal(j.nextAction, undefined);
  return j.questions!.map((q) => q.about);
};

test('intent comes first: no recommendation until the person has said what they want', () => {
  assert.deepEqual(asked({}), ['intention', 'capabilities']);
  assert.deepEqual(asked({ skills: ['React'] }), ['intention']);
  assert.deepEqual(asked({ goal: 'understand' }), ['intention', 'capabilities'], 'a goal alone may be the agent’s guess');
  assert.deepEqual(asked({ goal: 'contribute', skills: ['React'] }), ['intention']);
});

test('it never asks for something it was already told', () => {
  assert.deepEqual(asked({ intention: 'I want to contribute' }), ['capabilities']);
  const j = personalize({ intention: 'I want to contribute', experience: 'experienced' });
  assert.deepEqual(j.basedOn, { intention: 'I want to contribute', experience: 'experienced' });
  ready({ intention: 'I have a problem worth solving', goal: 'bring_idea' });
});

test('personalisation is optional: a person can decline and still get a starting point', () => {
  const j = ready({ answerNow: true });
  assert.deepEqual(j.basedOn, {});
  assert.doesNotMatch(j.recommendation.fit.join(' '), /you want to/i, 'does not claim a wish nobody expressed');
});

test('skills lead to the live list on GitHub, filtered, and explained in the person’s own words', () => {
  const j = ready({ intention: 'Contribute to something real', goal: 'contribute', skills: ['React', 'a11y audits'], experience: 'experienced' });
  assert.match(j.recommendation.title, /open opportunity on GitHub/);
  assert.equal(search(j.recommendation.url), 'is:open label:opportunity label:frontend,accessibility');
  assert.equal(j.nextAction.where, j.recommendation.url);
  assert.match(j.recommendation.fit.join(' '), /React, a11y audits/);
  assert.equal(search(j.alternatives![0]!.url), 'is:open label:opportunity', 'a narrow list can be empty, so the whole one follows');
  assert.equal(search(ready({ intention: 'contribute', skills: ['LLM evaluation'] }).recommendation.url), 'is:open label:opportunity label:testing,ai');
  assert.match(ready({ intention: 'contribute', skills: ['building MCP servers'] }).recommendation.title, /connect to other tools/);
});

test('experience changes the advice: newcomers are pointed at something small', () => {
  const base = { intention: 'contribute', skills: ['React'] };
  const first = ready({ ...base, experience: 'new_to_open_source', guidanceDepth: 'standard' });
  assert.match(first.nextAction.do, /one small issue, or one part of a larger one/);
  assert.equal(search(first.alternatives![0]!.url), 'is:open label:opportunity label:"good first issue"');
  assert.doesNotMatch(ready({ ...base, experience: 'experienced' }).nextAction.do, /small/);
  const together = ready({ ...base, collaborationStyle: 'together' });
  assert.ok(together.afterThat!.some((s) => s.includes('/categories/q-a')), 'someone who likes company is told where to find it');
});

test('no issue is ever named: the list is on GitHub, and the agent is told to read it there', () => {
  const people: JourneyInput[] = [
    { intention: 'contribute', skills: ['React', 'TypeScript', 'testing', 'AI', 'design'] },
    { intention: 'contribute', skills: ['technical writing'] },
    { intention: 'contribute', skills: ['marine biology'] },
    { intention: 'contribute', skills: ['data migration', 'CRDT'], experience: 'experienced', guidanceDepth: 'detailed' },
    { answerNow: true, skills: ['React'] },
  ];
  for (const person of people) {
    const j = ready(person);
    assert.doesNotMatch(JSON.stringify(j), /issues\/\d|(?<!\w)#\d/, JSON.stringify(person));
    assert.ok(j.guidance.includes(READ_THE_LIST), JSON.stringify(person));
    assert.ok([j.recommendation, ...j.alternatives!].some((l) => search(l.url)?.startsWith('is:open label:opportunity')), 'always a way to the live list');
  }
  assert.ok(!ready({ intention: 'I have an idea', goal: 'bring_idea' }).guidance.includes(READ_THE_LIST));
});

test('the unfiltered list always stays in reach, because a filtered one can be empty', () => {
  const people: JourneyInput[] = [
    { skills: ['research', 'typescript'] }, // three other ways in score higher than open work
    { skills: ['React'], experience: 'new_to_open_source' },
    { skills: ['technical writing'] },
    { skills: ['building MCP servers'] },
    { skills: ['marine biology'] },
  ];
  for (const person of people) {
    for (const guidanceDepth of ['brief', 'standard'] as const) {
      const j = ready({ intention: 'contribute', ...person, guidanceDepth });
      const shown = [j.recommendation, ...j.alternatives!].map((l) => search(l.url));
      assert.ok(shown.includes('is:open label:opportunity'), `${person.skills} ${guidanceDepth}`);
      assert.equal(j.alternatives!.length <= (guidanceDepth === 'brief' ? 1 : 2), true);
    }
  }
});

test('links go from the closest match to everything that is open', () => {
  assert.deepEqual(opportunityLinks([]).map((l) => search(l.url)), ['is:open label:opportunity']);
  assert.deepEqual(opportunityLinks(['ai'], true).map((l) => search(l.url)), [
    'is:open label:opportunity label:ai', 'is:open label:opportunity label:"good first issue"', 'is:open label:opportunity',
  ]);
  assert.deepEqual(labelsFor(['react', 'frontend', 'unknown'], ['documentation']), ['frontend', 'documentation']);
});

test('no clear match is said plainly and leads to a person, not a forced fit', () => {
  const j = ready({ intention: 'contribute', skills: ['marine biology'] });
  assert.match(j.recommendation.title, /Introduce yourself/);
  assert.match(j.recommendation.fit[0]!, /Nothing you shared points clearly/);
});

test('a writer new to the project starts by writing down what confused them', () => {
  assert.match(ready({ intention: 'contribute', skills: ['technical writing'] }).recommendation.title, /onboarding notes/);
});

test('people who do not code have real next steps', () => {
  const shape = ready({ intention: 'Question the economics', goal: 'shape_foundations', interests: ['economics'] });
  assert.match(shape.recommendation.focus!, /^OQ-07/);
  assert.match(ready({ intention: 'I have an idea', goal: 'bring_idea' }).nextAction.where, /categories\/ideas$/);
  assert.match(ready({ intention: 'find a co-builder', goal: 'find_collaborators' }).nextAction.where, /categories\/q-a$/);
  assert.match(ready({ intention: 'understand it', goal: 'understand', interests: ['philosophy'] }).nextAction.where, /manifesto$/);
});

test('one recommendation, few alternatives, and terms whenever someone offers work', () => {
  const ask = { intention: 'contribute', skills: ['React', 'TypeScript', 'testing', 'AI', 'design'] };
  assert.equal(ready({ ...ask, guidanceDepth: 'brief' }).alternatives!.length, 1);
  const j = ready(ask);
  assert.equal(j.alternatives!.length, 2);
  assert.match(j.terms!, /does not bring equity/);
  assert.match(ready({ answerNow: true, skills: ['React'] }).terms!, /does not bring equity/, 'also when no goal was given');
  assert.match(j.privacy, /saves nothing/);
});

test('work that needs a decision first is not started as code', () => {
  assert.match(ready({ intention: 'contribute', skills: ['React'] }).afterThat!.join('\n'), /needs-decision.*Code waits for the decision/);
});

test('it is stateless: one person’s details never reach the next answer', () => {
  personalize({ intention: 'contribute', skills: ['React'], interests: ['beekeeping'] });
  assert.doesNotMatch(JSON.stringify(personalize({ answerNow: true })), /beekeeping|React/);
});

test('words are matched whole', () => {
  assert.equal(tagsIn(['email marketing']).has('ai'), false);
  assert.equal(tagsIn(['reacting quickly']).has('react'), false);
  assert.equal(tagsIn(['AI']).has('ai'), true);
  assert.equal(goalFrom('I want to understand how people use AI'), 'understand');
  assert.equal(goalFrom('I want to learn by contributing'), 'contribute');
});
