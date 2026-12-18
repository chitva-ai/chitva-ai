/**
 * Primary navigation, shared by the header (wide screens) and the tab bar
 * (phones and tablets), so the two can't drift.
 *
 * The product on the home page, the foundations (why and how), Chitanion MCP,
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
}

export const NAV_LINKS: NavLink[] = [
  {
    href: '/#map',
    label: 'Product',
    // Connected map nodes.
    icon: '<circle cx="6" cy="7" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="12" cy="18" r="2.5"/><path d="m8.5 6.8 7-.6M7.2 9.2l3.6 6.6m6.1-7.6-3.8 7.6"/>',
  },
  {
    href: '/manifesto',
    label: 'Manifesto',
    // A document.
    icon: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
  },
  {
    href: '/occe',
    label: 'OCCE',
    // People: the open community.
    icon: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M15.5 4.8a3.5 3.5 0 0 1 0 6.4M18 14.6c2.1.9 3.5 2.8 3.5 5.4"/>',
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
