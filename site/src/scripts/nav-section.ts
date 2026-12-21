/**
 * Marks the section being read: aria-current="location" on its link in "On this page"
 * (SectionNav.astro) and, on the home page, in the primary navigation (header and tab
 * bar), so they always agree; and `data-on` on its node in the path.
 *
 * The section being read is the last one whose top is above the reading line. The line
 * is 40% down the screen on the home page, whose sections are all taller than a screen.
 * Elsewhere it is 25%: sections can be short there, and a link you follow must mark the
 * section it took you to, not the next one. Without this script nothing is marked.
 */
export function initNavSection() {
  const nav = document.querySelector<HTMLElement>('[data-sections]')!;
  const items = [...nav.querySelectorAll('a')];
  const nodes = nav.querySelectorAll('i');
  const list = nav.querySelector<HTMLElement>('[popover]')!;
  const primary = [...document.querySelectorAll<HTMLAnchorElement>('nav[aria-label="Primary"] a[href^="/#"]')];
  const home = location.pathname === '/';
  const links = home ? [...items, ...primary] : items;
  const targets = items.map((a) => document.getElementById(a.hash.slice(1))!);
  const above = new Set<Element>();
  let current = -1;

  /* A list taller than its box keeps the section in view. The box is whatever positions the
     link: the open popover, or a document's side column. While the list is hidden, nothing. */
  const reveal = () => {
    const box = items[current]?.offsetParent;
    box?.scrollTo(0, items[current].offsetTop - box.clientHeight / 2);
  };

  const observer = new IntersectionObserver(
    (entries) => {
      for (const e of entries) e.isIntersecting ? above.add(e.target) : above.delete(e.target);
      current = targets.findLastIndex((t) => above.has(t));
      nodes.forEach((node, i) => node.toggleAttribute('data-on', i === current));
      for (const link of links) {
        if (link.hash === items[current]?.hash) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      }
      reveal();
    },
    /* Reaches far above the screen, so a section counts from its top passing the line onwards. */
    { rootMargin: `999999px 0px -${home ? 60 : 75}% 0px` },
  );
  for (const target of targets) observer.observe(target);

  list.addEventListener('toggle', reveal);
  /* Following a link closes the popover (a no-op when the list is a pane). */
  nav.addEventListener('click', (e) => (e.target as Element).closest('a') && list.hidePopover?.());
}
