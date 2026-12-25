import assert from 'node:assert/strict';
import test from 'node:test';
import { ChitvaGraphStore } from '../../packages/core';
import { requestGraphInsights, wasLimited } from './api';

test('a usage limit is told apart from a failure', async () => {
  const snapshot = new ChitvaGraphStore().getSnapshot();
  const original = globalThis.fetch;
  try {
    for (const [status, kind, limited] of [[429, 'rate_limited', true], [503, 'budget', true], [502, 'upstream', false], [500, undefined, false]] as const) {
      globalThis.fetch = async () => Response.json({ error: 'No.', kind }, { status });
      await assert.rejects(requestGraphInsights(snapshot), (err: Error) => err.message === 'No.' && wasLimited(err) === limited, String(kind));
    }
  } finally {
    globalThis.fetch = original;
  }
});
