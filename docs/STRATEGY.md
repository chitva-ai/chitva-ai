# Chitváài Strategy

The canonical strategic foundation for Chitváài (Chitva AI): why it exists, what it is, where it is going and how we build it.

- **Status:** current · **Last reviewed:** 2 December 2026 · **Owner:** the founder
- **Scope:** public. Execution status lives in [`STATUS.md`](./STATUS.md); engineering decisions live in [`decisions/`](./decisions/).
- **Labels used here:** **Live** = running in production today, with evidence · **In progress** = being built now · **Exploring** = direction we intend to test, not a commitment.

---

## 1. Vision

**Amplify human intelligence to elevate life experiences.**

## 2. Mission

Build intelligent products, tools and open ecosystems that help people think, learn, create and collaborate, turning human potential into meaningful experiences and lasting value.

**Mission of the first product, Chitváài Map:** turn live, unstructured conversation into an evolving visual map of ideas, decisions, tensions and open questions, without interrupting the conversation.

## 3. Positioning

> For thinkers, builders and teams working through complex problems, **Chitváài** is an AI-native thinking environment that turns live conversation into structured clarity. Unlike transcription or auto-summary tools that replace human effort, Chitvá AI works as a quiet partner. It makes shared understanding visible, and people stay in control of it.

### What Chitváài is

- A **thinking environment**. AI proposes structure; people accept, edit, pin or dismiss it.
- **Human-owned by design.** AI never overwrites a node a person has written, accepted or pinned, and it does not re-propose ideas a person has dismissed. These rules are enforced in code and covered by tests.
- **Open source and built in public**, with AI agents doing much of the execution and people making the decisions.
- **Early.** One product (Map) is live. Everything beyond it is labelled as *In progress* or *Exploring*.

### What Chitváài is not

- Not a transcription service or an after-the-meeting summary generator.
- Not an autonomous agent that decides for you.
- Not yet a multi-user or team product. Today a map lives in one browser.
- Not a marketplace, token or points scheme, and not an offer of equity, revenue share or employment for contributing (see §8).

### The name

*Chitva* (Sanskrit) is gathering and expanding awareness, with *-ai* meaning "for". *Ài* (爱) is Mandarin for love and care. *AI* is artificial intelligence. Together: *for the amplifying human consciousness*. The rising and falling accents (*áà*) stand for elevation and balance.

## 4. Founding principles

These eight principles govern how we decide and how we work.

1. **Purpose before activity.** Every piece of work should trace back to the vision or to a stated objective.
2. **Human intelligence first.** Technology and AI amplify human potential; they do not replace human judgment or authorship.
3. **Open collaboration.** Code, decisions and progress are visible by default, so others can understand, challenge and build on them.
4. **Ownership and accountability.** Every outcome has a named, accountable human. This includes work done with AI agents.
5. **Evidence over claims.** We say something works only when we can show it: a test, an eval report, a log, a live URL.
6. **Continuous learning.** We record what we tried, what failed and why, so the next person starts further ahead.
7. **Compound value.** We prefer work that leaves reusable assets behind: tests, evals, runbooks, decisions, documentation.
8. **Intentional execution.** Small, bounded, reversible steps, finished properly, ahead of large plans.

### Product principles

Every product and interface decision is also checked against these four:

- **Amplification over automation.** AI sharpens reasoning; people keep the final word.
- **Clarity without friction.** Calm, spatial and fast. The interface should never pull attention from the conversation.
- **Living structure.** Ideas, decisions and open questions change as the conversation does.
- **Human-centred care (*Ài*).** Protect attention, respect flow, design for real human outcomes.

## 5. Product direction

| Stage | Product | State | What it means today |
|---|---|---|---|
| 1 | **Chitváài Map** | **Live** at [app.chitvaai.com](https://app.chitvaai.com) | Live conversation mapping for one person in one browser |
| 2 | **Chitváài Graph** | **Exploring** | Knowledge connected across sessions, for a person and then a team |
| 3 | **Chitváài Studio** | **Exploring** | A deeper workspace for systems thinking and working through complex problems |

### Chitváài Map

**Live** (verified 2 December 2026, see [`STATUS.md`](./STATUS.md)):

- Typed turns, or spoken turns through the browser's speech recognition where supported, are mapped onto a spatial canvas by Gemini as typed graph changes.
- Node kinds (concept, decision, insight, evidence, action and others) and relations (for example *supports* and *contradicts*) surface tensions and open questions.
- Provenance is visible. AI drafts look different until a person accepts or edits them. Human-owned nodes are protected from AI changes.
- Maps persist locally in the browser and export to Markdown or JSON.
- Reliability: every Gemini call has a deadline with a fallback model ([ADR-0001](./decisions/0001-bounded-gemini-latency.md)), and failures are logged as structured JSON.
- Quality is measured. A black-box eval (8 cases) runs against production. The latest run (revision `chitva-ai-00005-6h9`): 100% success, 0 invariant violations, tension, question and summary coverage at 100%, p50 latency about 4.6 s. See [`evals/reports/`](../evals/reports/).

**In progress:**

- Website v1 at chitvaai.com.
- Opening the repository: licence, contribution guide, issue templates, first work packages.
- Engineering backlog from [`STATUS.md`](./STATUS.md): a compiled server bundle in production, code-splitting the main bundle, aligning design tokens with the design system.

**Exploring:**

- Sessions shared between several people.
- Inputs beyond live speech, such as documents and existing notes.
- A production environment we own, with CI-driven releases ([ADR-0002](./decisions/0002-own-the-gcp-project.md) is deferred, not rejected).

## 6. How we build

**AI-first, human-led, open by design.**

- **AI agents do much of the execution:** research, implementation, testing, documentation. People provide intent, judgment, review, domain knowledge and independent validation. We did not wait for a team to start; agents built the first foundation so contributors can join something real.
- **Humans are accountable for agent work.** An agent cannot own a contribution. Its output is attributed to the person who directed and reviewed it, and the tool's role is recorded (for example, a commit trailer naming the agent).
- **The founder holds strategic direction** and makes consequential decisions: merges to production, releases, licensing, spending.
- **Evidence over claims, in practice:**
  - Status uses explicit labels: verified, implemented-unverified, partial, planned, blocked.
  - Evals run before and after prompt or model changes. A change ships only with 0 invariant violations and no metric regression.
  - Significant decisions are written as ADRs covering problem, alternatives, trade-offs, failure modes and success measures.
  - Lessons, including failed approaches, go into the [learning log](./LEARNING-LOG.md).
  - Every pull request passes the same gate: type-check, tests, build.
- **Releases.** Production currently ships through Google AI Studio using a checklist ([`runbooks/release-ai-studio.md`](./runbooks/release-ai-studio.md)). Git stays the source of truth.
- **Two outcomes from every iteration:** a better product, and a better system for building it (tests, evals, runbooks, agent workflows).

## 7. Objectives and key results: December 2026

Baselines are the verified state on 2 December 2026. We review these at the Friday demo on 4 December and again at the end of December. Headcount matters less than the quality of the outcomes.

### O1. Make Chitváài Map dependable and measurably useful in live conversation

| Key result | Baseline (2 Dec) | Target (31 Dec) |
|---|---|---|
| Releases shipped with 0 invariant violations and no metric regression on the eval | 2 of 2 releases measured (`00002-wrh`, `00005-6h9`) | 100% of releases |
| Eval suite size, including cases that cover real failure modes | 8 cases | ≥ 20 cases |
| `/api/synthesize` p99 latency measured from logs and below 35 s ([ADR-0001](./decisions/0001-bounded-gemini-latency.md)) | p50 ≈ 4.6 s from eval; p99 not yet measured | p99 measured and < 35 s |
| Git matches production: changes made only in AI Studio are synced back after every release | One drift found on 2 Dec (banner and URL change), synced back to git the same day | No unsynced drift after any release |

### O2. Activate a small founding community through real, accepted work

| Key result | Baseline (2 Dec) | Target (31 Dec) |
|---|---|---|
| Contributors beyond the founder with at least one accepted contribution (merged PR, accepted review or accepted document) | 0 | 3–5 |
| Bounded work packages published as GitHub issues with acceptance criteria | 0 | ≥ 5 |
| Accepted contributions with a Contribution Record the contributor has confirmed | n/a | 100% |
| Contributors who take on a second work package | 0 | ≥ 1 |

### O3. Make the foundation open, understandable and safe to contribute to

| Key result | Baseline (2 Dec) | Target (31 Dec) |
|---|---|---|
| Public repository with licences (Apache-2.0 for code, CC-BY-4.0 for documentation), DCO sign-off, contribution guide and issue templates | Private; decisions made | Done by 4 Dec |
| Website v1 live at chitvaai.com, clearly separating Live, In progress and Exploring | In progress | Live |
| A new contributor can run Map locally from the docs | Not measured | ≤ 30 minutes, confirmed by the first 3 contributors |
| Merged pull requests that passed the CI gate | CI gate in place | 100% |

What we deliberately do not measure: registrations, stars, commit counts, impressions.

## 8. Open collaboration experiment

Chitváài is also the first real test of a broader idea: that people will invest their skills in a meaningful opportunity when the work, the attribution and the returns are all stated openly.

How it works in this project:

- **Work is organised as bounded opportunities** (work packages) with a clear purpose and acceptance criteria.
- **Contributions are recorded, not scored.** We do not use points, tokens or a single contribution score. Each accepted contribution gets a short **Contribution Record**: who contributed, what was contributed, the evidence (pull request, review, document), the agreed return and the outcome. GitHub history is the main evidence.
- **AI-assisted work is credited to the accountable human,** with the tool's role noted.
- **Returns are learning, recognition, reputation and reusable assets.** In practice that means meaningful work, public credit for what you did, verifiable evidence of your capability, and open-source assets you can reuse under their licences.
- **Explicitly not offered:** equity, revenue share, ownership or promises of employment. Any future arrangement of that kind would need a separate, explicit, written agreement. Contributing does not imply one.

Contributor details: [`community/BUILD-WITH-US.md`](./community/BUILD-WITH-US.md).

---

## Appendix: sources and reconciliation

This document was reconciled from the founder's internal foundation notes (brand, naming, product context, the sprint's knowledge-transfer record) and from the verified repository state ([`STATUS.md`](./STATUS.md), [`decisions/`](./decisions/), [`LEARNING-LOG.md`](./LEARNING-LOG.md), [`evals/reports/`](../evals/reports/)). Where sources disagreed, the more recent or more explicit source won:

| Topic | Conflict | Resolution |
|---|---|---|
| Mission | The brand notes state a product-level mission (map live dialogue); the sprint record (1 Dec) states a broader working mission | Broader mission as the mission (§2); the product mission sits under it as Map's mission |
| Principles | Four brand values versus eight founding principles from the sprint | The eight govern how we work (§4); the four are kept as product principles |
| Licence | Earlier notes carried an MIT badge | Founder decision, 2 Dec: Apache-2.0 for code, CC-BY-4.0 for documentation, DCO, no CLA |
| Architecture | Earlier notes describe a pnpm monorepo (Next.js, `apps/` and `packages/`); the repository is a single Vite, React and Express app | This document describes what exists. A monorepo is a possible direction, not a commitment |
| Meaning of *ài* | "Care" in the brand notes; "love" in the later brand narrative (2 Dec) | "Love and care", following the later narrative (§3) |
| Community chat | A Zulip organisation was created earlier | Slack, per the 2 Dec community decision |
| Website | Naming notes list chitvaai.com as live from 30 Nov; on 2 Dec the apex domain did not resolve | Marked **In progress** |
| ADR-0001 | The ADR header says "not yet deployed"; STATUS records deployment in revision `00002-wrh` | STATUS, the later record, wins |
| AI Studio chat failure | STATUS on `main` says the root cause is unconfirmed; PR #6 records a controlled reproduction (SVG attachment) | Treated as confirmed. PR #6 is open and not yet merged |
