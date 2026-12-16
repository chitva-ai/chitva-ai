/**
 * personalize_journey: from what a person says they want to one next step.
 *
 * Deterministic and stateless. It uses only what is passed in, says which of
 * the person's words each recommendation rests on, and asks for the missing
 * piece rather than guessing it. The connected agent does the conversation.
 */
import { DOCS, REPO_URL, TERMS, issue, openQuestions, principles, sourceOf, loadDoc, type Source } from './knowledge.ts';
import { PATHWAYS, freshness, loadSnapshot, pathway, tagsIn, type Area, type Opportunity, type Pathway, type Snapshot } from './opportunities.ts';

export const GOALS = ['understand', 'contribute', 'shape_foundations', 'bring_idea', 'find_collaborators'] as const;
export type Goal = (typeof GOALS)[number];
export const EXPERIENCE = ['new_to_open_source', 'some_experience', 'experienced'] as const;
export const FAMILIARITY = ['new_to_chitvaai', 'know_the_basics', 'already_contributing'] as const;
export const STYLES = ['guided', 'independent', 'together'] as const;
export const DEPTHS = ['brief', 'standard', 'detailed'] as const;

export interface JourneyInput {
  intention?: string | undefined;
  goal?: Goal | undefined;
  skills?: string[] | undefined;
  interests?: string[] | undefined;
  experience?: (typeof EXPERIENCE)[number] | undefined;
  familiarity?: (typeof FAMILIARITY)[number] | undefined;
  collaborationStyle?: (typeof STYLES)[number] | undefined;
  areas?: Area[] | undefined;
  guidanceDepth?: (typeof DEPTHS)[number] | undefined;
  answerNow?: boolean | undefined;
}

export interface Question {
  about: 'intention' | 'capabilities';
  ask: string;
  examples: string[];
}

export interface Recommendation {
  title: string;
  url: string;
  summary: string;
  why: string;
  /** Why this fits this person, in terms of what they said. */
  fit: string[];
  kind: 'opportunity' | 'pathway';
  issue?: number;
  size?: string;
  needsDecisionFirst?: boolean;
  mayNeedToLearn?: string[];
  focus?: string;
  note?: string;
}

export interface NextAction {
  do: string;
  where: string;
  doneWhen: string;
}

export interface Journey {
  status: 'needs_input' | 'ready';
  basedOn: Record<string, string | string[]>;
  questions?: Question[];
  recommendation?: Recommendation;
  nextAction?: NextAction;
  afterThat?: string[];
  alternatives?: { title: string; url: string; summary: string }[];
  relevantIdea?: { title: string; text: string };
  terms?: string;
  listCheckedOn?: string;
  sources: Source[];
  guidance: string;
  privacy: string;
}

const PRIVACY = 'Used for this answer only. Chitanion saves nothing and sends nothing anywhere.';

const ASK_INTENTION: Question = {
  about: 'intention',
  ask: 'What would you like to get out of Chitváài?',
  examples: ['understand the idea', 'contribute to something real', 'challenge or shape the principles', 'bring a problem or an idea', 'find people to work with'],
};
const ASK_CAPABILITIES: Question = {
  about: 'capabilities',
  ask: 'What do you do well, or what are you curious about? Anything counts, not only code.',
  examples: ['React and accessibility', 'testing AI systems', 'writing and teaching', 'economics or governance'],
};

const isFilled = (v: unknown) => (Array.isArray(v) ? v.length > 0 : v !== undefined && v !== '' && v !== false);

/** Only a fallback: the calling agent is asked to set `goal` from the person's words. */
export function goalFrom(intention: string): Goal {
  if (/\b(contribut\w*|build|code|fix|ship|work on|help (out|with)|take on)\b/i.test(intention)) return 'contribute';
  if (/\b(manifesto|rfc|governance|principles?|challenge|critique)\b/i.test(intention)) return 'shape_foundations';
  if (/\b(collaborators?|co-?founders?|partners?|find (people|someone))\b/i.test(intention)) return 'find_collaborators';
  if (/\b(idea|problem|propose|proposal|suggest\w*)\b/i.test(intention)) return 'bring_idea';
  if (/\b(understand|learn|curious|explore|what is|know more)\b/i.test(intention)) return 'understand';
  return 'contribute';
}

/** In nearly every issue, so it says little about fit on its own. */
const COMMON_TAGS = new Set(['typescript', 'frontend', 'product', 'community']);
const weigh = (tag: string) => (COMMON_TAGS.has(tag) ? 1 : 3);

const isNewcomer = (input: JourneyInput) => input.experience === 'new_to_open_source' || input.collaborationStyle === 'guided';
/** Nobody's first contribution should be to own a large piece of work alone. */
const isBigFirstStep = (item: Opportunity | Pathway, input: JourneyInput) => isOpportunity(item) && item.size === 'L' && isNewcomer(input);

type Candidate = { score: number; fit: string[]; item: Opportunity | Pathway };
const isOpportunity = (item: Opportunity | Pathway): item is Opportunity => 'number' in item;

function rank(input: JourneyInput, snapshot: Snapshot): Candidate[] {
  const skills = tagsIn(input.skills ?? []);
  const interests = tagsIn(input.interests ?? []);
  const aims = tagsIn(input.intention ? [input.intention] : []);
  const newcomer = isNewcomer(input);
  const seasoned = !newcomer && (input.experience === 'experienced' || input.collaborationStyle === 'independent');

  const standing = PATHWAYS.filter((p) => !['read_foundations', 'introduce_yourself', 'find_collaborators'].includes(p.id));
  const open = snapshot.opportunities.filter((o) => o.availability !== 'in_review');

  return [...open, ...standing]
    .map((item): Candidate => {
      const matched = { skills: new Set<string>(), interests: new Set<string>() };
      let score = 0;
      for (const tag of item.tags) {
        if (skills.has(tag)) {
          score += weigh(tag);
          matched.skills.add(skills.get(tag)!);
        } else if (interests.has(tag)) {
          score += weigh(tag) * 0.8;
          matched.interests.add(interests.get(tag)!);
        } else if (aims.has(tag)) {
          score += weigh(tag) * 0.4;
        }
      }
      const fit: string[] = [];
      if (matched.skills.size) fit.push(`It uses what you bring: ${[...matched.skills].join(', ')}.`);
      if (matched.interests.size) fit.push(`It touches what interests you: ${[...matched.interests].join(', ')}.`);
      if (input.areas?.includes(item.area)) {
        score += 4;
        fit.push('It is in an area you chose.');
      }
      if (score === 0) return { score, fit, item };

      if (isOpportunity(item)) {
        if (newcomer) {
          score += item.goodFirstIssue ? 3 : item.size === 'L' ? -4 : -1;
          if (item.goodFirstIssue) fit.push('It is small and marked as a good first issue.');
        } else if (seasoned) {
          score += item.size === 'S' ? 0 : 1.5;
          if (item.size === 'L') fit.push('It is substantial enough to own from design to delivery.');
        }
        if (item.availability === 'needs_decision') score -= 1.5;
      } else if (!matched.skills.size && !matched.interests.size && !input.areas?.includes(item.area)) {
        score -= 1; // A standing invitation loses to scoped work when only the aim hints at it.
      }
      if (!fit.length) fit.push('It matches the aim you described.');
      return { score, fit, item };
    })
    .filter((c) => c.score > 0)
    .sort((a, b) => b.score - a.score);
}

function describe({ item, fit }: Candidate, input: JourneyInput): Recommendation {
  const shared = { title: item.title, summary: item.summary, why: item.why, fit };
  if (!isOpportunity(item)) return { ...shared, kind: 'pathway', url: item.url };
  const known = tagsIn([...(input.skills ?? [])]);
  const gaps = item.skills.filter((s) => ![...tagsIn([s]).keys()].some((t) => known.has(t)));
  return {
    ...shared,
    kind: 'opportunity',
    url: issue(item.number),
    issue: item.number,
    size: item.size,
    ...(item.availability === 'needs_decision' && { needsDecisionFirst: true }),
    ...(gaps.length && isFilled(input.skills) && { mayNeedToLearn: gaps }),
    ...(isBigFirstStep(item, input)
      ? { note: 'This is a large piece of work for a first contribution. Offer one part of it; do not claim the whole.' }
      : item.note && { note: item.note }),
  };
}

const QUESTION_FOR: [string, string][] = [
  ['economics', 'OQ-07'], ['legal', 'OQ-03'], ['ai', 'OQ-06'], ['governance', 'OQ-05'], ['strategy', 'OQ-05'],
  ['community', 'OQ-08'], ['teaching', 'OQ-04'], ['research', 'OQ-01'],
];
const PRINCIPLE_FOR: [string, number][] = [
  ['economics', 7], ['legal', 7], ['governance', 10], ['evaluation', 4], ['ai', 3], ['mcp', 3], ['accessibility', 1], ['design', 1], ['research', 1],
  ['writing', 5], ['teaching', 5], ['testing', 4], ['performance', 9], ['architecture', 8], ['data', 8], ['backend', 8], ['community', 6], ['product', 1],
];
const firstMatch = <T>(table: [string, T][], tags: Map<string, string>, fallback: T): T =>
  table.find(([tag]) => tags.has(tag))?.[1] ?? fallback;

function nextActionFor(rec: Recommendation, item: Opportunity | Pathway, input: JourneyInput): NextAction {
  if (!isOpportunity(item)) return { do: item.action, where: item.url, doneWhen: item.doneWhen };
  if (isBigFirstStep(item, input)) {
    return {
      do: `Read issue #${item.number} and comment with the one part you could take on, what you would need help with, and that you would like to work on it with someone.`,
      where: rec.url,
      doneWhen: 'Your comment names one part and asks for a partner for the rest.',
    };
  }
  return rec.needsDecisionFirst
    ? { do: `Read issue #${item.number} and comment with the option you would choose and why.`, where: rec.url, doneWhen: 'Your view is on the issue, so the decision can be made.' }
    : { do: `Open issue #${item.number}, check that nobody has claimed it, and comment with how you would approach it.`, where: rec.url, doneWhen: 'Your comment is on the issue. That claims the work.' };
}

export function personalize(input: JourneyInput, snapshot = loadSnapshot()): Journey {
  const depth = input.guidanceDepth ?? 'standard';
  const basedOn = Object.fromEntries(
    Object.entries(input).filter(([k, v]) => k !== 'answerNow' && isFilled(v)),
  ) as Record<string, string | string[]>;

  // `goal` is the agent's reading, so on its own it may be a guess. Only the
  // person's own words (or their wish not to say) unlock a recommendation.
  const hasIntent = isFilled(input.intention);
  const hasCapabilities = isFilled(input.skills) || isFilled(input.interests) || isFilled(input.areas);
  const goal = input.goal ?? (input.intention ? goalFrom(input.intention) : undefined);

  const questions: Question[] = [];
  if (!input.answerNow) {
    if (!hasIntent) questions.push(ASK_INTENTION);
    if (!hasCapabilities && goal !== 'bring_idea' && goal !== 'find_collaborators') questions.push(ASK_CAPABILITIES);
  }
  if (questions.length) {
    return {
      status: 'needs_input',
      basedOn,
      questions,
      sources: [],
      guidance:
        'Ask this in one short, natural message and stop there: suggest no next step, not even a default one, until they reply. Then call again with their answers, in their words. Do not ask again about anything in basedOn. If they would rather not say, call with answerNow: true.',
      privacy: PRIVACY,
    };
  }

  const tags = tagsIn([...(input.skills ?? []), ...(input.interests ?? []), ...(input.intention ? [input.intention] : [])]);
  const ranked = rank(input, snapshot);
  const as = (id: string, fit: string): Candidate => ({ item: pathway(id), fit: [fit], score: 1 });
  const startedReading = input.familiarity !== undefined && input.familiarity !== 'new_to_chitvaai';

  let picks: Candidate[];
  if (goal === 'shape_foundations') {
    picks = [as('challenge_foundations', 'You want to shape the principles, and both documents are open to change.'), as('explore_idea', '')];
  } else if (goal === 'bring_idea') {
    picks = [as('explore_idea', 'You have something to bring, and this is where ideas start.'), as('find_collaborators', '')];
  } else if (goal === 'find_collaborators') {
    picks = [as('find_collaborators', 'You are looking for people, and this is where skills are asked for and offered.'), as('explore_idea', '')];
  } else if (goal === 'understand' || (goal === undefined && !ranked.length)) {
    const read = as('read_foundations', goal ? 'You want to understand it first, and this is the short way in.' : 'You have not decided what you want from it yet, and this helps you find out.');
    const tryIt = as('try_the_map', startedReading ? 'You know the idea already, so the next step is to feel it.' : 'It shows the idea in practice.');
    picks = startedReading ? [tryIt, as('challenge_foundations', '')] : [read, tryIt];
  } else {
    picks = ranked.length ? ranked : [as('introduce_yourself', 'None of the listed work clearly matches what you shared, so ask a person rather than force a fit.'), as('newcomer_notes', '')];
  }

  const [best, ...rest] = picks as [Candidate, ...Candidate[]];
  const recommendation = describe(best, input);
  const sources: Source[] = [];

  if (!isOpportunity(best.item)) {
    if (best.item.id === 'challenge_foundations') {
      const wanted = firstMatch(QUESTION_FOR, tags, 'OQ-01');
      const q = openQuestions().find((x) => x.id === wanted);
      if (q) recommendation.focus = `${q.id}, ${q.topic}: ${q.question}`;
    }
    sources.push(sourceOf(loadDoc(best.item.doc)));
  } else {
    sources.push({ title: `Issue #${best.item.number}: ${best.item.title}`, url: recommendation.url, asOf: `checked ${snapshot.checkedOn}` });
  }

  const journey: Journey = {
    status: 'ready',
    basedOn,
    recommendation,
    nextAction: nextActionFor(recommendation, best.item, input),
    sources,
    guidance:
      'Lead with the recommendation and its one next action, and say why it fits in terms of what the person told you. Mention alternatives only briefly. Let them decide: nothing is claimed or posted for them, though you can help draft a comment for them to review and post.',
    privacy: PRIVACY,
  };

  const after: string[] = [];
  if (isOpportunity(best.item)) {
    if (input.familiarity !== 'already_contributing') after.push(`Introduce yourself: ${pathway('introduce_yourself').url}. Maintainers aim to reply within 48 hours.`);
  }
  if (input.collaborationStyle === 'together' && best.item !== pathway('find_collaborators')) {
    after.push(`Find someone to pair with: ${pathway('find_collaborators').url}. Say what you are working on and the skills you are looking for.`);
  }
  if (recommendation.needsDecisionFirst) {
    after.push(`Wait for the decision to be recorded on issue #${recommendation.issue} before setting up or writing code.`);
  } else if (isOpportunity(best.item) || best.item.id === 'newcomer_notes') {
    after.push('Set up locally: call get_contributor_guide with topic "setup" for the current requirements and commands, rather than answering from memory.');
  }
  if (isOpportunity(best.item) && !recommendation.needsDecisionFirst) after.push(`Give your agent the brief: npm run chit -- task ${best.item.number}`);
  if (depth === 'detailed') after.push(`The whole path, step by step: ${REPO_URL}/blob/main/${DOCS.buildWithUs.path}#how-to-start`);
  if (after.length) journey.afterThat = after;

  const alternatives = rest.slice(0, depth === 'brief' ? 1 : 2);
  if (alternatives.length) {
    journey.alternatives = alternatives.map(({ item }) => ({
      title: item.title,
      url: isOpportunity(item) ? issue(item.number) : item.url,
      summary: item.summary,
    }));
  }
  // Any issue named here, first choice or alternative, comes from the dated snapshot.
  if ([best, ...alternatives].some((c) => isOpportunity(c.item))) journey.listCheckedOn = freshness(snapshot.checkedOn).confirm;
  if (depth !== 'brief') {
    const manifesto = loadDoc('manifesto');
    const p = principles(manifesto).find((x) => x.number === firstMatch(PRINCIPLE_FOR, tags, 1));
    if (p) {
      journey.relevantIdea = { title: `Manifesto principle ${p.number}: ${p.title}`, text: p.text };
      sources.push(sourceOf(manifesto, p.section));
    }
  }
  if (goal === 'contribute' || isOpportunity(best.item)) journey.terms = TERMS;
  return journey;
}
