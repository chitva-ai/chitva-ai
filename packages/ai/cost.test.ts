import test from 'node:test';
import assert from 'node:assert/strict';
import { ThinkingLevel, type GenerateContentParameters } from '@google/genai';
import { classifyGeminiError, readCostConfig, toTokenUsage } from './cost';
import { readLimitConfig, RequestLimiter } from './limits';
import {
  buildAttempts,
  generateStructuredDeltas,
  synthesizeDialogueTurn,
  SynthesisError,
  BUDGET_PAUSED_MESSAGE,
  type GenerateContentClient,
} from './synthesis';

console.error = () => {};
console.log = () => {};

const SPEND_CAP =
  'Your project has exceeded its monthly spending cap. Please go to AI Studio at https://ai.studio/spend to manage your project spend cap.';

/* ── classification ─────────────────────────────────────────────────── */

test('spend cap, billing and daily quota are classified as spend_cap (not retryable)', () => {
  assert.equal(classifyGeminiError(new Error(SPEND_CAP)), 'spend_cap');
  assert.equal(classifyGeminiError(new Error('{"error":{"code":429,"message":"You exceeded your current quota, please check your plan and billing details.","status":"RESOURCE_EXHAUSTED"}}')), 'spend_cap');
  assert.equal(classifyGeminiError(new Error('Billing account is disabled')), 'spend_cap');
});

test('rate limits and overload stay transient; other errors are not retried', () => {
  assert.equal(classifyGeminiError(new Error('got status: 429 Too Many Requests')), 'transient');
  assert.equal(classifyGeminiError(new Error('503 UNAVAILABLE: model overloaded')), 'transient');
  assert.equal(classifyGeminiError(new Error('Request contains an invalid argument.')), 'other');
});

/* ── pipeline behaviour ─────────────────────────────────────────────── */

const FAST = buildAttempts({
  primaryModel: 'primary',
  fallbackModel: 'fallback',
  primaryThinking: ThinkingLevel.LOW,
  fallbackThinking: ThinkingLevel.MINIMAL,
  retryPrimary: true,
}).map((a) => ({ ...a, delayMs: 0, timeoutMs: 50 }));

test('a spend-cap error stops immediately: one call, typed budget error, no provider text leaked', async () => {
  const calls: string[] = [];
  const client: GenerateContentClient = {
    models: {
      generateContent: async (p: GenerateContentParameters) => {
        calls.push(p.model);
        throw new Error(SPEND_CAP);
      },
    },
  };
  await assert.rejects(generateStructuredDeltas(client, 'sys', '{}', FAST), (err) => {
    assert.ok(err instanceof SynthesisError);
    assert.equal(err.kind, 'budget');
    assert.equal(err.message, BUDGET_PAUSED_MESSAGE);
    assert.doesNotMatch(err.message, /ai\.studio|spend cap/i);
    return true;
  });
  assert.deepEqual(calls, ['primary'], 'no retries, no fallback');
});

test('token usage is returned with the result', async () => {
  const client: GenerateContentClient = {
    models: {
      generateContent: async () => ({
        text: '{"deltas":[]}',
        usageMetadata: { promptTokenCount: 420, candidatesTokenCount: 60, thoughtsTokenCount: 30, totalTokenCount: 510 },
      }),
    },
  };
  const res = await generateStructuredDeltas(client, 'sys', '{}', FAST);
  assert.deepEqual(res.usage, { promptTokens: 420, outputTokens: 60, thinkingTokens: 30, totalTokens: 510 });
});

test('prompts are sent as compact JSON (no pretty-print whitespace tokens)', async () => {
  let sent = '';
  const client: GenerateContentClient = {
    models: {
      generateContent: async (p: GenerateContentParameters) => {
        sent = String(p.contents);
        return { text: '{"deltas":[]}' };
      },
    },
  };
  await synthesizeDialogueTurn(
    {
      turnId: 't',
      speaker: 'A',
      text: 'Ship on Cloud Run first.',
      context: { sessionTitle: 's', nodes: [{ id: 'n1', kind: 'concept', title: 'T', authorship: 'human' }], edges: [], dismissedTitles: [] },
    },
    client
  );
  assert.ok(sent.startsWith('{"sessionTitle"'), sent.slice(0, 40));
  assert.doesNotMatch(sent, /\n/);
});

/* ── configuration ──────────────────────────────────────────────────── */

test('cost config defaults preserve current behaviour; env switches to economy', () => {
  const d = readCostConfig({});
  assert.equal(d.primaryModel, 'gemini-4-hydrogen');
  assert.equal(d.primaryThinking, ThinkingLevel.LOW);
  assert.equal(buildAttempts(d).length, 3);

  const e = readCostConfig({ CHITVA_AI_SYNTHESIS_MODEL: 'gemini-3.1-flash-lite', CHITVA_AI_THINKING: 'minimal', CHITVA_AI_RETRY_PRIMARY: 'false' });
  assert.equal(e.primaryThinking, ThinkingLevel.MINIMAL);
  // primary == fallback → no duplicate fallback attempt; retry disabled → single attempt
  assert.deepEqual(buildAttempts(e).map((a) => a.model), ['gemini-3.1-flash-lite']);
});

test('toTokenUsage tolerates missing metadata', () => {
  assert.equal(toTokenUsage(undefined), undefined);
  assert.deepEqual(toTokenUsage({ promptTokenCount: 10 }), { promptTokens: 10, outputTokens: 0, thinkingTokens: 0, totalTokens: 10 });
});

/* ── request limits ─────────────────────────────────────────────────── */

test('per-client minute limit blocks bursts and resets after the window', () => {
  let t = 0;
  const l = new RequestLimiter({ perClientPerMinute: 2, perClientPerDay: 100, globalPerDay: 100 }, () => t);
  assert.ok(l.check('a').allowed);
  assert.ok(l.check('a').allowed);
  const blocked = l.check('a');
  assert.equal(blocked.allowed, false);
  assert.ok(!blocked.allowed && blocked.reason === 'client_minute' && blocked.retryAfterSec === 60);
  assert.ok(l.check('b').allowed, 'other clients unaffected');
  t = 60_000;
  assert.ok(l.check('a').allowed, 'window rolled over');
});

test('per-client daily and global daily ceilings hold', () => {
  let t = 0;
  const l = new RequestLimiter({ perClientPerMinute: 100, perClientPerDay: 3, globalPerDay: 4 }, () => t);
  for (let i = 0; i < 3; i++) assert.ok(l.check('a').allowed);
  const day = l.check('a');
  assert.ok(!day.allowed && day.reason === 'client_day');
  assert.ok(l.check('b').allowed);
  const global = l.check('c');
  assert.ok(!global.allowed && global.reason === 'global_day');
  t = 86_400_000;
  assert.ok(l.check('c').allowed, 'new day');
});

test('limit config reads env with safe defaults', () => {
  assert.deepEqual(readLimitConfig({}), { perClientPerMinute: 12, perClientPerDay: 200, globalPerDay: 1000 });
  assert.deepEqual(
    readLimitConfig({ CHITVA_AI_RATE_PER_MINUTE: '5', CHITVA_AI_RATE_PER_DAY: 'x', CHITVA_AI_DAILY_BUDGET: '-3' }),
    { perClientPerMinute: 5, perClientPerDay: 200, globalPerDay: 1000 }
  );
});
