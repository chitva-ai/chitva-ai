/**
 * What Chitanion knows, and where it comes from.
 *
 * The text is never copied here: every topic points at sections of the
 * reviewed documents in docs/, read from this clone when a tool is called. So
 * `git pull` (or, for the hosted server, a redeploy) is the update mechanism, an
 * answer can always cite its source, and
 * a renamed heading fails a test instead of going quietly stale.
 */
import { readFileSync } from 'node:fs';
import { absoluteLinks, lead, parseSections, type Section } from './markdown.ts';

export const REPO_URL = 'https://github.com/chitva-ai/chitva-ai';
export const SITE_URL = 'https://chitvaai.com';
export const APP_URL = 'https://app.chitvaai.com';
export const discussions = (category: string) => `${REPO_URL}/discussions/categories/${category}`;

const ROOT = new URL('../../', import.meta.url);

export const DOCS = {
  manifesto: { path: 'docs/MANIFESTO.md', title: 'The Agentic Agile Product Development Manifesto', page: `${SITE_URL}/manifesto` },
  rfc: { path: 'docs/rfcs/0001-open-collaboration-community-exchange.md', title: 'RFC-0001: Open Collaboration Community Exchange', page: `${SITE_URL}/occe` },
  strategy: { path: 'docs/STRATEGY.md', title: 'Chitváài Strategy' },
  roadmap: { path: 'docs/ROADMAP.md', title: 'Roadmap' },
  buildWithUs: { path: 'docs/community/BUILD-WITH-US.md', title: 'Build Chitváài with us' },
  collaboration: { path: 'docs/community/COLLABORATION.md', title: 'How we collaborate' },
  contributing: { path: 'CONTRIBUTING.md', title: 'Contributing to Chitváài' },
} satisfies Record<string, { path: string; title: string; page?: string }>;
export type DocId = keyof typeof DOCS;

export interface Source {
  title: string;
  url: string;
  /** The same text on chitvaai.com, for documents published there. */
  page?: string;
  /** What the document says about its own currency: a version or a review date. */
  asOf?: string;
}

export interface Doc {
  id: DocId;
  text: string;
  sections: Section[];
  asOf?: string;
}

export function loadDoc(id: DocId): Doc {
  const { path } = DOCS[id];
  let raw: string;
  try {
    raw = readFileSync(new URL(path, ROOT), 'utf8');
  } catch {
    throw new Error(`${path} is missing from this clone. Run git pull (or clone ${REPO_URL} again), then retry.`);
  }
  const text = absoluteLinks(raw, path, REPO_URL);
  const version = text.match(/Version:?\**\s*(\d+(?:\.\d+)*)/)?.[1];
  const reviewed = text.match(/Last reviewed:\**\s*([0-9]{1,2} \w+ \d{4})/)?.[1];
  const asOf = version ? `version ${version}` : reviewed && `reviewed ${reviewed}`;
  return { id, text, sections: parseSections(text), ...(asOf && { asOf }) };
}

export function sourceOf(doc: Doc, section?: Section): Source {
  const { path, title, page } = DOCS[doc.id] as { path: string; title: string; page?: string };
  const hash = section && section.depth > 1 ? `#${section.anchor}` : '';
  return {
    title: hash ? `${title} › ${section!.title}` : title,
    url: `${REPO_URL}/blob/main/${path}${hash}`,
    ...(page && { page: `${page}${hash}` }),
    ...(doc.asOf && { asOf: doc.asOf }),
  };
}

export function findSection(doc: Doc, title: string): Section {
  const found = doc.sections.find((s) => s.title === title);
  if (!found) {
    throw new Error(`${DOCS[doc.id].path} has no section "${title}". The document changed: update mcp/src/knowledge.ts.`);
  }
  return found;
}

/** [document, exact heading]. A topic's first section is the one a brief answer uses. */
type Ref = readonly [DocId, string];

export const CHITVAAI_TOPICS = {
  overview: [['strategy', '1. Vision'], ['strategy', '2. Mission'], ['strategy', 'What Chitváài is'], ['buildWithUs', 'Why Chitváài should exist']],
  mission: [['strategy', '1. Vision'], ['strategy', '2. Mission'], ['buildWithUs', 'Why Chitváài should exist']],
  product_today: [['buildWithUs', 'What exists today (verified)'], ['buildWithUs', 'What remains open']],
  // Live status is on the project board, which the roadmap guide links to and never copies.
  roadmap: [['roadmap', 'Roadmap'], ['strategy', '5. Product direction']],
  principles: [['strategy', '4. Founding principles']],
  how_we_build: [['strategy', '6. How we build']],
  what_it_is_not: [['strategy', 'What Chitváài is not']],
  the_name: [['strategy', 'The name']],
} satisfies Record<string, readonly Ref[]>;

export const MANIFESTO_TOPICS = {
  overview: [['manifesto', 'Our conviction'], ['manifesto', 'Our values'], ['manifesto', 'Our principles']],
  values: [['manifesto', 'Our values']],
  principles: [['manifesto', 'Our principles']],
  commitment: [['manifesto', 'Our commitment']],
  invitation: [['manifesto', 'Our invitation']],
} satisfies Record<string, readonly Ref[]>;

export const OCCE_TOPICS = {
  overview: [['rfc', '1. Abstract'], ['rfc', '2. Motivation: Why OCCE?'], ['rfc', 'Relationship with Chitváài'], ['rfc', '11. Initial community and experiment']],
  why: [['rfc', '2. Motivation: Why OCCE?']],
  vision: [['rfc', '3. Vision and mission']],
  concepts: [['rfc', '4. Foundational concepts']],
  principles: [['rfc', '5. Foundational operating principles']],
  value_exchange: [['rfc', '6. The hybrid economic model']],
  lifecycle: [['rfc', '7. Contribution lifecycle']],
  contribution_records: [['rfc', '8. Contribution records and provenance']],
  ai_collaboration: [['rfc', '9. AI-native collaboration']],
  governance: [['rfc', '10. Governance and decision-making']],
  first_experiment: [['rfc', '11. Initial community and experiment'], ['strategy', '8. Open collaboration experiment']],
  out_of_scope: [['rfc', '12. What OCCE is not attempting to solve initially']],
  open_questions: [['rfc', '13. Open questions for community discussion']],
  evolution: [['rfc', '14. Proposed adoption and evolution']],
  participate: [['rfc', '15. How to participate']],
} satisfies Record<string, readonly Ref[]>;

export const GUIDE_TOPICS = {
  start: [['buildWithUs', 'How to start']],
  setup: [['contributing', 'Setup']],
  deliver_work: [['contributing', 'Branch and PR flow'], ['contributing', 'Review: what to expect']],
  quality_gate: [['contributing', 'Quality gate']],
  sign_off: [['contributing', 'Developer Certificate of Origin (DCO)'], ['contributing', 'Commit messages: Conventional Commits']],
  working_with_ai: [['contributing', 'AI-assisted contributions'], ['collaboration', 'Working with AI agents']],
  where_things_go: [['collaboration', 'Where things go']],
  working_agreements: [['collaboration', 'Ten working agreements (SOPs)'], ['collaboration', 'Rhythm']],
  recognition_and_terms: [['buildWithUs', 'What you gain, and what is not offered'], ['buildWithUs', 'How contribution and attribution work']],
  who_we_look_for: [['buildWithUs', "Who we're looking for"], ['buildWithUs', 'First work-package areas']],
  troubleshooting: [['contributing', 'Troubleshooting']],
} satisfies Record<string, readonly Ref[]>;

export type Depth = 'brief' | 'standard' | 'detailed';

export interface Passage {
  heading: string;
  text: string;
}

export interface Explanation {
  passages: Passage[];
  sources: Source[];
}

/**
 * brief: the opening of the first section (two for an overview);
 * standard: every section for the topic, without its subsections' detail when
 * there is an opening text; detailed: everything, subsections included.
 */
export function explain(refs: readonly Ref[], depth: Depth): Explanation {
  const docs = new Map<DocId, Doc>();
  const doc = (id: DocId) => docs.get(id) ?? docs.set(id, loadDoc(id)).get(id)!;
  const used = depth === 'brief' ? refs.slice(0, refs.length > 2 ? 2 : 1) : refs;
  const passages: Passage[] = [];
  const sources: Source[] = [];
  for (const [id, title] of used) {
    const section = findSection(doc(id), title);
    const text = depth === 'brief' ? lead(section.full) : depth === 'standard' ? condensed(doc(id), section) : section.full;
    passages.push({ heading: section.title, text });
    sources.push(sourceOf(doc(id), section));
  }
  return { passages, sources };
}

/** A section's text; long subsections shortened to their opening. */
function condensed(doc: Doc, section: Section): string {
  if (section.full.length <= 3000) return section.full;
  const from = doc.sections.indexOf(section) + 1;
  const parts = section.own ? [section.own] : [];
  for (const s of doc.sections.slice(from)) {
    if (s.depth <= section.depth) break;
    parts.push(`**${s.title}:** ${lead(s.own, 240)}`);
  }
  return parts.length > 1 ? parts.join('\n\n') : section.full;
}

export interface OpenQuestion {
  id: string;
  topic: string;
  question: string;
}

/** RFC-0001 section 13: "**OQ-01: Contribution valuation**" followed by the question. */
export function openQuestions(doc = loadDoc('rfc')): OpenQuestion[] {
  const { full } = findSection(doc, '13. Open questions for community discussion');
  return [...full.matchAll(/\*\*(OQ-\d+): (.+?)\*\*\s+([^\n]+)/g)].map((m) => ({ id: m[1]!, topic: m[2]!, question: m[3]! }));
}

/** The manifesto's numbered principles. */
export function principles(doc = loadDoc('manifesto')): { number: number; title: string; text: string; section: Section }[] {
  const start = doc.sections.indexOf(findSection(doc, 'Our principles')) + 1;
  const out = [];
  for (const section of doc.sections.slice(start)) {
    if (section.depth <= 2) break;
    const m = section.title.match(/^(\d+)\.\s+(.+)$/);
    if (m) out.push({ number: Number(m[1]), title: m[2]!, text: section.own, section });
  }
  return out;
}

/** What is real about OCCE today. Keep in step with RFC-0001 (status, sections 11 and 14) and docs/STRATEGY.md section 8. */
export const OCCE_STANDING = {
  status: 'Proposed, open for community discussion',
  underWay: 'The first experiment (RFC-0001, section 11), building Chitváài in the open through scoped opportunities, evidence on GitHub and Contribution Records.',
  notYet: 'The wider exchange: opportunities beyond Chitváài, and participation or financial mechanisms. These are proposals, not services anyone can use today.',
};

/** What contributing does and does not bring. Keep in step with BUILD-WITH-US.md. */
export const TERMS =
  'Contributing brings learning, public recognition, a verifiable track record and reusable open-source work. It does not bring equity, revenue share, payment or a job.';
