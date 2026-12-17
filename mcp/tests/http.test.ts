// Chitanion over HTTP. The handler is web-standard, so most tests call it directly;
// one starts the Node entry on 127.0.0.1. GitHub is replaced by a fixture throughout.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { issueFinder, REQUESTS } from '../src/github.ts';
import { MAX_BODY_BYTES, REMOTE_URL, createHttpHandler, type HttpOptions } from '../src/http.ts';
import { DOCS } from '../src/knowledge.ts';
import { stage } from '../scripts/stage.ts';

type Json = Record<string, any>;

/** GitHub with one open issue, counting the requests it gets. */
function github() {
  const asked: string[] = [];
  const issue = { number: 19, title: 'Keyboard support', labels: [{ name: 'opportunity' }, { name: 'accessibility' }], assignees: [] };
  const fetcher = (async (url: string) => {
    asked.push(url);
    return Response.json(url === REQUESTS[1] ? [] : [issue]);
  }) as typeof fetch;
  return { asked, findIssues: issueFinder(fetcher) };
}

const app = (options: HttpOptions = {}) => createHttpHandler({ findIssues: github().findIssues, ...options });
const get = (handler: ReturnType<typeof app>, path: string, init: RequestInit = {}) => handler.handle(new Request(new URL(path, REMOTE_URL), init));

async function connect(handler: ReturnType<typeof app>, mode: 'auto' | 'legacy' = 'auto') {
  const client = new Client({ name: 'test-http', version: '0' }, { versionNegotiation: { mode } });
  await client.connect(new StreamableHTTPClientTransport(new URL(REMOTE_URL), { fetch: (url, init) => handler.handle(new Request(url, init)) }));
  return client;
}

test('clients of both protocol eras get the same six tools over HTTP', async () => {
  const handler = app();
  for (const [mode, revision] of [['auto', '2026-07-28'], ['legacy', '2025-11-25']] as const) {
    const client = await connect(handler, mode);
    assert.equal(client.getNegotiatedProtocolVersion(), revision);
    assert.equal((await client.listTools()).tools.length, 6);
    const r = (await client.callTool({ name: 'discover_chitvaai', arguments: { depth: 'brief' } })) as Json;
    assert.ok(!r.isError && r.structuredContent.sources.length > 0, mode);
    await client.close();
  }
  await handler.close();
});

test('requests share one GitHub cache, and the privacy line says where the words went', async () => {
  const { asked, findIssues } = github();
  const handler = createHttpHandler({ findIssues });
  for (let i = 0; i < 3; i++) {
    const client = await connect(handler);
    const r = (await client.callTool({ name: 'personalize_journey', arguments: { intention: 'contribute', skills: ['accessibility'] } })) as Json;
    assert.match(r.structuredContent.nextAction.do, /#19/);
    assert.match(r.structuredContent.privacy, /sent this to Chitanion on chitvaai\.com.*not saved, not logged/);
    await client.close();
  }
  assert.equal(asked.length, 2, 'one lookup (issues and pull requests) for all three people');
});

test('the server card and catalog follow the Server Cards extension', async () => {
  const handler = app();
  const res = await get(handler, '/mcp/server-card');
  assert.equal(res.headers.get('content-type'), 'application/mcp-server-card+json');
  assert.equal(res.headers.get('access-control-allow-origin'), '*');
  assert.equal(res.headers.get('cache-control'), 'public, max-age=3600');
  const card = (await res.json()) as Json;
  assert.equal(card.$schema, 'https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json');
  assert.match(card.name, /^[a-zA-Z0-9.-]+\/[a-zA-Z0-9._-]+$/);
  assert.ok(card.description.length <= 100);
  assert.equal(card.version, JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version);
  assert.deepEqual(card.remotes.map((r: Json) => [r.type, r.url]), [['streamable-http', REMOTE_URL]]);
  for (const key of ['tools', 'capabilities', 'protocolVersion']) assert.ok(!(key in card), `${key} is not part of a card`);
  const again = await get(handler, '/mcp/server-card', { headers: { 'if-none-match': res.headers.get('etag')! } });
  assert.equal(again.status, 304);

  const catalog = (await (await get(handler, '/.well-known/ai-catalog.json')).json()) as Json;
  assert.deepEqual(catalog.entries.map((e: Json) => [e.type, e.url]), [['application/mcp-server-card+json', `${REMOTE_URL}/server-card`]]);
});

test('browsers may connect from any origin to the hosted server', async () => {
  const res = await get(app(), '/mcp', { method: 'OPTIONS', headers: { origin: 'https://example.org', 'access-control-request-method': 'POST' } });
  assert.equal(res.status, 204);
  assert.equal(res.headers.get('access-control-allow-origin'), '*');
  assert.match(res.headers.get('access-control-allow-headers')!, /Mcp-Protocol-Version/);
});

test('on localhost, other hosts and origins are refused', async () => {
  const handler = app({ localOnly: true });
  const at = (headers: Record<string, string>) => handler.handle(new Request('http://127.0.0.1:8787/mcp/server-card', { headers }));
  assert.equal((await at({ host: '127.0.0.1:8787' })).status, 200);
  assert.equal((await at({ host: 'evil.example' })).status, 403);
  assert.equal((await at({ host: 'localhost:8787', origin: 'https://evil.example' })).status, 403);
});

test('one address is limited to its share, and large bodies are refused unread', async () => {
  let now = 0;
  const handler = app({ perMinute: 2, now: () => now });
  const from = (ip: string) => get(handler, '/mcp/server-card', { headers: { 'x-forwarded-for': `1.2.3.4, ${ip}` } });
  assert.deepEqual([(await from('9.9.9.9')).status, (await from('9.9.9.9')).status, (await from('9.9.9.9')).status], [200, 200, 429]);
  assert.equal((await from('8.8.8.8')).status, 200, 'the last address is the one counted');
  assert.equal((await from('9.9.9.9')).headers.get('retry-after'), '60');
  now = 60_000;
  assert.equal((await from('9.9.9.9')).status, 200);
  assert.equal((await get(handler, '/health', { headers: { 'x-forwarded-for': '9.9.9.9' } })).status, 200, 'health checks are never limited');

  const big = await get(app(), '/mcp', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body: `{"x":"${'a'.repeat(MAX_BODY_BYTES)}"}` });
  assert.equal(big.status, 413);
});

test('people who open the address in a browser are told what to do with it', async () => {
  const handler = app();
  assert.match(await (await get(handler, '/')).text(), /custom connector: https:\/\/chitvaai\.com\/chitanion/);
  assert.equal((await get(handler, '/nope')).status, 404);
});

test('the container gets the same documents the server reads here', () => {
  const out = mkdtempSync(join(tmpdir(), 'chitanion-stage-'));
  try {
    const paths = stage(new URL(`file://${out}/`));
    assert.deepEqual(paths, Object.values(DOCS).map((d) => d.path));
    for (const p of paths) assert.equal(readFileSync(join(out, p), 'utf8'), readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8'), p);
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

test('the Node entry serves the handler on 127.0.0.1', async () => {
  const child = spawn(process.execPath, [new URL('../bin/chitanion-http.mjs', import.meta.url).pathname], { env: { ...process.env, PORT: '0', HOST: '127.0.0.1' } });
  try {
    const url = await new Promise<string>((resolve, reject) => {
      let log = '';
      child.stderr.on('data', (d) => {
        log += d;
        const found = log.match(/ready on (http:\/\/\S+\/mcp)/);
        if (found) resolve(found[1]!);
      });
      child.on('exit', (code) => reject(new Error(`exited ${code}: ${log}`)));
    });
    const card = await fetch(`${url}/server-card`);
    assert.equal(card.status, 200);
    const client = new Client({ name: 'test-node', version: '0' });
    await client.connect(new StreamableHTTPClientTransport(new URL(url)));
    assert.equal((await client.readResource({ uri: 'chitvaai://manifesto' })).contents.length, 1);
    await client.close();
  } finally {
    child.kill('SIGTERM');
  }
});
