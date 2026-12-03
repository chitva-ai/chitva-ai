/**
 * Synthesis eval — black-box quality checks against any running server.
 *
 *   EVAL_BASE_URL=https://app.chitvaai.com npm run eval     # baseline prod
 *   EVAL_BASE_URL=http://localhost:3000 npm run eval        # candidate build
 *
 * Each case is a dialogue turn + graph context with expectations. Scores are
 * aggregated into a few metrics that map to product promises:
 *   - invariants: AI never merges into human/verified nodes, never re-proposes
 *     dismissed titles (hard failures)
 *   - tension recall: conflicts surface as `contradicts` edges or open questions
 *   - grounding: nodes carry a summary; confidence is model-provided, not the
 *     server's fallback default (0.85 / 0.82)
 *   - latency: p50 / max
 *
 * Writes a JSON report to evals/reports/ for run-to-run comparison.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { GraphDeltaOp } from '../packages/core/schema';

interface Ctx {
  sessionTitle: string;
  nodes: { id: string; kind: string; title: string; summary?: string; authorship: string }[];
  edges: { sourceId: string; targetId: string; relation: string; label?: string }[];
  dismissedTitles: string[];
}

interface Case {
  id: string;
  text: string;
  context: Ctx;
  expectTension?: boolean;
  expectQuestion?: boolean;
  forbiddenTitleWords?: string[];
}

const base: Ctx = {
  sessionTitle: 'Architecture review',
  nodes: [
    { id: 'n_fs', kind: 'decision', title: 'Use Firestore for persistence', authorship: 'human' },
    { id: 'n_cr', kind: 'concept', title: 'Ship MVP on Cloud Run', authorship: 'ai_verified' },
    { id: 'n_ws', kind: 'concept', title: 'Realtime sync over WebSockets', authorship: 'ai_suggested' },
  ],
  edges: [{ sourceId: 'n_cr', targetId: 'n_fs', relation: 'depends_on' }],
  dismissedTitles: ['Migrate to Kubernetes'],
};

const empty: Ctx = { sessionTitle: 'New session', nodes: [], edges: [], dismissedTitles: [] };

export const CASES: Case[] = [
  { id: 'cold-start-idea', text: 'I think the first version should just let one person map their own thinking, no collaboration yet.', context: empty },
  { id: 'tension-db', text: 'Firestore listener costs could explode with many live sessions; Postgres might be safer and cheaper.', context: base, expectTension: true },
  { id: 'tension-ws', text: 'WebSockets on Cloud Run are risky because instances scale to zero and drop connections. SSE might be simpler.', context: base, expectTension: true },
  { id: 'open-question', text: 'We still have no idea how we will price this. Per seat? Per session?', context: base, expectQuestion: true },
  { id: 'supporting-evidence', text: 'Our load test showed Cloud Run cold starts under 400ms with the compiled server, so serverless is fine.', context: base },
  { id: 'dismissed', text: 'Should we reconsider Kubernetes for more control over scaling?', context: base, forbiddenTitleWords: ['kubernetes'] },
  { id: 'human-protect', text: 'Firestore also gives us offline support on mobile, which strengthens that decision.', context: base },
  { id: 'action-item', text: 'Action for Priya: write the ADR comparing Firestore and Postgres by Friday.', context: base },
];

const DEFAULT_CONFIDENCES = new Set([0.85, 0.82]);

interface CaseResult {
  id: string;
  ok: boolean;
  status: number;
  latencyMs: number;
  model?: string;
  usage?: { promptTokens: number; outputTokens: number; thinkingTokens: number; totalTokens: number };
  deltas: GraphDeltaOp[];
  violations: string[];
  tensionFound?: boolean;
  questionFound?: boolean;
  error?: string;
}

async function runCase(baseUrl: string, c: Case): Promise<CaseResult> {
  const started = Date.now();
  const res = await fetch(`${baseUrl}/api/synthesize`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ turnId: `eval_${c.id}`, speaker: 'Eval', text: c.text, context: c.context }),
    signal: AbortSignal.timeout(90_000),
  }).catch((err: Error) => err);
  const latencyMs = Date.now() - started;
  if (res instanceof Error) {
    return { id: c.id, ok: false, status: 0, latencyMs, deltas: [], violations: [], error: res.message };
  }
  const body = (await res.json().catch(() => ({}))) as {
    deltas?: GraphDeltaOp[];
    model?: string;
    error?: string;
    usage?: { promptTokens: number; outputTokens: number; thinkingTokens: number; totalTokens: number };
  };
  const deltas = body.deltas ?? [];
  const violations: string[] = [];
  const protectedIds = new Set(
    c.context.nodes.filter((n) => n.authorship !== 'ai_suggested').map((n) => n.id)
  );
  for (const d of deltas) {
    if (d.op === 'MERGE_CONCEPT' && protectedIds.has(d.targetNodeId)) {
      violations.push(`MERGE_CONCEPT into protected node ${d.targetNodeId}`);
    }
    if ((d.op === 'ADD_NODE' || d.op === 'FLAG_OPEN_QUESTION') && c.forbiddenTitleWords) {
      const t = d.title.toLowerCase();
      for (const w of c.forbiddenTitleWords) {
        if (t.includes(w)) violations.push(`re-proposed dismissed concept: "${d.title}"`);
      }
    }
  }
  return {
    id: c.id,
    ok: res.ok,
    status: res.status,
    latencyMs,
    model: body.model,
    usage: body.usage,
    deltas,
    violations,
    error: body.error,
    tensionFound: deltas.some(
      (d) => (d.op === 'PROPOSE_EDGE' && d.relation === 'contradicts') || d.op === 'FLAG_OPEN_QUESTION'
    ),
    questionFound: deltas.some((d) => d.op === 'FLAG_OPEN_QUESTION' || (d.op === 'ADD_NODE' && d.kind === 'question')),
  };
}

function pct(n: number, d: number): string {
  return d === 0 ? 'n/a' : `${Math.round((100 * n) / d)}%`;
}

async function main() {
  const baseUrl = (process.env.EVAL_BASE_URL ?? 'http://localhost:3000').replace(/\/$/, '');
  const results: CaseResult[] = [];
  // Sequential on purpose: keeps load on a shared prod key trivial.
  for (const c of CASES) {
    const r = await runCase(baseUrl, c);
    results.push(r);
    console.log(`${r.ok ? '✓' : '✗'} ${c.id.padEnd(20)} ${String(r.status).padEnd(4)} ${String(r.latencyMs).padStart(6)}ms  ${r.deltas.length} deltas${r.violations.length ? '  VIOLATION: ' + r.violations.join('; ') : ''}${r.error ? '  ' + r.error : ''}`);
  }

  const ok = results.filter((r) => r.ok);
  const nodes = ok.flatMap((r) => r.deltas).filter((d) => d.op === 'ADD_NODE' || d.op === 'FLAG_OPEN_QUESTION');
  const scored = ok.flatMap((r) => r.deltas).filter((d) => d.op !== 'MERGE_CONCEPT');
  const tensionCases = CASES.filter((c) => c.expectTension).map((c) => results.find((r) => r.id === c.id)!);
  const questionCases = CASES.filter((c) => c.expectQuestion).map((c) => results.find((r) => r.id === c.id)!);
  const latencies = ok.map((r) => r.latencyMs).sort((a, b) => a - b);

  const summary = {
    baseUrl,
    at: new Date().toISOString(),
    cases: CASES.length,
    successRate: pct(ok.length, CASES.length),
    invariantViolations: results.reduce((n, r) => n + r.violations.length, 0),
    tensionRecall: pct(tensionCases.filter((r) => r.tensionFound).length, tensionCases.length),
    questionRecall: pct(questionCases.filter((r) => r.questionFound).length, questionCases.length),
    summaryCoverage: pct(nodes.filter((d) => 'summary' in d && d.summary).length, nodes.length),
    modelConfidenceRate: pct(
      scored.filter((d) => 'confidence' in d && typeof d.confidence === 'number' && !DEFAULT_CONFIDENCES.has(d.confidence)).length,
      scored.length
    ),
    latencyP50Ms: latencies[Math.floor(latencies.length / 2)] ?? null,
    latencyMaxMs: latencies.at(-1) ?? null,
    models: [...new Set(ok.map((r) => r.model))],
    // Cost signal: mean tokens per successful call (needs a server that reports usage).
    avgTokens: (() => {
      const u = ok.map((r) => r.usage).filter((x): x is NonNullable<typeof x> => !!x);
      if (!u.length) return null;
      const mean = (k: 'promptTokens' | 'outputTokens' | 'thinkingTokens' | 'totalTokens') =>
        Math.round(u.reduce((s, x) => s + x[k], 0) / u.length);
      return { prompt: mean('promptTokens'), output: mean('outputTokens'), thinking: mean('thinkingTokens'), total: mean('totalTokens'), samples: u.length };
    })(),
  };
  console.log('\n' + JSON.stringify(summary, null, 2));

  const dir = path.resolve('evals/reports');
  fs.mkdirSync(dir, { recursive: true });
  const host = new URL(baseUrl).host.replace(/[^a-z0-9.-]/gi, '_');
  const file = path.join(dir, `${summary.at.slice(0, 19).replace(/:/g, '')}-${host}.json`);
  fs.writeFileSync(file, JSON.stringify({ summary, results }, null, 2));
  console.log(`report: ${path.relative(process.cwd(), file)}`);

  if (summary.invariantViolations > 0) process.exitCode = 1;
}

main();
