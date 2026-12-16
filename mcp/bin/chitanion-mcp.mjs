#!/usr/bin/env node
// Chitanion MCP over stdio. An MCP client starts this; running it by hand just
// waits for one. To check your setup and get your configuration: npm run connect
import { requireReady } from './preflight.mjs';

requireReady();
const { serveStdio } = await import('@modelcontextprotocol/server/stdio');
const { createServer } = await import('../src/server.ts');

// Serves current clients (2026-07-28) and earlier ones (initialize handshake).
serveStdio(() => createServer(), { onerror: (err) => console.error(`chitanion: ${err.message}`) });
console.error('chitanion: ready (stdio, read-only)');
