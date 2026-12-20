/**
 * The link preview for /stage. Apps that unfurl links (Slack, WhatsApp,
 * LinkedIn, X…) read the HTML without running JavaScript, so the server writes
 * these into the page it sends for /stage. Every other route keeps the map's.
 *
 * Server-only: imported by server.ts, not re-exported from the package index.
 */
export const STAGE_LINK_PREVIEW = {
  title: 'Live Art Stage · Chitváài',
  cardTitle: 'Live Art Stage: turn a talk into a hand-drawn artwork',
  description:
    'Describe your talk, then type it line by line. The stage grows one hand-drawn artwork that evolves with your story. An early Chitváài prototype, with a demo that plays itself.',
  siteName: 'Chitváài',
  url: 'https://app.chitvaai.com/stage',
  image: 'https://app.chitvaai.com/og-stage.jpg',
  imageAlt:
    'A hand-drawn tree of life, grown line by line from a short talk called Introducing Chitváài, beside the words Live Art Stage.',
} as const;

const escape = (value: string) =>
  value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

/** The `content` of `<meta name|property="key" content="…">`, across line breaks. */
const meta = (attribute: 'name' | 'property', key: string) =>
  new RegExp(`(<meta\\s+${attribute}="${key}"\\s+content=")[^"]*(")`);

/**
 * The app's index.html with the stage's title, description, address and image.
 * A tag the page doesn't have is left out rather than added: the test runs this
 * on the real index.html, so a renamed tag fails there, not in production.
 */
export function withStageLinkPreview(html: string): string {
  const p = STAGE_LINK_PREVIEW;
  const replacements: Array<[RegExp, string]> = [
    [/(<title>)[^<]*(<\/title>)/, p.title],
    [meta('name', 'description'), p.description],
    [meta('property', 'og:title'), p.cardTitle],
    [meta('property', 'og:description'), p.description],
    [meta('property', 'og:url'), p.url],
    [meta('property', 'og:site_name'), p.siteName],
    [meta('property', 'og:image'), p.image],
    [meta('property', 'og:image:alt'), p.imageAlt],
    [/(<link\s+rel="canonical"\s+href=")[^"]*(")/, p.url],
  ];
  return replacements.reduce((out, [pattern, value]) => out.replace(pattern, (_, open, close) => `${open}${escape(value)}${close}`), html);
}
