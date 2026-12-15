/**
 * Plays the recording of the name when a speaker button is pressed
 * (Pronounce.astro: the hanging pill and the one beside "Why Chitváài?").
 *
 * `data-state` on the component is idle, loading, playing or error. It becomes
 * "playing" on the audio's own event, never on the click, so the button only
 * shows sound when there is sound. If the file can't be played, a short message
 * gives the written guide, and pressing the button tries again.
 *
 * `data-open` slides the pill open. It opens on the press, not on the sound, so
 * the text is there even if the audio never is. Pressing again replays; Escape
 * or a press anywhere else closes it.
 *
 * The pill's "?" (`aria-expanded`) unfolds it into a card with the meaning of the
 * name, copied from the "Why Chitváài?" note. Whatever closes the pill closes it.
 *
 * `data-tucked` shrinks the pill to a handle on the screen's edge while the page
 * is scrolled. A swipe left or a mouse brings the tab back until the next scroll.
 * A press on the handle opens and plays directly: no one has to swipe.
 */
const TOP = 80; // px from the top of the page where the tab always shows
const SLOP = 24; // px of scrolling that is not yet "scrolling on"
const SWIPE = 12; // px

export function initPronounce() {
  for (const root of document.querySelectorAll<HTMLElement>('[data-pronounce]')) {
    const button = root.querySelector('button')!;
    const audio = root.querySelector('audio')!;
    const status = root.querySelector('[role="status"]')!;

    const show = (state: 'idle' | 'loading' | 'playing' | 'error') => {
      root.dataset.state = state;
      status.textContent = state === 'error' ? 'No audio. Say “chit-VAA-yai”.' : ''; // Short: it must fit the pill at 320px.
    };
    const why = root.querySelector('.why');
    const explain = (on: boolean) => why?.setAttribute('aria-expanded', `${on}`);
    const close = () => {
      // The "?" and the card are about to be hidden: don't lose the keyboard's place.
      if (root.contains(document.activeElement)) button.focus({ preventScroll: true });
      root.removeAttribute('data-open');
      explain(false);
    };

    let shownAt = 0; // Scroll position when the tab was last brought back.
    const untuck = () => {
      shownAt = scrollY;
      root.removeAttribute('data-tucked');
    };
    const onScroll = () => {
      if (scrollY < TOP) untuck();
      else if (Math.abs(scrollY - shownAt) > SLOP) {
        root.setAttribute('data-tucked', '');
        close();
      }
    };

    audio.addEventListener('playing', () => show('playing'));
    audio.addEventListener('ended', () => show('idle'));
    audio.addEventListener('error', () => show('error')); // Fails mid-play, after play() has resolved.

    button.addEventListener('click', async () => {
      untuck();
      root.setAttribute('data-open', '');
      if (audio.error) audio.load(); // A failed element stays failed until it is reloaded.
      audio.currentTime = 0;
      if (audio.paused) show('loading'); // Pressed while playing, it restarts and stays "playing".
      try {
        await audio.play();
      } catch {
        show('error');
      }
    });

    if (why) {
      root.querySelector('.story p')!.append(...document.querySelector('.name-note p')!.cloneNode(true).childNodes);
      why.addEventListener('click', () => {
        untuck(); // Counts "scrolling on" from here.
        explain(why.getAttribute('aria-expanded') === 'false');
      });
    }

    document.addEventListener('keydown', (e) => e.key === 'Escape' && close());
    document.addEventListener('pointerdown', (e) => !root.contains(e.target as Node) && close());

    let startX = 0;
    button.addEventListener('pointerdown', (e) => (startX = e.clientX));
    button.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse' || startX - e.clientX > SWIPE) untuck();
    });
    addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    root.hidden = button.hidden = false;
  }
}
