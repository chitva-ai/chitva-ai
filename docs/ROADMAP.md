# Roadmap

What Chitváài Map does today, what is being worked on, and where we intend to go. Strategy and principles live in [`STRATEGY.md`](./STRATEGY.md); the record of shipped changes is the [changelog](../CHANGELOG.md).

*Last reviewed: 16 December 2026.*

**Labels** (the same ones used on the website and in the strategy):

- **Live**: in the code on `main` and usable at [app.chitvaai.com](https://app.chitvaai.com) today.
- **In progress**: being worked on now.
- **Next**: scoped and published as an issue with acceptance criteria, open for a contributor to pick up.
- **Exploring**: a direction we intend to test. Not a commitment, and no dates.

## Live

### Chitváài Map

- **Conversation to map.** Type a turn, or speak it where the browser supports speech recognition. A server-side Gemini pipeline (`packages/ai/`) proposes typed graph changes: nodes (`concept`, `decision`, `question`, `evidence`, `action`, `insight`) and relations (`supports`, `contradicts`, `branches_from`, `resolves`, `depends_on`, `relates_to`).
- **Human-owned map.** AI output arrives as a visibly different draft. AI never overwrites nodes a person wrote, accepted or pinned; accepting or dragging a draft makes it the person's and pins it; dismissed titles are never re-proposed. These rules are enforced in `packages/core` and covered by tests.
- **Insights across the map.** On request, the AI looks for cross-connections and tensions. Results are drafts too.
- **Chitanion, a guided first run.** New visitors start on a small sample map. Chitanion offers three structural moves, called *Chitcodes*, one at a time:
  - `/park-tangent` folds an off-topic branch into a collapsible Parking Lot;
  - `/surface-tension` places two conflicting priorities side by side with a trade-off node;
  - `/lock-decision` captures a Decision Card with the decision, an owner and an open question.

  Hovering a move highlights the nodes it will touch. Nothing changes until the person clicks. Each move is one atomic Yjs transaction, so `Cmd/Ctrl+Z` restores the previous state exactly. The moves are deterministic and run in the browser (no AI call). The walkthrough can be skipped at any time and replayed from the session menu. Today the moves apply to the sample map only. Code: `packages/core/chitanion.ts`, `src/hooks/useChitanion.ts`, `src/components/Chitanion*.tsx`.
- **Keyboard first.** `Cmd/Ctrl+K` opens a command palette; undo/redo, quick node creation and tidy layout are a keystroke away.
- **Local-first storage and open export.** The map is a Yjs CRDT document saved in the browser's localStorage, exportable to Markdown and JSON. Text submitted for mapping is sent to the server and to Gemini.
- **Bounded latency and visible failures.** Every model call has a deadline and a fallback model; failures return typed errors and structured JSON logs ([ADR-0001](./decisions/0001-bounded-gemini-latency.md)).

### Engineering foundation

- **Quality gate in CI** on every pull request: type-check, unit tests (core invariants, AI pipeline, design system, contributor CLI), production build, a design-token guard and a smoke test of the compiled production server, plus the website's check and build ([`ci.yml`](../.github/workflows/ci.yml)). Contributors run the same gate locally with `npm run check`.
- **AI-native contributor workflow.** [`AGENTS.md`](../AGENTS.md) gives any AI agent the project's commands, invariants and boundaries; `npm run setup`, `npm run doctor` and `npm run chit -- task <n>` take a newcomer from clone to a scoped task ([ADR-0004](./decisions/0004-agents-md-and-chit-cli.md)).
- **Synthesis eval.** An 8-case black-box eval (`npm run eval`) measures invariant violations, tension and question recall, summary coverage and latency against any running server. Recorded runs are in [`evals/reports/`](../evals/reports/).
- **Design system v1.1.** Tokens, components and a Tailwind bridge in [`packages/ui`](../packages/ui/README.md), specified in [`docs/design/DESIGN.md`](./design/DESIGN.md), with tests that keep the spec and the tokens in step and check contrast.
- **Open repository.** Public, with licences (Apache-2.0 for code, CC-BY-4.0 for documentation), DCO sign-off, a contribution guide, issue templates and the first scoped work packages.
- **Website.** A static site that works without JavaScript, at [chitvaai.com](https://chitvaai.com), with an Origins explorer and an optional 3D experience ([creative direction](design/WEBSITE-EXPERIENCE.md)). Source in [`site/`](../site/README.md). Merges to `main` deploy it automatically, and pull requests get a preview URL ([runbook](./runbooks/website-deploy.md)).

## In progress

- **Chitanion MCP.** A read-only server that lets a person's own AI agent explain Chitváài, the Manifesto and OCCE, and suggest a first step that fits them from the open opportunities on GitHub. Version 0.1 is hosted at `https://mcp.chitvaai.com/mcp`, so Claude, ChatGPT and other MCP apps connect with nothing to install. It also runs from a clone of this repository, for people who want everything on their own computer. It is ready for community testing ([setup](https://chitvaai.com/chitanion), [guide](../mcp/README.md), [ADR-0006](./decisions/0006-chitanion-mcp.md), [ADR-0007](./decisions/0007-read-opportunities-from-github.md), [ADR-0008](./decisions/0008-hosted-chitanion-mcp.md)).
- **A founding group of contributors.** This is the initial experiment of the Open Collaboration Community Exchange (OCCE), proposed in [RFC-0001](./rfcs/0001-open-collaboration-community-exchange.md) (section 11). See [Build with us](./community/BUILD-WITH-US.md).

## Next (open for contribution)

Each item is a GitHub issue with context, acceptance criteria and pointers into the code. Comment on the issue before starting.

| Issue | Work package | Size |
|---|---|---|
| [#16](https://github.com/chitva-ai/chitva-ai/issues/16) | Code-split the main JavaScript bundle (about 530 kB today) | S, good first issue |
| [#17](https://github.com/chitva-ai/chitva-ai/issues/17) | Expand the synthesis eval: edge cases and multi-run variance | M |
| [#18](https://github.com/chitva-ai/chitva-ai/issues/18) | Rename `GEMINI_API_KEY` to `CHITVA_AI_GEMINI_API_KEY` with a fallback | S, good first issue |
| [#19](https://github.com/chitva-ai/chitva-ai/issues/19) | Keyboard graph traversal and an ARIA tree for the canvas | L |
| [#20](https://github.com/chitva-ai/chitva-ai/issues/20) | Resolve the provenance label mismatch (needs a decision first) | M |
| [#21](https://github.com/chitva-ai/chitva-ai/issues/21) | Architecture diagram and data-flow document | S, good first issue |

Other known gaps, not yet written up as issues:

- `npm run build` produces a compiled server bundle (`build/server.mjs`), and CI now proves that it starts and serves. The current release path has not been verified to use it, so production may still compile TypeScript at start-up ([#29](https://github.com/chitva-ai/chitva-ai/issues/29)).
- The canvas has not had an accessibility or first-run usability review beyond the items in #19.

## Exploring

- **The wider OCCE exchange.** Opportunities beyond Chitváài, contribution evidence from more sources, and participation or financial mechanisms only with documented agreements, as [RFC-0001](./rfcs/0001-open-collaboration-community-exchange.md) proposes (sections 6 and 8). Its open questions are for discussion in Governance.
- **Chitcodes beyond the sample map.** Offering structural moves on a person's own maps, with the same consent, preview and undo guarantees.
- **Shared sessions.** Several people mapping one conversation in real time. The CRDT foundation is in place; the collaborative experience is not built.
- **Inputs beyond live dialogue,** such as documents and existing notes.
- **Integrations** that connect maps to other tools through MCP and open APIs, starting with a short design note. (Chitanion MCP shares knowledge about the project; it does not read or write maps.)
- **Chitváài Graph:** knowledge connected across sessions, for a person and then a team.
- **Chitváài Studio:** a deeper workspace for systems thinking and complex problems.
- **An owned production environment with CI-driven releases.** Designed and deferred, not rejected ([ADR-0002](./decisions/0002-own-the-gcp-project.md), [deploy runbook](./runbooks/deploy.md)).
