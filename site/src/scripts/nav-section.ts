/**
 * Home page: marks the section you are reading in the primary navigation
 * (aria-current="location" on its link, in the header and the tab bar).
 *
 * The section being read is the one crossing a thin band 40% down the screen.
 * Over the hero, or a section with no link of its own (Origins, Approach,
 * Direction, Build with us), nothing is marked. Without this script nothing is either.
 */
export function initNavSection() {
  const links = [...document.querySelectorAll<HTMLAnchorElement>('nav[aria-label="Primary"] a[href^="/#"]')];
  const sections = [...document.querySelectorAll<HTMLElement>('main > section[id]')];
  const inBand = new Set<Element>();

  const observer = new IntersectionObserver(
    (entries) => {
      for (const e of entries) e.isIntersecting ? inBand.add(e.target) : inBand.delete(e.target);
      /* Where two sections meet inside the band, the later one wins: never two links at once. */
      const current = sections.filter((s) => inBand.has(s)).pop();
      for (const link of links) {
        if (current && link.hash === `#${current.id}`) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      }
    },
    { rootMargin: '-40% 0px -59% 0px' },
  );
  for (const section of sections) observer.observe(section);
}
