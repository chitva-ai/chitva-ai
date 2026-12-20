import assert from 'node:assert/strict';
import test from 'node:test';
import { createScene, DEMO_BRIEF } from '../../packages/stage';
import { fitCamera } from './camera';
import { interpretInput } from './interpreter';

const NO_INSETS = { top: 0, right: 0, bottom: 0, left: 0 };
const SEED = { minX: -40, maxX: 40, minY: -60, maxY: 10 };

test('a phone frames a young drawing larger than a laptop would', () => {
  const phone = fitCamera(SEED, { width: 390, height: 844 }, { top: 116, bottom: 176, left: 12, right: 12 });
  const laptop = fitCamera(SEED, { width: 1440, height: 900 }, { top: 84, bottom: 190, left: 32, right: 80 });
  const phoneShare = (80 * phone.scale) / 366;
  const laptopShare = (80 * laptop.scale) / 1328;
  assert.ok(phoneShare > laptopShare * 1.4, `${phoneShare} vs ${laptopShare}`);
});

test('a fit always shows the whole drawing', () => {
  const tree = { minX: -673, maxX: 673, minY: -903, maxY: 297 };
  for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
    const cam = fitCamera(tree, viewport, NO_INSETS);
    assert.ok((tree.maxX - tree.minX) * cam.scale <= viewport.width + 0.5);
    assert.ok((tree.maxY - tree.minY) * cam.scale <= viewport.height + 0.5);
  }
});

const scene = createScene(DEMO_BRIEF);
const respond = (status: number, body: unknown) => async () => new Response(JSON.stringify(body), { status });

test('auto mode falls back to the demo interpreter when Gemini is slow', async (t) => {
  t.mock.method(globalThis, 'fetch', (_url: string, init: RequestInit) => new Promise((_resolve, reject) => {
    init.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
  }));
  const out = await interpretInput('It begins with a seed of curiosity.', DEMO_BRIEF, scene, 'auto', 'unknown', undefined, 30);
  assert.equal(out.source, 'demo');
  assert.match(out.fallback ?? '', /took too long/);
  assert.ok(out.interpretation.ops.length > 0);
});

test('a server without a key turns AI off for the session', async (t) => {
  t.mock.method(globalThis, 'fetch', respond(503, { error: 'no key', kind: 'config' }));
  const out = await interpretInput('It begins with a seed of curiosity.', DEMO_BRIEF, scene, 'auto', 'unknown');
  assert.equal(out.source, 'demo');
  assert.equal(out.disableAi, true);
});

test('ops from the server are validated again in the browser', async (t) => {
  t.mock.method(globalThis, 'fetch', respond(200, {
    interpretation: {
      caption: 'A seed appears.',
      ops: [
        { op: 'add', role: 'origin', concept: 'curiosity', label: 'curiosity' },
        { op: 'add', role: 'not-a-role', concept: 'x' },
        { op: 'script', code: 'alert(1)' },
      ],
    },
  }));
  const out = await interpretInput('It begins with a seed of curiosity.', DEMO_BRIEF, scene, 'auto', 'unknown');
  assert.equal(out.source, 'ai');
  assert.deepEqual(out.interpretation.ops.map((o) => o.op), ['add']);
});

test('a cancelled request is not mistaken for a slow one', async (t) => {
  t.mock.method(globalThis, 'fetch', (_url: string, init: RequestInit) => new Promise((_resolve, reject) => {
    init.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
  }));
  const controller = new AbortController();
  const pending = interpretInput('A line.', DEMO_BRIEF, scene, 'auto', 'unknown', controller.signal, 5_000);
  controller.abort();
  await assert.rejects(pending);
});
