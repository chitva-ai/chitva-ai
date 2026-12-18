/**
 * Where someone can take part: links to the open opportunities on GitHub, and
 * the standing ways in that need no issue. Issues are never copied here. They
 * open, close and get claimed on GitHub, so that is where people read them.
 */
import { APP_URL, REPO_URL, SITE_URL, discussions, type DocId } from './knowledge.ts';

export const AREAS = ['ai_engineering', 'integrations', 'product_experience', 'architecture_and_testing', 'documentation', 'foundations_and_community'] as const;
export type Area = (typeof AREAS)[number];

/** What people say they do (the tags below) → the repository's issue labels. */
const LABEL_FOR: Record<string, string> = {
  react: 'frontend', frontend: 'frontend', design: 'frontend', accessibility: 'accessibility', ai: 'ai', evaluation: 'testing', testing: 'testing',
  performance: 'performance', writing: 'documentation', node: 'tech-debt', backend: 'tech-debt', architecture: 'tech-debt', data: 'tech-debt',
};
const LABELS_IN: Partial<Record<Area, string[]>> = {
  ai_engineering: ['ai'],
  product_experience: ['frontend', 'accessibility'],
  architecture_and_testing: ['testing', 'performance', 'tech-debt'],
  documentation: ['documentation'],
};

export const labelsFor = (tags: Iterable<string>, areas: Area[] = []): string[] => [
  ...new Set([...[...tags].flatMap((t) => LABEL_FOR[t] ?? []), ...areas.flatMap((a) => LABELS_IN[a] ?? [])]),
];

export interface Link {
  title: string;
  url: string;
  summary: string;
}

const either = new Intl.ListFormat('en-GB', { type: 'disjunction' });

/** GitHub reads `label:a,b` as either label. */
function issuesUrl(...labels: string[]) {
  const query = ['is:open', 'label:opportunity', ...labels.map((l) => `label:${l}`)].join(' ');
  return `${REPO_URL}/issues?q=${encodeURIComponent(query).replaceAll('%20', '+')}`;
}

/** Live lists, closest match first. A narrow one can be empty, so the last is always everything. */
export function opportunityLinks(labels: string[], startSmall = false): Link[] {
  const links: Link[] = [];
  if (labels.length) {
    links.push({ title: 'Open opportunities that match', url: issuesUrl(labels.join(',')), summary: `Labelled ${either.format(labels)}.` });
  }
  if (startSmall) links.push({ title: 'Good first issues', url: issuesUrl('"good first issue"'), summary: 'Small, with a clear finish.' });
  links.push({ title: 'All open opportunities', url: issuesUrl(), summary: 'Every scoped issue that is open now.' });
  return links;
}

/** Sent with every link to issues: an agent without a list must not fill the gap itself. */
export const READ_THE_LIST =
  'Chitanion links to the live list on GitHub and holds no copy. If you can open web pages, read the first link and suggest one issue that fits, or at most three, leaving out any with an assignee or a linked pull request; if it is empty, use the next link. If you cannot, give the person the link and say what to look for. Never name, number or describe an issue you have not read there.';

/** A way to take part that is always open. Each one is described in `doc`. */
export interface Pathway {
  id: string;
  title: string;
  areas: Area[];
  summary: string;
  why: string;
  url: string;
  tags: string[];
  action: string;
  doneWhen: string;
  doc: DocId;
}

export const PATHWAYS: Pathway[] = [
  {
    id: 'open_opportunity',
    title: 'Choose an open opportunity on GitHub',
    areas: ['ai_engineering', 'product_experience', 'architecture_and_testing'],
    summary: 'Each one is a scoped issue that says why it matters, what is in and out of scope, and when it is done.',
    why: 'It is real work the project needs, and a maintainer reviews what you make.',
    url: issuesUrl(),
    // Writing is left out: a newcomer's setup notes are the better first step.
    tags: ['typescript', ...Object.keys(LABEL_FOR).filter((t) => t !== 'writing')],
    action: 'Open the list, choose one issue, check that nobody has claimed it or opened a pull request for it, and comment with how you would approach it.',
    doneWhen: 'Your comment is on the issue. That claims the work.',
    doc: 'contributing',
  },
  {
    id: 'try_the_map',
    title: 'Use Chitváài Map on a real conversation',
    areas: ['product_experience'],
    summary: 'Try the live product on something you are actually thinking about, and notice what helps and what gets in the way.',
    why: 'The fastest way to understand the idea is to feel it: AI proposes structure, and you decide what stays.',
    url: APP_URL,
    tags: ['product', 'research', 'design'],
    action: `Open ${APP_URL} and map one real conversation or problem, for about ten minutes.`,
    doneWhen: 'You can name one thing that helped your thinking and one that got in the way.',
    doc: 'buildWithUs',
  },
  {
    id: 'challenge_foundations',
    title: 'Challenge the Manifesto or RFC-0001',
    areas: ['foundations_and_community'],
    summary: 'Answer one of the RFC’s open questions, or question a principle, in a public Governance discussion.',
    why: 'Both documents are version 0.1. They invite people to question assumptions, propose alternatives and bring evidence.',
    url: discussions('governance'),
    tags: ['governance', 'economics', 'community', 'strategy', 'legal', 'research'],
    action: 'Choose one open question and write what your experience says about it in a Governance discussion, quoting the section you are answering.',
    doneWhen: 'Your reasoning is posted where others can respond to it.',
    doc: 'collaboration',
  },
  {
    id: 'explore_idea',
    title: 'Bring a problem or an idea',
    areas: ['foundations_and_community'],
    summary: 'Open an Ideas discussion. Half-formed ideas are welcome, and nothing there is a commitment. A clear one with an owner becomes a scoped opportunity.',
    why: 'An opportunity is the basic unit of OCCE, and someone has to see the problem first.',
    url: discussions('ideas'),
    tags: ['idea', 'product', 'strategy', 'domain'],
    action: 'Write an Ideas post that says what the problem is, who it affects, and what would be better.',
    doneWhen: 'Someone else could explain the problem back to you from your post.',
    doc: 'collaboration',
  },
  {
    id: 'integration_note',
    title: 'Propose how a map could connect to other tools',
    areas: ['integrations'],
    summary: 'Write a short design note on reading a map from, or feeding it into, other tools through MCP or an API. This area is exploratory: a note comes before code.',
    why: 'Integrations are on the roadmap as a direction to explore, starting with a short design note.',
    url: discussions('ideas'),
    tags: ['mcp', 'api', 'backend', 'architecture', 'ai'],
    action: 'Post a one-page design note in Ideas: one tool, one direction (read or write), and who decides what enters the map.',
    doneWhen: 'The note names a real use, the data that crosses the boundary and the open questions.',
    doc: 'buildWithUs',
  },
  {
    id: 'newcomer_notes',
    title: 'Write onboarding notes as a newcomer',
    areas: ['documentation'],
    summary: 'Set the project up from the docs and write down every point where you hesitated.',
    why: 'The contributor guide calls notes by someone new to the code the most valuable kind of documentation, and you can only write them once.',
    url: `${REPO_URL}/blob/main/CONTRIBUTING.md#setup`,
    tags: ['writing', 'teaching', 'research', 'community'],
    action: 'Follow the setup guide and keep a list of each unclear step, then open an issue or a small pull request with what you found.',
    doneWhen: 'One confusing step is fixed, or reported with a suggestion.',
    doc: 'buildWithUs',
  },
  {
    id: 'find_collaborators',
    title: 'Find someone to work with',
    areas: ['foundations_and_community'],
    summary: 'Post in Q&A with the skills you need or can offer. The outcome stays on GitHub, so others can find it later.',
    why: 'OCCE starts from the idea that capabilities and problems exist but do not find each other.',
    url: discussions('q-a'),
    tags: ['community', 'collaboration', 'domain'],
    action: 'Post in Q&A: what you are trying to do, the skills you need and the skills you can offer in return.',
    doneWhen: 'Your post names one concrete thing a collaborator could help with.',
    doc: 'collaboration',
  },
  {
    id: 'introduce_yourself',
    title: 'Introduce yourself and ask for a first task',
    areas: ['foundations_and_community'],
    summary: 'Post who you are, what you would like to work on and a public profile. The working agreement is that a maintainer replies within 48 hours and suggests one ready task.',
    why: 'When no listed work fits, a person can suggest something that does.',
    url: discussions('introductions'),
    tags: ['community', 'collaboration'],
    action: 'Post in Introductions: what you enjoy, what you would like to try, and how much time you have.',
    doneWhen: 'Your introduction is posted.',
    doc: 'collaboration',
  },
  {
    id: 'read_foundations',
    title: 'Read the ideas behind Chitváài',
    areas: ['foundations_and_community'],
    summary: 'The Manifesto (about three minutes) says how people and AI build together. RFC-0001 (about ten) proposes how contributions could be exchanged.',
    why: 'They tell you quickly whether this is a project you want to spend time on.',
    url: `${SITE_URL}/manifesto`,
    tags: ['learning'],
    action: `Read ${SITE_URL}/manifesto and pick the one principle you most agree or disagree with.`,
    doneWhen: 'You can say in a sentence why that principle matters to you.',
    doc: 'manifesto',
  },
];

export const pathway = (id: string): Pathway => {
  const found = PATHWAYS.find((p) => p.id === id);
  if (!found) throw new Error(`Unknown pathway: ${id}`);
  return found;
};

/**
 * Words people use → the tags above. Matching is deliberately simple and
 * visible: the connected agent does the language understanding, and every
 * recommendation says which of the person's own words it rests on.
 */
const VOCABULARY: Record<string, RegExp> = {
  react: /\breact\b/i,
  typescript: /\b(typescript|javascript|ts|js)\b/i,
  node: /\b(node(\.?js)?|express)\b/i,
  frontend: /\b(front[ -]?end|ui|css|web dev\w*|full[ -]?stack|react)\b/i,
  backend: /\b(back[ -]?end|server|full[ -]?stack|node(\.?js)?|infrastructure|devops)\b/i,
  performance: /\b(performance|optimi[sz]\w*|bundl\w*|web vitals|vite|webpack|rollup)\b/i,
  testing: /\b(test\w*|qa|quality|tdd)\b/i,
  evaluation: /\b(evals?|evaluation\w*|benchmark\w*)\b/i,
  ai: /\b(ai|llms?|machine learning|ml|prompt\w*|agents?|agentic|gemini|claude|gpt)\b/i,
  mcp: /\b(mcp|model context protocol|integrations?|plugins?)\b/i,
  api: /\b(apis?|webhooks?|integrations?)\b/i,
  accessibility: /\b(accessib\w*|a11y|aria|screen[ -]?readers?|wcag|inclusive)\b/i,
  design: /\b(design(er|ers|ing)?|ux|interaction\w*|figma|prototyp\w*)\b/i,
  writing: /\b(writ(e|er|ing)|documentation|docs|editor|editing|content|technical writ\w*)\b/i,
  teaching: /\b(teach\w*|education\w*|mentor\w*|training|workshops?)\b/i,
  architecture: /\b(architect\w*|system design|distributed|domain model\w*)\b/i,
  data: /\b(data (migration|model\w*|engineer\w*)|databases?|sql|postgres\w*|crdts?|yjs)\b/i,
  research: /\b(research\w*|user interviews?|ethnograph\w*|facilitat\w*)\b/i,
  community: /\b(communit\w*|open[ -]?source|organi[sz]ing|events?|volunteer\w*)\b/i,
  governance: /\b(governance|policy|policies|decision[ -]?making|cooperatives?|co-ops?)\b/i,
  economics: /\b(economi\w*|incentives?|business model\w*|finance|mechanism design|markets?)\b/i,
  legal: /\b(legal|law|lawyer|licen[cs]\w*|intellectual property)\b/i,
  strategy: /\b(strateg\w*|product manage\w*|product owner|founder|leadership)\b/i,
  product: /\b(product\w*)\b/i,
};

/** tag → the person's own phrase that mentions it. */
export function tagsIn(phrases: string[]): Map<string, string> {
  const out = new Map<string, string>();
  for (const phrase of phrases) {
    for (const [tag, pattern] of Object.entries(VOCABULARY)) {
      if (!out.has(tag) && pattern.test(phrase)) out.set(tag, phrase.trim());
    }
  }
  return out;
}
