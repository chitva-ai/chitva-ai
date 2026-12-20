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
import {
  classifyGeminiError,
  DEFAULT_FALLBACK_MODEL,
  DEFAULT_PRIMARY_MODEL,
  readCostConfig,
  toTokenUsage,
  type AiCostConfig,
  type TokenUsage,
  type UsageMetadataLike,
} from './cost';
import { UNLIMITED_GATE, type ProviderCallGate } from './limits';
import type {
  EdgeRelation,
  GraphDeltaOp,
  NodeKind,
  SemanticEdge,
  ThoughtNode,
} from '../core/schema';

/** Default primary model; override with CHITVA_AI_SYNTHESIS_MODEL (see cost.ts). */
export const SYNTHESIS_MODEL = DEFAULT_PRIMARY_MODEL;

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

/**
 * How often the server had to fill in or drop model output. Non-zero values
 * mean the model ignored the schema; logged per request so prompt/schema
 * regressions show up in Cloud Logging, not just in evals.
 */
export interface OutputDiagnostics {
  kindDefaulted: number;
  relationDefaulted: number;
  confidenceDefaulted: number;
  summaryMissing: number;
  dropped: number;
}

export interface SynthesizeTurnResponse {
  deltas: GraphDeltaOp[];
  model: string;
  latencyMs: number;
  /** Token usage of the successful call (absent if the provider omits it). */
  usage?: TokenUsage;
  diagnostics?: OutputDiagnostics;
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

const KINDS = ['concept', 'decision', 'question', 'evidence', 'action', 'insight'];
const RELATIONS = [
  'supports',
  'contradicts',
  'branches_from',
  'resolves',
  'depends_on',
  'relates_to',
];

const str = (description: string, extra: Partial<Schema> = {}): Schema => ({
  type: Type.STRING,
  description,
  ...extra,
});
const confidence: Schema = {
  type: Type.NUMBER,
  description: 'Your calibrated extraction confidence, 0.5 (speculative) to 1.0 (explicitly stated).',
};

/**
 * One variant per op, each with its own `required` list. The previous flat
 * schema required only `op`; the model then omitted kind/summary/confidence/
 * relation and the normalizer silently defaulted them (eval baseline
 * 2026-12-02: 0% summaries, 0% model confidence, every node "concept").
 */
export const DELTA_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    deltas: {
      type: Type.ARRAY,
      description: 'Ordered graph delta operations (1 to 4 concise, high-signal operations).',
      items: {
        anyOf: [
          {
            type: Type.OBJECT,
            description: 'Add a new node to the map.',
            properties: {
              op: str('Operation.', { enum: ['ADD_NODE'] }),
              tempId: str('Temporary id like "tmp_1" so edges in this batch can reference the node.'),
              kind: str('Semantic kind (see rules).', { enum: KINDS }),
              title: str('Scannable headline, <= 65 characters, no speaker names or filler.'),
              summary: str('One sentence (<= 160 chars) grounded strictly in the dialogue.'),
              anchorNodeId: str('Optional existing node id to place the new node next to.'),
              confidence,
            },
            required: ['op', 'tempId', 'kind', 'title', 'summary', 'confidence'],
            propertyOrdering: ['op', 'tempId', 'kind', 'title', 'summary', 'anchorNodeId', 'confidence'],
          },
          {
            type: Type.OBJECT,
            description: 'Connect two nodes with a typed relation.',
            properties: {
              op: str('Operation.', { enum: ['PROPOSE_EDGE'] }),
              sourceRef: str('Existing node id or tempId (origin).'),
              targetRef: str('Existing node id or tempId (destination).'),
              relation: str('Typed relation (see rules).', { enum: RELATIONS }),
              label: str('Optional 2-3 word verb label.'),
              confidence,
            },
            required: ['op', 'sourceRef', 'targetRef', 'relation', 'confidence'],
            propertyOrdering: ['op', 'sourceRef', 'targetRef', 'relation', 'label', 'confidence'],
          },
          {
            type: Type.OBJECT,
            description: 'Append detail to an existing ai_suggested node only.',
            properties: {
              op: str('Operation.', { enum: ['MERGE_CONCEPT'] }),
              targetNodeId: str('Existing ai_suggested node id (never human or ai_verified).'),
              appendSummary: str('Concise additional detail to append.'),
            },
            required: ['op', 'targetNodeId', 'appendSummary'],
            propertyOrdering: ['op', 'targetNodeId', 'appendSummary'],
          },
          {
            type: Type.OBJECT,
            description: 'Flag an unresolved question or tension.',
            properties: {
              op: str('Operation.', { enum: ['FLAG_OPEN_QUESTION'] }),
              tempId: str('Optional temporary id.'),
              title: str('The question, <= 80 characters.'),
              summary: str('One sentence on why it matters, grounded in the dialogue.'),
              relatedNodeId: str('Existing node id or tempId the question concerns.'),
              confidence,
            },
            required: ['op', 'title', 'summary', 'confidence'],
            propertyOrdering: ['op', 'tempId', 'title', 'summary', 'relatedNodeId', 'confidence'],
          },
        ],
      },
    },
  },
  required: ['deltas'],
};

export function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new SynthesisError(
      'config',
      'GEMINI_API_KEY is not configured on the server, so AI synthesis is off (the canvas still works). ' +
        'Locally: set it in .env and restart. In Google AI Studio: Settings > Secrets.'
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

export function emptyDiagnostics(): OutputDiagnostics {
  return {
    kindDefaulted: 0,
    relationDefaulted: 0,
    confidenceDefaulted: 0,
    summaryMissing: 0,
    dropped: 0,
  };
}

export function normalizeRawDeltas(
  rawDeltas: RawGeminiDelta[],
  sourceTurnIds: string[],
  diag: OutputDiagnostics = emptyDiagnostics()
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
      if (kind !== item.kind) diag.kindDefaulted++;
      if (!item.summary?.trim()) diag.summaryMissing++;
      if (typeof item.confidence !== 'number') diag.confidenceDefaulted++;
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
      if (!item.summary?.trim()) diag.summaryMissing++;
      if (typeof item.confidence !== 'number') diag.confidenceDefaulted++;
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
      if (relation !== item.relation) diag.relationDefaulted++;
      if (typeof item.confidence !== 'number') diag.confidenceDefaulted++;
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
    } else {
      diag.dropped++;
    }
  }
  return result;
}

const FALLBACK_FLASH_MODEL = DEFAULT_FALLBACK_MODEL;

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
  return classifyGeminiError(err) === 'transient';
}

/** Shown to users when the AI budget is exhausted. Never leak provider text. */
export const BUDGET_PAUSED_MESSAGE =
  'AI suggestions are paused for now because the usage limit was reached. Your map still works; please try again later.';

/** Shown when our own daily call budget (CHITVA_AI_DAILY_BUDGET) is spent. */
export const DAILY_LIMIT_MESSAGE =
  'AI suggestions are paused for today because the shared usage limit was reached. Your map still works.';

/** Failure classes the HTTP layer maps to status codes (503 / 429 / 504 / 502). */
export type SynthesisErrorKind = 'config' | 'budget' | 'limited' | 'timeout' | 'upstream' | 'parse';

export class SynthesisError extends Error {
  constructor(
    readonly kind: SynthesisErrorKind,
    message: string,
    /** Seconds until a retry can succeed (set for 'limited'). */
    readonly retryAfterSec?: number
  ) {
    super(message);
    this.name = 'SynthesisError';
  }
}

/** The slice of the Gen AI SDK this module uses — injectable for tests. */
export interface GenerateContentClient {
  models: {
    generateContent(
      params: GenerateContentParameters
    ): Promise<{ text?: string; usageMetadata?: UsageMetadataLike }>;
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
export function buildAttempts(config: AiCostConfig): SynthesisAttempt[] {
  const primary = { model: config.primaryModel, thinkingLevel: config.primaryThinking, timeoutMs: 20_000 };
  const attempts: SynthesisAttempt[] = [{ ...primary, delayMs: 0 }];
  if (config.retryPrimary) attempts.push({ ...primary, delayMs: 700 });
  if (config.fallbackModel !== config.primaryModel) {
    attempts.push({
      model: config.fallbackModel,
      thinkingLevel: config.fallbackThinking,
      delayMs: 500,
      timeoutMs: 12_000,
    });
  }
  return attempts;
}

/** Resolved once at start-up from the environment (see cost.ts). */
export const DEFAULT_ATTEMPTS: SynthesisAttempt[] = buildAttempts(readCostConfig());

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
  op = 'synthesize',
  gate: ProviderCallGate = UNLIMITED_GATE,
  /** Structured-output schema; the map's delta schema unless a caller (the stage) needs its own. */
  responseSchema: Schema = DELTA_RESPONSE_SCHEMA
): Promise<{ text: string; model: string; attempt: number; usage?: TokenUsage }> {
  let lastError: unknown;
  let timedOutModel: string | undefined;

  for (const [index, attempt] of attempts.entries()) {
    if (attempt.model === timedOutModel) continue;
    if (attempt.delayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, attempt.delayMs));
    }
    // Every provider call (primary, retry, fallback) spends one slot of the
    // global daily budget; reserve it only when the call is about to be sent.
    const slot = gate.reserveProviderCall();
    if (!slot.allowed) {
      logEvent('WARNING', 'ai_daily_budget_reached', { op, model: attempt.model, attempt: index + 1 });
      throw new SynthesisError('limited', DAILY_LIMIT_MESSAGE, slot.retryAfterSec);
    }
    const startedAt = Date.now();
    try {
      const response = await ai.models.generateContent({
        model: attempt.model,
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema,
          thinkingConfig: { thinkingLevel: attempt.thinkingLevel },
          abortSignal: AbortSignal.timeout(attempt.timeoutMs),
        },
      });
      const text = (response.text ?? '').trim();
      if (!text) {
        throw new SynthesisError('upstream', 'Gemini returned an empty synthesis response.');
      }
      return {
        text,
        model: attempt.model,
        attempt: index + 1,
        usage: toTokenUsage(response.usageMetadata),
      };
    } catch (err) {
      lastError = err;
      if (classifyGeminiError(err) === 'spend_cap') {
        // Billing/spend-cap blocks cannot succeed on retry or on another model
        // in the same project: stop now instead of multiplying failed calls.
        logEvent('ERROR', 'gemini_budget_exhausted', {
          op,
          model: attempt.model,
          attempt: index + 1,
          error: extractReadableGeminiError(err).slice(0, 300),
        });
        throw new SynthesisError('budget', BUDGET_PAUSED_MESSAGE);
      }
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
  ai: GenerateContentClient = createGeminiClient(),
  gate: ProviderCallGate = UNLIMITED_GATE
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
6. Respect dismissedTitles — never re-propose concepts similar to dismissed titles.
7. Choose kind precisely: "evidence" = data, measurements, results or facts offered as proof; "action" = a task, ideally with owner/deadline; "decision" = a commitment the group made; "question" = something unresolved; "insight" = a non-obvious synthesis; "concept" only when none of these fit.
8. Choose relation precisely: "contradicts" when the turn argues against, risks or offers an alternative to an existing node; "supports" when it adds evidence for it; "depends_on" for prerequisites; "resolves" when it answers a question; "relates_to" only as a last resort.
9. Every ADD_NODE and FLAG_OPEN_QUESTION needs a one-sentence summary and your own calibrated confidence.`;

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
  );

  const { text, model, usage } = await generateStructuredDeltas(
    ai,
    systemInstruction,
    prompt,
    DEFAULT_ATTEMPTS,
    'synthesize',
    gate
  );

  let parsed: { deltas?: RawGeminiDelta[] };
  try {
    parsed = JSON.parse(text) as { deltas?: RawGeminiDelta[] };
  } catch {
    throw new SynthesisError('parse', 'Failed to parse structured JSON deltas from Gemini.');
  }

  const diagnostics = emptyDiagnostics();
  const deltas = normalizeRawDeltas(parsed.deltas ?? [], [req.turnId], diagnostics);
  return {
    deltas,
    model,
    latencyMs: Date.now() - startedAt,
    diagnostics,
    usage,
  };
}

/**
 * Analyzes the entire current graph to surface 1–3 high-signal cross-connections,
 * hidden tensions, or blind-spot open questions as AI-suggested drafts.
 */
export async function synthesizeGraphInsights(
  context: CompactGraphContext,
  ai: GenerateContentClient = createGeminiClient(),
  gate: ProviderCallGate = UNLIMITED_GATE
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
  );

  const { text, model, usage } = await generateStructuredDeltas(
    ai,
    systemInstruction,
    prompt,
    DEFAULT_ATTEMPTS,
    'insights',
    gate
  );

  let parsed: { deltas?: RawGeminiDelta[] };
  try {
    parsed = JSON.parse(text) as { deltas?: RawGeminiDelta[] };
  } catch {
    throw new SynthesisError('parse', 'Failed to parse structured JSON insight deltas from Gemini.');
  }

  const diagnostics = emptyDiagnostics();
  const deltas = normalizeRawDeltas(parsed.deltas ?? [], [], diagnostics);
  return {
    deltas,
    model,
    latencyMs: Date.now() - startedAt,
    diagnostics,
    usage,
  };
}
