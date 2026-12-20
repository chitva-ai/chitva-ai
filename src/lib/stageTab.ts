/**
 * Opens the Live Art Stage beside the map, in one reusable tab: the map session
 * (live voice, unsaved edits) carries on, and repeated opens do not stack up
 * stage tabs that would share one saved session.
 */
export const STAGE_TAB = 'chitva-ai-stage';

export function openStageTab(): void {
  const url = new URL('/stage', window.location.origin).href;
  const tab = window.open('', STAGE_TAB);
  if (!tab) {
    // Pop-ups refused: a plain new tab, never this one.
    window.open(url, '_blank');
    return;
  }
  let where = '';
  try {
    where = tab.location.href;
  } catch {
    // The tab has moved to another site.
  }
  if (where === url) {
    tab.focus();
  } else if (where === 'about:blank') {
    tab.location.replace(url);
  } else {
    // The named tab has moved on (back to the map, say): never navigate it away.
    window.open(url, '_blank');
  }
}
