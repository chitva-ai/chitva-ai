// Checks that would otherwise surface as a cryptic stack trace in an MCP
// client's log. Plain JavaScript on purpose: it must run on older Node versions,
// where the TypeScript sources cannot be loaded at all.
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const MCP_DIR = fileURLToPath(new URL('..', import.meta.url));
export const SERVER_ENTRY = fileURLToPath(new URL('./chitanion-mcp.mjs', import.meta.url));

/** Node runs the .ts sources directly from 22.18 (type stripping on by default). */
export function nodeIsSupported(version) {
  const [major = 0, minor = 0] = version.replace(/^v/, '').split('.').map(Number);
  return major > 22 ? major !== 23 || minor >= 6 : major === 22 && minor >= 18;
}

/** What is wrong with this installation, in words a person can act on. Empty when ready. */
export function problems() {
  const found = [];
  if (!nodeIsSupported(process.version)) {
    found.push(`Node ${process.version} is too old. Install the latest LTS release from https://nodejs.org, then connect again. (Chitanion needs 22.18 or newer; on version 23, 23.6 or newer.)`);
  }
  if (!existsSync(new URL('../node_modules/@modelcontextprotocol/server', import.meta.url))) {
    found.push(`Dependencies are not installed. Run: cd "${MCP_DIR}" && npm ci`);
  }
  if (!existsSync(new URL('../../docs/MANIFESTO.md', import.meta.url))) {
    found.push('docs/MANIFESTO.md was not found. Chitanion reads the documents in its own clone, so keep mcp/ inside a full checkout of https://github.com/chitva-ai/chitva-ai.');
  }
  return found;
}

/** Print any problems to stderr (stdout belongs to the protocol) and exit. */
export function requireReady() {
  const found = problems();
  if (!found.length) return;
  for (const p of found) console.error(`chitanion: ${p}`);
  process.exit(1);
}
