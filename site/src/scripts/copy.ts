/**
 * Copy buttons (CopyBlock.astro). The buttons stay hidden until this runs:
 * without JavaScript the text is still there to select.
 */
const CLEAR_AFTER = 2500;

export function initCopyButtons(root: ParentNode = document) {
  let timer = 0;
  let last = '';
  let shown: HTMLElement | undefined;

  for (const button of root.querySelectorAll<HTMLButtonElement>('button[data-copy]')) {
    const target = document.getElementById(button.dataset.copy ?? '');
    const status = button.parentElement?.querySelector<HTMLElement>('[role="status"]');
    if (!target || !status) continue;
    button.hidden = false;

    button.addEventListener('click', async () => {
      let message: string;
      try {
        // textContent is the exact text, however the block wraps it on screen.
        await navigator.clipboard.writeText((target.textContent ?? '').trim());
        message = 'Copied';
      } catch {
        message = 'Select the text to copy it';
      }
      // VoiceOver skips a message identical to the previous one, so vary it unheard.
      if (message === last) message += ' ';
      last = message;

      window.clearTimeout(timer);
      if (shown && shown !== status) shown.textContent = '';
      shown = status;
      status.textContent = message;
      timer = window.setTimeout(() => (status.textContent = ''), CLEAR_AFTER);
    });
  }
}
