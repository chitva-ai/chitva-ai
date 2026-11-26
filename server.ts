import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import {
  synthesizeDialogueTurn,
  synthesizeGraphInsights,
  type CompactGraphContext,
} from './packages/ai/synthesis';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'chitva-ai-map' });
  });

  app.post('/api/synthesize', async (req, res) => {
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
      });

      res.json(result);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Unexpected error during Gemini synthesis.';
      const status = message.includes('GEMINI_API_KEY') ? 503 : 502;
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/synthesize/insights', async (req, res) => {
    try {
      const context = validateContext(req.body?.context);
      if (context.nodes.length < 2) {
        res.status(400).json({
          error:
            'Add at least 2 nodes to the canvas before surfacing cross-graph insights.',
        });
        return;
      }

      const result = await synthesizeGraphInsights(context);
      res.json(result);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Unexpected error while surfacing graph insights.';
      const status = message.includes('GEMINI_API_KEY') ? 503 : 502;
      res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Chitváài Map server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Chitváài Map server:', err);
  process.exit(1);
});
