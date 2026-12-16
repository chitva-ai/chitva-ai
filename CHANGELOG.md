# Changelog

Notable changes to Chitváài Map and this repository. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). The project does not tag releases yet; production is released from `main` and changes are listed here by area, newest first, with links to the pull requests that introduced them.

## [Unreleased]

### Added

- **Chitanion MCP: explore Chitváài with your own AI agent** (`mcp/`). A local, read-only [MCP](https://modelcontextprotocol.io) server for Claude Code, Claude Desktop and other clients. Your agent can explain the mission, the Manifesto and the OCCE proposal from the reviewed documents, with sources, then ask what you want and suggest one next step. It needs no account or key, makes no network requests and saves nothing. Setup is four commands, and `npm run connect` prints the configuration for your computer: [guide](mcp/README.md), [ADR-0006](docs/decisions/0006-chitanion-mcp.md). On the website, `/chitanion` explains it for people who are new to MCP. ([#64](https://github.com/chitva-ai/chitva-ai/pull/64), [#65](https://github.com/chitva-ai/chitva-ai/pull/65))
- **Website: what the name means, from the pronunciation pill.** The open pill has a “?” that unfolds it into a small card with the meaning of Chitváài, so visitors can read it without losing their place. “×”, Escape, a press elsewhere or scrolling on closes it. ([#62](https://github.com/chitva-ai/chitva-ai/pull/62))
- **Website: hear how Chitváài is said.** On the home page, a speaker pill hangs from the header at the right edge. Pressing it slides it open to show the name in Sanskrit (चित्वायै) with a phonetic guide (/chit-VAA-yai/), and plays a short recording. As you scroll, it tucks into a slim “‹” on the edge; swipe left to bring it back. The same speaker button sits beside “Why Chitváài?”. Nothing plays or downloads until it is pressed, and if the audio can't load the written guide is still there. ([#61](https://github.com/chitva-ai/chitva-ai/pull/61))
- **App link preview image:** once the app is published, links to app.chitvaai.com show the same preview card as the website (`https://chitvaai.com/og-image.jpg`). The app had a preview title and description but no image. ([#60](https://github.com/chitva-ai/chitva-ai/pull/60))
- **Website: bottom tab bar on phones.** Below 56rem, navigation moves from the header to a tab bar fixed to the bottom of the screen, so it stays within thumb reach after the first screen: Origins, Product, Manifesto, OCCE and Contribute, each with an icon and a label, the current page marked. On the home page, the bar and the desktop header also mark Origins or Product while you read that section. It clears the iPhone home indicator and notch, the page and focused elements stay above it, and the links work without JavaScript. The header on phones becomes one row (brand, Search, theme, Try the Map); on the narrowest phones the theme is changed from Search. The wide-screen layout is unchanged. ([#40](https://github.com/chitva-ai/chitva-ai/issues/40))
- **Website: contributor journey and navigation.** [chitvaai.com/contribute](https://chitvaai.com/contribute) walks through Understand → Explore → Contribute → Build → Share, each step linked to where it happens (the foundations, open opportunities, Discussions, the contribution guide, `AGENTS.md`, Contribution Records) and mapped to RFC-0001's contribution lifecycle, with where help is welcome and what contributors can and cannot expect. The header now leads to Origins, Product, Manifesto, OCCE and Contribute and marks the current page; Approach, Direction and Build with us remain on the home page and in the command palette. On the home page, Our approach links the Manifesto and RFC-0001, and Build with us names OCCE and summarises the five steps.
- **Website deploys when the foundation documents change.** The deploy workflow and `npm run check` treat `docs/MANIFESTO.md` and `docs/rfcs/` as website inputs, because the site renders them ([ADR-0005](docs/decisions/0005-render-foundation-docs-on-the-website.md)), and the live smoke test also checks `/manifesto`, `/occe` and `/contribute`.
- **Website: Manifesto and OCCE pages.** [chitvaai.com/manifesto](https://chitvaai.com/manifesto) and [chitvaai.com/occe](https://chitvaai.com/occe) publish the Agentic Agile Product Development Manifesto and RFC-0001 as readable long-form pages, rendered at build time from the Markdown in `docs/`, so the two never drift. Each has contents (a disclosure on phones, a sticky column on wide screens), ways to take part, and a source link. The Manifesto page shows where each principle is practised in Chitváài today, with evidence links; the OCCE page opens with what is in progress, what is being explored and what v0.1 excludes. Both are in the footer, the command palette and the sitemap.
- **Foundations published:** [The Agentic Agile Product Development Manifesto](docs/MANIFESTO.md) (version 0.1) and [RFC-0001: Open Collaboration Community Exchange](docs/rfcs/0001-open-collaboration-community-exchange.md) (OCCE, version 0.1, proposed for public discussion), with an [RFC index](docs/rfcs/README.md) that explains how to discuss and change them. The strategy, contributor guide, collaboration guide, README and `AGENTS.md` now link to them.
- **Website: Origins scroll story.** On screens tall enough, scrolling through the six steps moves the picture through the stages while it stays pinned (beside the text on wide screens, above it on phones). Picking a step glides its text into place, and "Play from the start" glides through all six until the visitor scrolls or clicks. In 2D, the open branch at stage 6 now leads to "Build with us", as it already did in 3D. Without JavaScript or on short screens, the compact explorer is unchanged.
- **Website continuous deployment:** merges to `main` deploy chitvaai.com to Firebase Hosting, and pull requests get a 7-day preview URL. Keyless through Workload Identity Federation, with no stored service-account key ([runbook](docs/runbooks/website-deploy.md)). ([#25](https://github.com/chitva-ai/chitva-ai/pull/25))
- **Website: Origins and an optional 3D experience** (`site/`). A new "Where intelligence comes from" section explores Nature → Intelligence → Imagination → Engineering → Collaboration → Evolution: four capability structures (Curiosity, Craft, Rigour, Care) grow, connect and create shared ideas, and switching a capability off shows what needed it. It works without JavaScript (native controls and CSS `:has()`). A 2D/3D switch adds a dependency-free 3D view of the same scene and a 3D hero map where AI drafts float until accepted; content and navigation are identical in both. The illustration is grown from plain, tested rules (`site/src/lib/growth.ts`), and a CI performance budget replaces the zero-JS rule. Creative direction: [`docs/design/WEBSITE-EXPERIENCE.md`](docs/design/WEBSITE-EXPERIENCE.md).
- **AI-native contributor workflow.** `AGENTS.md` is the single, tool-neutral source of agent context (commands, layout, invariants, boundaries, where knowledge goes); `CLAUDE.md` and `GEMINI.md` import it. A zero-dependency CLI, `scripts/chit.mjs`, adds `npm run setup`, `npm run doctor`, `npm run check` (the CI gate plus a design-token guard and a production smoke test, with an Evidence block for pull requests) and `npm run chit -- task [n]` (agent-ready issue briefs). CI now runs `npm run check`, and new `*.test.ts` files are discovered automatically. See [ADR-0004](docs/decisions/0004-agents-md-and-chit-cli.md).
- **Chitanion guided first run.** New visitors start on a sample map and are offered three consent-based, reversible structural moves (Chitcodes): `/park-tangent`, `/surface-tension` and `/lock-decision`. Each move previews the nodes it affects on hover, runs only on an explicit click as a single Yjs transaction, and can be undone with `Cmd/Ctrl+Z`. Includes Parking Lot and Decision Card node variants and tests for the full flow.
- **Website v1** (`site/`): a static Astro site built on the shared design system, with Live / In progress / Exploring labels on every capability, no client JavaScript beyond a small theme script, and Firebase Hosting configuration. ([#15](https://github.com/chitva-ai/chitva-ai/pull/15))
- **Strategy and contributor guide:** `docs/STRATEGY.md` (vision, mission, principles, product direction, objectives) and `docs/community/BUILD-WITH-US.md`. ([#13](https://github.com/chitva-ai/chitva-ai/pull/13))
- **Open-collaboration foundation:** Apache-2.0 licence for code and CC-BY-4.0 for documentation, `NOTICE`, `CONTRIBUTING.md` with DCO sign-off and an AI-assisted contribution policy, Code of Conduct, security policy, issue and pull request templates, and the first scoped work packages (issues [#16](https://github.com/chitva-ai/chitva-ai/issues/16)–[#21](https://github.com/chitva-ai/chitva-ai/issues/21)). ([#12](https://github.com/chitva-ai/chitva-ai/pull/12))
- **Design system v1.1** in `packages/ui`: design tokens, shared components, a Tailwind bridge, and tests that keep the spec in `docs/design/DESIGN.md` and the tokens in step and check contrast. ([#11](https://github.com/chitva-ai/chitva-ai/pull/11))
- **In-app status banner** showing which product stages are Live and which are Exploring.
- **Synthesis eval harness** (`npm run eval`): an 8-case black-box evaluation of invariant violations, tension and question recall, summary coverage and latency, with recorded reports in `evals/reports/`. ([#4](https://github.com/chitva-ai/chitva-ai/pull/4))
- **Synthesis diagnostics:** per-request counters for every field the server had to default, logged with each response. ([#4](https://github.com/chitva-ai/chitva-ai/pull/4))
- **Owned-environment tooling (not in use yet):** a dry-run-by-default GCP bootstrap script (`infra/bootstrap.sh`), a manual deploy workflow that stages a no-traffic revision and smoke-tests it, and a runbook. See [ADR-0002](docs/decisions/0002-own-the-gcp-project.md). ([#5](https://github.com/chitva-ai/chitva-ai/pull/5))
- **Theme-aware SVG favicon** with an ICO fallback. ([#3](https://github.com/chitva-ai/chitva-ai/pull/3))
- **Continuous integration:** lint, test and build on every pull request and on `main`. ([#2](https://github.com/chitva-ai/chitva-ai/pull/2))
- **Architecture decision records:** [ADR-0001](docs/decisions/0001-bounded-gemini-latency.md) (bounded model latency) and [ADR-0002](docs/decisions/0002-own-the-gcp-project.md) (owning the production environment, deferred).
- `docs/ROADMAP.md` and this changelog.

### Changed

- **Website social preview image** (`site/public/og-image.jpg`): a new illustrated card with the Chitváài lockup over a sunrise landscape, now at the standard 1200×630 size. It stays a JPEG because every link-preview crawler reads it.
- **Website hero map:** the sample map now explains the product to a newcomer in three numbered steps (people talk, their ideas become the map, the AI suggests drafts that a person accepts or dismisses), using a brainstorm on the site's own question, "How do we amplify human intelligence?". It shows the AI connecting two people's ideas and asking the question they missed, with a caption that repeats the steps in words.
- **Synthesis quality:** the model's response schema now requires the fields each operation needs, and the prompt gives explicit rules for node kinds and relations. In the recorded eval this raised summary coverage from 0% to 100% and tension recall to 100%, with no invariant violations. ([#4](https://github.com/chitva-ai/chitva-ai/pull/4))
- **Build:** `npm run build` also compiles the server with esbuild to `build/server.mjs`; `npm start` uses it when present. ([#1](https://github.com/chitva-ai/chitva-ai/pull/1))
- CI also checks and builds the website, and the root type-check excludes `site/`.
- Documentation prepared for a public repository: internal infrastructure identifiers redacted ([#22](https://github.com/chitva-ai/chitva-ai/pull/22)); internal operations notes replaced by this changelog and the roadmap.

### Fixed

- **Website command palette showed no results on iOS 26.** The result list used `flex: 1` (a 0% basis) inside a dialog with only a maximum height, and Safari 26's WebKit (every iOS 26 browser, Chrome included) collapsed it to nothing, leaving only the search row. The list now sizes from its content and scrolls. Also on touch screens: a tap opens the palette on the list with the keyboard down, and the search box is 16px so iOS does not zoom into it. Keyboard opens and desktop keep focus in the search box.
- **Website pages at clean URLs were cached for an hour.** Firebase Hosting serves pages such as `/404` or `/manifesto` without `.html`, so the `no-cache` rule for `**/*.html` never matched them and browsers kept them for up to an hour after a deploy. A rule for extension-less paths makes them `no-cache` like the home page.
- **Website social preview image** (`site/public/og-image.jpg`) now shows the real domain, chitvaai.com (it said chitvaai.dev). Same 1200×634 size as the `og:image` meta.
- **Website header on narrow phones** (about 384–415 px wide): the search, theme and "Try the Map" buttons no longer overflow the screen; below 26rem the search and theme buttons move to the navigation row.
- **Unbounded model latency:** every Gemini call now has a per-attempt deadline with escalation to a faster fallback model, typed errors (503, 504, 502) and structured JSON logs. Worst-case request time fell from about 240 seconds to about 33 seconds. ([#1](https://github.com/chitva-ai/chitva-ai/pull/1))
- `npm install` no longer fails on conflicting dependency versions.

### Removed

- Stale copies of documents exported from Google AI Studio.
- The unused `bun.lock`; npm and `package-lock.json` are the supported toolchain.

## [0.1.0] - 2026-11-26

Initial prototype, created in Google AI Studio.

### Added

- Spatial canvas of typed nodes and edges.
- Dialogue panel with typed and spoken turns; a server-side Gemini pipeline that proposes typed graph changes.
- Human-ownership rules for AI drafts: accept, dismiss, pin.
- Yjs CRDT document persisted in the browser, with Markdown and JSON export.
- Command palette, inspector panel and preset sample sessions.

[Unreleased]: https://github.com/chitva-ai/chitva-ai/commits/main
[0.1.0]: https://github.com/chitva-ai/chitva-ai/commit/cf58875
