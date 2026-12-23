/**
 * Shared links and the canonical documents the site publishes.
 *
 * The Manifesto and RFC texts are not copied into the site: the pages render
 * the Markdown files in docs/ at build time, so GitHub and chitvaai.com always
 * show the same document. Change the text there, through a pull request.
 * `version` must match the version stated in the document (tests/foundations.test.mjs).
 */
export const APP_URL = 'https://app.chitvaai.com';
export const REPO_URL = 'https://github.com/chitva-ai/chitva-ai';
export const LINKEDIN_URL = 'https://www.linkedin.com/company/chitvaai';
export const DISCUSSIONS_URL = `${REPO_URL}/discussions`;
/**
 * The live roadmap: a GitHub Project board. Link to it; never copy its items
 * or statuses into the site, where they would go stale (docs/ROADMAP.md).
 */
export const ROADMAP_URL = 'https://github.com/orgs/chitva-ai/projects/1';

/** A GitHub Discussions category, by slug (governance, ideas, introductions, q-a, knowledge, show-and-tell…). */
export const discussions = (category: string) => `${DISCUSSIONS_URL}/categories/${category}`;
/** The form for a new idea, with its title begun if there is something to say. GitHub asks people to sign in. */
export const newIdea = (title = '') => `${DISCUSSIONS_URL}/new?category=ideas${title && `&title=${encodeURIComponent(title)}`}`;
/** A file on main, read-only. */
export const repoFile = (path: string) => `${REPO_URL}/blob/main/${path}`;
/** GitHub's editor for a file on main (forks automatically for people without write access). */
export const repoEdit = (path: string) => `${REPO_URL}/edit/main/${path}`;

export interface FoundationDoc {
  /** Site path. */
  href: string;
  /** Repository path of the canonical Markdown. */
  source: string;
  title: string;
  /** Short name for navigation. */
  label: string;
  /** What it answers. */
  answers: string;
  version: string;
  state: string;
}

export const MANIFESTO: FoundationDoc = {
  href: '/manifesto',
  source: 'docs/MANIFESTO.md',
  title: 'The Agentic Agile Product Development Manifesto',
  label: 'Manifesto',
  answers: 'How we build',
  version: '0.1',
  state: 'Open for discussion',
};

export const OCCE_RFC: FoundationDoc = {
  href: '/occe',
  source: 'docs/rfcs/0001-open-collaboration-community-exchange.md',
  title: 'RFC-0001: Open Collaboration Community Exchange',
  label: 'OCCE',
  answers: 'How we collaborate',
  version: '0.1',
  state: 'Proposed',
};
