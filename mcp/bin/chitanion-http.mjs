#!/usr/bin/env node
// Chitanion over HTTP: the same read-only server as stdio, for people who connect
// without installing anything. Hosted at https://mcp.chitvaai.com/mcp (ADR-0008).
// To run it yourself: npm run serve, then connect a client to http://127.0.0.1:8787/mcp
//
// Environment, all optional:
//   PORT, HOST            where to listen (127.0.0.1:8787; the container image sets 0.0.0.0, Cloud Run sets PORT)
//   CHITANION_PUBLIC_URL  the address the server card advertises (https://mcp.chitvaai.com/mcp)
//   GITHUB_TOKEN          a token with no scopes. Shared cloud addresses can exhaust GitHub's
//                         60 requests an hour; with a token the limit is 5,000. Sent only to GitHub.
import { createServer } from 'node:http';
import { Readable } from 'node:stream';
import { requireReady } from './preflight.mjs';

requireReady();
const { createHttpHandler } = await import('../src/http.ts');
const { issueFinder } = await import('../src/github.ts');

const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT ?? 8787);
const token = process.env.GITHUB_TOKEN;
const github = token ? (url, init = {}) => fetch(url, { ...init, headers: { ...init.headers, authorization: `Bearer ${token}` } }) : fetch;

const app = createHttpHandler({
  findIssues: issueFinder(github),
  publicUrl: process.env.CHITANION_PUBLIC_URL || undefined,
  localOnly: ['127.0.0.1', 'localhost', '::1'].includes(host),
});

const server = createServer(async (req, res) => {
  const gone = new AbortController();
  res.on('close', () => gone.abort());
  try {
    const headers = new Headers();
    for (const [name, value] of Object.entries(req.headers)) for (const v of [value ?? []].flat()) headers.append(name, v);
    const hasBody = req.method !== 'GET' && req.method !== 'HEAD';
    const response = await app.handle(
      new Request(new URL(req.url ?? '/', 'http://localhost'), {
        method: req.method,
        headers,
        signal: gone.signal,
        ...(hasBody && { body: Readable.toWeb(req), duplex: 'half' }),
      }),
    );
    res.writeHead(response.status, Object.fromEntries(response.headers));
    if (response.body && req.method !== 'HEAD') Readable.fromWeb(response.body).pipe(res);
    else res.end();
  } catch (err) {
    console.error(`chitanion-http: ${err?.name}: ${String(err?.message).slice(0, 200)}`);
    if (res.headersSent) res.destroy();
    else res.writeHead(500).end();
  }
});
server.requestTimeout = 30_000;
server.listen(port, host, () => {
  const { port: actual } = server.address();
  console.error(`chitanion: ready on http://${host.includes(':') ? `[${host}]` : host}:${actual}/mcp (read-only, stateless)`);
});
// Cloud Run sends SIGTERM before it stops an instance.
process.on('SIGTERM', () => {
  server.close();
  void app.close();
});
