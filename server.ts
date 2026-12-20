import 'dotenv/config';
import { createHash, randomBytes } from 'crypto';
import { readFileSync } from 'fs';
import express from 'express';
import path from 'path';
import { readCostConfig } from './packages/ai/cost';
import { allGates, readLimitConfig, readStageLimitConfig, RequestLimiter } from './packages/ai/limits';
import { logEvent } from './packages/ai/log';
import {
  SynthesisError,
  synthesizeDialogueTurn,
  synthesizeGraphInsights,
  type CompactGraphContext,
  type SynthesizeTurnResponse,
} from './packages/ai/synthesis';
import { interpretStageTurn } from './packages/ai/stage';
import { LIMITS as STAGE_LIMITS, normalizeBrief } from './packages/stage';
import { sanitizeSceneSummary } from './packages/stage/summary';
import { withStageLinkPreview } from './packages/stage/link-preview';

const PORT = Number(process.env.PORT || 3000);

function validateContext(raw: unknown): CompactGraphContext {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<
    string,
    unknown
  >;
  return {
    sessionTitle:
      typeof obj.sessionTitle === 'string' && obj.sessionTitle.trim()
        ? obj.sessionTitle.trim().slice(0, 140)
        : 'Untitled Spatial Map',
    nodes: Array.isArray(obj.nodes) ? obj.nodes.slice(0, 60) : [],
    edges: Array.isArray(obj.edges) ? obj.edges.slice(0, 100) : [],
    dismissedTitles: Array.isArray(obj.dismissedTitles)
      ? obj.dismissedTitles.filter((t): t is string => typeof t === 'string').slice(0, 40)
      : [],
  };
}

const STATUS_BY_KIND = { config: 503, budget: 503, limited: 429, timeout: 504, upstream: 502, parse: 502 } as const;

/* ── Budget protection (ADR-0003) ─────────────────────────────────────── */

const limitConfig = readLimitConfig();
const limiter = new RequestLimiter(limitConfig);
// The stage counts its own requests and may spend only its share of the daily
// budget; each of its calls also reserves a slot of the shared budget, so total
// spend stays under CHITVA_AI_DAILY_BUDGET (ADR-0009).
const stageLimiter = new RequestLimiter(readStageLimitConfig(limitConfig));
const stageGate = allGates(stageLimiter, limiter);
// Per-process salt: client keys are unlinkable to IPs and across restarts.
const CLIENT_KEY_SALT = randomBytes(16);

function clientKey(req: express.Request): string {
  return createHash('sha256').update(CLIENT_KEY_SALT).update(req.ip ?? 'unknown').digest('hex').slice(0, 16);
}

const LIMIT_MESSAGES = {
  client_minute: 'You are sending requests faster than the AI can keep up. Please wait a moment and try again.',
  client_day: 'You have reached today\'s AI limit for this browser. Your map still works; AI suggestions resume tomorrow.',
  global_day: 'AI suggestions are paused for today because the shared usage limit was reached. Your map still works.',
} as const;

/** Rejects requests over the per-client limits, or when today's call budget is spent. Each Gemini call then reserves its own budget slot (see limits.ts). */
function budgetGuard(requests: RequestLimiter) {
  return (req: express.Request, res: express.Response, next: express.NextFunction): void => {
    const key = clientKey(req);
    const decision = requests.check(key);
    if (decision.allowed) return next();
    logEvent('WARNING', 'rate_limited', { route: req.originalUrl.split('?')[0], reason: decision.reason, client: key, retryAfterSec: decision.retryAfterSec });
    res.setHeader('Retry-After', String(decision.retryAfterSec));
    res.status(429).json({ error: LIMIT_MESSAGES[decision.reason], kind: 'rate_limited' });
  };
}

const aiBudgetGuard = budgetGuard(limiter);
const stageBudgetGuard = budgetGuard(stageLimiter);

/** Maps a synthesis failure to an HTTP response and one structured log line. */
function sendSynthesisError(
  res: express.Response,
  route: string,
  startedAt: number,
  err: unknown,
  /** The stage logs under its own name, so map monitoring of synthesis_failed stays clean. */
  event = 'synthesis_failed'
): void {
  const kind = err instanceof SynthesisError ? err.kind : 'upstream';
  const status = STATUS_BY_KIND[kind];
  const message =
    err instanceof Error ? err.message : 'Unexpected error during Gemini synthesis.';
  logEvent(status === 503 || status === 429 ? 'WARNING' : 'ERROR', event, {
    route,
    status,
    kind,
    latencyMs: Date.now() - startedAt,
    error: message.slice(0, 300),
  });
  if (kind === 'budget') res.setHeader('Retry-After', '3600');
  if (kind === 'limited') {
    // Same response shape as the request guard's 429 (kind: rate_limited).
    res.setHeader('Retry-After', String((err as SynthesisError).retryAfterSec ?? 60));
    res.status(429).json({ error: message, kind: 'rate_limited' });
    return;
  }
  res.status(status).json({ error: message, kind });
}

function logSynthesisOk(route: string, result: SynthesizeTurnResponse, inputChars: number): void {
  logEvent('INFO', 'synthesis_ok', {
    route,
    model: result.model,
    latencyMs: result.latencyMs,
    deltaCount: result.deltas.length,
    inputChars,
    ...result.diagnostics,
    ...result.usage,
  });
}

/** index.html with the stage's link preview, or undefined when there is no build to read. */
function readStagePage(indexPath: string): string | undefined {
  try {
    return withStageLinkPreview(readFileSync(indexPath, 'utf8'));
  } catch {
    return undefined;
  }
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  // Cloud Run sits behind Google's front end: trust X-Forwarded-For for req.ip.
  app.set('trust proxy', true);
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'chitva-ai-map' });
  });

  app.use('/api/synthesize', aiBudgetGuard);

  app.post('/api/synthesize', async (req, res) => {
    const startedAt = Date.now();
    try {
      const { turnId, speaker, text, context } = req.body ?? {};
      if (typeof text !== 'string' || text.trim().length < 4) {
        res.status(400).json({
          error: 'Please enter a dialogue utterance with at least 4 characters.',
        });
        return;
      }

      const result = await synthesizeDialogueTurn({
        turnId: typeof turnId === 'string' ? turnId : `turn_${Date.now()}`,
        speaker:
          typeof speaker === 'string' && speaker.trim()
            ? speaker.trim().slice(0, 60)
            : 'Participant',
        text: text.trim().slice(0, 2000),
        context: validateContext(context),
      }, undefined, limiter);

      logSynthesisOk('/api/synthesize', result, text.length);
      res.json(result);
    } catch (err) {
      sendSynthesisError(res, '/api/synthesize', startedAt, err);
    }
  });

  app.post('/api/synthesize/insights', async (req, res) => {
    const startedAt = Date.now();
    try {
      const context = validateContext(req.body?.context);
      if (context.nodes.length < 2) {
        res.status(400).json({
          error:
            'Add at least 2 nodes to the canvas before surfacing cross-graph insights.',
        });
        return;
      }

      const result = await synthesizeGraphInsights(context, undefined, limiter);
      logSynthesisOk('/api/synthesize/insights', result, context.nodes.length);
      res.json(result);
    } catch (err) {
      sendSynthesisError(res, '/api/synthesize/insights', startedAt, err);
    }
  });

  // Live Art Stage: one input → structured visual ops (never code, never coordinates).
  app.use('/api/stage/interpret', stageBudgetGuard);

  app.post('/api/stage/interpret', async (req, res) => {
    const startedAt = Date.now();
    try {
      const { text, brief, scene } = req.body ?? {};
      if (typeof text !== 'string' || text.trim().length < 2) {
        res.status(400).json({ error: 'Type a line of your talk (at least 2 characters).' });
        return;
      }
      const result = await interpretStageTurn(
        { brief: normalizeBrief(brief), text: text.trim().slice(0, STAGE_LIMITS.inputText), scene: sanitizeSceneSummary(scene) },
        undefined,
        stageGate
      );
      // Metadata only: never the speaker's words or the caption.
      logEvent('INFO', 'stage_interpret_ok', {
        model: result.model,
        latencyMs: result.latencyMs,
        opCount: result.interpretation.ops.length,
        dropped: result.dropped,
        inputChars: text.length,
        ...result.usage,
      });
      res.json(result);
    } catch (err) {
      sendSynthesisError(res, '/api/stage/interpret', startedAt, err, 'stage_interpret_failed');
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    // Dynamic import: vite is only needed in dev, keep it off the prod start path.
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // Resolve from the app root (cwd), not this file: the compiled server lives in build/.
    const distPath = path.resolve(process.cwd(), 'dist');
    const indexPath = path.join(distPath, 'index.html');
    // Link previews: apps that unfurl links don't run JavaScript, so /stage is sent
    // with its own title, description and image. Built once at start-up, so a
    // request never touches the disk; without a build, /stage falls through below.
    const stagePage = readStagePage(indexPath);
    app.get('/stage', (_req, res, next) => {
      if (!stagePage) return next();
      res.type('html').send(stagePage);
    });
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(indexPath);
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    const cost = readCostConfig();
    logEvent('INFO', 'server_listening', {
      port: PORT,
      env: process.env.NODE_ENV ?? 'development',
      primaryModel: cost.primaryModel,
      fallbackModel: cost.fallbackModel,
      thinking: cost.primaryThinking,
      limits: readLimitConfig(),
    });
  });
}

startServer().catch((err) => {
  logEvent('ERROR', 'server_start_failed', {
    error: err instanceof Error ? err.message : String(err),
  });
  process.exit(1);
});
