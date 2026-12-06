/**
 * The GitHub repository is private until launch, so links into it would 404
 * for visitors. While REPO_PUBLIC is false, GitHub entry points show
 * "Coming soon" and deep links (issues, guides, licences) render as plain
 * text. Set it to true when the repository opens; nothing else needs changing.
 */
export const REPO_PUBLIC = false;

export const REPO_URL = 'https://github.com/chitva-ai/chitva-ai';

/** A URL inside the repository, e.g. repoUrl('/issues'). */
export const repoUrl = (path = ''): string => `${REPO_URL}${path}`;
