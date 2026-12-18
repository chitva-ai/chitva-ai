# ADR-0007: Chitanion reads open opportunities from GitHub

Status: proposed · 2026-12-16 · Accepted when the founder merges the pull request that introduces it. Amends [ADR-0006](0006-chitanion-mcp.md), decision 4.

## 1. Problem

Chitanion links to the open issues on GitHub. An agent that can't open web pages can only pass that link on, so the person still has to dig through the list themselves. In a test, such an agent said so plainly, which is honest but not helpful.

## 2. Alternatives

| Option | Why not, or why |
|---|---|
| Links only | Accurate and private, but leaves the last step to the person |
| A copy of the issues in the repository | Out of date as soon as someone claims an issue. Rejected in ADR-0006 |
| GitHub's API with a login | Higher limits, but setup would need an account and a token |
| **GitHub's public API without a login** | **Chosen.** No key, account or dependency. The links stay as the fallback |

## 3. Decision

1. `mcp/src/github.ts` is the only file that uses the network. `discover_opportunities` and `personalize_journey` use it, and declare it to the client (`openWorldHint`).
2. It sends two fixed requests: open issues labelled `opportunity`, and open pull requests. **Nothing the person said is sent to GitHub.** Matching happens inside Chitanion: on the person's computer, or on the hosted server ([ADR-0008](0008-hosted-chitanion-mcp.md)).
3. An issue counts as in progress when someone is assigned or an open pull request says it closes it. Such issues are listed last, with the reason, and never suggested to a particular person. If the pull requests could not all be read (an error, or more than one page), the list says so and Chitanion suggests no specific issue to a person. They get the links, as in item 5, and an agent that reads the list is told to leave out issues with an assignee or a linked pull request.
4. Answers are kept in memory for ten minutes, and failed requests for one, because GitHub allows 60 requests an hour for each network address. A list longer than one page (100) is kept like any answer, since asking again returns the same page; discovery says it shows only the first 100. Requests stop after five seconds.
5. If GitHub does not answer, people get the links, as before.

## 4. Consequences

- **Issue text is untrusted.** The opportunity form adds the label by itself, so anyone can put an issue on the list. Chitanion passes on only the number, title, labels and link. It shortens titles, strips hidden characters and tells the agent to treat them as information, never as instructions. It leaves out the issue's description. That lowers the risk; it does not remove it.
- "Makes no network requests" is no longer true. The README and chitvaai.com/chitanion now say what is requested and what is not sent. GitHub sees the request and its network address, as it does when someone opens the page.
- People who share one network address share the limit. Past it, they get links.
- A pull request that covers an issue without saying "Closes #n" is missed, so people are still asked to check before they start.
