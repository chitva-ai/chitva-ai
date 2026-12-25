/**
 * Visit statistics for the website: asks, and says which links, search and features were used.
 * BaseLayout.astro fetches this file when the browser is idle, so no page waits for it. The
 * events and the reasons for them: packages/analytics/README.md.
 *
 * It listens to the page instead of being called by it, so the page's own scripts stay as they
 * are. Games call track() themselves: only they know when a round begins and ends.
 */
import { startAnalytics } from '../../../packages/analytics/analytics';
import { askToCount } from '../../../packages/analytics/ask';
import { track } from '../../../packages/analytics/events';
import { describeLink } from '../lib/links';
import { initVisitAnswer } from './visit-answer';

/** Where on the page a link is. The first that contains it. */
const AREAS: Record<string, string> = {
  '#site-palette': 'palette',
  '#tab-bar': 'tab_bar',
  header: 'header',
  footer: 'footer',
  aside: 'aside',
};

function areaOf(link: Element): string {
  for (const selector in AREAS) if (link.closest(selector)) return AREAS[selector];
  const section = link.closest('section, li[id]');
  return section?.id || section?.getAttribute('aria-labelledby')?.replace(/-(title|heading)$/, '') || 'page';
}

function onLink(e: MouseEvent) {
  const link = (e.target as Element).closest<HTMLAnchorElement>('a[href]');
  const to = link && describeLink(link.href, location.href);
  if (!to) return;
  const area = areaOf(link);
  if ('action' in to) track('community_click', { action: to.action, area });
  else track('link_click', { destination: to.destination, area });
}

/* ── Search: whether it helped, never what was looked for ── */
const palette = document.querySelector<HTMLDialogElement>('#site-palette');
const search = palette?.querySelector('input');
let opened = false;
palette?.addEventListener('click', (e) => {
  if (!search?.value.trim() || !(e.target as Element).closest('.palette__item')) return;
  opened = true;
  track('site_search', { result: 'opened' });
});
palette?.addEventListener('close', () => {
  if (!opened && search?.value.trim()) {
    track('site_search', { result: palette.querySelector('.palette__item:not([hidden])') ? 'left' : 'none' });
  }
  opened = false;
});

/* ── Everything else on the page ── */
document.addEventListener('click', (e) => {
  onLink(e);
  const button = (e.target as Element).closest<HTMLButtonElement>('button');
  if (!button) return;
  if (button.dataset.copy) track('mcp_copy', { item: button.dataset.copy });
  if (button.matches('[data-pronounce] > button, [data-gx-play]')) {
    track('feature_use', { feature: button.matches('[data-gx-play]') ? 'origins' : 'pronunciation' });
  }
  // The page's own script has already switched it.
  if (button.matches('[data-experience-toggle]') && document.documentElement.dataset.experience === '3d') track('feature_use', { feature: '3d_view' });
});
// A middle click opens a link too.
document.addEventListener('auxclick', (e) => e.button === 1 && onLink(e));
// Scrolling moves the Origins stages by itself; only a hand on them counts.
document.querySelector('[data-gx]')?.addEventListener('change', (e) => e.isTrusted && track('feature_use', { feature: 'origins' }));

startAnalytics();
const box = document.querySelector<HTMLElement>('[data-visit-answer]');
if (box) initVisitAnswer(box);
// A game is not interrupted: it has no site header. And one note at a time: the greeting of the day
// (.day-card) sits in the same corner, so the question waits for a page without it.
else if (document.querySelector('.site-header') && !document.querySelector('.day-card')) askToCount();
