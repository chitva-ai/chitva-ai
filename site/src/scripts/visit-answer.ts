/** The visitor's answer on /privacy: what it is now, and two buttons to change it. */
import { answer, refusedByBrowser, setAnswer, type Answer } from '../../../packages/analytics/analytics';

export function initVisitAnswer(box: HTMLElement) {
  const status = box.querySelector('[data-answer-status]')!;
  const buttons = [...box.querySelectorAll<HTMLButtonElement>('[data-set]')];

  const show = () => {
    const now = answer();
    status.textContent = refusedByBrowser()
      ? 'Your browser asks sites not to track you. We take that as a no: nothing is counted.'
      : now === 'yes'
        ? 'You said yes. Thank you: your visits are counted.'
        : now === 'no'
          ? 'You said no. Nothing is counted.'
          : 'You haven’t answered, so nothing is counted.';
    for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset.set === now));
    box.querySelector<HTMLElement>('.answer-do')!.hidden = refusedByBrowser();
  };
  for (const b of buttons) {
    b.addEventListener('click', () => {
      setAnswer(b.dataset.set as Answer);
      show();
    });
  }
  // Answered in another tab, or back to a page the browser kept.
  addEventListener('pageshow', show);
  document.addEventListener('visibilitychange', show);
  show();
}
