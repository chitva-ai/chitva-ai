// Connect to Chitanion the way an MCP client does: as a child process over stdio or,
// with CHITANION_URL set, to a running HTTP server (CHITANION_URL=https://mcp.chitvaai.com/mcp npm run demo).
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { SERVER_ENTRY } from '../bin/preflight.mjs';

export async function openChitanion(mode = 'auto', url = process.env.CHITANION_URL) {
  const client = new Client({ name: 'chitanion-check', version: '0.1.0' }, { versionNegotiation: { mode } });
  await client.connect(
    url ? new StreamableHTTPClientTransport(new URL(url)) : new StdioClientTransport({ command: process.execPath, args: [SERVER_ENTRY], stderr: 'pipe' }),
  );
  return client;
}
