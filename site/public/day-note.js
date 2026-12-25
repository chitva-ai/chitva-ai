/** A small note on a special day: see BaseLayout.astro. Served as it is, so kept short. */
const today = new Date();
const year = String(today.getFullYear());

/** The sum Wheelsong uses, with two wheels. */
const flower = () =>
  Array.from({ length: 121 }, (_, i) => {
    const a = (i / 120) * 2 * Math.PI;
    return `${i ? 'L' : 'M'}${(4 * Math.sin(a) - 3 * Math.sin(4 * a)).toFixed(2)} ${(-4 * Math.cos(a) - 3 * Math.cos(4 * a)).toFixed(2)}`;
  }).join('') + 'Z';

const day =
  today.getDate() < 25
    ? { key: 'chitvaai-mathematics-day', greeting: 'Happy National Mathematics Day', href: '/play/wheelsong', invites: 'Draw a flower with numbers', mark: flower() }
    : { key: 'chitvaai-christmas', greeting: 'Merry Christmas', href: '/play/pinechime', invites: 'Ring the bells of a snowy pine', mark: 'M0-7 3-3.2H1.5L4.5.6H2.5L6 4.8H-6L-2.5.6H-4.5L-1.5-3.2H-3ZM0 4.8V7' };

const closed = () => {
  try {
    return localStorage.getItem(day.key) === year;
  } catch {
    return false;
  }
};

const STYLE = `
.day { display: flex; align-items: center; color: var(--ink-primary); font: 400 var(--text-body) / var(--leading-body) var(--font-body); }
.day svg { flex: none; fill: none; stroke: var(--accent-secondary); stroke-width: 0.9; stroke-linejoin: round; inline-size: 2.25rem; block-size: 2.25rem; }
.day-card { position: fixed; z-index: var(--z-floating); inset-block-end: calc(var(--tab-bar-space, 0px) + var(--space-4)); inset-inline-start: max(var(--space-4), env(safe-area-inset-left, 0px)); max-inline-size: calc(100vw - 2 * var(--space-4)); border: 1px solid transparent; border-radius: var(--radius-panel); background: var(--bg-surface); box-shadow: var(--shadow-floating); }
.day-card a { display: flex; align-items: center; gap: var(--space-3); padding: var(--space-3) 0 var(--space-3) var(--space-3); color: inherit; text-decoration: none; }
.day-card strong { display: block; font-weight: 600; }
.day-card a span span { color: var(--ink-secondary); text-decoration: underline; text-underline-offset: 0.2em; }
.day-card a:hover span span { color: var(--ink-primary); }
.day-card button { flex: none; align-self: stretch; display: grid; place-items: center; min-inline-size: 2.75rem; min-block-size: 2.75rem; padding: 0; border: 0; border-radius: var(--radius-panel); background: none; color: var(--ink-secondary); cursor: pointer; }
.day-card button:hover { color: var(--ink-primary); }
.day-card button svg { inline-size: 1.125rem; block-size: 1.125rem; stroke: currentColor; stroke-width: 1.75; stroke-linecap: round; }
.day-line { gap: var(--space-2); font-weight: 500; }
.day-line svg { inline-size: 1.5rem; block-size: 1.5rem; }
/* A phone gets the greeting alone, so that the note hides as little as it can. */
@media (max-width: 47.999rem), (max-height: 32rem) {
  .day-card a { gap: var(--space-2); padding-block: var(--space-1); }
  .day-card .day-mark { inline-size: 1.75rem; block-size: 1.75rem; }
  .day-card a span span { position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: inset(50%); }
}
@media (prefers-reduced-motion: no-preference) {
  .day-card { animation: day-in 0.5s var(--ease-out) 0.8s backwards; }
  .day .day-mark path { stroke-dasharray: 1; animation: day-draw 2.4s var(--ease-out) 1.2s backwards; }
}
@keyframes day-in { from { opacity: 0; translate: 0 0.75rem; } }
@keyframes day-draw { from { stroke-dashoffset: 1; } }
@media print { .day { display: none; } }
`;

const mark = `<svg class="day-mark" viewBox="-8 -8 16 16" aria-hidden="true" focusable="false"><path d="${day.mark}" pathLength="1"/></svg>`;

function show() {
  document.head.insertAdjacentHTML('beforeend', `<style>${STYLE}</style>`);

  const title = document.querySelector('[data-ws="title-panel"], [data-dl="title-panel"], [data-pc="title-panel"]');
  if (title) {
    title.insertAdjacentHTML('afterbegin', `<p class="day day-line">${mark}${day.greeting}</p>`);
    return;
  }

  const note = document.createElement('aside');
  note.className = 'day day-card';
  note.setAttribute('aria-label', day.greeting);
  note.innerHTML = `<a href="${day.href}">${mark}<span><strong>${day.greeting}</strong> <span>${day.invites}</span></span></a>
    <button type="button" aria-label="Close this note"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m6.5 6.5 11 11m0-11-11 11"/></svg></button>`;
  note.querySelector('button').addEventListener('click', () => {
    try {
      localStorage.setItem(day.key, year);
    } catch {
      // Private browsing: it stays closed on this page.
    }
    note.remove();
    document.getElementById('main')?.focus({ preventScroll: true });
  });
  document.body.append(note);
}

if (!closed()) show();
