# Chitanion MCP

**Explore Chitváài with your own AI agent.** Connect Chitanion to Claude Code, Claude Desktop or another [MCP](https://modelcontextprotocol.io) client. Your agent can then explain the mission, the [Manifesto](../docs/MANIFESTO.md) and the [OCCE proposal](../docs/rfcs/0001-open-collaboration-community-exchange.md), ask what you want to do, and suggest one next step that fits you.

Add the hosted address to your AI app, or run it on your computer. Either way it only reads, and needs no account or API key. (Chitanion is also the guide inside [Chitváài Map](https://app.chitvaai.com). This is the same idea, brought to your own agent.)

## Connect without installing

Add this address to your AI app as a remote MCP server. There is no key and no sign-in.

```text
https://mcp.chitvaai.com/mcp
```

**Claude** (web, desktop and mobile). In Settings, open **Connectors**, choose **Add custom connector** and paste the address. On the Free plan you can add one custom connector.

**Claude Code.** Run this once. Chitanion is then available in every project:

```bash
claude mcp add --transport http --scope user chitanion https://mcp.chitvaai.com/mcp
```

**ChatGPT.** In the sidebar, open **Plugins**, choose **Add** and add a custom MCP server. Fill in:

- **Name:** Chitanion
- **Description** (optional): Understand Chitváài and find a first contribution that fits you.
- **Connection:** Server URL, with the address above
- **Authentication:** No authentication

ChatGPT warns about every custom MCP server. Chitanion only reads, and asks for no sign-in. Tick **I understand and want to continue**, then choose **Create as a plugin**. If you don't see **Plugins**, your plan or app version doesn't offer custom MCP servers yet.

**Any other MCP client.** Add a remote (Streamable HTTP) server at the address. It needs no headers.

The server is stateless and read-only. Discovery: a [Server Card](https://modelcontextprotocol.io/seps/2127-mcp-server-cards) at `https://mcp.chitvaai.com/mcp/server-card`.

## Run it on your computer

Choose this to keep everything you say on your computer, or to work on Chitanion itself. You need [Node.js](https://nodejs.org) 22.18 or newer and git.

```bash
git clone https://github.com/chitva-ai/chitva-ai.git
cd chitva-ai/mcp
npm ci
npm run connect
```

`npm run connect` starts Chitanion, checks that it answers, and prints the configuration below with the right paths for your computer. It changes nothing.

**Claude Code.** From the `mcp` folder, run this once. Chitanion is then available in every project:

```bash
claude mcp add --scope user chitanion -- node "$(pwd)/bin/chitanion-mcp.mjs"
```

**Claude Desktop.** Open Settings > Developer > Edit Config and add the `chitanion` entry that `npm run connect` printed. Then quit the app completely and open it again.

```json
{
  "mcpServers": {
    "chitanion": {
      "command": "/full/path/to/node",
      "args": ["/full/path/to/chitva-ai/mcp/bin/chitanion-mcp.mjs"]
    }
  }
}
```

**Any other MCP client.** Add a local (stdio) server with the same command and argument. It needs no environment variables.

### Check the connection

- Claude Code: `claude mcp list` shows `chitanion` as connected. Inside a session, `/mcp` lists it.
- Claude Desktop: open the **+** menu in a chat, then **Connectors**.

### Start the conversation

In Claude Code, type `/` and choose the `start` prompt from `chitanion`. In any client, you can paste this:

> I am exploring Chitváài. First, help me understand its mission and the opportunity behind OCCE. Ask about my interests, skills and what I want to accomplish before recommending a personalised contribution journey. Keep the guidance concise, explain relevant context and help me identify one meaningful next action.

Answer as much or as little as you like. "I'd rather not say" works too.

## What your agent can use

| Tool | What it is for |
|---|---|
| `discover_chitvaai` | What Chitváài is, why it exists, what works today, how it is built |
| `explore_manifesto` | The eight values and ten principles, whole or one at a time |
| `explore_occe` | The proposal, and what is real today versus only proposed |
| `discover_opportunities` | The [open opportunities](https://github.com/chitva-ai/chitva-ai/issues?q=is%3Aopen+label%3Aopportunity) on GitHub now, closest to your skills first, and ways in without code |
| `get_contributor_guide` | First steps, setup commands, quality gate, terms |
| `personalize_journey` | One recommendation and one next action, from what you choose to share. Until you have said what you want, it returns the question to ask instead |

**Resources:** `chitvaai://mission`, `chitvaai://manifesto`, `chitvaai://occe/rfc-0001`, `chitvaai://contribution/principles`, `chitvaai://contribution/onboarding`, `chitvaai://opportunities`. **Prompt:** `start`.

## Privacy and permissions

- All tools are read-only. Chitanion cannot change files, post to GitHub or claim work for you.
- It saves nothing. What you share is used for that one answer.
- **Hosted:** your app sends what you share to Chitanion on chitvaai.com, which uses it for that answer and doesn't log it. Our host, Google Cloud, records each request's time, network address and app name, as for any website, never what you said. **On your computer:** nothing you say leaves it.
- It calls out for one thing: when you look for work, it asks GitHub for the public list of open issues and pull requests. Nothing you said is sent to GitHub; matching happens in Chitanion. If GitHub doesn't answer, you get links instead.
- Anyone can open an issue, so Chitanion passes on only titles, labels and links, and tells your agent to treat them as information, not instructions.
- Your AI client still sends your conversation, including Chitanion's answers, to its own model provider, under that provider's terms.
- Your client may ask before it uses a tool. Allowing Chitanion's tools lets them read the project's public documents and that public list, and nothing else.

## Troubleshooting

| Symptom | Fix |
|---|---|
| Claude can't add the hosted address | Paste the whole address, including `/mcp`. Check that `https://mcp.chitvaai.com/health` answers `ok`; if not, run Chitanion on your computer for now |
| Anything unclear (on your computer) | Run `npm run connect` in `mcp/`. It names the problem |
| "Dependencies are not installed" | `npm ci` in `mcp/` |
| "Node … is too old" | Install the latest LTS release of Node, then connect again. Versions 23.0 to 23.5 are too old as well |
| Works in a terminal, fails in Claude Desktop | Desktop apps may not find `node`. Use the full path that `npm run connect` prints |
| Claude Desktop doesn't list it | Check that the JSON is valid, quit the app completely and reopen it. Logs on macOS: `~/Library/Logs/Claude/mcp-server-chitanion.log` |
| "already exists" in Claude Code | `claude mcp remove chitanion --scope user`, then add it again |
| It stopped after you moved the folder | The configuration holds the old path. Run `npm run connect` and replace it |
| The answers look out of date | Hosted: they change when the maintainers redeploy, so say so in [Q&A](https://github.com/chitva-ai/chitva-ai/discussions/categories/q-a). On your computer: `git pull`, then `npm ci` in `mcp/`, and restart your client |

To disconnect: remove the connector in your app's settings, run `claude mcp remove chitanion --scope user`, or delete the `chitanion` entry from the Claude Desktop configuration. Still stuck? Ask in [Q&A](https://github.com/chitva-ai/chitva-ai/discussions/categories/q-a) with the output of `npm run connect`.

## Develop

```bash
npm run lint        # type-check
npm test            # unit tests, plus real client connections over stdio and HTTP
npm run demo        # the whole journey in your terminal, no AI needed
npm run serve       # the HTTP server on http://127.0.0.1:8787/mcp (CHITANION_URL=… npm run demo talks to it)
npx @modelcontextprotocol/inspector node bin/chitanion-mcp.mjs   # explore by hand
```

`npm run check` at the repository root runs the lint and tests when you change `mcp/` or a document it reads.

| File | Holds |
|---|---|
| `src/server.ts` | Tools, resources, the prompt and the instructions agents receive |
| `src/knowledge.ts` | Which section of which document answers each topic |
| `src/journey.ts` | Personalisation: what to ask, how work is matched, the next action |
| `src/http.ts` | The hosted server: the HTTP endpoint, Server Card, limits and CORS |
| `src/github.ts` | The open issues, read from GitHub. The only file that makes requests |
| `src/opportunities.ts` | Ways to take part, and the filtered links to open issues on GitHub |
| `bin/`, `scripts/` | Launchers for stdio and HTTP, `connect`, `demo`, `stage` |
| `Dockerfile` | The hosted server's image. Deploying it: [runbook](../docs/runbooks/chitanion-remote.md) |

**Changing what it says.** Text comes straight from `docs/` and `CONTRIBUTING.md`, so edit it there. If you rename a heading, a test tells you which topic to update. Opportunities need no update here: Chitanion reads the issues labelled `opportunity` from GitHub and never copies them. If you rename an issue label, update `LABEL_FOR` and `LABELS_IN` in `src/opportunities.ts`.

The hosted server answers from the documents it was deployed with, so a change to them reaches it at the next deploy.

Why it is built this way: [ADR-0006](../docs/decisions/0006-chitanion-mcp.md); for GitHub, [ADR-0007](../docs/decisions/0007-read-opportunities-from-github.md); for the hosted server, [ADR-0008](../docs/decisions/0008-hosted-chitanion-mcp.md).
