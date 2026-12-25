/**
 * The question "May we count this visit?": a small note in a corner, not a wall. The page works
 * around it, both answers weigh the same, and it does not come back for as long as an answer lasts.
 * Plain DOM and design tokens, so the website and the Map show the same one.
 */
import { mayAsk, setAnswer, type Answer } from './analytics.ts';

const STYLE = `
.ask-count { position: fixed; z-index: var(--z-panel); inset-block-end: calc(var(--ask-clear) + var(--space-4)); inset-inline-start: max(var(--space-4), env(safe-area-inset-left, 0px)); inline-size: min(22rem, 100vw - 2 * var(--space-4)); padding: var(--space-3) var(--space-4); border: 1px solid transparent; border-radius: var(--radius-panel); background: var(--bg-surface); box-shadow: var(--shadow-floating); color: var(--ink-primary); font: 400 var(--text-body) / var(--leading-body) var(--font-body); }
.ask-count p { margin: 0; }
.ask-count p + p { color: var(--ink-secondary); }
.ask-count strong { font-weight: 600; }
.ask-count a { color: inherit; text-decoration: underline; text-underline-offset: 0.2em; }
.ask-count div { display: flex; gap: var(--space-2); margin-block-start: var(--space-2); }
.ask-count button { flex: 1; min-block-size: 2.75rem; }
@media (prefers-reduced-motion: no-preference) { .ask-count { animation: ask-count-in 0.4s var(--ease-out); } }
@keyframes ask-count-in { from { opacity: 0; translate: 0 0.5rem; } }
@media print { .ask-count { display: none; } }
`;

/** `privacy` is the address of the page that says what is counted; `clear`, the height of what is fixed to the bottom of the screen. */
export function askToCount(privacy = '/privacy', clear = 'var(--tab-bar-space, 0px)'): void {
  if (!mayAsk() || document.querySelector('.ask-count')) return;
  const style = document.createElement('style');
  style.textContent = STYLE;
  const note = document.createElement('section');
  note.className = 'ask-count';
  note.setAttribute('aria-label', 'Visit statistics');
  note.style.setProperty('--ask-clear', clear);
  note.innerHTML = `<p><strong>May we count this visit?</strong></p>
    <p>With Google Analytics. No ads, and nothing you type. <a href="${privacy}">What we count</a></p>
    <div><button type="button" class="cv-button cv-button--secondary" data-answer="no">No thanks</button>
    <button type="button" class="cv-button cv-button--secondary" data-answer="yes">Yes, count it</button></div>`;
  note.addEventListener('click', (e) => {
    const chosen = (e.target as Element).closest<HTMLElement>('[data-answer]')?.dataset.answer as Answer | undefined;
    if (!chosen) return;
    setAnswer(chosen);
    // Don't leave the keyboard nowhere.
    const main = document.querySelector<HTMLElement>('main[tabindex]');
    note.remove();
    style.remove();
    main?.focus({ preventScroll: true });
  });
  document.head.append(style);
  // Early in the page, so that the keyboard reaches it soon; it takes no focus by itself.
  const skip = document.querySelector('.skip-link');
  if (skip) skip.after(note);
  else document.body.prepend(note);
}
