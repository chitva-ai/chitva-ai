# How we collaborate

Chitváài exists to **amplify human intelligence to elevate life experiences.** This page explains where conversations, ideas, decisions and knowledge live, so you can take part without needing anyone to walk you through it. It takes about five minutes to read.

*Owner: the founder. Last reviewed: 7 December 2026. To change how we work, propose it in [Governance](https://github.com/chitva-ai/chitva-ai/discussions/categories/governance) (see SOP 10).*

## The one rule

**GitHub is the record. Slack is for quick communication.**

- [GitHub Discussions](https://github.com/chitva-ai/chitva-ai/discussions), issues, pull requests and decision records are public, searchable and permanent. Anything someone might need next week goes there.
- Slack is for quick questions, "anyone around?", pairing and huddles. We use the free plan, which hides messages after 90 days, so treat Slack as temporary.
- **When a Slack conversation produces an answer, a decision or a task, the person who started it posts the outcome on GitHub and links it back in the thread.** If it isn't on GitHub, it didn't happen.

## Where things go

| You want to… | Go to | Notes |
|---|---|---|
| Say hello | Discussions › **Introductions** | Use the form: who you are, what you'd like to work on, and your public LinkedIn profile (or, if you can't use LinkedIn, another public profile and why) |
| Ask a question, or find help or a collaborator | Discussions › **Q&A** | Mark the reply that answered you |
| Explore a problem or a possibility | Discussions › **Ideas** | Half-formed ideas are welcome; nothing here is a commitment |
| Propose work that's ready to build | An issue, using the **Contribution opportunity** form | Link the idea it came from |
| Coordinate an active initiative | Discussions › **Initiatives**: one thread per initiative | Tasks go on the [roadmap board](https://github.com/orgs/chitva-ai/projects/1) |
| Share an insight, research or a resource | Discussions › **Knowledge** | Lasting knowledge moves into `docs/` (SOP 7) |
| Show finished work or progress | Discussions › **Show and tell** | Credit everyone involved |
| Discuss vision, principles or how we work, including the [Manifesto](../MANIFESTO.md) and [RFCs](../rfcs/README.md) | Discussions › **Governance** | The founder decides consequential questions |
| Get a quick, open vote on a choice | Discussions › **Polls** | For low-stakes, reversible choices (SOP 5) |
| Record why a technical choice was made | A decision record in [`docs/decisions/`](../decisions/) | Problem, alternatives, trade-offs, consequences |
| Get news | Discussions › **Announcements** (maintainers post) | Mirrored in Slack `#all-chitváài` |
| Ask something quick, pair up, start a huddle | Slack `#general` | Move the outcome to GitHub |
| Ask something private, or a doubt you'd rather not post | community@chitvaai.com | Email directly; other questions go to Q&A |
| Ask for a pull-request review | Slack `#pr-review`, with the PR link | The review itself happens on GitHub |
| Report a vulnerability | [Private advisory](https://github.com/chitva-ai/chitva-ai/security/advisories/new) | Never in public ([SECURITY.md](../../SECURITY.md)) |

**Slack channels.** We keep four and add no more until real use needs them:

| Channel | Purpose |
|---|---|
| `#all-chitváài` | Announcements and pointers to new Discussions. Low traffic; reply in threads |
| `#general` | Quick questions, coordination, finding people. Use threads |
| `#pr-review` | Review requests for open pull requests, with the link (engineering) |
| `#social` | Off-topic and fun |

A new channel (for example `#init-<name>`) is opened only when an initiative has at least 3 people working on it and needs real-time coordination. Close it when the initiative ends. To join the Slack workspace, ask in the Introductions category or write to community@chitvaai.com.

## From idea to outcome

Where a piece of work lives tells you its stage, so no extra status labels are needed. These six stages are this project's version of the contribution lifecycle proposed in [RFC-0001](../rfcs/0001-open-collaboration-community-exchange.md#7-contribution-lifecycle) (Discover → Propose → Match → Agree → Contribute → Verify → Attribute → Recognise → Compound):

1. **Explore:** an *Ideas* discussion. What problem it addresses, who it helps, which objective or principle it serves.
2. **Propose:** a *Contribution opportunity* issue with scope, acceptance criteria and a link to the idea.
3. **Decide:** a maintainer either moves the issue to **Ready** on the board or declines it with a reason in the issue. Consequential calls (direction, releases, licensing, spending) are the founder's.
4. **Execute:** one named owner is assigned, the card moves to **In progress**, and a pull request closes the issue.
5. **Share:** a *Show and tell* post and a changelog entry.
6. **Learn:** anything reusable goes into docs, a decision record or a runbook.

## Ten working agreements (SOPs)

1. **Joining.** Read this page and [Build with us](BUILD-WITH-US.md), then post in *Introductions*, including your public LinkedIn profile. If you can't use LinkedIn, link another public profile, such as a personal site or GitHub, and say why. A maintainer replies within 48 hours and suggests one Ready task to start with.
2. **Etiquette.** Default to asynchronous communication: write so the reader needs no meeting. Use one thread per topic and reply in threads. Link instead of repeating. Mention people only when you need them. Disagree with reasons. Follow the [Code of Conduct](../../CODE_OF_CONDUCT.md).
3. **Ideas and initiatives.** Start in *Ideas*. When there is a clear problem and someone willing to own it, open an opportunity issue. If it spans several issues or people, start an *Initiatives* thread using that form.
4. **Collaborating.** Before starting, search Discussions and issues so work isn't duplicated. Comment on an issue to claim it. To find someone, post in *Q&A* with the skills you need. Pair in Slack, and record the outcome on GitHub.
5. **Decisions and actions.** Write each decision where the discussion happened, as a comment that starts with **Decision:**, giving what was decided, why, and who decided. Technical decisions also get a decision record. Write each action as an issue or a board card with one owner, never as a chat message alone.
   For a quick choice between options, run a **Poll** with a closing date. Everyone can vote. The owner posts the result as a **Decision:** comment and links it where the work happens. Polls inform decisions; they don't replace ownership. Consequential calls (direction, releases, licensing, spending) stay with the founder, and a poll can inform them.
6. **Progress, blockers and outcomes.** Each active initiative gets a weekly comment in its thread with four headings: **Done / Next / Blocked / Decisions needed**. Raise a blocker as soon as you hit it, not at the weekly update. Status words mean what they say: verified, implemented but unverified, partial, planned, blocked.
7. **Knowledge.** Share early in *Knowledge*. When something is still useful a week later, move it into the place people will look: `docs/`, a runbook, a decision record, or the Troubleshooting table in [CONTRIBUTING](../../CONTRIBUTING.md). Answer repeated questions with a link.
8. **Recognition.** Credit people by name in *Show and tell*, in pull requests and in release notes. Every accepted contribution gets a Contribution Record ([Build with us](BUILD-WITH-US.md#how-contribution-and-attribution-work)). We don't use points or scores.
9. **Ownership and permissions.** Every initiative, issue and decision has one named, accountable human, including work done with AI. Maintainers merge, release and change settings. Everyone else proposes through pull requests and discussions. When you can't finish something, say so early and hand it back.
10. **Improving how we work.** Propose changes in *Governance*: the problem, the proposal and the trade-offs. When it is accepted, the founder or a maintainer updates this page in a pull request. We review the whole setup after the first five external contributions.

## Rhythm

- **Within 48 hours:** a first reply on every discussion, issue and pull request.
- **Monday:** triage. Answer everything open, keep the Ready queue full, update the board.
- **Wednesday:** open office hours. The link is posted in *Announcements*, and decisions made there are written back to GitHub.
- **Friday:** initiative updates (SOP 6), release notes and a contributor spotlight.

## Working with AI agents

Agents do much of the execution here. These conventions keep their work reviewable and their context intact:

- **Start from intent.** An agent works from an issue that says what to do, why, and how we'll know it's done, never from a chat message. Turn the Slack thread or discussion into an issue first.
- **One source of truth.** People and agents read the same canonical files: [`STRATEGY.md`](../STRATEGY.md) for why, [`AGENTS.md`](../../AGENTS.md) for how to work in the code, decision records, and this page. When the instructions are wrong, fix the file; don't work around it in a prompt.
- **Delegate bounded work.** The unit of delegation is one issue with acceptance criteria. `npm run chit -- task <n>` turns an issue into an agent brief.
- **Evidence, not claims.** Pull requests include the Evidence block from `npm run check` and say which tools were involved. Done means verified.
- **Humans review.** A person reviews every AI-produced change before it merges, and is accountable for it. Label AI-drafted posts, for example "Drafted with Claude, reviewed by me".
- **Preserve context.** At the end of a session, write the handoff (done, next, open questions) on the issue or pull request, not in chat. The next person or agent session starts there.
- **No bots in conversation.** Agents don't post to Slack or Discussions on their own; a human posts and owns it.
