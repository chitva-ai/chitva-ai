# Build Chitváài with us

Chitváài (Chitva AI) is an open-source, AI-native thinking environment. Its first product, **Chitváài Map**, turns live conversation into a visual map of ideas, decisions, tensions and open questions that the people in the conversation own.

We are looking for a small founding group of 3–5 people to help shape it. This page explains what exists, what is open, what we look for, and what you can and cannot expect from contributing.

*Last reviewed: 3 December 2026. Strategy and principles: [`../STRATEGY.md`](../STRATEGY.md). What is being worked on and what comes next: the [roadmap board](https://github.com/orgs/chitva-ai/projects/1) ([how to read it](../ROADMAP.md)). How we build with people and AI: the [Agentic Agile Product Development Manifesto](../MANIFESTO.md). The open collaboration model this project tests: [RFC-0001, the Open Collaboration Community Exchange (OCCE)](../rfcs/0001-open-collaboration-community-exchange.md).*

---

## Why Chitváài should exist

Most of the useful thinking in a conversation disappears. Decisions get half-made, disagreements go unnoticed, and open questions are lost by the next meeting. Existing tools mostly transcribe what was said or summarise it afterwards. That records the conversation, but it doesn't help people think while they are having it.

Chitváài takes a different position. AI should make the shape of a conversation visible *while it is happening*, and people should stay the authors of that shape. AI proposes; people accept, edit, pin or dismiss. That one rule, enforced in code, is the foundation. Everything we hope to build later (knowledge that connects across sessions, deeper systems-thinking tools) depends on getting it right.

## What exists today (verified)

Everything below has evidence in this repository. See the [changelog](../../CHANGELOG.md) for details.

- **A live product:** [app.chitvaai.com](https://app.chitvaai.com). You type turns, or speak them where the browser supports speech recognition. Gemini proposes typed nodes and relations on a spatial canvas. AI drafts look different until a person accepts them. Maps are stored in your browser and export to Markdown or JSON.
- **A guided first run (Chitanion):** on a sample map, three structural moves (park a tangent, surface a tension, lock a decision) are offered one at a time. Each is previewed on hover, applied only when you click, and undone in one step.
- **Tested invariants:** AI never overwrites human-written, accepted or pinned nodes, and never re-proposes something you dismissed.
- **Bounded latency and visible failures:** every model call has a deadline and a fallback, and failures produce structured logs. Before this change, the worst requests took about 240 s ([ADR-0001](../decisions/0001-bounded-gemini-latency.md)).
- **An eval harness:** 8 black-box cases that measure invariant violations, tension and question recall, summary coverage and latency. The latest production run: 0 violations, 100% on recall and coverage, p50 about 4.6 s ([`../../evals/reports/`](../../evals/reports/)).
- **A CI gate:** every pull request is type-checked, tested and built.
- **Written decisions:** [ADRs](../decisions/), release runbooks ([`../runbooks/`](../runbooks/)) and a [changelog](../../CHANGELOG.md).

Most of this was built by AI agents directed and reviewed by the founder. That is how we work, not a shortcut (see "How contribution and attribution work" below).

## What remains open

- Maps are single-user and stored in one browser. Nothing is shared or synced yet.
- The eval suite is small (8 cases) and does not cover many real conversation patterns.
- The production server may still compile TypeScript at start-up (the compiled bundle is not yet verified on the release path), and the main JavaScript bundle is about 530 kB with no code-splitting.
- Some naming in code differs from the documentation (provenance labels, environment variable prefix).
- Accessibility, keyboard flow and first-run experience on the canvas have not been reviewed.
- Releases go through Google AI Studio, not CI ([runbook](../runbooks/release-ai-studio.md)). Owning the production environment is deferred.
- Chitváài Graph and Studio are ideas to explore, not designs.

## Who we're looking for

We are prioritising:

- **Product and full-stack engineers** (TypeScript, React, Node) who care about how the product feels as much as how it works.
- **AI-native engineers and agentic-systems builders**: evals, structured output, agent workflows, MCP and APIs.
- **Product designers and creative technologists**: spatial interfaces, calm interaction design, accessibility.

We also welcome researchers and domain experts (facilitation, sense-making, knowledge work), technical writers, and independent reviewers.

**What we look at.** Not how well you know AI tools. We look for:

| Quality | What it looks like in practice |
|---|---|
| Independent thinking | You question the framing, including ours, and propose something better with reasons |
| Fundamentals | Solid engineering or craft basics: correctness, clarity, tests, accessibility |
| Product judgment | You ask "who is this for and does it help them?" before "how do I build it?" |
| Ownership | You finish what you start, or say clearly when you can't |
| Learning velocity | You get up to speed on unfamiliar code or concepts quickly, and show how you did it |
| Collaboration | You give and take review well and leave the work easier for the next person |

## First work-package areas

The first areas are already split into bounded GitHub issues with acceptance criteria: see the [open work packages](https://github.com/chitva-ai/chitva-ai/issues?q=is%3Aopen+label%3Aopportunity) and the [good first issues](https://github.com/chitva-ai/chitva-ai/issues?q=is%3Aopen+label%3A%22good+first+issue%22). For an area without an issue yet, open one and say what you would like to take on.

1. **AI-native engineering harness and evaluation.** Grow the eval from 8 cases to at least 20, built from realistic conversation patterns. Make eval comparisons easy to read across runs.
2. **MCP and API integrations** *(Exploring)*. Propose how a map could be read from, or fed into, other tools. Start with a short design note, not code.
3. **Product experience and UX.** Accessibility and keyboard review of the canvas, the first-run experience, and aligning design tokens with the design system.
4. **Architecture, testing and developer experience.** Code-splitting, the compiled server path, aligning naming between code and documentation, and making local setup reliable.
5. **Technical knowledge and documentation.** Architecture overview, how synthesis works end to end, and onboarding notes written by someone new to the code. That last one is the most valuable kind.

## How contribution and attribution work

This project is the first opportunity in the OCCE experiment, so it applies RFC-0001's proposals at a small scale: contributions are recorded with evidence (section 8), AI-assisted work stays with an accountable human (section 9), and returns start with the non-monetary forms the RFC proposes first, such as evidence-based reputation and reusable assets. Contribution records do not automatically create financial entitlements (section 6).

- **GitHub is the evidence.** Issues, pull requests, reviews and commit history show who did what. We don't use points, tokens or contribution scores.
- **Sign off your commits (DCO).** Use `git commit -s`. This certifies you have the right to submit the work under the project licence ([Developer Certificate of Origin](https://developercertificate.org/)). There is no CLA.
- **Licences.** Code is Apache-2.0. Documentation is CC-BY-4.0. You keep the copyright in your contribution and license it to everyone under those terms.
- **Contribution Record.** When a contribution is accepted, we write a short record of it: who contributed, what kind of contribution it was, a description, the evidence (links), the work package it belonged to, the agreed return (see below), its status and the outcome. You review and confirm your record before it is final.
- **AI-assisted work belongs to the accountable human.** Use whatever tools help you. You are responsible for what you submit: you need to understand it, have reviewed it, and be able to defend it. Record meaningful AI involvement, for example with a commit trailer naming the tool, as this project's own commits do. Agents never hold contributions in their own right.
- **Review and decisions.** The founder reviews and merges, and makes consequential calls: releases, licensing, direction. Disagreement with reasons is welcome. Decisions and their reasons are written down.

## What you gain, and what is not offered

**What you can expect:**

- Meaningful work on a live product, with clear scope and real review.
- Public credit for your contribution in the repository and in project updates, if you want it.
- Verifiable evidence of your capability: merged work, written decisions, eval results.
- Learning by working alongside an AI-first, evidence-driven engineering process.
- Reusable assets: everything you build is open source, and you can reuse it under its licence.
- Relationships with the other people building this.

**What is explicitly not offered:** equity, revenue share, ownership, payment, or promises of future employment. Contributing does not create any of these. If something like that is ever proposed, it will be a separate, explicit, written agreement, not an implied expectation.

## How to start

1. Read [`../STRATEGY.md`](../STRATEGY.md) (about 10 minutes) and try [app.chitvaai.com](https://app.chitvaai.com).
2. Run it locally (Node 22 or later):
   ```sh
   npm run setup        # installs dependencies and checks your environment
   npm run dev          # http://localhost:3000; /api/health for liveness
   npm run check        # the CI gate, with an Evidence block for your PR
   ```
   Without a Gemini API key the canvas works but synthesis returns 503. To try synthesis, use your own key from Google AI Studio in a `GEMINI_API_KEY` environment variable. Never commit a key. To compare quality, run `EVAL_BASE_URL=http://localhost:3000 npm run eval`.
3. Read the contribution guide ([`CONTRIBUTING.md`](../../CONTRIBUTING.md)), then find an issue or comment on one of the areas above. Say what you would like to take on and how you would approach it.
4. Introduce yourself and ask questions in [GitHub Discussions](https://github.com/chitva-ai/chitva-ai/discussions). [How we collaborate](COLLABORATION.md) explains where ideas, decisions and knowledge go. We also have a Slack workspace for quick chat (ask for an invite in your introduction), but decisions and answers that matter are always recorded on GitHub.

The same path, step by step, is on the website: [chitvaai.com/contribute](https://chitvaai.com/contribute).

For anything private, write to community@chitvaai.com.
