# ADR-0005: The website renders the Manifesto and RFCs from `docs/`

Status: proposed · 2026-12-08 · Accepted when the founder merges the pull request that introduces it.

## 1. Problem

The Agentic Agile Product Development Manifesto and RFC-0001 (the Open Collaboration Community Exchange) are reviewed, versioned documents that invite change through discussion and pull requests. They need to be readable and discoverable on chitvaai.com, and they also need to live where contributors propose changes: the repository. Two copies of the same text would drift, and a website copy that says something different from the document people are asked to discuss would undermine both.

## 2. Constraints

- The documents are the source of truth: their wording must not be paraphrased or reformatted into site copy.
- The site is static, works without JavaScript, and has a performance budget (home page HTML ≤ 32 KB gzipped).
- Adding a dependency needs the founder's approval (`AGENTS.md`).
- Astro 7's default Markdown processor (Sätteri) accepts no rehype or remark plugins unless `@astrojs/markdown-remark` is installed.

## 3. Alternatives

| Option | Why not (or why) |
|---|---|
| Write the pages as Astro/HTML copy | Two sources of truth; every accepted change must be made twice |
| Keep the Markdown in `site/src/content/` | One source, but contributors look for documents in `docs/`, and future RFCs would live in website code |
| Content collections with a `glob()` loader over `docs/` | Works, but adds configuration for two documents; worth revisiting when there are several RFCs |
| A rehype plugin for tables | Needs `@astrojs/markdown-remark` (a new dependency) |
| **Import the Markdown files from `docs/` in the page and post-process the compiled HTML** | One source, no dependency, no client JavaScript; the transforms are small pure functions with tests |

## 4. Decision

1. The canonical texts are `docs/MANIFESTO.md` and `docs/rfcs/NNNN-*.md`. `/manifesto` and `/occe` import them at build time (`compiledContent()`, `getHeadings()`), so GitHub and the website show the same document.
2. `site/src/components/DocPage.astro` provides the reading layout (contents, "Take part", source and licence). Site-authored orientation (the OCCE status summary, "How Chitváài practises it today") is visibly separate from the document and links to its sections.
3. `site/src/lib/markdown.ts` wraps tables in a focusable, labelled scroll region and splits the document after its introduction. Tests cover both.
4. `site/src/lib/site.ts` holds each document's path, title and version; `site/tests/foundations.test.mjs` fails if they disagree with the Markdown or the sitemap.
5. Pages are emitted as `name.html` (`build.format: 'file'`) so Firebase Hosting serves `/name` without a redirect.

## 5. Consequences

- Changing a document is one pull request to `docs/`. When its version changes, `site.ts` changes too (the test says so).
- The website deploy workflow and `npm run check` decide what to rebuild from changed paths, and those include `docs/MANIFESTO.md` and `docs/rfcs/` as well as `site/` and `packages/ui/`. A pull request that changes only a document is checked, previewed and deployed like any other site change. Pages at clean URLs are served `no-cache` (`firebase.json`), so a revised document reaches readers on their next visit.
- Headings in the documents become URL anchors (`/occe#6-the-hybrid-economic-model`, the same anchors GitHub uses). Renaming a heading breaks links to it, so treat heading changes like other changes of substance.
- If the number of documents grows, move to a content collection over `docs/rfcs/` with one dynamic route; the layout and transforms carry over.
