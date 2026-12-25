/**
 * What a link leads to, in the few words the visit statistics use (packages/analytics).
 * Pure, so tests can hold it to every link on the site. Whole addresses are never sent:
 * the one behind "Suggest it" on /play carries the visitor's own words.
 */
import type { CommunityAction } from '../../../packages/analytics/events.ts';
import { APP_URL, LINKEDIN_URL, REPO_URL, ROADMAP_URL } from './site.ts';

export type Destination = { action: CommunityAction } | { destination: string } | undefined;

const REPO = new URL(REPO_URL).pathname;
/** Under the repository, the first that matches. */
const GITHUB: [RegExp, CommunityAction][] = [
  [/^\/discussions\/categories\/introductions/, 'introduce'],
  [/^\/discussions\/categories\/ideas/, 'explore_ideas'],
  [/^\/discussions\/new/, 'suggest_idea'],
  [/^\/discussions/, 'discuss'],
  [/^\/issues\/new/, 'propose_work'],
  [/^\/issues/, 'browse_work'],
  [/^\/edit\//, 'edit_document'],
  [/^\/blob\//, 'read_document'],
  [/^/, 'view_source'],
];

/** Undefined for a link within the page the visitor is on, and for anything that is not a web page or an email. */
export function describeLink(href: string, here: string): Destination {
  if (!URL.canParse(href, here)) return;
  const [to, from] = [new URL(href, here), new URL(here)];
  if (to.protocol === 'mailto:') return { action: 'email' };
  if (!/^https?:$/.test(to.protocol)) return;
  if (to.host === from.host) {
    if (to.pathname === from.pathname) return;
    // Sections matter on the home page, where they are destinations in the navigation.
    return { destination: to.pathname + (to.pathname === '/' ? to.hash : '') };
  }
  if (to.origin === APP_URL) return { destination: 'map' };
  if (to.href.startsWith(ROADMAP_URL)) return { action: 'roadmap' };
  if (to.href.startsWith(LINKEDIN_URL)) return { action: 'follow' };
  if (to.host === 'github.com' && (to.pathname === REPO || to.pathname.startsWith(`${REPO}/`))) {
    return { action: GITHUB.find(([path]) => path.test(to.pathname.slice(REPO.length)))![1] };
  }
  return { destination: to.hostname.replace(/^www\./, '') };
}
