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
  DAILY_LIMIT_MESSAGE,
  type GenerateContentClient,
} from './synthesis';

console.error = () => {};
console.log = () => {};

const SPEND_CAP =
  'Your project has exceeded its monthly spending cap. Please go to AI Studio at https://ai.studio/spend to manage your project spend cap.';

/* ── classification ─────────────────────────────────────────────────── */

/** Gemini's 429 shape: generic quota/billing preamble + a QuotaFailure detail. */
const quota429 = (quotaId: string) =>
  `got status: 429 Too Many Requests. {"error":{"code":429,"message":"You exceeded your current quota, please check your plan and billing details. For more information on this error, head to: https://ai.google.dev/gemini-api/docs/rate-limits.","status":"RESOURCE_EXHAUSTED","details":[{"@type":"type.googleapis.com/google.rpc.QuotaFailure","violations":[{"quotaMetric":"generativelanguage.googleapis.com/generate_content_free_tier_requests","quotaId":"${quotaId}","quotaValue":"15"}]},{"@type":"type.googleapis.com/google.rpc.RetryInfo","retryDelay":"16s"}]}}`;
const PER_MINUTE = quota429('GenerateRequestsPerMinutePerProjectPerModel-FreeTier');
const PER_DAY = quota429('GenerateRequestsPerDayPerProjectPerModel-FreeTier');

test('confirmed spend cap, billing block and per-day quota are spend_cap (not retryable)', () => {
  assert.equal(classifyGeminiError(new Error(SPEND_CAP)), 'spend_cap');
  assert.equal(classifyGeminiError(new Error(`429 RESOURCE_EXHAUSTED: ${SPEND_CAP}`)), 'spend_cap');
  assert.equal(classifyGeminiError(new Error('Billing account is disabled')), 'spend_cap');
  assert.equal(classifyGeminiError(new Error('This API method requires billing to be enabled.')), 'spend_cap');
  assert.equal(classifyGeminiError(new Error(PER_DAY)), 'spend_cap', 'daily quota is gone until tomorrow');
  assert.equal(
    classifyGeminiError(new Error(PER_DAY.replace(/"/g, '\\"'))),
    'spend_cap',
    'JSON embedded as an escaped string'
  );
});

test('per-minute quota stays transient even with the generic quota/billing preamble', () => {
  assert.equal(classifyGeminiError(new Error(PER_MINUTE)), 'transient');
  assert.equal(
    classifyGeminiError(new Error('{"error":{"code":429,"message":"You exceeded your current quota, please check your plan and billing details.","status":"RESOURCE_EXHAUSTED"}}')),
    'transient',
    'no structured detail: not proof of a billing block, so retry (failed calls are not billed)'
  );
});

test('rate limits and overload stay transient; other errors are not retried', () => {
  assert.equal(classifyGeminiError(new Error('got status: 429 Too Many Requests')), 'transient');
  assert.equal(classifyGeminiError(new Error('503 UNAVAILABLE: model overloaded')), 'transient');
  assert.equal(classifyGeminiError(Object.assign(new Error('Too Many Requests'), { status: 429 })), 'transient', 'SDK ApiError status');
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

test('per-client daily ceiling holds; admission does not spend the global budget', () => {
  let t = 0;
  const l = new RequestLimiter({ perClientPerMinute: 100, perClientPerDay: 3, globalPerDay: 2 }, () => t);
  for (let i = 0; i < 3; i++) assert.ok(l.check('a').allowed, 'admission alone never consumes global slots');
  const day = l.check('a');
  assert.ok(!day.allowed && day.reason === 'client_day');
  assert.ok(l.check('b').allowed);
  t = 86_400_000;
  assert.ok(l.check('a').allowed, 'new day');
});

test('global budget counts provider calls, and a spent budget also blocks admission', () => {
  let t = 0;
  const l = new RequestLimiter({ perClientPerMinute: 100, perClientPerDay: 100, globalPerDay: 2 }, () => t);
  assert.ok(l.reserveProviderCall().allowed);
  assert.ok(l.reserveProviderCall().allowed);
  const spent = l.reserveProviderCall();
  assert.ok(!spent.allowed && spent.reason === 'global_day' && spent.retryAfterSec === 86_400);
  const admit = l.check('new-client');
  assert.ok(!admit.allowed && admit.reason === 'global_day', 'fail fast before any work');
  t = 86_400_000;
  assert.ok(l.reserveProviderCall().allowed, 'new day');
});

const failing = (calls: string[], errors: unknown[]): GenerateContentClient => ({
  models: {
    generateContent: async (p: GenerateContentParameters) => {
      calls.push(p.model);
      const e = errors.shift();
      if (e) throw e;
      return { text: '{"deltas":[]}' };
    },
  },
});

test('retries and fallback each reserve a budget slot; the ladder stops when the budget is spent', async () => {
  const l = new RequestLimiter({ perClientPerMinute: 100, perClientPerDay: 100, globalPerDay: 1 });
  const calls: string[] = [];
  const client = failing(calls, [new Error(PER_MINUTE), new Error(PER_MINUTE), new Error(PER_MINUTE)]);
  await assert.rejects(generateStructuredDeltas(client, 'sys', '{}', FAST, 'synthesize', l), (err) => {
    assert.ok(err instanceof SynthesisError);
    assert.equal(err.kind, 'limited');
    assert.equal(err.message, DAILY_LIMIT_MESSAGE);
    assert.ok((err.retryAfterSec ?? 0) > 0);
    return true;
  });
  assert.deepEqual(calls, ['primary'], 'budget of 1 allowed exactly one provider call');
});

test('a first-attempt success spends exactly one global slot', async () => {
  const l = new RequestLimiter({ perClientPerMinute: 100, perClientPerDay: 100, globalPerDay: 2 });
  const calls: string[] = [];
  await generateStructuredDeltas(failing(calls, []), 'sys', '{}', FAST, 'synthesize', l);
  assert.deepEqual(calls, ['primary']);
  assert.ok(l.reserveProviderCall().allowed, 'one slot left');
  assert.equal(l.reserveProviderCall().allowed, false);
});

test('a per-minute quota error is retried, not reported as a spent budget', async () => {
  const calls: string[] = [];
  const res = await generateStructuredDeltas(failing(calls, [new Error(PER_MINUTE)]), 'sys', '{}', FAST);
  assert.deepEqual(calls, ['primary', 'primary']);
  assert.equal(res.attempt, 2);
});

test('limit config reads env with safe defaults', () => {
  assert.deepEqual(readLimitConfig({}), { perClientPerMinute: 12, perClientPerDay: 200, globalPerDay: 1000 });
  assert.deepEqual(
    readLimitConfig({ CHITVA_AI_RATE_PER_MINUTE: '5', CHITVA_AI_RATE_PER_DAY: 'x', CHITVA_AI_DAILY_BUDGET: '-3' }),
    { perClientPerMinute: 5, perClientPerDay: 200, globalPerDay: 1000 }
  );
  assert.deepEqual(
    readLimitConfig({ CHITVA_AI_RATE_PER_MINUTE: '0.5', CHITVA_AI_RATE_PER_DAY: '2.9', CHITVA_AI_DAILY_BUDGET: '0' }),
    { perClientPerMinute: 12, perClientPerDay: 2, globalPerDay: 1000 },
    'fractions below 1 never become a limit of 0'
  );
});
