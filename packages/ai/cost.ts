/**
 * @chitva-ai/ai — cost controls for the Gemini pipeline (ADR-0003).
 *
 * Three concerns, kept separate from the synthesis logic:
 *   1. Configuration: which models and thinking levels to use, read from the
 *      environment so production cost can change without a code release.
 *   2. Error classification: a spend cap or billing block is NOT transient;
 *      retrying it only multiplies failed calls and delays the user.
 *   3. Token accounting: every successful call reports its token usage so cost
 *      decisions rest on measurements, not guesses.
 *
 * Server-only module.
 */

import { ThinkingLevel } from '@google/genai';

/* ── Configuration ──────────────────────────────────────────────────────── */

export const DEFAULT_PRIMARY_MODEL = 'gemini-4-hydrogen';
export const DEFAULT_FALLBACK_MODEL = 'gemini-3.1-flash-lite';

export interface AiCostConfig {
  primaryModel: string;
  fallbackModel: string;
  primaryThinking: ThinkingLevel;
  fallbackThinking: ThinkingLevel;
  /** Retry the primary model once on transient errors (429 rate limit, 503). */
  retryPrimary: boolean;
}

const THINKING: Record<string, ThinkingLevel> = {
  minimal: ThinkingLevel.MINIMAL,
  low: ThinkingLevel.LOW,
  medium: ThinkingLevel.MEDIUM,
  high: ThinkingLevel.HIGH,
};

function thinking(value: string | undefined, fallback: ThinkingLevel): ThinkingLevel {
  return (value && THINKING[value.trim().toLowerCase()]) || fallback;
}

/**
 * Environment variables (all optional; defaults preserve current behaviour):
 *   CHITVA_AI_SYNTHESIS_MODEL   primary model          (default gemini-4-hydrogen)
 *   CHITVA_AI_FALLBACK_MODEL    fallback model         (default gemini-3.1-flash-lite)
 *   CHITVA_AI_THINKING          primary thinking level: minimal|low|medium|high (default low)
 *   CHITVA_AI_RETRY_PRIMARY     "false" to skip the second primary attempt
 *
 * Economy profile (switch only after `npm run eval` shows parity):
 *   CHITVA_AI_SYNTHESIS_MODEL=gemini-3.1-flash-lite CHITVA_AI_THINKING=minimal
 */
export function readCostConfig(env: NodeJS.ProcessEnv = process.env): AiCostConfig {
  return {
    primaryModel: env.CHITVA_AI_SYNTHESIS_MODEL?.trim() || DEFAULT_PRIMARY_MODEL,
    fallbackModel: env.CHITVA_AI_FALLBACK_MODEL?.trim() || DEFAULT_FALLBACK_MODEL,
    primaryThinking: thinking(env.CHITVA_AI_THINKING, ThinkingLevel.LOW),
    fallbackThinking: ThinkingLevel.MINIMAL,
    retryPrimary: env.CHITVA_AI_RETRY_PRIMARY?.trim().toLowerCase() !== 'false',
  };
}

/* ── Error classification ───────────────────────────────────────────────── */

export type GeminiFailure = 'spend_cap' | 'transient' | 'other';

/**
 * spend_cap: project spend cap reached, billing disabled, or daily quota gone.
 *            Retrying cannot succeed until a human changes billing, so the
 *            pipeline stops immediately.
 * transient: rate limits (429 without a billing cause) and overload (503).
 *            A retry or a different model may succeed.
 */
export function classifyGeminiError(err: unknown): GeminiFailure {
  const msg = err instanceof Error ? err.message : String(err);
  if (
    /spend(ing)?\s*cap|billing|exceeded your current quota|quota exceeded.*(per day|daily)|prepay|credits? (are )?(exhausted|depleted)/i.test(
      msg
    )
  ) {
    return 'spend_cap';
  }
  if (/\b(429|503)\b|UNAVAILABLE|RESOURCE_EXHAUSTED|HIGH DEMAND|rate limit/i.test(msg)) {
    return 'transient';
  }
  return 'other';
}

/* ── Token accounting ───────────────────────────────────────────────────── */

export interface TokenUsage {
  promptTokens: number;
  outputTokens: number;
  thinkingTokens: number;
  totalTokens: number;
}

/** Shape of `response.usageMetadata` from the Gen AI SDK (subset). */
export interface UsageMetadataLike {
  promptTokenCount?: number;
  candidatesTokenCount?: number;
  thoughtsTokenCount?: number;
  totalTokenCount?: number;
}

export function toTokenUsage(meta: UsageMetadataLike | undefined): TokenUsage | undefined {
  if (!meta) return undefined;
  const promptTokens = meta.promptTokenCount ?? 0;
  const outputTokens = meta.candidatesTokenCount ?? 0;
  const thinkingTokens = meta.thoughtsTokenCount ?? 0;
  return {
    promptTokens,
    outputTokens,
    thinkingTokens,
    totalTokens: meta.totalTokenCount ?? promptTokens + outputTokens + thinkingTokens,
  };
}
