# ADR-0006: Chitanion MCP, a local read-only gateway for people's own agents

Status: proposed · 2026-12-16 · Accepted when the founder merges the pull request that introduces it.

## 1. Problem

Someone who hears about Chitváài has to read a strategy, a manifesto, an RFC, a contributor guide and an issue list before they can tell where they fit. Many of them already have an AI agent that could do that reading with them. Without a reviewed source, though, an agent guesses: it presents OCCE as a working marketplace, invents opportunities, or recommends something before it knows what the person wants.

We want any MCP-capable agent to explain Chitváài accurately, start from the person's intent, and end with one concrete next action.

## 2. Constraints

- The Manifesto, RFC-0001 and contributor documents are the source of truth. Their wording must not drift ([ADR-0005](0005-render-foundation-docs-on-the-website.md)).
- Local first: no hosting, accounts, database or stored personal data.
- The production app's dependencies and release path must not change.
- Setup has to work for someone who does not write code.

## 3. Alternatives

| Question | Considered | Chosen, and why |
|---|---|---|
| Where it lives | A separate repository; `packages/mcp` in the root app | **`mcp/` with its own `package.json`**, like `site/`. It ships with the documents it reads and adds nothing to the app |
| Where knowledge comes from | Scraping chitvaai.com; a copied or generated knowledge file; embeddings | **Reading `docs/` directly**, by heading. One source, works offline, cites the exact section. Scraping is brittle and copies drift |
| Opportunities | A dated copy of the issues in the repository; calling the GitHub API on each request | **Links to the live issues on GitHub**, filtered by label to match what the person brings. A copy goes out of date as soon as someone claims an issue, and needs a maintainer. Calling the API came later, in [ADR-0007](0007-read-opportunities-from-github.md), because it ends the "no network requests" promise. The cost: Chitanion cannot name an issue itself, so the agent or the person reads the list |
| Personalisation | A model call inside the server; MCP elicitation | **Deterministic matching, with the agent holding the conversation.** Testable, free and private. When the intention is missing, the tool returns a question instead of a recommendation. Elicitation is not supported by every client |
| SDK | `@modelcontextprotocol/sdk` v1, in maintenance | **The official v2 packages.** They serve the 2026-07-28 protocol and older clients from one entry point |
| Build | Compile to JavaScript | **None.** Node 22.18+ runs the TypeScript directly, so there is no stale build. Syntax is limited to what Node can strip (`erasableSyntaxOnly`) |
| Distribution | Publishing to npm now | **A clone**, until people have used it. An npm package would need a build step and a bundled copy of the documents |

## 4. Decision

1. `mcp/` is a standalone stdio server with six tools, six resources and one prompt. All tools are read-only, validate their input and reject unknown fields.
2. Intent first is enforced by the server, not only requested in a prompt: `personalize_journey` recommends nothing until it receives the person's own words about what they want, or is told that they prefer not to say.
3. Every answer carries its sources. Every OCCE answer states what is under way and what is only proposed. Chitanion names only issues it has just read from GitHub, and tells the agent to do the same.
4. The server makes no network requests (amended by [ADR-0007](0007-read-opportunities-from-github.md): it reads the public list of open work), reads no environment variables, writes nothing and keeps no state between calls.
5. `npm run connect` verifies the installation with a real client and prints the configuration. It does not edit any client's settings.
6. `npm run check` runs the `mcp` lint and tests when `mcp/` or a document it reads changes, and whenever it cannot tell what changed. That covers pull requests in CI, where the checkout is shallow, without a workflow change.

## 5. Consequences

- Editing a document updates Chitanion after a `git pull`. Renaming a heading it uses fails a test that names the missing section.
- Opportunities need no upkeep here. The filters rely on the repository's issue labels, so renaming a label needs a change in `mcp/src/opportunities.ts`; until then that filter is empty, and the unfiltered link beside it still works.
- Two new dependencies (`@modelcontextprotocol/server` and `zod`) exist only in `mcp/`.
- On Node 22.0 to 22.17 the root gate skips the `mcp` checks and says so. CI still runs them.
- Writing to GitHub and hosted access would each change the privacy statement, so each needs its own decision.
