// Start Chitanion the way an MCP client does: as a child process over stdio.
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { SERVER_ENTRY } from '../bin/preflight.mjs';

export async function openChitanion(mode = 'auto') {
  const client = new Client({ name: 'chitanion-check', version: '0.1.0' }, { versionNegotiation: { mode } });
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [SERVER_ENTRY], stderr: 'pipe' }));
  return client;
}
