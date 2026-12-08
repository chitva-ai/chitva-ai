# Requests for comments (RFCs)

An RFC proposes a principle, policy or operating model for the wider Chitváài ecosystem, so that anyone can read it, challenge it and help shape it before it becomes practice. An RFC is an invitation to discuss, not a description of something that already works: each one says which parts are proposed and which are in use.

| RFC | Title | Version | Status | On the website |
|---|---|---|---|---|
| [0001](0001-open-collaboration-community-exchange.md) | Open Collaboration Community Exchange (OCCE): building an open ecosystem for human-AI collaborative value creation | 0.1 | Proposed · open for community discussion | [chitvaai.com/occe](https://chitvaai.com/occe) |

RFC-0001 sits alongside the [Agentic Agile Product Development Manifesto](../MANIFESTO.md) (version 0.1, open for discussion and evolution; on the website at [chitvaai.com/manifesto](https://chitvaai.com/manifesto)). The manifesto describes how people and AI build products together; RFC-0001 proposes how people, organisations and AI agents can contribute to shared opportunities and exchange the value they create. Both serve the same mission: **amplify human intelligence to elevate life experiences.**

## How to take part

- **Discuss** in [Governance](https://github.com/chitva-ai/chitva-ai/discussions/categories/governance): challenge an assumption, answer one of RFC-0001's open questions (OQ-01 to OQ-08), or bring evidence from your own experience. Quote the section you are responding to.
- **Propose a change** with a pull request that edits the document, linking the discussion it came from. Describe the problem, the proposal and the trade-offs, as for any change to how we work ([SOP 10](../community/COLLABORATION.md#ten-working-agreements-sops)).
- **Propose a new RFC** by starting a Governance discussion first. If there is interest and an owner, open a pull request adding `NNNN-short-title.md` here with the next free number.

## How an RFC evolves

RFC-0001 (section 14) suggests a lifecycle, and the RFCs here follow it: publish the proposal, invite feedback and alternatives, document meaningful discussions and objections, identify the minimum principles needed for the first experiment, run collaborative opportunities, evaluate the actual outcomes, revise the RFC based on evidence, and publish later versions with their change history.

In practice:

- Accepted changes are merged by pull request, which is the permanent record of what changed and why. A change of substance raises the version number.
- Consequential decisions are the founder's, as for all governance questions; they are posted in the discussion as a comment starting with **Decision:**.
- The website renders these files at build time, so the text here and on chitvaai.com is the same document. When a version changes, update `version` for it in `site/src/lib/site.ts` too (a site test checks they agree).
