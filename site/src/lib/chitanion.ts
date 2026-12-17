/**
 * What people copy from /chitanion. The same text is in mcp/README.md and in
 * the server itself; tests/chitanion.test.mjs fails if any of them differ.
 */
/** The hosted server (mcp/src/http.ts REMOTE_URL). Works in web, desktop and phone apps; nothing to install. */
export const REMOTE_URL = 'https://mcp.chitvaai.com/mcp';

export const CLAUDE_CODE_REMOTE = `claude mcp add --transport http --scope user chitanion ${REMOTE_URL}`;

export const INSTALL = `git clone https://github.com/chitva-ai/chitva-ai.git
cd chitva-ai/mcp
npm ci
npm run connect`;

export const CLAUDE_CODE = 'claude mcp add --scope user chitanion -- node "$(pwd)/bin/chitanion-mcp.mjs"';

export const DESKTOP_CONFIG = `{
  "mcpServers": {
    "chitanion": {
      "command": "/full/path/to/node",
      "args": ["/full/path/to/chitva-ai/mcp/bin/chitanion-mcp.mjs"]
    }
  }
}`;

export const FIRST_MESSAGE =
  'I am exploring Chitváài. First, help me understand its mission and the opportunity behind OCCE. Ask about my interests, skills and what I want to accomplish before recommending a personalised contribution journey. Keep the guidance concise, explain relevant context and help me identify one meaningful next action.';
