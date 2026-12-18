/**
 * Chitanion over HTTP, for people who connect without installing anything (ADR-0008).
 *
 * Web-standard on purpose: a Request in, a Response out, so it runs on any host and
 * tests need no socket. bin/chitanion-http.mjs serves it with Node.
 *
 * Stateless: each request gets a fresh server built from the same definition as
 * stdio, and nothing a person said outlives the request that carried it.
 */
import { createHash } from 'node:crypto';
import {
  SUPPORTED_PROTOCOL_VERSIONS,
  createMcpHandler,
  hostHeaderValidationResponse,
  localhostAllowedHostnames,
  localhostAllowedOrigins,
  originValidationResponse,
} from '@modelcontextprotocol/server';
import { issueFinder, type FindIssues } from './github.ts';
import { REPO_URL, SITE_URL } from './knowledge.ts';
import { createServer, version } from './server.ts';

/** Where people connect. The website and README give the same address (a test keeps them equal). */
export const REMOTE_URL = 'https://mcp.chitvaai.com/mcp';
/** The revision the SDK serves besides the 2025 ones it falls back to. The SDK does not export it. */
const MODERN_REVISION = '2026-07-28';
/** Tool inputs are a few short phrases; this leaves room without inviting large bodies. */
export const MAX_BODY_BYTES = 64 * 1024;

export interface HttpOptions {
  /** Create it once per process, so every request shares the ten-minute GitHub cache. */
  findIssues?: FindIssues;
  /** What the server card advertises. Defaults to REMOTE_URL. */
  publicUrl?: string;
  /** Listening on localhost: refuse other Host and Origin headers (DNS rebinding). */
  localOnly?: boolean;
  /** Requests a minute from one address, before 429. */
  perMinute?: number;
  now?: () => number;
}

/** MCP Server Card, per the Server Cards extension (SEP-2127). Its discovery rules are still a draft. */
export const serverCard = (url = REMOTE_URL) => ({
  $schema: 'https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json',
  name: 'com.chitvaai/chitanion',
  version,
  title: 'Chitanion',
  description: 'Understand Chitváài and find a first contribution that fits you. Read-only; no sign-in.',
  websiteUrl: `${SITE_URL}/chitanion`,
  repository: { url: REPO_URL, source: 'github', subfolder: 'mcp' },
  remotes: [{ type: 'streamable-http', url, supportedProtocolVersions: [MODERN_REVISION, ...SUPPORTED_PROTOCOL_VERSIONS] }],
});

/** Domain-level discovery: points to the card. */
export const aiCatalog = (url = REMOTE_URL) => ({
  specVersion: '1.0',
  entries: [{ identifier: 'urn:air:chitvaai.com:mcp:chitanion', type: 'application/mcp-server-card+json', url: `${url}/server-card` }],
});

const ANY_ORIGIN = { 'access-control-allow-origin': '*' };
const PREFLIGHT = {
  ...ANY_ORIGIN,
  'access-control-allow-methods': 'GET, POST, DELETE, OPTIONS',
  'access-control-allow-headers': 'Content-Type, Accept, Authorization, Mcp-Protocol-Version, Mcp-Session-Id, Last-Event-ID, If-None-Match',
  'access-control-max-age': '86400',
};

const text = (body: string, status = 200, headers: Record<string, string> = {}) =>
  new Response(body, { status, headers: { 'content-type': 'text/plain; charset=utf-8', ...ANY_ORIGIN, ...headers } });

function withHeaders(response: Response, headers: Record<string, string>) {
  const copy = new Response(response.body, response);
  for (const [name, value] of Object.entries(headers)) copy.headers.set(name, value);
  return copy;
}

/** A public JSON document with the caching and CORS headers the extension asks for. */
function published(document: object, type: string) {
  const body = JSON.stringify(document, null, 2);
  const headers = {
    ...ANY_ORIGIN,
    'access-control-allow-methods': 'GET',
    'access-control-allow-headers': 'Content-Type, If-None-Match',
    'access-control-expose-headers': 'ETag',
    'cache-control': 'public, max-age=3600',
    etag: `"${createHash('sha256').update(body).digest('base64url').slice(0, 22)}"`,
  };
  return (request: Request) => {
    if (request.method !== 'GET' && request.method !== 'HEAD') return text('Method not allowed', 405, { allow: 'GET, HEAD' });
    if (request.headers.get('if-none-match') === headers.etag) return new Response(null, { status: 304, headers });
    return new Response(request.method === 'HEAD' ? null : body, { headers: { 'content-type': type, ...headers } });
  };
}

/** A fixed one-minute window per address: enough to keep one caller from crowding out the rest. */
function rateLimit(perMinute: number, now: () => number) {
  let window = -1;
  let counts = new Map<string, number>();
  return (caller: string) => {
    const current = Math.floor(now() / 60_000);
    if (current !== window) [window, counts] = [current, new Map()];
    const n = (counts.get(caller) ?? 0) + 1;
    counts.set(caller, n);
    return n <= perMinute;
  };
}

/** Cloud Run's front end appends the address it saw, so the last entry is the one a caller cannot forge. */
const callerOf = (request: Request) => request.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() || 'direct';

export function createHttpHandler({ findIssues = issueFinder(), publicUrl = REMOTE_URL, localOnly = false, perMinute = 120, now = Date.now }: HttpOptions = {}) {
  const mcp = createMcpHandler(() => createServer(findIssues, { remote: true }), {
    // The default 'auto' mode sends one JSON body per request, because no tool emits progress first.
    maxRequestBodySize: MAX_BODY_BYTES,
    // Metadata only: never what a person asked.
    onerror: (err) => console.error(`chitanion-http: ${err.name}: ${err.message.slice(0, 200)}`),
  });
  const card = published(serverCard(publicUrl), 'application/mcp-server-card+json');
  const catalog = published(aiCatalog(publicUrl), 'application/ai-catalog+json');
  const allowed = rateLimit(perMinute, now);

  async function handle(request: Request): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (localOnly) {
      const refused = hostHeaderValidationResponse(request, localhostAllowedHostnames()) ?? originValidationResponse(request, localhostAllowedOrigins());
      if (refused) return refused;
    }
    if (pathname === '/health') return text('ok');
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: PREFLIGHT });
    if (!allowed(callerOf(request))) {
      return Response.json(
        { jsonrpc: '2.0', id: null, error: { code: -32000, message: 'Too many requests from this address. Try again in a minute.' } },
        { status: 429, headers: { ...ANY_ORIGIN, 'retry-after': '60' } },
      );
    }
    switch (pathname) {
      case '/mcp':
        return withHeaders(await mcp.fetch(request), { ...ANY_ORIGIN, 'access-control-expose-headers': 'Mcp-Session-Id' });
      case '/mcp/server-card':
        return card(request);
      case '/.well-known/ai-catalog.json':
        return catalog(request);
      case '/':
        return text(`Chitanion, the Chitváài guide for your own AI agent.\nAdd ${publicUrl} to your AI app as a custom connector: ${SITE_URL}/chitanion\n`);
      default:
        return text('Not found. The MCP endpoint is /mcp.', 404);
    }
  }

  return { handle, close: () => mcp.close() };
}
