/**
 * Opens the Live Art Stage beside the map, in one reusable tab: the map session
 * (live voice, unsaved edits) carries on, and repeated opens do not stack up
 * stage tabs that would share one saved session.
 */
export const STAGE_TAB = 'chitva-ai-stage';

/**
 * The stage tab this page opened without a name, because the named one had
 * moved on. Remembered for as long as this page lives, so later opens reuse it.
 */
let replacement: Window | null = null;

export function openStageTab(): void {
  const url = new URL('/stage', window.location.origin).href;
  // Checked first: asking for the named tab would open a blank one if it was closed.
  if (replacement && !replacement.closed && addressOf(replacement) === url) {
    replacement.focus();
    return;
  }
  const tab = window.open('', STAGE_TAB);
  if (!tab) {
    // Pop-ups refused: a plain new tab, never this one.
    replacement = window.open(url, '_blank');
    return;
  }
  const where = addressOf(tab);
  if (where === url) {
    tab.focus();
  } else if (where === 'about:blank') {
    tab.location.replace(url);
  } else {
    // The named tab has moved on (back to the map, say): never navigate it away.
    replacement = window.open(url, '_blank');
  }
}

function addressOf(tab: Window): string {
  try {
    return tab.location.href;
  } catch {
    // The tab has moved to another site.
    return '';
  }
}
