import test from 'node:test';
import assert from 'node:assert/strict';
import { ThinkingLevel, type GenerateContentParameters } from '@google/genai';
import {
  DELTA_RESPONSE_SCHEMA,
  emptyDiagnostics,
  normalizeRawDeltas,
  generateStructuredDeltas,
  synthesizeDialogueTurn,
  SynthesisError,
  type GenerateContentClient,
  type SynthesisAttempt,
} from './synthesis';

// Silence structured logs during tests.
console.error = () => {};
console.log = () => {};

const FAST: SynthesisAttempt[] = [
  { model: 'primary', thinkingLevel: ThinkingLevel.LOW, delayMs: 0, timeoutMs: 50 },
  { model: 'primary', thinkingLevel: ThinkingLevel.LOW, delayMs: 0, timeoutMs: 50 },
  { model: 'fallback', thinkingLevel: ThinkingLevel.MINIMAL, delayMs: 0, timeoutMs: 50 },
];

type Behaviour = 'ok' | 'hang' | 'transient' | 'invalid';

function fakeClient(byModel: Record<string, Behaviour[]>) {
  const calls: string[] = [];
  const client: GenerateContentClient = {
    models: {
      generateContent(params: GenerateContentParameters) {
        calls.push(params.model);
        const behaviour = byModel[params.model]?.shift() ?? 'ok';
        const signal = params.config?.abortSignal;
        switch (behaviour) {
          case 'ok':
            return Promise.resolve({ text: '{"deltas":[]}' });
          case 'transient':
            return Promise.reject(new Error('got status: 503 UNAVAILABLE'));
          case 'invalid':
            return Promise.reject(
              new Error('{"error":{"code":400,"message":"Request contains an invalid argument.","status":"INVALID_ARGUMENT"}}')
            );
          case 'hang':
            return new Promise((_, reject) => {
              // AbortSignal.timeout timers are unref'd (Node 22): hold a ref'd
              // handle so the event loop stays alive until the abort fires,
              // as the HTTP server does in production.
              const keepAlive = setInterval(() => {}, 1_000);
              signal?.addEventListener('abort', () => {
                clearInterval(keepAlive);
                reject(signal.reason);
              });
            });
        }
      },
    },
  };
  return { client, calls };
}

test('passes an abort signal so a hung Gemini call cannot block the request', async () => {
  const { client, calls } = fakeClient({ primary: ['hang'] });
  const result = await generateStructuredDeltas(client, 'sys', '{}', FAST);
  // Timeout on primary skips the same-model retry and goes straight to fallback.
  assert.deepEqual(calls, ['primary', 'fallback']);
  assert.equal(result.model, 'fallback');
});

test('all attempts timing out surfaces a typed timeout error', async () => {
  const { client } = fakeClient({ primary: ['hang'], fallback: ['hang'] });
  await assert.rejects(generateStructuredDeltas(client, 'sys', '{}', FAST), (err) => {
    assert.ok(err instanceof SynthesisError);
    assert.equal(err.kind, 'timeout');
    return true;
  });
});

test('transient errors retry the same model before falling back', async () => {
  const { client, calls } = fakeClient({ primary: ['transient', 'transient'] });
  const result = await generateStructuredDeltas(client, 'sys', '{}', FAST);
  assert.deepEqual(calls, ['primary', 'primary', 'fallback']);
  assert.equal(result.attempt, 3);
});

test('INVALID_ARGUMENT is not retried and is reported as an upstream error', async () => {
  const { client, calls } = fakeClient({ primary: ['invalid'] });
  await assert.rejects(generateStructuredDeltas(client, 'sys', '{}', FAST), (err) => {
    assert.ok(err instanceof SynthesisError);
    assert.equal(err.kind, 'upstream');
    assert.match(err.message, /invalid argument/i);
    return true;
  });
  assert.deepEqual(calls, ['primary']);
});

test('synthesizeDialogueTurn normalizes deltas from an injected client', async () => {
  const client: GenerateContentClient = {
    models: {
      generateContent: async () => ({
        text: JSON.stringify({
          deltas: [
            { op: 'ADD_NODE', tempId: 'tmp_1', kind: 'not-a-kind', title: '  Ship on Cloud Run  ' },
            { op: 'PROPOSE_EDGE', sourceRef: 'tmp_1', targetRef: 'n1', relation: 'bogus' },
            { op: 'MERGE_CONCEPT', targetNodeId: 'n1' }, // missing appendSummary → dropped
          ],
        }),
      }),
    },
  };
  const res = await synthesizeDialogueTurn(
    {
      turnId: 't1',
      speaker: 'A',
      text: 'We should ship on Cloud Run.',
      context: { sessionTitle: 's', nodes: [], edges: [], dismissedTitles: [] },
    },
    client
  );
  assert.equal(res.deltas.length, 2);
  const [node, edge] = res.deltas;
  assert.equal(node.op, 'ADD_NODE');
  assert.ok(node.op === 'ADD_NODE' && node.kind === 'concept' && node.title === 'Ship on Cloud Run');
  assert.ok(edge.op === 'PROPOSE_EDGE' && edge.relation === 'relates_to');
});

test('unparseable model output is a typed parse error', async () => {
  const client: GenerateContentClient = {
    models: { generateContent: async () => ({ text: 'not json' }) },
  };
  await assert.rejects(
    synthesizeDialogueTurn(
      {
        turnId: 't1',
        speaker: 'A',
        text: 'hello world',
        context: { sessionTitle: 's', nodes: [], edges: [], dismissedTitles: [] },
      },
      client
    ),
    (err) => err instanceof SynthesisError && err.kind === 'parse'
  );
});

test('response schema requires the fields the UI depends on, per op', () => {
  const variants = DELTA_RESPONSE_SCHEMA.properties!.deltas.items!.anyOf!;
  const byOp = Object.fromEntries(
    variants.map((v) => [v.properties!.op.enum![0], new Set(v.required)])
  );
  for (const f of ['kind', 'title', 'summary', 'confidence']) assert.ok(byOp.ADD_NODE.has(f), f);
  for (const f of ['sourceRef', 'targetRef', 'relation', 'confidence']) assert.ok(byOp.PROPOSE_EDGE.has(f), f);
  for (const f of ['targetNodeId', 'appendSummary']) assert.ok(byOp.MERGE_CONCEPT.has(f), f);
  for (const f of ['title', 'summary', 'confidence']) assert.ok(byOp.FLAG_OPEN_QUESTION.has(f), f);
});

test('normalizer reports every default it applies', () => {
  const diag = emptyDiagnostics();
  normalizeRawDeltas(
    [
      { op: 'ADD_NODE', title: 'A' }, // kind, summary, confidence defaulted
      { op: 'ADD_NODE', title: 'B', kind: 'evidence', summary: 's', confidence: 0.9 }, // clean
      { op: 'PROPOSE_EDGE', sourceRef: 'a', targetRef: 'b' }, // relation, confidence
      { op: 'MERGE_CONCEPT', targetNodeId: 'x' }, // dropped (no appendSummary)
    ],
    ['t'],
    diag
  );
  assert.deepEqual(diag, {
    kindDefaulted: 1,
    relationDefaulted: 1,
    confidenceDefaulted: 2,
    summaryMissing: 1,
    dropped: 1,
  });
});
