/**
 * personalize_journey: from what a person says they want to one next step.
 *
 * Deterministic and stateless. It uses only what is passed in, says which of
 * the person's words each recommendation rests on, and asks for the missing
 * piece rather than guessing it. The connected agent does the conversation.
 */
import { DOCS, REPO_URL, TERMS, openQuestions, principles, sourceOf, loadDoc, type Source } from './knowledge.ts';
import { USE_THE_LIST, pickIssues, type Issue, type Lookup } from './github.ts';
import { PATHWAYS, READ_THE_LIST, labelsFor, opportunityLinks, pathway, tagsIn, type Area, type Link, type Pathway } from './opportunities.ts';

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
  alternatives?: Link[];
  relevantIdea?: { title: string; text: string };
  terms?: string;
  /** Open issues on GitHub that could suit them, best first. Only when GitHub was read. */
  openIssues?: Issue[];
  sources: Source[];
  guidance: string;
  privacy: string;
  /** How to look for issues, when this journey offers open work. Not sent to the client. */
  openWork?: { labels: string[]; startSmall: boolean; first: boolean };
}

const PRIVACY = 'Used for this answer only. Chitanion saves nothing and passes on nothing you said. All it asks GitHub for is the public list of open work.';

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

/** Common enough to say little about fit on their own. */
const COMMON_TAGS = new Set(['typescript', 'frontend', 'product', 'community']);
const weigh = (tag: string) => (COMMON_TAGS.has(tag) ? 1 : 3);

const isNewcomer = (input: JourneyInput) => input.experience === 'new_to_open_source' || input.collaborationStyle === 'guided';

type Candidate = { score: number; fit: string[]; item: Pathway };
const isOpenWork = (item: Pathway) => item.id === 'open_opportunity';

function rank(input: JourneyInput): Candidate[] {
  const skills = tagsIn(input.skills ?? []);
  const interests = tagsIn(input.interests ?? []);
  const aims = tagsIn(input.intention ? [input.intention] : []);

  return PATHWAYS.filter((p) => !['read_foundations', 'introduce_yourself', 'find_collaborators'].includes(p.id))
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
      if (item.areas.some((a) => input.areas?.includes(a))) {
        score += 4;
        fit.push('It is in an area you chose.');
      }
      if (score > 0 && !fit.length) fit.push('It matches the aim you described.');
      return { score, fit, item };
    })
    .filter((c) => c.score > 0)
    .sort((a, b) => b.score - a.score);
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

function nextActionFor(item: Pathway, url: string, input: JourneyInput): NextAction {
  const small = isOpenWork(item) && isNewcomer(input);
  return {
    do: small
      ? 'Open the list and choose one small issue, or one part of a larger one. Check that nobody has claimed it or opened a pull request for it, then comment with what you could take on and what you would need help with.'
      : item.action,
    where: url,
    doneWhen: small ? 'Your comment names the issue or part you would take on.' : item.doneWhen,
  };
}

export function personalize(input: JourneyInput): Journey {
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
  const ranked = rank(input);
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
    picks = ranked.length ? ranked : [as('introduce_yourself', 'Nothing you shared points clearly to one kind of work here, so ask a person rather than force a fit.')];
    // Someone who wants to contribute always sees the live list, however well other things match.
    if (!isOpenWork(picks[0]!.item)) picks = [picks[0]!, as('open_opportunity', ''), ...picks.slice(1).filter((c) => !isOpenWork(c.item))];
  }

  const [best, ...rest] = picks as [Candidate, ...Candidate[]];
  // Labels come from what the person brings; an aim is too vague to filter by.
  const labels = labelsFor(tagsIn([...(input.skills ?? []), ...(input.interests ?? [])]).keys(), input.areas);
  const links = opportunityLinks(labels, isNewcomer(input));
  const { item } = best;
  const recommendation: Recommendation = { title: item.title, url: isOpenWork(item) ? links[0]!.url : item.url, summary: item.summary, why: item.why, fit: best.fit };
  if (isOpenWork(item)) {
    recommendation.note = `The link opens the live list on GitHub. ${links[0]!.summary}${links.length > 1 ? ' It can be empty; the alternatives show more.' : ''}`;
  } else if (item.id === 'challenge_foundations') {
    const wanted = firstMatch(QUESTION_FOR, tags, 'OQ-01');
    const q = openQuestions().find((x) => x.id === wanted);
    if (q) recommendation.focus = `${q.id}, ${q.topic}: ${q.question}`;
  }
  const sources: Source[] = [sourceOf(loadDoc(item.doc))];

  const offersIssues = picks.some((c) => isOpenWork(c.item));
  const room = depth === 'brief' ? 1 : 2;
  // Lists not shown yet. The unfiltered one always keeps its place, because a filtered one can be empty.
  const unseen = offersIssues ? links.slice(isOpenWork(item) ? 1 : 0) : [];
  const alternatives: Link[] = [
    ...unseen.slice(0, -1).slice(0, room - 1),
    ...unseen.slice(-1),
    ...rest.filter((c) => !isOpenWork(c.item)).map((c) => ({ title: c.item.title, url: c.item.url, summary: c.item.summary })),
  ].slice(0, room);

  const journey: Journey = {
    status: 'ready',
    basedOn,
    recommendation,
    nextAction: nextActionFor(item, recommendation.url, input),
    sources,
    guidance:
      'Lead with the recommendation and its one next action, and say why it fits in terms of what the person told you. Mention alternatives only briefly. Let them decide: nothing is claimed or posted for them, though you can help draft a comment for them to review and post.' +
      (offersIssues ? ` ${READ_THE_LIST}` : ''),
    privacy: PRIVACY,
    ...(offersIssues && { openWork: { labels, startSmall: isNewcomer(input), first: isOpenWork(item) } }),
  };

  const after: string[] = [];
  if (isOpenWork(item)) {
    after.push('If the issue is labelled needs-decision, comment with the option you would choose and why. Code waits for the decision.');
    if (input.familiarity !== 'already_contributing') after.push(`Introduce yourself: ${pathway('introduce_yourself').url}. Maintainers aim to reply within 48 hours.`);
  }
  if (input.collaborationStyle === 'together' && item.id !== 'find_collaborators') {
    after.push(`Find someone to pair with: ${pathway('find_collaborators').url}. Say what you are working on and the skills you are looking for.`);
  }
  if (isOpenWork(item) || item.id === 'newcomer_notes') {
    after.push('Set up locally: call get_contributor_guide with topic "setup" for the current requirements and commands, rather than answering from memory.');
  }
  if (isOpenWork(item)) after.push('Give your agent the brief for the issue you chose: npm run chit -- task <number>');
  if (depth === 'detailed') after.push(`The whole path, step by step: ${REPO_URL}/blob/main/${DOCS.buildWithUs.path}#how-to-start`);
  if (after.length) journey.afterThat = after;
  if (alternatives.length) journey.alternatives = alternatives;
  if (depth !== 'brief') {
    const manifesto = loadDoc('manifesto');
    const p = principles(manifesto).find((x) => x.number === firstMatch(PRINCIPLE_FOR, tags, 1));
    if (p) {
      journey.relevantIdea = { title: `Manifesto principle ${p.number}: ${p.title}`, text: p.text };
      sources.push(sourceOf(manifesto, p.section));
    }
  }
  if (goal === 'contribute' || offersIssues) journey.terms = TERMS;
  return journey;
}

/** Add what is open on GitHub now. Without it, the journey stands as it is, with links. */
export function withOpenIssues({ openWork, ...journey }: Journey, found: Lookup | undefined): Journey {
  // Without the pull requests, an issue someone is working on could look free: keep the links.
  if (!openWork || !found?.ok || !found.pullRequestsChecked) return journey;
  // Work that someone is already doing is never suggested to a particular person.
  const { issues, matched } = pickIssues(found.issues.filter((i) => i.status !== 'in_progress'), openWork.labels, openWork.startSmall);
  // Naming issues that don't fit would be a forced match; the links say enough.
  if (!issues.length || !matched || (!openWork.labels.length && !openWork.first)) return journey;
  const guidance = journey.guidance.replace(READ_THE_LIST, USE_THE_LIST);
  const [best] = issues as [Issue, ...Issue[]];
  const result: Journey = { ...journey, guidance, openIssues: issues.slice(0, 3) };
  if (openWork.first && openWork.labels.length) {
    const ask = openWork.startSmall
      ? 'comment with the part you could take on and what you would need help with'
      : best.status === 'needs_decision'
        ? 'comment with the option you would choose and why. Code waits for the decision'
        : 'comment with how you would approach it';
    result.nextAction = {
      // Some pull requests that cover an issue don't say "Closes #n", so the person still checks.
      do: `Read issue #${best.number}, check that nobody has claimed it or opened a pull request for it, and ${ask}.`,
      where: best.url,
      doneWhen: 'Your comment is on the issue.',
    };
  }
  return result;
}
