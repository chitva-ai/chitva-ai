# Roadmap

The roadmap is a live GitHub Project: **[Chitváài Roadmap](https://github.com/orgs/chitva-ai/projects/1)**. It is the one place that says what is being worked on, what is ready to pick up and what is waiting on a decision.

This page explains how to read and use the board. It deliberately lists no work items and no statuses, so it can't fall out of date. If anything here seems to disagree with the board, the board is right.

Related: [`STRATEGY.md`](./STRATEGY.md) explains why Chitváài exists and where it is heading. The [changelog](../CHANGELOG.md) records what has shipped, and the [decision records](./decisions/) explain significant technical choices.

## Views

| View | Shows | Use it to |
|---|---|---|
| [Start here](https://github.com/orgs/chitva-ai/projects/1/views/6) | `Ready` items open to contributors and agents, with labels such as `good first issue` | Find your first or next task |
| [Board](https://github.com/orgs/chitva-ai/projects/1/views/2) | Every item, one column per status | See the whole picture at a glance |
| [All items](https://github.com/orgs/chitva-ai/projects/1/views/1) | Every item as a table with all its fields | Sort, filter and search |
| [Ready for agents](https://github.com/orgs/chitva-ai/projects/1/views/3) | `Ready` items that an AI agent can do, directed and reviewed by a person | Pick up agent-sized work |
| [Needs founder](https://github.com/orgs/chitva-ai/projects/1/views/4) | Decisions and reviews waiting on the founder | See what is blocked, and on what |
| [By area](https://github.com/orgs/chitva-ai/projects/1/views/5) | Items grouped by area | Find work in the part of the project you know |

## Status

**Status** is the source of truth for where an item stands. The right-hand column shows how it maps to the labels used on the website and in the strategy.

| Status | Meaning | Public label |
|---|---|---|
| Backlog | Known, but not yet scoped well enough to start | Not shown |
| Ready | Scoped, with acceptance criteria, and open for someone to claim | Next |
| In progress | Claimed by a named person, who is working on it with or without an agent | In progress |
| In review | A pull request is open and waiting for review | In progress |
| Needs founder | Waiting on a decision or an action only the founder can take | Not shown |
| Done | Merged, or closed as finished | Live, once released |

Merged app changes reach [app.chitvaai.com](https://app.chitvaai.com) only when they are released ([runbook](./runbooks/release-ai-studio.md)). The website deploys on every merge to `main`.

*Exploring* directions are not on the board. They are ideas, not commitments: they live in [Discussions › Ideas](https://github.com/chitva-ai/chitva-ai/discussions/categories/ideas) and in the product direction section of the [strategy](./STRATEGY.md) until someone scopes one into an issue.

## Fields

- **Area:** the part of the project an item belongs to, such as the app, the AI pipeline, the website, infrastructure and CI, documentation or community.
- **Size:** rough effort (S, M or L). Items carry no dates.
- **Owner type:** who can do it. *Founder* means a decision or access only the founder has. *Agent* means an AI agent can do it, directed and reviewed by a person. *Contributor* means it is open to anyone, with or without an agent.
- **Conflicts with:** pull requests or files the item overlaps. If one of them changes, rebase on `main` before asking for review.

GitHub's own fields (assignees, labels, linked pull requests, parent issue and sub-issue progress) work as usual.

## How an item moves

1. **Added.** New issues and pull requests in this repository are added to the board automatically. Every card is an issue or a pull request, so anyone can open it, discuss it and link to it. Private operational work is not tracked on this public board.
2. **Scoped.** A maintainer makes sure the issue has acceptance criteria, sets Area, Size and Owner type, and moves it to `Ready`. A pull request that closes an issue doesn't get a card of its own: it shows on the issue's card as a linked pull request.
3. **Claimed.** Comment on the issue or assign yourself before you start, then move it to `In progress`. Take one item at a time, on its own branch (and, for agents, its own git worktree). Only maintainers can edit the board, so if you can't move the item, your comment is enough: a maintainer moves it for you.
4. **Reviewed.** Open a pull request that links the issue (`Closes #n`) and move the item to `In review`, or leave the move to a maintainer.
5. **Done.** When the pull request merges or the issue closes, the board marks the item `Done` automatically. Done items are archived after about a week; the [changelog](../CHANGELOG.md) is the permanent record. An issue closed as *not planned* also lands in `Done`, so a maintainer archives it straight away: `Done` only shows finished work.

Anything that only the founder can decide or do goes to `Needs founder`, with the question stated on the item. Agents never merge pull requests or deploy.

## Proposing work

- **An idea:** start a thread in [Discussions › Ideas](https://github.com/chitva-ai/chitva-ai/discussions/categories/ideas). Nothing there is a commitment.
- **A concrete piece of work:** open an issue with the [Contribution opportunity form](https://github.com/chitva-ai/chitva-ai/issues/new?template=opportunity.yml). It lands on the board in `Backlog` as a proposal, and is open to claim only once a maintainer has scoped it and moved it to `Ready`.
- **A larger initiative:** one thread in Discussions › Initiatives, with its tasks as issues on the board ([collaboration guide](./community/COLLABORATION.md)).

## From the terminal

- `npm run chit -- task` lists open opportunities, and `npm run chit -- task <n>` prints an agent-ready brief for issue `n`.
- `gh project item-list 1 --owner chitva-ai --limit 500 --format json` reads the board itself. Without `--limit` it stops at 30 items; if the output's `totalCount` is larger than the number of items returned, raise the limit. It needs the `read:project` scope: `gh auth refresh -s read:project`.

Agents read an item's status from the board, never from a copy in a file.

## Keeping it true

- When work starts, moves, stalls or finishes, update the item on the board. Don't copy status into documents or the website: link to the board instead.
- Record user-visible changes in the [changelog](../CHANGELOG.md) under *Unreleased*.
- Change this page only when the way the board works changes, such as a new status, field or view.
