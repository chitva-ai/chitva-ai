// npm run connect: check that Chitanion starts and answers, then print the
// exact configuration for this computer. It changes nothing.
import { SERVER_ENTRY, requireReady } from '../bin/preflight.mjs';
import { desktopConfigPath, shellQuote, stableNodePath } from './paths.mjs';

requireReady();
const { openChitanion } = await import('./client.mjs');
const { FIRST_MESSAGE } = await import('../src/server.ts');

let client;
try {
  client = await openChitanion();
  const [{ tools }, { resources }, { prompts }] = [await client.listTools(), await client.listResources(), await client.listPrompts()];
  const hello = await client.callTool({ name: 'discover_chitvaai', arguments: { topic: 'mission', depth: 'brief' } });
  if (hello.isError) throw new Error(hello.content[0]?.text ?? 'the first tool call failed');
  console.log(`✓ Chitanion works: ${tools.length} tools, ${resources.length} resources, ${prompts.length} prompt (MCP ${client.getNegotiatedProtocolVersion()})\n`);
} catch (err) {
  console.error(`✗ Chitanion did not answer: ${err.message}`);
  console.error('  Try: npm ci, then npm run connect again. Still stuck? See Troubleshooting in mcp/README.md.');
  process.exit(1);
} finally {
  await client?.close();
}

// The full path to this Node: desktop apps do not read your shell's PATH, so a
// bare "node" fails there when Node comes from nvm, mise, fnm or similar.
const server = { command: stableNodePath(), args: [SERVER_ENTRY] };
console.log(`Claude Code: run this once, in any folder${process.platform === 'win32' ? ', in PowerShell' : ''}

  claude mcp add --scope user chitanion -- ${shellQuote(server.command)} ${shellQuote(SERVER_ENTRY)}

Claude Desktop: add this to its configuration file, then quit and reopen the app
(Settings > Developer > Edit Config opens the file; if it already has "mcpServers", add only the "chitanion" entry)
${desktopConfigPath()}

${JSON.stringify({ mcpServers: { chitanion: server } }, null, 2)}

Any other MCP client: a local (stdio) server with the command and argument above. No keys or environment variables.

Then start a conversation with:

  ${FIRST_MESSAGE}
`);
