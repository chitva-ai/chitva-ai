import type { CanvasSnapshot, GraphDeltaOp } from '../../packages/core';

export interface SynthesisResult {
  deltas: GraphDeltaOp[];
  model: string;
  latencyMs: number;
}

function buildCompactContext(snapshot: CanvasSnapshot) {
  return {
    sessionTitle: snapshot.session.title,
    nodes: snapshot.nodes.map((n) => ({
      id: n.id,
      kind: n.kind,
      title: n.title,
      summary: n.summary,
      authorship: n.authorship,
    })),
    edges: snapshot.edges.map((e) => ({
      sourceId: e.sourceId,
      targetId: e.targetId,
      relation: e.relation,
      label: e.label,
    })),
    dismissedTitles: snapshot.session.dismissedTitles,
  };
}

export async function requestTurnSynthesis(params: {
  turnId: string;
  speaker: string;
  text: string;
  snapshot: CanvasSnapshot;
}): Promise<SynthesisResult> {
  const res = await fetch('/api/synthesize', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      turnId: params.turnId,
      speaker: params.speaker,
      text: params.text,
      context: buildCompactContext(params.snapshot),
    }),
  });

  const data = (await res.json().catch(() => ({}))) as Partial<SynthesisResult> & {
    error?: string;
    kind?: string;
  };

  if (!res.ok) {
    throw new Error(
      data.error || `Synthesis request failed with status ${res.status}.`,
      { cause: data.kind }
    );
  }

  return {
    deltas: Array.isArray(data.deltas) ? data.deltas : [],
    model: data.model || 'gemini-4-hydrogen',
    latencyMs: typeof data.latencyMs === 'number' ? data.latencyMs : 0,
  };
}

export async function requestGraphInsights(
  snapshot: CanvasSnapshot
): Promise<SynthesisResult> {
  const res = await fetch('/api/synthesize/insights', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      context: buildCompactContext(snapshot),
    }),
  });

  const data = (await res.json().catch(() => ({}))) as Partial<SynthesisResult> & {
    error?: string;
    kind?: string;
  };

  if (!res.ok) {
    throw new Error(
      data.error || `Insight synthesis failed with status ${res.status}.`,
      { cause: data.kind }
    );
  }

  return {
    deltas: Array.isArray(data.deltas) ? data.deltas : [],
    model: data.model || 'gemini-4-hydrogen',
    latencyMs: typeof data.latencyMs === 'number' ? data.latencyMs : 0,
  };
}

/** Whether the AI was held back by a usage limit, rather than broken. The kinds are the server's (server.ts). */
export function wasLimited(err: unknown): boolean {
  return err instanceof Error && (err.cause === 'rate_limited' || err.cause === 'budget');
}
