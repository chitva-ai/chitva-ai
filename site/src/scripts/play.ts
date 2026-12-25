/**
 * The question on /play: takes what the visitor says, asks discover.ts, and brings the
 * window that answers it to the front.
 *
 * What was said and which ways were opened stay in localStorage, so that a returning
 * visitor is not asked again and is shown something they have not tried. The words are never
 * sent: people who agreed to be counted only add whether a game fitted (packages/analytics).
 */
import { track } from '../../../packages/analytics/events';
import { suggest, type Known, type Suggestion } from '../games/discover';
import { newIdea } from '../lib/site';

const KEY = 'chitvaai-play';
const one = <T extends HTMLElement>(name: string) => document.querySelector<T>(`[data-${name}]`)!;
const [form, answer, why, status, windows] = ['form', 'answer', 'why', 'status', 'windows'].map(one);
const go = one<HTMLAnchorElement>('go');
const another = one<HTMLButtonElement>('else');
const input = form.querySelector('input')!;
const sayings = [...form.querySelectorAll<HTMLButtonElement>('[data-say]')];

/** Every window carries what there is to know about its game, so this script stays the same size however many there are. */
const views = new Map([...windows.children].map((view) => {
  const game: Known = JSON.parse((view as HTMLElement).dataset.game!);
  return [game.id, { game, view }];
}));
const games = [...views.values()].map(({ game }) => game);

let tried: string[] = [];
let found: Suggestion[] = [];
let place = 0;
let typing = 0;
/** The wish that was last counted. Asking the same again, or finding it still here after a game, is not a new one. */
let told = '';

/** Looks again each time, because another tab may have opened a game since. */
function recall() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    if (Array.isArray(saved.tried)) tried = saved.tried.filter((t: unknown) => typeof t === 'string');
    return saved.said;
  } catch {
    // Nothing remembered, or not allowed to look.
  }
}
const save = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify({ said: input.value, tried }));
  } catch {
    // Private browsing: it works, it just won't remember.
  }
};

/** Draws a window's picture again from the beginning. */
function draw(win: Element) {
  win.classList.remove('draw');
  void win.getBoundingClientRect();
  win.classList.add('draw');
}

let front = windows.firstElementChild!;
/** The answering window comes first, next to the question. The browser may move it a moment later, so `front` says which one is meant. */
function bring(win: Element) {
  const move = () => {
    windows.prepend(front);
    draw(front);
  };
  if (win === front) return draw(win);
  front = win;
  // The next choice may cut this move short, and that is fine.
  if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(move).ready.catch(() => {});
  else move();
}

function show(aloud = true) {
  const s = found[place];
  answer.hidden = false;
  another.hidden = found.length < 2 && !!s;
  if (s) {
    why.textContent = s.why;
    go.textContent = s.way.play;
    go.href = `/play/${s.id}`;
    bring(views.get(s.game.id)!.view);
  } else {
    why.textContent = 'No game here does that yet. It could begin with you.';
    go.textContent = 'Suggest it';
    go.href = newIdea(`A game about “${input.value.trim()}”`);
  }
  another.textContent = s ? 'Something else' : 'Surprise me instead';
  answer.toggleAttribute('data-found', !!s);
  if (aloud) status.textContent = `${why.textContent} ${go.textContent}.`;
}

/** `sure` is false while someone is still typing: an unknown word may only be half a word, and a screen reader would talk over them. */
function ask(sure = true, aloud = sure) {
  clearTimeout(typing);
  const said = input.value.trim();
  recall();
  for (const s of sayings) s.setAttribute('aria-pressed', String(s.dataset.say === said));
  const next = suggest(said, games, tried);
  if (!said || (!next.length && !sure)) {
    answer.hidden = true;
    return save();
  }
  [found, place] = [next, 0];
  save();
  show(aloud);
}

/** Counted when someone means it: a wish they sent or picked, or half-typed words whose answer they follow. */
function count() {
  const said = input.value.trim();
  if (!said || said === told) return;
  told = said;
  track('play_ask', { result: found.length ? 'found' : 'none', how: sayings.some((s) => s.dataset.say === said) ? 'picked' : 'typed' });
}

function say(words: string) {
  input.value = words;
  ask();
  count();
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  if (input.value.trim()) {
    ask();
    count();
  } else input.focus();
});
input.addEventListener('input', () => {
  clearTimeout(typing);
  typing = window.setTimeout(ask, input.value.trim() ? 450 : 0, false);
});
// Pressing the one that is chosen lets it go.
for (const s of sayings) s.addEventListener('click', () => say(s.getAttribute('aria-pressed') === 'true' ? '' : s.dataset.say!));
another.addEventListener('click', () => {
  if (!found.length) return say('a surprise');
  place = (place + 1) % found.length;
  show();
});
go.addEventListener('click', () => {
  count();
  const s = found[place];
  if (!s) return;
  recall();
  tried = [...tried.filter((t) => t !== s.id), s.id];
  save();
});
// A picture that was out of sight when it was drawn is drawn again when it is first seen.
const eye = new IntersectionObserver(
  (seen) => {
    for (const { target, isIntersecting, time } of seen) {
      if (!isIntersecting) continue;
      eye.unobserve(target);
      if (time > 1500) draw(target);
    }
  },
  { threshold: 0.35 },
);
for (const { view: win } of views.values()) {
  eye.observe(win);
  win.addEventListener('pointerenter', (e) => (e as PointerEvent).pointerType === 'mouse' && draw(win));
}
// Back from a game: there is something new to suggest.
addEventListener('pageshow', (e) => e.persisted && ask(true, false));

const before = recall();
if (typeof before === 'string') input.value = before.slice(0, 80);
told = input.value.trim();
if (input.value) ask(true, false);
