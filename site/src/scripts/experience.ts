/**
 * Origins controls and the optional 2D/3D experience.
 *
 * Small and progressive: without this script the explorer still works (CSS
 * :has() drives stages and capabilities). This adds the status line, "Play
 * from the start", and the 2D/3D switch. The 3D renderer is a separate chunk,
 * downloaded only when someone chooses 3D.
 *
 * The preference is stored like the theme override: `chitvaai-experience` =
 * '3d' in localStorage, mirrored to <html data-experience="3d"> before first
 * paint by the inline script in BaseLayout. 2D is the default (no entry).
 */

const KEY = 'chitvaai-experience';
const STEP_MS = 1900;

export interface Renderer {
  start(): void;
  stop(): void;
  reset(): void;
}

const plural = (n: number, one: string, many = `${one}s`) => `${n === 0 ? 'no' : n} ${n === 1 ? one : many}`;

export function initOrigins(): void {
  const root = document.documentElement;
  const gx = document.querySelector<HTMLElement>('[data-gx]');
  const toggles = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-experience-toggle]'));
  if (!gx) return;

  const stages = Array.from(gx.querySelectorAll<HTMLInputElement>('input[name="gx-stage"]'));
  const capabilities = Array.from(gx.querySelectorAll<HTMLInputElement>('input[name="gx-capability"]'));
  const status = gx.querySelector<HTMLOutputElement>('.gx-status');
  const announcer = gx.querySelector<HTMLElement>('[data-gx-announce]');
  const playButton = gx.querySelector<HTMLButtonElement>('[data-gx-play]');
  const resetButton = gx.querySelector<HTMLButtonElement>('[data-gx-reset]');
  const summaries: [number, number][] = JSON.parse(gx.dataset.summaries ?? '[]');

  /* ── Status: truthful counts for the current state ── */
  function updateStatus() {
    if (!status) return;
    const stage = Number(stages.find((s) => s.checked)?.value ?? stages.length);
    const on = capabilities.filter((c) => c.checked).length;
    const mask = capabilities.reduce((m, c, i) => (c.checked ? m | (1 << i) : m), 0);
    const [connections, ideas] = summaries[mask] ?? [0, 0];
    const parts = [plural(on, 'capability', 'capabilities')];
    if (stage < 5) parts.push(on === 1 ? 'growing on its own' : 'each growing on its own');
    if (stage >= 5) parts.push(plural(connections, 'connection'));
    if (stage >= 6) parts.push(plural(ideas, 'shared idea'));
    const text = parts.join(', ');
    status.value = text.charAt(0).toUpperCase() + text.slice(1);
    status.hidden = false;
  }

  /* ── Play from the start: steps 1 → 6; any choice by the visitor stops it ── */
  let timer = 0;
  function stopPlay() {
    window.clearInterval(timer);
    timer = 0;
    if (playButton) playButton.textContent = 'Play from the start';
  }
  function choose(stage: number) {
    const input = stages[stage - 1];
    if (!input) return;
    input.checked = true;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }
  function regrow() {
    gx!.dataset.regrow = '';
    void gx!.querySelector('.k-branch')?.getBoundingClientRect();
    requestAnimationFrame(() => requestAnimationFrame(() => delete gx!.dataset.regrow));
    gx!.dispatchEvent(new CustomEvent('gx:regrow'));
  }
  function play() {
    if (timer) return stopPlay();
    let stage = 1;
    choose(stage);
    regrow();
    if (playButton) playButton.textContent = 'Stop';
    timer = window.setInterval(() => {
      choose(++stage);
      if (stage >= stages.length) stopPlay();
    }, STEP_MS);
  }

  gx.addEventListener('change', (e) => {
    if (e.isTrusted) stopPlay();
    updateStatus();
  });
  playButton?.addEventListener('click', play);
  if (playButton) playButton.hidden = false;
  updateStatus();

  /* ── 2D / 3D ── */
  let renderer: Promise<Renderer> | null = null;
  let current: Renderer | null = null;
  const is3d = () => root.dataset.experience === '3d';

  function announce(message: string) {
    if (announcer) announcer.textContent = message;
  }

  function syncToggles() {
    for (const button of toggles) {
      button.setAttribute('aria-pressed', String(is3d()));
      button.hidden = false;
    }
  }

  async function show3d() {
    renderer ??= import('./growth3d').then((m) => m.mount(gx!));
    try {
      current = await renderer;
      if (is3d()) current.start();
    } catch (error) {
      console.warn('[chitvaai] The 3D view could not start; showing 2D.', error);
      renderer = null;
      apply('2d', false);
      announce('The 3D view could not start here, so the 2D view is shown.');
    }
  }

  function apply(mode: '2d' | '3d', persist = true) {
    if (mode === '3d') root.dataset.experience = '3d';
    else delete root.dataset.experience;
    if (persist) {
      try {
        if (mode === '3d') localStorage.setItem(KEY, '3d');
        else localStorage.removeItem(KEY);
      } catch {
        /* Storage blocked: the choice still applies to this page. */
      }
    }
    syncToggles();
    if (mode === '3d') void show3d();
    else current?.stop();
  }

  for (const button of toggles) {
    button.addEventListener('click', () => {
      const next = is3d() ? '2d' : '3d';
      apply(next);
      announce(next === '3d' ? '3D view on.' : '2D view on.');
    });
  }
  resetButton?.addEventListener('click', () => current?.reset());

  window.addEventListener('storage', (e) => {
    if (e.key === null || e.key === KEY) apply(e.newValue === '3d' ? '3d' : '2d', false);
  });

  syncToggles();
  if (is3d()) void show3d();
}
