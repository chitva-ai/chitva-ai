/**
 * Small transforms on the HTML that Astro compiles from the Markdown in docs/.
 * Plain string work: Astro 7's default Markdown processor takes no rehype
 * plugins without an extra dependency, and the input is our own reviewed docs.
 */

const TAGS = /<[^>]+>/g;
const attr = (text: string) => text.replace(/&(?!(?:[a-z]+|#\d+);)/gi, '&amp;').replace(/"/g, '&quot;');

/**
 * Wrap every table in a scrollable region named after the heading above it.
 * Wide tables then scroll inside the region on phones instead of widening the
 * page, keyboard users can focus it to scroll, and screen readers announce
 * what it holds.
 */
export function wrapTables(html: string): string {
  let heading = '';
  return html.replace(/<(h[1-6])\b[^>]*>([\s\S]*?)<\/\1>|<table\b[^>]*>[\s\S]*?<\/table>/g, (match, tag, inner) => {
    if (tag) {
      heading = inner.replace(TAGS, '').trim();
      return match;
    }
    const label = heading ? `Table: ${heading}` : 'Table';
    return `<div class="table-region" role="region" tabindex="0" aria-label="${attr(label)}">${match}</div>`;
  });
}

/**
 * Split the document after its introduction: its <h1> and whatever stands
 * before the first section (a tagline, or an RFC's metadata block), so a page
 * can place an orientation there. The page's only h1 stays the document's own.
 */
export function splitIntro(html: string): { intro: string; body: string } {
  if (!html.includes('</h1>')) return { intro: '', body: html };
  const after = html.indexOf('</h1>') + 5;
  const next = html.slice(after).search(/<(?:h2|hr)\b/);
  const cut = next === -1 ? html.length : after + next;
  return { intro: html.slice(0, cut), body: html.slice(cut) };
}
