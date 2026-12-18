# ADR-0008: A hosted Chitanion MCP at mcp.chitvaai.com

Status: proposed · 2026-12-17 · Accepted when the founder merges the pull request that introduces it. Extends [ADR-0006](0006-chitanion-mcp.md) and [ADR-0007](0007-read-opportunities-from-github.md).

## 1. Problem

Connecting Chitanion today takes Node.js, git, four commands and, for Claude Desktop, editing a JSON file. Designers, writers and researchers, the people the guide most wants to reach, often stop there. Claude on the web and on phones, and ChatGPT, can only use remote servers, so they cannot use Chitanion at all.

## 2. Alternatives

| Option | Why not, or why |
|---|---|
| Local only | Keeps the setup above, and leaves out web and phone apps |
| An npm package (`npx`) | Still needs Node.js, and still local only |
| A Cloudflare Worker | Free, but a Worker has no file system, so the documents would have to be bundled differently; a new account and new deploy credentials |
| Cloud Run behind `chitvaai.com/mcp` (Firebase Hosting rewrite) | A nicer address, but the website's deploy would depend on the service and its deployer would need more permissions. Possible later |
| **Cloud Run at `mcp.chitvaai.com`** | **Chosen.** The same domain-mapping pattern as `app.chitvaai.com`, and the website's deploy is untouched |

## 3. Decision

1. **One definition, two transports.** `mcp/src/http.ts` serves the same server as stdio over Streamable HTTP, through the SDK's `createMcpHandler`. It serves protocol revision 2026-07-28 and falls back to the 2025 revisions, so current and older clients both work (tested with both).
2. **Stateless.** Each request gets a fresh server, so nothing a person says outlives the request that carried it. No sessions, no sticky routing, no database.
3. **Public, read-only, no sign-in.** It exposes only what is already public: the documents and the open issues. There is nothing to authorise.
4. **What is logged.** Errors, as metadata only. Cloud Run's request log records each request's time, path, status, network address and user agent, as any website's host does; it never records the body, which is where a person's words are.
5. **Limits.** A body over 64 KB is refused unread. One network address gets 120 requests a minute. The service scales to one instance at most. That is a scaling limit, not a hard cap: Cloud Run can briefly exceed it, for example during a surge. It keeps the cost of abuse low, and the budget alert is the backstop.
6. **GitHub.** Requests share one ten-minute cache. Cloud Run's outgoing addresses are shared with other customers, who may use up GitHub's 60 requests an hour, so the server may use a GitHub token with no scopes (5,000 an hour). The token stays on the server and is sent only to GitHub. Without it, or when GitHub refuses, people get links, as before.
7. **Discovery.** A Server Card at `/mcp/server-card` and an AI Catalog at `/.well-known/ai-catalog.json`, following the [Server Cards extension](https://modelcontextprotocol.io/seps/2127-mcp-server-cards) (SEP-2127). It is an optional extension whose discovery rules are still a draft, so nothing depends on it.
8. **Its own documents.** The image holds a copy of the documents from the commit it was built from (`npm run stage`), so the hosted server answers from the same text as a local one at that commit.
9. **Local stays.** Running on your own computer remains supported, for people who want nothing to leave it and for working on Chitanion itself.

An earlier draft plan proposed serving a card at `/.well-known/mcp/server-card.json` with `protocolVersion`, `capabilities` and `transport` fields. The extension recommends against that path, and its schema has none of those fields; the plan also described the server as the map app. It was not followed.

## 4. Consequences

- **The privacy statement changes for the hosted server.** People's words reach a server we run. The website, the README and the tool's own privacy line now say so, and say what is and isn't kept.
- **Someone must deploy it.** It does not deploy on merge yet; the [runbook](../runbooks/chitanion-remote.md) has the commands. Until it is redeployed, a change to the documents reaches local users first. Deploying from CI needs its own decision, because it gives the deploy identity more permissions.
- **It costs money only past the free tier.** The project needs billing turned on for Cloud Run. Expected traffic fits Cloud Run's free tier; the one-instance limit keeps the cost of a surge low, and a budget alert, which should be set, catches the rest.
- **The root domain does not advertise it yet.** A catalog at `chitvaai.com/.well-known/ai-catalog.json` would need a change to the website's deploy (Firebase Hosting skips dot-folders). Clients don't rely on it yet.
- **Issue titles remain untrusted** ([ADR-0007](0007-read-opportunities-from-github.md)), now reaching more people.
