/**
 * Plays the recording of the name (Pronounce.astro) when its button is pressed.
 *
 * `data-state` on the component is idle, loading, playing or error. It becomes
 * "playing" on the audio's own event, never on the click, so the button only
 * shows sound when there is sound. If the file can't be played, a short message
 * points back to the written guide, and pressing the button tries again.
 */
export function initPronounce() {
  const root = document.querySelector<HTMLElement>('[data-pronounce]');
  const button = root?.querySelector('button');
  const audio = root?.querySelector('audio');
  const status = root?.querySelector('[role="status"]');
  if (!root || !button || !audio || !status) return;

  const show = (state: 'idle' | 'loading' | 'playing' | 'error') => {
    root.dataset.state = state;
    status.textContent = state === 'error' ? 'Audio isn’t available right now. Say it as written.' : '';
  };

  audio.addEventListener('playing', () => show('playing'));
  audio.addEventListener('ended', () => show('idle'));

  button.addEventListener('click', async () => {
    if (audio.error) audio.load(); // A failed element stays failed until it is reloaded.
    audio.currentTime = 0;
    if (audio.paused) show('loading'); // Pressed while playing, it restarts and stays "playing".
    try {
      await audio.play();
    } catch {
      show('error');
    }
  });

  button.hidden = false;
}
