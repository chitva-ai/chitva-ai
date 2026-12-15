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
 */
export function initPronounce() {
  for (const root of document.querySelectorAll<HTMLElement>('[data-pronounce]')) {
    const button = root.querySelector('button')!;
    const audio = root.querySelector('audio')!;
    const status = root.querySelector('[role="status"]')!;

    const show = (state: 'idle' | 'loading' | 'playing' | 'error') => {
      root.dataset.state = state;
      status.textContent = state === 'error' ? 'Audio isn’t available. Say “chit-VAA-yai”.' : '';
    };
    const close = () => root.removeAttribute('data-open');

    audio.addEventListener('playing', () => show('playing'));
    audio.addEventListener('ended', () => show('idle'));
    audio.addEventListener('error', () => show('error')); // Fails mid-play, after play() has resolved.

    button.addEventListener('click', async () => {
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

    document.addEventListener('keydown', (e) => e.key === 'Escape' && close());
    document.addEventListener('pointerdown', (e) => !root.contains(e.target as Node) && close());

    root.hidden = button.hidden = false;
  }
}
