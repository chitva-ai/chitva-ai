# chitvaai.com website

The Chitváài (Chitva AI) website: a static [Astro](https://astro.build) site that ships no JavaScript bundles: only two small inline, progressively enhanced scripts (the theme menu, and the command palette, about 1.6 KB each gzipped). Without JavaScript, every page still works.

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

## How it fits together

- **Design system:** `src/layouts/BaseLayout.astro` imports `../packages/ui/tokens.css` and `../packages/ui/components.css`. These are shared with the app (spec: `docs/design/DESIGN.md`). Site CSS uses tokens only. No raw colour values belong in `site/src`:
  ```sh
  grep -rnE '#[0-9a-fA-F]{3,8}\b|rgb\(|hsl\(|oklch\(' src   # should print nothing
  ```
- **Theme:** tokens follow the OS (`prefers-color-scheme`) with no JS. The header theme menu exposes three options (Warm Paper / Light, Deep Slate / Dark, and System), setting `data-theme="light"|"dark"` on `<html>` when overridden and storing the override in `localStorage` (`chitvaai-theme`), or clearing both when System is selected. A tiny blocking script in `<head>` applies a stored override before first paint.
- **Command palette:** `src/components/SitePalette.astro` (included by `BaseLayout.astro`), the same keyboard model as the Chitváài Map app. `⌘K` / `Ctrl+K` or `/` opens it; `↑` `↓` move; `↵` opens; `⌘1–6` or `1–6` run quick actions (while the search box has text only `⌘1–6` works, so the badges and footer say `⌘1–6`); a leading `>` searches actions only (as in VS Code); `Esc` closes. It is a native modal `<dialog>`. The header trigger stays `hidden` until the script runs. Theme actions reuse the header theme menu, so there is one theme implementation. To add an entry, extend the `sections` or `actions` array in the component.
- **Fonts:** Plus Jakarta Sans (display) and Inter (body) are self-hosted from `@fontsource-variable/*` (latin subset) and preloaded. JetBrains Mono is declared but only downloads if something on a page renders in it.
- **Emblem / favicon:** `src/components/Emblem.astro` redraws the repo's `public/favicon.svg` with tokens so it follows the page theme. The favicon itself is imported from `../public/favicon.svg` and emitted as a hashed asset.
- **Honesty rule:** every capability carries a `<Status kind="live|progress|exploring" />` label. Only mark something **Live** if you can use it at https://app.chitvaai.com today.
- **SEO:** canonical, Open Graph and Twitter tags in `BaseLayout.astro`; `public/robots.txt` and `public/sitemap.xml` (update the sitemap if you add pages); `src/pages/404.astro` becomes `404.html`.

## Hosting

`/firebase.json` (repo root) serves `site/dist` on Firebase Hosting. Hashed files in `/_astro/` are cached for a year as `immutable`; HTML is `no-cache`.

Deploys are automatic ([runbook](../docs/runbooks/website-deploy.md)): a merge to `main` that touches the site deploys it live; a pull request from this repository gets a 7-day preview URL posted as a comment. Authentication is keyless (Workload Identity Federation).

## Firebase

- Project `chitva-ai` (alias `default` in `/.firebaserc`), Hosting site `chitva-ai` → https://chitva-ai.web.app
- Web app "Chitváài Web (chitvaai.com)"; SDK config in `src/lib/firebase.ts` (public identifiers, lazy-initialised, not imported yet, so the site still ships zero JS).
- Manual deploy (maintainers, rarely needed; CI normally deploys), from the repo root after building:

  ```sh
  (cd site && npm run build) && npx -y firebase-tools@latest deploy --only hosting
  ```

- Preview channel instead of live: `npx -y firebase-tools@latest hosting:channel:deploy preview --expires 7d`
