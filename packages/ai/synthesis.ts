/**
 * @chitva-ai/ai — Server-Side Gemini Cognitive Synthesis Pipeline
 *
 * Transforms live dialogue turns or graph snapshots into strictly typed,
 * deterministic JSON deltas (`ADD_NODE`, `PROPOSE_EDGE`, `MERGE_CONCEPT`,
 * `FLAG_OPEN_QUESTION`).
 *
 * Server-only module: never imported into client bundles.
 */

import {
  GoogleGenAI,
  ThinkingLevel,
  Type,
  type GenerateContentParameters,
  type Schema,
} from '@google/genai';
import { logEvent } from './log';
import type {
  EdgeRelation,
  GraphDeltaOp,
  NodeKind,
  SemanticEdge,
  ThoughtNode,
} from '../core/schema';

export const SYNTHESIS_MODEL = 'gemini-4-hydrogen';

export interface CompactGraphContext {
  sessionTitle: string;
  nodes: Pick<ThoughtNode, 'id' | 'kind' | 'title' | 'summary' | 'authorship'>[];
  edges: Pick<SemanticEdge, 'sourceId' | 'targetId' | 'relation' | 'label'>[];
  dismissedTitles: string[];
}

export interface SynthesizeTurnRequest {
  turnId: string;
  speaker: string;
  text: string;
  context: CompactGraphContext;
}

export interface SynthesizeTurnResponse {
  deltas: GraphDeltaOp[];
  model: string;
  latencyMs: number;
}

interface RawGeminiDelta {
  op: 'ADD_NODE' | 'PROPOSE_EDGE' | 'MERGE_CONCEPT' | 'FLAG_OPEN_QUESTION';
  tempId?: string;
  kind?: NodeKind;
  title?: string;
  summary?: string;
  anchorNodeId?: string;
  targetNodeId?: string;
  appendSummary?: string;
  sourceRef?: string;
  targetRef?: string;
  relation?: EdgeRelation;
  label?: string;
  relatedNodeId?: string;
  confidence?: number;
}

const DELTA_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    deltas: {
      type: Type.ARRAY,
      description:
        'Ordered list of deterministic graph delta operations (1 to 4 concise, high-signal operations).',
      items: {
        type: Type.OBJECT,
        properties: {
          op: {
            type: Type.STRING,
            enum: [
              'ADD_NODE',
              'PROPOSE_EDGE',
              'MERGE_CONCEPT',
              'FLAG_OPEN_QUESTION',
            ],
            description: 'The deterministic graph delta operation type.',
          },
          tempId: {
            type: Type.STRING,
            description:
              'Temporary identifier (e.g. "tmp_1") for newly added nodes so PROPOSE_EDGE in the same batch can reference them.',
          },
          kind: {
            type: Type.STRING,
            enum: [
              'concept',
              'decision',
              'question',
              'evidence',
              'action',
              'insight',
            ],
            description: 'Semantic kind for ADD_NODE.',
          },
          title: {
            type: Type.STRING,
            description:
              'Concise, scannable headline (<= 72 chars) for ADD_NODE or FLAG_OPEN_QUESTION.',
          },
          summary: {
            type: Type.STRING,
            description:
              'Distilled 1-sentence context (<= 160 chars) grounded strictly in the dialogue.',
          },
          anchorNodeId: {
            type: Type.STRING,
            description:
              'Existing node ID to position a new ADD_NODE adjacent to.',
          },
          targetNodeId: {
            type: Type.STRING,
            description:
              'Existing ai_suggested node ID for MERGE_CONCEPT (never target human-authored nodes).',
          },
          appendSummary: {
            type: Type.STRING,
            description:
              'Concise additional detail to append for MERGE_CONCEPT.',
          },
          sourceRef: {
            type: Type.STRING,
            description:
              'Existing node ID or tempId for PROPOSE_EDGE origin.',
          },
          targetRef: {
            type: Type.STRING,
            description:
              'Existing node ID or tempId for PROPOSE_EDGE destination.',
          },
          relation: {
            type: Type.STRING,
            enum: [
              'supports',
              'contradicts',
              'branches_from',
              'resolves',
              'depends_on',
              'relates_to',
            ],
            description: 'Typed semantic relationship for PROPOSE_EDGE.',
          },
          label: {
            type: Type.STRING,
            description:
              'Optional short verb label (2-3 words max) for PROPOSE_EDGE.',
          },
          relatedNodeId: {
            type: Type.STRING,
            description:
              'Existing node ID or tempId related to FLAG_OPEN_QUESTION.',
          },
          confidence: {
            type: Type.NUMBER,
            description: 'Extraction confidence between 0.5 and 1.0.',
          },
        },
        required: ['op'],
      },
    },
  },
  required: ['deltas'],
};

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new SynthesisError(
      'config',
      'GEMINI_API_KEY is not configured on the server. Add a valid Gemini API key in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function normalizeRawDeltas(
  rawDeltas: RawGeminiDelta[],
  sourceTurnIds: string[]
): GraphDeltaOp[] {
  const validKinds = new Set<NodeKind>([
    'concept',
    'decision',
    'question',
    'evidence',
    'action',
    'insight',
  ]);
  const validRelations = new Set<EdgeRelation>([
    'supports',
    'contradicts',
    'branches_from',
    'resolves',
    'depends_on',
    'relates_to',
  ]);

  const result: GraphDeltaOp[] = [];
  for (const item of rawDeltas) {
    if (!item || typeof item.op !== 'string') continue;

    if (item.op === 'ADD_NODE' && item.title) {
      const kind: NodeKind =
        item.kind && validKinds.has(item.kind) ? item.kind : 'concept';
      result.push({
        op: 'ADD_NODE',
        tempId: item.tempId,
        kind,
        title: item.title.trim().slice(0, 80),
        summary: item.summary?.trim().slice(0, 220),
        anchorNodeId: item.anchorNodeId,
        confidence:
          typeof item.confidence === 'number'
            ? Math.min(1, Math.max(0.4, item.confidence))
            : 0.85,
        sourceTurnIds,
      });
    } else if (item.op === 'FLAG_OPEN_QUESTION' && item.title) {
      result.push({
        op: 'FLAG_OPEN_QUESTION',
        tempId: item.tempId,
        title: item.title.trim().slice(0, 90),
        summary: item.summary?.trim().slice(0, 220),
        relatedNodeId: item.relatedNodeId || item.anchorNodeId,
        confidence:
          typeof item.confidence === 'number'
            ? Math.min(1, Math.max(0.4, item.confidence))
            : 0.82,
        sourceTurnIds,
      });
    } else if (
      item.op === 'PROPOSE_EDGE' &&
      item.sourceRef &&
      item.targetRef
    ) {
      const relation: EdgeRelation =
        item.relation && validRelations.has(item.relation)
          ? item.relation
          : 'relates_to';
      result.push({
        op: 'PROPOSE_EDGE',
        sourceRef: item.sourceRef,
        targetRef: item.targetRef,
        relation,
        label: item.label?.trim().slice(0, 32),
        confidence:
          typeof item.confidence === 'number'
            ? Math.min(1, Math.max(0.4, item.confidence))
            : 0.82,
        sourceTurnIds,
      });
    } else if (
      item.op === 'MERGE_CONCEPT' &&
      item.targetNodeId &&
      item.appendSummary
    ) {
      result.push({
        op: 'MERGE_CONCEPT',
        targetNodeId: item.targetNodeId,
        appendSummary: item.appendSummary.trim().slice(0, 180),
        sourceTurnIds,
      });
    }
  }
  return result;
}

const FALLBACK_FLASH_MODEL = 'gemini-3.1-flash-lite';

function extractReadableGeminiError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  try {
    const parsed = JSON.parse(raw) as {
      error?: { message?: string; code?: number; status?: string };
    };
    if (parsed?.error?.message) {
      return parsed.error.message;
    }
  } catch {
    // not raw JSON
  }
  const jsonStart = raw.indexOf('{"error"');
  if (jsonStart >= 0) {
    try {
      const parsed = JSON.parse(raw.slice(jsonStart)) as {
        error?: { message?: string };
      };
      if (parsed?.error?.message) return parsed.error.message;
    } catch {
      // fall through
    }
  }
  return raw;
}

function isTransientError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err)).toUpperCase();
  return (
    msg.includes('503') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('HIGH DEMAND')
  );
}

/** Failure classes the HTTP layer maps to status codes (503 / 504 / 502). */
export type SynthesisErrorKind = 'config' | 'timeout' | 'upstream' | 'parse';

export class SynthesisError extends Error {
  constructor(
    readonly kind: SynthesisErrorKind,
    message: string
  ) {
    super(message);
    this.name = 'SynthesisError';
  }
}

/** The slice of the Gen AI SDK this module uses — injectable for tests. */
export interface GenerateContentClient {
  models: {
    generateContent(params: GenerateContentParameters): Promise<{ text?: string }>;
  };
}

export interface SynthesisAttempt {
  model: string;
  thinkingLevel: ThinkingLevel;
  delayMs: number;
  timeoutMs: number;
}

/**
 * Retry ladder. Worst case is bounded (~20s + 12s + delays) instead of the
 * unbounded 200s+ waits observed in prod logs on 2026-11-27.
 * A timeout skips the remaining attempts on the same model: a model that just
 * took 20s is unlikely to be fast on an immediate retry.
 */
export const DEFAULT_ATTEMPTS: SynthesisAttempt[] = [
  { model: SYNTHESIS_MODEL, thinkingLevel: ThinkingLevel.LOW, delayMs: 0, timeoutMs: 20_000 },
  { model: SYNTHESIS_MODEL, thinkingLevel: ThinkingLevel.LOW, delayMs: 700, timeoutMs: 20_000 },
  { model: FALLBACK_FLASH_MODEL, thinkingLevel: ThinkingLevel.MINIMAL, delayMs: 500, timeoutMs: 12_000 },
];

function isTimeoutError(err: unknown): boolean {
  if (err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError')) {
    return true;
  }
  const msg = err instanceof Error ? err.message : String(err);
  return /aborted|timed? ?out|DEADLINE_EXCEEDED/i.test(msg);
}

export async function generateStructuredDeltas(
  ai: GenerateContentClient,
  systemInstruction: string,
  prompt: string,
  attempts: SynthesisAttempt[] = DEFAULT_ATTEMPTS,
  op = 'synthesize'
): Promise<{ text: string; model: string; attempt: number }> {
  let lastError: unknown;
  let timedOutModel: string | undefined;

  for (const [index, attempt] of attempts.entries()) {
    if (attempt.model === timedOutModel) continue;
    if (attempt.delayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, attempt.delayMs));
    }
    const startedAt = Date.now();
    try {
      const response = await ai.models.generateContent({
        model: attempt.model,
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: DELTA_RESPONSE_SCHEMA,
          thinkingConfig: { thinkingLevel: attempt.thinkingLevel },
          abortSignal: AbortSignal.timeout(attempt.timeoutMs),
        },
      });
      const text = (response.text ?? '').trim();
      if (!text) {
        throw new SynthesisError('upstream', 'Gemini returned an empty synthesis response.');
      }
      return { text, model: attempt.model, attempt: index + 1 };
    } catch (err) {
      lastError = err;
      const timedOut = isTimeoutError(err);
      const transient = timedOut || isTransientError(err);
      logEvent('WARNING', 'gemini_attempt_failed', {
        op,
        model: attempt.model,
        attempt: index + 1,
        elapsedMs: Date.now() - startedAt,
        timedOut,
        transient,
        error: extractReadableGeminiError(err).slice(0, 300),
      });
      if (timedOut) {
        timedOutModel = attempt.model;
        continue;
      }
      if (!transient) {
        throw new SynthesisError('upstream', extractReadableGeminiError(err));
      }
    }
  }

  if (isTimeoutError(lastError)) {
    throw new SynthesisError('timeout', 'Gemini synthesis timed out. Please try again.');
  }
  throw new SynthesisError('upstream', extractReadableGeminiError(lastError));
}

/**
 * Extracts deterministic graph deltas from a single live dialogue turn.
 */
export async function synthesizeDialogueTurn(
  req: SynthesizeTurnRequest,
  ai: GenerateContentClient = createGeminiClient()
): Promise<SynthesizeTurnResponse> {
  const startedAt = Date.now();

  const compactNodes = req.context.nodes.slice(-30).map((n) => ({
    id: n.id,
    kind: n.kind,
    title: n.title,
    authorship: n.authorship,
  }));

  const systemInstruction = `You are the cognitive synthesis engine for Chitváài Map.
Your role is quiet human intelligence amplification: extract crisp, non-redundant spatial graph deltas from a live conversation turn.

Rules:
1. Emit 1 to 4 deterministic JSON deltas (ADD_NODE, PROPOSE_EDGE, MERGE_CONCEPT, FLAG_OPEN_QUESTION).
2. Keep titles razor-sharp, architectural, and scannable (<= 65 characters). Avoid generic filler or hype.
3. Prefer connecting new nodes to existing relevant nodes via PROPOSE_EDGE (using exact existing node IDs or the tempId you assigned in ADD_NODE).
4. Detect tensions explicitly: when a speaker raises a trade-off or conflict against an existing idea, emit a PROPOSE_EDGE with relation "contradicts" or a FLAG_OPEN_QUESTION.
5. NEVER issue MERGE_CONCEPT targeting a node whose authorship is "human" or "ai_verified"; only merge into "ai_suggested" nodes, or propose a connected new node instead.
6. Respect dismissedTitles — never re-propose concepts similar to dismissed titles.`;

  const prompt = JSON.stringify(
    {
      sessionTitle: req.context.sessionTitle,
      existingNodes: compactNodes,
      dismissedTitles: req.context.dismissedTitles,
      incomingTurn: {
        speaker: req.speaker,
        text: req.text,
      },
    },
    null,
    2
  );

  const { text, model } = await generateStructuredDeltas(
    ai,
    systemInstruction,
    prompt
  );

  let parsed: { deltas?: RawGeminiDelta[] };
  try {
    parsed = JSON.parse(text) as { deltas?: RawGeminiDelta[] };
  } catch {
    throw new SynthesisError('parse', 'Failed to parse structured JSON deltas from Gemini.');
  }

  const deltas = normalizeRawDeltas(parsed.deltas ?? [], [req.turnId]);
  return {
    deltas,
    model,
    latencyMs: Date.now() - startedAt,
  };
}

/**
 * Analyzes the entire current graph to surface 1–3 high-signal cross-connections,
 * hidden tensions, or blind-spot open questions as AI-suggested drafts.
 */
export async function synthesizeGraphInsights(
  context: CompactGraphContext,
  ai: GenerateContentClient = createGeminiClient()
): Promise<SynthesizeTurnResponse> {
  const startedAt = Date.now();

  const systemInstruction = `You are the systems-thinking synthesis partner for Chitváài Map.
Inspect the existing 2D knowledge graph and propose 1 to 3 genuinely valuable structural observations:
- An "insight" node (ADD_NODE with kind: "insight") bridging two disconnected concepts.
- A hidden tension or trade-off (PROPOSE_EDGE with relation: "contradicts" or FLAG_OPEN_QUESTION).
- Never duplicate existing nodes or dismissed titles. Never use MERGE_CONCEPT on human or ai_verified nodes.`;

  const prompt = JSON.stringify(
    {
      sessionTitle: context.sessionTitle,
      nodes: context.nodes.slice(-35),
      edges: context.edges.slice(-50),
      dismissedTitles: context.dismissedTitles,
    },
    null,
    2
  );

  const { text, model } = await generateStructuredDeltas(
    ai,
    systemInstruction,
    prompt,
    DEFAULT_ATTEMPTS,
    'insights'
  );

  let parsed: { deltas?: RawGeminiDelta[] };
  try {
    parsed = JSON.parse(text) as { deltas?: RawGeminiDelta[] };
  } catch {
    throw new SynthesisError('parse', 'Failed to parse structured JSON insight deltas from Gemini.');
  }

  const deltas = normalizeRawDeltas(parsed.deltas ?? [], []);
  return {
    deltas,
    model,
    latencyMs: Date.now() - startedAt,
  };
}
