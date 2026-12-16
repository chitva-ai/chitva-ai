/** Small, pure helpers for reading the repository's own Markdown. */

export interface Section {
  depth: number;
  title: string;
  /** The same anchor GitHub and chitvaai.com use. */
  anchor: string;
  /** Text up to the next heading of any level. */
  own: string;
  /** Text including subsections, up to the next heading of the same or a higher level. */
  full: string;
}

export function slugify(heading: string): string {
  return heading
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .replace(/\s/g, '-');
}

/** ATX headings outside fenced code (a `# comment` in a shell example is not a heading). */
export function parseSections(markdown: string): Section[] {
  const lines = markdown.split(/\r?\n/);
  const heads: { depth: number; title: string; line: number }[] = [];
  let fence = '';
  lines.forEach((text, line) => {
    // A fence closes on the same character, at least as long, with nothing after it.
    const [, marker = '', info = ''] = text.match(/^\s*(`{3,}|~{3,})(.*)$/) ?? [];
    if (!fence) fence = marker;
    else if (marker.startsWith(fence) && !info.trim()) fence = '';
    const m = fence || marker ? null : text.match(/^(#{1,6})\s+(.+?)\s*$/);
    if (m) heads.push({ depth: m[1]!.length, title: m[2]!, line });
  });
  const slice = (from: number, to: number) =>
    lines.slice(from, to).join('\n').replace(/\n+---\s*$/, '').trim();
  return heads.map((h, i) => ({
    depth: h.depth,
    title: h.title,
    anchor: slugify(h.title),
    own: slice(h.line + 1, heads[i + 1]?.line ?? lines.length),
    full: slice(h.line + 1, heads.slice(i + 1).find((n) => n.depth <= h.depth)?.line ?? lines.length),
  }));
}

/** Make relative links absolute, so they still work once an agent quotes the text. */
export function absoluteLinks(markdown: string, docPath: string, repoUrl: string): string {
  return markdown.replace(/\]\((?!https?:|mailto:)([^)\s]+)\)/g, (_, target: string) => {
    if (target.startsWith('#')) return `](${repoUrl}/blob/main/${docPath}${target})`;
    const url = new URL(target, `https://repo.invalid/${docPath}`);
    const kind = url.pathname.endsWith('/') ? 'tree' : 'blob';
    return `](${repoUrl}/${kind}/main${url.pathname}${url.hash})`;
  });
}

/** The first whole paragraphs that fit, for a short answer. Always at least one. */
export function lead(markdown: string, maxChars = 420): string {
  const introduces = (p: string | undefined) => !!p?.trimEnd().endsWith(':');
  const out: string[] = [];
  let size = 0;
  for (const p of markdown.split(/\n{2,}/)) {
    // An opening "We value:" is nothing without its list, so they stay together.
    const completesOpening = out.length === 1 && introduces(out[0]);
    if (out.length && size + p.length > maxChars && !completesOpening) break;
    out.push(p);
    size += p.length;
  }
  // Don't end on a line that introduces something we cut ("Examples include:").
  while (out.length > 1 && introduces(out.at(-1))) out.pop();
  return out.join('\n\n');
}

/** Shell commands in fenced bash/sh blocks, comments removed. */
export function shellCommands(markdown: string): string[] {
  return [...markdown.matchAll(/```(?:bash|sh)\r?\n([\s\S]*?)```/g)]
    .flatMap((m) => m[1]!.split(/\r?\n/))
    .map((l) => l.replace(/\s+#.*$/, '').trim())
    .filter((l) => l && !l.startsWith('#'));
}
