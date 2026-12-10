/**
 * Origins controls and the optional 2D/3D experience.
 *
 * Small and progressive: without this script the explorer still works (CSS
 * :has() drives stages and capabilities). This adds the status line, the
 * scroll story (scrolling through the six steps moves the picture through the
 * stages; "Play from the start" glides through them), the clickable open
 * branch in 2D, and the 2D/3D switch. The 3D renderer is a separate chunk,
 * downloaded only when someone chooses 3D.
 *
 * The preference is stored like the theme override: `chitvaai-experience` =
 * '3d' in localStorage, mirrored to <html data-experience="3d"> before first
 * paint by the inline script in BaseLayout. 2D is the default (no entry).
 */

const KEY = 'chitvaai-experience';
const STEP_MS = 1900;
/* In the scroll story each step also glides into place, so allow time to see it grow. */
const STORY_STEP_MS = 2400;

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
  const steps = Array.from(gx.querySelectorAll<HTMLElement>('.gx-stage'));
  const list = gx.querySelector<HTMLElement>('.gx-stage-list')!;
  const view = gx.querySelector<HTMLElement>('.gx-view')!;
  const tip = gx.querySelector<HTMLElement>('.gx-tip');
  const summaries: [number, number][] = JSON.parse(gx.dataset.summaries ?? '[]');
  gx.dataset.js = '';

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

  /* ── Scroll story: the step at the reading line is the stage shown ──
     On only where the viewport is tall enough to keep the picture in view
     beside (wide) or above (narrow) the steps. Scrolling is never taken over:
     the page only follows the visitor, except when they pick a step or press
     Play, and then it glides (or jumps, under reduced motion: the global
     scroll-behavior decides). */
  const tall = matchMedia('(min-height: 32rem)');
  let story = false;
  let frame = 0;
  /* While gliding to a chosen step, keep its stage instead of flickering through the ones passed. */
  let heading = 0;
  let headingTimer = 0;

  /* The phone tab bar covers the bottom of the screen (its height is 0 where it is hidden). */
  const tabBar = document.getElementById('tab-bar');

  function readingLine() {
    const h = window.innerHeight - (tabBar?.offsetHeight ?? 0);
    if (view.getBoundingClientRect().left >= list.getBoundingClientRect().right - 1) return h * 0.45;
    /* Stacked: just below the pinned picture. */
    const pinned = (parseFloat(getComputedStyle(view).top) || 0) + view.offsetHeight;
    return pinned + (h - pinned) * 0.3;
  }

  function sync() {
    frame = 0;
    if (!story) return;
    const line = readingLine();
    let active = 0;
    steps.forEach((step, i) => {
      if (step.getBoundingClientRect().top <= line) active = i + 1;
    });
    if (heading) {
      if (active !== heading) return;
      heading = 0;
    }
    if (active && !stages[active - 1].checked) choose(active);
  }

  function glide(stage: number) {
    const step = steps[stage - 1];
    if (!story || !step) return;
    heading = stage;
    window.clearTimeout(headingTimer);
    headingTimer = window.setTimeout(() => {
      heading = 0;
      sync();
    }, 1500);
    window.scrollTo({ top: window.scrollY + step.getBoundingClientRect().top - readingLine() + 2 });
  }

  const onScroll = () => {
    frame ||= requestAnimationFrame(sync);
  };
  new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting)) {
      window.addEventListener('scroll', onScroll, { passive: true });
      /* A jump (a link, or the first scroll) may land before this callback: measure now. */
      onScroll();
    } else window.removeEventListener('scroll', onScroll);
  }).observe(list);

  function setStory() {
    story = tall.matches;
    if (story) gx!.dataset.story = '';
    else delete gx!.dataset.story;
    sync();
  }
  tall.addEventListener('change', setStory);

  /* ── Play from the start: steps 1 → 6; any choice or scroll by the visitor stops it ── */
  let timer = 0;
  function stopPlay() {
    window.clearInterval(timer);
    timer = 0;
    if (playButton) playButton.textContent = 'Play from the start';
  }
  /* The visitor taking over (wheel, touch, keys, a click elsewhere) ends Play and any glide.
     Only activating the Play button itself is exempt (its click toggles Play): a press, a tap,
     Enter or Space on it. Scrolling input stops Play even while the button has focus. */
  for (const type of ['wheel', 'touchstart', 'keydown', 'pointerdown']) {
    window.addEventListener(
      type,
      (e) => {
        const onButton = e.target instanceof Node && playButton?.contains(e.target);
        const activates =
          e.type === 'pointerdown' ||
          e.type === 'touchstart' ||
          (e instanceof KeyboardEvent && (e.key === 'Enter' || e.key === ' '));
        if (onButton && activates) return;
        if (timer) stopPlay();
        heading = 0;
      },
      { passive: true, capture: true },
    );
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
    const go = (n: number) => {
      choose(n);
      glide(n);
    };
    go(stage);
    regrow();
    if (playButton) playButton.textContent = 'Stop';
    timer = window.setInterval(
      () => {
        go(++stage);
        if (stage >= stages.length) stopPlay();
      },
      story ? STORY_STEP_MS : STEP_MS,
    );
  }

  /* ── The open branch in 2D: as in 3D, it leads to "Build with us" ── */
  const branch = gx.querySelector<SVGGElement>('.gx-branch');
  let branchTip = false;
  function hideBranchTip() {
    if (branchTip && tip) tip.hidden = true;
    branchTip = false;
  }
  branch?.addEventListener('click', () => {
    hideBranchTip();
    document.getElementById('build')?.scrollIntoView();
  });
  branch?.addEventListener('pointerenter', () => {
    const mark = branch.querySelector('.k-invite circle')?.getBoundingClientRect();
    if (!tip || !mark) return;
    const box = view.getBoundingClientRect();
    tip.textContent = 'Your branch: build with us';
    tip.style.left = `${mark.left + mark.width / 2 - box.left}px`;
    tip.style.top = `${mark.top - box.top}px`;
    tip.hidden = false;
    branchTip = true;
  });
  branch?.addEventListener('pointerleave', hideBranchTip);

  gx.addEventListener('change', (e) => {
    const input = e.target as HTMLInputElement;
    if (e.isTrusted) {
      stopPlay();
      /* Picking a step (click or arrow keys) brings its text to the reading line. */
      if (input.name === 'gx-stage') glide(Number(input.value));
    }
    hideBranchTip();
    updateStatus();
  });
  playButton?.addEventListener('click', play);
  if (playButton) playButton.hidden = false;
  updateStatus();
  setStory();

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
