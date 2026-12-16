import test from 'node:test';
import assert from 'node:assert/strict';
import { goalFrom, personalize, type JourneyInput } from '../src/journey.ts';
import { loadSnapshot, tagsIn } from '../src/opportunities.ts';

const ready = (input: JourneyInput) => {
  const j = personalize(input);
  assert.equal(j.status, 'ready', JSON.stringify(j.questions));
  assert.ok(j.recommendation && j.nextAction?.do && j.nextAction.where.startsWith('https://') && j.nextAction.doneWhen);
  return j as typeof j & { recommendation: NonNullable<typeof j.recommendation>; nextAction: NonNullable<typeof j.nextAction> };
};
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

test('skills lead to matching work, explained in the person’s own words', () => {
  const j = ready({ intention: 'Contribute to something real', goal: 'contribute', skills: ['React', 'a11y audits'], experience: 'experienced' });
  assert.equal(j.recommendation.issue, 19);
  assert.match(j.recommendation.fit.join(' '), /React, a11y audits/);
  assert.equal(ready({ intention: 'contribute', skills: ['LLM evaluation'] }).recommendation.issue, 17);
  assert.equal(ready({ intention: 'contribute', skills: ['Node', 'testing'], experience: 'new_to_open_source' }).recommendation.issue, 18);
  assert.match(ready({ intention: 'contribute', skills: ['technical writing'] }).recommendation.title, /onboarding notes/);
  assert.match(ready({ intention: 'contribute', skills: ['building MCP servers'] }).recommendation.title, /connect to other tools/);
});

test('experience changes the advice: newcomers start small, or take one part of something large', () => {
  const base = { intention: 'contribute', skills: ['React'] };
  assert.equal(ready({ ...base, experience: 'new_to_open_source' }).recommendation.issue, 16);
  // A designer who cares about accessibility, as a real agent passed it on.
  const big = ready({
    intention: 'I would like to make something real better', goal: 'contribute', skills: ['product design', 'accessibility', 'reading React'],
    interests: ['accessibility'], areas: ['product_experience'], experience: 'new_to_open_source', collaborationStyle: 'together',
  });
  assert.equal(big.recommendation.issue, 19);
  assert.match(big.nextAction.do, /one part/);
  assert.match(big.recommendation.note!, /do not claim the whole/);
  assert.ok(big.afterThat!.some((s) => s.includes('/categories/q-a')), 'someone who likes company is told where to find it');
});

test('work already in review is never recommended', () => {
  const snapshot = loadSnapshot();
  const inReview = snapshot.opportunities.filter((o) => o.availability === 'in_review').map((o) => o.number);
  assert.ok(inReview.length > 0, 'fixture: keep at least one, or inject one here');
  for (const skills of [['technical writing'], ['architecture'], ['TypeScript'], ['documentation', 'system design']]) {
    const j = personalize({ intention: 'contribute', skills }, snapshot);
    assert.ok(!inReview.includes(j.recommendation!.issue ?? -1), skills.join());
    assert.ok(!j.alternatives?.some((a) => inReview.some((n) => a.url.endsWith(`/${n}`))));
  }
});

test('no clear match is said plainly and leads to a person, not a forced fit', () => {
  const j = ready({ intention: 'contribute', skills: ['marine biology'] });
  assert.equal(j.recommendation.kind, 'pathway');
  assert.match(j.recommendation.title, /Introduce yourself/);
  assert.match(j.recommendation.fit[0]!, /None of the listed work clearly matches/);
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
  const unstated = ready({ answerNow: true, skills: ['React'] });
  assert.equal(unstated.recommendation.kind, 'opportunity');
  assert.match(unstated.terms!, /does not bring equity/, 'also when no goal was given');
  assert.match(j.privacy, /saves nothing/);
});

test('an issue offered only as an alternative still carries the date of the list', () => {
  const j = ready({ intention: 'contribute', skills: ['technical writing', 'TypeScript'] });
  assert.equal(j.recommendation.kind, 'pathway');
  assert.ok(j.alternatives!.some((a) => a.url.includes('/issues/')));
  assert.match(j.listCheckedOn!, /\d{4}-\d{2}-\d{2}|days old/);
  assert.equal(ready({ intention: 'I have an idea', goal: 'bring_idea' }).listCheckedOn, undefined, 'no issue, no date');
});

test('work that needs a decision first does not come with instructions to build it', () => {
  const j = ready({ intention: 'contribute', skills: ['data migration', 'CRDT'], experience: 'experienced' });
  assert.equal(j.recommendation.needsDecisionFirst, true);
  assert.match(j.afterThat!.join('\n'), /Wait for the decision/);
  assert.doesNotMatch(j.afterThat!.join('\n'), /chit -- task|Set up locally/);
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
