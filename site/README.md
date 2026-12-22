# chitvaai.com website

The Chitváài (Chitva AI) website: a static [Astro](https://astro.build) site. Nothing on it needs JavaScript to read or use. Two small inline scripts progressively enhance every page (the theme menu and the command palette, about 1.2 and 1.7 KB gzipped, minified at build time by a small integration in `astro.config.mjs`), and a ~0.5 KB one marks the section being read; the home page adds ~3.5 KB (gzipped) for the Origins explorer and the pronunciation button, and an optional 3D view is a separate ~6.5 KB chunk fetched only when a visitor chooses it. Creative direction and decisions: [`docs/design/WEBSITE-EXPERIENCE.md`](../docs/design/WEBSITE-EXPERIENCE.md).

It has its own `package.json`. Install and run everything from **inside `site/`**, never from the repo root.

## Commands

Requires Node ≥ 22.

| Command | What it does |
| :--- | :--- |
| `npm install` | Install the site's dependencies (into `site/node_modules`) |
| `npm run dev` | Dev server at `http://localhost:4321` |
| `npm run build` | Static build to `site/dist/` |
| `npm run preview` | Serve the built `dist/` locally |
| `npm run check` | Type and template diagnostics (`astro check`) |
| `npm test` | Unit tests for the Origins growth model, the pronunciation button, the section being read, the Markdown transforms, the foundation pages' metadata, the Chitanion setup text and Dawnline's rules (`node:test`, no dependencies; Node ≥ 22.18) |
| `npm run budget` | Performance budget for `dist/` (run after `build`; enforced in CI) |

## How it fits together

- **Design system:** `src/layouts/BaseLayout.astro` imports `../packages/ui/tokens.css` and `../packages/ui/components.css`. These are shared with the app (spec: `docs/design/DESIGN.md`). Site CSS uses tokens only. No raw colour values belong in `site/src`:
  ```sh
  grep -rnE '#[0-9a-fA-F]{3,8}\b|rgb\(|hsl\(|oklch\(' src   # should print nothing
  ```
- **Theme:** tokens follow the OS (`prefers-color-scheme`) with no JS. The header theme menu exposes three options (Warm Paper / Light, Deep Slate / Dark, and System), setting `data-theme="light"|"dark"` on `<html>` when overridden and storing the override in `localStorage` (`chitvaai-theme`), or clearing both when System is selected. A tiny blocking script in `<head>` applies a stored override before first paint.
- **Command palette:** `src/components/SitePalette.astro` (included by `BaseLayout.astro`), the same keyboard model as the Chitváài Map app. `⌘K` / `Ctrl+K` or `/` opens it; `↑` `↓` move; `↵` opens; `⌘1–7` or `1–7` run quick actions (while the search box has text only `⌘` + number works, so the badges and footer say so); a leading `>` searches actions only (as in VS Code); `Esc` closes. It is a native modal `<dialog>`. The header trigger stays `hidden` until the script runs. Theme actions reuse the header theme menu, and the 2D/3D action (7, on pages with the switch) clicks the page's own `[data-experience-toggle]`, so each has one implementation. To add an entry, extend the `sections` or `actions` array in the component.
- **Origins and the 2D/3D experience:** `src/lib/growth.ts` grows the Origins illustration from a small, seeded `RULES` object (tested in `tests/growth.test.mjs`). `src/components/GrowthArt.astro` renders its front view as static SVG; stages and capabilities are native radios and checkboxes styled with CSS `:has()`, so the explorer works without JavaScript. `src/scripts/experience.ts` adds the status line, the scroll story (scrolling through the steps moves the stages; "Play from the start" glides through them), the clickable open branch in 2D and the 2D/3D switch; `src/scripts/growth3d.ts` is the lazily loaded 3D view (Canvas 2D perspective projection, no dependencies). The choice is stored as `chitvaai-experience = "3d"` in `localStorage` and applied before first paint. Both experiences share the same markup, so content and navigation are identical. The hero map's 3D variant is CSS only.
- **Pronunciation:** `src/components/Pronounce.astro` is a speaker button that plays `src/assets/chitvaai-pronunciation.mp3` (11 KB, `preload="none"`, so nothing downloads until it is pressed). The home page uses it twice: as a pill that hangs from the header at the right edge (the `header` slot of `BaseLayout`) and slides open to show चित्वायै and /chit-VAA-yai/, and on its own beside "Why Chitváài?". In the open pill, a "?" unfolds the same pill into a card with the meaning of the name; the script copies that text from the "Why Chitváài?" note (`.name-note p` in `index.astro`), so edit it there. It stays on screen on phones too: at the top of the page the tab shows and one press plays; once the page scrolls it tucks into a slim "<" handle on the edge, and a swipe left (or a mouse, or keyboard focus) brings the tab back. Pressing the handle also plays, so no one has to swipe. Android may take a swipe from the very edge as "back", which a page can't prevent, so the handle's touch area reaches 44px in. `src/scripts/pronounce.ts` holds the states; without JavaScript the buttons stay hidden and the text shows beside the heading. The recording is AI-generated: Gemini `gemini-3.8-flash-tts`, voice Sulafat, `hi-IN`, text चित्वायै with no style prompt (this model reads prompts aloud), slowed to 0.9× with ffmpeg (`atempo`). The ending should lean towards English *pay*, the founder's choice by ear. Takes vary between runs, so listen before replacing the file.
- **Fonts:** Plus Jakarta Sans (display) and Inter (body) are self-hosted from `@fontsource-variable/*` (latin subset) and preloaded. JetBrains Mono is declared but only downloads if something on a page renders in it.
- **Emblem / favicon:** `src/components/Emblem.astro` redraws the repo's `public/favicon.svg` with tokens so it follows the page theme. The favicon itself is imported from `../public/favicon.svg` and emitted as a hashed asset.
- **Foundation documents:** `/manifesto` and `/occe` render the canonical Markdown in `../docs/` ([`MANIFESTO.md`](../docs/MANIFESTO.md), [`rfcs/`](../docs/rfcs/README.md)) at build time, so the website and GitHub always show the same text: edit the Markdown, never a copy. `src/components/DocPage.astro` lays them out (contents, "Take part", source link) and `src/lib/markdown.ts` wraps tables in a focusable scroll region (Astro 7's default Markdown processor takes no rehype plugins without an extra dependency). `src/lib/site.ts` holds shared links and each document's path, title and version, which `tests/foundations.test.mjs` checks against the Markdown. `src/components/Foundations.astro` shows how the mission, the Manifesto and OCCE relate. Why it works this way: [ADR-0005](../docs/decisions/0005-render-foundation-docs-on-the-website.md).
- **Clean URLs:** pages build as `name.html` (`build.format: 'file'`), which Firebase Hosting serves at `/name` (`cleanUrls`, no trailing slash).
- **Navigation and the contributor journey:** the header links two home sections (Origins, Product) and three pages (Manifesto, OCCE, Contribute), and marks the current page with `aria-current="page"` (ink colour plus underline, never colour alone). Below 56rem, `src/components/SiteTabBar.astro` takes over: a tab bar fixed to the bottom of the screen with the same five links, and the header becomes one row of brand, Search, theme and "Try the Map" (below 26rem the theme is changed from Search instead). Both read `src/lib/nav.ts`; `tests/nav.test.mjs` keeps the list short enough for a 320px screen. On the home page `src/scripts/nav-section.ts` marks the section being read with `aria-current="location"` in both. `--tab-bar-h` and `--tab-bar-space` in `global.css` keep the page's end and focused elements clear of the bar. `/contribute` is the contributor journey; each step links to where it really happens, so keep it in step with `docs/community/` and `CONTRIBUTING.md`. `src/components/ContributorOffer.astro` states what contributors get and do not get, once, for the home page and `/contribute`.
- **On this page:** `src/components/SectionNav.astro` lists a page's sections and marks the one being read. Where there is room it is a pane: the contents column on `/manifesto` and `/occe` (from 64rem, until it scrolls away: a script in `DocPage.astro` then sets `data-away`), the right margin elsewhere (from 90rem). Otherwise it folds into a path of nodes in the page's right gutter, and pressing the path opens the list as a native popover. A page passes its sections in order (`{ id, label, sub }`, `sub` for a step inside a section; "Introduction" is added for you), and `tests/nav-section.test.mjs` fails if an id is missing or out of order. Keep labels under about 15 characters, so they fit the margin at 90rem.
- **Chitanion MCP:** `/chitanion` helps people connect their own AI agent ([`mcp/`](../mcp/README.md)). Everything a visitor copies is in `src/lib/chitanion.ts`, and `tests/chitanion.test.mjs` fails if it differs from `mcp/README.md` or the server. `src/components/CopyBlock.astro` shows text to copy; its button appears only when JavaScript runs.
- **Games:** `/play/dawnline` is Dawnline, the first of the games. Each game is a folder in `src/games/` with one `mount(root)` function and a page in `src/pages/play/`, and depends on nothing else in the site but the design tokens. In Dawnline, `weave.ts` (the mathematics of the line) and `night.ts` (levels, doorsteps, one step of light) are pure and seeded, so a night's name always gives the same night; `paint.ts` draws it, `sound.ts` plays it, `words.ts` holds every hint and the reflection, and `game.ts` runs the clock and the screens. `tests/dawnline.test.mjs` proves that every doorstep can be done at a calm pace and that what the game says about its patterns is true. `?night=any-name` plays a named night. The page uses `BaseLayout`'s `immersive` option (no site header or footer, always the dark tokens). `npm run budget` caps each page under `/play/` on its own (14 KB of script). Why: [ADR-0010](../docs/decisions/0010-games-on-the-website.md).
- **Honesty rule:** every capability carries a `<Status kind="live|progress|exploring" />` label. Only mark something **Live** if you can use it at https://app.chitvaai.com today.
- **SEO:** canonical, Open Graph and Twitter tags in `BaseLayout.astro` (a page can pass its own `card`, a 1200×630 JPEG in `public/`, as Dawnline does); `public/robots.txt` and `public/sitemap.xml` (update the sitemap if you add pages); `src/pages/404.astro` becomes `404.html`.

## Hosting

`/firebase.json` (repo root) serves `site/dist` on Firebase Hosting. Hashed files in `/_astro/` are cached for a year as `immutable`; HTML is `no-cache`.

Deploys are automatic ([runbook](../docs/runbooks/website-deploy.md)): a merge to `main` that touches the site deploys it live; a pull request from this repository gets a 7-day preview URL posted as a comment. Authentication is keyless (Workload Identity Federation).

## Firebase

- Project `chitva-ai` (alias `default` in `/.firebaserc`), Hosting site `chitva-ai` → https://chitva-ai.web.app
- Web app "Chitváài Web (chitvaai.com)"; config in `src/lib/firebase.ts` (public identifiers). The Firebase SDK itself is not installed until a feature needs it (#33); the file says how to add it.
- Manual deploy (maintainers, rarely needed; CI normally deploys), from the repo root after building:

  ```sh
  (cd site && npm run build) && npx -y firebase-tools@latest deploy --only hosting
  ```

- Preview channel instead of live: `npx -y firebase-tools@latest hosting:channel:deploy preview --expires 7d`
