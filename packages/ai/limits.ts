/**
 * @chitva-ai/ai — request limits that protect the AI budget (ADR-0003).
 *
 * Fixed-window counters, in memory, per server instance:
 *   - per client per minute  (burst protection)        — counted per HTTP request
 *   - per client per day     (one client cannot drain the budget) — per HTTP request
 *   - all clients per day    (a hard daily ceiling on paid calls) — per PROVIDER
 *     CALL: one request may make up to three Gemini calls (primary, retry,
 *     fallback), and each one reserves a slot just before it is sent.
 *
 * Trade-off: Cloud Run may run several instances, each with its own counters,
 * so the effective ceiling is (limit × instances). That still bounds spend and
 * needs no database; a shared store (Firestore/Redis) can replace this class
 * later without changing callers.
 *
 * Privacy: callers pass an opaque client key (a salted hash of the IP), never
 * the IP itself, and this module never logs.
 *
 * Server-only module.
 */

export interface LimitConfig {
  perClientPerMinute: number;
  perClientPerDay: number;
  globalPerDay: number;
}

export type LimitDecision =
  | { allowed: true }
  | { allowed: false; reason: 'client_minute' | 'client_day' | 'global_day'; retryAfterSec: number };

const MINUTE = 60_000;
const DAY = 86_400_000;

/** A whole number ≥ 1, else the fallback ("0.5" must not become a limit of 0). */
function positiveInt(value: string | undefined, fallback: number): number {
  const n = Math.floor(Number(value));
  return Number.isFinite(n) && n >= 1 ? n : fallback;
}

/**
 * Environment variables (all optional):
 *   CHITVA_AI_RATE_PER_MINUTE   per client, default 12
 *   CHITVA_AI_RATE_PER_DAY      per client, default 200
 *   CHITVA_AI_DAILY_BUDGET      Gemini calls per day, all clients, per instance, default 1000
 */
export function readLimitConfig(env: NodeJS.ProcessEnv = process.env): LimitConfig {
  return {
    perClientPerMinute: positiveInt(env.CHITVA_AI_RATE_PER_MINUTE, 12),
    perClientPerDay: positiveInt(env.CHITVA_AI_RATE_PER_DAY, 200),
    globalPerDay: positiveInt(env.CHITVA_AI_DAILY_BUDGET, 1000),
  };
}

/** Reserves one slot of the global daily budget right before each provider call. */
export interface ProviderCallGate {
  reserveProviderCall(): LimitDecision;
}

/** No budget (tests, scripts). */
export const UNLIMITED_GATE: ProviderCallGate = { reserveProviderCall: () => ({ allowed: true }) };

interface Window {
  start: number;
  count: number;
}

export class RequestLimiter implements ProviderCallGate {
  private readonly minute = new Map<string, Window>();
  private readonly day = new Map<string, Window>();
  private global: Window = { start: 0, count: 0 };

  constructor(
    private readonly config: LimitConfig,
    private readonly now: () => number = Date.now
  ) {}

  /**
   * Admits an HTTP request: checks the per-client limits and records it.
   * The global budget is only checked here (to fail fast when it is spent);
   * it is consumed per provider call by `reserveProviderCall`.
   */
  check(clientKey: string): LimitDecision {
    const t = this.now();
    this.prune(t);

    const g = this.roll(this.global, t, DAY);
    this.global = g;
    if (g.count >= this.config.globalPerDay) {
      return { allowed: false, reason: 'global_day', retryAfterSec: this.secondsLeft(g, t, DAY) };
    }
    const d = this.roll(this.day.get(clientKey), t, DAY);
    if (d.count >= this.config.perClientPerDay) {
      return { allowed: false, reason: 'client_day', retryAfterSec: this.secondsLeft(d, t, DAY) };
    }
    const m = this.roll(this.minute.get(clientKey), t, MINUTE);
    if (m.count >= this.config.perClientPerMinute) {
      return { allowed: false, reason: 'client_minute', retryAfterSec: this.secondsLeft(m, t, MINUTE) };
    }

    d.count++;
    m.count++;
    this.day.set(clientKey, d);
    this.minute.set(clientKey, m);
    return { allowed: true };
  }

  /** Consumes one global slot for a single Gemini call (primary, retry or fallback). */
  reserveProviderCall(): LimitDecision {
    const t = this.now();
    const g = this.roll(this.global, t, DAY);
    this.global = g;
    if (g.count >= this.config.globalPerDay) {
      return { allowed: false, reason: 'global_day', retryAfterSec: this.secondsLeft(g, t, DAY) };
    }
    g.count++;
    return { allowed: true };
  }

  private roll(w: Window | undefined, t: number, span: number): Window {
    return w && t - w.start < span ? w : { start: t, count: 0 };
  }

  private secondsLeft(w: Window, t: number, span: number): number {
    return Math.max(1, Math.ceil((w.start + span - t) / 1000));
  }

  /** Bounded memory: drop expired windows (cheap; maps stay small). */
  private prune(t: number): void {
    if (this.minute.size > 5_000) {
      for (const [k, w] of this.minute) if (t - w.start >= MINUTE) this.minute.delete(k);
    }
    if (this.day.size > 50_000) {
      for (const [k, w] of this.day) if (t - w.start >= DAY) this.day.delete(k);
    }
  }
}
