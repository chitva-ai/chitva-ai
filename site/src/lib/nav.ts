/**
 * Primary navigation, shared by the header (wide screens) and the tab bar
 * (phones and tablets), so the two can't drift.
 *
 * What we make (the product on the home page, and the playground), the foundation
 * it stands on (the Manifesto and OCCE, two tabs: DocPage.astro), Chitanion MCP,
 * where a visitor explores all of it with their own AI app, and the journey
 * into the work. Origins sits right after the hero; it, Approach, Direction
 * and Build with us stay reachable from the home page and the command palette.
 *
 * `icon` is the tab's drawing: the children of a 24×24 SVG, stroked. The tab bar
 * has room for five links at 320px (tests/nav.test.mjs); Search stays in the header.
 */
export interface NavLink {
  href: string;
  label: string;
  icon: string;
  /** Other pages that belong to this link. */
  also?: string[];
}

export const NAV_LINKS: NavLink[] = [
  {
    href: '/#map',
    label: 'Product',
    // Connected map nodes.
    icon: '<circle cx="6" cy="7" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="12" cy="18" r="2.5"/><path d="m8.5 6.8 7-.6M7.2 9.2l3.6 6.6m6.1-7.6-3.8 7.6"/>',
  },
  {
    href: '/play',
    label: 'Play',
    // A joystick, with its button.
    icon: '<circle cx="12" cy="6" r="3"/><path d="M12 9v5M7.5 14v-2M6 14h12a2 2 0 0 1 2 2v4.5H4V16a2 2 0 0 1 2-2Z"/>',
  },
  {
    href: '/manifesto',
    label: 'Foundation',
    also: ['/occe'],
    // A document.
    icon: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
  },
  {
    href: '/chitanion',
    label: 'MCP',
    // A plug: connect your own AI app.
    icon: '<path d="M9 3v5M15 3v5"/><path d="M6.5 8h11v3a5.5 5.5 0 0 1-11 0Z"/><path d="M12 16.5V21"/>',
  },
  {
    href: '/contribute',
    label: 'Contribute',
    // The Origins "open branch": a dashed circle with a plus.
    icon: '<circle cx="12" cy="12" r="8.5" stroke-dasharray="3.4 2.53"/><path d="M12 8.5v7M8.5 12h7"/>',
  },
];

/** The page a URL shows. Pages build as name.html (astro.config.mjs) and are served at /name. */
export const pagePath = (url: URL) => url.pathname.replace(/\.html$/, '').replace(/\/$/, '') || '/';

/** aria-current for a link: the page itself, or `true` for another page of the same part of the site. */
export const currentOf = (link: NavLink, here: string) => (link.href === here ? 'page' : link.also?.includes(here) ? 'true' : undefined);
