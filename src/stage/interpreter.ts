/**
 * Chooses who interprets an input: Gemini through the server, or the
 * deterministic demo interpreter in the browser. In `auto` mode the stage
 * never stops drawing because AI is unavailable: it falls back to the demo
 * interpreter and says so.
 */

import {
  interpretLocally,
  sanitizeInterpretation,
  summarizeScene,
  type CreativeBrief,
  type Interpretation,
  type InterpreterMode,
  type SceneGraph,
} from '../../packages/stage';

export type AiAvailability = 'unknown' | 'available' | 'unavailable';

export interface InterpretOutcome {
  interpretation: Interpretation;
  source: 'ai' | 'demo';
  /** Why the demo interpreter drew this turn in auto mode. */
  fallback?: string;
  /** Set when AI should not be tried again this session (no key, budget spent). */
  disableAi?: boolean;
}

class StageApiError extends Error {
  constructor(
    readonly status: number,
    readonly kind: string,
    message: string
  ) {
    super(message);
  }
}

async function requestInterpretation(text: string, brief: CreativeBrief, scene: SceneGraph, signal?: AbortSignal): Promise<Interpretation> {
  const res = await fetch('/api/stage/interpret', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, brief, scene: summarizeScene(scene) }),
    signal,
  });
  const data = (await res.json().catch(() => ({}))) as { interpretation?: unknown; error?: string; kind?: string };
  if (!res.ok) throw new StageApiError(res.status, data.kind ?? 'upstream', data.error ?? `Interpretation failed (${res.status}).`);
  // Validate again here: the browser never trusts what comes over the wire.
  return sanitizeInterpretation(data.interpretation).interpretation;
}

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * How long a live talk waits for Gemini before the demo interpreter draws the
 * line instead. The server's retry ladder can take ~35 s, far too long for a
 * speaker standing in front of an audience.
 */
export const AI_DEADLINE_MS = 15_000;

class DeadlineError extends Error {}

/** Aborts the request when the caller cancels or the deadline passes, and says which. */
async function withDeadline<T>(run: (signal: AbortSignal) => Promise<T>, ms: number, outer?: AbortSignal): Promise<T> {
  const controller = new AbortController();
  let expired = false;
  const timer = setTimeout(() => {
    expired = true;
    controller.abort();
  }, ms);
  const forward = () => controller.abort();
  outer?.addEventListener('abort', forward, { once: true });
  try {
    return await run(controller.signal);
  } catch (err) {
    if (expired && !outer?.aborted) throw new DeadlineError('deadline');
    throw err;
  } finally {
    clearTimeout(timer);
    outer?.removeEventListener('abort', forward);
  }
}

export async function interpretInput(
  text: string,
  brief: CreativeBrief,
  scene: SceneGraph,
  mode: InterpreterMode,
  ai: AiAvailability,
  signal?: AbortSignal,
  deadlineMs = AI_DEADLINE_MS
): Promise<InterpretOutcome> {
  const local = async (fallback?: string, disableAi?: boolean): Promise<InterpretOutcome> => {
    // A short beat so "interpreting" registers; the demo interpreter is instant.
    await pause(fallback ? 0 : 320);
    return { interpretation: interpretLocally(text, brief, scene), source: 'demo', fallback, disableAi };
  };
  if (mode === 'demo' || ai === 'unavailable') return local();
  try {
    const interpretation = await withDeadline((s) => requestInterpretation(text, brief, scene, s), deadlineMs, signal);
    if (interpretation.ops.length === 0) return local('Gemini returned nothing drawable, so the demo interpreter drew this line.');
    return { interpretation, source: 'ai' };
  } catch (err) {
    if (signal?.aborted) throw err;
    if (err instanceof DeadlineError) return local('Gemini took too long, so the demo interpreter drew this line.');
    if (err instanceof StageApiError) {
      if (err.kind === 'config') return local('Gemini is not configured on this server, so the demo interpreter is drawing.', true);
      if (err.kind === 'budget') return local('AI is paused (budget reached), so the demo interpreter is drawing.', true);
      if (err.kind === 'rate_limited') return local('AI is busy (rate limit), so the demo interpreter drew this line.');
      if (err.kind === 'timeout') return local('Gemini took too long, so the demo interpreter drew this line.');
      return local('Gemini could not interpret this line, so the demo interpreter drew it.');
    }
    return local('The server could not be reached, so the demo interpreter is drawing.');
  }
}
